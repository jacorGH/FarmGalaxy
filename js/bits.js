/* Galaxy Farm: stardust. Fresh every day on every world, strung along every leap, and falling from the sky on lucky nights. */
(function (GF) {
  'use strict';
  const { V3, TAU, rng, hash, rand, chance } = GF,
    D = GF.data,
    G = GF.gfx,
    W = GF.worlds,
    S = GF.S,
    U = G.U;
  const B = (GF.bits = { list: new Map(), falling: [] });
  const _v = new V3(),
    _u = new V3(),
    _p = new V3(),
    _q = new THREE.Quaternion(),
    _r = new V3();

  // Where today's stardust is on a world: the same for everyone, all day.
  function lay(w) {
    if (w.kind === 'inside') return [];
    const r = rng(hash(w.id) + S.day * 104729),
      out = [],
      groups = w.kind === 'world' ? 2 + Math.round(w.r / 9) : 1;
    for (let g = 0; g < groups; g++) {
      let d = GF.randDir(r),
        tries = 0;
      while (tries++ < 20 && w.basinAt(d, 0.4)) d = GF.randDir(r);
      const [a, b] = GF.tangents(d),
        ang = r() * TAU,
        dir = a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b, Math.sin(ang)),
        n = 3 + Math.floor(r() * 3),
        arc = r() < 0.62 || w.kind !== 'world',
        high = w.kind === 'world' ? 2.6 + r() * 2.2 : 2 + r() * 2;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1),
          q = GF.walkDir(d, dir, (t - 0.5) * Math.min(7, w.r * 1.3), w.r);
        out.push({ d: q, h: arc ? 0.9 + Math.sin(t * Math.PI) * high : 0.95 });
      }
    }
    return out;
  }
  const today = () => {
    if (S.sky.day !== S.day) S.sky = { day: S.day, got: {}, routes: {} };
    return S.sky;
  };
  B.on = function (w) {
    let l = B.list.get(w.id);
    if (!l || l.day !== S.day) {
      l = { day: S.day, bits: lay(w), mask: 0 };
      l.mask = today().got[w.id] || 0;
      l.bits.forEach((b, i) => {
        b.i = i;
        b.p = w.ground(b.d, b.h);
      });
      B.list.set(w.id, l);
    }
    return l;
  };
  B.newDay = () => {
    B.list.clear();
    today();
    B.shower = rng(S.day * 31 + 7)() < 0.2 ? S.day : 0;
    B.fell = 0;
  };
  B.left = (w) => B.on(w).bits.filter((b) => !(B.on(w).mask & (1 << b.i))).length;

  // A ribbon of stardust between two worlds, once a day for each direction. It sways, so you have to steer.
  B.route = function (from, to) {
    const key = from.id + '>' + to.id,
      sk = today();
    if (sk.routes[key]) return [];
    sk.routes[key] = 1;
    const r = rng(hash(key) + S.day),
      n = 7 + Math.floor(r() * 3),
      a = r() * TAU,
      tw = (r() - 0.5) * 5,
      out = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      out.push({ k: 0.2 + t * 0.6, x: Math.cos(a + t * tw) * 3.1, y: Math.sin(a + t * tw) * 2.3 });
    }
    return out;
  };

  let combo = 0,
    comboT = 0;
  function got(p, n) {
    combo = U.uTime.value - comboT < 1.3 ? Math.min(combo + 1, 14) : 0;
    comboT = U.uTime.value;
    S.dust += n || 1;
    if (GF.net.guest) GF.net.send('gotDust', { n: n || 1 });
    GF.track('bits', n || 1);
    GF.sfx('bit', { step: combo });
    GF.ui.dust();
    for (let i = 0; i < 6; i++)
      G.spark({
        p,
        v: _v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(3),
        life: 0.45,
        size: 0.26,
        col: 0xfff0a0,
        light: 1,
        kind: 'star'
      });
  }
  GF.act.gotDust = ({ n }) => {
    S.dust += Math.min(3, n | 0);
    GF.track('bits', Math.min(3, n | 0));
    GF.sync();
  }; // a friend caught some for the farm
  B.give = (n, p) => {
    S.dust += n;
    GF.track('bits', n);
    if (p)
      for (let i = 0; i < Math.min(26, n * 2); i++)
        G.spark({
          p,
          v: _v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(4),
          life: 0.9,
          size: 0.34,
          col: 0xfff0a0,
          light: 1,
          kind: 'star'
        });
    GF.ui.dust();
  };

  B.update = function (dt) {
    const P = GF.player,
      w = P.w,
      reach = S.powers.magnet ? 6.5 : 1.7,
      c = _p.copy(P.pos).addScaledVector(P.up, 0.8);
    if (P.leap) {
      const L = P.leap;
      for (const b of L.bits) {
        if (b.done) continue;
        if (!b.p) {
          P.bez(L, b.k, _u);
          const up = new V3();
          P.way(L, b.k, _v, up);
          _r.copy(_v).cross(up).normalize();
          const env = Math.sin(Math.PI * b.k);
          b.p = _u
            .clone()
            .addScaledVector(_r, b.x * env)
            .addScaledVector(up, b.y * env + 0.8);
          b.up = up;
        }
        // you catch it, or one of the sheep flying with you does
        const mine = b.p.distanceTo(c) < (S.powers.magnet ? 5 : 2.5),
          sheep = mine ? null : GF.sheep.catcher(b.p) || GF.pets.catcher(b.p);
        if (mine || sheep) {
          b.done = true;
          got(b.p);
          GF.track('flightbits');
          if (sheep) GF.sheep.cheer(sheep, 2);
        }
      }
      return;
    }
    if (w.kind === 'comet' && !w.found) return;
    const l = B.on(w);
    for (const b of l.bits) {
      if (l.mask & (1 << b.i)) continue;
      const d = b.p.distanceTo(c);
      if (d < reach) {
        b.pull = (b.pull || 0) + dt * 14;
        b.p.lerp(c, Math.min(1, dt * (4 + b.pull * 4)));
      }
      if (d < 1.25) {
        l.mask |= 1 << b.i;
        today().got[w.id] = l.mask;
        got(b.p);
      }
    }
    // lucky nights
    if (B.shower === S.day && GF.isNight() && w.kind === 'world' && B.fell < 45 && chance(dt * 1.5)) {
      GF.tangents(P.up, _v, _u);
      const a = rand(TAU),
        q = rand(2, 9),
        d = GF.walkDir(P.dir, _v.clone().multiplyScalar(Math.cos(a)).addScaledVector(_u, Math.sin(a)), q, w.r);
      if (!w.basinAt(d, 0)) {
        B.fell++;
        const g = w.ground(d, 0.8);
        B.falling.push({ w, g, p: g.clone().addScaledVector(d, 26), up: d, t: 0 });
      }
    }
    for (let i = B.falling.length - 1; i >= 0; i--) {
      const f = B.falling[i];
      f.t += dt;
      if (f.w !== w || f.t > 16) {
        B.falling.splice(i, 1);
        continue;
      }
      if (f.t < 1.1) {
        f.p.copy(f.g).addScaledVector(f.up, 26 * (1 - f.t / 1.1));
        if (chance(0.7)) G.spark({ p: f.p, life: 0.6, size: 0.4, col: 0x9fe8ff, light: 1, kind: 'star' });
      } else if (!f.down) {
        f.down = true;
        f.p.copy(f.g);
        GF.sfx('tinkle', { far: 0.5 });
        G.burst(f.g, f.up, 8, { col: 0xfff0a0, light: 1, kind: 'star', size: 0.3, rise: 2.4, out: 2, life: 0.6 });
      }
      const d = f.p.distanceTo(c);
      if (f.down && d < reach) f.p.lerp(c, Math.min(1, dt * 9));
      if (f.down && d < 1.3) {
        got(f.p);
        B.falling.splice(i, 1);
      }
    }
  };
  const spinQ = new THREE.Quaternion(),
    YUP = new V3(0, 1, 0);
  B.draw = function (here) {
    const t = U.uTime.value,
      P = GF.player,
      cam = G.camera;
    spinQ.setFromAxisAngle(YUP, t * 2.4);
    const put = (p, up, k) => {
      GF.tangents(up, _v, _u);
      GF.stand(up, _v, _q);
      G.put('bit', p, _q.multiply(spinQ), k);
    };
    if (P.leap) {
      P.leap.bits.forEach((b) => {
        if (!b.done) {
          if (!b.p) return;
          put(b.p, b.up, 2.1);
        }
      });
      return;
    }
    if (here.kind !== 'comet' || here.found) {
      const l = B.on(here);
      l.bits.forEach((b) => {
        if (l.mask & (1 << b.i)) return;
        put(_p.copy(b.p).addScaledVector(b.d, Math.sin(t * 2.2 + b.i) * 0.09), b.d, 1.15);
      });
    }
    B.falling.forEach((f) => put(f.p, f.up, 1.2));
    // a glint on nearby moons, to tempt you up there
    W.list.forEach((w) => {
      if (w === here || !w.found || w.kind !== 'moon' || cam.position.distanceTo(w.pos) > 70) return;
      const l = B.on(w);
      l.bits.forEach((b) => {
        if (!(l.mask & (1 << b.i))) put(b.p, b.d, 1.15);
      });
    });
  };
})((window.GF = window.GF || {}));
