/* Galaxy Farm: small helpers everything else uses (maths, random numbers, noise, events, text). */
(function (GF) {
  'use strict';

  GF.VERSION = '2.2.0';

  const TAU = Math.PI * 2;
  const V3 = THREE.Vector3;

  // ---------- maths ----------
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  // Moves a towards b at the same speed on every phone, whatever its frame rate.
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const rand = (a, b) => (b === undefined ? Math.random() * (a === undefined ? 1 : a) : a + Math.random() * (b - a));
  const pick = (arr, r) => arr[Math.floor((r === undefined ? Math.random() : r) * arr.length) % arr.length];
  const chance = (p) => Math.random() < p;

  // Same seed, same numbers: used for terrain, daily stardust and weather.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // ---------- noise ----------
  const PERM = new Uint8Array(512);
  (function () {
    const r = rng(1337),
      p = [];
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = p[i];
      p[i] = p[j];
      p[j] = t;
    }
    for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  })();
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function grad(h, x, y, z) {
    h &= 15;
    const u = h < 8 ? x : y,
      v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  }
  function noise(x, y, z) {
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z);
    x -= X;
    y -= Y;
    z -= Z;
    const a = X & 255,
      b = Y & 255,
      c = Z & 255;
    const u = fade(x),
      v = fade(y),
      w = fade(z);
    const A = PERM[a] + b,
      AA = PERM[A] + c,
      AB = PERM[A + 1] + c;
    const B = PERM[a + 1] + b,
      BA = PERM[B] + c,
      BB = PERM[B + 1] + c;
    return lerp(
      lerp(
        lerp(grad(PERM[AA], x, y, z), grad(PERM[BA], x - 1, y, z), u),
        lerp(grad(PERM[AB], x, y - 1, z), grad(PERM[BB], x - 1, y - 1, z), u),
        v
      ),
      lerp(
        lerp(grad(PERM[AA + 1], x, y, z - 1), grad(PERM[BA + 1], x - 1, y, z - 1), u),
        lerp(grad(PERM[AB + 1], x, y - 1, z - 1), grad(PERM[BB + 1], x - 1, y - 1, z - 1), u),
        v
      ),
      w
    );
  }
  function fbm(x, y, z, oct) {
    let s = 0,
      a = 0.5,
      f = 1,
      n = 0;
    for (let i = 0; i < (oct || 3); i++) {
      s += a * noise(x * f, y * f, z * f);
      n += a;
      a *= 0.5;
      f *= 2.03;
    }
    return s / n;
  }

  // ---------- directions on a ball ----------
  function randDir(r) {
    r = r || Math.random;
    const z = r() * 2 - 1,
      a = r() * TAU,
      q = Math.sqrt(Math.max(0, 1 - z * z));
    return new V3(Math.cos(a) * q, z, Math.sin(a) * q);
  }
  const _t = new V3();
  // Two directions lying flat on the ground at a spot whose "up" is n.
  function tangents(n, t1, t2) {
    t1 = t1 || new V3();
    t2 = t2 || new V3();
    if (Math.abs(n.y) < 0.95) t1.set(0, 1, 0).cross(n);
    else t1.set(1, 0, 0).cross(n);
    t1.normalize();
    t2.copy(n).cross(t1).normalize();
    return [t1, t2];
  }
  function flatten(v, up) {
    return v.addScaledVector(up, -v.dot(up));
  }
  // A spot reached by walking `dist` (in ground units) from `dir` towards a heading, on a ball of radius R.
  function walkDir(dir, heading, dist, R, out) {
    const a = dist / R;
    out = out || new V3();
    _t.copy(heading);
    return out.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(_t, Math.sin(a)).normalize();
  }
  const _x = new V3(),
    _z = new V3(),
    _m = new THREE.Matrix4();
  // Rotation that stands something upright on `up`, facing `fwd`.
  function stand(up, fwd, out) {
    out = out || new THREE.Quaternion();
    _z.copy(fwd);
    flatten(_z, up);
    if (_z.lengthSq() < 1e-8) {
      tangents(up, _z, _x);
    }
    _z.normalize();
    _x.copy(up).cross(_z).normalize();
    _m.makeBasis(_x, up, _z);
    return out.setFromRotationMatrix(_m);
  }
  // Turns unit vector v part of the way (k) towards another. If they point exactly apart, it goes round by `axis`.
  const _ax = new V3();
  function turnTo(v, to, k, axis) {
    const a = angleBetween(v, to);
    if (a < 1e-4) return v.copy(to);
    _ax.copy(v).cross(to);
    if (a > 3.05 || _ax.lengthSq() < 1e-8) {
      _ax.copy(axis);
      flatten(_ax, v);
      if (_ax.lengthSq() < 1e-6) tangents(v, _ax);
    }
    return v.applyAxisAngle(_ax.normalize(), a * k).normalize();
  }
  // The rotation that carries unit vector a onto b, going round by `axis` if they point exactly apart.
  function spinTo(a, b, axis, out) {
    const t = angleBetween(a, b);
    if (t < 1e-5) return out.identity();
    _ax.copy(a).cross(b);
    if (t > 3.05 || _ax.lengthSq() < 1e-8) {
      _ax.copy(axis);
      flatten(_ax, a);
      if (_ax.lengthSq() < 1e-6) tangents(a, _ax);
    }
    return out.setFromAxisAngle(_ax.normalize(), t);
  }
  // Angle between two unit vectors, steady even when they are nearly equal.
  const angleBetween = (a, b) => 2 * Math.asin(clamp(a.distanceTo(b) / 2, 0, 1));

  // ---------- events ----------
  const handlers = {};
  function on(name, fn) {
    (handlers[name] = handlers[name] || []).push(fn);
  }
  function emit(name, data) {
    (handlers[name] || []).forEach((fn) => fn(data));
  }

  // ---------- text ----------
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = (n) =>
    Math.round(n)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many || one + 's'}`;

  Object.assign(GF, {
    TAU,
    V3,
    clamp,
    lerp,
    damp,
    smooth,
    rand,
    pick,
    chance,
    rng,
    hash,
    noise,
    fbm,
    randDir,
    tangents,
    flatten,
    walkDir,
    stand,
    angleBetween,
    turnTo,
    spinTo,
    on,
    emit,
    esc,
    fmt,
    plural
  });
})((window.GF = window.GF || {}));
