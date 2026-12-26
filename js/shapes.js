/* Galaxy Farm: the modelling kit. Builds every 3D model from simple shapes, with painted colour, soft shading baked
   into the colours, and the extra data the outline and wind shaders need. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp, smooth, rng } = GF;
  const S = (GF.shapes = {});
  const C = (hex) => (hex && hex.isColor ? hex : new THREE.Color(hex));
  const mix = (a, b, t) => C(a).clone().lerp(C(b), t);
  S.C = C;
  S.mix = mix;
  S.shade = (hex, k) => C(hex).clone().multiplyScalar(k);

  // ---------- basic shapes ----------
  S.sph = (r, w, h) => new THREE.SphereGeometry(r, w || 14, h || 10);
  S.ico = (r, d) => new THREE.IcosahedronGeometry(r, d === undefined ? 1 : d);
  S.cyl = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg || 10, 1);
  S.cone = (r, h, seg) => new THREE.ConeGeometry(r, h, seg || 10, 1);
  S.tor = (R, r, rs, ts, arc) => new THREE.TorusGeometry(R, r, rs || 6, ts || 16, arc || TAU);
  S.lathe = (pts, seg) =>
    new THREE.LatheGeometry(
      pts.map((p) => new THREE.Vector2(p[0], p[1])),
      seg || 14
    );

  // A box with rounded edges.
  S.box = function (w, h, d, b, s) {
    b = Math.min(b === undefined ? 0.05 : b, w / 2, h / 2, d / 2);
    s = s || 3;
    const g = new THREE.BoxGeometry(w, h, d, s, s, s),
      p = g.attributes.position,
      n = g.attributes.normal;
    const hx = w / 2 - b,
      hy = h / 2 - b,
      hz = d / 2 - b,
      v = new V3(),
      c = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // pull the inner rows of points out to the edge, so the rounding only touches the rim
      ['x', 'y', 'z'].forEach((k) => {
        const H = k === 'x' ? hx : k === 'y' ? hy : hz,
          half = k === 'x' ? w / 2 : k === 'y' ? h / 2 : d / 2;
        if (Math.abs(v[k]) < half - 1e-4) v[k] = Math.sign(v[k]) * H;
      });
      c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
      v.sub(c);
      if (v.lengthSq() > 1e-9) {
        v.normalize();
        n.setXYZ(i, v.x, v.y, v.z);
        v.multiplyScalar(b);
      }
      p.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z);
    }
    return g;
  };

  // A cluster of round puffs blown into one shape: wool, clouds, tree tops. Remembers how deep in a crease each point is.
  // bumps: how many puffs · amp: how far they stand out (0.1 smooth, 0.3 very bobbly)
  S.puff = function (r, bumps, amp, detail, seed, sq) {
    const g = new THREE.IcosahedronGeometry(1, detail || 4),
      p = g.attributes.position,
      v = new V3();
    const rnd = rng(seed || 7),
      cs = [];
    const size = Math.min(0.66, 1.72 / Math.sqrt(bumps)),
      out = 1 - size * (0.55 + amp * 0.9);
    for (let i = 0; i < bumps; i++) {
      const y = 1 - ((i + 0.5) / bumps) * 2,
        a = i * 2.399963 + rnd() * 0.4,
        q = Math.sqrt(1 - y * y);
      const c = new V3(
        Math.cos(a) * q + (rnd() - 0.5) * 0.22,
        y + (rnd() - 0.5) * 0.22,
        Math.sin(a) * q + (rnd() - 0.5) * 0.22
      ).normalize();
      cs.push([c.multiplyScalar(out), size * (0.86 + rnd() * 0.3)]);
    }
    const cr = new Float32Array(p.count),
      top = out + size;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let t1 = out * 0.8,
        t2 = out * 0.7;
      for (const [c, rad] of cs) {
        const b = v.dot(c),
          disc = rad * rad - (c.lengthSq() - b * b);
        if (disc <= 0) continue;
        const t = b + Math.sqrt(disc);
        if (t > t1) {
          t2 = t1;
          t1 = t;
        } else if (t > t2) t2 = t;
      }
      cr[i] = clamp((t1 - t2) / (size * 0.42), 0, 1);
      v.multiplyScalar((r * t1) / top);
      if (sq) v.y *= sq;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.userData.crease = cr;
    g.userData.smooth = true;
    return g;
  };

  // A lumpy stone: flat faces, slightly random.
  S.rock = function (r, detail, jag, seed, sq) {
    const g = new THREE.IcosahedronGeometry(r, detail === undefined ? 1 : detail),
      p = g.attributes.position,
      v = new V3();
    const s = (seed || 1) * 3.71;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + GF.noise((v.x / r) * 1.3 + s, (v.y / r) * 1.3 - s, (v.z / r) * 1.3 + s * 0.5) * (jag || 0.35);
      p.setXYZ(i, v.x * k, v.y * k * (sq || 1), v.z * k);
    }
    g.userData.flat = true;
    return g;
  };

  // Height of a lathe outline at a given distance from the middle: for sitting spots on a mushroom cap.
  S.yOn = function (pts, q) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i];
      if ((q >= a[0] && q <= b[0]) || (q <= a[0] && q >= b[0])) return lerp(a[1], b[1], (q - a[0]) / (b[0] - a[0] || 1));
    }
    return pts[pts.length - 1][1];
  };

  // The triangle of wall under a pitched roof.
  S.gable = function (w, h, d) {
    const x = w / 2,
      z = d / 2,
      g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-x, 0, z, x, 0, z, 0, h, z, -x, 0, -z, x, 0, -z, 0, h, -z], 3)
    );
    g.setIndex([0, 1, 2, 4, 3, 5, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2, 0, 3, 4, 0, 4, 1]);
    g.userData.flat = true;
    return g;
  };

  // A six-sided crystal with a point.
  S.crystal = function (r, h, tip, seg) {
    const g = S.lathe(
      [
        [0.001, 0],
        [r * 0.8, 0],
        [r, h * 0.12],
        [r * 0.92, h * (1 - (tip || 0.3))],
        [0.001, h]
      ],
      seg || 6
    );
    g.userData.flat = true;
    return g;
  };

  // A skirt of pine needles: a cone with a jagged hem.
  S.skirt = function (r, h, n, droop) {
    const seg = n * 2,
      pos = [],
      idx = [];
    pos.push(0, h, 0);
    for (let k = 1; k <= 2; k++)
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * TAU,
          t = k / 2,
          rr = r * t * (i % 2 ? 1 : k === 2 ? 0.72 : 0.9);
        pos.push(Math.cos(a) * rr, h * (1 - t) - (k === 2 ? (i % 2 ? (droop || 0.12) * r : 0) : 0), Math.sin(a) * rr);
      }
    pos.push(0, h * 0.12, 0);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      idx.push(0, 1 + j, 1 + i);
      idx.push(1 + i, 1 + j, 1 + seg + j, 1 + i, 1 + seg + j, 1 + seg + i);
      idx.push(1 + seg * 2, 1 + seg + i, 1 + seg + j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.userData.flat = true;
    return g;
  };

  // A leaf or petal with a middle fold and a curve. Lies along +Z from the origin.
  S.leaf = function (len, wid, bend, fold, n, thick) {
    n = n || 5;
    thick = thick || 0.018;
    const pos = [],
      idx = [];
    for (let side = 0; side < 2; side++)
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          w = wid * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75) * 0.97 + 0.03), 0.9) + 0.004;
        const y = (bend || 0) * t * t * len + (side ? -thick : thick),
          z = t * len * (1 - Math.abs(bend || 0) * 0.15 * t);
        const f = (fold === undefined ? 0.25 : fold) * w;
        pos.push(-w, y + f, z, 0, y, z, w, y + f, z);
      }
    const row = (n + 1) * 3;
    for (let i = 0; i < n; i++) {
      const a = i * 3,
        b = a + 3;
      idx.push(a, b, b + 1, a, b + 1, a + 1, a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
      const c = a + row,
        d = b + row;
      idx.push(c, d + 1, d, c, c + 1, d + 1, c + 1, d + 2, d + 1, c + 1, c + 2, d + 2);
      idx.push(a, c, d, a, d, b, a + 2, b + 2, d + 2, a + 2, d + 2, c + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  // A round tube along a list of points, thinner towards the end.
  S.tube = function (pts, r0, r1, seg, steps) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new V3(p[0], p[1], p[2])));
    steps = steps || pts.length * 3;
    seg = seg || 7;
    const wide = typeof r0 === 'function' ? r0 : (t) => lerp(r0, r1 === undefined ? r0 : r1, t);
    const g = new THREE.TubeGeometry(curve, steps, 1, seg, false),
      p = g.attributes.position,
      v = new V3(),
      c = new V3();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        r = wide(t);
      curve.getPointAt(t, c);
      for (let j = 0; j <= seg; j++) {
        const k = i * (seg + 1) + j;
        v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
        p.setXYZ(k, v.x, v.y, v.z);
      }
    }
    g.userData.ends = [curve.getPointAt(0, new V3()), curve.getPointAt(1, new V3()), wide(0), wide(1)];
    return g;
  };
  // A lock of hair: swells right after its root and runs out to a point. Closed at both ends, so it needs no caps.
  S.lock = function (pts, r) {
    const g = S.tube(pts, (t) => r * (0.04 + 0.96 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8)), 0, 6, 8);
    g.userData.ends = null;
    return g;
  };

  // A puffy star.
  S.star = function (r, inner, points, depth) {
    const pos = [0, 0, depth, 0, 0, -depth],
      idx = [],
      n = points * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.PI / 2,
        q = i % 2 ? inner : r;
      pos.push(Math.cos(a) * q, Math.sin(a) * q, 0);
    }
    for (let i = 0; i < n; i++) {
      const a = 2 + i,
        b = 2 + ((i + 1) % n);
      idx.push(0, a, b, 1, b, a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.userData.flat = true;
    return g;
  };

  // ---------- putting shapes together ----------
  const key3 = (x, y, z) => Math.round(x * 2000) + '_' + Math.round(y * 2000) + '_' + Math.round(z * 2000);
  function softNormals(pos, idx) {
    const acc = new Map(),
      a = new V3(),
      b = new V3(),
      c = new V3(),
      e = new V3(),
      f = new V3();
    const at = (v, i) => v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    for (let i = 0; i < idx.length; i += 3) {
      at(a, idx[i]);
      at(b, idx[i + 1]);
      at(c, idx[i + 2]);
      e.copy(b).sub(a);
      f.copy(c).sub(a);
      e.cross(f);
      const area = e.length();
      if (area < 1e-12) continue;
      // weigh by corner angle so boxes get even corners
      const corner = (p, q, r) => {
        const u = q.clone().sub(p).normalize(),
          w = r.clone().sub(p).normalize();
        return Math.acos(clamp(u.dot(w), -1, 1));
      };
      e.multiplyScalar(1 / area);
      [
        [a, b, c, idx[i]],
        [b, c, a, idx[i + 1]],
        [c, a, b, idx[i + 2]]
      ].forEach(([p, q, r, id]) => {
        const k = key3(pos[id * 3], pos[id * 3 + 1], pos[id * 3 + 2]),
          w = corner(p, q, r);
        const s = acc.get(k);
        if (s) s.addScaledVector(e, w);
        else acc.set(k, e.clone().multiplyScalar(w));
      });
    }
    const out = new Float32Array(pos.length);
    for (let i = 0; i < pos.length / 3; i++) {
      const s = acc.get(key3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
      if (s && s.lengthSq() > 1e-12) {
        const l = 1 / s.length();
        out[i * 3] = s.x * l;
        out[i * 3 + 1] = s.y * l;
        out[i * 3 + 2] = s.z * l;
      } else out[i * 3 + 1] = 1;
    }
    return out;
  }

  const _m = new THREE.Matrix4(),
    _e = new THREE.Euler(),
    _q = new THREE.Quaternion(),
    _nm = new THREE.Matrix3(),
    _v = new V3();
  class Model {
    constructor() {
      this.d = { pos: [], nor: [], col: [], fx: [], sm: [], idx: [] };
      this.stack = [];
      this.base = new THREE.Matrix4();
    }
    // Everything added inside fn is moved together.
    group(o, fn) {
      const old = this.base.clone();
      this.base.multiply(place(o));
      fn(this);
      this.base.copy(old);
      return this;
    }
    // o: c colour, c2 colour at the top, p position, r rotation, s size, sway, glow, tint (0..1), jit paint variation,
    //    crease colour for puffs, flat faces, cf custom colour function
    add(geo, o) {
      o = o || {};
      const ud = geo.userData || {};
      let g = geo;
      const flat = o.flat === undefined ? ud.flat : o.flat;
      const crease = ud.crease;
      let pos = Array.from(g.attributes.position.array);
      let nor = g.attributes.normal ? Array.from(g.attributes.normal.array) : null;
      let idx = g.index ? Array.from(g.index.array) : Array.from({ length: pos.length / 3 }, (_, i) => i);
      let cr = crease ? Array.from(crease) : null;
      const sm0 = softNormals(pos, idx);
      let sm;
      if (flat) {
        // split every face so it shades on its own
        const P = [],
          N = [],
          S0 = [],
          K = [],
          a = new V3(),
          b = new V3(),
          c = new V3();
        for (let i = 0; i < idx.length; i += 3) {
          a.fromArray(pos, idx[i] * 3);
          b.fromArray(pos, idx[i + 1] * 3);
          c.fromArray(pos, idx[i + 2] * 3);
          const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
          for (let k = 0; k < 3; k++) {
            const j = idx[i + k];
            P.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]);
            N.push(n.x, n.y, n.z);
            S0.push(sm0[j * 3], sm0[j * 3 + 1], sm0[j * 3 + 2]);
            if (cr) K.push(cr[j]);
          }
        }
        pos = P;
        nor = N;
        idx = P.map((_, i) => i).slice(0, P.length / 3);
        sm = S0;
        if (cr) cr = K;
      } else {
        sm = Array.from(sm0);
        if (!nor || ud.smooth || o.smooth) nor = sm.slice();
      }

      const m = this.base.clone().multiply(place(o));
      _nm.getNormalMatrix(m);
      const mirrored = m.determinant() < 0;
      const cnt = pos.length / 3;
      let lo = Infinity,
        hi = -Infinity;
      const P2 = new Array(cnt * 3);
      for (let i = 0; i < cnt; i++) {
        _v.fromArray(pos, i * 3);
        const ly = _v.y;
        if (ly < lo) lo = ly;
        if (ly > hi) hi = ly;
      }
      const c1 = C(o.c === undefined ? 0xffffff : o.c),
        c2 = o.c2 === undefined ? null : C(o.c2),
        cc = o.crease === undefined ? null : C(o.crease);
      const d = this.d,
        start = d.pos.length / 3,
        col = new THREE.Color();
      const rnd = rng((start + 1) * 977);
      for (let i = 0; i < cnt; i++) {
        _v.fromArray(pos, i * 3);
        const lx = _v.x,
          ly = _v.y,
          lz = _v.z,
          t = hi > lo ? (ly - lo) / (hi - lo) : 0;
        _v.applyMatrix4(m);
        d.pos.push(_v.x, _v.y, _v.z);
        const wy = _v.y;
        _v.fromArray(nor, i * 3)
          .applyMatrix3(_nm)
          .normalize();
        d.nor.push(_v.x, _v.y, _v.z);
        _v.fromArray(sm, i * 3)
          .applyMatrix3(_nm)
          .normalize();
        d.sm.push(_v.x, _v.y, _v.z);
        if (o.cf) col.copy(o.cf(lx, ly, lz, t, cr ? cr[i] : 1));
        else {
          col.copy(c1);
          if (c2) col.lerp(c2, smooth(0, 1, t));
        }
        if (cr && cc) col.lerp(cc, (1 - smooth(0, 0.85, cr[i])) * 0.95);
        if (o.jit) {
          const seed = flat ? Math.floor(i / 3) : i;
          const j = 1 + (rng(seed * 31 + start)() - 0.5) * 2 * o.jit;
          col.multiplyScalar(j);
        }
        d.col.push(col.r, col.g, col.b);
        const sway = typeof o.sway === 'function' ? o.sway(wy, t) : o.sway || 0;
        d.fx.push(sway, o.glow || 0, o.tint === undefined ? 0 : o.tint, 0);
      }
      for (let i = 0; i < idx.length; i += 3) {
        if (mirrored) d.idx.push(start + idx[i], start + idx[i + 2], start + idx[i + 1]);
        else d.idx.push(start + idx[i], start + idx[i + 1], start + idx[i + 2]);
      }
      if (ud.ends && o.caps !== false) {
        // round off the ends of a tube
        const [a, b, r0, r1] = ud.ends,
          co = Object.assign({}, o, {
            caps: false,
            p: undefined,
            r: undefined,
            s: undefined,
            c2: undefined,
            sway: typeof o.sway === 'function' ? o.sway : o.sway || 0
          });
        this.group(o, () => {
          if (r1 > 0.008) this.add(S.sph(r1 * 0.99, 7, 5), Object.assign({}, co, { p: [b.x, b.y, b.z], c: o.c2 || o.c }));
          if (r0 > 0.008) this.add(S.sph(r0 * 0.99, 7, 5), Object.assign({}, co, { p: [a.x, a.y, a.z] }));
        });
      }
      return this;
    }
    // Darkens everything near the ground, as if it sits in the grass.
    ground(k, h) {
      const d = this.d;
      for (let i = 0; i < d.pos.length / 3; i++) {
        const f = lerp(k === undefined ? 0.68 : k, 1, smooth(-0.05, h || 0.55, d.pos[i * 3 + 1]));
        if (d.fx[i * 4 + 1] > 0) continue;
        d.col[i * 3] *= f;
        d.col[i * 3 + 1] *= f;
        d.col[i * 3 + 2] *= f;
      }
      return this;
    }
    build() {
      // join identical points
      const d = this.d,
        map = new Map(),
        out = { pos: [], nor: [], col: [], fx: [], sm: [] },
        idx = [];
      const q = (x, k) => Math.round(x * k);
      const remap = new Int32Array(d.pos.length / 3);
      for (let i = 0; i < remap.length; i++) {
        const a = i * 3,
          f = i * 4;
        const k =
          q(d.pos[a], 2000) +
          ',' +
          q(d.pos[a + 1], 2000) +
          ',' +
          q(d.pos[a + 2], 2000) +
          ',' +
          q(d.nor[a], 50) +
          ',' +
          q(d.nor[a + 1], 50) +
          ',' +
          q(d.nor[a + 2], 50) +
          ',' +
          q(d.col[a], 60) +
          ',' +
          q(d.col[a + 1], 60) +
          ',' +
          q(d.col[a + 2], 60) +
          ',' +
          q(d.fx[f], 50) +
          ',' +
          q(d.fx[f + 1], 50);
        let j = map.get(k);
        if (j === undefined) {
          j = out.pos.length / 3;
          map.set(k, j);
          out.pos.push(d.pos[a], d.pos[a + 1], d.pos[a + 2]);
          out.nor.push(d.nor[a], d.nor[a + 1], d.nor[a + 2]);
          out.col.push(d.col[a], d.col[a + 1], d.col[a + 2]);
          out.sm.push(d.sm[a], d.sm[a + 1], d.sm[a + 2]);
          out.fx.push(d.fx[f], d.fx[f + 1], d.fx[f + 2], d.fx[f + 3]);
        }
        remap[i] = j;
      }
      for (let i = 0; i < d.idx.length; i += 3) {
        const a = remap[d.idx[i]],
          b = remap[d.idx[i + 1]],
          c = remap[d.idx[i + 2]];
        if (a !== b && b !== c && a !== c) idx.push(a, b, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
      g.setAttribute('aSm', new THREE.Float32BufferAttribute(out.sm, 3));
      g.setAttribute('aFx', new THREE.Float32BufferAttribute(out.fx, 4));
      g.setIndex(idx);
      this.d = null;
      return g;
    }
  }
  function place(o) {
    const p = o.p || [0, 0, 0],
      r = o.r || [0, 0, 0],
      s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    _q.setFromEuler(_e.set(r[0], r[1], r[2], o.order || 'XYZ'));
    return _m.clone().compose(new V3(p[0], p[1], p[2]), _q, new V3(s[0], s[1], s[2]));
  }

  // ---------- the model library ----------
  // GF.model('name', (m) => { m.add(...) }, { outline, shadow, mat }) registers a model. It is built the first time it is drawn.
  const makers = new Map(),
    built = new Map();
  GF.model = (name, fn, opt) => makers.set(name, [fn, opt || {}]);
  GF.models = {
    has: (name) => makers.has(name),
    names: () => Array.from(makers.keys()),
    get(name) {
      let d = built.get(name);
      if (d) return d;
      const mk = makers.get(name);
      if (!mk) {
        console.warn('No model called', name);
        if (name === 'missing') throw new Error('missing model');
        return GF.models.get('missing');
      }
      const m = new Model();
      mk[0](m);
      if (mk[1].ground !== false) m.ground(mk[1].ground);
      d = Object.assign({ geo: m.build() }, mk[1]);
      built.set(name, d);
      return d;
    }
  };
  GF.model('missing', (m) => m.add(S.box(0.6, 0.6, 0.6), { c: 0xff00ff }));
})((window.GF = window.GF || {}));
