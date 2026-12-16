// ---------- app shell: install, offline cache, updates, Android back button, backup files ----------
// PWA_BUILD and APP_VERSION are set by build.py (true for the GitHub Pages app, false for the claude.ai artifact).

// Back button: every open sheet or dialog pushes one history entry, so Android's Back closes the top one
// instead of leaving the app. Closing a layer from the UI pops its entry again.
const layers = [];
let popSkip = 0;
function layerOpen(id, close) {
  if (layers.some(l => l.id === id)) return;
  layers.push({ id, close });
  if (PWA_BUILD) { try { history.pushState({ strataLayer: layers.length }, ''); } catch (e) { /* history unavailable */ } }
}
function layerClosed(id) {
  const i = layers.findIndex(l => l.id === id); if (i < 0) return;
  layers.splice(i, 1);
  if (PWA_BUILD) { popSkip++; try { history.back(); } catch (e) { popSkip--; } }
}
window.addEventListener('popstate', () => {
  if (popSkip > 0) { popSkip--; return; }
  const l = layers.pop(); if (l) l.close(true);
});

// Install: Chrome fires beforeinstallprompt when the app can be installed; we keep it for our own button.
const app = { installEvt: null, swReg: null, waiting: null, updating: false, lastCheck: Date.now() };
function isStandalone() {
  try { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true; } catch (e) { return false; }
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); app.installEvt = e; if (typeof onAppState === 'function') onAppState(); });
window.addEventListener('appinstalled', () => { app.installEvt = null; if (typeof toast === 'function') toast('Strata is installed. Open it from your home screen or app list.'); if (typeof onAppState === 'function') onAppState(); });
async function installApp() {
  const e = app.installEvt; if (!e) return false;
  app.installEvt = null;
  try { e.prompt(); const r = await e.userChoice; if (typeof onAppState === 'function') onAppState(); return r && r.outcome === 'accepted'; } catch (err) { return false; }
}

// Offline cache and updates through the service worker (sw.js, written by build.py with a content hash).
if (PWA_BUILD && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(reg => {
      app.swReg = reg;
      const watch = w => { if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) updateReady(w); }); };
      if (reg.waiting && navigator.serviceWorker.controller) updateReady(reg.waiting);
      reg.addEventListener('updatefound', () => watch(reg.installing));
    }).catch(() => { /* no offline mode in this browser */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!app.updating) return;              // the first install also changes the controller: no reload then
      app.updating = false;
      try { save(true); } catch (e) { /* keep going */ }
      location.reload();
    });
  });
  // an app left open in the background still looks for a new version about once an hour
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && app.swReg && Date.now() - app.lastCheck > 3600e3) { app.lastCheck = Date.now(); app.swReg.update().catch(() => {}); }
  });
}
function updateReady(w) { app.waiting = w; if (typeof onAppState === 'function') onAppState(); }
function applyUpdate() {
  if (!app.waiting) { location.reload(); return; }
  app.updating = true;
  try { save(true); } catch (e) { /* keep going */ }
  app.waiting.postMessage('skipWaiting');
  setTimeout(() => { if (app.updating) location.reload(); }, 4000);
}

// Ask the browser to keep this app's storage (installed apps usually get it without a prompt).
let persistAsked = false;
function askPersist() {
  if (persistAsked || !PWA_BUILD) return; persistAsked = true;
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {}); } catch (e) { /* not supported */ }
}
window.addEventListener('pointerdown', askPersist, { once: true });

// Backup files: the save as a small .json file in Downloads, and back.
function backupName() { const d = new Date(); return `strata-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; }
// in the app: a normal download; in claude.ai: the artifact's downloads capability, which asks the viewer first
async function backupToFile() {
  const data = JSON.stringify(serialize()), name = backupName();
  if (!PWA_BUILD) {
    try {
      const dl = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('downloads') : null;
      if (!dl) return 'none';
      await dl.save({ filename: name, data }); return 'saved';
    } catch (e) { return e && e.code === 'declined' ? 'declined' : 'none'; }
  }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    return 'saved';
  } catch (e) { return 'none'; }
}
// parse a backup: a .json file, a save code, or raw JSON text
function parseBackup(text) {
  const t = String(text || '').trim(); if (!t) return null;
  let d = null;
  try { d = JSON.parse(t); } catch (e) { try { d = JSON.parse(decodeURIComponent(escape(atob(t)))); } catch (e2) { return null; } }
  return d && typeof d === 'object' && [1, 2, 3, 4, 5].includes(d.v) ? d : null;
}
function restoreFromFile(done) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json,text/plain';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => done(parseBackup(rd.result));
    rd.onerror = () => done(null);
    rd.readAsText(f);
  };
  inp.click();
}
