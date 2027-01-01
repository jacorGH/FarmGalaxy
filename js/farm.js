/* Galaxy Farm: hoeing, planting, watering, harvesting, clearing land, fences, building, and what happens overnight. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, rand, pick, chance } = GF,
    D = GF.data,
    G = GF.gfx,
    W = GF.worlds,
    T = GF.things,
    S = GF.S,
    U = G.U,
    act = GF.act;
  const F = (GF.farm = {});
  const _v = new V3(),
    _u = new V3(),
    _p = new V3(),
    _q = new THREE.Quaternion();
  const above = (e, h) => _p.copy(e.pos).addScaledVector(e.dir, h);
  const get = (id) => T.byId.get(id);

  // ---------- soil ----------
  // New plots line up with the nearest one, so fields come out in neat rows.
  F.snapPlot = function (w, dir) {
    const near = T.near(w, dir, 2.7, 'plot');
    if (!near) return { dir: dir.clone(), q: null };
    const x = _v.set(1, 0, 0).applyQuaternion(near.q).clone(),
      z = _u.set(0, 0, 1).applyQuaternion(near.q).clone(),
      d = dir.clone().sub(near.dir),
      G1 = 1.62;
    let i = Math.round((d.dot(x) * w.r) / G1),
      j = Math.round((d.dot(z) * w.r) / G1);
    if (!i && !j) {
      if (Math.abs(d.dot(x)) > Math.abs(d.dot(z))) i = Math.sign(d.dot(x)) || 1;
      else j = Math.sign(d.dot(z)) || 1;
    }
    const nd = near.dir
      .clone()
      .addScaledVector(x, (i * G1) / w.r)
      .addScaledVector(z, (j * G1) / w.r)
      .normalize();
    return { dir: nd, q: GF.stand(nd, z, new THREE.Quaternion()) };
  };
  F.plotProblem = function (w, dir) {
    if (w.hub) return 'Star Market is for trading. Farm on another world.';
    if (!w.farmable) return 'Nothing will grow here.';
    const cap = GF.plotCap(w);
    if (cap <= 0) return `The ground is too poor. Bring ${w.name} to Soil first.`;
    if (GF.plotsOn(w) >= cap)
      return w.stage < 5
        ? `All ${cap} plots used. Restore ${w.name} further for more.`
        : `All ${cap} plots used on this world.`;
    if (w.basinAt(dir, 0.35)) return 'Too close to the water.';
    if (w.slope(dir) > 0.75) return 'Too steep to dig here.';
    if (!T.clearAt(w, dir, 0.55)) return 'Something is in the way.';
    return null;
  };
  act.plow = function ({ w: wid, d }) {
    const w = W.by[wid];
    let dir = new V3(...d).normalize(),
      sn = F.snapPlot(w, dir);
    if (F.plotProblem(w, sn.dir)) sn = { dir, q: null };
    const no = F.plotProblem(w, sn.dir);
    if (no) {
      GF.toast(no, 'hoe');
      return;
    }
    const make = (s) => {
      const e = T.add(w, 'plot', s.dir, { q: s.q || null, pop: true, crop: null });
      GF.track('plowed');
      G.burst(above(e, 0.1), e.dir, 9, {
        col: [0x8a5a36, 0x5a3722],
        kind: 'flake',
        size: 0.26,
        end: 0.08,
        rise0: 1.2,
        rise: 3.0,
        out: 1.7,
        fall: 9,
        life: 0.6
      });
      return e;
    };
    const first = make(sn);
    GF.sfx('dig');
    // the Nova Hoe carries on for two more
    const row = GF.tier('hoe').row || 1;
    if (row > 1) {
      const z = _v.set(0, 0, 1).applyQuaternion(first.q).clone(),
        from = GF.net.actor ? null : GF.player.dir;
      const sg = from && z.dot(first.dir.clone().sub(from)) < 0 ? -1 : 1;
      for (let i = 1; i < row; i++) {
        const nd = first.dir
          .clone()
          .addScaledVector(z, (sg * i * 1.62) / w.r)
          .normalize();
        if (!F.plotProblem(w, nd)) make({ dir: nd, q: GF.stand(nd, z, new THREE.Quaternion()) });
      }
    }
    if (chance(0.1)) {
      const bd = T.freeSpot(w, 0.4, { near: first.dir, min: 1.1, max: 2.6, strict: true, tries: 20 });
      if (bd) T.addBerry(w, bd, { pop: true });
    }
    W.trimCover();
    GF.sync();
  };
  act.plant = function ({ id, seed }) {
    const e = get(id),
      c = D.CROPS[seed];
    if (!e || !c || e.crop) return;
    if (!GF.knowsSeed(seed) || !GF.growsOn(seed, e.w)) {
      GF.toast(`${c.name} will not grow here in ${GF.seasonOn(e.w)}.`, 'seeds');
      return;
    }
    if (S.money < c.cost) {
      GF.toast(`You need ${c.cost} coins for that. Wood and stone sell at Star Market.`, 'coin');
      return;
    }
    S.money -= c.cost;
    e.crop = { id: seed, stage: 0, days: 0, wet: !!e.w.raining, born: U.uTime.value };
    T.hit(e);
    GF.track('planted');
    GF.sfx('plant');
    G.burst(above(e, 0.2), e.dir, 6, {
      col: [0x9be56e, 0x6cc04f],
      kind: 'petal',
      size: 0.22,
      rise0: 0.8,
      rise: 2,
      out: 1,
      fall: 5,
      life: 0.6
    });
    GF.sync();
  };
  const wetOne = (e) => {
    const c = e.crop;
    if (!c || c.wet || c.dead || c.stage === 2 || D.CROPS[c.id].noWater) return false;
    c.wet = true;
    c.wilted = false;
    T.hit(e);
    GF.track('watered');
    G.burst(above(e, 1.1), e.dir, 7, {
      col: 0xc4eeff,
      kind: 'drop',
      size: 0.18,
      rise0: -0.5,
      rise: 0.4,
      out: 0.9,
      fall: 7,
      life: 0.5,
      spread: 0.5
    });
    return true;
  };
  act.water = function ({ id, wide }) {
    const e = get(id);
    if (!e || !e.crop) return;
    if (wetOne(e)) GF.sfx('water');
    if (wide)
      T.within(e.w, e.dir, 2.5, 'plot').forEach((o) => {
        if (o !== e) wetOne(o);
      });
    GF.sync();
  };
  act.harvest = function ({ id }) {
    const e = get(id),
      c = e && e.crop;
    if (!c || c.stage !== 2 || c.dead) return;
    const def = D.CROPS[c.id],
      item = def.yields || c.id,
      n = S.powers.greenthumb && chance(0.2) ? 2 : 1;
    GF.add(item, n);
    GF.track('harvested');
    S.grown[c.id] = (S.grown[c.id] || 0) + 1;
    T.hit(e);
    GF.sfx('harvest');
    GF.ui.float(e, `+${n} ${D.item(item).name}`, item);
    G.burst(above(e, 0.7), e.dir, 9, {
      col: [0xffe68a, 0x9be56e, 0xffffff],
      kind: 'star',
      size: 0.26,
      light: 1,
      rise0: 0.8,
      rise: 2.4,
      out: 1.5,
      fall: 3,
      life: 0.7
    });
    if (def.regrow > 0) {
      c.stage = 1;
      c.days = Math.max(0, def.grow - def.regrow);
      c.wet = !!e.w.raining;
      c.born = U.uTime.value;
      c.counted = false;
    } else e.crop = null;
    GF.sync();
  };
  act.clearCrop = function ({ id }) {
    const e = get(id);
    if (!e || !e.crop) return;
    const dead = e.crop.dead;
    e.crop = null;
    T.hit(e);
    GF.sfx('pop');
    G.burst(above(e, 0.4), e.dir, 7, {
      col: [0x9a7a4f, 0x6b5b3a],
      kind: 'petal',
      size: 0.24,
      rise: 2,
      out: 1.4,
      fall: 5,
      life: 0.7
    });
    if (dead) GF.track('cleared');
    GF.sync();
  };
  act.unplow = function ({ id }) {
    const e = get(id);
    if (!e) return;
    T.remove(e);
    GF.sfx('pop');
    W.trimCover();
    GF.sync();
  };

  // ---------- trees, rocks, weeds ----------
  const BARK = [0x9a6a44, 0xc08a58],
    CHIP = {
      grey: 0xb9b8cc,
      red: 0xe08a56,
      crystal: 0x9fb0ff,
      ember: 0xff8a2b,
      moon: 0xdfe4f6,
      moss: 0x93e065,
      ice: 0xe6f8ff,
      mire: 0x54e0a8,
      comb: 0xffcf52,
      coral: 0xffb0a0,
      gumdrop: 0xff9ac6,
      star: 0xfff3b0
    };
  function fell(e, how) {
    const w = e.w,
      wood = e.res === 'wood';
    T.remove(e, 'shrink');
    if (e.type === 'prop') {
      const n = wood ? 1 + (chance(0.25) ? 1 : 0) : 1;
      S.inv[wood ? 'wood' : 'stone'] += n;
      GF.ui.float(e, `+${n} ${wood ? 'wood' : 'stone'}`, wood ? 'wood' : 'stone');
      GF.track(wood ? 'felled' : 'broken');
      if (!wood && (w.def.mine || (w.def.rock === 'crystal' && chance(0.3)))) {
        S.inv.crystal++;
        GF.ui.float(e, '+1 crystal', 'crystal', 0.5);
        GF.track('crystals');
      }
      if (wood && chance(0.3)) T.addBerry(w, e.dir, { pop: true });
      G.burst(above(e, wood ? 1.2 : 0.5), e.dir, 16, {
        col: wood ? BARK.concat(0x7fcf5f) : [CHIP[e.m] || 0xcccccc, 0x8a8799],
        kind: 'flake',
        size: 0.34,
        end: 0.1,
        rise0: 1,
        rise: 4.5,
        out: 2.8,
        fall: 10,
        life: 0.8
      });
      GF.sfx(wood ? 'fall' : 'break');
    } else {
      G.burst(above(e, 0.3), e.dir, 9, {
        col: [0xc9ef62, 0x7fae35],
        kind: 'petal',
        size: 0.26,
        rise0: 1,
        rise: 3,
        out: 1.8,
        fall: 7,
        life: 0.6
      });
      if (how !== 'quiet') GF.sfx('pop');
      GF.track('weeded');
      if (chance(0.12)) T.addBerry(w, e.dir, { pop: true });
    }
    F.checkCleared(w);
    W.trimCover();
  }
  act.strike = function ({ id, n }) {
    const e = get(id);
    if (!e) return;
    if (e.type === 'weed') {
      fell(e);
      GF.sync();
      return;
    }
    if (e.type !== 'prop') return;
    e.hp -= n || 1;
    T.hit(e);
    if (e.hp <= 0) {
      fell(e);
      GF.sync();
      return;
    }
    GF.sfx(e.res === 'wood' ? 'chop' : 'clink');
    G.burst(above(e, e.res === 'wood' ? 0.8 : 0.6), e.dir, 7, {
      col: e.res === 'wood' ? BARK : [CHIP[e.m] || 0xcccccc, 0xffffff],
      kind: 'flake',
      size: 0.24,
      end: 0.08,
      rise0: 0.5,
      rise: 2.6,
      out: 2.4,
      fall: 9,
      life: 0.55
    });
    GF.sync();
  };
  act.stomp = function ({ w: wid, d }) {
    const w = W.by[wid],
      dir = new V3(...d);
    let n = 0;
    T.within(w, dir, 4.2).forEach((e) => {
      if (e.type === 'weed') {
        fell(e, 'quiet');
        n++;
      } else if (e.type === 'prop') {
        e.hp -= 3;
        T.hit(e);
        if (e.hp <= 0) {
          fell(e, 'quiet');
          n++;
        }
      } else if (e.type === 'sheep') e.joy = 1;
    });
    GF.sync();
  };
  act.gather = function ({ id }) {
    const e = get(id);
    if (!e) return;
    if (e.type === 'berry') {
      S.inv.berry++;
      GF.ui.float(e, '+1 berry', 'berry');
      GF.track('berries');
      G.burst(above(e, 0.4), e.dir, 6, {
        col: [0xff7a92, 0xffffff],
        kind: 'star',
        size: 0.22,
        light: 1,
        rise: 2,
        out: 1.2,
        life: 0.6
      });
    } else if (e.type === 'wildgrass') {
      const n = 1 + (chance(0.35) ? 1 : 0);
      GF.add('fodder', n);
      GF.ui.float(e, `+${n} fodder`, 'fodder');
      GF.track('cut');
      G.burst(above(e, 0.4), e.dir, 9, {
        col: [0xc3ea6b, 0x3f8f3c, 0xe8c96a],
        kind: 'petal',
        size: 0.26,
        rise0: 1,
        rise: 2.8,
        out: 1.8,
        fall: 6,
        life: 0.7
      });
    } else return;
    T.remove(e);
    GF.sfx('harvest');
    GF.sync();
  };

  // ---------- fences ----------
  // Ends of neighbouring fences meet. A new one attaches to the nearest free end; the hand swings one round its joint.
  const SPAN = 1.4,
    SNAP = 2.6,
    REACH = 4.0;
  const axis = (f) => new V3(1, 0, 0).applyQuaternion(f.q).normalize();
  const nearFence = (w, dir, reach, skip) => T.near(w, dir, reach, (e) => e.type === 'fence' && e !== skip);
  const taken = (w, dir, skip) => w.ents.some((e) => e.type === 'fence' && e !== skip && e.dir.distanceTo(dir) * w.r < 0.55);
  const ends = (f) => {
    const a = axis(f);
    return [SPAN, -SPAN].map((d) =>
      f.dir
        .clone()
        .addScaledVector(a, d / f.w.r)
        .normalize()
    );
  };
  const lineUp = (f, dir) => {
    const q = f.q.clone();
    q.premultiply(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0).applyQuaternion(q), dir));
    return q;
  };
  // Where a fence would go if you placed it at `dir`.
  F.fenceSpot = function (w, dir, look) {
    const n = nearFence(w, dir, SNAP);
    if (n) {
      const free = ends(n).filter((d) => !taken(w, d, null));
      if (free.length) {
        free.sort((a, b) => a.distanceTo(dir) - b.distanceTo(dir));
        return { dir: free[0], q: lineUp(n, free[0]) };
      }
      return { dir: dir.clone(), q: lineUp(n, dir) };
    }
    // a lone fence stands across your path
    const f = look.clone();
    GF.flatten(f, dir);
    if (f.lengthSq() < 1e-6) GF.tangents(dir, f);
    return { dir: dir.clone(), q: GF.stand(dir, f.normalize(), new THREE.Quaternion()) };
  };
  F.fenceProblem = (w, dir) =>
    w.basinAt(dir, -0.2)
      ? 'Too close to the water.'
      : w.ents.some(
            (e) =>
              !T.roams(e) &&
              e.type !== 'wildgrass' &&
              e.dir.distanceTo(dir) * w.r < (e.type === 'plot' ? 0.75 : e.type === 'fence' ? 0.55 : (e.solid || 0.3) + 0.35)
          )
        ? 'Something is in the way.'
        : null;
  act.fence = function ({ w: wid, d, look }) {
    const w = W.by[wid],
      sp = F.fenceSpot(w, new V3(...d).normalize(), new V3(...look)),
      no = F.fenceProblem(w, sp.dir);
    if (no) {
      GF.toast(no, 'fence');
      return;
    }
    if (S.inv.wood < 1) {
      GF.toast('You need wood. Chop a tree with the hammer.', 'wood');
      return;
    }
    S.inv.wood--;
    const e = T.add(w, 'fence', sp.dir, { q: sp.q, pop: true });
    GF.track('fences');
    GF.sfx('build');
    G.burst(above(e, 0.2), e.dir, 6, {
      col: [0xc08a58, 0xe0d0b8],
      kind: 'flake',
      size: 0.24,
      rise: 1.6,
      out: 1.8,
      fall: 6,
      life: 0.5
    });
    GF.sheep.checkAll();
    W.trimCover();
    GF.sync();
  };
  act.unfence = function ({ id }) {
    const e = get(id);
    if (!e || e.type !== 'fence') return;
    S.inv.wood++;
    T.remove(e);
    GF.sfx('pop');
    GF.ui.float(e, '+1 wood', 'wood');
    GF.sheep.checkAll();
    W.trimCover();
    GF.sync();
  };
  act.turnFence = function ({ id, spin }) {
    const f = get(id);
    if (!f || f.type !== 'fence') return;
    const w = f.w,
      n = nearFence(w, f.dir, REACH, f);
    if (n && Math.abs(f.dir.distanceTo(n.dir) * w.r - SPAN) >= 0.32) {
      // loose: attach it to its neighbour
      const free = ends(n).filter((d) => !taken(w, d, f));
      if (!free.length) {
        GF.toast('Both ends of that fence are taken.', 'fence');
        return;
      }
      free.sort((a, b) => a.distanceTo(f.dir) - b.distanceTo(f.dir));
      f.q.copy(lineUp(n, free[0]));
      T.move(f, free[0]);
      GF.sfx('build');
      GF.sheep.checkAll();
      GF.sync();
      return;
    }
    const post = (g) => {
      const a = axis(g);
      return [SPAN / 2, -SPAN / 2].map((d) =>
        g.dir
          .clone()
          .addScaledVector(a, d / w.r)
          .normalize()
      );
    };
    let pivot = post(f)[0];
    if (n) {
      let bd = 9;
      post(f).forEach((a) =>
        post(n).forEach((b) => {
          const d = a.distanceTo(b);
          if (d < bd) {
            bd = d;
            pivot = a;
          }
        })
      );
    }
    let sp = spin || 1,
      done = false;
    for (let k = 0; k < 2 && !done; k++) {
      const r = new THREE.Quaternion().setFromAxisAngle(pivot, (sp * Math.PI) / 4),
        nd = pivot.clone().add(f.dir.clone().sub(pivot).applyQuaternion(r)).normalize();
      if (!taken(w, nd, f)) {
        const q = f.q.clone().premultiply(r);
        q.premultiply(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0).applyQuaternion(q), nd));
        f.q.copy(q);
        T.move(f, nd);
        done = true;
      }
      sp = -sp;
    }
    if (!done) {
      GF.toast('No room to swing this fence.', 'fence');
      return;
    }
    GF.sfx('build');
    GF.sheep.checkAll();
    W.trimCover();
    GF.sync();
  };

  // ---------- building ----------
  F.canBuild = (k) => GF.level() >= D.BUILDS[k].level;
  F.buildProblem = function (w, dir, k) {
    const b = D.BUILDS[k];
    if (!w.farmable && k !== 'lantern' && k !== 'pad' && k !== 'flowerbed')
      return 'You can only build that on a world you farm.';
    if (w.farmable && w.stage < 1) return `Clear ${w.name} first.`;
    if (w.kind !== 'world') return 'There is no room on a moon this small.';
    if (w.special) return 'Her wool is too soft to build on.';
    if (b.one && w.ents.some((e) => e.kind === k)) return `${w.name} already has a ${b.name}.`;
    if (b.only && W.list.some((o) => o.ents.some((e) => e.kind === k))) return `You already have a ${b.name}.`;
    if (b.max && w.ponds.filter((p) => p.dug).length >= b.max) return `${w.name} has enough ponds.`;
    if (k === 'pond' && w.stage < 3) return `Bring water to ${w.name} first.`;
    if (k === 'pond' && w.sea !== null) return 'There is plenty of water here already.';
    if (w.basinAt(dir, b.r * 0.8)) return 'Too close to the water.';
    if (w.slope(dir) > (b.r > 1.2 ? 0.55 : 0.8)) return 'Too steep to build here.';
    if (!T.clearAt(w, dir, k === 'pond' ? b.r * 1.35 : b.r * 0.85)) return 'Something is in the way.';
    return null;
  };
  act.build = function ({ w: wid, d, k, look }) {
    const w = W.by[wid],
      b = D.BUILDS[k],
      dir = new V3(...d).normalize();
    if (!b) return;
    if (!F.canBuild(k)) {
      GF.toast(`Reach farm level ${b.level} to build this.`, 'build');
      return;
    }
    const no = F.buildProblem(w, dir, k);
    if (no) {
      GF.toast(no, 'build');
      return;
    }
    if (!GF.canPay(b.cost)) {
      GF.toast(`You need ${GF.missing(b.cost)}.`, 'build');
      return;
    }
    GF.pay(b.cost);
    GF.track('built');
    GF.track('b_' + k);
    GF.sfx('build');
    if (k === 'pond') {
      w.addPond(dir, b.r * 0.92, { dug: true, fill: 0 });
      w.reshape();
      T.reseat(w);
      W.makeCover(W.coverWorld());
      GF.toast('A new pond! It is filling up now.', 'drop');
      GF.sfx('splash');
      GF.sync();
      return;
    }
    const f = look ? new V3(...look) : GF.tangents(dir)[0].clone();
    GF.flatten(f, dir).normalize();
    if (b.r > 1.2) {
      w.addFlat(dir, b.r);
      w.reshape();
      T.reseat(w);
    }
    const e = T.add(w, 'build', dir, {
      kind: k,
      q: GF.stand(dir, f.negate(), new THREE.Quaternion()),
      pop: true,
      hay: 0,
      honey: 0,
      made: S.day
    });
    if (k === 'coop') GF.coop.opened();
    G.burst(above(e, 0.3), e.dir, 14, {
      col: [0xffe68a, 0xffffff],
      kind: 'star',
      light: 1,
      size: 0.3,
      rise0: 1,
      rise: 3,
      out0: 0.6,
      out: 2.6,
      fall: 3,
      life: 0.8
    });
    W.trimCover();
    GF.sync();
  };
  // Everything you build can be taken back, and all of it is returned: put down by accident, or in the wrong place.
  const cheapest = () =>
    Object.keys(D.CROPS)
      .filter((id) => !D.CROPS[id].yields && D.CROPS[id].sell)
      .sort((a, b) => D.CROPS[a].sell - D.CROPS[b].sell)[0];
  const giveBack = (c) =>
    Object.keys(c).forEach((k) => {
      if (k === 'money') S.money += c[k];
      else if (k === 'produce') GF.add(cheapest(), c[k]);
      else S.inv[k] += c[k];
    });
  F.costText = (k) => {
    const c = D.BUILDS[k].cost;
    return Object.keys(c)
      .map((i) => `${GF.fmt(c[i])} ${GF.costNames[i]}`)
      .join(', ');
  };
  const returned = (k, move) => {
    GF.sfx('break');
    GF.toast(
      move
        ? `Stand where you want the ${D.BUILDS[k].name}, then press Build.`
        : k === 'coop'
          ? 'Everything came back. The animals wait inside until you build it again.'
          : `${D.BUILDS[k].name} reclaimed: ${F.costText(k)}.`,
      'b_' + k
    );
    W.trimCover();
    GF.sync();
  };
  act.demolish = function ({ id, move }) {
    const e = get(id);
    if (!e || e.type !== 'build') return;
    giveBack(D.BUILDS[e.kind].cost);
    if (e.hay) GF.add('fodder', e.hay);
    if (e.honey) {
      GF.add('honey', e.honey);
      GF.track('honey', e.honey);
    }
    const w = e.w;
    T.remove(e);
    if (w.dropFlat(e.dir)) F.reland(w);
    returned(e.kind, move);
  };
  // The ground changed shape: everything on it settles again.
  F.reland = function (w) {
    w.reshape();
    T.reseat(w);
    if (W.coverWorld() === w) W.makeCover(w);
  };
  // Ponds you dug are part of the land, not things standing on it, so they are found by where they are.
  F.dugPond = (w, dir) => w.ponds.find((p) => p.dug && p.dir.distanceTo(dir) < 0.01);
  F.fillIn = function (w, p) {
    if (GF.fishing.on && GF.fishing.on.b === p) GF.fishing.stop();
    w.dropPond(p);
  };
  act.unpond = function ({ w: wid, d, move }) {
    const w = W.by[wid],
      p = w && F.dugPond(w, new V3(...d));
    if (!p) return;
    giveBack(D.BUILDS.pond.cost);
    F.fillIn(w, p);
    F.reland(w);
    returned('pond', move);
  };
  act.fillTrough = function ({ id }) {
    const e = get(id);
    if (!e || e.kind !== 'trough') return;
    const room = D.BUILDS.trough.holds - (e.hay || 0),
      n = Math.min(room, S.bag.fodder || 0);
    if (!room) {
      GF.toast('The trough is full.', 'fodder');
      return;
    }
    if (!n) {
      GF.toast('No fodder in your bag. Grow grass, or cut wild grass.', 'fodder');
      return;
    }
    GF.take('fodder', n);
    e.hay = (e.hay || 0) + n;
    T.hit(e);
    GF.sfx('munch');
    GF.ui.float(e, `${e.hay} of ${D.BUILDS.trough.holds}`, 'fodder');
    GF.sync();
  };
  act.takeHoney = function ({ id }) {
    const e = get(id);
    if (!e || !e.honey) return;
    GF.add('honey', e.honey);
    GF.track('honey', e.honey);
    GF.ui.float(e, `+${e.honey} honey`, 'honey');
    e.honey = 0;
    T.hit(e);
    GF.sfx('harvest');
    GF.sync();
  };

  // ---------- selling and storing ----------
  act.ship = function () {
    let n = 0;
    Object.keys(S.bag).forEach((id) => {
      if (id === 'fodder') return;
      n += S.bag[id];
      S.bin[id] = (S.bin[id] || 0) + S.bag[id];
      delete S.bag[id];
    });
    if (!n) {
      GF.toast('Nothing in your bag to ship. Fodder stays with you.', 'coin');
      return;
    }
    GF.track('shipped', n);
    T.hit(T.crate);
    GF.sfx('thud');
    GF.toast(`${GF.plural(n, 'item')} in the crate. You are paid when you sleep.`, 'coin');
    GF.sync();
  };
  F.binWorth = () => Object.keys(S.bin).reduce((a, id) => a + S.bin[id] * D.item(id).sell, 0);

  // ---------- restoring a world ----------
  F.setStage = function (w, st, dir) {
    const from = w.lush;
    w.stage = st;
    w.pending = null;
    GF.track('stages');
    w.bloomFrom(dir || (GF.player && GF.player.w === w ? GF.player.dir : new V3(0, 1, 0)), from);
    if (st === 3 && w.ponds.length + (w.sea !== null ? 1 : 0)) GF.sfx('splash');
    GF.emit('stage', w);
    const nm = D.STAGES[st].name,
      seed = st === 2 && w.def.crop;
    GF.ui.news({
      title: `${w.name}: ${nm}`,
      icon: seed || (st === 3 ? 'drop' : st === 5 ? 'bloom' : 'map'),
      tag: st === 5 ? 'Fully restored!' : 'World restored a step',
      text:
        st === 1
          ? 'Room to breathe. Bring materials to the star beacon to make soil.'
          : st === 2
            ? `You can hoe and plant here now. You learned to grow ${D.CROPS[w.def.crop].name}!`
            : st === 3
              ? 'Water at last. Fish, refill your can, or just paddle.'
              : st === 4
                ? 'There is air, clouds and rain. Rain waters your crops for you.'
                : `${w.name} is alive again. Every plot is yours to use.`
    });
    GF.sfx('stage');
    GF.revealWorlds();
  };
  F.checkCleared = function (w) {
    if (w.farmable && w.stage === 0 && !GF.gate(w).locked && T.leftToClear(w) === 0) F.setStage(w, 1);
  };
  act.stage = function ({ w: wid }) {
    const w = W.by[wid];
    if (!w || !w.farmable || w.pending || w.stage >= 5 || GF.gate(w).locked) return;
    const c = D.stageCost(w.r, w.stage);
    if (c.kind === 'clear') {
      F.checkCleared(w);
      return;
    }
    if (c.kind === 'grow') {
      if (w.matured >= c.crops) F.setStage(w, 5);
      return;
    }
    if (!GF.canPay(c)) {
      GF.toast(`You still need ${GF.missing(c)}.`, 'build');
      return;
    }
    GF.pay(c);
    if (c.days) {
      w.pending = { to: w.stage + 1, days: c.days };
      GF.sfx('build');
      GF.toast(`Work has begun. Ready in ${GF.plural(c.days, 'day')}.`, 'map');
    } else F.setStage(w, w.stage + 1);
    GF.sync();
  };

  // ---------- night ----------
  // Collapsing at dawn costs half your energy. A late night costs a little.
  F.restFor = (passedOut) => (passedOut ? 0.5 : S.time < Math.PI * 1.5 ? 1 : 0.7);
  act.sleep = function (o) {
    o = o || {};
    const rest = F.restFor(o.passedOut),
      before = GF.season().key,
      news = [];
    let earned = 0;
    const sold = Object.keys(S.bin)
      .map((id) => ({ id, n: S.bin[id], v: S.bin[id] * D.item(id).sell }))
      .sort((a, b) => b.v - a.v);
    sold.forEach((x) => {
      earned += x.v;
    });
    S.bin = {};
    if (earned) GF.earn(earned);
    S.day++;
    S.time = 0.15;
    GF.track('slept');
    const wish = S.wish;
    S.wish = '';
    // crops
    let ripe = 0,
      dry = 0;
    W.list.forEach((w) =>
      w.ents.forEach((e) => {
        const c = e.crop;
        if (e.type !== 'plot' || !c) return;
        const def = D.CROPS[c.id];
        if (!c.dead && c.stage < 2) {
          if (def.noWater || c.wet) {
            c.days += wish === 'grow' ? 2 : 1;
            c.wilted = false;
          } else {
            if (c.days > 0) c.wilted = true;
            dry++;
          }
          const need = GF.growDays(c.id, w),
            was = c.stage;
          c.stage = c.days >= need ? 2 : c.days / need >= 0.34 ? 1 : 0;
          if (c.stage !== was) c.born = U.uTime.value + rand(0, 0.5);
          if (c.stage === 2) {
            ripe++;
            if (!c.counted) {
              c.counted = true;
              w.matured++;
            }
          }
        }
        c.wet = false;
      })
    );
    // worlds
    W.farmable().forEach((w) => {
      if (w.pending) {
        w.pending.days -= wish === 'haste' ? 9 : 1;
        if (w.pending.days <= 0) F.setStage(w, w.pending.to);
      } else if (w.stage === 4 && w.matured >= D.stageCost(w.r, 4).crops) F.setStage(w, 5);
      F.checkCleared(w);
    });
    // things that work while you sleep
    F.rollWeather();
    if (wish === 'rain')
      W.farmable().forEach((w) => {
        if (w.stage >= 4 && w.id !== 'frost') w.raining = true;
      });
    W.list.forEach((w) => {
      w.ents.forEach((e) => {
        if (e.kind === 'sprinkler') {
          let n = 0;
          T.within(w, e.dir, D.BUILDS.sprinkler.reach, 'plot').forEach((p) => {
            if (p.crop && !p.crop.dead && !p.crop.wet) {
              p.crop.wet = true;
              n++;
            }
          });
          if (n) e.on = U.uTime.value + rand(0, 1);
        }
        if (e.kind === 'hive' && (S.day - (e.made || 0)) % D.BUILDS.hive.days === 0 && (e.honey || 0) < 3)
          e.honey = (e.honey || 0) + 1;
      });
      if (w.raining) {
        w.ents.forEach((e) => {
          if (e.type === 'plot' && e.crop) {
            e.crop.wet = true;
            e.crop.wilted = false;
          }
        });
      }
    });
    GF.sheep.newDay(wish === 'lamb').forEach((x) => news.push(x));
    GF.pets.newDay(news);
    GF.coop.newDay(news);
    T.regrow();
    if (GF.season().key !== before) {
      const s = GF.season();
      let gone = 0;
      W.list.forEach((w) => {
        if (!w.def.climate)
          w.ents.forEach((e) => {
            const c = e.crop;
            if (c && !c.dead && !GF.growsOn(c.id, w)) {
              c.dead = true;
              gone++;
            }
          });
      });
      news.unshift(`${s.name} has arrived!${gone ? ` ${GF.plural(gone, 'crop')} withered with the season.` : ''}`);
      W.list.forEach((w) => W.seasonLook(w, s.key));
      if (W.coverWorld()) W.makeCover(W.coverWorld());
      GF.emit('season', s.key);
    }
    S.stam = Math.round(GF.maxStam() * rest);
    GF.bits.newDay();
    GF.market.newDay();
    GF.comet.newDay(news);
    GF.revealWorlds();
    GF.ui.morning({ day: S.day, earned, sold, ripe, dry, news, rest, passedOut: !!o.passedOut });
    GF.sfx('morning');
    GF.emit('day', S.day);
    GF.save();
    GF.sync();
  };

  // ---------- weather ----------
  // Rain needs air, so only worlds at Air or Bloom get it. Same day, same weather, for you and your guests.
  F.rollWeather = function () {
    W.farmable().forEach((w) => {
      const r = GF.rng(GF.hash(w.id) + S.day * 7919)();
      w.raining = w.stage >= 4 && w.id !== 'frost' && S.day > 3 && r < (GF.seasonOn(w) === 'spring' ? 0.3 : 0.18);
    });
  };
  F.weatherTick = function (dt, w) {
    if (!w.raining && !(w.id === 'frost' && w.stage >= 4) && !(GF.seasonOn(w) === 'winter' && w.stage >= 4)) return;
    const P = GF.player.pos,
      up = GF.player.up;
    GF.tangents(up, _v, _u);
    const snow = !w.raining,
      n = snow ? 26 * dt : 130 * dt * (G.quality() ? 1 : 0.5);
    let k = Math.floor(n) + (chance(n % 1) ? 1 : 0);
    while (k--) {
      const a = rand(TAU),
        r = 13 * Math.sqrt(Math.random()),
        q = new V3()
          .copy(P)
          .addScaledVector(_v, Math.cos(a) * r)
          .addScaledVector(_u, Math.sin(a) * r)
          .addScaledVector(up, snow ? rand(3, 9) : rand(7, 10));
      if (snow)
        G.spark({
          p: q,
          v: _p.copy(up).multiplyScalar(-0.9),
          life: 4,
          size: 0.13,
          end: 0.13,
          kind: 'flake',
          col: 0xffffff,
          a: 0.9,
          wob: 0.6,
          fadeIn: 0.5
        });
      else
        G.spark({
          p: q,
          v: _p.copy(up).multiplyScalar(-17),
          life: 0.52,
          size: 0.17,
          end: 0.17,
          kind: 'drop',
          col: 0xbfe4ff,
          a: 0.75
        });
    }
  };
})((window.GF = window.GF || {}));
