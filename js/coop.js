/* Galaxy Farm: the coop. A little place of its own that you step into, where the day slows down; the animals that live in it;
   their eggs; and the nests on other worlds. Who lives there is kept in S.coop and saved. Where each one is standing is not:
   every phone moves them about by itself, so nothing has to be sent between friends. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, damp, rand, pick, chance, rng, hash } = GF,
    D = GF.data,
    G = GF.gfx,
    U = G.U,
    W = GF.worlds,
    T = GF.things,
    S = GF.S,
    P = GF.player,
    act = GF.act;
  const C = (GF.coop = { world: null, list: [], dirty: true });
  const _v = new V3(),
    _u = new V3(),
    _n = new V3(),
    _p = new V3(),
    _h = new V3(),
    _q = new THREE.Quaternion(),
    _q2 = new THREE.Quaternion(),
    _b = new THREE.Matrix4(),
    _m = new THREE.Matrix4(),
    _l = new THREE.Matrix4(),
    _hd = new THREE.Matrix4(),
    _e = new THREE.Euler(),
    _s = new V3(),
    YUP = new V3(0, 1, 0);
  const away = (a, b, w) => a.distanceTo(b) * w.r,
    NESTS = 6;

  // ---------- the room ----------
  const DEF = {
    id: 'coop',
    name: 'The Coop',
    pos: [0, 2600, 0],
    r: 7.2,
    hills: 0.1,
    shape: 'straw',
    gravity: 1,
    climate: 'summer',
    col: {
      dirt: [0xc98f3a, 0xb07a30],
      grass: [0xe6c268, 0xd6ab50, 0xf7e09a],
      sand: 0xc9a06a,
      water: [0x8fe8ee, 0x2f8fd0],
      air: 0xffd9a0
    }
  };
  const build = W.build;
  W.build = function () {
    build();
    const w = (C.world = new W.World(DEF, 'inside'));
    w.found = false; // only there while you are in it
    W.list.push(w);
    W.by.coop = w;
  };
  C.inside = () => !!C.world && P.w === C.world;
  // Anyone in there slows the day down for everybody.
  C.slowNow = () => {
    if (C.inside()) return true;
    for (const o of GF.net.others.values()) if (o.m && o.m.w === 'coop') return true;
    return false;
  };
  // How fast the clock runs. In co-op the owner sets it.
  GF.clockRate = () => (GF.net.guest ? GF.net.rate || 1 : (GF.calm() ? D.CALM.day : 1) / (C.slowNow() ? D.COOP.slow : 1));

  C.layout = function () {
    const w = C.world,
      c = new V3(0, 1, 0),
      at = (a, d) => T.step(w, c, a, d),
      fit = (fit, d, to, o) => T.add(w, 'fit', d, Object.assign({ fit, m: fit, q: T.facing(d, to || c) }, o));
    w.addPond(at(3.9, 13.5), 2.3, { fill: 1, seed: 2.2, depth: 0.6 });
    C.door = fit('coop_door', at(0, 4.6), c, { solid: 0.9, size: 1.2, ph: 1.3, pr: 1.4 });
    C.feeder = fit('trough', at(1.25, 3.4), c, { solid: 0.8, size: 1.0, ph: 0.5, pr: 1.2 });
    C.nest = fit('warmnest', at(5.1, 3.5), c, { solid: 0.75, size: 1.0, ph: 0.6, pr: 1.2 });
    fit('coop_clock', at(2.1, 5.6), c, { solid: 0.6, size: 0.8, ph: 1.6, pr: 1.1 });
    fit('coop_roost', at(4.15, 6.0), c, { solid: 0.8, size: 1.2, ph: 0.8, pr: 0.9 });
    C.nests = [];
    for (let i = 0; i < NESTS; i++)
      C.nests.push(
        fit('strawnest', at(2.62 + i * 0.235, 5.0 + (i % 2) * 1.25), c, { slot: i, solid: 0.3, size: 0.6, ph: 0.3, pr: 0.75 })
      );
    [
      [0.55, 6.2, 0.4, 0],
      [0.72, 7.6, 1.2, 0],
      [5.75, 6.3, 2.2, 0],
      [1.2, 10.5, 0.8, 0],
      [3.0, 12.2, 2.6, 0],
      [5.2, 11, 0.2, 0],
      [0.55, 6.25, 0.9, 0.7]
    ].forEach(([a, d, yaw, lift]) =>
      T.add(w, 'fit', at(a, d), {
        fit: 'haybale',
        m: 'haybale',
        yaw,
        lift,
        solid: lift ? 0 : 0.72,
        size: 0.9,
        ph: 0.4,
        pr: 0.01
      })
    );
    [
      [0.9, 1.6],
      [2.9, 8],
      [5.0, 9],
      [1.0, 14],
      [4.4, 17.5]
    ].forEach(([a, d]) =>
      T.add(w, 'fit', at(a, d), { fit: 'coop_lamp', m: 'coop_lamp', lift: 6.6, solid: 0, size: 0.01, pr: 0.01, scenery: true })
    );
    w.reshape();
  };

  // The coop you built, wherever it stands.
  C.ent = function () {
    for (const w of W.list) {
      if (!w.farmable) continue;
      const e = w.ents.find((x) => x.kind === 'coop');
      if (e) return e;
    }
    return null;
  };
  const front = (e, d) => GF.walkDir(e.dir, GF.flatten(_v.set(0, 0, 1).applyQuaternion(e.q), e.dir).normalize(), d, e.w.r);
  // Where you stand when you come out again.
  C.outside = function () {
    const e = C.ent();
    if (!e) return null;
    const d = front(e, 2.9);
    return { w: e.w, d, l: GF.flatten(d.clone().sub(e.dir), d).normalize().applyAxisAngle(d, 1.25) };
  };
  // An egg-shaped hole closes, something changes, and it opens again.
  let wiping = false,
    dark = 0;
  function wipe(fn) {
    if (wiping) return;
    wiping = true;
    P.busy = true;
    P.input.x = P.input.y = 0;
    const d = document.createElement('div');
    d.id = 'eggwipe';
    d.innerHTML = '<i></i>';
    document.body.appendChild(d);
    void d.offsetWidth;
    d.className = 'shut';
    setTimeout(() => {
      try {
        fn();
      } finally {
        setTimeout(() => {
          d.className = '';
          if (!GF.ui.sheetOpen()) P.busy = !!P.cam.title;
          setTimeout(() => {
            d.remove();
            wiping = false;
          }, 430);
        }, 90);
      }
    }, 400);
  }
  C.goIn = function () {
    const w = C.world;
    w.found = true;
    dark = GF.isNight() ? 1 : 0;
    const d = GF.walkDir(C.door.dir, GF.flatten(_v.copy(YUP).sub(C.door.dir), C.door.dir).normalize(), 1.9, w.r);
    P.spawn(w, d, GF.flatten(YUP.clone().sub(d), d).normalize().applyAxisAngle(d, -0.85)); // the door beside you, not in front of the camera
    P.target = P.lock = null;
    GF.pets.toYou();
    W.makeCover(w);
    GF.mood();
    GF.net.moved = true;
  };
  C.goOut = function () {
    const o = C.outside();
    if (!o) {
      GF.goHome();
      C.world.found = false;
      return;
    }
    P.spawn(o.w, o.d, o.l);
    C.world.found = false;
    GF.pets.toYou();
    W.makeCover(o.w);
    GF.mood();
    GF.net.moved = true;
  };
  C.enter = function () {
    if (wiping || P.leap || P.busy) return;
    if (GF.sheep.carried) return GF.toast(`Put ${GF.sheep.carried.name} down first.`, 'lamb');
    if (GF.market.run) return GF.toast('Finish your star run first.', 'b_coop');
    GF.sfx('door');
    wipe(() => {
      C.goIn();
      GF.sfx('slow');
      GF.ui.arrive(C.world);
      GF.ui.tray();
      GF.ui.refresh();
      GF.ui.once('coop', () =>
        GF.ui.news({
          title: 'Time is slow in here',
          icon: 'slow',
          text: `The day goes by ${D.COOP.slow} times slower. Stay as long as you like.`
        })
      );
    });
  };
  C.leave = function () {
    if (wiping || P.busy) return;
    GF.sfx('door');
    wipe(() => {
      C.goOut();
      GF.ui.arrive(P.w);
      GF.ui.tray();
      GF.ui.refresh();
    });
  };
  // The sun stays put in here, so nothing swings about.
  C.sunTime = () => (GF.isNight() ? Math.PI + 1.25 : 1.25);
  // Lamplight, warm by day and low by night.
  C.light = function (dt) {
    const n = (U.uNight.value = dark = damp(dark, GF.isNight() ? 1 : 0, 1.5, dt));
    U.uSunCol.value.setRGB(0.96 - n * 0.5, 0.82 - n * 0.52, 0.62 - n * 0.4);
    U.uSkyCol.value.setRGB(0.48 - n * 0.2, 0.4 - n * 0.17, 0.4 - n * 0.02);
    U.uGndCol.value.setRGB(0.32 - n * 0.14, 0.22 - n * 0.08, 0.22 + n * 0.02);
    U.uRimCol.value.setRGB(1, 0.78, 0.5);
  };

  // ---------- who lives here ----------
  const spec = (b) => D.BIRDS[b.k] || D.BIRDS.hen,
    young = (b) => b.age < D.COOP.young;
  C.young = young;
  C.spec = spec;
  C.byId = (id) => S.coop.birds.find((b) => b.id === +id);
  C.room = () => D.COOP.room[S.coop.size] || D.COOP.room[0];
  C.icon = (b) => (young(b) ? 'chick_' : 'bird_') + b.k + (b.c || '');
  C.look = (b) => (spec(b).lookNames ? spec(b).lookNames[b.c || 0] + ' ' : '') + spec(b).name;
  C.status = (b) =>
    young(b)
      ? `Just a baby. Grown in ${GF.plural(D.COOP.young - b.age, 'day')}`
      : b.fed === S.day
        ? 'Well fed. There will be an egg tomorrow'
        : 'Had no breakfast, so no egg tomorrow';
  C.name = () => {
    const used = new Set(S.coop.birds.map((b) => b.n)),
      free = D.BIRD_NAMES.filter((n) => !used.has(n));
    return free.length ? pick(free) : pick(D.BIRD_NAMES) + ' II';
  };
  const add = (k, c, age) => {
    const b = { id: S.coop.next++, k, c: c || 0, n: C.name(), love: 0, age: age || 0, fed: S.day, pet: 0, since: S.day };
    S.coop.birds.push(b);
    if (!S.coop.seen[k]) {
      S.coop.seen[k] = S.day;
      GF.emit('stat', 'birds');
    }
    C.dirty = true;
    return b;
  };
  C.add = add;
  const randomLook = (k) => Math.floor(Math.random() * D.BIRDS[k].looks.length);
  // The first time you build one, two chicks move in.
  C.opened = function () {
    if (S.coop.built) return;
    S.coop.built = S.day;
    S.coop.hay = 12;
    add('hen', 0);
    add('hen', 1);
    GF.ui.news({
      title: 'Your coop is open!',
      icon: 'b_coop',
      tag: 'New neighbours',
      text: 'Two chicks have already moved in. Step inside and say hello.'
    });
  };

  // ---------- eggs, food and care ----------
  // laid: { k: whose egg, s: which nest }
  const laidIn = (slot) => S.coop.laid.filter((x) => x.s === slot).map((x) => x.k);
  act.takeEggs = function ({ slot }) {
    const mine = laidIn(slot);
    if (!mine.length) return;
    S.coop.laid = S.coop.laid.filter((x) => x.s !== slot);
    const kinds = {};
    mine.forEach((k) => {
      GF.add('egg_' + k);
      kinds[k] = (kinds[k] || 0) + 1;
    });
    GF.track('eggs', mine.length);
    const e = C.nests[slot];
    Object.keys(kinds).forEach((k, i) => GF.ui.float(e, `+${kinds[k]} ${D.BIRDS[k].egg}`, 'egg_' + k, i * 0.9));
    T.hit(e);
    GF.sfx('harvest');
    GF.sync();
  };
  act.takeAllEggs = function () {
    const n = S.coop.laid.length;
    if (!n) return;
    S.coop.laid.forEach((x) => GF.add('egg_' + x.k));
    S.coop.laid = [];
    GF.track('eggs', n);
    GF.sfx('harvest');
    GF.toast(`${GF.plural(n, 'egg')} in your bag.`, 'egg_hen');
    GF.sync();
  };
  act.fillFeeder = function () {
    const room = D.COOP.holds - S.coop.hay,
      n = Math.min(room, S.bag.fodder || 0);
    if (!room) return GF.toast('The feeder is full.', 'fodder');
    if (!n) return GF.toast('No fodder in your bag. Grow grass, or cut wild grass.', 'fodder');
    GF.take('fodder', n);
    S.coop.hay += n;
    let fed = 0;
    // anyone who missed breakfast eats now
    S.coop.birds.forEach((b) => {
      if (b.fed === S.day || S.coop.hay < 1) return;
      S.coop.hay--;
      b.fed = S.day;
      fed++;
    });
    T.hit(C.feeder);
    GF.sfx('munch');
    GF.ui.float(C.feeder, `${S.coop.hay} of ${D.COOP.holds}`, 'fodder');
    if (fed) C.call();
    GF.sync();
  };
  act.petBird = function ({ id }) {
    const b = C.byId(id),
      e = C.list.find((x) => x.b && x.b.id === +id);
    if (!b) return;
    if (e) C.cheer(e, b.pet === S.day ? 1 : 5);
    if (b.pet === S.day) return;
    b.pet = S.day;
    GF.track('birdpets');
    love(b, D.BIRD_LOVE.pet);
    GF.sync();
  };
  const hearts = (b) => Math.floor(b.love / 20);
  function love(b, n, quiet) {
    const was = hearts(b);
    b.love = clamp(b.love + n, 0, 100);
    if (hearts(b) > was && !quiet) GF.toast(`${b.n} likes you more! ${'♥'.repeat(hearts(b))}`, 'heart');
  }
  act.nameBird = function ({ id, name }) {
    const b = C.byId(id);
    if (b)
      b.n =
        String(name || '')
          .slice(0, 14)
          .trim() || b.n;
    GF.sync();
  };
  C.thanks = (b) => Math.round((40 + spec(b).sell * 2 + b.love) / 5) * 5;
  act.rehomeBird = function ({ id }) {
    const b = C.byId(id);
    if (!b || S.coop.birds.length < 2) return;
    const n = C.thanks(b);
    S.coop.birds = S.coop.birds.filter((x) => x !== b);
    C.dirty = true;
    GF.earn(n);
    GF.sfx('good');
    GF.toast(`${b.n} is off to a lovely new home. +${n} coins`, 'heart');
    GF.sync();
  };
  act.growCoop = function () {
    const c = D.COOP.grow[S.coop.size + 1];
    if (!c) return;
    if (!GF.canPay(c)) return GF.toast(`You need ${GF.missing(c)}.`, 'build');
    GF.pay(c);
    S.coop.size++;
    GF.sfx('build');
    GF.toast(`More room! The coop now holds ${C.room()}.`, 'b_coop');
    GF.sync();
  };
  act.private.add('rehomeBird').add('growCoop');

  // ---------- keeping eggs warm ----------
  C.full = () => S.coop.birds.length + S.coop.warm.length >= C.room();
  act.warmEgg = function ({ k }) {
    const c = S.coop;
    if (!D.BIRDS[k] || !S.coop.built) return;
    if (c.warm.length >= D.COOP.warm) return GF.toast('The warm nest is full.', 'x_nest');
    if (C.full()) return GF.toast(`The coop has room for ${C.room()}. Make more room in the Flockbook.`, 'b_coop');
    if (!GF.take('egg_' + k)) return;
    c.warm.push({ k, c: randomLook(k), d: D.COOP.hatch });
    GF.sfx('good');
    GF.toast(`Tucked in. It hatches in ${GF.plural(D.COOP.hatch, 'day')}.`, 'egg_' + k);
    GF.sync();
  };
  act.hatch = function ({ i }) {
    const c = S.coop,
      x = c.warm[i];
    if (!x || x.d > 0) return;
    c.warm.splice(i, 1);
    const isNew = !c.seen[x.k],
      b = add(x.k, x.c);
    GF.track('hatched');
    refresh();
    const e = C.list.find((o) => o.b === b),
      n = C.nest;
    if (e) {
      put(e, n.w, GF.walkDir(n.dir, _v.copy(YUP).sub(n.dir), 1.3, n.w.r));
      e.joy = 2.2;
    }
    G.burst(_p.copy(n.pos).addScaledVector(n.dir, 0.7), n.dir, 18, {
      col: [D.BIRDS[x.k].shell, 0xffffff, D.BIRDS[x.k].dots],
      kind: 'flake',
      size: 0.3,
      end: 0.1,
      rise0: 2,
      rise: 5,
      out: 2.4,
      fall: 9,
      life: 0.9
    });
    GF.sfx('hatch');
    if (isNew) GF.sfx('fanfare');
    C.hatched = { id: b.id, isNew };
    GF.sync();
  };
  C.hatchNow = function (i) {
    act.call('hatch', { i });
    const h = C.hatched;
    C.hatched = null;
    if (h && !GF.net.guest)
      setTimeout(() => (GF.panels.open('hatched', h.id), h.isNew && (S.coop.birds.find((b) => b.id === h.id) || {})), 700);
  };
  C.ready = () => S.coop.warm.findIndex((x) => x.d <= 0);

  // ---------- nests on other worlds ----------
  // Every restored world has a nest with an egg from there. A few days after you take it, there is a new one.
  const kindOn = (w) => Object.keys(D.BIRDS).find((k) => D.BIRDS[k].world === w.id && k !== 'hen'),
    due = (w) =>
      w.farmable && w.stage >= 3 && !!kindOn(w) && (S.coop.got[w.id] === undefined || S.day - S.coop.got[w.id] >= D.COOP.nest);
  C.nestDue = due;
  function nestHere() {
    const w = P.w;
    if (P.leap || P.cam.title || !w.farmable) return;
    const e = w.ents.find((x) => x.type === 'nest'),
      want = due(w);
    if (e && !want) T.remove(e);
    if (e || !want) return;
    const r = rng(hash(w.id) + S.day),
      d = T.freeSpot(w, 0.7, {
        rnd: r,
        slope: 0.5,
        tries: 60,
        awayFrom: w.beacon ? w.beacon.dir : undefined,
        away: Math.min(9, w.r * 0.8)
      });
    if (!d) return;
    T.add(w, 'nest', d, { id: -80000 - W.list.indexOf(w), k: kindOn(w), yaw: 1, pop: true });
    W.trimCover();
    GF.ui.once('nest', () =>
      GF.ui.news({
        title: 'Something in the grass',
        icon: 'x_nest',
        tag: 'A nest!',
        text: `There is an egg somewhere on ${w.name}. Look for the sparkles.`
      })
    );
  }
  act.takeNest = function ({ w: wid }) {
    const w = W.by[wid];
    if (!w || !due(w)) return;
    const k = kindOn(w),
      e = w.ents.find((x) => x.type === 'nest');
    S.coop.got[w.id] = S.day;
    GF.add('egg_' + k);
    GF.track('nests');
    if (e) {
      GF.ui.float(e, '+1 ' + D.BIRDS[k].egg, 'egg_' + k);
      T.remove(e);
    }
    GF.sfx('good');
    GF.toast(
      S.coop.built ? `Keep it warm in your coop and see who comes out.` : `It feels warm. Build a Chicken Coop to hatch it.`,
      'egg_' + k
    );
    GF.sync();
  };

  // ---------- a new day ----------
  C.newDay = function (news) {
    const c = S.coop;
    if (!c.built) return;
    let hungry = 0;
    c.birds.forEach((b) => {
      const ate = b.fed === S.day - 1,
        grown = !young(b);
      b.age++;
      if (grown && ate && c.laid.length < 60) {
        const egg = { k: b.k, s: b.id % NESTS };
        c.laid.push(egg);
        if (b.love >= 100 && chance(0.3)) c.laid.push(Object.assign({}, egg));
      }
      if (!grown && !young(b)) news.push(`${b.n} is all grown up!`);
      // breakfast
      if (c.hay > 0) {
        c.hay--;
        b.fed = S.day;
        love(b, D.BIRD_LOVE.fed, true);
      } else hungry++;
    });
    if (c.laid.length) news.push(`${GF.plural(c.laid.length, 'egg')} in the coop.`);
    if (hungry) news.push(`The coop feeder is empty. ${GF.plural(hungry, 'bird')} had no breakfast.`);
    c.warm.forEach((x) => {
      if (--x.d === 0) news.push(`An egg in the warm nest is wobbling!`);
    });
    C.dirty = true;
  };

  // ---------- their bodies ----------
  function put(e, w, dir) {
    if (e.w !== w) {
      const i = e.w.ents.indexOf(e);
      if (i >= 0) e.w.ents.splice(i, 1);
      e.w = w;
      w.ents.push(e);
    }
    e.dir.copy(dir).normalize();
    T.seat(e);
    e.vis.copy(e.pos);
    GF.flatten(e.f, e.dir);
    if (e.f.lengthSq() < 1e-6) e.f.copy(GF.tangents(e.dir)[0]);
    e.f.normalize();
    GF.stand(e.dir, e.f, e.vq);
    e.goal = null;
    e.mode = 'idle';
    e.until = rand(0.4, 2);
    e.going = null;
  }
  const spot = (w, near, far) => {
    for (let i = 0; i < 20; i++) {
      const d = T.step(w, near, rand(TAU), rand(0.5, far));
      if (
        !w.basinAt(d, 0.1) &&
        !w.ents.some((x) => x.solid && away(x.dir, d, w) < x.solid * (x.type === 'prop' ? x.s : 1) + 0.25)
      )
        return d;
    }
    return near.clone();
  };
  function refresh() {
    C.dirty = false;
    const keep = new Map();
    C.list.forEach((e) => keep.set(e.bid, e));
    C.list = S.coop.birds.map((b) => {
      let e = keep.get(b.id);
      if (e && T.byId.get(e.id) === e) {
        keep.delete(b.id);
        e.b = b;
        return e;
      }
      e = T.add(C.world, 'bird', spot(C.world, YUP, 6), { id: -90000 - b.id, bid: b.id });
      e.b = b;
      e.f = GF.tangents(e.dir)[0].clone().applyAxisAngle(e.dir, rand(TAU));
      e.vis = e.pos.clone();
      e.vq = GF.stand(e.dir, e.f, new THREE.Quaternion());
      e.mode = 'idle';
      e.until = rand(0.5, 4);
      e.go = e.peck = e.flap = e.nap = e.y = e.vy = e.swim = 0;
      e.step = rand(TAU);
      return e;
    });
    keep.forEach((e) => T.byId.get(e.id) === e && T.remove(e, 'now'));
  }
  C.cheer = function (e, n) {
    G.burst(_p.copy(e.vis).addScaledVector(e.dir, 1), e.dir, n, {
      col: 0xff6f9a,
      kind: 'heart',
      size: 0.28,
      end: 0.16,
      rise0: 0.8,
      rise: 1.6,
      out: 0.6,
      life: 1
    });
    e.joy = 1.1;
    say(e, true);
  };
  const VOICE = {
    duck: 'quack',
    owl: 'hoot',
    penguin: 'quack',
    flamingo: 'quack',
    bunny: 'sniff',
    silkie: 'hoot',
    bumble: 'peep',
    runner: 'peep'
  };
  let hush = 0;
  function say(e, loud) {
    const now = U.uTime.value;
    if (!loud && now - hush < 1.8 && now >= hush) return; // not all at once
    hush = now;
    const b = spec(e.b),
      y = young(e.b);
    GF.sfx(y ? 'peep' : VOICE[e.b.k] || 'cluck', {
      pitch: (y ? 1.15 : b.pitch) * (0.94 + (e.bid % 7) * 0.02),
      far: loud ? 0 : 0.55
    });
    GF.ui.bubble(e, y ? 'Peep!' : b.say);
  }
  // Everyone runs to the feeder.
  C.call = () =>
    C.list.forEach((e) => {
      if (e.w !== C.world) return;
      e.goal = spot(C.world, C.feeder.dir, 1.7);
      e.mode = 'walk';
      e.until = 6;
      e.hurry = 2.4;
    });
  // By day, and when it is dry, about half of them are out on the grass. Once you step inside they all come in to you.
  const outing = (e, home) => {
    if (!home || young(e.b) || C.inside() || home.w.raining || home.w.stage < 2) return false;
    if (S.time < 0.22 || S.time > Math.PI * 0.94) return false;
    return (hash('o' + e.bid) + Math.floor(S.time * 1.6 + e.bid * 0.37)) % 2 === 0;
  };
  let inT = 0;
  C.update = function (dt) {
    if (!S.coop || !C.world) return;
    if (C.dirty || C.list.length !== S.coop.birds.length || (C.list[0] && C.list[0].b !== S.coop.birds[0])) refresh();
    if ((C.nt = (C.nt || 0) - dt) <= 0) {
      C.nt = 0.5;
      nestHere();
    }
    const home = C.ent(),
      inside = C.inside();
    inT -= dt;
    if (inside) motes(dt);
    for (const e of C.list) {
      const out = e.w !== C.world;
      if (out && (!home || home.w !== e.w)) {
        put(e, C.world, spot(C.world, YUP, 6)); // the coop was taken down
        continue;
      }
      const want = outing(e, home);
      if (!out && want && inT <= 0) {
        put(e, home.w, front(home, 1.9));
        e.f.copy(e.dir).sub(home.dir);
        GF.flatten(e.f, e.dir).normalize();
        e.goal = spot(home.w, home.dir, D.COOP.out);
        e.mode = 'walk';
        e.until = 7;
        e.vy = 3;
        inT = rand(0.5, 1.4);
      } else if (out && inside) {
        // in through the door, one after another
        if (inT <= 0) {
          put(e, C.world, GF.walkDir(C.door.dir, _v.copy(YUP).sub(C.door.dir), 1.2, C.world.r));
          e.goal = spot(C.world, YUP, 4);
          e.mode = 'walk';
          e.until = 6;
          e.vy = 3;
          inT = 0.35;
          say(e);
        }
        continue;
      } else if (out && !want && !e.going) {
        e.going = true;
        e.goal = front(home, 1.6);
        e.mode = 'walk';
        e.until = 20;
      }
      if (e.w !== P.w && e.w.camDist > 60) {
        // nobody is looking
        if (e.going) put(e, C.world, spot(C.world, YUP, 6));
        continue;
      }
      if (e.w === C.world && !inside) continue;
      live(e, dt, home);
    }
  };
  function live(e, dt, home) {
    const w = e.w,
      b = spec(e.b),
      y = young(e.b),
      night = GF.isNight(),
      wet = b.swims && !!w.waterAt(e.dir),
      t = U.uTime.value;
    e.until -= dt;
    if (e.joy > 0) e.joy -= dt;
    let moving = false,
      sp = (b.fast && !y ? 2.1 : b.tall ? 0.85 : 1.25) * (e.hurry || 1);
    if (e.until <= 0) {
      e.hurry = 1;
      if (e.going) {
        put(e, C.world, spot(C.world, YUP, 6));
        return;
      }
      const sleepy = night && !b.owl;
      if (sleepy && e.mode !== 'nap') {
        e.mode = 'nap';
        e.until = rand(20, 50);
      } else if (e.mode === 'walk' && !chance(0.25)) {
        e.mode = wet ? 'idle' : chance(0.62) ? 'peck' : 'idle';
        e.until = rand(1.5, 4.5);
      } else {
        e.mode = 'walk';
        e.until = rand(2, 5);
        const P1 = P.w === w && !P.leap && e.b.love >= 40 && chance(0.4);
        // swimmers look for water, friends look for you
        if (P1) e.goal = spot(w, P.dir, 2);
        else if (b.swims && !y && chance(0.5) && w.ponds.length && away(w.ponds[0].dir, e.dir, w) < 14)
          e.goal = T.step(w, w.ponds[0].dir, rand(TAU), rand(0, w.ponds[0].r * 0.6));
        else if (home && w === home.w) e.goal = spot(w, home.dir, D.COOP.out);
        else e.goal = spot(w, e.dir, 4.5);
      }
    }
    if (e.mode === 'nap' && !night) e.until = Math.min(e.until, rand(0, 2));
    if (e.mode === 'walk' && e.goal) {
      _v.copy(e.goal).sub(e.dir);
      const d = _v.length() * w.r;
      if (d < 0.25) {
        e.until = 0;
        if (e.going) e.until = -1;
      } else {
        GF.flatten(_v, e.dir).normalize();
        if (!b.swims || y)
          // round the water, not through it
          for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
            _u.copy(_v).applyAxisAngle(e.dir, a * (e.bid % 2 ? 1 : -1));
            if (w.basinAt(GF.walkDir(e.dir, _u, 0.9, w.r, _h), -0.2) && !w.basinAt(e.dir, -0.2)) continue;
            _v.copy(_u);
            break;
          }
        e.f.lerp(_v, 1 - Math.exp(-dt * 6));
        GF.flatten(e.f, e.dir).normalize();
        GF.walkDir(e.dir, e.f, Math.min(sp * dt, d), w.r, e.dir);
        moving = true;
      }
    }
    for (const x of w.ents) {
      if (x === e) continue;
      const o = x.type === 'bird',
        r = o ? 0.26 * (size(e) + size(x)) : x.solid ? x.solid * (x.type === 'prop' ? x.s : 1) + 0.2 : 0;
      if (!r || (e.going && x.kind === 'coop')) continue;
      const d = away(x.dir, e.dir, w);
      if (d >= r) continue;
      _u.copy(e.dir).sub(x.dir);
      GF.flatten(_u, x.dir);
      if (_u.lengthSq() < 1e-9) _u.copy(e.f);
      if (o) GF.walkDir(e.dir, GF.flatten(_u, e.dir).normalize(), (r - d) * Math.min(1, dt * 5), w.r, e.dir);
      else {
        GF.walkDir(x.dir, _u.normalize(), r, w.r, e.dir);
        if (e.mode === 'walk' && chance(dt * 1.5) && !e.going) e.until = 0;
      }
    }
    GF.flatten(e.f, e.dir).normalize();
    // pose
    const k = (n, v, s) => (e[n] = damp(e[n] || 0, v, s, dt));
    k('go', moving && !wet ? 1 : 0, 10);
    k('swim', wet ? 1 : 0, 6);
    k('peck', e.mode === 'peck' ? (Math.sin(t * 2.1 + e.ph0) > -0.35 ? 0.55 + 0.45 * Math.sin(t * 11 + e.ph0) : 0) : 0, 18);
    k('nap', e.mode === 'nap' ? 1 : 0, 3);
    k('flap', e.joy > 0 || e.y > 0.05 ? 1 : 0, 9);
    e.step += dt * (b.hops || b.floaty ? 7 : 9 + sp * 3) * (moving ? 1 : 0);
    if (e.joy > 0 && e.y <= 0 && chance(dt * 7)) e.vy = 3.2;
    if (moving && (b.hops || b.floaty) && e.y <= 0) e.vy = b.floaty ? 2 : 2.5;
    if (e.vy || e.y > 0) {
      e.vy -= (b.floaty ? 7 : 15) * dt;
      e.y += e.vy * dt;
      if (e.y <= 0) e.y = e.vy = 0;
    }
    T.seat(e);
    const wt = b.swims && w.waterAt(e.dir);
    if (wt) {
      e.pos.addScaledVector(e.dir, Math.max(0, wt.depth - 0.1));
      if (moving && chance(dt * 1.5)) w.ripple(wt.body, e.pos);
    }
    e.vis.lerp(e.pos, 1 - Math.exp(-dt * 18));
    e.vq.slerp(GF.stand(e.dir, e.f, _q), 1 - Math.exp(-dt * 9));
    if (w !== P.w) return;
    if (e.mode === 'nap' && chance(dt * 0.35))
      G.spark({
        p: _p.copy(e.vis).addScaledVector(e.dir, 0.9),
        v: _v.copy(e.dir).multiplyScalar(0.45),
        life: 2.2,
        size: 0.15,
        end: 0.32,
        kind: 'zed',
        col: 0xe6e0ff,
        wob: 0.15
      });
    else if (e.mode !== 'nap' && chance(dt * 0.022)) say(e);
    if (b.glow && chance(dt * 1.6))
      G.spark({
        p: _p.copy(e.vis).addScaledVector(e.dir, 0.7),
        v: _v.copy(e.dir).multiplyScalar(0.8),
        life: 1,
        size: 0.11,
        col: 0xffa23e,
        light: 1,
        wob: 0.15
      });
  }
  const size = (e) => (young(e.b) ? 0.78 + 0.1 * e.b.age : 1);
  // Dust in the lamplight, and now and then a feather on its slow way down.
  function motes(dt) {
    if (!chance(dt * 7)) return;
    GF.tangents(P.up, _u, _n);
    _p.copy(P.pos).addScaledVector(_u, rand(-8, 8)).addScaledVector(_n, rand(-8, 8)).addScaledVector(P.up, rand(1, 6));
    G.spark({
      p: _p,
      v: _v.copy(P.up).multiplyScalar(rand(-0.12, 0.05)),
      life: 5,
      size: 0.09,
      end: 0.09,
      a: 0.75,
      col: 0xffe6a8,
      light: 1,
      wob: 0.7,
      fadeIn: 1.4
    });
    if (C.fall === undefined || C.fall.t <= 0) {
      const a = rand(TAU);
      C.fall = {
        t: 9,
        p: P.pos
          .clone()
          .addScaledVector(_u, Math.cos(a) * rand(2, 5))
          .addScaledVector(_n, Math.sin(a) * rand(2, 5))
          .addScaledVector(P.up, 5.5),
        up: P.up.clone()
      };
    }
  }

  // ---------- drawing ----------
  const at = (m, x, y, z, rx, ry, rz, s) =>
    m.compose(_s.set(x, y, z), _q2.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, 'YXZ')), _h.setScalar(s || 1));
  // o: go, step, peck, nap, flap, swim, all 0..1 except step
  C.DRAW = function (b, root, o, t) {
    const d = D.BIRDS[b.k],
      id = b.k + (b.c || ''),
      go = o.go || 0,
      peck = o.peck || 0,
      nap = o.nap || 0,
      flap = o.flap || 0,
      swim = o.swim || 0,
      st = o.step || 0,
      wad = Math.sin(st) * go;
    if (o.young) {
      at(_l, 0, Math.abs(wad) * 0.05 - nap * 0.05, 0, peck * 0.7, 0, wad * 0.16 + Math.sin(t * 22) * flap * 0.12);
      G.draw('chick_' + id, _m.copy(root).multiply(_l));
      return;
    }
    const low = Math.max(nap, swim * 0.9) * d.leg * 0.95,
      tall = d.tall || d.owl;
    at(_l, 0, Math.abs(wad) * 0.035 - low, 0, 0, 0, wad * (tall ? 0.15 : 0.05));
    _b.copy(root).multiply(_l);
    // the body tips forward from the legs
    at(_l, 0, d.y0, 0, peck * (tall ? 0.35 : 0.28));
    _hd
      .copy(_b)
      .multiply(_l)
      .multiply(at(_l, 0, -d.y0, 0));
    G.draw('bird_' + id, _hd);
    const n = nap,
      bob = Math.sin(st * 2) * 0.05 * go * (tall ? 0 : 1);
    at(_l, 0, d.at[0], d.at[1] + bob, peck * (tall ? 0.5 : 1.1) + n * 0.25, o.turn || 0, n * 0.25);
    _m.copy(_hd).multiply(_l);
    if (d.leg > 0.4) _m.copy(_hd).multiply(at(_l, 0, d.at[0], d.at[1] + bob, peck * 1.9 + n * 0.4, o.turn || 0, 0)); // a long neck reaches the ground
    G.draw('birdhead_' + id, _m);
    if (o.shut || nap > 0.6)
      G.draw(d.owl ? 'birdlid_owl' : 'birdlid', _m.multiply(at(_l, 0, d.hy, d.hz, 0, 0, 0, d.hr / 0.185)), C.lid(b));
    [-1, 1].forEach((s) => {
      if (swim < 0.6 && nap < 0.7) {
        const hop = d.hops ? 0 : Math.sin(st + (s > 0 ? Math.PI : 0)) * 0.75 * go,
          one = b.k === 'flamingo' && s > 0 && !go && !flap && (t * 0.13 + (o.ph0 || 0)) % 1 > 0.35 ? 1 : 0;
        G.draw(
          'birdleg_' + id,
          _m
            .copy(_b)
            .multiply(at(_l, s * (b.k === 'bunny' ? 0.14 : 0.1), d.leg + 0.02 + one * 0.16, one * 0.05, hop + one * 0.5, 0, 0))
        );
      }
      if (b.k !== 'bunny') {
        const buzz = b.k === 'bumble' ? 0.35 + Math.abs(Math.sin(t * 34)) * 0.8 : 0,
          f = Math.max(buzz, flap * (0.5 + 0.5 * Math.sin(t * 26 + s)) * 1.25);
        at(
          _l,
          s * (tall ? 0.27 : 0.27),
          d.y0 + (tall ? 0.16 : 0.07),
          tall ? 0 : 0.12,
          0,
          tall ? 0 : -s * f * 0.9,
          s * (tall ? f * 0.9 + 0.1 : f * 0.7)
        );
        _m.copy(_hd).multiply(_l);
        G.draw('birdwing_' + id, _m);
      }
    });
  };
  const LID = {};
  C.lid = (b) => LID[b.k + b.c] || (LID[b.k + b.c] = new THREE.Color(D.BIRDS[b.k].head || D.BIRDS[b.k].looks[b.c || 0][0]));
  C.draw = function () {
    const w = C.world;
    if (!w) return;
    w.found = P.w === w && !P.cam.title;
    const t = U.uTime.value;
    if (w.found) {
      G.put('coop_dome', w.pos, _q.identity(), 1);
      // the clock: one slow hand, one slow pendulum
      const e = w.ents.find((x) => x.fit === 'coop_clock');
      _q.copy(e.q).multiply(_q2.setFromAxisAngle(_v.set(0, 0, 1), -S.time * 2));
      G.put('coop_hand', _p.set(0, 2.6, 0.39).applyQuaternion(e.q).add(e.pos), _q, 1);
      _q.copy(e.q).multiply(_q2.setFromAxisAngle(_v.set(0, 0, 1), Math.sin(t * 0.55) * 0.13));
      G.put('coop_pend', _p.set(0, 1.56, 0.3).applyQuaternion(e.q).add(e.pos), _q, 1);
      if (C.fall && C.fall.t > 0) {
        const f = C.fall;
        f.t -= 0.016;
        f.p.addScaledVector(f.up, -0.0095);
        GF.tangents(f.up, _u, _n);
        GF.stand(f.up, _u.applyAxisAngle(f.up, t * 0.5), _q).multiply(
          _q2.setFromEuler(_e.set(Math.sin(t * 1.1) * 0.6, 0, Math.cos(t * 1.1) * 0.5))
        );
        G.put('feather', _p.copy(f.p).addScaledVector(_n, Math.sin(t * 1.1) * 0.5), _q, clamp(f.t, 0, 1));
      }
    }
    for (const e of C.list) {
      if (e.w !== P.w && !(e.w.camDist < 40)) continue;
      if (e.w === w && !w.found) continue;
      _m.compose(_p.copy(e.vis).addScaledVector(e.dir, e.y), e.vq, _s.setScalar(size(e)));
      e.young = young(e.b);
      C.DRAW(e.b, (e.mx = e.mx || new THREE.Matrix4()).copy(_m), e, t);
    }
  };
  // Furniture and nests, called for each one by things.js.
  C.drawThing = function (e, t, pos, q, s) {
    if (e.type === 'nest') {
      G.put('strawnest', pos, q, s);
      G.put('egg_' + e.k, _p.copy(e.pos).addScaledVector(e.dir, 0.16), q, s * 1.1);
      if (e.w === P.w && chance(0.05))
        G.spark({
          p: _p.copy(e.pos).addScaledVector(e.dir, 0.5),
          v: _v.copy(e.dir).multiplyScalar(rand(1, 2.4)),
          life: 1.7,
          size: 0.24,
          kind: 'star',
          col: 0xffe68a,
          light: 1,
          wob: 0.5
        });
      return;
    }
    G.put(e.m, pos, q, s);
    const c = S.coop;
    if (e === C.feeder && c.hay > 0)
      G.put(
        'trough_hay',
        _p.copy(e.pos).addScaledVector(e.dir, 0.2 + (c.hay / D.COOP.holds) * 0.12),
        q,
        _s.set(1, 0.5 + (c.hay / D.COOP.holds) * 0.9, 1)
      );
    if (e.fit === 'strawnest')
      laidIn(e.slot)
        .slice(0, 4)
        .forEach((k, i) => {
          const a = i * 1.9 + e.slot;
          _p.set(i ? Math.cos(a) * 0.17 : 0, 0.13 + (i === 3 ? 0.14 : 0), i ? Math.sin(a) * 0.17 : 0)
            .applyQuaternion(e.q)
            .add(e.pos);
          G.put('egg_' + k, _p, _q.copy(e.q).multiply(_q2.setFromEuler(_e.set(0.5, a, 0.3))), 0.62);
        });
    if (e === C.nest)
      c.warm.forEach((x, i) => {
        const a = (i / 3) * TAU + 0.5,
          ready = x.d <= 0,
          r = ready ? Math.sin(t * 15 + i) * 0.16 * Math.max(0, Math.sin(t * 1.7 + i)) : 0;
        _p.set(Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3)
          .applyQuaternion(e.q)
          .add(e.pos);
        G.put('egg_' + x.k, _p, _q.copy(e.q).multiply(_q2.setFromEuler(_e.set(r, a, r))), 0.95);
      });
  };
  C.offer = function (e, direct, job) {
    if (e.type === 'nest') return job('egg_' + e.k, 'Take egg', () => act.call('takeNest', { w: e.w.id }));
    if (e.type === 'bird') {
      const b = e.b,
        pet = () => {
          P.use('hand');
          act.call('petBird', { id: b.id });
          if (GF.net.guest) C.cheer(e, 4);
        };
      if (b.pet !== S.day) {
        if (!direct && e.w !== C.world && (S.tool !== 'hand' || P.speed > 1)) return null;
        return job('heart', 'Pet', pet);
      }
      return direct ? job(C.icon(b), b.n, () => GF.panels.open('bird', b.id)) : null;
    }
    const c = S.coop;
    switch (e.fit) {
      case 'coop_door':
        return job('b_coop', 'Go out', C.leave);
      case 'trough':
        return job('fodder', 'Fill', () => act.call('fillFeeder', {}));
      case 'strawnest':
        return laidIn(e.slot).length
          ? job('egg_' + laidIn(e.slot)[0], 'Collect', () => act.call('takeEggs', { slot: e.slot }))
          : null;
      case 'warmnest':
        return C.ready() >= 0
          ? job('egg_' + c.warm[C.ready()].k, 'Hatch', () => C.hatchNow(C.ready()))
          : job('x_nest', 'Warm up', () => GF.panels.open('warm'));
      case 'coop_clock':
        return direct ? job('slow', '', () => GF.toast(`In here the day goes by ${D.COOP.slow} times slower.`, 'slow')) : null;
      default:
        return null;
    }
  };
})((window.GF = window.GF || {}));
