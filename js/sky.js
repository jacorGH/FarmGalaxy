/* Galaxy Farm: the nebula, stars, sun, moon, shooting stars, and how the light changes through the day. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp, smooth, damp, rand, rng } = GF,
    G = GF.gfx,
    U = G.U;
  const Sky = (GF.sky = { sunDir: U.uSunDir.value });

  // The nebula is painted once by the graphics chip into a cube of pictures, then reused for the sky and for reflections.
  const NEBULA = `
    float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fb(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }`;

  Sky.init = function () {
    const size = G.quality() ? 1024 : 512;
    const rt = new THREE.WebGLCubeRenderTarget(size, {
      type: THREE.UnsignedByteType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      colorSpace: THREE.NoColorSpace
    });
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader:
        'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; ${NEBULA}
        void main() {
          vec3 d = normalize(vD);
          float w1 = fb(d * 1.7 + 3.1), w2 = fb(d * 2.1 - 7.7);
          vec3 p = d * 2.3 + vec3(w1, w2, w1 - w2) * 1.5;
          float n = fb(p), m = fb(p * 1.9 + 11.0), k = fb(p * 1.25 - 4.0);
          float band = exp(-pow(dot(d, normalize(vec3(0.42, 0.80, -0.38))) * 2.0 + (w1 - 0.48) * 1.5, 2.0));
          vec3 c = mix(vec3(0.115, 0.050, 0.265), vec3(0.265, 0.095, 0.455), smoothstep(0.25, 0.75, n));
          c += vec3(0.34, 0.12, 0.46) * smoothstep(0.42, 0.78, n) * (0.35 + 0.8 * band);
          c += vec3(0.60, 0.20, 0.46) * smoothstep(0.48, 0.82, m) * (0.2 + band);
          c += vec3(0.05, 0.17, 0.42) * smoothstep(0.50, 0.82, k) * 0.8;
          c += vec3(0.50, 0.30, 0.26) * pow(band, 3.0) * smoothstep(0.45, 0.8, n * 0.5 + m * 0.5);
          c *= 1.0 - 0.42 * smoothstep(0.50, 0.68, fb(p * 2.6 + 2.0)) * band;
          // a dusting of very fine stars
          float s = vn(d * 190.0); c += vec3(0.9, 0.85, 1.0) * smoothstep(0.93, 0.995, s) * 0.30;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    const sc = new THREE.Scene(),
      box = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat);
    sc.add(box);
    const cc = new THREE.CubeCamera(0.1, 50, rt);
    cc.update(G.renderer, sc);
    box.geometry.dispose();
    mat.dispose();
    U.uEnv.value = rt.texture;

    Sky.u = {
      uEnv: U.uEnv,
      uTint: { value: new THREE.Color(1, 1, 1) },
      uUp: { value: new V3(0, 1, 0) },
      uHaze: { value: new THREE.Color(0.5, 0.7, 1) },
      uHazeAmt: { value: 0 },
      uDip: { value: 0.6 }
    };
    const dome = (Sky.dome = new THREE.Mesh(
      new THREE.SphereGeometry(9000, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: Sky.u,
        vertexShader:
          'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform samplerCube uEnv; uniform vec3 uTint, uUp, uHaze; uniform float uHazeAmt, uDip; varying vec3 vD;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() { vec3 d = normalize(vD); vec3 c = textureCube(uEnv, d).rgb; c = pow(c, vec3(2.2)) * uTint;
          float e = dot(d, uUp);
          // height above the horizon you can actually see: on a small world it lies well below eye level
          float hz = exp(-pow(max(asin(clamp(e, -1.0, 1.0)) + uDip, 0.0) * 2.7, 1.25));
          c = mix(c, uHaze, clamp(hz * uHazeAmt, 0.0, 0.8));
          c += (h(gl_FragCoord.xy) - 0.5) / 340.0;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`
      })
    ));
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    G.scene.add(dome);
    makeStars();
    makeDiscs();
    makeStreak();
  };

  // ---------- stars ----------
  function makeStars() {
    const r = rng(77),
      pos = [],
      dat = [],
      col = [];
    const add = (n, size, var_, kind, tw, c) => {
      for (let i = 0; i < n; i++) {
        const d = GF.randDir(r).multiplyScalar(8000);
        pos.push(d.x, d.y, d.z);
        dat.push(size * (0.8 + r() * var_), kind, r() * TAU, tw ? 0.6 + r() * 2.4 : 0);
        const k = new THREE.Color(c);
        col.push(k.r, k.g, k.b);
      }
    };
    add(2600, 2.0, 0.6, 0, 0, 0xffffff);
    add(1200, 3.2, 0.7, 0, 0, 0xfff0d8);
    add(520, 4.6, 0.8, 0, 1, 0xd6e4ff);
    add(110, 9, 0.6, 1, 1, 0xffffff);
    add(70, 17, 0.7, 2, 1, 0xfff3c4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aDat', new THREE.Float32BufferAttribute(dat, 4));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
    Sky.starU = { uTime: U.uTime, uAmt: { value: 1 }, uPx: { value: 1 } };
    const p = (Sky.stars = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: Sky.starU,
        vertexShader: `attribute vec4 aDat; attribute vec3 aCol; uniform float uTime, uPx; varying vec4 vC; varying float vK;
        void main() { float w = aDat.w > 0.0 ? 0.5 + 0.5 * sin(uTime * aDat.w + aDat.z) : 0.75; vK = aDat.y; vC = vec4(aCol, aDat.w > 0.0 ? 0.18 + 0.95 * w * w : 0.75);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aDat.x * uPx * (vK > 0.5 ? 0.7 + 0.45 * w : 1.0); }`,
        fragmentShader: `uniform float uAmt; varying vec4 vC; varying float vK;
        void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p), a;
          if (vK < 0.5) a = smoothstep(1.0, 0.1, r);
          else if (vK < 1.5) a = smoothstep(0.95, 0.75, abs(p.x) + abs(p.y));
          else { float s = max(0.0, 1.0 - r); a = s * s * 0.9 + smoothstep(0.10, 0.0, abs(p.x)) * smoothstep(1.0, 0.0, abs(p.y)) + smoothstep(0.10, 0.0, abs(p.y)) * smoothstep(1.0, 0.0, abs(p.x)); }
          gl_FragColor = vec4(vC.rgb * a * vC.a * uAmt, 1.0); }`
      })
    ));
    p.frustumCulled = false;
    p.renderOrder = -9;
    G.scene.add(p);
  }

  // ---------- sun and moon ----------
  function makeDiscs() {
    Sky.discU = { uTime: U.uTime, uMoon: { value: 0 }, uFade: { value: 1 } };
    const m = (Sky.disc = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: Sky.discU,
        vertexShader:
          'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uTime, uMoon, uFade; varying vec2 vP;
        void main() { float r = length(vP), a = atan(vP.y, vP.x); vec3 c = vec3(0.0); float al = 0.0;
          if (uMoon < 0.5) {
            float ray = 0.50 + 0.055 * smoothstep(-0.2, 0.9, sin(a * 12.0 + uTime * 0.25)) ;
            float core = smoothstep(0.335, 0.325, r), rays = smoothstep(ray + 0.01, ray - 0.02, r) * smoothstep(0.36, 0.37, r);
            c = vec3(1.0, 0.80, 0.35) * core + vec3(1.0, 0.95, 0.72) * smoothstep(0.30, 0.0, r) * 0.6 * core;
            c += vec3(1.0, 0.66, 0.22) * rays * 0.85; al = max(core, rays * 0.85);
            c += vec3(1.0, 0.62, 0.32) * pow(max(0.0, 1.0 - r), 2.5) * 0.55 * (1.0 - al);
          } else {
            float core = smoothstep(0.345, 0.335, r); vec3 m = mix(vec3(0.62, 0.68, 0.92), vec3(0.96, 0.97, 1.0), smoothstep(-0.35, 0.2, vP.x * 0.6 + vP.y * 0.8));
            float cr = smoothstep(0.075, 0.065, length(vP - vec2(-0.11, 0.09))) + smoothstep(0.05, 0.042, length(vP - vec2(0.10, -0.12))) + smoothstep(0.04, 0.033, length(vP - vec2(0.13, 0.12))) + smoothstep(0.035, 0.028, length(vP - vec2(-0.09, -0.15)));
            m = mix(m, vec3(0.60, 0.66, 0.90), clamp(cr, 0.0, 1.0) * 0.7); c = m * core; al = core;
            c += vec3(0.55, 0.66, 1.0) * pow(max(0.0, 1.0 - r), 3.0) * 0.55 * (1.0 - al);
          }
          gl_FragColor = vec4(c * uFade, al * uFade); }`
      })
    ));
    m.renderOrder = -8;
    m.frustumCulled = false;
    G.scene.add(m);
  }

  // ---------- shooting stars ----------
  let streak,
    st = { t: 0, on: 0, next: 6 };
  function makeStreak() {
    streak = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uA: { value: 0 } },
        vertexShader:
          'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'uniform float uA; varying vec2 vU; void main() { float w = abs(vU.y - 0.5) * 2.0; float t = vU.x; float a = pow(t, 2.6) * smoothstep(t * 0.55 + 0.02, 0.0, w) + smoothstep(0.075, 0.0, distance(vec2(vU.x * 9.0, w * 0.55), vec2(8.72, 0.0)) * 0.22); gl_FragColor = vec4(mix(vec3(0.35, 0.6, 1.0), vec3(1.0), a) * a * uA, 1.0); }'
      })
    );
    streak.visible = false;
    streak.frustumCulled = false;
    streak.renderOrder = -7;
    G.scene.add(streak);
  }
  const _x = new V3(),
    _y = new V3(),
    _z = new V3(),
    _mm = new THREE.Matrix4();
  function updateStreak(dt, up) {
    if (!st.on) {
      st.next -= dt * (0.3 + U.uNight.value);
      if (st.next < 0) {
        st.on = 1;
        st.t = 0;
        st.next = rand(7, 20);
        const f = new V3();
        G.camera.getWorldDirection(f);
        const [a, b] = GF.tangents(up);
        st.p = f
          .multiplyScalar(0.8)
          .addScaledVector(up, rand(0.45, 0.9))
          .addScaledVector(a, rand(-0.5, 0.5))
          .addScaledVector(b, rand(-0.5, 0.5))
          .normalize()
          .multiplyScalar(5000);
        st.v = a
          .multiplyScalar(rand(-1, 1))
          .addScaledVector(b, rand(-1, 1))
          .addScaledVector(up, -0.7)
          .normalize()
          .multiplyScalar(3600);
      }
      return;
    }
    st.t += dt;
    if (st.t > 1.1) {
      st.on = 0;
      streak.visible = false;
      return;
    }
    streak.visible = true;
    streak.material.uniforms.uA.value = Math.sin(Math.min(1, st.t / 1.1) * Math.PI);
    const p = _y.copy(st.p).addScaledVector(st.v, st.t).clone();
    _x.copy(st.v).normalize();
    _z.copy(p).normalize().negate();
    _y.copy(_z).cross(_x).normalize();
    _z.copy(_x).cross(_y);
    _mm.makeBasis(_x, _y, _z);
    streak.quaternion.setFromRotationMatrix(_mm);
    streak.scale.set(950, 120, 1);
    streak.position.copy(p).add(G.camera.position);
  }

  // ---------- light through the day ----------
  // time: 0 sunrise · π/2 noon · π sunset · 2π the next sunrise. The sun and moon arc over wherever you are standing,
  // so it is never dark at midday just because you walked to the far side of a world.
  const EAST = new V3(0.86, 0.12, 0.5).normalize();
  const eAxis = EAST.clone(),
    want = new V3(),
    nAxis = new V3();
  const col = (r, g, b) => new THREE.Color(r, g, b);
  const L = {
    day: {
      sun: col(0.8, 0.76, 0.68),
      sky: col(0.36, 0.37, 0.47),
      gnd: col(0.21, 0.18, 0.28),
      rim: col(0.52, 0.42, 0.62),
      tint: col(1.42, 1.28, 1.36)
    },
    dusk: {
      sun: col(0.88, 0.52, 0.36),
      sky: col(0.38, 0.29, 0.44),
      gnd: col(0.2, 0.13, 0.24),
      rim: col(0.85, 0.42, 0.46),
      tint: col(1.75, 0.98, 1.05)
    },
    night: {
      sun: col(0.2, 0.25, 0.47),
      sky: col(0.16, 0.17, 0.37),
      gnd: col(0.075, 0.065, 0.18),
      rim: col(0.3, 0.38, 0.95),
      tint: col(0.52, 0.55, 0.85)
    }
  };
  const mixL = (out, k, a, b, t) => out.copy(a[k]).lerp(b[k], t);
  const SEASON = { spring: [1.0, 1.02, 0.98], summer: [1.05, 1.0, 0.92], fall: [1.08, 0.96, 0.88], winter: [0.93, 0.98, 1.08] };
  const haze = new THREE.Color(),
    VIOLET = new THREE.Color(0xb69cff);

  // o: { time, up, focus, dt, season, air colour, airAmt 0..1, dusk (always evening) }
  Sky.update = function (o) {
    const t = o.time,
      day = t < Math.PI,
      s = Math.sin(day ? t : t - Math.PI),
      c = Math.cos(day ? t : t - Math.PI);
    // keep the east-west line flat on the ground under the farmer, easing as they walk round
    want.copy(EAST);
    GF.flatten(want, o.up);
    if (want.lengthSq() > 0.05) {
      want.normalize();
      eAxis.lerp(want, 1 - Math.exp(-(o.dt || 0.016) * 2.5));
    }
    GF.flatten(eAxis, o.up);
    if (eAxis.lengthSq() < 1e-4) eAxis.copy(want);
    eAxis.normalize();
    nAxis.copy(o.up).cross(eAxis);
    const dir = U.uSunDir.value
      .copy(eAxis)
      .multiplyScalar(c * 0.95)
      .addScaledVector(nAxis, 0.42)
      .addScaledVector(o.up, 0.34 + s * 0.95)
      .normalize();

    // 1 = full day, 0 = full night, with a warm band in between
    let d = day ? smooth(-0.02, 0.3, s) : 0;
    let warm = day ? 1 - smooth(0.12, 0.55, s) : 0;
    const early = !day ? 1 - smooth(0, 0.22, s) : 0; // the glow just after sunset and before sunrise
    if (o.dusk) {
      d *= 0.16;
      warm *= 0.3;
    }
    const N = L.night,
      seas = SEASON[o.season] || SEASON.spring;
    const strong = day ? lerp(0.25, 1, smooth(0, 0.18, s)) : lerp(0.1, 1, smooth(0, 0.18, s));
    ['sun', 'sky', 'gnd', 'rim', 'tint'].forEach((k) => {
      const out =
        k === 'sun'
          ? U.uSunCol.value
          : k === 'sky'
            ? U.uSkyCol.value
            : k === 'gnd'
              ? U.uGndCol.value
              : k === 'rim'
                ? U.uRimCol.value
                : Sky.u.uTint.value;
      const lit = L.day[k].clone().lerp(L.dusk[k], warm);
      out
        .copy(N[k])
        .lerp(lit, d)
        .lerp(L.dusk[k], early * 0.35);
      if (k === 'sun') out.multiplyScalar(strong);
      if (k === 'sky' || k === 'tint') out.setRGB(out.r * seas[0], out.g * seas[1], out.b * seas[2]);
    });
    U.uNight.value = 1 - smooth(0.05, 0.75, d);
    Sky.daylight = d;
    Sky.starU.uAmt.value = lerp(1.15, 0.5, d);
    Sky.starU.uPx.value = G.renderer.getPixelRatio();

    // a living world has a real sky: haze near the horizon, thicker as the air returns
    haze
      .copy(o.air)
      .lerp(VIOLET, 0.35)
      .lerp(L.dusk.sun, warm * d * 0.6 + early * 0.4)
      .multiplyScalar(lerp(0.13, 0.72, d));
    Sky.u.uHaze.value.lerp(haze, 1 - Math.exp(-(o.dt || 1) * 2));
    Sky.u.uHazeAmt.value = damp(Sky.u.uHazeAmt.value, o.airAmt * lerp(0.45, 0.85, d), 2, o.dt || 1);
    Sky.u.uUp.value.copy(o.up);

    const cam = G.camera.position;
    if (o.world) Sky.u.uDip.value = Math.acos(clamp(o.world.r / Math.max(o.world.r, cam.distanceTo(o.world.pos)), 0, 1));
    Sky.dome.position.copy(cam);
    Sky.stars.position.copy(cam);
    Sky.discU.uMoon.value = day && !o.dusk ? 0 : 1;
    Sky.discU.uFade.value = smooth(0, 0.09, s);
    Sky.disc.position.copy(cam).addScaledVector(dir, 6000);
    Sky.disc.quaternion.copy(G.camera.quaternion);
    Sky.disc.scale.setScalar(day && !o.dusk ? 2100 : 1650);
    G.aimSun(o.focus, dir);
    updateStreak(o.dt || 0.016, o.up);
  };
})((window.GF = window.GF || {}));
