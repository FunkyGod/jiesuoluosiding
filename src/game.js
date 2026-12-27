/* =====================================================================
 * 《结束螺丝钉》v2 · 异形组件层叠版
 * 玩法：每个异形组件钉 3~4 颗彩色十字螺丝；点可拧螺丝 → 同色收集盒（3 孔，满即清空）；
 *       组件螺丝全拧完 → 组件掉落 → 露出下层组件与螺丝；全部组件掉落、全部螺丝清零过关。
 * 顶部：2 个彩色三孔激活盒 + 2 个「解锁盒子」预告 + 5 个暂存槽 + 进度%。
 * 形态：竖屏 9:16 · 单手触屏 · 离线单文件 H5（原生 Canvas 2D，零依赖、无外链）。
 * ===================================================================== */
(function () {
  'use strict';

  var W = 360, H = 640;
  var DATA = window.LEVELS_DATA || { levels: [], shapes: {} };
  var LEVELS = DATA.levels || [];
  var SHAPES = DATA.shapes || {};
  var ASSETS = window.ASSETS || {};
  var FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';

  var COLOR_NAMES = ['green', 'cyan', 'yellow', 'pink', 'purple', 'orange'];
  var COLORS = {
    green: { main: '#8EE800', dark: '#3E8B12', light: '#DFFF6A' },
    cyan: { main: '#1FD0EE', dark: '#0F7E90', light: '#9BEDF5' },
    yellow: { main: '#FFCB0F', dark: '#A86A05', light: '#FFF27A' },
    pink: { main: '#F06CA8', dark: '#A82F66', light: '#FFB3D4' },
    purple: { main: '#AB4AFA', dark: '#5A1B9E', light: '#D886FF' },
    orange: { main: '#F7690E', dark: '#8E2410', light: '#FFA144' }
  };
  var COMP_FILLS = [
    { main: '#FD91D1', dark: '#D95BA8', light: '#FFD3EC' }, // 粉
    { main: '#F97878', dark: '#CC4B4B', light: '#FFC4C4' }, // 珊瑚红
    { main: '#9EED98', dark: '#5DBE66', light: '#DCFFD9' }, // 薄荷绿
    { main: '#AD81ED', dark: '#7650C4', light: '#E2CEFF' }, // 淡紫
    { main: '#FFDC6D', dark: '#D8A62C', light: '#FFF4C4' }, // 奶油黄
    { main: '#69C6F7', dark: '#3494CC', light: '#C9EEFF' }  // 天蓝
  ];
  var COMP_TONES = ['pink', 'coral', 'mint', 'lilac', 'cream', 'sky'];
  var CFG = {
    BOX_CAP: 3, SHELF: 2, TEMP_SLOTS: 5, MAX_SLOTS: 7,
    SCREW_R: 15, HIT_R: 24,
    BOX_Y: 108, BOX_W: 80, BOX_H: 90,
    SLOT_Y: 190, SLOT_D: 42, SLOT_GAP: 8,
    ITEM_Y: 604, ITEM_W: 108, ITEM_H: 54
  };

  // ---------- 工具 ----------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function rgba(h, a) { var c = hexToRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  // ---------- 资源加载 ----------
  var IMG = {};
  var assetsReady = false;
  function loadAssets(done) {
    var keys = Object.keys(ASSETS);
    if (!keys.length) { assetsReady = true; done(); return; }
    var left = keys.length;
    keys.forEach(function (k) {
      var im = new Image();
      im.onload = function () { IMG[k] = im; if (--left <= 0) { assetsReady = true; done(); } };
      im.onerror = function () { if (--left <= 0) { assetsReady = true; done(); } };
      im.src = ASSETS[k];
    });
  }
  function pickImg(names) {
    for (var i = 0; i < names.length; i++) if (IMG[names[i]]) return IMG[names[i]];
    return null;
  }

  // V5 九宫格绘制（源图 2×，切边为逻辑 px）
  var SLICE9 = {
    panel_light: [20, 20, 20, 24], panel_modal: [27, 27, 27, 31], panel_card: [18, 18, 18, 22],
    panel_row: [17, 17, 17, 21], panel_pill: [17, 14, 17, 18], map_tray: [26, 26, 26, 30],
    btn_green: [22, 18, 22, 24], btn_blue: [22, 18, 22, 24], btn_pale: [22, 18, 22, 24],
    btn_danger: [22, 18, 22, 24], btn_muted: [22, 18, 22, 24], btn_tool: [18, 14, 18, 20],
    progress_track: [7, 4, 7, 4], progress_fill: [7, 4, 7, 4]
  };
  function draw9(key, x, y, w, h, sl) {
    var img = pickImg([key]);
    if (!img) return false;
    sl = sl || SLICE9[key];
    if (!sl) { ctx.drawImage(img, x, y, w, h); return true; }
    var L = sl[0], T = sl[1], R = sl[2], B = sl[3];
    var l = Math.min(L, w / 2), r = Math.min(R, w / 2);
    var t = Math.min(T, h / 2), b = Math.min(B, h / 2);
    var sxL = Math.min(L * 2, img.width / 2), sxR = Math.min(R * 2, img.width / 2);
    var syT = Math.min(T * 2, img.height / 2), syB = Math.min(B * 2, img.height / 2);
    var sw = img.width, sh = img.height;
    // 四角
    ctx.drawImage(img, 0, 0, sxL, syT, x, y, l, t);
    ctx.drawImage(img, sw - sxR, 0, sxR, syT, x + w - r, y, r, t);
    ctx.drawImage(img, 0, sh - syB, sxL, syB, x, y + h - b, l, b);
    ctx.drawImage(img, sw - sxR, sh - syB, sxR, syB, x + w - r, y + h - b, r, b);
    // 四边
    var midSw = sw - sxL - sxR, midSh = sh - syT - syB;
    if (w - l - r > 0) {
      ctx.drawImage(img, sxL, 0, midSw, syT, x + l, y, w - l - r, t);
      ctx.drawImage(img, sxL, sh - syB, midSw, syB, x + l, y + h - b, w - l - r, b);
    }
    if (h - t - b > 0) {
      ctx.drawImage(img, 0, syT, sxL, midSh, x, y + t, l, h - t - b);
      ctx.drawImage(img, sw - sxR, syT, sxR, midSh, x + w - r, y + t, r, h - t - b);
    }
    if (w - l - r > 0 && h - t - b > 0) {
      ctx.drawImage(img, sxL, syT, midSw, midSh, x + l, y + t, w - l - r, h - t - b);
    }
    return true;
  }
  function drawPanel(key, x, y, w, h) {
    if (draw9(key, x, y, w, h, SLICE9[key])) return true;
    ctx.fillStyle = '#FFFFFF'; roundRect(ctx, x, y, w, h, 22); ctx.fill();
    ctx.strokeStyle = '#B9D6F2'; ctx.lineWidth = 3; roundRect(ctx, x, y, w, h, 22); ctx.stroke();
    return false;
  }
  function v5BtnKey(k) {
    if (!k) return 'btn_green';
    if (k === 'action_green') return 'btn_green';
    if (k === 'action_blue') return 'btn_blue';
    if (k === 'action_pale') return 'btn_pale';
    if (k === 'action_danger') return 'btn_danger';
    if (k === 'action_muted') return 'btn_muted';
    return k;
  }
  var GRAY_IMG = {};
  function grayOf(name, img) {
    if (GRAY_IMG[name]) return GRAY_IMG[name];
    try {
      var cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      var g = cv.getContext('2d');
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(104,122,146,0.86)';
      g.fillRect(0, 0, cv.width, cv.height);
      GRAY_IMG[name] = cv;
      return cv;
    } catch (e) { return img; }
  }

  // ---------- 存档 ----------
  var SAVE_KEY = 'jsls_save_v2';
  var save = null;
  function defaultSave() {
    return {
      v: 2, coins: 0, stars: {}, best: {},
      items: { slot: 1, clear: 1, melt: 1 },
      settings: { sound: true, music: true, haptics: true },
      flags: { hints: {}, tutorialDone: false },
      stats: { clears: 0, fails: 0, revives: 0, slotUsed: 0, clearUsed: 0, meltUsed: 0, playMs: 0 },
      lastLevel: 1, lastPlayed: 0, lastChapter: 1, mapChapter: 1
    };
  }
  function loadSave() {
    var s = defaultSave();
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          s.coins = Math.max(0, d.coins | 0);
          if (d.stars && typeof d.stars === 'object') {
            s.stars = {};
            for (var sk in d.stars) { var sv = Math.max(0, Math.min(3, d.stars[sk] | 0)); if (sv > 0) s.stars[sk] = sv; }
          }
          if (d.best && typeof d.best === 'object') {
            s.best = {};
            for (var bk in d.best) { var bv = Math.max(0, d.best[bk] | 0); if (bv > 0) s.best[bk] = bv; }
          }
          if (d.items) for (var k in s.items) if (typeof d.items[k] === 'number') {
            var capMap = { slot: 3, clear: 3, melt: 2 };
            s.items[k] = clamp(d.items[k] | 0, 0, capMap[k] || 99);
          }
          if (d.settings) for (var k2 in s.settings) if (typeof d.settings[k2] === 'boolean') s.settings[k2] = d.settings[k2];
          if (d.flags) { if (d.flags.hints) s.flags.hints = d.flags.hints; if (typeof d.flags.tutorialDone === 'boolean') s.flags.tutorialDone = d.flags.tutorialDone; }
          if (d.stats) for (var k3 in s.stats) if (typeof d.stats[k3] === 'number') s.stats[k3] = Math.max(0, d.stats[k3] | 0);
          if (typeof d.lastLevel === 'number') s.lastLevel = clamp(d.lastLevel, 1, LEVELS.length || 60);
          if (typeof d.lastPlayed === 'number') s.lastPlayed = clamp(d.lastPlayed, 0, LEVELS.length || 60);
          else if (d.lastLevel) s.lastPlayed = clamp(d.lastLevel, 1, LEVELS.length || 60);
          if (typeof d.lastChapter === 'number') s.lastChapter = clamp(d.lastChapter, 1, 5);
          else if (s.lastPlayed) s.lastChapter = Math.ceil(s.lastPlayed / 12);
          if (typeof d.mapChapter === 'number') s.mapChapter = clamp(d.mapChapter, 1, 5);
        }
      }
    } catch (e) {}
    save = s;
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }

  // ---------- 音效 ----------
  var AC = null;
  function audioUnlock() {
    if (!save || (!save.settings.sound && !save.settings.music)) return;
    try {
      if (!AC) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) AC = new Ctx();
      }
      if (AC && AC.state === 'suspended') AC.resume();
      ensureMusic();
    } catch (e) { AC = null; }
  }
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!save || !save.settings.sound || !AC) return;
    try {
      var t0 = AC.currentTime + (delay || 0);
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(AC.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  function noise(dur, vol, freq, delay) {
    if (!save || !save.settings.sound || !AC) return;
    try {
      var len = Math.floor(AC.sampleRate * dur);
      var buf = AC.createBuffer(1, len, AC.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = AC.createBufferSource(); src.buffer = buf;
      var f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1200;
      var g = AC.createGain(); g.gain.value = vol || 0.2;
      src.connect(f); f.connect(g); g.connect(AC.destination);
      src.start(AC.currentTime + (delay || 0));
    } catch (e) {}
  }
  function buzz(ms) {
    try {
      if (!save || !save.settings.haptics || !navigator.vibrate) return;
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      navigator.vibrate(ms || 8);
    } catch (e) {}
  }
  // 轻量背景音乐：WebAudio 程序化五声音阶琶音（离线、无外部音频）
  var musicTimer = null, musicStep = 0;
  var MUSIC_SEQ = [523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25, 523.25, 659.25, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33];
  function musicTick() {
    if (!save || !save.settings.music || !AC || AC.state !== 'running') return;
    try {
      var f = MUSIC_SEQ[musicStep % MUSIC_SEQ.length];
      var t0 = AC.currentTime + 0.02;
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.035, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
      o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + 0.4);
      if (musicStep % 4 === 0) {
        var o2 = AC.createOscillator(), g2 = AC.createGain();
        o2.type = 'triangle'; o2.frequency.setValueAtTime(f / 4, t0);
        g2.gain.setValueAtTime(0.0001, t0);
        g2.gain.exponentialRampToValueAtTime(0.04, t0 + 0.06);
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
        o2.connect(g2); g2.connect(AC.destination); o2.start(t0); o2.stop(t0 + 0.55);
      }
      musicStep++;
    } catch (e) {}
  }
  function ensureMusic() {
    if (musicTimer) return;
    musicTimer = setInterval(musicTick, 430);
  }
  function audioSync() {
    if (save && save.settings.music) { audioUnlock(); ensureMusic(); }
  }
  var SFX = {
    tap: function () { buzz(6); tone(1200, 0.04, 'square', 0.12, 0, 800); noise(0.05, 0.06, 2500); },
    ding: function (n) { var base = [880, 1046, 1318][clamp(n || 0, 0, 2)]; tone(base, 0.09, 'sine', 0.22); },
    clear: function (combo) {
      var k = Math.min(12, (combo || 1) * 2 - 2);
      tone(1046 * Math.pow(2, k / 12), 0.12, 'sine', 0.2, 0);
      tone(1318 * Math.pow(2, k / 12), 0.12, 'sine', 0.18, 0.06);
      tone(1568 * Math.pow(2, k / 12), 0.18, 'sine', 0.18, 0.12);
      noise(0.12, 0.05, 3500);
    },
    temp: function () { tone(420, 0.06, 'triangle', 0.18); },
    drop: function () { noise(0.18, 0.3, 110); tone(70, 0.18, 'sine', 0.25); },
    fail: function () { tone(330, 0.16, 'sawtooth', 0.14, 0, 220); tone(220, 0.22, 'sawtooth', 0.14, 0.14, 150); noise(0.08, 0.15, 600); },
    win: function (stars) {
      var notes = [523, 659, 784, 1046, 1318];
      for (var i = 0; i < notes.length; i++) tone(notes[i], 0.16, 'sine', 0.18, i * 0.09);
      if (stars >= 3) { tone(1568, 0.4, 'triangle', 0.16, 0.48); tone(1318, 0.4, 'triangle', 0.12, 0.48); }
    },
    buy: function () { tone(880, 0.08, 'sine', 0.16); tone(1174, 0.12, 'sine', 0.16, 0.06); }
  };

  // ---------- 关卡数据缓存 ----------
  var levelCache = {};
  function getLevel(id) {
    if (levelCache[id]) return levelCache[id];
    var lv = LEVELS[id - 1];
    if (!lv) return null;
    var n = lv.screws.length;
    var NC = lv.components.length;
    var compScrews = lv.components.map(function () { return []; });
    lv.screws.forEach(function (s) { compScrews[s.comp].push(s.id); });
    var compPolys = lv.components.map(function (c) {
      var sh = SHAPES[c.shape] || { poly: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] };
      return sh.poly.map(function (p) { return [c.x + p[0] * c.w, c.y + p[1] * c.h]; });
    });
    var meta = {
      id: lv.id, chapter: lv.chapter, colors: lv.colors, layers: lv.layers,
      n: n, NC: NC, componentCount: lv.componentCount || NC,
      components: lv.components, screws: lv.screws, compScrews: compScrews,
      covers: lv.covers || [], coveredBy: lv.coveredBy || [],
      compPolys: compPolys, boxes: lv.boxes,
      drawOrder: lv.components.slice().sort(function (a, b) { return a.z - b.z || a.id - b.id; }),
      name: lv.name || '', hint: lv.hint || '',
      colorNames: COLOR_NAMES.slice(0, lv.colors)
    };
    levelCache[id] = meta;
    return meta;
  }

  // ---------- 游戏状态 ----------
  var screen = 'title';
  var game = null;
  var overlay = null;
  var toolboxBack = null;
  var anims = [], particles = [], popups = [], confetti = [];
  var toast = null;
  var shakeT = 0;
  var lastTs = 0;
  var timeNow = 0;
  var buttons = [];
  var lastDt = 0.016;
  var bgCache = null;
  var mapCanvas = null, mapCtx = null, mapKey = '';
  var suppressButtons = false;
  var itemFaceCache = [];
  var pointerStart = null;
  var pointerDownPos = null;
  var activePointerId = null;
  var paused = false;
  var failReason = '';
  var currentLevelId = 1;
  var chapterPage = 1;
  var winInfo = null;
  var winT0 = 0;

  function newGame(id) {
    var meta = getLevel(id);
    if (!meta) return;
    currentLevelId = id;
    chapterPage = Math.ceil(id / 12);
    if (save) { save.lastPlayed = id; save.lastChapter = chapterPage; }
    var boxes = meta.boxes.map(function (c, bi) { return { color: c, cap: CFG.BOX_CAP, occ: 0, cleared: false, uid: bi }; });
    var shelf = [], nextBox = 0;
    while (shelf.length < CFG.SHELF && nextBox < boxes.length) shelf.push(boxes[nextBox++]);
    game = {
      id: id, meta: meta,
      removed: new Array(meta.n).fill(false),
      compDropped: new Array(meta.NC).fill(false),
      remaining: meta.n,
      boxes: boxes, shelf: shelf, nextBox: nextBox,
      temp: new Array(meta.colors).fill(0), tempOrder: [], tempSlots: CFG.TEMP_SLOTS,
      score: 0, coinsEarned: 0, chainCount: 0, boxesCleared: 0, peakTemp: 0,
      stats: { usedSlot: 0, usedRevive: 0, usedClear: 0, usedMelt: 0 },
      meltMode: false, revived: false, finished: false,
      startedAt: Date.now(),
      slotFx: [], boxFx: [], compFx: [], compDropAnim: []
    };
    if (!meta.sprites) meta.sprites = buildCompSprites(meta);
    game.sprites = meta.sprites;
    overlay = null; toolboxBack = null; paused = false; failReason = ''; winInfo = null; shakeT = 0;
    anims = []; particles = []; popups = []; confetti = []; toast = null;
    save.lastLevel = id;
    persist();
    settleBoxes(true);
  }

  function snapshot() {
    return {
      removed: game.removed.slice(),
      compDropped: game.compDropped.slice(),
      remaining: game.remaining,
      boxes: game.boxes.map(function (b) { return { color: b.color, cap: b.cap, occ: b.occ, cleared: b.cleared }; }),
      shelf: game.shelf.map(function (b) { return game.boxes.indexOf(b); }),
      nextBox: game.nextBox,
      temp: game.temp.slice(), tempOrder: (game.tempOrder || []).slice(), tempSlots: game.tempSlots,
      score: game.score, coinsEarned: game.coinsEarned,
      chainCount: game.chainCount, boxesCleared: game.boxesCleared, peakTemp: game.peakTemp,
      stats: JSON.parse(JSON.stringify(game.stats))
    };
  }
  function restore(snap) {
    game.removed = snap.removed.slice();
    game.compDropped = snap.compDropped.slice();
    game.remaining = snap.remaining;
    game.boxes = snap.boxes.map(function (b, bi) { return { color: b.color, cap: b.cap, occ: b.occ, cleared: b.cleared, uid: bi }; });
    game.shelf = snap.shelf.map(function (i) { return game.boxes[i]; });
    game.nextBox = snap.nextBox;
    game.temp = snap.temp.slice();
    game.tempOrder = (snap.tempOrder || []).slice();
    game.tempSlots = snap.tempSlots;
    game.score = snap.score; game.coinsEarned = snap.coinsEarned;
    game.chainCount = snap.chainCount; game.boxesCleared = snap.boxesCleared; game.peakTemp = snap.peakTemp;
    game.stats = snap.stats;
    game.meltMode = false;
  }

  // ---------- 组件/螺丝判定 ----------
  function compAlive(ci) {
    var arr = game.meta.compScrews[ci];
    for (var i = 0; i < arr.length; i++) if (!game.removed[arr[i]]) return true;
    return false;
  }
  function compTopmost(ci) {
    if (!compAlive(ci)) return false;
    var cb = game.meta.coveredBy[ci] || [];
    for (var i = 0; i < cb.length; i++) if (compAlive(cb[i])) return false;
    return true;
  }
  function screwTopmost(sid) {
    if (game.removed[sid]) return false;
    return compTopmost(game.meta.screws[sid].comp);
  }
  function tempTotal() {
    var t = 0;
    for (var i = 0; i < game.temp.length; i++) t += game.temp[i];
    return t;
  }
  function slotPos(idx) {
    var n = game ? game.tempSlots : CFG.TEMP_SLOTS;
    var d = n > 5 ? 32 : CFG.SLOT_D;
    var gap = n > 5 ? 6 : CFG.SLOT_GAP;
    var total = n * d + (n - 1) * gap;
    var maxW = 250;
    if (total > maxW) { d = 30; gap = 5; total = n * d + (n - 1) * gap; }
    var startX = 10 + (maxW - total) / 2;
    return { x: startX + d / 2 + idx * (d + gap), y: CFG.SLOT_Y, d: d };
  }
  function boxSlotRect(idx) {
    var w = CFG.BOX_W, gap = 6;
    var total = 4 * w + 3 * gap;
    var x = (W - total) / 2 + idx * (w + gap);
    return { x: x, y: CFG.BOX_Y - CFG.BOX_H / 2, w: w, h: CFG.BOX_H };
  }
  function boxHoles(rect, cap) {
    // 三角排布：1 上 2 下（与 V3 原画一致）
    var pts = [
      { x: rect.x + rect.w * 0.50, y: rect.y + rect.h * 0.32 },
      { x: rect.x + rect.w * 0.28, y: rect.y + rect.h * 0.692 },
      { x: rect.x + rect.w * 0.72, y: rect.y + rect.h * 0.692 }
    ];
    return pts.slice(0, Math.max(0, Math.min(3, cap)));
  }
  function boxHolePos(rect, occIdx) {
    var hs = boxHoles(rect, 3);
    return hs[clamp(occIdx, 0, 2)];
  }
  function progressPct() {
    if (!game) return 0;
    return Math.round((game.meta.n - game.remaining) / game.meta.n * 100);
  }

  // 清盒/补盒结算
  function settleBoxes(initial) {
    if (!game) return;
    if (!game.tempOrder || game.tempOrder.length !== tempTotal()) {
      game.tempOrder = [];
      for (var tc0 = 0; tc0 < game.temp.length; tc0++) {
        for (var tk0 = 0; tk0 < game.temp[tc0]; tk0++) game.tempOrder.push(tc0);
      }
    }
    var guard = 0;
    while (guard++ < 300) {
      var acted = false;
      for (var i = 0; i < game.shelf.length; i++) {
        var b = game.shelf[i];
        if (b.cap <= 0) {
          b.cleared = true; game.shelf.splice(i, 1); acted = true; break;
        }
        if (b.occ >= b.cap) {
          clearBox(b, i); acted = true; break;
        }
      }
      if (acted) continue;
      for (var j = 0; j < game.shelf.length; j++) {
        var bx = game.shelf[j];
        var c = bx.color;
        if (game.temp[c] > 0 && bx.occ < bx.cap) {
          var add = Math.min(game.temp[c], bx.cap - bx.occ);
          game.temp[c] -= add;
          // 从实际暂存槽位置取出同色螺丝（保持槽序与显示顺序一致）
          if (!game.tempOrder) game.tempOrder = [];
          var fromIdx = [];
          for (var ti = 0; ti < game.tempOrder.length && fromIdx.length < add; ti++) {
            if (game.tempOrder[ti] === c) fromIdx.push(ti);
          }
          while (fromIdx.length < add) fromIdx.push(0);
          var oldSlots = fromIdx.map(function (idx) { var sp0 = slotPos(idx); return { x: sp0.x, y: sp0.y }; });
          for (var ri = fromIdx.length - 1; ri >= 0; ri--) game.tempOrder.splice(fromIdx[ri], 1);
          var occBase = bx.occ;
          bx.occ += add;
          for (var k = 0; k < add; k++) {
            var sp = oldSlots[k];
            var hp = boxHolePos(boxSlotRect(j), occBase + k);
            anims.push({ type: 'fly', color: c, x0: sp.x, y0: sp.y, x1: hp.x, y1: hp.y, t0: timeNow + k * 0.055, dur: 0.16, targetBox: bx, targetHole: occBase + k, boxUid: bx.uid });
          }
          SFX.ding(bx.occ - 1);
          acted = true; break;
        }
      }
      if (!acted) break;
    }
  }
  function advanceShelf() {
    while (game.nextBox < game.boxes.length && game.boxes[game.nextBox].cleared) game.nextBox++;
    while (game.shelf.length < CFG.SHELF && game.nextBox < game.boxes.length) {
      var nb = game.boxes[game.nextBox++];
      if (!nb.cleared) game.shelf.push(nb);
    }
  }
  function clearBox(b, idx) {
    b.cleared = true;
    var si = game.shelf.indexOf(b);
    var slotIdx = si >= 0 ? si : 0;
    if (si >= 0) game.shelf.splice(si, 1);
    game.boxesCleared++;
    game.chainCount++;
    var bonus = game.chainCount >= 2 ? Math.min(100, 20 * (game.chainCount - 1)) : 0;
    var gain = 30 + bonus;
    game.score += gain;
    game.coinsEarned += 2;
    if (bonus > 0) {
      for (var pp = popups.length - 1; pp >= 0; pp--) if (popups[pp].combo) popups.splice(pp, 1);
    }
    var py = bonus > 0 ? 160 : (154 + (popups.length % 3) * 22);
    popups.push({ text: bonus > 0 ? ('连清+' + gain) : ('+' + gain), x: W / 2, y: py, t0: timeNow, dur: 0.9, color: '#FFE14D', size: bonus > 0 ? 19 : 16, combo: bonus > 0 });
    game.boxFx.push({ color: b.color, slot: slotIdx, t0: timeNow, dur: 0.3 });
    var bRect = boxSlotRect(slotIdx);
    for (var bp = 0; bp < 8; bp++) particles.push({ x: bRect.x + bRect.w / 2, y: bRect.y + bRect.h / 2, vx: (Math.random() - 0.5) * 220, vy: -80 - Math.random() * 140, life: 0.55, age: 0, color: COLORS[game.meta.colorNames[b.color]].main, size: 4 });
    buzz(12);
    SFX.clear(game.chainCount);
    advanceShelf();
  }
  function checkWinOrDead() {
    if (!game || game.finished) return;
    if (game.remaining <= 0) {
      settleBoxes();
      if (game.remaining <= 0 && tempTotal() === 0 && game.shelf.length === 0) winLevel();
      return;
    }
    if (tempTotal() >= game.tempSlots) {
      var anyMatch = false;
      for (var s = 0; s < game.meta.n; s++) {
        if (!screwTopmost(s)) continue;
        var c = game.meta.screws[s].color;
        for (var j = 0; j < game.shelf.length; j++) {
          if (game.shelf[j].color === c && game.shelf[j].occ < game.shelf[j].cap) { anyMatch = true; break; }
        }
        if (anyMatch) break;
      }
      if (!anyMatch) failLevel('没有能清盒的螺丝了');
    }
  }
  function checkCompDrops() {
    var meta = game.meta;
    for (var ci = 0; ci < meta.NC; ci++) {
      if (game.compDropped[ci]) continue;
      if (!compAlive(ci)) {
        game.compDropped[ci] = true;
        game.compDropAnim.push({ comp: ci, t0: timeNow, dur: 0.56 });
        SFX.drop(); buzz(18);
        shakeT = Math.max(shakeT, 0.08);
        // 露出下层组件高光提示
        var cb = meta.coveredBy[ci] || [];
        for (var k = 0; k < cb.length; k++) {
          var lo = cb[k];
          var stillCovered = false;
          var hiList = meta.coveredBy[lo] || [];
          for (var h = 0; h < hiList.length; h++) if (compAlive(hiList[h])) { stillCovered = true; break; }
          if (!stillCovered) game.slotFx.push({ x: meta.components[lo].x, y: meta.components[lo].y, t0: timeNow, dur: 0.36, reveal: true });
        }
      }
    }
  }

  function tryPickScrew(s) {
    if (!game || game.finished || overlay) return;
    if (game.removed[s]) return;
    var meta = game.meta;
    var sc = meta.screws[s];
    if (!screwTopmost(s)) {
      game.slotFx.push({ x: sc.x, y: sc.y, t0: timeNow, dur: 0.22 });
      showToast('被上面的图案压住了');
      SFX.tap();
      return;
    }
    var c = sc.color;
    var boxIdx = -1, bestOcc = -1;
    for (var i = 0; i < game.shelf.length; i++) {
      var b = game.shelf[i];
      if (b.color === c && b.occ < b.cap && b.occ > bestOcc) { bestOcc = b.occ; boxIdx = i; }
    }
    if (boxIdx < 0 && tempTotal() >= game.tempSlots) {
      failLevel('暂存槽满啦');
      return;
    }
    game.removed[s] = true;
    game.remaining--;
    game.score += 10;
    if (boxIdx >= 0) {
      var box = game.shelf[boxIdx];
      box.occ++;
      var holeIdx = box.occ - 1;
      var hp = boxHolePos(boxSlotRect(boxIdx), holeIdx);
      anims.push({ type: 'fly', color: c, x0: sc.x, y0: sc.y, x1: hp.x, y1: hp.y, t0: timeNow, dur: 0.2, targetBox: box, targetHole: holeIdx, boxUid: box.uid });
      SFX.ding(box.occ - 1);
    } else {
      var tIdx = tempTotal();
      game.temp[c]++;
      if (!game.tempOrder) game.tempOrder = [];
      game.tempOrder.push(c);
      game.peakTemp = Math.max(game.peakTemp, tempTotal());
      game.chainCount = 0;
      var sp = slotPos(tIdx);
      anims.push({ type: 'fly', color: c, x0: sc.x, y0: sc.y, x1: sp.x, y1: sp.y, t0: timeNow, dur: 0.15, targetTemp: tIdx });
      SFX.temp();
    }
    checkCompDrops();
    settleBoxes();
    checkWinOrDead();
  }

  function winLevel() {
    if (game.finished) return;
    game.finished = true;
    popups.length = 0; toast = null;
    overlay = 'win';
    var stars = computeStars();
    var id = game.id;
    var prevStars = save.stars[id] || 0;
    var firstClear = prevStars === 0;
    var prevBest = save.best[id] || 0;
    if (game.score > prevBest) save.best[id] = game.score;
    if (stars > prevStars) save.stars[id] = stars;
    var coinGain = game.coinsEarned + 30 + stars * 10 + (firstClear ? 20 : 0);
    save.coins += coinGain;
    save.stats.clears++;
    if (id === 1) save.flags.tutorialDone = true;
    // 通关赠送
    var rewards = [];
    if (firstClear) {
      if (id % 3 === 0 && save.items.slot < 3) { save.items.slot++; rewards.push('加孔位 +1'); }
      if (id % 5 === 0 && save.items.clear < 3) { save.items.clear++; rewards.push('清空孔位 +1'); }
      if (id % 10 === 0 && save.items.melt < 2) { save.items.melt++; rewards.push('熔玻璃 +1'); }
    }
    persist();
    winInfo = { stars: stars, coinGain: coinGain, score: game.score, firstClear: firstClear, prevBest: prevBest, rewards: rewards, isNewRecord: game.score > prevBest, levelName: game.meta.name || ('第 ' + id + ' 关') };
    spawnConfetti(); buzz([20, 30, 45][stars - 1] || 20);
    SFX.win(stars);
  }
  function computeStars() {
    var st = game.stats;
    var s2 = st.usedRevive === 0 && st.usedMelt === 0;
    var s3 = s2 && st.usedSlot === 0 && st.usedClear === 0 && game.peakTemp <= 4;
    if (s3) return 3;
    if (s2) return 2;
    return 1;
  }
  function failLevel(reason) {
    popups.length = 0;
    if (!game || game.finished) return;
    game.meltMode = false; toast = null;
    overlay = 'fail';
    failReason = reason || '暂存槽满啦';
    save.stats.fails++;
    persist();
    SFX.fail();
  }
  function spawnConfetti() {
    confetti = [];
    var cols = ['#F06CA8', '#F58A2E', '#F5C227', '#2EC4D6', '#6DC22E', '#A66BE0'];
    for (var i = 0; i < 56; i++) {
      confetti.push({
        x: Math.random() * W, y: -20 - Math.random() * 380,
        vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 120,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 8,
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 5,
        color: cols[i % cols.length], shape: i % 3
      });
    }
  }

  // ---------- 道具 ----------
  function reduceBoxCap(color, amount) {
    var affected = false;
    for (var i = game.boxes.length - 1; i >= 0 && amount > 0; i--) {
      var b = game.boxes[i];
      if (b.cleared || b.color !== color || b.cap <= 0) continue;
      var take = Math.min(b.cap, amount);
      b.cap -= take; amount -= take; affected = true;
      if (b.cap <= 0) {
        b.cleared = true;
        var si = game.shelf.indexOf(b);
        if (si >= 0) game.shelf.splice(si, 1);
      }
    }
    if (affected) advanceShelf();
  }
  function useAddSlot() {
    if (!game || game.finished || overlay) return;
    game.meltMode = false;
    if (game.stats.usedSlot >= 2) { showToast('每关最多加孔位 2 次'); return; }
    if (game.tempSlots >= CFG.MAX_SLOTS) { showToast('孔位已达上限'); return; }
    if (save.items.slot <= 0) { showToast('加孔位用完了：工具箱购买 / 每 3 关赠送'); return; }
    save.items.slot--;
    game.tempSlots++;
    game.stats.usedSlot++;
    showToast('孔位 +1');
    SFX.buy();
    persist();
  }
  function useClear() {
    if (!game || game.finished || overlay) return;
    game.meltMode = false;
    if (tempTotal() <= 0) { showToast('暂存槽里没有螺丝'); return; }
    if (game.stats.usedClear >= 1) { showToast('每关限用 1 次清空孔位'); return; }
    if (save.items.clear <= 0) { showToast('清空孔位用完了：工具箱购买 / 每 5 关赠送'); return; }
    save.items.clear--;
    game.stats.usedClear++;
    var temp = game.temp;
    for (var c = 0; c < temp.length; c++) {
      if (temp[c] > 0) {
        reduceBoxCap(c, temp[c]);
        temp[c] = 0;
      }
    }
    game.tempOrder = [];
    game.chainCount = 0;
    showToast('已清空暂存槽');
    SFX.buy();
    settleBoxes();
    checkWinOrDead();
    persist();
  }
  function useMelt() {
    if (!game || game.finished || overlay) return;
    if (game.stats.usedMelt >= 2) { showToast('每关限用 2 次熔玻璃'); return; }
    if (save.items.melt <= 0) { showToast('熔玻璃用完了：工具箱购买 / 每 10 关赠送'); return; }
    game.meltMode = !game.meltMode;
    showToast(game.meltMode ? '点击任意一颗螺丝熔掉它' : '已取消熔玻璃');
  }
  function applyMelt(s) {
    if (!game.meltMode || game.removed[s]) return;
    if (save.items.melt <= 0) { game.meltMode = false; return; }
    save.items.melt--;
    game.stats.usedMelt++;
    game.meltMode = false;
    game.chainCount = 0;
    var sc = game.meta.screws[s];
    var c = sc.color;
    game.removed[s] = true;
    game.remaining--;
    for (var k = 0; k < 6; k++) particles.push({ x: sc.x, y: sc.y, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 100, life: 0.5, age: 0, color: COLORS[game.meta.colorNames[c]].main, size: 3 });
    reduceBoxCap(c, 1);
    SFX.tap();
    checkCompDrops();
    settleBoxes();
    checkWinOrDead();
    persist();
  }

  // ---------- 提示 ----------
  function showToast(text) { toast = { text: text, until: timeNow + 1.7 }; }
  function tutorialInfo() {
    if (!game || overlay) return null;
    var id = game.id;
    var removedCount = game.meta.n - game.remaining;
    if (id === 1 && !(save.flags && save.flags.tutorialDone)) {
      var dropped = 0;
      for (var i = 0; i < game.meta.NC; i++) if (game.compDropped[i]) dropped++;
      if (removedCount === 0) return { step: 1, total: 4, text: '点一下，拧下螺丝', target: 'screw' };
      if (game.boxesCleared === 0) return { step: 2, total: 4, text: '同色螺丝飞进同色盒', target: 'box' };
      if (dropped === 0) return { step: 3, total: 4, text: '拆光螺丝，图案就掉落', target: 'boxfill' };
      return { step: 4, total: 4, text: '继续拆光所有图案就过关', target: 'screw' };
    }
    if (id === 2 && tempTotal() > 0 && game.boxesCleared === 0) return { step: 0, total: 0, text: '没有同色盒？先放暂存槽', target: 'slot' };
    if (tempTotal() >= 4) return { step: 0, total: 0, text: '暂存槽满 5 个就爆槽啦', target: 'slot' };
    return null;
  }
  function tutorialHint() {
    var info = tutorialInfo();
    return info ? info.text : null;
  }
  // ---------- 输入 ----------
  var canvas, ctx;
  var view = { scale: 1, ox: 0, oy: 0, cssW: 360, cssH: 640 };
  function getSafeInsets() {
    var el = document.getElementById('safe');
    if (!el) return { t: 0, r: 0, b: 0, l: 0 };
    var cs = window.getComputedStyle(el);
    return {
      t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0,
      b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0
    };
  }
  function resize() {
    var vv = window.visualViewport;
    var w = vv ? vv.width : window.innerWidth;
    var h = vv ? vv.height : window.innerHeight;
    var si = getSafeInsets();
    var availW = Math.max(100, w - si.l - si.r);
    var availH = Math.max(100, h - si.t - si.b);
    var scale = Math.min(availW / W, availH / H);
    var cssW = W * scale, cssH = H * scale;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    var cw = Math.round(W * 2), ch = Math.round(H * 2);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    view.scale = scale; view.cssW = cssW; view.cssH = cssH;
    canvas.style.left = Math.round(si.l + (availW - cssW) / 2) + 'px';
    canvas.style.top = Math.round(si.t + (availH - cssH) / 2) + 'px';
    var rect = canvas.getBoundingClientRect();
    view.ox = rect.left; view.oy = rect.top;
  }
  function toLogical(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width * W, y: (e.clientY - rect.top) / rect.height * H };
  }
  function onDown(e) {
    if (activePointerId !== null) return;
    activePointerId = e.pointerId != null ? e.pointerId : 1;
    var p = toLogical(e);
    pointerStart = { x: p.x, y: p.y, t: Date.now(), consumed: false };
    pointerDownPos = { x: p.x, y: p.y };
    try { if (canvas.setPointerCapture) canvas.setPointerCapture(activePointerId); } catch (ex) {}
    e.preventDefault();
    audioUnlock();
    // 对局/标题/弹层中触摸按下即触发（不等抬手），彻底消除点击与解锁等待；地图无弹层时保留抬手以支持左右滑动切章
    if (screen === 'play' || screen === 'title' || overlay) {
      pointerStart.consumed = true;
      handleTap(p.x, p.y);
    }
  }
  function onUp(e) {
    var pid = e.pointerId != null ? e.pointerId : 1;
    if (activePointerId !== pid) return;
    activePointerId = null;
    var ps = pointerStart;
    if (!ps) return;
    var p = toLogical(e);
    var dt = Date.now() - ps.t;
    var dist = Math.hypot(p.x - ps.x, p.y - ps.y);
    pointerStart = null; pointerDownPos = null;
    if (ps.consumed) return;
    // 地图左右滑动切章
    if (screen === 'map' && !overlay && Math.abs(p.x - ps.x) > 40 && Math.abs(p.y - ps.y) < 44 && Math.abs(p.x - ps.x) > Math.abs(p.y - ps.y)) {
      var dir = p.x < ps.x ? 1 : -1;
      var np = clamp(chapterPage + dir, 1, 5);
      if (np !== chapterPage) { chapterPage = np; save.mapChapter = np; persist(); }
      return;
    }
    if (dt > 450 || dist > 14) return;
    handleTap(p.x, p.y);
    e.preventDefault();
  }
  function handleTap(x, y) {
    for (var i = buttons.length - 1; i >= 0; i--) {
      var b = buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { toast = null; b.fn(); return; }
    }
    if (paused) return;
    if (screen !== 'play' || overlay || !game) return;
    if (game.meltMode) {
      var best = -1, bd = 1e9;
      for (var s = 0; s < game.meta.n; s++) {
        if (game.removed[s]) continue;
        var sc = game.meta.screws[s];
        var d = Math.hypot(x - sc.x, y - sc.y);
        if (d < CFG.HIT_R + 6 && d < bd) { bd = d; best = s; }
      }
      if (best >= 0) { applyMelt(best); return; }
      game.meltMode = false; showToast('已取消熔玻璃');
      return;
    }
    if (y < 214 || y > 566) return;
    var pick = -1, pd = 1e9, pickZ = -1e9, blockedPick = -1, bd = 1e9;
    for (var k = 0; k < game.meta.n; k++) {
      if (game.removed[k]) continue;
      var sc2 = game.meta.screws[k];
      var dd = Math.hypot(x - sc2.x, y - sc2.y);
      if (dd > CFG.HIT_R) continue;
      if (screwTopmost(k)) {
        var scz = game.meta.components[sc2.comp].z || 0;
        // 重叠螺丝：距离相近时优先点视觉上更上层（后绘制）的那颗
        if (dd < pd - 0.5 || (Math.abs(dd - pd) <= 0.5 && scz >= pickZ)) { pd = dd; pick = k; pickZ = scz; }
      } else if (dd < bd) { bd = dd; blockedPick = k; }
    }
    if (pick >= 0) tryPickScrew(pick);
    else if (blockedPick >= 0) tryPickScrew(blockedPick);
  }

  // ---------- 绘制 ----------
  function drawBackground() {
    if (!bgCache) {
      var cv = document.createElement('canvas');
      cv.width = W * 2; cv.height = H * 2;
      var c = cv.getContext('2d');
      c.setTransform(2, 0, 0, 2, 0, 0);
      var realCtx = ctx;
      ctx = c;
      try { drawBackgroundRaw(); } finally { ctx = realCtx; }
      bgCache = cv;
    }
    ctx.drawImage(bgCache, 0, 0, W, H);
  }

  function drawBackgroundRaw() {
    ctx.save();
    var bgv3 = pickImg(['bg_light_v3', 'bg_light']);
    if (bgv3) {
      var iw3 = bgv3.width, ih3 = bgv3.height, sc3 = Math.max(W / iw3, H / ih3);
      ctx.drawImage(bgv3, (W - iw3 * sc3) / 2, (H - ih3 * sc3) / 2, iw3 * sc3, ih3 * sc3);
      ctx.restore(); return;
    }
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#98CDF2'); g.addColorStop(0.35, '#ACD6F6');
    g.addColorStop(0.7, '#C5E0F7'); g.addColorStop(1, '#9CCEF1');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 斜向光束
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.moveTo(0, 492); ctx.lineTo(544, 352); ctx.lineTo(258, 816); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(380, 750); ctx.lineTo(637, 344); ctx.lineTo(688, 364); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 1134); ctx.lineTo(431, 771); ctx.lineTo(330, 985); ctx.closePath(); ctx.fill();
    ctx.restore();
    // 工具剪影
    ctx.save();
    ctx.strokeStyle = 'rgba(52,125,193,0.12)'; ctx.fillStyle = 'rgba(52,125,193,0.10)';
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    // 左上扳手
    ctx.save(); ctx.translate(37, 300); ctx.rotate(0.7);
    ctx.beginPath(); ctx.moveTo(-14,-22); ctx.lineTo(-8,-2); ctx.lineTo(8,-2); ctx.lineTo(14,-22);
    ctx.stroke(); ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,42); ctx.stroke(); ctx.restore();
    // 右上扳手
    ctx.save(); ctx.translate(334, 286); ctx.rotate(-0.6);
    ctx.beginPath(); ctx.moveTo(-13,-20); ctx.lineTo(-8,-2); ctx.lineTo(8,-2); ctx.lineTo(13,-20);
    ctx.stroke(); ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,38); ctx.stroke(); ctx.restore();
    // 左下螺丝刀
    ctx.save(); ctx.translate(44, 500); ctx.rotate(-0.7);
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7,28); ctx.lineTo(7,28); ctx.lineTo(0,46); ctx.closePath(); ctx.fill(); ctx.restore();
    // 右下齿轮
    ctx.save(); ctx.translate(328, 486);
    for (var ti = 0; ti < 8; ti++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-4, -30, 8, 12); }
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
    // 星点
    ctx.save();
    var stars = [[563, 1109, 11], [681, 514, 9], [112, 414, 7], [76, 1103, 13], [300, 330, 6], [230, 620, 5]];
    stars.forEach(function (st) {
      var sx = st[0] * W / 720, sy = st[1] * H / 1280, sr = st[2] * 0.9;
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr); ctx.quadraticCurveTo(sx + sr * 0.12, sy - sr * 0.12, sx + sr, sy);
      ctx.quadraticCurveTo(sx + sr * 0.12, sy + sr * 0.12, sx, sy + sr);
      ctx.quadraticCurveTo(sx - sr * 0.12, sy + sr * 0.12, sx - sr, sy);
      ctx.quadraticCurveTo(sx - sr * 0.12, sy - sr * 0.12, sx, sy - sr);
      ctx.fill();
    });
    ctx.restore();
    ctx.restore();
  }

  function drawScrew(x, y, colorIdx, r, opts) {
    opts = opts || {};
    var name = (game && game.meta.colorNames[colorIdx]) || COLOR_NAMES[colorIdx];
    var gray = !!opts.gray;
    var sImg = gray ? IMG['screw_gray'] : IMG['screw_' + name];
    // 无旋转/无透明度变化的绝大多数静态螺丝走快速路径，省去每颗 save/restore
    if (sImg && opts.alpha == null && !opts.rot) {
      var sdFast = r * 2.5;
      ctx.drawImage(sImg, x - sdFast / 2, y - sdFast / 2, sdFast, sdFast);
      return;
    }
    var col = COLORS[name] || COLORS.green;
    var hi = gray ? '#D8DCE4' : col.light;
    var mid = gray ? '#AEB4BF' : col.main;
    var low = gray ? '#6E7682' : col.dark;
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    if (opts.rot) { ctx.translate(x, y); ctx.rotate(opts.rot); ctx.translate(-x, -y); }
    if (sImg) {
      var sd = r * 2.5;
      ctx.drawImage(sImg, x - sd / 2, y - sd / 2, sd, sd);
      ctx.restore(); return;
    }
    // 底部投影
    ctx.fillStyle = 'rgba(30,60,100,0.28)';
    ctx.beginPath(); ctx.ellipse(x + 1, y + r * 0.82, r * 1.02, r * 0.46, 0, 0, Math.PI * 2); ctx.fill();
    // 金属外圈
    ctx.fillStyle = low;
    ctx.beginPath(); ctx.arc(x, y, r * 1.03, 0, Math.PI * 2); ctx.fill();
    // 圆头渐变
    var g = ctx.createLinearGradient(x - r * 0.4, y - r, x + r * 0.5, y + r);
    g.addColorStop(0, hi); g.addColorStop(0.42, mid); g.addColorStop(1, mid);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 0.94, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.stroke();
    // 左上高光弧
    ctx.strokeStyle = gray ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.72)';
    ctx.lineWidth = Math.max(1.5, r * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.72, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke();
    // 十字槽
    ctx.strokeStyle = low;
    ctx.lineCap = 'round'; ctx.lineWidth = r * 0.34;
    var a = r * 0.48;
    ctx.beginPath(); ctx.moveTo(x - a, y); ctx.lineTo(x + a, y); ctx.moveTo(x, y - a); ctx.lineTo(x, y + a); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.moveTo(x - a, y + r * 0.12); ctx.lineTo(x + a, y + r * 0.12); ctx.moveTo(x + r * 0.12, y - a); ctx.lineTo(x + r * 0.12, y + a); ctx.stroke();
    ctx.restore();
  }

  function drawCompShapeLocal(s, c, gray) {
    var sh = SHAPES[c.shape];
    var base = sh ? sh.poly : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    var w = c.w, h = c.h;
    var poly = base.map(function (p) { return [p[0] * w, p[1] * h]; });
    var fill = COMP_FILLS[c.fill % COMP_FILLS.length];
    function path() {
      s.beginPath();
      for (var i = 0; i < poly.length; i++) { if (i === 0) s.moveTo(poly[i][0], poly[i][1]); else s.lineTo(poly[i][0], poly[i][1]); }
      s.closePath();
    }
    s.save();
    // 1) 柔和投影
    s.save();
    s.translate(3, 13);
    s.shadowColor = 'rgba(41,74,111,0.30)'; s.shadowBlur = 9; s.shadowOffsetY = 2;
    path(); s.fillStyle = 'rgba(41,74,111,0.24)'; s.fill();
    s.restore();
    // 2) 3D 厚度侧面（向下偏移）
    var thick = 8;
    s.save();
    s.translate(0, thick);
    path();
    s.lineJoin = 'round'; s.lineCap = 'round';
    s.strokeStyle = '#FFFFFF'; s.lineWidth = 9; s.stroke();
    s.fillStyle = fill.dark; s.fill();
    s.strokeStyle = 'rgba(109,117,136,0.55)'; s.lineWidth = 2; s.stroke();
    s.restore();
    // 3) 顶面
    path();
    s.save();
    s.shadowColor = 'rgba(41,74,111,0.16)'; s.shadowBlur = 4; s.shadowOffsetY = 1;
    s.fillStyle = fill.main; s.fill();
    s.restore();
    var g = s.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, fill.light); g.addColorStop(0.45, fill.main); g.addColorStop(1, fill.main);
    s.fillStyle = g; s.fill();
    // 4) 高光条（裁剪在轮廓内）
    s.save(); s.clip();
    s.globalAlpha = 0.20; s.fillStyle = '#FFFFFF';
    var bands = [[-w * 0.35, -h * 0.75, w * 0.26], [-w * 0.02, -h * 0.75, w * 0.14], [w * 0.20, -h * 0.75, w * 0.30]];
    bands.forEach(function (b) {
      s.beginPath();
      s.moveTo(b[0], b[1]); s.lineTo(b[0] + b[2], b[1]);
      s.lineTo(b[0] + b[2] - h * 0.55, b[1] + h * 1.6); s.lineTo(b[0] - h * 0.55, b[1] + h * 1.6);
      s.closePath(); s.fill();
    });
    // 底部微暗
    var sg = s.createLinearGradient(0, 0, 0, h / 2);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(60,30,60,0.10)');
    s.fillStyle = sg; s.fillRect(-w / 2, -h / 2, w, h);
    if (gray) { s.globalAlpha = 0.62; s.fillStyle = '#C3D2DE'; s.fillRect(-w / 2, -h / 2, w, h); }
    s.restore();
    // 5) 白色粗描边
    path();
    s.lineJoin = 'round'; s.lineCap = 'round';
    s.strokeStyle = gray ? 'rgba(255,255,255,0.78)' : '#FFFFFF';
    s.lineWidth = 8; s.stroke();
    s.strokeStyle = 'rgba(255,255,255,0.45)'; s.lineWidth = 2; s.stroke();
    s.restore();
  }
  // 组件原画按 manifest face 区域（四周 10 逻辑 px 描边/阴影留白）对齐实例矩形
  function compArtRect(cImg, w, h) {
    var aw = cImg.width / 2, ah = cImg.height / 2;
    var fw = Math.max(1, aw - 20), fh = Math.max(1, ah - 20);
    var sx = w / fw, sy = h / fh;
    return { x: -w / 2 - 10 * sx, y: -h / 2 - 10 * sy, w: aw * sx, h: ah * sy };
  }

  function buildCompSprites(meta) {
    var pad = 24, sprites = [];
    meta.components.forEach(function (c) {
      var cw = Math.ceil((c.w + pad * 2) * 2), ch = Math.ceil((c.h + pad * 2) * 2);
      var tone = COMP_TONES[(c.fill || 0) % COMP_TONES.length];
      var cImg = pickImg(['comp_' + c.shape + '_' + tone]);
      function make(gray) {
        var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
        var s = cv.getContext('2d');
        s.setTransform(2, 0, 0, 2, 0, 0);
        s.translate(pad + c.w / 2, pad + c.h / 2);
        if (cImg) {
          // art sprite 含白边与立体侧面：face 精确对齐组件多边形，避免小组件外扩导致遮挡/位置错位
          var ar = compArtRect(cImg, c.w, c.h);
          s.drawImage(cImg, ar.x, ar.y, ar.w, ar.h);
          if (gray) {
            s.globalCompositeOperation = 'source-atop';
            s.fillStyle = 'rgba(195,210,222,0.62)';
            s.fillRect(-c.w / 2 - pad, -c.h / 2 - pad, c.w + pad * 2, c.h + pad * 2);
            s.globalCompositeOperation = 'source-over';
          }
        } else {
          drawCompShapeLocal(s, c, gray);
        }
        return cv;
      }
      sprites.push({ bright: make(false), gray: make(true), pad: pad, w: c.w, h: c.h });
    });
    return sprites;
  }

  function drawCompShape(c, fillIdx, opts) {
    opts = opts || {};
    var poly = game.meta.compPolys[c.id];
    if (!poly || poly.length < 3) return;
    var fill = COMP_FILLS[fillIdx % COMP_FILLS.length];
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    if (opts.rot || opts.dy) {
      ctx.translate(c.x, c.y + (opts.dy || 0));
      ctx.rotate(opts.rot || 0);
      ctx.translate(-c.x, -c.y);
    }
    // 路径
    ctx.beginPath();
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i];
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    // 阴影
    ctx.save();
    ctx.shadowColor = 'rgba(30,70,110,0.28)';
    ctx.shadowBlur = 8; ctx.shadowOffsetY = 5;
    ctx.fillStyle = fill.main;
    ctx.fill();
    ctx.restore();
    // 渐变填充
    var g = ctx.createLinearGradient(c.x - c.w / 2, c.y - c.h / 2, c.x + c.w / 2, c.y + c.h / 2);
    g.addColorStop(0, fill.light); g.addColorStop(0.5, fill.main); g.addColorStop(1, fill.dark);
    ctx.fillStyle = g;
    ctx.fill();
    // 内部斜向高光条
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#FFFFFF';
    var bx = c.x - c.w / 2, by = c.y - c.h / 2;
    for (var k = 0; k < 2; k++) {
      ctx.beginPath();
      var ox = bx + c.w * (0.05 + k * 0.42);
      ctx.moveTo(ox, by); ctx.lineTo(ox + c.w * 0.2, by);
      ctx.lineTo(ox + c.w * 0.2 - c.h * 0.5, by + c.h); ctx.lineTo(ox - c.h * 0.5, by + c.h);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // 白色粗描边
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.stroke();
    // 内描边柔光
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 被遮挡灰化
    if (opts.gray) {
      ctx.fillStyle = 'rgba(130,150,175,0.42)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();
  }

  function isPendingBoxHole(box, holeIdx) {
    for (var i = 0; i < anims.length; i++) {
      var a = anims[i];
      if (a.type === 'fly' && a.targetBox === box && a.targetHole === holeIdx && timeNow < a.t0 + a.dur) return true;
    }
    return false;
  }
  function isPendingTempSlot(si) {
    for (var i = 0; i < anims.length; i++) {
      var a = anims[i];
      if (a.type === 'fly' && a.targetTemp === si && timeNow < a.t0 + a.dur) return true;
    }
    return false;
  }
  function drawComponentsStatic() {
    if (!game) return;
    var meta = game.meta;
    var order = meta.drawOrder || meta.components;
    for (var oi = 0; oi < order.length; oi++) {
      var c = order[oi];
      if (game.compDropped[c.id]) continue;
      var topmost = compTopmost(c.id);
      var gray = !topmost;
      var sp = game.sprites && game.sprites[c.id];
      if (sp) {
        ctx.drawImage(gray ? sp.gray : sp.bright, c.x - sp.w / 2 - sp.pad, c.y - sp.h / 2 - sp.pad, sp.w + sp.pad * 2, sp.h + sp.pad * 2);
      } else {
        drawCompShape(c, c.fill, { gray: gray });
      }
      var cs = meta.compScrews[c.id];
      for (var si = 0; si < cs.length; si++) {
        var sid = cs[si];
        if (game.removed[sid]) continue;
        var sc = meta.screws[sid];
        drawScrew(sc.x, sc.y, sc.color, CFG.SCREW_R, { gray: gray });
      }
    }
  }

  function drawDroppingComponents() {
    if (!game || !game.compDropAnim.length) return;
    var meta = game.meta;
    var now = timeNow;
    for (var fi = 0; fi < game.compDropAnim.length; fi++) {
      var fx = game.compDropAnim[fi];
      var c = meta.components[fx.comp];
      if (!c) continue;
      var dropT = (now - fx.t0) / fx.dur;
      if (dropT >= 1) continue;
      var dt = clamp(dropT, 0, 1);
      var opts = {
        dy: 24 * easeOut(dt) + 460 * dt * dt,
        rot: (c.id % 2 ? 1 : -1) * 0.22 * dt,
        alpha: 1 - Math.max(0, dt - 0.55) / 0.45
      };
      var sp = game.sprites && game.sprites[c.id];
      if (sp) {
        ctx.save();
        ctx.globalAlpha = opts.alpha;
        ctx.translate(c.x, c.y + opts.dy);
        ctx.rotate(opts.rot);
        ctx.translate(-c.x, -c.y);
        ctx.drawImage(sp.bright, c.x - sp.w / 2 - sp.pad, c.y - sp.h / 2 - sp.pad, sp.w + sp.pad * 2, sp.h + sp.pad * 2);
        ctx.restore();
      } else {
        drawCompShape(c, c.fill, opts);
      }
    }
  }

  function drawComponents() {
    if (!game) return;
    drawComponentsStatic();
    drawDroppingComponents();
    drawRevealFx();
  }

  function drawRevealFx() {
    var now = timeNow;
    for (var j = game.slotFx.length - 1; j >= 0; j--) {
      var sfx = game.slotFx[j];
      var t = (now - sfx.t0) / sfx.dur;
      if (t >= 1) { game.slotFx.splice(j, 1); continue; }
      if (sfx.reveal) {
        ctx.save(); ctx.globalAlpha = (1 - t) * 0.5;
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(sfx.x, sfx.y, 30 + t * 40, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawBox(rect, box, previewColor, previewSlot) {
    var name = box ? game.meta.colorNames[box.color] : null;
    var col = box ? (COLORS[name] || COLORS.green) : { main: '#5FD9BB', dark: '#2F9E88', light: '#B8FFF2' };
    var x = rect.x, y = rect.y, w = rect.w, h = rect.h;
    if (!box) {
      // V5「预告」盒：无视频/广告图标，只预告接下来上架的颜色
      var bpImg = pickImg(['box_preview']);
      var hasPreview = previewColor != null;
      if (bpImg) {
        ctx.save();
        if (!hasPreview) {
          // 队列已空或该激活盒位暂时空置：只画淡化的空盒占位，不显示误导性的「下一盒」
          ctx.globalAlpha = 0.38;
          ctx.drawImage(bpImg, x, y, w, h);
          ctx.restore();
          return;
        }
        ctx.drawImage(bpImg, x, y, w, h);
        var ptImg = pickImg(['preview_tag']);
        if (ptImg) ctx.drawImage(ptImg, x + w / 2 - 24, y + 8, 48, 21);
        drawScrew(x + w / 2, y + 58, previewColor, 13, {});
        ctx.font = 'bold 11px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(20,90,80,0.85)';
        var lab0 = previewSlot === 0 ? '下一盒' : '再下一盒';
        ctx.strokeText(lab0, x + w / 2, y + 80);
        ctx.fillStyle = '#FFFFFF'; ctx.fillText(lab0, x + w / 2, y + 80);
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.fillStyle = 'rgba(30,70,110,0.18)';
      roundRect(ctx, x + 1, y + 5, w, h, 15); ctx.fill();
      // 提手
      ctx.strokeStyle = '#2F9E88'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + w * 0.28, y + 8); ctx.lineTo(x + w * 0.28, y - 4);
      ctx.lineTo(x + w * 0.72, y - 4); ctx.lineTo(x + w * 0.72, y + 8); ctx.stroke();
      ctx.strokeStyle = '#7DEBD2'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x + w * 0.28, y + 7); ctx.lineTo(x + w * 0.28, y - 3);
      ctx.lineTo(x + w * 0.72, y - 3); ctx.lineTo(x + w * 0.72, y + 7); ctx.stroke();
      // 盒体
      var pg = ctx.createLinearGradient(0, y, 0, y + h);
      pg.addColorStop(0, '#A9F3E2'); pg.addColorStop(0.45, '#5FD9BB'); pg.addColorStop(1, '#37A991');
      ctx.fillStyle = pg; roundRect(ctx, x, y, w, h, 15); ctx.fill();
      ctx.strokeStyle = 'rgba(30,110,95,0.45)'; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 15); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; roundRect(ctx, x + 6, y + 6, w - 12, 10, 5); ctx.fill();
      if (hasPreview) {
        // 预告文字
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = 'bold 19px ' + FONT;
        ctx.lineWidth = 4; ctx.strokeStyle = '#1F7A69';
        ctx.strokeText('预告', x + w / 2, y + 34);
        ctx.fillStyle = '#FFFFFF'; ctx.fillText('预告', x + w / 2, y + 34);
        // 下一盒颜色圆点 + 小标签
        var pc = COLORS[game.meta.colorNames[previewColor]] || COLORS.green;
        ctx.fillStyle = pc.main;
        ctx.beginPath(); ctx.arc(x + w / 2, y + 58, 11, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = pc.light;
        ctx.beginPath(); ctx.arc(x + w / 2 - 3, y + 55, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#EFFFFB';
        ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(25,100,88,0.8)';
        var lab = previewSlot === 0 ? '下一盒' : '再下一盒';
        ctx.strokeText(lab, x + w / 2, y + 80);
        ctx.fillText(lab, x + w / 2, y + 80);
      } else {
        ctx.globalAlpha = 0.5;
      }
      ctx.restore();
      return;
    }
    var bImg = box ? pickImg(['box_' + name]) : null;
    if (bImg) {
      ctx.save();
      ctx.drawImage(bImg, x, y, w, h);
      var hs0 = boxHoles(rect, 3);
      for (var bi = 0; bi < hs0.length; bi++) {
        if (bi < box.cap) {
          if (bi < box.occ && !isPendingBoxHole(box, bi)) drawScrew(hs0[bi].x, hs0[bi].y, box.color, 11.5, {});
        } else {
          // 道具扣减容量后：盖住多余的孔，避免仍显示 3 孔造成误判
          ctx.fillStyle = '#F3F4F6';
          ctx.beginPath(); ctx.arc(hs0[bi].x, hs0[bi].y, 10, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore(); return;
    }
    ctx.save();
    // 阴影
    ctx.fillStyle = 'rgba(30,60,100,0.20)';
    roundRect(ctx, x + 1, y + 5, w, h, 14); ctx.fill();
    // 提手
    ctx.strokeStyle = box ? col.dark : '#3E9E90';
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.28, y + 8);
    ctx.lineTo(x + w * 0.28, y - 4);
    ctx.lineTo(x + w * 0.72, y - 4);
    ctx.lineTo(x + w * 0.72, y + 8);
    ctx.stroke();
    ctx.strokeStyle = box ? col.main : '#64E0CB';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.28, y + 7);
    ctx.lineTo(x + w * 0.28, y - 3);
    ctx.lineTo(x + w * 0.72, y - 3);
    ctx.lineTo(x + w * 0.72, y + 7);
    ctx.stroke();
    // 盒体
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, col.light); g.addColorStop(0.45, col.main); g.addColorStop(1, col.dark);
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(40,70,100,0.35)'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 14); ctx.stroke();
    if (box) {
      // 白色内衬
      ctx.fillStyle = '#F3F4F6';
      roundRect(ctx, x + 7, y + 12, w - 14, h - 24, 10); ctx.fill();
      ctx.strokeStyle = col.main; ctx.lineWidth = 2.5;
      roundRect(ctx, x + 7, y + 12, w - 14, h - 24, 10); ctx.stroke();
      var hs = boxHoles(rect, 3);
      for (var i = 0; i < hs.length; i++) {
        var hx = hs[i].x, hy = hs[i].y;
        if (i >= box.cap) {
          ctx.fillStyle = '#F3F4F6';
          ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI * 2); ctx.fill();
        } else if (i < box.occ) {
          if (!isPendingBoxHole(box, i)) drawScrew(hx, hy, box.color, 11.5, {});
        } else {
          var hg = ctx.createRadialGradient(hx - 2, hy - 2, 2, hx, hy, 10);
          hg.addColorStop(0, '#5C5B5E'); hg.addColorStop(1, '#77767A');
          ctx.fillStyle = hg;
          ctx.beginPath(); ctx.arc(hx, hy, 9.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function drawSlot(idx, colorIdx) {
    var p = slotPos(idx);
    var d = p.d, r = d / 2;
    var slImg = pickImg([colorIdx != null ? 'slot_full' : 'slot_empty', 'slot_empty']);
    if (slImg) {
      ctx.save();
      ctx.drawImage(slImg, p.x - r, p.y - r, d, d);
      if (colorIdx != null) drawScrew(p.x, p.y, colorIdx, r * 0.62, {});
      ctx.restore(); return;
    }
    ctx.save();
    ctx.fillStyle = 'rgba(30,60,100,0.18)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.55, r * 0.95, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    // 外圈
    ctx.fillStyle = '#F0F1F3';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#C8CACC'; ctx.lineWidth = 1.8; ctx.stroke();
    // 金属渐变
    var g = ctx.createLinearGradient(p.x, p.y - r, p.x, p.y + r);
    g.addColorStop(0, '#9A9B9C'); g.addColorStop(1, '#BBBCBD');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2); ctx.fill();
    // 内凹
    ctx.fillStyle = '#6E757D';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (colorIdx != null) drawScrew(p.x, p.y, colorIdx, r * 0.72, {});
    ctx.restore();
  }

  function drawPlayHUDContent() {
    // 顶部白色圆角托板
    ctx.save();
    ctx.fillStyle = 'rgba(129,157,177,0.95)';
    roundRect(ctx, -4, -34, W + 8, 254, 26); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, -4, -42, W + 8, 256, 26); ctx.fill();
    // 托板底边柔光
    var tg = ctx.createLinearGradient(0, 206, 0, 214);
    tg.addColorStop(0, 'rgba(185,214,242,0)'); tg.addColorStop(1, 'rgba(185,214,242,0.55)');
    ctx.fillStyle = tg; ctx.fillRect(0, 206, W, 8);
    ctx.restore();
    // 暂停按钮
    ctx.save();
    ctx.fillStyle = '#1A4269';
    ctx.beginPath(); ctx.arc(32, 30, 21, 0, Math.PI * 2); ctx.fill();
    var pg = ctx.createLinearGradient(0, 12, 0, 48);
    pg.addColorStop(0, '#60B6FB'); pg.addColorStop(1, '#3276D5');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(32, 28, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, 24, 18, 6, 21, 3); ctx.fill();
    roundRect(ctx, 34, 18, 6, 21, 3); ctx.fill();
    ctx.restore();
    // 关卡标题胶囊
    ctx.save();
    ctx.fillStyle = '#254576';
    roundRect(ctx, W / 2 - 64, 14, 128, 32, 16); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('第' + game.id + '关', W / 2, 31);
    ctx.restore();
    // 金币显示
    ctx.save();
    var ct = String(save.coins);
    ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    var cw = ctx.measureText(ct).width + 28;
    ctx.fillStyle = 'rgba(37,69,118,0.12)';
    roundRect(ctx, W - 8 - cw, 16, cw, 28, 14); ctx.fill();
    ctx.fillStyle = '#FFD34E'; ctx.beginPath(); ctx.arc(W - 8 - cw + 15, 30, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#D89B1C'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#B07A10'; ctx.font = 'bold 11px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText('★', W - 8 - cw + 15, 31);
    ctx.fillStyle = '#254576'; ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'right';
    ctx.fillText(ct, W - 12, 31);
    ctx.restore();
    // 4 盒位：前 2 位固定为激活盒，后 2 位固定为「预告」盒（避免盒数减少时预告位左移错位）
    var unarrived = [];
    for (var q = game.nextBox; q < game.boxes.length && unarrived.length < 2; q++) {
      if (!game.boxes[q].cleared) unarrived.push(game.boxes[q].color);
    }
    for (var i = 0; i < 4; i++) {
      var rect = boxSlotRect(i);
      if (i < CFG.SHELF) {
        if (i < game.shelf.length) drawBox(rect, game.shelf[i]);
        else drawBox(rect, null, null, -1);
      } else {
        var pv = unarrived[i - CFG.SHELF];
        drawBox(rect, null, pv != null ? pv : null, i - CFG.SHELF);
      }
    }
    // 暂存槽（飞行中的螺丝落位前先不显示，避免重复出现）
    var tempList = game.tempOrder ? game.tempOrder.slice() : [];
    for (var si = 0; si < game.tempSlots; si++) {
      var tc = si < tempList.length ? tempList[si] : null;
      if (tc != null && isPendingTempSlot(si)) tc = null;
      drawSlot(si, tc);
    }
    // 进度纸箱（灰色）+ 进度条 + 百分比
    var bx = 260, by = 168, bw = 38, bh = 34;
    var pImg = pickImg(['progress_box']);
    if (pImg) {
      ctx.save();
      ctx.drawImage(pImg, 286, 154, 36, 28);
      var pct0 = progressPct();
      ctx.fillStyle = '#1E3A6E'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText('进度' + pct0 + '%', 316, 190);
      ctx.fillText('进度' + pct0 + '%', 316, 190);
      // 进度条（V5 切图）
      var trkOk = draw9('progress_track', 284, 198, 64, 9);
      if (!trkOk) { ctx.fillStyle = '#D6E6F5'; roundRect(ctx, 284, 198, 64, 9, 4); ctx.fill(); }
      var fw = 64 * pct0 / 100;
      if (fw > 0.5) {
        var fillOk = pct0 < 100 && fw >= 8 ? draw9('progress_fill', 284, 198, fw, 9) : false;
        if (!fillOk) { ctx.fillStyle = pct0 >= 100 ? '#FFC531' : '#6FD13A'; roundRect(ctx, 284, 198, fw, 9, 4); ctx.fill(); }
      }
      ctx.restore();
    } else {
    ctx.save();
    ctx.fillStyle = 'rgba(30,60,100,0.18)';
    ctx.beginPath(); ctx.ellipse(bx + bw / 2, by + bh - 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    // 箱体
    ctx.fillStyle = '#B9C0C8'; roundRect(ctx, bx + 4, by + 12, bw - 8, bh - 14, 4); ctx.fill();
    ctx.fillStyle = '#D5DBE1'; ctx.beginPath(); ctx.moveTo(bx + 4, by + 12); ctx.lineTo(bx + 12, by + 4); ctx.lineTo(bx + bw - 12, by + 4); ctx.lineTo(bx + bw - 4, by + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#98A2AD'; ctx.beginPath(); ctx.moveTo(bx + 4, by + 12); ctx.lineTo(bx + 12, by + 4); ctx.lineTo(bx + 12, by + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#E4E8EC'; ctx.beginPath(); ctx.moveTo(bx + bw - 4, by + 12); ctx.lineTo(bx + bw - 12, by + 4); ctx.lineTo(bx + bw - 12, by + 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8C97A3'; ctx.lineWidth = 1.5; ctx.strokeRect(bx + 4, by + 12, bw - 8, bh - 14);
    var pct = progressPct();
    ctx.fillStyle = '#182F46'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('进度' + pct + '%', bx - 4, by + bh + 4);
    ctx.restore();
    }
  }

  function drawPlayHUD() {
    buttons.push({ x: 6, y: 6, w: 52, h: 52, fn: function () { if (game) game.meltMode = false; toast = null; paused = true; } });
    drawPlayHUDContent();
    for (var f = game.boxFx.length - 1; f >= 0; f--) {
      var fx = game.boxFx[f];
      var t = (timeNow - fx.t0) / fx.dur;
      if (t >= 1) { game.boxFx.splice(f, 1); continue; }
      ctx.save(); ctx.globalAlpha = (1 - t) * 0.7; ctx.fillStyle = '#FFFFFF';
      var r0 = boxSlotRect(fx.slot || 0);
      roundRect(ctx, r0.x, r0.y, r0.w, r0.h, 14); ctx.fill();
      ctx.restore();
    }
  }

  var TOOL_ITEMS = [
    { key: 'slot', label: '加孔位', fn: useAddSlot, icon: 'slot' },
    { key: 'clear', label: '清空孔位', fn: useClear, icon: 'clear' },
    { key: 'melt', label: '熔玻璃', fn: useMelt, icon: 'melt' }
  ];

  function drawToolFace(it, x, y, pressedItem) {
    // 按钮底板（V5 btn_tool 九宫格）
    var toolOk = draw9('btn_tool', x, y + (pressedItem ? 2 : 0), CFG.ITEM_W, CFG.ITEM_H, SLICE9.btn_tool);
    if (!toolOk) {
      ctx.fillStyle = '#217CBA';
      roundRect(ctx, x, y + 4, CFG.ITEM_W, CFG.ITEM_H, 14); ctx.fill();
      var g = ctx.createLinearGradient(0, y, 0, y + CFG.ITEM_H);
      g.addColorStop(0, '#72E0FF'); g.addColorStop(0.55, '#39C2FA'); g.addColorStop(1, '#35B4F5');
      ctx.fillStyle = g;
      roundRect(ctx, x, y, CFG.ITEM_W, CFG.ITEM_H, 14); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5;
      roundRect(ctx, x + 1.5, y + 1.5, CFG.ITEM_W - 3, CFG.ITEM_H - 3, 12); ctx.stroke();
      ctx.strokeStyle = '#22689B'; ctx.lineWidth = 1.8;
      roundRect(ctx, x - 1, y - 1, CFG.ITEM_W + 2, CFG.ITEM_H + 2, 15); ctx.stroke();
    }
    // 图标
    var ix = x + 25, iy = y + CFG.ITEM_H / 2;
    var iImg = IMG['icon_' + it.icon];
    if (iImg) {
      ctx.drawImage(iImg, ix - 18, iy - 18, 36, 36);
    } else if (it.icon === 'slot') {
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ix, iy, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#246497'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#78859D'; ctx.beginPath(); ctx.arc(ix, iy, 12.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#293B59'; ctx.beginPath(); ctx.arc(ix, iy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8EFA46'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('+1', ix, iy + 1);
    } else if (it.icon === 'clear') {
      ctx.save(); ctx.translate(ix, iy); ctx.rotate(-0.5);
      ctx.fillStyle = '#FF6A12'; ctx.strokeStyle = '#A54114'; ctx.lineWidth = 1.5;
      roundRect(ctx, -4, -19, 8, 18, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFD34E'; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.lineTo(11, 15); ctx.lineTo(-11, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#E89920'; ctx.lineWidth = 1.5;
      for (var b = -2; b <= 2; b++) { ctx.beginPath(); ctx.moveTo(b * 5, 4); ctx.lineTo(b * 6, 14); ctx.stroke(); }
      ctx.restore();
    } else {
      ctx.save(); ctx.translate(ix, iy);
      ctx.fillStyle = '#ABDEED'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(6, -16); ctx.lineTo(6, -8); ctx.lineTo(14, 10); ctx.quadraticCurveTo(17, 16, 10, 16); ctx.lineTo(-10, 16); ctx.quadraticCurveTo(-17, 16, -14, 10); ctx.lineTo(-6, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#264969'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#55CE30'; ctx.beginPath(); ctx.moveTo(-9, 4); ctx.quadraticCurveTo(-4, 7, 0, 4); ctx.quadraticCurveTo(4, 7, 9, 4); ctx.lineTo(12, 11); ctx.quadraticCurveTo(13, 14, 9, 14); ctx.lineTo(-9, 14); ctx.quadraticCurveTo(-13, 14, -12, 11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#DBFFFF'; roundRect(ctx, -8, -19, 16, 4, 2); ctx.fill();
      ctx.fillStyle = '#B0FA60'; ctx.beginPath(); ctx.arc(-4, 10, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(4, 8, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // 文字
    ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#194269';
    ctx.strokeText(it.label, x + 43, iy + 1);
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(it.label, x + 43, iy + 1);
  }

  function buildToolFaceCache(items) {
    itemFaceCache = [];
    for (var i = 0; i < items.length; i++) {
      var cv = document.createElement('canvas');
      cv.width = Math.round(CFG.ITEM_W * 2); cv.height = Math.round(CFG.ITEM_H * 2);
      var c = cv.getContext('2d');
      c.setTransform(2, 0, 0, 2, 0, 0);
      var realCtx = ctx;
      ctx = c;
      try { drawToolFace(items[i], 0, 0, false); } finally { ctx = realCtx; }
      itemFaceCache[i] = cv;
    }
  }

  function drawItemBar() {
    var items = TOOL_ITEMS;
    if (assetsReady && itemFaceCache.length !== items.length) buildToolFaceCache(items);
    var gap = 8;
    var total = 3 * CFG.ITEM_W + 2 * gap;
    var startX = (W - total) / 2;
    var badgeImg = IMG['tool_badge'];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var x = startX + i * (CFG.ITEM_W + gap);
      var y = CFG.ITEM_Y - CFG.ITEM_H / 2;
      var count = save.items[it.key] || 0;
      var pressedItem = !!(pointerDownPos && pointerDownPos.x >= x && pointerDownPos.x <= x + CFG.ITEM_W && pointerDownPos.y >= y && pointerDownPos.y <= y + CFG.ITEM_H);
      ctx.save();
      if (game && game.meltMode && it.key === 'melt') {
        ctx.strokeStyle = '#FFE14D'; ctx.lineWidth = 4;
        roundRect(ctx, x - 3, y - 3, CFG.ITEM_W + 6, CFG.ITEM_H + 6, 15); ctx.stroke();
      }
      if (itemFaceCache[i]) ctx.drawImage(itemFaceCache[i], x, y + (pressedItem ? 2 : 0), CFG.ITEM_W, CFG.ITEM_H);
      else drawToolFace(it, x, y, pressedItem);
      // 数量角标
      var bx = x + CFG.ITEM_W - 8, by = y + 4;
      if (badgeImg) {
        ctx.globalAlpha = count > 0 ? 1 : 0.55;
        ctx.drawImage(badgeImg, bx - 12, by - 12, 24, 24);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = count > 0 ? '#9FEA33' : '#9AA3AE';
        ctx.beginPath(); ctx.arc(bx, by, 10.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#517F26'; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(count), bx, by + 1);
      if (count <= 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        roundRect(ctx, x + 1, y + 1, CFG.ITEM_W - 2, CFG.ITEM_H - 2, 13); ctx.fill();
      }
      ctx.restore();
      (function (fn) {
        buttons.push({ x: x, y: y, w: CFG.ITEM_W, h: CFG.ITEM_H, fn: fn });
      })(it.fn);
    }
  }

  function drawAnims() {
    var now = timeNow;
    for (var i = anims.length - 1; i >= 0; i--) {
      var a = anims[i];
      if (now < a.t0) continue;
      var t = (now - a.t0) / a.dur;
      if (t >= 1) { anims.splice(i, 1); continue; }
      if (a.type === 'fly') {
        var e = easeOut(t);
        var mx = (a.x0 + a.x1) / 2, my = Math.min(a.y0, a.y1) - 70;
        var x = (1 - e) * (1 - e) * a.x0 + 2 * (1 - e) * e * mx + e * e * a.x1;
        var y = (1 - e) * (1 - e) * a.y0 + 2 * (1 - e) * e * my + e * e * a.y1;
        drawScrew(x, y, a.color, CFG.SCREW_R, { rot: e * Math.PI, alpha: t > 0.85 ? (1 - t) / 0.15 : 1 });
      }
    }
    for (var j = game.slotFx.length - 1; j >= 0; j--) {
      var fx = game.slotFx[j];
      var tt = (now - fx.t0) / fx.dur;
      if (tt >= 1) { game.slotFx.splice(j, 1); continue; }
      if (!fx.reveal) {
        ctx.save(); ctx.globalAlpha = (1 - tt) * 0.6; ctx.strokeStyle = '#FFE14D'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(fx.x, fx.y, 12 + tt * 14, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
    }
    // 组件掉落动画清理
    for (var k = game.compDropAnim.length - 1; k >= 0; k--) {
      if ((now - game.compDropAnim[k].t0) / game.compDropAnim[k].dur >= 1) game.compDropAnim.splice(k, 1);
    }
  }
  function drawParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.age += dt;
      if (p.age >= p.life) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
      ctx.save(); ctx.globalAlpha = 1 - p.age / p.life; ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); ctx.restore();
    }
    for (var j = popups.length - 1; j >= 0; j--) {
      var po = popups[j];
      var t = (timeNow - po.t0) / po.dur;
      if (t >= 1) { popups.splice(j, 1); continue; }
      ctx.save(); ctx.globalAlpha = 1 - t * t;
      ctx.font = 'bold ' + (po.size || 16) + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = '#2E5FA8';
      ctx.strokeText(po.text, po.x, po.y - t * 26);
      ctx.fillStyle = po.color || '#FFF';
      ctx.fillText(po.text, po.x, po.y - t * 26);
      ctx.restore();
    }
  }
  function drawHint() {
    if (screen !== 'play' || overlay || paused) return;
    var info = tutorialInfo();
    if (!info) return;
    var hint = info.text;
    ctx.save();
    // 引导目标位置
    var hx = null, hy = null;
    if (info.target === 'screw') {
      for (var si = 0; si < game.meta.n; si++) {
        if (game.removed[si] || !screwTopmost(si)) continue;
        var sw = game.meta.screws[si];
        var match = false;
        for (var bi = 0; bi < game.shelf.length; bi++) {
          var bx0 = game.shelf[bi];
          if (bx0.color === sw.color && bx0.occ < bx0.cap) { match = true; break; }
        }
        if (hx == null || match) { hx = sw.x; hy = sw.y; if (match) break; }
      }
    } else if (info.target === 'box' || info.target === 'boxfill') {
      var bestBox = null;
      for (var bj = 0; bj < game.shelf.length; bj++) {
        var b0 = game.shelf[bj];
        if (info.target === 'boxfill' && b0.occ > 0) { bestBox = b0; break; }
        if (info.target === 'box') {
          for (var sk = 0; sk < game.meta.n; sk++) {
            if (game.removed[sk] || !screwTopmost(sk)) continue;
            if (game.meta.screws[sk].color === b0.color && b0.occ < b0.cap) { bestBox = b0; break; }
          }
          if (bestBox) break;
        }
      }
      if (!bestBox && game.shelf.length) bestBox = game.shelf[0];
      if (bestBox) {
        for (var bq = 0; bq < game.shelf.length; bq++) if (game.shelf[bq] === bestBox) { var br = boxSlotRect(bq); hx = br.x + br.w / 2; hy = br.y + br.h - 8; }
      }
    } else if (info.target === 'slot') {
      var sp = slotPos(0); hx = sp.x; hy = sp.y;
    }
    // 目标高亮环（螺丝/盒位/暂存槽呼吸提示）
    if (hx != null && hy != null) {
      var pulse = 0.5 + 0.5 * Math.sin(timeNow * 3.2);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,214,64,' + (0.45 + pulse * 0.35).toFixed(2) + ')';
      ctx.lineWidth = 3;
      if (info.target === 'box' || info.target === 'boxfill') {
        roundRect(ctx, hx - 43, hy - 83, 86, 94, 16); ctx.stroke();
      } else if (info.target === 'slot') {
        ctx.beginPath(); ctx.arc(hx, hy, 23 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(hx, hy, 22 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    // 手指：指尖贴近目标右下，手掌向外避免遮住螺丝中心
    var hand = pickImg(['guide_hand', 'tutorial_hand']);
    if (hand && hx != null) {
      var bob = Math.sin(timeNow * 3.2) * 2.5;
      if (info.target === 'screw') ctx.drawImage(hand, hx + 2, hy + 6 + bob, 32, 39);
      else ctx.drawImage(hand, hx - 18, hy - 46 + bob, 32, 39);
    }
    // 动态气泡：优先放在目标上方/下方，尾巴指向目标
    ctx.font = 'bold 14px ' + FONT;
    var tw = ctx.measureText(hint).width;
    var bw = tw + 34, bh = 32;
    var bx, by;
    if (hx != null && hy != null && hy > 220) {
      bx = clamp(hx - bw / 2, 12, W - 12 - bw);
      by = hy - 84;
      if (by < 222) by = Math.min(552, hy + 46);
    } else {
      bx = clamp((hx != null ? hx : W / 2) - bw / 2, 12, W - 12 - bw);
      by = 238;
    }
    var cxB = bx + bw / 2, cyB = by + bh / 2;
    // 阴影 + 气泡
    ctx.fillStyle = 'rgba(15,45,90,0.25)';
    roundRect(ctx, bx, by + 4, bw, bh, 16); ctx.fill();
    ctx.fillStyle = 'rgba(31,78,140,0.95)';
    roundRect(ctx, bx, by, bw, bh, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    roundRect(ctx, bx + 1, by + 1, bw - 2, bh - 2, 15); ctx.stroke();
    // 尾巴
    if (hx != null && hy != null) {
      var tx = clamp(hx, bx + 18, bx + bw - 18);
      ctx.fillStyle = 'rgba(31,78,140,0.95)';
      ctx.beginPath();
      if (hy > by + bh) { ctx.moveTo(tx - 8, by + bh - 2); ctx.lineTo(tx + 8, by + bh - 2); ctx.lineTo(tx, by + bh + 9); }
      else { ctx.moveTo(tx - 8, by + 2); ctx.lineTo(tx + 8, by + 2); ctx.lineTo(tx, by - 9); }
      ctx.closePath(); ctx.fill();
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(hint, bx + bw / 2, by + bh / 2 + 1);
    // 步骤点 + 跳过（仅 L1 首次教学）
    if (info.total > 0) {
      for (var d = 0; d < info.total; d++) {
        ctx.beginPath(); ctx.arc(W / 2 - 21 + d * 14, 228, 3, 0, Math.PI * 2);
        ctx.fillStyle = d < info.step ? '#FFC531' : 'rgba(255,255,255,0.8)'; ctx.fill();
        ctx.strokeStyle = 'rgba(30,90,150,0.4)'; ctx.lineWidth = 1; ctx.stroke();
      }
      drawSmallBtn(298, 504, 46, 28, '跳过', function () {
        save.flags.tutorialDone = true; persist();
      }, 'btn_pale');
    }
    ctx.restore();
  }
  function drawToast() {
    if (!toast) return;
    if (timeNow > toast.until) { toast = null; return; }
    ctx.save();
    ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = ctx.measureText(toast.text).width;
    var bx = W / 2 - tw / 2 - 14, by = (screen !== 'play' || overlay) ? 548 : 520, bw = tw + 28, bh = 28;
    ctx.fillStyle = 'rgba(30,60,110,0.85)';
    roundRect(ctx, bx, by, bw, bh, 14); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(toast.text, W / 2, by + bh / 2 + 1);
    ctx.restore();
  }

  function drawBigButton(x, y, w, h, label, fn, c1, c2, imgKey) {
    ctx.save();
    var key = v5BtnKey(imgKey);
    var pressed = !!(pointerDownPos && pointerDownPos.x >= x && pointerDownPos.x <= x + w && pointerDownPos.y >= y && pointerDownPos.y <= y + h);
    var img = pickImg([key + (pressed ? '_down' : '')]) || pickImg([key]);
    var oy = pressed ? 2 : 0;
    if (img) {
      if (!draw9(key + (pressed && pickImg([key + '_down']) ? '_down' : ''), x, y + oy, w, h, SLICE9[key])) ctx.drawImage(img, x, y + oy, w, h);
    } else {
      var fbPair = { btn_green: ['#8FE85A', '#4FB62A'], btn_blue: ['#5BB8FF', '#2E7BD6'], btn_danger: ['#FF8A80', '#D8453A'], btn_muted: ['#D9E2EC', '#B9C6D4'], btn_pale: ['#FFFFFF', '#EAF4FF'] }[key] || [c1 || '#5BB8FF', c2 || '#2E7BD6'];
      ctx.fillStyle = 'rgba(20,50,90,0.25)';
      roundRect(ctx, x, y + 5, w, h, h / 2); ctx.fill();
      var g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, fbPair[0]); g.addColorStop(1, fbPair[1]);
      ctx.fillStyle = g;
      roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
    }
    var fs = Math.round(Math.min(h * 0.42, (w - 22) / Math.max(1, label.length)));
    ctx.font = 'bold ' + Math.max(11, fs) + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var strokeMap = { btn_green: '#2F7A1C', btn_blue: '#14508F', btn_danger: '#A6322B', btn_pale: null, btn_muted: '#6B7C90' };
    var dark = (key === 'btn_pale' || key === 'btn_muted');
    if (dark) {
      ctx.fillStyle = key === 'btn_muted' ? '#7A8CA0' : '#2E5FA8';
      ctx.fillText(label, x + w / 2, y + h / 2 + 1 + oy);
    } else {
      ctx.lineWidth = 4; ctx.strokeStyle = strokeMap[key] || '#14508F';
      ctx.strokeText(label, x + w / 2, y + h / 2 + 1 + oy);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, x + w / 2, y + h / 2 + 1 + oy);
    }
    ctx.restore();
    if (!suppressButtons) buttons.push({ x: x, y: y, w: w, h: h, fn: fn });
  }
  function drawSmallBtn(x, y, w, h, label, fn, styleKey) {
    ctx.save();
    var navImg = null;
    if (label === '‹') navImg = pickImg(['nav_back']);
    else if (label === '×') navImg = pickImg(['nav_close']);
    if (navImg) {
      var side = Math.min(w, h);
      var pressedNav = !!(pointerDownPos && pointerDownPos.x >= x && pointerDownPos.x <= x + w && pointerDownPos.y >= y && pointerDownPos.y <= y + h);
      ctx.drawImage(navImg, x + (w - side) / 2, y + (h - side) / 2 + (pressedNav ? 1 : 0), side, side);
    } else {
      var key = v5BtnKey(styleKey || 'btn_pale');
      var pressed = !!(pointerDownPos && pointerDownPos.x >= x && pointerDownPos.x <= x + w && pointerDownPos.y >= y && pointerDownPos.y <= y + h);
      var useDown = pressed && !!pickImg([key + '_down']);
      var ok9 = draw9(key + (useDown ? '_down' : ''), x, y + (pressed ? 2 : 0), w, h, SLICE9[key]);
      if (!ok9) {
        var fbBg = { btn_green: '#6FD13A', btn_blue: '#2E9BFF', btn_danger: '#FF6B5E', btn_muted: '#C9D6E4' }[key] || '#FFFFFF';
        var fbBd = { btn_green: '#3FA51E', btn_blue: '#1B6FD0', btn_danger: '#D8453A', btn_muted: '#9FB2C8' }[key] || '#B9D6F2';
        ctx.fillStyle = fbBg;
        roundRect(ctx, x, y + (pressed ? 2 : 0), w, h, 12); ctx.fill();
        ctx.strokeStyle = fbBd; ctx.lineWidth = 2;
        roundRect(ctx, x, y + (pressed ? 2 : 0), w, h, 12); ctx.stroke();
      }
      var whiteText = (key === 'btn_green' || key === 'btn_blue' || key === 'btn_danger');
      var fs = Math.min(key === 'btn_pale' ? 15 : 16, Math.max(11, (w - 16) / Math.max(1, label.length) * 1.35));
      ctx.font = 'bold ' + Math.round(fs) + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var oy = pressed ? 2 : 0;
      if (whiteText) {
        var smap = { btn_green: '#2F7A1C', btn_blue: '#14508F', btn_danger: '#A6322B' };
        ctx.lineWidth = 3.5; ctx.strokeStyle = smap[key] || '#14508F';
        ctx.strokeText(label, x + w / 2, y + h / 2 + 1 + oy);
        ctx.fillStyle = '#FFFFFF';
      } else if (key === 'btn_muted') ctx.fillStyle = '#7A8CA0';
      else ctx.fillStyle = '#2E5FA8';
      ctx.fillText(label, x + w / 2, y + h / 2 + 1 + oy);
    }
    ctx.restore();
    if (!suppressButtons) buttons.push({ x: x, y: y, w: w, h: h, fn: fn });
  }
  function drawStar(x, y, r, full) {
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rad = i % 2 === 0 ? r : r * 0.45;
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (full) {
      var g = ctx.createLinearGradient(0, y - r, 0, y + r);
      g.addColorStop(0, '#FFF3A0'); g.addColorStop(0.5, '#FFD028'); g.addColorStop(1, '#F09A00');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#C87800'; ctx.lineWidth = Math.max(1, r * 0.14); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(190,205,220,0.6)'; ctx.fill();
      ctx.strokeStyle = 'rgba(140,165,195,0.7)'; ctx.lineWidth = Math.max(1, r * 0.12); ctx.stroke();
    }
    ctx.restore();
  }

  function makeSingleSprite(d) {
    var pad = 10;
    var cv = document.createElement('canvas');
    cv.width = Math.ceil((d.w + pad * 2) * 2); cv.height = Math.ceil((d.h + pad * 2) * 2);
    var s = cv.getContext('2d');
    s.setTransform(2, 0, 0, 2, 0, 0);
    s.translate(pad + d.w / 2, pad + d.h / 2);
    drawCompShapeLocal(s, { shape: d.shape, w: d.w, h: d.h, fill: d.fill }, false);
    return cv;
  }

  function lastMapChapter() {
    if (save.lastPlayed) return clamp(save.lastChapter || Math.ceil(save.lastPlayed / 12), 1, 5);
    return clamp(save.mapChapter || 1, 1, 5);
  }

  function drawTitle() {
    var bg = pickImg(['bg_light_v3', 'bg_light', 'bg_autumn', 'bg']);
    if (bg) {
      var iw = bg.width, ih = bg.height, s = Math.max(W / iw, H / ih);
      ctx.drawImage(bg, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s);
    } else drawBackground();
    // 背景柔光与星点
    ctx.save();
    var rg = ctx.createRadialGradient(W * 0.5, 220, 30, W * 0.5, 300, 320);
    rg.addColorStop(0, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    for (var sp = 0; sp < 14; sp++) {
      var sx = (sp * 73 + 29) % W, sy = 70 + (sp * 97) % 500;
      var tw = 0.35 + 0.35 * Math.sin(timeNow * 1.6 + sp * 1.7);
      ctx.globalAlpha = tw; ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(sx, sy, sp % 3 === 0 ? 2.4 : 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // 设置入口
    var setImg = pickImg(['icon_settings']);
    if (setImg) ctx.drawImage(setImg, 306, 16, 38, 38);
    buttons.push({ x: 300, y: 10, w: 48, h: 48, fn: function () { toolboxBack = null; overlay = 'settings'; } });
    // 标题 Logo
    var logo = pickImg(['logo', 'logo_title']);
    if (logo) {
      var lw = 310, lh = lw * (logo.height / logo.width);
      ctx.drawImage(logo, (W - lw) / 2, 80, lw, lh);
    } else {
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 42px ' + FONT;
      ctx.lineWidth = 10; ctx.strokeStyle = '#2E5FA8';
      ctx.strokeText('结束螺丝钉', W / 2, 140);
      var g = ctx.createLinearGradient(0, 110, 0, 170);
      g.addColorStop(0, '#FFF3B0'); g.addColorStop(1, '#FFB21E');
      ctx.fillStyle = g; ctx.fillText('结束螺丝钉', W / 2, 140);
      ctx.restore();
    }
    ctx.save();
    ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(46,95,168,0.85)';
    ctx.strokeText('拧掉螺丝 · 拆掉图案 · 层层揭开', W / 2, 178);
    ctx.fillStyle = '#FFFFFF'; ctx.fillText('拧掉螺丝 · 拆掉图案 · 层层揭开', W / 2, 178);
    ctx.restore();
    // 主视觉柔光
    var glowImg = pickImg(['decor_glow']);
    if (glowImg) {
      ctx.save(); ctx.globalAlpha = 0.65;
      ctx.drawImage(glowImg, W / 2 - 120, 206, 240, 240);
      ctx.restore();
    }
    // 主视觉组件（缓慢漂浮 + 螺丝）
    var bob = function (ph) { return Math.sin(timeNow * 1.5 + ph) * 3; };
    var decoTones = ['pink', 'mint', 'sky'];
    var deco = [
      { shape: 'cloud', x: 104, y: 286 + bob(0), w: 146, h: 104, tone: 0, phase: 0 },
      { shape: 'heart', x: 256, y: 314 + bob(1.7), w: 124, h: 114, tone: 1, phase: 1.7 },
      { shape: 'teardrop', x: 120, y: 382 + bob(3.1), w: 98, h: 104, tone: 2, phase: 3.1 }
    ];
    deco.forEach(function (d, di) {
      var cImg = pickImg(['comp_' + d.shape + '_' + decoTones[di]]);
      ctx.save();
      ctx.fillStyle = 'rgba(30,70,130,0.16)';
      ctx.beginPath(); ctx.ellipse(d.x, d.y + d.h * 0.42, d.w * 0.36, 7, 0, 0, Math.PI * 2); ctx.fill();
      if (cImg) { var arT = compArtRect(cImg, d.w, d.h); ctx.drawImage(cImg, d.x + arT.x, d.y + arT.y, arT.w, arT.h); }
      else {
        var sp2 = makeSingleSprite({ shape: d.shape, w: d.w, h: d.h, fill: d.tone });
        ctx.drawImage(sp2, d.x - d.w / 2 - 10, d.y - d.h / 2 - 10, d.w + 20, d.h + 20);
      }
      ctx.restore();
    });
    var decoScrews = [
      { x: 78, y: 278 + bob(0), c: 4 }, { x: 120, y: 264 + bob(0), c: 1 }, { x: 124, y: 304 + bob(0), c: 3 },
      { x: 232, y: 300 + bob(1.7), c: 2 }, { x: 276, y: 326 + bob(1.7), c: 0 }, { x: 252, y: 348 + bob(1.7), c: 4 },
      { x: 104, y: 370 + bob(3.1), c: 1 }, { x: 134, y: 398 + bob(3.1), c: 3 }
    ];
    decoScrews.forEach(function (s) { drawScrew(s.x, s.y, s.c, 14.5, {}); });
    // 统计胶囊
    var totalStars = 0, cleared = 0;
    for (var id = 1; id <= LEVELS.length; id++) if (save.stars[id]) { totalStars += save.stars[id]; cleared++; }
    ctx.save();
    drawPanel('panel_pill', 54, 420, 252, 48);
    ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1E3A6E';
    ctx.fillText('已通关 ' + cleared + '/' + LEVELS.length, 108, 445);
    ctx.fillStyle = '#C9E6FB'; ctx.fillRect(152, 432, 1, 24); ctx.fillRect(236, 432, 1, 24);
    var stImg = pickImg(['star_full']);
    if (stImg) ctx.drawImage(stImg, 163, 434, 22, 22);
    ctx.fillStyle = '#1E3A6E'; ctx.textAlign = 'left'; ctx.fillText(totalStars + '/180', 189, 445);
    var cnImg = pickImg(['coin_gold', 'coin']);
    if (cnImg) ctx.drawImage(cnImg, 244, 434, 22, 22);
    ctx.textAlign = 'left'; ctx.fillText(String(save.coins), 268, 445);
    ctx.restore();
    // 主按钮（绿色）：有通关记录时继续上次关卡；次按钮进入关卡选择
    var lastId = clamp(save.lastPlayed || save.lastLevel || 1, 1, LEVELS.length || 60);
    var hasProgress = cleared > 0;
    drawBigButton(56, 492, 248, 60, hasProgress ? ('继续第 ' + lastId + ' 关') : '开始游戏', function () {
      if (hasProgress) {
        screen = 'play'; overlay = null; paused = false; newGame(lastId);
      } else {
        screen = 'map'; overlay = null; chapterPage = lastMapChapter();
      }
    }, '#5BB8FF', '#2E7BD6', 'btn_green');
    drawSmallBtn(120, 560, 120, 40, '选择关卡', function () {
      screen = 'map'; overlay = null; chapterPage = lastMapChapter();
    }, 'btn_pale');
  }

  function drawMapContent() {
    var bg = pickImg(['bg_light_v3', 'bg_light', 'bg_autumn', 'bg']);
    if (bg) {
      var iw = bg.width, ih = bg.height, s = Math.max(W / iw, H / ih);
      ctx.drawImage(bg, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s);
    } else drawBackground();
    ctx.save();
    var bgG = ctx.createLinearGradient(0, 0, 0, H);
    bgG.addColorStop(0, 'rgba(236,248,255,0.72)'); bgG.addColorStop(1, 'rgba(214,240,255,0.55)');
    ctx.fillStyle = bgG; ctx.fillRect(0, 0, W, H);
    // 顶栏
    drawSmallBtn(14, 8, 44, 44, '‹', function () { screen = 'title'; overlay = null; });
    ctx.font = 'bold 24px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText('选择关卡', W / 2, 31);
    ctx.fillStyle = '#1E3A6E'; ctx.fillText('选择关卡', W / 2, 31);
    var cnTop = pickImg(['coin_gold', 'coin']);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    roundRect(ctx, 232, 16, 60, 28, 14); ctx.fill();
    if (cnTop) ctx.drawImage(cnTop, 236, 20, 20, 20);
    ctx.font = 'bold 13px ' + FONT; ctx.fillStyle = '#1E3A6E'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(String(save.coins), 260, 31);
    var caseImg = pickImg(['case_icon']);
    if (caseImg) {
      ctx.drawImage(caseImg, 300, 9, 42, 42);
      ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#2E5FA8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('工具箱', 321, 55);
    }
    if (!suppressButtons) buttons.push({ x: 294, y: 6, w: 60, h: 54, fn: function () { toolboxBack = null; overlay = 'toolbox'; } });
    // 章节页签
    for (var ch = 1; ch <= 5; ch++) {
      var bx = 18 + (ch - 1) * 66, by = 68, bw = 60, bh = 36;
      var active = chapterPage === ch;
      var chImg = pickImg([active ? 'chapter_on' : 'chapter_off']);
      if (chImg) ctx.drawImage(chImg, bx - 2, by - 2, bw + 4, bh + 4);
      else {
        ctx.fillStyle = active ? '#F2B233' : 'rgba(255,255,255,0.9)';
        roundRect(ctx, bx, by, bw, bh, 12); ctx.fill();
      }
      ctx.fillStyle = active ? '#FFFFFF' : '#2E5FA8';
      ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (active) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(160,95,0,0.55)'; ctx.strokeText('第' + ch + '章', bx + bw / 2, by + bh / 2 + 1); }
      ctx.fillText('第' + ch + '章', bx + bw / 2, by + bh / 2 + 1);
      (function (c) {
        if (!suppressButtons) buttons.push({ x: bx, y: by - 4, w: bw, h: 44, fn: function () { chapterPage = c; save.mapChapter = c; persist(); } });
      })(ch);
    }
    // 章节条 + 难度标签 + 金币
    var chNames = ['云朵初阶', '糖果阶梯', '枫林叠影', '阁楼深处', '星夜终章'];
    var chTags = ['入门 · 3色 · 2层', '熟练 · 4色 · 2-3层', '进阶 · 5色 · 3-4层', '挑战 · 5色 · 4-5层', '大师 · 6色 · 5-6层'];
    var stripImg = pickImg(['chapter_strip']);
    if (stripImg) ctx.drawImage(stripImg, 14, 110, 332, 42);
    else { ctx.fillStyle = 'rgba(46,155,255,0.85)'; roundRect(ctx, 14, 112, 332, 38, 16); ctx.fill(); }
    ctx.font = 'bold 20px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(20,75,140,0.75)'; ctx.strokeText(chNames[chapterPage - 1], 24, 132);
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(chNames[chapterPage - 1], 24, 132);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    roundRect(ctx, 132, 119, 176, 25, 12); ctx.fill();
    ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#2E5FA8'; ctx.textAlign = 'center';
    ctx.fillText(chTags[chapterPage - 1], 220, 132);
    // 地图托板
    drawPanel('map_tray', 10, 154, 340, 450);
    // 3×4 关卡卡片
    var cardW = 100, cardH = 102;
    var startId = (chapterPage - 1) * 12 + 1;
    var lastPlayed = save.lastPlayed || 0;
    for (var i = 0; i < 12; i++) {
      var id = startId + i;
      var col = i % 3, row = Math.floor(i / 3);
      var nx = 17 + col * 111, ny = 158 + row * 112;
      var stars = save.stars[id] || 0;
      var lv = LEVELS[id - 1];
      var isCur = id === lastPlayed;
      ctx.save();
      var cardImg = pickImg(['card_level']);
      if (cardImg) {
        ctx.drawImage(cardImg, nx - 2, ny - 2, cardW + 4, cardH + 4);
      } else {
        ctx.fillStyle = 'rgba(30,70,110,0.16)'; roundRect(ctx, nx, ny + 4, cardW, cardH, 18); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; roundRect(ctx, nx, ny, cardW, cardH, 18); ctx.fill();
        ctx.strokeStyle = '#B9D6F2'; ctx.lineWidth = 2; roundRect(ctx, nx, ny, cardW, cardH, 18); ctx.stroke();
      }
      if (isCur) {
        ctx.strokeStyle = '#FFC531'; ctx.lineWidth = 3;
        roundRect(ctx, nx + 1, ny + 1, cardW - 2, cardH - 2, 17); ctx.stroke();
      }
      // 编号圆
      var numColor = stars > 0 ? '#4CC38A' : (isCur ? '#FFC531' : '#2E9BFF');
      ctx.fillStyle = numColor;
      ctx.beginPath(); ctx.arc(nx + 18, ny + 20, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = (stars === 0 && isCur) ? '#6B4200' : '#FFFFFF';
      ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(id), nx + 18, ny + 21);
      // 关卡名
      var nm = (lv && lv.name) ? lv.name : ('第' + id + '关');
      ctx.fillStyle = '#1E3A6E'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'left';
      ctx.fillText(nm.slice(0, 5), nx + 34, ny + 21);
      // 三星（V5 rank 切图）
      for (var st = 0; st < 3; st++) {
        var sImg = pickImg([st < stars ? 'rank_full' : 'rank_empty', st < stars ? 'star_full' : 'star_empty']);
        var sx2 = nx + 24 + st * 24, sy2 = ny + 40;
        if (sImg) ctx.drawImage(sImg, sx2, sy2, 24, 24);
        else drawStar(sx2 + 11, sy2 + 11, 9, st < stars);
      }
      // 最佳分（V5 best_chip 衬底）
      var best = save.best[id] || 0;
      var bcImg = pickImg(['best_chip']);
      if (bcImg) ctx.drawImage(bcImg, nx + 9, ny + 72, 82, 21);
      ctx.fillStyle = best > 0 ? '#2E5FA8' : '#93A6BD'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(best > 0 ? ('最佳 ' + best) : '最佳 —', nx + cardW / 2, ny + 83);
      ctx.restore();
      (function (levelId) {
        if (!suppressButtons) buttons.push({ x: nx, y: ny, w: cardW, h: cardH, fn: function () { screen = 'play'; newGame(levelId); } });
      })(id);
    }
    // 底部说明
    ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = 'rgba(46,95,168,0.8)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('60 关全部开放，点任意关卡开始', W / 2, 620);
    ctx.restore();
  }


  function mapSignature() {
    var sig = chapterPage + '|' + save.coins + '|' + (save.lastPlayed || 0) + '|';
    var startId = (chapterPage - 1) * 12 + 1;
    for (var i = 0; i < 12; i++) {
      var id = startId + i;
      sig += (save.stars[id] || 0) + ',' + (save.best[id] || 0) + ';';
    }
    return sig;
  }

  function drawMap() {
    // 注册可点击区域（每帧重建，绘制走缓存）
    buttons.push({ x: 14, y: 8, w: 44, h: 44, fn: function () { screen = 'title'; overlay = null; } });
    buttons.push({ x: 294, y: 6, w: 60, h: 54, fn: function () { toolboxBack = null; overlay = 'toolbox'; } });
    for (var ch = 1; ch <= 5; ch++) {
      (function (c) {
        var bx = 18 + (c - 1) * 66, by = 68, bw = 60, bh = 36;
        buttons.push({ x: bx, y: by - 4, w: bw, h: 44, fn: function () { chapterPage = c; save.mapChapter = c; persist(); } });
      })(ch);
    }
    var cardW = 100, cardH = 102, startId = (chapterPage - 1) * 12 + 1;
    for (var ci = 0; ci < 12; ci++) {
      (function (levelId, nx, ny) {
        buttons.push({ x: nx, y: ny, w: cardW, h: cardH, fn: function () { screen = 'play'; newGame(levelId); } });
      })(startId + ci, 17 + (ci % 3) * 111, 158 + Math.floor(ci / 3) * 112);
    }
    if (!mapCanvas) {
      var cv = document.createElement('canvas');
      cv.width = W * 2; cv.height = H * 2;
      mapCtx = cv.getContext('2d');
      mapCanvas = cv;
      mapKey = '';
    }
    var sig = mapSignature();
    if (sig !== mapKey) {
      mapCtx.setTransform(1, 0, 0, 1, 0, 0);
      mapCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
      var realCtx = ctx;
      ctx = mapCtx;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      suppressButtons = true;
      try { drawMapContent(); } finally { suppressButtons = false; ctx = realCtx; }
      mapKey = sig;
    }
    ctx.drawImage(mapCanvas, 0, 0, W, H);
  }

  function drawWinOverlay(dt) {
    if (!winInfo) return;
    ctx.save();
    ctx.fillStyle = 'rgba(20,40,70,0.72)'; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < confetti.length; i++) {
      var c = confetti[i];
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      if (c.y > H + 30) { c.y = -20; c.x = Math.random() * W; }
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.color;
      if (c.shape === 0) ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      else if (c.shape === 1) { ctx.beginPath(); ctx.moveTo(0, -c.h); ctx.lineTo(c.w, c.h); ctx.lineTo(-c.w, c.h); ctx.closePath(); ctx.fill(); }
      else ctx.fillRect(-c.w / 2, -1.5, c.w, 3);
      ctx.restore();
    }
    var starImg = pickImg(['star_full']);
    var centers = [{ x: W / 2 - 82, y: 226, r: 34 }, { x: W / 2, y: 194, r: 46 }, { x: W / 2 + 82, y: 226, r: 34 }];
    for (var k = 0; k < 3; k++) {
      var full = k < winInfo.stars;
      var pop = clamp((timeNow - winT0 - k * 0.18) / 0.28, 0, 1);
      var sc = pop <= 0 ? 0.01 : (pop < 0.7 ? lerp(0.3, 1.18, easeOut(pop / 0.7)) : lerp(1.18, 1, (pop - 0.7) / 0.3));
      ctx.save();
      ctx.translate(centers[k].x, centers[k].y); ctx.scale(sc, sc);
      var rImg = pickImg([full ? 'rank_full' : 'rank_empty']);
      if (rImg) ctx.drawImage(rImg, -centers[k].r * 1.32, -centers[k].r * 1.32, centers[k].r * 2.64, centers[k].r * 2.64);
      else if (full && starImg) ctx.drawImage(starImg, -centers[k].r * 1.3, -centers[k].r * 1.3, centers[k].r * 2.6, centers[k].r * 2.6);
      else drawStar(0, 0, centers[k].r, full);
      ctx.restore();
    }
    var ribbon = pickImg(['victory_ribbon']);
    if (ribbon) ctx.drawImage(ribbon, W / 2 - 155, 282, 310, 90);
    drawPanel('panel_light', 28, 360, W - 56, 232);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 30px ' + FONT;
    var praise = winInfo.stars >= 3 ? '干得漂亮！' : winInfo.stars === 2 ? '不错哦！' : '过关啦！';
    ctx.lineWidth = 6; ctx.strokeStyle = '#2E5FA8';
    ctx.strokeText(praise, W / 2, 318);
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(praise, W / 2, 318);
    // 关卡行
    ctx.font = 'bold 12px ' + FONT; ctx.fillStyle = '#5B7BA8';
    ctx.fillText('第 ' + game.id + ' 关 · ' + winInfo.levelName, W / 2, 381);
    // 金币胶囊（滚动计数）
    ctx.fillStyle = '#FFF6DC';
    roundRect(ctx, 82, 390, 196, 32, 16); ctx.fill();
    ctx.strokeStyle = '#FFD98A'; ctx.lineWidth = 2; roundRect(ctx, 82, 390, 196, 32, 16); ctx.stroke();
    var wCoin = pickImg(['coin_gold', 'coin']);
    if (wCoin) ctx.drawImage(wCoin, 104, 394, 24, 24);
    var cT = clamp((timeNow - winT0) / 0.45, 0, 1);
    var shownCoin = Math.round(winInfo.coinGain * easeOut(cT));
    ctx.font = 'bold 21px ' + FONT; ctx.fillStyle = '#F08A00'; ctx.textAlign = 'left';
    ctx.fillText('+' + shownCoin, 138, 407);
    if (winInfo.firstClear) {
      ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#D98A00'; ctx.textAlign = 'right';
      ctx.fillText('含首通+20', 268, 407);
    }
    // 得分 + 新纪录
    ctx.font = 'bold 13px ' + FONT; ctx.fillStyle = '#2E5FA8'; ctx.textAlign = 'center';
    var scoreStr = '本关得分 ' + winInfo.score;
    if (winInfo.isNewRecord) {
      ctx.fillText(scoreStr, W / 2 - 24, 434);
      ctx.fillStyle = '#FFC531'; roundRect(ctx, W / 2 + 62, 425, 46, 18, 9); ctx.fill();
      ctx.fillStyle = '#7A4A00'; ctx.font = 'bold 11px ' + FONT; ctx.fillText('新纪录', W / 2 + 85, 435);
    } else {
      ctx.fillText(scoreStr, W / 2, 434);
    }
    // 三星条件 chips
    var st = game.stats;
    var chips = [
      { ok: true, text: '通关' },
      { ok: st.usedRevive === 0 && st.usedMelt === 0, text: '无续命/熔玻璃' },
      { ok: st.usedSlot === 0 && st.usedClear === 0 && game.peakTemp <= 4, text: '零道具·峰值≤4' }
    ];
    ctx.font = 'bold 11px ' + FONT;
    var chipW = [42, 96, 100], gapC = 6;
    var totalW = chipW[0] + chipW[1] + chipW[2] + gapC * 2;
    var cx0 = (W - totalW) / 2;
    for (var ci = 0; ci < chips.length; ci++) {
      var cw = chipW[ci], cy = 446, ch = 18;
      ctx.fillStyle = chips[ci].ok ? '#E6F7E0' : '#EEF2F7';
      roundRect(ctx, cx0, cy, cw, ch, 9); ctx.fill();
      ctx.fillStyle = chips[ci].ok ? '#2F7A1C' : '#7A8CA0';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((chips[ci].ok ? '✓ ' : '✗ ') + chips[ci].text, cx0 + cw / 2, cy + 10);
      cx0 += cw + gapC;
    }
    // 里程碑奖励提示
    if (winInfo.rewards && winInfo.rewards.length) {
      ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#2F9E88';
      ctx.fillText('通关奖励：' + winInfo.rewards.join('、'), W / 2, 474);
    }
    var curLevel = game.id;
    var nextId = curLevel < LEVELS.length ? curLevel + 1 : 1;
    drawBigButton(W / 2 - 92, 484, 184, 48, curLevel < LEVELS.length ? '下一关' : '回关卡', function () {
      if (curLevel < LEVELS.length) newGame(nextId);
      else { screen = 'map'; overlay = null; chapterPage = 5; }
    }, '#5BB8FF', '#2E7BD6', 'btn_green');
    drawSmallBtn(W / 2 - 100, 540, 92, 44, '重玩', function () { newGame(game.id); }, 'btn_pale');
    drawSmallBtn(W / 2 + 8, 540, 92, 44, '关卡', function () { chapterPage = Math.ceil(curLevel / 12); screen = 'map'; overlay = null; }, 'btn_pale');
    ctx.restore();
  }

  function drawFailOverlay() {
    ctx.save();
    ctx.fillStyle = 'rgba(20,40,70,0.55)'; ctx.fillRect(0, 0, W, H);
    var py = 352;
    drawPanel('panel_modal', 26, py, W - 52, 254);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 23px ' + FONT; ctx.fillStyle = '#1E3A6E';
    ctx.fillText(failReason || '暂存槽满啦', W / 2, py + 34);
    var atMaxSlot = game.tempSlots >= CFG.MAX_SLOTS;
    var free = !game.revived && !atMaxSlot;
    var canRevive = !atMaxSlot && (free || save.items.slot > 0);
    // 槽位示意（按当前实际槽数与槽序显示，6/7 槽时自动收紧间距）
    var tempList = game.tempOrder ? game.tempOrder.slice() : [];
    var slotN = game.tempSlots, slotD = slotN > 5 ? 19 : 22;
    var slotGap = slotN > 5 ? 27 : 31;
    var slotStart = W / 2 - (slotN - 1) * slotGap / 2;
    var slotImg = pickImg(['slot_empty']);
    for (var sl = 0; sl < slotN; sl++) {
      var scx = slotStart + sl * slotGap, scy = py + 62;
      if (slotImg) ctx.drawImage(slotImg, scx - slotD / 2, scy - slotD / 2, slotD, slotD);
      else { ctx.fillStyle = '#DCE6F2'; ctx.beginPath(); ctx.arc(scx, scy, slotD * 0.45, 0, Math.PI * 2); ctx.fill(); }
      if (sl < tempList.length) drawScrew(scx, scy, tempList[sl], slotD * 0.3, {});
    }
    ctx.font = 'bold 12px ' + FONT; ctx.fillStyle = '#5B7BA8';
    ctx.fillText(atMaxSlot ? '先清掉同色盒，或重开本关再试' : '先清掉同色盒，或加一个孔位继续', W / 2, py + 86);
    var label = atMaxSlot ? '孔位已达上限' : (free ? '加孔位续命' : (save.items.slot > 0 ? '加孔位续命 ×1' : '库存不足'));
    ctx.save();
    if (!canRevive) ctx.globalAlpha = 0.5;
    drawBigButton(W / 2 - 122, py + 98, 244, 48, label, function () {
      if (game.tempSlots >= CFG.MAX_SLOTS) { showToast('孔位已达上限'); return; }
      if (!game.revived) {
        game.revived = true; game.stats.usedRevive++;
        game.tempSlots++;
        save.stats.revives++;
      } else {
        if (save.items.slot <= 0) return;
        save.items.slot--; game.tempSlots++; game.stats.usedSlot++;
      }
      overlay = null; failReason = ''; persist();
    }, '#5BB8FF', '#2E7BD6', 'btn_green');
    ctx.restore();
    if (!canRevive) buttons.pop();
    ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = free ? '#2F9E88' : (canRevive ? '#5B7BA8' : '#D8453A');
    ctx.fillText(atMaxSlot ? '已拥有最多暂存槽位' : (free ? '本关首次免费' : (canRevive ? ('消耗库存 ×1（剩 ' + save.items.slot + '）') : '库存不足 · 工具箱购买 / 通关第 3 的倍数关获得')), W / 2, py + 157);
    drawSmallBtn(W / 2 - 122, py + 170, 116, 44, '重开本关', function () { newGame(game.id); }, 'btn_blue');
    drawSmallBtn(W / 2 + 6, py + 170, 116, 44, '返回关卡', function () { screen = 'map'; overlay = null; }, 'btn_pale');
    ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#8AA8C8';
    ctx.fillText('也可以先跳过这关，去关卡页选别的', W / 2, py + 236);
    ctx.restore();
  }

  var TOOLBOX = [
    { key: 'slot', name: '加孔位', price: 60, desc: '本关暂存槽 +1', cap: 3 },
    { key: 'clear', name: '清空孔位', price: 80, desc: '清空暂存槽并扣盒孔位', cap: 3 },
    { key: 'melt', name: '熔玻璃', price: 120, desc: '移除 1 颗螺丝并扣盒孔位', cap: 2 }
  ];
  function drawToolboxOverlay() {
    ctx.save();
    ctx.fillStyle = 'rgba(20,40,70,0.55)'; ctx.fillRect(0, 0, W, H);
    var px = 28, py = 110, pw = W - 56, ph = 420;
    drawPanel('panel_modal', px, py, pw, ph);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px ' + FONT; ctx.fillStyle = '#2E5FA8';
    ctx.fillText('工具箱', W / 2, py + 32);
    var tCoin = pickImg(['coin_gold', 'coin']);
    if (tCoin) ctx.drawImage(tCoin, W / 2 - 48, py + 50, 22, 22);
    ctx.font = 'bold 15px ' + FONT; ctx.fillStyle = '#E89B1C'; ctx.textAlign = 'left';
    ctx.fillText('金币：' + save.coins, W / 2 - 22, py + 62); ctx.textAlign = 'center';
    for (var i = 0; i < TOOLBOX.length; i++) {
      var it = TOOLBOX[i], ry = py + 88 + i * 90;
      if (!drawPanel('panel_row', px + 16, ry, pw - 32, 78)) {
        ctx.fillStyle = 'rgba(120,180,240,0.14)';
        roundRect(ctx, px + 16, ry, pw - 32, 78, 14); ctx.fill();
      }
      var tIcon = pickImg(['icon_' + it.key, 'tool_' + it.key]);
      if (tIcon) ctx.drawImage(tIcon, px + 24, ry + 18, 40, 40);
      ctx.textAlign = 'left';
      ctx.font = 'bold 16px ' + FONT; ctx.fillStyle = '#2E5FA8';
      ctx.fillText(it.name + '  ×' + (save.items[it.key] || 0) + ' / ' + it.cap, px + 72, ry + 24);
      ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#5B83B5';
      ctx.fillText(it.desc, px + 72, ry + 50);
      ctx.textAlign = 'center';
      var itemFull = (save.items[it.key] || 0) >= it.cap;
      var canBuy = save.coins >= it.price && !itemFull;
      var buyLabel = itemFull ? '已满' : ('买 ' + it.price);
      drawSmallBtn(px + pw - 100, ry + 18, 76, 44, buyLabel, (function (key, price, cap, keyName) {
        return function () {
          if (save.coins < price) { showToast('金币不够，去通关赚金币吧'); return; }
          if ((save.items[key] || 0) >= cap) { showToast('已达持有上限'); return; }
          save.coins -= price; save.items[key] = (save.items[key] || 0) + 1;
          persist(); SFX.buy(); showToast('已购买 ' + keyName);
        };
      })(it.key, it.price, it.cap, it.name), canBuy ? 'btn_green' : 'btn_muted');
    }
    drawSmallBtn(W / 2 - 70, py + ph - 56, 140, 44, '关闭', function () { var back = toolboxBack; toolboxBack = null; overlay = back; }, 'btn_pale');
    var closeImg = pickImg(['nav_close']);
    if (closeImg) {
      ctx.drawImage(closeImg, px + pw - 44, py - 12, 40, 40);
      buttons.push({ x: px + pw - 50, y: py - 18, w: 52, h: 52, fn: function () { var back = toolboxBack; toolboxBack = null; overlay = back; } });
    }
    ctx.restore();
  }
  function drawSwitchRow(y, label, on, iconKind, fn) {
    drawSmallBtn(W / 2 - 110, y, 220, 40, '', fn, 'btn_pale');
    ctx.save();
    if (iconKind === 'sound') {
      var bSnd = pickImg(['badge_sound']);
      if (bSnd) ctx.drawImage(bSnd, W / 2 - 94, y + 5, 30, 30);
    } else if (iconKind === 'music') {
      ctx.fillStyle = '#2E5FA8'; ctx.font = 'bold 24px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('♪', W / 2 - 79, y + 21);
    } else {
      ctx.strokeStyle = '#2E5FA8'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      roundRect(ctx, W / 2 - 93, y + 10, 16, 22, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 - 100, y + 16); ctx.lineTo(W / 2 - 103, y + 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 - 100, y + 26); ctx.lineTo(W / 2 - 103, y + 28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 - 70, y + 16); ctx.lineTo(W / 2 - 67, y + 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 - 70, y + 26); ctx.lineTo(W / 2 - 67, y + 28); ctx.stroke();
    }
    ctx.fillStyle = '#2E5FA8'; ctx.font = 'bold 15px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, W / 2 - 50, y + 21);
    var sw = pickImg([on ? 'switch_on' : 'switch_off']);
    if (sw) ctx.drawImage(sw, W / 2 + 30, y + 3, 69, 35);
    ctx.restore();
  }
  function drawSettingsOverlay() {
    ctx.save();
    ctx.fillStyle = 'rgba(20,40,70,0.55)'; ctx.fillRect(0, 0, W, H);
    var px = 44, py = 140, pw = W - 88, ph = 388;
    drawPanel('panel_modal', px, py, pw, ph);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px ' + FONT; ctx.fillStyle = '#2E5FA8';
    ctx.fillText('设置', W / 2, py + 34);
    drawSwitchRow(py + 58, '音效', save.settings.sound, 'sound', function () {
      save.settings.sound = !save.settings.sound; persist();
      if (save.settings.sound) { audioUnlock(); SFX.tap(); }
    });
    drawSwitchRow(py + 102, '音乐', save.settings.music, 'music', function () {
      save.settings.music = !save.settings.music; persist();
      if (save.settings.music) { audioUnlock(); ensureMusic(); }
    });
    drawSwitchRow(py + 146, '震动', save.settings.haptics, 'haptic', function () {
      save.settings.haptics = !save.settings.haptics; persist(); if (save.settings.haptics) buzz(15);
    });
    drawSmallBtn(W / 2 - 110, py + 196, 220, 40, '工具箱', function () { toolboxBack = 'settings'; overlay = 'toolbox'; }, 'btn_pale');
    drawSmallBtn(W / 2 - 110, py + 242, 220, 40, '返回标题', function () { screen = 'title'; overlay = null; }, 'btn_pale');
    drawSmallBtn(W / 2 - 110, py + 288, 220, 40, '重置进度', function () { toolboxBack = null; overlay = 'reset'; }, 'btn_danger');
    drawSmallBtn(W / 2 - 60, py + 330, 120, 40, '关闭', function () { overlay = null; }, 'btn_pale');
    ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#8AA8C8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('v5.0.1 · 离线单文件 · 无广告无内购', W / 2, py + 380);
    var closeImg = pickImg(['nav_close']);
    if (closeImg) {
      ctx.drawImage(closeImg, W / 2 + 114, py - 12, 40, 40);
      buttons.push({ x: W / 2 + 108, y: py - 18, w: 52, h: 52, fn: function () { overlay = null; } });
    }
    ctx.restore();
  }
  function drawResetOverlay() {
    ctx.save();
    ctx.fillStyle = 'rgba(20,40,70,0.62)'; ctx.fillRect(0, 0, W, H);
    var px = 40, py = 166, pw = W - 80, ph = 286;
    drawPanel('panel_modal', px, py, pw, ph);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 21px ' + FONT; ctx.fillStyle = '#1E3A6E';
    ctx.fillText('确认重置进度？', W / 2, py + 42);
    ctx.font = 'bold 13px ' + FONT; ctx.fillStyle = '#5B7BA8';
    ctx.fillText('星级、最佳分、金币和道具', W / 2, py + 82);
    ctx.fillText('将恢复初始值，无法撤销。', W / 2, py + 104);
    drawSmallBtn(px + 18, py + 144, 108, 46, '取消', function () { overlay = 'settings'; }, 'btn_blue');
    drawSmallBtn(W - px - 18 - 108, py + 144, 108, 46, '确认重置', function () {
      save = defaultSave(); persist(); screen = 'title'; overlay = null; paused = false; chapterPage = 1;
    }, 'btn_danger');
    ctx.font = 'bold 11px ' + FONT; ctx.fillStyle = '#8AA8C8';
    ctx.fillText('重置后可重新开始全部 60 关', W / 2, py + 224);
    var closeImg = pickImg(['nav_close']);
    if (closeImg) {
      ctx.drawImage(closeImg, W / 2 + 114, py - 12, 40, 40);
      buttons.push({ x: W / 2 + 108, y: py - 18, w: 52, h: 52, fn: function () { overlay = 'settings'; } });
    }
    ctx.restore();
  }
  function drawPauseOverlay() {
    ctx.save();
    ctx.fillStyle = 'rgba(20,40,70,0.55)'; ctx.fillRect(0, 0, W, H);
    var px = 44, py = 130, pw = W - 88, ph = 392;
    drawPanel('panel_modal', px, py, pw, ph);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px ' + FONT; ctx.fillStyle = '#2E5FA8';
    ctx.fillText('已暂停', W / 2, py + 34);
    // 音效 / 音乐 / 震动 三个独立开关（紧凑排列，保持操作热区）
    var toggles = [
      { k: 'sound', label: '音效' },
      { k: 'music', label: '音乐' },
      { k: 'haptics', label: '震动' }
    ];
    for (var ti = 0; ti < toggles.length; ti++) {
      var tg = toggles[ti], on = save.settings[tg.k] !== false;
      drawSmallBtn(66 + ti * 78, py + 56, 72, 44, tg.label + (on ? '·开' : '·关'), (function (key) {
        return function () {
          save.settings[key] = !save.settings[key]; persist();
          if (key === 'sound' && save.settings.sound) { audioUnlock(); SFX.tap(); }
          if (key === 'music' && save.settings.music) { audioUnlock(); ensureMusic(); }
          if (key === 'haptics' && save.settings.haptics) buzz(15);
        };
      })(tg.k), on ? 'btn_green' : 'btn_pale');
    }
    drawBigButton(W / 2 - 110, py + 118, 220, 48, '继续游戏', function () { paused = false; }, '#5BB8FF', '#2E7BD6', 'btn_green');
    drawSmallBtn(W / 2 - 110, py + 180, 220, 42, '重开本关', function () { paused = false; newGame(game.id); }, 'btn_blue');
    drawSmallBtn(W / 2 - 110, py + 230, 220, 42, '返回关卡', function () { paused = false; screen = 'map'; overlay = null; }, 'btn_pale');
    drawSmallBtn(W / 2 - 110, py + 280, 220, 42, '返回标题', function () { paused = false; screen = 'title'; overlay = null; }, 'btn_pale');
    drawSmallBtn(W / 2 - 110, py + 331, 220, 40, '工具箱', function () { toolboxBack = null; paused = false; overlay = 'toolbox'; }, 'btn_pale');
    var closeImg = pickImg(['nav_close']);
    if (closeImg) {
      ctx.drawImage(closeImg, W / 2 + 114, py - 12, 40, 40);
      buttons.push({ x: W / 2 + 108, y: py - 18, w: 52, h: 52, fn: function () { paused = false; } });
    }
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, W, H);
    buttons = [];
    var shakeX = 0, shakeY = 0;
    if (shakeT > 0) { shakeX = (Math.random() - 0.5) * 4; shakeY = (Math.random() - 0.5) * 4; }
    ctx.save();
    ctx.translate(shakeX, shakeY);
    if (screen === 'title') {
      drawTitle();
    } else if (screen === 'map') {
      drawMap();
    } else if (screen === 'play' && game) {
      drawBackground();
      drawComponents();
      drawPlayHUD();
      drawItemBar();
      drawAnims();
      drawParticles(lastDt);
      drawHint();
      if (overlay || paused) buttons = [];
      if (overlay === 'win') drawWinOverlay(lastDt);
      else if (overlay === 'fail') drawFailOverlay();
      else if (overlay === 'toolbox') drawToolboxOverlay();
      else if (overlay === 'settings') drawSettingsOverlay();
      else if (overlay === 'reset') drawResetOverlay();
      if (paused) drawPauseOverlay();
    }
    if (screen !== 'play') {
      if (overlay) buttons = [];
      if (overlay === 'toolbox') drawToolboxOverlay();
      else if (overlay === 'settings') drawSettingsOverlay();
      else if (overlay === 'reset') drawResetOverlay();
    }
    drawToast();
    ctx.restore();
    if (shakeT > 0) shakeT = Math.max(0, shakeT - lastDt);
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    timeNow += dt;
    lastDt = dt;
    if (overlay === 'win' && winT0 === 0) winT0 = timeNow;
    if (overlay !== 'win') winT0 = 0;
    draw();
    requestAnimationFrame(loop);
  }

  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    loadSave();
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', resize);
      window.visualViewport.addEventListener('scroll', resize);
    }
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', function (e) { var pid = e.pointerId != null ? e.pointerId : 1; if (activePointerId === pid) activePointerId = null; pointerStart = null; pointerDownPos = null; });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('blur', function () { activePointerId = null; pointerStart = null; pointerDownPos = null; if (screen === 'play' && overlay === null) { if (game) game.meltMode = false; toast = null; paused = true; } });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { activePointerId = null; pointerStart = null; pointerDownPos = null; if (screen === 'play' && overlay === null) { if (game) game.meltMode = false; toast = null; paused = true; } }
      if (!document.hidden) lastTs = 0;
    });
    window.__JSL = {
      get state() { return game; },
      get screen() { return screen; },
      get overlay() { return overlay; },
      get paused() { return paused; },
      get save() { return save; },
      get anims() { return anims; },
      get popups() { return popups; },
      get toast() { return toast; },
      getLevel: getLevel,
      newGame: newGame,
      openLevel: function (id) { screen = 'play'; overlay = null; paused = false; newGame(id); },
      tryPick: tryPickScrew,
      isTopmost: screwTopmost,
      compTopmost: compTopmost,
      useItem: function (k) {
        if (k === 'slot') useAddSlot();
        else if (k === 'clear') useClear();
        else if (k === 'melt') useMelt();
      },
      winInfo: function () { return winInfo; },
      invalidateHud: function () { mapKey = ''; },
      toLogical: toLogical,
      getButtons: function () { return buttons.slice(); }
    };
    loadAssets(function () {
      if (ASSETS.bg_light_v3 || ASSETS.bg_light || ASSETS.bg_autumn) {
        try {
          var bgUrl = ASSETS.bg_light_v3 || ASSETS.bg_light || ASSETS.bg_autumn;
          document.body.style.backgroundImage = 'url("' + bgUrl + '")';
          document.body.style.backgroundSize = 'cover';
          document.body.style.backgroundPosition = 'center';
        } catch (e) {}
      }
      resize();
      buildToolFaceCache(TOOL_ITEMS);
      requestAnimationFrame(loop);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
