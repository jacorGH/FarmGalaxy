/* Galaxy Farm: pets. They live with you, follow you on foot and through the sky, and know a few tricks.
   Who a pet is (name, coat, how fond of you it is) lives in GF.S.pets and is saved. Its body is made fresh every time.
   To add another kind of animal: models in models-pets.js, an entry in D.PETS, pictures, and its own way of being drawn in DRAW. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp, damp, rand, pick, chance } = GF,
    D = GF.data,
    S = GF.S,
    G = GF.gfx,
    U = G.U,
    W = GF.worlds,
    T = GF.things,
    act = GF.act,
    P = GF.player,
    LOVE = D.PET_LOVE;
  const N = (GF.pets = { list: [], stray: null, dirty: true });
  const _v = new V3(),
    _u = new V3(),
    _n = new V3(),
    _h = new V3(),
    _p = new V3(),
    _was = new V3(),
    _s = new V3(),
    _q = new THREE.Quaternion(),
    _lq = new THREE.Quaternion(),
    _e = new THREE.Euler(),
    _b = new THREE.Matrix4(),
    _m = new THREE.Matrix4(),
    _l = new THREE.Matrix4(),
    _root = new THREE.Matrix4(),
    _head = new THREE.Matrix4();
  let toy = null, // the ball, while you play fetch
    job = null; // the sheep being rounded up

  // ---------- who they are ----------
  const info = (N.info = (e) => S.pets[e.i] || { name: 'Pup', coat: D.PETS.dog.first, love: 0 });
  N.coat = (e) => {
    const l = D.PETS[e.kind].coats,
      c = info(e).coat;
    return l[c] ? c : Object.keys(l)[0];
  };
  N.hearts = (p) => Math.floor((p.love || 0) / 20);
  N.with = (e) => e.mode !== 'stay'; // comes along with you
  N.name = () => pick(D.PETS.dog.names.filter((n) => !S.pets.some((p) => p.name === n)));
  const away = (a, b, w) => a.distanceTo(b) * w.r;

  // ---------- a body to move about ----------
  function body(o, w, dir) {
    const e = T.add(w, 'pet', dir, o);
    e.f = GF.tangents(e.dir)[0].clone();
    e.vis = e.pos.clone();
    e.vq = GF.stand(e.dir, e.f, new THREE.Quaternion());
    e.col = D.PETS[e.kind].coats[o.stray ? D.PETS[e.kind].first : N.coat(e)].top;
    return Object.assign(e, {
      mode: 'follow',
      want: '',
      still: 0,
      sp: 0,
      go: 0,
      gait: 0,
      sit: 0,
      lie: 0,
      flop: 0,
      fly: 0,
      swim: 0,
      dig: 0,
      wag: 0,
      joy: 0,
      y: 0,
      vy: 0,
      turn: 0,
      nod: 0,
      tilt: 0,
      tiltTo: 0,
      side: 1,
      sideT: rand(4, 9),
      next: rand(2, 6),
      barkT: rand(12, 30),
      digAt: S.time + rand(0.35, 1.2),
      hop: 0,
      graze: 0,
      rest: 0
    });
  }
  const wide = (x) => x.solid * (x.type === 'prop' ? x.s : 1), // how far something solid reaches
    clear = (w, d, gap) => !w.ents.some((x) => x.solid && away(x.dir, d, w) < wide(x) + (gap || 0.4)),
    free = (w, d) => !w.basinAt(d, 0.1) && clear(w, d);
  const near = (w, dir, a, far) => {
    for (let i = 0; i < 10; i++) {
      const d = T.step(w, dir, a + (i ? rand(-1.4, 1.4) : 0), far + i * 0.1);
      if (free(w, d)) return d;
    }
    return T.step(w, dir, a, far);
  };
  // Gives every pet its body: after a farm is loaded, and when a new pet moves in.
  N.place = function () {
    const old = N.list.slice();
    N.list.concat(N.stray || []).forEach((e) => {
      if (T.byId.get(e.id) === e) T.remove(e, 'now');
    });
    N.list = [];
    N.stray = null;
    toy = null;
    stopJob();
    S.pets.forEach((p, i) => {
      if (!D.PETS[p.kind]) return;
      const was = N.dirty ? null : old[i],
        st = p.stay && W.by[p.stay[0]] ? p.stay : null,
        w = was ? was.w : st ? W.by[st[0]] : P.w,
        e = body({ id: -9001 - i, kind: p.kind, i }, w, was ? was.dir : st ? new V3(...st[1]) : near(w, P.dir, rand(TAU), 1.8));
      if (st) e.mode = 'stay';
      N.list.push(e);
    });
    N.dirty = false;
  };
  function moveTo(e, w, dir) {
    if (e.w !== w) {
      const i = e.w.ents.indexOf(e);
      if (i >= 0) e.w.ents.splice(i, 1);
      e.w = w;
      w.ents.push(e);
    }
    e.show = null;
    e.dir.copy(dir).normalize();
    GF.flatten(e.f, e.dir);
    if (e.f.lengthSq() < 1e-6) GF.tangents(e.dir, e.f);
    e.f.normalize();
    T.seat(e);
    e.vis.copy(e.pos);
    GF.stand(e.dir, e.f, e.vq);
  }
  // Puts everyone who follows you right next to you, for when you wake up or arrive without a flight.
  N.toYou = function () {
    if (N.dirty || GF.net.guest) return;
    toy = null;
    stopJob();
    N.list.forEach((e) => {
      if (!N.with(e)) return;
      e.mode = 'follow';
      e.lp = null;
      e.want = 'sit';
      e.still = 2;
      moveTo(e, P.w, near(P.w, P.dir, rand(TAU), 1.7));
      e.f.copy(P.dir).sub(e.dir);
      GF.flatten(e.f, e.dir).normalize();
    });
  };

  // ---------- a pup at the door ----------
  // It turns up outside your cottage once you have settled in, and waits there until you say hello.
  const wanted = () => !S.pets.length && S.intro && S.day >= D.PETS.dog.from && !GF.net.guest && !!T.house;
  function turnUp() {
    const h = W.by.home,
      f = GF.flatten(new V3(0, 0, 1).applyQuaternion(T.house.q), T.house.dir).normalize();
    let d = null;
    for (const [a, far] of [
      [-0.5, 3.7],
      [0.55, 3.7],
      [-0.9, 3.6],
      [0.95, 3.6],
      [-0.2, 4.8],
      [0.3, 5.4]
    ]) {
      d = GF.walkDir(T.house.dir, f.clone().applyAxisAngle(T.house.dir, a), far, h.r).clone();
      if (T.clearAt(h, d, 0.4) && !h.basinAt(d, 0.2)) break;
    }
    const e = (N.stray = body({ id: -9000, kind: 'dog', i: -1, stray: true }, h, d));
    e.mode = 'wait';
    e.f.copy(f);
    GF.flatten(e.f, e.dir).normalize();
  }
  N.hint = () => (N.stray && P.w === N.stray.w && !P.cam.title ? { ent: N.stray, label: 'Woof!' } : null);
  act.adopt = function ({ kind, coat, name }) {
    if (GF.net.actor || S.pets.length >= 6 || !D.PETS[kind] || !D.PETS[kind].coats[coat]) return;
    const at = N.stray;
    S.pets.push({
      kind,
      coat,
      name:
        String(name || '')
          .slice(0, 14)
          .trim() || N.name(),
      love: 20,
      stay: null,
      pet: S.day,
      treat: 0,
      fetched: [0, 0],
      herded: 0,
      dug: 0,
      since: S.day
    });
    N.place();
    const e = N.list[N.list.length - 1],
      p = info(e);
    if (at) moveTo(e, at.w, at.dir);
    e.digAt = S.time + 0.5; // the first present comes soon
    e.joy = 2;
    e.hid = 0.5; // and out from behind you at once
    GF.track('pets');
    GF.sfx('fanfare');
    GF.sheep.cheer(e, 9);
    N.bark(e);
    GF.ui.news({
      title: p.name,
      icon: 'dog_' + coat,
      tag: 'A new friend!',
      text: `${p.name} goes wherever you go. Tap ${p.name} to play.`
    });
    GF.sync();
    GF.save();
  };

  // ---------- friendship ----------
  function love(p, n) {
    const was = N.hearts(p);
    p.love = clamp((p.love || 0) + n, 0, 100);
    if (N.hearts(p) <= was) return;
    if (p.love >= 100) {
      GF.sfx('fanfare');
      GF.ui.news({
        title: 'Best friends!',
        icon: 'dog_comet',
        tag: '♥♥♥♥♥',
        text: `${p.name} can wear the Comet coat now. Tap ${p.name}, then About.`
      });
    } else GF.toast(`${p.name} likes you more! ${'♥'.repeat(N.hearts(p))}`, 'heart');
  }
  N.bark = function (e, text) {
    const k = D.PETS[e.kind].coats[N.coat(e)];
    GF.sfx('woof', { pitch: (k.leg < 0.8 ? 1.25 : 1) * rand(0.95, 1.08), far: e.w === P.w ? 0 : 0.6 });
    GF.ui.bubble(e, text || pick(['Woof!', 'Woof!', 'Arf!', 'Ruff!']));
    e.nodK = 1;
  };
  N.pat = function (e) {
    e.joy = 1.3;
    e.still = 1.5;
    e.want = 'sit';
    GF.sheep.cheer(e, 5);
    N.bark(e);
    act.call('patPet', { i: e.i });
  };
  act.patPet = function ({ i }) {
    const p = S.pets[i];
    if (!p || p.pet === S.day) return;
    p.pet = S.day;
    love(p, LOVE.pet);
    GF.sync();
  };
  N.treatFor = () => D.FISH.filter((f) => S.bag[f.id] > 0).sort((a, b) => a.sell - b.sell)[0];
  act.petTreat = function ({ i }) {
    const p = S.pets[i],
      f = N.treatFor(),
      e = N.list[i];
    if (!p || !e) return;
    if (p.treat === S.day) {
      GF.toast(`${p.name} is full. One treat a day.`, 'heart');
      return;
    }
    if (!f) {
      GF.toast(`${p.name} loves fish. Catch one for a treat.`, 'rod');
      return;
    }
    GF.take(f.id);
    p.treat = S.day;
    GF.sfx('munch');
    GF.sheep.cheer(e, 7);
    e.joy = 1.6;
    GF.toast(`${p.name} loved the ${f.name}!`, 'fish_' + f.id);
    love(p, LOVE.treat);
    GF.sync();
  };
  act.petLook = function ({ i, coat, name }) {
    const p = S.pets[i];
    if (!p) return;
    const c = coat && D.PETS[p.kind].coats[coat];
    if (c && N.hearts(p) >= (c.hearts || 0)) p.coat = coat;
    if (name) p.name = String(name).slice(0, 14).trim() || p.name;
    if (N.list[i]) N.list[i].col = D.PETS[p.kind].coats[N.coat(N.list[i])].top;
    GF.sync();
  };
  // Waits where it is, or comes along again.
  act.petStay = function ({ i, stay }) {
    const p = S.pets[i],
      e = N.list[i];
    if (!p || !e || GF.net.actor) return;
    if (stay) {
      if (e.mode === 'leap' || P.leap) return;
      cancel(e);
      p.stay = [e.w.id, e.dir.toArray().map((x) => Math.round(x * 1e5) / 1e5)];
      e.mode = 'stay';
      e.want = 'sit';
      GF.toast(`${p.name} will wait here on ${e.w.name}.`, 'dogface_' + N.coat(e));
    } else {
      p.stay = null;
      e.mode = 'follow';
      e.still = 0;
      GF.toast(e.w === P.w ? `${p.name} is coming along.` : `${p.name} is on the way!`, 'dogface_' + N.coat(e));
    }
    GF.sync();
  };

  // ---------- getting about ----------
  // Runs towards a place, round solid things, and hops over them when that gets it nowhere. Returns how far is left.
  function go(e, to, sp, dt) {
    const w = e.w;
    _v.copy(to).sub(e.dir);
    const d = _v.length() * w.r;
    if (d < 0.02) return d;
    GF.flatten(_v, e.dir);
    if (_v.lengthSq() < 1e-9) _v.copy(e.f);
    _v.normalize();
    if (e.f.dot(_v) < -0.95) e.f.applyAxisAngle(e.dir, 0.5);
    e.f.lerp(_v, 1 - Math.exp(-dt * 10));
    GF.flatten(e.f, e.dir).normalize();
    const k = clamp(0.35 + e.f.dot(_v) * 0.65, 0.12, 1), // a little slower in the turns
      pace = Math.min(sp * k * dt, d);
    _was.copy(e.dir);
    GF.walkDir(e.dir, e.f, pace, w.r, e.dir);
    e.over = Math.max(0, (e.over || 0) - dt);
    if (!e.over)
      for (const x of w.ents) {
        if (!x.solid) continue;
        const min = wide(x) + 0.34;
        if (away(x.dir, e.dir, w) >= min) continue;
        _u.copy(e.dir).sub(x.dir);
        GF.flatten(_u, x.dir);
        if (_u.lengthSq() < 1e-9) _u.copy(e.f);
        GF.walkDir(x.dir, _u.normalize(), min, w.r, e.dir);
      }
    e.jam = away(_was, e.dir, w) < pace * 0.3 ? (e.jam || 0) + dt : 0;
    if (e.jam > 0.3) {
      e.jam = 0;
      e.over = 0.5;
      if (e.y <= 0) e.vy = 6.5;
    }
    GF.flatten(e.f, e.dir).normalize();
    e.sp = sp * k;
    e.still = 0;
    return d;
  }
  // Leaps to the world you are on, all by itself.
  function catchUp(e) {
    toy = null;
    e.mode = 'leap';
    e.lp = { from: e.w, to: P.w, k: -0.12, p0: e.vis.clone(), u0: e.dir.clone(), i: 0 };
  }
  function cancel(e) {
    if (toy && toy.e === e) toy = null;
    if (job && job.e === e) stopJob();
    e.dig = 0;
    e.spot = e.show = null;
    if (e.mode !== 'leap') e.mode = 'follow';
  }
  // Flies with you, just below, where you can see it.
  GF.on('leap', ({ from, to }) => {
    if (GF.net.guest) return;
    N.list.forEach((e) => {
      if (!N.with(e) || e.mode === 'leap' || e.w !== from) return;
      cancel(e);
      e.mode = 'leap';
      const close = e.vis.distanceTo(P.pos) < 13;
      e.lp = {
        from,
        to,
        i: 0,
        k: close ? -0.3 : -0.5,
        p0: e.vis.clone(),
        u0: e.dir.clone(),
        fly: close ? P.leap : null,
        beside: [0.15 + e.i * 1.5, -1.7, 0.5],
        land: [1.1 + e.i, 2]
      };
    });
  });
  // A pet flying beside you catches stardust, just like the sheep.
  N.catcher = (p) => N.list.find((e) => e.mode === 'leap' && e.lp && e.lp.with > 0.9 && e.vis.distanceTo(p) < 1.7);

  // Is it out of sight behind you? Then a place beside you where the camera can see it, otherwise nothing.
  function inSight(e) {
    const w = e.w;
    _n.copy(G.camera.position).sub(P.pos); // from you to the camera
    GF.flatten(_n, P.dir);
    _u.copy(e.vis).sub(P.pos);
    GF.flatten(_u, P.dir);
    if (_n.lengthSq() < 1e-6 || _u.dot(_n.normalize()) > -0.25 || _u.lengthSq() > 16) return null;
    const x = _p.crossVectors(_n, _u).dot(P.dir);
    if (Math.abs(x) > 0.6) return null;
    for (const a of [1.45, -1.45, 1.1, -1.1, 0.7, -0.7]) {
      const d = GF.walkDir(P.dir, _v.copy(_n).applyAxisAngle(P.dir, x < 0 ? -a : a), Math.min(1.45, w.r * 0.5), w.r);
      if (free(w, d)) return d;
    }
    return null;
  }
  function follow(e, dt) {
    if (P.leap) return;
    if (e.w !== P.w) {
      catchUp(e);
      return;
    }
    const w = e.w,
      v = P.speed || 0,
      F = GF.fishing;
    if ((e.sideT -= dt) <= 0) {
      e.side = -e.side;
      e.sideT = rand(6, 14);
    }
    // a place beside you and a little behind
    const beside = () => {
      _n.copy(P.face).applyAxisAngle(P.dir, e.side * (v > 2 ? 2.3 : 1.75) + e.i);
      GF.walkDir(P.dir, _n, Math.min(v > 2 ? 1.75 : 1.65, w.r * 0.5), w.r, _p);
      return v > 1 || clear(w, _p, 0.3);
    };
    let room = beside();
    if (!room) {
      // something is standing there: the other side, then
      e.side = -e.side;
      room = beside();
    }
    const toYouNow = away(e.dir, P.dir, w),
      d = room || toYouNow > 3 ? away(e.dir, _p, w) : 0;
    if (v > 0.6) e.show = null;
    if (e.show) {
      // out from behind you
      e.want = '';
      if (go(e, e.show, 4.6, dt) < 0.12 || (e.showT -= dt) <= 0) {
        e.show = null;
        e.running = false;
        e.want = 'sit';
        e.still = 1.3;
      }
      look(e, e.show ? null : P.pos, dt);
      return;
    }
    if (!e.running && d > (v > 1 ? 0.9 : 1.9) && toYouNow > 1.1) e.running = true;
    if (e.running) {
      if (d < 0.3 || (v < 1 && toYouNow < 1.5)) e.running = false;
      else go(e, _p.clone(), clamp(Math.max(v * 1.03, 3.2) + (d - 0.7) * 2.4, 2.6, 20), dt);
    }
    if (e.running) e.want = '';
    else {
      // nothing to do: sit and look at you, lie down after a while, and doze off at night
      const night = GF.isNight();
      if (e.still > (night ? 9 : 22)) e.want = night ? 'sleep' : 'lie';
      else if (e.still > 1.3) e.want = 'sit';
      if (toYouNow < 0.75 && v < 1) {
        // out from under your feet
        _u.copy(e.dir).sub(P.dir);
        GF.flatten(_u, e.dir);
        if (_u.lengthSq() > 1e-9) GF.walkDir(e.dir, _u.normalize(), dt * 1.6, w.r, e.dir);
      }
    }
    // nobody can see it behind your back, so it does not stay there
    e.hid = !e.running && v < 0.3 && e.want !== 'sleep' && !F.on && !GF.ui.ringOpen() && inSight(e) ? (e.hid || 0) + dt : 0;
    if (e.hid > 0.7) {
      e.hid = 0;
      e.show = inSight(e);
      e.showT = 2;
    }
    // hops when you jump
    if (e.up && !P.onGround && e.y <= 0 && chance(0.7)) e.vy = 7.5;
    e.up = P.onGround;
    if (!e.running && v < 0.5 && !F.on && !F.show && (e.barkT -= dt) <= 0) {
      e.barkT = rand(18, 45);
      if (e.want !== 'sleep') N.bark(e);
    }
    look(e, F.on ? F.eye : P.pos, dt);
    maybeDig(e, dt);
  }
  // Told to wait: potters about near that spot.
  function linger(e, dt) {
    const st = info(e).stay,
      w = e.w;
    if (!st || W.by[st[0]] !== w) {
      e.mode = 'follow';
      return;
    }
    _n.set(st[1][0], st[1][1], st[1][2]).normalize();
    e.next -= dt;
    if (e.spot) {
      if (go(e, e.spot, 2.4, dt) < 0.25 || e.next < -5) {
        e.spot = null;
        e.next = rand(5, 14);
        e.want = pick(['sit', 'lie', '']);
      } else e.want = '';
    } else if (GF.isNight()) e.want = 'sleep';
    else if (e.next <= 0) {
      e.next = 0;
      e.spot = T.step(w, _n, rand(TAU), rand(0.3, 3.2));
      if (!free(w, e.spot)) e.spot = null;
    }
    const close = P.w === w && !P.leap && away(P.dir, e.dir, w) < 7;
    if (close && !e.saw) {
      e.saw = true;
      e.joy = 1.4;
      e.want = '';
      N.bark(e);
    }
    if (!close && e.saw && (P.w !== w || away(P.dir, e.dir, w) > 14)) e.saw = false;
    look(e, close ? P.pos : null, dt);
  }
  // The pup at the door.
  function waiting(e, dt) {
    const near = P.w === e.w && !P.leap && away(P.dir, e.dir, e.w) < 9;
    e.want = 'sit';
    e.still = 9;
    if (near && (e.barkT -= dt) <= 0) {
      e.barkT = rand(2.5, 5);
      if (!GF.ui.sheetOpen()) N.bark(e);
      e.joy = 0.8;
    }
    if (near) {
      _v.copy(P.dir).sub(e.dir);
      GF.flatten(_v, e.dir);
      if (_v.lengthSq() > 1e-6) e.f.lerp(_v.normalize(), 1 - Math.exp(-dt * 2.5));
      GF.flatten(e.f, e.dir).normalize();
    }
    look(e, near ? P.pos : null, dt);
  }
  // Turns its head towards something, and tilts it now and then.
  function look(e, at, dt) {
    let a = 0;
    if (at && e.want !== 'sleep') {
      _v.copy(at).sub(e.vis);
      GF.flatten(_v, e.dir);
      if (_v.lengthSq() > 0.04) {
        _v.normalize();
        a = Math.atan2(_u.crossVectors(e.f, _v).dot(e.dir), e.f.dot(_v));
        if (Math.abs(a) > 1.2 && e.sp < 1 && e.want !== 'lie') {
          e.f.applyAxisAngle(e.dir, clamp(a, -1, 1) * dt * 2.6);
          GF.flatten(e.f, e.dir).normalize();
        }
      }
      if (chance(dt * 0.22)) e.tiltTo = pick([-0.42, 0, 0, 0.42]);
    } else if (chance(dt * 0.3)) e.tiltTo = 0;
    e.turn = damp(e.turn, clamp(a, -1.05, 1.05), 6, dt);
    e.tilt = damp(e.tilt, e.sp > 1 ? 0 : e.tiltTo, 7, dt);
    e.nod = damp(e.nod, at && e.sp < 1 ? -0.2 : 0, 6, dt);
  }

  // ---------- fetch ----------
  N.throwBall = function (e) {
    if (toy || job || e.w !== P.w || P.leap || e.mode !== 'follow') return;
    const w = P.w,
      far = Math.min(rand(8.5, 11), w.r * 1.1),
      f = P.face.clone();
    // not into something solid
    for (const a of [0, 0.3, -0.3, 0.6, -0.6, 1, -1]) {
      const h = P.face.clone().applyAxisAngle(P.dir, a),
        d = GF.walkDir(P.dir, h, far, w.r);
      if (clear(w, d, 0.5)) {
        f.copy(h);
        break;
      }
    }
    P.use('hand');
    GF.sfx('whoosh');
    toy = { e, w, d0: P.dir.clone(), f, far, k: 0, t: 0, d: P.dir.clone(), h: 1.5, p: new V3(), held: false };
    e.mode = 'fetch';
    e.want = '';
    e.joy = 0.4;
    N.bark(e);
  };
  function rollBall(dt) {
    const b = toy;
    if (!b || b.held) return;
    if (b.k < 1.36) {
      b.k = Math.min(1.36, b.k + dt / 1.05);
      const k = b.k,
        arc = (a, z, h) => (k >= a && k <= z ? 4 * h * ((k - a) / (z - a)) * (1 - (k - a) / (z - a)) : 0),
        was = b.h;
      GF.walkDir(b.d0, b.f, b.far * (k < 1 ? k * 0.86 : 0.86 + (k - 1) * 0.39), b.w.r, b.d);
      b.h = lerp(1.5, 0, Math.min(1, k)) + arc(0, 1, 2.5) + arc(1, 1.22, 0.75) + arc(1.22, 1.36, 0.24);
      if (b.h < 0.1 && was >= 0.1) GF.sfx('pop', { far: 0.4 });
    }
    b.w.ground(b.d, 0.14 + b.h, b.p);
    const wt = b.w.waterAt(b.d);
    if (wt) b.p.addScaledVector(b.d, wt.depth);
  }
  function fetch(e, dt) {
    const b = toy;
    if (!b || b.e !== e || P.w !== b.w) {
      toy = null;
      e.mode = 'follow';
      return;
    }
    b.t += dt;
    e.want = '';
    if (!b.held) {
      // off it goes, picks the ball up, and trots back
      const d = b.t < 0.25 ? 9 : go(e, b.d.clone(), clamp(3 + b.t * 9, 4, 11.5), dt);
      if (d < 0.6 && b.h < 0.7) {
        b.held = true;
        b.t = 0;
        e.y = Math.max(e.y, 0.01);
        e.vy = 3;
        GF.sfx('pop');
      } else if (b.t > 12) toy = null;
      look(e, null, dt);
      return;
    }
    // brings it to the first free place in front of you
    let to = null;
    for (const a of [1.05, -1.05, 1.6, -1.6, 0.5, -0.5, 2.3, -2.3]) {
      const q = GF.walkDir(P.dir, _n.copy(P.face).applyAxisAngle(P.dir, e.side * a), 1.6, b.w.r);
      to = to || q;
      if (!clear(b.w, q)) continue;
      to = q;
      break;
    }
    const d = b.t < 0.3 ? 9 : go(e, to, Math.max(6.8, (P.speed || 0) * 1.15), dt);
    look(e, null, dt);
    if (d < 0.35 || (b.t > 0.3 && away(e.dir, P.dir, b.w) < 1.2) || b.t > 14) {
      toy = null;
      e.mode = 'follow';
      e.want = 'sit';
      e.still = 1.2;
      e.joy = 1.2;
      GF.track('fetched');
      GF.sheep.cheer(e, 3);
      N.bark(e);
      const p = info(e);
      if (!p.fetched || p.fetched[0] !== S.day) p.fetched = [S.day, 0];
      if (p.fetched[1]++ < LOVE.fetchMax) love(p, LOVE.fetch);
      GF.sync();
    }
  }

  // ---------- rounding up sheep ----------
  // Runs round behind the loose sheep on this world and drives them to a pen, or to you if there is no pen.
  const loose = (w) => w.ents.filter((x) => x.type === 'sheep' && !x.penned && /^(idle|walk|graze|sleep)$/.test(x.mode));
  N.roundUp = function (e) {
    const w = P.w,
      p = info(e);
    if (job || toy || e.w !== w || P.leap || GF.net.guest) return;
    const l = loose(w);
    if (!l.length) {
      N.bark(e);
      GF.toast(
        w.ents.some((x) => x.type === 'sheep')
          ? 'Every sheep here is already where it should be.'
          : `There are no sheep on ${w.name}.`,
        'lamb'
      );
      return;
    }
    const pen = GF.sheep.findPen(w, P.dir);
    cancel(e);
    job = { e, w, pen, goal: (pen ? pen.c : P.dir).clone(), R: pen ? pen.R : 3.2, todo: l, out: [], t: 0, say: 0.2 };
    e.mode = 'herd';
    e.want = '';
    GF.toast(
      pen
        ? `${p.name} is taking ${GF.plural(l.length, 'sheep', 'sheep')} to the pen.`
        : `${p.name} is bringing ${GF.plural(l.length, 'sheep', 'sheep')} to you.`,
      'dogface_' + N.coat(e)
    );
  };
  function stopJob() {
    if (!job) return;
    job.out.forEach((x) => {
      if (x.mode === 'herd') {
        x.mode = 'idle';
        x.until = 2;
        x.hd = null;
      }
    });
    if (job.e.mode === 'herd') job.e.mode = 'follow';
    job = null;
  }
  function herd(e, dt) {
    const J = job;
    if (!J || J.e !== e || P.w !== J.w || P.leap) {
      stopJob();
      e.mode = 'follow';
      return;
    }
    const w = J.w;
    J.t += dt;
    // a sheep starts to run once the dog gets close
    J.todo = J.todo.filter((x) => {
      if (!T.byId.has(x.id) || x.w !== w || !/^(idle|walk|graze|sleep)$/.test(x.mode)) return false;
      if (away(x.dir, e.dir, w) > 3.3) return true;
      x.mode = 'herd';
      x.hd = { goal: J.goal, near: rand(0.15, 0.6) * J.R, R: J.R, t: 0, side: chance(0.5) ? 1 : -1 };
      x.joy = 0.45;
      if (chance(0.6)) GF.sheep.baa(x, true);
      J.out.push(x);
      return false;
    });
    const run = J.out.filter((x) => x.mode === 'herd');
    let to = null;
    const behind = (x, far, sway) => {
      _u.copy(x.dir).sub(J.goal);
      GF.flatten(_u, x.dir);
      if (_u.lengthSq() < 1e-9) _u.copy(x.f);
      _u.normalize();
      const d = GF.walkDir(x.dir, _u, far, w.r).clone();
      return sway ? GF.walkDir(d, _u.crossVectors(d, _u).normalize(), sway, w.r).clone() : d;
    };
    if (J.todo.length) {
      // the best one to fetch next: close by, but far from where they should be
      const cost = (x) => away(x.dir, e.dir, w) - away(x.dir, J.goal, w) * 0.45,
        x = J.todo.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      to = behind(x, 1.3);
    } else if (run.length) {
      const x = run.reduce((a, b) => (away(b.dir, J.goal, w) > away(a.dir, J.goal, w) ? b : a));
      to = behind(x, 1.9, Math.sin(J.t * 2.4) * 1.5);
    }
    if (!to || J.t > 55) {
      const n = J.out.filter((x) => x.mode !== 'herd').length,
        p = info(e),
        pen = J.pen;
      stopJob();
      e.mode = 'follow';
      e.joy = 1.4;
      GF.sheep.cheer(e, 5);
      N.bark(e);
      GF.track('herded', n);
      if (p.herded !== S.day) {
        p.herded = S.day;
        love(p, LOVE.herd);
      }
      if (n)
        GF.toast(
          pen
            ? `${GF.plural(n, 'sheep', 'sheep')} in the pen. Good dog!`
            : `${GF.plural(n, 'sheep', 'sheep')} right here. Good dog!`,
          'heart'
        );
      GF.sfx('good');
      GF.sync();
      return;
    }
    go(e, to, J.todo.length ? 14 : 9.5, dt);
    look(e, null, dt);
    if ((J.say -= dt) <= 0) {
      J.say = rand(1.1, 2.2);
      N.bark(e);
    }
  }

  // ---------- digging up presents ----------
  // Once a day, while you are out together, it smells something.
  const FINDS = [
    { k: 'berry', n: [2, 4], say: (n) => GF.plural(n, 'berry', 'berries'), icon: 'berry' },
    { k: 'wood', n: [5, 9], say: (n) => `${n} wood`, icon: 'wood' },
    { k: 'stone', n: [4, 8], say: (n) => `${n} stone`, icon: 'stone' },
    { k: 'crystal', n: [1, 3], say: (n) => GF.plural(n, 'crystal'), icon: 'crystal', love: 2 },
    { k: 'fodder', n: [3, 5], say: (n) => `${n} fodder`, icon: 'fodder' },
    { k: 'dust', n: [5, 9], say: (n) => `${n} stardust`, icon: 'dust' },
    { k: 'money', n: [40, 110], say: (n) => `${GF.fmt(n)} coins`, icon: 'coin' }
  ];
  function maybeDig(e, dt) {
    const p = info(e),
      w = e.w;
    if (p.dug === S.day || S.time < e.digAt || e.running) return;
    if (w.kind !== 'world' || w.hub || w.special || P.busy || GF.fishing.on || GF.market.run || GF.sheep.carried || P.cam.title)
      return;
    if ((e.sniff = (e.sniff || 0) - dt) > 0) return;
    e.sniff = 1.5;
    for (let i = 0; i < 12; i++) {
      const d = T.step(w, P.dir, rand(TAU), rand(2.8, 5.5));
      if (w.basinAt(d, 0.3) || w.slope(d) > 0.6 || !T.clearAt(w, d, 0.7)) continue;
      e.spot = d;
      e.dig = 0;
      e.mode = 'dig';
      e.want = '';
      N.bark(e, '!');
      return;
    }
  }
  function digging(e, dt) {
    const w = e.w;
    if (!e.spot || P.w !== w) {
      cancel(e);
      return;
    }
    look(e, null, dt);
    if (!e.dig) {
      if (go(e, e.spot, 9, dt) < 0.3) e.dig = 0.01;
      return;
    }
    const was = e.dig;
    e.dig += dt;
    e.still = 0;
    if (Math.floor(was * 3.2) !== Math.floor(e.dig * 3.2)) {
      GF.sfx('dig', { far: 0.35 });
      G.burst(_p.copy(e.vis).addScaledVector(e.f, 0.45), e.dir, 5, {
        col: [0x8a5a36, 0x5a3722, 0xb98a5a],
        kind: 'flake',
        size: 0.24,
        end: 0.08,
        rise0: 1.6,
        rise: 3,
        out0: 0.3,
        out: 1.6,
        fall: 9,
        life: 0.6
      });
    }
    if (e.dig < 2.1) return;
    // got it!
    const p = info(e),
      f = pick(FINDS.filter((x) => (x.love || 0) <= N.hearts(p))),
      n = Math.round(rand(f.n[0], f.n[1]) * (f.k === 'money' ? 1 + GF.level() * 0.25 : 1 + N.hearts(p) * 0.14));
    p.dug = S.day;
    if (f.k === 'money') GF.earn(n);
    else if (f.k === 'dust') S.dust += n;
    else if (f.k in S.inv) S.inv[f.k] += n;
    else GF.add(f.k, n);
    GF.track('dug');
    GF.sfx('good');
    GF.ui.float(e, `+${f.say(n)}`, f.icon);
    GF.toast(`${p.name} dug up ${f.say(n)}!`, f.icon);
    G.burst(_p.copy(e.vis).addScaledVector(e.dir, 0.7), e.dir, 10, {
      col: 0xfff0a8,
      kind: 'star',
      size: 0.28,
      light: 1,
      rise: 2.4,
      out: 1.8,
      life: 0.8
    });
    love(p, LOVE.dig);
    e.dig = 0;
    e.spot = null;
    e.mode = 'follow';
    e.joy = 1.5;
    N.bark(e);
    GF.sync();
  }

  // ---------- every moment ----------
  function step(e, dt) {
    const w = e.w;
    e.sp = 0;
    e.still += dt;
    if (e.mode === 'leap') {
      e.want = '';
      e.running = false;
      GF.sheep.leapStep(e, dt);
      settle(e, dt);
      return;
    }
    if (w !== P.w && w.camDist > 80 && e.mode === 'stay') return;
    if (e.mode === 'wait') waiting(e, dt);
    else if (e.mode === 'stay') linger(e, dt);
    else if (e.mode === 'fetch') fetch(e, dt);
    else if (e.mode === 'herd') herd(e, dt);
    else if (e.mode === 'dig') digging(e, dt);
    else follow(e, dt);
    if (e.mode === 'leap') return;
    // feet on the ground, or swimming
    T.seat(e);
    const wt = w.waterAt(e.dir),
      deep = wt && !wt.lava && wt.depth > 0.3;
    e.swim = damp(e.swim, deep ? 1 : 0, 9, dt);
    if (deep) {
      e.pos.addScaledVector(e.dir, wt.depth - 0.36 + Math.sin(U.uTime.value * 3 + e.ph0) * 0.03);
      if (e.want) e.want = '';
      if (w === P.w && chance(dt * (1.5 + e.sp * 0.5))) w.ripple(wt.body, e.pos);
    }
    if (e.y > 0 || e.vy > 0) {
      e.vy -= 24 * Math.max(0.35, w.gravity || 1) * dt;
      e.y += e.vy * dt;
      if (e.y <= 0) {
        e.y = 0;
        e.vy = 0;
      }
    } else if (e.joy > 0.35 && e.sp < 1 && chance(dt * 4)) e.vy = 4.2; // jumps for joy
    e.vis.lerp(e.pos, 1 - Math.exp(-dt * 24));
    if (e.vis.distanceTo(e.pos) > 6) e.vis.copy(e.pos);
    GF.stand(e.dir, e.f, _q);
    e.vq.slerp(_q, 1 - Math.exp(-dt * 13));
    settle(e, dt);
  }
  // Eases from one pose into the next.
  function settle(e, dt) {
    const w = e.want,
      t = U.uTime.value;
    if (e.joy > 0) e.joy -= dt;
    e.fly = damp(e.fly, e.mode === 'leap' && e.lp && (e.lp.with > 0 || e.lp.k > 0) ? 1 : 0, 8, dt);
    e.go = damp(e.go, clamp(e.sp / 7, 0, 1), 11, dt);
    e.gait += dt * (e.sp > 0.1 ? 6.5 + Math.min(e.sp, 16) * 0.95 : 0);
    e.sit = damp(e.sit, w === 'sit' ? 1 : 0, 9, dt);
    e.lie = damp(e.lie, w === 'lie' ? 1 : 0, 6, dt);
    e.flop = damp(e.flop, w === 'sleep' ? 1 : 0, 4.5, dt);
    e.digK = damp(e.digK || 0, e.mode === 'dig' && e.dig ? 1 : 0, 12, dt);
    e.nodK = damp(e.nodK || 0, 0, 7, dt);
    e.wag = damp(
      e.wag,
      w === 'sleep' ? 0 : e.joy > 0 ? 1.5 : e.mode === 'wait' || e.held ? 1 : e.go > 0.2 ? 0.55 : 0.75,
      5,
      dt
    );
    if (e.w !== P.w) return;
    if (w === 'sleep' && e.flop > 0.9 && chance(dt * 0.6))
      G.spark({
        p: _p.copy(e.vis).addScaledVector(e.dir, 0.9),
        v: _v.copy(e.dir).multiplyScalar(0.5),
        life: 2.2,
        size: 0.18,
        end: 0.38,
        kind: 'zed',
        col: 0xe6e0ff,
        wob: 0.2
      });
    // the Comet coat leaves a trail of stars
    if (!e.stray && N.coat(e) === 'comet' && chance(dt * (e.sp > 2 || e.fly > 0.5 ? 26 : 1.6)))
      G.spark({
        p: _p.copy(e.vis).addScaledVector(e.dir, rand(0.3, 0.9)).addScaledVector(e.f, -0.3),
        v: _v.copy(e.dir).multiplyScalar(0.35),
        life: 0.9,
        size: 0.24,
        kind: 'star',
        col: pick([0xaef0ff, 0xffe27a, 0xff9fd6]),
        light: 1,
        wob: 0.3
      });
    if (e.go > 0.7 && e.swim < 0.3 && chance(dt * 7))
      G.spark({ p: e.vis, v: _v.copy(e.dir).multiplyScalar(0.5), life: 0.35, size: 0.22, end: 0.45, a: 0.45, col: 0xf6efe2 });
    e.shut = w === 'sleep' ? 1 : (t + e.ph0) % 3.7 < 0.13 ? 1 : 0;
  }
  N.update = function (dt) {
    if (!P.w) return;
    if (N.dirty || N.list.length !== S.pets.length) N.place();
    if (GF.net.guest) {
      mirror(dt);
      return;
    }
    if (N.stray) {
      if (wanted()) step(N.stray, dt);
      else N.dirty = true;
    } else if (wanted()) turnUp();
    N.list.forEach((e) => step(e, dt));
    rollBall(dt);
  };
  N.newDay = function (news) {
    N.list.forEach((e) => {
      e.digAt = rand(0.5, 2.6);
    });
    if (!S.pets.length && S.day === D.PETS.dog.from) news.push('Someone small and fluffy is sitting outside your door.');
  };
  GF.on('bite', () =>
    N.list.forEach((e) => {
      if (e.w !== P.w || e.mode !== 'follow') return;
      e.joy = 1;
      e.want = '';
      e.still = 0;
      if (away(e.dir, P.dir, e.w) < 7) N.bark(e);
    })
  );

  // ---------- on a friend's phone ----------
  // The owner's phone does the thinking and sends where each pet is and what it is doing.
  const r2 = (x) => Math.round(x * 100) / 100,
    POSE = ['go', 'sit', 'lie', 'flop', 'fly', 'swim', 'digK', 'wag', 'turn'];
  N.pack = () =>
    N.list.map((e) => [
      e.w.id,
      [e.vis.x + e.dir.x * e.y, e.vis.y + e.dir.y * e.y, e.vis.z + e.dir.z * e.y].map(r2),
      [e.vq.x, e.vq.y, e.vq.z, e.vq.w].map((x) => Math.round(x * 1000) / 1000),
      POSE.map((k) => r2(e[k] || 0)),
      Math.round(e.sp),
      toy && toy.e === e ? (toy.held ? 1 : [r2(toy.p.x), r2(toy.p.y), r2(toy.p.z)]) : 0
    ]);
  function mirror(dt) {
    const h = GF.net.others.get('host'),
      l = h && h.m && h.m.pt,
      k = 1 - Math.exp(-dt * 11);
    N.list.forEach((e, i) => {
      const m = l && l[i],
        w = m && W.by[m[0]];
      e.hidden = !w;
      if (!w) return;
      _v.set(...m[1]);
      _q.set(...m[2]).normalize();
      if (e.w !== w || e.vis.distanceTo(_v) > 25) {
        moveTo(e, w, _u.copy(_v).sub(w.pos));
        e.vis.copy(_v);
        e.vq.copy(_q);
      }
      e.vis.lerp(_v, k);
      e.vq.slerp(_q, k);
      e.pos.copy(e.vis);
      e.dir.copy(e.vis).sub(w.pos).normalize();
      POSE.forEach((n, j) => {
        e[n] = damp(e[n] || 0, m[3][j], 12, dt);
      });
      e.gait += dt * (m[4] > 0 ? 6.5 + Math.min(m[4], 16) * 0.95 : 0);
      e.held = m[5];
      e.shut = e.flop > 0.6 || (U.uTime.value + e.ph0) % 3.7 < 0.13 ? 1 : 0;
      if (e.joy > 0) e.joy -= dt;
      e.nodK = damp(e.nodK || 0, 0, 7, dt);
    });
  }

  // ---------- drawing ----------
  const part = (x, y, z, rx, ry, rz, sy) =>
    _l.compose(_p.set(x, y, z), _lq.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)), _s.set(1, sy || 1, 1));
  const at = (m, x, y, z) => _h.set(x, y, z).applyMatrix4(m);
  const DRAW = (N.DRAW = {
    // o: go, gait, sit, lie, flop, fly, swim, digK, wag, turn, nod, tilt, shut, ball
    dog(root, id, o, t) {
      const c = D.PETS.dog.coats[id],
        L = 0.42 * c.leg,
        short = 0.42 - L,
        ln = c.long || 1,
        go = o.go || 0,
        ph = o.gait || 0,
        sit = o.sit || 0,
        lie = o.lie || 0,
        flop = o.flop || 0,
        fly = o.fly || 0,
        swim = o.swim || 0,
        dig = o.digK || 0,
        low = Math.max(sit, lie, flop),
        breathe = Math.sin(t * 2.4 + (o.ph0 || 0)) * 0.006;
      // the body turns round the hips: up in front to sit, down in front to dig, and over on its side to sleep
      const up = Math.asin(clamp((1.2 * L - 0.16) / 0.48, 0.3, 0.72)), // short legs, so less of a slope to sit on
        pitch = -up * sit + Math.sin(ph) * 0.12 * go * (1 - low) + dig * 0.34 - swim * 0.12,
        hip = lerp(lerp(0.5 - short, 0.235, sit), 0.24, lie) + Math.abs(Math.sin(ph)) * 0.09 * go * (1 - low) + breathe;
      _b.makeTranslation(0, hip, -0.24 * ln)
        .multiply(part(0, 0, 0, pitch))
        .multiply(_m.makeTranslation(0, -0.5, 0.24 * ln));
      if (flop > 0.01) {
        _root.makeTranslation(0, lerp(0.58 - short, 0.25, flop), 0).multiply(part(0, 0, 0, 0, 0, 1.45 * flop));
        _b.premultiply(_m.makeTranslation(0, -(0.58 - short), 0)).premultiply(_root);
      }
      // front legs, then back legs
      for (let i = 0; i < 4; i++) {
        const front = i < 2,
          s = i % 2 ? 1 : -1,
          off = (front ? 0 : Math.PI) + (s > 0 ? 0.55 : 0),
          x = s * (front ? 0.135 : 0.14),
          swing = Math.sin(ph + off) * 0.95 * go * (1 - low) + Math.sin(t * 11 + off * 1.9) * 0.6 * swim;
        at(_b, x, 0.42, (front ? 0.24 : -0.27) * ln); // where this leg joins the body
        let y = _h.y,
          z = _h.z,
          r = swing + pitch * 0.35 * (1 - low),
          ry = 0,
          k = 1;
        const hx = _h.x;
        if (front) {
          k = lerp(1, y / L, sit); // straight down to the ground
          r = lerp(r, -1.45, lie);
          y = lerp(y, 0.1, lie);
          z += 0.04 * lie;
          r = lerp(r, -1.75, fly * 0.95);
          if (dig) r = lerp(r, -0.95 + Math.sin(t * 27 + s * 1.6) * 0.75, dig);
        } else {
          const fold = Math.max(sit, lie);
          r = lerp(r, -1.5, fold);
          y = lerp(y, 0.105, fold);
          z = lerp(z, -0.2, fold);
          ry = s * 0.36 * fold;
          r = lerp(r, 1.35, fly * 0.95);
        }
        if (flop > 0.01) {
          _m.copy(_b).multiply(
            part(x, 0.42, (front ? 0.24 : -0.27) * ln, (front ? -0.35 : 0.3) + Math.sin(t * 1.7 + i) * 0.05)
          );
          G.draw('dogleg_' + id, _head.copy(root).multiply(_m));
        } else
          G.draw(
            'dogleg_' + id,
            _m.copy(root).multiply(part(hx + s * 0.05 * Math.max(sit, lie) * (front ? 0 : 1), y, z, r, ry, 0, k))
          );
      }
      G.draw('dog_' + id, _m.copy(root).multiply(_b));
      // tail: wags, streams out behind on a run, and whirls round in the air
      const wag = o.wag === undefined ? 0.7 : o.wag;
      _m.copy(root)
        .multiply(_b)
        .multiply(
          part(
            0,
            0.7,
            -0.44 * ln,
            -0.55 * go * (1 - low) - fly * 0.7 + sit * 0.35,
            Math.sin(t * (9 + wag * 5)) * 0.62 * wag * (1 - fly),
            fly * t * 17
          )
        );
      G.draw('dogtail_' + id, _m);
      // head: stays level while the body moves
      at(_b, 0, 1.03, 0.47 * ln);
      _head
        .copy(root)
        .multiply(
          part(
            _h.x,
            _h.y + Math.sin(ph + 1) * 0.03 * go,
            _h.z,
            (o.nod || 0) * (1 - flop) - 0.42 * (o.nodK || 0) + Math.sin(ph) * 0.07 * go + dig * 0.5 - fly * 0.25,
            (o.turn || 0) * (1 - flop),
            (o.tilt || 0) * (1 - flop) + 1.45 * flop
          )
        );
      if (c.head) _head.multiply(_m.makeScale(c.head, c.head, c.head));
      G.draw('doghead_' + id, _head);
      if (c.shag) {
        G.draw('dogmark_' + id, _head);
        if (!o.shut) G.draw('dogeye_' + id, _head);
      }
      if (o.shut) G.draw('doglid_' + id, _head);
      const flap = (Math.sin(ph * 1 + 0.6) * 0.5 + 0.5) * go * 0.7 + fly * (0.75 + Math.sin(t * 21) * 0.28),
        [ex, ey, ez, er] =
          c.ear === 'down'
            ? [0.205, 0.165, -0.03, 0.16]
            : c.ear === 'up'
              ? [0.145, 0.185, -0.03, 0.2]
              : [0.165, 0.17, -0.02, 0.38];
      [-1, 1].forEach((s) =>
        G.draw(
          (s > 0 && c.odd ? 'dogear2_' : 'dogear_') + id,
          _m
            .copy(_head)
            .multiply(
              part(
                s * ex,
                ey,
                ez,
                c.ear === 'down' ? 0 : -(go * 0.35 + fly * 0.5),
                c.ear === 'down' ? 0 : s * 0.25,
                s * (c.ear === 'down' ? er + flap * 1.5 : -er - flap * 0.25)
              )
            )
        )
      );
      if (o.ball) G.draw('ball', _m.copy(_head).multiply(part(0, -0.13, 0.4)));
    }
  });
  const POS0 = new V3(),
    ONE = new V3();
  N.draw = function () {
    const cam = G.camera.position,
      t = U.uTime.value;
    for (const e of N.stray ? N.list.concat(N.stray) : N.list) {
      const w = e.w;
      if (e.hidden || !w.found || !DRAW[e.kind] || e.vis.distanceTo(cam) > 140) continue;
      if (e.mode !== 'leap' && w !== P.w) {
        const D0 = cam.distanceTo(w.pos);
        _v.copy(cam)
          .sub(w.pos)
          .multiplyScalar(1 / D0);
        if (e.dir.dot(_v) < w.r / D0 - 0.2) continue;
      }
      const id = e.stray ? D.PETS[e.kind].first : N.coat(e),
        k = D.PETS[e.kind].coats[id].size;
      e.ball = (toy && toy.e === e && toy.held) || e.held === 1;
      _root.compose(POS0.copy(e.vis).addScaledVector(e.dir, GF.net.guest ? 0 : e.y), e.vq, ONE.set(k, k, k));
      DRAW[e.kind](BASE.copy(_root), id, e, t);
      if (Array.isArray(e.held)) G.put('ball', _v.set(...e.held), _q.identity(), 1);
    }
    if (toy && !toy.held) {
      _q.setFromAxisAngle(_u.copy(toy.f).cross(toy.d).normalize(), -toy.k * 9);
      G.put('ball', toy.p, _q, 1);
    }
  };
  const BASE = new THREE.Matrix4();
})((window.GF = window.GF || {}));
