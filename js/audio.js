/* Galaxy Farm: every sound and all the music, made live by the phone. There are no audio files.
   Each world has its own key, speed and instrument, and the tune changes as day turns to night. */
(function (GF) {
  'use strict';
  const { TAU, clamp, rand, pick, chance, rng, hash } = GF;
  const A = (GF.audio = { ctx: null, music: 0.55, sound: 0.8, on: true });
  const LOUD = 1.9; // how strong sounds are at full volume
  const N = (semi) => 261.63 * Math.pow(2, semi / 12);
  let out,
    fx,
    mus,
    verb,
    noiseBuf,
    last = {};

  function build() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    } catch (e) {
      /* older phones */
    } // lets your own music keep playing, and respects the silent switch
    const c = (A.ctx = new C()),
      r = rng(5);
    out = c.createDynamicsCompressor();
    out.threshold.value = -14;
    out.ratio.value = 5;
    out.connect(c.destination);
    fx = c.createGain();
    mus = c.createGain();
    fx.gain.value = A.sound * LOUD;
    mus.gain.value = 0;
    fx.connect(out);
    mus.connect(out);
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    // a small soft echo for bells and pads
    const len = Math.floor(c.sampleRate * 1.7),
      ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const x = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp += (r() * 2 - 1 - lp) * 0.32;
        x[i] = lp * Math.pow(1 - i / len, 2.6);
      }
    }
    verb = c.createConvolver();
    verb.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.5;
    verb.connect(wet);
    wet.connect(out);
  }
  // Phones only allow sound after a touch, and pause it again after calls. So every touch checks.
  A.wake = function () {
    if (!A.ctx) build();
    const c = A.ctx;
    if (c && c.state !== 'running' && !document.hidden) c.resume().catch(() => {});
  };
  ['touchend', 'pointerup', 'click', 'keydown'].forEach((n) =>
    document.addEventListener(n, A.wake, { capture: true, passive: true })
  );
  document.addEventListener('visibilitychange', () => {
    const c = A.ctx;
    if (!c) return;
    if (document.hidden) c.suspend().catch(() => {});
    else c.resume().catch(() => {});
  });
  A.setSound = (v) => {
    A.sound = v;
    if (fx) fx.gain.value = v * LOUD;
  };
  A.setMusic = (v) => {
    A.music = v;
  };

  // ---------- building blocks ----------
  function tone(o) {
    const c = A.ctx,
      t = o.t === undefined ? c.currentTime + (o.at || 0) : o.t,
      d = o.d || 0.2,
      g = c.createGain(),
      s = c.createOscillator();
    s.type = o.type || 'sine';
    s.frequency.setValueAtTime(o.f, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || d));
    if (o.vib) {
      const l = c.createOscillator(),
        lg = c.createGain();
      l.frequency.value = o.vib;
      lg.gain.value = o.vibBy || o.f * 0.03;
      l.connect(lg);
      lg.connect(s.frequency);
      l.start(t);
      l.stop(t + d + 0.1);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v || 0.2, t + (o.a || 0.004));
    if (o.hold) g.gain.setValueAtTime(o.v || 0.2, t + (o.a || 0.004) + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (o.a || 0.004) + (o.hold || 0) + d);
    let n = s;
    if (o.lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      s.connect(f);
      n = f;
    }
    n.connect(g);
    g.connect(o.bus || fx);
    if (o.wet) {
      const w = c.createGain();
      w.gain.value = o.wet;
      g.connect(w);
      w.connect(verb);
    }
    s.start(t);
    s.stop(t + (o.a || 0.004) + (o.hold || 0) + d + 0.05);
  }
  function hiss(o) {
    const c = A.ctx,
      t = o.t === undefined ? c.currentTime + (o.at || 0) : o.t,
      d = o.d || 0.2,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    f.type = o.type || 'bandpass';
    f.Q.value = o.q || 0.9;
    f.frequency.setValueAtTime(o.f, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v || 0.2, t + (o.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + (o.a || 0.004) + d);
    s.connect(f);
    f.connect(g);
    g.connect(o.bus || fx);
    if (o.wet) {
      const w = c.createGain();
      w.gain.value = o.wet;
      g.connect(w);
      w.connect(verb);
    }
    s.start(t, Math.random() * 0.8);
    s.stop(t + d + 0.06);
  }
  const bell = (semi, at, v, d, bus, t) => {
    const f = N(semi);
    tone({ f, at, t, d: d || 0.9, v: v || 0.12, wet: 0.5, bus });
    tone({ f: f * 2.76, at, t, d: (d || 0.9) * 0.35, v: (v || 0.12) * 0.22, bus });
  };
  const run = (l, gap, v, d) => l.forEach((s, i) => bell(s, i * gap, v, d));
  const PENTA = [0, 2, 4, 7, 9];

  // ---------- sound effects ----------
  // p: pitch, 1 is normal · s: step, for things that climb · k: loudness
  const FX = {
    jump: (p, s, k) => tone({ f: 290, to: 620, d: 0.16, type: 'triangle', v: 0.2 * k }),
    jump2: (p, s, k) => {
      tone({ f: 460, to: 1050, d: 0.18, type: 'triangle', v: 0.18 * k });
      bell(24, 0.05, 0.05 * k, 0.4);
    },
    land: (p, s, k) => {
      hiss({ f: 340, d: 0.08, type: 'lowpass', v: 0.3 * k });
      tone({ f: 130, to: 74, d: 0.08, v: 0.16 * k });
    },
    whoosh: (p, s, k) => hiss({ f: 420, to: 1700, d: 0.34, a: 0.05, v: 0.22 * k }),
    stomp: (p, s, k) => {
      tone({ f: 115, to: 36, d: 0.36, v: 0.36 * k });
      hiss({ f: 1000, to: 110, d: 0.32, type: 'lowpass', v: 0.32 * k });
    },
    leap: (p, s, k) => {
      tone({ f: 200, to: 900, d: 0.55, type: 'triangle', v: 0.18 * k });
      hiss({ f: 300, to: 2700, d: 0.75, a: 0.06, v: 0.16 * k, wet: 0.4 });
      [12, 16, 19, 24].forEach((n, i) => bell(n, 0.06 + i * 0.06, 0.07 * k, 0.7));
    },
    boost: (p, s, k) => {
      hiss({ f: 900, to: 3800, d: 0.32, v: 0.2 * k });
      tone({ f: 480, to: 1300, d: 0.24, type: 'triangle', v: 0.13 * k });
    },
    bit: (p, s, k) => {
      const n = 19 + PENTA[s % 5] + 12 * Math.floor(s / 5);
      tone({ f: N(n), d: 0.34, v: 0.11 * k, wet: 0.35 });
      tone({ f: N(n + 12), d: 0.18, v: 0.05 * k, at: 0.03 });
    },
    tick: (p, s, k) => tone({ f: 1150, to: 900, d: 0.035, type: 'triangle', v: 0.09 * k }),
    open: (p, s, k) => tone({ f: 400, to: 640, d: 0.08, type: 'triangle', v: 0.12 * k }),
    close: (p, s, k) => tone({ f: 620, to: 390, d: 0.08, type: 'triangle', v: 0.1 * k }),
    no: (p, s, k) => {
      tone({ f: 230, to: 200, d: 0.09, type: 'square', lp: 900, v: 0.1 * k });
      tone({ f: 185, to: 155, d: 0.14, type: 'square', lp: 800, v: 0.1 * k, at: 0.1 });
    },
    good: (p, s, k) => run([12, 19], 0.08, 0.12 * k, 0.6),
    goal: (p, s, k) => {
      run([7, 12, 16, 19, 24], 0.075, 0.12 * k, 0.8);
      hiss({ f: 6000, d: 0.5, v: 0.02 * k, at: 0.25, wet: 1 });
    },
    fanfare: (p, s, k) => {
      [
        [12, 0],
        [12, 0.13],
        [12, 0.26],
        [16, 0.39],
        [19, 0.58],
        [24, 0.78]
      ].forEach(([n, t]) => {
        tone({ f: N(n), at: t, d: 0.3, type: 'triangle', v: 0.15 * k, wet: 0.3 });
      });
      [12, 16, 19].forEach((n) => tone({ f: N(n), at: 0.78, d: 0.8, v: 0.06 * k, wet: 0.5 }));
    },
    stage: (p, s, k) => {
      [0, 4, 7, 12, 16, 19, 24, 28].forEach((n, i) => bell(n, i * 0.09, 0.12 * k, 1.4));
      [0, 7, 16].forEach((n) => tone({ f: N(n), at: 0.5, a: 0.3, d: 1.8, v: 0.05 * k, type: 'triangle', lp: 1400, wet: 0.6 }));
      hiss({ f: 400, to: 5000, d: 1.4, a: 0.3, v: 0.05 * k, wet: 0.7 });
    },
    morning: (p, s, k) => run([7, 12, 16, 14, 19], 0.17, 0.1 * k, 1.1),
    dig: (p, s, k) => {
      hiss({ f: 620, to: 300, d: 0.13, type: 'lowpass', v: 0.5 * k });
      tone({ f: 145, to: 85, d: 0.1, v: 0.2 * k });
      hiss({ f: 1500, d: 0.05, v: 0.08 * k, at: 0.07 });
    },
    plant: (p, s, k) => {
      tone({ f: 520, to: 280, d: 0.07, v: 0.16 * k });
      hiss({ f: 900, d: 0.07, type: 'lowpass', v: 0.18 * k, at: 0.03 });
    },
    water: (p, s, k) => {
      hiss({ f: 2600, to: 1600, d: 0.36, a: 0.03, v: 0.13 * k });
      for (let i = 0; i < 4; i++)
        tone({ f: rand(900, 1700), to: rand(1500, 2300), d: 0.05, v: 0.05 * k, at: 0.05 + i * 0.075 });
    },
    harvest: (p, s, k) => {
      tone({ f: 400, to: 920, d: 0.09, type: 'triangle', v: 0.2 * k });
      bell(24, 0.06, 0.09 * k, 0.5);
      bell(28, 0.12, 0.07 * k, 0.5);
    },
    pop: (p, s, k) => tone({ f: 360, to: 800, d: 0.075, v: 0.2 * k }),
    thud: (p, s, k) => {
      tone({ f: 140, to: 78, d: 0.12, v: 0.3 * k });
      hiss({ f: 420, d: 0.07, type: 'lowpass', v: 0.2 * k });
    },
    chop: (p, s, k) => {
      hiss({ f: 1300, d: 0.045, v: 0.4 * k });
      tone({ f: 270, to: 150, d: 0.08, type: 'square', lp: 1300, v: 0.16 * k });
    },
    clink: (p, s, k) => {
      tone({ f: rand(1750, 2050), d: 0.13, type: 'triangle', v: 0.1 * k });
      tone({ f: 2850, d: 0.07, v: 0.05 * k });
      hiss({ f: 2600, d: 0.03, v: 0.25 * k });
    },
    fall: (p, s, k) => {
      hiss({ f: 1100, to: 220, d: 0.5, type: 'lowpass', v: 0.32 * k });
      tone({ f: 175, to: 55, d: 0.35, v: 0.28 * k, at: 0.1 });
    },
    break: (p, s, k) => {
      hiss({ f: 1700, to: 380, d: 0.26, v: 0.42 * k });
      tone({ f: 1500, d: 0.08, type: 'triangle', v: 0.07 * k });
      tone({ f: 2100, d: 0.1, type: 'triangle', v: 0.05 * k, at: 0.05 });
    },
    build: (p, s, k) =>
      [0, 0.1].forEach((at) => {
        hiss({ f: 950, d: 0.05, v: 0.3 * k, at });
        tone({ f: 330, to: 215, d: 0.06, type: 'triangle', v: 0.22 * k, at });
      }),
    splash: (p, s, k) => {
      hiss({ f: 1900, to: 480, d: 0.34, v: 0.32 * k });
      for (let i = 0; i < 3; i++) tone({ f: rand(500, 900), to: rand(1100, 1600), d: 0.06, v: 0.07 * k, at: 0.08 + i * 0.07 });
    },
    paddle: (p, s, k) => hiss({ f: 950, to: 480, d: 0.13, v: 0.1 * k }),
    shear: (p, s, k) =>
      [0, 0.12, 0.24].forEach((at) => {
        hiss({ f: 5200, d: 0.035, type: 'highpass', v: 0.2 * k, at });
        tone({ f: 2500, to: 3300, d: 0.03, type: 'triangle', v: 0.05 * k, at });
      }),
    brush: (p, s, k) => [0, 0.17].forEach((at) => hiss({ f: 2300, to: 3700, d: 0.13, a: 0.03, v: 0.13 * k, at })),
    munch: (p, s, k) => [0, 0.12, 0.25].forEach((at) => hiss({ f: 1150, d: 0.05, q: 2, v: 0.28 * k, at })),
    whistle: (p, s, k) => {
      tone({ f: 1450, to: 2100, d: 0.15, hold: 0.02, v: 0.13 * k, wet: 0.4, vib: 22, vibBy: 30 });
      tone({ f: 2150, to: 1650, d: 0.24, v: 0.13 * k, at: 0.21, wet: 0.4, vib: 22, vibBy: 35 });
    },
    cluck: (p, s, k) =>
      [0, 0.13].forEach((at, i) =>
        tone({
          f: (i ? 620 : 470) * p,
          to: (i ? 400 : 380) * p,
          d: i ? 0.13 : 0.07,
          type: 'triangle',
          v: 0.16 * k,
          at,
          lp: 2400
        })
      ),
    peep: (p, s, k) => [0, 0.11].forEach((at) => tone({ f: 1900 * p, to: 2700 * p, d: 0.07, v: 0.07 * k, at })),
    quack: (p, s, k) =>
      [0, 0.16].forEach((at) => tone({ f: 330 * p, to: 230 * p, d: 0.12, type: 'sawtooth', v: 0.1 * k, at, lp: 1300 })),
    hoot: (p, s, k) =>
      [0, 0.26].forEach((at, i) => tone({ f: 430 * p, to: 370 * p, d: i ? 0.34 : 0.14, v: 0.15 * k, at, wet: 0.4 })),
    sniff: (p, s, k) => [0, 0.1, 0.2].forEach((at) => hiss({ f: 2600 * p, d: 0.045, q: 2, v: 0.12 * k, at })),
    hatch: (p, s, k) => {
      [0, 0.07, 0.18].forEach((at) => hiss({ f: 3200, d: 0.04, v: 0.3 * k, at }));
      run([12, 16, 19, 24], 0.07, 0.1 * k, 0.6);
    },
    door: (p, s, k) => {
      tone({ f: 210, to: 330, d: 0.16, type: 'triangle', v: 0.16 * k });
      hiss({ f: 500, d: 0.12, type: 'lowpass', v: 0.14 * k, at: 0.12 });
    },
    // everything winding down as you step inside
    slow: (p, s, k) =>
      [24, 19, 16, 12, 7].forEach((n, i) =>
        tone({
          f: 262 * Math.pow(2, n / 12),
          to: 250 * Math.pow(2, n / 12),
          d: 0.35 + i * 0.16,
          v: 0.07 * k,
          at: i * (0.07 + i * 0.045),
          wet: 0.8
        })
      ),
    boing: (p, s, k) => tone({ f: 170, to: 560, d: 0.3, type: 'triangle', v: 0.24 * k, vib: 19, vibBy: 32 }),
    baa: (p, s, k) => {
      const c = A.ctx,
        t = c.currentTime,
        d = 0.42 / Math.sqrt(p),
        g = c.createGain(),
        src = c.createOscillator(),
        trem = c.createOscillator(),
        tg = c.createGain(),
        pg = c.createGain(),
        am = c.createGain();
      src.type = 'sawtooth';
      src.frequency.setValueAtTime(235 * p, t);
      src.frequency.linearRampToValueAtTime(262 * p, t + d * 0.3);
      src.frequency.linearRampToValueAtTime(205 * p, t + d);
      trem.frequency.value = 11.5;
      tg.gain.value = 0.42;
      trem.connect(tg);
      am.gain.value = 0.58;
      tg.connect(am.gain);
      pg.gain.value = 9 * p;
      trem.connect(pg);
      pg.connect(src.frequency);
      [
        [760, 5, 1],
        [1250, 7, 0.6],
        [2600, 6, 0.22]
      ].forEach(([f, q, v]) => {
        const b = c.createBiquadFilter(),
          bg = c.createGain();
        b.type = 'bandpass';
        b.frequency.value = f * Math.pow(p, 0.6);
        b.Q.value = q;
        bg.gain.value = v;
        src.connect(b);
        b.connect(bg);
        bg.connect(am);
      });
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.34 * k, t + 0.05);
      g.gain.setValueAtTime(0.34 * k, t + d * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      am.connect(g);
      g.connect(fx);
      src.start(t);
      trem.start(t);
      src.stop(t + d + 0.03);
      trem.stop(t + d + 0.03);
    },
    woof: (p, s, k) => {
      const c = A.ctx,
        t = c.currentTime,
        d = 0.17 / Math.sqrt(p),
        g = c.createGain(),
        src = c.createOscillator();
      src.type = 'sawtooth';
      src.frequency.setValueAtTime(190 * p, t);
      src.frequency.exponentialRampToValueAtTime(400 * p, t + d * 0.22);
      src.frequency.exponentialRampToValueAtTime(150 * p, t + d);
      [
        [560, 2.2, 1],
        [1150, 4, 0.75],
        [2300, 5, 0.2]
      ].forEach(([f, q, v]) => {
        const b = c.createBiquadFilter(),
          bg = c.createGain();
        b.type = 'bandpass';
        b.Q.value = q;
        b.frequency.setValueAtTime(f * 0.7 * Math.pow(p, 0.6), t);
        b.frequency.linearRampToValueAtTime(f * 1.1 * Math.pow(p, 0.6), t + d * 0.25);
        b.frequency.linearRampToValueAtTime(f * 0.65 * Math.pow(p, 0.6), t + d);
        bg.gain.value = v;
        src.connect(b);
        b.connect(bg);
        bg.connect(g);
      });
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.27 * k, t + 0.012);
      g.gain.setValueAtTime(0.27 * k, t + d * 0.42);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      g.connect(fx);
      src.start(t);
      src.stop(t + d + 0.03);
      hiss({ f: 900 * p, to: 420 * p, d: 0.07, a: 0.004, v: 0.07 * k });
    },
    BAA: (p, s, k) => {
      [0.34, 0.51].forEach((q, i) => {
        const c = A.ctx,
          t = c.currentTime + i * 0.03,
          d = 2.4,
          o = c.createOscillator(),
          f = c.createBiquadFilter(),
          g = c.createGain(),
          l = c.createOscillator(),
          lg = c.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(235 * q, t);
        o.frequency.linearRampToValueAtTime(190 * q, t + d);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(300, t);
        f.frequency.linearRampToValueAtTime(950, t + 0.6);
        f.frequency.linearRampToValueAtTime(260, t + d);
        l.frequency.value = 7;
        lg.gain.value = 0.08 * k;
        l.connect(lg);
        lg.connect(g.gain);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.17 * k, t + 0.3);
        g.gain.setValueAtTime(0.17 * k, t + d * 0.6);
        g.gain.linearRampToValueAtTime(0.0001, t + d);
        o.connect(f);
        f.connect(g);
        g.connect(fx);
        g.connect(verb);
        o.start(t);
        l.start(t);
        o.stop(t + d + 0.05);
        l.stop(t + d);
      });
    },
    rumble: (p, s, k) => hiss({ f: 130, to: 60, d: 2.2, a: 0.5, type: 'lowpass', v: 0.9 * k }),
    tinkle: (p, s, k) => {
      bell(31, 0, 0.05 * k, 0.7);
      bell(36, 0.07, 0.04 * k, 0.7);
    },
    whiff: (p, s, k) => hiss({ f: 1100, to: 2100, d: 0.1, v: 0.07 * k }),
    coin: (p, s, k) => {
      tone({ f: N(23), d: 0.07, type: 'square', lp: 4000, v: 0.06 * k });
      tone({ f: N(28), d: 0.3, type: 'square', lp: 4000, v: 0.06 * k, at: 0.07 });
    },
    buy: (p, s, k) => {
      FX.coin(p, s, k);
      bell(19, 0.16, 0.09 * k, 0.6);
      bell(24, 0.24, 0.09 * k, 0.7);
    },
    talk: (p, s, k) => {
      for (let i = 0; i < 5; i++) {
        const f = 330 * p * rand(0.86, 1.2);
        tone({
          f,
          to: f * rand(0.88, 1.14),
          d: 0.055,
          type: 'triangle',
          v: 0.13 * k,
          at: i * 0.078 + rand(0, 0.015),
          lp: 2400
        });
      }
    },
    plop: (p, s, k) => {
      tone({ f: 640, to: 190, d: 0.12, v: 0.2 * k });
      hiss({ f: 1500, to: 600, d: 0.14, v: 0.12 * k, at: 0.02 });
    },
    plip: (p, s, k) => tone({ f: 760, to: 1250, d: 0.06, v: 0.12 * k }),
    bite: (p, s, k) => {
      tone({ f: 330, to: 85, d: 0.17, v: 0.216 * k });
      hiss({ f: 1300, to: 420, d: 0.24, v: 0.173 * k });
      bell(24, 0.05, 0.14 * k, 0.5);
      bell(31, 0.13, 0.14 * k, 0.7);
    },
    reel: (p, s, k) => {
      for (let i = 0; i < 5; i++) tone({ f: 1350 + i * 90, d: 0.016, type: 'square', lp: 3200, v: 0.07 * k, at: i * 0.035 });
    }
  };
  GF.sfx = function (name, o) {
    const c = A.ctx,
      f = FX[name];
    if (!f || !c || c.state !== 'running' || A.sound <= 0) return;
    const now = c.currentTime;
    if (last[name] && now - last[name] < 0.045) return;
    last[name] = now;
    o = o || {};
    try {
      f(o.pitch || 1, o.step || 0, 1 - (o.far || 0));
    } catch (e) {
      /* a sound is never worth stopping the game for */
    }
  };
  A.names = Object.keys(FX);

  // ---------- music ----------
  const MAJ = [0, 2, 4, 5, 7, 9, 11],
    DOR = [0, 2, 3, 5, 7, 9, 10],
    LYD = [0, 2, 4, 6, 7, 9, 11],
    MIX = [0, 2, 4, 5, 7, 9, 10];
  // key: how far from C · bpm · scale · lead instrument · chords, as steps of the scale
  const MOOD = {
    title: { key: 0, bpm: 78, sc: LYD, lead: 'bell', ch: [0, 3, 5, 4, 0, 1, 3, 4] },
    home: { key: 0, bpm: 88, sc: MAJ, lead: 'pluck', ch: [0, 5, 3, 4, 0, 2, 3, 4] },
    market: { key: 5, bpm: 104, sc: MAJ, lead: 'flute', ch: [0, 4, 5, 3, 0, 4, 1, 4], beat: true },
    ember: { key: -3, bpm: 92, sc: DOR, lead: 'pluck', ch: [0, 3, 6, 0, 0, 5, 3, 4] },
    red: { key: 2, bpm: 82, sc: MIX, lead: 'pluck', ch: [0, 6, 3, 0, 0, 6, 4, 3] },
    blue: { key: 4, bpm: 76, sc: LYD, lead: 'bell', ch: [0, 1, 0, 4, 5, 1, 3, 0] },
    aqua: { key: 7, bpm: 80, sc: MAJ, lead: 'flute', ch: [0, 2, 3, 4, 5, 2, 3, 3] },
    moon: { key: -2, bpm: 66, sc: LYD, lead: 'glass', ch: [0, 1, 4, 0, 5, 1, 3, 4] },
    verdant: { key: 3, bpm: 96, sc: MAJ, lead: 'pluck', ch: [0, 3, 0, 4, 5, 3, 1, 4], beat: true },
    frost: { key: 6, bpm: 68, sc: MAJ, lead: 'glass', ch: [5, 3, 0, 4, 5, 3, 1, 2] },
    mire: { key: -4, bpm: 84, sc: DOR, lead: 'glass', ch: [0, 3, 0, 6, 5, 6, 3, 0] },
    honey: { key: 5, bpm: 92, sc: MAJ, lead: 'pluck', ch: [0, 3, 1, 4, 5, 3, 4, 0] },
    sugar: { key: 8, bpm: 112, sc: MAJ, lead: 'bell', ch: [0, 5, 1, 4, 0, 5, 3, 4], beat: true },
    night: { key: 1, bpm: 72, sc: DOR, lead: 'bell', ch: [0, 5, 3, 6, 0, 5, 1, 4] },
    coop: { key: 5, bpm: 52, sc: MAJ, lead: 'glass', ch: [0, 3, 0, 4, 5, 3, 1, 4] },
    ewe: { key: 0, bpm: 60, sc: LYD, lead: 'glass', ch: [0, 1, 5, 3, 0, 1, 3, 0] },
    finale: { key: 0, bpm: 84, sc: MAJ, lead: 'flute', ch: [0, 4, 5, 3, 0, 4, 3, 4], beat: true }
  };
  const RHY = [
    [1, 0, 0, 1, 0, 0, 1, 0],
    [1, 0, 1, 0, 1, 1, 0, 0],
    [1, 0, 0, 0, 1, 0, 1, 0],
    [0, 1, 1, 0, 1, 0, 0, 0],
    [1, 1, 0, 1, 0, 0, 1, 0],
    [1, 0, 0, 0, 0, 0, 0, 0]
  ];
  const M = { id: 'title', night: 0, step: 0, next: 0, sec: 0, motif: null, r: rng(7), vol: 0 };
  A.mood = function (id, night) {
    M.want = MOOD[id] ? id : 'home';
    M.night = night || 0;
  };
  const deg = (m, d) => {
    const n = m.sc.length,
      o = Math.floor(d / n);
    return m.sc[((d % n) + n) % n] + 12 * o + m.key;
  };
  // A tune: a two-bar idea, said again a little differently, then an ending.
  function motif() {
    const r = M.r,
      a = [];
    let p = pick([0, 2, 4, 2], r());
    for (let b = 0; b < 2; b++) {
      const h = RHY[Math.floor(r() * 5)],
        bar = [];
      for (let i = 0; i < 8; i++) {
        if (h[i]) {
          p = clamp(p + pick([-2, -1, -1, 0, 1, 1, 2, 3], r()), -2, 8);
          bar.push(p);
        } else bar.push(null);
      }
      a.push(bar);
    }
    return a;
  }
  function lead(kind, semi, t, len, v) {
    const f = N(semi + 12);
    if (kind === 'pluck') {
      tone({ f, t, d: 0.55, type: 'triangle', v, lp: 2600, bus: mus, wet: 0.35 });
      tone({ f: f * 2, t, d: 0.2, v: v * 0.25, bus: mus });
    } else if (kind === 'flute')
      tone({
        f,
        t,
        a: 0.05,
        hold: len * 0.6,
        d: 0.22,
        type: 'triangle',
        lp: 1500,
        v: v * 0.95,
        vib: 5.2,
        vibBy: f * 0.007,
        bus: mus,
        wet: 0.4
      });
    else if (kind === 'glass') {
      tone({ f, t, a: 0.02, d: 1.5, v: v * 0.8, bus: mus, wet: 0.8 });
      tone({ f: f * 3, t, d: 0.5, v: v * 0.1, bus: mus, wet: 0.5 });
    } else {
      tone({ f, t, d: 1.1, v: v * 0.9, bus: mus, wet: 0.6 });
      tone({ f: f * 2.76, t, d: 0.3, v: v * 0.16, bus: mus });
    }
  }
  function play(t) {
    const m = MOOD[M.id],
      s = M.step % 8,
      bar = Math.floor(M.step / 8) % 8,
      beat = 60 / m.bpm,
      root = m.ch[bar],
      nt = M.night,
      swing = s % 2 ? beat * 0.055 : 0;
    t += swing;
    if (M.step % 64 === 0) {
      M.sec++;
      M.motif = motif();
      M.rest = M.sec % 3 === 0;
    }
    if (s === 0) {
      // a soft chord under each bar
      [0, 2, 4, nt > 0.5 ? 6 : 8].forEach((d, i) =>
        tone({
          f: N(deg(m, root + d) - (i === 3 ? 0 : 12)),
          t,
          a: beat * 0.7,
          hold: beat * 1.6,
          d: beat * 1.9,
          type: 'triangle',
          lp: nt > 0.5 ? 620 : 950,
          v: 0.03,
          bus: mus,
          wet: 0.5
        })
      );
    }
    if (s === 0 || (s === 5 && !nt) || (s === 4 && nt > 0.5))
      tone({ f: N(deg(m, root) - 24), t, a: 0.012, d: beat * 1.25, type: 'triangle', lp: 420, v: 0.16, bus: mus });
    if (!nt && !M.rest && s % 2 === 1 && (m.beat || M.sec % 2 === 0))
      tone({
        f: N(deg(m, root + pick([2, 4, 7], M.r()))),
        t,
        d: 0.22,
        type: 'triangle',
        lp: 1500,
        v: 0.032,
        bus: mus,
        wet: 0.2
      });
    if (m.beat && nt < 0.5) {
      hiss({ f: 7000, type: 'highpass', t, d: 0.035, v: s % 2 ? 0.016 : 0.028, bus: mus });
      if (s === 0 || s === 4) tone({ f: 105, to: 46, t, d: 0.12, v: 0.17, bus: mus });
    }
    if (!M.rest) {
      const pt =
          bar % 4 === 2
            ? M.motif[0]
            : bar % 4 === 3
              ? [M.motif[1][0], null, null, bar > 4 ? 0 : 4, null, null, null, null]
              : M.motif[bar % 2],
        x = pt[s];
      if (x !== null && x !== undefined && !(nt > 0.5 && s % 2 && M.r() < 0.6)) {
        let d = root + x;
        if (s === 0) {
          const cs = [0, 2, 4, 7].map((q) => root + q);
          d = cs.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a));
        }
        lead(
          nt > 0.5 && m.lead === 'pluck' ? 'glass' : m.lead,
          deg(m, d),
          t,
          beat * 0.5,
          (0.085 + (s === 0 ? 0.015 : 0)) * (nt > 0.5 ? 0.75 : 1)
        );
      }
    } else if (s === 0 && M.r() < 0.6)
      bell(deg(m, root + pick([4, 7, 9], M.r())) + 12, 0, 0.03, 1.8, mus, t + beat * pick([0, 1, 1.5], M.r()));
  }
  // Birds by day, crickets after dark, on worlds with air.
  let amb = 0;
  A.wild = 0;
  function ambience(t) {
    if (t < amb || A.wild < 0.3) return;
    if (M.night > 0.5) {
      amb = t + rand(1.4, 4);
      for (let i = 0; i < 3; i++) tone({ f: 4300, t: t + i * 0.055, d: 0.03, v: 0.01, bus: mus });
      return;
    }
    amb = t + rand(3, 9);
    const f = rand(2100, 3300),
      n = 2 + Math.floor(rand(0, 4));
    for (let i = 0; i < n; i++)
      tone({
        f: f * rand(0.9, 1.15),
        to: f * rand(1.05, 1.4),
        t: t + i * rand(0.09, 0.14),
        d: 0.06,
        v: 0.013,
        bus: mus,
        wet: 0.6
      });
  }
  setInterval(function () {
    const c = A.ctx;
    if (!c || c.state !== 'running') return;
    const now = c.currentTime,
      on = A.music > 0.01,
      change = M.want && M.want !== M.id;
    M.vol += ((on && !change ? A.music : 0) - M.vol) * 0.16;
    mus.gain.setTargetAtTime(M.vol * 2.4, now, 0.08);
    if (change && M.vol < 0.03) {
      M.id = M.want;
      M.step = 0;
      M.sec = 0;
      M.next = now + 0.15;
      M.r = rng(hash(M.id) + Math.floor(rand(0, 9999)));
    }
    if (!on) {
      M.next = 0;
      return;
    }
    if (M.next < now) M.next = now + 0.06;
    while (M.next < now + 0.42) {
      play(M.next);
      M.next += 30 / MOOD[M.id].bpm;
      M.step++;
    }
    ambience(now);
  }, 110);
})((window.GF = window.GF || {}));
