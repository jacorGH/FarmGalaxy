/* Galaxy Farm: fishing. The fish are real shadows in the water, big ones and small ones. Cast near one, wait until the bobber
   goes right under, pull, and tap to reel it in. Nothing covers the view, and you can walk away at any time. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp, damp, smooth, rand, chance } = GF,
    D = GF.data,
    S = GF.S,
    G = GF.gfx,
    U = G.U,
    UI = GF.ui,
    act = GF.act,
    P = GF.player;
  const F = (GF.fishing = { on: null, back: null, show: null, eye: new V3() });
  const REACH = 5.6, // how far you can cast
    _v = new V3(),
    _u = new V3(),
    _a = new V3(),
    _b = new V3(),
    _s = new V3(),
    _q = new THREE.Quaternion(),
    _q2 = new THREE.Quaternion(),
    _e = new THREE.Euler(),
    Y = new V3(0, 1, 0);

  // ---------- which fish live where ----------
  F.odds = (w) => D.FISH.filter((f) => !f.at || f.at === w.id);
  F.roll = function (w) {
    const l = F.odds(w),
      total = l.reduce((a, f) => a + f.weight, 0);
    let r = Math.random() * total;
    for (const f of l) {
      r -= f.weight;
      if (r <= 0) return f;
    }
    return l[0];
  };

  // ---------- fish swimming about ----------
  const bodies = (w) => (w.sea !== null ? (w.seaBody ? [w.seaBody] : []) : w.ponds),
    level = (w, b) => w.r + (b.sea ? w.sea : b.level);
  // Above 0 where the water is deep enough for a fish.
  const room = (w, b, d) => {
    if (!b.sea) return 0.74 - w.pondQ(b, d);
    const wt = w.waterAt(d);
    return wt ? wt.depth - 0.4 : -1;
  };
  function somewhere(w, b) {
    const from = b.sea ? P.dir : b.dir;
    for (let i = 0; i < 14; i++) {
      const [x] = GF.tangents(from),
        far = b.sea ? rand(2.4, 7.5) : Math.sqrt(Math.random()) * 0.62 * b.r,
        d = GF.walkDir(from, x.clone().applyAxisAngle(from, rand(TAU)), far, w.r);
      if (room(w, b, d) > 0.04) return d;
    }
    return null;
  }
  F.make = (w, d, f) => ({
    f: f || F.roll(w),
    d: d.clone(),
    v: GF.tangents(d)[0].clone().applyAxisAngle(d, rand(TAU)),
    sp: 0.3,
    turn: 0,
    ph: rand(TAU),
    a: 0,
    mode: 'swim',
    t: 0,
    calm: 0
  });
  // Keeps a few fish in the water near you. A caught one is replaced after a while.
  function stock(w, b, dt) {
    const l = (b.fish = b.fish || []),
      want = b.sea ? 4 : Math.min(4, 2 + Math.round(b.r / 2));
    if (b.sea) b.fish = l.filter((f) => f.mode !== 'swim' || f.d.distanceTo(P.dir) * w.r < 10.5);
    b.wait = (b.wait || 0) - dt;
    if (b.fish.length >= want) b.stocked = true;
    else if (b.wait <= 0 || b.sea || !b.stocked) {
      const d = somewhere(w, b);
      if (d) b.fish.push(F.make(w, d));
      b.wait = rand(5, 9);
    }
  }
  const steer = (f, to, rate, dt) => {
    _v.copy(to).sub(f.d);
    GF.flatten(_v, f.d);
    if (_v.lengthSq() < 1e-10) return;
    f.v.lerp(_v.normalize(), 1 - Math.exp(-rate * dt));
    GF.flatten(f.v, f.d);
    if (f.v.lengthSq() < 1e-6) f.v.copy(GF.tangents(f.d)[0]);
    f.v.normalize();
  };
  const scare = (f, from, long) => {
    f.mode = 'flee';
    f.t = long || 1.1;
    f.from = from.clone();
    f.calm = 3;
  };
  function move(w, b, f, dt) {
    // whatever happened to the line, a fish never waits for a bobber that is gone
    if (/^(come|wait|hooked)$/.test(f.mode) && !(F.on && F.on.fish === f)) f.mode = 'swim';
    f.a = damp(f.a, 1, 1.8, dt);
    f.calm = Math.max(0, f.calm - dt);
    let sp = 0.36 + 0.16 * Math.sin(U.uTime.value * 0.7 + f.ph * 0.1);
    if (f.mode === 'hooked') {
      f.ph += dt * 24;
      return;
    }
    if (f.mode === 'flee') {
      f.t -= dt;
      sp = 2.9;
      _u.copy(f.d).multiplyScalar(2).sub(f.from);
      steer(f, _u, 9, dt);
      if (f.t <= 0) f.mode = 'swim';
    } else if (f.mode === 'come') {
      const away = f.d.distanceTo(F.on.d) * w.r;
      steer(f, F.on.d, 5, dt);
      sp = clamp((away - f.f.len * 0.42) * 1.5, 0.35, 1.9);
    } else if (f.mode === 'wait') {
      steer(f, F.on.d, 6, dt);
      f.nudge = damp(f.nudge || 0, 0, 7, dt);
      sp = 0;
    } else {
      f.turn = clamp(f.turn + rand(-1, 1) * dt * 5, -1, 1);
      f.v.applyAxisAngle(f.d, f.turn * dt * 0.9);
      if (P.w === w && P.wet > 0.2 && f.d.distanceTo(P.dir) * w.r < 1.8) scare(f, P.dir, 0.8); // you, wading about
    }
    if (f.mode === 'swim' || f.mode === 'flee') {
      GF.walkDir(f.d, f.v, 0.45 + sp * 0.2, w.r, _a);
      if (room(w, b, _a) < 0) {
        // turn back before the shallows
        if (!b.sea) steer(f, b.dir, 6, dt);
        else {
          const side =
            room(w, b, GF.walkDir(f.d, _b.copy(f.v).applyAxisAngle(f.d, 0.9), 0.9, w.r)) >
            room(w, b, GF.walkDir(f.d, _b.copy(f.v).applyAxisAngle(f.d, -0.9), 0.9, w.r))
              ? 1
              : -1;
          f.v.applyAxisAngle(f.d, side * dt * 4.5);
        }
        sp *= 0.55;
        if (room(w, b, f.d) < -0.05 && f.mode === 'swim' && f.a > 0.9) f.d.copy(somewhere(w, b) || f.d);
      }
    }
    f.sp = damp(f.sp, sp, 4, dt);
    f.ph += dt * (2.2 + f.sp * 7);
    if (f.sp > 0.01) {
      GF.walkDir(f.d, f.v, f.sp * dt, w.r, f.d);
      GF.flatten(f.v, f.d).normalize();
    }
  }
  // Hands the shapes of the fish to the water, which paints them as shadows.
  F.shadows = function (w, b) {
    const u = b.u,
      R = level(w, b);
    let n = 0;
    if (b.fish && b.fill > 0.9)
      for (const f of b.fish) {
        if (n > 3 || f.a < 0.02) continue;
        const L = f.f.len,
          swish = Math.sin(f.ph) * L * (0.07 + Math.min(0.1, f.sp * 0.05)),
          c = _a
            .copy(f.d)
            .multiplyScalar(R)
            .add(w.pos)
            .addScaledVector(f.v, (f.nudge || 0) * 0.3);
        u.uFa.value[n].copy(c).addScaledVector(f.v, L * 0.42);
        u.uFb.value[n]
          .copy(c)
          .addScaledVector(f.v, -L * 0.58)
          .addScaledVector(_b.crossVectors(f.v, f.d), swish);
        u.uFs.value[n].set(f.f.wide, f.a);
        n++;
      }
    u.uFn.value = n;
  };

  // ---------- casting ----------
  const tier = () => GF.tier('rod'),
    calm = () => (GF.calm() ? D.CALM.bite : 1); // more time to react in a calmer game
  // A good spot for the bobber: within reach, deep enough, and not on a lily pad.
  function place(w, b, aim) {
    const ok = (d) =>
      room(w, b, d) > -0.14 && !(b.decor || []).some((o) => o.float && o.dir.distanceTo(d) * w.r < 0.5 * (o.s || 1) + 0.12);
    if (!aim) {
      // no spot chosen: just in front of the nearest fish you could reach
      let best = null,
        bd = REACH - 0.4;
      for (const f of b.fish || []) {
        const d = f.d.distanceTo(P.dir) * w.r;
        if (f.mode === 'swim' && f.calm <= 0 && d < bd && d > 1.9) {
          bd = d;
          best = f;
        }
      }
      if (best) aim = GF.walkDir(best.d, best.v, 0.8, w.r);
    }
    const h = new V3().copy(aim || (b.sea ? _u.copy(P.dir).addScaledVector(P.face, 0.2) : b.dir)).sub(P.dir);
    GF.flatten(h, P.dir);
    if (h.lengthSq() < 1e-6) h.copy(P.face);
    h.normalize();
    const want = aim ? clamp(aim.distanceTo(P.dir) * w.r, 1.3, REACH) : 3.4;
    for (const far of [want, want - 0.5, want + 0.5, 3.1, 2.6, 3.7, 2, 4.3, 1.5, 5])
      for (const turn of [0, 0.22, -0.22, 0.5, -0.5, 0.9, -0.9, 1.4, -1.4, 2.2, -2.2, 3.1]) {
        const d = GF.walkDir(P.dir, _b.copy(h).applyAxisAngle(P.dir, turn), clamp(far, 1.3, REACH), w.r);
        if (ok(d)) return d.clone();
      }
    return null;
  }
  F.cast = function (b, aim) {
    const w = P.w;
    if (F.busy()) return false;
    if (F.on && F.on.fish) scare(F.on.fish, F.on.d, 0.6);
    stock(w, b, 0);
    const d = place(w, b, aim);
    if (!d) {
      GF.toast('Stand a little closer to the water.', 'rod');
      return false;
    }
    F.show = F.back = null;
    const g = (F.on = {
      w,
      b,
      d,
      at: d.clone().multiplyScalar(level(w, b)).add(w.pos),
      p: P.pos.clone().addScaledVector(P.up, 1.6),
      phase: 'cast',
      t: 0,
      next: 0,
      dip: 0,
      fish: null
    });
    // face it, and swing the view a little to one side so you are not standing in front of the bobber
    _v.copy(d).sub(P.dir);
    GF.flatten(_v, P.dir).normalize();
    P.face.copy(_v);
    g.look = _v.clone().applyAxisAngle(P.dir, 0.4);
    P.use('rod');
    GF.sfx('whoosh');
    UI.refresh();
    return true;
  };
  // Reels the empty line back in.
  F.stop = function () {
    const g = F.on;
    if (!g) return;
    if (g.fish && g.fish.mode !== 'flee') scare(g.fish, g.d, 0.7);
    F.on = null;
    if (g.phase !== 'lift') F.back = { p: g.p.clone(), t: 0 };
    UI.refresh();
  };
  F.busy = () => !!F.on && (F.on.phase === 'reel' || F.on.phase === 'lift');

  let hints = 0;
  const tip = (m) => {
    if (hints++ < 4) GF.toast(m, 'rod');
  };
  const drops = (p, up, n) =>
    G.burst(p, up, n, { col: 0xd6f4ff, kind: 'drop', size: 0.2, rise0: 1.4, rise: 4, out: 1.5, fall: 12, life: 0.6 });
  // Pull too soon and that fish is off. The bobber stays in, and another fish will come.
  function gone(g, why) {
    if (g.fish) scare(g.fish, g.d);
    g.fish = null;
    g.phase = 'wait';
    g.t = 0;
    g.next = rand(0.7, 1.5) * tier().wait;
    GF.sfx('plip');
    tip(why);
    UI.refresh();
  }
  // What the green button, or a tap anywhere, does right now.
  F.press = function () {
    const g = F.on;
    if (!g) return;
    switch (g.phase) {
      case 'wait':
      case 'come':
        F.stop();
        break;
      case 'nibble':
        gone(g, 'Too soon! Wait until the bobber goes right under.');
        break;
      case 'bite':
        g.phase = 'reel';
        g.t = 0;
        g.idle = 0;
        g.far = g.d.clone();
        g.near = GF.walkDir(P.dir, _b.copy(P.face), Math.min(1.1, g.d.distanceTo(P.dir) * g.w.r * 0.6), g.w.r).clone();
        g.pulls = 0;
        g.need = Math.max(1, g.fish.f.pull - tier().pull - (GF.calm() ? 1 : 0));
        g.k = 0;
        g.fish.mode = 'hooked';
        GF.sfx('splash');
        GF.sfx('reel');
        drops(g.at, g.d, 10);
        break;
      case 'reel':
        g.pulls++;
        g.idle = 0;
        g.tug = 1;
        GF.sfx('reel');
        drops(g.p, g.d, 5);
        if (g.pulls >= g.need) {
          g.phase = 'lift';
          g.t = 0;
          g.p0 = g.p.clone();
          g.b.fish = g.b.fish.filter((f) => f !== g.fish);
          S.stam = Math.max(0, S.stam - D.FISH_ENERGY);
          g.w.ripple(g.b, g.p);
          GF.sfx('splash');
          GF.sfx('whoosh');
          drops(g.p, g.d, 16);
        }
        break;
      default:
        break;
    }
    UI.refresh();
  };
  // A tap on the water casts there. While something is on the line, a tap anywhere pulls.
  F.tap = function (d) {
    const g = F.on;
    if (g.phase !== 'wait' && g.phase !== 'come') {
      F.press();
      return;
    }
    const wt = d && P.w.waterAt(d);
    if (wt && !wt.lava && d.distanceTo(P.dir) * P.w.r < REACH + 1.5) {
      if (g.fish) g.fish.mode = 'swim';
      F.on = null;
      F.cast(wt.body, d);
    } else F.stop();
  };
  F.button = function () {
    const p = F.on.phase;
    return {
      icon: 'rod',
      label:
        p === 'bite'
          ? 'Pull!'
          : p === 'reel'
            ? 'Reel!'
            : p === 'nibble'
              ? 'Wait…'
              : p === 'lift' || p === 'cast'
                ? ''
                : 'Reel in',
      hot: p === 'bite' || p === 'reel',
      go: F.press
    };
  };

  function step(g, dt) {
    const I = P.input;
    g.t += dt;
    if (P.w !== g.w || P.leap || !P.onGround) {
      F.stop();
      return;
    }
    if (Math.hypot(I.x, I.y) > 0.35 && !F.busy()) {
      g.walk = (g.walk || 0) + dt;
      if (g.walk > 0.14) {
        F.stop();
        return;
      }
    } else g.walk = 0;
    // bring the bobber into view, unless you are looking round yourself
    if (I.looking) g.look = null;
    if (g.look) {
      GF.flatten(g.look, P.dir).normalize();
      const a = Math.atan2(_u.crossVectors(P.look, g.look).dot(P.dir), P.look.dot(g.look));
      P.look.applyAxisAngle(P.dir, a * (1 - Math.exp(-dt * 3.2)));
      if (Math.abs(a) < 0.02) g.look = null;
    }
    _v.copy(g.d).sub(P.dir);
    GF.flatten(_v, P.dir).normalize();
    P.face.lerp(_v, 1 - Math.exp(-dt * 10));
    const f = g.fish,
      wait = tier().wait;
    let sink = 0;
    switch (g.phase) {
      case 'cast': {
        const k = clamp((g.t - 0.16) / 0.5, 0, 1);
        if (P.tip) _a.copy(P.tip);
        else _a.copy(P.pos).addScaledVector(P.up, 2);
        g.p
          .copy(_a)
          .lerp(g.at, k)
          .addScaledVector(P.up, Math.sin(k * Math.PI) * 1.3);
        if (k >= 1) {
          g.phase = 'wait';
          g.t = 0;
          g.next = rand(0.5, 1.9) * wait;
          g.dip = -0.16;
          g.w.ripple(g.b, g.at);
          GF.sfx('plop');
          drops(g.at, g.d, 6);
          if (!GF.stat('fished') || GF.net.guest) tip('Watch the bobber. When it goes right under, press Pull!');
          UI.refresh();
        }
        return;
      }
      case 'wait':
        g.next -= dt;
        if (g.next <= 0) {
          const l = (g.b.fish || [])
            .filter((x) => x.mode === 'swim' && x.calm <= 0)
            .sort((a, b) => a.d.distanceTo(g.d) - b.d.distanceTo(g.d));
          if (l.length) {
            g.fish = l[0];
            g.fish.mode = 'come';
            g.phase = 'come';
            g.t = 0;
          } else g.next = 0.5;
        }
        break;
      case 'come':
        if (f.d.distanceTo(g.d) * g.w.r < f.f.len * 0.42 + 0.17 || g.t > 7) {
          f.mode = 'wait';
          g.phase = 'nibble';
          g.t = 0;
          g.nibs = Math.floor(rand(0, 2.7)) + (f.f.weight < 16 && chance(0.5) ? 1 : 0);
          g.next = rand(0.4, 0.9) * wait;
          UI.refresh();
        }
        break;
      case 'nibble':
        g.next -= dt;
        if (g.next <= 0) {
          if (g.nibs-- > 0) {
            g.dip = -0.1;
            f.nudge = 1;
            g.w.ripple(g.b, g.at);
            GF.sfx('plip');
            g.next = rand(0.45, 1.05) * wait;
          } else {
            g.phase = 'bite';
            g.t = 0;
            g.win = f.f.time * tier().hold * calm();
            f.nudge = 1.4;
            g.w.ripple(g.b, g.at);
            drops(g.at, g.d, 9);
            GF.sfx('bite');
            UI.bubble({ w: P.w, pos: P.pos, dir: P.up }, '!', 'bang');
            GF.emit('bite', g);
            UI.refresh();
          }
        }
        break;
      case 'bite':
        sink = -0.36 + Math.sin(g.t * 26) * 0.05;
        if (chance(dt * 7)) g.w.ripple(g.b, g.at);
        if (g.t > g.win) {
          gone(g, 'It let go. Pull as soon as the bobber goes under.');
          return;
        }
        break;
      case 'reel': {
        g.idle += dt;
        g.tug = damp(g.tug || 0, 0, 5, dt);
        g.k = damp(g.k, (g.pulls + 0.5) / (g.need + 0.5), 5, dt);
        if (g.idle > 9) {
          gone(g, 'It slipped off the hook.');
          return;
        }
        // it pulls from side to side on the way in
        const side = Math.sin(g.t * 6.5) * 0.45 * (1 - g.k * 0.6);
        _a.copy(g.far).lerp(g.near, g.k).normalize();
        GF.walkDir(_a, _b.crossVectors(_v, _a).normalize(), side, g.w.r, f.d);
        f.v
          .copy(_v)
          .negate()
          .addScaledVector(_b, Math.cos(g.t * 6.5) * 0.9);
        GF.flatten(f.v, f.d).normalize();
        g.p
          .copy(f.d)
          .multiplyScalar(level(g.w, g.b) - 0.12)
          .add(g.w.pos);
        if (chance(dt * 9)) {
          g.w.ripple(g.b, g.p);
          drops(g.p, g.d, 3);
        }
        F.eye.copy(g.p);
        return;
      }
      case 'lift':
        if (g.t >= 0.62) {
          F.on = null;
          F.show = { f: g.fish.f, t: 0, face: P.face.clone() };
          P.squash = 0.4;
          act.call('catchFish', { id: g.fish.f.id });
          UI.refresh();
        }
        return;
      default:
        break;
    }
    g.dip = damp(g.dip, sink, sink ? 16 : 7, dt);
    g.p.copy(g.at).addScaledVector(g.d, g.dip + Math.sin(U.uTime.value * 2.3) * 0.025);
    F.eye.copy(g.at);
  }
  F.update = function (dt) {
    const w = P.w;
    if (!w) return;
    for (const b of bodies(w)) {
      if (b.fill < 0.9) continue;
      stock(w, b, dt);
      for (const f of b.fish) move(w, b, f, dt);
    }
    if (F.on && !UI.sheetOpen() && !UI.ringOpen()) step(F.on, dt);
    if (F.back && (F.back.t += dt / 0.24) >= 1) F.back = null;
    if (F.show) {
      // turn round to show it to you, then back to the water
      const s = F.show;
      s.t += dt;
      _v.copy(s.t < 1.55 ? P.look : s.face);
      if (s.t < 1.55) _v.negate();
      GF.flatten(_v, P.dir).normalize();
      if (_v.dot(P.face) < -0.9) _v.applyAxisAngle(P.dir, 0.8); // pick a way round
      if (Math.hypot(P.input.x, P.input.y) < 0.35) GF.flatten(P.face.lerp(_v, 1 - Math.exp(-dt * 11)), P.dir).normalize();
      F.eye.copy(P.pos).addScaledVector(P.up, 1.2);
      if (s.t > 1.9 || P.leap || !P.onGround) F.show = null;
    }
  };

  act.catchFish = function ({ id }) {
    const f = D.FISH.find((x) => x.id === id);
    if (!f) return;
    GF.add(id);
    GF.track('fished');
    const first = !S.fish[id];
    S.fish[id] = (S.fish[id] || 0) + 1;
    if (GF.net.actor) {
      // a friend caught it; their own phone has already told them which fish it is
      if (first) GF.toast(`New for this farm: ${f.name}!`, 'fish_' + id);
    } else if (first) {
      GF.sfx('fanfare');
      // a moment to look at it first
      setTimeout(
        () =>
          UI.news({
            title: f.name,
            icon: 'fish_' + id,
            tag: 'New fish!',
            text: `Worth ${f.sell} coins.${f.at ? ' Only lives here.' : ''}`
          }),
        1000
      );
    } else {
      GF.sfx('good');
      GF.toast(`Caught a ${f.name}!`, 'fish_' + id);
    }
    GF.sync();
  };

  // ---------- drawing ----------
  // The line hangs in a curve while nothing is happening, and pulls tight when something is.
  F.drawLine = function (from, to, up, slack) {
    const n = 9;
    _a.copy(from);
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      _b.copy(from)
        .lerp(to, k)
        .addScaledVector(up, -Math.sin(k * Math.PI) * slack);
      _v.copy(_b).sub(_a);
      const len = _v.length();
      if (len > 1e-4) {
        _q.setFromUnitVectors(Y, _v.multiplyScalar(1 / len));
        G.put('string', _u.copy(_a).lerp(_b, 0.5), _q, _s.set(1, len, 1));
      }
      _a.copy(_b);
    }
  };
  F.drawBobber = function (p, up, tilt) {
    GF.stand(up, GF.tangents(up)[0], _q);
    if (tilt) _q.multiply(_q2.setFromEuler(_e.set(tilt, 0, tilt * 0.6)));
    G.put('bobber', p, _q, 1);
  };
  const size = (f) => clamp(f.len, 0.72, 1.35),
    overhead = () => (S.hat ? 2.25 : 1.86); // clear of any hat
  F.draw = function () {
    const t = U.uTime.value,
      g = F.on;
    if (g && P.tip) {
      const p = g.phase;
      if (p !== 'lift') {
        F.drawBobber(g.p, g.d, p === 'reel' ? Math.sin(t * 13) * 0.6 : Math.sin(t * 1.9) * 0.12);
        F.drawLine(
          P.tip,
          _s2.copy(g.p).addScaledVector(g.d, 0.2),
          P.up,
          p === 'bite' || p === 'reel' ? 0.02 : p === 'cast' ? 0.15 : 0.5
        );
      } else {
        // out of the water, over your head and into your hands
        const k = clamp(g.t / 0.62, 0, 1);
        _s2.copy(P.pos).addScaledVector(P.up, overhead());
        _hold
          .copy(g.p0)
          .lerp(_s2, k)
          .addScaledVector(P.up, Math.sin(k * Math.PI) * 1.7);
        _v.copy(P.face).negate();
        GF.stand(P.up, _v, _q2);
        _q2.multiply(_q.setFromEuler(_e.set(lerp(-1.3, 0.2, k), Math.sin(t * 30) * 0.35, k * TAU)));
        G.put('fish_' + g.fish.f.id, _hold, _q2, size(g.fish.f));
        F.drawLine(P.tip, _hold, P.up, 0.05);
        if (chance(0.5))
          G.spark({ p: _hold, v: _v.copy(P.up).multiplyScalar(-1), life: 0.5, size: 0.16, kind: 'drop', col: 0xd6f4ff });
      }
    } else if (F.back && P.tip) {
      _s2.copy(F.back.p).lerp(P.tip, smooth(0, 1, F.back.t));
      F.drawBobber(_s2, P.up, 0.4);
      F.drawLine(P.tip, _s2, P.up, 0.05);
    }
    if (F.show) {
      // held up high, side on, so you can see what you caught
      const c = G.camera.matrixWorld.elements;
      _v.set(c[0], c[1], c[2]);
      GF.flatten(_v, P.up).normalize();
      GF.stand(P.up, _v, _q2);
      _q2.multiply(_q.setFromEuler(_e.set(Math.sin(t * 16) * 0.1 * Math.max(0, 1 - F.show.t), Math.sin(t * 2) * 0.15, 0)));
      _hold.copy(P.pos).addScaledVector(P.up, overhead() + Math.sin(t * 3) * 0.02);
      G.put('fish_' + F.show.f.id, _hold, _q2, size(F.show.f) * smooth(-0.1, 0.12, F.show.t));
      if (chance(0.16))
        G.spark({
          p: _s2.copy(_hold).addScaledVector(_v, rand(-0.6, 0.6)).addScaledVector(P.up, rand(-0.2, 0.4)),
          v: _u.copy(P.up).multiplyScalar(0.5),
          life: 0.7,
          size: 0.2,
          kind: 'star',
          col: 0xfff0a8,
          light: 1
        });
    }
  };
  const _s2 = new V3(),
    _hold = new V3();
})((window.GF = window.GF || {}));
