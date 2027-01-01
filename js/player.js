/* Galaxy Farm: you. Walking round little worlds, jumping, leaping from planet to planet, and the camera. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp, damp, smooth, rand, chance } = GF,
    D = GF.data,
    G = GF.gfx,
    W = GF.worlds,
    T = GF.things,
    S = GF.S,
    U = G.U,
    act = GF.act;
  const P = (GF.player = {
    w: null,
    dir: new V3(0, 1, 0),
    pos: new V3(),
    up: new V3(0, 1, 0),
    q: new THREE.Quaternion(),
    face: new V3(0, 0, 1),
    look: new V3(0, 0, 1),
    h: 0,
    vy: 0,
    vel: new V3(),
    air: 0,
    jumps: 0,
    onGround: true,
    leap: null,
    walk: 0,
    phase: 0,
    squash: 0,
    swing: -1,
    tool: null,
    pitch: 0.25,
    zoom: 15,
    speed: 0,
    wet: 0,
    busy: false
  });
  const cam = { up: new V3(0, 1, 0), pos: new V3(), at: new V3(), shake: 0, fov: 0, ready: false, title: false };
  P.cam = cam;
  const _v = new V3(),
    _u = new V3(),
    _r = new V3(),
    _n = new V3(),
    _q = new THREE.Quaternion(),
    _q2 = new THREE.Quaternion(),
    _mx = new THREE.Matrix4(),
    _p = new V3();
  P.input = { x: 0, y: 0, jump: false, lookX: 0, lookY: 0 };

  P.spawn = function (w, dir, look) {
    P.w = w;
    P.dir.copy(dir).normalize();
    P.h = 0;
    P.vy = 0;
    P.leap = null;
    P.onGround = true;
    P.up.copy(P.dir);
    w.ground(P.dir, 0, P.pos);
    const f = look ? look.clone() : GF.tangents(P.dir)[0].clone();
    GF.flatten(f, P.dir).normalize();
    P.look.copy(f);
    P.face.copy(f);
    cam.up.copy(P.dir);
    cam.ready = false;
    GF.sheep.resetTrail();
  };

  // The height your feet rest at: the ground, or floating in deep water.
  function footing(w, d) {
    const h = w.height(d),
      wt = w.waterAt(d);
    P.wet = 0;
    if (wt && !wt.lava) {
      P.wet = clamp(wt.depth / 0.6, 0, 1);
      P.body = wt.body;
      return Math.max(h, wt.level - 0.62);
    }
    P.lava = !!(wt && wt.lava);
    P.body = null;
    return h;
  }

  // ---------- jumping ----------
  const GRAV = 44,
    JUMP = 21.5;
  P.jump = function () {
    if (P.leap) {
      P.boost();
      return;
    }
    if (P.busy) return;
    if (P.onGround) {
      P.vy = JUMP * (P.wet > 0.6 ? 0.8 : 1);
      P.onGround = false;
      P.jumps = 1;
      P.squash = -0.5;
      GF.sfx('jump');
      GF.track('jumps');
      dust(5);
    } else if (P.jumps < 2 && S.powers.doublejump) {
      P.vy = Math.max(P.vy, 0) * 0.25 + JUMP * 0.98;
      P.jumps = 2;
      P.flip = 1;
      P.squash = -0.6;
      GF.sfx('jump2');
      G.burst(P.pos, P.up, 10, {
        col: [0xffe68a, 0xffffff],
        kind: 'star',
        light: 1,
        size: 0.3,
        out0: 1,
        out: 2.6,
        rise0: -1.5,
        rise: -0.3,
        life: 0.6
      });
    }
  };
  P.stomp = function () {
    if (P.onGround || P.leap || !S.powers.stomp || P.stomping) return;
    P.stomping = true;
    P.vy = -46;
    P.vel.multiplyScalar(0.1);
    GF.sfx('whoosh');
  };
  const dust = (n, big) =>
    G.burst(P.pos, P.up, n, {
      col: P.wet > 0.2 ? [0xd6f4ff, 0xffffff] : [0xf2e8d8, 0xffffff],
      a: 0.75,
      kind: P.wet > 0.2 ? 'drop' : 'soft',
      size: big ? 0.7 : 0.45,
      end: big ? 1.3 : 0.8,
      out0: big ? 2 : 1,
      out: big ? 5.5 : 2.6,
      rise: big ? 1.4 : 0.8,
      life: big ? 0.6 : 0.45,
      drag: 3.5
    });

  function land(hard) {
    P.onGround = true;
    P.vy = 0;
    P.jumps = 0;
    P.squash = clamp(hard / 30, 0.25, 0.9);
    P.vel.set(0, 0, 0);
    if (P.wet > 0.2) {
      GF.sfx('splash');
      P.w.ripple(P.body, P.pos);
      G.burst(P.pos, P.up, 14, {
        col: 0xd6f4ff,
        kind: 'drop',
        size: 0.24,
        rise0: 2,
        rise: 5,
        out0: 0.6,
        out: 2.4,
        fall: 13,
        life: 0.7
      });
    } else {
      GF.sfx('land');
      dust(hard > 26 ? 12 : 6, hard > 26);
    }
    if (P.stomping) {
      P.stomping = false;
      cam.shake = 0.5;
      GF.sfx('stomp');
      dust(22, true);
      if (S.stam >= 6) {
        GF.addStam(-6);
        act.call('stomp', { w: P.w.id, d: P.dir.toArray() });
        GF.track('stomps');
      } else GF.toast('Too tired to break anything.', 'energy');
    }
    if (P.lava) bounceOff();
    if (P.w.bouncy) {
      const m = T.near(P.w, P.dir, 1.7, (e) => e.type === 'prop' && e.res === 'wood');
      if (m) {
        P.vy = 34;
        P.onGround = false;
        P.jumps = 1;
        T.hit(m);
        GF.sfx('boing');
        GF.track('bounces');
        return;
      }
    }
    const s = T.near(P.w, P.dir, 1.05, (e) => e.type === 'sheep' && e !== GF.sheep.carried);
    if (s && hard > 12) {
      P.vy = 27;
      P.onGround = false;
      P.jumps = 1;
      s.joy = 0.8;
      P.squash = 0.8;
      GF.sfx('boing');
      GF.sheep.baa(s, true);
      GF.track('bounces');
      G.burst(P.pos, P.up, 8, { col: [0xffffff, 0xfff0f8], kind: 'flake', size: 0.34, out: 3, rise: 2.4, fall: 5, life: 0.7 });
    }
  }
  function bounceOff() {
    P.vy = 27;
    P.onGround = false;
    P.jumps = 1;
    P.lava = false;
    GF.sfx('boing');
    GF.toast('Hot, hot, hot!', 'energy');
    G.burst(P.pos, P.up, 16, {
      col: [0xffb347, 0xff5a1f],
      light: 1,
      size: 0.4,
      rise0: 2,
      rise: 6,
      out: 2.5,
      fall: 8,
      life: 0.8
    });
  }

  // ---------- leaping between worlds ----------
  P.range = () => (S.powers.longleap ? D.LONG_RANGE : D.LEAP_RANGE);
  P.target = null;
  P.lock = null;
  P.lockT = 0;
  const _ndc = new V3();
  // Picks the world nearest a spot a little above the middle of the screen, the way you would point at it.
  P.findTarget = function (dt) {
    if (P.leap || cam.title || GF.fishing.on || GF.fishing.show || P.w.kind === 'inside') {
      P.target = null;
      return;
    }
    let best = null,
      bs = 1e9;
    const c = G.camera,
      a = c.aspect,
      hd = c.position.distanceTo(P.w.pos),
      want = GF.quests ? GF.quests.world() : null;
    for (const w of W.list) {
      if (w === P.w || !w.found) continue;
      _ndc.copy(w.pos).project(c);
      if (_ndc.z > 1) continue;
      _v.copy(w.pos).sub(c.position);
      if (_v.dot(c.getWorldDirection(_u)) < 0) continue;
      const own = w === P.lock && Math.abs(_ndc.x) < 1.05 && Math.abs(_ndc.y) < 1.1;
      if (own) {
        best = w;
        bs = -9;
        P.lockT = 0;
        continue;
      } // you tapped this one, so it stays picked wherever it is on the screen
      if (Math.abs(_ndc.x) > 1.02 || _ndc.y > 1.04 || _ndc.y < -0.35) {
        if (P.lock === w) P.lockT += dt;
        continue;
      }
      // hidden behind the world you stand on?
      const L = _v.length();
      _v.multiplyScalar(1 / L);
      _u.copy(P.w.pos).sub(c.position);
      const t = _u.dot(_v),
        d = Math.sqrt(Math.max(0, hd * hd - t * t));
      if (t > 0 && t < L && d < P.w.r + P.w.amp * 0.3 - w.r * (t / L) * 0.4) continue;
      const x = _ndc.x * Math.max(0.6, a),
        y = _ndc.y - 0.38;
      let s = Math.hypot(x, y) - Math.min(0.1, (w.r / L) * 0.8);
      const far = P.pos.distanceTo(w.pos) > P.range();
      if (far && w !== P.lock && w !== GF.pin) continue; // the jump button stays a jump button until something is in reach
      if (far) s += 0.3;
      if (w === P.target) s -= 0.1;
      if (w === want) s -= 0.07;
      if (w === P.lock) {
        s -= 5;
        P.lockT = 0;
      }
      if (w.kind !== 'world') s += 0.05;
      if (s < bs) {
        bs = s;
        best = w;
      }
    }
    if (P.lock && P.lockT > 1.2) P.lock = null;
    P.target = best;
    P.tooFar = !!best && P.pos.distanceTo(best.pos) > P.range();
  };
  P.leapTo = function (w, how) {
    if (P.leap || !w || w === P.w || P.busy) return false;
    if (P.w.kind === 'inside') {
      GF.toast('Step outside first.', 'b_coop');
      return false;
    }
    if (!how && P.pos.distanceTo(w.pos) > P.range()) {
      GF.toast(
        S.powers.longleap
          ? `${w.name} is too far. Hop there by way of another world.`
          : `${w.name} is too far. Hop there by way of another world, or learn Long Leap.`,
        'map'
      );
      GF.sfx('no');
      return false;
    }
    const from = P.w,
      p0 = P.pos.clone(),
      u0 = P.dir.clone();
    let n = how && how.to ? how.to.clone() : p0.clone().sub(w.pos).normalize();
    // land at the edge of the plaza at Star Market; elsewhere on the side facing you, somewhere dry and clear
    if (w.plaza && !(how && how.to)) {
      _v.copy(n).sub(w.plaza);
      GF.flatten(_v, w.plaza).normalize();
      n = GF.walkDir(w.plaza, _v, 6.4, w.r);
    } else if (w.nose && !(how && how.to)) n = w.nose.clone();
    if (!(how && how.to)) {
      const okay = (d) => !w.basinAt(d, 0.5) && !w.ents.some((e) => e.solid && e.dir.distanceTo(d) * w.r < e.solid + 0.8);
      if (!okay(n))
        for (let i = 1; i < 60; i++) {
          const d = T.step(w, n, i * 2.4, 0.6 + i * 0.16);
          if (okay(d)) {
            n = d;
            break;
          }
        }
    }
    const p3 = w.ground(n),
      d = p0.distanceTo(p3);
    P.leap = {
      from,
      to: w,
      p0,
      u0,
      n,
      p3,
      d,
      k: 0,
      T: (1.2 + d / 96) * (GF.calm() ? D.CALM.leap : 1),
      rate: 1,
      boost: 1,
      c1: p0.clone().addScaledVector(u0, d * 0.4),
      c2: p3.clone().addScaledVector(n, d * 0.36),
      ox: 0,
      oy: 0,
      tan: P.look.clone(),
      bits: GF.bits.route(from, w),
      roll: 0,
      q0: P.q.clone()
    };
    bend(P.leap);
    chart(P.leap, P.look);
    P.onGround = false;
    P.stomping = false;
    P.h = 0;
    P.vy = 0;
    P.lock = null;
    P.squash = -0.8;
    dust(16, true);
    GF.sfx('leap');
    GF.track('leaps');
    GF.sheep.leapAfter(from, w);
    w.setDetail(true);
    GF.emit('leap', { from, to: w });
    GF.net.moved = true;
    return true;
  };
  P.boost = function () {
    const L = P.leap;
    if (!L || L.boost > 1.1 || L.k > 0.75) return;
    L.boost = 2.3;
    GF.sfx('boost');
    G.burst(P.pos, L.tan, 18, {
      col: [0xffe68a, 0x9fe8ff, 0xffffff],
      light: 1,
      kind: 'star',
      size: 0.45,
      out0: 1,
      out: 5,
      rise0: -8,
      rise: -2,
      life: 0.7
    });
  };
  const bez = (L, k, out) => {
    const a = 1 - k;
    return out
      .set(0, 0, 0)
      .addScaledVector(L.p0, a * a * a)
      .addScaledVector(L.c1, 3 * a * a * k)
      .addScaledVector(L.c2, 3 * a * k * k)
      .addScaledVector(L.p3, k * k * k);
  };
  P.bez = bez;
  // Fly round any world that is in the way, not through it.
  function bend(L) {
    for (let n = 0; n < 9; n++) {
      let worst = 0,
        at = 0;
      for (let i = 3; i <= 37; i++) {
        const k = i / 40;
        bez(L, k, _v);
        for (const w of W.list) {
          if ((w === L.from && k < 0.12) || (w === L.to && k > 0.88) || (w.kind === 'comet' && !w.found)) continue;
          const gap = _v.distanceTo(w.pos) - w.r - (w === L.from || w === L.to ? 1.5 : 4.5);
          if (gap < worst) {
            worst = gap;
            at = k;
            _p.copy(_v).sub(w.pos);
          }
        }
      }
      if (!worst) return;
      // push the middle of the curve sideways, away from the middle of that world
      bez(L, at + 0.02, _u)
        .sub(bez(L, at - 0.02, _v))
        .normalize();
      GF.flatten(_p, _u);
      if (_p.lengthSq() < 0.01) _p.crossVectors(_u, L.u0.dot(_u) > 0.9 ? P.look : L.u0);
      _p.normalize().multiplyScalar((1 - worst) / (3 * at * (1 - at)));
      L.c1.addScaledVector(_p, 1.35 - at * 0.7);
      L.c2.addScaledVector(_p, 0.65 + at * 0.7);
    }
  }
  // Ahead and up, all along a leap, worked out as you set off. Up is carried along the curve and never jumps, so the sky
  // cannot flip over, and you land facing whatever was at the top of the screen.
  const STEPS = 40;
  const view = (ahead, up, out) => {
    const x = new V3().crossVectors(ahead, up).normalize(),
      y = new V3().crossVectors(x, ahead);
    return out.setFromRotationMatrix(_mx.makeBasis(x, y, ahead.clone().negate()));
  };
  function chart(L, look) {
    const w = L.to;
    L.tans = [];
    L.ups = [];
    for (let i = 0; i <= STEPS; i++) {
      const k = i / STEPS,
        tan = bez(L, Math.min(1, k + 0.004), new V3())
          .sub(bez(L, Math.max(0, k - 0.004), _v))
          .normalize(),
        // you start by looking straight up, and then what was behind you is at the top
        up = i ? L.ups[i - 1].clone().applyQuaternion(_q.setFromUnitVectors(L.tans[i - 1], tan)) : look.clone().negate();
      L.tans.push(tan);
      L.ups.push(GF.flatten(up, tan).normalize());
    }
    L.f = L.ups[STEPS].clone();
    // At the market you land facing the middle, and at the Great Ewe facing her. A slow roll on the way there sees to it.
    const to = w.face || (w.plaza && L.n.distanceTo(w.plaza) * w.r < 9 && w.plaza);
    if (to) {
      GF.flatten(L.f.copy(to).sub(L.n), L.n).normalize();
      const end = L.tans[STEPS],
        last = L.ups[STEPS],
        roll = Math.atan2(_v.crossVectors(last, L.f).dot(end), last.dot(L.f));
      L.ups.forEach((u, i) => u.applyAxisAngle(L.tans[i], roll * smooth(0.08, 0.9, i / STEPS)));
    }
    GF.flatten(L.f, L.n).normalize();
    L.view0 = view(look, L.u0, new THREE.Quaternion());
    L.view1 = view(L.f, L.n, new THREE.Quaternion());
    L.q1 = GF.stand(L.n, L.f, new THREE.Quaternion());
  }
  P.way = function (L, k, ahead, up) {
    const x = clamp(k, 0, 1) * STEPS,
      i = Math.min(STEPS - 1, Math.floor(x));
    ahead
      .copy(L.tans[i])
      .lerp(L.tans[i + 1], x - i)
      .normalize();
    GF.flatten(up.copy(L.ups[i]).lerp(L.ups[i + 1], x - i), ahead).normalize();
  };
  function flight(dt) {
    const L = P.leap;
    L.k += (dt / L.T) * L.boost;
    const kk = clamp(L.k, 0, 1),
      k = lerp(kk, kk * kk * (3 - 2 * kk), 0.55);
    bez(L, k, _v);
    (L.at = L.at || new V3()).copy(_v); // the flock flies by this
    P.way(L, k, L.tan, P.up);
    _r.copy(L.tan).cross(P.up).normalize();
    // steer to catch the stardust strung along the way
    const env = Math.sin(Math.PI * k),
      I = P.input;
    L.ox = damp(L.ox, I.x * 6.5, 4, dt);
    L.oy = damp(L.oy, -I.y * 5, 4, dt);
    P.pos
      .copy(_v)
      .addScaledVector(_r, L.ox * env)
      .addScaledVector(P.up, L.oy * env);
    L.roll = damp(L.roll, I.x * 0.7, 6, dt);
    P.look.copy(L.tan);
    P.face.copy(L.tan);
    // off your feet, along the curve, and down on your feet again
    GF.stand(P.up, L.tan, _q);
    P.q
      .copy(L.q0)
      .slerp(_q, smooth(0, 0.16, kk))
      .slerp(L.q1, smooth(0.84, 1, kk));
    const spin = smooth(0, 0.28, kk) * TAU;
    P.q.multiply(_q.setFromEuler(new THREE.Euler(0.9 * env, 0, L.roll + (kk < 0.28 ? spin : 0))));
    if (chance(0.9))
      G.spark({
        p: _p.copy(P.pos).addScaledVector(P.up, 0.6),
        v: _n.copy(L.tan).multiplyScalar(-3),
        life: 0.75,
        size: L.boost > 1 ? 0.7 : 0.5,
        col: GF.pick([0xffe68a, 0xff9fc4, 0x9fe8ff, 0xffffff]),
        light: 1,
        kind: chance(0.4) ? 'star' : 'soft',
        wob: 0.3
      });
    if (L.k >= 1) arrive(L);
  }
  function arrive(L) {
    const w = L.to;
    P.leap = null;
    P.w = w;
    P.dir.copy(L.n);
    P.h = 0;
    footing(w, P.dir);
    w.ground(P.dir, 0, P.pos);
    P.look.copy(L.f);
    P.face.copy(L.f);
    P.up.copy(P.dir);
    cam.shake = GF.calm() ? 0.12 : 0.35;
    land(30);
    P.jumps = 0;
    dust(18, true);
    GF.sheep.resetTrail();
    GF.arrived(w, L.from);
    W.makeCover(w);
  }

  // ---------- on foot ----------
  P.update = function (dt) {
    const I = P.input;
    if (P.swing >= 0) {
      P.swing += dt / 0.42;
      if (P.swing >= 1) P.swing = -1;
    }
    P.squash = damp(P.squash, 0, 9, dt);
    P.air = damp(P.air, P.onGround ? 0 : 1, 10, dt);
    if (P.flip) {
      P.flip -= dt / 0.45;
      if (P.flip < 0) P.flip = 0;
    }
    if (P.leap) {
      flight(dt);
      P.walk = damp(P.walk, 0, 8, dt);
      return;
    }
    const w = P.w;
    const still = P.busy || GF.fishing.busy();
    let mx = still ? 0 : I.x,
      my = still ? 0 : I.y;
    const mag = Math.min(1, Math.hypot(mx, my));
    if (mag > 0.001) {
      const l = Math.hypot(mx, my);
      mx = (mx / l) * mag;
      my = (my / l) * mag;
    }
    // move the way the stick points, seen from the camera
    GF.flatten(P.look, P.dir).normalize();
    _r.copy(P.look).cross(P.dir).normalize();
    let sp = (S.powers.sprint ? 14 : 10.5) * clamp(w.r / 9.5, 0.52, 1) * (P.wet > 0.4 ? 0.62 : 1);
    if (GF.sheep.carried) sp *= 0.85;
    const calm = GF.calm();
    if (calm) sp *= D.CALM.walk;
    const vel = _v.copy(P.look).multiplyScalar(-my).addScaledVector(_r, mx).multiplyScalar(sp);
    if (P.onGround) P.vel.lerp(vel, 1 - Math.exp(-dt * 14));
    else P.vel.lerp(vel, 1 - Math.exp(-dt * 3.4));
    GF.flatten(P.vel, P.dir);
    const v = P.vel.length();
    P.speed = v;
    if (v > 0.05) {
      _n.copy(P.vel).multiplyScalar(1 / v);
      GF.walkDir(P.dir, _n, v * dt, w.r + Math.max(0, P.h), _u);
      P.dir.copy(_u);
      GF.flatten(P.vel, P.dir);
      if (P.vel.lengthSq() > 1e-6) P.vel.setLength(v);
      if (mag > 0.05) {
        GF.flatten(P.face, P.dir).normalize();
        GF.flatten(_n, P.dir).normalize();
        if (_n.dot(P.face) < -0.98) _n.addScaledVector(_r, 0.2);
        P.face.lerp(_n, 1 - Math.exp(-dt * 13));
        GF.flatten(P.face, P.dir).normalize();
        if (my < 0.6 && !I.looking) {
          P.look.applyAxisAngle(P.dir, -mx * 1.25 * (calm ? D.CALM.turn : 1) * dt * clamp(w.r / 9, 0.5, 1));
        }
      }
    }
    // walk around solid things
    for (const e of w.ents) {
      if (!e.solid || e === P.lifting) continue;
      const d = e.dir.distanceTo(P.dir) * w.r,
        min = e.solid * (e.type === 'prop' ? e.s : 1) + 0.36;
      if (d < min && P.h < e.ph * 2.2) {
        _u.copy(P.dir).sub(e.dir);
        GF.flatten(_u, e.dir);
        if (_u.lengthSq() < 1e-9) _u.copy(P.look).negate();
        GF.walkDir(e.dir, _u.normalize(), min, w.r, P.dir);
      }
    }
    P.walk = damp(P.walk, P.onGround ? clamp(v / 6, 0, 1) : 0, 11, dt);
    P.phase += dt * (5 + v * 1.05) * (P.walk > 0.05 ? 1 : 0);
    // up and down
    const g = footing(w, P.dir);
    if (!P.onGround) {
      const low = w.gravity,
        glide = S.powers.glide && I.jump && P.vy < 0 && !P.stomping;
      P.gliding = glide;
      P.vy -= GRAV * low * (glide ? 0.12 : 1) * dt;
      if (glide && P.vy < -4.2) P.vy = -4.2;
      P.h += P.vy * dt;
      if (P.h <= 0 && P.vy <= 0) {
        const hard = -P.vy;
        P.h = 0;
        land(hard);
      } else pull();
    } else {
      P.h = 0;
      P.gliding = false;
      if (P.lava) bounceOff();
      if (P.wet > 0.05 && v > 2 && chance(dt * 7)) {
        w.ripple(P.body, P.pos);
        G.burst(P.pos, P.up, 3, {
          col: 0xd6f4ff,
          kind: 'drop',
          size: 0.16,
          rise0: 1,
          rise: 2.4,
          out: 1.4,
          fall: 10,
          life: 0.4
        });
        if (chance(0.4)) GF.sfx('paddle');
      } else if (P.wet > 0.4 && chance(dt * 1.2)) w.ripple(P.body, P.pos);
      else if (v > 7 && chance(dt * 6))
        G.spark({ p: P.pos, v: _u.copy(P.dir).multiplyScalar(0.6), life: 0.4, size: 0.3, end: 0.6, a: 0.5, col: 0xf6efe2 });
    }
    if (P.w === w) {
      P.pos
        .copy(P.dir)
        .multiplyScalar(w.r + g + P.h)
        .add(w.pos);
    }
    _n.copy(P.up);
    _r.copy(P.look).cross(P.dir);
    GF.turnTo(P.up, P.dir, 1 - Math.exp(-dt * (P.onGround ? 12 : 9)), _r);
    P.face.applyQuaternion(GF.spinTo(_n, P.up, _r, _q));
    GF.flatten(P.face, P.up).normalize();
    GF.stand(P.up, P.face, P.q);
    if (P.flip) P.q.multiply(_q.setFromEuler(new THREE.Euler(-(1 - P.flip) * TAU, 0, 0)));
    U.uPush.value.set(P.pos.x, P.pos.y, P.pos.z, 1.5);
  };
  // In the air you belong to whichever ground is nearest, so a high jump can carry you to a little moon overhead.
  function pull() {
    const w = P.w,
      here = P.h - 0.8;
    _p.copy(P.dir)
      .multiplyScalar(w.r + w.height(P.dir) + P.h)
      .add(w.pos);
    for (const o of W.list) {
      if (o === w || !o.found) continue;
      const d = _p.distanceTo(o.pos) - o.r;
      if (d < here && d < 16) {
        const vWorld = _v.copy(P.dir).multiplyScalar(P.vy).add(P.vel);
        P.dir.copy(_p).sub(o.pos).normalize();
        P.w = o;
        P.h = _p.distanceTo(o.pos) - o.r - o.height(P.dir);
        P.vy = Math.min(0, vWorld.dot(P.dir)) * 0.5;
        GF.flatten(P.vel.copy(vWorld), P.dir).multiplyScalar(0.4);
        _u.copy(w.dirOf(_p, _u));
        P.look.applyQuaternion(GF.spinTo(_u, P.dir, _r.copy(P.look).cross(_u), _q));
        GF.flatten(P.look, P.dir);
        if (P.look.lengthSq() < 0.01) P.look.copy(GF.tangents(P.dir)[0]);
        P.look.normalize();
        P.pos.copy(_p);
        GF.sheep.leapAfter(w, o);
        GF.arrived(o, w);
        W.makeCover(o);
        GF.sfx('whoosh');
        return;
      }
    }
  }

  // ---------- camera ----------
  P.turn = function (dx, dy) {
    P.look.applyAxisAngle(P.up, -dx);
    P.pitch = clamp(P.pitch + dy, -0.75, 1.15);
  };
  P.camera = function (dt) {
    const c = G.camera,
      L = P.leap;
    if (!L) GF.turnTo(cam.up, P.up, 1 - Math.exp(-dt * (P.onGround ? 8 : 5)), _r.copy(P.look).cross(P.dir));
    if (cam.title) {
      const t = (U.uTime.value - cam.title.from) * 0.055 + 4.8, // starts with the cottage and the pond in view
        h = W.by.home,
        a = cam.title;
      _v.copy(a.x).multiplyScalar(Math.cos(t)).addScaledVector(a.z, Math.sin(t)).addScaledVector(a.y, 0.52).normalize();
      cam.pos.copy(h.pos).addScaledVector(_v, c.aspect < 1 ? 50 : 41);
      cam.at.copy(h.pos).addScaledVector(a.y, c.aspect < 1 ? 8 : 3);
      cam.up.copy(a.y);
      c.position.copy(cam.pos);
      c.up.copy(cam.up);
      c.lookAt(cam.at);
      return;
    }
    if (cam.shot) {
      const s = cam.shot,
        k = s.cut ? 1 : 1 - Math.exp(-dt * (s.k || 1.6));
      s.cut = false;
      if (s.drift) {
        s.pos.addScaledVector(s.drift, dt);
        s.at.addScaledVector(s.drift, dt * 0.4);
      }
      cam.pos.lerp(s.pos, k);
      cam.at.lerp(s.at, k);
      cam.up.lerp(s.up, k).normalize();
      cam.shake = damp(cam.shake, 0, 2.2, dt);
      c.position.copy(cam.pos).addScaledVector(cam.up, Math.sin(U.uTime.value * 52) * cam.shake * 0.3);
      c.up.copy(cam.up);
      c.lookAt(cam.at);
      c.updateMatrixWorld();
      return;
    }
    const zoom =
        (P.w.kind === 'inside' ? Math.min(P.zoom, 13) : P.zoom) * (c.aspect > 1 ? 0.92 : 1) * clamp(0.6 + P.w.r / 25, 0.7, 1),
      hi = 5.4 + P.pitch * 9;
    if (L) {
      // from the view you had on the ground, to one along the flight, to the one you will have when you land
      const e = Math.sin(Math.PI * clamp(L.k, 0, 1));
      _q2
        .copy(L.view0)
        .slerp(view(L.tan, P.up, _q), smooth(0, 0.3, L.k))
        .slerp(L.view1, smooth(0.78, 1, L.k));
      cam.up.lerp(_n.set(0, 1, 0).applyQuaternion(_q2), 1 - Math.exp(-dt * 16)).normalize();
      _n.set(0, 0, -1).applyQuaternion(_q2);
      _v.copy(P.pos)
        .addScaledVector(_n, -(zoom * lerp(0.95, 0.72, e)))
        .addScaledVector(cam.up, lerp(hi, 3.6, e));
      _u.copy(P.pos)
        .addScaledVector(_n, 9 * e)
        .addScaledVector(cam.up, c.aspect > 1 ? 0.4 - 2.4 * e : 2 - e); // held sideways, keep you clear of the Boost button
    } else {
      // while you fish, look down on the water from a little closer, with you and the bobber both in view
      // … and come down to look at you when you hold up a catch
      const F = GF.fishing,
        f = (cam.fish = damp(cam.fish || 0, F.on || F.show ? 1 : 0, 2.8, dt)),
        s = (cam.show = damp(cam.show || 0, F.show && F.show.t < 1.5 ? 1 : 0, 5, dt)),
        wide = c.aspect > 1 ? 0.68 : 1; // held sideways there is less height to see it in, so closer still
      _n.copy(P.look).applyQuaternion(GF.spinTo(P.dir, cam.up, _r.copy(P.look).cross(P.dir), _q));
      GF.flatten(_n, cam.up).normalize();
      _v.copy(P.pos)
        .addScaledVector(cam.up, lerp(lerp(hi, (8.2 + P.pitch * 5) * wide, f), 4.3 * wide, s) - Math.max(0, P.h) * 0.12)
        .addScaledVector(_n, -lerp(lerp(zoom, (3.4 + P.zoom * 0.2) * wide, f), 6.6 * wide, s));
      _u.copy(P.pos).addScaledVector(cam.up, 2.1);
      if (f > 0.005) _u.lerp(_p.copy(P.pos).lerp(F.eye, 0.58).addScaledVector(cam.up, 0.7), f);
      if (s > 0.005) _u.lerp(_p.copy(P.pos).addScaledVector(cam.up, 1.5), s);
    }
    if (!cam.ready) {
      cam.pos.copy(_v);
      cam.at.copy(_u);
      cam.ready = true;
    }
    if (L && cam.was) {
      _p.copy(P.pos).sub(cam.was).multiplyScalar(0.9);
      if (_p.lengthSq() < 900) {
        cam.pos.add(_p);
        cam.at.add(_p);
      }
    }
    (cam.was = cam.was || new V3()).copy(P.pos); // keep up on a fast leap
    const k = L ? 7 : 10;
    cam.pos.lerp(_v, 1 - Math.exp(-dt * k));
    cam.at.lerp(_u, 1 - Math.exp(-dt * (k + 6)));
    // never dip under the ground
    for (const w of L ? [L.from, L.to] : [P.w]) {
      _r.copy(cam.pos).sub(w.pos);
      const min = w.r + 1.4 + w.amp;
      if (_r.length() < min) cam.pos.copy(w.pos).addScaledVector(_r.normalize(), min);
      else if (w.kind === 'inside' && _r.length() > GF.DOME.r - 2)
        cam.pos.copy(w.pos).addScaledVector(_r.normalize(), GF.DOME.r - 2); // stay in the room
    }
    cam.shake = damp(cam.shake, 0, 6, dt);
    c.position.copy(cam.pos);
    if (cam.shake > 0.01) c.position.addScaledVector(cam.up, Math.sin(U.uTime.value * 60) * cam.shake * 0.35);
    c.up.copy(cam.up);
    c.lookAt(cam.at);
    const base = c.aspect > 1 ? 50 : 62;
    cam.fov = damp(cam.fov, L ? (GF.calm() ? 5 : 13) * Math.sin(Math.PI * clamp(L.k, 0, 1)) + (L.boost > 1 ? 6 : 0) : 0, 5, dt);
    if (Math.abs(c.fov - base - cam.fov) > 0.05) {
      c.fov = base + cam.fov;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  };

  // ---------- drawing you ----------
  P.use = function (tool) {
    P.swing = 0;
    P.shown = tool;
    P.shownT = U.uTime.value;
  };
  P.toolModel = (t) => {
    if (!t || t === 'hand' || GF.sheep.carried) return null;
    const m = 't_' + t,
      k = S.tiers[t];
    return k && GF.models.has(m + '_' + k) ? m + '_' + k : m;
  };
  // What you are holding right now.
  P.inHand = () => {
    const F = GF.fishing;
    if (P.leap || F.show) return null;
    if (F.on || F.back) return F.on && F.on.phase === 'lift' && F.on.t > 0.3 ? null : P.toolModel('rod');
    return P.toolModel(P.swing >= 0 && P.shown ? P.shown : S.tool);
  };
  const _tip = new V3();
  P.draw = function () {
    if (cam.title) return;
    const t = U.uTime.value,
      F = GF.fishing,
      g = F.on,
      tool = P.inHand();
    const ps = P.wet > 0.05 && P.onGround ? _p.copy(P.pos).addScaledVector(P.up, Math.sin(t * 3) * 0.05 * P.wet) : P.pos;
    GF.drawBean({
      pos: ps,
      q: P.q,
      suit: D.SUITS[S.suit] ? D.SUITS[S.suit].col : 0xff9fc4,
      hat: S.hat,
      pack: true,
      tool,
      tip: _tip,
      aim: !g
        ? undefined
        : g.phase === 'bite'
          ? -0.85 + Math.sin(t * 30) * 0.05
          : g.phase === 'reel'
            ? -1.45 - (g.tug || 0) * 0.5
            : -1.0,
      cheer: F.show ? smooth(0, 0.12, F.show.t) : g && g.phase === 'lift' ? smooth(0.2, 0.55, g.t) : 0,
      walk: P.walk,
      phase: P.phase,
      air: P.gliding ? 1.15 : P.leap ? 1 : P.air,
      squash: P.squash,
      swing: P.swing,
      blink: t % 4.3 < 0.13
    });
    P.tip = tool && tool.startsWith('t_rod') ? _tip : null;
  };

  // ---------- star pads ----------
  P.pads = () => {
    const out = [];
    W.list.forEach((w) =>
      w.ents.forEach((e) => {
        if (e.kind === 'pad') out.push(e);
      })
    );
    return out;
  };
  P.usePad = function (e) {
    P.leapTo(e.w, { to: T.step(e.w, e.dir, 0.5, 1.9) });
  };
})((window.GF = window.GF || {}));
