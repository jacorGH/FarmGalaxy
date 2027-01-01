/* Galaxy Farm: saving, loading, backups, settings, and bringing over farms from the first version. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, rng, hash, pick } = GF,
    D = GF.data,
    S = GF.S,
    W = GF.worlds,
    T = GF.things,
    UI = GF.ui,
    P = GF.player;
  const KEY = 'galaxyFarm.save',
    OLD = 'galaxyFarmSave',
    SETTINGS = 'galaxyFarm.settings';
  const r3 = (x) => Math.round(x * 1000) / 1000,
    r5 = (x) => Math.round(x * 1e5) / 1e5,
    vd = (v) => [r5(v.x), r5(v.y), r5(v.z)],
    vq = (q) => [r5(q.x), r5(q.y), r5(q.z), r5(q.w)],
    b01 = (x) => (x ? 1 : 0);
  const read = (k) => {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    write = (k, v) => {
      try {
        localStorage.setItem(k, v);
        return true;
      } catch (e) {
        return false;
      }
    };

  // ---------- settings ----------
  GF.settings = Object.assign(
    { music: 0.55, sound: 0.8, look: 1, fine: true, fast: true },
    (() => {
      try {
        return JSON.parse(read(SETTINGS)) || {};
      } catch (e) {
        return {};
      }
    })()
  );
  // Calm: slower running, leaps and days, for anyone who turns off Fast pace. Star runs are always fast, so medals stay fair.
  GF.calm = () => GF.settings.fast === false && !GF.market.run;
  GF.applySettings = function () {
    const C = GF.settings;
    GF.audio.setMusic(C.music);
    GF.audio.setSound(C.sound);
    GF.controls.sens = 0.35 + C.look * 0.65;
    const q = C.fine ? 1 : 0;
    if (GF.gfx.renderer && GF.gfx.quality() !== q) {
      GF.gfx.setQuality(q);
      if (W.coverWorld()) W.makeCover(W.coverWorld());
    }
  };
  GF.setSetting = (k, v) => {
    GF.settings[k] = v;
    write(SETTINGS, JSON.stringify(GF.settings));
    GF.applySettings();
  };

  // ---------- one thing, packed small ----------
  const PACK = {
    prop: (e) => ({ r: e.res === 'wood' ? 1 : 0, m: e.m, h: e.hp, s: r3(e.s) }),
    weed: (e) => ({ s: r3(e.s) }),
    wildgrass: (e) => ({ s: r3(e.s) }),
    berry: () => ({}),
    plot: (e) =>
      e.crop
        ? {
            c: [
              e.crop.id,
              e.crop.stage,
              e.crop.days,
              b01(e.crop.wet),
              b01(e.crop.wilted),
              b01(e.crop.dead),
              b01(e.crop.counted)
            ]
          }
        : {},
    fence: () => ({}),
    build: (e) => ({ k: e.kind, y: e.hay || 0, o: e.honey || 0, a: e.made || 0 }),
    deco: (e) => (e.scenery ? { m: e.m, s: r3(e.s) } : null),
    sheep: (e) => ({
      b: e.breed,
      n: e.name,
      w: e.wool,
      g: b01(e.has),
      f: e.fed,
      ft: b01(e.fedToday),
      br: e.brush,
      bt: b01(e.brushed),
      pt: b01(e.petted),
      l: r3(e.love),
      lb: e.lamb,
      pn: b01(e.penned)
    })
  };
  function packEnt(e) {
    const f = PACK[e.type],
      x = f && f(e);
    if (!x) return null;
    const o = Object.assign({ i: e.id, t: e.type, d: vd(e.dir) }, x);
    if (e.type !== 'sheep') o.q = vq(e.q);
    return o;
  }
  const crop = (c) =>
    c && D.CROPS[c[0]]
      ? { id: c[0], stage: c[1], days: c[2], wet: !!c[3], wilted: !!c[4], dead: !!c[5], counted: !!c[6] }
      : null;
  function unpackEnt(w, o, pop) {
    if (!o || !o.d) return null;
    const d = new V3(o.d[0], o.d[1], o.d[2]),
      b = { id: o.i, pop };
    if (o.q) b.q = new THREE.Quaternion(o.q[0], o.q[1], o.q[2], o.q[3]).normalize();
    if (o.s) b.s = o.s;
    switch (o.t) {
      case 'prop':
        b.hp = o.h;
        b.m = o.m;
        return o.r ? (w.def.trees.length || o.m ? T.addTree(w, d, b) : null) : T.addRock(w, d, b);
      case 'weed':
        return T.addWeed(w, d, b);
      case 'wildgrass':
        return T.addWild(w, d, b);
      case 'berry':
        return T.addBerry(w, d, b);
      case 'plot':
        b.crop = crop(o.c);
        return T.add(w, 'plot', d, b);
      case 'fence':
        return T.add(w, 'fence', d, b);
      case 'build':
        if (!D.BUILDS[o.k]) return null;
        b.kind = o.k;
        b.hay = o.y;
        b.honey = o.o;
        b.made = o.a;
        return T.add(w, 'build', d, b);
      case 'deco':
        b.m = o.m;
        b.solid = 0.4;
        b.size = 0.9;
        b.scenery = true;
        b.pr = 0.01;
        return T.add(w, 'deco', d, b);
      case 'sheep':
        return GF.sheep.add(w, d, {
          id: o.i,
          breed: D.BREEDS[o.b] ? o.b : 'meadow',
          name: o.n,
          wool: o.w,
          has: !!o.g,
          fed: o.f,
          fedToday: !!o.ft,
          brush: o.br,
          brushed: !!o.bt,
          petted: !!o.pt,
          love: o.l,
          lamb: o.lb,
          penned: !!o.pn,
          pop
        });
      default:
        return null;
    }
  }
  // drift: false leaves out where sheep are standing, so a wandering sheep does not count as a change.
  GF.packWorld = (w, drift) => ({
    st: w.stage,
    pd: w.pending ? [w.pending.to, w.pending.days] : null,
    m: w.matured,
    f: b01(w.found),
    sd: b01(w.seeded),
    po: w.ponds.map((p) => ({ d: vd(p.dir), r: r3(p.r), g: b01(p.dug), s: r3(p.seed) })),
    bc: w.beacon ? vd(w.beacon.dir) : null,
    e: w.ents
      .map((e) => {
        const o = packEnt(e);
        if (o && drift === false && o.t === 'sheep') delete o.d;
        return o;
      })
      .filter(Boolean)
  });
  const spot = () => {
    const a = P.cam.title && GF.spot ? GF.spot : (GF.coop.inside() && GF.coop.outside()) || { w: P.w, d: P.dir, l: P.look };
    return { w: a.w && a.w.found && a.w.kind !== 'comet' && a.w.kind !== 'inside' ? a.w.id : 'home', d: vd(a.d), l: vd(a.l) };
  };
  GF.collect = () => ({
    v: 13,
    app: GF.VERSION,
    at: Date.now(),
    s: JSON.parse(JSON.stringify(S)),
    h: T.house ? vd(T.house.dir) : null,
    w: W.list.reduce((o, w) => {
      if (w.kind === 'world') o[w.id] = GF.packWorld(w);
      return o;
    }, {}),
    p: spot()
  });

  // ---------- putting a whole galaxy together, from a save or from nothing ----------
  GF.rebuild = function (data) {
    T.clear();
    W.clearCover();
    GF.sheep.followers = [];
    GF.sheep.carried = null;
    GF.pets.dirty = true;
    GF.coop.dirty = true;
    W.list.forEach((w) => {
      w.ponds.forEach((p) => {
        if (p.mesh) {
          w.group.remove(p.mesh);
          p.mesh.geometry.dispose();
          p.mesh.material.dispose();
        }
      });
      w.ponds = [];
      w.flats = [];
      w.paths = null;
      w.clouds = [];
      w.beacon = null;
      w.seeded = false;
      w.pending = null;
      w.matured = 0;
      w.stage = w.kind === 'world' ? w.def.stage || 0 : 5;
      w.found = !w.def.hidden && w.kind !== 'comet';
      w.raining = false;
      w.dirtyShape = true;
    });
    const src = (data && data.w) || {},
      ponds = {},
      beacons = {};
    GF.setState(data ? data.s : {});
    if (!D.CROPS[S.seed]) S.seed = 'turnip';
    if (!D.BUILDS[S.build]) S.build = 'sprinkler';
    if (!D.TOOLS[S.tool]) S.tool = 'hand';
    W.worlds().forEach((w) => {
      const o = src[w.id];
      if (!o) return;
      w.stage = w.def.stage || clamp(o.st | 0, 0, 5);
      w.pending = o.pd ? { to: o.pd[0], days: o.pd[1] } : null;
      w.matured = o.m || 0;
      w.found = !!o.f || !w.def.hidden;
      w.seeded = !!o.sd;
      if (o.po && o.po.length) ponds[w.id] = o.po.map((p) => ({ d: p.d, r: p.r, dug: !!p.g, s: p.s }));
      if (o.bc) beacons[w.id] = o.bc;
    });
    W.list.forEach((w) => {
      w.fill = w.stage >= 3 ? 1 : 0;
      if (w.def.hidden && w.kind === 'moon') w.found = !!(W.by[w.def.hidden] && W.by[w.def.hidden].found);
      if (w.seaBody) w.seaBody.fill = w.fill;
    });
    T.layout({ houseDir: data && data.h ? new V3(...data.h) : null, ponds, beacons });
    W.worlds().forEach((w) => {
      const o = src[w.id];
      if (!o || !o.e) return;
      o.e.forEach((x) => {
        if (x.t === 'build' && D.BUILDS[x.k] && D.BUILDS[x.k].r > 1.2) w.addFlat(new V3(...x.d), D.BUILDS[x.k].r);
      });
      o.e.forEach((x) => {
        try {
          unpackEnt(w, x);
        } catch (e) {
          console.warn('Skipped a broken item', x, e);
        }
      });
    });
    W.worlds().forEach((w) => {
      if (w.found) T.seedWorld(w);
    });
    GF.flock().forEach((e) => GF.sheep.checkPen(e));
    W.list.forEach((w) => {
      T.reseat(w);
      w.u.uLush.value = w.u.uOld.value = w.lush;
      W.seasonLook(w, GF.season().key);
    });
    GF.bits.newDay();
    GF.farm.rollWeather();
    GF.comet.set();
    GF.revealWorlds(true);
    if (!S.orders.length && !GF.net.guest) GF.market.newDay();
  };
  // A friend's phone uses this to apply just what changed on one world.
  GF.patchWorld = function (w, o) {
    if (o.st !== w.stage) {
      const from = w.lush;
      w.stage = o.st;
      w.bloomFrom(P.w === w ? P.dir : new V3(0, 1, 0), from);
      GF.sfx('stage');
      GF.toast(`${w.name}: ${D.STAGES[w.stage].name}!`, 'map');
    }
    w.pending = o.pd ? { to: o.pd[0], days: o.pd[1] } : null;
    w.matured = o.m;
    w.found = !!o.f;
    w.seeded = !!o.sd;
    const po = o.po || [],
      at = (p) => new V3(...p.d),
      gone = w.ponds.filter((p) => p.dug && !po.some((x) => at(x).distanceTo(p.dir) < 0.01)),
      more = po.filter((x) => !w.ponds.some((p) => at(x).distanceTo(p.dir) < 0.01));
    gone.forEach((p) => GF.farm.fillIn(w, p));
    more.forEach((p) => w.addPond(new V3(...p.d), p.r, { dug: !!p.g, seed: p.s, fill: 0 }));
    let land = more.length + gone.length > 0;
    const seen = new Set();
    o.e.forEach((x) => {
      seen.add(x.i);
      let e = T.byId.get(x.i);
      if (e && (e.type !== x.t || e.w !== w) && e.type !== 'sheep') {
        T.remove(e, 'now');
        e = null;
      }
      if (!e) {
        if (x.t === 'build' && D.BUILDS[x.k].r > 1.2) {
          w.addFlat(new V3(...x.d), D.BUILDS[x.k].r);
          land = true;
        }
        unpackEnt(w, x, true);
        return;
      }
      if (x.t !== 'sheep') {
        const nd = new V3(...x.d);
        if (nd.distanceTo(e.dir) > 1e-4) T.move(e, nd);
        e.q.set(x.q[0], x.q[1], x.q[2], x.q[3]);
      }
      if (x.t === 'prop') {
        if (e.hp !== x.h) {
          e.hp = x.h;
          T.hit(e);
        }
      } else if (x.t === 'plot') {
        const c = crop(x.c),
          was = e.crop;
        if (c && was && was.id === c.id && was.stage === c.stage) {
          if (c.wet && !was.wet) T.hit(e);
          c.born = was.born;
        } else if (c) c.born = GF.gfx.U.uTime.value;
        e.crop = c;
      } else if (x.t === 'build') {
        e.hay = x.y;
        e.honey = x.o;
        e.made = x.a;
      } else if (x.t === 'sheep')
        Object.assign(e, {
          name: x.n,
          wool: x.w,
          has: !!x.g,
          fed: x.f,
          fedToday: !!x.ft,
          brush: x.br,
          brushed: !!x.bt,
          petted: !!x.pt,
          love: x.l,
          lamb: x.lb,
          penned: !!x.pn
        });
    });
    w.ents.slice().forEach((e) => {
      if (PACK[e.type] && !(e.type === 'deco' && !e.scenery) && !seen.has(e.id) && e !== GF.sheep.carried) {
        T.remove(e);
        if (e.type === 'build' && w.dropFlat(e.dir)) land = true;
      }
    });
    if (land) {
      w.reshape();
      T.reseat(w);
      if (W.coverWorld() === w) W.makeCover(w);
    } else W.trimCover();
  };

  // ---------- saving ----------
  let failed = false;
  GF.canSave = () => !GF.net.guest && !!P.w && GF.ready && !GF.ending.on;
  GF.save = function () {
    if (!GF.canSave()) return false;
    const ok = write(KEY, JSON.stringify(GF.collect()));
    if (!ok && !failed) {
      failed = true;
      GF.toast('This phone is not letting the game save. Private browsing can cause that.', 'gear');
    }
    return ok;
  };
  setInterval(() => {
    if (!P.cam.title) GF.save();
  }, 20000);
  window.addEventListener('pagehide', () => GF.save());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) GF.save();
  });
  const good = (d) => d && d.v >= 13 && d.s && typeof d.s.day === 'number' && d.w && d.w.home && Array.isArray(d.w.home.e);
  // Finds the farm to open: { data, how } where how is 'new', 'saved' or 'moved' (from the first version).
  GF.findSave = function () {
    const raw = read(KEY);
    if (raw) {
      try {
        const d = JSON.parse(raw);
        if (good(d)) return { data: d, how: 'saved' };
      } catch (e) {
        /* handled below */
      }
      write('galaxyFarm.setAside', raw);
    }
    const old = read(OLD);
    if (old) {
      try {
        const d = JSON.parse(old);
        if (d && Array.isArray(d.planets) && d.planets.length) return { data: fromV1(d), how: 'moved' };
      } catch (e) {
        console.warn('Could not read the old farm', e);
      }
    }
    return { data: null, how: raw || old ? 'lost' : 'new' };
  };

  // ---------- backups ----------
  GF.backup = async function () {
    const d = GF.collect(),
      name = `galaxy-farm-day-${S.day}.json`,
      text = JSON.stringify(d);
    try {
      const f = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        await navigator.share({ files: [f], title: 'Galaxy Farm backup' });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    GF.toast('Backup saved to your downloads.', 'gear');
  };
  GF.restore = function () {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = '.json,application/json';
    i.style.display = 'none';
    document.body.appendChild(i);
    i.onchange = async () => {
      const f = i.files && i.files[0];
      i.remove();
      if (!f) return;
      let d = null;
      try {
        d = JSON.parse(await f.text());
        if (d && Array.isArray(d.planets)) d = fromV1(d);
      } catch (e) {
        d = null;
      }
      if (!good(d)) {
        GF.toast('That file is not a Galaxy Farm backup.', 'gear');
        return;
      }
      UI.ask(
        'Load this farm?',
        `Day ${d.s.day} with ${GF.fmt(d.s.money)} coins. It replaces the farm on this phone now.`,
        'Load it',
        () => {
          GF.ready = false;
          write(KEY, JSON.stringify(d));
          location.reload();
        }
      );
    };
    i.click();
  };
  GF.startOver = function () {
    GF.ready = false;
    try {
      const o = localStorage.getItem(OLD);
      if (o) {
        localStorage.setItem('galaxyFarmSave.old', o);
        localStorage.removeItem(OLD);
      }
      localStorage.removeItem(KEY);
      localStorage.removeItem('galaxyFarm.booting');
    } catch (e) {
      /* storage is off */
    }
    location.reload();
  };

  // ---------- farms from the first version ----------
  // The old game kept exact places in space. Worlds are the same size and in the same order, so everything can go back where it was.
  function fromV1(o) {
    const IDS = ['home', 'red', 'blue', 'ember', 'market', 'aqua', 'moon', 'verdant'],
      s = GF.newState(),
      inv = o.inventory || {},
      w = {},
      r = rng(77);
    let id = 10;
    const known = (l) => {
      const x = {};
      Object.keys(l || {}).forEach((k) => {
        if ((D.CROPS[k] || D.GOODS[k]) && l[k] > 0) x[k] = Math.floor(l[k]);
      });
      return x;
    };
    s.day = Math.max(1, o.day | 0);
    s.money = Math.max(0, Math.round(o.money || 0));
    s.time = 0.3;
    s.inv = { wood: inv.wood | 0, stone: inv.stone | 0, crystal: inv.crystal | 0, berry: inv.berries | 0 };
    s.bag = known(inv.produce);
    s.chest = known(o.storage);
    s.bin = known(o.pendingSale);
    const tl = o.tools || {};
    s.tools = { shears: !!tl.shears, brush: !!tl.brush, rod: !!tl.rod };
    s.tonics = o.staminaUpgrades | 0;
    s.cans = o.canUpgrades | 0;
    s.can = D.CAN_START + s.cans * D.CAN_STEP;
    if (D.CROPS[o.selectedCrop]) s.seed = o.selectedCrop;
    s.intro = true;
    IDS.forEach((k, i) => {
      const p = o.planets[i],
        late = i > 4;
      w[k] = {
        st: k === 'home' || k === 'market' ? 5 : clamp((p && p.stage) | 0, 0, 5),
        pd: p && p.pending ? [clamp(p.pending.target | 0, 1, 5), Math.max(1, p.pending.daysLeft | 0)] : null,
        m: (p && p.maturedHere) | 0,
        f: late ? b01(p && p.discovered) : 1,
        sd: k === 'market' ? 0 : late ? b01(p && p.seeded) : 1,
        po: [],
        bc: null,
        e: []
      };
    });
    const dir = (i, v) => new V3(v.x, v.y, v.z).sub(W.by[IDS[i]].pos).normalize(),
      up = new V3(0, 1, 0),
      level = (q, d) => {
        const a = new THREE.Quaternion(q.x, q.y, q.z, q.w).normalize();
        a.premultiply(new THREE.Quaternion().setFromUnitVectors(up.clone().applyQuaternion(a), d));
        return vq(a);
      };
    const put = (i, t, d, x) => {
        const k = IDS[i];
        if (!k || !isFinite(d.x)) return null;
        const e = Object.assign({ i: id++, t, d: vd(d) }, x);
        w[k].e.push(e);
        return e;
      },
      any = (d) => vq(GF.stand(d, GF.tangents(d)[0].applyAxisAngle(d, r() * TAU)));
    (o.props || []).forEach((p) => {
      if (p.planetIdx === 4 || !IDS[p.planetIdx] || !(p.hits > 0)) return;
      const W0 = W.by[IDS[p.planetIdx]],
        d = dir(p.planetIdx, p.pos),
        wood = p.resource === 'wood';
      put(p.planetIdx, 'prop', d, {
        r: b01(wood),
        m: wood ? pick(W0.def.trees, r()) : W0.def.rock,
        h: clamp(p.hits, 1, 3),
        s: r3(clamp(0.55 + W0.r / 32, 0.72, 1.15) * (0.85 + r() * 0.3)),
        q: any(d)
      });
    });
    (o.weeds || []).forEach((p) => {
      if (p.planetIdx === 4) return;
      const d = dir(p.planetIdx, p.pos);
      put(p.planetIdx, 'weed', d, { s: 1, q: any(d) });
    });
    (o.berries || []).forEach((p) => {
      const d = dir(p.planetIdx, p.pos);
      put(p.planetIdx, 'berry', d, { q: any(d) });
    });
    (o.wildgrass || []).forEach((p) => {
      if (p.planetIdx === 4) return;
      const d = dir(p.planetIdx, p.pos);
      put(p.planetIdx, 'wildgrass', d, { s: 1, q: any(d) });
    });
    const plots = (o.mounds || []).map((p) => {
      const d = dir(p.planetIdx, p.pos);
      return put(p.planetIdx, 'plot', d, { q: level(p.quat, d) });
    });
    (o.crops || []).forEach((c) => {
      const m = c && plots[c.moundIndex];
      if (m && D.CROPS[c.cropId])
        m.c = [
          c.cropId,
          clamp(c.stage | 0, 0, 2),
          c.daysGrown | 0,
          b01(c.wateredToday),
          b01(c.wilted),
          b01(c.dead),
          b01(c.stage === 2)
        ];
    });
    (o.fences || []).forEach((p) => {
      const d = dir(p.planetIdx, p.pos);
      put(p.planetIdx, 'fence', d, { q: level(p.quat, d) });
    });
    const names = D.SHEEP_NAMES.slice();
    (o.creatures || []).forEach((c) => {
      const k = IDS[c.planetIdx];
      if (!k) return;
      const d = new V3(c.offset.x, c.offset.y, c.offset.z).normalize(),
        n = names.splice(Math.floor(r() * names.length), 1)[0] || 'Woolly';
      put(c.planetIdx, 'sheep', d, {
        b: W.by[k].def.breed || 'meadow',
        n,
        w: c.woolDays | 0,
        g: b01(c.hasWool),
        f: c.fineWool ? 3 : c.fedCount | 0,
        ft: b01(c.fedToday),
        br: c.brushStreak | 0,
        bt: b01(c.brushedToday),
        pt: 0,
        l: c.penned ? 30 : 0,
        lb: 0,
        pn: b01(c.penned)
      });
    });

    // new things need room: the cottage, a pond and a star beacon go where nothing was planted or fenced
    const roomy = (k, need, tries, first, far) => {
      const W0 = W.by[k],
        hard = w[k].e.filter((e) => e.t === 'plot' || e.t === 'fence').map((e) => new V3(...e.d));
      let best = null,
        bs = -1e9;
      for (let i = 0; i < tries; i++) {
        const d = i === 0 && first ? first.clone().normalize() : GF.randDir(r);
        if (W0.sea !== null && W0.raw(d) < W0.sea + 0.3) continue;
        let room = 99;
        hard.concat(far || []).forEach((h) => {
          room = Math.min(room, h.distanceTo(d) * W0.r);
        });
        if (room >= need) return d;
        if (room > bs) {
          bs = room;
          best = d;
        }
      }
      return best || GF.randDir(r);
    };
    const fixed = [T.HOME.crate, T.HOME.chest],
      h = roomy('home', 3.6, 260, T.HOME.house);
    IDS.forEach((k) => {
      const W0 = W.by[k],
        far = k === 'home' ? fixed.concat(h) : [];
      if (W0.def.pond && k !== 'market') {
        const q = W0.def.pond,
          d = roomy(k, q.r * 1.7, 260, q.dir ? new V3(...q.dir) : null, far);
        w[k].po = [{ d: vd(d), r: q.r, g: 0, s: r3((hash(k + '0') % 100) / 9) }];
        far.push(d);
      }
      if (W0.farmable && k !== 'home') w[k].bc = vd(roomy(k, 1.9, 200, null, W0.def.pond ? [] : far));
    });
    IDS.forEach((k) => {
      const W0 = W.by[k],
        taken = [];
      if (k === 'home') taken.push([h, 3.0], [T.HOME.crate, 1.5], [T.HOME.chest, 1.4]);
      w[k].po.forEach((p) => taken.push([new V3(...p.d), p.r * 1.45]));
      if (w[k].bc) taken.push([new V3(...w[k].bc), 1.7]);
      if (k === 'market') taken.push([new V3(0.12, 0.97, 0.2).normalize(), 12.5]);
      w[k].e = w[k].e.filter((e) => {
        if (e.t === 'sheep') return true;
        let d = new V3(...e.d);
        const wet = (x) => W0.sea !== null && W0.raw(x) < W0.sea + 0.2,
          bad = (x) => wet(x) || taken.some(([c, q]) => c.distanceTo(x) * W0.r < q);
        if (!bad(d)) return true;
        if (e.t !== 'plot' && e.t !== 'fence') return false;
        const mine = w[k].e.filter((x) => x !== e && x.t === e.t).map((x) => new V3(...x.d));
        for (let i = 1; i < 160; i++) {
          const n = T.step(W0, d, i * 2.4, 0.5 + i * 0.13);
          if (!bad(n) && !mine.some((m) => m.distanceTo(n) * W0.r < 1.4)) {
            e.d = vd(n);
            e.q = level({ x: e.q[0], y: e.q[1], z: e.q[2], w: e.q[3] }, n);
            return true;
          }
        }
        if (e.t === 'fence') s.inv.wood++;
        return false;
      });
    });
    // things you have clearly done before count towards the goals
    const n = o.totalHarvests | 0,
      penned = (o.creatures || []).filter((c) => c.penned).length,
      st = s.stats;
    st.harvested = n;
    st.bits = 5;
    st.slept = s.day - 1;
    if (n) {
      st.plowed = st.planted = st.watered = Math.max(3, n);
      st.shipped = n;
    }
    st.penned = penned;
    if (tl.shears || tl.rod || tl.brush || s.tonics || s.cans) s.visited.market = 1;
    IDS.forEach((k) => {
      if (w[k].st > 0) {
        s.visited[k] = 1;
        if (k !== 'home' && k !== 'market') st.stages = (st.stages || 0) + w[k].st;
      }
    });
    s.dust = 30 + (st.stages || 0) * 5;
    s.nid = id + 5;
    return { v: 13, app: GF.VERSION, at: Date.now(), s, h: vd(h), w, p: null };
  }
  GF.fromV1 = fromV1;
})((window.GF = window.GF || {}));
