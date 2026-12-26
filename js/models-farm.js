/* Galaxy Farm: buildings, farm pieces and everything at Star Market. */
(function (GF) {
  'use strict';
  const S = GF.shapes,
    { TAU, rng } = GF,
    model = GF.model,
    mix = S.mix;
  const W1 = 0x8a5a36,
    W2 = 0xb98251,
    W3 = 0x6b4226,
    STONE = 0x9a96ac,
    STONE2 = 0xc9c6d8,
    CREAM = 0xfff0d8;

  // a wall made of boards
  const planks = (m, w, h, d, n, o) => {
    for (let i = 0; i < n; i++)
      m.add(S.box((w / n) * 0.97, h, d, 0.025, 1), {
        p: [-w / 2 + ((i + 0.5) * w) / n, h / 2, 0],
        c: i % 2 ? o.a : o.b,
        jit: 0.02
      });
  };
  // a pitched roof with rows of rounded tiles
  function roof(m, w, d, h, y, c, c2, rows) {
    rows = rows || 5;
    const slope = Math.hypot(w / 2, h),
      ang = Math.atan2(h, w / 2);
    [-1, 1].forEach((side) => {
      for (let r = 0; r < rows; r++) {
        const t = (r + 0.5) / rows,
          x = side * (w / 2) * (1 - t),
          yy = y + h * t,
          cols = 4 + (r % 2);
        for (let k = 0; k < cols; k++)
          m.add(S.box((slope / rows) * 1.32, 0.12, (d / cols) * 0.98, 0.04, 2), {
            p: [x, yy + 0.02 * r, -d / 2 + ((k + 0.5) * d) / cols],
            r: [0, 0, side > 0 ? -ang + 0.07 : ang - 0.07],
            c: (k + r) % 3 === 0 ? c2 : (k + r) % 3 === 1 ? c : mix(c, c2, 0.5)
          });
      }
    });
    m.add(S.box(0.26, 0.2, d + 0.06, 0.07), { p: [0, y + h + 0.06, 0], c: c2 });
  }
  const windowPane = (m, x, y, z, ry, w, h) =>
    m.group({ p: [x, y, z], r: [0, ry || 0, 0] }, (g) => {
      g.add(S.box(w + 0.16, h + 0.16, 0.1, 0.03), { c: W3 });
      g.add(S.box(w, h, 0.12, 0.02), { c: 0x7fc9f2, c2: 0xc9ecff, glow: 0 });
      g.add(S.box(w * 0.99, h * 0.99, 0.13, 0.02), { c: 0xffd27a, glow: 2, s: [1, 1, 0.98] });
      g.add(S.box(0.05, h, 0.15, 0.01), { c: W3 });
      g.add(S.box(w, 0.05, 0.15, 0.01), { c: W3 });
      g.add(S.box(w + 0.26, 0.08, 0.2, 0.03), { p: [0, -h / 2 - 0.1, 0.05], c: W2 });
    });

  // ---------- home ----------
  model(
    'house',
    (m) => {
      m.add(S.box(3.5, 0.42, 3.0, 0.12), { p: [0, 0.02, 0], c: 0x8d88a3, c2: 0xb9b5c9 });
      for (let i = 0; i < 11; i++)
        m.add(S.box(0.34, 0.2, 0.12, 0.05, 2), {
          p: [-1.55 + i * 0.31, 0.12 + (i % 2) * 0.08, 1.5],
          c: i % 2 ? 0xa9a5bd : 0xc6c3d6
        });
      m.add(S.box(2.9, 1.75, 2.4, 0.08), { p: [0, 1.08, 0], c: 0xf0d9b0, c2: 0xfff0d2 });
      // gable ends
      [-1, 1].forEach((sd) => m.add(S.gable(3.05, 1.24, 0.16), { p: [0, 1.93, sd * 1.12], c: 0xf0d9b0, c2: 0xffefd0 }));
      [
        [-1.42, 1.18],
        [1.42, 1.18],
        [-1.42, -1.18],
        [1.42, -1.18]
      ].forEach(([x, z]) => m.add(S.box(0.22, 1.9, 0.22, 0.05), { p: [x, 1.1, z], c: W3, c2: W1 }));
      m.add(S.box(2.9, 0.16, 0.2, 0.04), { p: [0, 1.92, 1.2], c: W1 });
      roof(m, 3.9, 3.2, 1.35, 1.95, 0xb4532f, 0xd97a48, 6);
      // door, step, lamp
      m.group({ p: [0, 0, 1.2] }, (g) => {
        g.add(S.box(0.94, 1.5, 0.12, 0.05), { p: [0, 0.98, 0.02], c: W3 });
        planks(g, 0.76, 1.32, 0.16, 4, { a: 0xa86a3a, b: 0xc4844c });
      });
      m.add(S.sph(0.06, 8, 6), { p: [0.26, 0.92, 1.33], c: 0xffd257 });
      m.add(S.box(1.3, 0.2, 0.55, 0.06), { p: [0, 0.1, 1.72], c: 0xb0acc4, c2: 0xd6d3e2 });
      windowPane(m, 0.95, 1.2, 1.2, 0, 0.46, 0.5);
      windowPane(m, -0.95, 1.2, 1.2, 0, 0.46, 0.5);
      windowPane(m, 1.45, 1.2, 0, Math.PI / 2, 0.6, 0.5);
      windowPane(m, 0, 2.62, 1.2, 0, 0.32, 0.32);
      [0.95, -0.95].forEach((x) => {
        m.add(S.box(0.62, 0.17, 0.2, 0.04), { p: [x, 0.8, 1.38], c: W1 });
        for (let i = 0; i < 4; i++) {
          m.add(S.sph(0.075, 7, 5), { p: [x - 0.21 + i * 0.14, 0.95, 1.4], c: [0xff6f9f, 0xffd257, 0xff9ac4, 0xffffff][i] });
          m.add(S.leaf(0.15, 0.08, 0.2), {
            p: [x - 0.2 + i * 0.14, 0.86, 1.42],
            r: [-0.6, i, 0],
            order: 'YXZ',
            c: 0x4fae4c,
            c2: 0x9be56e
          });
        }
      });
      // chimney
      m.add(S.box(0.46, 1.3, 0.46, 0.06), { p: [0.92, 3.05, -0.55], c: 0x8f8aa5, c2: 0xb9b5c9 });
      m.add(S.box(0.6, 0.18, 0.6, 0.05), { p: [0.92, 3.68, -0.55], c: 0x7a7590 });
      m.add(
        S.tube(
          [
            [0.62, 1.62, 1.3],
            [0.62, 1.75, 1.5],
            [0.62, 1.7, 1.62]
          ],
          0.025,
          0.025,
          5
        ),
        { c: 0x3d3550 }
      );
      m.add(S.box(0.16, 0.2, 0.16, 0.03), { p: [0.62, 1.54, 1.62], c: 0xffd98a, glow: 2 });
    },
    { ground: 0.8 }
  );

  model('crate', (m) => {
    [
      [0, 0.72, 0],
      [0, -0.72, 0],
      [0.72, 0, 1],
      [-0.72, 0, 1]
    ].forEach(([x, z, r]) =>
      m.group({ p: [x, 0, z], r: [0, r ? Math.PI / 2 : 0, 0] }, (g) => {
        for (let k = 0; k < 3; k++)
          g.add(S.box(1.5, 0.3, 0.1, 0.035, 2), { p: [0, 0.2 + k * 0.33, 0], c: k % 2 ? 0xb07a48 : 0xc48d58, jit: 0.02 });
      })
    );
    [
      [-0.7, -0.7],
      [0.7, -0.7],
      [-0.7, 0.7],
      [0.7, 0.7]
    ].forEach(([x, z]) => m.add(S.box(0.2, 1.16, 0.2, 0.04), { p: [x, 0.54, z], c: W3, c2: W1 }));
    m.add(S.box(1.36, 0.1, 1.36, 0.03), { p: [0, 0.12, 0], c: 0x5a3820 });
    m.add(S.box(0.1, 1.5, 0.1, 0.03), { p: [0.78, 1.3, -0.72], c: W1 });
    m.group({ p: [0.78, 1.95, -0.66] }, (g) => {
      g.add(S.box(0.84, 0.5, 0.09, 0.04), { c: 0xffe3a6, c2: 0xfff3d0 });
      g.add(S.cyl(0.15, 0.15, 0.06, 14), { p: [0, 0, 0.05], r: [Math.PI / 2, 0, 0], c: 0xffc02e, c2: 0xffe27a });
      g.add(S.star(0.1, 0.045, 5, 0.03), { p: [0, 0, 0.09], c: 0xfff6d0 });
    });
  });
  model('chest', (m) => {
    m.add(S.box(1.5, 0.75, 1.0, 0.08), { p: [0, 0.36, 0], c: 0x9a5f34, c2: 0xc08450 });
    const lid = new THREE.CylinderGeometry(0.5, 0.5, 1.5, 14, 1, false, 0, Math.PI);
    m.add(lid, { p: [0, 0.74, 0], r: [0, 0, Math.PI / 2], s: [0.82, 1, 1], c: 0xb5703c, c2: 0xd79a62 });
    [-0.58, 0, 0.58].forEach((x) => {
      m.add(S.box(0.16, 0.8, 1.06, 0.04), { p: [x, 0.36, 0], c: 0xe0a92e, c2: 0xffd866 });
      m.add(new THREE.CylinderGeometry(0.535, 0.535, 0.16, 14, 1, false, 0, Math.PI), {
        p: [x, 0.74, 0],
        r: [0, 0, Math.PI / 2],
        s: [0.82, 1, 1],
        c: 0xe0a92e,
        c2: 0xffd866
      });
    });
    m.add(S.box(0.32, 0.34, 0.14, 0.05), { p: [0, 0.66, 0.53], c: 0xffe08a, c2: 0xfff6c8 });
    m.add(S.sph(0.045, 6, 5), { p: [0, 0.67, 0.61], c: 0x5a3a18 });
  });

  // two rails between two posts, like the icon
  model('fence', (m) => {
    [-0.7, 0.7].forEach((x, i) => {
      m.add(S.box(0.24, 1.24, 0.24, 0.05), { p: [x, 0.42, 0], r: [0, i * 0.2, 0], c: W3, c2: W2, jit: 0.03 });
      m.add(S.cone(0.17, 0.16, 4), { p: [x, 1.1, 0], r: [0, Math.PI / 4 + i * 0.2, 0], c: 0xc99560, flat: true });
    });
    [0.38, 0.78].forEach((y, i) =>
      m.add(S.box(1.42, 0.17, 0.11, 0.035), {
        p: [0, y, 0],
        r: [0, 0, i ? 0.03 : -0.025],
        c: i ? 0xb98251 : 0xa9724a,
        c2: 0xcf9a68
      })
    );
  });

  // ---------- the star beacon that every wild world has ----------
  model('beacon', (m) => {
    m.add(S.cyl(0.95, 1.1, 0.3, 8), { p: [0, 0.08, 0], c: 0x8d88a3, c2: 0xb9b5c9, flat: true });
    m.add(S.cyl(0.66, 0.78, 0.26, 8), { p: [0, 0.32, 0], c: 0xa09bb6, c2: 0xcbc8da, flat: true });
    m.add(
      S.lathe(
        [
          [0.001, 0.4],
          [0.34, 0.42],
          [0.24, 0.7],
          [0.18, 1.3],
          [0.26, 1.62],
          [0.36, 1.72],
          [0.001, 1.74]
        ],
        8
      ),
      { c: 0x6f6a8c, c2: 0xb4b0cc, flat: true }
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      m.add(S.box(0.08, 0.34, 0.05, 0.02), {
        p: [Math.cos(a) * 0.24, 0.98, Math.sin(a) * 0.24],
        r: [0, -a, 0],
        c: 0xffe08a,
        glow: 0.8
      });
    }
  });
  model(
    'beacon_gem',
    (m) => {
      m.add(S.ico(0.36, 0), { s: [0.8, 1.25, 0.8], flat: true, c: 0xb0b0b0, c2: 0xffffff, tint: 1, glow: 0.55 });
    },
    { ground: false }
  );

  // ---------- things you build ----------
  model('sprinkler', (m) => {
    m.add(S.cyl(0.26, 0.34, 0.16, 10), { p: [0, 0.06, 0], c: 0x7f8aa8, c2: 0xb4bfda });
    m.add(S.cyl(0.075, 0.09, 0.62, 8), { p: [0, 0.42, 0], c: 0x8f9ab8, c2: 0xd6deef });
    m.add(S.sph(0.15, 10, 8), { p: [0, 0.76, 0], c: 0x4aa6e8, c2: 0xbfe8ff });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      m.add(
        S.tube(
          [
            [Math.cos(a) * 0.1, 0.78, Math.sin(a) * 0.1],
            [Math.cos(a) * 0.34, 0.86, Math.sin(a) * 0.34],
            [Math.cos(a + 0.3) * 0.46, 0.94, Math.sin(a + 0.3) * 0.46]
          ],
          0.045,
          0.055,
          6
        ),
        { c: 0xffc93a, c2: 0xffe68a }
      );
    }
  });
  model('trough', (m) => {
    [-0.32, 0.32].forEach((z) =>
      m.add(S.box(1.8, 0.42, 0.12, 0.04), { p: [0, 0.38, z], r: [z > 0 ? 0.16 : -0.16, 0, 0], c: 0xa9724a, c2: 0xcf9a68 })
    );
    [-0.9, 0.9].forEach((x) => {
      m.add(S.box(0.13, 0.5, 0.78, 0.04), { p: [x, 0.38, 0], c: W1, c2: W2 });
      [-0.3, 0.3].forEach((z) => m.add(S.box(0.14, 0.5, 0.14, 0.03), { p: [x, 0.1, z], c: W3 }));
    });
    m.add(S.box(1.72, 0.08, 0.6, 0.03), { p: [0, 0.2, 0], c: 0x5a3820 });
  });
  model(
    'trough_hay',
    (m) => {
      const r = rng(6);
      m.add(S.box(1.6, 0.2, 0.56, 0.09), { p: [0, 0.1, 0], c: 0xd9a93a, c2: 0xffe07a });
      for (let i = 0; i < 26; i++)
        m.add(S.box(0.34, 0.03, 0.03, 0.01, 1), {
          p: [(r() - 0.5) * 1.5, 0.19 + r() * 0.08, (r() - 0.5) * 0.5],
          r: [r(), r() * 6, r() * 0.8 - 0.4],
          c: r() > 0.5 ? 0xffe68a : 0xe0b448
        });
    },
    { outline: false, ground: false }
  );
  model('lantern', (m) => {
    m.add(S.cyl(0.2, 0.26, 0.14, 8), { p: [0, 0.05, 0], c: 0x6f6a8c, c2: 0x9a96b4 });
    m.add(S.box(0.13, 1.7, 0.13, 0.03), { p: [0, 0.85, 0], c: W3, c2: W2 });
    m.add(
      S.tube(
        [
          [0, 1.62, 0],
          [0.18, 1.78, 0],
          [0.4, 1.68, 0]
        ],
        0.04,
        0.035,
        6
      ),
      { c: W3 }
    );
    m.group({ p: [0.4, 1.38, 0] }, (g) => {
      g.add(S.cone(0.2, 0.16, 6), { p: [0, 0.24, 0], c: 0x3d3550, flat: true });
      g.add(S.cyl(0.13, 0.15, 0.3, 6), { c: 0xffb347, c2: 0xffe8a0, glow: 1.9, flat: true });
      g.add(S.cyl(0.17, 0.15, 0.06, 6), { p: [0, -0.17, 0], c: 0x3d3550, flat: true });
    });
  });
  model('pad', (m) => {
    m.add(S.cyl(1.36, 1.5, 0.2, 20), { p: [0, 0.03, 0], c: 0x6a64a0, c2: 0x9a94d0 });
    m.add(S.cyl(1.16, 1.2, 0.1, 20), { p: [0, 0.16, 0], c: 0x4a4488, c2: 0x5f58a8 });
    m.add(S.star(0.98, 0.45, 5, 0.1), { p: [0, 0.2, 0], r: [-Math.PI / 2, 0, 0], c: 0xffc93a, c2: 0xfff2a8, glow: 0.65 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.63;
      m.add(S.crystal(0.11, 0.55, 0.4), {
        p: [Math.cos(a) * 1.28, 0.08, Math.sin(a) * 1.28],
        c: 0x7fb4ff,
        c2: 0xffffff,
        glow: 0.55
      });
    }
  });
  model('flowerbed', (m) => {
    [
      [0, 0.52, 0],
      [0, -0.52, 0],
      [0.78, 0, 1],
      [-0.78, 0, 1]
    ].forEach(([x, z, r]) =>
      m.add(S.box(r ? 1.14 : 1.66, 0.28, 0.13, 0.04), {
        p: [x, 0.12, z],
        r: [0, r ? Math.PI / 2 : 0, 0],
        c: 0xb07a48,
        c2: 0xd6a066
      })
    );
    m.add(S.box(1.5, 0.22, 0.98, 0.05), { p: [0, 0.1, 0], c: 0x5a3722, c2: 0x7a4f30 });
    const cs = [0xff6f9f, 0xffd257, 0x8fb8ff, 0xffffff, 0xd98af0, 0xff9a55];
    for (let i = 0; i < 12; i++) {
      const x = -0.6 + (i % 4) * 0.4,
        z = -0.32 + Math.floor(i / 4) * 0.32,
        h = 0.36 + ((i * 7) % 5) * 0.06;
      m.add(S.cyl(0.018, 0.022, h, 5), { p: [x, 0.18 + h / 2, z], c: 0x4f9a44, sway: 0.2 });
      m.add(S.leaf(0.2, 0.09, 0.1), { p: [x, 0.24, z], r: [-0.7, i, 0], order: 'YXZ', c: 0x4fae4c, c2: 0xa6ee7a, sway: 0.15 });
      for (let k = 0; k < 5; k++)
        m.add(S.sph(0.065, 6, 4), {
          p: [x + Math.cos(k * 1.257) * 0.08, 0.2 + h, z + Math.sin(k * 1.257) * 0.08],
          s: [1, 0.6, 1],
          c: cs[(i * 5) % 6],
          sway: 0.35
        });
      m.add(S.sph(0.05, 6, 5), { p: [x, 0.23 + h, z], c: 0xffe27a, sway: 0.35 });
    }
  });
  model('hive', (m) => {
    [
      [-0.3, -0.3],
      [0.3, -0.3],
      [-0.3, 0.3],
      [0.3, 0.3]
    ].forEach(([x, z]) => m.add(S.box(0.1, 0.5, 0.1, 0.03), { p: [x, 0.2, z], c: W3 }));
    m.add(S.box(0.86, 0.1, 0.86, 0.03), { p: [0, 0.46, 0], c: W2 });
    m.add(
      S.lathe(
        [
          [0.001, 0.5],
          [0.4, 0.5],
          [0.47, 0.6],
          [0.44, 0.72],
          [0.47, 0.8],
          [0.42, 0.93],
          [0.43, 1.0],
          [0.34, 1.13],
          [0.34, 1.19],
          [0.2, 1.3],
          [0.001, 1.36]
        ],
        16
      ),
      { c: 0xe09a22, c2: 0xffd35c }
    );
    m.add(S.cyl(0.1, 0.1, 0.06, 10), { p: [0, 0.68, 0.45], r: [Math.PI / 2, 0, 0], c: 0x3d2510 });
    m.add(S.box(0.3, 0.05, 0.16, 0.02), { p: [0, 0.55, 0.52], c: W2 });
  });
  model(
    'shed',
    (m) => {
      m.add(S.box(3.3, 0.3, 2.9, 0.08), { p: [0, 0.04, 0], c: 0x8d88a3, c2: 0xb9b5c9 });
      m.group({ p: [0, 0.15, 1.2] }, (g) => planks(g, 3.0, 1.9, 0.12, 9, { a: 0xc23b36, b: 0xd95048 }));
      m.group({ p: [0, 0.15, -1.2] }, (g) => planks(g, 3.0, 1.9, 0.12, 9, { a: 0xb13330, b: 0xc94540 }));
      [-1.45, 1.45].forEach((x) =>
        m.group({ p: [x, 0.15, 0], r: [0, Math.PI / 2, 0] }, (g) => planks(g, 2.4, 1.9, 0.12, 7, { a: 0xb93834, b: 0xd04a44 }))
      );
      [-1, 1].forEach((sd) => m.add(S.gable(3.1, 1.2, 0.16), { p: [0, 2.0, sd * 1.14], c: 0xc23b36, c2: 0xe0645a }));
      // white trim, crossed doors
      [
        [-1.47, 1.22],
        [1.47, 1.22],
        [-1.47, -1.22],
        [1.47, -1.22]
      ].forEach(([x, z]) => m.add(S.box(0.2, 2.0, 0.2, 0.04), { p: [x, 1.1, z], c: 0xfff4e6 }));
      m.group({ p: [0, 0.95, 1.28] }, (g) => {
        g.add(S.box(1.5, 1.6, 0.08, 0.03), { c: 0x9a2a28 });
        [-0.75, 0, 0.75].forEach((x) => g.add(S.box(0.12, 1.6, 0.13, 0.03), { p: [x, 0, 0.01], c: 0xfff4e6 }));
        [-0.74, 0.74].forEach((y) => g.add(S.box(1.6, 0.12, 0.13, 0.03), { p: [0, y, 0.01], c: 0xfff4e6 }));
        [-0.375, 0.375].forEach((x) =>
          [-1.1, 1.1].forEach((r) => g.add(S.box(0.09, 1.6, 0.1, 0.02), { p: [x, 0, 0.02], r: [0, 0, r * 0.4], c: 0xfff4e6 }))
        );
      });
      roof(m, 3.7, 3.1, 1.3, 2.0, 0x4f9a58, 0x7fc97a, 5);
      m.add(S.cyl(0.32, 0.32, 0.12, 16), { p: [0, 2.72, 1.24], r: [Math.PI / 2, 0, 0], c: 0xfff4e6 });
      m.add(S.puff(0.2, 10, 0.2, 3, 5), { p: [0, 2.72, 1.34], c: 0xffffff, crease: 0xc9c0dc });
      m.add(S.sph(0.09, 8, 6), { p: [0, 2.7, 1.52], c: 0x4a3f55 });
    },
    { ground: 0.8 }
  );
  model('windmill', (m) => {
    m.add(S.cyl(1.25, 1.4, 0.3, 10), { p: [0, 0.05, 0], c: 0x8d88a3, c2: 0xb9b5c9, flat: true });
    m.add(
      S.lathe(
        [
          [0.001, 0.15],
          [1.05, 0.18],
          [0.9, 1.3],
          [0.74, 2.5],
          [0.7, 3.0],
          [0.001, 3.02]
        ],
        10
      ),
      { c: 0xf0dcc0, c2: 0xfff6e2, flat: true }
    );
    [0.8, 1.7, 2.6].forEach((y, i) =>
      m.add(S.tor(0.98 - i * 0.12, 0.055, 6, 10), { p: [0, y, 0], r: [Math.PI / 2, 0, 0.31], c: W2 })
    );
    m.add(S.cone(0.98, 1.0, 10), { p: [0, 3.48, 0], c: 0x5a6fd0, c2: 0x93a6ff, flat: true });
    m.add(S.box(0.62, 1.1, 0.14, 0.05), { p: [0, 0.7, 0.93], r: [-0.13, 0, 0], c: 0xa86a3a, c2: 0xc4844c });
    m.add(S.cyl(0.12, 0.12, 0.7, 8), { p: [0, 2.75, 0.75], r: [Math.PI / 2, 0, 0], c: W3 });
    windowPane(m, 0, 1.85, 0.85, 0, 0.34, 0.34);
  });
  model(
    'windmill_sails',
    (m) => {
      m.add(S.sph(0.17, 10, 8), { c: 0xffc93a, c2: 0xffe68a });
      for (let i = 0; i < 4; i++)
        m.group({ r: [0, 0, (i * Math.PI) / 2] }, (g) => {
          g.add(S.box(0.1, 1.9, 0.07, 0.03), { p: [0, 0.98, 0], c: W1 });
          g.add(S.box(0.52, 1.35, 0.045, 0.02), { p: [0.27, 1.2, 0.02], r: [0, 0.18, 0], c: 0xfff3e0, c2: 0xffffff });
          for (let k = 0; k < 4; k++)
            g.add(S.box(0.52, 0.05, 0.07, 0.01), { p: [0.27, 0.65 + k * 0.36, 0.03], r: [0, 0.18, 0], c: W2 });
        });
    },
    { ground: false }
  );

  // ---------- Star Market ----------
  const stall = (cloth, cloth2, top, sign) => (m) => {
    m.add(S.box(4.0, 0.26, 3.0, 0.08), { p: [0, 0.03, 0], c: 0xb09ad0, c2: 0xd6c6ee });
    m.add(S.box(3.4, 1.9, 1.9, 0.09), { p: [0, 1.05, -0.4], c: 0xf6e2ff, c2: 0xfffaff });
    [
      [-1.68, 0.55],
      [1.68, 0.55],
      [-1.68, -1.34],
      [1.68, -1.34]
    ].forEach(([x, z]) => m.add(S.box(0.22, 2.1, 0.22, 0.05), { p: [x, 1.1, z], c: 0x7a5aa0, c2: 0xa583cc }));
    m.add(S.box(3.0, 0.95, 0.5, 0.06), { p: [0, 0.62, 0.86], c: 0xa9724a, c2: 0xcf9a68 });
    m.add(S.box(3.3, 0.13, 0.72, 0.04), { p: [0, 1.12, 0.88], c: 0xd6a066, c2: 0xf0c48c });
    m.add(S.box(2.3, 0.84, 0.1, 0.03), { p: [0, 1.62, 0.56], c: 0x4a3868 });
    // striped awning with a scalloped edge
    for (let i = 0; i < 8; i++) {
      const x = -1.75 + i * 0.5;
      m.add(S.box(0.5, 0.1, 1.35, 0.03), { p: [x, 2.18, 1.12], r: [0.34, 0, 0], c: i % 2 ? cloth : cloth2 });
      m.add(S.sph(0.25, 10, 6), { p: [x, 1.94, 1.76], s: [1, 0.85, 0.22], c: i % 2 ? cloth : cloth2 });
    }
    roof(m, 4.3, 2.7, 1.15, 2.1, top, mix(top, 0xffffff, 0.35).getHex(), 5);
    m.add(S.gable(3.5, 1.0, 0.14), { p: [0, 2.05, 0.5], c: 0xe9d3f7, c2: 0xfff6ff });
    m.group({ p: [0, 3.12, 1.52] }, (g) => {
      g.add(S.box(1.5, 0.86, 0.16, 0.08), { c: W1, c2: W2 });
      g.add(S.box(1.32, 0.68, 0.18, 0.06), { p: [0, 0, 0.02], c: 0xffe9bd, c2: 0xfff7e2 });
      sign(g);
    });
    [-1.95, 1.95].forEach((x) => {
      m.add(S.box(0.14, 0.24, 0.14, 0.03), { p: [x, 1.7, 1.55], c: 0xffd98a, glow: 1.9 });
      m.add(S.cone(0.14, 0.13, 4), { p: [x, 1.88, 1.55], r: [0, Math.PI / 4, 0], c: 0x4a3868, flat: true });
    });
  };
  const goods = (m, list) => list.forEach(([x, r, c, c2]) => m.add(S.sph(r, 9, 7), { p: [x, 1.18 + r * 0.8, 0.9], c, c2 }));
  model(
    'shop_pip',
    (m) => {
      stall(0x4fb86a, 0xfff6ea, 0x4a9e8a, (g) => {
        g.add(
          S.lathe(
            [
              [0.001, -0.26],
              [0.13, -0.12],
              [0.19, 0.06],
              [0.001, 0.14]
            ],
            10
          ),
          { p: [0, 0, 0.14], c: 0xf27a1a, c2: 0xffa53f }
        );
        for (let i = 0; i < 3; i++)
          g.add(S.leaf(0.2, 0.09, 0.1), {
            p: [0, 0.12, 0.14],
            r: [-1.3, (i - 1) * 0.9, 0],
            order: 'YXZ',
            c: 0x4fae4c,
            c2: 0x9be56e
          });
      })(m);
      goods(m, [
        [-1.2, 0.16, 0xe23423, 0xff7a55],
        [-0.9, 0.15, 0xe23423, 0xff7a55],
        [-0.45, 0.2, 0xff9f3d, 0xffc46a],
        [0.1, 0.17, 0xc968d6, 0xf3c9ff],
        [0.55, 0.16, 0xffd93b, 0xfff0a0],
        [0.95, 0.19, 0x6fc04f, 0xb9f08a],
        [1.3, 0.15, 0xe23423, 0xff7a55]
      ]);
    },
    { ground: 0.85 }
  );
  model(
    'shop_purl',
    (m) => {
      stall(0xc77fe0, 0xfff0fb, 0x9a62c8, (g) => {
        g.add(S.sph(0.22, 12, 9), {
          p: [-0.05, 0, 0.12],
          cf: (x, y, z) => (Math.sin(x * 40 + y * 26) > 0 ? S.C(0xff8fc0) : S.C(0xffb9da))
        });
        [0.5, -0.4].forEach((r) => g.add(S.cyl(0.018, 0.018, 0.66, 5), { p: [0.05, 0.05, 0.26], r: [0, 0, r], c: 0xb98251 }));
      })(m);
      goods(m, [
        [-1.2, 0.2, 0xffffff, 0xffffff],
        [-0.8, 0.2, 0xf0c987, 0xffe6b8],
        [-0.4, 0.2, 0xb9c4ff, 0xe0e6ff],
        [0.0, 0.2, 0xa9f5ea, 0xddfff8],
        [0.4, 0.2, 0xffb9e0, 0xffe0f2],
        [0.8, 0.2, 0xffd34d, 0xffeea0],
        [1.2, 0.2, 0x8a72d8, 0xc0aef5]
      ]);
    },
    { ground: 0.85 }
  );
  model(
    'shop_bolt',
    (m) => {
      stall(0xff9a45, 0xfff3e0, 0x6a6f8a, (g) => {
        g.add(S.cyl(0.2, 0.2, 0.1, 8), { p: [0, 0, 0.12], r: [Math.PI / 2, 0, 0], c: 0x8a90a8, c2: 0xc6ccdf, flat: true });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          g.add(S.box(0.09, 0.09, 0.1, 0.02), { p: [Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0.12], r: [0, 0, a], c: 0xa6acc2 });
        }
        g.add(S.cyl(0.08, 0.08, 0.12, 8), { p: [0, 0, 0.14], r: [Math.PI / 2, 0, 0], c: 0x4a3868 });
      })(m);
      [-1.1, -0.3].forEach((x) => {
        m.add(S.box(0.44, 0.2, 0.3, 0.05), { p: [x, 1.28, 0.9], c: 0x6f7690, c2: 0xb9c0d8 });
        m.add(S.cyl(0.035, 0.035, 0.55, 6), { p: [x + 0.1, 1.3, 1.02], r: [Math.PI / 2, 0, 0.4], c: W2 });
      });
      m.add(S.tor(0.16, 0.05, 6, 10), { p: [0.55, 1.24, 0.95], r: [Math.PI / 2, 0, 0], c: 0xffc93a });
      m.add(S.crystal(0.1, 0.42, 0.35), { p: [1.1, 1.18, 0.9], c: 0x7fb4ff, c2: 0xffffff, glow: 0.4 });
    },
    { ground: 0.85 }
  );
  model(
    'shrine',
    (m) => {
      [
        [2.3, 0.0],
        [1.9, 0.24],
        [1.5, 0.46]
      ].forEach(([r, y], i) =>
        m.add(S.cyl(r - 0.08, r, 0.28, 10), {
          p: [0, y + 0.06, 0],
          c: i % 2 ? 0x8b84c4 : 0x746db0,
          c2: i % 2 ? 0xb8b2e8 : 0xa39cda,
          flat: true
        })
      );
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.63,
          x = Math.cos(a) * 1.72,
          z = Math.sin(a) * 1.72;
        m.add(S.cyl(0.13, 0.18, 2.3, 8), { p: [x, 1.5, z], c: 0xd6d0f8, c2: 0xffffff });
        m.add(S.cyl(0.24, 0.2, 0.14, 8), { p: [x, 2.7, z], c: 0xffc93a });
        m.add(S.crystal(0.13, 0.5, 0.45), { p: [x, 2.76, z], c: 0x8fb8ff, c2: 0xffffff, glow: 0.7 });
      }
      m.add(S.tor(1.72, 0.09, 8, 40), { p: [0, 2.72, 0], r: [Math.PI / 2, 0, 0], c: 0xffd257, c2: 0xffefa0 });
      m.add(
        S.lathe(
          [
            [0.001, 0.6],
            [0.55, 0.62],
            [0.3, 0.8],
            [0.22, 1.05],
            [0.5, 1.2],
            [0.62, 1.32],
            [0.5, 1.34],
            [0.001, 1.24]
          ],
          14
        ),
        { c: 0x9a94d0, c2: 0xe6e2ff }
      );
      m.add(S.cyl(0.46, 0.46, 0.03, 16), { p: [0, 1.31, 0], c: 0x8ff0ff, glow: 0.9 });
    },
    { ground: 0.85 }
  );
  model(
    'shrine_star',
    (m) => {
      m.add(S.star(0.5, 0.24, 5, 0.22), { c: 0xffc02e, c2: 0xfff0a0, glow: 0.7 });
    },
    { ground: false }
  );
  model('board', (m) => {
    [-0.85, 0.85].forEach((x) => m.add(S.box(0.18, 2.3, 0.18, 0.04), { p: [x, 1.0, 0], c: W3, c2: W1 }));
    m.add(S.box(2.0, 1.35, 0.14, 0.05), { p: [0, 1.4, 0.02], c: 0xa9724a, c2: 0xc98f5e });
    m.add(S.box(2.4, 0.18, 0.6, 0.05), { p: [0, 2.24, 0.06], r: [0.15, 0, 0], c: 0x9a62c8, c2: 0xc79aea });
    [
      [-0.55, 1.6, 0.1, 0xfff6dc],
      [0.1, 1.66, -0.06, 0xffe3f0],
      [0.62, 1.5, 0.08, 0xe2f6ff],
      [-0.35, 1.08, -0.08, 0xe9ffe0],
      [0.4, 1.02, 0.05, 0xfff6dc]
    ].forEach(([x, y, r, c]) => {
      m.add(S.box(0.46, 0.42, 0.04, 0.01), { p: [x, y, 0.11], r: [0, 0, r], c });
      [0.08, -0.02, -0.12].forEach((q, i) =>
        m.add(S.box(0.3 - i * 0.06, 0.035, 0.05, 0.005), { p: [x - i * 0.02, y + q, 0.115], r: [0, 0, r], c: 0x9a90b0 })
      );
      m.add(S.sph(0.035, 6, 5), { p: [x, y + 0.18, 0.14], c: 0xff5f7f });
    });
  });
  model('lamppost', (m) => {
    m.add(S.cyl(0.26, 0.34, 0.24, 8), { p: [0, 0.08, 0], c: 0x4a3868, c2: 0x6f5a96, flat: true });
    m.add(S.cyl(0.075, 0.1, 2.5, 8), { p: [0, 1.4, 0], c: 0x4a3868, c2: 0x8a72b8 });
    m.add(S.tor(0.2, 0.04, 6, 14), { p: [0, 2.6, 0], r: [Math.PI / 2, 0, 0], c: 0xffc93a });
    m.add(S.sph(0.29, 14, 10), { p: [0, 2.88, 0], c: 0xffe2a0, c2: 0xfffbe6, glow: 1.95 });
    m.add(S.cone(0.2, 0.2, 8), { p: [0, 3.22, 0], c: 0x4a3868, flat: true });
    m.add(S.star(0.12, 0.05, 5, 0.04), { p: [0, 3.42, 0], c: 0xffd257 });
  });
  model('fountain', (m) => {
    m.add(
      S.lathe(
        [
          [1.75, -0.1],
          [1.95, 0.0],
          [1.98, 0.42],
          [1.86, 0.54],
          [1.66, 0.54],
          [1.6, 0.42],
          [1.6, 0.12],
          [0.001, 0.1]
        ],
        24
      ),
      { c: 0xa89cd8, c2: 0xe6defa }
    );
    m.add(
      S.lathe(
        [
          [0.001, 0.1],
          [0.42, 0.12],
          [0.24, 0.5],
          [0.2, 1.0],
          [0.62, 1.22],
          [0.9, 1.4],
          [0.84, 1.46],
          [0.001, 1.34]
        ],
        18
      ),
      { c: 0xb7aae4, c2: 0xf3eefe }
    );
    m.add(
      S.lathe(
        [
          [0.001, 1.3],
          [0.16, 1.32],
          [0.12, 1.7],
          [0.001, 1.74]
        ],
        12
      ),
      { c: 0xcfc4f0, c2: 0xffffff }
    );
    m.add(S.star(0.32, 0.15, 5, 0.14), { p: [0, 2.02, 0], c: 0xffc93a, c2: 0xfff0a0, glow: 0.45 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      m.add(S.star(0.13, 0.06, 5, 0.05), {
        p: [Math.cos(a) * 1.99, 0.24, Math.sin(a) * 1.99],
        r: [0, Math.PI / 2 - a, 0],
        c: 0xffd257
      });
    }
  });
  model(
    'bunting',
    (m) => {
      m.add(
        S.tube(
          [
            [-2.2, 0, 0],
            [0, -0.42, 0],
            [2.2, 0, 0]
          ],
          0.022,
          0.022,
          4,
          14
        ),
        { c: 0xfff3e0 }
      );
      for (let i = 0; i < 9; i++) {
        const x = -1.92 + i * 0.48,
          y = -0.42 * (1 - (x / 2.2) * (x / 2.2));
        m.add(S.cone(0.19, 0.36, 3), {
          p: [x, y - 0.18, 0],
          r: [Math.PI, 0, 0],
          s: [1, 1, 0.16],
          c: [0xff6f9f, 0xffd257, 0x6fd0ff, 0x8fe08a][i % 4],
          flat: true,
          sway: 0.5
        });
      }
    },
    { ground: false }
  );
  model('barrel', (m) => {
    m.add(
      S.lathe(
        [
          [0.001, 0],
          [0.34, 0.01],
          [0.43, 0.42],
          [0.34, 0.86],
          [0.001, 0.87]
        ],
        14
      ),
      { cf: (x, y, z) => mix(0x9a6b42, 0xc08a58, Math.sin(Math.atan2(z, x) * 7) > 0 ? 0.9 : 0.2) }
    );
    [0.2, 0.66].forEach((y) => m.add(S.tor(0.405, 0.035, 5, 16), { p: [0, y, 0], r: [Math.PI / 2, 0, 0], c: 0x6f7690 }));
  });
  model('sacks', (m) => {
    [
      [0, 0, 0.36, 0],
      [0.5, 0.2, 0.3, 1],
      [-0.1, 0.55, 0.28, 2]
    ].forEach(([x, z, r, i]) => {
      m.add(S.sph(r, 12, 9), { p: [x, r * 0.85, z], s: [1, 1.12, 0.9], c: 0xc9a26a, c2: 0xeccf9c });
      m.add(S.cone(r * 0.5, r * 0.5, 8), { p: [x, r * 2.05, z], r: [Math.PI, 0, 0], c: 0xe0bd84 });
      m.add(S.tor(r * 0.22, 0.03, 5, 10), { p: [x, r * 1.88, z], r: [Math.PI / 2, 0, 0], c: 0xd9534f });
      if (i === 0)
        for (let k = 0; k < 2; k++)
          m.add(S.leaf(0.2, 0.1, 0.1), {
            p: [x, r * 1.0, z + r * 0.88],
            r: [-1.2, k ? 0.6 : -0.6, 0],
            order: 'YXZ',
            c: 0x4fae4c,
            c2: 0x9be56e
          });
    });
  });
  model('runpost', (m) => {
    m.add(S.cyl(0.9, 1.0, 0.18, 14), { p: [0, 0.04, 0], c: 0xff8fa8, c2: 0xffc4d2 });
    [-0.75, 0.75].forEach((x) => m.add(S.cyl(0.075, 0.09, 2.7, 8), { p: [x, 1.4, -0.1], c: 0xfff3e0, c2: 0xffffff }));
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 3; k++)
        m.add(S.box(0.19, 0.19, 0.07, 0.01, 1), {
          p: [-0.66 + i * 0.19, 2.35 + k * 0.19, -0.1],
          c: (i + k) % 2 ? 0x2b2440 : 0xffffff
        });
    m.add(S.star(0.3, 0.14, 5, 0.1), { p: [0, 3.05, -0.1], c: 0xffc93a, c2: 0xfff0a0, glow: 0.35 });
  });
  model('stone_path', (m) => {
    const r = rng(9);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4,
        q = i ? 0.42 : 0;
      m.add(S.rock(0.26 + r() * 0.08, 0, 0.2, i + 2, 0.22), {
        p: [Math.cos(a) * q, 0.02, Math.sin(a) * q],
        c: STONE,
        c2: STONE2
      });
    }
  });
  model('treasure', (m) => {
    m.add(S.box(0.9, 0.46, 0.6, 0.06), { p: [0, 0.24, 0], c: 0x6a4fb0, c2: 0x9a7fe0 });
    m.add(new THREE.CylinderGeometry(0.31, 0.31, 0.9, 12, 1, false, 0, Math.PI), {
      p: [0, 0.46, 0],
      r: [0, 0, Math.PI / 2],
      c: 0x7f62c8,
      c2: 0xb79cf5
    });
    [-0.34, 0.34].forEach((x) => {
      m.add(S.box(0.1, 0.5, 0.64, 0.03), { p: [x, 0.24, 0], c: 0xffc93a, c2: 0xffe68a });
      m.add(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 12, 1, false, 0, Math.PI), {
        p: [x, 0.46, 0],
        r: [0, 0, Math.PI / 2],
        c: 0xffc93a,
        c2: 0xffe68a
      });
    });
    m.add(S.star(0.15, 0.07, 5, 0.06), { p: [0, 0.42, 0.34], c: 0xfff0a0, glow: 0.5 });
  });
  model('treasure_open', (m) => {
    m.add(S.box(0.9, 0.46, 0.6, 0.06), { p: [0, 0.24, 0], c: 0x6a4fb0, c2: 0x9a7fe0 });
    m.add(new THREE.CylinderGeometry(0.31, 0.31, 0.9, 12, 1, false, 0, Math.PI), {
      p: [0, 0.6, -0.36],
      r: [-1.2, 0, Math.PI / 2],
      c: 0x7f62c8,
      c2: 0xb79cf5
    });
    m.add(S.box(0.78, 0.06, 0.48, 0.02), { p: [0, 0.47, 0], c: 0x2b2050 });
    [-0.34, 0.34].forEach((x) => m.add(S.box(0.1, 0.5, 0.64, 0.03), { p: [x, 0.24, 0], c: 0xffc93a, c2: 0xffe68a }));
  });
  // a ring of light that marks the next stop in a star run, or where you will land
  model(
    'ring',
    (m) => {
      m.add(S.tor(1, 0.09, 6, 36), { c: 0xffffff, tint: 1, glow: 1 });
    },
    { shadow: false, ground: false, outline: false }
  );
  model(
    'arrow',
    (m) => {
      m.add(S.cone(0.34, 0.55, 4), { r: [Math.PI, 0, 0], c: 0xffd257, c2: 0xfff3b0, flat: true, glow: 0.6 });
    },
    { shadow: false, ground: false }
  );
})((window.GF = window.GF || {}));
