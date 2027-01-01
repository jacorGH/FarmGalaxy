/* Galaxy Farm: touch, mouse and keyboard.
   Left side of the screen: drag to walk. Anywhere else: drag to look. Tap to do things. Hold for the tool ring. Pinch to zoom. */
(function (GF) {
  'use strict';
  const { clamp } = GF,
    P = GF.player,
    I = P.input,
    UI = GF.ui,
    C = (GF.controls = { sens: 1 });
  const $ = (id) => document.getElementById(id);
  const pts = new Map(),
    SLOP = 9,
    HOLD = 380;
  let stick = null,
    pinch = 0,
    keys = {};
  const usable = () => !P.busy && !UI.sheetOpen() && !UI.ringOpen();

  function showStick(p) {
    const s = $('stick');
    s.hidden = false;
    s.style.left = p.x0 + 'px';
    s.style.top = p.y0 + 'px';
  }
  function moveStick(p) {
    let dx = p.x - p.x0,
      dy = p.y - p.y0;
    const d = Math.hypot(dx, dy),
      R = 50;
    if (d > R * 1.5) {
      p.x0 += dx * (1 - (R * 1.5) / d);
      p.y0 += dy * (1 - (R * 1.5) / d);
      dx = p.x - p.x0;
      dy = p.y - p.y0;
      const s = $('stick');
      s.style.left = p.x0 + 'px';
      s.style.top = p.y0 + 'px';
    }
    const k = Math.min(1, d / R),
      a = Math.atan2(dy, dx),
      v = k < 0.14 ? 0 : (k - 0.14) / 0.86;
    I.x = Math.cos(a) * v;
    I.y = Math.sin(a) * v;
    $('stick').firstElementChild.style.transform = `translate(${Math.cos(a) * k * 36}px,${Math.sin(a) * k * 36}px)`;
  }
  function endStick() {
    stick = null;
    I.x = I.y = 0;
    $('stick').hidden = true;
  }
  C.release = () => {
    pts.forEach((p) => clearTimeout(p.timer));
    pts.clear();
    endStick();
    I.looking = false;
    I.jump = false;
    $('b-jump').classList.remove('held');
    keys = {};
  };

  C.init = function () {
    const cv = $('game');
    cv.addEventListener('pointerdown', (e) => {
      GF.audio.wake();
      if (!usable()) return;
      e.preventDefault();
      try {
        cv.setPointerCapture(e.pointerId);
      } catch (err) {
        /* the pointer already left */
      }
      const p = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        x: e.clientX,
        y: e.clientY,
        t: performance.now(),
        role: null,
        mouse: e.pointerType === 'mouse'
      };
      pts.set(e.pointerId, p);
      const W = window.innerWidth,
        H = window.innerHeight;
      p.walk = !p.mouse && !stick && e.clientX < W * 0.5 && e.clientY > H * 0.42;
      if (pts.size === 2) {
        const o = [...pts.values()].find((q) => q !== p);
        if (o.role !== 'stick' && !p.walk) {
          o.role = p.role = 'pinch';
          clearTimeout(o.timer);
          pinch = Math.hypot(o.x - p.x, o.y - p.y);
          return;
        }
      }
      if (!(p.walk && e.clientY > H * 0.62))
        p.timer = setTimeout(() => {
          if (pts.get(p.id) === p && !p.role && usable() && !P.leap) {
            p.role = 'held';
            hold(p);
          }
        }, HOLD);
    });
    cv.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (!p.role && Math.hypot(p.x - p.x0, p.y - p.y0) > (p.walk ? 5 : SLOP)) {
        clearTimeout(p.timer);
        if (p.walk && !stick) {
          p.role = 'stick';
          stick = p;
          showStick(p);
        } else p.role = 'look';
      }
      if (p.role === 'stick') moveStick(p);
      else if (p.role === 'look') {
        I.looking = true;
        const k = 0.0052 * C.sens;
        P.turn(dx * k, dy * k * 0.8);
      } else if (p.role === 'pinch') {
        const l = [...pts.values()].filter((q) => q.role === 'pinch');
        if (l.length === 2) {
          const d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y);
          P.zoom = clamp(P.zoom + (pinch - d) * 0.045, 8, 32);
          pinch = d;
        }
      }
    });
    const up = (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      pts.delete(e.pointerId);
      clearTimeout(p.timer);
      if (p === stick) endStick();
      if (p.role === 'look') I.looking = [...pts.values()].some((q) => q.role === 'look');
      if (p.role === 'pinch')
        pts.forEach((q) => {
          if (q.role === 'pinch') q.role = 'look';
        });
      if (p.role === 'held') {
        if (e.type === 'pointerup') UI.ringLetGo(p.x, p.y);
        return;
      }
      if (e.type === 'pointerup' && !p.role && performance.now() - p.t < HOLD && usable()) GF.interact.tap(p.x, p.y);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener(
      'wheel',
      (e) => {
        P.zoom = clamp(P.zoom + e.deltaY * 0.014, 8, 32);
      },
      { passive: true }
    );
    // Safari zooms the page on a pinch or a double tap unless it is told not to
    ['gesturestart', 'gesturechange', 'dblclick'].forEach((n) =>
      document.addEventListener(n, (e) => e.preventDefault(), { passive: false })
    );
    document.addEventListener(
      'touchmove',
      (e) => {
        if (!e.target.closest('.body, #tray, input')) e.preventDefault();
      },
      { passive: false }
    );

    const j = $('b-jump');
    j.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      GF.audio.wake();
      if (!usable()) return;
      j.classList.add('held');
      I.jump = true;
      if (P.target && P.onGround && !P.leap) P.leapTo(P.target);
      else P.jump();
    });
    const h = $('b-hop');
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      GF.audio.wake();
      if (!usable()) return;
      I.jump = true;
      P.jump();
    });
    const off = () => {
      I.jump = false;
      j.classList.remove('held');
    };
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => {
      j.addEventListener(n, off);
      h.addEventListener(n, off);
    });
    $('b-act').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      GF.audio.wake();
      if (!usable()) return;
      C.act();
    });

    $('b-alt').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      GF.audio.wake();
      if (!usable()) return;
      GF.interact.pressAlt();
      UI.refresh();
    });

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Escape') {
        if (UI.ringOpen()) $('ring-menu').hidden = true;
        else if (UI.sheetOpen()) UI.do.close();
        else if (!P.cam.title) GF.panels.open('menu');
        return;
      }
      if (e.repeat || !usable()) return;
      keys[e.code] = true;
      GF.audio.wake();
      if (e.code === 'Space') {
        e.preventDefault();
        I.jump = true;
        P.jump();
      } else if (e.code === 'KeyF' || e.code === 'Enter') {
        if (P.leap) P.boost();
        else if (P.target) P.leapTo(P.target);
      } else if (e.code === 'KeyE') C.act();
      else if (e.code === 'KeyX') {
        GF.interact.pressAlt();
        UI.refresh();
      } else if (e.code === 'KeyQ') UI.toolRing();
      else if (e.code === 'KeyM') GF.panels.open('map');
      else if (e.code === 'KeyB') GF.panels.open('bag');
      else if (e.code === 'KeyR' && GF.S.powers.whistle) GF.sheep.whistle();
      else if (/^Digit[0-9]$/.test(e.code)) {
        const t = GF.data.TOOL_ORDER[(+e.code[5] + 9) % 10];
        if (t) UI.tool(t);
      }
      walkKeys();
    });
    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
      if (e.code === 'Space') I.jump = false;
      walkKeys();
    });
    window.addEventListener('blur', C.release);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) C.release();
    });
  };
  C.act = function () {
    const b = $('b-act');
    if (b.classList.contains('stomp') && !P.leap) P.stomp();
    else if (P.leap) P.boost();
    else GF.interact.press();
    UI.refresh();
  };
  function walkKeys() {
    if (stick) return;
    const k = (a, b) => (keys[a] || keys[b] ? 1 : 0);
    I.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    I.y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
  }
  // Hold on a sheep for its ring, anywhere else for your tools.
  function hold(p) {
    const G = GF.gfx,
      r = new THREE.Raycaster();
    r.setFromCamera(new THREE.Vector2((p.x / window.innerWidth) * 2 - 1, -(p.y / window.innerHeight) * 2 + 1), G.camera);
    const e = GF.things.pick(r.ray, P.w, P.pos, 9);
    if (e && e.type === 'sheep') UI.sheepRing(e);
    else if (e && e.type === 'build') UI.buildRing(e);
    else if (e && e.type === 'pet' && !e.stray && !GF.net.guest) UI.petRing(e);
    else UI.toolRing(p.x, p.y);
  }
})((window.GF = window.GF || {}));
