/* Galaxy Farm: your farmer, the market folk, every breed of sheep, tools, fish and small items. */
(function (GF) {
  'use strict';
  const S = GF.shapes,
    D = GF.data,
    { TAU, rng } = GF,
    model = GF.model,
    mix = S.mix;
  const INK = 0x1c1428;

  // ---------- the farmer (tinted with your suit colour) ----------
  const T1 = { c: 0xb9b9b9, c2: 0xffffff, tint: 1 };
  model(
    'bean',
    (m) => {
      m.add(
        S.lathe(
          [
            [0.001, 0.02],
            [0.27, 0.04],
            [0.38, 0.18],
            [0.42, 0.45],
            [0.41, 0.8],
            [0.385, 1.08],
            [0.3, 1.3],
            [0.16, 1.42],
            [0.001, 1.46]
          ],
          20
        ),
        T1
      );
    },
    { ground: 0.86 }
  );
  // face sits on the front (+Z)
  const face = (m, y, z, k) => {
    k = k || 1;
    [-1, 1].forEach((s) => {
      m.add(S.sph(0.062 * k, 10, 8), { p: [s * 0.135 * k, y, z], s: [0.85, 1.35, 0.5], c: INK });
      m.add(S.sph(0.021 * k, 6, 5), { p: [s * 0.135 * k + 0.018, y + 0.035 * k, z + 0.03 * k], c: 0xffffff, glow: 0.6 });
      m.add(S.sph(0.06 * k, 8, 5), { p: [s * 0.235 * k, y - 0.085 * k, z - 0.045 * k], s: [1, 0.6, 0.35], c: 0xff6f9a });
    });
    m.add(S.tor(0.05 * k, 0.014 * k, 5, 10, Math.PI), { p: [0, y - 0.055 * k, z + 0.032 * k], r: [0, 0, Math.PI], c: INK });
  };
  model('bean_face', (m) => face(m, 1.02, 0.365), { outline: false, ground: false, shadow: false });
  model(
    'bean_blink',
    (m) => {
      [-1, 1].forEach((s) => {
        m.add(S.box(0.1, 0.024, 0.03, 0.01), { p: [s * 0.135, 1.02, 0.375], c: INK });
        m.add(S.sph(0.06, 8, 5), { p: [s * 0.235, 0.935, 0.32], s: [1, 0.6, 0.35], c: 0xff6f9a });
      });
      m.add(S.tor(0.05, 0.014, 5, 10, Math.PI), { p: [0, 0.965, 0.397], r: [0, 0, Math.PI], c: INK });
    },
    { outline: false, ground: false, shadow: false }
  );
  model(
    'bean_arm',
    (m) => {
      m.add(
        S.tube(
          [
            [0, 0, 0],
            [0.09, -0.14, 0],
            [0.12, -0.3, 0]
          ],
          0.095,
          0.105,
          8
        ),
        Object.assign({}, T1, { c: 0xd9d9d9 })
      );
    },
    { ground: false }
  );
  model(
    'bean_foot',
    (m) => {
      m.add(S.sph(0.17, 11, 8), { p: [0, 0.09, 0.05], s: [0.9, 0.68, 1.25], c: 0xa9a9a9, c2: 0xe6e6e6, tint: 1 });
    },
    { ground: false }
  );
  model(
    'backpack',
    (m) => {
      m.add(S.box(0.52, 0.56, 0.26, 0.1), { p: [0, 0.72, -0.44], c: 0x8a5a36, c2: 0xc08450 });
      m.add(S.box(0.54, 0.2, 0.3, 0.08), { p: [0, 0.95, -0.44], c: 0xa86a3a, c2: 0xd79a62 });
      m.add(S.box(0.13, 0.13, 0.06, 0.03), { p: [0, 0.83, -0.59], c: 0xffd257 });
      m.add(S.cyl(0.13, 0.13, 0.62, 10), { p: [0, 1.1, -0.44], r: [0, 0, Math.PI / 2], c: 0x6fc0e8, c2: 0xb9e8ff });
      // straps: round the shoulders, clear of the face
      const on = (deg, y, r) => [Math.sin((deg * Math.PI) / 180) * r, y, Math.cos((deg * Math.PI) / 180) * r];
      const strap = [
        on(152, 1.12, 0.37),
        on(112, 1.13, 0.375),
        on(78, 1.02, 0.4),
        on(60, 0.84, 0.41),
        on(56, 0.66, 0.42),
        on(72, 0.52, 0.42),
        on(110, 0.47, 0.42),
        on(150, 0.5, 0.42)
      ];
      [-1, 1].forEach((s) =>
        m.add(
          S.tube(
            strap.map((p) => [p[0] * s, p[1], p[2]]),
            0.036,
            0.036,
            6
          ),
          { c: 0x7a4a2a, c2: 0x9a6338 }
        )
      );
    },
    { ground: false }
  );

  // ---------- hats ----------
  const hat = (id, fn) => model('hat_' + id, (m) => m.group({ p: [0, 1.32, 0] }, fn), { ground: false });
  hat('straw', (m) => {
    m.add(
      S.lathe(
        [
          [0.72, 0.0],
          [0.62, 0.03],
          [0.34, 0.05],
          [0.32, 0.26],
          [0.2, 0.34],
          [0.001, 0.36]
        ],
        20
      ),
      { cf: (x, y, z) => mix(0xd9a441, 0xffe08a, (Math.sin(Math.hypot(x, z) * 46 + y * 30) + 1) / 2) }
    );
    m.add(
      S.lathe(
        [
          [0.001, -0.03],
          [0.4, -0.03],
          [0.72, 0.0]
        ],
        20
      ),
      { c: 0xb98630 }
    );
    m.add(S.tor(0.33, 0.045, 6, 20), { p: [0, 0.09, 0], r: [Math.PI / 2, 0, 0], c: 0xe2504a });
  });
  hat('beanie', (m) => {
    m.add(
      S.lathe(
        [
          [0.001, 0.0],
          [0.38, 0.0],
          [0.4, 0.06],
          [0.36, 0.2],
          [0.22, 0.34],
          [0.001, 0.4]
        ],
        18
      ),
      { cf: (x, y, z) => (y < 0.1 ? S.C(0xfff3e0) : Math.sin(y * 48) > 0 ? S.C(0x6fc0e8) : S.C(0x4a9ed6)) }
    );
    m.add(S.puff(0.13, 10, 0.25, 3, 7), { p: [0, 0.46, 0], c: 0xffffff, crease: 0xc9c0dc });
  });
  hat('flower', (m) => {
    m.add(S.tor(0.34, 0.045, 6, 20), { p: [0, 0.04, 0], r: [Math.PI / 2, 0, 0], c: 0x4fae4c, c2: 0x9be56e });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU,
        c = [0xff6f9f, 0xffd257, 0xffffff, 0x9fb8ff][i % 4];
      for (let k = 0; k < 5; k++)
        m.add(S.sph(0.05, 6, 4), {
          p: [
            Math.cos(a) * 0.36 + Math.cos(k * 1.257) * 0.055 * -Math.sin(a),
            0.07 + Math.sin(k * 1.257) * 0.055,
            Math.sin(a) * 0.36 + Math.cos(k * 1.257) * 0.055 * Math.cos(a)
          ],
          c
        });
      m.add(S.sph(0.035, 6, 4), { p: [Math.cos(a) * 0.4, 0.07, Math.sin(a) * 0.4], c: 0xffc93a });
    }
  });
  hat('ears', (m) => {
    m.add(S.tor(0.3, 0.03, 5, 16, Math.PI), { p: [0, 0.0, 0], c: 0xfff3e0 });
    [-1, 1].forEach((s) => {
      m.add(S.sph(0.15, 10, 7), { p: [s * 0.36, 0.12, 0], r: [0, 0, s * -1.0], s: [0.65, 1.35, 0.5], c: 0x4a3f55 });
      m.add(S.sph(0.09, 8, 6), { p: [s * 0.37, 0.11, 0.05], r: [0, 0, s * -1.0], s: [0.6, 1.3, 0.35], c: 0xffb3c6 });
    });
    m.add(S.puff(0.2, 10, 0.22, 3, 4), { p: [0, 0.13, 0.05], c: 0xffffff, crease: 0xd8cfe0 });
  });
  hat('cowboy', (m) => {
    const g = S.lathe(
        [
          [0.7, 0.05],
          [0.55, 0.0],
          [0.34, 0.03],
          [0.31, 0.3],
          [0.19, 0.36],
          [0.001, 0.29]
        ],
        22
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        r = Math.hypot(x, z);
      if (r > 0.4) p.setY(i, p.getY(i) + Math.pow(Math.abs(x) / 0.7, 2) * 0.2);
    }
    g.userData.smooth = true;
    m.add(g, { c: 0xb97f45, c2: 0xe0a868 });
    m.add(
      S.lathe(
        [
          [0.001, -0.02],
          [0.35, -0.02]
        ],
        18
      ),
      { c: 0x8a5a30 }
    );
    m.add(S.tor(0.325, 0.035, 6, 20), { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], c: 0x5f3a25 });
    m.add(S.star(0.08, 0.035, 5, 0.03), { p: [0, 0.1, 0.36], c: 0xffd257 });
  });
  hat('antennae', (m) => {
    m.add(S.tor(0.31, 0.03, 5, 16, Math.PI), { p: [0, -0.02, 0], c: 0x5a3a18 });
    [-1, 1].forEach((s) => {
      m.add(
        S.tube(
          [
            [s * 0.12, 0.26, 0],
            [s * 0.18, 0.46, 0],
            [s * 0.34, 0.6, 0.04]
          ],
          0.022,
          0.018,
          5
        ),
        { c: 0x5a3a18 }
      );
      m.add(S.sph(0.075, 9, 7), { p: [s * 0.36, 0.63, 0.04], c: 0xffc93a, c2: 0xffee9a });
    });
  });
  hat('mushroom', (m) => {
    const pr = [
      [0.001, 0.0],
      [0.5, 0.0],
      [0.56, 0.09],
      [0.44, 0.3],
      [0.2, 0.42],
      [0.001, 0.45]
    ];
    m.add(S.lathe(pr, 20), { c: 0xd4304a, c2: 0xff7a7a });
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        q = i ? 0.2 + (i % 3) * 0.13 : 0,
        y = S.yOn(pr.slice(2), q);
      m.add(S.sph(0.075, 8, 5), {
        p: [Math.cos(a) * q, y, Math.sin(a) * q],
        s: [1, 0.4, 1],
        r: [Math.sin(a) * q * 2, 0, -Math.cos(a) * q * 2],
        c: 0xfff6e6
      });
    }
  });
  hat('crystal', (m) => {
    m.add(S.tor(0.33, 0.045, 6, 22), { p: [0, 0.05, 0], r: [Math.PI / 2, 0, 0], c: 0xd6d9f5, c2: 0xffffff });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + Math.PI / 2;
      m.add(S.crystal(0.075, i ? (i % 2 ? 0.3 : 0.38) : 0.5, 0.4), {
        p: [Math.cos(a) * 0.33, 0.05, Math.sin(a) * 0.33],
        r: [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2],
        c: 0x7a8cff,
        c2: 0xf0f3ff,
        glow: 0.4
      });
    }
  });
  hat('halo', (m) => {
    m.add(S.tor(0.34, 0.05, 7, 26), { p: [0, 0.42, 0], r: [Math.PI / 2 - 0.2, 0, 0], c: 0x9ff0ff, c2: 0xffffff, glow: 0.9 });
    m.add(S.star(0.12, 0.05, 5, 0.05), { p: [0.34, 0.44, 0.02], c: 0xffe68a, glow: 0.9 });
  });
  hat('star', (m) => {
    m.add(
      S.lathe(
        [
          [0.36, 0.0],
          [0.38, 0.05],
          [0.36, 0.14],
          [0.3, 0.14],
          [0.3, 0.0]
        ],
        20
      ),
      { c: 0xffb81f, c2: 0xffe68a }
    );
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + Math.PI / 2;
      m.add(S.star(i ? 0.12 : 0.19, i ? 0.055 : 0.085, 5, 0.05), {
        p: [Math.cos(a) * 0.35, i ? 0.24 : 0.3, Math.sin(a) * 0.35],
        r: [0, Math.PI / 2 - a, 0],
        c: 0xffc93a,
        c2: 0xfff6c8,
        glow: 0.45
      });
    }
  });
  // market folk
  hat('apron', (m) => {
    m.add(
      S.lathe(
        [
          [0.001, -0.02],
          [0.37, -0.02],
          [0.38, 0.06],
          [0.34, 0.2],
          [0.2, 0.3],
          [0.001, 0.33]
        ],
        18
      ),
      { c: 0x3f8f5a, c2: 0x7fd98a }
    );
    m.add(S.box(0.5, 0.05, 0.3, 0.02), { p: [0, 0.03, 0.4], r: [0.15, 0, 0], c: 0x3f8f5a, c2: 0x62b878 });
    m.add(S.box(0.62, 0.62, 0.05, 0.02), { p: [0, -0.86, 0.4], c: 0xfff6ea });
    m.add(S.box(0.3, 0.2, 0.05, 0.02), { p: [0, -0.9, 0.44], c: 0xe9d9c4 });
  });
  hat('bun', (m) => {
    m.add(S.puff(0.36, 16, 0.12, 4, 8, 0.7), { p: [0, 0.04, -0.06], c: 0xe9e4f2, c2: 0xffffff, crease: 0xb9b0cc });
    m.add(S.puff(0.19, 10, 0.15, 3, 9), { p: [0, 0.32, -0.1], c: 0xe9e4f2, c2: 0xffffff, crease: 0xb9b0cc });
    [0.6, -0.6].forEach((r) => m.add(S.cyl(0.016, 0.016, 0.62, 5), { p: [0, 0.32, -0.1], r: [0, 0, r], c: 0xe2a24a }));
    [-1, 1].forEach((s) => m.add(S.tor(0.095, 0.016, 5, 16), { p: [s * 0.135, -0.3, 0.41], c: 0xffc93a }));
    m.add(S.box(0.09, 0.02, 0.02, 0.005), { p: [0, -0.29, 0.42], c: 0xffc93a });
    m.add(S.tor(0.4, 0.09, 7, 18), { p: [0, -0.72, 0], r: [Math.PI / 2, 0, 0], c: 0xff8fc0, c2: 0xffc4de });
  });
  hat('goggles', (m) => {
    m.add(S.tor(0.35, 0.04, 5, 20), { p: [0, -0.06, 0], r: [Math.PI / 2, 0, 0], c: 0x6a4a30 });
    [-1, 1].forEach((s) => {
      m.add(S.cyl(0.12, 0.13, 0.09, 14), { p: [s * 0.13, 0.0, 0.34], r: [Math.PI / 2 - 0.5, 0, 0], c: 0xc98a2b, c2: 0xffd36b });
      m.add(S.cyl(0.085, 0.085, 0.1, 14), {
        p: [s * 0.13, 0.01, 0.35],
        r: [Math.PI / 2 - 0.5, 0, 0],
        c: 0x8fe6ff,
        c2: 0xe6fbff
      });
    });
    m.add(
      S.tube(
        [
          [0.2, 0.05, -0.1],
          [0.24, 0.3, -0.1],
          [0.22, 0.44, -0.08]
        ],
        0.02,
        0.02,
        5
      ),
      { c: 0x8a90a8 }
    );
    m.add(S.sph(0.06, 8, 6), { p: [0.22, 0.48, -0.08], c: 0xff5f5f, glow: 0.7 });
    m.add(S.box(0.66, 0.16, 0.5, 0.05), { p: [0, -0.95, 0.12], c: 0x7a5236 });
    m.add(S.box(0.09, 0.3, 0.06, 0.02), { p: [0.24, -1.05, 0.38], c: 0x9aa3bd });
  });
  hat('stars', (m) => {
    m.add(S.cone(0.4, 0.86, 18), { p: [0, 0.36, 0], r: [-0.12, 0, 0], c: 0x3a3f98, c2: 0x7f92f0 });
    m.add(S.tor(0.4, 0.06, 6, 20), { p: [0, -0.04, 0.05], r: [Math.PI / 2 - 0.12, 0, 0], c: 0xffd257 });
    [
      [0.1, 0.2, 0.3],
      [-0.16, 0.36, 0.2],
      [0.06, 0.52, 0.1]
    ].forEach((p, i) => m.add(S.star(0.075 - i * 0.012, 0.03, 5, 0.03), { p, r: [-0.4, 0, i], c: 0xffe68a, glow: 0.6 }));
    m.add(S.star(0.12, 0.055, 5, 0.05), { p: [0, 0.82, -0.1], c: 0xffe68a, glow: 0.8 });
    m.add(
      S.lathe(
        [
          [0.62, -1.2],
          [0.5, -0.7],
          [0.36, -0.42]
        ],
        18
      ),
      { p: [0, 0, -0.06], cf: (x, y, z) => mix(0x3a3f98, 0x7f92f0, y + 1.2) }
    );
  });
  hat('bunny', (m) => {
    [-1, 1].forEach((s) => {
      m.add(S.sph(0.13, 10, 8), {
        p: [s * 0.15, 0.38, 0],
        r: [0, 0, s * -0.16],
        s: [0.72, 2.6, 0.5],
        c: 0xff8fa8,
        c2: 0xffc4d2
      });
      m.add(S.sph(0.08, 8, 6), { p: [s * 0.155, 0.38, 0.045], r: [0, 0, s * -0.16], s: [0.62, 2.7, 0.35], c: 0xfff0f4 });
    });
    m.add(S.tor(0.4, 0.065, 6, 20), { p: [0, -0.12, 0], r: [Math.PI / 2, 0, 0], c: 0xffffff });
    m.add(S.star(0.09, 0.04, 5, 0.03), { p: [0, -0.1, 0.43], c: 0xffc93a });
  });
  hat('turban', (m) => {
    m.add(S.puff(0.42, 12, 0.12, 4, 5, 0.72), { p: [0, 0.12, 0], c: 0x7a4fd0, c2: 0xb79cf5, crease: 0x4a2f8a });
    m.add(S.sph(0.1, 10, 8), { p: [0, 0.16, 0.36], c: 0xff5f7f, c2: 0xffb3c0, glow: 0.3 });
    m.add(S.leaf(0.5, 0.16, 0.3), { p: [0, 0.3, 0.3], r: [-1.45, 0.2, 0], order: 'YXZ', c: 0x4fd0c0, c2: 0xd6fff6 });
  });

  // ---------- tools, held in the right hand (the handle runs up +Y from the grip) ----------
  const WOOD1 = 0x8a5a36,
    WOOD2 = 0xc08a58,
    IRON = 0x8a90a8,
    IRON2 = 0xdfe4f2;
  const tier = (id, col, col2, fn) => {
    model('t_' + id, fn(IRON, IRON2, 0), { ground: false });
    model('t_' + id + '_1', fn(0x4a9ed6, 0xb9ecff, 0.15), { ground: false });
    model('t_' + id + '_2', fn(0xe0901f, 0xfff0a0, 0.35), { ground: false });
  };
  tier('hoe', 0, 0, (a, b, gl) => (m) => {
    m.add(S.cyl(0.035, 0.04, 1.25, 7), { p: [0, 0.35, 0], c: WOOD1, c2: WOOD2 });
    m.add(S.box(0.1, 0.1, 0.2, 0.03), { p: [0, 0.96, 0.07], c: a });
    m.add(S.box(0.34, 0.05, 0.3, 0.02), { p: [0, 0.9, 0.27], r: [0.75, 0, 0], c: a, c2: b, glow: gl });
  });
  tier('hammer', 0, 0, (a, b, gl) => (m) => {
    m.add(S.cyl(0.04, 0.045, 1.0, 7), { p: [0, 0.28, 0], c: WOOD1, c2: WOOD2 });
    m.add(S.box(0.28, 0.3, 0.6, 0.06), { p: [0, 0.82, 0], c: a, c2: b, glow: gl });
    [-0.27, 0.27].forEach((z) => m.add(S.box(0.33, 0.35, 0.1, 0.04), { p: [0, 0.82, z], c: b }));
    m.add(S.star(0.1, 0.045, 5, 0.03), { p: [0.15, 0.82, 0], r: [0, Math.PI / 2, 0], c: 0xffd257 });
  });
  tier('shears', 0, 0, (a, b, gl) => (m) => {
    [-1, 1].forEach((s) => {
      m.add(S.leaf(0.52, 0.17, 0, 0.1, 5, 0.025), {
        p: [s * 0.03, 0.12, 0],
        r: [-Math.PI / 2, 0, s * 0.18],
        c: a,
        c2: b,
        glow: gl
      });
      m.add(S.tor(0.12, 0.035, 6, 14), { p: [s * 0.13, -0.1, 0], c: 0xe2504a, c2: 0xff9a8a });
    });
    m.add(S.sph(0.045, 7, 5), { p: [0, 0.12, 0.03], c: 0xffd257 });
  });
  tier('rod', 0, 0, (a, b, gl) => (m) => {
    m.add(
      S.tube(
        [
          [0, -0.3, 0],
          [0, 0.6, 0.06],
          [0, 1.35, 0.36]
        ],
        0.035,
        0.012,
        6,
        12
      ),
      { c: gl ? a : 0xb98251, c2: gl ? b : 0xecc48a, glow: gl }
    );
    m.add(S.cyl(0.05, 0.05, 0.34, 8), { p: [0, -0.18, 0], c: 0x5f3a25 });
    m.add(S.cyl(0.09, 0.09, 0.08, 12), { p: [0.07, 0.08, 0], r: [0, 0, Math.PI / 2], c: 0x4a9ed6, c2: 0xb9ecff });
  });
  model(
    't_water',
    (m) => {
      m.add(S.cyl(0.22, 0.25, 0.4, 14), { p: [0, 0.05, 0.1], c: 0x3f8fd0, c2: 0x8fd4ff });
      m.add(S.tor(0.235, 0.028, 5, 16), { p: [0, 0.25, 0.1], r: [Math.PI / 2, 0, 0], c: 0xd6efff });
      m.add(
        S.tube(
          [
            [0, -0.05, 0.28],
            [0, 0.12, 0.5],
            [0, 0.32, 0.66]
          ],
          0.05,
          0.035,
          7
        ),
        { c: 0x3f8fd0, c2: 0x8fd4ff }
      );
      m.add(S.cone(0.11, 0.1, 10), { p: [0, 0.36, 0.7], r: [-2.35, 0, 0], c: 0xd6efff });
      m.add(S.tor(0.19, 0.03, 6, 14, Math.PI), { p: [0, 0.24, 0.1], r: [0, Math.PI / 2, 0], c: 0x2f78b8 });
      m.add(S.cyl(0.19, 0.19, 0.02, 14), { p: [0, 0.24, 0.1], c: 0x9ff0ff, glow: 0.25 });
    },
    { ground: false }
  );
  model(
    't_brush',
    (m) => {
      m.add(S.box(0.2, 0.52, 0.09, 0.04), { p: [0, 0.18, 0], c: 0xc77fe0, c2: 0xf0c4ff });
      m.add(S.box(0.24, 0.3, 0.08, 0.02), { p: [0, 0.26, 0.09], c: 0xfff0d2, c2: 0xe0c89a });
    },
    { ground: false }
  );
  model(
    't_seed',
    (m) => {
      m.add(S.sph(0.2, 12, 9), { p: [0, 0.05, 0.05], s: [1, 1.15, 0.85], c: 0xc9a26a, c2: 0xeccf9c });
      m.add(S.cone(0.13, 0.14, 9), { p: [0, 0.3, 0.05], r: [Math.PI, 0, 0], c: 0xe0bd84 });
      m.add(S.tor(0.07, 0.022, 5, 10), { p: [0, 0.24, 0.05], r: [Math.PI / 2, 0, 0], c: 0x4fae4c });
      m.add(S.leaf(0.18, 0.09, 0.1), { p: [0, 0.03, 0.22], r: [-1.2, 0.5, 0], order: 'YXZ', c: 0x4fae4c, c2: 0x9be56e });
      m.add(S.leaf(0.18, 0.09, 0.1), { p: [0, 0.03, 0.22], r: [-1.2, -0.5, 0], order: 'YXZ', c: 0x4fae4c, c2: 0x9be56e });
    },
    { ground: false }
  );
  model(
    't_fence',
    (m) => {
      [-0.1, 0, 0.1].forEach((x, i) =>
        m.add(S.box(0.09, 0.95, 0.09, 0.02), {
          p: [x, 0.25, i === 1 ? 0.07 : 0],
          r: [0.05 * i, 0, 0.04 * (i - 1)],
          c: WOOD1,
          c2: WOOD2
        })
      );
      m.add(S.tor(0.17, 0.028, 5, 12), { p: [0, 0.2, 0.02], r: [Math.PI / 2, 0, 0], c: 0xfff0d2 });
    },
    { ground: false }
  );
  model(
    't_build',
    (m) => {
      m.add(S.cyl(0.075, 0.075, 0.62, 12), { p: [0, 0.18, 0], r: [0, 0, 0.25], c: 0x3f8fd0, c2: 0x9fd8ff });
      [0.18 - 0.3, 0.18 + 0.3].forEach((y, i) =>
        m.add(S.cyl(0.078, 0.078, 0.05, 12), { p: [i ? -0.074 : 0.074, y, 0], r: [0, 0, 0.25], c: 0xffffff })
      );
      m.add(S.tor(0.085, 0.018, 5, 12), { p: [0, 0.18, 0], r: [Math.PI / 2, 0.25, 0], c: 0xffd257 });
    },
    { ground: false }
  );
  model(
    't_hand',
    (m) => {
      m.add(S.sph(0.16, 12, 9), { p: [0, 0.05, 0], s: [1, 1.05, 0.62], c: 0xffe9c4, c2: 0xffffff });
      [-0.1, -0.035, 0.035, 0.1].forEach((x, i) =>
        m.add(
          S.tube(
            [
              [x, 0.12, 0],
              [x * 1.3, 0.3 - Math.abs(i - 1.5) * 0.025, 0]
            ],
            0.042,
            0.038,
            6
          ),
          { c: 0xfff3dc, c2: 0xffffff }
        )
      );
      m.add(
        S.tube(
          [
            [0.12, 0.0, 0],
            [0.24, 0.1, 0.01]
          ],
          0.045,
          0.04,
          6
        ),
        { c: 0xffe9c4 }
      );
      m.add(S.cyl(0.14, 0.15, 0.12, 12), { p: [0, -0.16, 0], s: [1, 1, 0.75], c: 0xe2504a, c2: 0xff8f7f });
    },
    { ground: false }
  );
  model(
    't_whistle',
    (m) => {
      m.add(S.cyl(0.19, 0.19, 0.17, 18), { r: [Math.PI / 2, 0, 0], c: 0xffb81f, c2: 0xffe68a });
      m.add(S.box(0.34, 0.13, 0.16, 0.03), { p: [0.24, 0.115, 0], c: 0xffb81f, c2: 0xffe68a });
      m.add(S.box(0.1, 0.05, 0.17, 0.01), { p: [0.14, 0.17, 0], c: 0x5a3a18 });
      m.add(S.tor(0.07, 0.022, 5, 12), { p: [-0.23, 0.05, 0], c: 0xfff6d0 });
      m.add(S.star(0.1, 0.045, 5, 0.02), { p: [0, 0, 0.09], c: 0xfff6d0 });
    },
    { ground: false }
  );

  // ---------- sheep ----------
  // Each breed is a body of wool (full and freshly shorn), a head and legs. Faces +Z. The body sits around y = 0.72.
  Object.keys(D.BREEDS).forEach((id) => {
    const b = D.BREEDS[id],
      shaggy = b.shaggy,
      dark = b.crease;
    const extras = {
      embers: (m, r) => {
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4,
            e = 0.35 + (i % 3) * 0.35;
          m.add(S.crystal(0.055, 0.2, 0.7, 5), {
            p: [Math.cos(a) * Math.cos(e) * r * 0.92, Math.sin(e) * r * 0.86, Math.sin(a) * Math.cos(e) * r * 0.92],
            r: [Math.sin(a) * (1.3 - e), 0, -Math.cos(a) * (1.3 - e)],
            c: 0xff5a1f,
            c2: 0xffd257,
            glow: 0.95
          });
        }
      },
      crystals: (m, r) => {
        [
          [0, 0.34, 0, 0],
          [0.24, 0.24, 0.1, -0.5],
          [-0.24, 0.25, 0.05, 0.5],
          [0.05, 0.26, -0.3, 0],
          [-0.08, 0.22, 0.26, 0.1]
        ].forEach(([x, h, z, rz], i) =>
          m.add(S.crystal(0.085, h + 0.12, 0.45), {
            p: [x, r * 0.78, z],
            r: [z * -1.4, i, rz],
            c: 0x7f92ff,
            c2: 0xffffff,
            glow: 0.45
          })
        );
      },
      fins: (m, r) => {
        for (let i = 0; i < 4; i++)
          m.add(S.leaf(0.34 - i * 0.04, 0.22, 0.3, 0.1), {
            p: [0, r * 0.82 - i * i * 0.03, 0.2 - i * 0.24],
            r: [-1.1, 0, 0],
            c: 0x2f9fb8,
            c2: 0x9ff6ff
          });
        for (let i = 0; i < 6; i++) {
          const a = i * 2.4;
          m.add(S.sph(0.05 + (i % 3) * 0.02, 8, 6), {
            p: [Math.cos(a) * r * 0.98, 0.1 + (i % 3) * 0.16, Math.sin(a) * r * 0.98],
            c: 0xe6ffff,
            glow: 0.35
          });
        }
      },
      flowers: (m, r) => {
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4,
            e = 0.25 + (i % 3) * 0.42,
            x = Math.cos(a) * Math.cos(e) * r * 0.97,
            y = Math.sin(e) * r * 0.9,
            z = Math.sin(a) * Math.cos(e) * r * 0.97,
            c = [0xffffff, 0xffb3d1, 0xffe68a][i % 3];
          for (let k = 0; k < 5; k++)
            m.add(S.sph(0.045, 6, 4), { p: [x + Math.cos(k * 1.257) * 0.055, y + 0.03, z + Math.sin(k * 1.257) * 0.055], c });
          m.add(S.sph(0.036, 6, 4), { p: [x, y + 0.055, z], c: 0xffc93a });
        }
        m.add(S.leaf(0.24, 0.14, 0.2), { p: [0.05, r * 0.86, 0], r: [-0.9, 0.6, 0], order: 'YXZ', c: 0x4fae4c, c2: 0xbdf58a });
        m.add(S.leaf(0.24, 0.14, 0.2), { p: [0.05, r * 0.86, 0], r: [-0.9, -2.2, 0], order: 'YXZ', c: 0x4fae4c, c2: 0xbdf58a });
      },
      icicles: (m, r) => {
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          m.add(S.cone(0.05, 0.2 + (i % 3) * 0.05, 5), {
            p: [Math.cos(a) * r * 0.82, -r * 0.62, Math.sin(a) * r * 0.82],
            r: [Math.PI, 0, 0],
            c: 0x9fdcff,
            c2: 0xffffff,
            flat: true,
            glow: 0.2
          });
        }
      },
      mushrooms: (m, r) => {
        [
          [0.12, 0.05, 0.17, 0x46d0a8],
          [-0.24, 0.1, 0.13, 0xff8fd0],
          [0.02, -0.3, 0.14, 0xffd27a],
          [0.32, 0.22, 0.1, 0x46d0a8]
        ].forEach(([x, z, q, c]) => {
          const y = Math.sqrt(Math.max(0.05, r * r * 0.9 - x * x - z * z)) * 0.95;
          m.add(S.cyl(q * 0.35, q * 0.42, q * 1.3, 7), { p: [x, y + q * 0.35, z], c: 0xf3ecff });
          m.add(S.sph(q, 10, 6), { p: [x, y + q * 1.0, z], s: [1, 0.62, 1], c, c2: 0xffffff, glow: 0.6 });
        });
      },
      bee: (m, r) => {
        [-1, 1].forEach((s) =>
          m.add(S.leaf(0.44, 0.3, 0.1, 0.1), {
            p: [s * 0.16, r * 0.72, -0.05],
            r: [-0.75, s * 1.15 + Math.PI, 0],
            order: 'YXZ',
            c: 0xd6f3ff,
            c2: 0xffffff,
            glow: 0.2
          })
        );
      },
      swirl: (m, r) => {
        const r2 = rng(3),
          cs = [0xff5f9f, 0x7fd0ff, 0xffe066, 0xffffff, 0x9be58a];
        for (let i = 0; i < 24; i++) {
          const a = r2() * TAU,
            e = r2() * 1.3 - 0.1;
          m.add(S.box(0.035, 0.035, 0.11, 0.015, 1), {
            p: [Math.cos(a) * Math.cos(e) * r * 0.98, Math.sin(e) * r * 0.92, Math.sin(a) * Math.cos(e) * r * 0.98],
            r: [r2() * 3, r2() * 3, 0],
            c: cs[i % 5]
          });
        }
        m.add(S.sph(0.11, 10, 8), { p: [0, r * 1.02, 0], c: 0xe0264f, c2: 0xff8fa8 });
      },
      stars: (m, r) => {
        for (let i = 0; i < 15; i++) {
          const a = i * 2.399,
            e = -0.3 + (i % 5) * 0.38,
            q = i % 4 === 0;
          const x = Math.cos(a) * Math.cos(e),
            y = Math.sin(e),
            z = Math.sin(a) * Math.cos(e);
          m.group({ p: [x * r * 0.99, y * r * 0.92, z * r * 0.99], r: [0, Math.PI / 2 - a, 0] }, (g) =>
            g.add(S.star(q ? 0.1 : 0.055, q ? 0.035 : 0.02, 4, 0.03), {
              r: [-e, 0, i],
              c: i % 3 ? 0xffffff : 0xffe9a0,
              glow: 1
            })
          );
        }
      },
      mist: (m, r) => {
        [
          [0.5, 0.1, 0.2, 0.18],
          [-0.46, 0.22, -0.1, 0.2],
          [0.1, 0.62, -0.32, 0.17]
        ].forEach(([x, y, z, q], i) =>
          m.add(S.puff(q, 9, 0.25, 3, i + 3, 0.7), { p: [x, y, z], c: 0xffffff, crease: 0xc9c2e0, glow: 0.15 })
        );
      },
      pearls: (m, r) => {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          m.add(S.sph(0.062, 9, 7), {
            p: [Math.cos(a) * r * 0.7, 0.18 + Math.sin(a * 2) * 0.04, Math.sin(a) * r * 0.35 + 0.42],
            c: 0xffe9f2,
            c2: 0xffffff,
            glow: 0.25
          });
        }
      },
      blossoms: (m, r) => {
        for (let i = 0; i < 13; i++) {
          const a = i * 2.4,
            e = -0.1 + (i % 4) * 0.4,
            x = Math.cos(a) * Math.cos(e) * r * 0.99,
            y = Math.sin(e) * r * 0.92,
            z = Math.sin(a) * Math.cos(e) * r * 0.99;
          for (let k = 0; k < 5; k++)
            m.add(S.sph(0.042, 6, 4), {
              p: [x + Math.cos(k * 1.257) * 0.05, y + 0.02, z + Math.sin(k * 1.257) * 0.05],
              c: i % 2 ? 0xff7fa8 : 0xffffff
            });
          m.add(S.sph(0.03, 5, 4), { p: [x, y + 0.05, z], c: 0xffd84a });
        }
      },
      corona: (m, r) => {
        m.add(S.tor(r * 1.12, 0.045, 7, 34), { p: [0, 0.05, -0.02], c: 0xffb42e, c2: 0xfff0a0, glow: 1 });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          m.group({ p: [0, 0.05, -0.02], r: [0, 0, a] }, (g) =>
            g.add(S.cone(0.05, i % 2 ? 0.18 : 0.28, 4), { p: [0, r * 1.12 + 0.1, 0], c: 0xffb42e, c2: 0xfff0a0, glow: 1 })
          );
        }
      },
      gold: (m, r) => {
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4,
            e = 0.1 + (i % 3) * 0.45;
          m.group(
            {
              p: [Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r * 0.95, Math.sin(a) * Math.cos(e) * r],
              r: [0, Math.PI / 2 - a, 0]
            },
            (g) => g.add(S.star(0.09, 0.03, 4, 0.03), { r: [-e, 0, 0], c: 0xffffff, glow: 1 })
          );
        }
      }
    };
    const rainbow = [0xff7f8f, 0xffb35c, 0xffe066, 0x8fe08a, 0x7fc8ff, 0xc79aff];
    const coat = (m, r, n, amp, seed, isLean) => {
      const o = {
        p: [0, 0.72, 0],
        s: [0.96, 0.9, 1.06],
        c: S.shade(b.coat, 0.84),
        c2: b.coat,
        crease: isLean ? mix(b.coat, dark, 0.35) : dark
      };
      if (b.extra === 'rainbow') {
        delete o.crease;
        o.cf = (x, y, z, t, cr) =>
          mix(
            mix(0xffffff, rainbow[((Math.floor((z / r + 1) * 3) % 6) + 6) % 6], 0.78),
            dark,
            (1 - GF.smooth(0, 0.7, cr)) * 0.5
          );
      }
      if (b.extra === 'bee') {
        delete o.crease;
        o.cf = (x, y, z, t, cr) =>
          mix(Math.sin((z / r) * 6.2 + 0.6) > 0.25 ? 0x7a4a1c : b.coat, dark, (1 - GF.smooth(0, 0.7, cr)) * 0.55);
      }
      if (b.extra === 'embers') {
        delete o.crease;
        o.cf = (x, y, z, t, cr) =>
          mix(mix(0x35303c, 0x6a5f6f, t), 0xff6a1f, (1 - GF.smooth(0, 0.42, cr)) * (isLean ? 0.35 : 0.95));
      }
      m.add(S.puff(r, n, amp, isLean ? 4 : 8, seed, shaggy && !isLean ? 0.98 : 1), o);
      m.add(S.puff(r * 0.26, 7, 0.25, 3, 4), { p: [0, 0.8, -r * 1.0], c: b.coat, crease: dark });
      if (shaggy && !isLean)
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          m.add(S.leaf(0.46, 0.24, -0.1, 0.3, 4, 0.03), {
            p: [Math.cos(a) * r * 0.78, 0.6, Math.sin(a) * r * 0.86],
            r: [1.15, Math.PI / 2 - a, 0],
            order: 'YXZ',
            c: b.coat,
            c2: mix(b.coat, dark, 0.5)
          });
        }
      if (b.extra && extras[b.extra]) m.group({ p: [0, 0.72, 0] }, (g) => extras[b.extra](g, r));
    };
    model('sheep_' + id, (m) => coat(m, 0.78, 17, 0.3, 13), { ground: 0.8 });
    model('sheep_' + id + '_lean', (m) => coat(m, 0.52, 18, 0.05, 13, true), { ground: 0.8 });
    // head: long soft muzzle, ears, big eyes, a tuft of wool between the ears
    model(
      'sheephead_' + id,
      (m) => {
        const f = b.face,
          f2 = mix(f, 0xffffff, 0.22);
        m.add(S.sph(0.27, 14, 11), { p: [0, 0.02, 0.06], s: [0.92, 1.02, 1.12], c: f, c2: f2 });
        m.add(S.sph(0.185, 12, 9), {
          p: [0, -0.07, 0.27],
          s: [1, 0.86, 0.95],
          c: mix(f, 0xffffff, 0.12),
          c2: mix(f, 0xffffff, 0.34)
        });
        [-1, 1].forEach((s) => {
          m.add(S.sph(0.082, 11, 9), { p: [s * 0.125, 0.075, 0.27], s: [0.9, 1.2, 0.6], c: 0xffffff });
          m.add(S.sph(0.05, 9, 7), { p: [s * 0.12, 0.07, 0.315], s: [0.9, 1.25, 0.5], c: INK });
          m.add(S.sph(0.017, 5, 4), { p: [s * 0.12 + 0.016, 0.1, 0.338], c: 0xffffff, glow: 0.8 });
          m.add(S.sph(0.018, 5, 4), { p: [s * 0.055, -0.06, 0.435], c: INK });
          m.add(S.leaf(0.34, 0.2, -0.25, 0.35, 5, 0.03), {
            p: [s * 0.2, 0.12, 0.02],
            r: [0.12, s * 1.62, 0],
            order: 'YXZ',
            c: f2,
            c2: mix(f, 0xffb3c6, 0.45)
          });
          m.add(S.sph(0.05, 7, 5), { p: [s * 0.2, -0.045, 0.27], s: [1, 0.6, 0.4], c: 0xff8fab });
          if (b.horn === 'spiral') {
            const pts = [];
            for (let i = 0; i <= 9; i++) {
              const a = -0.6 + i * 0.62,
                q = 0.2 - i * 0.011;
              pts.push([s * (0.2 + i * 0.022), 0.1 + Math.sin(a) * q, -0.03 - Math.cos(a) * q + 0.1]);
            }
            m.add(S.tube(pts, 0.075, 0.018, 7, 22), {
              cf: (x, y, z) => mix(b.hornCol, 0xffffff, (Math.sin(y * 60 + z * 60) + 1) * 0.18)
            });
          }
          if (b.horn === 'crescent')
            m.add(
              S.tube(
                [
                  [s * 0.1, 0.24, 0.02],
                  [s * 0.26, 0.4, 0],
                  [s * 0.24, 0.6, 0.02],
                  [s * 0.1, 0.7, 0.04]
                ],
                0.065,
                0.014,
                7,
                14
              ),
              { c: b.hornCol, c2: 0xffffff, glow: 0.45 }
            );
          if (b.extra === 'fins')
            m.add(S.leaf(0.3, 0.26, 0.2, 0.1), {
              p: [s * 0.2, 0.18, -0.02],
              r: [-0.6, s * 1.9, 0],
              order: 'YXZ',
              c: 0x2f9fb8,
              c2: 0x9ff6ff
            });
          if (b.extra === 'bee') {
            m.add(
              S.tube(
                [
                  [s * 0.07, 0.25, 0.06],
                  [s * 0.12, 0.42, 0.08],
                  [s * 0.2, 0.5, 0.13]
                ],
                0.016,
                0.014,
                5
              ),
              { c: 0x4a2f14 }
            );
            m.add(S.sph(0.045, 7, 5), { p: [s * 0.21, 0.51, 0.14], c: 0x4a2f14 });
          }
        });
        m.add(S.puff(0.2, 8, 0.28, 4, 6, 0.8), {
          p: [0, 0.25, 0.02],
          c: b.coat,
          crease: b.extra === 'embers' ? 0xff7a2e : dark
        });
        if (b.extra === 'flowers') m.add(S.sph(0.05, 7, 5), { p: [0.12, 0.36, 0.08], c: 0xffc93a });
        if (b.extra === 'icicles') m.add(S.sph(0.045, 8, 6), { p: [0, -0.05, 0.445], c: 0x9fe8ff, glow: 0.4 });
      },
      { ground: false }
    );
    model(
      'sheeplid_' + id,
      (m) => {
        [-1, 1].forEach((s) => {
          m.add(S.sph(0.088, 11, 9), { p: [s * 0.125, 0.075, 0.27], s: [0.92, 1.2, 0.64], c: mix(b.face, 0xffffff, 0.16) });
          m.add(S.box(0.13, 0.02, 0.03, 0.008), { p: [s * 0.125, 0.045, 0.325], r: [0, s * 0.2, 0], c: INK });
        });
      },
      { ground: false, outline: false, shadow: false }
    );
    model(
      'sheepleg_' + id,
      (m) => {
        m.add(S.cyl(0.075, 0.07, 0.34, 7), { p: [0, -0.15, 0], c: b.leg, c2: mix(b.leg, 0xffffff, 0.12) });
        m.add(S.sph(0.085, 8, 5), { p: [0, -0.32, 0.015], s: [1, 0.6, 1.15], c: S.shade(b.leg, 0.6) });
      },
      { ground: false }
    );
  });

  // ---------- small shiny things ----------
  model('bit', (m) => m.add(S.star(0.24, 0.115, 5, 0.1), { c: 0xffc93a, c2: 0xfff6c0, glow: 0.75, tint: 1 }), {
    ground: false,
    shadow: false
  });
  const bug = (c1, c2) => (m) => {
    m.add(S.sph(0.05, 7, 5), { s: [0.7, 0.7, 2.0], c: 0x3b2f4a });
    [-1, 1].forEach((s) => {
      m.add(S.leaf(0.22, 0.2, 0, 0.05, 4, 0.008), { p: [s * 0.02, 0.02, 0.03], r: [0, s * 1.15, 0], c: c1, c2, glow: 0.15 });
      m.add(S.leaf(0.16, 0.15, 0, 0.05, 4, 0.008), { p: [s * 0.02, 0.02, -0.04], r: [0, s * 2.0, 0], c: c1, c2, glow: 0.15 });
    });
  };
  model('butterfly', bug(0xffffff, 0xffffff), { ground: false, shadow: false, outline: false });
  model(
    'bee',
    (m) => {
      m.add(S.sph(0.1, 10, 8), { s: [0.9, 0.9, 1.3], cf: (x, y, z) => (Math.sin(z * 60) > 0 ? S.C(0xffc93a) : S.C(0x4a2f14)) });
      [-1, 1].forEach((s) =>
        m.add(S.leaf(0.17, 0.1, 0, 0, 3, 0.008), { p: [s * 0.03, 0.08, 0], r: [-0.4, s * 1.4, 0], order: 'YXZ', c: 0xe6f6ff })
      );
      m.add(S.sph(0.015, 5, 4), { p: [0.04, 0.03, 0.12], c: INK });
      m.add(S.sph(0.015, 5, 4), { p: [-0.04, 0.03, 0.12], c: INK });
    },
    { ground: false, shadow: false }
  );
  model(
    'duck',
    (m) => {
      m.add(S.sph(0.26, 14, 10), { p: [0, 0.12, 0], s: [0.85, 0.72, 1.2], c: 0xffd23b, c2: 0xfff0a0 });
      m.add(S.leaf(0.2, 0.18, 0.7), { p: [0, 0.16, -0.24], r: [-0.4, Math.PI, 0], order: 'YXZ', c: 0xffd23b, c2: 0xfff0a0 });
      m.add(S.sph(0.155, 12, 9), { p: [0, 0.38, 0.17], c: 0xffd84a, c2: 0xfff3b0 });
      m.add(S.box(0.13, 0.045, 0.14, 0.02), { p: [0, 0.355, 0.33], c: 0xff8a2b });
      [-1, 1].forEach((s) => {
        m.add(S.sph(0.024, 6, 5), { p: [s * 0.075, 0.42, 0.29], c: INK });
        m.add(S.leaf(0.3, 0.17, 0.3), {
          p: [s * 0.2, 0.2, 0.1],
          r: [-0.2, Math.PI + s * -0.2, s * 0.5],
          order: 'YXZ',
          c: 0xf5bf2a,
          c2: 0xffe27a
        });
      });
    },
    { ground: false }
  );

  // ---------- fish ----------
  const fish = (c1, c2, fin, o) => (m) => {
    o = o || {};
    const L = o.len || 1,
      H = o.h || 1;
    m.add(
      S.lathe(
        [
          [0.001, -0.5],
          [0.07, -0.42],
          [0.2, -0.12],
          [0.235, 0.12],
          [0.17, 0.36],
          [0.001, 0.5]
        ],
        14
      ),
      {
        r: [Math.PI / 2, 0, 0],
        s: [0.62, L, H],
        cf: (x, y, z, t) => {
          const st = o.stripes ? (Math.sin(y * 24) > 0.35 ? 0.65 : 0) : 0;
          return mix(mix(c2, c1, GF.smooth(-0.16, 0.14, z)), fin, st);
        },
        glow: o.glow || 0
      }
    );
    m.group({ p: [0, 0, -0.46 * L] }, (g) => {
      g.add(S.leaf(0.34, 0.2, 0, 0.1), { r: [-0.6, Math.PI, 0], order: 'YXZ', c: fin, c2: c2, glow: o.glow || 0 });
      g.add(S.leaf(0.34, 0.2, 0, 0.1), { r: [0.6, Math.PI, 0], order: 'YXZ', c: fin, c2: c2, glow: o.glow || 0 });
    });
    m.add(S.leaf(0.36, 0.2, 0.2, 0), { p: [0, 0.18 * H, 0.12], r: [-0.95, Math.PI, 0], order: 'YXZ', c: fin, c2 });
    [-1, 1].forEach((s) => {
      m.add(S.leaf(0.2, 0.13, 0.1, 0), {
        p: [s * 0.12, -0.05, 0.12],
        r: [0.3, Math.PI - s * 0.8, 0],
        order: 'YXZ',
        c: fin,
        c2
      });
      m.add(S.sph(0.06, 9, 7), { p: [s * 0.095, 0.05, 0.31 * L], s: [0.55, 1, 1], c: 0xffffff });
      m.add(S.sph(0.034, 7, 5), { p: [s * 0.122, 0.052, 0.325 * L], s: [0.5, 1, 1], c: INK });
    });
    if (o.more) o.more(m);
  };
  const F = {
    minnow: fish(0x7fb0d0, 0xe6f6ff, 0x5a8fb8, { h: 0.8 }),
    starbass: fish(0x3f6fd0, 0xbfe0ff, 0xffd257, {
      more: (m) => m.add(S.star(0.08, 0.035, 5, 0.03), { p: [0.14, 0.03, 0.02], r: [0, Math.PI / 2, 0], c: 0xffe68a })
    }),
    voideel: (m) => {
      m.add(
        S.tube(
          [
            [0, 0.05, 0.5],
            [0.14, 0.02, 0.2],
            [-0.12, 0, -0.1],
            [0.12, 0.02, -0.4],
            [0, 0.05, -0.65]
          ],
          0.12,
          0.03,
          9,
          26
        ),
        { c: 0x3a2a78, c2: 0x9a6ff0, glow: 0.15 }
      );
      m.add(S.sph(0.135, 11, 8), { p: [0, 0.05, 0.52], c: 0x4a3690 });
      [-1, 1].forEach((s) => m.add(S.sph(0.035, 7, 5), { p: [s * 0.08, 0.11, 0.6], c: 0x9ffff0, glow: 1 }));
    },
    glimcarp: fish(0xffb02e, 0xfff3c0, 0xff7a3d, { h: 1.15, glow: 0.12 }),
    lavakoi: fish(0xe2401f, 0xffd257, 0x3a2228, { stripes: true, glow: 0.12 }),
    sandskip: fish(0xd9a45c, 0xfff0cc, 0xb0763a, { h: 0.75, len: 1.1 }),
    prismtrout: fish(0x7f8cff, 0xffd6f6, 0x7ff0e0, { stripes: true }),
    tidefin: fish(0x1fa8c4, 0xc4fff2, 0xff9a6a),
    seadrake: fish(0x1f8f7a, 0xb0ffd0, 0xffc93a, {
      len: 1.25,
      more: (m) => {
        for (let i = 0; i < 5; i++)
          m.add(S.cone(0.05, 0.14, 4), { p: [0, 0.24 - Math.abs(i - 2) * 0.03, 0.3 - i * 0.17], c: 0xffc93a, flat: true });
        [-1, 1].forEach((s) =>
          m.add(
            S.tube(
              [
                [s * 0.06, 0.14, 0.42],
                [s * 0.12, 0.28, 0.36],
                [s * 0.1, 0.36, 0.26]
              ],
              0.025,
              0.01,
              5
            ),
            { c: 0xfff3c0 }
          )
        );
      }
    }),
    moonjelly: (m) => {
      m.add(
        S.lathe(
          [
            [0.3, -0.02],
            [0.32, 0.06],
            [0.25, 0.22],
            [0.001, 0.31]
          ],
          18
        ),
        { c: 0xb8c6ff, c2: 0xffffff, glow: 0.45 }
      );
      m.add(
        S.lathe(
          [
            [0.001, 0.02],
            [0.3, -0.02]
          ],
          18
        ),
        { c: 0x9fb0f5, glow: 0.4 }
      );
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        m.add(
          S.tube(
            [
              [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17],
              [Math.cos(a) * 0.22, -0.2, Math.sin(a) * 0.22],
              [Math.cos(a) * 0.12, -0.42, Math.sin(a) * 0.12]
            ],
            0.025,
            0.012,
            5
          ),
          { c: 0xdfe6ff, c2: 0x9fb0f5, glow: 0.4 }
        );
      }
      [-1, 1].forEach((s) => m.add(S.sph(0.032, 6, 5), { p: [s * 0.09, 0.1, 0.27], c: INK }));
    },
    leafgill: fish(0x3fa84a, 0xe0ffb0, 0x8f6a3a),
    icepike: fish(0x8fd0f5, 0xffffff, 0x5a9ee0, { len: 1.35, h: 0.75 }),
    glowgup: fish(0x7a4fd0, 0xb0ffd8, 0x54e0a8, { glow: 0.35, h: 1.1, len: 0.85 }),
    honeyfin: fish(0xffb81f, 0xfff0a8, 0x8a5423, { stripes: true }),
    candycarp: fish(0xff7fb8, 0xffffff, 0x7fd0ff, { stripes: true, h: 1.1 }),
    novaray: (m) => {
      m.add(S.sph(0.4, 18, 10), { s: [1.35, 0.26, 0.95], c: 0x3a3fb0, c2: 0x8f7ff5 });
      [-1, 1].forEach((s) =>
        m.add(S.leaf(0.56, 0.5, 0.35, 0.1), { p: [s * 0.3, 0, 0.0], r: [0, s * 1.57, 0], c: 0x5a52d0, c2: 0xb08fff })
      );
      m.add(
        S.tube(
          [
            [0, 0, -0.3],
            [0.04, 0.03, -0.65],
            [-0.03, 0.02, -1.0]
          ],
          0.04,
          0.012,
          5
        ),
        { c: 0x5a52d0 }
      );
      for (let i = 0; i < 7; i++)
        m.add(S.star(0.06, 0.02, 4, 0.02), {
          p: [Math.cos(i * 2.4) * 0.3, 0.1, Math.sin(i * 2.4) * 0.2],
          r: [-1.57, 0, i],
          c: 0xfff3b0,
          glow: 1
        });
      [-1, 1].forEach((s) => m.add(S.sph(0.045, 7, 5), { p: [s * 0.13, 0.08, 0.32], c: 0x9ffff0, glow: 1 }));
    }
  };
  D.FISH.forEach((f) => model('fish_' + f.id, F[f.id] || F.minnow, { ground: false }));

  model(
    'bobber',
    (m) => {
      m.add(S.sph(0.17, 14, 10), {
        s: [1, 1.08, 1],
        cf: (x, y) => S.C(y > 0.02 ? 0xf0443a : 0xfffaf0)
      });
      m.add(S.tor(0.172, 0.022, 5, 16), { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], c: 0xffffff });
      m.add(S.cyl(0.026, 0.03, 0.2, 7), { p: [0, 0.24, 0], c: 0xffd257, c2: 0xfff0a8 });
      m.add(S.sph(0.042, 7, 5), { p: [0, 0.35, 0], c: 0xf0443a });
    },
    { ground: false, shadow: false }
  );
  model('string', (m) => m.add(S.cyl(0.013, 0.013, 1, 5), { c: 0xffffff, glow: 0.55 }), {
    ground: false,
    shadow: false,
    outline: false
  });

  // ---------- pictures for the menus ----------
  const item = (id, fn) => model('i_' + id, fn, { ground: false });
  item('wood', (m) => {
    [
      [0, 0, 0.17],
      [0.32, 0, 0.17],
      [0.16, 0.27, 0.17]
    ].forEach(([x, y, r], i) => {
      m.add(S.cyl(r, r, 0.95, 12), { p: [x, y, 0], r: [Math.PI / 2, 0, 0], c: i % 2 ? 0x8a5a36 : 0x9a6a44, c2: 0x7a4f2e });
      [-1, 1].forEach((s) => {
        m.add(S.cyl(r * 0.86, r * 0.86, 0.03, 12), { p: [x, y, s * 0.475], r: [Math.PI / 2, 0, 0], c: 0xf0c890 });
        m.add(S.tor(r * 0.45, 0.014, 4, 12), { p: [x, y, s * 0.495], c: 0xb98251 });
      });
    });
  });
  item('stone', (m) => {
    m.add(S.rock(0.42, 1, 0.3, 4, 0.8), { c: 0x7a7890, c2: 0xcfcde0, jit: 0.05 });
    m.add(S.rock(0.2, 1, 0.3, 6, 0.8), { p: [0.42, -0.16, 0.2], c: 0x7a7890, c2: 0xcfcde0, jit: 0.05 });
  });
  item('crystal', (m) => {
    [
      [0, 0.95, 0.2, 0],
      [0.22, 0.62, 0.14, -0.4],
      [-0.21, 0.68, 0.14, 0.4]
    ].forEach(([x, h, r, rz]) =>
      m.add(S.crystal(r, h, 0.35), { p: [x, 0, 0], r: [0, 0.3, rz], c: 0x4fb4ff, c2: 0xe6faff, glow: 0.3 })
    );
  });
  item('coin', (m) => {
    m.add(S.cyl(0.42, 0.42, 0.12, 26), { r: [Math.PI / 2, 0, 0], c: 0xf0a81f });
    m.add(S.tor(0.4, 0.06, 7, 26), { c: 0xffc93a, c2: 0xffe68a });
    m.add(S.star(0.25, 0.115, 5, 0.09), { p: [0, 0, 0.05], c: 0xffe68a, c2: 0xfffbe0 });
    m.add(S.star(0.25, 0.115, 5, 0.09), { p: [0, 0, -0.05], c: 0xffe68a, c2: 0xfffbe0 });
  });
  item('dust', (m) => m.add(S.star(0.46, 0.22, 5, 0.2), { c: 0xffc02e, c2: 0xfff6c0, glow: 0.6 }));
  item('energy', (m) => {
    const s = new THREE.Shape();
    [
      [0.1, 0.55],
      [-0.28, -0.05],
      [-0.04, -0.05],
      [-0.12, -0.55],
      [0.28, 0.1],
      [0.04, 0.1]
    ].forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    m.add(
      new THREE.ExtrudeGeometry(s, {
        depth: 0.12,
        bevelEnabled: true,
        bevelSize: 0.05,
        bevelThickness: 0.04,
        bevelSegments: 1
      }),
      { p: [0, 0, -0.06], c: 0xff9a1f, c2: 0xffe04a, flat: true }
    );
  });
  item('drop', (m) =>
    m.add(
      S.lathe(
        [
          [0.001, -0.4],
          [0.24, -0.32],
          [0.33, -0.1],
          [0.24, 0.16],
          [0.08, 0.42],
          [0.001, 0.52]
        ],
        18
      ),
      { c: 0x2f8fe0, c2: 0xa6e6ff }
    )
  );
  item('heart', (m) => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.42);
    s.bezierCurveTo(-0.62, 0.02, -0.4, 0.46, 0, 0.2);
    s.bezierCurveTo(0.4, 0.46, 0.62, 0.02, 0, -0.42);
    m.add(
      new THREE.ExtrudeGeometry(s, {
        depth: 0.12,
        bevelEnabled: true,
        bevelSize: 0.06,
        bevelThickness: 0.08,
        bevelSegments: 3,
        curveSegments: 10
      }),
      { p: [0, 0, -0.06], c: 0xe0264f, c2: 0xff8fa8, smooth: true }
    );
  });
  item('fodder', (m) => {
    m.add(S.box(0.9, 0.55, 0.6, 0.1), { c: 0xd9a93a, c2: 0xffe07a });
    [-0.24, 0.24].forEach((x) => m.add(S.box(0.06, 0.58, 0.64, 0.03), { p: [x, 0, 0], c: 0xb0503a }));
    const r = rng(4);
    for (let i = 0; i < 24; i++)
      m.add(S.box(0.2, 0.025, 0.025, 0.008, 1), {
        p: [(r() - 0.5) * 0.9, (r() - 0.5) * 0.5, 0.31 * (r() > 0.5 ? 1 : -1)],
        r: [0, 0, r() * 3],
        c: 0xffe99a
      });
  });
  item('honey', (m) => {
    m.add(
      S.lathe(
        [
          [0.001, -0.4],
          [0.3, -0.4],
          [0.36, -0.2],
          [0.34, 0.16],
          [0.24, 0.3],
          [0.001, 0.3]
        ],
        18
      ),
      { c: 0xe8901a, c2: 0xffcf4a, glow: 0.12 }
    );
    m.add(S.cyl(0.29, 0.29, 0.13, 16), { p: [0, 0.36, 0], c: 0xfff3e0, c2: 0xffffff });
    m.add(S.box(0.4, 0.28, 0.04, 0.02), { p: [0, -0.06, 0.34], c: 0xfff6dc });
    m.add(S.cyl(0.1, 0.1, 0.05, 6), { p: [0, -0.06, 0.36], r: [Math.PI / 2, 0, 0], c: 0xffb81f });
  });
  item('seeds', (m) => {
    m.add(S.box(0.62, 0.8, 0.14, 0.05), { c: 0xfff0d2, c2: 0xffffff });
    m.add(S.box(0.62, 0.2, 0.16, 0.05), { p: [0, 0.32, 0], c: 0x4fae4c, c2: 0x8fe070 });
    m.add(S.leaf(0.28, 0.16, 0.1), { p: [0, -0.18, 0.1], r: [-1.3, 0.7, 0], order: 'YXZ', c: 0x4fae4c, c2: 0x9be56e });
    m.add(S.leaf(0.28, 0.16, 0.1), { p: [0, -0.18, 0.1], r: [-1.3, -0.7, 0], order: 'YXZ', c: 0x4fae4c, c2: 0x9be56e });
  });
  item('tonic', (m) => {
    m.add(
      S.lathe(
        [
          [0.001, -0.42],
          [0.28, -0.4],
          [0.34, -0.1],
          [0.12, 0.16],
          [0.11, 0.32],
          [0.001, 0.32]
        ],
        16
      ),
      { c: 0xff7a2e, c2: 0xffe066, glow: 0.25 }
    );
    m.add(S.cyl(0.13, 0.12, 0.15, 10), { p: [0, 0.38, 0], c: 0xb98251 });
    m.add(S.star(0.13, 0.055, 5, 0.03), { p: [0, -0.16, 0.32], c: 0xffffff });
  });
  item('bag', (m) => {
    m.add(
      S.lathe(
        [
          [0.001, -0.36],
          [0.36, -0.34],
          [0.44, 0.0],
          [0.4, 0.2],
          [0.001, 0.2]
        ],
        18
      ),
      { cf: (x, y, z) => (Math.sin(y * 34) * Math.sin(Math.atan2(z, x) * 12) > 0 ? S.C(0xe0b070) : S.C(0xb98251)) }
    );
    m.add(S.tor(0.42, 0.05, 6, 20), { p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0], c: 0x9a6b42 });
    m.add(S.tor(0.36, 0.045, 6, 18, Math.PI), { p: [0, 0.2, 0], c: 0x9a6b42 });
    m.add(S.sph(0.14, 9, 7), { p: [-0.14, 0.28, 0.1], c: 0xe23423, c2: 0xff8a6a });
    m.add(S.sph(0.13, 9, 7), { p: [0.16, 0.27, 0.06], c: 0xff9a2e, c2: 0xffc46a });
    m.add(S.leaf(0.24, 0.12, 0.1), { p: [0.02, 0.25, 0.12], r: [-1.0, 0.2, 0], order: 'YXZ', c: 0x4fae4c, c2: 0x9be56e });
  });
  item('map', (m) => {
    m.add(S.sph(0.34, 18, 13), { c: 0x4aa844, c2: 0x9be56e });
    m.group({ r: [0.42, 0, 0.3] }, (g) => {
      g.add(S.tor(0.54, 0.045, 6, 34), { r: [Math.PI / 2, 0, 0], c: 0xffd257, c2: 0xfff0a0 });
      g.add(S.sph(0.11, 10, 8), { p: [0.54, 0, 0], c: 0xff8a5c, c2: 0xffc4a0 });
      g.add(S.sph(0.075, 8, 6), { p: [-0.42, 0, 0.34], c: 0x8fb8ff, c2: 0xe0ecff });
    });
  });
  item('book', (m) => {
    m.add(S.box(0.72, 0.92, 0.2, 0.05), { c: 0x8a5fd0, c2: 0xb79cf5 });
    m.add(S.box(0.66, 0.86, 0.14, 0.02), { p: [0.05, 0, 0], c: 0xfff6e0 });
    m.add(S.puff(0.2, 10, 0.2, 3, 5), { p: [0, 0.02, 0.12], s: [1, 1, 0.5], c: 0xffffff, crease: 0xc9c0dc });
    m.add(S.sph(0.09, 9, 7), { p: [0, -0.02, 0.23], s: [1, 1, 0.6], c: 0x4a3f55 });
  });
  item('goals', (m) => {
    m.add(S.box(0.7, 0.92, 0.09, 0.05), { c: 0xb98251, c2: 0xd6a066 });
    m.add(S.box(0.58, 0.76, 0.08, 0.02), { p: [0, -0.03, 0.03], c: 0xfff6e0 });
    m.add(S.box(0.28, 0.13, 0.1, 0.03), { p: [0, 0.42, 0.04], c: 0xffc93a });
    [0.2, -0.02, -0.24].forEach((y, i) => {
      m.add(S.star(0.08, 0.036, 5, 0.03), { p: [-0.18, y, 0.09], c: i < 2 ? 0xffb81f : 0xd6cfe0 });
      m.add(S.box(0.26, 0.05, 0.03, 0.01), { p: [0.08, y, 0.08], c: 0x9a90b0 });
    });
  });
  item('friends', (m) => {
    [
      [-0.24, 0xff9fc4, 0],
      [0.24, 0x7cc7ff, 0.08]
    ].forEach(([x, c, z]) =>
      m.group({ p: [x, -0.45, z], s: 0.66 }, (g) => {
        g.add(
          S.lathe(
            [
              [0.001, 0.02],
              [0.27, 0.04],
              [0.4, 0.3],
              [0.4, 0.9],
              [0.28, 1.3],
              [0.001, 1.46]
            ],
            16
          ),
          { c: S.shade(c, 0.72), c2: c }
        );
        face(g, 1.0, 0.375);
      })
    );
  });
  item('gear', (m) => {
    m.add(S.cyl(0.34, 0.34, 0.18, 20), { r: [Math.PI / 2, 0, 0], c: 0x9aa3bd, c2: 0xdfe4f2 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      m.add(S.box(0.18, 0.18, 0.18, 0.04), {
        p: [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0],
        r: [0, 0, a],
        c: 0xb4bcd2,
        c2: 0xe6eaf5
      });
    }
    m.add(S.cyl(0.14, 0.14, 0.2, 14), { r: [Math.PI / 2, 0, 0], c: 0x4a3868 });
  });
  item('sleep', (m) => {
    m.add(S.tor(0.34, 0.16, 9, 24, 3.7), { r: [0, 0, 1.1], c: 0xffd257, c2: 0xfff6c8, glow: 0.3 });
    m.add(S.star(0.13, 0.05, 4, 0.05), { p: [0.24, 0.16, 0.05], c: 0xffffff, glow: 0.6 });
  });
  item('gift', (m) => {
    m.add(S.box(0.72, 0.56, 0.72, 0.06), { c: 0xff6f9f, c2: 0xffa9c6 });
    m.add(S.box(0.8, 0.16, 0.8, 0.05), { p: [0, 0.32, 0], c: 0xff5f8f, c2: 0xffb3cc });
    m.add(S.box(0.16, 0.74, 0.76, 0.03), { p: [0, 0.03, 0], c: 0xffe68a });
    [-1, 1].forEach((s) => m.add(S.tor(0.13, 0.05, 6, 12), { p: [s * 0.14, 0.48, 0], r: [0, 0.5 * s, 0], c: 0xffe68a }));
  });
  item('lamb', (m) => {
    m.add(S.puff(0.36, 14, 0.2, 4, 5), { c: 0xffffff, crease: 0xd8cfe0 });
    m.add(S.sph(0.2, 12, 9), { p: [0, 0.02, 0.3], s: [0.92, 1, 1], c: 0x4a3f55, c2: 0x7a6d8a });
    [-1, 1].forEach((s) => {
      m.add(S.sph(0.062, 9, 7), { p: [s * 0.09, 0.06, 0.46], s: [0.9, 1.2, 0.5], c: 0xffffff });
      m.add(S.sph(0.038, 7, 5), { p: [s * 0.086, 0.055, 0.49], c: INK });
      m.add(S.leaf(0.24, 0.14, -0.2), { p: [s * 0.14, 0.12, 0.28], r: [0.1, s * 1.6, 0], order: 'YXZ', c: 0x6a5d7a });
    });
    m.add(S.puff(0.13, 8, 0.2, 3, 6), { p: [0, 0.2, 0.28], c: 0xffffff, crease: 0xd8cfe0 });
  });
  // one ball of wool per breed, drawn in its colour
  Object.keys(D.BREEDS).forEach((id) => {
    const b = D.BREEDS[id];
    item('wool_' + id, (m) => {
      const g = S.sph(0.4, 26, 18);
      m.add(g, {
        cf: (x, y, z) => {
          const a = Math.sin((x + y * 0.7) * 34) * 0.5 + 0.5,
            k = Math.abs(z) > Math.abs(x) ? a : Math.sin((z - y * 0.6) * 34) * 0.5 + 0.5;
          return mix(mix(b.coat, b.crease, 0.75), b.coat, GF.smooth(0.12, 0.55, k));
        },
        glow: b.extra === 'embers' || b.extra === 'stars' ? 0.18 : 0
      });
      m.add(
        S.tube(
          [
            [0.3, -0.26, 0.1],
            [0.5, -0.38, 0.2],
            [0.66, -0.34, 0.05]
          ],
          0.035,
          0.03,
          5
        ),
        { c: b.coat }
      );
    });
  });

  // ---------- the Great Ewe: her head and ears rise out of a world made of wool ----------
  const eweHead = (awake) => (m) => {
    m.add(S.sph(5.2, 34, 26), { p: [0, 0, 1.0], s: [0.92, 1.0, 1.16], c: 0x6a5f86, c2: 0x9a8fb8 });
    m.add(S.sph(3.5, 28, 20), { p: [0, -1.5, 5.2], s: [1, 0.84, 0.95], c: 0x7a6f98, c2: 0xb3a8cc });
    [-1, 1].forEach((s) => {
      if (awake) {
        m.add(S.sph(1.45, 22, 18), { p: [s * 2.35, 1.5, 5.0], s: [0.86, 1.15, 0.6], r: [0, s * 0.3, 0], c: 0xffffff });
        m.add(S.sph(0.95, 20, 16), { p: [s * 2.3, 1.42, 5.62], s: [0.86, 1.2, 0.5], r: [0, s * 0.3, 0], c: 0x2a2150 });
        m.add(S.sph(0.34, 10, 8), { p: [s * 2.3 + 0.3, 2.0, 6.02], c: 0xffffff, glow: 1 });
        m.add(S.star(0.5, 0.18, 4, 0.1), { p: [s * 2.3 - 0.15, 1.1, 6.08], c: 0xffe9a0, glow: 1 });
      } else {
        m.add(S.tor(1.2, 0.17, 7, 20, Math.PI), { p: [s * 2.35, 1.5, 5.55], r: [-0.1, s * 0.34, Math.PI], c: 0x2a2140 });
        [-0.75, 0, 0.75].forEach((q) =>
          m.add(S.box(0.14, 0.6, 0.14, 0.05), {
            p: [s * 2.35 + q, 0.35 + Math.abs(q) * 0.55, 5.62 - Math.abs(q) * 0.1],
            r: [0.3, 0, q * 0.7],
            c: 0x2a2140
          })
        );
      }
      m.add(S.sph(0.42, 10, 8), { p: [s * 1.0, -1.1, 8.4], c: 0x3a3055 });
      m.add(S.sph(1.1, 14, 10), { p: [s * 3.4, -0.5, 5.6], s: [1, 0.6, 0.35], c: 0xff9ab8 });
      m.add(S.leaf(6.4, 3.4, -0.45, 0.35, 10, 0.35), {
        p: [s * 4.0, 1.9, 0.6],
        r: [0.15, s * 1.7, 0],
        order: 'YXZ',
        c: 0x8a7fa8,
        c2: 0xe8a8c0
      });
    });
    m.add(S.tor(1.0, 0.13, 6, 16, Math.PI), { p: [0, -2.6, 8.25], r: [0.25, 0, Math.PI], c: 0x3a3055 });
    m.add(S.puff(3.4, 13, 0.22, 5, 77, 0.78), { p: [0, 4.6, 0.2], c: 0xe6e0f0, c2: 0xffffff, crease: 0xa9a0c4, tint: 1 });
  };
  model('ewe_head', eweHead(false), { ground: false });
  model('ewe_head_awake', eweHead(true), { ground: false });
  model('altar', (m) => {
    m.add(S.cyl(0.9, 1.05, 0.3, 10), { p: [0, 0.05, 0], c: 0x8f86b8, c2: 0xc9c2e6, flat: true });
    m.add(
      S.lathe(
        [
          [0.001, 0.2],
          [0.4, 0.22],
          [0.24, 0.5],
          [0.3, 0.8],
          [0.6, 0.98],
          [0.62, 1.06],
          [0.001, 1.0]
        ],
        10
      ),
      { c: 0xa49cd0, c2: 0xece8ff, flat: true }
    );
  });
})((window.GF = window.GF || {}));
