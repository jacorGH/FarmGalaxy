/* Galaxy Farm: starts everything, runs the clock, and draws each frame. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, damp } = GF,
    D = GF.data,
    S = GF.S,
    G = GF.gfx,
    U = G.U,
    W = GF.worlds,
    T = GF.things,
    P = GF.player,
    UI = GF.ui;
  const $ = (id) => document.getElementById(id),
    BOOT = 'galaxyFarm.booting';
  const AIR = [0, 0.03, 0.08, 0.2, 0.45, 0.55],
    air = new THREE.Color();

  // ---------- arriving somewhere ----------
  GF.arrived = function (w, from) {
    if (!GF.net.guest) T.seedWorld(w);
    const first = !S.visited[w.id] && !GF.net.guest;
    if (first) {
      S.visited[w.id] = 1;
      GF.track('visits');
      GF.sfx('fanfare');
    }
    if (w !== from) UI.arrive(w, first);
    GF.emit('arrive', { w, from });
    GF.mood();
    UI.tray();
    UI.refresh();
    if (first) GF.save();
    GF.sync();
    if (w.id === 'comet' && first) GF.toast('Zib’s Comet only passes every seventh day.', 'gift');
  };
  // Hidden worlds appear on the map when their time comes.
  GF.revealWorlds = function (quiet) {
    if (GF.net.guest) return;
    W.worlds().forEach((w) => {
      if (w.found || GF.gate(w).locked) return;
      w.found = true;
      T.seedWorld(w);
      W.seasonLook(w, GF.season().key);
      if (!quiet) {
        GF.sfx('fanfare');
        UI.news({ title: w.name, icon: 'map', tag: 'A new world has appeared!', text: w.def.about });
      }
    });
    W.list.forEach((m) => {
      if (m.kind === 'moon' && m.def.hidden) m.found = W.by[m.def.hidden].found;
    });
    if (!quiet)
      W.farmable().forEach((w) => {
        if (w.stage === 0 && !w.def.hidden && w.def.gate && !GF.gate(w).locked && !(S.woke || (S.woke = {}))[w.id]) {
          S.woke[w.id] = 1;
          if (w.id !== 'ember')
            UI.news({ title: `${w.name} is stirring`, icon: 'map', tag: 'Ready to restore', text: 'Clear it to begin.' });
        }
      });
  };
  GF.mood = function () {
    const w = P.w || W.by.home,
      id = P.cam.title ? 'title' : w.kind === 'moon' ? w.def.by || 'home' : w.kind === 'comet' ? 'market' : w.id;
    GF.audio.mood(id, GF.isNight() ? 1 : 0);
    GF.audio.wild = w.kind === 'world' && w.stage >= 4 && !w.special ? 1 : 0;
  };

  // One part tripping over something must never freeze the whole farm: the rest carries on, and that part starts afresh.
  const safe = (part, what, dt) => {
    try {
      part[what](dt);
    } catch (e) {
      oops(e);
      if (part === GF.fishing) part.on = part.back = part.show = null;
      if (part === GF.pets || part === GF.coop) part.dirty = true;
    }
  };

  // ---------- one step of time ----------
  let wasNight = null,
    late = 0;
  GF.paused = () => P.cam.title || GF.ending.on || (!GF.net.on && (UI.sheetOpen() || UI.ringOpen() || !$('cover').hidden));
  GF.tick = function (dt) {
    U.uTime.value += dt;
    if (!GF.paused()) {
      const was = S.time;
      S.time += ((dt * TAU) / D.DAY_SECONDS) * GF.clockRate(); // slower with Fast pace off, and much slower inside the coop
      if (!GF.net.guest) {
        const at = (h) => was < h && S.time >= h;
        if (at(Math.PI * 1.5)) GF.toast('It is getting late. A full sleep needs an early night.', 'sleep');
        if (at(Math.PI * 1.88)) GF.toast('Almost sunrise! Find your bed.', 'sleep');
        if (S.time >= TAU) {
          S.time = TAU - 0.001;
          if (!late && !P.leap && !GF.fishing.busy()) {
            late = 1;
            GF.fishing.stop();
            GF.nap(() => {
              late = 0;
              GF.act.sleep({ passedOut: true });
              goHome();
            });
          }
        }
      } else S.time %= TAU;
    }
    const n = GF.isNight();
    if (n !== wasNight) {
      wasNight = n;
      GF.mood();
      if (n && !P.cam.title && GF.bits.shower === S.day) GF.toast('Stardust is falling!', 'dust');
    }
    P.update(dt);
    safe(GF.sheep, 'update', dt);
    safe(GF.pets, 'update', dt);
    safe(GF.coop, 'update', dt);
    safe(GF.fishing, 'update', dt);
    if (!P.cam.title) {
      safe(GF.bits, 'update', dt);
      safe(GF.market, 'updateRun', dt);
      safe(GF.quests, 'update', dt);
    }
    GF.farm.weatherTick(dt, P.w);
    GF.ending.update(dt);
    safe(GF.net, 'update', dt);
  };
  // Outside the cottage door. `fresh` looks back at the cottage; otherwise you look out across the farm.
  const goHome = (fresh) => {
    const h = W.by.home,
      d = GF.walkDir(T.house.dir, GF.flatten(new V3(0, 0, 1).applyQuaternion(T.house.q), T.house.dir).normalize(), 3.1, h.r);
    GF.sheep.carried = null;
    const f = d.clone().sub(T.house.dir);
    GF.flatten(f, d).normalize();
    if (fresh) f.negate();
    f.applyAxisAngle(d, fresh ? 0.45 : 1.2);
    P.spawn(h, d, f);
    GF.pets.toYou();
    if (W.coverWorld() !== h) W.makeCover(h);
    GF.mood();
  };
  GF.goHome = goHome;

  // ---------- one picture ----------
  GF.draw = function (dt) {
    if (GF.map.on || GF.ending.galaxy) {
      GF.map.frame(dt, GF.ending.galaxy);
      G.updateParticles(dt);
      G.render();
      return;
    }
    P.camera(dt);
    P.findTarget(dt);
    const w = P.w,
      title = P.cam.title,
      inside = !title && w.kind === 'inside';
    w.found = w.found || inside;
    if (w.kind === 'world') air.set(w.cols.air);
    GF.sky.update({
      time: title ? 0.62 : inside ? GF.coop.sunTime() : S.time,
      up: title ? title.y : P.up,
      focus: title ? _f.copy(W.by.home.pos).addScaledVector(title.y, 12) : P.pos,
      dt,
      season: GF.seasonOn(w),
      air,
      airAmt:
        P.cam.shot && GF.ending.on
          ? 0
          : P.leap
            ? AIR[P.leap.to.kind === 'world' ? P.leap.to.stage : 0] * clamp(P.leap.k * 2 - 1, 0, 1)
            : w.kind === 'world'
              ? AIR[w.stage]
              : 0,
      dusk: !title && w.def.dusk && !P.leap,
      world: w
    });
    if (inside) GF.coop.light(dt);
    U.uSee.value.set(
      P.pos.x + P.up.x * 1.1,
      P.pos.y + P.up.y * 1.1,
      P.pos.z + P.up.z * 1.1,
      title || P.leap || P.cam.shot ? 0 : 1.9
    );
    U.uSnow.value = damp(U.uSnow.value, w.u.uSnowy.value, 2, dt);
    W.update(dt, w);
    G.begin();
    T.draw(w);
    T.glow(w, dt);
    safe(GF.sheep, 'draw');
    safe(GF.pets, 'draw');
    safe(GF.coop, 'draw');
    P.draw();
    safe(GF.net, 'draw');
    if (!title) safe(GF.fishing, 'draw');
    GF.bits.draw(w);
    GF.comet.draw(dt);
    W.draw(w, dt);
    if (!UI.sheetOpen()) safe(GF.interact, 'draw');
    G.end();
    G.updateParticles(dt);
    G.render();
  };
  const _f = new V3();

  // ---------- the title screen ----------
  GF.title = {
    show() {
      const y = T.house.dir
          .clone()
          .lerp(new V3(0, 1, 0.3), 0.4)
          .normalize(),
        [x, z] = GF.tangents(y);
      GF.spot = GF.spot || (GF.coop.inside() && GF.coop.outside()) || { w: P.w, d: P.dir.clone(), l: P.look.clone() };
      P.leap = null;
      GF.market.stopRun();
      UI.close();
      goHome();
      P.cam.title = { x: x.clone(), y, z: z.clone(), from: U.uTime.value };
      P.busy = true;
      $('hud').hidden = true;
      const e = $('title'),
        has = S.intro;
      e.hidden = false;
      e.innerHTML = `<div class="logo" role="heading" aria-level="1"><span>Galaxy</span><span>Farm</span></div><div class="title-btns"><button class="btn gold" data-do="play">${has ? 'Keep farming' : 'Play'}</button><div class="two"><button class="btn blue" data-do="titlecoop">Play together</button><button class="btn grey" data-do="titleset">Settings</button></div><div class="ver">${has ? `${GF.season().name} ${GF.dayOfSeason()}, year ${GF.year()} · ` : ''}© 2026 Jacob Cooper</div></div>`;
      GF.mood();
    },
    hide() {
      const at = GF.spot;
      GF.spot = null;
      if (at && at.w.found && !GF.net.guest) {
        P.spawn(at.w, at.d, at.l);
        if (W.coverWorld() !== at.w) W.makeCover(at.w);
      }
      P.cam.title = false;
      P.cam.ready = false;
      P.busy = false;
      $('title').hidden = true;
      $('title').innerHTML = '';
      $('hud').hidden = false;
      $('hud').classList.remove('dim');
      UI.tray();
      GF.mood();
      UI.refresh();
    }
  };
  UI.do.titlecoop = () => GF.panels.open('coop');
  UI.do.titleset = () => GF.panels.open('settings');
  UI.do.play = function () {
    GF.audio.wake();
    GF.sfx('goal');
    if (S.intro) {
      GF.title.hide();
      UI.arrive(P.w);
      if (GF.moved) {
        GF.moved = false;
        whatsNew();
      }
      GF.save();
      return;
    }
    $('title').hidden = true;
    GF.story(
      GF.INTRO,
      () => {
        S.intro = true;
        GF.title.hide();
        goHome(true);
        UI.arrive(P.w, true);
        coach();
        GF.save();
      },
      true
    );
  };
  // Two hints for a brand-new farmer: where to walk, where to look. Each goes away once you have done it.
  function coach() {
    const c = document.createElement('div');
    c.id = 'coach';
    c.innerHTML = '<div class="walk">Drag here<br>to walk</div><div class="look">Drag here<br>to look around</div>';
    document.body.appendChild(c);
    const d0 = P.dir.clone(),
      l0 = P.look.clone();
    let t = 0;
    const i = setInterval(() => {
      t++;
      const wk = c.querySelector('.walk'),
        lk = c.querySelector('.look');
      if (wk && P.dir.distanceTo(d0) * P.w.r > 2.5) wk.remove();
      if (lk && (P.input.looking || t > 80)) lk.remove();
      if (!c.children.length || t > 160) {
        clearInterval(i);
        c.remove();
      }
    }, 250);
  }
  function whatsNew() {
    UI.sheet({
      id: 'new',
      title: 'Your farm has grown up',
      icon: 'gift',
      html: `<p class="p">Everything you had is here: your coins, crops, fences, sheep and worlds. Here is what is new.</p>${[
        ['map', 'Leaping', 'Aim at a world and press LEAP. Steer to catch stardust, tap to boost.'],
        ['dust', 'Star powers', 'Trade stardust with Astra at Star Market for ten new abilities. You start with some.'],
        ['wool_luna', 'Twelve breeds of sheep', 'One on every world, with hearts, lambs and cross-breeds.'],
        [
          'gift',
          'New worlds and little moons',
          'Six more places to restore, eight moons, and somebody very large asleep at the edge of the sky.'
        ],
        ['drop', 'Water you can wade in', 'Ponds now have shores, fish, ducks and lily pads. They stay where they are, too.'],
        ['build', 'Buildings', 'Sprinklers, troughs, beehives, Star Pads and more. Use the Build tool.']
      ]
        .map(([i, t, s]) => `<div class="row">${UI.ic(i)}<div class="t"><b>${t}</b><small>${s}</small></div></div>`)
        .join('')}<button class="btn wide" data-do="close">Let’s farm!</button>`
    });
  }

  // Builds every model a little at a time while you look at the title, so nothing stutters when you land somewhere new.
  let queue = null;
  function warm() {
    if (!queue) queue = GF.models.names().reverse();
    const t = performance.now();
    while (queue.length && performance.now() - t < 4) GF.models.get(queue.pop());
  }

  // ---------- starting up ----------
  let raf = 0,
    last = 0;
  const seen = {};
  const oops = (e) => {
    const k = String(e && e.message);
    if (!seen[k]) {
      seen[k] = 1;
      console.error(e);
    }
  };
  function loop(now) {
    raf = requestAnimationFrame(loop);
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!(dt > 0)) return;
    G.pace(dt);
    try {
      let k = Math.ceil(dt / 0.034);
      const h = dt / k;
      if (!GF.map.on || GF.net.on) while (k-- > 0) GF.tick(h);
      else U.uTime.value += dt;
      GF.draw(dt);
      if (!P.cam.title) UI.hud(dt);
      if (!queue || queue.length) warm();
    } catch (e) {
      oops(e);
    }
  }
  GF.run = (on) => {
    cancelAnimationFrame(raf);
    if (on) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };

  // A page that closes in the ordinary way was not a crash, so it does not count as one.
  const started = () => {
    try {
      localStorage.removeItem(BOOT);
    } catch (e) {
      /* storage is off */
    }
  };
  window.addEventListener('pagehide', started);

  // Phones unpack a big picture only once it is on show, which would leave the buttons blank for a moment.
  // So the menu pictures and the lettering are made ready behind the loading screen, but never for longer than 4 seconds.
  function artReady() {
    const m = getComputedStyle(document.querySelector('.ic')).backgroundImage.match(/url\("?([^")]+)/);
    GF.sheet = new Image(); // kept, so it stays unpacked
    GF.sheet.src = m ? m[1] : 'art/icons.webp';
    const all = Promise.all([
      GF.sheet.decode(),
      document.fonts.load('400 20px "Lilita One"'),
      document.fonts.load('500 16px Fredoka')
    ]).catch(() => {});
    return Promise.race([all, new Promise((go) => setTimeout(go, 4000))]);
  }

  // Behind the loading screen, before anything is drawn, see how often this phone lets a page draw.
  function findBeat() {
    return new Promise((done) => {
      const gaps = [];
      let before = 0;
      requestAnimationFrame(function look(t) {
        if (before) gaps.push(t - before);
        before = t;
        if (gaps.length < 13) return requestAnimationFrame(look);
        G.setBeat(gaps.sort((a, b) => a - b)[6] / 1000);
        done();
      });
    });
  }

  function start() {
    let crashes = 0;
    try {
      crashes = +localStorage.getItem(BOOT) || 0;
      localStorage.setItem(BOOT, crashes + 1);
    } catch (e) {
      /* storage is off */
    }
    if (crashes >= 2) {
      window.__gfTrouble('The game closed twice while it was starting.');
      return;
    }
    if (!document.createElement('canvas').getContext('webgl2')) {
      window.__gfTrouble('This browser cannot draw 3D pictures. Updating your phone usually fixes that.');
      return;
    }
    G.init($('game'));
    GF.sky.init();
    W.build();
    if (!GF.settings.fine) G.setQuality(0);
    const f = GF.findSave();
    GF.rebuild(f.data);
    GF.moved = f.how === 'moved';
    const p = f.data && f.data.p,
      w = p && W.by[p.w];
    if (w && w.found) P.spawn(w, new V3(...p.d), new V3(...p.l));
    else goHome(true);
    if (GF.moved) {
      GF.quests.catchUp();
      GF.quests.checkBadges(true);
    }
    GF.applySettings();
    GF.controls.init();
    UI.dressIcons();
    GF.ready = true;
    GF.title.show();
    if (/[?&]dev=1/.test(location.search)) {
      const b = document.createElement('button');
      b.className = 'round';
      b.style.cssText = 'position:absolute;left:10px;top:46%;z-index:20;font-size:20px;color:#000';
      b.textContent = '🧪';
      b.onclick = () => GF.panels.open('dev');
      document.body.appendChild(b);
    }
    const still = /[?&]still=1/.test(location.search);
    if (still) {
      GF.tick(0.016);
      GF.draw(0.016);
    }
    window.__gfBooted = true;
    Promise.all([artReady(), still || findBeat()]).then(() => {
      if (!still) GF.run(true);
      const l = $('loading');
      l.style.opacity = 0;
      setTimeout(() => l.remove(), 650);
    });
    setTimeout(started, 6000);
    let note = '';
    try {
      note = sessionStorage.getItem('galaxyFarm.note');
      sessionStorage.removeItem('galaxyFarm.note');
    } catch (e) {
      /* not important */
    }
    if (note) GF.toast(note, 'friends');
    if (f.how === 'lost') GF.toast('Your saved farm could not be read, so it was set aside. Email me and I will help.', 'gear');
    if (
      'serviceWorker' in navigator &&
      location.protocol === 'https:' &&
      !window.Capacitor &&
      !/^(localhost|127\.)/.test(location.hostname)
    )
      navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  try {
    start();
  } catch (e) {
    console.error(e);
    window.__gfTrouble((e && e.stack) || String(e));
  }
})((window.GF = window.GF || {}));
