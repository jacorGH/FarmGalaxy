/* Galaxy Farm: draws and animates the bean people: you, your co-op friends and the market folk. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, lerp } = GF,
    D = GF.data,
    G = GF.gfx,
    U = G.U;
  const _base = new THREE.Matrix4(),
    _body = new THREE.Matrix4(),
    _arm = new THREE.Matrix4(),
    _l = new THREE.Matrix4(),
    _r = new THREE.Matrix4();
  const _q = new THREE.Quaternion(),
    _e = new THREE.Euler(),
    _p = new V3(),
    _s = new V3(1, 1, 1),
    _c = new THREE.Color(),
    ONE = new V3(1, 1, 1);
  const local = (x, y, z, rx, ry, rz, s) =>
    _l.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, 'YXZ')), s ? _s.set(s, s, s) : ONE);

  // a: { pos, q, suit, hat, pack, tool, walk 0..1, phase, air 0..1, lean, swing 0..1 or -1, squash, wave, blink, scale }
  // aim: how high the tool arm points · cheer: both arms up · tip: is given the place of the end of a fishing rod
  GF.drawBean = function (a) {
    const w = a.walk || 0,
      ph = a.phase || 0,
      air = a.air || 0,
      sq = a.squash || 0,
      col = _c.set(a.suit),
      t = U.uTime.value;
    const k = a.scale || 1;
    _base.compose(a.pos, a.q, _s.set(k * (1 + sq * 0.35), k * (1 - sq * 0.38), k * (1 + sq * 0.35)));
    const bob = Math.abs(Math.sin(ph)) * 0.075 * w + (w < 0.1 ? Math.sin(t * 2.1) * 0.012 : 0);
    _body.copy(_base).multiply(local(0, bob, 0, (a.lean || 0) + w * 0.14 - air * 0.1, 0, Math.sin(ph) * 0.075 * w));
    G.draw('bean', _body, col);
    G.draw(a.blink ? 'bean_blink' : 'bean_face', _body);
    if (a.pack) G.draw('backpack', _body);
    if (a.hat) G.draw('hat_' + a.hat, _body);
    // feet
    for (let s = -1; s <= 1; s += 2) {
      const f = ph + (s > 0 ? 0 : Math.PI),
        st = Math.sin(f) * w,
        up = Math.max(0, Math.cos(f)) * w;
      G.draw(
        'bean_foot',
        _r
          .copy(_base)
          .multiply(local(s * 0.18, up * 0.17 + air * 0.05, 0.02 + st * 0.27 - air * 0.16, up * -0.5 + air * 0.6, 0, 0)),
        col
      );
    }
    // arms: left (+X) then right (-X), which holds the tool
    const sway = Math.sin(ph) * 0.85 * w,
      high = Math.max(air, (a.cheer || 0) * 1.3);
    G.draw(
      'bean_arm',
      _r.copy(_body).multiply(local(0.36, 0.95, 0, -sway, 0, high * 2.0 + (a.wave ? 2.5 + Math.sin(t * 9) * 0.3 : 0))),
      col
    );
    let rx = sway,
      rz = -high * 2.0,
      sw = a.swing === undefined ? -1 : a.swing;
    if (a.tool || sw >= 0) {
      rx = (a.aim === undefined ? -0.75 : a.aim) + sway * 0.25;
      rz = -air * 0.6;
    }
    if (sw >= 0) {
      const u = sw < 0.35 ? sw / 0.35 : 1 - (sw - 0.35) / 0.65;
      rx = sw < 0.35 ? lerp(-0.75, -2.7, u) : lerp(-0.35, -2.7, Math.pow(1 - clamp((sw - 0.35) / 0.25, 0, 1), 2));
    }
    _arm.copy(_body).multiply(local(-0.36, 0.95, 0, rx, 0, rz));
    G.draw('bean_arm', _r.copy(_arm).multiply(local(0, 0, 0, 0, Math.PI, 0)), col);
    if (a.tool && GF.models.has(a.tool)) {
      const pour = a.tool === 't_water',
        small = pour || a.tool === 't_seed';
      G.draw(
        a.tool,
        _r
          .copy(_arm)
          .multiply(
            local(
              -0.13,
              -0.36,
              small ? 0.08 : 0.03,
              small ? 0.75 + (sw >= 0 && pour ? Math.sin(clamp(sw * 1.3, 0, 1) * Math.PI) * 0.8 + 1.7 : 0) : 1.25,
              small ? 0 : 0.15,
              0,
              small ? 0.95 : 0.92
            )
          )
      );
      if (a.tip && a.tool.startsWith('t_rod')) a.tip.set(0, 1.35, 0.36).applyMatrix4(_r);
    }
  };

  // ---------- market folk ----------
  const F = (GF.folk = {}),
    _v = new V3(),
    _w = new V3(),
    _qq = new THREE.Quaternion();
  F.draw = function (e, t) {
    const f = D.FOLK[e.who];
    if (!f) return;
    // they turn to look at you when you come close
    const pl = GF.player;
    let want = e.q;
    if (pl && pl.w === e.w && !pl.leap && pl.pos.distanceTo(e.pos) < 7) {
      _v.copy(pl.pos).sub(e.pos);
      want = GF.stand(e.dir, _v, _qq);
    }
    if (!e.look) e.look = e.q.clone();
    e.look.slerp(want, 0.08);
    const blink = (t + e.ph0 * 3) % 3.7 < 0.13;
    GF.drawBean({
      pos: e.pos,
      q: e.look,
      suit: f.col,
      hat: f.hat,
      walk: 0,
      phase: 0,
      squash: Math.sin(t * 2.2 + e.ph0) * 0.035,
      blink,
      wave: e.wave && t - e.wave < 1.6,
      tool: e.who === 'bolt' ? 't_hammer_1' : null,
      scale: e.who === 'purl' ? 0.92 : e.who === 'skip' ? 0.95 : 1
    });
  };
})((window.GF = window.GF || {}));
