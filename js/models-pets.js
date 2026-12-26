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
