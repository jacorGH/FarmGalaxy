/* Galaxy Farm: the live game state (GF.S) and the rules that read it. Saving and loading live in save.js. */
(function (GF) {
  'use strict';
  const D = GF.data,
    W = GF.worlds,
    { clamp } = GF;

  // laid and warm: eggs in the nests and in the warm nest · got: the day you emptied each world's nest · seen: kinds you have raised
  GF.coopBlank = () => ({ built: 0, birds: [], laid: [], warm: [], hay: 0, size: 0, next: 1, got: {}, seen: {} });
  GF.newState = () => ({
    v: 13,
    day: 1,
    time: 0.35,
    money: 100,
    dust: 0,
    stam: 60,
    can: D.CAN_START,
    nid: 1,
    inv: { wood: 10, stone: 5, crystal: 0, berry: 0 },
    bag: {},
    chest: {},
    bin: {},
    tools: { shears: false, brush: false, rod: false },
    tiers: { hoe: 0, hammer: 0, shears: 0, rod: 0 },
    tonics: 0,
    cans: 0,
    seed: 'turnip',
    tool: 'hand',
    build: 'sprinkler',
    powers: {},
    breeds: {},
    fish: {},
    grown: {},
    visited: { home: 1 },
    met: {},
    gifts: {},
    runs: {},
    ewe: {},
    awake: false,
    stats: {},
    quest: 0,
    badges: {},
    orders: [],
    orderDay: 0,
    hat: '',
    suit: 'pink',
    hats: {},
    suits: { pink: 1 },
    sky: { day: 0, got: {}, routes: {} },
    spin: 1,
    intro: false,
    tips: {},
    pets: [],
    coop: GF.coopBlank(),
    name: '',
    wish: ''
  });
  const S = (GF.S = GF.newState());
  // Swaps in a different state without breaking anyone who holds a reference to GF.S.
  GF.setState = (n) => {
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, GF.newState(), n);
  };

  const stat = (k) => S.stats[k] || 0;
  GF.stat = stat;
  GF.track = (k, n) => {
    if (GF.net.guest) return;
    S.stats[k] = stat(k) + (n === undefined ? 1 : n);
    GF.emit('stat', k);
  };

  // ---------- calendar ----------
  const seasonIndex = (day) => Math.floor((day - 1) / D.SEASON_LEN) % 4;
  GF.season = (day) => D.SEASONS[seasonIndex(day === undefined ? S.day : day)];
  GF.year = () => Math.floor((S.day - 1) / (D.SEASON_LEN * 4)) + 1;
  GF.dayOfSeason = () => ((S.day - 1) % D.SEASON_LEN) + 1;
  // Some worlds have one season for ever.
  GF.seasonOn = (w) => (w && w.def.climate) || GF.season().key;
  GF.isNight = () => S.time >= Math.PI;

  // ---------- level, energy, water ----------
  GF.stagesEarned = () => W.farmable().reduce((n, w) => n + (w.id === 'home' ? 0 : w.stage), 0);
  GF.level = () => 1 + GF.stagesEarned();
  GF.maxStam = () => 60 + GF.stagesEarned() * 5 + S.tonics * D.TONIC_STEP;
  GF.maxCan = () => D.CAN_START + S.cans * D.CAN_STEP;
  GF.addStam = (n) => {
    S.stam = clamp(S.stam + n, 0, GF.maxStam());
  };
  GF.blooms = () => W.farmable().filter((w) => w.stage >= 5).length;

  // ---------- bag ----------
  GF.add = (id, n) => {
    S.bag[id] = (S.bag[id] || 0) + (n || 1);
  };
  GF.take = (id, n) => {
    n = n || 1;
    if ((S.bag[id] || 0) < n) return false;
    S.bag[id] -= n;
    if (S.bag[id] <= 0) delete S.bag[id];
    return true;
  };
  GF.owned = (id) => (S.bag[id] || 0) + (S.chest[id] || 0);
  GF.produce = () => Object.keys(S.bag).reduce((n, id) => n + (D.CROPS[id] && !D.CROPS[id].yields ? S.bag[id] : 0), 0);
  GF.hasTool = (t) => S.tools[t] !== false && (t !== 'build' || GF.stat('built') > 0 || GF.level() >= 1);
  GF.tier = (t) => D.TIERS[t][S.tiers[t] || 0];
  GF.earn = (n) => {
    S.money += n;
    GF.track('earned', n);
  };
  GF.flock = () => {
    const out = [];
    W.list.forEach((w) =>
      w.ents.forEach((e) => {
        if (e.type === 'sheep') out.push(e);
      })
    );
    return out;
  };

  // ---------- costs shown as { money, wood, stone, crystal, dust, produce } ----------
  const NAMES = { money: 'coins', wood: 'wood', stone: 'stone', crystal: 'crystal', dust: 'stardust', produce: 'crops' };
  GF.costNames = NAMES;
  GF.have = (k) => (k === 'money' ? S.money : k === 'dust' ? S.dust : k === 'produce' ? GF.produce() : S.inv[k] || 0);
  GF.canPay = (c) => Object.keys(c).every((k) => !(k in NAMES) || GF.have(k) >= c[k]);
  GF.missing = (c) =>
    Object.keys(c)
      .filter((k) => k in NAMES && GF.have(k) < c[k])
      .map((k) => `${GF.fmt(c[k] - GF.have(k))} more ${NAMES[k]}`)
      .join(', ');
  GF.pay = (c) => {
    Object.keys(c).forEach((k) => {
      if (k === 'money') S.money -= c[k];
      else if (k === 'dust') S.dust -= c[k];
      else if (k in S.inv) S.inv[k] -= c[k];
      else if (k === 'produce') {
        // uses up the cheapest crops first
        let need = c[k];
        Object.keys(S.bag)
          .filter((id) => D.CROPS[id] && !D.CROPS[id].yields)
          .sort((a, b) => D.CROPS[a].sell - D.CROPS[b].sell)
          .forEach((id) => {
            const n = Math.min(need, S.bag[id]);
            if (n > 0) {
              GF.take(id, n);
              need -= n;
            }
          });
      }
    });
  };

  // ---------- crops ----------
  // Native seeds are learned when their world reaches Soil.
  GF.knowsSeed = (id) => {
    const c = D.CROPS[id];
    if (!c) return false;
    if (!c.home) return true;
    const w = W.by[c.home];
    return !!w && w.stage >= 2;
  };
  GF.growsOn = (id, w) => {
    const c = D.CROPS[id];
    return !!c && ((c.home && c.home === w.id) || c.seasons.includes(GF.seasonOn(w)));
  };
  GF.seedsFor = (w) => Object.keys(D.CROPS).filter((id) => GF.knowsSeed(id) && GF.growsOn(id, w));
  GF.growDays = (id, w) =>
    Math.max(1, D.CROPS[id].grow - (w && w.ents.some((e) => e.type === 'build' && e.kind === 'windmill') ? 1 : 0));

  // ---------- plots and worlds ----------
  GF.maxPlots = (w) => Math.floor(w.r * 2.5);
  GF.plotCap = (w) => (w.farmable ? Math.floor(GF.maxPlots(w) * D.STAGES[w.stage].plots) : 0);
  GF.plotsOn = (w) => w.ents.filter((e) => e.type === 'plot').length;
  // What a sleeping world is waiting for. Once a world has been worked on it never locks again.
  GF.gate = (w) => {
    const g = w.def.gate;
    if (!g || w.stage > 0 || w.pending) return { locked: false, needs: [] };
    const needs = [];
    if (g.level && GF.level() < g.level) needs.push(`Farm level ${g.level} (you are ${GF.level()})`);
    if (g.harvests && stat('harvested') < g.harvests) needs.push(`${g.harvests} harvests (you have ${stat('harvested')})`);
    return { locked: needs.length > 0, needs };
  };

  // ---------- counting things for badges and goals ----------
  GF.count = (what) => {
    switch (what) {
      case 'moons':
        return D.MOONS.filter((m) => S.visited[m.id]).length;
      case 'breeds':
        return Object.keys(S.breeds).length;
      case 'wild':
        return D.WILD_BREEDS.filter((b) => S.breeds[b]).length;
      case 'mixed':
        return D.MIXED_BREEDS.filter((b) => S.breeds[b]).length;
      case 'loved':
        return GF.flock().filter((s) => s.love >= 100).length;
      case 'natives':
        return Object.keys(D.CROPS).filter((id) => D.CROPS[id].home && S.grown[id]).length;
      case 'fish':
        return Object.keys(S.fish).length;
      case 'bloom':
        return GF.blooms();
      case 'golds':
        return Object.values(S.runs).filter((r) => r.medal === 'gold').length;
      case 'awake':
        return S.awake ? 1 : 0;
      case 'fleeces':
        return Object.keys(S.ewe).length;
      case 'birds':
        return Object.keys(S.coop.seen).length;
      case 'bestpets':
        return S.pets.filter((p) => p.love >= 100).length;
      case 'penned':
        return GF.flock().filter((s) => s.penned).length;
      default:
        return 0;
    }
  };
})((window.GF = window.GF || {}));
