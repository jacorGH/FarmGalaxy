/* Galaxy Farm: the galaxy map. It is the real galaxy seen from far away, with the worlds blown up so you can tap them. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, damp, esc } = GF,
    D = GF.data,
    S = GF.S,
    G = GF.gfx,
    W = GF.worlds,
    UI = GF.ui,
    P = GF.player;
  const M = (GF.map = { on: false, yaw: 0.35, pitch: 0.42, zoom: 1, sel: null });
  const mid = new V3(),
    _v = new V3(),
    _u = new V3(),
    Y = new V3(0, 1, 0),
    q = new THREE.Quaternion();
  const shown = () =>
    W.list.filter((w) => w.found && w.kind !== 'inside' && (w.id !== 'ewe' || S.powers.longleap || S.visited.ewe));
  const big = (w) => (w.kind === 'world' ? (w.id === 'ewe' ? 2 : 2.1 + 6 / w.r) : 3);

  GF.panelMap = function () {
    if (!M.sel || !M.sel.found) M.sel = P.w;
    UI.sheet({
      id: 'map',
      cls: 'map',
      title: 'Galaxy map',
      icon: 'map',
      html: '<div id="map-tags"></div><div id="map-info"></div>',
      ready: (b) => {
        wire(b);
        info();
      },
      onClose: leave
    });
    document.getElementById('sheet-wrap').style.background = 'none';
    if (!M.on) {
      M.on = true;
      M.tags = null;
      M.cam = null;
      M.zoom = 1;
      best();
    }
  };
  // Seen from this side, how much room does the galaxy need? x and y are in galaxy units, middle first.
  const R = new V3(),
    Uv = new V3(),
    F = new V3();
  const axes = (yaw, pitch) => {
    F.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    R.set(Math.cos(yaw), 0, -Math.sin(yaw));
    Uv.copy(F).cross(R);
  };
  function extent(list, yaw, pitch) {
    axes(yaw, pitch);
    let a = 1e9,
      b = -1e9,
      c = 1e9,
      d = -1e9;
    list.forEach((w) => {
      const x = w.pos.dot(R),
        y = w.pos.dot(Uv),
        r = w.r * big(w);
      a = Math.min(a, x - r);
      b = Math.max(b, x + r);
      c = Math.min(c, y - r - 14);
      d = Math.max(d, y + r);
    });
    return { x: (a + b) / 2, y: (c + d) / 2, w: b - a, h: d - c };
  }
  const forFit = () => shown().filter((w) => w.id !== 'ewe');
  // The free part of the screen is between the title and the card at the bottom.
  const room = () => {
    const H = window.innerHeight,
      W0 = window.innerWidth;
    return W0 > H && H <= 520
      ? { w: W0 * 0.56, h: H * 0.66, mid: 0.58, cx: 0.33 }
      : { w: W0 * 0.94, h: H * (W0 > H ? 0.62 : 0.6), mid: W0 > H ? 0.44 : 0.445, cx: 0.5 };
  };
  // Picks the side where the worlds overlap least.
  function best() {
    const l = forFit(),
      rm = room();
    let bs = 1e9;
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 4; j++) {
        const yaw = (i / 24) * TAU,
          pitch = 0.12 + j * 0.22,
          e = extent(l, yaw, pitch);
        let s = Math.max(e.w / rm.w, e.h / rm.h),
          over = 0;
        for (let a = 0; a < l.length; a++)
          for (let b = a + 1; b < l.length; b++) {
            if (l[a].kind !== 'world' || l[b].kind !== 'world') continue;
            const dx = (l[a].pos.dot(R) - l[b].pos.dot(R)) * 0.8,
              dy = l[a].pos.dot(Uv) - l[b].pos.dot(Uv),
              d = Math.hypot(dx, dy),
              need = l[a].r * big(l[a]) + l[b].r * big(l[b]) + 12;
            if (d < need) over += (need - d) / need;
          }
        s *= 1 + over * 0.42;
        if (s < bs) {
          bs = s;
          M.yaw = yaw;
          M.pitch = pitch;
        }
      }
  }
  function leave() {
    M.on = false;
    document.getElementById('sheet-wrap').style.background = '';
    M.stop();
  }
  // The same view without the labels, slowly turning, for the ending.
  M.start = () => {
    M.cam = null;
    M.zoom = 1;
    best();
  };
  M.stop = function () {
    W.list.forEach((w) => {
      w.group.scale.setScalar(1);
      w.rim.uniforms.uW.value = w.kind === 'world' ? 0.16 : 0.1;
      if (w.airMesh) w.airMesh.material.uniforms.uR.value = w.r;
    });
    P.cam.ready = false;
  };

  M.frame = function (dt, show) {
    if (show) M.yaw += dt * 0.09;
    const c = G.camera,
      base = c.aspect > 1 ? 50 : 62;
    if (c.fov !== base) {
      c.fov = base;
      c.updateProjectionMatrix();
    }
    const list = shown(),
      rm = room();
    if (show) {
      rm.h *= 0.8;
      rm.mid = 0.33;
      rm.cx = 0.5;
    }
    const e = extent(forFit(), M.yaw, M.pitch),
      half = Math.tan((base * Math.PI) / 360),
      H = window.innerHeight;
    const per = Math.max(e.w / rm.w, e.h / rm.h) * M.zoom,
      dist = (per * H) / 2 / half + 60,
      z = clamp((0.85 - M.zoom) / 0.35, 0, 1),
      focus = _u.set(0, 0, 0).addScaledVector(R, e.x).addScaledVector(Uv, e.y);
    if (z > 0 && M.sel) {
      const s = M.sel.pos;
      focus
        .set(0, 0, 0)
        .addScaledVector(R, e.x + (s.dot(R) - e.x) * z)
        .addScaledVector(Uv, e.y + (s.dot(Uv) - e.y) * z);
    }
    focus.addScaledVector(Uv, -(0.5 - rm.mid) * H * per).addScaledVector(R, (0.5 - rm.cx) * window.innerWidth * per);
    _v.copy(F);
    mid.copy(focus);
    const want = focus.clone().addScaledVector(_v, dist);
    if (!M.cam) {
      M.cam = want.clone().addScaledVector(_v, -dist * 0.4);
      M.at = focus.clone();
    }
    const kk = 1 - Math.exp(-dt * 11);
    M.cam.lerp(want, kk);
    M.at.lerp(focus, kk);
    c.position.copy(M.cam);
    c.up.set(0, 1, 0);
    c.lookAt(M.at);
    c.updateMatrixWorld();
    const px = per;
    W.list.forEach((w) => {
      const k = big(w);
      w.group.scale.setScalar(k);
      w.rim.uniforms.uW.value = px * (w === M.sel ? 1.3 : 0.75);
      if (w.airMesh) w.airMesh.material.uniforms.uR.value = w.r * k;
    });
    GF.sky.update({
      time: 1.25,
      up: Y,
      focus: mid,
      dt,
      season: 'spring',
      air: new THREE.Color(0x8fe3ff),
      airAmt: 0,
      dusk: false
    });
    W.update(dt, P.w);
    if (W.by.ewe) W.by.ewe.group.visible = list.includes(W.by.ewe);
    G.U.uSee.value.w = 0;
    if (show) {
      G.begin();
      G.end();
      return;
    }
    G.begin();
    const here = P.w,
      hp = here.pos.clone().addScaledVector(Y, here.r * big(here) * 0.98),
      size = per * 24;
    GF.stand(Y, _v, q);
    GF.drawBean({
      pos: hp,
      q,
      suit: D.SUITS[S.suit].col,
      hat: S.hat,
      walk: 0,
      phase: 0,
      air: 0,
      scale: size,
      wave: true,
      squash: Math.sin(G.U.uTime.value * 5) * 0.12
    });
    G.end();
    tags(list, dist, px);
    return true;
  };
  function tags(list, dist, px) {
    const box = document.getElementById('map-tags');
    if (!box) return;
    if (!M.tags) {
      M.tags = new Map();
      box.innerHTML = '';
    }
    const r = box.getBoundingClientRect(),
      put = [];
    list
      .slice()
      .sort(
        (a, b) =>
          (b === M.sel) - (a === M.sel) ||
          (b === P.w) - (a === P.w) ||
          a.pos.distanceToSquared(G.camera.position) - b.pos.distanceToSquared(G.camera.position)
      )
      .forEach((w) => {
        let t = M.tags.get(w.id);
        if (!t) {
          t = document.createElement('div');
          t.className = 'map-tag';
          box.appendChild(t);
          M.tags.set(w.id, t);
        }
        const s = UI.project(w.pos);
        if (!s) {
          t.style.display = 'none';
          return;
        }
        const rad =
          (w.r * big(w)) /
          ((G.camera.position.distanceTo(w.pos) * 2 * Math.tan((G.camera.fov * Math.PI) / 360)) / window.innerHeight);
        w.scr = { x: s.x, y: s.y, r: rad, z: G.camera.position.distanceTo(w.pos) };
        const show = w.kind === 'world' || w === M.sel;
        t.style.display = show ? '' : 'none';
        if (!show) return;
        const g = w.farmable ? GF.gate(w) : null,
          h = `${esc(w.name)}<small>${w === P.w ? 'You are here' : g && g.locked ? 'Asleep' : w.farmable ? D.STAGES[w.stage].name : w.hub ? 'Shops' : ''}</small>`;
        if (t.__h !== h) {
          t.__h = h;
          t.innerHTML = h;
          t.__w = undefined;
        }
        t.classList.toggle('here', w === M.sel);
        if (t.__w === undefined) t.__w = t.offsetWidth;
        const x = clamp(s.x - r.left, t.__w / 2 + 4, r.width - t.__w / 2 - 4),
          y = s.y - r.top + rad + 2,
          hit = put.some((q) => Math.abs(q.x - x) < (q.w + t.__w) / 2 + 2 && Math.abs(q.y - y) < 27);
        t.style.opacity = hit ? 0 : 1;
        if (!hit) put.push({ x, y, w: t.__w });
        t.style.left = x.toFixed(1) + 'px';
        t.style.top = y.toFixed(1) + 'px';
      });
  }
  function wire(b) {
    if (b.__map) return;
    b.__map = true;
    const p = new Map();
    let moved = 0,
      pin = 0;
    b.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#map-info')) return;
      p.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (p.size === 1) moved = 0;
      try {
        b.setPointerCapture(e.pointerId);
      } catch (err) {
        /* the pointer already left */
      }
      if (p.size === 2) {
        const l = [...p.values()];
        pin = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y);
        moved = 99;
      }
    });
    b.addEventListener('pointermove', (e) => {
      const a = p.get(e.pointerId);
      if (!a) return;
      const dx = e.clientX - a.x,
        dy = e.clientY - a.y;
      a.x = e.clientX;
      a.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (p.size === 1) {
        if (moved > 7) {
          M.yaw -= dx * 0.007;
          M.pitch = clamp(M.pitch + dy * 0.006, -1.2, 1.3);
        }
      } else {
        const l = [...p.values()],
          d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y);
        if (pin > 0) M.zoom = clamp((M.zoom * pin) / Math.max(1, d), 0.35, 2.2);
        pin = d;
      }
    });
    const up = (e) => {
      if (!p.has(e.pointerId)) return;
      p.delete(e.pointerId);
      if (e.type === 'pointerup' && moved < 9) pick(e.clientX, e.clientY);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener(
      'wheel',
      (e) => {
        M.zoom = clamp(M.zoom * (1 + e.deltaY * 0.001), 0.35, 2.2);
      },
      { passive: true }
    );
  }
  function pick(x, y) {
    let best = null,
      bs = 1e9;
    shown().forEach((w) => {
      if (!w.scr) return;
      const d = Math.hypot(w.scr.x - x, w.scr.y - y) - w.scr.r;
      if (d > 26) return;
      const s = Math.max(0, d) * 20 + w.scr.z * 0.02;
      if (s < bs) {
        bs = s;
        best = w;
      }
    });
    if (best) {
      M.sel = best;
      GF.sfx('tick');
      info();
    }
  }

  // ---------- the card for the world you tapped ----------
  function info() {
    const w = M.sel,
      el = document.getElementById('map-info');
    if (!w || !el) return;
    const def = w.def,
      g = w.farmable ? GF.gate(w) : null,
      here = w === P.w,
      ic = UI.ic,
      bits = [];
    const d = P.pos.distanceTo(w.pos),
      can = d <= P.range();
    let line = '';
    if (w.farmable) {
      if (g.locked) line = `Asleep. Needs ${g.needs.join(' and ')}.`;
      else if (w.pending) line = `${D.STAGES[w.pending.to].name} arrives in ${GF.plural(w.pending.days, 'day')}.`;
      else line = w.stage < 5 ? `Next step: ${D.STAGES[w.stage + 1].name}.` : 'Fully restored.';
      let ripe = 0,
        dry = 0,
        wool = 0;
      w.ents.forEach((e) => {
        if (e.crop && !e.crop.dead) {
          if (e.crop.stage === 2) ripe++;
          else if (!e.crop.wet && !D.CROPS[e.crop.id].noWater) dry++;
        }
        if (e.type === 'sheep' && e.has) wool++;
      });
      if (ripe) bits.push(`${ic('bag')}${ripe} ripe`);
      if (dry) bits.push(`${ic('drop')}${dry} thirsty`);
      if (wool) bits.push(`${ic('wool_' + (def.breed || 'meadow'))}${wool} to shear`);
      if (w.raining) bits.push(`${ic('drop')}Raining`);
    } else
      line =
        def.about ||
        (w.kind === 'comet'
          ? 'Passing today only. Zib is selling things.'
          : S.gifts[w.id]
            ? 'A little moon. You have opened its present.'
            : 'A little moon. Something is waiting there.');
    const hs = !here && w.id === 'home' && S.powers.homestar && !P.leap;
    el.innerHTML = `<div style="display:flex;align-items:center;gap:8px"><b style="font:400 20px/1.1 var(--big);flex:1">${esc(w.name)}</b>${w.farmable ? `<span class="chip" style="padding-left:11px">${D.STAGES[w.stage].name} ${D.STAGES[w.stage].pct}%</span>` : ''}</div><p class="p" style="margin:5px 0 7px">${esc(line)}</p>${bits.length ? `<div class="costs" style="margin-bottom:8px">${bits.map((b) => `<span class="cost">${b}</span>`).join('')}</div>` : ''}<div class="two">${w.kind === 'world' && w.id !== 'ewe' && !w.hub ? `<button class="btn blue" data-do="open" data-a="world:${w.id}">Details</button>` : ''}${here ? '<button class="btn grey" disabled>You are here</button>' : hs ? '<button class="btn gold" data-do="flyhome">Fly home</button>' : `<button class="btn gold" data-do="pin" data-a="${w.id}">${can ? 'Point me there' : 'Too far, but point'}</button>`}</div>`;
  }
  M.refresh = () => {
    if (M.on) info();
  };
  // Turns you towards a world and keeps an arrow on it until you arrive.
  UI.do.pin = (id) => {
    const w = W.by[id];
    UI.close();
    GF.pin = w;
    P.lock = w;
    P.lockT = 0;
    if (P.leap) return;
    const v = w.pos.clone().sub(P.pos),
      high = v.clone().normalize().dot(P.dir);
    GF.flatten(v, P.dir);
    if (v.lengthSq() > 1e-4) {
      P.look.copy(v.normalize());
      P.face.copy(P.look);
    }
    P.pitch = clamp((2.1 - P.zoom * Math.tan(Math.asin(clamp(high, -1, 1)) - 0.22) - 5.4) / 9, -0.75, 0.25); // tilt until it sits in the upper half of the screen
    setTimeout(() => {
      if (GF.pin === w && !P.leap && P.w !== w)
        GF.toast(
          P.target === w
            ? P.tooFar
              ? `${w.name} is too far for one leap. Hop there by way of another world.`
              : `${w.name} is right ahead. Press LEAP!`
            : `${w.name} is behind this world. Walk towards the arrow.`,
          'map'
        );
    }, 700);
  };
  UI.do.flyhome = () => {
    UI.close();
    const h = W.by.home;
    P.leapTo(h, { to: GF.things.step(h, GF.things.house.dir, 1.2, 4.6) });
  };
  GF.on('arrive', ({ w }) => {
    if (GF.pin === w) GF.pin = null;
  });
})((window.GF = window.GF || {}));
