/* Galaxy Farm: the animals that live with you. For now that is the dog, in several coats.
   Every coat is a body, a head, an ear, a leg and a tail, put together and moved in pets.js. Faces +Z, feet at y = 0. */
(function (GF) {
  'use strict';
  const S = GF.shapes,
    D = GF.data,
    { smooth, clamp } = GF,
    model = GF.model,
    mix = S.mix,
    INK = 0x1c1428;

  // ---------- a shaggy pup: Lobito ----------
  // Long wavy fur, so he is made of soft tufts and locks. Black on top, tan brows and legs, a white bib and paws,
  // a silver streak on his head, a black ear on his right and a cream one on his left. x > 0 is his left side.
  function shaggy(id, k) {
    const { fur, top, light, tan, tan2, silver } = k,
      ln = k.long || 1,
      L = 0.42 * k.leg,
      DEG = Math.PI / 180,
      // h is height 0..1; cr is 0 deep between two tufts and 1 out on top of one
      coal = (h, cr) => mix(mix(0x0f0c10, fur, smooth(0, 0.5, cr)), top, smooth(0.35, 1, h) * smooth(0.35, 1, cr)),
      snow = (cr) => mix(mix(light, silver, 0.8), light, smooth(0.05, 0.6, cr)),
      gold = (h, cr) => mix(mix(tan, fur, 0.45), mix(tan, tan2, h), smooth(0.05, 0.6, cr)),
      // hair colours from the tip (0) to the root (1) of a lock
      dark = (t) => coal(0.15 + t * 0.85, 1),
      pale = (t) => mix(light, mix(light, silver, 0.45), t),
      gray = (t) => mix(silver, 0xffffff, smooth(0, 0.7, t) * 0.7),
      // a point on his head: degrees from his nose towards his left ear, degrees up, and how far off the skin
      on = (az, el, h) => [
        Math.sin(az * DEG) * Math.cos(el * DEG) * (0.264 + h),
        Math.sin(el * DEG) * (0.244 + h),
        Math.cos(az * DEG) * Math.cos(el * DEG) * (0.246 + h)
      ],
      locks = (m, list, paint) =>
        list.forEach(([r, ...pts], i) => m.add(S.lock(pts, r), { cf: (x, y, z, t) => paint(t, i, x, y) }));

    model(
      'dog_' + id,
      (m) => {
        m.add(S.puff(0.33, 30, 0.12, 4, 31), {
          p: [0, 0.585, -0.02],
          s: [0.88, 0.9, 1.36 * ln],
          cf: (x, y, z, t, cr) => mix(coal(t, cr), snow(cr), smooth(0.12, 0.24, z) * smooth(0.2, 0.02, y))
        });
        [-1, 1].forEach((s) => {
          m.add(S.puff(0.185, 10, 0.18, 3, 5 + s), {
            p: [s * 0.14, 0.5, -0.27 * ln],
            s: [0.78, 1.12, 1.02],
            cf: (x, y, z, t, cr) => mix(coal(t, cr), gold(t, cr), smooth(0.3, 0.05, t) * 0.8)
          });
          m.add(S.puff(0.16, 9, 0.2, 3, 15 + s), {
            p: [s * 0.15, 0.53, 0.22 * ln],
            s: [0.78, 1.16, 0.95],
            cf: (x, y, z, t, cr) => coal(t * 0.8, cr)
          });
          // fur round the neck
          m.add(S.puff(0.15, 9, 0.24, 3, 25 + s), {
            p: [s * 0.125, 0.8, 0.27 * ln],
            s: [0.8, 1.05, 0.95],
            cf: (x, y, z, t, cr) => coal(t, cr)
          });
          // his long coat, hanging in waves
          locks(
            m,
            [0.17, 0.04, -0.09, -0.22, -0.34].map((z, i) => {
              const w = i % 2 ? 0.03 : -0.02,
                d = i % 2 ? 0.05 : 0;
              return [
                0.075,
                [s * 0.13, 0.83 - i * 0.006, z * ln + 0.03],
                [s * 0.262, 0.72, (z + w) * ln],
                [s * 0.3, 0.54, (z - w - 0.02) * ln],
                [s * 0.272, 0.36 + d, (z + w - 0.05) * ln]
              ];
            }),
            dark
          );
        });
        // along his back
        locks(
          m,
          [-0.11, 0.01, 0.12].map((x, i) => [
            0.07,
            [x * 0.8, 0.85, 0.24 * ln],
            [x + 0.015, 0.868, 0.04 * ln],
            [x - 0.02, 0.85, -0.18 * ln],
            [x * 1.1, 0.75 - i * 0.01, -0.45 * ln]
          ]),
          (t) => coal(0.35 + t * 0.65, 1)
        );
        m.add(
          S.tube(
            [
              [0, 0.66, 0.24 * ln],
              [0, 0.8, 0.36 * ln],
              [0, 0.95, 0.42 * ln]
            ],
            0.215,
            0.17,
            12,
            6
          ),
          { cf: (x, y, z) => mix(coal(0.6, 1), light, smooth(0.34 * ln, 0.48 * ln, z)) }
        );
        // the white bib, running down between his front legs
        m.add(S.puff(0.22, 15, 0.2, 4, 12), {
          p: [0, 0.67, 0.4 * ln],
          s: [1.08, 1.16, 0.74],
          cf: (x, y, z, t, cr) => mix(snow(cr), mix(silver, fur, 0.55), smooth(0.45, 0, cr) * smooth(0.12, 0.2, Math.abs(x)))
        });
        m.add(S.puff(0.15, 10, 0.24, 3, 44), {
          p: [0, 0.43, 0.3 * ln],
          s: [0.95, 1.05, 0.8],
          cf: (x, y, z, t, cr) => snow(cr)
        });
        locks(
          m,
          [
            [0.056, [-0.17, 0.84, 0.44], [-0.215, 0.72, 0.45], [-0.19, 0.6, 0.45], [-0.215, 0.49, 0.38]],
            [0.056, [0.17, 0.84, 0.44], [0.21, 0.7, 0.455], [0.185, 0.58, 0.44], [0.205, 0.47, 0.37]],
            [0.062, [-0.1, 0.83, 0.52], [-0.135, 0.71, 0.565], [-0.095, 0.58, 0.545], [-0.125, 0.44, 0.45]],
            [0.062, [0.1, 0.83, 0.52], [0.13, 0.7, 0.565], [0.085, 0.57, 0.545], [0.115, 0.42, 0.44]],
            [0.066, [0, 0.82, 0.54], [-0.022, 0.69, 0.595], [0.022, 0.55, 0.57], [-0.01, 0.38, 0.45]]
          ].map(([r, ...pts]) => [r, ...pts.map(([x, y, z]) => [x, y, z * ln])]),
          (t, i) => (i < 2 ? mix(mix(silver, fur, 0.35), light, smooth(0, 0.6, t)) : pale(t))
        );
        // pale waves on his shoulders, more of them on his right
        locks(
          m,
          [
            [0.05, [-0.2, 0.82, 0.34], [-0.275, 0.7, 0.32], [-0.262, 0.58, 0.3], [-0.285, 0.47, 0.25]],
            [0.042, [-0.21, 0.78, 0.24], [-0.285, 0.67, 0.22], [-0.28, 0.57, 0.215], [-0.292, 0.49, 0.18]],
            [0.044, [0.2, 0.8, 0.34], [0.275, 0.68, 0.33], [0.262, 0.57, 0.3], [0.28, 0.48, 0.25]]
          ].map(([r, ...pts]) => [r, ...pts.map(([x, y, z]) => [x, y, z * ln])]),
          (t, i) => mix(mix(silver, fur, i ? 0.55 : 0.25), i ? silver : light, smooth(0.1, 0.8, t))
        );
        m.add(S.star(0.068, 0.032, 5, 0.024), {
          p: [0, 0.655, 0.69 * ln],
          r: [0.02, 0, 0],
          c: 0xffc93a,
          c2: 0xfff2a0,
          glow: 0.4
        });
      },
      { ground: 0.68 }
    );

    model(
      'doghead_' + id,
      (m) => {
        m.add(S.sph(0.255, 38, 26), {
          s: [1.05, 0.97, 0.98],
          cf: (x, y, z) => {
            // brows: a big cream one over his right eye, a smaller brown one over his left
            const patch = (px, py, w, h, tilt) => {
              const a = x - px,
                b = y - py,
                u = (a * Math.cos(tilt) + b * Math.sin(tilt)) / w,
                v = (b * Math.cos(tilt) - a * Math.sin(tilt)) / h;
              return z > 0 ? smooth(1.15, 0.6, Math.hypot(u, v)) : 0;
            };
            const front = smooth(0.03, 0.12, z),
              // white climbs high on his left cheek, tan stays low on his right
              white = smooth(0.03, 0.07, x) * smooth(0.0, -0.06, y) * front,
              warm = smooth(-0.04, -0.09, x) * smooth(-0.07, -0.13, y) * front;
            let c = coal((y / 0.255 + 1) / 2, 1);
            c = mix(c, tan2, warm);
            c = mix(c, mix(tan2, light, 0.5), patch(-0.124, 0.154, 0.078, 0.052, 0.3));
            c = mix(c, mix(tan, tan2, 0.25), patch(0.126, 0.152, 0.07, 0.04, -0.3) * 0.92);
            return mix(c, light, white);
          }
        });
        // hair, parted on top: silver falls to his left and black to his right
        const hair = (list, paint) =>
          locks(
            m,
            list.map(([r, a, b, c]) => [r, on(a[0], a[1], -0.012), on(b[0], b[1], 0.012), on(c[0], c[1], 0.0)]),
            paint
          );
        hair(
          [
            [0.052, [178, 74], [178, 42], [174, 2]],
            [0.05, [-150, 72], [-150, 40], [-154, 0]],
            [0.05, [150, 72], [150, 40], [154, 0]],
            [0.05, [-116, 82], [-108, 54], [-112, 20]],
            [0.05, [-72, 84], [-74, 60], [-80, 32]],
            [0.044, [-30, 88], [-50, 72], [-74, 52]],
            [0.034, [-8, 86], [-14, 72], [-30, 62]]
          ],
          (t) => coal(0.3 + t * 0.7, 1)
        );
        hair(
          [
            [0.05, [128, 80], [118, 52], [120, 22]],
            [0.053, [90, 85], [86, 62], [84, 43]],
            [0.053, [44, 86], [56, 65], [62, 45]],
            [0.047, [12, 84], [28, 66], [44, 48]],
            [0.034, [0, 80], [8, 66], [20, 54]]
          ],
          (t, i) =>
            i === 3
              ? mix(mix(tan, silver, 0.45), gray(t), smooth(0.05, 0.5, t))
              : i === 0
                ? mix(top, silver, smooth(0.1, 0.7, t))
                : gray(t)
        );
        // shaggy cheeks
        [-1, 1].forEach((s) => {
          const c =
            s > 0
              ? (t) => mix(light, coal(1, 1), smooth(0.8, 1, t) * 0.7)
              : (t) => mix(gold(t, 1), coal(0.8, 1), smooth(0.12, 0.42, t));
          locks(
            m,
            [
              [0.05, on(s * 66, 10, -0.055), on(s * 68, -22, 0.02), on(s * 66, -48, 0.045)],
              [0.05, on(s * 88, 8, -0.055), on(s * 88, -24, 0.02), on(s * 84, -52, 0.04)],
              [0.05, on(s * 112, 10, -0.055), on(s * 112, -24, 0.015), on(s * 106, -54, 0.02)]
            ],
            c
          );
        });
        // a short muzzle: black over the bridge, cream on his right, white on his left and underneath
        const side = (x, y) => mix(mix(tan2, light, 0.34), light, smooth(-0.06, 0.03, x + smooth(-0.02, -0.12, y) * 0.12));
        m.add(S.sph(0.15, 22, 16), {
          p: [0, -0.08, 0.212],
          s: [1.1, 0.84, 1.04],
          cf: (x, y) => mix(side(x, y), fur, smooth(0.058, 0.03, Math.abs(x)) * smooth(0.045, 0.085, y))
        });
        m.add(S.sph(0.1, 12, 8), { p: [0, -0.165, 0.19], s: [1.12, 0.62, 1.05], cf: (x) => side(x * 0.6, -0.06) });
        // whiskery fur along his jaw
        locks(
          m,
          [-1, 1].flatMap((s) => [[0.05, [s * 0.105, -0.055, 0.245], [s * 0.165, -0.105, 0.2], [s * 0.185, -0.17, 0.125]]]),
          (t, i, x) => side(x * 0.8, -0.05)
        );
        m.add(S.sph(0.064, 13, 9), { p: [0, -0.012, 0.36], s: [1.16, 0.88, 0.74], c: 0x120d14, c2: 0x3d3640 });
        // big round puppy eyes
        [-1, 1].forEach((s) => {
          m.add(S.sph(0.08, 14, 9), { p: [s * 0.12, 0.044, 0.192], r: [0, s * 0.35, 0], s: [0.97, 1.1, 0.56], c: 0xeef3f9 });
        });
      },
      { ground: false }
    );
    // the fine lines of his face, and his eyes when they are open: no ink line round these
    model(
      'dogmark_' + id,
      (m) => {
        const mouth = [
          [0, -0.05, 0.374],
          [0, -0.075, 0.372],
          [0, -0.1, 0.366]
        ];
        m.add(S.sph(0.018, 6, 5), { p: [0.02, 0.018, 0.402], c: 0xffffff, glow: 0.7 });
        m.add(S.tube(mouth, 0.0085, 0.0085, 6, 4), { c: INK });
        [-1, 1].forEach((s) =>
          m.add(S.tor(0.034, 0.0085, 6, 12, Math.PI * 0.86), {
            p: [s * 0.0335, -0.1, 0.362],
            r: [0.2, s * 0.2, Math.PI + 0.12],
            c: INK
          })
        );
      },
      { ground: false, outline: false, shadow: false }
    );
    model(
      'dogeye_' + id,
      (m) => {
        [-1, 1].forEach((s) => {
          m.add(S.sph(0.0745, 18, 8), {
            p: [s * 0.123, 0.0515, 0.2165],
            r: [0, s * 0.35, 0],
            s: [0.95, 1.08, 0.44],
            c: k.eye,
            c2: 0x4d5d70
          });
          m.add(S.sph(0.0625, 18, 7), {
            p: [s * 0.1302, 0.0515, 0.2362],
            r: [0, s * 0.35, 0],
            s: [0.95, 1.1, 0.25],
            c: 0x0b090e
          });
          m.add(S.sph(0.022, 8, 6), { p: [s * 0.124 + 0.021, 0.083, 0.256], c: 0xffffff, glow: 0.9 });
          m.add(S.sph(0.01, 6, 5), { p: [s * 0.124 - 0.022, 0.024, 0.26], c: 0xdfeaf7, glow: 0.8 });
        });
      },
      { ground: false, outline: false, shadow: false }
    );
    model(
      'doglid_' + id,
      (m) => {
        [-1, 1].forEach((s) => {
          m.add(S.sph(0.086, 16, 12), {
            p: [s * 0.12, 0.044, 0.194],
            r: [0, s * 0.35, 0],
            s: [0.98, 1.1, 0.6],
            c: fur,
            c2: top
          });
          m.add(S.tor(0.048, 0.0105, 6, 14, Math.PI * 0.84), {
            p: [s * 0.1375, 0.054, 0.2465],
            r: [0.1, s * 0.35, Math.PI + 0.25],
            c: 0xeadfd6
          });
        });
      },
      { ground: false, outline: false, shadow: false }
    );

    // long ears of wavy hair: his right one black with a few golden strands, his left one cream
    [
      [
        'dogear_',
        -1,
        (t, i) => mix(dark(t), tan, (i === 1 || i === 4 ? 0.17 : 0.02) * smooth(0.2, 0.5, t) * smooth(0.95, 0.65, t))
      ],
      ['dogear2_', 1, (t, i) => mix(mix(light, tan2, i % 2 ? 0.34 : 0.12), mix(light, silver, i % 3 ? 0.1 : 0.5), t)]
    ].forEach(([n, o, paint]) =>
      model(
        n + id,
        (m) => {
          m.add(S.sph(0.085, 11, 8), { p: [0, -0.025, 0], s: [0.6, 0.9, 1.05], cf: (x, y, z, t) => paint(0.6 + t * 0.4, 0) });
          m.add(S.puff(0.13, 9, 0.1, 2, 81), { p: [0, -0.17, 0.0], s: [0.42, 1.25, 0.9], cf: (x, y, z, t) => paint(t, 0) });
          const strand = (z, len, w, x) => [
            0.05,
            [x * 0.4, 0.015, z * 0.45],
            [x, -0.1, z * 0.95 + w],
            [x * 1.1, -0.22, z * 1.15 - w],
            [x * 0.6, -len, z * 1.2 + w * 0.6]
          ];
          locks(
            m,
            [
              strand(-0.095, 0.35, 0.016, o * 0.012),
              strand(0.1, 0.35, 0.018, o * 0.012),
              strand(-0.034, 0.41, -0.016, o * 0.03),
              strand(0.034, 0.42, 0.016, o * 0.034),
              strand(-0.066, 0.38, 0.014, o * -0.022),
              strand(0.0, 0.4, -0.014, o * -0.026),
              strand(0.068, 0.38, 0.014, o * -0.022)
            ],
            paint
          );
        },
        { ground: false }
      )
    );

    // legs: black, then tan, then a big white paw
    model(
      'dogleg_' + id,
      (m) => {
        const paint = (y, h, cr) =>
          mix(mix(coal(h, cr), gold(h, cr), smooth(-L * 0.12, -L * 0.34, y)), snow(cr), smooth(-L * 0.56, -L * 0.7, y));
        m.add(
          S.tube(
            [
              [0, 0.02, 0],
              [0, -L * 0.5, 0.006],
              [0, -L + 0.06, 0]
            ],
            0.1,
            0.086,
            11,
            10
          ),
          { cf: (x, y) => paint(y, 0.5, 0.8) }
        );
        m.add(S.puff(0.108, 10, 0.2, 3, 90), {
          p: [0, -L * 0.44, 0.004],
          s: [0.98, 1.0, 1.02],
          cf: (x, y, z, t, cr) => paint(y - L * 0.44, t, cr)
        });
        m.add(S.puff(0.114, 9, 0.17, 3, 91), {
          p: [0, -L + 0.066, 0.034],
          s: [1.0, 0.64, 1.26],
          cf: (x, y, z, t, cr) => snow(cr)
        });
      },
      { ground: false }
    );

    // a feathery tail with white tips
    model(
      'dogtail_' + id,
      (m) => {
        m.add(
          S.tube(
            [
              [0, -0.01, 0.05],
              [0, 0.07, -0.08],
              [0, 0.2, -0.15],
              [0, 0.32, -0.15]
            ],
            0.075,
            0.05,
            9,
            10
          ),
          { c: fur, c2: top }
        );
        // locks fan out from the bone and curl over
        locks(
          m,
          [
            [0.06, [0, 0.03, -0.02], [0.0, 0.05, -0.15], [0.0, 0.12, -0.25]],
            [0.068, [-0.02, 0.09, -0.07], [-0.03, 0.16, -0.2], [-0.02, 0.27, -0.29]],
            [0.07, [0.025, 0.13, -0.09], [0.035, 0.23, -0.21], [0.02, 0.36, -0.28]],
            [0.075, [-0.02, 0.18, -0.11], [-0.035, 0.31, -0.2], [-0.015, 0.45, -0.23]],
            [0.075, [0.02, 0.2, -0.12], [0.03, 0.36, -0.17], [0.012, 0.51, -0.17]],
            [0.07, [0, 0.2, -0.1], [-0.008, 0.36, -0.115], [0.0, 0.5, -0.1]]
          ],
          (t, i, x, y) => mix(coal(0.7, 1), light, smooth(0.3, 0.4, y))
        );
      },
      { ground: false }
    );
  }

  Object.keys(D.PETS.dog.coats).forEach((id) => {
    const k = D.PETS.dog.coats[id],
      fur = k.fur,
      top = k.top,
      light = k.light,
      glow = k.glow ? 0.25 : 0,
      // height 0..1 decides between the darker and the lighter fur
      hair = (h) => mix(fur, top, smooth(0.15, 0.95, h)),
      spot = (m, x, y, z, r, nx, ny, nz) => {
        // a flat patch that hugs the fur
        const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            new THREE.Vector3(nx, ny, nz).normalize()
          ),
          e = new THREE.Euler().setFromQuaternion(q);
        m.add(S.sph(r, 9, 6), { p: [x, y, z], r: [e.x, e.y, e.z], s: [1, 0.86, 0.22], c: k.spots });
      };

    if (k.shag) {
      shaggy(id, k);
      return;
    }
    // ---------- body: a smooth barrel from rump to chest, with shoulders, haunches and a collar ----------
    model(
      'dog_' + id,
      (m) => {
        const pts = [
          [0.001, -0.47],
          [0.13, -0.455],
          [0.22, -0.4],
          [0.27, -0.31],
          [0.285, -0.2],
          [0.28, -0.08],
          [0.272, 0.03],
          [0.282, 0.14],
          [0.3, 0.24],
          [0.29, 0.34],
          [0.23, 0.43],
          [0.13, 0.485],
          [0.001, 0.5]
        ];
        m.add(S.lathe(pts, 22), {
          p: [0, 0.58, -0.02],
          r: [Math.PI / 2, 0, 0],
          s: [0.92, 1, 1],
          cf: (x, y, z) => {
            // here y runs from tail to chest, and -z is up
            const up = -z / 0.3,
              c = hair((up + 1) / 2),
              bib = smooth(0.1, 0.34, y - Math.max(0, up) * 0.5) * smooth(0.6, -0.1, up),
              belly = smooth(-0.35, -0.85, up);
            return mix(c, light, clamp(Math.max(bib, belly * 0.9), 0, 1));
          },
          glow: glow * 0.4
        });
        [-1, 1].forEach((s) => {
          m.add(S.sph(0.175, 12, 9), { p: [s * 0.15, 0.5, -0.27], s: [0.72, 1.15, 1.1], cf: (x, y, z, t) => hair(t * 0.75) });
          m.add(S.sph(0.145, 11, 8), { p: [s * 0.16, 0.53, 0.24], s: [0.66, 1.2, 0.95], cf: (x, y, z, t) => hair(t * 0.75) });
        });
        // neck
        m.add(
          S.tube(
            [
              [0, 0.66, 0.24],
              [0, 0.8, 0.36],
              [0, 0.95, 0.42]
            ],
            0.215,
            0.165,
            12,
            6
          ),
          { cf: (x, y, z) => mix(hair(0.8), light, id === 'spotty' ? 1 : smooth(0.36, 0.52, z)) }
        );
        if (k.ruff) {
          m.add(S.puff(0.2, 11, 0.3, 4, 12, 1), {
            p: [0, 0.66, 0.42],
            s: [1.05, 1.1, 0.7],
            c: light,
            crease: mix(light, fur, 0.35),
            glow: glow
          });
        }
        m.add(S.tor(0.178, 0.036, 7, 20), {
          p: [0, 0.86, 0.395],
          r: [Math.PI / 2 - 0.42, 0, 0],
          c: k.glow ? 0xffd257 : 0xe2504a,
          c2: k.glow ? 0xfff0a8 : 0xff8f7f
        });
        m.add(S.star(0.066, 0.031, 5, 0.024), { p: [0, 0.758, 0.572], r: [-0.25, 0, 0], c: 0xffc93a, c2: 0xfff2a0, glow: 0.4 });
        if (k.spots)
          [
            [0.255, 0.62, 0.02, 0.07],
            [0.2, 0.75, -0.2, 0.08],
            [0.24, 0.52, -0.12, 0.05],
            [-0.255, 0.6, -0.05, 0.075],
            [-0.17, 0.79, 0.08, 0.075],
            [-0.23, 0.68, -0.28, 0.06],
            [0.03, 0.86, -0.06, 0.07],
            [0.1, 0.84, 0.14, 0.05],
            [-0.06, 0.8, -0.34, 0.06],
            [0.26, 0.55, 0.22, 0.05],
            [-0.265, 0.5, 0.2, 0.055],
            [0.23, 0.5, -0.36, 0.05]
          ].forEach(([x, y, z, r]) => spot(m, x, y, z, r, x, y - 0.58, z * 0.12));
        if (k.glow)
          [
            [0.24, 0.66, -0.05],
            [-0.23, 0.7, -0.2],
            [0.1, 0.85, -0.2],
            [-0.1, 0.85, 0.05],
            [0.2, 0.74, 0.16],
            [-0.26, 0.58, 0.1]
          ].forEach(([x, y, z], i) =>
            m.add(S.star(0.05 - (i % 2) * 0.012, 0.022, 4, 0.018), {
              p: [x, y, z],
              r: [0, Math.atan2(x, 0.15), 0],
              c: 0xffffff,
              glow: 1
            })
          );
      },
      { ground: 0.72 }
    );

    // ---------- head ----------
    const dark = mix(fur, 0x000000, 0.1);
    model(
      'doghead_' + id,
      (m) => {
        m.add(S.sph(0.255, 20, 15), {
          s: [1.04, 0.97, 0.98],
          cf: (x, y, z) => {
            const h = (y / 0.255 + 1) / 2,
              c = hair(h * 0.9 + 0.1),
              front = smooth(0.02, 0.13, z);
            let w = 0;
            if (id === 'sheepdog' || id === 'corgi') w = smooth(0.075, 0.035, Math.abs(x)) * front; // a blaze between the eyes
            if (id === 'corgi') w = Math.max(w, smooth(-0.02, -0.12, y) * front);
            if (id === 'husky')
              w = Math.max(
                smooth(0.045, 0.0, y) * smooth(-0.02, 0.08, z),
                smooth(0.05, 0.02, Math.abs(Math.abs(x) - 0.1)) * smooth(0.19, 0.13, y) * smooth(0.1, 0.13, y) * front
              );
            if (id === 'golden') w = smooth(-0.02, -0.14, y) * front * 0.8;
            if (id === 'comet') w = smooth(0.06, 0.03, Math.abs(x)) * front;
            return mix(c, light, w);
          }
        });
        // muzzle, nose and a smile
        m.add(S.sph(0.148, 15, 11), {
          p: [0, -0.075, 0.225],
          s: [0.98, 0.78, 1.12],
          c: mix(light, id === 'golden' ? fur : light, 0.25),
          c2: light
        });
        m.add(S.sph(0.054, 10, 8), { p: [0, -0.012, 0.378], s: [1.2, 0.85, 0.75], c: k.glow ? 0x1a1840 : INK, c2: 0x4a4258 });
        m.add(S.sph(0.016, 5, 4), { p: [0.018, 0.012, 0.41], c: 0xffffff, glow: 0.7 });
        [-1, 1].forEach((s) => {
          m.add(S.tor(0.042, 0.0115, 5, 9, Math.PI), {
            p: [s * 0.042, -0.092, 0.372 - 0.012],
            r: [0.25, s * 0.22, Math.PI],
            c: INK
          });
          m.add(S.sph(0.078, 12, 9), { p: [s * 0.118, 0.05, 0.196], r: [0, s * 0.35, 0], s: [0.9, 1.18, 0.55], c: 0xffffff });
          if (k.eye)
            m.add(S.sph(0.058, 10, 8), {
              p: [s * 0.119, 0.045, 0.226],
              r: [0, s * 0.35, 0],
              s: [0.92, 1.18, 0.45],
              c: k.eye,
              glow: k.glow ? 0.6 : 0.1
            });
          m.add(S.sph(k.eye ? 0.042 : 0.052, 10, 8), {
            p: [s * 0.119, 0.045, k.eye ? 0.237 : 0.23],
            r: [0, s * 0.35, 0],
            s: [0.9, 1.22, 0.45],
            c: INK
          });
          m.add(S.sph(0.017, 5, 4), { p: [s * 0.119 + 0.015, 0.075, 0.258], c: 0xffffff, glow: 0.9 });
          if (id === 'sheepdog') m.add(S.sph(0.028, 7, 5), { p: [s * 0.115, 0.155, 0.19], s: [1.2, 0.8, 0.4], c: 0xc98a4a });
        });
        m.add(S.sph(0.052, 9, 6), { p: [0, -0.158, 0.305], r: [0.5, 0, 0], s: [0.85, 0.4, 1.25], c: 0xff6f92, c2: 0xffa0b8 }); // tongue
        if (k.spots) {
          spot(m, 0.15, 0.15, 0.13, 0.05, 0.6, 0.6, 0.5);
          spot(m, -0.05, 0.235, 0.07, 0.045, -0.1, 0.95, 0.3);
          spot(m, -0.21, -0.02, 0.1, 0.04, -0.9, 0, 0.4);
        }
        if (k.glow) m.add(S.star(0.075, 0.034, 5, 0.03), { p: [0, 0.17, 0.2], r: [-0.55, 0, 0], c: 0xfff2a0, glow: 1 });
        if (k.ruff && k.ear === 'half')
          m.add(S.puff(0.085, 7, 0.32, 3, 8), { p: [0, 0.235, 0.03], c: id === 'comet' ? light : top, crease: fur, glow });
      },
      { ground: false }
    );
    model(
      'doglid_' + id,
      (m) => {
        [-1, 1].forEach((s) => {
          m.add(S.sph(0.088, 12, 9), { p: [s * 0.12, 0.05, 0.205], r: [0, s * 0.35, 0], s: [0.95, 1.18, 0.86], c: hair(0.7) });
          m.add(S.box(0.12, 0.02, 0.03, 0.008), {
            p: [s * 0.134, 0.02, 0.276],
            r: [0, s * 0.35, 0],
            c: k.spots ? INK : id === 'sheepdog' || k.glow ? 0xe8e2f5 : INK
          });
        });
      },
      { ground: false, outline: false, shadow: false }
    );

    // ---------- an ear, from its base ----------
    model(
      'dogear_' + id,
      (m) => {
        const c = k.spots ? k.spots : dark,
          c2 = k.spots ? mix(k.spots, 0xffffff, 0.12) : hair(0.7);
        if (k.ear === 'up') {
          const big = id === 'corgi' ? 1.2 : 1,
            ear = (r, h) => [
              [r * 0.92, -0.03],
              [r, h * 0.18],
              [r * 0.88, h * 0.42],
              [r * 0.62, h * 0.68],
              [r * 0.34, h * 0.88],
              [r * 0.12, h * 0.98],
              [0.001, h]
            ];
          m.add(S.lathe(ear(0.105 * big, 0.235 * big), 16), { s: [1, 1, 0.42], c, c2 });
          m.add(S.lathe(ear(0.066 * big, 0.165 * big), 12), {
            p: [0, 0.012, 0.026 * big],
            s: [1, 1, 0.38],
            c: 0xff9fb2,
            c2: 0xffc9d2
          });
        } else if (k.ear === 'half') {
          m.add(S.cone(0.115, 0.2, 14), { p: [0, 0.075, 0], s: [1, 1, 0.45], c, c2 });
          m.add(S.leaf(0.2, 0.19, -0.75, 0.2, 6, 0.032), { p: [0, 0.155, -0.02], r: [0.12, 0, 0], c: c2, c2: c }); // the tip folds forward
        } else m.add(S.sph(0.15, 12, 10), { p: [0, -0.13, 0], s: [0.38, 1.18, 0.82], c, c2 });
      },
      { ground: false }
    );

    // ---------- a leg, from the hip down ----------
    const L = 0.42 * k.leg,
      sock = id === 'sheepdog' || id === 'corgi' || id === 'husky' || id === 'comet';
    model(
      'dogleg_' + id,
      (m) => {
        m.add(
          S.tube(
            [
              [0, 0.02, 0],
              [0, -L * 0.5, 0.006],
              [0, -L + 0.06, 0]
            ],
            0.09,
            0.07,
            9,
            8
          ),
          { cf: (x, y) => mix(hair(0.4), light, sock ? smooth(-L * 0.42, -L * 0.62, y) : 0) }
        );
        m.add(S.sph(0.092, 11, 8), {
          p: [0, -L + 0.052, 0.032],
          s: [1, 0.62, 1.28],
          c: sock ? light : hair(0.25),
          c2: sock ? light : hair(0.6)
        });
        if (k.spots) spot(m, 0.07, -L * 0.55, 0.02, 0.035, 1, 0, 0.2);
      },
      { ground: false }
    );

    // ---------- the tail, from its base ----------
    model(
      'dogtail_' + id,
      (m) => {
        if (k.tail === 'stub') m.add(S.puff(0.13, 9, 0.24, 3, 5), { p: [0, 0.03, -0.05], c: top, crease: fur });
        else if (k.tail === 'thin')
          m.add(
            S.tube(
              [
                [0, 0, 0.02],
                [0, 0.1, -0.14],
                [0, 0.27, -0.24],
                [0, 0.44, -0.24]
              ],
              0.05,
              0.018,
              8,
              12
            ),
            { cf: (x, y) => mix(hair(0.7), k.spots || fur, smooth(0.3, 0.38, y)) }
          );
        else if (k.tail === 'curl')
          m.add(
            S.tube(
              [
                [0, 0, 0.03],
                [0, 0.13, -0.09],
                [0, 0.28, -0.08],
                [0, 0.33, 0.05],
                [0, 0.23, 0.12]
              ],
              0.09,
              0.06,
              10,
              16
            ),
            { cf: (x, y, z) => mix(hair(0.6), light, smooth(-0.02, 0.1, z) * smooth(0.12, 0.2, y)) }
          );
        else {
          m.add(
            S.tube(
              [
                [0, 0, 0.03],
                [0, 0.08, -0.11],
                [0, 0.22, -0.2],
                [0, 0.38, -0.23]
              ],
              0.062,
              0.05,
              8,
              10
            ),
            { c: fur, c2: top, glow }
          );
          m.add(S.puff(0.15, 13, 0.2, 5, 9, 1), {
            p: [0, 0.29, -0.215],
            r: [-0.22, 0, 0],
            s: [0.62, 1.5, 0.82],
            cf: (x, y, z, t, cr) =>
              mix(mix(hair(0.3 + t * 0.6), light, smooth(0.62, 0.76, t)), fur, (1 - smooth(0, 0.6, cr)) * 0.3),
            glow
          });
          if (k.tail === 'comet')
            m.add(S.star(0.16, 0.07, 5, 0.05), { p: [0, 0.57, -0.2], c: 0xffe27a, c2: 0xffffff, glow: 1 });
        }
      },
      { ground: false }
    );
  });

  // ---------- things to play with ----------
  model(
    'ball',
    (m) => {
      m.add(S.sph(0.15, 18, 13), { c: 0xf04a7c, c2: 0xff8fb0 });
      [0, 1, 2, 3, 4, 5].forEach((i) => {
        // a star on every side, so you can see it roll
        const d = [
          [0, 0, 1],
          [0, 0, -1],
          [1, 0, 0],
          [-1, 0, 0],
          [0, 1, 0],
          [0, -1, 0]
        ][i];
        m.add(S.star(0.085, 0.04, 5, 0.02), {
          p: [d[0] * 0.146, d[1] * 0.146, d[2] * 0.146],
          r: [(d[1] * -Math.PI) / 2, (d[0] * Math.PI) / 2 + (d[2] < 0 ? Math.PI : 0), 0],
          c: 0xffe27a,
          c2: 0xfff6c8
        });
      });
    },
    { ground: false }
  );
  model(
    'bone',
    (m) => {
      m.add(S.cyl(0.05, 0.05, 0.3, 9), { r: [0, 0, Math.PI / 2], c: 0xf3ead6, c2: 0xffffff });
      [-1, 1].forEach((s) =>
        [-1, 1].forEach((t) => m.add(S.sph(0.072, 9, 7), { p: [s * 0.16, t * 0.05, 0], c: 0xf3ead6, c2: 0xffffff }))
      );
    },
    { ground: false }
  );
})((window.GF = window.GF || {}));
