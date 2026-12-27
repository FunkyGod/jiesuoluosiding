// 构建抖音小站适配工程：node tools/build-douyin.mjs
// 产物：publish/douyin/（含 game/engine.js、levels.js、assets-data.js、素材与离线音频）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TPL = path.join(ROOT, 'tools', 'douyin');
const OUT = path.join(ROOT, 'publish', 'douyin');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    const f = path.join(from, name), t = path.join(to, name);
    if (fs.statSync(f).isDirectory()) copyDir(f, t);
    else fs.copyFileSync(f, t);
  }
}

// 1) 模板文件
for (const rel of ['main.js', 'ui.js', 'index.html', 'openplay.json', 'douyin-interact-bridge-sdk.js']) {
  fs.copyFileSync(path.join(TPL, rel), path.join(OUT, rel));
}
copyDir(path.join(TPL, 'scenes'), path.join(OUT, 'scenes'));
copyDir(path.join(TPL, 'game'), path.join(OUT, 'game'));

// 2) 素材（PNG/JPG，无 webp）+ 离线音频
execFileSync('python', [path.join(ROOT, 'tools', 'convert-douyin-assets.py')], { stdio: 'inherit' });
const assetMap = JSON.parse(fs.readFileSync(path.join(ROOT, 'publish', 'douyin-assets-map.json'), 'utf8'));
fs.writeFileSync(path.join(OUT, 'game', 'assets-data.js'), 'export const ASSETS = ' + JSON.stringify(assetMap) + ';\n');
copyDir(path.join(ROOT, 'publish', 'common', 'douyin-audio'), path.join(OUT, 'assets', 'audio'));

// 3) 关卡数据模块
const levelsJson = fs.readFileSync(path.join(ROOT, 'src', 'levels.json'), 'utf8');
fs.writeFileSync(path.join(OUT, 'game', 'levels.js'), 'export const LEVELS_DATA = ' + levelsJson + ';\n');

// 4) 由原 src/game.js 迁移生成 game/engine.js（保留全部玩法/渲染逻辑，仅替换宿主接口）
let src = fs.readFileSync(path.join(ROOT, 'src', 'game.js'), 'utf8').replace(/\r\n/g, '\n');

function mustReplace(from, to) {
  if (!src.includes(from)) throw new Error('transform anchor not found: ' + from.slice(0, 60));
  src = src.replace(from, to);
}

// 4.1 IIFE -> 工厂函数
mustReplace("(function () {\n  'use strict';", "export function createEngine(env) {\n  'use strict';");
mustReplace("  var DATA = window.LEVELS_DATA || { levels: [], shapes: {} };", "  var DATA = env.levels || { levels: [], shapes: {} };");
mustReplace("  var ASSETS = window.ASSETS || {};", "  var ASSETS = env.assets || {};");

// 4.2 存档：使用宿主传入的共享 store 与云存档回调
{
  const a = src.indexOf('  function loadSave() {');
  const b = src.indexOf('  // ---------- 音效 ----------');
  if (a < 0 || b < 0 || b < a) throw new Error('save block not found');
  src = src.slice(0, a) + `  function loadSave() { save = env.store; }
  function persist() {
    if (env.onSaveChange) { try { env.onSaveChange(); } catch (e) {} }
    if (env.persist) { try { env.persist(); } catch (e) {} }
  }

` + src.slice(b);
}

// 4.3 音效：替换为预渲染 MP3 播放
{
  const a = src.indexOf('  // ---------- 音效 ----------');
  const b = src.indexOf('  // ---------- 关卡数据缓存 ----------');
  if (a < 0 || b < 0 || b < a) throw new Error('audio block not found');
  src = src.slice(0, a) + `  // ---------- 音效（离线预渲染 MP3） ----------
  function audioUnlock() {
    if (!save || !env.audio) return;
    env.audio.setSound(save.settings.sound !== false);
    env.audio.setMusic(save.settings.music !== false);
    env.audio.unlock();
  }
  function audioSync() {
    if (!save || !env.audio) return;
    env.audio.setSound(save.settings.sound !== false);
    env.audio.setMusic(save.settings.music !== false);
  }
  function ensureMusic() { audioSync(); }
  function buzz() {}
  var SFX = {
    tap: function () { if (env.audio) env.audio.play('tap'); },
    ding: function (n) { if (env.audio) env.audio.play('ding' + clamp(n || 0, 0, 2)); },
    clear: function (combo) { if (env.audio) env.audio.play('clear' + clamp(combo || 1, 1, 6)); },
    temp: function () { if (env.audio) env.audio.play('temp'); },
    drop: function () { if (env.audio) env.audio.play('drop'); },
    fail: function () { if (env.audio) env.audio.play('fail'); },
    win: function (stars) { if (env.audio) env.audio.play(stars >= 3 ? 'win3' : 'win1'); },
    buy: function () { if (env.audio) env.audio.play('buy'); }
  };

` + src.slice(b);
}

// 4.4 输入与布局：替换 DOM 尺寸/事件为宿主 Canvas 布局
{
  const a = src.indexOf('  // ---------- 输入 ----------');
  const b = src.indexOf('  function handleTap(x, y) {');
  if (a < 0 || b < 0 || b < a) throw new Error('input block not found');
  src = src.slice(0, a) + `  // ---------- 输入 ----------
  var canvas = env.canvas, ctx = env.ctx;
  var layout = { ox: 0, oy: 0, cssW: 360, cssH: 640, scale: 1, dpr: 2 };
  function setLayout(l) { layout = l; }
  function pointerDown(p) {
    audioUnlock();
    pointerStart = { x: p.x, y: p.y, t: Date.now(), consumed: false };
    pointerDownPos = { x: p.x, y: p.y };
    if (screen === 'play' || screen === 'title' || overlay) {
      pointerStart.consumed = true;
      handleTap(p.x, p.y);
    }
  }
  function pointerUp(p) {
    var ps = pointerStart;
    if (!ps) return;
    var dt = Date.now() - ps.t;
    var dist = Math.hypot(p.x - ps.x, p.y - ps.y);
    pointerStart = null; pointerDownPos = null;
    if (ps.consumed) return;
    if (screen === 'map' && !overlay && Math.abs(p.x - ps.x) > 40 && Math.abs(p.y - ps.y) < 44 && Math.abs(p.x - ps.x) > Math.abs(p.y - ps.y)) {
      var dir = p.x < ps.x ? 1 : -1;
      var np = clamp(chapterPage + dir, 1, 5);
      if (np !== chapterPage) { chapterPage = np; save.mapChapter = np; persist(); }
      return;
    }
    if (dt > 450 || dist > 14) return;
    handleTap(p.x, p.y);
  }
  function pointerCancel() { pointerStart = null; pointerDownPos = null; }
` + src.slice(b);
}

// 4.5 draw() 使用宿主布局变换
mustReplace("    ctx.setTransform(2, 0, 0, 2, 0, 0);\n    ctx.clearRect(0, 0, W, H);",
  "    ctx.setTransform(layout.dpr * layout.scale, 0, 0, layout.dpr * layout.scale, layout.ox * layout.dpr, layout.oy * layout.dpr);\n    ctx.clearRect(0, 0, W, H);");

// 4.6 移除 shadowBlur 与 ctx.clip（抖音 Canvas 2D 预算）
{
  src = src.replace("s.shadowColor = 'rgba(41,74,111,0.30)'; s.shadowBlur = 9; s.shadowOffsetY = 2;", "/* shadow removed */");
  src = src.replace("s.shadowColor = 'rgba(41,74,111,0.16)'; s.shadowBlur = 4; s.shadowOffsetY = 1;", "/* shadow removed */");
  src = src.replace("ctx.shadowColor = 'rgba(30,70,110,0.28)';\n    ctx.shadowBlur = 8; ctx.shadowOffsetY = 5;", "/* shadow removed */");
  // drawCompShapeLocal 高光条（裁剪）替换为无裁剪简化高光
  const a = src.indexOf('    // 4) 高光条（裁剪在轮廓内）');
  const b = src.indexOf('    // 5) 白色粗描边');
  if (a < 0 || b < 0 || b < a) throw new Error('comp local highlight block not found');
  src = src.slice(0, a) + `    // 4) 高光（无裁剪简化）
    s.save();
    s.globalAlpha = 0.18; s.fillStyle = '#FFFFFF';
    s.fillRect(-w * 0.30, -h * 0.40, w * 0.14, h * 0.80);
    if (gray) { s.globalAlpha = 0.62; s.fillStyle = '#C3D2DE'; s.fillRect(-w / 2, -h / 2, w, h); }
    s.restore();
` + src.slice(b);
  // drawCompShape 内部高光条（裁剪）替换
  const c = src.indexOf('    // 内部斜向高光条');
  const d = src.indexOf('    // 白色粗描边', c);
  if (c < 0 || d < 0 || d < c) throw new Error('comp shape highlight block not found');
  src = src.slice(0, c) + `    // 内部高光（无裁剪简化）
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(c.x - c.w * 0.30, c.y - c.h * 0.42, c.w * 0.14, c.h * 0.84);
    ctx.restore();
` + src.slice(d);
}

// 4.7 移除 loop/init 与调试钩子，导出宿主 API
{
  const a = src.indexOf('  function loop(ts) {');
  if (a < 0) throw new Error('loop block not found');
  src = src.slice(0, a) + `  function update(dt) {
    timeNow += dt;
    lastDt = dt;
    if (overlay === 'win' && winT0 === 0) winT0 = timeNow;
    if (overlay !== 'win') winT0 = 0;
  }
  function render() { draw(); }
  function pauseForHide() { if (screen === 'play' && overlay === null) paused = true; }
  function loadAssetsPublic(done) { loadAssets(function () { if (done) done(); }); }
  function getBgImage() { return pickImg(['bg_light_v3', 'bg_light', 'bg_autumn', 'bg']); }
  function openLevel(id) { screen = 'play'; overlay = null; paused = false; newGame(id); }
  function getState() { return { screen: screen, overlay: overlay, paused: paused, game: game, save: save }; }
  loadSave();
  return {
    update: update,
    render: render,
    setLayout: setLayout,
    pointerDown: pointerDown,
    pointerUp: pointerUp,
    pointerCancel: pointerCancel,
    pauseForHide: pauseForHide,
    loadAssets: loadAssetsPublic,
    getBgImage: getBgImage,
    openLevel: openLevel,
    newGame: newGame,
    getState: getState,
    getLevel: getLevel,
    tryPick: tryPickScrew,
    isTopmost: screwTopmost
  };
}
`;
}

// 基础自检：不能残留浏览器专属 API
const forbidden = ['window.LEVELS_DATA', 'window.ASSETS', 'localStorage', 'AudioContext', 'document.body', 'document.getElementById', '__JSL', 'shadowBlur', '.clip()'];
const found = forbidden.filter((k) => src.includes(k));
if (found.length) console.warn('[douyin] engine residual tokens:', found.join(', '));
fs.writeFileSync(path.join(OUT, 'game', 'engine.js'), src);

let files = 0, bytes = 0;
const walk = (d) => {
  for (const name of fs.readdirSync(d)) {
    const f = path.join(d, name);
    if (fs.statSync(f).isDirectory()) walk(f);
    else { files++; bytes += fs.statSync(f).size; }
  }
};
walk(OUT);
console.log(`[douyin] ${files} files, ${(bytes / 1024).toFixed(1)} KB -> ${OUT}`);
