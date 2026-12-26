/* Galaxy Farm: story moments. The opening, falling asleep, the Great Ewe and her twelve bowls, and the ending. */
(function (GF) {
  'use strict';
  const { V3, TAU, rand, chance, esc, fmt } = GF,
    D = GF.data,
    S = GF.S,
    G = GF.gfx,
    W = GF.worlds,
    T = GF.things,
    UI = GF.ui,
    P = GF.player,
    act = GF.act;
  const E = (GF.ending = { risen: false, open: false, on: false });
  const cover = () => document.getElementById('cover');

  // ---------- telling a story, a card at a time ----------
  // list: strings, or { text, go } where go runs as the card appears. `skip` adds a Skip button.
  GF.story = function (list, done, skip) {
    const c = cover();
    let i = -1;
    c.hidden = false;
    c.className = '';
    P.busy = true;
    document.getElementById('hud').classList.add('dim');
    const finish = () => {
      c.onclick = null;
      c.innerHTML = '';
      c.hidden = true;
      if (done) done();
    };
    const next = () => {
      i++;
      if (i >= list.length) {
        finish();
        return;
      }
      const it = typeof list[i] === 'string' ? { text: list[i] } : list[i];
      if (it.go) it.go();
      c.innerHTML = `<div class="${it.cls || 'tale'}">${it.html || esc(it.text)}</div><div class="two">${skip ? '<button class="btn grey" data-s="skip">Skip</button>' : ''}<button class="btn gold" data-s="next">${esc(it.btn || (i === list.length - 1 && skip ? 'Let’s go!' : 'Next'))}</button></div>`;
    };
    let t0 = 0;
    c.onclick = (e) => {
      const b = e.target.closest('[data-s]');
      if (performance.now() - t0 < 220) return;
      t0 = performance.now();
      GF.sfx('tick');
      if (b && b.dataset.s === 'skip') finish();
      else next();
    };
    next();
  };
  GF.INTRO = [
    'Long ago, the Great Ewe shook out her wool, and every loose curl became a little world.',
    'Then she curled up at the edge of the sky and fell fast asleep. One by one, her worlds dried out and went quiet.',
    'All but one. Home Green is yours now, along with three sheep and a handful of seeds.',
    'Look after it well. Then see how far you can leap.'
  ];
  // The screen goes dark, something happens, and it is light again.
  GF.nap = function (fn) {
    const c = cover();
    c.hidden = false;
    c.innerHTML = '';
    c.className = '';
    void c.offsetWidth;
    c.className = 'dark';
    P.busy = true;
    setTimeout(() => {
      try {
        fn();
      } finally {
        setTimeout(() => {
          c.className = '';
          setTimeout(() => {
            if (!c.innerHTML) c.hidden = true;
            if (!UI.sheetOpen()) P.busy = !!P.cam.title;
          }, 800);
        }, 250);
      }
    }, 820);
  };

  // ---------- twelve bowls ----------
  const wools = (b) => [0, 1, 2].map((g) => D.woolId(b, g)).filter((id) => GF.owned(id) > 0);
  E.give = function (e) {
    const b = D.BREEDS[e.breed];
    if (S.ewe[e.breed]) {
      GF.toast(`${b.wool} is already in this bowl. ${GF.count('fleeces')} of 12.`, 'wool_' + e.breed);
      return;
    }
    if (!wools(e.breed).length) {
      GF.toast(
        S.breeds[e.breed]
          ? `This bowl is for ${b.wool}. Bring one fleece.`
          : `This bowl is for ${b.wool}. Those sheep live on ${W.by[b.world].found ? W.by[b.world].name : 'a world you have not found yet'}.`,
        'wool_' + e.breed
      );
      return;
    }
    act.call('giveFleece', { b: e.breed });
  };
  act.giveFleece = function ({ b }) {
    const id = wools(b)[0];
    if (!id || S.ewe[b]) return;
    if (S.bag[id]) GF.take(id);
    else {
      S.chest[id]--;
      if (!S.chest[id]) delete S.chest[id];
    }
    S.ewe[b] = S.day;
    S.dust += 10;
    GF.track('given');
    GF.sfx('stage');
    const e = W.by.ewe.ents.find((x) => x.type === 'altar' && x.breed === b),
      n = GF.count('fleeces');
    G.burst(e.pos.clone().addScaledVector(e.dir, 1.4), e.dir, 30, {
      col: [D.BREEDS[b].coat, 0xffe68a, 0xffffff],
      light: 1,
      kind: 'star',
      size: 0.45,
      rise0: 1,
      rise: 6,
      out0: 0.5,
      out: 3.5,
      life: 1.3
    });
    UI.news({
      title: `${n} of 12 bowls filled`,
      icon: 'wool_' + b,
      tag: D.BREEDS[b].wool,
      text:
        n === 12
          ? 'Every bowl is glowing. Go and stand by her nose.'
          : n === 9
            ? 'She is smiling in her sleep.'
            : n === 6
              ? 'Somewhere under all that wool, an ear twitched.'
              : n === 1
                ? 'The wool lifts off your hands and settles as if it knows the place. +10 stardust.'
                : '+10 stardust.'
    });
    if (n % 3 === 0) {
      GF.sfx('rumble');
      P.cam.shake = 0.5;
    }
    GF.sync();
    GF.save();
  };
  E.touch = function () {
    P.use('hand');
    const n = GF.count('fleeces'),
      p = T.muzzle.pos.clone().addScaledVector(T.muzzle.dir, 4);
    if (S.awake) {
      GF.sfx('BAA');
      G.burst(p, T.muzzle.dir, 12, { col: 0xff6f9a, kind: 'heart', size: 0.9, end: 0.5, rise0: 1, rise: 4, out: 3, life: 1.6 });
      if (S.hugDay !== S.day && !GF.net.guest) {
        S.hugDay = S.day;
        GF.bits.give(15, p);
        GF.toast('She is delighted to see you. +15 stardust', 'ewe');
      }
      return;
    }
    if (n < 12) {
      GF.sfx('rumble');
      G.burst(p, T.muzzle.dir, 5, { col: 0xe6e0ff, kind: 'zed', size: 0.9, end: 1.4, rise0: 1, rise: 2, out: 1, life: 2.4 });
      GF.toast(
        n
          ? `She sighs in her sleep. ${n} of 12 bowls are full.`
          : 'Fast asleep, and so soft. Twelve empty bowls stand round her, one for each wild breed.',
        'ewe'
      );
      return;
    }
    if (GF.net.guest) {
      GF.toast('This one is for the owner of the farm to do.', 'ewe');
      return;
    }
    E.wake();
  };

  // ---------- waking her ----------
  let tl = null,
    tt = 0;
  E.update = function (dt) {
    if (!tl) return;
    tt += dt;
    while (tl && tl.length && tt >= tl[0][0]) {
      const f = tl.shift()[1];
      f();
    }
    if (E.shower)
      for (let i = 0; i < 2; i++)
        if (chance(0.6)) {
          const c = G.camera,
            q = new V3(rand(-1, 1) * 60, rand(-40, 50), -rand(40, 120)).applyMatrix4(c.matrixWorld);
          G.spark({
            p: q,
            v: new V3(rand(-4, 4), -9, rand(-4, 4)),
            life: 2.4,
            size: rand(0.8, 2),
            col: GF.pick([0xffe68a, 0xffffff, 0x9fe8ff, 0xffb3d4]),
            light: 1,
            kind: 'star',
            fadeIn: 0.4
          });
        }
  };
  E.wake = function () {
    const e = T.ewe,
      up = e.dir.clone(),
      f = T.muzzle.pos.clone().sub(e.pos);
    GF.flatten(f, up).normalize();
    const r = f.clone().cross(up).normalize(),
      at = (a, b, c) => e.pos.clone().addScaledVector(f, a).addScaledVector(r, b).addScaledVector(up, c);
    E.on = true;
    P.busy = true;
    UI.close();
    P.busy = true;
    UI.holdNews = true;
    document.getElementById('news').innerHTML = '';
    document.getElementById('hud').classList.add('dim');
    P.cam.shot = { pos: at(30, 7, 9), at: at(0, 0, 6), up: up.clone(), k: 1.3 };
    GF.audio.mood('ewe', 1);
    tt = 0;
    tl = [
      [
        1.5,
        () => {
          GF.sfx('rumble');
          P.cam.shake = 0.8;
        }
      ],
      [
        2.9,
        () => {
          E.risen = true;
          GF.sfx('rumble');
          P.cam.shake = 1.1;
        }
      ],
      [
        4.4,
        () => {
          E.open = true;
          S.awake = true;
          GF.track('awake');
          GF.sfx('BAA');
          P.cam.shake = 0.9;
          for (let i = 0; i < 4; i++)
            G.burst(at(6 - i * 3, 0, 9), up, 34, {
              col: [0xffe68a, 0xffffff, 0xffb3d4],
              light: 1,
              kind: 'star',
              size: 1.2,
              rise0: 3,
              rise: 16,
              out0: 3,
              out: 16,
              fall: 5,
              life: 2.4
            });
          P.cam.shot = { pos: at(24, -5, 5.5), at: at(2, 0, 7), up: up.clone(), k: 0.9 };
        }
      ],
      [7.2, () => talk(at, up)]
    ];
  };
  function talk(at, up) {
    const all = GF.blooms() >= 12,
      h = W.by.home.pos;
    GF.story(
      [
        'Oh! Good morning, little one. How long have I been asleep?',
        'I dreamed that my worlds had all gone quiet. And then I heard a hoe, and a whistle, and somebody learning to jump.',
        {
          text: `That was you, wasn’t it? You, and ${GF.plural(GF.flock().length, 'sheep', 'sheep')}, and all those tiny seeds.`,
          go: () => {
            P.cam.shot = { pos: at(21, 9, 4.6), at: at(3, 0, 6), up: up.clone(), k: 0.7 };
          }
        },
        {
          text: all ? 'Look. Every one of them is green again.' : 'Look. They are turning green again, one by one.',
          go: () => {
            GF.audio.mood('finale', 0);
            E.shower = true;
            E.galaxy = true;
            GF.map.start();
            GF.sfx('stage');
          }
        },
        {
          text: 'Come and see me whenever you like. And take somebody home with you. She has been wanting to meet you.',
          go: () => {
            E.galaxy = false;
            E.shower = false;
            GF.map.stop();
            P.cam.shot = {
              pos: at(25, -5, 5.5),
              at: at(2, 0, 7),
              up: up.clone(),
              k: 0.8,
              cut: true,
              drift: at(0, 0.35, 0).sub(at(0, 0, 0))
            };
          }
        },
        {
          cls: 'credits',
          btn: 'Keep farming',
          go: () => {
            E.galaxy = true;
            E.shower = true;
            GF.map.start();
            GF.sfx('fanfare');
          },
          html: `<h2>Galaxy Farm</h2>Made by Jacob Cooper<br><br>${GF.plural(S.day, 'day')} on the farm<br>${GF.plural(GF.stat('harvested'), 'crop')} harvested<br>${GF.plural(GF.stat('sheared'), 'fleece')} shorn<br>${GF.plural(GF.stat('leaps'), 'leap')} between worlds<br><br><b>Thank you for playing.</b>`
        }
      ],
      finish
    );
  }
  function finish() {
    tl = null;
    E.on = false;
    E.shower = false;
    if (E.galaxy) {
      E.galaxy = false;
      GF.map.stop();
    }
    P.cam.shot = null;
    P.cam.ready = false;
    P.busy = false;
    document.getElementById('hud').classList.remove('dim');
    GF.mood();
    const home = W.by.home,
      d = T.freeSpot(home, 0.7, { near: T.house.dir, min: 3, max: 6 }),
      l = GF.sheep.add(home, d, { breed: 'golden', lamb: D.LAMB_DAYS, love: 60 });
    S.dust += 150;
    UI.holdNews = false;
    GF.sheep.meet('golden');
    UI.news({
      title: l.name,
      icon: 'sheep_golden',
      tag: 'Someone came home with you',
      text: 'A golden lamb is waiting by your cottage. +150 stardust.'
    });
    GF.quests.check();
    GF.quests.checkBadges();
    GF.save();
    GF.sync();
  }
})((window.GF = window.GF || {}));
