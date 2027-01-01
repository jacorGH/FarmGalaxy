/* Galaxy Farm: the coop, everything inside it, and the animals that live there. All of them are made from the numbers in D.BIRDS. */
(function (GF) {
  'use strict';
  const S = GF.shapes,
    D = GF.data,
    { V3, TAU, clamp, lerp, smooth, rng } = GF,
    model = GF.model,
    mix = S.mix,
    INK = 0x1c1426,
    W1 = 0x8a5a36,
    W2 = 0xb98251,
    W3 = 0x6b4226,
    HAY = 0xe8b84a,
    HAY2 = 0xffe08a;

  // An egg-shaped body, lifted at the back like a hen's. w, h, l: half its width, height and length.
  const body = (w, h, l, lift, n) => {
    const g = new THREE.SphereGeometry(1, n || 20, 18).rotateX(Math.PI / 2), // rings run from nose to tail, so stripes come out straight
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        b = Math.max(0, -z);
      p.setXYZ(i, x * w * (1 - b * 0.28), y * h * (1 - b * 0.3) + b * b * lift, z * l);
    }
    g.userData.smooth = true;
    return g;
  };

  // ---------- the animals ----------
  // x > 0 is its left side. Body, head, leg and wing are separate so they can move; a chick is one piece.
  Object.keys(D.BIRDS).forEach((k) => {
    const b = D.BIRDS[k];
    // the egg, with spots
    model(
      'egg_' + k,
      (m) => {
        const g = new THREE.SphereGeometry(1, 30, 24),
          p = g.attributes.position,
          r = rng(b.sell),
          dot = [],
          glows = k === 'phoenix' || k === 'kiwi' ? 0.3 : k === 'owl' ? 0.15 : 0;
        for (let i = 0; i < 13; i++) {
          const y = 1 - ((i + 0.5) / 13) * 2,
            a = i * 2.4 + r(),
            q = Math.sqrt(1 - y * y);
          dot.push([new V3(Math.cos(a) * q, y, Math.sin(a) * q), 0.15 + r() * 0.13]);
        }
        const egg = (v) => {
            const t = v.y * 0.5 + 0.5;
            return [v.x * 0.18 * (1.06 - t * 0.28), v.y * 0.22 + 0.22, v.z * 0.18 * (1.06 - t * 0.28)];
          },
          cols = [],
          v = new V3();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          const e = egg(v);
          let c = mix(mix(b.shell, 0x8a6a80, 0.1), mix(b.shell, 0xffffff, 0.35), v.y * 0.5 + 0.5);
          for (const [d, w] of dot) c = mix(c, b.dots, smooth(w + 0.05, w - 0.03, v.angleTo(d)));
          cols.push(c);
          p.setXYZ(i, e[0], e[1], e[2]);
        }
        g.userData.smooth = true;
        let n = 0;
        m.add(g, { cf: () => cols[n++], glow: glows });
      },
      { ground: false }
    );

    b.looks.forEach((L, li) => {
      const id = k + (li || ''),
        [base, top, belly, wing] = L,
        bw = b.tall ? 0.3 : 0.31,
        bh = b.tall ? 0.45 : b.owl ? 0.4 : 0.3,
        bl = b.tall || b.owl ? 0.28 : k === 'bunny' ? 0.38 : 0.38,
        spotted = b.spotty && b.spotty[li],
        y0 = b.leg + bh * 0.86,
        gl = b.glow ? 0.22 : 0;
      b.y0 = y0;
      // where the neck starts
      b.at = [y0 + bh * (b.tall ? 0.78 : b.owl ? 0.62 : 0.46), b.tall || b.owl ? 0.02 : bl * 0.66];
      const coat = (x, y, z, t) => {
        // pale below and in front, darker on the back
        let c = mix(base, top, smooth(0.45, 1, t));
        const front =
          b.tall || b.owl
            ? smooth(0.35, 0.75, z / bl) * smooth(0.24, 0.16, Math.abs(x))
            : smooth(0.42, 0.12, t) * smooth(-0.7, 0.2, z / bl);
        c = mix(c, belly, front);
        if (b.stripes) c = mix(c, b.stripes, smooth(0.1, 0.35, Math.sin((z / bl) * 7.5 + 0.9)));
        return c;
      };
      model(
        'bird_' + id,
        (m) => {
          if (b.fluffy)
            m.add(S.puff(0.37, 22, 0.18, 4, 9), {
              p: [0, y0, -0.02],
              s: [0.92, 0.84, 1.06],
              cf: (x, y, z, t, cr) => mix(mix(base, belly, 0.1).multiplyScalar(0.8), coat(x, y, z, t), smooth(0, 0.6, cr))
            });
          else
            m.add(body(bw, bh, bl, b.tall || b.owl ? 0 : k === 'bunny' ? 0 : 0.13, 22), { p: [0, y0, 0], cf: coat, glow: gl });
          if (spotted || b.stars) {
            const r = rng(7 + li);
            for (let i = 0; i < 26; i++) {
              const e = 1 - ((i + 0.5) / 26) * 1.5,
                a = i * 2.4 + r() * 0.5,
                q = Math.sqrt(1 - e * e),
                x = Math.cos(a) * q,
                z = Math.sin(a) * q,
                bk = Math.max(0, -z);
              if (b.owl ? z > 0.3 : z > 0.55) continue;
              const at = new V3(x * bw * (1 - bk * 0.28), e * bh * (1 - bk * 0.3) + (b.owl ? 0 : bk * bk * 0.13), z * bl),
                v = new V3(x / bw, e / bh, z / bl).normalize(),
                eu = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), v));
              m.add(b.stars ? S.star(0.042, 0.018, 4, 0.012) : S.sph(0.034 + r() * 0.012, 9, 6), {
                p: [at.x, y0 + at.y, at.z],
                r: [eu.x, eu.y, eu.z],
                s: b.stars ? 1.15 : [1, 1, 0.22],
                c: b.stars ? 0xfff3b0 : mix(wing, 0xffffff, k === 'runner' ? 0.75 : 0.92),
                glow: b.stars ? 0.8 : 0
              });
            }
          }
          // tail
          const tz = -bl * 0.86,
            ty = y0 + (b.tall || b.owl ? -bh * 0.45 : 0.16);
          const fan = (n, spread, len, wid, lean, c, c2, glow) => {
            for (let i = 0; i < n; i++) {
              const a = (i / (n - 1) - 0.5) * spread;
              m.group({ p: [0, ty, tz + 0.06], r: [0, 0, -a] }, (g) =>
                g.add(S.leaf(len * (1 - Math.abs(a) * 0.12), wid, 0.3, 0.3, 5, 0.03), {
                  r: [-Math.PI / 2 - lean, 0, 0],
                  c,
                  c2,
                  glow
                })
              );
            }
          };
          if (b.tail === 'fan') fan(7, 2.1, 0.42, 0.17, 0.55, wing, li === 0 ? 0xffffff : mix(top, base, 0.4));
          if (b.tail === 'flame') {
            fan(5, 1.5, 0.56, 0.17, 0.7, 0xff5a2a, 0xffe27a, 0.55);
            fan(3, 0.7, 0.4, 0.13, 0.5, 0xffb03a, 0xfff2b0, 0.7);
          }
          if (b.tail === 'long') fan(3, 0.36, 0.72, 0.13, 1.05, wing, belly);
          if (b.tail === 'peacock')
            for (let i = 0; i < 11; i++) {
              const a = (i / 10 - 0.5) * 2.7;
              m.group({ p: [0, ty - 0.05, tz + 0.08], r: [0, 0, -a] }, (g) => {
                g.add(S.leaf(0.78, 0.2, 0.1, 0.25, 6, 0.024), { r: [-Math.PI / 2 - 0.38, 0, 0], c: 0x2f7fb8, c2: 0x6fe0c8 });
                g.add(S.crystal(0.055, 0.15, 0.4, 6), {
                  p: [0, 0.6, -0.235],
                  r: [0.3, 0, 0],
                  c: 0xb48cff,
                  c2: 0xf0e0ff,
                  glow: 0.5
                });
              });
            }
          if (b.tail === 'puff')
            m.add(S.puff(b.crest === 'ears' ? 0.13 : 0.16, 9, 0.25, 3, 3), {
              p: [0, y0 + 0.06, -bl * 1.0],
              c: belly,
              crease: wing
            });
          if (b.tail === 'short') fan(3, 0.9, 0.24, 0.16, b.tall || b.owl ? 1.9 : 0.75, wing, base);
          if (b.tail === 'sting') m.add(S.cone(0.05, 0.16, 8), { p: [0, y0 + 0.1, -bl - 0.03], r: [-1.9, 0, 0], c: INK });
          if (k === 'bunny')
            [-1, 1].forEach((s) => {
              m.add(S.sph(0.07, 9, 7), { p: [s * 0.1, 0.1, 0.24], s: [0.9, 1.5, 1], c: belly });
              m.add(S.sph(0.17, 12, 9), { p: [s * 0.2, 0.2, -0.16], s: [0.65, 1.0, 1.1], c: base, c2: top });
            });
          if (b.crest === 'shrooms')
            [
              [0.06, 0.02, 0.12],
              [-0.11, -0.12, 0.09],
              [0.13, -0.2, 0.075]
            ].forEach(([x, z, r]) => {
              m.add(S.cyl(r * 0.35, r * 0.45, 0.14, 7), { p: [x, y0 + 0.34, z], c: 0xfff3e0 });
              m.add(new THREE.SphereGeometry(r, 12, 6, 0, TAU, 0, Math.PI / 2), {
                p: [x, y0 + 0.39, z],
                s: [1.1, 0.9, 1.1],
                c: 0x3fe0a0,
                c2: 0xc8ffe0,
                glow: 0.75
              });
            });
        },
        { ground: 0.8 }
      );

      // ---------- head: neck from the middle, then a round head ----------
      const N = b.neck,
        hr = b.owl ? 0.25 : b.tall ? 0.215 : b.fluffy ? 0.2 : k === 'bunny' ? 0.21 : k === 'flamingo' ? 0.165 : 0.185,
        hy = N + hr * 0.72,
        hz = b.tall || b.owl ? 0.04 : 0.05 + N * 0.35,
        hc = b.head || base,
        ht = b.head ? mix(b.head, 0x8dffb0, 0.35) : top;
      b.hy = hy;
      b.hz = hz;
      b.hr = hr;
      const face = (m, o) => {
        const e = b.owl ? 0.095 : k === 'bunny' ? 0.052 : 0.046,
          sx = b.owl ? 0.105 : hr * 0.68,
          ez = b.owl ? hr * 0.82 : hr * 0.66,
          ey = hr * 0.16;
        [-1, 1].forEach((s) => {
          if (b.owl)
            m.add(S.cyl(0.125, 0.125, 0.03, 16), { p: [s * sx, hy + ey, hz + ez - 0.01], r: [Math.PI / 2, 0, 0], c: belly });
          if (b.tall)
            m.add(S.sph(0.085, 10, 8), { p: [s * hr * 0.58, hy + 0.0, hz + hr * 0.62], s: [0.9, 1.15, 0.6], c: 0xffffff });
          if (b.owl) m.add(S.sph(e, 12, 9), { p: [s * sx, hy + ey, hz + ez + 0.015], s: [1, 1, 0.5], c: 0xffc93a, glow: 0.35 });
          m.add(S.sph(b.owl ? 0.062 : e, 11, 8), {
            p: [s * sx * (b.tall ? 0.95 : 1), hy + ey, hz + ez + (b.owl ? 0.045 : b.tall ? 0.045 : 0.03)],
            s: [0.9, 1.12, 0.6],
            c: INK
          });
          m.add(S.sph(e * 0.36, 5, 4), {
            p: [s * sx + 0.012, hy + ey + e * 0.42, hz + ez + (b.owl ? 0.085 : b.tall ? 0.072 : 0.058)],
            c: 0xffffff,
            glow: 0.9
          });
          if (!o && !b.owl && !b.tall)
            m.add(S.sph(0.03, 7, 5), {
              p: [s * hr * 0.82, hy - hr * 0.25, hz + hr * 0.5],
              s: [0.6, 0.8, 1],
              c: k === 'hen' ? 0xff7a72 : 0xffa0b4
            });
        });
        const by = hy - hr * 0.14,
          bz = hz + hr * 0.86,
          O = 0xffb02e,
          O2 = 0xffd25c;
        if (b.bill === 'beak')
          m.add(S.cone(0.062, b.tall ? 0.17 : 0.14, 8), {
            p: [0, by, bz + 0.055],
            r: [Math.PI / 2 + 0.12, 0, 0],
            s: [1, 1, 0.8],
            c: O,
            c2: O2
          });
        if (b.bill === 'hook' || b.bill === 'owl')
          m.add(S.cone(0.055, 0.14, 8), {
            p: [0, by - 0.02, bz + 0.04],
            r: [Math.PI / 2 + 0.75, 0, 0],
            c: b.bill === 'owl' ? O : 0x5a2a24,
            c2: O2
          });
        if (b.bill === 'long')
          m.add(S.cone(0.048, 0.25, 8), { p: [0, by, bz + 0.1], r: [Math.PI / 2 + 0.1, 0, 0], c: 0x4a3a40, c2: 0x7a6670 });
        if (b.bill === 'probe')
          m.add(
            S.tube(
              [
                [0, by, bz - 0.03],
                [0, by - 0.05, bz + 0.17],
                [0, by - 0.16, bz + 0.34]
              ],
              0.042,
              0.016,
              7,
              8
            ),
            { c: 0xffdfae, c2: 0xfff2d8 }
          );
        if (b.bill === 'hookbig') {
          m.add(
            S.tube(
              [
                [0, by + 0.02, bz - 0.04],
                [0, by, bz + 0.1],
                [0, by - 0.12, bz + 0.14]
              ],
              0.062,
              0.03,
              8,
              8
            ),
            { c: 0xffe9d8, c2: 0xffe9d8 }
          );
          m.add(S.sph(0.042, 8, 6), { p: [0, by - 0.125, bz + 0.14], s: [0.9, 1.5, 0.9], c: INK });
        }
        if (b.bill === 'duck')
          m.add(S.sph(0.1, 14, 9), { p: [0, by, bz + 0.05], s: [0.92, 0.36, 1.25], c: 0xff9a2e, c2: 0xffc45c });
        if (b.bill === 'bunny') {
          [-1, 1].forEach((s) =>
            m.add(S.sph(0.075, 10, 8), { p: [s * 0.05, by - 0.045, bz - 0.005], s: [1, 0.8, 0.8], c: belly })
          );
          m.add(S.sph(0.03, 8, 6), { p: [0, by + 0.01, bz + 0.05], s: [1.25, 0.85, 0.8], c: 0xff8aa8 });
        }
      };
      const crown = (m) => {
        const y = hy + hr * 0.86;
        if (b.crest === 'comb') {
          [
            [0.1, 0.07, 0.055],
            [0.02, 0.1, 0.066],
            [-0.07, 0.07, 0.055]
          ].forEach(([z, h, r]) =>
            m.add(S.sph(r, 9, 7), { p: [0, y + h * 0.35, hz + z], s: [0.55, 1.25, 1], c: 0xd92e3a, c2: 0xff6a62 })
          );
          [-1, 1].forEach((s) =>
            m.add(S.sph(0.038, 8, 6), { p: [s * 0.026, hy - hr * 0.68, hz + hr * 0.86], s: [0.8, 1.5, 0.8], c: 0xe23b44 })
          );
        }
        if (b.crest === 'flame')
          [
            [0, 0.26, 0.1],
            [-0.3, 0.2, 0.085],
            [0.32, 0.18, 0.08]
          ].forEach(([a, h, w], i) =>
            m.add(S.leaf(h, w * 1.5, -0.3, 0.3, 4, 0.03), {
              p: [0, y - 0.03, hz - 0.01],
              r: [-Math.PI / 2 + 0.25, 0, 0],
              s: [1, 1, 1],
              order: 'ZXY',
              c: 0xff6a2a,
              c2: i ? 0xffc84a : 0xfff2a0,
              glow: 0.6
            })
          );
        if (b.crest === 'tuft')
          [0, 0.35, -0.3].forEach((a, i) =>
            m.add(S.leaf(0.24 - i * 0.03, 0.09, 0.3, 0.3, 4, 0.02), {
              p: [0, y - 0.03, hz - 0.02],
              r: [-Math.PI / 2 - 0.5 + a, 0, 0],
              c: wing,
              c2: top
            })
          );
        if (b.crest === 'crown')
          [-0.5, 0, 0.5].forEach((a) =>
            m.group({ p: [0, y - 0.03, hz], r: [0.1, 0, -a] }, (g) => {
              g.add(S.cyl(0.01, 0.01, 0.16, 5), { p: [0, 0.08, 0], c: 0x2c3a9a });
              g.add(S.crystal(0.035, 0.1, 0.4, 6), { p: [0, 0.14, 0], c: 0x8fd0ff, c2: 0xffffff, glow: 0.5 });
            })
          );
        if (b.crest === 'pom')
          m.add(S.puff(0.2, 14, 0.22, 4, 5), { p: [0, y + 0.03, hz - 0.03], s: [1, 0.86, 1], c: 0xffffff, crease: wing });
        if (b.crest === 'ears')
          [-1, 1].forEach((s) =>
            m.group({ p: [s * 0.085, y - 0.04, hz - 0.03], r: [-0.22, 0, -s * 0.16] }, (g) => {
              g.add(S.sph(0.08, 10, 9), { p: [0, 0.2, 0], s: [0.85, 2.9, 0.5], c: base, c2: top });
              g.add(S.sph(0.05, 9, 8), { p: [0, 0.2, 0.025], s: [0.8, 3.3, 0.5], c: 0xffb3c4 });
            })
          );
        if (b.crest === 'feelers')
          [-1, 1].forEach((s) => {
            m.add(
              S.tube(
                [
                  [s * 0.05, y - 0.03, hz + 0.03],
                  [s * 0.08, y + 0.11, hz + 0.05],
                  [s * 0.13, y + 0.17, hz + 0.1]
                ],
                0.012,
                0.012,
                5,
                6
              ),
              { c: INK }
            );
            m.add(S.sph(0.034, 7, 5), { p: [s * 0.13, y + 0.18, hz + 0.1], c: 0x4a2f14 });
          });
        if (b.crest === 'tufts')
          [-1, 1].forEach((s) =>
            m.add(S.cone(0.06, 0.17, 7), { p: [s * 0.15, y + 0.01, hz - 0.01], r: [-0.1, 0, -s * 0.45], c: base, c2: top })
          );
      };
      model(
        'birdhead_' + id,
        (m) => {
          const nc = b.head || base;
          if (!b.tall && !b.owl && !b.fluffy && k !== 'bunny')
            m.add(
              S.tube(
                k === 'flamingo'
                  ? [
                      [0, -0.1, -0.04],
                      [0, 0.08, 0.12],
                      [0, 0.26, 0.02],
                      [0, hy, hz]
                    ]
                  : [
                      [0, -0.12, -0.08],
                      [0, N * 0.5, hz * 0.35],
                      [0, hy, hz]
                    ],
                k === 'flamingo' ? 0.1 : 0.19,
                k === 'flamingo' ? 0.075 : hr * 0.8,
                22,
                12
              ),
              { c: nc, c2: nc, glow: gl }
            );
          if (b.head)
            m.add(S.tor(hr * 0.98, 0.032, 7, 24), { p: [0, N * 0.24, hz * 0.2], r: [Math.PI / 2 + 0.3, 0, 0], c: 0xffffff });
          m.add(S.sph(hr, 18, 13), {
            p: [0, hy, hz],
            s: k === 'bunny' ? [0.95, 0.9, 1.02] : [1, 1, 1],
            cf: (x, y, z, t) => (b.owl && z > hr * 0.55 ? mix(base, belly, 0.4) : mix(hc, ht, smooth(0.4, 1, t))),
            glow: gl
          });
          face(m);
          crown(m);
        },
        { ground: false }
      );

      // ---------- leg and wing ----------
      model(
        'birdleg_' + id,
        (m) => {
          const l = b.leg + (b.fluffy ? 0.1 : 0.06);
          if (k === 'bunny') {
            m.add(S.sph(0.075, 10, 8), { p: [0, -b.leg + 0.045, 0.06], s: [0.9, 0.62, 1.7], c: belly });
            return;
          }
          m.add(S.cyl(0.026, 0.024, l, 7), { p: [0, -b.leg + l / 2, 0], c: b.legCol });
          if (k === 'flamingo') m.add(S.sph(0.04, 7, 5), { p: [0, -b.leg * 0.5, 0], c: mix(b.legCol, 0x8a2050, 0.25) });
          if (b.swims)
            m.add(S.sph(0.1, 10, 6), {
              p: [0, -b.leg + 0.02, 0.07],
              s: [1, 0.24, 1.25],
              c: b.legCol,
              c2: mix(b.legCol, 0xffffff, 0.25)
            });
          else
            [-0.55, 0, 0.55].forEach((a) =>
              m.add(S.sph(0.03, 6, 4), {
                p: [Math.sin(a) * 0.065, -b.leg + 0.02, 0.02 + Math.cos(a) * 0.065],
                r: [0, a, 0],
                s: [0.8, 0.7, 2.5],
                c: b.legCol
              })
            );
        },
        { ground: false }
      );
      if (k !== 'bunny')
        model(
          'birdwing_' + id,
          (m) => {
            // lies back along the body; out is +x
            if (k === 'bumble') {
              m.add(S.sph(0.12, 12, 8), {
                p: [0, 0.1, -0.12],
                r: [0.7, 0, 0],
                s: [0.16, 0.75, 1.35],
                c: 0xdff2ff,
                c2: 0xffffff,
                glow: 0.25
              });
              return;
            }
            const len = b.tall ? 0.36 : 0.3;
            m.add(S.sph(0.17, 12, 9), {
              p: b.tall || b.owl ? [0.02, -len * 0.5, -0.02] : [0.02, -0.02, -len * 0.42],
              s: b.tall || b.owl ? [0.3, len * 3.6, 0.85] : [0.34, 0.8, len * 4.1],
              c: wing,
              c2: mix(wing, top, 0.55),
              glow: gl
            });
            if (!b.tall && !b.owl)
              [0, 1, 2].forEach((i) =>
                m.add(S.leaf(0.2, 0.1, 0.1, 0.3, 4, 0.022), {
                  p: [0.03, 0.03 - i * 0.055, -0.2 + i * 0.03],
                  r: [0.12 + i * 0.1, Math.PI, 0],
                  c: mix(wing, base, 0.25),
                  c2: wing,
                  glow: gl
                })
              );
          },
          { ground: false }
        );

      // ---------- freshly hatched: a ball of fluff ----------
      const soft = mix(top, k === 'hen' && li === 0 ? 0xffdf6a : belly, k === 'hen' && li === 0 ? 0.75 : 0.25);
      model(
        'chick_' + id,
        (m) => {
          const c1 = b.tall ? 0x9aa3bd : b.owl ? 0xa9a6e0 : soft;
          m.add(S.puff(0.2, 16, 0.12, 4, 12), {
            p: [0, 0.23, 0],
            s: [1, 0.94, 1.02],
            c: mix(c1, base, 0.2),
            c2: c1,
            crease: mix(c1, base, 0.5)
          });
          m.add(S.sph(0.155, 16, 11), { p: [0, 0.44, 0.05], c: b.head ? soft : c1, c2: mix(c1, 0xffffff, 0.3) });
          [-1, 1].forEach((s) => {
            m.add(S.sph(0.034, 9, 7), { p: [s * 0.085, 0.46, 0.18], s: [0.9, 1.15, 0.6], c: INK });
            m.add(S.sph(0.012, 5, 4), { p: [s * 0.085 + 0.01, 0.478, 0.203], c: 0xffffff, glow: 0.9 });
            m.add(S.sph(0.07, 9, 6), { p: [s * 0.185, 0.24, -0.02], s: [0.4, 0.8, 1.2], c: mix(c1, base, 0.3) });
            m.add(S.sph(0.03, 6, 4), { p: [s * 0.075, 0.02, 0.05], s: [1, 0.6, 1.7], c: b.legCol });
            if (b.crest === 'ears')
              m.add(S.sph(0.045, 9, 7), { p: [s * 0.06, 0.64, 0.01], r: [-0.2, 0, -s * 0.2], s: [0.8, 2.3, 0.6], c: c1 });
            if (b.crest === 'feelers') m.add(S.sph(0.02, 6, 5), { p: [s * 0.06, 0.63, 0.08], c: INK });
          });
          if (k !== 'bunny')
            m.add(k === 'duck' ? S.sph(0.055, 10, 7) : S.cone(0.034, 0.08, 7), {
              p: [0, 0.425, 0.215],
              r: k === 'duck' ? [0, 0, 0] : [Math.PI / 2, 0, 0],
              s: k === 'duck' ? [1, 0.4, 1.1] : 1,
              c: 0xffa52e,
              c2: 0xffc45c
            });
          else m.add(S.sph(0.02, 7, 5), { p: [0, 0.43, 0.2], c: 0xff8aa8 });
          if (b.stripes) m.add(S.tor(0.178, 0.028, 6, 18), { p: [0, 0.24, -0.02], r: [Math.PI / 2 - 0.1, 0, 0], c: b.stripes });
          if (b.crest === 'flame')
            m.add(S.leaf(0.15, 0.1, -0.2, 0.3, 4, 0.02), {
              p: [0, 0.57, 0.04],
              r: [-Math.PI / 2, 0, 0],
              c: 0xff8a3a,
              c2: 0xfff2a0,
              glow: 0.6
            });
          if (b.crest === 'pom') m.add(S.puff(0.1, 9, 0.24, 3, 5), { p: [0, 0.6, 0.03], c: 0xffffff, crease: wing });
        },
        { ground: 0.85 }
      );
    });
  });
  // half an eggshell, for hats and for hatching
  model(
    'shell',
    (m) => {
      const pts = [];
      for (let i = 0; i < 9; i++) pts.push(i);
      const g = new THREE.SphereGeometry(0.2, 18, 7, 0, TAU, 0, Math.PI * 0.5),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++)
        if (p.getY(i) < 0.02) {
          const a = Math.atan2(p.getZ(i), p.getX(i));
          p.setY(i, Math.abs((((a / TAU) * 9 + 9) % 1) - 0.5) * 0.11 - 0.03);
        }
      m.add(g, { c: 0xfff0dc, c2: 0xffffff });
    },
    { ground: false }
  );
  model(
    'birdlid',
    (m) =>
      [-1, 1].forEach((s) =>
        m
          .add(S.sph(0.056, 10, 7), { p: [s * 0.126, 0.03, 0.148], s: [0.9, 1.1, 0.72], c: 0xe6dfe6, tint: 1 })
          .add(S.tor(0.032, 0.008, 5, 9, Math.PI * 0.9), { p: [s * 0.128, 0.03, 0.186], r: [0, 0, Math.PI + 0.16], c: INK })
      ),
    { ground: false, outline: false, shadow: false }
  );
  model(
    'birdlid_owl',
    (m) =>
      [-1, 1].forEach((s) =>
        m
          .add(S.sph(0.078, 10, 7), { p: [s * 0.078, 0.03, 0.166], s: [1, 1, 0.6], c: 0xffffff, tint: 1 })
          .add(S.tor(0.045, 0.009, 5, 10, Math.PI * 0.9), { p: [s * 0.078, 0.03, 0.212], r: [0, 0, Math.PI + 0.16], c: INK })
      ),
    { ground: false, outline: false, shadow: false }
  );
  model('feather', (m) => m.add(S.leaf(0.3, 0.1, 0.35, 0.3, 5, 0.012), { c: 0xfff6ea, c2: 0xffffff }), {
    ground: false,
    outline: false
  });

  // a chick that has made itself at home on your head
  model(
    'hat_chick',
    (m) =>
      m.group({ p: [0, 1.32, 0] }, (h) => {
        h.add(S.tor(0.27, 0.09, 7, 20), { p: [0, 0.28, 0], r: [Math.PI / 2, 0, 0], c: HAY, c2: HAY2, jit: 0.05 });
        h.add(S.puff(0.24, 16, 0.12, 4, 12), { p: [0, 0.48, 0], c: 0xffcf4a, c2: 0xffe98a, crease: 0xe8a82e });
        h.add(S.sph(0.18, 16, 11), { p: [0, 0.72, 0.05], c: 0xffd95c, c2: 0xfff0a8 });
        [-1, 1].forEach((s) => {
          h.add(S.sph(0.036, 9, 7), { p: [s * 0.095, 0.74, 0.2], s: [0.9, 1.15, 0.6], c: INK });
          h.add(S.sph(0.07, 9, 6), { p: [s * 0.22, 0.5, -0.02], s: [0.4, 0.8, 1.2], c: 0xf0b83a });
        });
        h.add(S.cone(0.038, 0.09, 7), { p: [0, 0.7, 0.25], r: [Math.PI / 2, 0, 0], c: 0xff9a2e });
      }),
    { ground: false }
  );

  // ---------- the coop from outside ----------
  const board = (m, w, h, d, n, a, b, o) =>
    m.group(o, (g) => {
      for (let i = 0; i < n; i++)
        g.add(S.box((w / n) * 0.96, h, d, 0.03, 1), {
          p: [-w / 2 + ((i + 0.5) * w) / n, h / 2, 0],
          c: i % 2 ? a : b,
          jit: 0.02
        });
    });
  model(
    'coop',
    (m) => {
      const R1 = 0xe8503f,
        R2 = 0xff7a5c,
        C1 = 0xffe9c4,
        C2 = 0xfff6e0;
      [
        [-1.05, 0.8],
        [1.05, 0.8],
        [-1.05, -0.8],
        [1.05, -0.8]
      ].forEach(([x, z]) => m.add(S.box(0.2, 0.7, 0.2, 0.05), { p: [x, 0.25, z], c: W3, c2: W1 }));
      m.add(S.box(2.6, 0.16, 2.1, 0.06), { p: [0, 0.6, 0], c: W1, c2: W2 });
      board(m, 2.3, 1.35, 1.75, 8, C1, C2, { p: [0, 0.66, 0] });
      [-1, 1].forEach((s) => m.add(S.gable(2.36, 1.0, 0.14), { p: [0, 1.98, s * 0.81], c: C1, c2: C2 }));
      [
        [-1.14, 0.87],
        [1.14, 0.87],
        [-1.14, -0.87],
        [1.14, -0.87]
      ].forEach(([x, z]) => m.add(S.box(0.16, 1.42, 0.16, 0.04), { p: [x, 1.34, z], c: W3, c2: W1 }));
      // scalloped red roof
      const w = 3.05,
        h = 1.22,
        rows = 5,
        sl = Math.hypot(w / 2, h),
        an = Math.atan2(h, w / 2);
      [-1, 1].forEach((s) => {
        for (let r = 0; r < rows; r++)
          for (let k = 0, c = 4 + (r % 2); k < c; k++) {
            const t = (r + 0.5) / rows;
            m.add(S.box((sl / rows) * 1.34, 0.12, (2.4 / c) * 0.98, 0.05, 2), {
              p: [s * (w / 2) * (1 - t), 1.98 + h * t + 0.02 * r, -1.2 + ((k + 0.5) * 2.4) / c],
              r: [0, 0, s > 0 ? -an + 0.07 : an - 0.07],
              c: (k + r) % 2 ? R1 : R2
            });
          }
      });
      m.add(S.box(0.24, 0.18, 2.46, 0.07), { p: [0, 3.26, 0], c: 0xffc04a, c2: 0xffe08a });
      // round door with light behind it
      m.add(S.cyl(0.56, 0.56, 0.1, 24), { p: [0, 1.28, 0.9], r: [Math.PI / 2, 0, 0], c: W3 });
      m.add(S.cyl(0.45, 0.45, 0.13, 24), { p: [0, 1.28, 0.91], r: [Math.PI / 2, 0, 0], c: 0xffcf6a, c2: 0xffe9a8, glow: 0.65 });
      m.add(S.tor(0.5, 0.07, 7, 24), { p: [0, 1.28, 0.97], c: W2, c2: 0xd9a870 });
      m.add(S.box(0.07, 0.9, 0.08, 0.02), { p: [0, 1.28, 0.985], c: W2 });
      // ladder down to the grass
      m.group({ p: [0, 0.62, 0.98], r: [0.62, 0, 0] }, (g) => {
        g.add(S.box(0.74, 0.08, 1.24, 0.03), { p: [0, 0, 0.56], c: W2, c2: 0xd9a870 });
        for (let i = 0; i < 5; i++) g.add(S.box(0.74, 0.07, 0.08, 0.02), { p: [0, 0.06, 0.16 + i * 0.22], c: W3 });
      });
      // a nest box on the side, heart window, hay, lamp
      m.add(S.box(0.56, 0.62, 1.1, 0.06), { p: [1.4, 1.02, 0], c: C1, c2: C2 });
      m.add(S.box(0.72, 0.1, 1.26, 0.04), { p: [1.43, 1.4, 0], r: [0, 0, -0.28], c: R1, c2: R2 });
      m.add(S.sph(0.11, 10, 8), { p: [-0.075, 2.44, 0.9], s: [1, 1, 0.5], c: 0xff6f9a });
      m.add(S.sph(0.11, 10, 8), { p: [0.075, 2.44, 0.9], s: [1, 1, 0.5], c: 0xff6f9a });
      m.add(S.cone(0.155, 0.2, 10), { p: [0, 2.31, 0.9], r: [Math.PI, 0, 0], s: [1, 1, 0.38], c: 0xff6f9a });
      [
        [-1.18, 0.62],
        [-1.2, -0.2],
        [1.5, 0.92]
      ].forEach(([x, z], i) =>
        m.add(S.puff(0.26 - i * 0.03, 9, 0.3, 3, 3 + i), {
          p: [x, 0.1, z + 0.3],
          s: [1.2, 0.6, 1],
          c: HAY,
          c2: HAY2,
          crease: 0xb07f2a
        })
      );
      m.add(
        S.tube(
          [
            [0.82, 2.0, 0.9],
            [0.84, 2.1, 1.12],
            [0.84, 2.02, 1.22]
          ],
          0.025,
          0.025,
          5
        ),
        { c: 0x3d3550 }
      );
      m.add(S.box(0.15, 0.2, 0.15, 0.04), { p: [0.84, 1.86, 1.22], c: 0xffd98a, glow: 2 });
      // weather hen on the roof
      m.add(S.cyl(0.025, 0.025, 0.5, 6), { p: [0, 3.55, 0.7], c: 0x3d3550 });
      m.add(S.cyl(0.014, 0.014, 0.6, 5), { p: [0, 3.62, 0.7], r: [0, 0, Math.PI / 2], c: 0x3d3550 });
      m.add(body(0.06, 0.13, 0.19, 0.1, 12), { p: [0, 3.86, 0.7], r: [0, Math.PI / 2, 0], c: 0xffc02e, c2: 0xffe27a });
      m.add(S.sph(0.075, 9, 7), { p: [0.17, 4.0, 0.7], c: 0xffc02e, c2: 0xffe27a });
      m.add(S.cone(0.03, 0.08, 6), { p: [0.27, 3.99, 0.7], r: [0, 0, -Math.PI / 2], c: 0xe8503f });
    },
    { ground: 0.8 }
  );

  // ---------- inside ----------
  // A great round room of boards with round windows. You walk on a little ball of straw in the middle of it.
  const DOME = 21,
    WIN = [];
  for (let i = 0; i < 14; i++) {
    const y = 1 - ((i + 0.5) / 14) * 2,
      a = i * 2.399963 + 0.5,
      q = Math.sqrt(1 - y * y);
    WIN.push(new V3(Math.cos(a) * q, y, Math.sin(a) * q));
  }
  GF.DOME = { r: DOME, win: WIN };
  model(
    'coop_dome',
    (m) => {
      const A = 84,
        E = 42,
        WR = 0.19,
        pos = [],
        col = [],
        idx = [];
      const at = (i, j) => {
        const a = (i / A) * TAU,
          e = (j / E - 0.5) * Math.PI;
        return new V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      };
      const snap = (v) => {
        for (const w of WIN) {
          const d = v.angleTo(w);
          if (d < WR + 0.004) {
            const t = v.clone().addScaledVector(w, -v.dot(w));
            if (t.lengthSq() < 1e-9) GF.tangents(w, t);
            t.normalize();
            return [w.clone().multiplyScalar(Math.cos(WR)).addScaledVector(t, Math.sin(WR)), 1];
          }
        }
        return [v, 0];
      };
      const P1 = S.C(0xa06f42),
        P2 = S.C(0x94643a),
        P3 = S.C(0xac7a4a);
      for (let j = 0; j < E; j++)
        for (let i = 0; i < A; i++) {
          const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)].map(snap),
            n = pos.length / 3;
          // three columns make one board; boards start and stop at different heights
          const b = Math.floor(i / 2),
            k = (b * 7 + Math.floor((j + ((b * 5) % 9)) / 9) * 3) % 5,
            c = (k < 2 ? P1 : k < 4 ? P2 : P3).clone().multiplyScalar(i % 2 ? 1 : 0.94);
          q.forEach(([v]) => {
            pos.push(v.x, v.y, v.z);
            col.push(c);
          });
          if (q[0][1] + q[1][1] + q[2][1] < 3) idx.push(n, n + 1, n + 2);
          if (q[0][1] + q[2][1] + q[3][1] < 3) idx.push(n, n + 2, n + 3);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute(
        'normal',
        new THREE.Float32BufferAttribute(
          pos.map((x) => -x),
          3
        )
      );
      g.setIndex(idx);
      let n = 0;
      m.add(g, { s: DOME, cf: () => col[n++] });
      // beams
      for (let i = 0; i < 6; i++) m.add(S.tor(DOME - 0.35, 0.34, 6, 72), { r: [0, (i / 6) * Math.PI, 0], c: 0x6b4226 });
      [-0.62, 0.0, 0.62].forEach((e) =>
        m.add(S.tor((DOME - 0.3) * Math.cos(e), 0.3, 6, 72), {
          p: [0, Math.sin(e) * (DOME - 0.3), 0],
          r: [Math.PI / 2, 0, 0],
          c: 0x7a4c2b
        })
      );
      // window frames
      WIN.forEach((w) => {
        const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), w.clone().negate()),
          e = new THREE.Euler().setFromQuaternion(q),
          R = Math.sin(WR) * DOME,
          d = Math.cos(WR) * DOME - 0.2;
        m.group({ p: w.clone().multiplyScalar(d).toArray(), r: [e.x, e.y, e.z] }, (h) => {
          h.add(S.tor(R, 0.42, 8, 32), { c: 0xd9a05c, c2: 0xf0c07c });
          h.add(S.box(0.3, R * 2, 0.3, 0.05), { c: 0xc98f4e });
          h.add(S.box(R * 2, 0.3, 0.3, 0.05), { c: 0xc98f4e });
        });
      });
    },
    { ground: false, shadow: false, outline: false }
  );
  // a lantern on a long rope; the rope goes up to the roof
  model(
    'coop_lamp',
    (m) => {
      m.add(S.cyl(0.03, 0.03, 9, 5), { p: [0, 5.2, 0], c: 0x4a3020 });
      m.add(S.cone(0.42, 0.34, 12), { p: [0, 0.62, 0], c: 0xe8503f, c2: 0xff8a6a });
      m.add(S.sph(0.3, 14, 10), { p: [0, 0.28, 0], c: 0xffc45c, c2: 0xfff0b0, glow: 1 });
      m.add(S.tor(0.3, 0.035, 6, 18), { p: [0, 0.28, 0], r: [Math.PI / 2, 0, 0], c: W3 });
    },
    { ground: false }
  );
  model('coop_door', (m) => {
    m.add(S.box(2.0, 0.2, 1.1, 0.06), { p: [0, 0.06, 0.2], c: W1, c2: W2 });
    m.add(S.cyl(1.12, 1.12, 0.3, 30), { p: [0, 1.26, -0.05], r: [Math.PI / 2, 0, 0], c: W3, c2: W1 });
    m.add(S.cyl(0.92, 0.92, 0.34, 30), { p: [0, 1.26, -0.05], r: [Math.PI / 2, 0, 0], c: 0x6fc8f5, c2: 0xbdeaff, glow: 0.55 });
    m.add(S.tor(0.99, 0.12, 8, 30), { p: [0, 1.26, 0.12], c: W2, c2: 0xe0b070 });
    m.add(S.sph(0.4, 12, 8), { p: [-0.3, 0.72, 0.1], s: [1.2, 0.5, 0.2], c: 0x7fd56a, glow: 0.4 });
    m.add(S.sph(0.4, 12, 8), { p: [0.34, 0.66, 0.1], s: [1.1, 0.45, 0.2], c: 0x5fbf4e, glow: 0.4 });
    m.add(S.star(0.17, 0.08, 5, 0.05), { p: [0, 2.44, 0.14], c: 0xffc93a, c2: 0xfff2a0, glow: 0.4 });
  });
  const straw = (m, r, h, y) => {
    m.add(S.tor(r, h, 7, 20), { p: [0, y, 0], r: [Math.PI / 2, 0, 0], c: HAY, c2: HAY2, jit: 0.05 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU,
        q = rng(i + 3)();
      m.add(S.leaf(0.24, 0.05, -0.2, 0.2, 3, 0.014), {
        p: [Math.cos(a) * r, y + h * 0.5, Math.sin(a) * r],
        r: [-0.25 - q * 0.5, Math.PI / 2 - a + (i % 2 ? 1.3 : -1.2), 0],
        order: 'YXZ',
        c: i % 3 ? HAY : 0xc98f2e,
        c2: HAY2
      });
    }
  };
  model('strawnest', (m) => {
    m.add(S.cyl(0.42, 0.36, 0.16, 16), { p: [0, 0.08, 0], c: 0xc98f2e, c2: HAY });
    straw(m, 0.42, 0.11, 0.17);
  });
  model('warmnest', (m) => {
    m.add(
      S.lathe(
        [
          [0.001, 0],
          [0.62, 0],
          [0.84, 0.2],
          [0.88, 0.42],
          [0.78, 0.44],
          [0.7, 0.26],
          [0.001, 0.22]
        ],
        22
      ),
      { c: 0x9a6236, c2: 0xd39a5c }
    );
    [0.14, 0.3].forEach((y, i) =>
      m.add(S.tor(0.78 + i * 0.08, 0.05, 6, 26), { p: [0, y, 0], r: [Math.PI / 2, 0, 0], c: i ? 0xe0ae70 : 0xb87f48 })
    );
    straw(m, 0.66, 0.13, 0.4);
    m.add(
      S.tube(
        [
          [0.9, 0.1, -0.5],
          [0.98, 1.2, -0.55],
          [0.7, 1.95, -0.35],
          [0.12, 1.98, -0.05]
        ],
        0.05,
        0.04,
        7,
        16
      ),
      { c: 0x6a5f88, c2: 0x8f84ad }
    );
    m.add(new THREE.SphereGeometry(0.34, 18, 8, 0, TAU, 0, Math.PI / 2), { p: [0, 1.66, 0], c: 0xe8503f, c2: 0xff8a6a });
    m.add(S.sph(0.2, 12, 9), { p: [0, 1.64, 0], c: 0xffb04a, c2: 0xffe08a, glow: 1 });
  });
  model('haybale', (m) => {
    m.add(S.box(1.3, 0.72, 0.8, 0.14, 4), { p: [0, 0.36, 0], c: 0xd9a33a, c2: HAY2, jit: 0.06 });
    [-0.36, 0.36].forEach((x) => m.add(S.box(0.07, 0.76, 0.84, 0.03), { p: [x, 0.36, 0], c: 0xb0553a }));
    for (let i = 0; i < 12; i++) {
      const r = rng(i + 20);
      m.add(S.leaf(0.24, 0.05, 0.3, 0.2, 3, 0.014), {
        p: [(r() - 0.5) * 1.2, 0.7, (r() - 0.5) * 0.7],
        r: [-0.5 - r(), r() * 6, 0],
        order: 'YXZ',
        c: HAY,
        c2: HAY2
      });
    }
  });
  // the clock: inside, its hand crawls and its pendulum takes its time
  model('coop_clock', (m) => {
    m.add(S.box(1.0, 0.3, 0.7, 0.06), { p: [0, 0.13, 0], c: W3, c2: W1 });
    m.add(S.box(0.78, 2.1, 0.52, 0.07), { p: [0, 1.25, 0], c: W1, c2: W2 });
    m.add(S.box(0.46, 1.2, 0.56, 0.05), { p: [0, 1.0, 0], c: 0x2c1f3a });
    m.add(S.box(1.06, 0.95, 0.62, 0.12, 4), { p: [0, 2.6, 0], c: W1, c2: W2 });
    m.add(S.gable(1.3, 0.46, 0.66), { p: [0, 3.06, 0], c: 0xe8503f, c2: 0xff7a5c });
    m.add(S.cyl(0.38, 0.38, 0.08, 24), { p: [0, 2.6, 0.32], r: [Math.PI / 2, 0, 0], c: 0xfff3d8 });
    m.add(S.tor(0.38, 0.05, 7, 26), { p: [0, 2.6, 0.35], c: 0xffc93a, c2: 0xffe79a });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      m.add(S.box(0.03, i % 3 ? 0.05 : 0.09, 0.02, 0.005, 1), {
        p: [Math.sin(a) * 0.29, 2.6 + Math.cos(a) * 0.29, 0.37],
        r: [0, 0, -a],
        c: 0x5a3a28
      });
    }
  });
  model(
    'coop_hand',
    (m) => {
      m.add(S.box(0.04, 0.3, 0.03, 0.01, 1), { p: [0, 0.12, 0], c: 0xd9434a });
      m.add(S.sph(0.04, 8, 6), { c: 0xd9434a });
    },
    { ground: false, outline: false }
  );
  model(
    'coop_pend',
    (m) => {
      m.add(S.box(0.03, 0.86, 0.02, 0.008, 1), { p: [0, -0.43, 0], c: 0xffd257 });
      m.add(S.cyl(0.14, 0.14, 0.05, 16), { p: [0, -0.86, 0], r: [Math.PI / 2, 0, 0], c: 0xffc02e, c2: 0xffe89a });
    },
    { ground: false }
  );
  model('coop_roost', (m) => {
    [-1, 1].forEach((s) =>
      m.group({ p: [s * 0.9, 0, 0], r: [-0.45, 0, 0] }, (g) =>
        g.add(S.box(0.12, 1.5, 0.12, 0.04), { p: [0, 0.7, 0], c: W3, c2: W1 })
      )
    );
    [0.35, 0.75, 1.15].forEach((y) =>
      m.add(S.cyl(0.055, 0.055, 2.1, 8), { p: [0, y, -y * 0.46], r: [0, 0, Math.PI / 2], c: W2 })
    );
  });
  model('x_nest', (m) => {
    m.add(S.cyl(0.42, 0.36, 0.16, 16), { p: [0, 0.08, 0], c: 0xc98f2e, c2: HAY });
    straw(m, 0.42, 0.11, 0.17);
    m.add(S.sph(0.19, 20, 14), { p: [0, 0.34, 0], s: [1, 1.24, 1], c: 0x8fb0ff, c2: 0xe8f0ff });
  });
})((window.GF = window.GF || {}));
