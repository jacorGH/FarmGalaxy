/* Galaxy Farm: Star Market and its people: shops, star powers, orders, star runs, presents, bedtime, and the weekly comet. */
(function (GF) {
  'use strict';
  const { V3, rng, hash, pick, chance, esc, fmt } = GF,
    D = GF.data,
    S = GF.S,
    W = GF.worlds,
    T = GF.things,
    UI = GF.ui,
    act = GF.act,
    P = GF.player;
  const M = (GF.market = {}),
    ic = UI.ic;
  const owner = () => {
    if (!GF.net.guest) return true;
    GF.toast('Only the owner of this farm can do that.', 'friends');
    return false;
  };
  const again = () => {
    const id = UI.openId();
    if (id) GF.panels.again();
    UI.refresh();
  };

  // ---------- talking ----------
  M.line = (who) => {
    const l = D.LINES[who];
    return l[(GF.stat('talks') + S.day) % l.length];
  };
  M.talk = function (who, e) {
    const first = !S.met[who];
    S.met[who] = 1;
    GF.track('talks');
    GF.sfx('talk', { pitch: { pip: 1.2, purl: 0.85, bolt: 0.7, astra: 1.05, skip: 1.5, zib: 1.35 }[who] || 1 });
    P.w.ents.forEach((x) => {
      if (x.type === 'folk' && x.who === who) x.wave = GF.gfx.U.uTime.value;
    });
    M.first = first;
    GF.panels.open('shop', who);
  };

  // ---------- buying ----------
  const paid = (cost, name) => {
    if (GF.canPay(cost)) {
      GF.pay(cost);
      return true;
    }
    GF.toast(`You need ${GF.missing(cost)} for ${name}.`, 'coin');
    GF.sfx('no');
    return false;
  };
  act.buyTool = function ({ t }) {
    const d = D.TOOLS[t];
    if (!d || !d.price || S.tools[t]) return;
    if (!paid({ money: d.price }, d.name.toLowerCase())) return;
    S.tools[t] = true;
    GF.sfx('buy');
    GF.toast(
      `${d.name} bought! ${t === 'shears' ? 'Stand by a woolly sheep and press the small Shear button.' : t === 'rod' ? 'Stand by any water and press Fish.' : 'Brush a woolly sheep 3 days in a row for Super wool.'}`,
      t
    );
    GF.sync();
    again();
  };
  act.buyTonic = function () {
    if (!paid({ money: D.tonicPrice(S.tonics) }, 'an Energy Tonic')) return;
    S.tonics++;
    GF.addStam(D.TONIC_STEP);
    GF.sfx('buy');
    GF.toast(`Your energy is now ${GF.maxStam()}.`, 'tonic');
    again();
  };
  act.buyCan = function () {
    if (!paid({ money: D.canPrice(S.cans) }, 'a bigger can')) return;
    S.cans++;
    S.can = GF.maxCan();
    GF.sfx('buy');
    GF.toast(`Your can holds ${GF.maxCan()} waters.`, 'water');
    again();
  };
  act.buyTier = function ({ t }) {
    const n = D.TIERS[t][(S.tiers[t] || 0) + 1];
    if (!n || !paid(n.cost, 'the ' + n.name)) return;
    S.tiers[t] = (S.tiers[t] || 0) + 1;
    GF.sfx('buy');
    GF.toast(`${n.name}: ${n.note.toLowerCase()}.`, t);
    again();
  };
  const PRICES = { wood: 20, stone: 15, crystal: 250 },
    SELL = { wood: 8, stone: 6, crystal: 90 };
  M.PRICES = PRICES;
  M.SELL = SELL;
  M.RATE = 0.9;
  act.buyMat = function ({ k, n }) {
    n = n || 1;
    if (!PRICES[k] || !paid({ money: PRICES[k] * n }, GF.costNames[k])) return;
    S.inv[k] += n;
    GF.sfx('buy');
    GF.sync();
    again();
  };
  act.sellMat = function ({ k, n }) {
    n = Math.min(n || 1, S.inv[k] || 0);
    if (!SELL[k] || n < 1) return;
    S.inv[k] -= n;
    GF.earn(SELL[k] * n);
    GF.sfx('coin');
    GF.sync();
    again();
  };
  M.price = (id, wool) => Math.floor(D.item(id).sell * (wool ? 1.1 : M.RATE));
  // Pip buys anything for 90%. Nana Purl pays 110% for wool.
  act.sellBag = function ({ who, id }) {
    let got = 0;
    Object.keys(S.bag).forEach((k) => {
      if (id ? k !== id : k === 'fodder') return;
      const wool = !!(D.GOODS[k] && D.GOODS[k].breed);
      if (who === 'purl' && !wool) return;
      got += M.price(k, who === 'purl') * S.bag[k];
      delete S.bag[k];
    });
    if (!got) {
      GF.toast('Nothing to sell.', 'coin');
      return;
    }
    GF.earn(got);
    GF.sfx('coin');
    GF.toast(`Sold for ${fmt(got)} coins.`, 'coin');
    GF.sync();
    again();
  };
  act.learn = function ({ k }) {
    const p = D.POWERS[k];
    if (!p || S.powers[k]) return;
    if (!paid({ dust: p.cost }, p.name)) return;
    S.powers[k] = true;
    GF.track('powers');
    GF.sfx('stage');
    again();
    UI.news({ title: p.name, icon: k, tag: 'New star power!', text: p.note });
    const e = T.shrine;
    if (e && P.w === e.w)
      GF.gfx.burst(e.pos.clone().addScaledVector(e.dir, 2), e.dir, 34, {
        col: [0xffe68a, 0x9fe8ff, 0xffffff],
        light: 1,
        kind: 'star',
        size: 0.5,
        rise0: 1,
        rise: 6,
        out0: 1,
        out: 5,
        life: 1.4
      });
  };
  act.wish = function ({ k }) {
    const x = D.WISHES[k];
    if (!x) return;
    if (S.wish) {
      GF.toast('One wish a night. The stars are already busy.', 'dust');
      return;
    }
    if (!paid({ dust: x.cost }, x.name.toLowerCase())) return;
    S.wish = k;
    GF.track('wishes');
    GF.sfx('stage');
    GF.toast(`${x.name}: it comes true tonight.`, x.icon);
    again();
  };
  act.store = function ({ id, n }) {
    const have = S.bag[id] || 0;
    n = Math.min(n || have, have);
    if (!n) return;
    GF.take(id, n);
    S.chest[id] = (S.chest[id] || 0) + n;
    GF.sfx('thud');
    again();
  };
  act.takeOut = function ({ id, n }) {
    const have = S.chest[id] || 0;
    n = Math.min(n || have, have);
    if (!n) return;
    S.chest[id] -= n;
    if (!S.chest[id]) delete S.chest[id];
    GF.add(id, n);
    GF.sfx('pop');
    again();
  };
  M.eat = function (id) {
    const g = id === 'berry' ? D.BERRY_ENERGY : D.item(id).eat;
    if (!g) return;
    if (S.stam >= GF.maxStam()) {
      GF.toast('You are full of energy already.', 'energy');
      return;
    }
    if (GF.net.guest) {
      act.call('useUp', { id });
    } else act.useUp({ id });
    GF.addStam(g);
    GF.sfx('munch');
    GF.toast(`+${g} energy`, 'energy');
    again();
  };
  act.useUp = function ({ id }) {
    if (id === 'berry') {
      if (S.inv.berry > 0) S.inv.berry--;
    } else GF.take(id);
    GF.sync();
  };
  M.hat = function (h) {
    if (h && !S.hats[h]) {
      const d = D.HATS[h];
      if (!d.price || !owner() || !paid({ money: d.price }, 'the ' + d.name)) return;
      S.hats[h] = 1;
      GF.sfx('buy');
    }
    S.hat = S.hat === h ? '' : h;
    GF.sfx('tick');
    again();
  };
  M.suit = function (s) {
    if (!S.suits[s]) {
      if (!owner() || !paid({ money: D.SUIT_PRICE }, 'that colour')) return;
      S.suits[s] = 1;
      GF.sfx('buy');
    }
    S.suit = s;
    GF.sfx('tick');
    again();
  };

  // ---------- orders ----------
  function makeOrder(r) {
    const pool = [];
    Object.keys(D.CROPS).forEach((id) => {
      const c = D.CROPS[id];
      if (c.yields || !GF.knowsSeed(id) || (c.grow > 5 && !S.grown[id])) return;
      const can = W.farmable().some((w) => w.stage >= 2 && GF.growsOn(id, w));
      if (can)
        pool.push({
          item: id,
          n: c.tree ? 3 + Math.floor(r() * 3) : 4 + Math.floor(r() * 7),
          v: c.sell,
          who: r() < 0.6 ? 'pip' : 'bolt'
        });
    });
    if (S.tools.shears)
      Object.keys(S.breeds).forEach((b) => {
        const g = r() < 0.55 ? 0 : 1;
        pool.push(
          { item: D.woolId(b, g), n: 1 + Math.floor(r() * (g ? 2 : 3)), v: D.GOODS[D.woolId(b, g)].sell, who: 'purl' },
          { item: D.woolId(b, 0), n: 2 + Math.floor(r() * 2), v: D.GOODS[D.woolId(b, 0)].sell, who: 'purl' }
        );
      });
    if (S.tools.rod)
      D.FISH.forEach((f) => {
        if ((!f.at || W.by[f.at].wet) && f.weight > 6)
          pool.push({ item: f.id, n: 1 + Math.floor(r() * 3), v: f.sell, who: r() < 0.5 ? 'skip' : 'astra' });
      });
    Object.keys(S.coop.seen).forEach((k) =>
      pool.push({ item: 'egg_' + k, n: 2 + Math.floor(r() * 3), v: D.BIRDS[k].sell, who: r() < 0.5 ? 'pip' : 'purl' })
    );
    if (GF.stat('b_hive')) pool.push({ item: 'honey', n: 1 + Math.floor(r() * 3), v: 160, who: 'pip' });
    const used = S.orders.filter((o) => !o.done).map((o) => o.item),
      ok = pool.filter((p) => !used.includes(p.item)),
      o = ok.length ? ok[Math.floor(r() * ok.length)] : pool[0];
    if (!o) return null;
    const total = o.v * o.n;
    return {
      item: o.item,
      n: o.n,
      who: o.who,
      money: Math.round((total * (1.45 + r() * 0.35)) / 5) * 5,
      dust: 4 + Math.min(16, Math.round(Math.sqrt(total) / 3.2)),
      until: S.day + 4 + Math.floor(r() * 4)
    };
  }
  M.newDay = function () {
    S.orders = S.orders.filter((o) => !o.done && o.until > S.day);
    const r = rng(S.day * 977 + 11);
    let i = 0;
    while (S.orders.length < 3 && i++ < 9) {
      const o = makeOrder(r);
      if (o) S.orders.push(o);
    }
  };
  act.fillOrder = function ({ i }) {
    const o = S.orders[i];
    if (!o || o.done) return;
    if (GF.owned(o.item) < o.n) {
      GF.toast(`You have ${GF.owned(o.item)} of ${o.n}.`, o.item);
      return;
    }
    let need = o.n;
    const b = Math.min(need, S.bag[o.item] || 0);
    if (b) GF.take(o.item, b);
    need -= b;
    if (need) {
      S.chest[o.item] -= need;
      if (!S.chest[o.item]) delete S.chest[o.item];
    }
    o.done = true;
    GF.earn(o.money);
    S.dust += o.dust;
    GF.track('orders');
    GF.sfx('goal');
    GF.toast(`${D.FOLK[o.who].name} says thank you! +${fmt(o.money)} coins, +${o.dust} stardust`, 'coin');
    GF.sync();
    again();
  };

  // ---------- star runs ----------
  M.run = null;
  M.canRun = (r) => GF.level() >= (r.level || 0) && (r.needs || []).every((id) => W.by[id].found);
  M.startRun = function (id) {
    const r = D.RUNS.find((x) => x.id === id);
    if (!r || !M.canRun(r)) return;
    UI.close();
    M.run = { r, i: 0, t: -3, n: 4 };
    GF.toast(`Leap to ${W.by[r.path[0]].name} first!`, 'map');
  };
  M.stopRun = () => {
    M.run = null;
    document.getElementById('run').hidden = true;
    document.body.classList.remove('running');
  };
  UI.do.stoprun = () => {
    M.stopRun();
    GF.toast('Run stopped.', 'map');
  };
  M.runHint = () => {
    const R = M.run;
    if (!R) return null;
    const w = W.by[R.r.path[R.i]];
    return w && w !== P.w ? { w, label: R.t < 0 ? 'Get ready' : w.name } : null;
  };
  M.updateRun = function (dt) {
    const R = M.run,
      el = document.getElementById('run');
    if (!R) return;
    R.t += dt;
    if (R.t < 0) {
      const n = Math.ceil(-R.t);
      if (n !== R.n) {
        R.n = n;
        GF.sfx('tick');
      }
    } else if (R.n) {
      R.n = 0;
      GF.sfx('goal');
    }
    const nx = W.by[R.r.path[R.i]],
      txt =
        R.t < 0
          ? `${Math.ceil(-R.t)}<small>Aim at ${esc(nx.name)}</small>`
          : `${R.t.toFixed(1)}s<small>${R.i + 1} of ${R.r.path.length}: ${esc(nx.name)}</small><button data-do="stoprun">Stop</button>`;
    el.hidden = false;
    document.body.classList.add('running');
    if (el.__v !== txt) {
      el.__v = txt;
      el.innerHTML = txt;
    }
    if (P.leap && R.t < 0 && !R.early) {
      R.early = true;
      R.t = 0;
    }
  };
  GF.on('arrive', ({ w }) => {
    const R = M.run;
    if (!R || w.id !== R.r.path[R.i]) return;
    R.i++;
    GF.sfx('bit', { step: R.i * 2 });
    GF.ui.bubbleAt(P.pos, P.up, `${R.i}/${R.r.path.length}`);
    if (R.i < R.r.path.length) return;
    const t = Math.max(0, R.t),
      r = R.r,
      medal = t <= r.gold ? 'gold' : t <= r.silver ? 'silver' : t <= r.bronze ? 'bronze' : null,
      was = S.runs[r.id],
      rank = { gold: 3, silver: 2, bronze: 1 };
    M.stopRun();
    const better = medal && (!was || !was.medal || rank[medal] > rank[was.medal]),
      best = !was || t < was.time;
    const dust = better ? { gold: 40, silver: 22, bronze: 10 }[medal] : medal ? 3 : 0;
    S.runs[r.id] = { time: best ? t : was.time, medal: better ? medal : was ? was.medal : null };
    if (dust) S.dust += dust;
    GF.track('runs');
    GF.sfx(medal ? 'fanfare' : 'good');
    UI.news({
      title: `${t.toFixed(1)} seconds`,
      icon: medal ? 'medal_' + medal : 'map',
      tag: r.name + (best && was ? ', new best!' : ''),
      text: medal
        ? `${medal[0].toUpperCase() + medal.slice(1)} medal! +${dust} stardust.`
        : `${r.bronze} seconds earns bronze. Try boosting in mid-air.`
    });
    GF.save();
  });

  // ---------- presents on the little moons ----------
  M.gift = function (e) {
    const w = e.w;
    if (S.gifts[w.id]) return;
    if (!owner()) return;
    S.gifts[w.id] = 1;
    GF.sfx('fanfare');
    const p = e.pos.clone().addScaledVector(e.dir, 0.8);
    GF.gfx.burst(p, e.dir, 30, {
      col: [0xffe68a, 0xff9fc4, 0x9fe8ff],
      light: 1,
      kind: 'star',
      size: 0.42,
      rise0: 2,
      rise: 7,
      out: 3,
      fall: 5,
      life: 1.2
    });
    let txt;
    if (e.gift === 'crystal') {
      S.inv.crystal += 5;
      txt = '+5 crystal';
    } else if (e.gift === 'coins') {
      GF.earn(500);
      txt = '+500 coins';
    } else {
      GF.bits.give(30, p);
      txt = '+30 stardust';
    }
    UI.news({ title: w.name, icon: 'gift', tag: 'A present!', text: txt });
  };

  // ---------- bedtime ----------
  M.bed = function () {
    if (GF.net.guest) {
      GF.toast('Only the owner can end the day here.', 'sleep');
      return;
    }
    if (S.time < 0.5 && S.stam >= GF.maxStam() - 1) {
      GF.toast('You have only just woken up!', 'sleep');
      return;
    }
    let dry = 0,
      ripe = 0;
    W.list.forEach((w) =>
      w.ents.forEach((e) => {
        const c = e.crop;
        if (!c || c.dead) return;
        if (c.stage === 2) ripe++;
        else if (!c.wet && !D.CROPS[c.id].noWater) dry++;
      })
    );
    const worth = GF.farm.binWorth(),
      late = S.time > Math.PI * 1.5;
    UI.ask(
      'Sleep until morning?',
      `${worth ? `The crate will sell for ${fmt(worth)} coins. ` : ''}${dry ? `${GF.plural(dry, 'plant')} still ${dry === 1 ? 'needs' : 'need'} water. ` : ''}${late ? 'It is late, so you will wake a little tired. ' : ''}${!worth && !dry && !late ? 'Everything is done for today.' : ''}`,
      'Sleep',
      () => GF.nap(() => act.sleep({}))
    );
  };

  // ---------- Zib's comet, every seventh day ----------
  const C = (GF.comet = {});
  C.here = () => S.day % D.COMET.every === 0;
  C.newDay = function (news) {
    C.set();
    if (C.here()) news.push('Zib’s Comet is passing Home Green today!');
  };
  C.set = function () {
    const w = W.by.comet;
    w.found = C.here();
    w.group.visible = w.found;
    if (w.found && S.cometDay !== S.day) {
      S.cometDay = S.day;
      S.cometSold = {};
    }
  };
  // A long bright tail, streaming away from Home Green.
  C.draw = function (dt) {
    const w = W.by.comet;
    if (!w.found || GF.gfx.camera.position.distanceTo(w.pos) > 240) return;
    const v = _t.copy(w.pos).normalize();
    for (let i = 0; i < 3; i++)
      if (chance(dt * 26)) {
        const p = GF.randDir()
          .multiplyScalar(w.r * 0.8)
          .add(w.pos)
          .addScaledVector(v, w.r * 0.5);
        GF.gfx.spark({
          p,
          v: v.clone().multiplyScalar(GF.rand(5, 11)),
          life: GF.rand(1.4, 2.8),
          size: GF.rand(1.2, 2.6),
          end: 0.2,
          a: 0.55,
          col: GF.pick([0x9fe8ff, 0xd6f6ff, 0xb9a6ff]),
          light: 1,
          kind: chance(0.3) ? 'star' : 'soft',
          wob: 0.4
        });
      }
  };
  const _t = new V3();
  C.wares = function () {
    const r = rng(S.day * 131),
      l = [];
    const known = D.WILD_BREEDS.filter((b) => W.by[D.BREEDS[b].world].found),
      b = known[Math.floor(r() * known.length)];
    l.push(
      { id: 'crystal', name: '6 crystals', icon: 'crystal', cost: 780 },
      { id: 'dust', name: '40 stardust', icon: 'dust', cost: 900 }
    );
    l.push({
      id: 'lamb',
      name: `${D.BREEDS[b].name} lamb`,
      icon: 'sheep_' + b,
      cost: 900 + D.BREEDS[b].price * 9,
      breed: b,
      note: 'Waits for you by your cottage'
    });
    if (!S.hats.halo)
      l.push({
        id: 'halo',
        name: 'Comet Halo',
        icon: 'hat_halo',
        cost: D.HATS.halo.comet,
        note: 'A hat you cannot get anywhere else'
      });
    l.push({ id: 'tonic', name: 'Energy Tonic, half price', icon: 'tonic', cost: Math.round(D.tonicPrice(S.tonics) / 2) });
    return l;
  };
  act.private.add('cometBuy');
  act.cometBuy = function ({ id }) {
    const x = C.wares().find((q) => q.id === id);
    S.cometSold = S.cometSold || {};
    if (!x || S.cometSold[id]) return;
    if (id === 'lamb' && W.by.home.ents.filter((e) => e.type === 'sheep').length >= D.FLOCK_CAP) {
      GF.toast('Home Green is full of sheep. Lead a few to another world first.', 'lamb');
      return;
    }
    if (!paid({ money: x.cost }, x.name)) return;
    S.cometSold[id] = 1;
    GF.sfx('buy');
    if (id === 'crystal') S.inv.crystal += 6;
    else if (id === 'dust') S.dust += 40;
    else if (id === 'tonic') S.tonics++;
    else if (id === 'halo') S.hats.halo = 1;
    else {
      const w = W.by.home,
        d = T.freeSpot(w, 0.7, { near: T.house.dir, min: 3, max: 6 }),
        l = GF.sheep.add(w, d, { breed: x.breed, lamb: D.LAMB_DAYS, love: 20 });
      GF.sheep.meet(x.breed);
      GF.toast(`${l.name} is waiting at home!`, 'lamb');
    }
    again();
  };
})((window.GF = window.GF || {}));
