/* Galaxy Farm: playing together. The owner's phone holds the real farm. Friends send what they want to do, and get back
   only what changed. Phones talk to each other directly; PeerJS's free service just introduces them. */
(function (GF) {
  'use strict';
  const { V3, clamp, damp } = GF,
    D = GF.data,
    S = GF.S,
    W = GF.worlds,
    T = GF.things,
    UI = GF.ui,
    P = GF.player,
    act = GF.act,
    G = GF.gfx;
  const N = (GF.net = { guest: false, watching: false, actor: null, code: '', status: '', moved: false, others: new Map() });
  const PRE = 'galaxyfarm2-',
    ROOM = 'galaxyFarm.room',
    PROTO = 2,
    OPTS = { pingInterval: 3000 };
  // These belong to the person holding the phone, not to the farm.
  const MINE = ['stam', 'can', 'tool', 'seed', 'build', 'hat', 'suit', 'spin', 'sky', 'intro'];
  let peer = null,
    host = null,
    tries = 0,
    again = null,
    dirty = false,
    sent = {},
    tMe = 0,
    tDiff = 0,
    tFlock = 0,
    tFull = 0;
  const friends = new Map();
  const say = (m) => {
      N.status = m;
      GF.emit('net');
    },
    code = () => {
      const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let s = '';
      for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)];
      return s;
    };
  function lib() {
    if (window.Peer) return Promise.resolve();
    return new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'lib/peerjs.min.js?v=1.5.4';
      s.onload = ok;
      s.onerror = () => no(new Error('load'));
      document.head.appendChild(s);
    });
  }
  const revive = () => {
    if (again || !peer || peer.destroyed) return;
    again = setTimeout(() => {
      again = null;
      try {
        if (peer && !peer.destroyed && peer.disconnected) peer.reconnect();
      } catch (e) {
        /* tries again on the next drop */
      }
    }, 1500);
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && peer && peer.disconnected) revive();
  });
  const post = (c, m) => {
      try {
        if (c && c.open) c.send(m);
      } catch (e) {
        console.warn('Could not send', e);
      }
    },
    all = (m, skip) =>
      friends.forEach((f, id) => {
        if (id !== skip && f.ok) post(f.c, m);
      });
  Object.defineProperty(N, 'on', { get: () => N.guest || friends.size > 0 });

  // ---------- the owner's side ----------
  N.host = async function (fresh) {
    if (peer) return;
    say('Opening your farm…');
    try {
      await lib();
    } catch (e) {
      say('Could not start. Check your internet and try again.');
      return;
    }
    let id = null;
    try {
      id = !fresh && localStorage.getItem(ROOM);
    } catch (e) {
      /* storage is off */
    }
    if (!/^[A-Z0-9]{6}$/.test(id || '')) id = code();
    peer = new window.Peer(PRE + id, OPTS);
    peer.on('open', () => {
      tries = 0;
      N.code = id;
      try {
        localStorage.setItem(ROOM, id);
      } catch (e) {
        /* storage is off */
      }
      say(friends.size ? 'Your friend is here!' : 'Waiting for a friend…');
    });
    peer.on('connection', (c) => {
      const f = { c, ok: false };
      friends.set(c.peer, f);
      c.on('data', (m) => fromFriend(c.peer, f, m));
      c.on('error', () => {});
      c.on('close', () => {
        friends.delete(c.peer);
        N.others.delete(c.peer);
        all({ t: 'bye', id: c.peer });
        GF.flock().forEach((e) => {
          if (e.mode === 'carried' && e !== GF.sheep.carried) {
            e.mode = 'idle';
            e.until = 2;
          }
        });
        if (f.ok) GF.toast('Your friend went home.', 'friends');
        say(friends.size ? 'Your friend is here!' : 'Waiting for a friend…');
      });
    });
    peer.on('disconnected', () => {
      say('Reconnecting…');
      revive();
    });
    peer.on('error', (e) => {
      const t = e && e.type;
      if (t === 'unavailable-id') {
        try {
          localStorage.removeItem(ROOM);
        } catch (x) {
          /* storage is off */
        }
        stop();
        if (tries++ < 3) N.host(true);
        else say('Could not open a room. Try again in a minute.');
        return;
      }
      if (t === 'network' || t === 'server-error' || t === 'socket-error') {
        say('Trying to reach the internet…');
        revive();
        return;
      }
      if (t !== 'peer-unavailable') say('Something went wrong. Close the room and try again.');
    });
  };
  function stop() {
    clearTimeout(again);
    again = null;
    const p = peer;
    peer = null;
    host = null;
    N.code = '';
    friends.clear();
    N.others.clear();
    if (p)
      try {
        p.destroy();
      } catch (e) {
        /* already gone */
      }
  }
  N.close = () => {
    all({ t: 'end' });
    setTimeout(() => {
      stop();
      say('');
    }, 150);
  };
  N.invite = async function () {
    const url =
        /^https?:$/.test(location.protocol) && !/localhost|127\.0\.0\.1/.test(location.hostname)
          ? location.origin + location.pathname
          : '',
      text = `Come and farm with me in Galaxy Farm! ${url ? `Open ${url} , then tap` : 'In the game, tap'} Menu, Play together, and type this code: ${N.code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Galaxy Farm', text });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      GF.toast('Invite copied. Paste it into a message.', 'friends');
    } catch (e) {
      GF.toast(`Your code is ${N.code}`, 'friends');
    }
  };
  const core = () => {
    const c = {};
    Object.keys(S).forEach((k) => {
      if (!MINE.includes(k)) c[k] = S[k];
    });
    return c;
  };
  const parts = () => {
    const o = { s: JSON.stringify(core()) };
    W.worlds().forEach((w) => {
      o[w.id] = JSON.stringify(GF.packWorld(w, false));
    });
    return o;
  };
  const whole = () => {
    const d = GF.collect();
    d.s = core();
    return JSON.parse(JSON.stringify(d));
  };
  function fromFriend(id, f, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') {
      if (m.p !== PROTO) {
        post(f.c, { t: 'old' });
        return;
      }
      f.ok = true;
      if (friends.size === 1) sent = parts();
      post(f.c, { t: 'all', d: whole(), tm: S.time });
      GF.sfx('fanfare');
      GF.toast('A friend has arrived!', 'friends');
      say('Your friend is here!');
      return;
    }
    if (!f.ok) return;
    if (m.t === 'me') {
      m.id = id;
      seen(id, m);
      all(m, id);
      f.w = m.w;
    } else if (m.t === 'act') act.fromFriend(m.n, m.a, f);
  }
  N.tell = (f, msg, icon) => post(f.c, { t: 'say', m: msg, i: icon });
  GF.sync = () => {
    dirty = true;
  };

  // ---------- a friend's side ----------
  N.join = async function (room) {
    if (peer) return;
    say('Connecting…');
    try {
      await lib();
    } catch (e) {
      say('Could not start. Check your internet and try again.');
      return;
    }
    GF.save();
    const mine = (peer = new window.Peer(PRE + code() + code(), OPTS));
    let n = 0,
      ended = false;
    const dial = () => {
      if (peer !== mine || ended) return; // you gave up on this code and are trying another one
      n++;
      say(n > 1 ? `Knocking again (${n})…` : 'Knocking…');
      const c = (host = peer.connect(PRE + room, { reliable: true }));
      c.on('open', () => {
        n = 0;
        say('Loading the farm…');
        post(c, { t: 'hi', p: PROTO });
      });
      c.on('data', (m) => {
        if (m && (m.t === 'end' || m.t === 'old')) ended = true;
        fromHost(m);
      });
      c.on('error', () => {});
      c.on('close', () => {
        if (ended || !peer || host !== c) return;
        if (n < 6) {
          say('Lost the farm. Trying again…');
          setTimeout(dial, 2000);
        } else home('The farm went out of reach.');
      });
    };
    peer.on('open', dial);
    peer.on('disconnected', () => revive());
    peer.on('error', (e) => {
      if (peer !== mine) return;
      const t = e && e.type;
      if (t === 'peer-unavailable') {
        if (n < 5) setTimeout(dial, 2200);
        else if (N.guest) home('The farm went out of reach.');
        else {
          stop();
          say('Nobody answered. Check the code, and that your friend’s game is open.');
        }
        return;
      }
      if (t === 'network' || t === 'server-error' || t === 'socket-error') {
        say('Trying to reach the internet…');
        revive();
        return;
      }
      if (!N.guest) {
        stop();
        say('Could not connect. Try again.');
      }
    });
  };
  const home = (why) => {
    try {
      sessionStorage.setItem('galaxyFarm.note', why || '');
    } catch (e) {
      /* not important */
    }
    stop();
    GF.ready = false;
    location.reload();
  };
  N.leave = () => home('');
  function fromHost(m) {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'all': {
        const mine = {};
        MINE.forEach((k) => {
          mine[k] = S[k];
        });
        N.guest = true;
        UI.close();
        GF.rebuild(m.d);
        mine.stam = GF.maxStam();
        mine.can = GF.maxCan();
        Object.assign(S, mine);
        S.time = m.tm;
        const w = W.by[m.d.p.w] || W.by.home,
          d = new V3(...m.d.p.d);
        P.leap = null;
        GF.sheep.followers = [];
        P.spawn(w, T.step(w, d, 1, 1.6));
        W.makeCover(w);
        if (P.cam.title) GF.title.hide();
        GF.mood();
        GF.sfx('fanfare');
        GF.toast('Welcome to your friend’s farm!', 'friends');
        say('Connected.');
        UI.tray();
        break;
      }
      case 'd':
        if (!N.guest) return;
        if (m.s) {
          const c = JSON.parse(m.s),
            day = S.day,
            was = S.day && GF.season().key,
            keep = {};
          MINE.forEach((k) => {
            keep[k] = S[k];
          });
          GF.setState(Object.assign(c, keep));
          if (S.day !== day) {
            S.stam = GF.maxStam();
            GF.bits.newDay();
            GF.farm.rollWeather();
            GF.comet.set();
            GF.sfx('morning');
            GF.toast(`Good morning! ${GF.season().name} ${GF.dayOfSeason()}.`, 'sleep');
            if (GF.season().key !== was) {
              W.list.forEach((w) => W.seasonLook(w, GF.season().key));
              if (W.coverWorld()) W.makeCover(W.coverWorld());
            }
          }
        }
        if (m.w) Object.keys(m.w).forEach((id) => GF.patchWorld(W.by[id], JSON.parse(m.w[id])));
        W.list.forEach((w) => {
          if (w.kind === 'moon' && w.def.hidden) w.found = W.by[w.def.hidden].found;
        });
        UI.refresh();
        if (UI.sheetOpen() && UI.openId() !== 'coop' && UI.openId() !== 'sheep') GF.panels.again();
        break;
      case 'f':
        if (!N.guest) return;
        S.time = Math.abs(S.time - m.tm) > 0.03 ? m.tm : S.time;
        N.rate = m.c || 1;
        m.l.forEach(([id, wi, x, y, z]) => {
          const e = T.byId.get(id),
            w = W.list[wi];
          if (!e || !w || e === GF.sheep.carried) return;
          const d = new V3(x, y, z);
          if (e.w !== w) {
            const i = e.w.ents.indexOf(e);
            if (i >= 0) e.w.ents.splice(i, 1);
            e.w = w;
            w.ents.push(e);
            e.dir.copy(d);
            e.nd = d;
            T.seat(e);
            e.vis.copy(e.pos);
          } else {
            if (e.dir.distanceTo(d) * w.r > 8) e.dir.copy(d);
            e.nd = d;
          }
        });
        break;
      case 'me':
        seen(m.id || 'host', m);
        break;
      case 'bye':
        N.others.delete(m.id);
        break;
      case 'say':
        UI.toast(m.m, m.i);
        break;
      case 'end':
        home('Your friend closed their farm. Welcome home!');
        break;
      case 'old':
        stop();
        say('Your games are different versions. Close and reopen Galaxy Farm on both phones, then try again.');
        break;
      default:
        break;
    }
  }
  // The farm answers a moment later, so make the sound straight away.
  const NOISE = {
    plow: 'dig',
    plant: 'plant',
    water: 'water',
    harvest: 'harvest',
    strike: 'chop',
    gather: 'harvest',
    fence: 'build',
    unfence: 'pop',
    turnFence: 'build',
    build: 'build',
    shear: 'shear',
    brush: 'brush',
    pet: 'baa',
    feed: 'munch',
    feedAll: 'munch',
    fillTrough: 'munch',
    ship: 'thud',
    putDown: 'thud',
    takeHoney: 'harvest',
    takeEggs: 'harvest',
    takeNest: 'good',
    petBird: 'cluck',
    fillFeeder: 'munch',
    hatch: 'hatch',
    sellBag: 'coin',
    sellMat: 'coin',
    buyMat: 'buy',
    catchFish: 'good',
    clearCrop: 'pop',
    unplow: 'pop',
    fillOrder: 'goal'
  };
  N.send = function (n, a) {
    post(host, { t: 'act', n, a });
    if (NOISE[n]) GF.sfx(NOISE[n]);
    if (n === 'catchFish') {
      const f = D.FISH.find((x) => x.id === a.id);
      if (f) UI.toast(`Caught a ${f.name}!`, 'fish_' + f.id);
    }
    if (n === 'pet') {
      const e = T.byId.get(a.id);
      if (e) {
        GF.sheep.cheer(e, 5);
        e.joy = 1.2;
        e.petted = true;
      }
    }
    if (n === 'brush' || n === 'feed') {
      const e = T.byId.get(a.id);
      if (e) GF.sheep.cheer(e, 3);
    }
  };

  // ---------- seeing each other ----------
  function seen(id, m) {
    let o = N.others.get(id);
    if (!o) {
      o = {
        id,
        p: new V3(...m.p),
        q: new THREE.Quaternion(...m.q),
        tp: new V3(),
        tq: new THREE.Quaternion(),
        walk: 0,
        air: 0,
        phase: 0,
        swing: -1
      };
      N.others.set(id, o);
    }
    o.tp.set(...m.p);
    o.tq.set(...m.q);
    if (o.p.distanceTo(o.tp) > 30) o.p.copy(o.tp);
    o.m = m;
    if (m.sw && m.sw !== o.sw) {
      o.sw = m.sw;
      o.swing = 0;
    }
  }
  let swings = 0;
  const used = P.use;
  P.use = function (t) {
    swings++;
    used(t);
  };
  const me = () => ({
    t: 'me',
    w: P.w.id,
    p: [P.pos.x, P.pos.y, P.pos.z].map((x) => Math.round(x * 100) / 100),
    q: [P.q.x, P.q.y, P.q.z, P.q.w].map((x) => Math.round(x * 1000) / 1000),
    k: Math.round(P.walk * 20) / 20,
    a: P.leap ? 1 : Math.round(P.air * 20) / 20,
    h: S.hat,
    u: S.suit,
    tl: P.inHand() || '',
    f: GF.fishing.on && GF.fishing.on.phase !== 'lift' ? GF.fishing.on.p.toArray().map((x) => Math.round(x * 100) / 100) : 0,
    sw: swings,
    pt: N.guest ? undefined : GF.pets.pack()
  });
  N.update = function (dt) {
    N.others.forEach((o) => {
      const k = 1 - Math.exp(-dt * 11);
      o.p.lerp(o.tp, k);
      o.q.slerp(o.tq, k);
      o.walk = damp(o.walk, o.m.k, 10, dt);
      o.air = damp(o.air, o.m.a, 10, dt);
      o.phase += dt * (5 + o.m.k * 9) * (o.walk > 0.05 ? 1 : 0);
      if (o.swing >= 0) {
        o.swing += dt / 0.42;
        if (o.swing >= 1) o.swing = -1;
      }
    });
    if (!N.on) return;
    tMe += dt;
    if (tMe > 0.09) {
      tMe = 0;
      const m = me();
      if (N.guest) post(host, m);
      else {
        m.id = 'host';
        all(m);
      }
    }
    if (N.guest) return;
    tDiff += dt;
    tFull += dt;
    if ((dirty && tDiff > 0.16) || tFull > 2.5) {
      tDiff = 0;
      tFull = 0;
      dirty = false;
      const now = parts(),
        out = { t: 'd' };
      let any = false;
      Object.keys(now).forEach((k) => {
        if (now[k] === sent[k]) return;
        any = true;
        if (k === 's') out.s = now.s;
        else {
          out.w = out.w || {};
          out.w[k] = JSON.stringify(GF.packWorld(W.by[k]));
        }
      });
      sent = now;
      if (any) all(out);
    }
    tFlock += dt;
    if (tFlock > 0.4) {
      tFlock = 0;
      const near = new Set(['home']);
      friends.forEach((f) => near.add(f.w));
      const l = [];
      W.list.forEach((w, i) => {
        if (near.has(w.id) || w === P.w)
          w.ents.forEach((e) => {
            if (e.type === 'sheep' && e.mode !== 'leap')
              l.push([
                e.id,
                i,
                Math.round(e.dir.x * 1e4) / 1e4,
                Math.round(e.dir.y * 1e4) / 1e4,
                Math.round(e.dir.z * 1e4) / 1e4
              ]);
          });
      });
      all({ t: 'f', tm: S.time, c: GF.clockRate(), l });
    }
  };
  N.draw = function () {
    const t = G.U.uTime.value;
    N.others.forEach((o) => {
      if (o.p.distanceTo(G.camera.position) > 260) return;
      const s = D.SUITS[o.m.u];
      GF.drawBean({
        pos: o.p,
        q: o.q,
        suit: s ? s.col : 0x88ccff,
        hat: D.HATS[o.m.h] ? o.m.h : '',
        pack: true,
        tool: GF.models.has(o.m.tl) ? o.m.tl : null,
        walk: o.walk,
        phase: o.phase,
        air: o.air,
        swing: o.swing,
        blink: (t + 1.7) % 3.9 < 0.13,
        tip: (o.tip = o.tip || new V3())
      });
      // their fishing line
      if (o.m.f && W.by[o.m.w] && String(o.m.tl).startsWith('t_rod')) {
        const up = (o.up = o.up || new V3()).copy(o.p).sub(W.by[o.m.w].pos).normalize();
        o.f = (o.f || new V3(...o.m.f)).lerp(new V3(...o.m.f), 0.3);
        GF.fishing.drawBobber(o.f, up, 0);
        GF.fishing.drawLine(o.tip, o.f, up, 0.35);
      } else o.f = null;
    });
  };
})((window.GF = window.GF || {}));
