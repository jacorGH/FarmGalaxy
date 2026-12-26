/* Galaxy Farm: fishing. Hold to reel the bar up, let go to drop it, and keep it over the fish. */
(function (GF) {
  'use strict';
  const { clamp, rand } = GF,
    D = GF.data,
    S = GF.S,
    UI = GF.ui,
    act = GF.act,
    P = GF.player;
  const F = (GF.fishing = { on: null });
  const LIFT = 11.5,
    DROP = 7.9,
    TOP = 2.6,
    GAIN = 0.45,
    LOSS = 0.26;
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
  F.start = function (w, body) {
    const f = F.roll(w),
      half = f.bar * GF.tier('rod').bar;
    F.on = { f, w, body, half, fish: 0.5, to: 0.5, wait: 0.4, bar: 0.5, v: 0, prog: 0.36, held: false, t: 0 };
    P.use('rod');
    if (body)
      body.fish &&
        body.fish.forEach((x) => {
          x.fast = true;
        });
    const known = S.fish[f.id];
    UI.sheet({
      id: 'fish',
      stay: true,
      title: 'Something is biting!',
      icon: 'rod',
      html: `<div class="fish-game"><div class="fish-water"><div class="fish-bar" id="f-bar"></div><div class="fish-it" id="f-fish">${UI.ic('fish_' + f.id, known ? '' : 'unknown')}</div></div><div class="fish-prog"><span id="f-prog"></span></div><button class="reel" id="f-reel">Hold<br>to reel</button></div><p class="p" style="text-align:center;margin:14px 0 0">Keep the bar on the fish until the green fills up.</p>`,
      ready: wire,
      onClose: () => {
        if (F.on) end(false);
      }
    });
  };
  function wire() {
    const b = document.getElementById('f-reel'),
      on = (e) => {
        e.preventDefault();
        GF.audio.wake();
        if (F.on) F.on.held = true;
        b.classList.add('held');
      },
      off = () => {
        if (F.on) F.on.held = false;
        b.classList.remove('held');
      };
    b.addEventListener('pointerdown', on);
    ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach((n) => b.addEventListener(n, off));
  }
  window.addEventListener('keydown', (e) => {
    if (F.on && e.code === 'Space') {
      e.preventDefault();
      F.on.held = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (F.on && e.code === 'Space') F.on.held = false;
  });
  F.update = function (dt) {
    const g = F.on;
    if (!g) return;
    g.t += dt;
    g.v = clamp(g.v + (g.held ? LIFT : -DROP) * dt, -TOP, TOP);
    g.bar += g.v * dt;
    const lo = g.half,
      hi = 1 - g.half;
    if (g.bar < lo) {
      g.bar = lo;
      g.v = Math.max(0, -g.v * 0.25);
    }
    if (g.bar > hi) {
      g.bar = hi;
      g.v = 0;
    }
    g.wait -= dt;
    if (g.wait <= 0) {
      g.to = rand(0.06, 0.94);
      g.wait = g.f.rest + rand(0, g.f.restVar);
    }
    g.fish += (g.to - g.fish) * (1 - Math.exp(-g.f.speed * dt));
    const hit = Math.abs(g.fish - g.bar) < g.half;
    if (g.t > 0.5) g.prog = clamp(g.prog + (hit ? GAIN : -LOSS) * dt, 0, 1);
    if (hit && Math.floor(g.t * 9) !== g.tk) {
      g.tk = Math.floor(g.t * 9);
      GF.sfx('reel');
    }
    const bar = document.getElementById('f-bar');
    if (bar) {
      bar.style.top = (1 - g.bar - g.half) * 100 + '%';
      bar.style.height = g.half * 200 + '%';
      bar.classList.toggle('hit', hit);
      document.getElementById('f-fish').style.top = (1 - g.fish) * 100 + '%';
      document.getElementById('f-prog').style.height = g.prog * 100 + '%';
    }
    if (g.prog >= 1) end(true);
    else if (g.prog <= 0) end(false);
  };
  function end(won) {
    const g = F.on;
    if (!g) return;
    F.on = null;
    if (g.body && g.body.fish)
      g.body.fish.forEach((x) => {
        x.fast = false;
      });
    if (UI.openId() === 'fish') UI.close();
    if (won) {
      act.call('catchFish', { id: g.f.id });
      if (g.body)
        GF.gfx.burst(P.pos, P.up, 16, {
          col: 0xc4eeff,
          kind: 'drop',
          size: 0.24,
          rise0: 2,
          rise: 6,
          out: 2,
          fall: 12,
          life: 0.7
        });
      GF.sfx('splash');
    } else {
      GF.sfx('no');
      GF.toast('It got away…', 'rod');
    }
  }
  act.catchFish = function ({ id }) {
    const f = D.FISH.find((x) => x.id === id);
    if (!f) return;
    GF.add(id);
    GF.track('fished');
    const first = !S.fish[id];
    S.fish[id] = (S.fish[id] || 0) + 1;
    if (first) {
      GF.sfx('fanfare');
      UI.news({
        title: f.name,
        icon: 'fish_' + id,
        tag: 'New fish!',
        text: `Worth ${f.sell} coins.${f.at ? ' Only lives here.' : ''}`
      });
    } else {
      GF.sfx('good');
      GF.toast(`Caught a ${f.name}!`, 'fish_' + id);
    }
    GF.sync();
  };
})((window.GF = window.GF || {}));
