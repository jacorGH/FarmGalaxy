/* Galaxy Farm: trees, rocks, plants and crops. Leaves are painted in greys where the season or world tints them. */
(function (GF) {
  'use strict';
  const S = GF.shapes,
    { TAU, lerp, rng } = GF,
    model = GF.model,
    mix = S.mix;
  const BARK = 0x7a5136,
    BARK2 = 0x9c6c46;

  // ---------- trees ----------
  const trunk = (m, r, h, c, c2, lean) => {
    m.add(
      S.tube(
        [
          [0, -0.25, 0],
          [(lean || 0) * 0.3, h * 0.45, 0],
          [lean || 0, h, 0]
        ],
        r * 1.25,
        r * 0.72,
        8
      ),
      { c: c || BARK, c2: c2 || BARK2, jit: 0.05 }
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.5;
      m.add(S.cone(r * 0.55, r * 2.4, 5), {
        p: [Math.cos(a) * r * 1.0, 0.0, Math.sin(a) * r * 1.0],
        r: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7],
        c: c || BARK
      });
    }
  };
  // a leafy tree made of three soft puffs
  function leafy(o) {
    return (m) => {
      trunk(m, 0.2, 1.7, o.bark, o.bark2, 0.06);
      const l = { c: o.lo, c2: o.hi, crease: o.crease, tint: o.tint ? 1 : 0, sway: (y) => Math.max(0, y - 1) * 0.5, jit: 0.03 };
      m.add(S.puff(1.18, 16, 0.2, 5, o.seed || 3, 0.9), Object.assign({ p: [0.05, 2.35, 0] }, l));
      m.add(S.puff(0.74, 10, 0.2, 3, 5, 0.9), Object.assign({ p: [-0.74, 1.92, 0.35], r: [0, 1, 0] }, l));
      m.add(S.puff(0.68, 10, 0.2, 3, 9, 0.9), Object.assign({ p: [0.78, 1.98, -0.28], r: [0, 2, 0] }, l));
      if (o.dots) {
        const r = rng(8);
        for (let i = 0; i < 9; i++) {
          const a = r() * TAU,
            e = r() * 1.5 - 0.35;
          m.add(S.sph(0.11, 8, 6), {
            p: [0.05 + Math.cos(a) * Math.cos(e) * 1.08, 2.35 + Math.sin(e) * 0.95, Math.sin(a) * Math.cos(e) * 1.08],
            c: o.dots,
            glow: o.dotGlow || 0,
            sway: 0.7
          });
        }
      }
      if (o.more) o.more(m);
    };
  }
  const GREY = { lo: 0xb4b4b4, hi: 0xffffff, crease: 0x8a8a8a, tint: true };
  model('tree_round', leafy(GREY));
  model('tree_lilac', leafy({ lo: 0xb083e0, hi: 0xe9c6ff, crease: 0x8a5cc4, bark: 0x6b4a6e, bark2: 0x8d6690, seed: 11 }));
  model('tree_silver', leafy({ lo: 0xa8cbd0, hi: 0xf2ffff, crease: 0x86a5bd, bark: 0xcfd3e6, bark2: 0xeef0ff, seed: 21 }));
  model(
    'tree_golden',
    leafy({
      lo: 0xe59a25,
      hi: 0xffe06a,
      crease: 0xb66d14,
      bark: 0x6d4321,
      bark2: 0x8f5c2e,
      seed: 31,
      more: (m) => {
        m.add(
          S.lathe(
            [
              [0.001, -0.3],
              [0.16, -0.24],
              [0.24, -0.06],
              [0.24, 0.1],
              [0.15, 0.26],
              [0.001, 0.32]
            ],
            10
          ),
          { p: [0.78, 1.35, 0.35], c: 0xc98a2b, c2: 0xffd36b, sway: 0.4 }
        );
        m.add(S.sph(0.06, 6, 5), { p: [0.86, 1.3, 0.58], c: 0x4a2c10, sway: 0.4 });
      }
    })
  );
  model(
    'tree_night',
    leafy({
      lo: 0x2e2f86,
      hi: 0x6d78e6,
      crease: 0x1d1c58,
      bark: 0x2b2350,
      bark2: 0x43376f,
      seed: 41,
      dots: 0x9ff6ff,
      dotGlow: 0.9
    })
  );
  model(
    'tree_nightb',
    leafy({
      lo: 0x5a2f86,
      hi: 0xc17cf0,
      crease: 0x3b1b5c,
      bark: 0x2b2350,
      bark2: 0x43376f,
      seed: 51,
      dots: 0xffe9a6,
      dotGlow: 0.9
    })
  );

  // pines: jagged skirts, as on the icon
  function pine(o) {
    return (m) => {
      trunk(m, 0.17, 0.9, o.bark, o.bark2);
      [
        [1.12, 1.15, 0.55, 9],
        [0.92, 1.05, 1.2, 8],
        [0.7, 0.95, 1.85, 7],
        [0.46, 0.85, 2.45, 6]
      ].forEach(([r, h, y, n], i) => {
        m.add(S.skirt(r, h, n, 0.16), {
          p: [0, y, 0],
          r: [0, i * 0.7, 0],
          c: o.lo,
          c2: o.hi,
          tint: o.tint ? 1 : 0,
          jit: 0.07,
          sway: (q) => Math.max(0, q - 0.8) * 0.3
        });
        if (o.snow)
          m.add(S.skirt(r * 0.72, h * 0.72, n, 0.1), {
            p: [0, y + h * 0.32, 0],
            r: [0, i * 0.7 + 0.3, 0],
            c: 0xdcefff,
            c2: 0xffffff,
            sway: (q) => Math.max(0, q - 0.8) * 0.3
          });
      });
      if (o.tip) m.add(S.crystal(0.12, 0.42, 0.45), { p: [0, 3.15, 0], c: o.tip, c2: 0xffffff, glow: 0.35 });
    };
  }
  model('tree_pine', pine({ lo: 0x8f8f8f, hi: 0xf4f4f4, tint: true }));
  model('tree_bluepine', pine({ lo: 0x226a86, hi: 0x62d0c8, bark: 0x54506e, bark2: 0x77739a, tip: 0xbfd0ff }));
  model('tree_snowpine', pine({ lo: 0x3c7f9c, hi: 0x8fcbe0, snow: true, bark: 0x5f5a72, bark2: 0x86809c }));

  model('tree_cactus', (m) => {
    const rib = (x, y, z, t) => mix(0x3f8f4e, 0x86cf6b, t * 0.55 + (Math.sin(Math.atan2(z, x) * 7) > 0.1 ? 0.45 : 0));
    m.add(
      S.lathe(
        [
          [0.001, -0.2],
          [0.33, -0.15],
          [0.4, 0.5],
          [0.42, 1.4],
          [0.36, 2.15],
          [0.2, 2.45],
          [0.001, 2.52]
        ],
        14
      ),
      { cf: rib }
    );
    m.add(
      S.tube(
        [
          [0.3, 1.0, 0],
          [0.82, 1.02, 0],
          [0.92, 1.4, 0],
          [0.9, 1.85, 0]
        ],
        0.2,
        0.17,
        9
      ),
      { c: 0x4a9c55, c2: 0x8fd873 }
    );
    m.add(
      S.tube(
        [
          [-0.3, 1.35, 0],
          [-0.74, 1.36, 0],
          [-0.82, 1.7, 0],
          [-0.8, 2.0, 0]
        ],
        0.17,
        0.14,
        9
      ),
      { c: 0x4a9c55, c2: 0x8fd873 }
    );
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      m.add(S.leaf(0.24, 0.16, 0.35), { p: [0, 2.48, 0], r: [-0.5, a, 0], order: 'YXZ', c: 0xff5f8f, c2: 0xffb3cf });
    }
    m.add(S.sph(0.07, 6, 5), { p: [0, 2.55, 0], c: 0xffe066 });
    m.add(S.sph(0.09, 7, 5), { p: [0.9, 2.05, 0], c: 0xff7fa8 });
  });
  const bare = (o) => (m) => {
    const b = { c: o.c, c2: o.c2, jit: 0.08 };
    m.add(
      S.tube(
        [
          [0, -0.2, 0],
          [0.08, 0.7, 0.03],
          [-0.05, 1.4, 0],
          [0.12, 2.1, 0.05]
        ],
        0.25,
        0.1,
        7
      ),
      b
    );
    m.add(
      S.tube(
        [
          [0, 1.0, 0],
          [0.45, 1.45, 0.1],
          [0.6, 2.0, 0.05]
        ],
        0.12,
        0.04,
        6
      ),
      b
    );
    m.add(
      S.tube(
        [
          [-0.02, 1.3, 0],
          [-0.45, 1.65, -0.15],
          [-0.75, 2.2, -0.1]
        ],
        0.11,
        0.035,
        6
      ),
      b
    );
    m.add(
      S.tube(
        [
          [0.05, 1.7, 0],
          [0.1, 2.1, 0.4],
          [0.3, 2.45, 0.5]
        ],
        0.09,
        0.03,
        6
      ),
      b
    );
    if (o.glow) {
      [
        [0.02, 0.5, 0.2],
        [0.1, 1.05, 0.17],
        [-0.1, 1.55, 0.1],
        [0.0, 0.85, -0.2]
      ].forEach((p, i) => m.add(S.box(0.07, 0.34, 0.07, 0.02), { p, r: [0.1, i, 0.3 - i * 0.2], c: 0xff8a2b, glow: 0.95 }));
      [
        [0.6, 2.02, 0.05],
        [-0.75, 2.24, -0.1],
        [0.3, 2.48, 0.5],
        [0.12, 2.15, 0.05]
      ].forEach((p, i) =>
        m.add(S.crystal(0.13, 0.34, 0.6, 5), {
          p,
          r: [0, i, i % 2 ? 0.4 : -0.4],
          c: 0xff5a1f,
          c2: 0xffc24a,
          glow: 0.8,
          sway: 0.5
        })
      );
    }
  };
  model('tree_dead', bare({ c: 0x8a6a50, c2: 0xc4a47f }));
  model('tree_char', bare({ c: 0x2e2429, c2: 0x5a4545, glow: true }));

  const shard = (m, r, h, x, z, tx, tz, c, c2, gl, y) =>
    m.add(S.crystal(r, h, 0.35), {
      p: [x, y === undefined ? -0.08 : y, z],
      r: [tx, x * 3, tz],
      c,
      c2,
      glow: gl || 0,
      jit: 0.06
    });
  model('tree_crystaltree', (m) => {
    trunk(m, 0.18, 1.3, 0x5a567c, 0x8782ab);
    m.group({ p: [0, 1.15, 0] }, (g) => {
      [
        [0.34, 1.7, 0, 0, 0, 0],
        [0.26, 1.2, 0.2, 0.1, 0.25, -0.75],
        [0.26, 1.25, -0.2, 0.05, 0.1, 0.8],
        [0.24, 1.1, 0, 0.2, 0.85, 0.1],
        [0.24, 1.05, 0.02, -0.2, -0.85, 0]
      ].forEach((a) => shard(g, ...a, 0x6d8bff, 0xd9e6ff, 0.28));
    });
  });
  model('tree_palm', (m) => {
    m.add(
      S.tube(
        [
          [0, -0.25, 0],
          [0.12, 0.8, 0],
          [0.38, 1.7, 0],
          [0.8, 2.6, 0]
        ],
        0.25,
        0.14,
        8,
        14
      ),
      { cf: (x, y, z) => mix(0xa9794c, 0xd8ab74, Math.sin(y * 13) * 0.5 + 0.5) }
    );
    for (let i = 0; i < 8; i++)
      m.add(S.leaf(1.65, 0.52, -0.62, 0.45, 7), {
        p: [0.8, 2.6, 0],
        r: [-0.42 - (i % 2) * 0.22, (i / 8) * TAU, 0],
        order: 'YXZ',
        c: 0x2f9e58,
        c2: 0x9be26e,
        sway: 0.75,
        jit: 0.04
      });
    [
      [0.95, 2.45, 0.12],
      [0.68, 2.44, 0.14],
      [0.8, 2.42, -0.16]
    ].forEach((p) => m.add(S.sph(0.14, 9, 7), { p, c: 0x6a3f20, c2: 0x8f5c33 }));
  });
  model('tree_jungle', (m) => {
    trunk(m, 0.28, 2.7, 0x6a4a2f, 0x9a7245, 0.12);
    const l = { c: 0x1f7f3c, c2: 0x7fe05c, crease: 0x125a2c, sway: (y) => Math.max(0, y - 1.5) * 0.35, jit: 0.04 };
    m.add(S.puff(1.45, 16, 0.2, 5, 61, 0.5), Object.assign({ p: [0.12, 3.05, 0] }, l));
    m.add(S.puff(0.95, 12, 0.2, 4, 62, 0.55), Object.assign({ p: [-0.62, 2.45, 0.5] }, l));
    m.add(S.puff(0.85, 12, 0.2, 4, 63, 0.55), Object.assign({ p: [0.95, 2.35, -0.45] }, l));
    [
      [0.9, 2.2, 0.55, 1.3],
      [-0.95, 2.35, 0.2, 1.1],
      [0.2, 2.8, -1.05, 1.5]
    ].forEach(([x, y, z, h]) =>
      m.add(
        S.tube(
          [
            [x, y, z],
            [x * 1.04, y - h * 0.5, z * 1.04],
            [x, y - h, z]
          ],
          0.035,
          0.02,
          5
        ),
        { c: 0x3f9a45, sway: 0.7 }
      )
    );
    [
      [1.0, 2.75, 0.75],
      [-0.6, 2.95, 0.95],
      [0.3, 3.6, 0.5]
    ].forEach((p) => m.add(S.sph(0.13, 8, 6), { p, c: 0xff7a5c, c2: 0xffc27a, sway: 0.6 }));
  });
  model('tree_fern', (m) => {
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 7; i++)
        m.add(S.leaf(k ? 1.15 : 1.6, k ? 0.42 : 0.5, -0.55, 0.4, 7), {
          p: [0, 0.1, 0],
          r: [k ? -1.15 : -0.72, ((i + k * 0.5) / 7) * TAU, 0],
          order: 'YXZ',
          c: 0x1f8a42,
          c2: 0x98e868,
          sway: (y) => y * 0.5,
          jit: 0.05
        });
  });

  const toadstool = (cap, cap2, spot, gill, stem) => (m) => {
    m.add(
      S.lathe(
        [
          [0.001, -0.2],
          [0.38, -0.12],
          [0.3, 0.5],
          [0.24, 1.2],
          [0.3, 1.7],
          [0.001, 1.75]
        ],
        12
      ),
      { c: stem || 0xd9c9ee, c2: 0xfff6ff, jit: 0.03 }
    );
    m.add(S.tor(0.33, 0.07, 6, 14), { p: [0, 1.15, 0], r: [Math.PI / 2, 0, 0], c: 0xf3e6ff });
    m.add(
      S.lathe(
        [
          [0.001, 1.62],
          [0.6, 1.6],
          [1.2, 1.5],
          [1.34, 1.62],
          [1.22, 1.92],
          [0.85, 2.32],
          [0.4, 2.52],
          [0.001, 2.57]
        ],
        18
      ),
      { cf: (x, y, z, t) => (y < 1.63 ? mix(gill, gill, 0) : mix(cap, cap2, t)), glow: 0.12 }
    );
    m.add(
      S.lathe(
        [
          [0.3, 1.58],
          [0.9, 1.53],
          [1.18, 1.495]
        ],
        18
      ),
      { c: gill, glow: 0.75 }
    );
    const prof = [
        [1.34, 1.62],
        [1.22, 1.92],
        [0.85, 2.32],
        [0.4, 2.52],
        [0.001, 2.57]
      ],
      r = rng(5);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        q = i === 0 ? 0.05 : 0.35 + (i % 3) * 0.32 + r() * 0.08,
        y = S.yOn(prof, q);
      m.add(S.sph(0.17 + r() * 0.05, 9, 5), {
        p: [Math.cos(a) * q, y, Math.sin(a) * q],
        s: [1, 0.34, 1],
        r: [Math.sin(a) * q * 0.85, 0, -Math.cos(a) * q * 0.85],
        c: spot,
        glow: 0.45
      });
    }
  };
  model('tree_mushroom', toadstool(0x7d3fc4, 0xc47dff, 0xe9ffd9, 0xb6ffb0));
  model('tree_mushroomb', toadstool(0x1f8f8a, 0x74f0c8, 0xfff3b8, 0xffd27a));

  model('tree_candy', (m) => {
    m.add(S.cyl(0.1, 0.1, 2.0, 8), {
      p: [0, 0.8, 0],
      cf: (x, y, z) => (Math.sin(y * 9 + Math.atan2(z, x)) > 0 ? S.C(0xffffff) : S.C(0xff86b8))
    });
    const disc = [];
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      disc.push([0.001 + t * 0.95, 0.2 * Math.sqrt(1 - Math.pow(t, 4)) + 0.02]);
    }
    for (let i = 9; i >= 0; i--) {
      const t = i / 9;
      disc.push([0.001 + t * 0.95, -0.2 * Math.sqrt(1 - Math.pow(t, 4)) - 0.02]);
    }
    const swirl = (x, y, z) => {
      const a = Math.atan2(z, x),
        q = Math.hypot(x, z);
      return mix(0xff5fa2, 0xfff6fb, GF.smooth(-0.35, 0.35, Math.sin(a * 2 + q * 8 * (y > 0 ? 1 : -1))));
    };
    m.add(S.lathe(disc.reverse(), 40), { p: [0, 2.45, 0], r: [Math.PI / 2, 0, 0], cf: swirl, smooth: true });
  });
  model('tree_floss', (m) => {
    m.add(S.cone(0.3, 1.6, 10), { p: [0, 0.7, 0], r: [Math.PI, 0, 0], c: 0xf6d6a8, c2: 0xffefcf });
    const l = { crease: 0xe88fc6, sway: 0.4 };
    m.add(S.puff(0.85, 12, 0.24, 4, 71), Object.assign({ p: [0, 2.0, 0], c: 0xffb5de, c2: 0xffe6f6 }, l));
    m.add(
      S.puff(0.6, 10, 0.24, 4, 72),
      Object.assign({ p: [0.15, 2.75, 0.05], c: 0xbfe3ff, c2: 0xf2faff, crease: 0x86bdf0 }, { sway: 0.6 })
    );
  });

  // ---------- rocks ----------
  const boulder = (c, c2, more, jag) => (m) => {
    m.add(S.rock(0.68, 1, jag || 0.3, 3, 0.95), { p: [-0.08, 0.36, -0.05], r: [0.2, 0.6, 0], c, c2, jit: 0.07 });
    m.add(S.rock(0.36, 1, 0.3, 6, 0.85), { p: [0.55, 0.14, 0.42], c, c2, jit: 0.07 });
    m.add(S.rock(0.24, 1, 0.3, 9, 0.9), { p: [-0.42, 0.08, 0.62], c, c2, jit: 0.07 });
    if (more) more(m);
  };
  model('rock_grey', boulder(0x6b6880, 0xb9b8cc));
  model('rock_red', (m) =>
    [
      [0.78, 0, 0.3],
      [0.68, 0.42, 0.28],
      [0.56, 0.8, 0.26],
      [0.4, 1.12, 0.2]
    ].forEach(([r, y, h], i) =>
      m.add(S.rock(r, 1, 0.3, i + 2, (h / r) * 0.95), {
        p: [0.05 * i, y + 0.16, 0],
        c: i % 2 ? 0xc9693f : 0x9c4a30,
        c2: i % 2 ? 0xf0a36a : 0xd0764a,
        jit: 0.05
      })
    )
  );
  model('rock_crystal', (m) => {
    boulder(0x54568e, 0x8d92cc)(m);
    [
      [0.24, 1.2, -0.08, 0, 0.1, 0.1],
      [0.18, 0.95, 0.2, 0.1, 0.2, -0.55],
      [0.17, 0.85, -0.32, 0.05, 0, 0.6],
      [0.15, 0.75, 0.0, 0.3, 0.7, 0]
    ].forEach((a) => shard(m, ...a, 0x5f74f5, 0xcfd9ff, 0.3, 0.42));
  });
  model(
    'rock_ember',
    boulder(0x2c2228, 0x5d4a4c, (m) => {
      [
        [-0.02, 0.62, 0.5, 0.4],
        [-0.3, 0.5, 0.54, -0.5],
        [0.24, 0.42, 0.52, 0.9],
        [0.58, 0.24, 0.72, 0.3],
        [0.45, 0.6, 0.25, -0.3]
      ].forEach(([x, y, z, r]) =>
        m.add(S.box(0.09, 0.44, 0.09, 0.03), { p: [x, y, z], r: [-0.35, 0, r], c: 0xff7b24, glow: 1 })
      );
      [
        [0.16, 0.62, -0.1, 0, 0.1, -0.1],
        [0.11, 0.45, 0.16, 0, 0.1, -0.7]
      ].forEach((a) => shard(m, ...a, 0x5fc4ff, 0xe6fbff, 0.4, 0.82));
    })
  );
  model(
    'rock_moon',
    boulder(0x8f96b8, 0xdfe4f6, (m) =>
      [
        [0.12, 0.86, 0.26, 0.15],
        [-0.34, 0.62, 0.42, 0.11]
      ].forEach(([x, y, z, r]) => {
        m.add(S.tor(r, r * 0.3, 5, 12), { p: [x, y, z], r: [-0.95, 0.2, 0], c: 0xc3c9e2 });
        m.add(S.sph(r * 0.85, 8, 5), { p: [x, y - 0.03, z - 0.02], s: [1, 0.3, 1], r: [0.6, 0, 0], c: 0x7f86a8 });
      })
    )
  );
  model(
    'rock_moss',
    boulder(0x6b6a5a, 0xa3a188, (m) => {
      m.add(S.puff(0.6, 12, 0.2, 3, 81, 0.35), { p: [0, 0.82, 0], c: 0x3f9b3f, c2: 0x93e065, crease: 0x2c7030 });
      m.add(S.puff(0.3, 8, 0.2, 3, 82, 0.4), { p: [0.55, 0.4, 0.42], c: 0x3f9b3f, c2: 0x93e065, crease: 0x2c7030 });
    })
  );
  model('rock_ice', (m) => {
    boulder(0x7fb6dc, 0xe9f8ff)(m);
    [
      [0.21, 1.1, -0.08, 0, 0, 0.12],
      [0.17, 0.85, 0.22, 0, 0.1, -0.55],
      [0.15, 0.75, -0.3, 0.1, 0.1, 0.6]
    ].forEach((a) => shard(m, ...a, 0x7fcdf5, 0xe6f8ff, 0.15, 0.42));
  });
  model(
    'rock_mire',
    boulder(0x3f3557, 0x7a6a9c, (m) =>
      [
        [0.3, 0.72, 0.36, 0.2],
        [-0.2, 0.86, 0.26, 0.26],
        [0.6, 0.38, 0.45, 0.15]
      ].forEach(([x, y, z, r]) => {
        m.add(S.cyl(r * 0.25, r * 0.3, r, 6), { p: [x, y, z], c: 0xe9e0ff });
        m.add(S.sph(r, 10, 6), { p: [x, y + r * 0.6, z], s: [1, 0.6, 1], c: 0x54e0a8, c2: 0xc9ffdf, glow: 0.6 });
      })
    )
  );
  model('rock_comb', (m) =>
    [
      [0, 0, 0.9],
      [0.52, 0.3, 0.55],
      [-0.52, 0.3, 0.68],
      [0, 0.6, 0.42],
      [0, -0.6, 0.62],
      [0.52, -0.3, 0.36],
      [-0.52, -0.3, 0.4]
    ].forEach(([x, z, h], i) => {
      m.add(S.cyl(0.29, 0.31, h, 6), { p: [x, h / 2 - 0.08, z], c: 0xb87418, c2: 0xf2b938, flat: true });
      m.add(S.cyl(0.2, 0.2, 0.05, 6), { p: [x, h - 0.07, z], c: i % 2 ? 0xffdf7a : 0xf79d1e, glow: 0.2, flat: true });
    })
  );
  model(
    'rock_coral',
    boulder(0x8b7f86, 0xd9cbb9, (m) => {
      const b = { c: 0xff6f7d, c2: 0xffb0a0 };
      m.add(
        S.tube(
          [
            [0, 0.6, 0],
            [0.05, 1.0, 0],
            [-0.1, 1.45, 0]
          ],
          0.12,
          0.07,
          6
        ),
        b
      );
      m.add(
        S.tube(
          [
            [0.03, 0.85, 0],
            [0.3, 1.1, 0.05],
            [0.35, 1.45, 0]
          ],
          0.09,
          0.05,
          6
        ),
        b
      );
      m.add(
        S.tube(
          [
            [0, 0.95, 0],
            [-0.3, 1.1, 0.1],
            [-0.42, 1.35, 0.05]
          ],
          0.08,
          0.05,
          6
        ),
        b
      );
      m.add(S.puff(0.24, 9, 0.3, 3, 91), { p: [0.55, 0.46, 0.42], c: 0xffc14d, c2: 0xffe7a0, crease: 0xd98a1e });
    })
  );
  model('rock_gumdrop', (m) =>
    [
      [0, 0, 0.62, 0xff7eb6, 0xffc3df],
      [0.75, 0.25, 0.42, 0x7fd0ff, 0xd3f0ff],
      [-0.6, 0.4, 0.36, 0xffd45c, 0xfff2b8]
    ].forEach(([x, z, r, c, c2]) => {
      m.add(
        S.lathe(
          [
            [0.001, -0.1],
            [r, -0.05],
            [r * 1.02, r * 0.4],
            [r * 0.8, r * 1.05],
            [r * 0.4, r * 1.42],
            [0.001, r * 1.5]
          ],
          14
        ),
        { p: [x, 0, z], c, c2 }
      );
      const q = rng(3);
      for (let i = 0; i < 14; i++) {
        const a = q() * TAU,
          y = q() * r * 1.1,
          w = y < r * 0.4 ? r : r * (1 - (y / r - 0.4) * 0.55);
        m.add(S.box(0.05, 0.05, 0.05, 0.01, 1), {
          p: [x + Math.cos(a) * w, y, z + Math.sin(a) * w],
          r: [a, a, 0],
          c: 0xffffff
        });
      }
    })
  );
  model(
    'rock_star',
    boulder(0x2c2a5c, 0x5b58a8, (m) => {
      [
        [0.1, 0.92, 0.36],
        [-0.36, 0.62, 0.56],
        [0.6, 0.38, 0.72],
        [0.32, 0.56, 0.56],
        [-0.2, 1.0, 0.1]
      ].forEach((p, i) => m.add(S.star(0.17 - i * 0.015, 0.06, 4, 0.06), { p, r: [-0.7, i * 0.3, i], c: 0xfff3b0, glow: 1 }));
    })
  );

  // ---------- weeds, wild grass, berries ----------
  model('weed', (m) => {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399,
        t = i / 9;
      m.add(S.leaf(0.62 - t * 0.12, 0.2, -0.3, 0.3, 4), {
        p: [0, 0.03, 0],
        r: [-0.55 - t * 0.75, a, 0],
        order: 'YXZ',
        c: 0x7fae35,
        c2: 0xc9ef62,
        sway: (y) => y * 0.7,
        jit: 0.08
      });
    }
    m.add(S.puff(0.13, 8, 0.35, 2, 4), { p: [0.02, 0.6, 0], c: 0xc278d9, c2: 0xf0b8ff, crease: 0x8a4aa3, sway: 0.5 });
  });
  model('wildgrass', (m) => {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.399,
        q = 0.05 + (i % 4) * 0.07;
      m.add(S.leaf(0.95 - (i % 3) * 0.16, 0.13, -0.34, 0.3, 4, 0.012), {
        p: [Math.cos(a) * q, 0, Math.sin(a) * q],
        r: [-1.12 - (i % 2) * 0.2, a, 0],
        order: 'YXZ',
        c: 0x3f8f3c,
        c2: 0xc3ea6b,
        sway: (y) => y * 0.9,
        jit: 0.07
      });
    }
    [
      [0.12, 1.02, 0.1],
      [-0.15, 0.95, -0.08],
      [0.02, 1.1, -0.16]
    ].forEach((p) => m.add(S.puff(0.07, 7, 0.3, 2, 5, 2.2), { p, c: 0xe8c96a, c2: 0xfff0b0, crease: 0xb8923a, sway: 0.9 }));
  });
  model('berry', (m) => {
    for (let i = 0; i < 4; i++)
      m.add(S.leaf(0.36, 0.22, 0.1), {
        p: [0, 0.03, 0],
        r: [-0.12, (i / 4) * TAU + 0.4, 0],
        order: 'YXZ',
        c: 0x3f9f4a,
        c2: 0x8fe070
      });
    m.add(
      S.lathe(
        [
          [0.001, 0.02],
          [0.13, 0.08],
          [0.23, 0.26],
          [0.2, 0.42],
          [0.001, 0.5]
        ],
        12
      ),
      { c: 0xe0264f, c2: 0xff7a92 }
    );
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4,
        y = 0.14 + (i % 4) * 0.09,
        r = 0.2 - Math.abs(y - 0.28) * 0.3;
      m.add(S.sph(0.018, 5, 4), { p: [Math.cos(a) * r, y, Math.sin(a) * r], c: 0xfff0a8 });
    }
    for (let i = 0; i < 5; i++)
      m.add(S.leaf(0.19, 0.1, 0.15), { p: [0, 0.47, 0], r: [-0.1, (i / 5) * TAU, 0], order: 'YXZ', c: 0x4fb04f, c2: 0xa0ee7a });
  });

  // ---------- ground cover: light shapes drawn by the hundred ----------
  const blade = (m, x, z, h, w, a, lean, c, c2) => {
    const g = new THREE.BufferGeometry(),
      s = Math.sin(a),
      k = Math.cos(a),
      lx = -s * lean,
      lz = k * lean;
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          x - k * w,
          0,
          z - s * w,
          x + k * w,
          0,
          z + s * w,
          x + lx * 0.4 + k * w * 0.6,
          h * 0.55,
          z + lz * 0.4 + s * w * 0.6,
          x + lx * 0.4 - k * w * 0.6,
          h * 0.55,
          z + lz * 0.4 - s * w * 0.6,
          x + lx,
          h,
          z + lz
        ],
        3
      )
    );
    g.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
    g.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        Array.from({ length: 15 }, (_, i) => (i % 3 === 1 ? 1 : 0)),
        3
      )
    );
    m.add(g, { c, c2, sway: (y) => y * 1.3, tint: 1 });
  };
  const cover = { outline: false, shadow: false, mat: 'grass', ground: false };
  model(
    'tuft',
    (m) => {
      [
        [0, 0, 0.42, 0.05, 0.3, 0.1],
        [0.09, 0.05, 0.33, 0.045, 1.6, 0.13],
        [-0.09, 0.03, 0.36, 0.045, 2.8, 0.12],
        [0.02, -0.09, 0.3, 0.045, 4.4, 0.13],
        [-0.05, 0.1, 0.27, 0.04, 5.4, 0.11]
      ].forEach((b) => blade(m, ...b, 0xd8d8d8, 0xffffff));
    },
    cover
  );
  const bloom = (petals, r, w, center) => (m) => {
    blade(m, 0, 0, 0.36, 0.02, 0, 0.02, 0x4f9a44, 0x6fc05a);
    blade(m, 0.03, 0.02, 0.2, 0.035, 1.2, 0.1, 0x4f9a44, 0x7fd066);
    m.d.fx.forEach((_, i) => {
      if (i % 4 === 2) m.d.fx[i] = 0;
    });
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU,
        g = new THREE.BufferGeometry(),
        k = Math.cos(a),
        s = Math.sin(a),
        y = 0.36;
      g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          [
            0,
            y,
            0,
            k * r * 0.55 - s * w,
            y + 0.05,
            s * r * 0.55 + k * w,
            k * r,
            y + 0.03,
            s * r,
            k * r * 0.55 + s * w,
            y + 0.05,
            s * r * 0.55 - k * w
          ],
          3
        )
      );
      g.setIndex([0, 2, 1, 0, 3, 2]);
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      m.add(g, { c: 0xffffff, tint: 1, sway: 0.45 });
    }
    m.add(S.ico(0.05, 0), { p: [0, 0.39, 0], s: [1, 0.6, 1], c: center, sway: 0.45 });
  };
  model('flower', bloom(5, 0.17, 0.065, 0xffd84a), cover);
  model('daisy', bloom(8, 0.16, 0.035, 0xffc23a), cover);
  model(
    'pebble',
    (m) => {
      m.add(S.rock(0.13, 0, 0.3, 2, 0.6), { p: [0, 0.03, 0], c: 0xb0b0b0, c2: 0xffffff, tint: 1 });
      m.add(S.rock(0.08, 0, 0.3, 4, 0.6), { p: [0.17, 0.02, 0.06], c: 0xb0b0b0, c2: 0xffffff, tint: 1 });
    },
    { outline: false, shadow: false, ground: false }
  );
  model(
    'sprig',
    (m) => {
      m.add(S.crystal(0.055, 0.34, 0.4, 5), { c: 0xa0a0a0, c2: 0xffffff, tint: 1, glow: 0.25 });
      m.add(S.crystal(0.04, 0.22, 0.4, 5), {
        p: [0.07, 0, 0.02],
        r: [0, 0, -0.45],
        c: 0xa0a0a0,
        c2: 0xffffff,
        tint: 1,
        glow: 0.25
      });
    },
    { outline: false, shadow: false, ground: false }
  );
  model(
    'shroomlet',
    (m) => {
      [
        [0, 0, 0.2, 0.1],
        [0.12, 0.05, 0.13, 0.07]
      ].forEach(([x, z, h, r]) => {
        m.add(S.cyl(r * 0.28, r * 0.34, h, 5), { p: [x, h / 2, z], c: 0xefe6ff });
        m.add(S.sph(r, 8, 5), { p: [x, h, z], s: [1, 0.6, 1], c: 0xffffff, tint: 1, glow: 0.45 });
      });
    },
    { outline: false, shadow: false, ground: false }
  );

  // ---------- by the water ----------
  model(
    'lilypad',
    (m) =>
      m.add(new THREE.CylinderGeometry(0.42, 0.36, 0.05, 16, 1, false, 0.25, TAU - 0.5), {
        cf: (x, y, z) =>
          y > 0
            ? mix(0x3fa35a, 0x8fe07a, Math.min(1, Math.hypot(x, z) * 2.2) * (Math.sin(Math.atan2(z, x) * 9) > 0.8 ? 0.4 : 1))
            : S.C(0x2a7a44)
      }),
    { ground: false }
  );
  model(
    'lily',
    (m) => {
      for (let k = 0; k < 2; k++)
        for (let i = 0; i < 7; i++)
          m.add(S.leaf(k ? 0.22 : 0.3, 0.14, 0.5, 0.3, 4), {
            p: [0, 0.05, 0],
            r: [k ? -1.0 : -0.42, ((i + k * 0.5) / 7) * TAU, 0],
            order: 'YXZ',
            c: 0xff9ccb,
            c2: 0xfff0f8
          });
      m.add(S.sph(0.06, 7, 5), { p: [0, 0.13, 0], c: 0xffd84a });
    },
    { ground: false }
  );
  model('cattail', (m) => {
    [
      [0, 0, 1.5, 0.05],
      [0.16, 0.08, 1.15, -0.06],
      [-0.13, 0.1, 1.3, 0.1]
    ].forEach(([x, z, h, l]) => {
      m.add(
        S.tube(
          [
            [x, -0.4, z],
            [x + l * 0.5, h * 0.5, z],
            [x + l, h, z]
          ],
          0.025,
          0.018,
          5
        ),
        { c: 0x5f9a45, sway: (y) => Math.max(0, y) * 0.5 }
      );
      m.add(
        S.lathe(
          [
            [0.001, 0],
            [0.07, 0.03],
            [0.075, 0.26],
            [0.001, 0.32]
          ],
          8
        ),
        { p: [x + l * 0.95, h - 0.16, z], c: 0x6b3f22, c2: 0x9a6237, sway: h * 0.5 }
      );
    });
    for (let i = 0; i < 5; i++)
      m.add(S.leaf(1.15 - i * 0.1, 0.1, -0.25, 0.3, 5, 0.01), {
        p: [0, -0.2, 0],
        r: [-1.32, i * 1.3, 0],
        order: 'YXZ',
        c: 0x3f8f47,
        c2: 0xa6e070,
        sway: (y) => Math.max(0, y) * 0.6
      });
  });
  model('icefloe', (m) => m.add(S.rock(0.55, 1, 0.3, 3, 0.16), { c: 0xbfe6ff, c2: 0xffffff }), { ground: false });
  model(
    'combfloat',
    (m) => {
      m.add(S.cyl(0.38, 0.34, 0.12, 6), { c: 0xd98f1f, c2: 0xffcf52, flat: true });
      m.add(S.cyl(0.24, 0.24, 0.04, 6), { p: [0, 0.05, 0], c: 0xffe99a, flat: true });
    },
    { ground: false }
  );
  model(
    'candyfloat',
    (m) => {
      m.add(S.tor(0.27, 0.12, 8, 18), {
        r: [Math.PI / 2, 0, 0],
        cf: (x, y) => (Math.sin(Math.atan2(y, x) * 6) > 0 ? S.C(0xff7fb4) : S.C(0xffffff))
      });
    },
    { ground: false }
  );
  model(
    'dock',
    (m) => {
      for (let i = 0; i < 6; i++)
        m.add(S.box(1.25, 0.09, 0.32, 0.03), {
          p: [0, 0.32, i * 0.36],
          r: [0, i % 2 ? 0.02 : -0.02, 0],
          c: i % 2 ? 0xa9764a : 0xc08a58,
          jit: 0.04
        });
      [
        [-0.55, 0.2],
        [0.55, 0.2],
        [-0.55, 1.75],
        [0.55, 1.75]
      ].forEach(([x, z]) => m.add(S.cyl(0.08, 0.09, 1.3, 7), { p: [x, -0.05, z], c: 0x6f4a2c, c2: 0x9a6b42 }));
      m.add(S.tor(0.14, 0.035, 5, 10), { p: [0.55, 0.5, 1.75], r: [Math.PI / 2, 0, 0], c: 0xf0dfb8 });
    },
    { ground: false }
  );
  model(
    'shell',
    (m) => {
      for (let i = 0; i < 5; i++)
        m.add(S.leaf(0.26, 0.11, 0.35, 0.5, 4), {
          p: [0, 0.04, -0.08],
          r: [-0.2, (i - 2) * 0.32, 0],
          order: 'YXZ',
          c: 0xff9fb0,
          c2: 0xfff0e4
        });
    },
    { shadow: false }
  );
  model(
    'cloud',
    (m) => {
      [
        [0, 0, 0, 1.3, 14, 1],
        [1.25, -0.15, 0.1, 0.92, 11, 2],
        [-1.25, -0.12, -0.1, 0.98, 11, 3],
        [0.55, 0.42, -0.2, 0.85, 10, 4]
      ].forEach(([x, y, z, r, n, sd]) =>
        m.add(S.puff(r, n, 0.22, 4, sd + 100, 0.68), { p: [x, y, z], c: 0xd6d3ee, c2: 0xffffff, crease: 0xc5c2e6, tint: 1 })
      );
    },
    { shadow: false, ground: false, outline: false }
  );

  // ---------- crops ----------
  const G1 = 0x3f9a45,
    G2 = 0x9be56e;
  // leaves springing from one spot
  const leaves = (m, n, len, wid, up, o) => {
    o = o || {};
    for (let i = 0; i < n; i++)
      m.add(S.leaf(len * (1 - (i % 3) * 0.12), wid, o.bend === undefined ? -0.35 : o.bend, o.fold || 0.35, 5), {
        p: [0, o.y || 0, 0],
        r: [-up - (i % 2) * 0.16, (i / n) * TAU + (o.a || 0), 0],
        order: 'YXZ',
        c: o.c || G1,
        c2: o.c2 || G2,
        sway: (y) => y * 0.55,
        jit: 0.05,
        glow: o.glow || 0
      });
  };
  const stem = (m, h, r, c) =>
    m.add(
      S.tube(
        [
          [0, -0.05, 0],
          [0.02, h * 0.5, 0.01],
          [0, h, 0]
        ],
        r,
        r * 0.7,
        6
      ),
      { c: c || 0x5aa84c, c2: 0x8fd66a, sway: (y) => y * 0.4 }
    );
  const crop = (id, fns) => fns.forEach((fn, i) => model('c_' + id + '_' + (i + (3 - fns.length)), fn));
  // every crop starts as one of two sprouts
  model('sprout_a', (m) => {
    stem(m, 0.18, 0.025);
    m.add(S.leaf(0.26, 0.15, 0.1), { p: [0, 0.17, 0], r: [-0.45, 0.2, 0], order: 'YXZ', c: 0x6cc04f, c2: 0xc2f58a, sway: 0.2 });
    m.add(S.leaf(0.24, 0.14, 0.1), { p: [0, 0.17, 0], r: [-0.45, 3.3, 0], order: 'YXZ', c: 0x6cc04f, c2: 0xc2f58a, sway: 0.2 });
  });
  model('sprout_b', (m) => leaves(m, 4, 0.3, 0.11, 0.8, { c: 0x5cb54c, c2: 0xb8f07e }));

  crop('turnip', [
    (m) => leaves(m, 7, 0.55, 0.2, 0.95),
    (m) => {
      m.add(
        S.lathe(
          [
            [0.001, -0.12],
            [0.2, -0.05],
            [0.33, 0.12],
            [0.28, 0.27],
            [0.001, 0.36]
          ],
          14
        ),
        { c: 0xfdf3ff, c2: 0xc968d6 }
      );
      leaves(m, 8, 0.68, 0.24, 1.0, { y: 0.3 });
    }
  ]);
  crop('carrot', [
    (m) => leaves(m, 8, 0.5, 0.15, 1.05, { bend: -0.25 }),
    (m) => {
      m.add(
        S.lathe(
          [
            [0.001, -0.2],
            [0.13, -0.08],
            [0.23, 0.12],
            [0.2, 0.25],
            [0.001, 0.3]
          ],
          12
        ),
        { c: 0xf27a1a, c2: 0xffa53f }
      );
      m.add(S.tor(0.205, 0.016, 4, 12), { p: [0, 0.15, 0], r: [Math.PI / 2, 0, 0], c: 0xd96510 });
      leaves(m, 7, 0.62, 0.24, 1.02, { y: 0.24, bend: -0.2 });
      leaves(m, 4, 0.5, 0.2, 1.35, { y: 0.24, a: 0.4, bend: -0.1 });
    }
  ]);
  crop('potato', [
    (m) => leaves(m, 8, 0.45, 0.24, 0.75),
    (m) => {
      leaves(m, 9, 0.56, 0.3, 0.8, { y: 0.1 });
      [
        [0.34, 0.06, 0.1, 0.17],
        [-0.3, 0.07, 0.2, 0.19],
        [0.05, 0.08, -0.36, 0.16]
      ].forEach(([x, y, z, r]) =>
        m.add(S.rock(r, 2, 0.25, x * 9 + 3, 0.8), { p: [x, y, z], flat: false, smooth: true, c: 0xb98a45, c2: 0xe8c27c })
      );
      m.add(S.sph(0.06, 6, 5), { p: [0.03, 0.52, 0], c: 0xffe066, sway: 0.3 });
      for (let i = 0; i < 5; i++)
        m.add(S.leaf(0.15, 0.1, 0.1), {
          p: [0.03, 0.51, 0],
          r: [-0.2, (i / 5) * TAU, 0],
          order: 'YXZ',
          c: 0xe9d9ff,
          c2: 0xffffff,
          sway: 0.3
        });
    }
  ]);
  const stake = (m, h) => m.add(S.cyl(0.03, 0.035, h, 6), { p: [0.06, h / 2 - 0.05, -0.05], c: 0x9a6b42 });
  const fruits = (m, pts, r, c, c2, o) =>
    pts.forEach((p) => {
      m.add(S.sph(r, 11, 8), Object.assign({ p, c, c2, sway: 0.25 }, o || {}));
    });
  crop('tomato', [
    (m) => {
      stake(m, 0.8);
      stem(m, 0.65, 0.035);
      leaves(m, 6, 0.38, 0.2, 0.55, { y: 0.35 });
      leaves(m, 5, 0.3, 0.17, 0.8, { y: 0.6, a: 0.5 });
    },
    (m) => {
      stake(m, 1.1);
      stem(m, 0.95, 0.04);
      leaves(m, 6, 0.42, 0.24, 0.35, { y: 0.4 });
      leaves(m, 6, 0.36, 0.2, 0.6, { y: 0.85, a: 0.5 });
      const pts = [
        [0.24, 0.42, 0.14],
        [-0.22, 0.5, 0.16],
        [0.08, 0.7, 0.24],
        [-0.1, 0.35, -0.24],
        [0.2, 0.75, -0.14]
      ];
      fruits(m, pts, 0.145, 0xe23423, 0xff7a55);
      pts.forEach((p) => {
        for (let i = 0; i < 4; i++)
          m.add(S.leaf(0.1, 0.05, 0.1), {
            p: [p[0], p[1] + 0.135, p[2]],
            r: [0, (i / 4) * TAU, 0],
            order: 'YXZ',
            c: 0x3f9a45,
            sway: 0.25
          });
      });
    }
  ]);
  crop('corn', [
    (m) => {
      stem(m, 0.8, 0.05);
      leaves(m, 5, 0.6, 0.16, 0.85, { y: 0.15, bend: -0.6 });
      leaves(m, 3, 0.45, 0.13, 1.1, { y: 0.6, bend: -0.5 });
    },
    (m) => {
      stem(m, 1.45, 0.055);
      leaves(m, 6, 0.8, 0.18, 0.85, { y: 0.2, bend: -0.7 });
      leaves(m, 4, 0.6, 0.15, 1.0, { y: 0.85, bend: -0.6, a: 0.6 });
      [
        [0.15, 0.62, 0.05, -0.35],
        [-0.14, 0.82, 0.05, 0.38]
      ].forEach(([x, y, z, r]) =>
        m.group({ p: [x, y, z], r: [0.1, 0, r] }, (g) => {
          g.add(
            S.lathe(
              [
                [0.001, -0.02],
                [0.1, 0.04],
                [0.115, 0.2],
                [0.08, 0.42],
                [0.001, 0.5]
              ],
              11
            ),
            {
              cf: (a, b, c) => (Math.sin(b * 70) + Math.sin(Math.atan2(c, a) * 10) > -0.6 ? S.C(0xffd93b) : S.C(0xe8a51e)),
              sway: 0.3
            }
          );
          for (let i = 0; i < 3; i++)
            g.add(S.leaf(0.42, 0.17, 0.12, 0.6), {
              p: [0, -0.05, 0],
              r: [-1.28, (i / 3) * TAU + 0.5, 0],
              order: 'YXZ',
              c: 0x4fa84c,
              c2: 0xb9ee80,
              sway: 0.3
            });
        })
      );
      for (let i = 0; i < 5; i++)
        m.add(S.leaf(0.3, 0.05, -0.2), {
          p: [0, 1.42, 0],
          r: [-1.1, (i / 5) * TAU, 0],
          order: 'YXZ',
          c: 0xe8c96a,
          c2: 0xfff0b0,
          sway: 0.7
        });
    }
  ]);
  const gourd = (m, r, sq, ribs, c, c2, dark) => {
    const g = S.sph(r, 28, 14),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        a = Math.atan2(z, x),
        q = 1 - 0.13 * Math.pow(Math.abs(Math.cos((a * ribs) / 2)), 5),
        top = 1 - 0.18 * Math.exp(-(x * x + z * z) / (r * r * 0.09));
      p.setXYZ(i, x * q, y * sq * top, z * q);
    }
    g.userData.smooth = true;
    m.add(g, {
      p: [0, r * sq * 0.86, 0],
      cf: (x, y, z, t) => {
        const a = Math.atan2(z, x);
        return mix(mix(c, c2, t), dark, Math.pow(Math.abs(Math.cos((a * ribs) / 2)), 8) * 0.75);
      }
    });
  };
  const vine = (m) => {
    m.add(
      S.tube(
        [
          [0.1, 0.03, 0],
          [0.42, 0.06, 0.24],
          [0.66, 0.03, -0.05]
        ],
        0.03,
        0.015,
        5
      ),
      { c: 0x4f9a44 }
    );
    [
      [0.45, 0.07, 0.25, 0.8],
      [-0.42, 0.05, 0.3, 3.6],
      [0.05, 0.05, -0.48, 5]
    ].forEach(([x, y, z, a]) =>
      m.add(S.leaf(0.42, 0.4, -0.2, 0.3), { p: [x * 0.7, y, z * 0.7], r: [-0.5, a, 0], order: 'YXZ', c: G1, c2: G2, sway: 0.2 })
    );
  };
  crop('pumpkin', [
    (m) => {
      vine(m);
      leaves(m, 6, 0.42, 0.34, 0.7);
      m.add(S.sph(0.1, 8, 6), { p: [0.2, 0.12, 0.12], c: 0x7fb84a, c2: 0xb9e070 });
    },
    (m) => {
      vine(m);
      gourd(m, 0.5, 0.78, 9, 0xe8691a, 0xff9f3d, 0xb84a0c);
      m.add(
        S.tube(
          [
            [0, 0.62, 0],
            [0.03, 0.78, 0],
            [0.12, 0.88, 0.03]
          ],
          0.07,
          0.045,
          6
        ),
        { c: 0x5a7f35, c2: 0x8fb84f }
      );
    }
  ]);
  crop('icemelon', [
    (m) => {
      vine(m);
      leaves(m, 6, 0.4, 0.3, 0.7, { c: 0x3f8f8a, c2: 0x9fe8d8 });
    },
    (m) => {
      vine(m);
      gourd(m, 0.44, 0.92, 8, 0x5fbde8, 0xbfeeff, 0x3a8cc8);
      m.add(
        S.tube(
          [
            [0, 0.7, 0],
            [0.04, 0.84, 0]
          ],
          0.05,
          0.035,
          6
        ),
        { c: 0x4f8f7a }
      );
      [
        [0.3, 0.6, 0.25],
        [-0.32, 0.55, 0.2],
        [0.05, 0.35, 0.44]
      ].forEach((p, i) => m.add(S.star(0.075, 0.025, 4, 0.03), { p, r: [-0.4, i, 0], c: 0xffffff, glow: 0.8 }));
    }
  ]);
  crop('starfruit', [
    (m) => {
      stem(m, 0.6, 0.04, 0x6a8f4c);
      leaves(m, 7, 0.42, 0.18, 0.7, { y: 0.3, c: 0x3f8f6a, c2: 0xa8f0a8 });
    },
    (m) => {
      stem(m, 0.85, 0.05, 0x6a8f4c);
      leaves(m, 7, 0.52, 0.22, 0.55, { y: 0.3, c: 0x3f8f6a, c2: 0xa8f0a8 });
      m.add(S.star(0.44, 0.2, 5, 0.19), { p: [0, 1.12, 0], c: 0xffb81f, c2: 0xfff0a0, glow: 0.35, sway: 0.4 });
      [
        [0.34, 0.62, 0.15, 0.7],
        [-0.32, 0.7, 0.1, -0.5]
      ].forEach(([x, y, z, r]) =>
        m.add(S.star(0.2, 0.09, 5, 0.09), { p: [x, y, z], r: [0, 0, r], c: 0xffc93a, c2: 0xfff3b0, glow: 0.3, sway: 0.3 })
      );
    }
  ]);
  const orchard = (fruit, f2, lo, hi) => [
    (m) => {
      m.add(
        S.tube(
          [
            [0, -0.1, 0],
            [0.03, 0.5, 0],
            [0, 0.95, 0]
          ],
          0.09,
          0.05,
          7
        ),
        { c: BARK, c2: BARK2 }
      );
      m.add(S.puff(0.42, 10, 0.2, 3, 5, 0.95), { p: [0, 1.15, 0], c: lo, c2: hi, crease: 0x2f7a3a, sway: 0.4 });
    },
    (m) => {
      trunk(m, 0.12, 1.1);
      const l = { c: lo, c2: hi, crease: 0x2f7a3a, sway: (y) => Math.max(0, y - 0.7) * 0.4 };
      m.add(S.puff(0.8, 14, 0.2, 4, 6, 0.9), Object.assign({ p: [0, 1.6, 0] }, l));
      m.add(S.puff(0.5, 10, 0.2, 4, 7, 0.9), Object.assign({ p: [-0.5, 1.35, 0.2] }, l));
      m.add(S.puff(0.46, 10, 0.2, 4, 8, 0.9), Object.assign({ p: [0.52, 1.38, -0.16] }, l));
      [
        [0.3, 1.5, 0.68],
        [-0.35, 1.75, 0.62],
        [0.7, 1.5, 0.28],
        [-0.88, 1.35, 0.42],
        [0.08, 2.1, 0.5],
        [0.3, 1.55, -0.7],
        [-0.4, 1.6, -0.6],
        [0.0, 1.2, 0.72]
      ].forEach((p) => m.add(S.sph(0.13, 10, 7), { p, c: fruit, c2: f2, sway: 0.5 }));
    }
  ];
  crop('appletree', orchard(0xd3202c, 0xff6a5c, 0x3f9a45, 0x9be56e));
  crop('citrustree', orchard(0xff8a14, 0xffc04a, 0x2f8f4f, 0x86dc62));
  crop('grass', [
    (m) => leaves(m, 9, 0.5, 0.09, 1.15, { bend: -0.25, c: 0x5aa83f, c2: 0xc4ee6c }),
    (m) => {
      leaves(m, 14, 0.85, 0.11, 1.18, { bend: -0.3, c: 0x5aa83f, c2: 0xd6f57a });
      leaves(m, 7, 0.6, 0.1, 0.9, { a: 0.3, bend: -0.4, c: 0x5aa83f, c2: 0xc4ee6c });
    }
  ]);

  crop('emberpepper', [
    (m) => {
      stem(m, 0.5, 0.035);
      leaves(m, 7, 0.36, 0.16, 0.65, { y: 0.3, c: 0x5a7a2f, c2: 0xc4d957 });
    },
    (m) => {
      stem(m, 0.72, 0.045);
      leaves(m, 8, 0.42, 0.19, 0.6, { y: 0.45, c: 0x5a7a2f, c2: 0xc4d957 });
      leaves(m, 5, 0.3, 0.15, 0.95, { y: 0.7, c: 0x5a7a2f, c2: 0xc4d957 });
      [
        [0.28, 0.5, 0.12],
        [-0.26, 0.54, 0.14],
        [0.05, 0.46, 0.32],
        [0.1, 0.52, -0.3],
        [-0.2, 0.42, -0.16]
      ].forEach(([x, y, z], i) =>
        m.add(
          S.tube(
            [
              [x, y, z],
              [x * 1.15, y - 0.16, z * 1.15],
              [x * 1.05, y - 0.34, z * 1.05]
            ],
            0.07,
            0.015,
            7
          ),
          { c: 0xff7a1a, c2: 0xe01d1d, glow: 0.35, sway: 0.2 }
        )
      );
    }
  ]);
  crop('pricklypear', [
    (m) => {
      m.add(S.sph(0.28, 12, 9), { p: [0, 0.3, 0], s: [1, 1.25, 0.42], c: 0x3f8f4e, c2: 0x8fd873 });
    },
    (m) => {
      const pad = (x, y, r, rz, ry) =>
        m.add(S.sph(r, 13, 10), { p: [x, y, 0], r: [0, ry || 0, rz], s: [1, 1.25, 0.4], c: 0x3f8f4e, c2: 0x8fd873 });
      pad(0, 0.36, 0.34, 0);
      pad(0.32, 0.82, 0.24, -0.5, 0.4);
      pad(-0.28, 0.86, 0.26, 0.4, -0.3);
      [
        [0.5, 1.1, 0],
        [0.32, 1.17, 0.03],
        [-0.42, 1.18, 0],
        [-0.24, 1.24, 0.02],
        [0.02, 0.8, 0.05]
      ].forEach((p) => m.add(S.sph(0.09, 8, 7), { p, s: [1, 1.35, 1], c: 0xd41f6b, c2: 0xff6aa6 }));
      const r = rng(4);
      for (let i = 0; i < 18; i++)
        m.add(S.cone(0.012, 0.09, 4), {
          p: [(r() - 0.5) * 0.6, 0.15 + r() * 0.9, 0.14 * (i % 2 ? 1 : -1)],
          r: [i % 2 ? 1.4 : -1.4, 0, 0],
          c: 0xfff6d8
        });
    }
  ]);
  crop('crystalberry', [
    (m) => leaves(m, 8, 0.42, 0.22, 0.75, { c: 0x2f7f9a, c2: 0x9fe8e8 }),
    (m) => {
      m.add(S.puff(0.4, 12, 0.22, 3, 12, 0.85), { p: [0, 0.4, 0], c: 0x2f7f9a, c2: 0x86e0d8, crease: 0x1f5a78, sway: 0.2 });
      [
        [0.3, 0.5, 0.2],
        [-0.28, 0.56, 0.22],
        [0.02, 0.72, 0.18],
        [0.1, 0.35, 0.4],
        [-0.2, 0.34, 0.34],
        [0.32, 0.4, -0.2],
        [-0.3, 0.5, -0.2],
        [0.05, 0.66, -0.26]
      ].forEach((p, i) =>
        m.add(S.ico(0.12, 0), { p, r: [i, i * 2, 0], flat: true, c: 0x6a7dff, c2: 0xdfe6ff, glow: 0.35, sway: 0.25 })
      );
    }
  ]);
  crop('seagrape', [
    (m) => leaves(m, 7, 0.55, 0.2, 1.0, { c: 0x1f8f7a, c2: 0x86f0c0, bend: -0.5 }),
    (m) => {
      for (let i = 0; i < 5; i++)
        m.add(
          S.tube(
            [
              [0, 0, 0],
              [Math.cos(i * 1.26) * 0.12, 0.5, Math.sin(i * 1.26) * 0.12],
              [Math.cos(i * 1.26) * 0.36, 0.95 - (i % 2) * 0.2, Math.sin(i * 1.26) * 0.36]
            ],
            0.045,
            0.025,
            6
          ),
          { c: 0x1f8f7a, c2: 0x5fe0b0, sway: (y) => y * 0.9 }
        );
      for (let i = 0; i < 5; i++)
        for (let k = 0; k < 5; k++) {
          const a = i * 1.26,
            t = 0.35 + k * 0.14,
            h = (0.95 - (i % 2) * 0.2) * t,
            q = 0.36 * t * t + 0.05;
          m.add(S.sph(0.085, 8, 6), {
            p: [Math.cos(a) * q + (k % 2 ? 0.08 : -0.08), h, Math.sin(a) * q + (k % 2 ? -0.05 : 0.06)],
            c: 0x4fd0a0,
            c2: 0xd6ffe0,
            glow: 0.18,
            sway: h * 0.9
          });
        }
    }
  ]);
  crop('moonbean', [
    (m) => {
      stake(m, 0.7);
      stem(m, 0.55, 0.03, 0x86a89a);
      leaves(m, 7, 0.32, 0.18, 0.7, { y: 0.35, c: 0x7fa8a0, c2: 0xdcf4e4 });
    },
    (m) => {
      stake(m, 1.15);
      stem(m, 1.0, 0.035, 0x86a89a);
      leaves(m, 6, 0.36, 0.2, 0.45, { y: 0.4, c: 0x7fa8a0, c2: 0xdcf4e4 });
      leaves(m, 6, 0.32, 0.18, 0.7, { y: 0.85, a: 0.5, c: 0x7fa8a0, c2: 0xdcf4e4 });
      [
        [0.24, 0.72, 0.1, 0.3],
        [-0.22, 0.6, 0.14, -0.3],
        [0.05, 0.5, 0.26, 0],
        [-0.05, 0.85, -0.22, 0.2]
      ].forEach(([x, y, z, r]) =>
        m.add(S.tor(0.13, 0.055, 6, 12, Math.PI * 1.15), {
          p: [x, y, z],
          r: [0, r * 3, r + 1.2],
          c: 0xfff2b0,
          c2: 0xffffff,
          glow: 0.5,
          sway: 0.4
        })
      );
    }
  ]);
  crop('dragonfruit', [
    (m) => {
      for (let i = 0; i < 5; i++)
        m.add(
          S.tube(
            [
              [0, 0, 0],
              [Math.cos(i * 1.26) * 0.1, 0.4, Math.sin(i * 1.26) * 0.1],
              [Math.cos(i * 1.26) * 0.4, 0.5, Math.sin(i * 1.26) * 0.4]
            ],
            0.06,
            0.03,
            4
          ),
          { c: 0x2f8f4a, c2: 0x8fe070, flat: true }
        );
    },
    (m) => {
      m.add(S.cyl(0.06, 0.07, 0.95, 7), { p: [0, 0.42, 0], c: 0x9a6b42 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        m.add(
          S.tube(
            [
              [0, 0.85, 0],
              [Math.cos(a) * 0.3, 1.05, Math.sin(a) * 0.3],
              [Math.cos(a) * 0.62, 0.72, Math.sin(a) * 0.62]
            ],
            0.07,
            0.035,
            4
          ),
          { c: 0x2f8f4a, c2: 0x8fe070, flat: true, sway: 0.25 }
        );
      }
      [
        [0.5, 0.62, 0.36],
        [-0.56, 0.6, 0.22],
        [0.0, 0.58, -0.62]
      ].forEach(([x, y, z]) =>
        m.group({ p: [x, y, z] }, (g) => {
          g.add(S.sph(0.18, 12, 9), { s: [1, 1.25, 1], c: 0xd4146a, c2: 0xff5f9c, sway: 0.2 });
          for (let i = 0; i < 9; i++)
            g.add(S.leaf(0.17, 0.09, 0.3), {
              p: [Math.cos(i * 2.4) * 0.13, -0.12 + i * 0.035, Math.sin(i * 2.4) * 0.13],
              r: [-0.8, Math.PI / 2 - i * 2.4, 0],
              order: 'YXZ',
              c: 0xff5f9c,
              c2: 0xa8f070,
              sway: 0.2
            });
        })
      );
    }
  ]);
  crop('snowpea', [
    (m) => {
      stake(m, 0.7);
      leaves(m, 7, 0.36, 0.2, 0.8, { c: 0x5aa8a0, c2: 0xd8fff4 });
    },
    (m) => {
      stake(m, 1.05);
      stem(m, 0.9, 0.035, 0x6ab0a0);
      leaves(m, 6, 0.36, 0.22, 0.45, { y: 0.35, c: 0x5aa8a0, c2: 0xd8fff4 });
      leaves(m, 6, 0.32, 0.2, 0.7, { y: 0.78, a: 0.5, c: 0x5aa8a0, c2: 0xd8fff4 });
      [
        [0.26, 0.66, 0.08, 0.35],
        [-0.24, 0.72, 0.12, -0.3],
        [0.06, 0.5, 0.28, 0.1],
        [0, 0.6, -0.26, -0.2]
      ].forEach(([x, y, z, r]) =>
        m.group({ p: [x, y, z], r: [0, 0, r] }, (g) => {
          g.add(S.sph(0.09, 9, 7), { s: [0.7, 2.3, 0.7], c: 0xa6f0d0, c2: 0xf2fffb, sway: 0.3 });
          [-0.09, 0, 0.09].forEach((q) => g.add(S.sph(0.058, 7, 5), { p: [0, q, 0.045], c: 0xffffff, sway: 0.3 }));
        })
      );
    }
  ]);
  crop('glowcap', [
    (m) => {
      [
        [0, 0, 0.26, 0.14],
        [0.18, 0.1, 0.18, 0.1]
      ].forEach(([x, z, h, r]) => {
        m.add(S.cyl(r * 0.35, r * 0.45, h, 7), { p: [x, h / 2, z], c: 0xe9e0ff });
        m.add(S.sph(r, 10, 7), { p: [x, h, z], s: [1, 0.75, 1], c: 0x46c2a0, c2: 0xb8ffe0, glow: 0.45 });
      });
    },
    (m) => {
      [
        [0, 0, 0.62, 0.34],
        [0.34, 0.14, 0.4, 0.22],
        [-0.28, 0.22, 0.32, 0.19],
        [0.06, -0.34, 0.28, 0.16]
      ].forEach(([x, z, h, r]) => {
        m.add(
          S.lathe(
            [
              [0.001, 0],
              [r * 0.42, 0.02],
              [r * 0.3, h * 0.6],
              [r * 0.34, h],
              [0.001, h]
            ],
            10
          ),
          { p: [x, 0, z], c: 0xcfc0f0, c2: 0xffffff }
        );
        m.add(
          S.lathe(
            [
              [0.001, h - 0.03],
              [r * 0.95, h - 0.06],
              [r, h + 0.03],
              [r * 0.7, h + r * 0.55],
              [0.001, h + r * 0.78]
            ],
            14
          ),
          { p: [x, 0, z], c: 0x2fb090, c2: 0xb0ffd8, glow: 0.55 }
        );
      });
    }
  ]);
  crop('sunpetal', [
    (m) => {
      stem(m, 0.75, 0.05);
      leaves(m, 5, 0.42, 0.26, 0.6, { y: 0.3 });
      m.add(S.sph(0.13, 9, 7), { p: [0, 0.82, 0], c: 0x5aa84c, c2: 0xd6e86a, sway: 0.4 });
    },
    (m) => {
      stem(m, 1.25, 0.055);
      leaves(m, 4, 0.5, 0.32, 0.5, { y: 0.35 });
      leaves(m, 3, 0.42, 0.28, 0.6, { y: 0.75, a: 0.7 });
      m.group({ p: [0, 1.36, 0.02], r: [0.35, 0, 0] }, (g) => {
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU;
          g.group({ r: [0, 0, a] }, (q) =>
            q.add(S.leaf(0.42, 0.17, 0.1, 0.2), {
              p: [0, 0.12, 0],
              r: [-Math.PI / 2, 0, 0],
              c: i % 2 ? 0xffb81f : 0xffd34a,
              c2: 0xffef8f,
              sway: 0.6
            })
          );
        }
        g.add(S.sph(0.2, 14, 9), {
          s: [1, 1, 0.45],
          p: [0, 0, 0.04],
          cf: (x, y, z) => (Math.sin(x * 60) + Math.sin(y * 60) > 0.4 ? S.C(0x8a5423) : S.C(0x5a3212)),
          sway: 0.6
        });
      });
    }
  ]);
  crop('sugarpuff', [
    (m) => {
      stem(m, 0.45, 0.04, 0xf2b6d4);
      leaves(m, 6, 0.36, 0.18, 0.7, { y: 0.15, c: 0x7fc8a0, c2: 0xd6ffe0 });
      m.add(S.puff(0.14, 8, 0.25, 3, 14), { p: [0, 0.52, 0], c: 0xffc3e3, c2: 0xffffff, crease: 0xf090c4, sway: 0.4 });
    },
    (m) => {
      stem(m, 0.7, 0.05, 0xf2b6d4);
      leaves(m, 7, 0.44, 0.22, 0.55, { y: 0.15, c: 0x7fc8a0, c2: 0xd6ffe0 });
      m.add(S.puff(0.4, 12, 0.26, 4, 15), { p: [0, 0.98, 0], c: 0xff9fd2, c2: 0xffe9f6, crease: 0xe870b4, sway: 0.6 });
      m.add(S.puff(0.22, 9, 0.26, 3, 16), { p: [0.36, 0.66, 0.1], c: 0x9fd6ff, c2: 0xf0faff, crease: 0x6fb0ea, sway: 0.4 });
      m.add(S.puff(0.2, 9, 0.26, 3, 17), { p: [-0.32, 0.72, 0.12], c: 0xffe08f, c2: 0xfffbe6, crease: 0xeabf4a, sway: 0.4 });
    }
  ]);
  crop('stardrop', [
    (m) => {
      stem(m, 0.6, 0.04, 0x4a5fb0);
      leaves(m, 7, 0.42, 0.18, 0.7, { y: 0.2, c: 0x2f3f98, c2: 0x9fb4ff });
      m.add(S.sph(0.08, 8, 6), { p: [0, 0.68, 0], c: 0xb8f6ff, glow: 0.7, sway: 0.4 });
    },
    (m) => {
      m.add(
        S.tube(
          [
            [0, 0, 0],
            [0.05, 0.7, 0],
            [0.28, 1.15, 0],
            [0.5, 1.05, 0]
          ],
          0.055,
          0.025,
          7
        ),
        { c: 0x3a4aa0, c2: 0x8fa4ff, sway: (y) => y * 0.3 }
      );
      m.add(
        S.tube(
          [
            [0, 0, 0],
            [-0.08, 0.5, 0.04],
            [-0.32, 0.86, 0.05],
            [-0.5, 0.74, 0.05]
          ],
          0.045,
          0.02,
          7
        ),
        { c: 0x3a4aa0, c2: 0x8fa4ff, sway: (y) => y * 0.3 }
      );
      leaves(m, 8, 0.52, 0.2, 0.6, { c: 0x2f3f98, c2: 0x9fb4ff });
      [
        [0.5, 0.86, 0, 0.22],
        [-0.5, 0.58, 0.05, 0.18]
      ].forEach(([x, y, z, r]) => {
        m.add(
          S.lathe(
            [
              [0.001, -r],
              [r * 0.7, -r * 0.8],
              [r * 0.95, -r * 0.1],
              [r * 0.35, r * 0.75],
              [0.001, r * 1.35]
            ],
            12
          ),
          { p: [x, y, z], c: 0x7fe9ff, c2: 0xffffff, glow: 0.75, sway: 0.35 }
        );
        m.add(S.star(r * 0.6, r * 0.22, 4, r * 0.25), { p: [x, y - r * 0.1, z + r * 0.75], c: 0xfff6c0, glow: 1, sway: 0.35 });
      });
    }
  ]);

  // soil: a rounded tile with furrows, like the icon
  model(
    'plot',
    (m) => {
      const g = new THREE.BoxGeometry(1.52, 0.3, 1.52, 8, 1, 20),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const e = Math.max(Math.abs(x), Math.abs(z)) / 0.76,
          corner = Math.max(0, Math.hypot(Math.max(0, Math.abs(x) - 0.44), Math.max(0, Math.abs(z) - 0.44)) - 0.32);
        if (corner > 0) {
          const k = 1 - corner / Math.hypot(x, z);
          x *= k;
          z *= k;
        }
        if (y > 0)
          y =
            0.11 -
            Math.pow(e, 6) * 0.1 +
            (Math.cos(z * 16.5) * 0.045 + GF.noise(x * 4, 1, z * 4) * 0.035) * (1 - Math.pow(e, 5));
        else {
          x *= 1.05;
          z *= 1.05;
          y = -0.2;
        }
        p.setXYZ(i, x, y, z);
      }
      g.userData.smooth = true;
      m.add(g, { cf: (x, y) => mix(0x4a2c1a, 0xa9764a, GF.smooth(0.03, 0.165, y)), tint: 1 });
      [
        [0.48, 0.12, 0.4, 0.075],
        [-0.5, 0.13, -0.2, 0.09],
        [0.15, 0.13, -0.56, 0.07],
        [-0.3, 0.13, 0.55, 0.08],
        [0.55, 0.12, -0.35, 0.06]
      ].forEach(([x, y, z, r], i) => m.add(S.rock(r, 0, 0.3, i + 1), { p: [x, y, z], c: 0x7a4f30, c2: 0xb98a5c, tint: 1 }));
    },
    { ground: false }
  );
})((window.GF = window.GF || {}));
