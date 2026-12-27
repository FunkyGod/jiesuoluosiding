import { UI } from './ui.js';
import { DouyinAudio } from './game/audio.js';
import { createFeed } from './scenes/feed.js';

const ready = dy.deferFeedReady();
if (typeof dy.setPreferredFramesPerSecond === 'function') {
  try { dy.setPreferredFramesPerSecond(60); } catch (e) { /* ignore */ }
}

const canvas = document.getElementById('game');
const ui = new UI(canvas);
const audio = new DouyinAudio();
const state = { time: 0, dt: 0, visible: true, scene: 'feed' };

function defaultStore() {
  return {
    coins: 0,
    stars: {},
    best: {},
    items: { slot: 1, clear: 1, melt: 1 },
    settings: { sound: true, music: true, haptics: true },
    flags: { hints: {}, tutorialDone: false },
    stats: { clears: 0, fails: 0, revives: 0, slotUsed: 0, clearUsed: 0, meltUsed: 0, playMs: 0 },
    lastLevel: 1,
    lastPlayed: 0,
    lastChapter: 1,
    mapChapter: 1,
  };
}
const store = defaultStore();

// ---------------- 云存档 ----------------
let cloudLoaded = false;
let saveTimer = null;
let pendingSnapshot = null;
let saving = false;
let localChanged = false;

function mergeStore(data) {
  if (!data || typeof data !== 'object') return;
  store.coins = Math.max(store.coins || 0, Math.floor(Number(data.coins) || 0));
  if (data.stars && typeof data.stars === 'object') {
    for (const k of Object.keys(data.stars)) {
      const v = Math.floor(Number(data.stars[k]) || 0);
      if (v > 0) store.stars[k] = Math.max(store.stars[k] || 0, Math.min(3, v));
    }
  }
  if (data.best && typeof data.best === 'object') {
    for (const k of Object.keys(data.best)) {
      const v = Math.floor(Number(data.best[k]) || 0);
      if (v > 0) store.best[k] = Math.max(store.best[k] || 0, v);
    }
  }
  if (data.items && typeof data.items === 'object') {
    for (const k of ['slot', 'clear', 'melt']) {
      if (Number.isFinite(data.items[k])) store.items[k] = Math.max(store.items[k] || 0, Math.max(0, Math.floor(data.items[k])));
    }
  }
  if (data.settings && typeof data.settings === 'object' && !localChanged) {
    for (const k of Object.keys(store.settings)) {
      if (typeof data.settings[k] === 'boolean') store.settings[k] = data.settings[k];
    }
  }
  if (data.flags && typeof data.flags === 'object') {
    if (typeof data.flags.tutorialDone === 'boolean') store.flags.tutorialDone = !!(store.flags.tutorialDone || data.flags.tutorialDone);
    if (data.flags.hints && typeof data.flags.hints === 'object') {
      for (const k of Object.keys(data.flags.hints)) {
        if (data.flags.hints[k] && !store.flags.hints[k]) store.flags.hints[k] = true;
      }
    }
  }
  if (data.stats && typeof data.stats === 'object') {
    for (const k of Object.keys(store.stats)) {
      if (Number.isFinite(data.stats[k])) store.stats[k] = Math.max(store.stats[k] || 0, Math.max(0, Math.floor(data.stats[k])));
    }
  }
  if (Number.isFinite(data.lastLevel)) store.lastLevel = Math.max(1, Math.min(60, Math.floor(data.lastLevel)));
  if (Number.isFinite(data.lastPlayed)) store.lastPlayed = Math.max(0, Math.min(60, Math.floor(data.lastPlayed)));
  else if (Number.isFinite(data.lastLevel)) store.lastPlayed = Math.max(store.lastPlayed || 0, Math.min(60, Math.floor(data.lastLevel)));
  if (Number.isFinite(data.lastChapter)) store.lastChapter = Math.max(1, Math.min(5, Math.floor(data.lastChapter)));
  else if (store.lastPlayed) store.lastChapter = Math.max(store.lastChapter || 1, Math.ceil(store.lastPlayed / 12));
  if (Number.isFinite(data.mapChapter)) store.mapChapter = Math.max(1, Math.min(5, Math.floor(data.mapChapter)));
}

async function loadCloud() {
  try {
    if (typeof dy.loadArchive !== 'function') return;
    const r = await dy.loadArchive();
    if (r && r.ok && r.exist && typeof r.archive === 'string') {
      try { mergeStore(JSON.parse(r.archive)); } catch (e) { /* ignore broken archive */ }
    }
    cloudLoaded = true;
    if (pendingSnapshot) scheduleSave();
  } catch (e) { /* keep in-memory */ }
}

function scheduleSave() {
  if (!pendingSnapshot) return;
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    if (saving) { scheduleSave(); return; }
    if (!cloudLoaded || typeof dy.saveArchive !== 'function') return;
    const text = pendingSnapshot;
    pendingSnapshot = null;
    saving = true;
    try {
      const r = await dy.saveArchive(text);
      if (!r || !r.ok) console.warn('[jsls] saveArchive failed', r && r.code, r && r.logid);
    } catch (e) { /* ignore */ }
    saving = false;
    if (pendingSnapshot) scheduleSave();
  }, 3000);
}

function persist() {
  localChanged = true;
  pendingSnapshot = JSON.stringify(store);
  scheduleSave();
}

const ctx = { canvas, ui, audio, store, persist, state, snapshot: null };

// ---------------- 场景管理 ----------------
let active = null;
let activeName = '';
let detailScene = null;
let detailPromise = null;
let detailEntering = false;
const feed = createFeed(ctx);

function loadDetail() {
  if (detailScene) return Promise.resolve(detailScene);
  if (!detailPromise) {
    detailPromise = import('./scenes/detail.js')
      .then((mod) => {
        detailScene = mod.createDetail(ctx);
        if (state.scene === 'detail') showScene('detail');
        return detailScene;
      })
      .catch((err) => {
        detailPromise = null;
        console.warn('[jsls] detail load failed', err);
        return null;
      });
  }
  return detailPromise;
}

function showScene(name) {
  if (activeName === name && active) return;
  if (active && active.unmount) active.unmount();
  if (name === 'feed') {
    active = feed;
    activeName = 'feed';
    if (active.mount) active.mount();
  } else if (detailScene) {
    active = detailScene;
    activeName = 'detail';
    if (active.mount) active.mount();
  } else {
    active = null;
    activeName = '';
    loadDetail();
  }
}

function layoutAll() {
  ui.applySnapshot(ctx.snapshot);
  if (active && active.layout) active.layout();
}

function resize() {
  const W = Math.max(1, window.innerWidth || 390);
  const H = Math.max(1, window.innerHeight || 844);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.resize(W, H, dpr);
  layoutAll();
}

// ---------------- 指针 ----------------
function eventPos(event) {
  const r = canvas.getBoundingClientRect();
  if (r.width > 0 && r.height > 0 && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
    return { x: ((event.clientX - r.left) / r.width) * ui.W, y: ((event.clientY - r.top) / r.height) * ui.H };
  }
  return null;
}

canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  const p = eventPos(event);
  if (!p) return;
  if (activeName === 'feed') {
    active.pointerDown(p.x, p.y);
  } else if (active && active.pointerDown) {
    active.pointerDown(event);
  }
}, { passive: false });

canvas.addEventListener('pointerup', (event) => {
  const p = eventPos(event);
  if (activeName === 'feed') {
    const action = active.pointerUp(p ? p.x : 0, p ? p.y : 0);
    if (action === 'enter-detail' && !detailEntering) {
      detailEntering = true;
      Promise.resolve()
        .then(() => (typeof dy.enterDetail === 'function' ? dy.enterDetail() : null))
        .catch(() => {})
        .finally(() => { detailEntering = false; });
    }
  } else if (active && active.pointerUp) {
    active.pointerUp(event);
  }
}, { passive: false });

canvas.addEventListener('pointercancel', () => {
  if (activeName === 'feed') active.pointerCancel && active.pointerCancel();
  else if (active && active.pointerCancel) active.pointerCancel();
}, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault && e.preventDefault());

// ---------------- 主循环 ----------------
let rafId = null;
let lastTime = performance.now();
let firstFrame = false;
let readySent = false;
let disposed = false;

function frame(now) {
  if (disposed) return;
  rafId = requestAnimationFrame(frame);
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (!(dt > 0)) dt = 0;
  if (dt > 0.1) dt = 0.1;
  state.dt = dt;
  state.time += dt;
  if (active) {
    if (active.update) active.update(dt, state.time);
    if (active.render) active.render(state.time, dt);
    if (!firstFrame) {
      firstFrame = true;
      if (!readySent) {
        readySent = true;
        try { ready(); } catch (e) { /* ignore */ }
        setTimeout(() => { loadDetail(); }, 300);
      }
    }
  }
}

function boot() {
  resize();
  try {
    if (typeof dy.watchSafeArea === 'function') {
      ctx.safeSub = dy.watchSafeArea((next) => {
        ctx.snapshot = next;
        layoutAll();
      });
    }
  } catch (e) { /* ignore */ }
  if (!ctx.snapshot) {
    ctx.snapshot = {
      safeArea: { left: 10, top: Math.max(20, ui.H * 0.06), right: ui.W - 10, bottom: ui.H - Math.max(28, ui.H * 0.08) },
      avoidAreas: [],
    };
    layoutAll();
  }
  try {
    dy.onLifecycleChange((s) => {
      state.visible = s.visible !== false;
      const next = s.scene === 'detail' ? 'detail' : 'feed';
      const changed = next !== state.scene;
      state.scene = next;
      if (!state.visible) {
        audio.setPaused(true);
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        if (active && active.onHide) active.onHide();
        return;
      }
      audio.setPaused(false);
      if (changed || activeName !== next) {
        layoutAll();
        showScene(next);
      } else if (active && active.onShow) active.onShow();
      lastTime = performance.now();
      if (rafId === null) rafId = requestAnimationFrame(frame);
    });
  } catch (e) { /* ignore */ }
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', () => {
    disposed = true;
    audio.setPaused(true);
    if (active && active.onHide) active.onHide();
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
  });
  window.addEventListener('pageshow', () => {
    if (!disposed) return;
    disposed = false;
    audio.setPaused(false);
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  });
  showScene('feed');
  lastTime = performance.now();
  rafId = requestAnimationFrame(frame);
  loadCloud();
}

boot();
