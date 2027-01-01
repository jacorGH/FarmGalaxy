/* Galaxy Farm: everything that stands on a world (trees, rocks, plots, fences, buildings), how it is placed, found, and drawn. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp, smooth, rng, hash, rand, pick, chance } = GF,
    D = GF.data,
    G = GF.gfx,
    W = GF.worlds,
    U = G.U;
  const T = (GF.things = { byId: new Map(), fading: [] });
  const _v = new V3(),
    _u = new V3(),
    _q = new THREE.Quaternion(),
    _p = new V3(),
    _m = new THREE.Matrix4(),
    _s = new V3(),
    _q2 = new THREE.Quaternion();
  const YUP = new V3(0, 1, 0);

  // size: how much room it needs · solid: what you bump into · h, pr: where and how big its tap target is
  const KIND = {
    prop: { size: 0.75, solid: 0.42, h: 1.1, pr: 1.15 },
    weed: { size: 0.4, h: 0.3, pr: 0.6 },
    wildgrass: { size: 0.4, h: 0.45, pr: 0.65 },
    berry: { size: 0.4, h: 0.3, pr: 0.55 },
    plot: { size: 0.8, h: 0.25, pr: 0.85 },
    fence: { size: 0.45, h: 0.5, pr: 0.7 },
    sheep: { size: 0.7, h: 0.75, pr: 0.95 },
    pet: { size: 0.6, h: 0.55, pr: 0.8 },
    bird: { size: 0.4, h: 0.4, pr: 0.62 },
    nest: { size: 0.5, h: 0.3, pr: 0.85 },
    fit: { size: 0.8, h: 0.5, pr: 0.9 },
    build: { size: 0.6, solid: 0.4, h: 0.6, pr: 0.9 },
    house: { size: 2.4, solid: 1.95, h: 1.4, pr: 2.1 },
    crate: { size: 1.1, solid: 0.95, h: 0.7, pr: 1.15 },
    chest: { size: 1.0, solid: 0.8, h: 0.6, pr: 1.0 },
    beacon: { size: 1.2, solid: 0.95, h: 1.1, pr: 1.3 },
    shop: { size: 2.6, solid: 2.1, h: 1.4, pr: 2.3 },
    folk: { size: 0.8, solid: 0.5, h: 0.8, pr: 1.0 },
    board: { size: 1.2, solid: 0.7, h: 1.4, pr: 1.4 },
    runpost: { size: 1.1, solid: 0.3, h: 1.5, pr: 1.5 },
    deco: { size: 0.6, solid: 0.4, h: 0.6, pr: 0.7 },
    treasure: { size: 0.8, solid: 0.5, h: 0.4, pr: 0.9 },
    altar: { size: 1.3, solid: 0.8, h: 0.8, pr: 1.3 }
  };
  T.KIND = KIND;
  // Animals walk about, so they never count as being in the way, and they draw themselves.
  T.roams = (e) => e.type === 'sheep' || e.type === 'pet' || e.type === 'bird';

  // ---------- placing and removing ----------
  // o: { yaw or q, s, lift, id, pop, ...anything else the thing remembers }
  T.add = function (w, type, dir, o) {
    o = o || {};
    const k = KIND[type] || KIND.deco,
      e = Object.assign({ type, w, size: k.size, solid: k.solid || 0, ph: k.h, pr: k.pr, s: 1, lift: 0 }, o);
    e.id = o.id || (T.fixing ? T.fixing-- : GF.S.nid++);
    if (e.id >= GF.S.nid) GF.S.nid = e.id + 1; // places that are always there get numbers below zero
    e.dir = dir.clone().normalize();
    e.pos = new V3();
    if (!e.q) {
      GF.tangents(e.dir, _v, _u);
      const a = e.yaw || 0;
      e.q = GF.stand(e.dir, _v.multiplyScalar(Math.cos(a)).addScaledVector(_u, Math.sin(a)), new THREE.Quaternion());
    }
    if (o.kind && D.BUILDS[o.kind]) {
      e.size = D.BUILDS[o.kind].r;
      e.solid = o.kind === 'pad' ? 0 : e.size * 0.72;
      e.pr = Math.max(0.9, e.size);
      if (o.kind === 'shed' || o.kind === 'windmill' || o.kind === 'coop') e.ph = 1.4;
    }
    T.seat(e);
    e.born = o.pop ? U.uTime.value : -99;
    e.ph0 = rand(TAU);
    w.ents.push(e);
    T.byId.set(e.id, e);
    return e;
  };
  // Puts a thing back on the ground after the land changes shape.
  T.seat = (e) => {
    e.w.ground(e.dir, e.lift, e.pos);
    return e;
  };
  T.reseat = (w) => {
    w.ents.forEach((e) => {
      if (!T.roams(e)) T.seat(e);
    });
  };
  T.move = function (e, dir) {
    e.dir.copy(dir).normalize();
    T.seat(e);
  };
  T.remove = function (e, how) {
    const i = e.w.ents.indexOf(e);
    if (i >= 0) e.w.ents.splice(i, 1);
    T.byId.delete(e.id);
    if (how !== 'now') {
      e.gone = U.uTime.value;
      e.how = how || 'shrink';
      T.fading.push(e);
    }
  };
  T.clear = function () {
    W.list.forEach((w) => {
      w.ents.length = 0;
    });
    T.byId.clear();
    T.fading.length = 0;
  };
  T.hit = (e) => {
    e.hit = U.uTime.value;
  };

  // ---------- finding things ----------
  // The nearest thing of some type near a direction. Distances are in ground units.
  T.near = function (w, dir, max, ok) {
    let best = null,
      bd = max;
    for (const e of w.ents) {
      if (ok && !(typeof ok === 'string' ? e.type === ok : ok(e))) continue;
      const d = e.dir.distanceTo(dir) * w.r;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  };
  T.within = (w, dir, r, type) => w.ents.filter((e) => (!type || e.type === type) && e.dir.distanceTo(dir) * w.r < r);
  T.clearAt = (w, dir, r, skip) => !w.ents.some((e) => !T.roams(e) && e !== skip && e.dir.distanceTo(dir) * w.r < r + e.size);
  // Finds a free, dry, fairly flat spot. Falls back to the roomiest one it saw.
  T.freeSpot = function (w, r, o) {
    o = o || {};
    const rnd = o.rnd || Math.random;
    let best = null,
      bs = -1e9;
    for (let i = 0; i < (o.tries || 90); i++) {
      let d = GF.randDir(rnd);
      if (o.near) {
        GF.tangents(o.near, _v, _u);
        const a = rnd() * TAU;
        d = GF.walkDir(
          o.near,
          _v.clone().multiplyScalar(Math.cos(a)).addScaledVector(_u, Math.sin(a)),
          lerp(o.min || 0, o.max || 6, Math.sqrt(rnd())),
          w.r
        );
      }
      if (w.basinAt(d, r)) continue;
      const sl = w.slope(d);
      if (sl > (o.slope || 0.7)) continue;
      let room = 9;
      for (const e of w.ents) {
        if (T.roams(e)) continue;
        room = Math.min(room, e.dir.distanceTo(d) * w.r - e.size - r);
      }
      if (o.awayFrom) room = Math.min(room, o.awayFrom.distanceTo(d) * w.r - (o.away || 4));
      if (room >= (o.gap || 0)) return d;
      if (room - sl > bs) {
        bs = room - sl;
        best = d;
      }
    }
    return o.strict ? null : best;
  };

  // Which thing did a tap land on? Rays test against a ball around each thing, so small crops are easy to hit.
  // skip: leaves some things out, for when the dog is sitting on what you meant to tap.
  T.pick = function (ray, w, from, reach, skip) {
    let best = null,
      bt = 1e9;
    for (const e of w.ents) {
      if (skip && skip(e)) continue;
      if (e.pos.distanceTo(from) > reach + e.size) continue;
      _u.copy(e.dir);
      _p.copy(e.pos).addScaledVector(_u, e.ph * (e.s || 1));
      const t = _v.copy(_p).sub(ray.origin).dot(ray.direction);
      if (t < 0) continue;
      const d = _v.copy(ray.origin).addScaledVector(ray.direction, t).distanceTo(_p),
        r = e.type === 'pet' && GF.S.tool !== 'hand' ? 0.5 : e.pr * (e.type === 'prop' ? e.s || 1 : 1);
      if (d > r) continue;
      const score = t + d * 2.2 - (e.type === 'plot' || T.roams(e) || e.type === 'berry' || e.type === 'folk' ? 0.4 : 0);
      if (score < bt) {
        bt = score;
        best = e;
      }
    }
    return best;
  };
  // Where a ray meets the ground, as a direction from the middle of the world.
  T.groundHit = function (ray, w) {
    const o = _v.copy(ray.origin).sub(w.pos),
      b = o.dot(ray.direction);
    let R = w.r,
      d = null;
    for (let i = 0; i < 5; i++) {
      const c = o.lengthSq() - R * R,
        disc = b * b - c;
      if (disc < 0) return d;
      const t = -b - Math.sqrt(disc);
      if (t < 0) return d;
      d = _p.copy(o).addScaledVector(ray.direction, t).normalize().clone();
      const wt = w.waterAt(d);
      R = w.r + (wt ? wt.level : w.height(d));
    }
    return d;
  };

  // ---------- what grows by itself ----------
  const scaleFor = (w) => clamp(0.55 + w.r / 32, 0.72, 1.15);
  T.addTree = (w, dir, o) => {
    const list = w.def.trees;
    if (!list.length) return null;
    const m = o && o.m ? o.m : pick(list);
    return T.add(
      w,
      'prop',
      dir,
      Object.assign(
        {
          res: 'wood',
          m,
          hp: 3,
          yaw: rand(TAU),
          s: scaleFor(w) * rand(0.85, 1.2),
          lift: -0.06,
          size: 0.85,
          solid: 0.4,
          ph: 1.4,
          pr: 1.2
        },
        o
      )
    );
  };
  T.addRock = (w, dir, o) =>
    T.add(
      w,
      'prop',
      dir,
      Object.assign(
        {
          res: 'stone',
          m: w.def.rock,
          hp: 3,
          yaw: rand(TAU),
          s: scaleFor(w) * rand(0.8, 1.15),
          lift: -0.08,
          size: 0.85,
          solid: 0.62,
          ph: 0.5,
          pr: 0.95
        },
        o
      )
    );
  T.addWeed = (w, dir, o) => T.add(w, 'weed', dir, Object.assign({ yaw: rand(TAU), s: rand(0.9, 1.25) }, o));
  T.addWild = (w, dir, o) => T.add(w, 'wildgrass', dir, Object.assign({ yaw: rand(TAU), s: rand(0.85, 1.1) }, o));
  T.addBerry = (w, dir, o) => T.add(w, 'berry', dir, Object.assign({ yaw: rand(TAU) }, o));
  const WILD_CAP = 5,
    TREE_CAP = 7,
    ROCK_CAP = 8;
  T.WILD_CAP = WILD_CAP;
  T.count = (w, res) => w.ents.filter((e) => e.type === 'prop' && (!res || e.res === res)).length;
  T.leftToClear = (w) => w.ents.filter((e) => e.type === 'prop' || e.type === 'weed').length;

  // Fills a world with its own trees, rocks, weeds, wild grass and sheep the first time you see it.
  T.seedWorld = function (w) {
    const def = w.def;
    if (w.kind !== 'world' || w.seeded) return;
    w.seeded = true;
    const n = def.props || 0,
      away = w.id === 'home' ? { awayFrom: T.house.dir, away: 5.8 } : {}; // keep the view of the cottage clear
    for (let i = 0; i < n; i++) {
      const d = T.freeSpot(w, 0.9, Object.assign({ gap: 0.5 }, away));
      if (!d) continue;
      if (i / n < 0.58) T.addTree(w, d);
      else T.addRock(w, d);
    }
    for (let i = 0; i < (def.weeds || 0); i++) {
      const d = T.freeSpot(w, 0.5);
      if (d) T.addWeed(w, d);
    }
    if (w.farmable)
      for (let i = 0; i < 3; i++) {
        const d = T.freeSpot(w, 0.5);
        if (d) T.addWild(w, d);
      }
    if (w.hub)
      for (let i = 0; i < 13; i++) {
        const d = T.freeSpot(w, 1.0, { gap: 1.2 });
        if (d)
          T.add(w, 'deco', d, {
            m: 'tree_' + pick(def.trees),
            yaw: rand(TAU),
            s: rand(0.9, 1.25),
            solid: 0.4,
            size: 0.9,
            scenery: true,
            pr: 0.01
          });
      }
    if (def.breed && GF.sheep && !w.ents.some((e) => e.type === 'sheep'))
      for (let i = 0; i < 3; i++) {
        const d = T.freeSpot(w, 0.8, { near: w.beacon ? w.beacon.dir : undefined, min: 3, max: 12 });
        if (d) GF.sheep.add(w, d, { breed: def.breed });
      }
  };
  // Each morning: trees and wild grass come back a little, and crystal rocks return to Ember Rock.
  T.regrow = function () {
    W.farmable().forEach((w) => {
      if (w.stage < 1 || !w.found) return;
      if (T.count(w, 'wood') < TREE_CAP && chance(0.7)) {
        const d = T.freeSpot(w, 0.9, { gap: 0.6, strict: true, tries: 30 });
        if (d) T.addTree(w, d, { pop: true });
      }
      const cap = w.def.mine ? ROCK_CAP : 2,
        grow = w.def.mine ? 2 : chance(0.35) ? 1 : 0;
      for (let i = 0; i < grow && T.count(w, 'stone') < cap; i++) {
        const d = T.freeSpot(w, 0.9, { gap: 0.6, strict: true, tries: 30 });
        if (d) T.addRock(w, d, { pop: true });
      }
      if (w.ents.filter((e) => e.type === 'wildgrass').length < WILD_CAP && chance(0.55)) {
        const d = T.freeSpot(w, 0.5, { strict: true, tries: 20 });
        if (d) T.addWild(w, d, { pop: true });
      }
      if (w.stage >= 4 && w.ents.filter((e) => e.type === 'berry').length < 3 && chance(0.3)) {
        const d = T.freeSpot(w, 0.5, { strict: true, tries: 20 });
        if (d) T.addBerry(w, d, { pop: true });
      }
    });
  };

  // ---------- fixed places ----------
  const facing = (dir, to) => {
    const f = to.clone().sub(dir);
    GF.flatten(f, dir);
    return GF.stand(dir, f, new THREE.Quaternion());
  };
  T.facing = facing;
  // Step from a spot by an angle and distance.
  T.step = (w, dir, ang, dist) => {
    GF.tangents(dir, _v, _u);
    return GF.walkDir(dir, _v.clone().multiplyScalar(Math.cos(ang)).addScaledVector(_u, Math.sin(ang)), dist, w.r);
  };
  const HOME = {
    house: new V3(0.35, 0.9, 0.15).normalize(),
    crate: new V3(-0.3, 0.9, 0.2).normalize(),
    chest: new V3(-0.55, 0.85, -0.1).normalize()
  };
  T.HOME = HOME;

  // Builds the parts of the galaxy that are always there. Farm things that you placed come from the save.
  T.layout = function (o) {
    o = o || {};
    const home = W.by.home;
    T.fixing = -1;
    // home: cottage, shipping crate, storage chest
    const hd = o.houseDir || HOME.house,
      mid = new V3(0, 1, 0);
    home.addFlat(hd, 2.6);
    T.house = T.add(home, 'house', hd, { id: 1, q: facing(hd, mid), lift: -0.05 });
    T.crate = T.add(home, 'crate', HOME.crate, { id: 2, q: facing(HOME.crate, mid) });
    T.chest = T.add(home, 'chest', HOME.chest, { id: 3, q: facing(HOME.chest, mid) });
    const door = T.step(home, hd, 0, 0).clone();
    GF.walkDir(hd, GF.flatten(mid.clone().sub(hd), hd).normalize(), 2.0, home.r, door);
    home.paths = [
      { a: door, b: HOME.crate, w: 0.62 },
      { a: HOME.crate, b: HOME.chest, w: 0.55 }
    ];

    // Star Market: a plaza with a fountain in the middle and a shop on every side
    const m = W.by.market,
      c = new V3(0.12, 0.97, 0.2).normalize();
    m.plaza = c;
    m.addFlat(c, 12);
    m.fountain = T.add(m, 'deco', c, { m: 'fountain', solid: 2.0, size: 2.2, pr: 0.01 });
    m.paths = [
      {
        a: c,
        b: c
          .clone()
          .add(new V3(1e-5, 0, 0))
          .normalize(),
        w: 4.6
      }
    ];
    [
      ['pip', 'shop_pip', 0.0],
      ['purl', 'shop_purl', 1.18],
      ['board', 'board', 2.2],
      ['skip', 'runpost', 2.95],
      ['astra', 'shrine', 3.95],
      ['bolt', 'shop_bolt', 5.12]
    ].forEach(([id, mdl, a]) => {
      const dist = id === 'board' ? 7.4 : id === 'astra' ? 9.6 : 8.9,
        d = T.step(m, c, a, dist);
      const type = id === 'board' ? 'board' : id === 'skip' ? 'runpost' : 'shop',
        e = T.add(m, type, d, { m: mdl, who: id, q: facing(d, c), s: 1 });
      if (type === 'shop') e.lift = -0.04;
      if (id === 'astra') {
        T.shrine = e;
        e.solid = 2.2;
      }
      m.paths.push({ a: c, b: d, w: id === 'board' || id === 'skip' ? 0.9 : 1.35 });
      if (id !== 'board') {
        const s =
          id === 'skip'
            ? T.step(m, d, a + 1.8, 1.7)
            : GF.walkDir(d, GF.flatten(c.clone().sub(d), d).normalize(), id === 'astra' ? 3.0 : 2.15, m.r);
        const p = id === 'astra' || id === 'skip' ? s : T.step(m, s, a + 1.57, 1.35);
        T.add(m, 'folk', p, { who: id, q: facing(p, c) });
      }
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.56,
        d = T.step(m, c, a, 5.6);
      T.add(m, 'deco', d, { m: 'lamppost', solid: 0.25, pr: 0.01, light: 2.9 });
      const h = T.step(m, c, a + TAU / 12, 4.86),
        n = T.step(m, c, a + TAU / 6, 5.6);
      T.add(m, 'deco', h, {
        m: 'bunting',
        lift: 2.75,
        q: GF.stand(h, GF.flatten(n.clone().sub(d), h).normalize().cross(h).negate(), new THREE.Quaternion()),
        s: 1.28,
        size: 0.01,
        pr: 0.01
      });
    }
    [
      [0.36, 9.4, 'barrel'],
      [-0.4, 9.2, 'sacks'],
      [1.62, 9.0, 'barrel'],
      [4.75, 8.8, 'barrel'],
      [5.5, 9.3, 'sacks'],
      [0.3, 10.3, 'barrel']
    ].forEach(([a, r, mdl]) => T.add(m, 'deco', T.step(m, c, a, r), { m: mdl, yaw: a * 3, pr: 0.01 }));

    // ponds, and a star beacon on every world you can restore
    W.worlds().forEach((w) => {
      if (w.def.pond && !w.ponds.length) {
        const r = rng(hash(w.id) + 1),
          keep = (o.ponds && o.ponds[w.id]) || [];
        if (keep.length) keep.forEach((p) => w.addPond(new V3(p.d[0], p.d[1], p.d[2]), p.r, { dug: p.dug, seed: p.s }));
        else {
          let d = w.def.pond.dir ? new V3(...w.def.pond.dir).normalize() : null;
          if (!d) d = T.freeSpot(w, w.def.pond.r * 1.2, { rnd: r, slope: 0.35, gap: 0.5 }) || GF.randDir(r);
          w.addPond(d, w.def.pond.r);
        }
      }
      if (w.sea !== null) w.makeSea(18);
      if (w.farmable && w.id !== 'home') {
        const r = rng(hash(w.id) + 2),
          d = o.beacons && o.beacons[w.id] ? new V3(...o.beacons[w.id]) : T.freeSpot(w, 1.4, { rnd: r, slope: 0.3, gap: 0.8 });
        w.beacon = T.add(w, 'beacon', d, { q: facing(d, new V3(0, 0, 0).sub(w.pos).normalize()) });
      }
    });
    // the Great Ewe: twelve stone bowls in a ring, waiting for one fleece from every wild breed
    const e = W.by.ewe,
      face = new V3(0, 0, 1);
    e.face = face;
    e.nose = T.step(e, face, 1.6, 10.8);
    e.addFlat(face, 8);
    T.ewe = T.add(e, 'ewehead', face, { q: facing(face, e.nose), solid: 5.2, size: 6.5, pr: 0.01, scenery: true });
    T.muzzle = T.add(e, 'ewe', T.step(e, face, 1.6, 6.1), { solid: 3.1, size: 3.4, ph: 2.2, pr: 3.2 });
    D.WILD_BREEDS.forEach((b, i) => {
      const d = T.step(e, face, ((i + 0.5) / 12) * TAU, 12.5);
      T.add(e, 'altar', d, { breed: b, q: facing(d, face) });
    });
    // a present on every little moon
    D.MOONS.forEach((mn) => {
      const w = W.by[mn.id],
        h = w.def.by ? W.by[w.def.by].pos : W.by.home.pos,
        away = w.pos.clone().sub(h).normalize();
      T.add(w, 'treasure', T.step(w, away, 1, 0.5), { gift: mn.gift, yaw: 1 });
    });
    // Zib and his wagon wait on the comet for the days it passes by
    const cw = W.by.comet,
      cd = new V3(0.2, 1, 0.1).normalize(),
      zd = T.step(cw, cd, 0.6, 2.1);
    T.add(cw, 'folk', cd, { who: 'zib', q: facing(cd, zd) });
    T.add(cw, 'deco', T.step(cw, cd, 3.4, 1.7), { m: 'sacks', yaw: 1, pr: 0.01 });
    T.add(cw, 'deco', T.step(cw, cd, 4.6, 1.6), { m: 'barrel', yaw: 1, pr: 0.01 });
    T.add(cw, 'deco', T.step(cw, cd, 1.9, 1.9), { m: 'lamppost', solid: 0.25, pr: 0.01, light: 2.9 });
    GF.coop.layout();
    T.fixing = 0;
  };

  // ---------- drawing ----------
  const tintA = new THREE.Color(),
    WET = new THREE.Color(0.56, 0.5, 0.54),
    DRY = new THREE.Color(1, 1, 1),
    DEAD = new THREE.Color(-0.62, 0.44, 0.3),
    WILT = new THREE.Color(-0.95, 0.9, 0.42); // a minus sign tells the shader to drain the colour first
  const LEAF = { spring: 0x63c653, summer: 0x3f9f43, fall: 0xe8893a, winter: 0x8fb98a },
    PINE = { spring: 0x3fa355, summer: 0x2f8a48, fall: 0x4c8f4a, winter: 0x5f9f86 };
  const GEM = [0xa89cc0, 0xffb35c, 0xc98a5a, 0x5fc4ff, 0xd9e6ff, 0x7dff9a];
  const ELASTIC = (t) => (t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1); // springs into place
  T.leafTint = (w, m) => {
    const s = GF.seasonOn(w);
    return m === 'pine' ? PINE[s] : LEAF[s];
  };

  function scaleNow(e, t) {
    let s = e.s || 1;
    const age = t - e.born;
    if (age < 0.55) s *= Math.max(0.001, ELASTIC(clamp(age / 0.55, 0, 1)));
    if (e.gone !== undefined) {
      const k = clamp((t - e.gone) / 0.28, 0, 1);
      s *= (1 - k) * (1 + Math.sin(k * 3.1) * 0.45);
    }
    return s;
  }
  function drawOne(e, t, here) {
    const w = e.w;
    let s = scaleNow(e, t);
    if (s <= 0.002) return;
    _p.copy(e.pos);
    let q = e.q,
      sy = 1;
    if (e.hit) {
      const k = (t - e.hit) / 0.35;
      if (k < 1) {
        const a = Math.sin(k * 18) * (1 - k) * 0.14;
        _q2.setFromAxisAngle(_v.set(Math.cos(e.ph0), 0, Math.sin(e.ph0)), a);
        q = _q.copy(e.q).multiply(_q2);
        s *= 1 + Math.sin(k * 3.14) * 0.07;
      }
    }
    switch (e.type) {
      case 'prop': {
        if (e.res === 'wood') {
          const tree = e.m;
          G.put('tree_' + tree, _p, q, s, tree === 'round' || tree === 'pine' ? tintA.set(T.leafTint(w, tree)) : undefined);
        } else G.put('rock_' + e.m, _p, q, s);
        break;
      }
      case 'weed':
        G.put('weed', _p, q, s * (1 + Math.sin(t * 2 + e.ph0) * 0.03));
        break;
      case 'wildgrass':
        G.put('wildgrass', _p, q, s);
        break;
      case 'berry':
        G.put('berry', _p.addScaledVector(e.dir, 0.06 + Math.sin(t * 2.4 + e.ph0) * 0.05), q, s * 1.15);
        break;
      case 'plot': {
        const c = e.crop;
        G.put('plot', _p, q, s, c && c.wet ? WET : DRY);
        if (c) {
          const age = t - (c.born || -99),
            grow = age < 0.5 ? Math.max(0.01, ELASTIC(age / 0.5)) : 1;
          const def = D.CROPS[c.id],
            m = c.stage === 0 ? (hash(c.id) % 2 ? 'sprout_a' : 'sprout_b') : `c_${c.id}_${c.stage}`;
          let k = s * grow * (c.stage === 0 ? 1.15 : c.stage === 1 ? 0.92 : 1) * (def.tree ? 1.0 : 1.06);
          if (c.wilted) k *= 0.82;
          if (c.stage === 2 && !c.dead) k *= 1 + Math.sin(t * 2.4 + e.ph0) * 0.022;
          G.put(m, _p.addScaledVector(e.dir, 0.12), q, k, c.dead ? DEAD : c.wilted ? WILT : undefined);
        }
        break;
      }
      case 'fence':
        G.put('fence', _p, q, s);
        break;
      case 'build':
        drawBuild(e, t, s, q, here);
        break;
      case 'house':
        G.put('house', _p, q, s);
        if (here && G.quality() && chance(0.035)) smoke(e);
        break;
      case 'crate':
      case 'chest':
        G.put(e.type, _p, q, s);
        break;
      case 'beacon': {
        G.put('beacon', _p, q, s);
        const g = GF.gate(w),
          c = g.locked ? 0x8f88a8 : GEM[w.stage];
        const pul = w.pending ? 1 + Math.sin(t * 5) * 0.12 : 1;
        _q2.setFromAxisAngle(YUP, t * (w.pending ? 2.2 : 0.7));
        G.put(
          'beacon_gem',
          _u.copy(e.pos).addScaledVector(e.dir, (2.25 + Math.sin(t * 1.6) * 0.08) * s),
          _q.copy(e.q).multiply(_q2),
          s * pul,
          tintA.set(c)
        );
        break;
      }
      case 'shop':
        G.put(e.m, _p, q, s);
        if (e.who === 'astra') {
          _q2.setFromAxisAngle(YUP, t * 0.8);
          G.put(
            'shrine_star',
            _u.copy(e.pos).addScaledVector(e.dir, 2.15 + Math.sin(t * 1.4) * 0.12),
            _q.copy(e.q).multiply(_q2),
            1
          );
          if (here && chance(0.12))
            G.spark({
              p: _u,
              v: _v.copy(e.dir).multiplyScalar(rand(0.3, 0.9)),
              life: 1.4,
              size: 0.22,
              kind: 'star',
              col: 0xffe68a,
              light: 1,
              wob: 0.5
            });
        }
        break;
      case 'altar': {
        G.put('altar', _p, q, s);
        if (GF.S.ewe[e.breed]) {
          _q2.setFromAxisAngle(YUP, t * 0.6);
          G.put(
            'i_wool_' + e.breed,
            _u.copy(e.pos).addScaledVector(e.dir, 1.5 + Math.sin(t * 1.5 + e.ph0) * 0.07),
            _q.copy(e.q).multiply(_q2),
            1.05
          );
        }
        break;
      }
      case 'ewehead': {
        const up = GF.S.awake || GF.ending.risen;
        e.rise = GF.damp(e.rise || 0, up ? 1 : 0, 0.9, 0.016);
        const br = Math.sin(t * (up ? 1.2 : 0.65));
        _q2.setFromAxisAngle(_v.set(1, 0, 0), -e.rise * 0.1 + br * (0.006 + e.rise * 0.016));
        G.put(
          GF.ending.open ? 'ewe_head_awake' : 'ewe_head',
          _u.copy(e.pos).addScaledVector(e.dir, 3.3 + e.rise * 1.5 + br * 0.09),
          _q.copy(e.q).multiply(_q2),
          1
        );
        break;
      }
      case 'ewe':
        break;
      case 'treasure':
        G.put(GF.S.gifts[w.id] ? 'treasure_open' : 'treasure', _p, q, s * 1.05);
        break;
      case 'folk':
        GF.folk && GF.folk.draw(e, t);
        break;
      case 'fit':
      case 'nest':
        GF.coop.drawThing(e, t, _p, q, s);
        break;
      case 'deco':
      case 'board':
      case 'runpost':
        G.put(e.m, _p, q, s, undefined);
        if (e.m === 'fountain' && here) fountain(e, t);
        break;
      case 'sheep':
        break;
      default:
        break;
    }
  }
  const smoke = (e) => {
    _u.set(0.92, 3.9, -0.55).applyQuaternion(e.q).add(e.pos);
    G.spark({
      p: _u,
      v: _v.copy(e.dir).multiplyScalar(0.7),
      life: 2.6,
      size: 0.35,
      end: 1.1,
      a: 0.5,
      col: 0xd9d4ea,
      wob: 0.14
    });
  };
  const fountain = (e, t) => {
    if (!G.quality() && chance(0.5)) return;
    const a = (t * 3.1) % TAU;
    for (let i = 0; i < 2; i++) {
      const b = a + i * Math.PI;
      _u.set(0, 2.05, 0).applyQuaternion(e.q).add(e.pos);
      _v.set(Math.cos(b) * 1.25, 1.5, Math.sin(b) * 1.25).applyQuaternion(e.q);
      G.spark({ p: _u, v: _v, up: e.dir, fall: 5.2, life: 0.95, size: 0.16, end: 0.1, kind: 'drop', col: 0xc4f4ff, a: 0.9 });
    }
  };

  function drawBuild(e, t, s, q, here) {
    const k = e.kind;
    if (k === 'pond') return;
    if (k === 'trough') {
      G.put('trough', _p, q, s);
      if (e.hay > 0) {
        _s.set(1, 0.5 + (e.hay / D.BUILDS.trough.holds) * 0.9, 1);
        G.put('trough_hay', _u.copy(e.pos).addScaledVector(e.dir, 0.2 + (e.hay / D.BUILDS.trough.holds) * 0.12), q, _s);
      }
      return;
    }
    if (k === 'windmill') {
      G.put('windmill', _p, q, s);
      _q2.setFromAxisAngle(_v.set(0, 0, 1), t * 0.8);
      G.put('windmill_sails', _u.set(0, 2.75, 1.14).applyQuaternion(e.q).add(e.pos), _q.copy(e.q).multiply(_q2), s);
      return;
    }
    if (k === 'sprinkler') {
      const on = e.on && t - e.on < 3;
      if (on) {
        _q2.setFromAxisAngle(YUP, t * 9);
        q = _q.copy(e.q).multiply(_q2);
        if (here)
          for (let i = 0; i < 2; i++) {
            const a = rand(TAU);
            GF.tangents(e.dir, _v, _u);
            _v.multiplyScalar(Math.cos(a) * 2.7)
              .addScaledVector(_u, Math.sin(a) * 2.7)
              .addScaledVector(e.dir, 2.6);
            G.spark({
              p: _u.copy(e.pos).addScaledVector(e.dir, 0.9),
              v: _v,
              up: e.dir,
              fall: 6,
              life: 0.8,
              size: 0.14,
              kind: 'drop',
              col: 0xbfeaff
            });
          }
      }
      G.put('sprinkler', _p, q, s);
      return;
    }
    if (k === 'hive') {
      G.put('hive', _p, q, s);
      if (here)
        for (let i = 0; i < 3; i++) {
          const a = t * (1.1 + i * 0.3) + i * 2;
          GF.tangents(e.dir, _v, _u);
          _s.copy(e.pos)
            .addScaledVector(_v, Math.cos(a) * (0.9 + i * 0.2))
            .addScaledVector(_u, Math.sin(a) * (0.9 + i * 0.2))
            .addScaledVector(e.dir, 1.0 + Math.sin(t * 3 + i) * 0.25);
          const f = _v.multiplyScalar(-Math.sin(a)).addScaledVector(_u, Math.cos(a));
          G.put('bee', _s.clone(), GF.stand(e.dir, f, _q2), 0.85);
        }
      if ((e.honey || 0) > 0) G.put('i_honey', _u.copy(e.pos).addScaledVector(e.dir, 1.95 + Math.sin(t * 2) * 0.08), e.q, 0.6);
      return;
    }
    if (k === 'pad') {
      G.put('pad', _p, q, s);
      if (here && chance(0.1)) {
        GF.tangents(e.dir, _v, _u);
        const a = rand(TAU);
        _s.copy(e.pos).addScaledVector(_v, Math.cos(a)).addScaledVector(_u, Math.sin(a));
        G.spark({ p: _s, v: _v.copy(e.dir).multiplyScalar(1.2), life: 1.2, size: 0.2, kind: 'star', col: 0xffe68a, light: 1 });
      }
      return;
    }
    G.put(k === 'shed' ? 'shed' : k, _p, q, s);
  }

  // Draws things on every world close enough to see, skipping whatever is round the back.
  T.draw = function (here) {
    const t = U.uTime.value,
      cam = G.camera.position;
    for (const w of W.list) {
      if (!w.found || !w.ents.length) continue;
      const D0 = cam.distanceTo(w.pos),
        far = D0 - w.r;
      if (far > 330) continue;
      const isHere = w === here;
      _s.copy(cam)
        .sub(w.pos)
        .multiplyScalar(1 / D0);
      const cx = _s.x,
        cy = _s.y,
        cz = _s.z,
        edge = w.r / D0;
      for (const e of w.ents) {
        if (T.roams(e)) continue;
        const big =
          e.type === 'prop' ||
          e.type === 'house' ||
          e.type === 'shop' ||
          e.type === 'beacon' ||
          (e.type === 'build' && e.size > 1.2) ||
          e.m === 'fountain' ||
          e.scenery;
        if (!isHere && !big && far > 46) continue;
        const c = e.dir.x * cx + e.dir.y * cy + e.dir.z * cz;
        if (c < edge - (big ? 0.3 + 2.6 / w.r : 0.16)) continue;
        drawOne(e, t, isHere);
      }
    }
    for (let i = T.fading.length - 1; i >= 0; i--) {
      const e = T.fading[i];
      if (t - e.gone > 0.3) {
        T.fading.splice(i, 1);
        continue;
      }
      drawOne(e, t, false);
    }
  };
  // Warm pools of light after dark come from soft glowing particles rather than extra lamps, which phones find heavy.
  T.glow = function (here, dt) {
    if (U.uNight.value < 0.35) return;
    for (const e of here.ents) {
      const h = e.light || (e.kind === 'lantern' ? 1.38 : 0);
      if (!h || !chance(dt * 9)) continue;
      const p = G.spark({
        p: _u.copy(e.pos).addScaledVector(e.dir, h),
        life: 0.7,
        size: 2.6,
        end: 2.6,
        a: 0.1 * U.uNight.value,
        col: 0xffc46a,
        light: 1,
        fadeIn: 0.3
      });
      p.kind = 0;
    }
  };
})((window.GF = window.GF || {}));
