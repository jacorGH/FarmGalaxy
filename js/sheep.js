/* Galaxy Farm: the flock. Wandering, pens, wool, hearts, lambs, and following you between worlds. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp, damp, smooth, rand, pick, chance } = GF,
    D = GF.data,
    G = GF.gfx,
    W = GF.worlds,
    T = GF.things,
    S = GF.S,
    U = G.U;
  const F = (GF.sheep = {});
  const _v = new V3(),
    _u = new V3(),
    _n = new V3(),
    _h = new V3(),
    _q = new THREE.Quaternion(),
    _b = new THREE.Matrix4(),
    _m = new THREE.Matrix4(),
    _l = new THREE.Matrix4(),
    _e = new THREE.Euler(),
    _s = new V3(),
    _p = new V3(),
    _lq = new THREE.Quaternion(),
    ONE = new V3(1, 1, 1);

  // A fence counts towards a pen from this far away. A pen needs this many, on this many of 8 sides.
  const PEN_R = 7,
    PEN_N = 5,
    PEN_SIDES = 5;
  F.PEN_N = PEN_N;
  F.PEN_SIDES = PEN_SIDES;

  F.name = () => {
    const used = new Set(GF.flock().map((s) => s.name));
    const free = D.SHEEP_NAMES.filter((n) => !used.has(n));
    return free.length ? pick(free) : pick(D.SHEEP_NAMES) + ' II';
  };
  // o: breed, name, wool (days grown), has (ready to shear), fed, fedToday, brush, brushed, petted, love, penned, lamb (days until grown)
  F.add = function (w, dir, o) {
    const e = T.add(
      w,
      'sheep',
      dir,
      Object.assign(
        {
          breed: w.def.breed || 'meadow',
          wool: 0,
          has: false,
          fed: 0,
          fedToday: false,
          brush: 0,
          brushed: false,
          petted: false,
          love: 0,
          penned: false,
          lamb: 0
        },
        o
      )
    );
    if (!e.name) e.name = F.name();
    e.f = GF.tangents(e.dir)[0].clone().applyAxisAngle(e.dir, rand(TAU));
    e.hop = rand(TAU);
    e.y = 0;
    e.vis = e.pos.clone();
    e.vq = GF.stand(e.dir, e.f, new THREE.Quaternion());
    e.mode = 'idle';
    e.until = rand(1, 5);
    e.graze = 0;
    e.size = 0.7;
    e.solid = 0;
    return e;
  };
  F.sized = (e) => (e.lamb > 0 ? 0.52 + 0.3 * (1 - e.lamb / D.LAMB_DAYS) : 1);
  F.grade = (e) => (e.brush >= D.BRUSH_DAYS ? 2 : e.fed >= D.WOOL_DAYS ? 1 : 0);
  F.hearts = (e) => Math.floor(e.love / 20);
  F.meet = function (breed) {
    if (S.breeds[breed] || GF.net.guest) return false;
    S.breeds[breed] = { day: S.day, shorn: 0 };
    const b = D.BREEDS[breed];
    GF.emit('breed', breed);
    GF.ui.news({
      title: b.name + ' sheep',
      text: b.blurb,
      icon: 'sheep_' + breed,
      tag: b.mix ? 'New cross-breed!' : 'New breed!'
    });
    GF.sfx('fanfare');
    return true;
  };

  // ---------- pens ----------
  const fences = (w, dir) => w.ents.filter((e) => e.type === 'fence' && e.dir.distanceTo(dir) * w.r < PEN_R);
  F.sides = function (w, dir, list) {
    list = list || fences(w, dir);
    GF.tangents(dir, _v, _u);
    const set = new Set();
    list.forEach((f) => {
      _n.copy(f.dir).sub(dir);
      const a = Math.atan2(_n.dot(_u), _n.dot(_v));
      set.add(Math.floor(((a + Math.PI) / TAU) * 8) % 8);
    });
    return set.size;
  };
  F.penInfo = (e) => {
    const l = fences(e.w, e.dir);
    return { n: l.length, sides: F.sides(e.w, e.dir, l) };
  };
  // A penned sheep is judged from the middle of its pen, so it can stroll to the edge without "escaping".
  F.checkPen = function (e) {
    const was = e.penned,
      probe = was && e.penC ? e.penC : e.dir,
      l = fences(e.w, probe);
    e.penned = l.length >= PEN_N && F.sides(e.w, probe, l) >= PEN_SIDES;
    if (e.penned) {
      const c = new V3();
      l.forEach((f) => c.add(f.dir));
      c.normalize();
      let mean = 0;
      l.forEach((f) => {
        mean += f.dir.distanceTo(c);
      });
      mean = (mean / l.length) * e.w.r;
      e.penC = c;
      e.penR = clamp(mean * 0.66 - 0.35, 0.5, 5);
    } else e.penC = null;
    return e.penned && !was;
  };
  // The nearest pen on this world: its middle, and how much room there is inside. Null if there is none.
  F.findPen = function (w, dir) {
    const all = w.ents.filter((e) => e.type === 'fence');
    let best = null,
      bd = 1e9;
    if (all.length < PEN_N) return null;
    for (const f of all) {
      // settle on the middle of the fences around this one
      const c = f.dir.clone();
      let l = [];
      for (let i = 0; i < 4; i++) {
        l = fences(w, c);
        const m = new V3();
        l.forEach((x) => m.add(x.dir));
        c.copy(m.normalize());
      }
      l = fences(w, c);
      if (l.length < PEN_N || F.sides(w, c, l) < PEN_SIDES) continue;
      const d = c.distanceTo(dir) * w.r;
      if (d >= bd - 0.01) continue;
      bd = d;
      const mean = (l.reduce((a, x) => a + x.dir.distanceTo(c), 0) / l.length) * w.r;
      best = { c, R: clamp(mean * 0.66 - 0.35, 0.5, 5) };
    }
    return best;
  };
  F.checkAll = function () {
    let n = 0;
    GF.flock().forEach((e) => {
      if (e !== F.carried && e.mode !== 'follow' && e.mode !== 'leap' && F.checkPen(e)) n++;
    });
    if (n) {
      GF.track('penned', n);
      GF.toast(
        n > 1 ? `${n} sheep penned! Wool in ${D.WOOL_DAYS} days.` : `Sheep penned! Wool in ${D.WOOL_DAYS} days.`,
        'wool_meadow'
      );
      GF.sfx('good');
    }
  };

  // ---------- looking after them ----------
  F.cheer = (e, n) => {
    G.burst(_p.copy(e.vis).addScaledVector(e.dir, 1.5), e.dir, n || 4, {
      col: 0xff6f9a,
      kind: 'heart',
      size: 0.34,
      end: 0.2,
      rise0: 0.8,
      rise: 1.7,
      out: 0.7,
      life: 1.1
    });
  };
  F.addLove = function (e, n) {
    const was = F.hearts(e);
    e.love = clamp(e.love + n, 0, 100);
    if (F.hearts(e) > was) {
      GF.toast(`${e.name} likes you more! ${'♥'.repeat(F.hearts(e))}`, 'heart');
      if (e.love >= 100) GF.sfx('fanfare');
    }
  };
  F.baa = function (e, loud) {
    GF.sfx('baa', { pitch: (e.lamb ? 1.7 : 1) * (0.9 + (e.id % 7) * 0.035), far: loud ? 0 : 0.5 });
    GF.ui.bubble(e, e.lamb ? 'Meh!' : 'Baaa!');
  };

  const act = GF.act;
  act.pet = function ({ id }) {
    const e = T.byId.get(id);
    if (!e) return;
    F.meet(e.breed);
    if (e.petted) {
      F.cheer(e, 1);
      F.baa(e, true);
      return;
    }
    e.petted = true;
    GF.track('petted');
    F.addLove(e, 6);
    F.cheer(e, 5);
    F.baa(e, true);
    e.joy = 1.2;
    GF.sync();
  };
  act.shear = function ({ id, luck }) {
    const e = T.byId.get(id);
    if (!e || !e.has) return;
    const g = F.grade(e),
      item = D.woolId(e.breed, g),
      n = 1 + (luck ? 1 : 0) + (e.love >= 100 && chance(0.35) ? 1 : 0);
    F.meet(e.breed);
    GF.add(item, n);
    S.breeds[e.breed].shorn += n;
    GF.track('sheared', n);
    if (g === 2) GF.track('superwool', n);
    e.has = false;
    e.wool = 0;
    e.fed = 0;
    e.brush = 0;
    e.brushed = false;
    T.hit(e);
    e.joy = 1;
    const b = D.BREEDS[e.breed];
    G.burst(_p.copy(e.vis).addScaledVector(e.dir, 0.9), e.dir, 16, {
      col: [b.coat, 0xffffff, b.crease],
      kind: 'flake',
      size: 0.4,
      end: 0.15,
      rise0: 1,
      rise: 3.4,
      out0: 0.5,
      out: 2.4,
      life: 1.0,
      fall: 4,
      drag: 1
    });
    GF.sfx('shear');
    GF.ui.float(e, `+${n} ${D.GOODS[item].name}`, 'wool_' + e.breed);
    GF.sync();
  };
  act.brush = function ({ id }) {
    const e = T.byId.get(id);
    if (!e || !e.has || e.brushed) return;
    e.brushed = true;
    e.brush++;
    F.addLove(e, 6);
    GF.track('brushed');
    F.cheer(e, 3);
    GF.sfx('brush');
    G.burst(_p.copy(e.vis).addScaledVector(e.dir, 1.2), e.dir, 8, {
      col: 0xfff2b0,
      kind: 'star',
      size: 0.26,
      light: 1,
      rise: 1.4,
      out: 1.4,
      life: 0.8
    });
    GF.toast(
      e.brush >= D.BRUSH_DAYS
        ? `${e.name} is fully brushed. Shear now for Super wool!`
        : `Brushed ${e.name}. ${e.brush} of ${D.BRUSH_DAYS} days in a row.`,
      'wool_' + e.breed
    );
    GF.sync();
  };
  act.feed = function ({ id }) {
    const e = T.byId.get(id);
    if (!e || e.fedToday) return;
    if (!GF.take('fodder')) {
      GF.toast('No fodder. Grow grass, or cut wild grass.', 'fodder');
      return;
    }
    F.feedOne(e);
    GF.sync();
  };
  F.feedOne = (e) => {
    e.fedToday = true;
    if (!e.has) e.fed++;
    F.addLove(e, 4);
    F.cheer(e, 2);
    GF.track('fed');
  };
  act.feedAll = function () {
    const hungry = GF.flock().filter((e) => e.penned && !e.fedToday && !e.lambFed);
    let n = 0;
    for (const e of hungry) {
      if (!GF.take('fodder')) break;
      F.feedOne(e);
      n++;
    }
    if (n) {
      GF.sfx('munch');
      GF.toast(
        `Fed ${GF.plural(n, 'sheep', 'sheep')}${n < hungry.length ? `, ${hungry.length - n} still hungry` : ''}.`,
        'fodder'
      );
    } else GF.toast(hungry.length ? 'No fodder. Grow grass, or cut wild grass.' : 'No penned sheep need feeding.', 'fodder');
    GF.sync();
  };
  // Nana Purl knows people who would love a sheep. Never the last of its breed, and never your last few.
  F.canRehome = (e) =>
    GF.flock().filter((x) => x.breed === e.breed).length < 2
      ? `${e.name} is your only ${D.BREEDS[e.breed].name} sheep.`
      : e === F.carried
        ? 'Put them down first.'
        : null;
  F.thanks = (e) => Math.round((60 + D.BREEDS[e.breed].price * (e.lamb ? 0.5 : 1) + e.love) / 5) * 5;
  act.rehome = function ({ id }) {
    const e = T.byId.get(id);
    if (!e || F.canRehome(e)) return;
    const n = F.thanks(e);
    T.remove(e);
    F.followers = F.followers.filter((x) => x !== e);
    GF.earn(n);
    GF.track('rehomed');
    GF.sfx('good');
    GF.toast(`${e.name} is off to a lovely new home. +${n} coins`, 'heart');
    GF.sync();
  };
  act.rename = function ({ id, name }) {
    const e = T.byId.get(id);
    if (!e) return;
    e.name = String(name).slice(0, 14).trim() || e.name;
    GF.sync();
  };

  F.shearReady = (e) => e.has;
  F.status = function (e) {
    if (e.lamb > 0) return `Lamb, grown in ${GF.plural(e.lamb, 'day')}`;
    if (e.has) {
      const g = F.grade(e);
      return `${D.GRADES[g].label}${D.BREEDS[e.breed].wool} ready to shear`;
    }
    if (e.penned) return `Wool ready in ${GF.plural(Math.max(1, D.WOOL_DAYS - e.wool), 'day')}`;
    const p = F.penInfo(e);
    return p.n
      ? `Not penned yet: ${p.n} of ${PEN_N} fences, on ${p.sides} of ${PEN_SIDES} sides`
      : 'Wandering. Build a pen for wool.';
  };

  // ---------- a new day ----------
  F.newDay = function (lucky) {
    const news = [];
    W.list.forEach((w) => {
      const flock = w.ents.filter((e) => e.type === 'sheep');
      if (!flock.length) return;
      // troughs feed penned sheep on their own world
      const tr = w.ents.filter((e) => e.kind === 'trough' && e.hay > 0);
      flock.forEach((e) => {
        if (e.mode !== 'follow') F.checkPen(e);
        if (!e.penned || e.fedToday) return;
        const t = tr.find((x) => x.hay > 0);
        if (t) {
          t.hay--;
          e.fedToday = true;
          if (!e.has) e.fed++;
          e.love = clamp(e.love + 3, 0, 100);
        }
      });
      flock.forEach((e) => {
        if (e.lamb > 0) {
          e.lamb--;
          if (e.lamb === 0) news.push(`${e.name} is all grown up!`);
        } else if (e.has) {
          if (!e.brushed) e.brush = 0;
        } else if (e.penned) {
          e.wool++;
          if (e.wool >= D.WOOL_DAYS) {
            e.has = true;
            e.grownAt = U.uTime.value;
          }
        }
        if (e.love >= 100 && e.penned && chance(0.25)) {
          S.dust += 2;
          GF.track('gifts');
        }
        e.brushed = false;
        e.petted = false;
        e.wasFed = e.fedToday;
        e.fedToday = false;
      });
      // a shearing shed does the work overnight
      if (w.ents.some((e) => e.kind === 'shed')) {
        let n = 0;
        flock.forEach((e) => {
          if (!e.has) return;
          const id = D.woolId(e.breed, F.grade(e));
          S.chest[id] = (S.chest[id] || 0) + 1;
          F.meet(e.breed);
          S.breeds[e.breed].shorn++;
          e.has = false;
          e.wool = 0;
          e.fed = 0;
          e.brush = 0;
          n++;
        });
        if (n) {
          GF.track('sheared', n);
          news.push(`The shearing shed on ${w.name} put ${GF.plural(n, 'fleece')} in your chest.`);
        }
      }
      // lambs: two grown, happy, well-fed sheep in the same pen
      const ready = flock.filter((e) => e.penned && !e.lamb && e.love >= 60 && e.wasFed);
      const done = new Set();
      let born = false;
      for (const a of ready) {
        if (done.has(a)) continue;
        const near = ready.filter((x) => x !== a && !done.has(x) && x.penC && a.penC && x.penC.distanceTo(a.penC) * w.r < 1.2),
          mate = near.filter((x) =>
            D.MIXED_BREEDS.some(
              (m) => a.breed !== x.breed && D.BREEDS[m].mix.includes(a.breed) && D.BREEDS[m].mix.includes(x.breed)
            )
          ),
          b = mate[0] || near[0];
        if (!b) continue; // a pair that can make something new goes first
        done.add(a);
        done.add(b);
        if (w.ents.filter((e) => e.type === 'sheep').length >= D.FLOCK_CAP) {
          if (!news.full && S.day % 4 === 0)
            news.push(`${w.name} has no room for more lambs. Lead a few sheep to another world.`);
          news.full = true;
          continue;
        }
        if (!lucky && (born || !chance(0.3))) continue;
        born = true;
        const breed = F.cross(a.breed, b.breed, lucky),
          d = T.step(w, a.dir, rand(TAU), 0.8),
          l = F.add(w, d, { breed, lamb: D.LAMB_DAYS, love: 40, pop: true, penned: true });
        l.penC = a.penC.clone();
        l.penR = a.penR;
        GF.track('lambs');
        news.push(`${a.name} and ${b.name} have a lamb! Meet ${l.name}, a ${D.BREEDS[breed].name}.`);
        F.meet(breed);
      }
    });
    return news;
  };
  // What breed a lamb will be. Two different parents may bring out one of the six cross-breeds.
  F.cross = function (a, b, lucky) {
    if (a === b) return a;
    const mix = D.MIXED_BREEDS.find((m) => D.BREEDS[m].mix.includes(a) && D.BREEDS[m].mix.includes(b));
    if (mix && (lucky || chance(S.breeds[mix] ? 0.45 : 0.6))) return mix;
    return chance(0.5) ? a : b;
  };

  // ---------- carrying ----------
  F.carried = null;
  F.pickUp = function (e) {
    if (F.carried) {
      GF.toast('You already have your hands full.', 'lamb');
      return;
    }
    F.carried = e;
    e.penned = false;
    e.penC = null;
    e.mode = 'carried';
    F.meet(e.breed);
    F.baa(e, true);
    GF.toast(`Carrying ${e.name}. Tap the ground to put them down.`, 'lamb');
    if (GF.net.guest) GF.net.send('lift', { id: e.id });
  };
  act.lift = ({ id }) => {
    const e = T.byId.get(id);
    if (e) {
      e.mode = 'carried';
      e.penned = false;
      e.penC = null;
    }
  };
  act.putDown = function ({ id, w: wid, d }) {
    const e = T.byId.get(id),
      w = W.by[wid];
    if (!e || !w) return;
    const dir = new V3(...d),
      from = e.w;
    if (from !== w) {
      from.ents.splice(from.ents.indexOf(e), 1);
      e.w = w;
      w.ents.push(e);
      GF.track('moved');
      if (D.BREEDS[e.breed].world !== w.id) GF.track('led');
    }
    e.dir.copy(dir).normalize();
    T.seat(e);
    e.vis.copy(e.pos);
    e.mode = 'idle';
    e.until = 2;
    e.f = GF.tangents(e.dir)[0].clone();
    const was = F.checkPen(e);
    if (was) {
      GF.track('penned');
      GF.sfx('good');
    } else GF.sfx('thud');
    GF.toast(
      e.penned
        ? `${e.name} is in the pen. Wool in ${GF.plural(Math.max(1, D.WOOL_DAYS - e.wool), 'day')}.`
        : `Put ${e.name} down.`,
      'wool_' + e.breed
    );
    GF.sync();
  };
  F.putDown = function (w, dir) {
    const e = F.carried;
    F.carried = null;
    if (GF.net.guest) {
      if (e.w !== w) {
        const i = e.w.ents.indexOf(e);
        if (i >= 0) e.w.ents.splice(i, 1);
        e.w = w;
        w.ents.push(e);
      }
      e.dir.copy(dir).normalize();
      e.nd = e.dir.clone();
      T.seat(e);
      e.mode = 'idle';
    }
    act.call('putDown', { id: e.id, w: w.id, d: dir.toArray() });
  };

  // ---------- following ----------
  F.followers = [];
  F.maxFollow = () => 3 + Math.min(5, Math.floor(GF.count('breeds') / 2));
  F.whistle = function () {
    const P = GF.player;
    GF.sfx('whistle');
    GF.ui.bubble({ w: P.w, pos: P.pos, dir: P.up }, '♪');
    if (GF.net.guest) {
      GF.toast('The flock only follows the owner of the farm.', 'whistle');
      return;
    }
    if (F.followers.length) {
      const n = F.followers.length;
      F.followers.forEach((e) => {
        if (e.mode === 'leap') {
          e.lp.stay = true; // still in the air: it lands first
          return;
        }
        e.mode = 'idle';
        e.until = 1.5;
        if (F.checkPen(e)) GF.track('penned');
      });
      F.followers = [];
      GF.toast(`${GF.plural(n, 'sheep', 'sheep')} staying here.`, 'whistle');
      GF.sync();
      return;
    }
    const near = P.w.ents
      .filter((e) => e.type === 'sheep' && e !== F.carried && e.pos.distanceTo(P.pos) < 9)
      .sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))
      .slice(0, F.maxFollow());
    if (!near.length) {
      GF.toast('No sheep close enough to hear you.', 'whistle');
      return;
    }
    near.forEach((e, i) => {
      e.mode = 'follow';
      e.penned = false;
      e.penC = null;
      e.joy = 1;
      e.slot = i;
      F.meet(e.breed);
      if (i < 2) setTimeout(() => F.baa(e, true), 180 + i * 260);
    });
    F.followers = near;
    GF.toast(`${GF.plural(near.length, 'sheep', 'sheep')} following you.`, 'whistle');
  };
  // They leap with you: up to your side, across the sky in a loose flock, then down around you one by one.
  F.leapAfter = function (from, to) {
    F.followers.forEach((e, i) => {
      if (e.w !== from) return;
      e.mode = 'leap';
      e.lp = {
        from,
        to,
        i: i % BESIDE.length,
        k: -(0.35 + i * 0.28),
        p0: e.pos.clone(),
        u0: e.dir.clone(),
        fly: GF.player.leap
      };
    });
  };
  // Where each one flies, as you see it from behind: right, up and back from you. The sky ahead stays clear.
  const BESIDE = [
    [-2.1, -0.8, 0.3],
    [2.1, -0.8, 0.3],
    [-2.9, 1, 1],
    [2.9, 1, 1],
    [-1.1, -2.5, 0.9],
    [1.1, -2.5, 0.9],
    [-3, -2.4, 1.8],
    [3, -2.4, 1.8]
  ];
  // Where it comes down: how far round from the way you face, and how far away.
  const LAND = [
    [0.75, 2.7],
    [-0.75, 2.7],
    [1.5, 2.7],
    [-1.5, 2.7],
    [0.2, 4],
    [-0.35, 4.2],
    [2.2, 3],
    [-2.2, 3]
  ];
  // A sheep flying beside you that touches this stardust catches it.
  F.catcher = (p) => F.followers.find((e) => e.mode === 'leap' && e.lp.with > 0.9 && e.vis.distanceTo(p) < 1.7);

  // ---------- moving about ----------
  const trail = [];
  let trailAt = 0;
  F.record = function (P, dt) {
    trailAt += dt;
    if (trailAt > 0.05) {
      trailAt = 0;
      trail.unshift({ d: P.dir.clone(), w: P.w });
      if (trail.length > 90) trail.pop();
    }
  };
  F.resetTrail = () => {
    trail.length = 0;
  };

  // Runs where the dog sends it: the straightest way that stays out of the water, and over any fence.
  const WAYS = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.3, -2.3];
  function drive(e, dt, sp) {
    const H = e.hd,
      w = e.w,
      d = e.dir.distanceTo(H.goal) * w.r;
    H.t += dt;
    if (d < H.R) H.inside = (H.inside || 0) + dt;
    if (d < H.near || H.inside > 1.5 || H.t > 45) {
      e.mode = 'idle';
      e.until = rand(3, 7);
      e.hd = null;
      if (F.checkPen(e)) GF.track('penned');
      return false;
    }
    _v.copy(H.goal).sub(e.dir);
    GF.flatten(_v, e.dir);
    if (_v.lengthSq() < 1e-9) _v.copy(e.f);
    _v.normalize();
    if (w.sea === null && !w.basinAt(e.dir, 0.1))
      for (const a of WAYS) {
        _u.copy(_v).applyAxisAngle(e.dir, a * H.side);
        GF.walkDir(e.dir, _u, 1.6, w.r, _h);
        if (w.basinAt(_h, 0.2)) continue;
        if (a < 0) H.side = -H.side; // keep going round the same way
        _v.copy(_u);
        break;
      }
    e.f.lerp(_v, 1 - Math.exp(-dt * 7));
    GF.flatten(e.f, e.dir).normalize();
    GF.walkDir(e.dir, e.f, Math.min(sp * dt, d), w.r, e.dir);
    if (!(e.over > 0))
      for (const x of w.ents) {
        if (x.type !== 'fence' || x.dir.distanceTo(e.dir) * w.r > 1.05) continue;
        if (_u.copy(x.dir).sub(e.dir).dot(e.f) > 0) {
          e.over = 0.46;
          GF.sfx('boing', { far: 0.6, pitch: 1.3 });
          break;
        }
      }
    return true;
  }
  function walk(e, dt, sp) {
    const w = e.w;
    GF.flatten(e.f, e.dir).normalize();
    _n.copy(e.dir);
    GF.walkDir(e.dir, e.f, sp * dt, w.r, _h);
    if (w.basinAt(_h, 0.15) && !w.basinAt(e.dir, 0.15)) {
      e.f.negate();
      e.mode = 'idle';
      e.until = rand(1, 3);
      return false;
    }
    e.dir.copy(_h);
    GF.flatten(e.f, e.dir).normalize();
    return true;
  }
  function keepIn(e) {
    if (!e.penned || !e.penC) return;
    const d = e.dir.distanceTo(e.penC) * e.w.r;
    if (d > e.penR) {
      e.dir.lerp(e.penC, 1 - e.penR / d).normalize();
      _v.copy(e.dir).sub(e.penC);
      GF.flatten(_v, e.dir);
      if (_v.lengthSq() > 1e-9) {
        _v.normalize();
        const k = e.f.dot(_v);
        if (k > 0) e.f.addScaledVector(_v, -2 * k);
        GF.flatten(e.f, e.dir).normalize();
      }
    }
  }
  F.update = function (dt) {
    const P = GF.player,
      here = P.w,
      t = U.uTime.value,
      night = GF.isNight();
    F.record(P, dt);
    F.followers = F.followers.filter((e) => T.byId.has(e.id) && (e.mode === 'follow' || e.mode === 'leap'));
    for (const w of W.list) {
      if (!w.ents.length || (w !== here && w.camDist > 70)) {
        // far worlds rest, unless someone there is in the air or trying to catch up with you
        if (w !== here && !w.ents.some((e) => e.type === 'sheep' && (e.mode === 'leap' || e.mode === 'follow'))) continue;
      }
      for (const e of w.ents.slice()) {
        if (e.type !== 'sheep') continue;
        if (e.joy > 0) e.joy -= dt;
        if (e === F.carried || e.mode === 'carried') {
          if (e !== F.carried) continue;
          _v.copy(P.pos).addScaledVector(P.up, 1.75 + Math.sin(t * 6) * 0.03);
          e.vis.lerp(_v, 1 - Math.exp(-dt * 26));
          e.vq.slerp(P.q, 0.35);
          e.hop = 0;
          e.y = 0;
          continue;
        }
        if (e.mode === 'leap') {
          leapStep(e, dt);
          continue;
        }
        let moving = false,
          sp = 0;
        if (GF.net.guest) {
          if (e.nd) {
            _v.copy(e.nd).sub(e.dir);
            const d = _v.length() * w.r;
            if (d > 0.05) {
              GF.flatten(_v, e.dir);
              if (_v.lengthSq() > 1e-9) e.f.lerp(_v.normalize(), 0.15);
              e.dir.lerp(e.nd, 1 - Math.exp(-dt * 5)).normalize();
              moving = true;
              sp = 1.4;
            }
          }
        } else if (e.mode === 'follow') {
          if (e.w !== P.w || P.leap) {
            if (e.w !== P.w && !P.leap && P.w.kind !== 'inside') {
              e.mode = 'leap';
              e.lp = { from: e.w, to: P.w, k: -0.3 * e.slot, p0: e.pos.clone(), u0: e.dir.clone() };
              continue;
            }
          } else {
            const lag = Math.min(trail.length - 1, 7 + F.followers.indexOf(e) * 7),
              g = lag >= 0 && trail[lag].w === w ? trail[lag].d : P.dir;
            _v.copy(g).sub(e.dir);
            const d = _v.length() * w.r,
              dp = e.dir.distanceTo(P.dir) * w.r;
            if (d > 0.5 && dp > 1.3 + F.followers.indexOf(e) * 0.5) {
              GF.flatten(_v, e.dir).normalize();
              e.f.lerp(_v, 1 - Math.exp(-dt * 8));
              sp = clamp(d * 2.4, 2.5, 15);
              GF.flatten(e.f, e.dir).normalize();
              GF.walkDir(e.dir, e.f, Math.min(sp * dt, d), w.r, e.dir);
              moving = true;
            }
          }
        } else if (e.mode === 'herd') {
          sp = 5.6;
          moving = drive(e, dt, sp);
        } else {
          e.until -= dt;
          if (e.until <= 0) {
            if (e.mode === 'walk' || (night && chance(0.8))) {
              e.mode = night && (e.penned || chance(0.7)) ? 'sleep' : chance(0.5) ? 'graze' : 'idle';
              e.until = e.mode === 'sleep' ? rand(20, 60) : rand(3, 8);
            } else {
              e.mode = 'walk';
              e.until = rand(0.9, e.penned ? 1.7 : 2.6);
              e.f.applyAxisAngle(e.dir, rand(-1.9, 1.9));
            }
          }
          if (e.mode === 'sleep' && !night) {
            e.mode = 'idle';
            e.until = rand(0.5, 3);
          }
          if (e.mode === 'walk') {
            moving = walk(e, dt, 1.25);
            sp = 1.25;
            if (e.penned) keepIn(e);
          }
        }
        // keep a little space between them
        if (!GF.net.guest && e.mode !== 'sleep')
          for (const o of w.ents) {
            if (o === e || o.type !== 'sheep' || o.mode === 'carried' || o.mode === 'leap') continue;
            const d = o.dir.distanceTo(e.dir) * w.r,
              min = (1.35 * (F.sized(e) + F.sized(o))) / 2;
            if (d < min) {
              _v.copy(e.dir).sub(o.dir);
              if (_v.lengthSq() < 1e-9) _v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1));
              GF.flatten(_v, e.dir).normalize();
              GF.walkDir(e.dir, _v, (min - d) * Math.min(1, dt * 4), w.r, e.dir);
              keepIn(e);
            }
          }
        const b = D.BREEDS[e.breed];
        e.moving = damp(e.moving || 0, moving ? 1 : 0, 9, dt);
        e.hop += dt * (moving ? (b.floaty ? 6 : 8.6) + Math.min(6, sp * 0.45) : 0);
        const h = moving || e.moving > 0.2 ? Math.abs(Math.sin(e.hop)) : 0,
          jump =
            (e.joy > 0 ? Math.abs(Math.sin(e.joy * 7)) * 0.55 : 0) +
            (e.over > 0 ? Math.sin((1 - e.over / 0.46) * Math.PI) * 0.88 : 0);
        if (e.over > 0) e.over -= dt;
        e.y = damp(e.y, h * (b.floaty ? 0.85 : 0.42) * e.moving + jump, 30, dt);
        e.graze = damp(e.graze, e.mode === 'graze' ? 1 : e.mode === 'sleep' ? 0.55 : 0, 5, dt);
        e.rest = damp(e.rest || 0, e.mode === 'sleep' ? 1 : 0, 4, dt);
        T.seat(e);
        const wt = w.sea === null ? null : w.waterAt(e.dir);
        if (wt) e.pos.addScaledVector(e.dir, Math.max(0, wt.depth - 0.25));
        e.vis.lerp(e.pos, 1 - Math.exp(-dt * 22));
        if (e.vis.distanceTo(e.pos) > 6) e.vis.copy(e.pos);
        GF.stand(e.dir, e.f, _q);
        e.vq.slerp(_q, 1 - Math.exp(-dt * 9));
        if (w === here && e.mode === 'sleep' && chance(dt * 0.5))
          G.spark({
            p: _p.copy(e.vis).addScaledVector(e.dir, 1.5),
            v: _v.copy(e.dir).multiplyScalar(0.5),
            life: 2.2,
            size: 0.2,
            end: 0.42,
            kind: 'zed',
            col: 0xe6e0ff,
            wob: 0.2
          });
        if (w === here && chance(dt * 0.012) && e.mode !== 'sleep') F.baa(e);
        if (w === here && b.extra === 'embers' && chance(dt * 1.2))
          G.spark({
            p: _p.copy(e.vis).addScaledVector(e.dir, 1.1),
            v: _v.copy(e.dir).multiplyScalar(0.9),
            life: 1.1,
            size: 0.13,
            col: 0xffa23e,
            light: 1,
            wob: 0.2
          });
        if (w === here && (b.extra === 'stars' || b.extra === 'gold' || b.extra === 'corona') && chance(dt * 1.6))
          G.spark({
            p: _p.copy(e.vis).addScaledVector(e.dir, rand(0.6, 1.5)),
            v: _v.copy(e.dir).multiplyScalar(0.4),
            life: 1.1,
            size: 0.2,
            kind: 'star',
            col: 0xfff0a8,
            light: 1,
            wob: 0.4
          });
      }
    }
  };
  // ---------- in the air (pets fly the same way) ----------
  const puff = (e) => (e.type === 'sheep' ? D.BREEDS[e.breed].coat : e.col);
  // beside you, all the way across
  function flyBeside(e, L, dt) {
    const P = GF.player,
      A = L.fly,
      t = U.uTime.value,
      c = G.camera.matrixWorld.elements,
      [x, y, z] = L.beside || BESIDE[L.i];
    L.with = smooth(0.01 + L.i * 0.025, 0.27 + L.i * 0.04, A.k);
    if (!A.at || L.with <= 0) {
      T.seat(e);
      e.vis.lerp(e.pos, 0.3);
      return;
    }
    if (!L.sway) {
      L.sway = new V3();
      L.v = new V3();
      L.roll = 0;
      GF.sfx('boing', { far: 0.5 });
    }
    if (!L.said && L.with > 0.97) {
      L.said = true;
      if (e.type === 'pet') GF.pets.bark(e);
      else if (L.i < 2) F.baa(e);
    }
    // when you steer they swing after you, those further back a little later
    L.sway.lerp(_u.copy(P.pos).sub(A.at), 1 - Math.exp(-dt * (6 - L.i * 0.4)));
    _n.copy(e.vis);
    _v.copy(A.at)
      .add(L.sway)
      .addScaledVector(_u.set(c[0], c[1], c[2]), x + Math.sin(t * 1.7 + e.ph0) * 0.2)
      .addScaledVector(_h.set(c[4], c[5], c[6]), y + Math.sin(t * 2.3 + e.ph0 * 2) * 0.25)
      .addScaledVector(P.look, -z);
    e.vis.copy(L.p0).lerp(_v, L.with);
    L.v.copy(e.vis).sub(_n).divideScalar(Math.max(dt, 0.001));
    e.pos.copy(e.vis);
    // head over heels on the way up, and a roll whenever you boost
    if (A.boost > 1) L.roll = Math.min(TAU, L.roll + dt * 11);
    GF.stand(_u.copy(L.u0).lerp(_h, L.with).normalize(), P.look, _q);
    e.vq
      .copy(_q)
      .multiply(
        _lq.setFromEuler(
          _e.set(
            Math.sin(t * 2.1 + e.ph0) * 0.12 - 0.2 + L.with * TAU,
            Math.sin(t * 1.3 + e.ph0) * 0.2,
            Math.sin(t * 1.7 + e.ph0) * 0.2 + L.roll * (x < 0 ? 1 : -1)
          )
        )
      );
    e.hop += dt * 10;
    if (chance(dt * 22)) G.spark({ p: e.vis, life: 0.7, size: 0.32, col: puff(e), kind: 'flake', a: 0.7 });
  }
  // Leaves your side and comes down close to you, after you, where you can see it.
  function comeDown(e, L) {
    const P = GF.player,
      A = P.leap === L.fly ? P.leap : null,
      w = L.to,
      n = A ? A.n : P.w === w ? P.dir : e.vis.clone().sub(w.pos).normalize(),
      f = GF.flatten((A ? A.f : P.look).clone(), n),
      [turn, far] = L.land || LAND[L.i];
    if (f.lengthSq() < 0.01) f.copy(GF.tangents(n)[0]);
    f.normalize();
    for (let i = 0; i < 12; i++) {
      const d = GF.walkDir(
        n,
        f.clone().applyAxisAngle(n, turn + (i ? rand(-0.8, 0.8) : 0)),
        Math.min(far + rand(-0.2, 0.3) + (i > 6 ? 1.2 : 0), w.r * 0.6),
        w.r
      );
      L.n = d;
      if (!w.basinAt(d, 0.3) && !w.ents.some((o) => o.solid && o.dir.distanceTo(d) * w.r < o.solid + 0.5)) break;
    }
    L.p0.copy(e.vis);
    L.u0.set(0, 1, 0).applyQuaternion(e.vq);
    L.q0 = e.vq.clone();
    L.p3 = w.ground(L.n);
    L.face = GF.flatten(n.clone().sub(L.n), L.n).normalize(); // looking at you
    L.k = 0;
    L.time = (A ? ((1 - A.k) * A.T) / A.boost : 0) + 0.3 + L.i * 0.17;
    const d = L.p0.distanceTo(L.p3),
      v = L.v ? L.v.length() : 0;
    L.c = [
      L.p0.clone().addScaledVector(v > 0.01 ? L.v.normalize() : L.n, Math.min((v * L.time) / 3, d * 0.42)),
      L.p3.clone().addScaledVector(L.n, Math.max(4, d * 0.34))
    ];
  }
  function leapStep(e, dt) {
    const L = e.lp;
    e.graze = damp(e.graze, 0, 5, dt);
    e.rest = damp(e.rest || 0, 0, 5, dt);
    e.y = 0;
    e.moving = 1;
    if (L.fly && !L.c) {
      if (GF.player.leap === L.fly && L.fly.k < 0.76) return flyBeside(e, L, dt);
      if (L.with > 0) comeDown(e, L);
      else L.fly = null; // it never got off the ground, so it follows on its own
    }
    L.k += dt / (L.time || 0.95 + L.p0.distanceTo(L.to.pos) / 120);
    if (L.k < 0) {
      T.seat(e);
      e.vis.lerp(e.pos, 0.3);
      return;
    }
    if (!L.c) {
      L.n = L.p0.clone().sub(L.to.pos).normalize();
      const near = GF.player.w === L.to ? GF.player.dir : L.n;
      L.n = T.step(L.to, near, rand(TAU), rand(1.2, 2.8));
      L.p3 = L.to.ground(L.n);
      const d = L.p0.distanceTo(L.p3);
      L.c = [L.p0.clone().addScaledVector(L.u0, d * 0.36), L.p3.clone().addScaledVector(L.n, d * 0.32)];
      GF.sfx('boing', { far: 0.5 });
    }
    const k = Math.min(1, L.k),
      a = 1 - k;
    e.vis
      .set(0, 0, 0)
      .addScaledVector(L.p0, a * a * a)
      .addScaledVector(L.c[0], 3 * a * a * k)
      .addScaledVector(L.c[1], 3 * a * k * k)
      .addScaledVector(L.p3, k * k * k);
    e.pos.copy(e.vis);
    if (L.q0) {
      GF.stand(L.n, L.face, _q);
      e.vq.copy(L.q0).slerp(_q, smooth(0, 0.7, k));
      e.vq.multiply(_lq.setFromEuler(_e.set(smooth(0.1, 0.85, k) * TAU, 0, 0)));
    } else {
      _v.copy(L.u0).lerp(L.n, k).normalize();
      _u.copy(L.p3).sub(L.p0);
      GF.stand(_v, _u, _q);
      e.vq.copy(_q).multiply(_lq.setFromEuler(_e.set(-Math.sin(k * Math.PI) * 0.4 + (k < 0.8 ? (k * TAU) / 0.8 : 0), 0, 0)));
    }
    e.hop += dt * 10;
    if (chance(0.5)) G.spark({ p: e.vis, life: 0.6, size: 0.35, col: puff(e), kind: 'flake', a: 0.7 });
    if (k >= 1) {
      const w0 = e.w;
      const i = w0.ents.indexOf(e);
      if (i >= 0) w0.ents.splice(i, 1);
      e.w = L.to;
      L.to.ents.push(e);
      e.dir.copy(L.n);
      e.f = L.face ? L.face.clone() : GF.tangents(e.dir)[0].clone();
      T.seat(e);
      e.mode = L.stay ? 'idle' : 'follow';
      e.until = 1.5;
      e.lp = null;
      if (e.type === 'sheep') {
        if (D.BREEDS[e.breed].world !== L.to.id) GF.track('led');
        GF.track('moved');
      }
      G.burst(e.pos, e.dir, 6, { col: 0xffffff, a: 0.7, size: 0.5, end: 0.9, out: 2.4, rise: 0.8, life: 0.5, drag: 3 });
      GF.sfx('thud', { far: 0.4 });
      GF.sync();
    }
  }

  F.leapStep = leapStep;

  // ---------- drawing ----------
  const part = (x, y, z, rx, ry, rz, s) =>
    _l.compose(_p.set(x, y, z), _lq.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)), s ? _s.set(s, s, s) : ONE);
  F.draw = function () {
    const cam = G.camera.position,
      t = U.uTime.value;
    for (const w of W.list) {
      if (!w.found) continue;
      const D0 = cam.distanceTo(w.pos),
        far = D0 - w.r;
      if (far > 120) {
        if (!w.ents.some((e) => e.type === 'sheep' && e.mode === 'leap')) continue;
      }
      for (const e of w.ents) {
        if (e.type !== 'sheep') continue;
        if (e.mode !== 'leap' && e !== F.carried && w !== GF.player.w) {
          _v.copy(cam)
            .sub(w.pos)
            .multiplyScalar(1 / D0);
          if (e.dir.dot(_v) < w.r / D0 - 0.2) continue;
        }
        const b = e.breed,
          k = F.sized(e) * (e === F.carried ? 0.8 : 1) * (t - e.born < 0.5 ? clamp((t - e.born) / 0.3, 0.01, 1) : 1),
          hop = e.y,
          st = 1 + hop * 0.22 - (e.moving || 0) * 0.05 * Math.cos(e.hop * 2),
          grow = e.grownAt && t - e.grownAt < 0.7 ? 1 + Math.sin(((t - e.grownAt) / 0.7) * Math.PI) * 0.18 : 1;
        const breathe = Math.sin(t * 1.9 + e.ph0) * 0.012;
        _b.compose(
          _v.copy(e.vis).addScaledVector(e.dir, hop - (e.rest || 0) * 0.22 * k),
          e.vq,
          _s.set(k * (2 - st) * grow, k * (st + breathe) * grow, k * (2 - st) * grow)
        );
        const full = e.has || e.lamb > 0,
          dead = e.mode === 'sleep' || (t * 1.0 + e.ph0) % 4.1 < 0.12;
        G.draw('sheep_' + b + (full ? '' : '_lean'), _b);
        const g = e.graze || 0,
          nod = Math.sin(t * 5 + e.ph0) * 0.07 * g;
        _m.copy(_b).multiply(
          part(
            0,
            lerp(full ? 1.02 : 0.95, 0.42, g) + Math.sin(e.hop * 2) * 0.03 * (e.moving || 0),
            lerp(full ? 0.74 : 0.55, 0.86, g),
            g * 0.75 + nod,
            Math.sin(t * 0.7 + e.ph0) * 0.25 * (1 - g),
            0,
            e.lamb > 0 ? 1.18 : 1
          )
        );
        G.draw('sheephead_' + b, _m);
        if (dead) G.draw('sheeplid_' + b, _m);
        for (let i = 0; i < 4; i++) {
          const fx = i % 2 ? 0.27 : -0.27,
            fz = i < 2 ? 0.33 : -0.33,
            sw =
              Math.sin(e.hop + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7 * (e.moving || 0) +
              (e.rest || 0) * (i < 2 ? -1.3 : 1.3);
          G.draw('sheepleg_' + b, _m.copy(_b).multiply(part(fx, 0.37 - (e.rest || 0) * 0.06, fz, sw, 0, 0)));
        }
      }
    }
  };
})((window.GF = window.GF || {}));
