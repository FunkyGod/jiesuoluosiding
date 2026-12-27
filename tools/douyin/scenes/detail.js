// 抖音小站版详情页：完整《结束螺丝钉》玩法（Canvas 2D 单画布）
import { createEngine } from '../game/engine.js';
import { LEVELS_DATA } from '../game/levels.js';
import { ASSETS } from '../game/assets-data.js';

export function createDetail(ctx) {
  const { canvas, ui, audio, store, persist } = ctx;
  let engine = null;
  let loaded = false;
  let loading = false;
  let mounted = false;
  let layout = { ox: 0, oy: 0, cssW: 360, cssH: 640, scale: 1, dpr: 2 };

  function applyAudioSettings() {
    audio.setSound(store.settings.sound !== false);
    audio.setMusic(store.settings.music !== false);
  }
  function ensureEngine() {
    if (engine) return engine;
    engine = createEngine({
      canvas, ctx: ui.ctx, levels: LEVELS_DATA, assets: ASSETS, store, persist, audio,
      onSaveChange: applyAudioSettings,
    });
    return engine;
  }
  function computeLayout() {
    const safe = ui.safe;
    // 对称避开平台右侧互动列等 avoidAreas，保证棋盘/道具/盒位不被遮挡
    const band = ui.symmetricBand(safe.top, safe.bottom, 8);
    const availW = Math.max(120, band.width);
    const availH = Math.max(200, safe.bottom - safe.top);
    const scale = Math.min(availW / 360, availH / 640);
    const cssW = 360 * scale, cssH = 640 * scale;
    const ox = band.left + (availW - cssW) / 2;
    const oy = safe.top + (availH - cssH) / 2;
    layout = { ox, oy, cssW, cssH, scale, dpr: ui.dpr };
    if (engine) engine.setLayout(layout);
  }
  function mount() {
    if (mounted) return;
    mounted = true;
    ensureEngine();
    computeLayout();
    applyAudioSettings();
    if (!loading && !loaded) {
      loading = true;
      engine.loadAssets(function () { loaded = true; loading = false; });
    }
  }
  function unmount() {
    mounted = false;
    if (engine) engine.pauseForHide();
  }
  function layoutFn() { computeLayout(); }
  function eventPos(ev) {
    const r = canvas.getBoundingClientRect();
    const x = r.width > 0 ? ((ev.clientX - r.left) / r.width) * ui.W : 0;
    const y = r.height > 0 ? ((ev.clientY - r.top) / r.height) * ui.H : 0;
    return {
      x: (x - layout.ox) / layout.cssW * 360,
      y: (y - layout.oy) / layout.cssH * 640,
    };
  }
  function pointerDown(ev) {
    if (!engine) return;
    engine.pointerDown(eventPos(ev));
  }
  function pointerUp(ev) {
    if (!engine) return;
    engine.pointerUp(eventPos(ev));
  }
  function pointerCancel() {
    if (engine) engine.pointerCancel();
  }
  function update(dt) {
    if (engine && loaded) engine.update(dt);
  }
  function render() {
    const c = ui.ctx;
    c.save();
    c.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
    c.fillStyle = '#9FD2F5';
    c.fillRect(0, 0, ui.W, ui.H);
    const bg = loaded && engine ? engine.getBgImage() : null;
    if (bg) {
      ui.drawCover(bg, 0, 0, ui.W, ui.H);
      c.fillStyle = 'rgba(10,30,60,0.22)';
      c.fillRect(0, 0, ui.W, ui.H);
    }
    c.restore();
    if (loaded && engine) {
      engine.render();
    } else {
      ui.text('结束螺丝钉', ui.W / 2, ui.H * 0.42, { size: 34, weight: 900, color: '#FFE24A', stroke: '#1B4E96', strokeW: 8 });
      ui.text('正在准备糖果色组件…', ui.W / 2, ui.H * 0.42 + 48, { size: 14, weight: 700, color: '#1B4E96' });
    }
  }
  function onHide() { if (engine) engine.pauseForHide(); }
  function onShow() { if (mounted) applyAudioSettings(); }

  return { mount, unmount, layout: layoutFn, pointerDown, pointerUp, pointerCancel, update, render, onHide, onShow };
}
