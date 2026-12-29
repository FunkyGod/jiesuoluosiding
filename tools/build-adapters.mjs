// 构建《结束螺丝钉》多平台适配产物（不修改主版本 dist/index.html 与 src/）
// 用法：node tools/build-adapters.mjs
// 产物：publish/{taptap-platform,taptap-play,xiaohongshu} 与对应 zip
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'publish');
const MAT = path.join(PUB, 'materials');

function write(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, data);
}
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    const f = path.join(from, name), t = path.join(to, name);
    if (fs.statSync(f).isDirectory()) copyDir(f, t);
    else fs.copyFileSync(f, t);
  }
}

// ---------- 素材收集（与 build.py 等价） ----------
function pickAssetsDir() {
  for (const name of ['assets_v3', 'assets_v2', 'assets']) {
    const p = path.join(ROOT, name);
    if (fs.existsSync(p) && fs.readdirSync(p).length) return p;
  }
  return path.join(ROOT, 'assets');
}
function collectAssets(dirPath) {
  const out = {};
  if (!fs.existsSync(dirPath)) return out;
  const skip = new Set(['preview_sheet.png', 'preview_sheet.webp', 'preview.png', 'icon_192.png', 'icon_512.png']);
  for (const name of fs.readdirSync(dirPath).sort()) {
    const low = name.toLowerCase();
    if (!/\.(png|webp|jpe?g)$/.test(low)) continue;
    if (skip.has(low) || low.startsWith('_preview') || low.startsWith('manifest')) continue;
    const key = name.slice(0, name.lastIndexOf('.'));
    out[key] = { file: path.join(dirPath, name), ext: low.endsWith('.png') ? 'png' : low.endsWith('.webp') ? 'webp' : 'jpg' };
  }
  return out;
}
function allAssets() {
  const assets = collectAssets(pickAssetsDir());
  for (const vdir of ['assets_v4', 'assets_v5']) {
    const d = path.join(ROOT, vdir);
    if (fs.existsSync(d)) Object.assign(assets, collectAssets(d));
  }
  return assets;
}
const assets = allAssets();
const levelsJson = fs.readFileSync(path.join(ROOT, 'src', 'levels.json'), 'utf8');
const gameJs = fs.readFileSync(path.join(ROOT, 'src', 'game.js'), 'utf8');

// ---------- 极简 ZIP ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function makeZip(entries) {
  const chunks = [], central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const content = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const compressed = zlib.deflateRawSync(content, { level: 9 });
    const crc = crc32(content);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8); local.writeUInt16LE(0, 10); local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(content.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    chunks.push(local, nameBuf, compressed);
    central.push({ nameBuf, crc, csize: compressed.length, usize: content.length, offset });
    offset += 30 + nameBuf.length + compressed.length;
  }
  const centralChunks = [];
  let centralSize = 0;
  for (const e of central) {
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x031e, 4); c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10); c.writeUInt16LE(0, 12); c.writeUInt16LE(0, 14);
    c.writeUInt32LE(e.crc, 16); c.writeUInt32LE(e.csize, 20); c.writeUInt32LE(e.usize, 24);
    c.writeUInt16LE(e.nameBuf.length, 28); c.writeUInt16LE(0, 30); c.writeUInt16LE(0, 32);
    c.writeUInt16LE(0, 34); c.writeUInt16LE(0, 36); c.writeUInt32LE(0, 38); c.writeUInt32LE(e.offset, 42);
    centralChunks.push(c, e.nameBuf); centralSize += 46 + e.nameBuf.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0, 4); end.writeUInt16LE(0, 6);
  end.writeUInt16LE(central.length, 8); end.writeUInt16LE(central.length, 10);
  end.writeUInt32LE(centralSize, 12); end.writeUInt32LE(offset, 16); end.writeUInt16LE(0, 20);
  return Buffer.concat([...chunks, ...centralChunks, end]);
}
function zipDir(dir, prefix = '') {
  const entries = [];
  const walk = (d, rel) => {
    for (const name of fs.readdirSync(d).sort()) {
      const f = path.join(d, name);
      const r = rel ? `${rel}/${name}` : name;
      if (fs.statSync(f).isDirectory()) walk(f, r);
      else entries.push({ name: `${prefix}${r}`, data: fs.readFileSync(f) });
    }
  };
  walk(dir, '');
  return makeZip(entries);
}

// TapTap 开发者平台 H5 可选激励视频（仅此包启用；无 SDK/失败/取消均不阻断主线）
const TAPTAP_AD_HTML = `<div id="tt-ad-root" aria-live="polite">
  <button id="tt-ad-btn" type="button">看视频 · 今日领 30 金币</button>
</div>
<div id="tt-ad-toast" role="status"></div>`;

const TAPTAP_AD_SCRIPT = `/* TapTap 开发者平台 H5 可选激励视频（App 1220569 / 广告位 1065044） */
(function () {
  'use strict';
  var AD_CONFIG = Object.freeze({ appId: '1220569', spaceId: '1065044', orientation: 0 });
  var REWARD_COINS = 30;
  var REWARD_KEY = 'jsls_taptap_ad_reward_date';
  var SAVE_KEY = 'jsls_save_v2';
  var rewarded = null;
  var closeHandlerInstalled = false;
  var pending = null;
  var showing = false;
  var busy = false;
  var toastTimer = 0;

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function claimedToday() {
    try { return localStorage.getItem(REWARD_KEY) === todayKey(); } catch (e) { return false; }
  }
  function hasTapSdk() {
    try { return !!(window.tap && typeof window.tap.createRewardedVideoAd === 'function'); } catch (e) { return false; }
  }
  function ensureAd() {
    if (rewarded) return rewarded;
    if (!hasTapSdk()) return null;
    rewarded = window.tap.createRewardedVideoAd({ adUnitId: AD_CONFIG.spaceId, orientation: 'portrait' });
    return rewarded;
  }
  function settle(result) {
    var current = pending;
    pending = null;
    if (current) current.resolve(Boolean(result && result.isEnded));
  }
  function failPending(error) {
    var current = pending;
    pending = null;
    if (current) current.reject(error);
  }
  function installHandlers(ad) {
    if (closeHandlerInstalled) return;
    closeHandlerInstalled = true;
    if (typeof ad.onClose === 'function') ad.onClose(function (result) { settle(result); });
    if (typeof ad.onError === 'function') ad.onError(function (err) { failPending(err); });
  }
  function showRewarded() {
    return Promise.resolve().then(function () {
      if (showing) throw new Error('rewarded ad is already showing');
      var ad = ensureAd();
      if (!ad) throw new Error('tap rewarded video SDK unavailable');
      showing = true;
      return Promise.resolve().then(function () { return ad.load(); }).then(function () {
        installHandlers(ad);
        return new Promise(function (resolve, reject) {
          pending = { resolve: resolve, reject: reject };
          Promise.resolve().then(function () { return ad.show(); }).catch(function (error) {
            if (pending && pending.reject === reject) pending = null;
            reject(error);
          });
        });
      }).then(function (ended) {
        showing = false;
        return ended;
      }, function (error) {
        showing = false;
        throw error;
      });
    });
  }
  function showToast(text) {
    var el = document.getElementById('tt-ad-toast');
    if (!el) return;
    el.textContent = text;
    el.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.style.display = 'none'; }, 2200);
  }
  function grantReward() {
    var jsl = window.__JSL;
    if (!jsl || !jsl.save) return false;
    jsl.save.coins = (jsl.save.coins | 0) + REWARD_COINS;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(jsl.save));
      localStorage.setItem(REWARD_KEY, todayKey());
    } catch (e) {}
    return true;
  }
  function refreshButton() {
    var root = document.getElementById('tt-ad-root');
    var btn = document.getElementById('tt-ad-btn');
    if (!root || !btn) return;
    var jsl = window.__JSL;
    var onTitle = !!(jsl && jsl.screen === 'title' && !jsl.overlay && !jsl.paused);
    var sdk = hasTapSdk();
    if (!onTitle || !sdk) {
      root.style.display = 'none';
      root.setAttribute('data-ad-state', sdk ? 'hidden' : 'no-sdk');
      return;
    }
    root.style.display = 'block';
    var claimed = claimedToday();
    btn.disabled = busy;
    btn.textContent = busy ? '广告加载中…' : (claimed ? '今日奖励已领取 · 明天再来' : '看视频 · 今日领 ' + REWARD_COINS + ' 金币');
    root.setAttribute('data-ad-state', busy ? 'loading' : (claimed ? 'claimed' : (pending ? 'showing' : 'ready')));
  }
  function onAdClick() {
    if (busy) return;
    if (claimedToday()) { showToast('今日奖励已领取，明天再来吧'); return; }
    if (!hasTapSdk()) { showToast('当前环境暂不支持视频广告，不影响正常游玩'); return; }
    busy = true;
    refreshButton();
    showRewarded().then(function (ended) {
      if (ended) {
        if (grantReward()) showToast('完整观看，奖励已发放：+ ' + REWARD_COINS + ' 金币');
        else showToast('奖励发放失败，请稍后再试');
      } else {
        showToast('未完整观看，未发放奖励');
      }
    }).catch(function () {
      showToast('广告暂时不可用，不影响正常游玩');
    }).then(function () {
      busy = false;
      refreshButton();
    });
  }
  function initAdUi() {
    var btn = document.getElementById('tt-ad-btn');
    if (btn) btn.addEventListener('click', onAdClick);
    setInterval(refreshButton, 250);
    refreshButton();
  }
  window.__JSL_TAPTAP_AD__ = {
    config: AD_CONFIG,
    rewardCoins: REWARD_COINS,
    hasSdk: hasTapSdk,
    claimedToday: claimedToday,
    showRewarded: showRewarded,
    click: onAdClick
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAdUi);
  else initAdUi();
})();`;

// 注入样式（仅 TapTap 开发者平台 H5 包）
{
  const css = `
/* TapTap H5 可选激励视频入口 */
#tt-ad-root { position: fixed; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom, 0px) + 16px); z-index: 30; display: none; text-align: center; pointer-events: none; padding: 0 16px; }
#tt-ad-btn { pointer-events: auto; border: 0; border-radius: 999px; padding: 11px 22px; font: 800 14px/1.2 "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif; color: #fff; background: linear-gradient(180deg, #FFB84D, #F28A1B); box-shadow: 0 4px 0 #C86A08, 0 8px 18px rgba(20,50,90,0.25); touch-action: manipulation; cursor: pointer; }
#tt-ad-btn[disabled], #tt-ad-root[data-ad-state="claimed"] #tt-ad-btn { background: #B8CBE0; box-shadow: 0 4px 0 #96AEC8; cursor: default; }
#tt-ad-toast { position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 78px); transform: translateX(-50%); z-index: 31; display: none; max-width: 86vw; padding: 9px 16px; border-radius: 999px; background: rgba(20,40,70,0.88); color: #fff; font: 700 13px/1.35 "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif; text-align: center; pointer-events: none; }
`;
  // 利用 TAPTAP_AD_STYLE 在构建 TapTap 包时插入 head
  globalThis.__TAPTAP_AD_STYLE__ = css;
}

// ============================================================
// 1) TapTap 开发者平台 H5 包：根目录唯一文件夹 jiesuoluosiding/index.html
// ============================================================
{
  const dir = path.join(PUB, 'taptap-platform');
  fs.mkdirSync(dir, { recursive: true });
  let html = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
  // 仅 TapTap 开发者平台 H5 包：注入玩家主动点击的可选激励视频入口（官方 H5 RewardedVideoAd 接口）
  html = html.replace('v5.0.1 · 离线单文件 · 无广告无内购', 'v5.0.1 · 可选激励视频 · 无内购');
  html = html.replace('</head>', '<style>' + globalThis.__TAPTAP_AD_STYLE__ + '</style>\n</head>');
  html = html.replace('</body>', TAPTAP_AD_HTML + '\n</body>');
  html = html.replace('</body>', '<script>\n' + TAPTAP_AD_SCRIPT + '\n</script>\n</body>');
  const zip = makeZip([{ name: 'jiesuoluosiding/index.html', data: html }]);
  const out = path.join(dir, 'jiesuoluosiding-h5.zip');
  write(out, zip);
  const htmlOut = path.join(dir, 'index.html');
  write(htmlOut, html);
  console.log('[taptap-platform] zip', zip.length, 'B ->', out);
}

// ============================================================
// 2) TapTap Play 社区版
// ============================================================
const TAP_BRIDGE = `/*
 * TapTap Play host bridge for 《结束螺丝钉》
 * classic script; postMessage only (__h host -> __g game); feedStore localStorage shim;
 * safe area CSS vars --tap-t/b/r/l; ready + state heartbeat.
 */
(function () {
  'use strict';
  var IN_FEED = window.parent !== window;
  var host = { inFeed: IN_FEED, mode: 'human', running: !IN_FEED, muted: false, safe: { top: 0, bottom: 0, right: 0, left: 0 }, ready: false };
  window.__TAP_PLAY__ = host;
  function send(type, payload) {
    if (!IN_FEED) return;
    try {
      var msg = { __g: 1, type: type };
      if (payload) for (var k in payload) if (Object.prototype.hasOwnProperty.call(payload, k)) msg[k] = payload[k];
      parent.postMessage(msg, '*');
    } catch (e) { /* ignore */ }
  }
  var feedStore = {};
  if (IN_FEED) {
    try { feedStore = (JSON.parse(window.name || '{}').feedStore) || {}; } catch (e) { feedStore = {}; }
    var shim = {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(feedStore, key) ? feedStore[key] : null; },
      setItem: function (key, val) { feedStore[key] = String(val); send('store', { data: feedStore }); },
      removeItem: function (key) { delete feedStore[key]; send('store', { data: feedStore }); },
      clear: function () { feedStore = {}; send('store', { data: feedStore }); },
      key: function (i) { var keys = Object.keys(feedStore); return i >= 0 && i < keys.length ? keys[i] : null; }
    };
    try { Object.defineProperty(window, 'localStorage', { configurable: true, get: function () { return shim; } }); }
    catch (e) { try { window.localStorage = shim; } catch (e2) { /* ignore */ } }
  }
  function applySafe(s) {
    s = s || {};
    host.safe = { top: Number(s.top) || 0, bottom: Number(s.bottom) || 0, right: Number(s.right) || 0, left: Number(s.left) || 0 };
    var st = document.documentElement.style;
    st.setProperty('--tap-t', host.safe.top + 'px');
    st.setProperty('--tap-b', host.safe.bottom + 'px');
    st.setProperty('--tap-r', host.safe.right + 'px');
    st.setProperty('--tap-l', host.safe.left + 'px');
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
  }
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.__h !== 1 || (IN_FEED && e.source !== window.parent)) return;
    if (m.type === 'init') { if (m.safe) applySafe(m.safe); host.mode = m.mode || 'human'; host.muted = !!m.muted; }
    else if (m.type === 'run') host.running = !!m.on;
    else if (m.type === 'mode') host.mode = m.mode || 'human';
    else if (m.type === 'safe') applySafe(m.safe || {});
    else if (m.type === 'mute') host.muted = !!m.muted;
  });
  var readyTries = 0;
  function markReady() {
    if (host.ready) return;
    if (!window.__JSL && readyTries++ < 120) { setTimeout(markReady, 80); return; }
    host.ready = true;
    send('ready', { state: 'start' });
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(markReady, 0);
  else window.addEventListener('DOMContentLoaded', markReady);
  setInterval(function () {
    if (!IN_FEED || !host.ready || !host.running) return;
    send('state', { state: 'playing' });
  }, 1000);
})();
`;

const LOCALE_META = {
  'zh-CN': { title: '结束螺丝钉', desc: '点螺丝、同色入盒、拆光图案就掉落！60 关全开放的糖果色解压拆螺丝游戏，离线可玩，无广告无内购。', howto: ['点一下拧下彩色十字螺丝，同色飞进收集盒', '收集盒满 3 颗自动清空，图案螺丝全拧光就掉落', '5 个暂存槽，顺序比手速更重要', '60 关全开放，离线单机无广告'], hint: '点一下拧螺丝 · 同色满3清空', tags: ['益智', '解压', '休闲', '拆螺丝'] },
  'zh-TW': { title: '結束螺絲釘', desc: '點螺絲、同色入盒、拆光圖案就掉落！60 關全開放的糖果色解壓拆螺絲遊戲，離線可玩，無廣告無內購。', howto: ['點一下擰下彩色十字螺絲，同色飛進收集盒', '收集盒滿 3 顆自動清空，圖案螺絲全擰光就掉落', '5 個暫存槽，順序比手速更重要', '60 關全開放，離線單機無廣告'], hint: '點一下擰下螺絲 · 同色入盒滿 3 清空 · 拆光圖案掉落', tags: ['益智', '解壓', '休閒', '拆螺絲'] },
  en: { title: 'Screw Out!', desc: 'Tap screws, match colors into boxes, clear every piece! 60 open levels of candy-colored screw-sorting puzzle, offline with no ads.', howto: ['Tap a colored cross screw to unscrew it', 'Three matching screws clear a box; clear a shape to drop it', 'Five temp slots: order matters more than speed', '60 levels open from the start, offline and ad-free'], hint: 'Tap to unscrew · Match 3 in a box · Clear the shape', tags: ['Puzzle', 'Relaxing', 'Casual', 'Screws'] },
  ja: { title: 'スクリューアウト！', desc: 'ネジをタップして同色の箱へ、形をすべて外すと落下！60 ステージ全部開放のキャンディカラーなネジ外しパズル。オフライン対応、広告なし。', howto: ['色付きの十字ネジをタップして外す', '同じ色が 3 本集まると箱が空に、形のネジを全部外すと落下', '一時置き場は 5 つ。順番がスピードより大事', '60 ステージすべて開放、オフラインで遊べる'], hint: 'タップでネジを外す · 同色 3 本で箱が空に · 形を外すと落下', tags: ['パズル', '癒し', 'カジュアル', 'ネジ外し'] },
  ko: { title: '스크루 아웃!', desc: '나사를 눌러 같은 색 상자에 담고, 모양을 다 풀면 떨어져요! 60개 스테이지 전부 개방된 캔디 컬러 나사 풀기 퍼즐, 오프라인·광고 없음.', howto: ['색깔 십자 나사를 눌러 풀기', '같은 색 3개가 모이면 상자가 비워지고, 모양 나사를 다 풀면 떨어짐', '임시 칸 5개, 속도보다 순서가 중요', '60개 스테이지 전부 개방, 오프라인 플레이'], hint: '눌러서 나사 풀기 · 같은 색 3개 상자 비우기 · 모양 떨어뜨리기', tags: ['퍼즐', '힐링', '캐주얼', '나사 풀기'] },
  es: { title: '¡Screw Out!', desc: '¡Toca los tornillos, agrupa por color y haz caer cada figura! 60 niveles abiertos de puzle de tornillos de colores, sin conexión y sin anuncios.', howto: ['Toca un tornillo de cruz para quitarlo', 'Tres tornillos del mismo color vacían la caja; quita todos para hacer caer la figura', '5 huecos temporales: el orden importa más que la velocidad', '60 niveles abiertos desde el inicio, sin conexión'], hint: 'Toca para quitar tornillos · 3 iguales vacían la caja', tags: ['Puzle', 'Relajante', 'Casual', 'Tornillos'] },
  fr: { title: 'Screw Out !', desc: 'Touchez les vis, regroupez par couleur et faites tomber chaque forme ! 60 niveaux ouverts de puzzle de vis colorées, hors ligne et sans pub.', howto: ['Touchez une vis cruciforme pour la dévisser', 'Trois vis de même couleur vident la boîte ; retirez toutes les vis pour faire tomber la forme', '5 emplacements temporaires : l’ordre compte plus que la vitesse', '60 niveaux ouverts dès le départ, hors ligne'], hint: 'Touchez pour dévisser · 3 vis identiques vident la boîte', tags: ['Puzzle', 'Détente', 'Casual', 'Vis'] },
  de: { title: 'Screw Out!', desc: 'Tippe Schrauben an, sortiere Farben in Kisten und lass jede Form fallen! 60 offene Level eines bunten Schrauben-Puzzles, offline und ohne Werbung.', howto: ['Tippe eine Kreuzschraube an, um sie zu lösen', 'Drei gleichfarbige Schrauben leeren eine Kiste; löse alle Schrauben einer Form, damit sie fällt', '5 Temporärplätze: Reihenfolge ist wichtiger als Tempo', '60 Level von Anfang an offen, offline spielbar'], hint: 'Tippen zum Lösen · 3 gleiche Farben leeren die Kiste', tags: ['Puzzle', 'Entspannung', 'Casual', 'Schrauben'] },
  'pt-BR': { title: 'Screw Out!', desc: 'Toque nos parafusos, junte as cores nas caixas e derrube cada forma! 60 fases abertas de quebra-cabeça de parafusos coloridos, offline e sem anúncios.', howto: ['Toque em um parafuso em cruz para soltá-lo', 'Três parafusos da mesma cor esvaziam a caixa; solte todos para derrubar a forma', '5 espaços temporários: a ordem importa mais que a velocidade', '60 fases abertas desde o início, offline'], hint: 'Toque para soltar · 3 iguais esvaziam a caixa', tags: ['Quebra-cabeça', 'Relaxante', 'Casual', 'Parafusos'] },
  ru: { title: 'Screw Out!', desc: 'Нажимайте на винты, собирайте цвета в коробки и сбрасывайте фигуры! 60 открытых уровней яркой головоломки с винтами, офлайн и без рекламы.', howto: ['Нажмите на крестовой винт, чтобы выкрутить его', 'Три винта одного цвета очищают коробку; выкрутите все, чтобы фигура упала', '5 временных ячеек: порядок важнее скорости', '60 уровней открыты сразу, играется офлайн'], hint: 'Нажмите, чтобы выкрутить · 3 в цвете очищают коробку', tags: ['Головоломка', 'Расслабление', 'Казуальная', 'Винты'] },
  id: { title: 'Screw Out!', desc: 'Ketuk sekrup, kumpulkan warna ke kotak, dan jatuhkan setiap bentuk! 60 level terbuka teka-teki sekrup warna-warni, offline tanpa iklan.', howto: ['Ketuk sekrup silang berwarna untuk melepasnya', 'Tiga sekrup sewarna mengosongkan kotak; lepas semua agar bentuk jatuh', '5 slot sementara: urutan lebih penting daripada kecepatan', '60 level terbuka sejak awal, bisa dimainkan offline'], hint: 'Ketuk untuk melepas · 3 sewarna mengosongkan kotak', tags: ['Teka-teki', 'Santai', 'Kasual', 'Sekrup'] },
  th: { title: 'Screw Out!', desc: 'แตะสกรู รวมสีลงกล่อง แล้วทำให้ชิ้นส่วนร่วง! ปริศนาขันสกรูหลากสี 60 ด่านเปิดหมด เล่นออฟไลน์ ไม่มีโฆษณา', howto: ['แตะสกรูหัวกากบาทสีต่าง ๆ เพื่อคลายออก', 'สกรูสีเดียวกัน 3 ตัวจะทำให้กล่องว่าง คลายครบแล้วชิ้นส่วนจะร่วง', 'ช่องพัก 5 ช่อง ลำดับสำคัญกว่าความเร็ว', '60 ด่านเปิดหมดตั้งแต่แรก เล่นออฟไลน์ได้'], hint: 'แตะเพื่อคลายสกรู · 3 ตัวสีเดียวกันทำให้กล่องว่าง', tags: ['ปริศนา', 'ผ่อนคลาย', 'สบาย ๆ', 'สกรู'] },
  vi: { title: 'Screw Out!', desc: 'Chạm ốc vít, gom màu vào hộp và làm rơi từng hình! 60 màn mở sẵn của trò ghép ốc vít nhiều màu, chơi ngoại tuyến không quảng cáo.', howto: ['Chạm ốc vít chữ thập màu để tháo ra', 'Ba ốc cùng màu làm trống hộp; tháo hết để hình rơi xuống', '5 ô tạm: thứ tự quan trọng hơn tốc độ', '60 màn mở sẵn từ đầu, chơi ngoại tuyến'], hint: 'Chạm để tháo ốc · 3 ốc cùng màu làm trống hộp', tags: ['Giải đố', 'Thư giãn', 'Giải trí', 'Ốc vít'] },
  ar: { title: 'Screw Out!', desc: 'اضغط على البراغي، اجمع الألوان في الصناديق، وأسقط كل شكل! 60 مرحلة مفتوحة من لغز البراغي الملونة، دون اتصال ودون إعلانات.', howto: ['اضغط على برغي صليبي ملوّن لفكّه', 'ثلاثة براغٍ من اللون نفسه تفرّغ الصندوق؛ فكّ الكل ليسقط الشكل', '5 خانات مؤقتة: الترتيب أهم من السرعة', '60 مرحلة مفتوحة من البداية، تُلعب دون اتصال'], hint: 'اضغط لفكّ البرغي · 3 من اللون نفسه تفرّغ الصندوق', tags: ['ألغاز', 'استرخاء', 'ترفيهي', 'براغي'] },
};

{
  const out = path.join(PUB, 'taptap-play');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  let html = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
  // 去掉 PWA manifest / 大图标 data URI，避免首屏体积与扩展限制
  html = html.replace(/\s*<link rel="icon"[^>]*>/, '\n<link rel="icon" href="data:,">');
  html = html.replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '');
  html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');
  // TapTap 安全区覆盖
  html = html.replace('</style>', `
/* TapTap Play 宿主安全区 */
:root { --tap-t: 0px; --tap-b: 0px; --tap-r: 0px; --tap-l: 0px; }
#safe {
  padding-top: calc(env(safe-area-inset-top, 0px) + var(--tap-t));
  padding-right: calc(env(safe-area-inset-right, 0px) + var(--tap-r));
  padding-bottom: calc(env(safe-area-inset-bottom, 0px) + var(--tap-b));
  padding-left: calc(env(safe-area-inset-left, 0px) + var(--tap-l));
}
</style>`);
  // 注入宿主桥（在数据与游戏脚本之前）
  html = html.replace('<body>', '<body>\n<script src="./tap-host-bridge.js"></script>');
  write(path.join(out, 'index.html'), html);
  write(path.join(out, 'tap-host-bridge.js'), TAP_BRIDGE);
  const game = {
    title: '结束螺丝钉',
    slug: 'jiesuoluosiding',
    desc: '点螺丝、同色入盒、拆光图案就掉落！60 关全开放的糖果色解压拆螺丝游戏。',
    category: 'puzzle',
    tags: ['益智', '解压', '休闲', '拆螺丝'],
    howto: LOCALE_META['zh-CN'].howto,
    hint: LOCALE_META['zh-CN'].hint,
    inputs: ['tap', 'mouse'],
    platforms: ['mobile', 'desktop'],
    orientation: 'portrait',
    cover: 'cover.webp',
    poster: '#9FD2F5',
    mark: '🔩',
    ai: false,
    devModel: 'undisclosed',
  };
  write(path.join(out, 'game.json'), JSON.stringify(game, null, 2) + '\n');
  for (const [lang, m] of Object.entries(LOCALE_META)) {
    const pack = { _meta: { title: m.title, desc: m.desc, howto: m.howto, hint: m.hint, tags: m.tags }, ui: {} };
    write(path.join(out, 'locales', `${lang}.json`), JSON.stringify(pack, null, 2) + '\n');
  }
  fs.copyFileSync(path.join(MAT, 'cover-600x800.webp'), path.join(out, 'cover.webp'));
  fs.copyFileSync(path.join(MAT, 'cover-600x800.jpg'), path.join(out, 'cover.jpg'));
  const sz = fs.readdirSync(out, { recursive: true }).reduce((n, f) => { const p = path.join(out, f); return n + (fs.statSync(p).isFile() ? fs.statSync(p).size : 0); }, 0);
  console.log('[taptap-play]', sz, 'B ->', out);
}

// ============================================================
// 3) 小红书小工具（经典脚本、无内联脚本、无外链、资源外置）
// ============================================================
{
  const out = path.join(PUB, 'xiaohongshu');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  // 资源文件外置
  const map = {};
  for (const [key, a] of Object.entries(assets)) {
    const name = `${key}.${a.ext}`;
    fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
    fs.copyFileSync(a.file, path.join(out, 'assets', name));
    map[key] = './assets/' + name;
  }
  write(path.join(out, 'js', 'assets-data.js'), 'window.ASSETS = ' + JSON.stringify(map) + ';\n');
  write(path.join(out, 'js', 'levels-data.js'), 'window.LEVELS_DATA = ' + levelsJson + ';\n');
  write(path.join(out, 'js', 'game.js'), gameJs + '\n');
  write(path.join(out, 'js', 'boot.js'), `(function () {
  'use strict';
  var t0 = Date.now();
  function hide() {
    var el = document.getElementById('bootSplash');
    if (!el) return;
    el.className = 'bs-hide';
    setTimeout(function () { if (el && el.parentNode) el.parentNode.removeChild(el); }, 320);
  }
  function check() {
    if (window.__JSL && window.__JSL.screen) { hide(); return; }
    if (Date.now() - t0 > 15000) { hide(); return; }
    setTimeout(check, 60);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check);
  else check();
})();
`);

  const css = `
  html, body {
    margin: 0; padding: 0; width: 100%; height: 100%; height: 100vh; height: 100dvh;
    background: linear-gradient(180deg, #B7E2FA 0%, #8ACBF5 55%, #6BB6EC 100%); overflow: hidden;
    -webkit-tap-highlight-color: transparent;
    touch-action: none; user-select: none; -webkit-user-select: none;
    -webkit-touch-callout: none;
    overscroll-behavior: none;
    font-family: "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif;
  }
  #safe {
    position: fixed; top: 0; right: 0; bottom: 0; left: 0; visibility: hidden; pointer-events: none;
    padding: 0;
    padding-top: env(safe-area-inset-top, 0px);
    padding-right: env(safe-area-inset-right, 0px);
    padding-bottom: env(safe-area-inset-bottom, 0px);
    padding-left: env(safe-area-inset-left, 0px);
  }
  #game {
    position: absolute; display: block;
    background: #9FD2F5;
    touch-action: none;
    box-shadow: 0 0 40px rgba(0,0,0,0.5);
  }
  #rotate {
    display: none; position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 99;
    background: #2b5a96; color: #fff; align-items: center; justify-content: center;
    flex-direction: column; font-size: 20px; font-weight: 800; text-align: center;
  }
  #rotate .ph { width: 46px; height: 74px; border: 5px solid #fff; border-radius: 10px; position: relative; animation: rot 1.6s ease-in-out infinite; margin-bottom: 14px; }
  @keyframes rot { 0%,30% { transform: rotate(0deg); } 70%,100% { transform: rotate(90deg); } }
  @media (orientation: landscape) and (max-height: 600px) {
    #rotate { display: flex; }
  }
  #bootSplash {
    position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 50;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(180deg, #B7E2FA 0%, #8ACBF5 55%, #6BB6EC 100%);
    color: #145094; text-align: center; transition: opacity .28s ease;
  }
  #bootSplash.bs-hide { opacity: 0; pointer-events: none; }
  .bs-card { max-width: 320px; padding: 0 24px; }
  .bs-title { font-size: 38px; font-weight: 900; letter-spacing: 4px; margin: 0 0 12px; color: #145094; text-shadow: 0 3px 0 #fff; }
  .bs-sub { font-size: 14px; line-height: 1.7; margin: 0; color: #1F4F87; }
  .bs-loading { margin-top: 16px; font-size: 12px; letter-spacing: 1px; color: #2C63A0; }
`;
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="theme-color" content="#9FD2F5">
<meta name="description" content="《结束螺丝钉》——竖屏单手离线解压拆螺丝游戏，60 关全开放，无广告无内购。">
<link rel="icon" href="data:,">
<title>结束螺丝钉 · 离线单文件解压拆螺丝</title>
<style>${css}</style>
</head>
<body>
<div id="safe"></div>
<div id="rotate"><div class="ph"></div><div>请竖屏游玩</div></div>
<div id="bootSplash" role="status" aria-label="结束螺丝钉">
  <div class="bs-card">
    <div class="bs-title">结束螺丝钉</div>
    <p class="bs-sub">点一下拧下螺丝 · 同色入盒满 3 清空<br>拆光图案就掉落</p>
    <div class="bs-loading">正在加载…</div>
  </div>
</div>
<canvas id="game" width="720" height="1280"></canvas>
<script src="./js/levels-data.js"></script>
<script src="./js/assets-data.js"></script>
<script src="./js/game.js"></script>
<script src="./js/boot.js"></script>
</body>
</html>
`;
  write(path.join(out, 'index.html'), html);
  const zip = zipDir(out);
  const zp = path.join(PUB, 'jiesuoluosiding-xhs-1.0.0.zip');
  write(zp, zip);
  const files = fs.readdirSync(out, { recursive: true }).filter((f) => fs.statSync(path.join(out, f)).isFile()).length;
  console.log('[xiaohongshu]', files, 'files, zip', zip.length, 'B ->', zp);
}

console.log('adapters done.');
