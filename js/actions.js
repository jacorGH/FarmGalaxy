/* Galaxy Farm: one door for everything that changes the shared farm.
   act.call('water', { id }) runs straight away when you play alone or host. When you are a guest, it is sent to the
   farm's owner, whose game checks it and sends the result back. */
(function (GF) {
  'use strict';
  const act = (GF.act = {});
  act.call = function (name, args) {
    if (GF.net.guest) {
      if (act.private.has(name)) {
        GF.toast('Only the owner of this farm can do that.', 'friends');
        GF.sfx('no');
        return;
      }
      GF.net.send(name, args || {});
      return;
    }
    act[name](args || {});
  };
  // A friend's request, run on the owner's phone. Messages it produces go back to the friend.
  act.fromFriend = function (name, args, friend) {
    if (name === 'call' || name === 'fromFriend' || typeof act[name] !== 'function' || act.private.has(name)) return;
    GF.net.actor = friend;
    try {
      act[name](args || {});
    } catch (e) {
      console.warn('Could not run', name, e);
    }
    GF.net.actor = null;
  };
  // Things only the owner of the farm may do.
  act.private = new Set([
    'sleep',
    'buyTonic',
    'buyCan',
    'buyTier',
    'learn',
    'wish',
    'rehome',
    'adopt',
    'petLook',
    'petStay',
    'petTreat',
    'stage',
    'store',
    'takeOut',
    'private'
  ]);
  GF.toast = (msg, icon) => {
    if (GF.net.actor) GF.net.tell(GF.net.actor, msg, icon);
    else GF.ui.toast(msg, icon);
  };
})((window.GF = window.GF || {}));
