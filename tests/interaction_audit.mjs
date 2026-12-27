// 交互/动效回归审核：动画时间单位（秒）、组件掉落、提示条过期、预告盒占位与螺丝点击优先级
import { launch } from './cdp.mjs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const url = 'file:///' + path.join(ROOT, 'dist', 'index.html').replace(/\\/g, '/');

const b = await launch(url, { width: 390, height: 844, mobile: true, dpr: 2, wait: 1500, port: 9476 });
let pass = 0, fail = 0;
const fails = [];
function ok(cond, name) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; fails.push(name); console.log('FAIL', name); }
}
const captureTexts = () => b.evaluate(`(() => {
  if (window.__JSL && window.__JSL.invalidateHud) window.__JSL.invalidateHud();
  const P = CanvasRenderingContext2D.prototype;
  const out = [];
  const of = P.fillText;
  P.fillText = function (t, x, y) { out.push(String(t)); return of.apply(this, arguments); };
  return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
    P.fillText = of; res(out);
  })));
})()`);

try {
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); window.__JSL.openLevel(1);`);
  await b.sleep(350);

  // 1) 螺丝飞入动画：快速开始并在 0.6s 内清理（旧 bug：按毫秒数除以秒，卡 180-240 秒）
  const fly = await b.evaluate(`(() => {
    const g = window.__JSL.state;
    let sid = -1;
    for (let s = 0; s < g.meta.n; s++) if (window.__JSL.isTopmost(s) && !g.removed[s]) { sid = s; break; }
    window.__JSL.tryPick(sid);
    return { sid, n: window.__JSL.anims.length, t: window.__JSL.anims[0] && window.__JSL.anims[0].dur };
  })()`);
  console.log('fly start:', fly);
  ok(fly.n >= 1 && fly.t > 0 && fly.t < 2, 'fly animation duration uses seconds (<2)');
  await b.sleep(600);
  ok(await b.evaluate('window.__JSL.anims.length === 0'), 'fly animation finished and cleaned within 0.6s');

  // 2) 提示条过期：被压住螺丝提示应在 ~1.7s 后消失（旧 bug：1700 秒）
  const toastStart = await b.evaluate(`(() => {
    const g = window.__JSL.state;
    let sid = -1;
    for (let s = 0; s < g.meta.n; s++) if (!window.__JSL.isTopmost(s) && !g.removed[s]) { sid = s; break; }
    window.__JSL.tryPick(sid);
    return window.__JSL.toast && window.__JSL.toast.text;
  })()`);
  ok(toastStart === '被上面的图案压住了', 'blocked screw shows toast');
  await b.sleep(2100);
  ok(await b.evaluate('window.__JSL.toast === null'), 'toast expires after ~1.7s (not 1700s)');

  // 3) 组件掉落动画：逻辑立即掉落，动画在 0.64s 内实际位移并清理（旧 bug：dur=640 秒导致几乎不动）
  await b.evaluate(`window.__JSL.openLevel(1);`);
  await b.sleep(300);
  const dropStart = await b.evaluate(`(() => {
    const g = window.__JSL.state;
    for (let s = 0; s < g.meta.n; s++) if (window.__JSL.isTopmost(s) && !g.removed[s]) { window.__JSL.tryPick(s); break; }
    return { dropped: g.compDropped.slice(), anims: g.compDropAnim.map(a => a.dur) };
  })()`);
  console.log('first pick:', dropStart);
  // clear all screws of top component 3 (screws 9,10,11) to trigger drop
  const drop = await b.evaluate(`(() => {
    const g = window.__JSL.state;
    for (const sid of g.meta.compScrews[3]) if (!g.removed[sid]) window.__JSL.tryPick(sid);
    return { dropped: g.compDropped[3], anim: g.compDropAnim.map(a => ({ comp: a.comp, dur: a.dur })) };
  })()`);
  console.log('drop start:', drop);
  ok(drop.dropped === true && drop.anim.length === 1 && drop.anim[0].comp === 3 && drop.anim[0].dur > 0 && drop.anim[0].dur < 2, 'component drop starts with seconds-based dur');
  await b.sleep(260);
  // 抓一帧绘制调用，确认掉落组件确实被平移（ctx.translate 的 y 位移明显）
  const moved = await b.evaluate(`(() => {
    const P = CanvasRenderingContext2D.prototype;
    const calls = [];
    const ot = P.translate;
    P.translate = function (x, y) { calls.push([x, y]); return ot.apply(this, arguments); };
    return new Promise(res => requestAnimationFrame(() => {
      P.translate = ot;
      const c = window.__JSL.state.meta.components[3];
      const hit = calls.find(p => Math.abs(p[0] - c.x) < 1.5 && p[1] > c.y + 20);
      res({ c: { x: c.x, y: c.y }, hit: hit || null, maxDy: Math.max(0, ...calls.filter(p => Math.abs(p[0] - c.x) < 1.5).map(p => p[1] - c.y)) });
    }));
  })()`);
  console.log('drop move frame:', moved);
  ok(moved && moved.maxDy > 20, 'dropped component is visibly translated downward mid-animation (dy=' + (moved && moved.maxDy && moved.maxDy.toFixed(1)) + ')');
  await b.sleep(700);
  ok(await b.evaluate('window.__JSL.state.compDropAnim.length === 0'), 'component drop animation cleaned after ~0.64s');

  // 4) 预告盒（解锁盒位）显示：固定 2 个激活盒位 + 2 个预告盒位；无后续盒时不再显示误导性「下一盒」
  await b.evaluate(`window.__JSL.openLevel(1);`);
  await b.sleep(250);
  await b.evaluate('window.__JSL.invalidateHud();');
  let texts = [...new Set(await captureTexts())];
  ok(texts.filter(t => t === '下一盒').length === 1 && texts.filter(t => t === '再下一盒').length === 1, 'initial tray shows exactly one 下一盒 and one 再下一盒');

  // 只剩 1 个激活盒且队列无后续盒：不应出现任何「下一盒/再下一盒」标签
  await b.evaluate(`(() => {
    const g = window.__JSL.state;
    g.boxes.forEach((bx, i) => { if (i !== 0) bx.cleared = true; });
    g.shelf = [g.boxes[0]];
    g.nextBox = g.boxes.length;
  })()`);
  await b.sleep(120);
  await b.evaluate('window.__JSL.invalidateHud();');
  texts = [...new Set(await captureTexts())];
  ok(texts.filter(t => t === '下一盒' || t === '再下一盒').length === 0, 'no misleading next-box labels when queue is empty (shelf=1)');

  // 2 个激活盒 + 队列已空：同样不显示预告标签
  await b.evaluate(`(() => {
    const g = window.__JSL.state;
    g.boxes[1].cleared = false;
    g.shelf = [g.boxes[0], g.boxes[1]];
    g.nextBox = g.boxes.length;
  })()`);
  await b.sleep(120);
  await b.evaluate('window.__JSL.invalidateHud();');
  texts = [...new Set(await captureTexts())];
  ok(texts.filter(t => t === '下一盒' || t === '再下一盒').length === 0, 'no preview labels when 2 active boxes and empty queue');

  // 队列仅剩 1 盒：只显示「下一盒」，不显示「再下一盒」
  await b.evaluate(`(() => {
    const g = window.__JSL.state;
    g.nextBox = g.boxes.length - 1;
    g.boxes[g.boxes.length - 1].cleared = false;
  })()`);
  await b.sleep(120);
  await b.evaluate('window.__JSL.invalidateHud();');
  texts = [...new Set(await captureTexts())];
  ok(texts.filter(t => t === '下一盒').length === 1 && texts.filter(t => t === '再下一盒').length === 0, 'only one preview label when exactly one box remains');

  // 5) 真实触摸点击：L1 第一颗可点螺丝点击后状态变化
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); window.__JSL.openLevel(1);`);
  await b.sleep(250);
  const target = await b.evaluate(`(() => {
    const g = window.__JSL.state;
    for (let s = 0; s < g.meta.n; s++) if (window.__JSL.isTopmost(s) && !g.removed[s]) {
      const sc = g.meta.screws[s]; return { s, x: sc.x, y: sc.y };
    }
    return null;
  })()`);
  await b.tap(target.x, target.y);
  await b.sleep(120);
  ok(await b.evaluate(`window.__JSL.state.removed[${target.s}] === true`), 'real pointer tap removes topmost screw');

  // 5b) 触摸按下立即解锁（不等待抬手）
  await b.evaluate(`window.__JSL.openLevel(1);`); await b.sleep(120);
  const target2 = await b.evaluate(`(() => {
    const g = window.__JSL.state;
    for (let s = 0; s < g.meta.n; s++) if (window.__JSL.isTopmost(s) && !g.removed[s]) {
      const sc = g.meta.screws[s]; return { s, x: sc.x, y: sc.y };
    }
    return null;
  })()`);
  await b.mouse('mousePressed', target2.x, target2.y);
  await b.sleep(40);
  const removedOnDown = await b.evaluate(`window.__JSL.state.removed[${target2.s}] === true`);
  await b.mouse('mouseReleased', target2.x, target2.y);
  await b.sleep(40);
  ok(removedOnDown, 'screw unlocks immediately on pointerdown (no wait for release)');

  // 6) 暂存槽顺序：异色插槽时新螺丝飞入位置必须与槽内显示位置一致（旧 bug：按颜色分组导致位置跳变）
  const tempCase = await b.evaluate(`(() => {
    for (let id = 1; id <= 30; id++) {
      window.__JSL.openLevel(id);
      const g = window.__JSL.state;
      const noBox = (c) => !g.shelf.some(bx => bx.color === c && bx.occ < bx.cap);
      const top = [];
      for (let s = 0; s < g.meta.n; s++) if (window.__JSL.isTopmost(s) && !g.removed[s] && noBox(g.meta.screws[s].color)) top.push({ s, c: g.meta.screws[s].color });
      for (const a of top) for (const b2 of top) {
        if (a.c <= b2.c || a.c === b2.c) continue;
        window.__JSL.openLevel(id);
        const gg = window.__JSL.state;
        if (!window.__JSL.isTopmost(a.s) || !window.__JSL.isTopmost(b2.s)) continue;
        window.__JSL.tryPick(a.s);
        if (gg.removed[b2.s] || !window.__JSL.isTopmost(b2.s)) continue;
        window.__JSL.tryPick(b2.s);
        if (gg.tempOrder.length < 2) continue;
        const anim = window.__JSL.anims[window.__JSL.anims.length - 1];
        return { id, first: a.c, second: b2.c, order: gg.tempOrder.slice(), x1: anim.x1, y1: anim.y1 };
      }
    }
    return null;
  })()`);
  console.log('temp order case:', tempCase);
  ok(tempCase && tempCase.order[0] === tempCase.first && tempCase.order[1] === tempCase.second && Math.abs(tempCase.x1 - 85) < 0.01 && Math.abs(tempCase.y1 - 190) < 0.01, 'temp slot fly target matches displayed slot order for out-of-order colors');

  // 7) 暂停页：音效/音乐/震动三个开关 + 工具箱可见可点
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); location.reload();`);
  await b.sleep(1500);
  await b.evaluate(`window.__JSL.openLevel(1);`); await b.sleep(150);
  await b.tap(34, 34); await b.sleep(150);
  ok(await b.evaluate('window.__JSL.paused === true'), 'pause overlay opens for toggle checks');
  await b.tap(102, 208); await b.sleep(80);
  await b.tap(180, 208); await b.sleep(80);
  await b.tap(258, 208); await b.sleep(80);
  const toggles = await b.evaluate('({sound: window.__JSL.save.settings.sound, music: window.__JSL.save.settings.music, haptics: window.__JSL.save.settings.haptics})');
  ok(toggles.sound === false && toggles.music === false && toggles.haptics === false, 'pause overlay toggles sound/music/haptics independently');
  await b.tap(180, 130 + 332 + 19); await b.sleep(150);
  ok(await b.evaluate('window.__JSL.overlay === "toolbox"'), 'pause overlay toolbox button opens toolbox');
  await b.tap(180, 110 + 420 - 56 + 21); await b.sleep(150);
  ok(await b.evaluate('window.__JSL.overlay === null'), 'toolbox closes back to game');

  // 8) 存档持久化 lastPlayed/lastChapter + 标题继续/选择关卡
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); location.reload();`); await b.sleep(1500);
  let titleTexts = [...new Set(await captureTexts())];
  ok(titleTexts.includes('开始游戏') && titleTexts.includes('选择关卡'), 'fresh title shows start + select level');
  await b.evaluate(`window.__JSL.openLevel(37);`); await b.sleep(120);
  await b.evaluate(`location.reload();`); await b.sleep(1500);
  const persistedPos = await b.evaluate(`({p: window.__JSL.save.lastPlayed, c: window.__JSL.save.lastChapter})`);
  ok(persistedPos.p === 37 && persistedPos.c === 4, 'lastPlayed/lastChapter persist across reload (' + JSON.stringify(persistedPos) + ')');
  await b.tap(180, 522); await b.sleep(200); // fresh title main -> map at last chapter
  const mapState = await b.evaluate(`({screen: window.__JSL.screen})`);
  ok(mapState.screen === 'map', 'fresh title main button opens map');
  // progress -> continue directly into level
  await b.evaluate(`(() => { const s = window.__JSL.save; s.stars[37] = 3; s.lastPlayed = 37; s.lastChapter = 4; localStorage.setItem('jsls_save_v2', JSON.stringify(s)); location.reload(); })()`);
  await b.sleep(1500);
  titleTexts = [...new Set(await captureTexts())];
  ok(titleTexts.includes('继续第 37 关'), 'title shows 继续第 N 关 when progress exists');
  await b.tap(180, 522); await b.sleep(250);
  const cont = await b.evaluate(`({screen: window.__JSL.screen, id: window.__JSL.state && window.__JSL.state.id})`);
  ok(cont.screen === 'play' && cont.id === 37, 'continue button opens last played level directly');
  // pause -> return map should show the current level's chapter (4), not stale chapter 1
  await b.tap(34, 34); await b.sleep(150);
  await b.tap(180, 130 + 230 + 21); await b.sleep(200);
  const chTexts = [...new Set(await captureTexts())];
  ok(chTexts.includes('37'), 'pause return map stays on current level chapter');
  // select level secondary button returns to map
  await b.evaluate(`location.reload();`); await b.sleep(1500);
  await b.tap(180, 566 + 17); await b.sleep(250);
  ok(await b.evaluate('window.__JSL.screen === "map"'), 'select-level button opens map with progress');

  // 9) 通关奖励只在首通发放；熔玻璃持有上限为 2
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); location.reload();`); await b.sleep(1500);
  const reward = await b.evaluate(`(() => {
    const lvl = window.LEVELS_DATA.levels[2];
    const solve = () => { window.__JSL.openLevel(3); for (const sid of lvl.solution) { if (window.__JSL.overlay === 'win') break; window.__JSL.tryPick(sid); } };
    window.__JSL.openLevel(3); const s0 = window.__JSL.save.items.slot;
    solve(); const s1 = window.__JSL.save.items.slot; const coins1 = window.__JSL.save.coins;
    solve(); const s2 = window.__JSL.save.items.slot; const coins2 = window.__JSL.save.coins;
    return { s0, s1, s2, coins1, coins2 };
  })()`);
  console.log('reward check:', reward);
  ok(reward.s0 === 1 && reward.s1 === 2 && reward.s2 === 2, 'first-clear item reward granted once, not on replay');
  // toolbox melt cap
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); location.reload();`); await b.sleep(1500);
  await b.tap(180, 522); await b.sleep(200); // fresh title -> map
  await b.tap(324, 32); await b.sleep(200); // toolbox
  await b.evaluate(`window.__JSL.save.coins = 500; window.__JSL.save.items.melt = 2;`); await b.sleep(50);
  await b.tap(270, 418); await b.sleep(100); // third row buy button (melt)
  const meltCap = await b.evaluate(`({coins: window.__JSL.save.coins, melt: window.__JSL.save.items.melt})`);
  ok(meltCap.coins === 500 && meltCap.melt === 2, 'melt item cap is 2 (buy blocked at cap)');

  ok(b.exceptions.length === 0, 'no page exceptions (' + b.exceptions.length + ')');
  ok(b.consoleMsgs.filter(m => m.type === 'error').length === 0, 'no console errors');
  console.log('RESULT pass=' + pass + ' fail=' + fail + (fail ? ' FAILS=' + fails.join('; ') : ''));
} finally {
  b.close();
}
process.exit(fail ? 1 : 0);
