/* Galaxy Farm: the drawing engine. Cartoon lighting, outlines, shadows, wind, particles.
   Everything in the world is drawn by calling G.draw(model, matrix, tint) once per frame. Objects that share a
   model are sent to the graphics chip together, so a big farm stays smooth on a phone. */
(function (GF) {
  'use strict';
  const { V3, clamp, rand, TAU } = GF;
  const G = (GF.gfx = {});

  // ---------- values shared by every shader ----------
  const U = (G.U = {
    uTime: { value: 0 },
    uSunDir: { value: new V3(0.4, 0.8, 0.3).normalize() },
    uSunCol: { value: new THREE.Color(1, 0.95, 0.88) },
    uSkyCol: { value: new THREE.Color(0.5, 0.5, 0.7) },
    uGndCol: { value: new THREE.Color(0.25, 0.2, 0.35) },
    uRimCol: { value: new THREE.Color(0.9, 0.7, 1.0) },
    uNight: { value: 0 }, // 0 by day, 1 at night: windows, lanterns and mushrooms light up
    uWind: { value: 0.09 },
    uPush: { value: new THREE.Vector4(0, 0, 0, 1.3) }, // the farmer bends the grass around them
    uSnow: { value: 0 }, // winter snow on the world you are on
    uEnv: { value: null }, // the night sky, reflected in water
    uLine: { value: 0.062 },
    uSee: { value: new THREE.Vector4(0, 0, 0, 0) } // where the farmer is, and how wide a window to cut in anything that hides them
  });

  // ---------- shader pieces ----------
  const LIGHT = `
    uniform vec3 uSunDir, uSunCol, uSkyCol, uGndCol, uRimCol;
    uniform float uTime, uNight;
    vec3 gfLight(vec3 alb, vec3 N, vec3 V, vec3 up, float sh, float rimK) {
      float lit = dot(N, uSunDir) * 0.5 + 0.5;
      lit = min(lit, mix(0.30, 1.0, sh));
      float ramp = 0.30 + 0.32 * smoothstep(0.40, 0.46, lit) + 0.38 * smoothstep(0.61, 0.67, lit);
      float hemi = dot(N, up) * 0.5 + 0.5;
      vec3 c = alb * (mix(uGndCol, uSkyCol, hemi) + uSunCol * ramp);
      float f = 1.0 - max(dot(N, V), 0.0);
      float rim = smoothstep(0.52, 0.80, f * (0.5 + 0.5 * hemi));
      return c + uRimCol * rim * rimK * (0.25 + alb * 0.75);
    }`;
  const SHADOW_V = '#include <common>\n#include <shadowmap_pars_vertex>\n';
  const SHADOW_F =
    '#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n';
  G.LIGHT = LIGHT;
  G.SHADOW_V = SHADOW_V;
  G.SHADOW_F = SHADOW_F;

  // Where a point of a model ends up in the world, with wind. aFx = (sway, glow, tint, spare).
  const PLACE = `
    uniform float uTime, uWind; uniform vec4 uPush;
    attribute vec4 aFx;
    mat4 gfM; mat3 gfM3; vec3 gfUp;
    vec4 gfPlace(vec3 p) {
      gfM = modelMatrix;
      #ifdef USE_INSTANCING
        gfM = modelMatrix * instanceMatrix;
      #endif
      gfM3 = mat3(gfM);
      gfUp = normalize(gfM3 * vec3(0.0, 1.0, 0.0));
      vec4 w = gfM * vec4(p, 1.0);
      if (aFx.x > 0.0) {
        vec3 o = gfM[3].xyz;
        float ph = dot(o, vec3(0.31, 0.17, 0.23));
        float s = sin(uTime * 1.5 + ph) * 0.65 + sin(uTime * 2.9 + ph * 1.7) * 0.35;
        w.xyz += (normalize(gfM3 * vec3(1.0, 0.0, 0.0)) * s + normalize(gfM3 * vec3(0.0, 0.0, 1.0)) * s * 0.4) * uWind * aFx.x;
        #ifdef PUSH
          vec3 away = o - uPush.xyz; float d = length(away);
          w.xyz += away / max(d, 0.05) * aFx.x * 0.55 * smoothstep(uPush.w, 0.2, d);
        #endif
      }
      return w;
    }
    vec3 gfNormal(vec3 n) {
      vec3 s = vec3(dot(gfM3[0], gfM3[0]), dot(gfM3[1], gfM3[1]), dot(gfM3[2], gfM3[2]));
      return normalize(gfM3 * (n / max(s, vec3(1e-6))));
    }`;

  // A round window through trees and houses that stand between the camera and the farmer.
  const SEE = `
    uniform vec4 uSee;
    void gfWindow(vec3 p) {
      if (uSee.w <= 0.0) return;
      vec3 d = uSee.xyz - cameraPosition; float L = length(d); d /= L; vec3 q = p - cameraPosition; float t = dot(q, d); if (t > L - SEE_GAP) return;
      float r = length(q - d * t) / (uSee.w * (0.3 + 0.7 * t / L)), n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
      if (smoothstep(0.70, 1.0, r) < n * 0.98 + 0.01) discard;
    }`;

  function litMaterial(opt) {
    opt = opt || {};
    const u = THREE.UniformsUtils.clone(THREE.UniformsLib.lights);
    return new THREE.ShaderMaterial({
      lights: true,
      vertexColors: true,
      side: opt.double ? THREE.DoubleSide : THREE.FrontSide,
      defines: Object.assign({}, opt.push ? { PUSH: 1 } : {}, opt.see ? { SEE: 1, SEE_GAP: '1.5' } : { SEE_GAP: '1.5' }),
      uniforms: Object.assign(u, U),
      vertexShader:
        SHADOW_V +
        PLACE +
        `
        varying vec3 vCol, vN, vUp, vW; varying float vGlow;
        void main() {
          vec4 worldPosition = gfPlace(position);
          vN = gfNormal(normal); vUp = gfUp; vW = worldPosition.xyz; vGlow = aFx.y;
          vCol = color;
          #ifdef USE_INSTANCING_COLOR
            if (instanceColor.r < 0.0) vCol = vec3(-instanceColor.r, instanceColor.gb) * (dot(vCol, vec3(0.3, 0.6, 0.1)) * 1.25 + 0.04);   // withered
            else vCol = mix(vCol, vCol * instanceColor, aFx.z);
          #endif
          vec3 transformedNormal = (viewMatrix * vec4(vN, 0.0)).xyz;
          #include <shadowmap_vertex>
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }`,
      fragmentShader:
        SHADOW_F +
        LIGHT +
        SEE +
        `
        varying vec3 vCol, vN, vUp, vW; varying float vGlow;
        void main() {
          #ifdef SEE
            gfWindow(vW);
          #endif
          vec3 N = normalize(vN);
          ${opt.double && !opt.push ? 'if (!gl_FrontFacing) N = -N;' : ''}
          vec3 V = normalize(cameraPosition - vW);
          vec3 c = gfLight(vCol, N, V, normalize(vUp), getShadowMask(), 0.55);
          // vGlow: 0..1 always glows, 1..2 only lights up after dark
          float g = vGlow > 1.0 ? (vGlow - 1.0) * uNight : vGlow;
          c = mix(c, vCol * 1.25, clamp(g, 0.0, 1.0));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`
    });
  }

  const outline = (see) =>
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexColors: true,
      uniforms: U,
      defines: see ? { SEE: 1, SEE_GAP: '0.3' } : { SEE_GAP: '0.3' },
      vertexShader:
        PLACE +
        `
      attribute vec3 aSm; uniform float uLine; varying vec3 vCol, vW;
      void main() {
        vec4 w = gfPlace(position); vW = w.xyz;
        vec4 mv = viewMatrix * w;
        vec3 n = normalize((viewMatrix * vec4(gfNormal(aSm), 0.0)).xyz);
        // Lines keep a steady weight on screen up close, and thin out with distance.
        mv.xyz += n * uLine * clamp(-mv.z * 0.055, 0.28, 1.7);
        vCol = color * 0.16;
        gl_Position = projectionMatrix * mv;
      }`,
      fragmentShader:
        SEE +
        `
      varying vec3 vCol, vW;
      void main() {
        #ifdef SEE
          gfWindow(vW);
        #endif
        gl_FragColor = vec4(mix(vec3(0.012, 0.006, 0.022), vCol, 0.35), 1.0);
        #include <colorspace_fragment>
      }`
    });

  const outlineMat = outline(false),
    outlineSee = outline(true);
  // Only tall things get the window. Sheep and crops never hide you for long.
  const TALL =
    /^(tree_|house|shop_|shrine$|shed|windmill$|beacon$|board|runpost|fountain|lamppost|cloud|rock_|c_appletree|c_citrustree|crate|barrel|altar|lantern|hive|coop$|coop_lamp|coop_clock|coop_door)/;

  // ---------- the renderer ----------
  G.init = function (canvas) {
    const r = (G.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    G.scene = new THREE.Scene();
    G.camera = new THREE.PerspectiveCamera(62, 1, 0.3, 14000);
    G.mats = {
      solid: litMaterial(),
      leaf: litMaterial({ double: true }),
      grass: litMaterial({ double: true, push: true }),
      solid_see: litMaterial({ see: true }),
      leaf_see: litMaterial({ double: true, see: true })
    };

    const sun = (G.sun = new THREE.DirectionalLight(0xffffff, 1));
    sun.castShadow = true;
    sun.shadow.camera.left = sun.shadow.camera.bottom = -24;
    sun.shadow.camera.right = sun.shadow.camera.top = 24;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 130;
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.035;
    G.scene.add(sun, sun.target);
    G.setQuality(1);
    G.initParticles();
    window.addEventListener('resize', G.resize);
    window.addEventListener('orientationchange', () => setTimeout(G.resize, 250));
    G.resize();
  };

  // quality: 1 = everything on, 0 = lighter for older phones
  let quality = 1,
    ratio = 1;
  G.setQuality = function (q) {
    quality = q;
    const size = q ? 2048 : 1024;
    if (G.sun.shadow.mapSize.x !== size) {
      G.sun.shadow.mapSize.set(size, size);
      if (G.sun.shadow.map) {
        G.sun.shadow.map.dispose();
        G.sun.shadow.map = null;
      }
    }
    ratio = G.maxRatio();
    G.resize();
  };
  G.quality = () => quality;
  G.maxRatio = () => Math.min(window.devicePixelRatio || 1, quality ? 2 : 1.25);
  G.resize = function () {
    if (!G.renderer) return;
    const w = window.innerWidth,
      h = window.innerHeight;
    G.renderer.setPixelRatio(ratio);
    G.renderer.setSize(w, h, false);
    G.camera.aspect = w / Math.max(1, h);
    // Portrait phones see more sky; landscape sees more ground.
    G.camera.fov = w > h ? 50 : 62;
    G.camera.updateProjectionMatrix();
  };
  // If a phone can't keep up, draw slightly fewer pixels rather than stutter, and more again once it can.
  // `beat` is how often the phone lets a page draw: 60 times a second, or only 30 in Low Power Mode. That is not the
  // game being slow, and fewer pixels would only blur it.
  let beat = 1 / 60,
    n = 0,
    sum = 0,
    was = 0, // time per picture before we began to draw fewer pixels
    proof = 0, // time per picture just before the sharp picture came back
    good = 0,
    rest = 2,
    tries = 0;
  G.setBeat = (t) => (beat = t > 0.028 ? 1 / 30 : 1 / 60);
  G.pace = function (dt) {
    sum += dt;
    if (++n < 75) return;
    const avg = sum / n,
      top = G.maxRatio(),
      low = Math.max(1, Math.min(1.25, top - 0.25)),
      old = ratio;
    n = sum = 0;
    if (avg < beat * 0.75) beat = 1 / 60; // Low Power Mode was switched off
    if (proof) {
      // the sharp picture is back: keep it only if that cost nothing
      if (avg > proof * 1.08) ratio = low;
      else if (Math.abs(avg - 1 / 30) < 0.002) beat = 1 / 30;
      proof = 0;
    } else if (avg < beat * 1.4) {
      if (was) tries++;
      was = 0;
      if (ratio < top && ++good > 48 << Math.min(tries, 4)) {
        ratio = Math.min(top, ratio + 0.25);
        good = 0;
      }
    } else if (rest > 0) rest--;
    else {
      good = 0;
      was = was || avg;
      const helped = avg < was * 0.92;
      if (ratio > low || (helped && ratio > 1)) ratio = Math.max(1, ratio - 0.25);
      else if (!helped) {
        proof = avg;
        ratio = top;
        was = 0;
        rest = 60 << Math.min(tries++, 4);
      }
    }
    if (ratio !== old) G.resize();
  };

  // ---------- drawing many of the same thing at once ----------
  const batches = new Map();
  const WHITE = new THREE.Color(1, 1, 1);
  class Batch {
    constructor(name) {
      this.def = GF.models.get(name);
      this.tall = TALL.test(name);
      this.n = 0;
      this.cap = 0;
      this.mat = null;
      this.col = null;
      this.grow(8);
    }
    grow(cap) {
      const old = this.mat,
        oldC = this.col,
        d = this.def;
      this.mat = new Float32Array(cap * 16);
      this.col = new Float32Array(cap * 3);
      if (old) {
        this.mat.set(old);
        this.col.set(oldC);
      }
      if (this.body) {
        G.scene.remove(this.body);
        this.body.dispose();
      }
      if (this.line) {
        G.scene.remove(this.line);
        this.line.dispose();
      }
      this.cap = cap;
      const im = new THREE.InstancedBufferAttribute(this.mat, 16),
        ic = new THREE.InstancedBufferAttribute(this.col, 3);
      im.setUsage(THREE.DynamicDrawUsage);
      ic.setUsage(THREE.DynamicDrawUsage);
      const make = (material) => {
        const m = new THREE.InstancedMesh(d.geo, material, 0);
        m.instanceMatrix = im;
        m.instanceColor = ic;
        m.frustumCulled = false;
        m.matrixAutoUpdate = false;
        return m;
      };
      this.body = make(G.mats[(d.mat || 'solid') + (this.tall ? '_see' : '')] || G.mats[d.mat || 'solid']);
      this.body.castShadow = d.shadow !== false;
      this.body.receiveShadow = true;
      G.scene.add(this.body);
      this.line = null;
      if (d.outline !== false) {
        this.line = make(this.tall ? outlineSee : outlineMat);
        G.scene.add(this.line);
      }
      this.im = im;
      this.ic = ic;
    }
    push(m, c) {
      if (this.n === this.cap) this.grow(this.cap * 2);
      this.mat.set(m.elements, this.n * 16);
      const k = this.n * 3;
      this.col[k] = c.r;
      this.col[k + 1] = c.g;
      this.col[k + 2] = c.b;
      this.n++;
    }
    flush() {
      const n = this.n;
      this.body.count = n;
      this.body.visible = n > 0;
      if (this.line) {
        this.line.count = n;
        this.line.visible = n > 0;
      }
      if (n) {
        this.im.clearUpdateRanges();
        this.im.addUpdateRange(0, n * 16);
        this.im.needsUpdate = true;
        this.ic.clearUpdateRanges();
        this.ic.addUpdateRange(0, n * 3);
        this.ic.needsUpdate = true;
      }
    }
  }
  G.begin = () => {
    batches.forEach((b) => {
      b.n = 0;
    });
  };
  G.draw = function (name, matrix, tint) {
    let b = batches.get(name);
    if (!b) {
      b = new Batch(name);
      batches.set(name, b);
    }
    b.push(matrix, tint || WHITE);
  };
  G.end = () => {
    batches.forEach((b) => b.flush());
  };
  G.batchCount = () => {
    let n = 0;
    batches.forEach((b) => {
      if (b.n) n++;
    });
    return n;
  };

  // Shorthand for drawing from a position, rotation and size.
  const _m = new THREE.Matrix4(),
    _s = new V3();
  G.put = function (name, pos, quat, scale, tint) {
    if (typeof scale === 'number') _s.set(scale, scale, scale);
    else if (scale) _s.copy(scale);
    else _s.set(1, 1, 1);
    _m.compose(pos, quat, _s);
    G.draw(name, _m, tint);
  };

  // ---------- particles ----------
  const MAXP = 900;
  const KINDS = { soft: 0, star: 1, heart: 2, petal: 3, drop: 4, ring: 5, flake: 6, zed: 7 };
  function atlas() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const x = c.getContext('2d');
    const cell = (i, fn) => {
      x.save();
      x.translate((i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 32);
      fn();
      x.restore();
    };
    x.fillStyle = '#fff';
    x.strokeStyle = '#fff';
    x.lineCap = x.lineJoin = 'round';
    cell(0, () => {
      const g = x.createRadialGradient(0, 0, 2, 0, 0, 29);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,.65)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, 29, 0, TAU);
      x.fill();
    });
    cell(1, () => {
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 - Math.PI / 2,
          r = i % 2 ? 8 : 28;
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.closePath();
      x.lineWidth = 3;
      x.stroke();
      x.fill();
    });
    cell(2, () => {
      x.beginPath();
      x.moveTo(0, 22);
      x.bezierCurveTo(-34, -2, -20, -28, 0, -11);
      x.bezierCurveTo(20, -28, 34, -2, 0, 22);
      x.fill();
    });
    cell(3, () => {
      x.rotate(0.6);
      x.beginPath();
      x.ellipse(0, 0, 11, 23, 0, 0, TAU);
      x.fill();
    });
    cell(4, () => {
      x.beginPath();
      x.moveTo(0, -25);
      x.bezierCurveTo(17, 0, 17, 21, 0, 21);
      x.bezierCurveTo(-17, 21, -17, 0, 0, -25);
      x.fill();
    });
    cell(5, () => {
      x.lineWidth = 6;
      x.beginPath();
      x.arc(0, 0, 24, 0, TAU);
      x.stroke();
    });
    cell(6, () => {
      x.beginPath();
      x.arc(0, 0, 18, 0, TAU);
      x.fill();
    });
    cell(7, () => {
      x.lineWidth = 8;
      x.beginPath();
      x.moveTo(-15, -17);
      x.lineTo(15, -17);
      x.lineTo(-15, 17);
      x.lineTo(15, 17);
      x.stroke();
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.premultiplyAlpha = false;
    return t;
  }
  const parts = [];
  let pGeo,
    pPos,
    pCol,
    pDat,
    pCursor = 0;
  G.initParticles = function () {
    pGeo = new THREE.BufferGeometry();
    pPos = new Float32Array(MAXP * 3);
    pCol = new Float32Array(MAXP * 4);
    pDat = new Float32Array(MAXP * 3);
    [
      ['position', pPos, 3],
      ['aCol', pCol, 4],
      ['aDat', pDat, 3]
    ].forEach(([n, a, s]) => {
      const at = new THREE.BufferAttribute(a, s);
      at.setUsage(THREE.DynamicDrawUsage);
      pGeo.setAttribute(n, at);
    });
    for (let i = 0; i < MAXP; i++) parts.push({ life: 0 });
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uMap: { value: atlas() }, uH: { value: 800 } },
      vertexShader: `attribute vec4 aCol; attribute vec3 aDat; varying vec4 vC; varying vec3 vD; uniform float uH;
        void main() { vC = aCol; vD = aDat; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aDat.x * uH * projectionMatrix[1][1] / max(0.5, -mv.z) * 0.5, 0.0, 180.0); }`,
      // aDat.y: which picture · aDat.z: 1 = light (adds up), 0 = solid
      fragmentShader: `uniform sampler2D uMap; varying vec4 vC; varying vec3 vD;
        void main() { float k = floor(vD.y + 0.5); vec2 uv = (vec2(mod(k, 4.0), floor(k / 4.0)) + gl_PointCoord) / vec2(4.0, 2.0);
          float a = texture2D(uMap, vec2(uv.x, 1.0 - uv.y)).a * vC.a; if (a < 0.01) discard;
          gl_FragColor = vec4(vC.rgb, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vD.z)); }`
    });
    G.points = new THREE.Points(pGeo, mat);
    G.points.frustumCulled = false;
    G.points.renderOrder = 20;
    G.scene.add(G.points);
  };
  const _c = new THREE.Color();
  // Adds one particle. o: { p, v, life, size, end, col, kind, light, drag, up, fall, spin }
  G.spark = function (o) {
    const p = parts[pCursor];
    pCursor = (pCursor + 1) % MAXP;
    _c.set(o.col === undefined ? 0xffffff : o.col);
    p.x = o.p.x;
    p.y = o.p.y;
    p.z = o.p.z;
    p.vx = o.v ? o.v.x : 0;
    p.vy = o.v ? o.v.y : 0;
    p.vz = o.v ? o.v.z : 0;
    p.life = p.max = o.life || 0.8;
    p.size = o.size || 0.3;
    p.end = o.end === undefined ? 0 : o.end;
    p.r = _c.r;
    p.g = _c.g;
    p.b = _c.b;
    p.a = o.a === undefined ? 1 : o.a;
    p.kind = KINDS[o.kind || 'soft'];
    p.light = o.light ? 1 : 0;
    p.drag = o.drag || 0;
    p.fall = o.fall || 0;
    p.ux = o.up ? o.up.x : 0;
    p.uy = o.up ? o.up.y : 0;
    p.uz = o.up ? o.up.z : 0;
    p.wob = o.wob || 0;
    p.ph = Math.random() * 6;
    p.fadeIn = o.fadeIn || 0;
    return p;
  };
  const _a = new V3(),
    _b = new V3(),
    _v = new V3(),
    _p = new V3();
  // A burst of particles from a spot on the ground.
  G.burst = function (pos, up, n, o) {
    GF.tangents(up, _a, _b);
    for (let i = 0; i < n; i++) {
      const a = rand(TAU),
        out = rand(o.out0 || 0, o.out || 2);
      _v.copy(_a)
        .multiplyScalar(Math.cos(a) * out)
        .addScaledVector(_b, Math.sin(a) * out)
        .addScaledVector(up, rand(o.rise0 || 0, o.rise || 2));
      _p.copy(pos).addScaledVector(_v, o.spread === undefined ? 0.04 : o.spread);
      G.spark(
        Object.assign({}, o, {
          p: _p,
          v: _v,
          up,
          life: (o.life || 0.8) * rand(0.7, 1.2),
          size: (o.size || 0.3) * rand(0.7, 1.25),
          col: Array.isArray(o.col) ? GF.pick(o.col) : o.col
        })
      );
    }
  };
  G.updateParticles = function (dt) {
    let n = 0;
    const t = U.uTime.value;
    for (let i = 0; i < MAXP; i++) {
      const p = parts[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      if (p.fall) {
        p.vx -= p.ux * p.fall * dt;
        p.vy -= p.uy * p.fall * dt;
        p.vz -= p.uz * p.fall * dt;
      }
      if (p.drag) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.vz *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const k = p.life / p.max;
      let x = p.x,
        y = p.y,
        z = p.z;
      if (p.wob) {
        x += Math.sin(t * 2 + p.ph) * p.wob;
        z += Math.cos(t * 1.7 + p.ph) * p.wob;
      }
      pPos[n * 3] = x;
      pPos[n * 3 + 1] = y;
      pPos[n * 3 + 2] = z;
      let a = p.a * Math.min(1, k * 2.2);
      if (p.fadeIn) a *= Math.min(1, (p.max - p.life) / p.fadeIn);
      pCol[n * 4] = p.r;
      pCol[n * 4 + 1] = p.g;
      pCol[n * 4 + 2] = p.b;
      pCol[n * 4 + 3] = a;
      pDat[n * 3] = p.end + (p.size - p.end) * k;
      pDat[n * 3 + 1] = p.kind;
      pDat[n * 3 + 2] = p.light;
      n++;
    }
    pGeo.setDrawRange(0, n);
    G.points.visible = n > 0;
    G.points.material.uniforms.uH.value = window.innerHeight * G.renderer.getPixelRatio();
    if (n)
      ['position', 'aCol', 'aDat'].forEach((k) => {
        pGeo.attributes[k].needsUpdate = true;
      });
    G.particleCount = n;
  };
  G.clearParticles = () =>
    parts.forEach((p) => {
      p.life = 0;
    });

  // The sun's shadow box follows the farmer.
  G.aimSun = function (focus, dir) {
    G.sun.position.copy(focus).addScaledVector(dir, 60);
    G.sun.target.position.copy(focus);
  };
  G.render = () => G.renderer.render(G.scene, G.camera);
})((window.GF = window.GF || {}));
