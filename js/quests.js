/* Galaxy Farm: the story goals, step by step, plus badges. Goals look at what you have done, in any order. */
(function (GF) {
  'use strict';
  const D = GF.data,
    S = GF.S,
    W = GF.worlds,
    T = GF.things,
    P = GF.player;
  const Q = (GF.quests = {});
  const st = (k) => GF.stat(k),
    wd = (id) => W.by[id],
    stage = (id) => wd(id).stage;
  // Where to point the marker: a thing on a world, or the world itself if you are elsewhere.
  const at = (id, find, label) => () => {
    const w = wd(id);
    if (!w.found) return null;
    if (P.w !== w) return { w, label: w.name };
    const e = find && find(w);
    return e ? { ent: e, label } : null;
  };
  const who = (id, label) =>
    at('market', (w) => w.ents.find((e) => e.type === 'folk' && e.who === id), label || D.FOLK[id].name);
  const beacon = (id) => at(id, (w) => w.beacon, 'Star beacon');
  const nearest = (type, ok, label) => () => {
    const e = P.w && T.near(P.w, P.dir, 60, (x) => x.type === type && (!ok || ok(x)));
    return e ? { ent: e, label } : null;
  };
  // the next world worth working on
  const nextWorld = () =>
    W.farmable()
      .filter((w) => w.found && w.stage < 5 && !GF.gate(w).locked)
      .sort((a, b) => b.stage - a.stage || a.r - b.r)[0];
  const work = () => {
    const w = nextWorld();
    return w ? beacon(w.id)() : null;
  };
  const wild = () => {
    const b = D.WILD_BREEDS.find((x) => !S.breeds[x] && wd(D.BREEDS[x].world).found);
    return b ? { w: wd(D.BREEDS[b].world), label: D.BREEDS[b].name + ' sheep' } : null;
  };
  const love = () => Math.max(0, ...GF.flock().map((e) => GF.sheep.hearts(e)));

  Q.CHAPTERS = ['The last green world', 'First leap', 'New ground', 'The flock', 'Far worlds', 'Wake the Great Ewe'];
  Q.LIST = [
    {
      c: 0,
      name: 'Catch 5 stardust',
      icon: 'dust',
      n: 5,
      have: () => st('bits'),
      text: 'Golden stardust drifts down to every world each day. Walk into it, or jump for the high ones.',
      win: { money: 20 },
      hint: () => {
        const l = P.w && GF.bits.on(P.w),
          b =
            l && l.bits.filter((x) => !(l.mask & (1 << x.i))).sort((x, y) => x.p.distanceTo(P.pos) - y.p.distanceTo(P.pos))[0];
        return b ? { ent: { pos: b.p, dir: b.d, type: 'spot' }, label: 'Stardust' } : null;
      }
    },
    {
      c: 0,
      tool: 'hoe',
      name: 'Dig 3 plots with the hoe',
      icon: 'hoe',
      n: 3,
      have: () => st('plowed'),
      text: 'Tap the tool button on the right and choose the hoe. Then press Dig, or tap the ground.',
      win: { money: 30 }
    },
    {
      c: 0,
      tool: 'seed',
      name: 'Plant 3 seeds',
      icon: 'seeds',
      n: 3,
      have: () => st('planted'),
      text: 'Choose Seeds, pick a crop from the row, then tap a plot.',
      win: { money: 20 },
      hint: nearest('plot', (e) => !e.crop, 'Plant here')
    },
    {
      c: 0,
      tool: 'water',
      name: 'Water 3 plants',
      icon: 'water',
      n: 3,
      have: () => st('watered'),
      text: 'Plants grow overnight if you watered them that day. Fill your can at any pond.',
      win: { dust: 5 },
      hint: nearest('plot', (e) => e.crop && !e.crop.wet && e.crop.stage < 2, 'Water me')
    },
    {
      c: 0,
      name: 'Sleep in your cottage',
      icon: 'sleep',
      n: 1,
      have: () => st('slept'),
      text: 'Sleeping ends the day, fills your energy and lets everything grow.',
      win: { money: 30 },
      hint: at('home', () => T.house, 'Sleep')
    },
    {
      c: 0,
      name: 'Harvest 3 crops',
      icon: 'turnip',
      n: 3,
      have: () => st('harvested'),
      text: 'Turnips take two days. Water them each day and they will be ready before you know it.',
      win: { money: 50, dust: 5 },
      hint: nearest('plot', (e) => e.crop && e.crop.stage === 2 && !e.crop.dead, 'Ripe!')
    },
    {
      c: 0,
      name: 'Put crops in the shipping crate',
      icon: 'coin',
      n: 1,
      have: () => st('shipped'),
      text: 'Everything in the crate is sold overnight for full price.',
      win: { money: 60, wood: 6 },
      hint: at('home', () => T.crate, 'Crate')
    },
    {
      c: 0,
      tool: 'fence',
      name: 'Fence in a sheep',
      icon: 'fence',
      n: 1,
      have: () => Math.max(st('penned'), GF.count('penned')),
      text: 'Choose the fence and put 5 or more round a sheep, on most sides. Fences snap together. Penned sheep grow wool in 3 days. Need wood? Chop trees with the hammer.',
      win: { money: 150, dust: 10 },
      hint: nearest('sheep', null, 'Fence me in')
    },

    {
      c: 1,
      name: 'Leap to Star Market',
      icon: 'map',
      n: 1,
      have: () => (S.visited.market ? 1 : 0),
      text: 'Turn until the lilac world is in the gold ring, then press LEAP. Steer in flight to catch stardust.',
      win: { dust: 10 },
      hint: at('market')
    },
    {
      c: 1,
      name: 'Meet everyone at the market',
      icon: 'friends',
      n: 5,
      have: () => ['pip', 'purl', 'bolt', 'astra', 'skip'].filter((x) => S.met[x]).length,
      text: 'Pip sells tools, Nana Purl loves wool, Bolt improves tools, Astra teaches star powers and Skip runs the races.',
      win: { money: 200 },
      hint: () => {
        const n = ['pip', 'purl', 'bolt', 'astra', 'skip'].find((x) => !S.met[x]);
        return n ? who(n)() : null;
      }
    },
    {
      c: 1,
      name: 'Learn Moon Boots from Astra',
      icon: 'doublejump',
      n: 1,
      have: () => (S.powers.doublejump ? 1 : 0),
      text: 'Star powers cost stardust. Moon Boots let you jump a second time in mid-air.',
      win: { dust: 10 },
      hint: who('astra')
    },
    {
      c: 1,
      name: 'Jump up to Button, the little moon over Home Green',
      icon: 'gift',
      n: 1,
      have: () => (S.visited.button ? 1 : 0),
      text: 'Find Button in the sky above Home Green. Stand right underneath and jump twice. Its gravity will catch you.',
      win: { dust: 15 },
      hint: () => {
        const m = wd('button'),
          h = wd('home');
        if (P.w !== h) return { w: h, label: h.name };
        const d = m.pos.clone().sub(h.pos).normalize();
        return { ent: { pos: h.ground(d), dir: d, type: 'spot' }, label: 'Jump here!' };
      }
    },
    {
      c: 1,
      name: 'Buy shears from Pip',
      icon: 'shears',
      n: 1,
      have: () => (S.tools.shears ? 1 : 0),
      text: 'Shears cost 500 coins. Sell crops in the crate, or wood and stone to Pip.',
      win: { money: 100 },
      hint: who('pip')
    },
    {
      c: 1,
      name: 'Shear a sheep',
      icon: 'wool_meadow',
      n: 1,
      have: () => st('sheared'),
      text: 'Sheep in a pen are ready after 3 days. Stand by one and press the small Shear button. Feed them daily for Fine wool.',
      win: { money: 150, dust: 10 },
      hint: nearest('sheep', (e) => e.has, 'Shear me')
    },

    {
      c: 2,
      name: 'Leap to Ember Rock',
      icon: 'map',
      n: 1,
      have: () => (S.visited.ember ? 1 : 0),
      text: 'A small, warm world that has been asleep for a long time. The rocks there hold crystal.',
      win: { dust: 10 },
      hint: at('ember')
    },
    {
      c: 2,
      name: 'Clear Ember Rock',
      icon: 'hammer',
      n: 1,
      have: () => stage('ember'),
      text: 'Break every rock, tree and weed with the hammer. Keep the crystal!',
      win: { money: 200, crystal: 2 },
      hint: () =>
        P.w === wd('ember')
          ? nearest('prop', null, 'Clear')() || nearest('weed', null, 'Clear')()
          : { w: wd('ember'), label: 'Ember Rock' }
    },
    {
      c: 2,
      name: 'Bring Ember Rock to Soil',
      icon: 'map',
      n: 2,
      have: () => stage('ember'),
      text: 'Carry crops and wood to the star beacon. Any crops will do, so bring the cheap ones.',
      win: { money: 200, dust: 15 },
      hint: beacon('ember')
    },
    {
      c: 2,
      name: 'Harvest an Ember Pepper',
      icon: 'emberpepper',
      n: 1,
      have: () => S.grown.emberpepper || 0,
      text: 'Every world teaches you its own crop. Native crops grow all year on their home world.',
      win: { money: 250 },
      hint: at('ember')
    },
    {
      c: 2,
      name: 'Bring water to Ember Rock',
      icon: 'drop',
      n: 3,
      have: () => stage('ember'),
      text: 'Stone and wood for the works, then two nights of patience.',
      win: { dust: 25 },
      hint: beacon('ember')
    },
    {
      c: 2,
      name: 'Catch a fish',
      icon: 'rod',
      n: 1,
      have: () => st('fished'),
      text: 'Pip sells a rod for 350 coins. The shadows in the water are fish. Cast near one, wait for the bobber to go under, and pull!',
      win: { money: 200, dust: 10 },
      hint: () => (S.tools.rod ? null : who('pip')())
    },
    {
      c: 2,
      name: 'Bring another world to full Bloom',
      icon: 'bloom',
      n: 2,
      have: () => GF.blooms(),
      text: 'At Air, grow crops there until it blooms. Bloom opens every plot, and rain does your watering.',
      win: { money: 1000, dust: 40 },
      hint: work
    },

    {
      c: 3,
      name: 'Learn the Shepherd’s Whistle',
      icon: 'whistle',
      n: 1,
      have: () => (S.powers.whistle ? 1 : 0),
      text: 'Astra can teach you to call sheep. They follow you, and leap between worlds with you.',
      win: { dust: 15 },
      hint: who('astra')
    },
    {
      c: 3,
      name: 'Lead a sheep to a new world',
      icon: 'lamb',
      n: 1,
      have: () => st('led'),
      text: 'Whistle, wait for them to gather, then leap. Or pick one up and carry it.',
      win: { money: 300, dust: 15 }
    },
    {
      c: 3,
      name: 'Meet 4 breeds of sheep',
      icon: 'book',
      n: 4,
      have: () => GF.count('wild'),
      text: 'Every world has its own breed. Pet one to add it to your Flockbook.',
      win: { dust: 30 },
      hint: wild
    },
    {
      c: 3,
      name: 'Fill a sheep’s five hearts',
      icon: 'heart',
      n: 5,
      have: love,
      text: 'Pet, feed and brush the same sheep every day. Best friends sometimes give extra wool and stardust.',
      win: { dust: 30 },
      hint: nearest('sheep', (e) => e.love < 100 && e.love >= 20, 'Pet me')
    },
    {
      c: 3,
      name: 'Welcome a lamb',
      icon: 'lamb',
      n: 1,
      have: () => st('lambs'),
      text: 'Put two sheep with 3 hearts or more in the same pen and feed them. One morning there may be three.',
      win: { money: 500, dust: 30 }
    },
    {
      c: 3,
      name: 'Bring 3 worlds to Bloom',
      icon: 'bloom',
      n: 3,
      have: () => GF.blooms(),
      text: 'New worlds appear on the map as your farm level rises.',
      win: { money: 1500, dust: 50 },
      hint: work
    },

    {
      c: 4,
      name: 'Learn Long Leap',
      icon: 'longleap',
      n: 1,
      have: () => (S.powers.longleap ? 1 : 0),
      text: 'More than twice the distance. Something very large is sleeping out there.',
      win: { dust: 20 },
      hint: who('astra')
    },
    {
      c: 4,
      name: 'Visit the Great Ewe',
      icon: 'ewe',
      n: 1,
      have: () => (S.visited.ewe ? 1 : 0),
      text: 'She is the pale world past Frost Hollow and Midnight Garden. Land softly.',
      win: { dust: 25 },
      hint: at('ewe')
    },
    {
      c: 4,
      name: 'Give the Great Ewe a fleece',
      icon: 'wool_meadow',
      n: 1,
      have: () => GF.count('fleeces'),
      text: 'Twelve stone bowls stand round her, one for each wild breed. Bring any grade of wool.',
      win: { dust: 30 },
      hint: at('ewe', (w) => w.ents.find((e) => e.type === 'altar' && !S.ewe[e.breed]), 'A bowl')
    },
    {
      c: 4,
      name: 'Meet 8 breeds of sheep',
      icon: 'book',
      n: 8,
      have: () => GF.count('wild'),
      text: 'Wake more worlds to find them all.',
      win: { money: 3000, dust: 50 },
      hint: wild
    },
    {
      c: 4,
      name: 'Raise a cross-breed',
      icon: 'wool_prism',
      n: 1,
      have: () => GF.count('mixed'),
      text: 'Two different breeds, both happy, in one pen. Your Flockbook has hints about which pairs work.',
      win: { dust: 60 }
    },
    {
      c: 4,
      name: 'Bring 6 worlds to Bloom',
      icon: 'bloom',
      n: 6,
      have: () => GF.blooms(),
      text: 'The sky is getting greener.',
      win: { money: 5000, dust: 80 },
      hint: work
    },

    {
      c: 5,
      name: 'Meet all 12 wild breeds',
      icon: 'book',
      n: 12,
      have: () => GF.count('wild'),
      text: 'The last one only comes out after dark.',
      win: { dust: 100 },
      hint: wild
    },
    {
      c: 5,
      name: 'Fill all 12 bowls',
      icon: 'wool_star',
      n: 12,
      have: () => GF.count('fleeces'),
      text: 'One fleece from every wild breed.',
      win: { dust: 100 },
      hint: at('ewe', (w) => w.ents.find((e) => e.type === 'altar' && !S.ewe[e.breed]), 'A bowl')
    },
    {
      c: 5,
      name: 'Wake the Great Ewe',
      icon: 'ewe',
      n: 1,
      have: () => (S.awake ? 1 : 0),
      text: 'Stand before her and pet her nose.',
      win: {},
      hint: at('ewe', (w) => (w.face ? { pos: w.ground(w.face), dir: w.face, type: 'shop' } : null), 'Wake her')
    }
  ];

  let cache = null,
    cacheT = 0;
  Q.current = function () {
    const q = Q.LIST[S.quest];
    if (!q) return null;
    const now = performance.now();
    if (cache && cache.i === S.quest && now - cacheT < 220) return cache;
    cacheT = now;
    cache = { i: S.quest, name: q.name, icon: q.icon, n: q.n, have: q.have(), q };
    return cache;
  };
  Q.hint = function () {
    const q = Q.LIST[S.quest],
      pup = GF.pets.hint();
    if (GF.market.run) return GF.market.runHint();
    if (pup) return pup;
    if (GF.pin) return GF.pin === P.w ? null : { w: GF.pin, label: GF.pin.name };
    return q && q.hint && !GF.net.guest ? q.hint() : null;
  };
  Q.world = function () {
    const h = Q.hint();
    return h && h.w ? h.w : null;
  };
  Q.waiting = () => S.orders.some((o) => !o.done && GF.owned(o.item) >= o.n);
  Q.winText = (w) =>
    Object.keys(w)
      .map((k) => `+${GF.fmt(w[k])} ${GF.costNames[k]}`)
      .join(', ');
  const give = (w) =>
    Object.keys(w).forEach((k) => {
      if (k === 'money') GF.earn(w[k]);
      else if (k === 'dust') {
        S.dust += w[k];
      } else S.inv[k] = (S.inv[k] || 0) + w[k];
    });
  Q.check = function () {
    if (GF.net.guest) return;
    const q = Q.LIST[S.quest];
    if (!q || q.have() < q.n) return;
    S.quest++;
    cache = null;
    give(q.win);
    GF.sfx('goal');
    const nx = Q.LIST[S.quest],
      ch = nx && nx.c !== q.c;
    GF.ui.news({
      title: q.name,
      icon: q.icon,
      tag: ch ? `Chapter complete: ${Q.CHAPTERS[q.c]}` : 'Goal complete!',
      text:
        (Object.keys(q.win).length ? Q.winText(q.win) + '. ' : '') +
        (nx ? `Next: ${nx.name}.` : 'The galaxy is yours. Keep farming as long as you like.'),
      time: 4200
    });
    const el = document.getElementById('quest');
    el.classList.remove('done');
    void el.offsetWidth;
    el.classList.add('done');
    GF.save();
  };
  // Returning players skip whatever they have already done, and still get the rewards.
  Q.catchUp = function () {
    let n = 0;
    while (Q.LIST[S.quest] && Q.LIST[S.quest].have() >= Q.LIST[S.quest].n) {
      give(Q.LIST[S.quest].win);
      S.quest++;
      n++;
    }
    return n;
  };

  // ---------- badges ----------
  Q.badge = (b) => (b.stat ? st(b.stat) : GF.count(b.count));
  Q.checkBadges = function (quiet) {
    if (GF.net.guest) return 0;
    let n = 0;
    D.BADGES.forEach((b) => {
      if (S.badges[b.id] || Q.badge(b) < b.n) return;
      S.badges[b.id] = S.day;
      n++;
      if (b.dust) S.dust += b.dust;
      if (b.money) GF.earn(b.money);
      if (b.hat) S.hats[b.hat] = 1;
      if (!quiet) {
        GF.sfx('fanfare');
        GF.ui.news({
          title: b.name,
          icon: b.hat ? 'hat_' + b.hat : 'badge',
          tag: 'New badge!',
          text: `${b.note}. ${[b.dust && `+${b.dust} stardust`, b.money && `+${GF.fmt(b.money)} coins`, b.hat && `you unlocked the ${D.HATS[b.hat].name}`].filter(Boolean).join(', ')}.`
        });
      }
    });
    return n;
  };
  let t = 0;
  Q.update = (dt) => {
    t += dt;
    if (t < 0.5) return;
    t = 0;
    Q.check();
    Q.checkBadges();
  };
})((window.GF = window.GF || {}));
