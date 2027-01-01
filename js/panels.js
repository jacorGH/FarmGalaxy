/* Galaxy Farm: every pop-up panel. Each one is a function that returns what to show; buttons carry data-do="..." names. */
(function (GF) {
  'use strict';
  const { esc, fmt, plural, clamp } = GF,
    D = GF.data,
    S = GF.S,
    W = GF.worlds,
    T = GF.things,
    UI = GF.ui,
    P = GF.player,
    act = GF.act,
    M = GF.market,
    DO = UI.do,
    ic = UI.ic;
  const PN = (GF.panels = { cur: null });
  const guest = () => GF.net.guest;
  const chip = (k, v) => `<span class="chip">${ic(k)}${v}</span>`;
  const purse = () => chip('coin', fmt(S.money)),
    dusty = () => chip('dust', fmt(S.dust));
  const costs = (c) =>
    `<div class="costs">${Object.keys(c)
      .filter((k) => k in GF.costNames)
      .map(
        (k) =>
          `<span class="cost${GF.have(k) < c[k] ? ' no' : ''}">${ic(k === 'money' ? 'coin' : k === 'produce' ? 'bag' : k)}${GF.have(k) < c[k] || k !== 'money' ? `${fmt(Math.min(GF.have(k), 999999))}/` : ''}${fmt(c[k])}${k === 'produce' ? ' crops' : ''}</span>`
      )
      .join('')}</div>`;
  const row = (icon, title, sub, right, cls) =>
    `<div class="row ${cls || ''}">${icon ? ic(icon) : ''}<div class="t"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right || ''}</div>`;
  const btn = (label, d, a, cls, off) =>
    `<button class="btn ${cls || ''}${off ? ' cant' : ''}" data-do="${d}"${a === undefined ? '' : ` data-a="${a}"`}>${label}</button>`;
  const price = (n, d, a) => btn(`${ic('coin')}${fmt(n)}`, d, a, '', S.money < n);
  const names = (id) => esc(D.item(id).name);

  PN.open = function (name, arg) {
    if (!PN[name]) return;
    PN.cur = [name, arg];
    PN[name](arg);
  };
  PN.again = () => {
    if (PN.cur && UI.sheetOpen() && PN[PN.cur[0]]) PN[PN.cur[0]](PN.cur[1]);
  };
  const fromMenu = (id) =>
    UI.openId() === 'menu' || PN.back === id
      ? ((PN.back = id),
        () => {
          PN.back = null;
          PN.open('menu');
        })
      : null;

  // ---------- menu ----------
  PN.menu = function () {
    PN.back = null;
    const it = [
      ['goals', 'goals', 'Goals'],
      ['flock', 'book', 'Flock'],
      ['badges', 'badge', 'Badges'],
      ['wardrobe', 'hat_straw', 'Wardrobe'],
      ['coop', 'friends', 'Play together'],
      ['orders', 'bag', 'Orders'],
      ['help', 'talk', 'How to play'],
      ['settings', 'gear', 'Settings'],
      ['quit', 'sleep', guest() ? 'Leave farm' : 'Save and exit']
    ];
    UI.sheet({
      id: 'menu',
      title: guest() ? 'Visiting a friend' : 'Galaxy Farm',
      icon: 'star',
      chips: purse(),
      html: `<div class="menu-grid">${it.map(([k, i, l]) => `<button data-do="${k === 'quit' ? 'quit' : 'open'}" data-a="${k}">${ic(i)}${l}${k === 'orders' && GF.quests.waiting() ? '<span class="dot"></span>' : ''}</button>`).join('')}</div><p class="p" style="text-align:center;margin:14px 0 0">Farm level ${GF.level()} · ${GF.blooms()} of 12 worlds in Bloom</p>`
    });
  };
  DO.quit = () => {
    if (guest()) {
      GF.net.leave();
      return;
    }
    GF.save();
    UI.close();
    GF.title.show();
  };

  // ---------- bag and chest ----------
  let picked = null;
  PN.bag = function () {
    const ids = Object.keys(S.bag).sort((a, b) => D.item(b).sell - D.item(a).sell);
    if (picked && !S.bag[picked] && !(picked === 'berry' && S.inv.berry)) picked = null;
    const mats =
      ['wood', 'stone', 'crystal']
        .map((k) => `<div class="cell">${ic(k)}<span class="n">${fmt(S.inv[k])}</span>${k[0].toUpperCase() + k.slice(1)}</div>`)
        .join('') +
      `<button class="cell${picked === 'berry' ? ' on' : ''}" data-do="pick" data-a="berry">${ic('berry')}<span class="n">${S.inv.berry}</span>Berries</button>`;
    const sel =
      picked &&
      (picked === 'berry'
        ? row('berry', 'Berries', `Eat one for ${D.BERRY_ENERGY} energy`, btn('Eat', 'eat', 'berry'))
        : row(
            picked,
            names(picked),
            `${picked === 'fodder' ? 'Food for sheep, and for the coop. ' : D.GOODS[picked] && D.GOODS[picked].bird ? 'Keep one in the warm nest to hatch it. ' : ''}Sells for ${fmt(D.item(picked).sell)}c in the crate${D.item(picked).eat ? `. Eat for ${D.item(picked).eat} energy` : ''}`,
            D.item(picked).eat ? btn('Eat', 'eat', picked) : picked === 'fodder' ? btn('Feed flock', 'feedall') : ''
          ));
    UI.sheet({
      id: 'bag',
      title: 'Bag',
      icon: 'bag',
      chips: purse(),
      html: `${row('energy', `Energy ${Math.round(S.stam)} of ${GF.maxStam()}`, 'Digging, watering, chopping and fishing use energy. Sleep or eat to get it back.')}<h4>Materials</h4><div class="grid">${mats}</div><h4>Crops, wool, eggs and fish</h4>${ids.length ? `<div class="grid">${ids.map((id) => `<button class="cell${picked === id ? ' on' : ''}" data-do="pick" data-a="${id}">${ic(id)}<span class="n">${S.bag[id]}</span>${names(id)}</button>`).join('')}</div>` : '<p class="p">Empty for now. Harvest something!</p>'}${sel || ''}`
    });
  };
  DO.pick = (id) => {
    picked = picked === id ? null : id;
    GF.sfx('tick');
    PN.again();
  };
  DO.eat = (id) => M.eat(id);
  DO.feedall = () => {
    act.call('feedAll', {});
    PN.again();
  };
  let one = false;
  PN.chest = function () {
    if (guest()) {
      GF.toast('Only the owner can open the chest.', 'chest');
      return;
    }
    const grid = (o, d) => {
      const l = Object.keys(o).sort((a, b) => D.item(b).sell - D.item(a).sell);
      return l.length
        ? `<div class="grid">${l.map((id) => `<button class="cell" data-do="${d}" data-a="${id}">${ic(id)}<span class="n">${o[id]}</span>${names(id)}</button>`).join('')}</div>`
        : '<p class="p">Nothing here.</p>';
    };
    UI.sheet({
      id: 'chest',
      title: 'Storage chest',
      icon: 'chest',
      html: `<div class="set"><label>Move one at a time</label><button class="sw${one ? ' on' : ''}" data-do="one" aria-label="Move one at a time"></button></div><h4>In your bag, tap to store</h4>${grid(S.bag, 'store')}<h4>In the chest, tap to take out</h4>${grid(S.chest, 'takeout')}`
    });
  };
  DO.one = () => {
    one = !one;
    GF.sfx('tick');
    PN.again();
  };
  DO.store = (id) => act.store({ id, n: one ? 1 : 0 });
  DO.takeout = (id) => act.takeOut({ id, n: one ? 1 : 0 });

  // ---------- shops ----------
  const talk = (who) => `<div class="talk">${ic('face_' + who)}<div class="say">${esc(M.said)}</div></div>`;
  const HELLO = {
    pip: 'A new farmer! I am Pip. Tools, seeds, a fair price for nearly anything.',
    purl: 'Hello, dear. Nana Purl. If it grew on a sheep, I want to see it.',
    bolt: 'Bolt. I fix things, and then I make them better. Mind the sparks.',
    astra: 'I am Astra. The dust you catch is starlight that forgot where it was going. I can teach you to use it.',
    skip: 'Hey hey! I am Skip. You look like somebody who can jump.',
    zib: 'Greetings! Zib, trader of fine things from rather far away. I am only here today.'
  };
  PN.shop = function (who) {
    const f = D.FOLK[who];
    if (UI.openId() !== 'shop_' + who) M.said = M.first ? HELLO[who] : M.line(who);
    let h = talk(who);
    if (who === 'pip') {
      const tools = ['brush', 'rod', 'shears'].filter((t) => !S.tools[t]);
      if (tools.length)
        h +=
          '<h4>Tools</h4>' +
          tools
            .map((t) =>
              row(
                t,
                D.TOOLS[t].name,
                {
                  shears: 'Shear penned sheep for wool',
                  rod: 'Fish in any water',
                  brush: 'Three days of brushing makes Super wool'
                }[t],
                price(D.TOOLS[t].price, 'buytool', t)
              )
            )
            .join('');
      h += `<h4>Better every day</h4>${row('tonic', 'Energy Tonic', `+${D.TONIC_STEP} energy, for good. You have ${GF.maxStam()}`, price(D.tonicPrice(S.tonics), 'buytonic'))}${row('water', 'Bigger watering can', `+${D.CAN_STEP} waters. Yours holds ${GF.maxCan()}`, price(D.canPrice(S.cans), 'buycan'))}`;
      h +=
        '<h4>Materials</h4>' +
        ['wood', 'stone', 'crystal']
          .map((k) =>
            row(
              k,
              `${k[0].toUpperCase() + k.slice(1)}: ${fmt(S.inv[k])}`,
              '',
              `${btn(`Sell ${M.SELL[k]}c`, 'sellmat', k, 'sm gold', !S.inv[k])}${btn(`Buy ${M.PRICES[k]}c`, 'buymat', k, 'sm', S.money < M.PRICES[k])}`
            )
          )
          .join('');
      const l = Object.keys(S.bag).filter((id) => id !== 'fodder'),
        tot = l.reduce((a, id) => a + M.price(id) * S.bag[id], 0);
      h += `<h4>Sell from your bag</h4><p class="p">Pip pays 90% right away. The crate at home pays full price overnight.</p>${l.map((id) => row(id, `${S.bag[id]} ${names(id)}`, `${fmt(M.price(id))}c each`, btn(`${ic('coin')}${fmt(M.price(id) * S.bag[id])}`, 'sellbag', 'pip:' + id, 'gold sm'))).join('') || '<p class="p">Nothing to sell yet.</p>'}${l.length > 1 ? btn(`Sell everything for ${fmt(tot)}`, 'sellbag', 'pip:', 'gold wide') : ''}`;
    } else if (who === 'purl') {
      const l = Object.keys(S.bag).filter((id) => D.GOODS[id] && D.GOODS[id].breed),
        tot = l.reduce((a, id) => a + M.price(id, true) * S.bag[id], 0);
      h += `<h4>Wool</h4><p class="p">Purl pays 10% extra for fleeces.</p>${l.map((id) => row(id, `${S.bag[id]} ${names(id)}`, `${fmt(M.price(id, true))}c each`, btn(`${ic('coin')}${fmt(M.price(id, true) * S.bag[id])}`, 'sellbag', 'purl:' + id, 'gold sm'))).join('') || '<p class="p">Bring some wool and we will talk.</p>'}${l.length > 1 ? btn(`Sell all wool for ${fmt(tot)}`, 'sellbag', 'purl:', 'gold wide') : ''}<h4>Hats and overalls</h4>${dress()}`;
    } else if (who === 'bolt') {
      h +=
        '<p class="p">Crystal comes from the rocks on Ember Rock.</p>' +
        Object.keys(D.TIERS)
          .map((t) => {
            if (S.tools[t] === false) return row(t, D.TOOLS[t].name, 'Buy one from Pip first', '', 'off');
            const n = D.TIERS[t][(S.tiers[t] || 0) + 1],
              c = GF.tier(t);
            return n
              ? `<div class="row">${ic('t_' + t + '_' + ((S.tiers[t] || 0) + 1))}<div class="t"><b>${n.name}</b><small>${n.note}</small>${costs(n.cost)}</div>${btn('Make', 'buytier', t, '', !GF.canPay(n.cost))}</div>`
              : row('t_' + t + '_2', c.name, 'As good as it gets', '', 'good');
          })
          .join('');
    } else if (who === 'astra') {
      h +=
        Object.keys(D.POWERS)
          .map((k) => {
            const p = D.POWERS[k],
              got = S.powers[k];
            return row(
              k,
              p.name,
              p.note,
              got ? '<b style="color:#8df08a">Learned</b>' : btn(`${ic('dust')}${p.cost}`, 'learn', k, 'gold', S.dust < p.cost),
              got ? 'good' : ''
            );
          })
          .join('') +
        `<h4>Wishes</h4><p class="p">One a night. It comes true while you sleep.</p>` +
        Object.keys(D.WISHES)
          .map((k) => {
            const x = D.WISHES[k];
            return row(
              x.icon,
              x.name,
              x.note,
              S.wish === k
                ? '<b style="color:#8df08a">Tonight</b>'
                : btn(`${ic('dust')}${x.cost}`, 'wish', k, 'blue', S.dust < x.cost || !!S.wish),
              S.wish === k ? 'good' : S.wish ? 'off' : ''
            );
          })
          .join('');
    } else if (who === 'skip') {
      h +=
        '<p class="p">Touch every world in order. The clock starts on your first leap. Tap in mid-air to boost.</p>' +
        D.RUNS.map((r) => {
          const ok = M.canRun(r),
            b = S.runs[r.id];
          return `<div class="row${ok ? '' : ' off'}">${ic(b && b.medal ? 'medal_' + b.medal : 'map')}<div class="t"><b>${r.name}</b><small>${ok ? r.path.map((id) => esc(W.by[id].name)).join(' › ') : r.level > GF.level() ? `Opens at farm level ${r.level}` : 'Find more worlds first'}</small><small style="color:var(--gold)">Gold ${r.gold}s · Silver ${r.silver}s · Bronze ${r.bronze}s${b ? ` · Best ${b.time.toFixed(1)}s` : ''}</small></div>${ok ? btn('Go!', 'startrun', r.id, 'gold') : ''}</div>`;
        }).join('');
    } else if (who === 'zib')
      h += GF.comet
        .wares()
        .map((x) => {
          const sold = S.cometSold && S.cometSold[x.id];
          return row(
            x.icon,
            esc(x.name),
            x.note || '',
            sold ? '<b style="color:#8df08a">Sold</b>' : price(x.cost, 'comet', x.id),
            sold ? 'off' : ''
          );
        })
        .join('');
    UI.sheet({
      id: 'shop_' + who,
      title: f.sign,
      icon: { pip: 'coin', purl: 'wool_meadow', bolt: 'hammer', astra: 'dust', skip: 'map', zib: 'gift' }[who],
      chips: who === 'astra' ? dusty() : purse(),
      html: h
    });
  };
  DO.buytool = (t) => act.call('buyTool', { t });
  DO.buytonic = () => act.call('buyTonic');
  DO.buycan = () => act.call('buyCan');
  DO.buytier = (t) => act.call('buyTier', { t });
  DO.learn = (k) => act.call('learn', { k });
  DO.wish = (k) => act.call('wish', { k });
  DO.comet = (id) => act.call('cometBuy', { id });
  DO.startrun = (id) => M.startRun(id);
  DO.buymat = (k) => act.call('buyMat', { k, n: 1 });
  DO.sellmat = (k) => act.call('sellMat', { k, n: Math.max(1, S.inv[k] > 20 ? 10 : 1) });
  DO.sellbag = (a) => {
    const [who, id] = a.split(':');
    act.call('sellBag', { who, id });
  };

  const dress = () =>
    `<div class="grid">${Object.keys(D.HATS)
      .map((k) => {
        const h = D.HATS[k],
          own = S.hats[k],
          b = h.badge && D.BADGES.find((x) => x.id === h.badge);
        return `<button class="cell${S.hat === k ? ' on' : ''}" data-do="hat" data-a="${k}">${ic('hat_' + k, own || h.price ? '' : 'unknown')}${own ? esc(h.name) : h.price ? `${fmt(h.price)}c` : h.comet ? 'From Zib' : esc(b.name) + ' badge'}</button>`;
      })
      .join('')}</div><div class="grid">${Object.keys(D.SUITS)
      .map(
        (k) =>
          `<button class="cell${S.suit === k ? ' on' : ''}" data-do="suit" data-a="${k}"><span class="swatch" style="background:#${D.SUITS[k].col.toString(16).padStart(6, '0')}"></span>${S.suits[k] ? D.SUITS[k].name : D.SUIT_PRICE + 'c'}</button>`
      )
      .join('')}</div>`;
  DO.hat = (k) => {
    const h = D.HATS[k];
    if (!S.hats[k] && !h.price) {
      GF.toast(
        h.comet
          ? 'Zib sells this one, when the comet is here.'
          : `Earn the ${D.BADGES.find((x) => x.id === h.badge).name} badge to unlock it.`,
        'hat_' + k
      );
      return;
    }
    M.hat(k);
  };
  DO.suit = (k) => M.suit(k);
  PN.wardrobe = () =>
    UI.sheet({
      id: 'wardrobe',
      title: 'Wardrobe',
      icon: 'hat_straw',
      chips: purse(),
      html: `<p class="p">Tap to wear it. Tap a hat again to take it off.</p>${dress()}`,
      back: fromMenu('wardrobe')
    });

  // ---------- orders ----------
  PN.orders = () =>
    UI.sheet({
      id: 'orders',
      title: 'Orders',
      icon: 'bag',
      chips: purse(),
      back: fromMenu('orders'),
      html: `<p class="p">Orders pay about half as much again as the crate, plus stardust. New ones go up when old ones are done.</p>${
        S.orders
          .map((o, i) => {
            const h = GF.owned(o.item);
            return `<div class="row${o.done ? ' good' : ''}">${ic(o.item)}<div class="t"><b>${o.n} ${names(o.item)}</b><small>For ${D.FOLK[o.who].name}. ${o.done ? 'Delivered, thank you!' : `You have ${Math.min(h, 999)} of ${o.n}. ${plural(o.until - S.day, 'day')} left.`}</small><div class="costs"><span class="cost">${ic('coin')}${fmt(o.money)}</span><span class="cost">${ic('dust')}${o.dust}</span></div></div>${o.done ? '' : btn('Give', 'fill', i, 'gold', h < o.n)}</div>`;
          })
          .join('') || '<p class="p">No orders today. Look again tomorrow.</p>'
      }`
    });
  DO.fill = (i) => act.call('fillOrder', { i: +i });

  // ---------- goals and badges ----------
  PN.goals = function () {
    const q = GF.quests.current(),
      L = GF.quests.LIST;
    let h = '';
    if (q) {
      const c = q.q.c,
        steps = L.filter((x) => x.c === c),
        at = steps.indexOf(q.q);
      h = `<h4>Chapter ${c + 1}: ${GF.quests.CHAPTERS[c]}</h4><div class="row gold" style="align-items:flex-start">${ic(q.icon)}<div class="t"><b style="font-size:17px">${esc(q.name)}</b><small style="font-size:14px;margin:3px 0 6px">${esc(q.q.text)}</small><div class="meter"><span style="width:${clamp((q.have / q.n) * 100, 0, 100)}%"></span></div><small>${fmt(Math.min(q.have, q.n))} of ${fmt(q.n)}${Object.keys(q.q.win).length ? ` · Reward: ${GF.quests.winText(q.q.win)}` : ''}</small></div></div>${steps[at + 1] ? `<p class="p"><b>Then:</b> ${esc(steps[at + 1].name)}${steps.length - at - 2 > 0 ? `, and ${plural(steps.length - at - 2, 'more goal')} in this chapter` : ''}</p>` : `<p class="p">The last goal in this chapter!</p>`}${
        at
          ? '<h4>Done</h4>' +
            steps
              .slice(0, at)
              .reverse()
              .map((x) => row(x.icon, esc(x.name), '', '<b style="color:#8df08a">✓</b>', 'good'))
              .join('')
          : ''
      }`;
    } else
      h =
        '<div class="big">' +
        ic('ewe') +
        '<h3>Every goal complete</h3></div><p class="p" style="text-align:center">The galaxy is yours. There are badges left to find, runs to win and sheep to raise.</p>';
    UI.sheet({ id: 'goals', title: 'Goals', icon: 'goals', html: h, back: fromMenu('goals') });
  };
  PN.badges = () =>
    UI.sheet({
      id: 'badges',
      title: 'Badges',
      icon: 'badge',
      back: fromMenu('badges'),
      html: `<p class="p">${Object.keys(S.badges).length} of ${D.BADGES.length} earned. Some unlock hats.</p>${D.BADGES.map(
        (b) => {
          const got = S.badges[b.id],
            h = Math.min(GF.quests.badge(b), b.n);
          return `<div class="row${got ? ' good' : ''}">${ic(b.hat ? 'hat_' + b.hat : 'badge', got ? '' : 'unknown')}<div class="t"><b>${b.name}</b><small>${b.note}</small>${got ? '' : `<div class="meter"><span style="width:${(h / b.n) * 100}%"></span></div><small>${fmt(h)} of ${fmt(b.n)}</small>`}</div></div>`;
        }
      ).join('')}`
    });

  // ---------- restoring a world ----------
  const GIVES = [
    '',
    'Room to work',
    'Digging and planting, and a new native crop',
    'Ponds fill up, and more plots',
    'Clouds, rain, flowers, and more plots',
    'Every plot open'
  ];
  PN.world = function (id) {
    const w = W.by[id],
      def = w.def,
      g = GF.gate(w),
      here = P.w === w,
      c = D.stageCost(w.r, w.stage),
      n = w.stage + 1;
    let h = `<div class="two" style="gap:5px;margin-bottom:12px">${[1, 2, 3, 4, 5].map((i) => `<div class="cell${i === n && !g.locked ? ' on' : i <= w.stage ? ' got' : ''}" style="min-height:58px;font:400 12.5px/1 var(--big)">${ic(['', 'hammer', 'plot', 'drop', 'cloud', 'bloom'][i])}${D.STAGES[i].name}</div>`).join('')}</div>`;
    if (w.stage >= 5) h += row('bloom', 'Fully restored', `${GF.plotsOn(w)} of ${GF.plotCap(w)} plots in use`, '', 'good');
    else if (g.locked)
      h += `<div class="row">${ic('sleep')}<div class="t"><b>${esc(w.name)} is still asleep</b><small>It wakes when you have:</small>${g.needs.map((x) => `<small>• ${esc(x)}</small>`).join('')}</div></div><p class="p">Your farm level goes up by one for every step you restore, on any world.</p>`;
    else if (w.pending)
      h += row(
        'build',
        `${D.STAGES[w.pending.to].name} is on its way`,
        `Ready in ${plural(w.pending.days, 'day')}. Sleep to pass the time.`,
        '',
        'gold'
      );
    else {
      h += `<h4>Next step: ${D.STAGES[n].name}</h4><p class="p">${GIVES[n]}.</p>`;
      if (c.kind === 'clear') {
        const l = T.leftToClear(w);
        h += row('hammer', `${plural(l, 'thing')} left to clear`, 'Break every tree, rock and weed with the hammer.');
      } else if (c.kind === 'grow')
        h += `<div class="row">${ic('seeds')}<div class="t"><b>Ripen ${c.crops} crops here</b><div class="meter g"><span style="width:${clamp((w.matured / c.crops) * 100, 0, 100)}%"></span></div><small>${Math.min(w.matured, c.crops)} of ${c.crops}. It blooms by itself overnight.</small></div></div>`;
      else
        h += `<div class="row">${ic('build')}<div class="t"><b>Bring to the star beacon</b>${costs(c)}<small style="margin-top:4px">${c.days ? `Takes ${plural(c.days, 'day')}. ` : ''}${c.produce ? 'Uses your cheapest crops first.' : ''}</small></div></div>${here ? btn(GF.canPay(c) ? 'Start the work' : 'Not enough yet', 'stage', id, 'wide gold', !GF.canPay(c)) : `<p class="p">Go to the star beacon on ${esc(w.name)} to start.</p>`}`;
    }
    const b = D.BREEDS[def.breed],
      cr = D.CROPS[def.crop],
      sea = def.climate && D.SEASONS.find((x) => x.key === def.climate);
    h += `<h4>About ${esc(w.name)}</h4><p class="p">${esc(def.about)}</p>${b ? row(S.breeds[def.breed] ? 'sheep_' + def.breed : 'lamb', S.breeds[def.breed] ? `${b.name} sheep` : 'A breed you have not met', `${b.wool} sells for ${b.price}c and up`) : ''}${cr ? row(w.stage >= 2 ? def.crop : 'seeds', w.stage >= 2 ? cr.name : 'A native crop', w.stage >= 2 ? 'Grows here all year' : 'You learn it when this world reaches Soil') : ''}${row('goals', sea ? `Always ${sea.name.toLowerCase()} here` : 'Follows the seasons', `${GF.plotCap(w) ? `${GF.plotsOn(w)} of ${GF.plotCap(w)} plots used` : 'Plots open up at Soil'}${w.gravity < 1 ? '. Low gravity' : ''}`)}`;
    UI.sheet({
      id: 'world',
      title: w.name,
      icon: 'map',
      chips: purse(),
      html: h,
      back:
        PN.fromMap || UI.openId() === 'map'
          ? ((PN.fromMap = true),
            () => {
              PN.fromMap = false;
              PN.open('map');
            })
          : null
    });
  };
  DO.stage = (id) => {
    const w = W.by[id],
      was = w.stage;
    act.call('stage', { w: id });
    if (w.pending || w.stage !== was) UI.close();
    else PN.again();
  };
  PN.map = () => GF.panelMap();
  PN.pads = function (id) {
    const l = P.pads().filter((e) => e.id !== +id);
    UI.sheet({
      id: 'pads',
      title: 'Star Pads',
      icon: 'pad',
      html: l.length
        ? l
            .map((e) =>
              row('pad', esc(e.w.name), e.w.farmable ? D.STAGES[e.w.stage].name : '', btn('Fly', 'padgo', e.id, 'gold'))
            )
            .join('')
        : '<p class="p">This is your only Star Pad. Build a second one on another world, and you can fly between them from anywhere, however far apart.</p>'
    });
  };
  DO.padgo = (id) => {
    const e = T.byId.get(+id);
    UI.close();
    if (e) P.usePad(e);
  };

  // ---------- the flock ----------
  let tab = 'mine';
  PN.flock = function (t) {
    if (t) tab = t;
    const l = GF.flock().sort((a, b) => (b.has ? 1 : 0) - (a.has ? 1 : 0) || b.love - a.love);
    let h;
    if (tab === 'mine') {
      const hungry = l.filter((e) => e.penned && !e.fedToday).length;
      h = `${S.pets
        .map((p, i) => {
          const e = GF.pets.list[i];
          return `<button class="row" data-do="open" data-a="pet:${i}">${ic('dogface_' + p.coat)}<div class="t"><b>${esc(p.name)}</b> <span class="hearts">${UI.hearts(p)}</span><small>${p.stay && W.by[p.stay[0]] ? 'Waiting on ' + esc(W.by[p.stay[0]].name) : e ? 'Follows you everywhere' : ''}</small></div></button>`;
        })
        .join(
          ''
        )}<p class="p">${plural(l.length, 'sheep', 'sheep')} across the galaxy. ${l.filter((e) => e.has).length} ready to shear, ${l.filter((e) => e.penned).length} in pens.</p>${hungry ? btn(`Feed ${plural(hungry, 'sheep', 'sheep')} (${S.bag.fodder || 0} fodder)`, 'feedall2', undefined, 'wide', !(S.bag.fodder > 0)) : ''}<div style="height:10px"></div>${l.map((e) => `<button class="row" data-do="open" data-a="sheep:${e.id}">${ic('sheep_' + e.breed)}<div class="t"><b>${esc(e.name)}</b> <span class="hearts">${UI.hearts(e)}</span><small>${esc(e.w.name)}. ${esc(GF.sheep.status(e))}</small></div></button>`).join('')}`;
    } else if (tab === 'coop') h = coopTab();
    else
      h = `<p class="p">${GF.count('wild')} of 12 wild breeds, ${GF.count('mixed')} of 6 cross-breeds. Pet a sheep to meet its breed.</p><div class="grid">${Object.keys(
        D.BREEDS
      )
        .map((b) => {
          const x = D.BREEDS[b],
            k = S.breeds[b];
          return `<div class="cell${k ? '' : ' off'}">${ic('sheep_' + b, k ? '' : 'unknown')}${k ? `<b>${x.name}</b><span style="opacity:.7">${k.shorn} shorn</span>` : x.world ? `<span style="opacity:.7">${W.by[x.world].found ? 'Lives on ' + esc(W.by[x.world].name) : 'Somewhere out there'}</span>` : `<span style="opacity:.7">${x.mix.map((m) => (S.breeds[m] ? D.BREEDS[m].name : '?')).join(' + ')}</span>`}</div>`;
        })
        .join(
          ''
        )}</div><p class="p">A lamb may come when two sheep with 3 hearts share a pen and were both fed that day. Two different parents sometimes make a cross-breed. Each world has room for ${D.FLOCK_CAP} sheep.</p>`;
    UI.sheet({
      id: 'flock',
      title: 'Flockbook',
      icon: 'book',
      tabs: [
        ['flock:mine', 'Sheep'],
        ['flock:coop', 'Coop'],
        ['flock:breeds', 'Breeds']
      ],
      tab: 'flock:' + tab,
      html: h,
      back: fromMenu('flock')
    });
  };
  // ---------- the coop ----------
  const birdRow = (b) =>
    `<button class="row" data-do="open" data-a="bird:${b.id}">${ic(GF.coop.icon(b))}<div class="t"><b>${esc(b.n)}</b> <span class="hearts">${UI.hearts(b)}</span><small>${esc(GF.coop.look(b))}. ${GF.coop.status(b)}.</small></div></button>`;
  function coopTab() {
    const c = S.coop,
      kinds = Object.keys(D.BIRDS);
    if (!c.built && !GF.coop.ent())
      return `<div class="big">${ic('b_coop')}</div><p class="p" style="text-align:center">Build a Chicken Coop with the Build tool. Two chicks come with it, and inside, the day goes by ${D.COOP.slow} times slower.</p>${costs(D.BUILDS.coop.cost)}`;
    const grow = D.COOP.grow[c.size + 1],
      hungry = c.birds.filter((b) => b.fed !== S.day).length;
    return `<p class="p">${plural(c.birds.length, 'animal')} at home, with room for ${GF.coop.room()}. Everyone who has breakfast lays an egg for the next morning.</p>${row('fodder', `Feeder: ${c.hay} of ${D.COOP.holds}`, hungry ? `${hungry} still waiting for breakfast` : 'Each animal eats one fodder a day', btn('Fill', 'coopfeed', undefined, 'sm', !(S.bag.fodder > 0) || c.hay >= D.COOP.holds), hungry ? '' : 'good')}${row('egg_hen', c.laid.length ? `${plural(c.laid.length, 'egg')} to collect` : 'No eggs in the nests', '', c.laid.length ? btn('Collect', 'coopeggs', undefined, 'sm gold') : '')}${row('x_nest', 'Warm nest', c.warm.length ? c.warm.map((x) => (x.d > 0 ? `${D.BIRDS[x.k].egg}: ${plural(x.d, 'day')}` : `<b>${D.BIRDS[x.k].egg}: ready!</b>`)).join(', ') : 'Put an egg in to hatch it', btn('Open', 'open', 'warm', 'sm'))}${grow && !guest() ? `<div class="row">${ic('b_coop')}<div class="t"><b>Room for ${D.COOP.room[c.size + 1]}</b>${costs(grow)}</div>${btn('Build', 'coopgrow', undefined, 'sm', !GF.canPay(grow))}</div>` : ''}<h4>Who lives here</h4>${c.birds.map(birdRow).join('')}<h4>Every kind: ${GF.count('birds')} of ${kinds.length}</h4><p class="p">Each world has a nest with an egg, once it has water. A new one appears ${D.COOP.nest} days after you take it.</p><div class="grid">${kinds
      .map((k) => {
        const b = D.BIRDS[k],
          on = c.seen[k],
          w = W.by[b.world];
        return `<div class="cell${on ? '' : ' off'}">${ic('bird_' + k, on ? '' : 'unknown')}${on ? `<b>${b.name}</b><span style="opacity:.7">${b.sell}c an egg</span>` : `<span style="opacity:.7">${w.found ? 'From ' + esc(w.name) : 'Somewhere out there'}</span>`}</div>`;
      })
      .join('')}</div>`;
  }
  DO.coopfeed = () => (act.call('fillFeeder', {}), PN.again());
  DO.coopeggs = () => (act.call('takeAllEggs', {}), PN.again());
  DO.coopgrow = () => (act.call('growCoop', {}), PN.again());
  PN.warm = function () {
    const c = S.coop,
      eggs = Object.keys(D.BIRDS).filter((k) => S.bag['egg_' + k]),
      full = c.warm.length >= D.COOP.warm;
    UI.sheet({
      id: 'warm',
      title: 'Warm nest',
      icon: 'x_nest',
      html: `<p class="p">An egg kept warm hatches in ${plural(D.COOP.hatch, 'day')}. There is room for ${D.COOP.warm} at a time.</p>${c.warm
        .map((x, i) =>
          row(
            'egg_' + x.k,
            D.BIRDS[x.k].egg,
            x.d > 0 ? `Hatches in ${plural(x.d, 'day')}` : 'It is wobbling!',
            x.d > 0 ? '' : btn('Hatch', 'hatch', i, 'sm gold'),
            x.d > 0 ? '' : 'gold'
          )
        )
        .join(
          ''
        )}${GF.coop.full() ? `<p class="p">The coop is full. Make more room from the Flockbook, under Coop.</p>` : ''}<h4>Eggs in your bag</h4>${eggs.map((k) => row('egg_' + k, `${S.bag['egg_' + k]} × ${D.BIRDS[k].egg}`, c.seen[k] ? D.BIRDS[k].name : 'Who could be in there?', btn('Keep warm', 'warm', k, 'sm', full || GF.coop.full()))).join('') || '<p class="p">None yet. Collect them from the nests in here, or look for a nest on another world.</p>'}`
    });
  };
  DO.warm = (k) => (act.call('warmEgg', { k }), PN.again());
  DO.hatch = (i) => {
    UI.close();
    GF.coop.hatchNow(+i);
  };
  PN.hatched = function (id) {
    const b = GF.coop.byId(id);
    if (!b) return;
    const first = S.coop.birds.filter((x) => x.k === b.k).length === 1;
    UI.sheet({
      id: 'hatched',
      title: first ? 'Someone new!' : 'Hello, little one!',
      icon: 'heart',
      html: `<div class="big">${ic(GF.coop.icon(b))}<h3>${esc(GF.coop.look(b))}</h3></div><p class="p" style="text-align:center">${GF.coop.spec(b).blurb}</p><h4>Name</h4>${nameBox(b.n, btn('Another', 'birdother', id, 'grey'))}<div style="height:14px"></div>${btn('Welcome to the coop!', 'birdhello', id, 'wide')}`
    });
  };
  DO.birdother = (id) => {
    act.call('nameBird', { id, name: GF.coop.name() });
    GF.sfx('tick');
    PN.again();
  };
  DO.birdhello = (id) => {
    act.call('nameBird', { id, name: typed() });
    UI.close();
    GF.sfx('good');
  };
  PN.bird = function (id) {
    const b = GF.coop.byId(id);
    if (!b) {
      UI.close();
      return;
    }
    const x = GF.coop.spec(b),
      back = PN.birdBack || UI.openId() === 'flock',
      days = S.day - b.since;
    PN.birdBack = back;
    UI.sheet({
      id: 'bird',
      title: b.n,
      icon: 'heart',
      html: `<div class="big">${ic(GF.coop.icon(b))}<h3>${esc(GF.coop.look(b))}</h3><span class="hearts" style="font-size:25px">${UI.hearts(b)}</span></div><p class="p" style="text-align:center">${x.blurb} ${days < 1 ? 'Hatched today.' : `With you for ${plural(days, 'day')}.`}</p>${row('heart', b.pet === S.day ? 'Petted today' : 'Would love a pet', 'Hearts grow with a pet and breakfast every day. With five, there are sometimes two eggs.', '', b.pet === S.day ? 'good' : '')}${row('fodder', b.fed === S.day ? 'Had breakfast' : 'Still hungry', `${GF.coop.status(b)}.`, '', b.fed === S.day ? 'good' : '')}${row('egg_' + b.k, x.egg, `Sells for ${x.sell} coins`)}<h4>Name</h4>${nameBox(b.n, btn('Save', 'birdname', id))}${guest() || S.coop.birds.length < 2 ? '' : `<div style="height:14px"></div>${btn('Find a new home', 'birdaway', id, 'wide grey')}`}`,
      back: back
        ? () => {
            PN.birdBack = false;
            PN.open('flock', 'coop');
          }
        : null,
      onClose: () => {
        PN.birdBack = false;
      }
    });
  };
  DO.birdname = (id) => {
    act.call('nameBird', { id, name: typed() });
    document.activeElement && document.activeElement.blur();
    GF.sfx('good');
    PN.again();
  };
  DO.birdaway = (id) => {
    const b = GF.coop.byId(id);
    UI.ask(
      `Find a new home for ${b.n}?`,
      `Pip knows a kind family, who will thank you with ${GF.coop.thanks(b)} coins. You will not see ${b.n} again.`,
      'Say goodbye',
      () => act.call('rehomeBird', { id })
    );
  };
  DO.feedall2 = () => {
    act.call('feedAll', {});
    PN.again();
  };
  PN.sheep = function (id) {
    const e = T.byId.get(+id);
    if (!e) {
      UI.close();
      return;
    }
    const b = D.BREEDS[e.breed],
      back = PN.sheepBack || UI.openId() === 'flock';
    PN.sheepBack = back;
    UI.sheet({
      id: 'sheep',
      title: e.name,
      icon: 'heart',
      html: `<div class="big">${ic('sheep_' + e.breed)}<h3>${b.name} sheep</h3><span class="hearts" style="font-size:25px">${UI.hearts(e)}</span></div><p class="p" style="text-align:center">${esc(b.blurb)}</p>${row('shears', esc(GF.sheep.status(e)), `Plain ${fmt(D.GOODS[D.woolId(e.breed, 0)].sell)}c, Fine ${fmt(D.GOODS[D.woolId(e.breed, 1)].sell)}c, Super ${fmt(D.GOODS[D.woolId(e.breed, 2)].sell)}c`)}${row('fodder', e.fedToday ? 'Fed today' : 'Hungry', 'Fed every day until the wool is ready: Fine wool', '', e.fedToday ? 'good' : '')}${row('brush', e.brushed ? 'Brushed today' : e.has ? 'Not brushed today' : 'Brush once the wool is ready', `${Math.min(e.brush, 3)} of 3 days in a row for Super wool`, '', e.brushed ? 'good' : '')}<h4>Name</h4><div style="display:flex;gap:9px"><input class="field" id="sheep-name" maxlength="14" value="${esc(e.name)}" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="Sheep name">${btn('Save', 'rename', e.id)}</div>${guest() || GF.sheep.canRehome(e) ? '' : `<div style="height:12px"></div>${btn(`Find a new home (+${GF.sheep.thanks(e)}c)`, 'rehome', e.id, 'wide grey')}`}`,
      back: back
        ? () => {
            PN.sheepBack = false;
            PN.open('flock');
          }
        : null,
      onClose: () => {
        PN.sheepBack = false;
      }
    });
  };
  DO.rehome = (id) => {
    const e = T.byId.get(+id);
    if (!e) return;
    UI.ask(
      `Say goodbye to ${e.name}?`,
      `One of Nana Purl’s friends will look after ${e.name} for good. You get ${GF.sheep.thanks(e)} coins.`,
      'Goodbye',
      () => {
        act.call('rehome', { id: e.id });
        PN.open('flock');
      },
      () => PN.open('sheep', e.id)
    );
  };
  DO.rename = (id) => {
    const v = document.getElementById('sheep-name').value;
    act.call('rename', { id: +id, name: v });
    document.activeElement && document.activeElement.blur();
    GF.sfx('good');
    setTimeout(PN.again, guest() ? 400 : 0);
  };

  // ---------- pets ----------
  const coats = (kind, on, love, act2) =>
    `<div class="grid three">${Object.keys(D.PETS[kind].coats)
      .filter((k) => love !== null || !D.PETS[kind].coats[k].hearts)
      .map((k) => {
        const c = D.PETS[kind].coats[k],
          shut = c.hearts && GF.pets.hearts({ love }) < c.hearts;
        return `<button class="cell${k === on ? ' on' : ''}${shut ? ' off' : ''}" data-do="${act2}" data-a="${k}">${ic('dog_' + k)}<b>${c.name}</b>${shut ? `<span style="opacity:.7">at ${c.hearts} hearts</span>` : ''}</button>`;
      })
      .join('')}</div>`;
  const nameBox = (v, save) =>
    `<div style="display:flex;gap:9px"><input class="field" id="pet-name" maxlength="14" value="${esc(v)}" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="Name">${save}</div>`;
  // `auto` is the last name the game came up with. A name you typed yourself stays when you try another coat.
  const newPup = () => ({ coat: D.PETS.dog.first, name: '', auto: '' });
  let pup = newPup();
  const suggest = (coat) => (pup.name = pup.auto = (coat && D.PETS.dog.coats[coat].called) || GF.pets.name());
  const typed = () => {
    const i = document.getElementById('pet-name');
    return i ? i.value.trim() : '';
  };
  PN.adopt = function () {
    if (!GF.pets.stray) {
      UI.close();
      return;
    }
    if (!pup.name) suggest(pup.coat);
    UI.sheet({
      id: 'adopt',
      title: 'Hello there!',
      icon: 'heart',
      html: `<div class="big">${ic('dog_' + pup.coat)}</div><p class="p" style="text-align:center">This pup followed the stardust all the way to your door, and would love to stay.</p><h4>What does your dog look like?</h4>${coats('dog', pup.coat, null, 'pupcoat')}<h4>Name</h4>${nameBox(pup.name, btn('Another', 'pupname', undefined, 'grey'))}<div style="height:14px"></div>${btn('Welcome home!', 'pupyes', undefined, 'wide')}`
    });
  };
  DO.pupcoat = (k) => {
    const list = D.PETS.dog.coats,
      was = list[pup.coat];
    pup.name = typed() || pup.name;
    if (pup.name === pup.auto && (list[k].called || pup.name === was.called)) suggest(k);
    pup.coat = k;
    GF.sfx('tick');
    PN.again();
  };
  DO.pupname = () => {
    const was = typed();
    for (let i = 0; i < 9 && (pup.name === was || !i); i++) suggest();
    GF.sfx('tick');
    PN.again();
  };
  DO.pupyes = () => {
    pup.name = typed() || pup.name;
    UI.close();
    act.call('adopt', { kind: 'dog', coat: pup.coat, name: pup.name });
    pup = newPup();
  };
  PN.pet = function (id) {
    const i = +id,
      p = S.pets[i],
      e = GF.pets.list[i];
    if (!p || !e) {
      UI.close();
      return;
    }
    const back = PN.petBack || UI.openId() === 'flock';
    PN.petBack = back;
    const c = D.PETS[p.kind].coats[p.coat],
      days = S.day - p.since;
    UI.sheet({
      id: 'pet',
      title: p.name,
      icon: 'heart',
      html: `<div class="big">${ic('dog_' + p.coat)}<h3>${c.name}</h3><span class="hearts" style="font-size:25px">${UI.hearts(p)}</span></div><p class="p" style="text-align:center">${days < 1 ? 'With you since today.' : `With you for ${plural(days, 'day')}.`} ${p.love >= 100 ? 'Best friends.' : 'Pets, treats and games of fetch bring you closer.'}</p>${row('heart', p.pet === S.day ? 'Petted today' : 'Would love a pet', 'The first one each day counts. The rest are just for fun.', '', p.pet === S.day ? 'good' : '')}${row('fish_minnow', p.treat === S.day ? 'Had a treat today' : 'Ready for a treat', 'Any fish from your bag. The cheapest one goes first.', '', p.treat === S.day ? 'good' : '')}${row('gift', p.dug === S.day ? 'Found a present today' : 'Might smell something today', 'Digs up one present a day. Better ones come with more hearts.', '', p.dug === S.day ? 'good' : '')}${guest() ? '' : `${btn(p.stay ? `Call ${esc(p.name)}` : `Let ${esc(p.name)} wait here`, 'petstay', i, 'wide blue')}<h4>Name</h4>${nameBox(p.name, btn('Save', 'petname', i))}<h4>Coat</h4>${coats(p.kind, p.coat, p.love, 'petcoat')}`}`,
      back: back
        ? () => {
            PN.petBack = false;
            PN.open('flock');
          }
        : null,
      onClose: () => {
        PN.petBack = false;
      }
    });
    PN.petId = i;
  };
  DO.petstay = (i) => {
    act.call('petStay', { i: +i, stay: !S.pets[+i].stay });
    UI.close();
  };
  DO.petname = (i) => {
    act.call('petLook', { i: +i, name: typed() });
    document.activeElement && document.activeElement.blur();
    GF.sfx('good');
    PN.again();
  };
  DO.petcoat = (k) => {
    const p = S.pets[PN.petId],
      need = D.PETS[p.kind].coats[k].hearts || 0;
    if (GF.pets.hearts(p) < need) {
      GF.toast(`Reach ${need} hearts with ${p.name} to unlock this coat.`, 'heart');
      GF.sfx('no');
      return;
    }
    act.call('petLook', { i: PN.petId, coat: k });
    GF.sfx('good');
    PN.again();
  };

  // ---------- play together ----------
  PN.coop = function () {
    const n = GF.net;
    let h = '';
    if (n.guest)
      h = `${row('friends', 'You are visiting a friend’s farm', esc(n.status), '', 'good')}<p class="p">You can plant, water, harvest, shear and sell together. Only the owner can end the day or buy upgrades. Your own farm is safe and waiting.</p>${btn('Leave and go home', 'leave', undefined, 'wide red')}`;
    else if (n.code)
      h = `<div class="big"><span class="p" style="margin:0">Your room code</span><h3 style="font-size:46px;letter-spacing:5px;color:var(--gold)">${esc(n.code)}</h3><span class="p" style="margin:0">${esc(n.status)}</span></div>${btn('Send an invite', 'invite', undefined, 'wide gold')}<p class="p" style="margin-top:12px">Your friend opens Galaxy Farm, taps Menu, then Play together, and types this code. Keep the game open while they visit.</p>${btn('Close the room', 'closeroom', undefined, 'wide grey')}`;
    else
      h = `<p class="p">Farm together over the internet. One of you opens a room, the other types in the code.</p>${btn('Open my farm to friends', 'host', undefined, 'wide')}<h4 style="margin-top:20px">Visit a friend</h4><div style="display:flex;gap:9px"><input class="field" id="join-code" maxlength="8" placeholder="CODE" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Room code" style="letter-spacing:4px">${btn('Join', 'join', undefined, 'gold')}</div><p class="p" style="margin-top:10px">${esc(n.status || 'Your own farm is saved first and stays just as you left it.')}</p>`;
    UI.sheet({
      id: 'coop',
      title: 'Play together',
      icon: 'friends',
      html: h,
      back: fromMenu('coop'),
      ready: () => {
        const i = document.getElementById('join-code');
        if (i)
          i.onkeydown = (e) => {
            if (e.key === 'Enter') DO.join();
          };
      }
    });
  };
  DO.host = () => GF.net.host();
  DO.closeroom = () => GF.net.close();
  DO.leave = () => GF.net.leave();
  DO.invite = () => GF.net.invite();
  DO.join = () => {
    const v = document.getElementById('join-code').value.trim().toUpperCase();
    if (v.length < 4) {
      GF.toast('Type the code your friend sees on their screen.', 'friends');
      return;
    }
    document.activeElement && document.activeElement.blur();
    GF.net.join(v);
  };
  GF.on('net', () => {
    if (UI.openId() === 'coop') PN.coop();
  });

  // ---------- settings ----------
  PN.settings = function () {
    const C = GF.settings;
    const slide = (k, l) =>
        `<div class="set"><label for="s-${k}">${l}</label><input id="s-${k}" type="range" min="0" max="${k === 'look' ? 2 : 1}" step="0.05" value="${C[k]}" data-set="${k}"></div>`,
      sw = (k, l, s) =>
        `<div class="set"><label>${l}${s ? `<small style="display:block;color:var(--dim);font-size:12.5px">${s}</small>` : ''}</label><button class="sw${C[k] ? ' on' : ''}" data-do="toggle" data-a="${k}" aria-label="${l}"></button></div>`;
    UI.sheet({
      id: 'settings',
      title: 'Settings',
      icon: 'gear',
      back: fromMenu('settings'),
      html: `<h4>Pace</h4>${sw('fast', 'Fast pace', 'Quick running, quick leaps and short days. Turn it off to take things slower.')}<h4>Sound</h4>${slide('music', 'Music')}${slide('sound', 'Sounds')}<h4>Controls and picture</h4>${slide('look', 'Look speed')}${sw('fine', 'Best graphics', 'Turn off if the game feels slow or your phone gets warm')}<h4>Your farm</h4><p class="p">The game saves by itself all the time. A backup is a small file you can keep in Files or iCloud Drive.</p><div class="two">${btn('Save a backup', 'backup', undefined, 'blue')}${btn('Load a backup', 'restore', undefined, 'blue')}</div><div style="height:10px"></div>${btn('Start over', 'startover', undefined, 'wide grey')}<h4 style="margin-top:20px">About</h4><p class="p"><b>Galaxy Farm</b> ${GF.VERSION}<br>© 2026 Jacob Cooper. All rights reserved.<br>Questions or ideas: jacoblc22@gmail.com</p>${btn('Thanks and licenses', 'open', 'credits', 'wide grey')}`,
      ready: (b) => {
        b.querySelectorAll('[data-set]').forEach((i) => {
          i.oninput = () => {
            GF.setSetting(i.dataset.set, +i.value);
          };
        });
      }
    });
  };
  DO.toggle = (k) => {
    GF.setSetting(k, !GF.settings[k]);
    GF.sfx('tick');
    PN.again();
  };
  DO.backup = () => GF.backup();
  DO.restore = () => GF.restore();
  DO.startover = () =>
    UI.ask(
      'Start over?',
      'This erases your whole farm on this phone, for good. Save a backup first if you might want it back.',
      'Erase my farm',
      () => GF.startOver(),
      () => PN.open('settings')
    );
  PN.credits = () =>
    UI.sheet({
      id: 'credits',
      title: 'Thanks',
      icon: 'heart',
      html: '<p class="p"><b>Galaxy Farm</b><br>Design, story and game by Jacob Cooper.</p><p class="p"><b>Built with</b><br>three.js, © 2010-2023 three.js authors, MIT License.<br>PeerJS, © 2015 Michelle Bu and Eric Zhang, MIT License.</p><p class="p"><b>Lettering</b><br>Lilita One, © 2011 Juan Montoreano, SIL Open Font License 1.1.<br>Fredoka, © 2016 The Fredoka Project Authors, SIL Open Font License 1.1.</p><p class="p">The full license texts come with the game in lib/LICENSES.txt. All models, music and sounds are made by the game itself.</p>',
      back: () => PN.open('settings')
    });

  // ---------- how to play ----------
  PN.help = () =>
    UI.sheet({
      id: 'help',
      title: 'How to play',
      icon: 'talk',
      back: fromMenu('help'),
      html: [
        ['hand', 'Moving', 'Drag on the lower left of the screen to walk. Drag anywhere else to look around. Pinch to zoom.'],
        [
          'map',
          'Leaping',
          'Turn until another world is in the gold ring, then press LEAP. Steer in flight to catch stardust, and tap to boost. Too far? Hop there by way of a nearer world.'
        ],
        [
          'hammer',
          'The green button',
          'It always offers the most useful thing nearby. When there are two good choices, like Pet and Shear, a small second button shows up beside it. You can also tap things directly.'
        ],
        ['hoe', 'Tools', 'Tap the tool button, or hold your finger on the ground. Hold on a sheep for its own ring.'],
        [
          'seeds',
          'Growing',
          'Dig, plant, water every day, harvest when it glows and sways. Crops that miss their season wither, except on their home world.'
        ],
        [
          'bird_hen',
          'The coop',
          'Build one with the Build tool, then go in. The day goes by 12 times slower in there. Fill the feeder with fodder, and everyone who eats lays an egg by morning. Every restored world hides a nest with an egg of its own: keep it in the warm nest until it hatches.'
        ],
        [
          'build',
          'Building',
          'Pick the Build tool, choose something and press Build. Changed your mind? With the Build tool or the hammer in hand, tap what you built to move it or reclaim it. You get everything back.'
        ],
        ['water', 'Water', 'Fill your can at any pond. Rain, sprinklers and the Rain Can power help later on.'],
        [
          'rod',
          'Fishing',
          'The shadows in the water are fish. Stand at the edge and press Fish, or tap the water where you want the bobber. When it goes right under, press Pull! and keep pressing to reel it in.'
        ],
        [
          'fence',
          'Pens and wool',
          `Put ${GF.sheep.PEN_N} or more fences round a sheep, on most sides. Three days later it has a fleece. Fed every day: Fine wool. Brushed three days running: Super wool.`
        ],
        [
          'heart',
          'Friendship',
          'Pet, feed and brush your sheep. Happy pairs have lambs, and different breeds can make something new.'
        ],
        [
          'dogface_' + D.PETS.dog.first,
          'Your dog',
          'A pup turns up at your door on day 3. It follows you everywhere, even through the sky. Tap it to play fetch, give it a fish, or round up loose sheep into the nearest pen.'
        ],
        [
          'drop',
          'Restoring worlds',
          'Clear it, then use the star beacon. Each step brings the world back to life, opens more plots and raises your farm level.'
        ],
        ['dust', 'Stardust', 'Fresh stardust falls on every world each day. Astra at Star Market trades it for star powers.'],
        [
          'sleep',
          'Days',
          'The arch at the top shows the time: the sun by day, the moon by night. Sleep in your cottage before the moon passes the top to wake up fully rested.'
        ],
        ['gear', 'Too fast?', 'Turn off Fast pace in Settings for slower running, slower leaps and longer days.']
      ]
        .map(([i, t, s]) => row(i, t, s))
        .join('')
    });

  // ---------- testing tools, only with ?dev=1 in the address ----------
  PN.dev = function () {
    UI.sheet({
      id: 'dev',
      title: 'Testing tools',
      icon: 'gear',
      html: `<div class="menu-grid">${[
        ['day', 'Next day'],
        ['season', 'Next season'],
        ['coins', '+5,000 coins'],
        ['dust', '+100 stardust'],
        ['mats', '+50 materials'],
        ['grow', 'Ripen all'],
        ['wool', 'Grow wool'],
        ['stage', 'Next stage here'],
        ['worlds', 'Reveal worlds'],
        ['night', 'Day or night'],
        ['rain', 'Rain here'],
        ['goal', 'Skip goal'],
        ['powers', 'All powers'],
        ['breeds', 'All fleeces'],
        ['wake', 'Ending']
      ]
        .map(([k, l]) => `<button data-do="dev" data-a="${k}" style="min-height:64px">${l}</button>`)
        .join('')}</div>`
    });
  };
  DO.dev = function (k) {
    const w = P.w;
    if (k === 'day') act.sleep({});
    else if (k === 'season') {
      for (let i = 0; i < D.SEASON_LEN; i++) {
        act.sleep({});
      }
      UI.close();
    } else if (k === 'coins') S.money += 5000;
    else if (k === 'dust') S.dust += 100;
    else if (k === 'mats')
      ['wood', 'stone', 'crystal'].forEach((m) => {
        S.inv[m] += 50;
      });
    else if (k === 'grow')
      W.list.forEach((x) =>
        x.ents.forEach((e) => {
          if (e.crop && !e.crop.dead) e.crop.stage = 2;
        })
      );
    else if (k === 'wool')
      GF.flock().forEach((e) => {
        e.has = true;
      });
    else if (k === 'stage') {
      if (w.farmable && w.stage < 5) GF.farm.setStage(w, w.stage + 1);
    } else if (k === 'worlds')
      W.farmable().forEach((x) => {
        x.found = true;
        GF.things.seedWorld(x);
      });
    else if (k === 'night') S.time = GF.isNight() ? 1.2 : 4.4;
    else if (k === 'rain') w.raining = !w.raining;
    else if (k === 'goal') S.quest++;
    else if (k === 'powers')
      Object.keys(D.POWERS).forEach((p) => {
        S.powers[p] = true;
      });
    else if (k === 'breeds')
      D.WILD_BREEDS.forEach((b) => {
        S.breeds[b] = S.breeds[b] || { day: S.day, shorn: 0 };
        GF.add(D.woolId(b, 0), 1);
      });
    else if (k === 'wake') {
      D.WILD_BREEDS.forEach((b) => {
        S.ewe[b] = 1;
      });
      UI.close();
      P.spawn(W.by.ewe, W.by.ewe.nose, W.by.ewe.face.clone().sub(W.by.ewe.nose));
      W.makeCover(W.by.ewe);
      GF.arrived(W.by.ewe, w);
    }
    UI.refresh();
  };
})((window.GF = window.GF || {}));
