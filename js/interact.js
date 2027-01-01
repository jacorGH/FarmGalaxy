/* Galaxy Farm: what happens when you tap something or press the action button.
   The action button always offers the most useful thing nearby, so you rarely have to change tools. */
(function (GF) {
  'use strict';
  const { V3, chance } = GF,
    D = GF.data,
    G = GF.gfx,
    W = GF.worlds,
    T = GF.things,
    S = GF.S,
    act = GF.act,
    P = GF.player;
  const I = (GF.interact = { focus: null, ghost: null });
  const REACH = 6.4,
    _v = new V3(),
    _u = new V3();

  const tired = (n) => {
    if (S.stam >= n) return false;
    GF.toast('Too tired. Eat something, or sleep in your cottage.', 'energy');
    GF.sfx('no');
    return true;
  };
  const spend = (n) => {
    S.stam = Math.max(0, S.stam - n);
  };
  const swing = (t) => P.use(t);
  const face = (pos) => {
    if (!P.leap) {
      _v.copy(pos).sub(P.pos);
      GF.flatten(_v, P.dir);
      if (_v.lengthSq() > 0.02) P.face.copy(_v.normalize());
    }
  };

  // ---------- each job, with its cost to you ----------
  const J = (I.jobs = {
    plow(dir) {
      const w = P.w,
        c = GF.tier('hoe').stam;
      const no = GF.farm.plotProblem(w, GF.farm.snapPlot(w, dir).dir) && GF.farm.plotProblem(w, dir);
      if (no) {
        GF.toast(no, 'hoe');
        GF.sfx('no');
        return;
      }
      if (tired(c)) return;
      spend(c);
      face(w.ground(dir));
      swing('hoe');
      act.call('plow', { w: w.id, d: dir.toArray() });
    },
    plant(e) {
      const c = D.CROPS[S.seed];
      if (!c || !GF.growsOn(S.seed, e.w) || !GF.knowsSeed(S.seed)) {
        const l = GF.seedsFor(e.w);
        if (!l.length) {
          GF.toast('Nothing grows here this season.', 'seeds');
          return;
        }
        S.seed = l[0];
        GF.ui.tray();
      }
      if (S.money < D.CROPS[S.seed].cost) {
        GF.toast(
          `${D.CROPS[S.seed].name} seeds cost ${D.CROPS[S.seed].cost} coins. Wood and stone sell at Star Market.`,
          'coin'
        );
        GF.sfx('no');
        return;
      }
      face(e.pos);
      swing('seed');
      act.call('plant', { id: e.id, seed: S.seed });
    },
    water(e) {
      const c = e.crop;
      if (!c) {
        GF.toast('Plant a seed first.', 'seeds');
        return;
      }
      if (D.CROPS[c.id].noWater) {
        GF.toast(`${D.CROPS[c.id].name} looks after itself.`, 'drop');
        return;
      }
      if (c.wet) {
        GF.toast('Already watered today.', 'drop');
        return;
      }
      if (S.can < 1) {
        GF.toast('Your can is empty. Fill it at a pond.', 'water');
        GF.sfx('no');
        return;
      }
      if (tired(2)) return;
      spend(2);
      S.can--;
      face(e.pos);
      swing('water');
      act.call('water', { id: e.id, wide: !!S.powers.raincan });
    },
    harvest(e) {
      face(e.pos);
      swing('hand');
      act.call('harvest', { id: e.id });
    },
    strike(e) {
      const h = GF.tier('hammer');
      if (e.type === 'prop') {
        if (tired(h.stam)) return;
        spend(h.stam);
      }
      face(e.pos);
      swing('hammer');
      act.call('strike', { id: e.id, n: 4 - h.hits });
    },
    gather(e) {
      face(e.pos);
      swing('hand');
      act.call('gather', { id: e.id });
    },
    refill(body) {
      const m = GF.maxCan();
      if (S.can >= m) {
        GF.toast('Your can is full.', 'water');
        return;
      }
      S.can = m;
      swing('water');
      GF.sfx('splash');
      G.burst(P.pos, P.up, 14, { col: 0xc4eeff, kind: 'drop', size: 0.24, rise0: 2, rise: 5, out: 2, fall: 12, life: 0.7 });
      if (body) P.w.ripple(body, P.pos);
      GF.toast(`Can filled: ${m} waters.`, 'water');
      GF.track('refills');
    },
    fish(body, aim) {
      if (S.tools.rod === false) {
        GF.toast(`Pip sells a fishing rod for ${D.TOOLS.rod.price} coins at Star Market.`, 'rod');
        return;
      }
      if (tired(D.FISH_ENERGY)) return; // it only costs energy once you catch something
      GF.fishing.cast(body, aim);
    },
    shear(e) {
      if (!e.has) {
        GF.toast(`${e.name}: ${GF.sheep.status(e)}.`, 'lamb');
        return;
      }
      const cut = () => {
        if (!e.has || e.w !== P.w) return;
        face(e.vis);
        swing('shears');
        act.call('shear', { id: e.id, luck: chance(GF.tier('shears').extra) });
      };
      // days of brushing would be lost, so make sure
      const left = D.BRUSH_DAYS - e.brush,
        worth = (g) => GF.fmt(D.GOODS[D.woolId(e.breed, g)].sell);
      if (e.brush > 0 && left > 0 && S.tools.brush)
        GF.ui.ask(
          `Shear ${e.name} already?`,
          `${GF.plural(left, 'more day')} of brushing makes Super wool, worth ${worth(2)} coins instead of ${worth(GF.sheep.grade(e))}.`,
          'Shear now',
          cut
        );
      else cut();
    },
    brush(e) {
      if (!e.has) {
        GF.toast(`Brush ${e.name} once the wool has grown.`, 'brush');
        return;
      }
      if (e.brushed) {
        GF.toast(`${e.name} was already brushed today.`, 'brush');
        return;
      }
      face(e.vis);
      swing('brush');
      act.call('brush', { id: e.id });
    },
    pet(e) {
      face(e.vis);
      swing('hand');
      act.call('pet', { id: e.id });
    },
    pat(e) {
      face(e.vis);
      swing('hand');
      GF.pets.pat(e);
    },
    fence(dir) {
      if (S.inv.wood < 1) {
        GF.toast('You need wood. Chop a tree with the hammer.', 'wood');
        GF.sfx('no');
        return;
      }
      swing('hammer');
      act.call('fence', { w: P.w.id, d: dir.toArray(), look: P.look.toArray() });
    },
    build(dir) {
      swing('hammer');
      act.call('build', { w: P.w.id, d: dir.toArray(), k: S.build, look: P.look.toArray() });
    }
  });

  // ---------- what one thing offers ----------
  // direct: you tapped right on it. Returns { icon, label, go } or null.
  I.offer = function (e, direct) {
    const t = S.tool,
      c = e.crop,
      job = (icon, label, go) => ({ icon, label, go, e });
    switch (e.type) {
      case 'folk':
      case 'shop':
        return job('talk', e.who === 'astra' && e.type === 'shop' ? 'Star Shrine' : D.FOLK[e.who].name, () =>
          GF.market.talk(e.who, e)
        );
      case 'board':
        return job('goals', 'Orders', () => GF.panels.open('orders'));
      case 'runpost':
        return job('talk', 'Star runs', () => GF.market.talk('skip', e));
      case 'house':
        return job('sleep', 'Sleep', () => GF.market.bed());
      case 'crate':
        return job('coin', 'Ship', () => {
          act.call('ship', {});
        });
      case 'chest':
        return job('chest', 'Open', () => GF.panels.open('chest'));
      case 'beacon':
        return job('map', e.w.stage < D.MAX_STAGE ? 'Restore' : 'Beacon', () => GF.panels.open('world', e.w.id));
      case 'treasure':
        return S.gifts[e.w.id] ? null : job('gift', 'Open', () => GF.market.gift(e));
      case 'altar':
        return S.ewe[e.breed] && !direct ? null : job('wool_' + e.breed, S.ewe[e.breed] ? '' : 'Give', () => GF.ending.give(e));
      case 'ewe':
        return job(
          S.awake || GF.count('fleeces') < 12 ? 'heart' : 'ewe',
          S.awake || GF.count('fleeces') < 12 ? 'Pet' : 'Wake her',
          () => GF.ending.touch()
        );
      case 'berry':
      case 'wildgrass':
        return job(e.type === 'berry' ? 'berry' : 'fodder', 'Pick', () => J.gather(e));
      case 'plot':
        if (c && c.dead) return job('hand', 'Pull up', () => act.call('clearCrop', { id: e.id }));
        if (c && c.stage === 2) return job(D.CROPS[c.id].yields || c.id, 'Harvest', () => J.harvest(e));
        if (t === 'hammer')
          return job('hammer', c ? 'Pull up' : 'Flatten', () => act.call(c ? 'clearCrop' : 'unplow', { id: e.id }));
        if (!c)
          return t === 'seed' || !direct
            ? job(D.CROPS[S.seed] && GF.growsOn(S.seed, e.w) ? 'seed_' + S.seed : 'seeds', 'Plant', () => J.plant(e))
            : job('seeds', 'Seeds', () => {
                GF.ui.tool('seed');
              });
        if (!c.wet && !D.CROPS[c.id].noWater) return job('water', S.can > 0 ? 'Water' : 'Can empty', () => J.water(e));
        return direct
          ? job('drop', '', () =>
              GF.ui.info(
                `${D.CROPS[c.id].name}: ${c.stage === 2 ? 'ripe' : GF.plural(Math.max(1, GF.growDays(c.id, e.w) - c.days), 'day') + ' to go'}${D.CROPS[c.id].noWater ? '' : c.wet ? ', watered today' : ''}.`,
                c.id
              )
            )
          : null;
      case 'prop':
        if (e.res && (t === 'hammer' || t === 'hand' || !direct))
          return job('hammer', e.res === 'wood' ? 'Chop' : 'Break', () => J.strike(e));
        return direct ? job('hammer', '', () => GF.toast('Use the hammer for that.', 'hammer')) : null;
      case 'weed':
        return job('hammer', 'Clear', () => J.strike(e));
      case 'fence':
        if (t === 'hand') return direct ? job('fence', 'Turn', () => act.call('turnFence', { id: e.id, spin: S.spin })) : null;
        if (t === 'fence' || t === 'hammer')
          return direct || t === 'hammer' ? job('fence', 'Take down', () => act.call('unfence', { id: e.id })) : null;
        return null;
      case 'build': {
        // tapped with the hammer or the Build tool in hand, or when it has no other use: move it, or take it back
        const ring = () => job('b_' + e.kind, D.BUILDS[e.kind].name, () => GF.ui.buildRing(e));
        if (direct && (t === 'hammer' || t === 'build')) return ring();
        const use = I.use(e);
        return use ? job(use.icon, use.label, use.go) : direct ? ring() : null;
      }
      case 'sheep': {
        // Never shears unless the shears are in your hand: shearing has a button of its own (see I.alt).
        const own = (k) => S.tools[k] !== false;
        if (t === 'shears' && own('shears') && e.has) return job('shears', 'Shear', () => J.shear(e));
        if (t === 'brush' && own('brush') && e.has && !e.brushed) return job('brush', 'Brush', () => J.brush(e));
        if (direct && t === 'hand') return job('lamb', e.name, () => GF.ui.sheepRing(e));
        if (!e.petted) return job('heart', 'Pet', () => J.pet(e));
        if (own('brush') && e.has && !e.brushed && e.brush > 0 && e.brush < D.BRUSH_DAYS)
          return job('brush', 'Brush', () => J.brush(e));
        if (!e.fedToday && e.penned && (S.bag.fodder || 0) > 0)
          return job('fodder', 'Feed', () => act.call('feed', { id: e.id }));
        return job('lamb', e.name, () => GF.ui.sheepRing(e));
      }
      case 'bird':
      case 'nest':
      case 'fit':
        return GF.coop.offer(e, direct, job);
      case 'pet': {
        if (e.stray) return job('dogface_' + D.PETS.dog.first, 'Say hello', () => GF.panels.open('adopt'));
        const p = GF.pets.info(e);
        if (GF.net.guest) return job('heart', 'Pet', () => J.pat(e));
        if (direct) return job('dogface_' + GF.pets.coat(e), p.name, () => GF.ui.petRing(e));
        // on the green button only with empty hands, standing still, so it never gets in the way of your work
        if (t !== 'hand' || P.speed > 1 || !/^(follow|stay)$/.test(e.mode)) return null;
        if (p.pet !== S.day) return job('heart', 'Pet', () => J.pat(e));
        return e.mode === 'follow' ? job('ball', 'Fetch', () => GF.pets.throwBall(e)) : null;
      }
      default:
        return null;
    }
  };

  // What something you built does when you use it.
  I.use = function (e) {
    switch (e.kind) {
      case 'coop':
        return { icon: 'b_coop', label: 'Go in', go: GF.coop.enter };
      case 'pad':
        return { icon: 'pad', label: 'Star Pad', go: () => GF.panels.open('pads', e.id) };
      case 'trough':
        return { icon: 'fodder', label: 'Fill', go: () => act.call('fillTrough', { id: e.id }) };
      case 'hive':
        return e.honey ? { icon: 'honey', label: 'Collect', go: () => act.call('takeHoney', { id: e.id }) } : null;
      default:
        return null;
    }
  };
  // Taking back what you built. x is the thing itself, or { kind: 'pond', w, pond } for a pond you dug.
  J.takeBack = function (x, move) {
    swing('hammer');
    if (move) S.build = x.kind;
    if (x.pond) act.call('unpond', { w: x.w.id, d: x.pond.dir.toArray(), move: !!move });
    else act.call('demolish', { id: x.id, move: !!move });
    if (move) GF.ui.tool('build');
  };
  // The nearest thing you built, within reach.
  I.builtNear = function () {
    const w = P.w;
    let best = null,
      bd = 2.5;
    if (w.kind === 'inside') return null;
    for (const e of w.ents) {
      if (e.type !== 'build') continue;
      const d = e.dir.distanceTo(P.dir) * w.r - Math.max(e.solid || 0, e.size * 0.6);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    for (const p of w.ponds) {
      if (!p.dug) continue;
      const d = p.dir.distanceTo(P.dir) * w.r - p.r;
      if (d < bd) {
        bd = d;
        best = { kind: 'pond', w, pond: p };
      }
    }
    return best;
  };

  // Water near your feet, for filling the can and fishing.
  I.waterNear = function () {
    const w = P.w;
    if (P.leap || w.kind === 'inside') return null;
    for (let i = 0; i < 9; i++) {
      const d = i === 0 ? P.dir : T.step(w, P.dir, i * 0.785, 1.7),
        wt = w.waterAt(d);
      if (wt && !wt.lava) return { body: wt.body, dir: d.clone() };
    }
    return null;
  };
  const spotAhead = (dist) => GF.walkDir(P.dir, GF.flatten(_v.copy(P.face), P.dir).normalize(), dist, P.w.r);

  // ---------- the action button ----------
  const RANK = { harvest: 9 };
  I.best = function () {
    if (P.leap || P.busy) return null;
    if (GF.fishing.on) return GF.fishing.button();
    const w = P.w,
      t = S.tool,
      carry = GF.sheep.carried;
    if (carry) {
      const d = spotAhead(1.5);
      return { icon: 'lamb', label: 'Put down', dir: d, go: () => GF.sheep.putDown(w, spotAhead(1.5)) };
    }
    const ahead = _u
      .copy(P.dir)
      .addScaledVector(P.face, 1.0 / w.r)
      .normalize();
    let best = null,
      bs = 1e9;
    for (const e of w.ents) {
      const d = e.dir.distanceTo(P.dir) * w.r - (e.solid || 0);
      if (d > (e.type === 'shop' || e.type === 'house' ? 2.6 : 2.5)) continue;
      const o = I.offer(e, false);
      if (!o) continue;
      let s = e.dir.distanceTo(ahead) * w.r;
      const l = o.label;
      if (l === 'Harvest') s -= 1.2;
      else if (e.type === 'ewe') s -= 2;
      else if (l === 'Shear' || l === 'Pick' || l === 'Collect') s -= 0.9;
      else if (l === 'Plant') s += t === 'seed' ? -0.6 : 1.4;
      else if (l === 'Water') s += t === 'water' ? -0.8 : t === 'seed' || t === 'hoe' ? 1.6 : 0;
      else if (e.type === 'pet') s += e.stray ? -1 : 2.6;
      else if (e.type === 'nest' || l === 'Hatch') s -= 1;
      else if (e.type === 'bird') s += w.kind === 'inside' ? 0.7 : 2.4;
      else if (l === 'Pet' || (e.type === 'sheep' && l === e.name)) s += 1.3;
      else if (e.type === 'prop' || e.type === 'weed')
        s += t === 'hammer' ? -0.8 : t === 'hoe' || t === 'seed' || t === 'fence' || t === 'build' ? 2.2 : 0.3;
      else if (e.type === 'plot' && t === 'hammer') s += 2.4;
      else if (e.type === 'fence') s += 2;
      if (s < bs) {
        bs = s;
        best = o;
      }
    }
    const wt = I.waterNear();
    // the tool in your hand wins when nothing closer is asking for attention
    if (t === 'hoe' && w.farmable && bs > 0.9) {
      const d = GF.farm.snapPlot(w, spotAhead(1.7)),
        no = GF.farm.plotProblem(w, d.dir);
      if (!no || bs > 2.2)
        return { icon: 'hoe', label: 'Dig', dir: d.dir, q: d.q, ghost: 'plot', bad: !!no, go: () => J.plow(d.dir) };
    }
    if (t === 'fence' && bs > 0.2 && !(best && best.e && best.e.type !== 'fence' && !T.roams(best.e) && bs < 0.8)) {
      const d = GF.farm.fenceSpot(w, spotAhead(1.7), P.look),
        no = GF.farm.fenceProblem(w, d.dir);
      return { icon: 'fence', label: 'Fence', dir: d.dir, q: d.q, ghost: 'fence', bad: !!no, go: () => J.fence(d.dir) };
    }
    if (t === 'build') {
      const b = D.BUILDS[S.build],
        d = spotAhead(b.r + 1.3),
        no = GF.farm.buildProblem(w, d, S.build);
      return {
        icon: 'b_' + S.build,
        label: 'Build',
        dir: d,
        r: b.r,
        ghost: 'ring',
        bad: !!no || !GF.canPay(b.cost),
        go: () => J.build(d)
      };
    }
    if (wt) {
      const full = S.can >= GF.maxCan(),
        rod = S.tools.rod !== false;
      if (t === 'rod' && rod) return { icon: 'rod', label: 'Fish', go: () => J.fish(wt.body) };
      if (!full && (t === 'water' || bs > 1.2)) return { icon: 'water', label: 'Fill can', go: () => J.refill(wt.body) };
      if (rod && bs > 1.2) return { icon: 'rod', label: 'Fish', go: () => J.fish(wt.body) };
    }
    return best;
  };
  // A second, smaller button beside the green one, for when there are two good choices: Pet or Shear, Fill or Fish.
  I.alt = function () {
    if (P.leap || P.busy || GF.fishing.on || GF.sheep.carried) return null;
    const b = I.now;
    // the hammer and the Build tool can undo what you built
    if (S.tool === 'build' || S.tool === 'hammer') {
      const x = I.builtNear();
      if (x)
        return {
          icon: 'hammer',
          label: 'Reclaim',
          e: x.pond ? null : x,
          go: () => {
            const k = D.BUILDS[x.kind];
            if (k.r <= 1.2) return J.takeBack(x);
            GF.ui.ask(
              `Reclaim this ${k.name}?`,
              `You get everything back: ${GF.farm.costText(x.kind)}.${x.kind === 'coop' ? ' The animals wait inside until you build it again.' : ''}`,
              'Reclaim',
              () => J.takeBack(x)
            );
          }
        };
    }
    if (S.tools.shears !== false) {
      let e = b && b.e && b.e.type === 'sheep' && b.e.has ? b.e : null,
        bd = 2.5;
      if (!e)
        for (const x of P.w.ents) {
          if (x.type !== 'sheep' || !x.has) continue;
          const d = x.dir.distanceTo(P.dir) * P.w.r;
          if (d < bd) {
            bd = d;
            e = x;
          }
        }
      if (e && !(b && b.label === 'Shear')) return { icon: 'shears', label: 'Shear', e, go: () => J.shear(e) };
      if (e && !e.petted) return { icon: 'heart', label: 'Pet', e, go: () => J.pet(e) };
    }
    if (b && b.label === 'Fill can' && S.tools.rod !== false)
      return { icon: 'rod', label: 'Fish', go: () => J.fish(I.waterNear().body) };
    if (b && b.label === 'Fish' && S.can < GF.maxCan())
      return { icon: 'water', label: 'Fill', go: () => J.refill(I.waterNear().body) };
    return null;
  };
  I.pressAlt = function () {
    I.now = I.best();
    const a = I.alt();
    if (a) a.go();
  };
  I.press = function () {
    const b = I.best();
    if (b) {
      b.go();
      return;
    }
    swingIdle();
  };
  const swingIdle = () => {
    P.use(S.tool);
    GF.sfx('whiff');
  };

  // ---------- taps on the world ----------
  const ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2();
  I.tap = function (x, y) {
    if (P.leap) {
      P.boost();
      return;
    }
    if (P.busy) return;
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, G.camera);
    const w = P.w,
      r = ray.ray;
    if (GF.fishing.on) {
      GF.fishing.tap(T.groundHit(r, w));
      return;
    }
    if (!GF.sheep.carried) {
      let e = T.pick(r, w, P.pos, REACH);
      if (e && ((e.type === 'pet' && !e.stray) || (e.type === 'bird' && w.kind !== 'inside')) && S.tool !== 'hand')
        e = T.pick(r, w, P.pos, REACH, (x) => x.type === 'pet' || x.type === 'bird') || e; // with a tool in hand, work comes first
      if (e) {
        const o = I.offer(e, true);
        if (o) {
          o.go();
          return;
        }
      }
    }
    const d = T.groundHit(r, w);
    if (d && w.ground(d).distanceTo(P.pos) < REACH + 0.6) {
      if (GF.sheep.carried) {
        if (w.basinAt(d, 0)) {
          GF.toast('Not in the water!', 'lamb');
          return;
        }
        GF.sheep.putDown(w, d);
        return;
      }
      const wt = w.waterAt(d),
        t = S.tool;
      if (wt && w.kind === 'inside') return w.ripple(wt.body, w.ground(d));
      if (wt && wt.body && wt.body.dug && (t === 'hammer' || t === 'build'))
        return GF.ui.buildRing({ kind: 'pond', w, pond: wt.body });
      if (wt && !wt.lava) {
        if (t === 'water') J.refill(wt.body);
        else if (t === 'rod' || S.tools.rod !== false) J.fish(wt.body, d);
        else J.refill(wt.body);
        if (wt.body) w.ripple(wt.body, w.ground(d));
        return;
      }
      if (t === 'hoe') J.plow(d);
      else if (t === 'fence') J.fence(d);
      else if (t === 'build') J.build(d);
      else if (t === 'hammer' || t === 'hand') {
        const near = T.near(w, d, 1.1, (e) => e.type === 'plot');
        if (near) {
          const o = I.offer(near, true);
          if (o) o.go();
        }
      }
      return;
    }
    // tap a world in the sky to aim at it; tap it again to go
    let best = null,
      bd = 1e9;
    for (const o of W.list) {
      if (o === w || !o.found) continue;
      _v.copy(o.pos).sub(r.origin);
      const t = _v.dot(r.direction);
      if (t < 0) continue;
      const m = r.origin.clone().addScaledVector(r.direction, t).distanceTo(o.pos);
      if (m < o.r * 1.25 + t * 0.03 && t < bd) {
        const hd = _v.copy(w.pos).sub(r.origin).dot(r.direction);
        if (hd > 0 && hd < t && r.origin.clone().addScaledVector(r.direction, hd).distanceTo(w.pos) < w.r) continue;
        bd = t;
        best = o;
      }
    }
    if (best) {
      if (P.target === best && P.lock === best) P.leapTo(best);
      else {
        P.lock = best;
        P.lockT = 0;
        P.target = best;
        GF.sfx('tick');
        GF.ui.pulseLeap();
      }
    }
  };

  // Shows where the next plot, fence or building will go, and rings what the button will act on.
  const _q = new THREE.Quaternion(),
    GOOD = new THREE.Color(0xbfffd0),
    BAD = new THREE.Color(0xff8f8f),
    GOLD = new THREE.Color(0xffe27a),
    PALE = new THREE.Color(0xffffff),
    flat = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), Math.PI / 2);
  const TOP = {
    ewe: 7.6,
    house: 4.9,
    shop: 5.0,
    beacon: 3.6,
    board: 3.2,
    runpost: 3.7,
    altar: 2.5,
    shed: 4.7,
    windmill: 5.2,
    coop: 5.0,
    folk: 2.75,
    chest: 1.9,
    crate: 2.2,
    trough: 1.5,
    hive: 2.5,
    treasure: 1.5
  }; // big things get an arrow above them
  I.draw = function () {
    const b = I.now,
      o = I.other;
    if (P.leap || P.cam.title) return;
    const w = P.w,
      t = G.U.uTime.value,
      ring = (dir, r, c, h) => {
        GF.tangents(dir, _u);
        GF.stand(dir, _u, _q);
        G.put('ring', w.ground(dir, 0.12 + (h || 0)), _q.multiply(flat), r * (1 + Math.sin(t * 5) * 0.04), c);
      };
    // what the small button is for, when it is not the same thing
    if (o && o.e && o.e.w === w && !(b && b.e === o.e))
      ring(o.e.dir, o.e.type === 'build' ? Math.max(0.8, o.e.size * 1.1) : 0.95, PALE);
    if (!b) return;
    if (b.dir) {
      if (b.ghost === 'fence' && !b.bad) G.put('fence', w.ground(b.dir, 0.05 + Math.sin(t * 5) * 0.03), b.q, 0.98);
      else ring(b.dir, b.r || (b.ghost === 'plot' ? 0.95 : 0.7), b.bad ? BAD : GOOD);
    } else if (b.e && TOP[b.e.type === 'build' ? b.e.kind : b.e.type]) {
      const e = b.e;
      GF.tangents(e.dir, _u);
      GF.stand(e.dir, _u.applyAxisAngle(e.dir, t * 1.6), _q);
      G.put('arrow', w.ground(e.dir, TOP[e.type === 'build' ? e.kind : e.type] + Math.sin(t * 4) * 0.14), _q, 1.15);
    } else if (b.e && b.label !== 'Fetch') {
      const e = b.e;
      ring(e.dir, Math.max(0.6, e.type === 'plot' ? 1.0 : (e.solid || e.size) + 0.3), GOLD);
    }
  };
})((window.GF = window.GF || {}));
