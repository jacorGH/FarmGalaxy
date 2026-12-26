/* Galaxy Farm: runs first. If the game ever fails to start, this offers a way back in without losing the farm. */
(function () {
  'use strict';
  var KEYS = [
    'galaxyFarm.save',
    'galaxyFarm.booting',
    'galaxyFarm.settings',
    'galaxyFarmSave',
    'galaxyFarmSave.broken',
    'galaxyFarmBooting',
    'galaxyFarmSeenTutorial',
    'galaxyFarmRoom'
  ];
  function wipe() {
    try {
      KEYS.forEach(function (k) {
        localStorage.removeItem(k);
      });
    } catch (e) {
      /* storage is off */
    }
  }
  window.__gfWipe = wipe;
  // Add ?reset=1 to the address to start completely fresh.
  if (/[?&]reset=1/.test(location.search)) {
    wipe();
    location.replace(location.pathname);
    return;
  }

  var shown = false;
  function trouble(detail) {
    if (shown || window.__gfBooted) return;
    shown = true;
    var d = document.createElement('div');
    d.style.cssText =
      'position:fixed;inset:0;background:#1a0f30;color:#fff3dc;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.5 system-ui,sans-serif;text-align:center';
    d.innerHTML =
      '<div style="max-width:340px"><b style="font-size:21px">Galaxy Farm could not start</b><p>Try again first. Your farm is still saved.</p><p><button id="gf-again" style="font:600 17px system-ui;padding:13px 26px;border:0;border-radius:14px;background:#58bf5c;color:#fff">Try again</button></p>' +
      '<p><button id="gf-old" style="font:600 14px system-ui;padding:9px 16px;border:0;border-radius:12px;background:#4a3a6a;color:#fff">Set my farm aside and start fresh</button></p><pre style="white-space:pre-wrap;text-align:left;font-size:11px;opacity:.7;max-height:130px;overflow:auto;background:#0005;padding:9px;border-radius:9px;user-select:text;-webkit-user-select:text"></pre></div>';
    document.body.appendChild(d);
    d.querySelector('pre').textContent = detail || 'No details.';
    d.querySelector('#gf-again').onclick = function () {
      try {
        localStorage.removeItem('galaxyFarm.booting');
      } catch (e) {
        /* storage is off */
      }
      location.reload();
    };
    d.querySelector('#gf-old').onclick = function () {
      try {
        var s = localStorage.getItem('galaxyFarm.save');
        if (s) {
          localStorage.setItem('galaxyFarm.setAside', s);
          localStorage.removeItem('galaxyFarm.save');
        }
        localStorage.removeItem('galaxyFarmSave');
        localStorage.removeItem('galaxyFarm.booting');
      } catch (e) {
        /* storage is off */
      }
      location.reload();
    };
  }
  window.__gfTrouble = trouble;
  window.addEventListener(
    'error',
    function (e) {
      var t = e.target;
      if (t && t.tagName === 'SCRIPT') {
        trouble('A file did not load: ' + t.src);
        return;
      }
      if (e.message) trouble(e.message + '\n' + (e.filename || '') + ':' + (e.lineno || ''));
    },
    true
  );
  window.addEventListener('unhandledrejection', function (e) {
    if (!window.__gfBooted) trouble(String((e.reason && e.reason.message) || e.reason));
  });
  window.addEventListener('load', function () {
    setTimeout(function () {
      trouble('The game took too long to start.');
    }, 25000);
  });
})();
