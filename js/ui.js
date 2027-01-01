/* Galaxy Farm: the screen around the game: counters, messages, the tool ring, trays and pop-up panels. */
(function (GF) {
  'use strict';
  const { V3, TAU, clamp, smooth, esc, fmt } = GF,
    D = GF.data,
    S = GF.S,
    W = GF.worlds,
    P = GF.player;
  const $ = (id) => document.getElementById(id);
  const UI = (GF.ui = { do: {} });
  const set = (el, v) => {
    if (el.__v !== v) {
      el.__v = v;
      el.innerHTML = v;
    }
  };
  const cls = (el, name, on) => {
    if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on);
  };

  // ---------- pictures ----------
  // Every picture lives in art/icons.webp. js/icons.js says where. Anything missing falls back to an emoji.
  const ALIAS = {
    water: 't_water',
    hoe: 't_hoe',
    hammer: 't_hammer',
    fence: 't_fence',
    shears: 't_shears',
    brush: 't_brush',
    rod: 't_rod',
    build: 't_build',
    hand: 't_hand',
    seed: 't_seed',
    whistle: 't_whistle',
    star: 'dust'
  };
  const EMOJI = { talk: '💬', star: '⭐' };
  UI.iconKey = (id) => {
    if (!id) return 'dust';
    const g = D.GOODS[id];
    if (g && g.breed) return 'wool_' + g.breed;
    if (g && g.fish) return 'fish_' + id;
    if (id.indexOf('seed_') === 0) {
      const c = id.slice(5);
      return D.CROPS[c] && D.CROPS[c].tree ? 'tree_' + c : c;
    }
    return ALIAS[id] || id;
  };
  UI.iconPos = (id) => {
    const I = GF.ICONS,
      k = UI.iconKey(id),
      n = I && I.at[k];
    if (n === undefined) return null;
    const c = n % I.cols,
      r = Math.floor(n / I.cols);
    return `background-size:${I.cols * 100}% ${I.rows * 100}%;background-position:${I.cols > 1 ? (c / (I.cols - 1)) * 100 : 0}% ${I.rows > 1 ? (r / (I.rows - 1)) * 100 : 0}%`;
  };
  UI.ic = (id, extra) => {
    const p = UI.iconPos(id);
    return p
      ? `<i class="ic ${extra || ''}" style="${p}"></i>`
      : `<i class="ic emoji ${extra || ''}">${EMOJI[id] || (D.item(id) && D.item(id).icon) || '⭐'}</i>`;
  };
  const ic = UI.ic;
  const putIcon = (el, id) => {
    if (el.__i === id) return;
    el.__i = id;
    const p = UI.iconPos(id);
    el.className = 'ic' + (p ? '' : ' emoji');
    el.style.cssText = p || '';
    el.textContent = p ? '' : EMOJI[id] || (D.item(id) || {}).icon || '⭐';
  };
  UI.dressIcons = (root) => (root || document).querySelectorAll('[data-ic]').forEach((e) => putIcon(e, e.dataset.ic));

  // ---------- messages ----------
  UI.toast = function (msg, icon) {
    const box = $('toasts'),
      last = box.lastElementChild;
    if (last && last.__m === msg) {
      clearTimeout(last.__t);
      last.__t = setTimeout(() => gone(last), 2300);
      return;
    }
    const d = document.createElement('div');
    d.className = 'toast';
    d.__m = msg;
    d.innerHTML = (icon ? ic(icon) : '') + '<span>' + esc(msg) + '</span>';
    box.appendChild(d);
    while (box.children.length > 2) box.firstElementChild.remove();
    d.__t = setTimeout(() => gone(d), clamp(1500 + msg.length * 38, 2000, 5200));
  };
  UI.info = UI.toast;
  const gone = (d) => {
    d.classList.add('out');
    setTimeout(() => d.remove(), 320);
  };
  const queue = [];
  let showing = false;
  UI.news = function (n) {
    queue.push(n);
    if (queue.length > 6) queue.shift();
    nextNews();
  };
  function nextNews() {
    if (showing || !queue.length || UI.holdNews) return;
    showing = true;
    const n = queue.shift(),
      d = document.createElement('div');
    d.className = 'news';
    d.innerHTML = `${ic(n.icon)}<div>${n.tag ? `<div class="tag">${esc(n.tag)}</div>` : ''}<h3>${esc(n.title)}</h3><p>${esc(n.text || '')}</p></div>`;
    $('news').appendChild(d);
    setTimeout(
      () => {
        d.classList.add('out');
        setTimeout(() => {
          d.remove();
          showing = false;
          nextNews();
        }, 360);
      },
      n.time || (queue.length > 2 ? 2300 : 3600)
    );
  }
  UI.flushNews = () => {
    UI.holdNews = false;
    nextNews();
  };

  const _v = new V3();
  const project = (p) => {
    _v.copy(p).project(GF.gfx.camera);
    return _v.z > 1 ? null : { x: ((_v.x + 1) / 2) * window.innerWidth, y: ((1 - _v.y) / 2) * window.innerHeight };
  };
  UI.project = project;
  UI.float = function (e, text, icon, up) {
    if (e.w && e.w !== P.w) return;
    const s = project((e.vis || e.pos).clone().addScaledVector(e.dir, 1.5 + (up || 0)));
    if (!s) return;
    const d = document.createElement('div');
    d.className = 'float';
    d.style.left = s.x + 'px';
    d.style.top = s.y + 'px';
    d.innerHTML = (icon ? ic(icon) : '') + esc(text);
    const f = $('floats');
    if (f.children.length > 14) f.firstElementChild.remove();
    f.appendChild(d);
    setTimeout(() => d.remove(), 1300);
  };
  UI.bubble = (e, text, look) => {
    if (e.w !== P.w) return;
    const d = UI.bubbleAt(e.vis || e.pos, e.dir, text, 1.75);
    if (d && look) d.classList.add(look);
    if (d) talk.push({ d, e });
  };
  // Bubbles stay with whoever is speaking, even in mid-flight.
  const talk = [];
  function follow() {
    const c = GF.gfx.camera.matrixWorld.elements;
    for (let i = talk.length - 1; i >= 0; i--) {
      const { d, e } = talk[i];
      if (!d.isConnected) {
        talk.splice(i, 1);
        continue;
      }
      const s = project(new GF.V3(c[4], c[5], c[6]).multiplyScalar(1.75).add(e.vis || e.pos));
      d.style.visibility = s ? '' : 'hidden';
      if (!s) continue;
      d.style.left = s.x.toFixed(1) + 'px';
      d.style.top = s.y.toFixed(1) + 'px';
    }
  }
  UI.bubbleAt = function (pos, up, text, h) {
    const s = project(pos.clone().addScaledVector(up, h || 2));
    if (!s || s.x < -40 || s.x > window.innerWidth + 40) return;
    const d = document.createElement('div');
    d.className = 'bubble';
    d.style.left = s.x + 'px';
    d.style.top = s.y + 'px';
    d.textContent = text;
    $('floats').appendChild(d);
    setTimeout(() => d.remove(), 1500);
    return d;
  };
  UI.arrive = function (w, first) {
    document.querySelectorAll('.arrive').forEach((e) => e.remove());
    const d = document.createElement('div');
    d.className = 'arrive';
    d.innerHTML = `<h2>${esc(w.name)}</h2><p>${esc(first ? w.def.about || (w.kind === 'comet' ? 'Here today, gone tomorrow.' : 'A little moon, just for you.') : w.farmable && w.stage < 5 ? D.STAGES[w.stage].name + (w.raining ? ', raining' : '') : w.raining ? 'It is raining' : '')}</p>`;
    $('news').appendChild(d);
    setTimeout(() => d.remove(), 2900);
  };
  UI.dust = () => {
    const c = $('h-dust');
    c.classList.remove('pop');
    void c.offsetWidth;
    c.classList.add('pop');
  };

  // ---------- counters ----------
  let tick = 0,
    lastMoney = null;
  // Big totals are shortened up here (123k, 1.23M) to leave room for the arch. Shops always show every digit.
  const short = (n, from) => {
    if (n < from) return fmt(n);
    const m = n >= 1e6,
      v = n / (m ? 1e6 : 1e3),
      places = v < 10 ? 100 : v < 100 ? 10 : 1;
    return Math.floor(v * places) / places + (m ? 'M' : 'k');
  };
  // ---------- the time of day: sun and moon crossing the arch ----------
  // The arch in index.html is half an oval: 100 wide, 28 high, middle at 62, 40. This finds a spot any part of the way along it.
  const curve = (() => {
    const pts = [{ x: 12, y: 40, d: 0 }];
    for (let i = 1; i <= 64; i++) {
      const a = (i / 64) * Math.PI,
        x = 62 - Math.cos(a) * 50,
        y = 40 - Math.sin(a) * 28,
        q = pts[i - 1];
      pts.push({ x, y, d: q.d + Math.hypot(x - q.x, y - q.y) });
    }
    const len = pts[64].d;
    return {
      len,
      at(t) {
        let i = 1;
        while (i < 64 && pts[i].d < t * len) i++;
        const p = pts[i - 1],
          q = pts[i],
          k = (t * len - p.d) / (q.d - p.d);
        return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
      }
    };
  })();
  let track = null;
  function arch() {
    const box = $('arch');
    if (!track) {
      track = {
        gone: box.querySelector('.gone'),
        orb: box.querySelector('.orb'),
        rays: box.querySelector('.rays')
      };
      // sunrise, noon and sunset, with a small dot halfway between
      box.querySelector('.dots').innerHTML = [2.8, 2, 3.4, 2, 2.8]
        .map((r, i) => {
          const p = curve.at(i / 4);
          return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}"/>`;
        })
        .join('');
      let d = '';
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU,
          r = i % 2 ? 8.4 : 12;
        d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
      }
      track.rays.setAttribute('d', d + 'z');
    }
    const night = GF.isNight(),
      t = (S.time % Math.PI) / Math.PI,
      p = curve.at(t),
      // small as it rises and sets
      size = 0.62 + 0.38 * smooth(0, 0.09, Math.min(t, 1 - t));
    if (track.night !== night) {
      track.night = night;
      cls(box, 'night', night);
      box.querySelectorAll('.way, .gone').forEach((e) => e.setAttribute('stroke', night ? 'url(#a-night)' : 'url(#a-day)'));
    }
    track.gone.style.strokeDasharray = `${(t * curve.len).toFixed(1)} 200`;
    track.orb.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${size.toFixed(3)})`);
    track.rays.setAttribute('transform', `rotate(${(t * 180).toFixed(1)})`);
    const part = night
      ? ['Evening', 'Night', 'After midnight', 'Almost sunrise']
      : ['Early morning', 'Morning', 'Afternoon', 'Early evening'];
    const say = part[Math.min(3, Math.floor(t * 4))];
    if (box.dataset.say !== say) box.setAttribute('aria-label', (box.dataset.say = say));
  }
  UI.refresh = () => {
    tick = 9;
  };
  UI.hud = function (dt) {
    aim();
    hint();
    follow();
    tick += dt;
    if (tick < 0.14) return;
    tick = 0;
    if (lastMoney !== null && S.money > lastMoney) {
      const c = $('h-money');
      c.classList.remove('pop');
      void c.offsetWidth;
      c.classList.add('pop');
    }
    lastMoney = S.money;
    set($('h-money'), ic('coin') + short(S.money, 1e5));
    set($('h-dust'), ic('dust') + short(S.dust, 1e4));
    const m = GF.maxStam(),
      k = clamp(S.stam / m, 0, 1);
    $('h-energy').style.width = (k * 100).toFixed(1) + '%';
    cls($('h-energy').parentNode, 'low', k < 0.22);
    arch();
    set($('h-date'), `${GF.season().name} ${GF.dayOfSeason()}<span style="opacity:.65"> · Year ${GF.year()}</span>`);
    const w = P.w;
    if (w) {
      set($('p-name'), esc(w.name));
      set(
        $('p-pips'),
        w.farmable
          ? [1, 2, 3, 4, 5]
              .map((i) => `<i class="${i <= w.stage ? 'on' : w.pending && i === w.stage + 1 ? 'now' : ''}"></i>`)
              .join('')
          : ''
      );
    }
    const slow = $('slow'),
      now = GF.coop.slowNow();
    if (slow.hidden === now) slow.hidden = !now;
    const q = GF.quests.current();
    if (q) {
      $('quest').hidden = false;
      set(
        $('quest'),
        `${ic(q.icon || 'goals')}<span>${esc(q.name)}${q.n > 1 ? ` <b>${Math.min(q.n, q.have)}/${q.n}</b>` : ''}</span>`
      );
    } else $('quest').hidden = true;
    $('menu-dot').hidden = !GF.quests.waiting();
    // tools
    const t = S.tool;
    putIcon($('b-tool').firstElementChild, t === 'build' ? 'b_' + S.build : t === 'seed' ? 'seed_' + S.seed : t);
    const num =
      t === 'water'
        ? `${S.can}/${GF.maxCan()}`
        : t === 'fence'
          ? `${S.inv.wood}`
          : t === 'seed'
            ? `${D.CROPS[S.seed].cost}c`
            : '';
    set($('tool-num'), num);
    cls($('tool-num'), 'low', (t === 'water' && S.can === 0) || (t === 'fence' && S.inv.wood === 0));
    const want = q && q.q.tool && t !== q.q.tool ? q.q.tool : '';
    UI.want = want;
    cls($('b-tool'), 'pulse', want);
    const wh = $('b-whistle');
    wh.hidden = !S.powers.whistle;
    const n = GF.sheep.followers.length;
    cls(wh, 'on', n > 0);
    wh.dataset.n = n;
    // action button
    const b = (GF.interact.now = GF.net.watching ? null : GF.interact.best()),
      a = $('b-act'),
      stomp = !P.onGround && !P.leap && S.powers.stomp && P.h > 1.5;
    if (stomp) {
      putIcon(a.firstElementChild, 'stomp');
      set(a.lastElementChild, 'Stomp');
      a.className = 'stomp';
    } else if (P.leap) {
      putIcon(a.firstElementChild, 'dust');
      set(a.lastElementChild, '');
      a.className = 'none';
    } else if (b) {
      putIcon(a.firstElementChild, b.icon);
      set(a.lastElementChild, esc(b.label));
      a.className = b.hot ? 'hot' : b.bad ? 'bad' : '';
    } else {
      putIcon(a.firstElementChild, t === 'build' ? 'b_' + S.build : t === 'seed' ? 'seeds' : t);
      set(a.lastElementChild, '');
      a.className = 'none';
    }
    // the small one beside it
    const c = (GF.interact.other = GF.net.watching || stomp ? null : GF.interact.alt()),
      al = $('b-alt');
    al.hidden = !c;
    if (c) {
      putIcon(al.firstElementChild, c.icon);
      set(al.lastElementChild, esc(c.label));
      if (c.label === 'Reclaim')
        UI.once('takeback', () =>
          GF.toast('Put it down by accident? The small Reclaim button gives you everything back.', 'hammer')
        );
      if (c.label === 'Shear') UI.once('shear', () => GF.toast('The green button pets. The small one shears.', 'shears'));
    }
    // jump and leap
    const j = $('b-jump'),
      T = P.target,
      leap = !!T && !P.leap,
      fast = P.leap && P.leap.boost <= 1.1 && P.leap.k <= 0.75;
    cls(j, 'leap', leap || fast);
    cls(j, 'far', leap && P.tooFar);
    set(j.firstElementChild, leap ? 'LEAP' : P.leap ? (fast ? 'BOOST' : 'Whee!') : 'JUMP');
    set(j.lastElementChild, leap ? (P.tooFar ? 'Too far' : esc(T.name)) : '');
    $('b-hop').hidden = !leap;
  };
  UI.pulseLeap = () => {
    const j = $('b-jump');
    tick = 9;
    j.classList.remove('nudge');
    void j.offsetWidth;
    j.classList.add('nudge');
  };

  // The gold ring round the world you are aiming at.
  let aimA = 0;
  function aim() {
    const T = P.target,
      el = $('aim');
    if (!T || P.leap || UI.sheetOpen()) {
      if (!el.hidden) el.hidden = true;
      return;
    }
    const s = project(T.pos);
    if (!s) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    cls(el, 'far', P.tooFar);
    const c = GF.gfx.camera,
      r =
        clamp(((T.r / c.position.distanceTo(T.pos)) * window.innerHeight) / 2 / Math.tan((c.fov * Math.PI) / 360), 9, 150) + 13;
    aimA += 0.9;
    el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
    const ring = el.firstElementChild;
    ring.style.width = ring.style.height = (r * 2).toFixed(0) + 'px';
    ring.style.setProperty('--a', aimA.toFixed(0) + 'deg');
    const nm = el.lastElementChild;
    nm.style.top = (r + 7).toFixed(0) + 'px';
    const g = T.farmable ? GF.gate(T) : null;
    set(
      nm,
      `${esc(T.name)}<small>${P.tooFar ? 'Too far to leap' : !S.visited[T.id] ? 'New!' : g && g.locked ? 'Asleep' : T.farmable && T.stage < 5 ? D.STAGES[T.stage].name : ''}</small>`
    );
  }
  // The marker that shows where the current goal is.
  function hint() {
    const h = GF.quests.hint(),
      el = $('hint');
    if (!h || P.leap || P.w.kind === 'inside' || UI.sheetOpen() || P.busy || GF.fishing.on || GF.fishing.show) {
      if (!el.hidden) el.hidden = true;
      return;
    }
    let s = null,
      label = h.label || '!';
    if (h.ent)
      s = project(h.ent.pos.clone().addScaledVector(h.ent.dir, h.ent.type === 'shop' || h.ent.type === 'house' ? 4.4 : 2.5));
    else if (h.w && h.w !== P.target) {
      s = project(h.w.pos);
      if (s) s.y -= 26;
    }
    const w = window.innerWidth,
      H = window.innerHeight;
    if (h.w && !h.ent && h.w === P.target) {
      el.hidden = true;
      return;
    }
    const behind = !s;
    if (behind || s.x < 30 || s.x > w - 40 || s.y < 90 || s.y > H * 0.8) {
      // off screen: point to it from the edge
      _v.copy(h.ent ? h.ent.pos : h.w.pos).applyMatrix4(GF.gfx.camera.matrixWorldInverse);
      const right = _v.x > 0;
      s = { x: right ? w - 74 : 60, y: H * (H < 520 ? 0.53 : 0.46) };
      label = right ? label + ' ›' : '‹ ' + label;
    }
    el.hidden = false;
    el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
    set(el, `<div><div class="bub">${esc(label)}</div><div class="tip"></div></div>`);
  }

  // ---------- tools ----------
  UI.tool = function (t) {
    if (S.tools[t] === false) {
      GF.toast(`Pip sells ${D.TOOLS[t].name.toLowerCase()} for ${D.TOOLS[t].price} coins at Star Market.`, t);
      GF.sfx('no');
      return;
    }
    S.tool = t;
    GF.sfx('tick');
    UI.tray();
    tick = 9;
    GF.emit('tool', t);
  };
  // Seeds that grow where you stand, or things you can build.
  UI.tray = function () {
    const el = $('tray'),
      w = P.w;
    document.body.classList.toggle('tray', !!w && (S.tool === 'seed' || S.tool === 'build'));
    if (!w || (S.tool !== 'seed' && S.tool !== 'build')) {
      el.hidden = true;
      el.__v = null;
      return;
    }
    let h = '';
    if (S.tool === 'seed') {
      const l = GF.seedsFor(w).sort(
        (a, b) => (D.CROPS[b].home === w.id) - (D.CROPS[a].home === w.id) || D.CROPS[a].cost - D.CROPS[b].cost
      );
      if (!l.includes(S.seed) && l.length) S.seed = l[0];
      h = l
        .map(
          (id) =>
            `<button class="seed${id === S.seed ? ' on' : ''}${S.money < D.CROPS[id].cost ? ' no' : ''}" data-do="seed" data-a="${id}" aria-label="${D.CROPS[id].name}">${ic('seed_' + id)}<span>${D.CROPS[id].cost}c</span>${D.CROPS[id].home === w.id ? '<span class="star">🏠</span>' : ''}</button>`
        )
        .join('');
    } else
      h = Object.keys(D.BUILDS)
        .filter((k) => GF.farm.canBuild(k))
        .map(
          (k) =>
            `<button class="seed${k === S.build ? ' on' : ''}${GF.canPay(D.BUILDS[k].cost) ? '' : ' no'}" data-do="buildpick" data-a="${k}" aria-label="${D.BUILDS[k].name}">${ic('b_' + k)}</button>`
        )
        .join('');
    const at = el.scrollLeft;
    el.hidden = false;
    el.__v = null;
    set(el, h);
    el.scrollLeft = at;
  };
  UI.do.seed = (id) => {
    S.seed = id;
    const c = D.CROPS[id];
    GF.sfx('tick');
    UI.tray();
    tick = 9;
    GF.toast(
      `${c.name}: ripe in ${GF.plural(GF.growDays(id, P.w), 'day')}${c.regrow ? `, again every ${GF.plural(c.regrow, 'day')}` : ''}. Sells for ${c.yields ? 'nothing, but sheep love it' : c.sell + ' coins'}.`,
      id
    );
  };
  UI.do.buildpick = (k) => {
    S.build = k;
    const b = D.BUILDS[k];
    GF.sfx('tick');
    UI.tray();
    tick = 9;
    GF.toast(
      `${b.name} (${Object.keys(b.cost)
        .map((c) => b.cost[c] + ' ' + GF.costNames[c])
        .join(', ')}). ${b.note}`,
      'b_' + k
    );
  };

  // ---------- rings ----------
  let quiet = 0,
    letGo = null,
    choose = null;
  UI.ring = function (items, x, y, mid) {
    const el = $('ring-menu'),
      n = items.length,
      R = clamp(n * 13.8, 106, Math.min(window.innerWidth, window.innerHeight) / 2 - 46),
      pad = R + 44;
    x = clamp(x, pad, window.innerWidth - pad);
    y = clamp(y, pad + 40, window.innerHeight - pad - 20);
    el.innerHTML =
      (mid ? `<div class="ring-mid" style="left:${x}px;top:${y}px">${mid}</div>` : '') +
      items
        .map((it, i) => {
          const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
          return `<button class="ring-item${it.on ? ' on' : ''}${it.want ? ' pulse' : ''}${it.locked ? ' locked' : ''}" data-i="${i}" style="left:${(x + Math.cos(a) * R).toFixed(0)}px;top:${(y + Math.sin(a) * R).toFixed(0)}px;animation-delay:${i * 12}ms" aria-label="${esc(it.label)}">${ic(it.icon)}<span>${esc(it.label)}</span></button>`;
        })
        .join('');
    el.hidden = false;
    GF.sfx('open');
    quiet = performance.now() + 160;
    letGo = null;
    choose = (i) => {
      el.hidden = true;
      el.innerHTML = '';
      choose = null;
      if (i !== undefined) items[i].go();
    };
    el.onclick = (e) => {
      const t = performance.now();
      if (t < quiet || !choose) return;
      // lifting the finger that opened the ring also counts as a tap, so one on that same spot is ignored
      if (letGo && t < letGo.t + 420 && Math.hypot(e.clientX - letGo.x, e.clientY - letGo.y) < 40) return;
      const b = e.target.closest('[data-i]');
      choose(b ? +b.dataset.i : undefined);
    };
  };
  // You can also keep holding, slide to a button and let go. Letting go anywhere else leaves the ring open.
  UI.ringLetGo = function (x, y) {
    letGo = { x, y, t: performance.now() };
    if (!choose) return;
    const t = document.elementFromPoint(x, y),
      b = t && t.closest('.ring-item');
    if (b) choose(+b.dataset.i);
  };
  UI.ringOpen = () => !$('ring-menu').hidden;
  UI.toolRing = function (x, y) {
    UI.ring(
      D.TOOL_ORDER.map((t) => ({
        icon: t === 'seed' ? 'seeds' : t,
        label: t === 'water' ? 'Water' : t === 'rod' ? 'Rod' : D.TOOLS[t].name,
        on: S.tool === t,
        want: UI.want === t,
        locked: S.tools[t] === false,
        go: () => UI.tool(t)
      })),
      x === undefined ? window.innerWidth / 2 : x,
      y === undefined ? window.innerHeight * 0.5 : y,
      `${esc(D.TOOLS[S.tool].name)}<small>in your hand</small>`
    );
  };
  UI.do.tools = () => UI.toolRing();
  const hearts = (e) => {
    const n = GF.sheep.hearts(e);
    return '♥'.repeat(n) + '<i>' + '♥'.repeat(5 - n) + '</i>';
  };
  UI.hearts = hearts;
  // Says something one time on this farm, and never again.
  UI.once = (k, f) => {
    if (S.tips[k] || GF.net.guest) return;
    S.tips[k] = 1;
    f();
  };
  UI.sheepRing = function (e) {
    const s = project(e.vis.clone().addScaledVector(e.dir, 0.8)) || { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      own = (k) => S.tools[k] !== false,
      J = GF.interact.jobs,
      it = [
        { icon: 'heart', label: e.petted ? 'Petted' : 'Pet', go: () => J.pet(e) },
        { icon: 'hand', label: 'Carry', go: () => GF.sheep.pickUp(e) }
      ];
    if (e.has && own('brush') && !e.brushed) it.push({ icon: 'brush', label: 'Brush', go: () => J.brush(e) });
    if (!e.fedToday)
      it.push({ icon: 'fodder', label: 'Feed', locked: !(S.bag.fodder > 0), go: () => GF.act.call('feed', { id: e.id }) });
    if (S.powers.whistle)
      it.push({ icon: 'whistle', label: GF.sheep.followers.length ? 'Stay' : 'Follow', go: () => GF.sheep.whistle() });
    it.push({ icon: 'book', label: 'About', go: () => GF.panels.open('sheep', e.id) });
    // Pet is at the top, so Shear goes at the bottom, as far away as it can be
    if (e.has && own('shears'))
      it.splice(Math.ceil(it.length / 2), 0, { icon: 'shears', label: 'Shear', go: () => J.shear(e) });
    GF.sheep.meet(e.breed);
    UI.ring(it, s.x, s.y, `${esc(e.name)}<small class="hearts">${hearts(e)}</small><small>${esc(GF.sheep.status(e))}</small>`);
  };
  // Something you built: use it, move it, or take it back.
  UI.buildRing = function (x) {
    const at = x.pond ? x.w.ground(x.pond.dir) : x.w.ground(x.dir, 0.9),
      s = project(at) || { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      J = GF.interact.jobs,
      b = D.BUILDS[x.kind],
      use = x.pond ? null : GF.interact.use(x),
      it = use ? [use] : [];
    if (GF.farm.canBuild(x.kind)) it.push({ icon: 'build', label: 'Move', go: () => J.takeBack(x, true) });
    it.push({ icon: 'hammer', label: 'Reclaim', go: () => J.takeBack(x) });
    if (!use) it.push({ icon: 'book', label: 'About', go: () => GF.toast(b.note, 'b_' + x.kind) });
    UI.ring(it, s.x, s.y, `${esc(b.name)}<small>all of it comes back</small>`);
  };
  UI.petRing = function (e) {
    const s = project(e.vis.clone().addScaledVector(e.dir, 0.6)) || { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      p = GF.pets.info(e),
      N = GF.pets,
      full = p.treat === S.day,
      stay = e.mode === 'stay';
    UI.ring(
      [
        { icon: 'heart', label: 'Pet', go: () => GF.interact.jobs.pat(e) },
        {
          icon: 'ball',
          label: 'Fetch',
          locked: stay,
          go: () => (stay ? GF.toast(`Ask ${p.name} to come along first.`, 'ball') : N.throwBall(e))
        },
        {
          icon: N.treatFor() ? 'fish_' + N.treatFor().id : 'fish_minnow',
          label: full ? 'Full' : 'Treat',
          locked: full || !N.treatFor(),
          go: () => GF.act.call('petTreat', { i: e.i })
        },
        {
          icon: 'lamb',
          label: 'Round up',
          locked: stay,
          go: () => (stay ? GF.toast(`Ask ${p.name} to come along first.`, 'lamb') : N.roundUp(e))
        },
        {
          icon: stay ? 'whistle' : 'hand',
          label: stay ? 'Come' : 'Stay',
          go: () => GF.act.call('petStay', { i: e.i, stay: !stay })
        },
        { icon: 'book', label: 'About', go: () => GF.panels.open('pet', e.i) }
      ],
      s.x,
      s.y,
      `${esc(p.name)}<small class="hearts">${hearts(p)}</small><small>${stay ? 'waiting here' : 'follows you'}</small>`
    );
  };
  UI.do.whistle = () => GF.sheep.whistle();

  // ---------- panels ----------
  let open = null;
  UI.sheetOpen = () => !!open;
  UI.sheet = function (o) {
    const wrap = $('sheet-wrap'),
      keep = open && open.id === o.id,
      old = keep && wrap.querySelector('.body'),
      at = old ? old.scrollTop : 0;
    if (!keep) {
      if (open && open.onClose) open.onClose();
      GF.sfx(open ? 'tick' : 'open');
    }
    open = o;
    document.body.classList.add('sheeted');
    $('hud').classList.add('dim');
    P.busy = true;
    P.input.x = P.input.y = 0;
    const html = `<header>${o.icon ? ic(o.icon) : ''}<h2>${esc(o.title)}</h2>${o.chips || ''}<button class="x" data-do="close" aria-label="Close">✕</button></header>${o.tabs ? `<div class="tabs">${o.tabs.map(([k, l]) => `<button class="${k === o.tab ? 'on' : ''}" data-do="open" data-a="${k}">${esc(l)}</button>`).join('')}</div>` : ''}<div class="body">${o.html}</div>`;
    if (keep) {
      const s = wrap.firstElementChild;
      s.className = 'sheet ' + (o.cls || '');
      s.innerHTML = html;
    } else
      wrap.innerHTML = `<section class="sheet ${o.cls || ''}" role="dialog" aria-label="${esc(o.title)}">${html}</section>`;
    wrap.hidden = false;
    const b = wrap.querySelector('.body');
    if (at) b.scrollTop = at;
    if (o.ready) o.ready(b, wrap.firstElementChild);
  };
  UI.close = function () {
    if (!open) return;
    const o = open;
    open = null;
    $('sheet-wrap').hidden = true;
    $('sheet-wrap').innerHTML = '';
    document.body.classList.remove('sheeted');
    if (!P.cam.title) $('hud').classList.remove('dim');
    P.busy = !!P.cam.title;
    GF.sfx('close');
    if (o.onClose) o.onClose();
    tick = 9;
    UI.tray();
    UI.flushNews();
  };
  UI.openId = () => (open ? open.id : null);
  UI.do.close = () => {
    if (open && open.back) {
      const b = open.back;
      open.back = null;
      b();
    } else UI.close();
  };
  UI.do.open = (name) => {
    const i = name.indexOf(':');
    GF.panels.open(i > 0 ? name.slice(0, i) : name, i > 0 ? name.slice(i + 1) : undefined);
  };
  let asked = null;
  UI.ask = function (title, text, yes, fn, no) {
    asked = { fn, no };
    UI.sheet({
      id: 'ask',
      title,
      icon: 'goals',
      html: `<p class="p" style="font-size:16px">${esc(text)}</p><div class="two"><button class="btn grey wide" data-do="no">Not now</button><button class="btn wide" data-do="yes">${esc(yes)}</button></div>`
    });
  };
  UI.do.yes = () => {
    const a = asked;
    asked = null;
    UI.close();
    if (a) a.fn();
  };
  UI.do.no = () => {
    const a = asked;
    asked = null;
    UI.close();
    if (a && a.no) a.no();
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (b) {
      const fn = UI.do[b.dataset.do];
      if (fn) {
        e.preventDefault();
        fn(b.dataset.a, b);
      }
      return;
    }
    if (e.target.id === 'sheet-wrap' && open && !open.stay) UI.do.close();
  });

  // ---------- good morning ----------
  UI.morning = function (m) {
    const w = m.sold
        .slice(0, 6)
        .map((x) => `<span class="cost">${ic(x.id)}${x.n} · ${fmt(x.v)}c</span>`)
        .join(''),
      rest = m.passedOut
        ? 'You stayed up until sunrise and collapsed. Half rested.'
        : m.rest < 1
          ? 'A late night. You could have slept better.'
          : 'You slept well.';
    const wet = P.w && P.w.raining,
      lines = m.news.map((n) => `<div class="row gold"><div class="t">${esc(n)}</div></div>`).join('');
    UI.holdNews = true;
    const today = GF.season();
    UI.sheet({
      id: 'morning',
      title: `${today.name} ${GF.dayOfSeason()}`,
      icon: 'sleep',
      html: `<p class="p">${rest}${wet ? ' It is raining, so your crops are already watered.' : ''}${GF.bits.shower === S.day ? ' <b>Stardust will fall tonight.</b>' : ''}</p>${m.earned ? `<div class="row good">${ic('coin')}<div class="t"><b>The crate sold for ${fmt(m.earned)} coins</b><div class="costs">${w}</div></div></div>` : ''}${lines}${m.ripe ? `<div class="row">${ic('bag')}<div class="t"><b>${GF.plural(m.ripe, 'crop')} ready to harvest</b></div></div>` : ''}<button class="btn wide" data-do="close">Good morning!</button>`,
      onClose: () => UI.flushNews()
    });
  };
})((window.GF = window.GF || {}));
