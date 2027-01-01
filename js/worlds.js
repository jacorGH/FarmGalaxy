/* Galaxy Farm: the worlds. Shapes the land, digs the ponds, paints the ground, draws water, air, clouds and grass. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp, damp, smooth, rng, hash, fbm, noise } = GF,
    D = GF.data,
    G = GF.gfx,
    U = G.U;
  const W = (GF.worlds = { list: [], by: {} });
  const col = (h) => new THREE.Color(h);
  const _d = new V3(),
    _e = new V3(),
    _t1 = new V3(),
    _t2 = new V3(),
    _v = new V3(),
    _n = new V3();

  // Points spread evenly over a ball, used for craters, puffs and honeycomb.
  function spread(n, seed) {
    const r = rng(seed),
      out = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 2,
        a = i * 2.399963 + r() * 0.35,
        q = Math.sqrt(1 - y * y);
      out.push(new V3(Math.cos(a) * q, y, Math.sin(a) * q));
    }
    return out;
  }

  class World {
    constructor(def, kind) {
      this.def = def;
      this.id = def.id;
      this.name = def.name;
      this.kind = kind;
      this.r = def.r;
      this.pos = new V3(...def.pos);
      this.seed = (hash(def.id) % 1000) / 37;
      this.stage = kind === 'world' ? def.stage || 0 : 5;
      this.pending = null;
      this.matured = 0;
      this.found = !def.hidden;
      this.visited = false;
      this.hub = !!def.hub;
      this.special = def.special || null;
      this.bouncy = !!def.bouncy;
      this.gravity = def.gravity || (kind === 'world' ? 1 : 0.75);
      this.farmable = kind === 'world' && !def.hub && !def.special;
      this.ponds = [];
      this.flats = [];
      this.ents = [];
      this.clouds = [];
      this.sea = def.sea === undefined ? null : def.sea;
      this.fill = this.stage >= 3 ? 1 : 0; // how full the ponds are, 0..1
      this.shape = def.shape || 'moon';
      this.amp = def.hills === undefined ? 0.22 : def.hills;
      if (this.shape === 'craters' || kind !== 'world')
        this.pits = spread(kind === 'world' ? 9 : 6, hash(this.id)).map((c, i) => ({
          c,
          r: this.r * (0.13 + ((i * 37) % 10) * 0.012)
        }));
      if (this.shape === 'puffs') this.cells = spread(70, 5);
      if (this.shape === 'hex') this.cells = spread(120, 8);
      if (this.shape === 'wool') this.cells = spread(110, 3);
      this.makeMeshes();
    }
    get lush() {
      return this.kind === 'inside' ? 1.15 : this.kind === 'world' ? (this.farmable ? D.STAGES[this.stage].lush : 1.15) : 0.5;
    }
    get wet() {
      return this.stage >= 3;
    }

    // ---------- the shape of the land ----------
    raw(d) {
      const R = this.r,
        s = this.seed,
        A = this.amp;
      let h = fbm(d.x * 1.6 + s, d.y * 1.6 - s, d.z * 1.6 + s * 0.4, 3) * A * 1.8;
      switch (this.shape) {
        case 'mesa': {
          const t = fbm(d.x * 1.9 - s, d.y * 1.9 + s, d.z * 1.9, 2);
          h = h * 0.4 + smooth(0.1, 0.19, t) * 0.75 + smooth(0.27, 0.36, t) * 0.6;
          break;
        }
        case 'crags': {
          const q = 1 - Math.abs(noise(d.x * 1.7 + s, d.y * 1.7, d.z * 1.7 - s)) * 2.1;
          h = h * 0.55 + Math.pow(Math.max(0, q), 3) * 0.95;
          break;
        }
        case 'craters':
        case 'moon':
          for (const p of this.pits) {
            const a = (d.distanceTo(p.c) * R) / p.r;
            if (a < 1.5) h += a < 1 ? (a * a - 1) * p.r * 0.26 + 0.09 * p.r : 0.09 * p.r * (1 - smooth(1, 1.5, a));
          }
          break;
        case 'islands': {
          const t = fbm(d.x * 1.35 + s, d.y * 1.35 + s, d.z * 1.35 - s, 3) * 1.9;
          h = -1.05 + smooth(-0.14, 0.13, t) * 1.5 + h * 0.12;
          break;
        }
        case 'dunes': {
          const w = d.x * 6 + d.y * 3 + fbm(d.x * 2 + s, d.y * 2, d.z * 2, 2) * 5;
          h = h * 0.6 + Math.pow(Math.sin(w) * 0.5 + 0.5, 1.6) * A * 0.7;
          break;
        }
        case 'puffs':
        case 'wool': {
          const w = 2.35 / Math.sqrt(this.cells.length);
          let b = 0;
          for (const c of this.cells) {
            const q = d.distanceTo(c) / w;
            if (q < 1) b = Math.max(b, Math.sqrt(1 - q * q));
          }
          h = h * 0.4 + (b - 0.62) * A * 1.25;
          break;
        }
        case 'hex': {
          let a = 9,
            b = 9;
          for (const c of this.cells) {
            const q = d.distanceToSquared(c);
            if (q < a) {
              b = a;
              a = q;
            } else if (q < b) b = q;
          }
          h = h * 0.8 + smooth(0.0, 0.055, Math.sqrt(b) - Math.sqrt(a)) * 0.24 - 0.12;
          break;
        }
      }
      return h;
    }
    height(d) {
      let h = this.raw(d);
      for (const f of this.flats) {
        const a = d.distanceTo(f.dir) * this.r;
        if (a < f.r * 1.6) h = lerp(f.h, h, smooth(f.r, f.r * 1.6, a));
      }
      for (const p of this.ponds) {
        const q = this.pondQ(p, d);
        if (q < 1.55)
          h = q < 1 ? p.level - p.depth * Math.pow(1 - q * q, 0.8) : lerp(p.level + 0.015, h, smooth(1.02, 1.55, q));
      }
      return h;
    }
    // 0 in the middle of a pond, 1 at the water's edge. The edge wobbles so no two ponds look alike.
    pondQ(p, d) {
      const c = d.distanceTo(p.dir) * this.r;
      if (c > p.r * 2) return 9;
      _v.copy(d).sub(p.dir);
      const a = Math.atan2(_v.dot(p.t2), _v.dot(p.t1)),
        s = p.seed;
      return (
        c / (p.r * (1 + 0.15 * Math.sin(a * 2 + s) + 0.09 * Math.sin(a * 3 + s * 2.1) + 0.045 * Math.sin(a * 5 + s * 3.7)))
      );
    }
    ground(d, lift, out) {
      return (out || new V3())
        .copy(d)
        .multiplyScalar(this.r + this.height(d) + (lift || 0))
        .add(this.pos);
    }
    dirOf(p, out) {
      return (out || new V3()).copy(p).sub(this.pos).normalize();
    }
    // How steep the ground is: 0 flat, 1 is a 45° slope.
    slope(d) {
      GF.tangents(d, _t1, _t2);
      const e = 0.5 / this.r,
        h = this.height(d);
      _e.copy(d).addScaledVector(_t1, e).normalize();
      const a = this.height(_e);
      _e.copy(d).addScaledVector(_t2, e).normalize();
      return Math.hypot(a - h, this.height(_e) - h) / 0.5;
    }
    addFlat(dir, r) {
      const f = { dir: dir.clone().normalize(), r, h: 0 };
      f.h = this.height(f.dir);
      this.flats.push(f);
      return f;
    }

    // Lets the land go back to its own shape once a big building is gone.
    dropFlat(dir) {
      const i = this.flats.findIndex((f) => f.dir.distanceTo(dir) < 0.004);
      if (i >= 0) this.flats.splice(i, 1);
      return i >= 0;
    }

    // ---------- water ----------
    // Fills in a pond you dug.
    dropPond(p) {
      const i = this.ponds.indexOf(p);
      if (i < 0) return;
      this.ponds.splice(i, 1);
      if (!p.mesh) return;
      this.group.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    // Digs a basin. It sits below the land around it, so the shoreline is where the ground really meets the water.
    addPond(dir, r, o) {
      o = o || {};
      const p = {
        dir: dir.clone().normalize(),
        r,
        depth: o.depth || Math.min(1.15, 0.45 + r * 0.2),
        seed: o.seed === undefined ? (hash(this.id + this.ponds.length) % 100) / 9 : o.seed,
        dug: !!o.dug,
        fill: o.fill === undefined ? this.fill : o.fill
      };
      const [a, b] = GF.tangents(p.dir);
      p.t1 = a;
      p.t2 = b;
      let lo = 9,
        sum = 0;
      for (let i = 0; i < 12; i++) {
        const k = (i / 12) * TAU;
        GF.walkDir(p.dir, _d.copy(a).multiplyScalar(Math.cos(k)).addScaledVector(b, Math.sin(k)), r * 1.25, this.r, _e);
        const h = this.height(_e);
        sum += h;
        if (h < lo) lo = h;
      }
      p.level = lerp(lo, sum / 12, 0.45) - 0.2;
      p.world = this;
      p.ripples = [];
      this.ponds.push(p);
      this.makeWater(p);
      return p;
    }
    // What is under your feet: { depth, level, body } where depth > 0 means water (or lava) covers the ground here.
    waterAt(d) {
      if (this.sea !== null) {
        const lv = this.sea - (1 - this.fill) * 1.6,
          h = lv - this.height(d);
        return h > 0 ? { depth: h, level: lv, body: this.seaBody } : null;
      }
      for (const p of this.ponds) {
        const q = this.pondQ(p, d);
        if (q < 1) {
          const lv = p.level - (1 - p.fill) * (p.depth + 0.1);
          const h = lv - this.height(d);
          if (h > 0) return { depth: h, level: lv, body: p };
          if (this.def.pond && this.def.pond.dry === 'lava' && p.fill < 0.5 && !p.dug)
            return { depth: 0.2, level: p.level - 0.25, body: p, lava: true };
        }
      }
      return null;
    }
    // True where nothing should be placed: in a basin, on a beach, or under the sea.
    basinAt(d, margin) {
      if (this.sea !== null) return this.height(d) < this.sea + 0.16 + (margin || 0) * 0.1;
      return this.ponds.some((p) => this.pondQ(p, d) < 1.18 + (margin || 0) / p.r);
    }

    // ---------- drawing ----------
    makeMeshes() {
      const c = this.def.col,
        w = this.kind === 'world' || this.kind === 'inside';
      const cols = w
        ? c
        : { dirt: c, grass: [c[0], c[1], GF.shapes.mix(c[0], 0xffffff, 0.35).getHex()], sand: c[1], water: c, air: c[0] };
      this.cols = cols;
      const u = (this.u = Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.lights), U, {
        uDirtA: { value: col(cols.dirt[0]) },
        uDirtB: { value: col(cols.dirt[1]) },
        uGrassA: { value: col(cols.grass[0]) },
        uGrassB: { value: col(cols.grass[1]) },
        uGrassC: { value: col(cols.grass[2]) },
        uSand: { value: col(cols.sand) },
        uPath: { value: col(this.hub ? 0xe6d9f7 : 0xc99a68) },
        uPathB: { value: col(this.hub ? 0xc4b2e4 : 0xa87a4c) },
        uLush: { value: this.lush },
        uOld: { value: this.lush },
        uSweep: { value: new THREE.Vector4(0, 1, 0, 9) },
        uShoreUp: { value: 0 },
        uC: { value: this.pos },
        uSnowy: { value: 0 },
        uSeason: { value: new THREE.Color(1, 1, 1) },
        uGlowy: { value: this.def.dusk ? 0.35 : 0 },
        uWool: { value: this.shape === 'wool' ? 1 : 0 }
      }));
      this.mat = new THREE.ShaderMaterial({ lights: true, uniforms: u, vertexShader: GROUND_V, fragmentShader: GROUND_F });
      this.rim = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { uW: { value: this.kind === 'world' ? 0.16 : 0.1 } },
        vertexShader: `uniform float uW; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); mv.xyz += n * uW * clamp(-mv.z * 0.03, 0.6, 3.2); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `void main() { gl_FragColor = vec4(0.012, 0.006, 0.022, 1.0);\n#include <colorspace_fragment>\n}`
      });
      const g = (this.group = new THREE.Group());
      g.position.copy(this.pos);
      this.ball = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
      this.ball.receiveShadow = true;
      this.line = new THREE.Mesh(this.ball.geometry, this.rim);
      g.add(this.ball, this.line);
      if (this.kind === 'world') {
        const air = (this.airMesh = new THREE.Mesh(
          new THREE.SphereGeometry(this.r * 1.3, 40, 28),
          new THREE.ShaderMaterial({
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: { uC: { value: this.pos }, uR: { value: this.r }, uAmt: { value: 0 }, uCol: { value: col(cols.air) } },
            vertexShader:
              'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: `varying vec3 vW; uniform vec3 uC, uCol; uniform float uR, uAmt;
            void main() { vec3 rd = normalize(vW - cameraPosition), oc = uC - cameraPosition; float t = dot(oc, rd); float d = t > 0.0 ? length(oc - rd * t) : length(oc);
              float x = clamp((d - uR) / (uR * 0.28), 0.0, 1.0); float a = pow(1.0 - x, 3.2) * uAmt; gl_FragColor = vec4(uCol * a, 1.0);
              #include <colorspace_fragment>
            }`
          })
        ));
        air.renderOrder = 4;
        g.add(air);
      }
      this.near = null;
      this.dirtyShape = true;
      G.scene.add(g);
    }
    // Rebuilds the ground after a pond is dug or a building flattens the land.
    reshape() {
      this.dirtyShape = true;
    }
    setDetail(near) {
      if (this.near === near && !this.dirtyShape) return;
      this.near = near;
      this.dirtyShape = false;
      const full = clamp(Math.round((this.r * 1.571) / 0.48), 14, this.shape === 'wool' ? 84 : 64),
        n = near ? full : Math.max(16, Math.round(full / 2));
      const old = this.ball.geometry;
      this.ball.geometry = this.line.geometry = this.buildBall(n);
      old.dispose();
      if (this.sea !== null) this.makeSea(near ? 46 : 18);
    }
    buildBall(n) {
      const R = this.r,
        cnt = 6 * (n + 1) * (n + 1),
        pos = new Float32Array(cnt * 3),
        nor = new Float32Array(cnt * 3),
        a = new Float32Array(cnt * 4),
        idx = [];
      const faces = [
        [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1]
        ],
        [
          [-1, 0, 0],
          [0, 1, 0],
          [0, 0, -1]
        ],
        [
          [0, 0, -1],
          [0, 1, 0],
          [1, 0, 0]
        ],
        [
          [0, 0, 1],
          [0, 1, 0],
          [-1, 0, 0]
        ],
        [
          [1, 0, 0],
          [0, 0, -1],
          [0, 1, 0]
        ],
        [
          [1, 0, 0],
          [0, 0, 1],
          [0, -1, 0]
        ]
      ];
      const d = new V3(),
        p0 = new V3(),
        p1 = new V3(),
        p2 = new V3(),
        q = new V3(),
        e = 0.22 / R;
      let k = 0;
      const s = this.seed;
      faces.forEach(([ux, vy, wz], f) => {
        for (let j = 0; j <= n; j++)
          for (let i = 0; i <= n; i++) {
            const x = Math.tan((((i / n) * 2 - 1) * Math.PI) / 4),
              y = Math.tan((((j / n) * 2 - 1) * Math.PI) / 4);
            d.set(ux[0] * x + vy[0] * y + wz[0], ux[1] * x + vy[1] * y + wz[1], ux[2] * x + vy[2] * y + wz[2]).normalize();
            const h = this.height(d);
            p0.copy(d).multiplyScalar(R + h);
            GF.tangents(d, _t1, _t2);
            const t1 = p1.copy(_t1),
              t2 = p2.copy(_t2);
            q.copy(d).addScaledVector(t1, e).normalize();
            const h1 = this.height(q);
            const ax = q.x * (R + h1) - p0.x,
              ay = q.y * (R + h1) - p0.y,
              az = q.z * (R + h1) - p0.z;
            q.copy(d).addScaledVector(t2, e).normalize();
            const h2 = this.height(q);
            const bx = q.x * (R + h2) - p0.x,
              by = q.y * (R + h2) - p0.y,
              bz = q.z * (R + h2) - p0.z;
            _n.set(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx).normalize();
            if (_n.dot(d) < 0) _n.negate();
            pos[k * 3] = p0.x;
            pos[k * 3 + 1] = p0.y;
            pos[k * 3 + 2] = p0.z;
            nor[k * 3] = _n.x;
            nor[k * 3 + 1] = _n.y;
            nor[k * 3 + 2] = _n.z;
            const sc = R * 0.105;
            a[k * 4] = 0.5 + fbm(d.x * sc + s, d.y * sc, d.z * sc - s, 2) * 0.95;
            a[k * 4 + 1] = 0.5 + fbm(d.x * sc * 3.1 - s, d.y * sc * 3.1, d.z * sc * 3.1 + s, 2) * 0.95;
            a[k * 4 + 2] = this.shoreAt(d, h);
            a[k * 4 + 3] = this.shape === 'wool' ? this.creaseAt(d) : this.pathAt(d);
            k++;
          }
        const o = f * (n + 1) * (n + 1);
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const A = o + j * (n + 1) + i,
              B = A + 1,
              C = A + n + 1,
              E = C + 1;
            if ((i + j) % 2) idx.push(A, B, C, B, E, C);
            else idx.push(A, B, E, A, E, C);
          }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('aA', new THREE.BufferAttribute(a, 4));
      g.setIndex(idx);
      return g;
    }
    // Height above the nearest water line, for sand and wet mud.
    shoreAt(d, h) {
      if (this.sea !== null) return clamp(h - this.sea, -2, 2);
      let s = 2;
      for (const p of this.ponds) {
        const q = this.pondQ(p, d);
        if (q < 1.7) s = Math.min(s, q < 1 ? h - p.level : (q - 1) * 0.62);
      }
      return s;
    }
    // How deep between two curls of wool this spot is, 0..1. Only the Great Ewe uses it.
    creaseAt(d) {
      const w = 2.35 / Math.sqrt(this.cells.length);
      let b = 0;
      for (const c of this.cells) {
        const q = d.distanceTo(c) / w;
        if (q < 1) b = Math.max(b, Math.sqrt(1 - q * q));
      }
      return 1 - smooth(0.48, 0.74, b);
    }
    pathAt(d) {
      let m = 0;
      if (this.paths)
        for (const p of this.paths) {
          const a = segDist(d, p.a, p.b) * this.r;
          m = Math.max(m, 1 - smooth(p.w * 0.75, p.w * 1.35, a + noise(d.x * 9, d.y * 9, d.z * 9) * 0.35));
        }
      return m;
    }

    makeWater(p) {
      const rings = 15,
        segs = 44,
        R = this.r,
        pos = [],
        dep = [],
        idx = [],
        d = new V3(),
        h = new V3();
      for (let i = 0; i <= rings; i++)
        for (let j = 0; j < segs; j++) {
          const a = (j / segs) * TAU,
            rr = p.r * 1.42 * Math.pow(i / rings, 0.85);
          GF.walkDir(p.dir, h.copy(p.t1).multiplyScalar(Math.cos(a)).addScaledVector(p.t2, Math.sin(a)), rr, R, d);
          pos.push(d.x * (R + p.level), d.y * (R + p.level), d.z * (R + p.level));
          dep.push(p.level - this.height(d));
          if (i < rings) {
            const A = i * segs + j,
              B = i * segs + ((j + 1) % segs);
            idx.push(A, A + segs, B, B, A + segs, B + segs);
          }
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
      g.setIndex(idx);
      if (p.mesh) {
        this.group.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
      }
      p.mesh = this.waterMesh(g, p);
      this.group.add(p.mesh);
      this.decorate(p);
    }
    makeSea(n) {
      const old = this.seaBody && this.seaBody.mesh,
        R = this.r + this.sea,
        pos = [],
        dep = [],
        idx = [],
        d = new V3();
      const F = [
        [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1]
        ],
        [
          [-1, 0, 0],
          [0, 1, 0],
          [0, 0, -1]
        ],
        [
          [0, 0, -1],
          [0, 1, 0],
          [1, 0, 0]
        ],
        [
          [0, 0, 1],
          [0, 1, 0],
          [-1, 0, 0]
        ],
        [
          [1, 0, 0],
          [0, 0, -1],
          [0, 1, 0]
        ],
        [
          [1, 0, 0],
          [0, 0, 1],
          [0, -1, 0]
        ]
      ];
      F.forEach(([u, v, w], f) => {
        for (let j = 0; j <= n; j++)
          for (let i = 0; i <= n; i++) {
            const x = Math.tan((((i / n) * 2 - 1) * Math.PI) / 4),
              y = Math.tan((((j / n) * 2 - 1) * Math.PI) / 4);
            d.set(u[0] * x + v[0] * y + w[0], u[1] * x + v[1] * y + w[1], u[2] * x + v[2] * y + w[2]).normalize();
            pos.push(d.x * R, d.y * R, d.z * R);
            dep.push(this.sea - this.height(d));
          }
        const o = f * (n + 1) * (n + 1);
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const A = o + j * (n + 1) + i;
            idx.push(A, A + 1, A + n + 2, A, A + n + 2, A + n + 1);
          }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
      g.setIndex(idx);
      if (!this.seaBody)
        this.seaBody = {
          sea: true,
          world: this,
          fill: this.fill,
          ripples: [],
          level: this.sea,
          r: this.r,
          depth: 0.9,
          dir: new V3(0, 1, 0),
          decor: []
        };
      if (old) {
        old.geometry.dispose();
        old.geometry = g;
      } else {
        this.seaBody.mesh = this.waterMesh(g, this.seaBody);
        this.group.add(this.seaBody.mesh);
      }
    }
    waterMesh(g, body) {
      const c = this.cols.water,
        pd = this.def.pond || {};
      const rip = [];
      for (let i = 0; i < 6; i++) rip.push(new THREE.Vector4(0, 0, 0, -99));
      const fa = [],
        fb = [],
        fs = [];
      for (let i = 0; i < 4; i++) {
        fa.push(new V3());
        fb.push(new V3());
        fs.push(new THREE.Vector2());
      }
      body.u = Object.assign({}, U, {
        uShallow: { value: col(c[0]) },
        uDeep: { value: col(c[1]) },
        uDrop: { value: 0 },
        uRip: { value: rip },
        uFa: { value: fa },
        uFb: { value: fb },
        uFs: { value: fs },
        uFn: { value: 0 },
        uTint: GF.sky.u ? GF.sky.u.uTint : { value: new THREE.Color(1, 1, 1) },
        uGlow: { value: pd.glow || 0 },
        uLava: { value: 0 },
        uC: { value: this.pos },
        uRain: { value: 0 }
      });
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: body.u,
          vertexShader: WATER_V,
          fragmentShader: WATER_F
        })
      );
      m.renderOrder = 3;
      m.frustumCulled = false;
      return m;
    }
    // Rings on the water where something touched it.
    ripple(body, p) {
      if (!body || !body.u) return;
      const i = (body.next = ((body.next || 0) + 1) % 6);
      body.u.uRip.value[i].set(p.x, p.y, p.z, U.uTime.value);
    }

    // Lily pads, reeds, stones, a little dock and a family of ducks, laid out the same way every visit.
    decorate(p) {
      const r = rng(Math.floor(p.seed * 1000) + 5),
        pads = (this.def.pond && this.def.pond.pads) || 'lily',
        dc = (p.decor = []),
        h = new V3();
      const at = (a, q, o) => {
        GF.walkDir(p.dir, h.copy(p.t1).multiplyScalar(Math.cos(a)).addScaledVector(p.t2, Math.sin(a)), q * p.r, this.r, _d);
        dc.push(Object.assign({ dir: _d.clone(), yaw: r() * TAU }, o));
      };
      const edge = (a) =>
        1 + 0.15 * Math.sin(a * 2 + p.seed) + 0.09 * Math.sin(a * 3 + p.seed * 2.1) + 0.045 * Math.sin(a * 5 + p.seed * 3.7);
      const n = Math.round(p.r * 2.2);
      for (let i = 0; i < n; i++) {
        const a = r() * TAU,
          e = edge(a) * (0.42 + r() * 0.42);
        const mdl = pads === 'lily' ? 'lilypad' : pads === 'ice' ? 'icefloe' : pads === 'comb' ? 'combfloat' : 'candyfloat';
        const s = 0.75 + r() * 0.6;
        at(a, e, { m: mdl, s, float: 1 });
        if (pads === 'lily' && r() < 0.45) dc.push({ dir: dc[dc.length - 1].dir, yaw: 0, m: 'lily', s: 0.9, float: 1.6 });
      }
      const reeds = pads === 'lily' ? 'cattail' : pads === 'ice' ? 'rock_ice' : pads === 'comb' ? 'rock_comb' : 'rock_gumdrop';
      for (let c = 0; c < 3; c++) {
        const a0 = r() * TAU;
        for (let i = 0; i < (reeds === 'cattail' ? 3 : 1); i++) {
          const a = a0 + (r() - 0.5) * 0.5;
          at(a, edge(a) * (0.94 + r() * 0.12), { m: reeds, s: reeds === 'cattail' ? 0.8 + r() * 0.35 : 0.45 + r() * 0.2 });
        }
      }
      const rocks = 'rock_' + (this.def.rock || 'grey');
      for (let i = 0; i < 5; i++) {
        const a = r() * TAU;
        at(a, edge(a) * (1.06 + r() * 0.1), { m: rocks, s: 0.26 + r() * 0.2 });
      }
      if (p.r > 2.9 && !p.dug) {
        const a = p.dock === undefined ? r() * TAU : p.dock;
        p.dockA = a;
        at(a, edge(a) * 1.13, { m: 'dock', s: 1, face: p.dir, dock: true });
      }
      p.ducks =
        p.r > 3.2 && pads === 'lily'
          ? [
              { a: r() * TAU, q: 0.45, k: 0 },
              { a: r() * TAU, q: 0.5, k: 1 }
            ]
          : [];
    }

    // Starts the wave of colour that spreads when a world moves up a stage.
    bloomFrom(dir, from) {
      this.u.uOld.value = from;
      this.u.uLush.value = this.lush;
      this.u.uSweep.value.set(dir.x, dir.y, dir.z, 0);
      this.sweeping = true;
    }
  }
  W.World = World;

  // Distance from a direction to the line between two others, on a unit ball.
  function segDist(d, a, b) {
    _e.copy(b).sub(a);
    const L = _e.lengthSq(),
      t = L ? clamp(_v.copy(d).sub(a).dot(_e) / L, 0, 1) : 0;
    return _v.copy(a).addScaledVector(_e, t).normalize().distanceTo(d);
  }

  // ---------- ground shader ----------
  const GROUND_V =
    G.SHADOW_V +
    `
    attribute vec4 aA; varying vec4 vA; varying vec3 vN, vW, vUp; uniform vec3 uC;
    void main() { vA = aA; vN = normalize(mat3(modelMatrix) * normal); vec4 worldPosition = modelMatrix * vec4(position, 1.0); vW = worldPosition.xyz; vUp = normalize(worldPosition.xyz - uC);
      vec3 transformedNormal = (viewMatrix * vec4(vN, 0.0)).xyz;
      #include <shadowmap_vertex>
      gl_Position = projectionMatrix * viewMatrix * worldPosition; }`;
  const GROUND_F =
    G.SHADOW_F +
    G.LIGHT +
    `
    varying vec4 vA; varying vec3 vN, vW, vUp;
    uniform vec3 uDirtA, uDirtB, uGrassA, uGrassB, uGrassC, uSand, uPath, uPathB, uSeason; uniform float uLush, uOld, uShoreUp, uSnowy, uGlowy, uWool; uniform vec4 uSweep;
    void main() {
      vec3 N = normalize(vN), up = normalize(vUp), V = normalize(cameraPosition - vW);
      float n1 = vA.x, n2 = vA.y, slope = dot(N, up);
      vec3 dirt = mix(uDirtB, uDirtA, smoothstep(0.40, 0.45, n2)); dirt = mix(dirt, uDirtA * 1.16, smoothstep(0.60, 0.64, n1) * 0.8);
      vec3 gA = uGrassA * uSeason, gB = uGrassB * uSeason, gC = uGrassC * uSeason;
      vec3 grass = mix(gB, gA, smoothstep(0.42, 0.455, n1)); grass = mix(grass, gC, smoothstep(0.585, 0.615, n2) * 0.62); grass = mix(grass, gB * 0.90, smoothstep(0.345, 0.32, n2) * 0.55);
      // how green it is here, including the wave that spreads after an upgrade
      float ang = acos(clamp(dot(up, uSweep.xyz), -1.0, 1.0)), front = smoothstep(uSweep.w + 0.03, uSweep.w - 0.03, ang);
      float lush = mix(uOld, uLush, front), edge = lush * 1.02 - (n1 * 0.55 + n2 * 0.45);
      float mask = smoothstep(-0.012, 0.012, edge);
      vec3 c = mix(dirt, grass, mask);
      c *= 1.0 - 0.30 * smoothstep(0.03, 0.0, abs(edge + 0.012)) * step(uLush, 1.14);
      // bare earth on steep banks
      c = mix(c, mix(uDirtB * 0.92, uDirtA, smoothstep(0.45, 0.55, n2)), smoothstep(0.80, 0.70, slope));
      if (uWool > 0.5) c = mix(mix(uGrassB, uGrassA, smoothstep(0.62, 0.30, vA.w)), uDirtA, smoothstep(0.45, 0.95, vA.w) * 0.8);
      // paths
      vec3 pth = mix(uPathB, uPath, smoothstep(0.40, 0.46, n2)); float pm = smoothstep(0.46, 0.54, vA.w) * (1.0 - uWool); c = mix(c, pth, pm); c *= 1.0 - 0.22 * smoothstep(0.10, 0.0, abs(vA.w - 0.44)) * step(0.01, vA.w) * (1.0 - uWool);
      // snow in winter, on anything facing the sky
      c = mix(c, mix(vec3(0.60, 0.72, 0.90), vec3(0.76, 0.83, 0.93), smoothstep(0.40, 0.455, n1 * 0.6 + n2 * 0.4)), uSnowy * smoothstep(0.86, 0.93, slope) * smoothstep(0.40, 0.47, n1 * 0.4 + n2 * 0.6 + (uSnowy - 0.8) * 0.8) * (1.0 - pm * 0.7));
      // beach, wet sand, and the bed under the water
      float s = vA.z + (n2 - 0.5) * 0.09;
      c = mix(c, uSand, smoothstep(0.235, 0.215, s)); c = mix(c, uSand * vec3(0.74, 0.70, 0.72), smoothstep(0.075, 0.05, s)); c = mix(c, uDirtB * 0.72, smoothstep(-0.18, -0.5, s) * 0.8);
      float sh = getShadowMask();
      vec3 o = gfLight(c, N, V, up, sh, 0.42);
      o += uGrassC * uGlowy * uNight * mask * smoothstep(0.62, 0.68, n2);
      // bright edge of the growing wave
      o += vec3(1.0, 0.95, 0.6) * smoothstep(0.10, 0.0, abs(ang - uSweep.w)) * step(uSweep.w, 3.3) * 0.9;
      gl_FragColor = vec4(o, 1.0);
      #include <colorspace_fragment>
    }`;

  // ---------- water shader ----------
  const WATER_V = `
    attribute float aDepth; varying float vD; varying vec3 vW, vUp; uniform vec3 uC; uniform float uTime, uDrop;
    void main() { vec3 n = normalize(position); vec3 p = position - n * uDrop; vec3 w0 = p + uC;
      p += n * (sin(uTime * 1.4 + dot(w0, vec3(0.9, 0.7, 0.5))) + sin(uTime * 1.05 - dot(w0, vec3(0.5, -0.8, 0.9)))) * 0.022;
      vD = aDepth - uDrop; vUp = n; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const WATER_F =
    G.LIGHT +
    `
    varying float vD; varying vec3 vW, vUp;
    uniform samplerCube uEnv; uniform vec3 uShallow, uDeep, uTint; uniform float uGlow, uLava, uRain; uniform vec4 uRip[6]; uniform vec3 uFa[4], uFb[4]; uniform vec2 uFs[4]; uniform float uFn;
    float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y), mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
    // how far a point is from the outline of a fish seen from above: nose at a, tail at b, w wide. Less than 0 is inside.
    float fish(vec3 p, vec3 a, vec3 b, float w) {
      vec3 q = b - a; float t = dot(p - a, q) / max(dot(q, q), 1e-5), d = length(p - a - q * clamp(t, 0.0, 1.0));
      float k = abs(t - 0.34) / (t < 0.34 ? 0.35 : 0.52), body = sqrt(max(0.0, 1.0 - k * k)), fin = smoothstep(0.80, 1.0, t) * step(t, 1.001) * (0.42 + 0.06 / w);
      return d - w * max(body, fin); }
    void main() {
      vec3 up = normalize(vUp), V = normalize(cameraPosition - vW);
      float t = uTime;
      float a = vn(vW * 1.15 + vec3(t * 0.30, t * 0.12, -t * 0.22)), b = vn(vW * 1.15 + vec3(-t * 0.24, t * 0.20, t * 0.28) + 7.3), f = vn(vW * 3.1 + vec3(t * 0.4, -t * 0.3, t * 0.2));
      float d = vD + (a - 0.5) * 0.10;
      if (uLava > 0.5) {
        float k = vn(vW * 0.9 + t * 0.12) * 0.65 + f * 0.35; vec3 c = mix(vec3(1.0, 0.20, 0.03), vec3(1.0, 0.72, 0.16), smoothstep(0.44, 0.60, k)); c = mix(vec3(0.20, 0.04, 0.05), c, smoothstep(0.33, 0.37, k));
        c = mix(c, vec3(1.0, 0.85, 0.35), smoothstep(0.10, 0.03, vD)); gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        return;
      }
      vec3 c = mix(uShallow, uDeep, smoothstep(0.03, 0.80, d));
      c = mix(c, uDeep * 0.82, smoothstep(0.62, 0.72, a) * smoothstep(0.2, 0.7, d) * 0.55);
      // the net of light you see on a sunny pool
      float net = smoothstep(0.050, 0.012, abs(a - b)); c += (uShallow * 0.45 + 0.12) * net * (0.45 + 0.4 * smoothstep(0.9, 0.1, d));
      // fish, seen from above
      float shade = 0.0;
      for (int i = 0; i < 4; i++) { if (float(i) >= uFn) break; shade = max(shade, smoothstep(0.035, -0.03, fish(vW, uFa[i], uFb[i], uFs[i].x)) * uFs[i].y); }
      c = mix(c, uDeep * 0.13, shade * 0.90);
      // sky in the water
      vec3 N = normalize(up + (vec3(a, b, f) - 0.5) * 0.34); vec3 R = reflect(-V, N); vec3 sky = pow(textureCube(uEnv, R, 2.0).rgb, vec3(2.2)) * uTint;
      float fr = pow(1.0 - max(dot(up, V), 0.0), 2.6);
      // rings
      float ring = 0.0;
      for (int i = 0; i < 6; i++) { float age = t - uRip[i].w; if (age > 1.9 || age < 0.0) continue; float q = distance(vW, uRip[i].xyz); ring += (smoothstep(0.10, 0.0, abs(q - age * 1.5 - 0.1)) + 0.6 * smoothstep(0.08, 0.0, abs(q - age * 0.9))) * (1.0 - age / 1.9); }
      if (uRain > 0.0) { vec3 g = floor(vW * 1.6), l = fract(vW * 1.6) - 0.5; float ph = fract(t * 1.3 + h13(g) * 7.0); ring += smoothstep(0.09, 0.0, abs(length(l) - ph * 0.45)) * (1.0 - ph) * uRain; }
      // foam where it meets the land: a soft lip, then a thin line that breathes in and out
      float brth = 0.13 + 0.035 * sin(t * 1.1 + a * 6.0);
      float foam = smoothstep(0.075 + f * 0.035, 0.045 + f * 0.03, d) + smoothstep(0.022, 0.006, abs(d - brth)) * 0.65;
      vec3 lit = c * (mix(uGndCol, uSkyCol, 0.85) * 1.15 + uSunCol * 0.82) + sky * (0.10 + fr * 0.85);
      float gl = smoothstep(0.80, 0.86, f) * smoothstep(0.955, 0.985, dot(reflect(-V, normalize(up + (vec3(b, f, a) - 0.5) * 0.45)), uSunDir));
      lit += uSunCol * (gl * 1.4 + 0.20 * smoothstep(0.70, 0.78, f) * smoothstep(0.62, 0.7, a));
      lit = mix(lit, (uSkyCol + uSunCol) * 0.92, clamp(foam + ring * 0.75, 0.0, 1.0) * 0.88);
      lit += c * uGlow * (0.35 + uNight * 1.1);
      float al = mix(0.62, 0.93, smoothstep(0.0, 0.45, d)); al = max(al, clamp(foam + fr * 0.5, 0.0, 1.0));
      gl_FragColor = vec4(lit, al);
      #include <colorspace_fragment>
    }`;

  // ---------- building the galaxy ----------
  W.build = function () {
    D.WORLDS.forEach((d) => {
      const w = new World(d, 'world');
      W.list.push(w);
      W.by[d.id] = w;
    });
    D.MOONS.forEach((m) => {
      const d = Object.assign({}, m);
      if (m.by) {
        const h = W.by[m.by],
          v = new V3(...m.dir).normalize();
        d.pos = h.pos
          .clone()
          .addScaledVector(v, h.r + m.gap + m.r)
          .toArray();
      }
      const w = new World(d, 'moon');
      w.found = !m.hidden;
      W.list.push(w);
      W.by[m.id] = w;
    });
    const c = new World(Object.assign({}, D.COMET), 'comet');
    c.found = false;
    W.list.push(c);
    W.by.comet = c;
    W.list.forEach((w) => {
      if (w.sea !== null) {
        w.seaBody = null;
      }
    });
  };
  W.worlds = () => W.list.filter((w) => w.kind === 'world');
  W.farmable = () => W.list.filter((w) => w.farmable);

  // ---------- grass, flowers and pebbles near the farmer ----------
  const COVER = {
    home: [
      ['tuft', 2600, 1],
      ['flower', 150, 0.9],
      ['daisy', 130, 0.9],
      ['pebble', 50, 0]
    ],
    coop: [['tuft', 560, 1]],
    market: [
      ['tuft', 2600, 1],
      ['flower', 200, 0.9],
      ['pebble', 40, 0]
    ],
    red: [
      ['tuft', 650, 1],
      ['pebble', 110, 0]
    ],
    blue: [
      ['tuft', 1700, 1],
      ['sprig', 130, 0.4],
      ['pebble', 80, 0]
    ],
    ember: [
      ['tuft', 520, 1],
      ['pebble', 80, 0]
    ],
    aqua: [
      ['tuft', 1300, 1],
      ['shell', 70, -1],
      ['flower', 70, 0.9]
    ],
    moon: [
      ['tuft', 420, 1],
      ['pebble', 70, 0]
    ],
    verdant: [
      ['tuft', 3600, 1],
      ['flower', 300, 0.9],
      ['shroomlet', 70, 0.6]
    ],
    frost: [
      ['sprig', 180, 0.3],
      ['tuft', 420, 1],
      ['pebble', 60, 0]
    ],
    mire: [
      ['tuft', 1400, 1],
      ['shroomlet', 260, 0.4]
    ],
    honey: [
      ['tuft', 1700, 1],
      ['daisy', 220, 0.9]
    ],
    sugar: [
      ['tuft', 1200, 1],
      ['flower', 220, 0.9],
      ['sprig', 80, 0.4]
    ],
    night: [
      ['tuft', 2000, 1],
      ['flower', 220, 0.9],
      ['sprig', 170, 0.4]
    ]
  };
  const PETALS = {
    home: [0xff8fb3, 0xffd257, 0xffffff, 0xb48cff],
    market: [0xffffff, 0xffd257, 0xff9ac4],
    verdant: [0xff6f8f, 0xffb35c, 0xffffff],
    honey: [0xffffff, 0xff9a55],
    sugar: [0xffffff, 0x9fd6ff, 0xffe08f],
    night: [0x9ff6ff, 0xd9a6ff, 0xfff0b0],
    aqua: [0xff8f8f, 0xffffff]
  };
  let cover = [],
    coverWorld = null;
  const _m = new THREE.Matrix4(),
    _q = new THREE.Quaternion(),
    _s = new V3(),
    _p = new V3(),
    ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  W.clearCover = () => {
    cover.forEach((c) => {
      G.scene.remove(c.mesh);
      c.mesh.dispose();
    });
    cover = [];
    coverWorld = null;
  };
  W.makeCover = function (w) {
    W.clearCover();
    coverWorld = w;
    const list = COVER[w.id];
    if (!list) return;
    const r = rng(hash(w.id) + 3),
      dens = G.quality() ? 1 : 0.5,
      sn = w.u.uSeason.value,
      g = w.u,
      c = new THREE.Color();
    list.forEach(([m, n, need]) => {
      const def = GF.models.get(m),
        cnt = Math.round(n * dens),
        mesh = new THREE.InstancedMesh(def.geo, G.mats[def.mat || 'solid'], cnt),
        items = [];
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      const sc = w.r * 0.105,
        s = w.seed;
      for (let i = 0; i < cnt; i++) {
        const d = GF.randDir(r),
          rot = r() * TAU,
          size = 0.75 + r() * 0.6,
          pickC = r();
        const n1 = 0.5 + fbm(d.x * sc + s, d.y * sc, d.z * sc - s, 2) * 0.95,
          n2 = 0.5 + fbm(d.x * sc * 3.1 - s, d.y * sc * 3.1, d.z * sc * 3.1 + s, 2) * 0.95;
        const sh = w.shoreAt(d, w.height(d)),
          green = w.lush * 1.02 - (n1 * 0.55 + n2 * 0.45);
        let ok = need < 0 ? sh > 0.02 && sh < 0.2 : need === 0 ? sh > 0.05 : green > 0.02 && sh > 0.26;
        if (ok && need >= 0 && w.pathAt(d) > 0.35) ok = false;
        if (ok && w.slope(d) > 0.65) ok = false;
        if (ok && (m === 'flower' || m === 'daisy') && w.farmable && w.stage < 4) ok = false;
        if (!ok) {
          items.push(null);
          mesh.setMatrixAt(i, ZERO);
          mesh.setColorAt(i, c.set(0xffffff));
          continue;
        }
        w.ground(d, -0.02, _p);
        GF.tangents(d, _t1, _t2);
        _v.copy(_t1).multiplyScalar(Math.cos(rot)).addScaledVector(_t2, Math.sin(rot));
        GF.stand(d, _v, _q);
        _m.compose(_p, _q, _s.setScalar(size * (m === 'tuft' ? 1.25 : 1.1)));
        mesh.setMatrixAt(i, _m);
        items.push({ p: _p.clone(), m: _m.clone() });
        if (m === 'tuft') {
          c.copy(g.uGrassA.value).lerp(n2 > 0.55 ? g.uGrassC.value : g.uGrassB.value, 0.45);
          c.multiply(sn).multiplyScalar(1.18);
          if (w.u.uSnowy.value > 0.5) c.lerp(_w, 0.5);
        } else if (m === 'pebble') c.copy(g.uDirtA.value).lerp(_w, 0.35);
        else if (m === 'sprig') c.copy(col(w.cols.water[0])).lerp(_w, 0.2);
        else if (m === 'shell') c.set(0xffffff);
        else c.set(GF.pick(PETALS[w.id] || [0xffffff], pickC));
        mesh.setColorAt(i, c);
      }
      mesh.instanceMatrix.needsUpdate = true;
      G.scene.add(mesh);
      cover.push({ mesh, items, kind: m });
    });
    W.trimCover();
  };
  const _w = new THREE.Color(1, 1, 1);
  // Hides grass under plots, fences and buildings.
  W.trimCover = function () {
    if (!coverWorld) return;
    const block = coverWorld.ents
      .filter(
        (e) =>
          e.type !== 'sheep' &&
          e.type !== 'pet' &&
          e.type !== 'bird' &&
          e.type !== 'bit' &&
          e.type !== 'berry' &&
          e.type !== 'wildgrass'
      )
      .map((e) => [e.pos, Math.pow(e.type === 'plot' ? 0.98 : (e.solid || e.size || 0.5) + 0.25, 2)]);
    cover.forEach((c) => {
      let ch = false;
      c.items.forEach((it, i) => {
        if (!it) return;
        const hide = block.some(([p, r]) => p.distanceToSquared(it.p) < r);
        if (hide !== !!it.hide) {
          it.hide = hide;
          c.mesh.setMatrixAt(i, hide ? ZERO : it.m);
          ch = true;
        }
      });
      if (ch) c.mesh.instanceMatrix.needsUpdate = true;
    });
  };
  W.coverWorld = () => coverWorld;

  // ---------- every frame ----------
  const SEAS_TINT = {
    spring: [1.0, 1.04, 0.96],
    summer: [1.02, 0.97, 0.86],
    fall: [1.32, 0.86, 0.55],
    winter: [0.92, 1.0, 1.04]
  };
  W.seasonLook = (w, season) => {
    const own = !w.def.climate && (w.id === 'home' || w.id === 'blue' || w.id === 'moon' || w.id === 'aqua');
    const t = own ? SEAS_TINT[season] : [1, 1, 1];
    w.u.uSeason.value.setRGB(t[0], t[1], t[2]);
    w.u.uSnowy.value = (w.id === 'home' || w.id === 'blue') && season === 'winter' ? 1 : w.id === 'frost' ? 1 : 0;
  };
  const _head = new V3();
  W.update = function (dt, here) {
    const t = U.uTime.value,
      cam = G.camera.position;
    W.list.forEach((w) => {
      if (!w.found) {
        w.group.visible = false;
        return;
      }
      w.group.visible = true;
      const dist = cam.distanceTo(w.pos) - w.r;
      w.camDist = dist;
      w.setDetail(w === here || dist < w.r * 1.6 + 14);
      if (w.sweeping) {
        const s = w.u.uSweep.value;
        s.w += dt * 1.15;
        if (s.w > 3.35) {
          s.w = 9;
          w.sweeping = false;
          w.u.uOld.value = w.lush;
          if (w === coverWorld) W.makeCover(w);
        }
      } else {
        w.u.uLush.value = w.u.uOld.value = w.lush;
      }
      const want = w.stage >= 3 ? 1 : 0;
      if (w.fill !== want) w.fill = clamp(w.fill + Math.sign(want - w.fill) * dt * 0.28, 0, 1);
      if (w.airMesh) {
        const amt = w.special ? 0.5 : w.farmable ? [0.1, 0.14, 0.22, 0.38, 0.75, 0.9][w.stage] : 0.85;
        const u = w.airMesh.material.uniforms.uAmt;
        u.value += (amt * lerp(0.45, 0.8, GF.sky.daylight) - u.value) * Math.min(1, dt * 1.5);
      }
      const bodies = w.sea !== null ? (w.seaBody ? [w.seaBody] : []) : w.ponds;
      const lava = w.def.pond && w.def.pond.dry === 'lava';
      bodies.forEach((p) => {
        p.fill = p.dug ? Math.min(1, p.fill + dt * 0.4) : w.fill;
        const dry = p.fill <= 0.001;
        p.u.uLava.value = lava && w.fill < 0.35 && !p.dug ? 1 : 0;
        p.u.uDrop.value = p.sea ? (1 - p.fill) * 1.6 : p.u.uLava.value ? 0.25 : (1 - p.fill) * (p.depth + 0.12);
        p.mesh.visible = dist < 170 && (!dry || p.u.uLava.value === 1);
        p.u.uRain.value = w.raining && w === here ? 1 : 0;
        if (w === here && w.kind !== 'inside') GF.fishing.shadows(w, p);
        else p.u.uFn.value = 0;
      });
    });
  };
  // Things floating on and standing round the ponds, plus clouds.
  W.draw = function (here, dt) {
    const t = U.uTime.value;
    W.butterflies(here, GF.player.up, t);
    W.list.forEach((w) => {
      if (!w.found || w.kind !== 'world' || w.camDist > 60) return;
      w.ponds.forEach((p) => {
        if (p.fill < 0.6) return;
        const s0 = smooth(0.6, 1, p.fill),
          Rw = w.r + p.level;
        p.decor.forEach((o, i) => {
          GF.tangents(o.dir, _t1, _t2);
          if (o.face) {
            _v.copy(o.face).sub(o.dir);
          } else
            _v.copy(_t1)
              .multiplyScalar(Math.cos(o.yaw))
              .addScaledVector(_t2, Math.sin(o.yaw + (o.float ? Math.sin(t * 0.4 + i) * 0.15 : 0)));
          GF.stand(o.dir, _v, _q);
          const h = o.float
            ? Rw + 0.01 + o.float * 0.015 + Math.sin(t * 1.4 + i * 1.7) * 0.02
            : o.dock
              ? Rw - 0.05
              : Math.max(w.r + w.height(o.dir), Rw - 0.35);
          G.put(o.m, _p.copy(o.dir).multiplyScalar(h).add(w.pos), _q, o.s * s0);
        });
        p.ducks.forEach((k) => {
          if (w === here) k.a += dt * 0.16;
          const a = k.a + k.k * 0.5;
          _head.copy(p.t1).multiplyScalar(Math.cos(a)).addScaledVector(p.t2, Math.sin(a));
          GF.walkDir(p.dir, _head, k.q * p.r, w.r, _d);
          // they paddle out of the way of a bobber
          const line = GF.fishing.on && GF.fishing.on.b === p ? GF.fishing.on.d : null;
          if (line) k.from = line;
          k.shy = damp(k.shy || 0, line ? clamp(1.9 - _d.distanceTo(line) * w.r, 0, 1.3) : 0, 2.6, dt);
          if (k.shy > 0.01) {
            GF.flatten(_v.copy(_d).sub(k.from), _d);
            if (_v.lengthSq() < 1e-8) _v.copy(p.t1);
            GF.walkDir(_d, _v.normalize(), k.shy, w.r, _d);
          }
          _head.copy(p.t1).multiplyScalar(-Math.sin(a)).addScaledVector(p.t2, Math.cos(a));
          GF.stand(_d, _head, _q);
          G.put(
            'duck',
            _p
              .copy(_d)
              .multiplyScalar(Rw - 0.03 + Math.sin(t * 2.2 + k.k) * 0.02)
              .add(w.pos),
            _q,
            (k.k ? 0.72 : 1) * s0
          );
          if (w === here && Math.random() < dt * 0.7) w.ripple(p, _p);
        });
      });
      if (w.stage >= 4 && w.id !== 'ewe') {
        if (!w.clouds.length) {
          const r = rng(hash(w.id));
          const n = Math.round(2 + w.r / 5);
          for (let i = 0; i < n; i++)
            w.clouds.push({
              ax: GF.randDir(r),
              a: r() * TAU,
              d: GF.randDir(r),
              h: w.r * 0.42 + 6 + r() * 3,
              s: 0.8 + r() * 0.5
            });
        }
        const tint = w.raining ? _grey : w.id === 'sugar' ? _pink : _w;
        w.clouds.forEach((c) => {
          c.a += dt * 0.018;
          _d.copy(c.d).applyAxisAngle(c.ax, c.a).normalize();
          GF.tangents(_d, _t1, _t2);
          GF.stand(_d, _v.copy(c.ax).cross(_d), _q);
          _p.copy(_d)
            .multiplyScalar(w.r + c.h)
            .add(w.pos);
          const near = _p.distanceTo(G.camera.position);
          const s = c.s * smooth(5, 11, near);
          if (s > 0.05) G.put('cloud', _p, _q, s * (w.raining ? 1.35 : 1), tint);
        });
      }
    });
  };
  // A few butterflies on worlds that are alive, by day.
  W.butterflies = function (w, up, t) {
    if (
      w.kind !== 'world' ||
      w.stage < 4 ||
      w.special ||
      w.def.dusk ||
      w.id === 'frost' ||
      U.uNight.value > 0.4 ||
      w.raining ||
      GF.season().key === 'winter'
    )
      return;
    for (let i = 0; i < 5; i++) {
      const r = rng(i * 77 + w.seed * 10),
        base = GF.randDir(r);
      if (base.dot(up) < 0.2) continue;
      const a = t * (0.35 + i * 0.06) + i * 2,
        q = 1.4 + Math.sin(t * 0.7 + i * 1.7) * 0.9;
      GF.tangents(base, _t1, _t2);
      _head.copy(_t1).multiplyScalar(Math.cos(a)).addScaledVector(_t2, Math.sin(a));
      GF.walkDir(base, _head, q, w.r, _d);
      _v.copy(_t1).multiplyScalar(-Math.sin(a)).addScaledVector(_t2, Math.cos(a));
      GF.stand(_d, _v, _q);
      w.ground(_d, 1.0 + Math.sin(t * 1.9 + i) * 0.35 + Math.abs(Math.sin(t * 5 + i)) * 0.12, _p);
      G.put('butterfly', _p, _q, _s.set(0.25 + Math.abs(Math.sin(t * 9 + i * 2)) * 0.95, 1, 1), BFLY[i]);
    }
  };
  const BFLY = [0xffd257, 0xff9ac4, 0x9fd6ff, 0xffffff, 0xc9a6ff].map((h) => new THREE.Color(h));
  const _grey = new THREE.Color(0.62, 0.64, 0.78),
    _pink = new THREE.Color(1, 0.82, 0.92);
})((window.GF = window.GF || {}));
