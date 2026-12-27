import { launch } from './cdp.mjs';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(import.meta.dirname, '..');
const url = 'file:///' + path.join(ROOT, 'dist', 'index.html').replace(/\\/g, '/');
const shots = path.join(ROOT, 'tests', 'shots');
fs.mkdirSync(shots, { recursive: true });

const b = await launch(url, { width: 390, height: 844, mobile: true, dpr: 2, wait: 1600, port: 9466 });
let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name); }
}
try {
  await b.screenshot(path.join(shots, '01_title.png'));
  ok(await b.evaluate('!!window.__JSL && window.__JSL.screen === "title"'), 'title screen');
  ok(await b.evaluate('window.__JSL.getLevel(1).n === 18 && window.__JSL.getLevel(1).NC === 6'), 'level 1: 6 components / 18 screws (V4)');

  await b.tap(180, 522);
  await b.sleep(300);
  ok(await b.evaluate('window.__JSL.screen === "map"'), 'map screen after start tap');
  await b.screenshot(path.join(shots, '02_map.png'));

  // node 1 center: sx=(360-(4*70+3*8))/2=28, nodeW=70,nodeH=82, sy=116 -> (63,157)
  await b.tap(67, 209);
  await b.sleep(450);
  ok(await b.evaluate('window.__JSL.screen === "play" && window.__JSL.state && window.__JSL.state.id === 1'), 'enter level 1');
  await b.screenshot(path.join(shots, '03_play_L1.png'));

  const solved = await b.evaluate(`(() => {
    const g = window.__JSL.state;
    const lvl = window.LEVELS_DATA.levels[0];
    for (const s of lvl.solution) {
      if (g.finished) break;
      if (!window.__JSL.isTopmost(s)) return 'blocked:' + s;
      window.__JSL.tryPick(s);
    }
    return { finished: g.finished, overlay: window.__JSL.overlay, stars: window.__JSL.save.stars[1], score: g.score, left: g.remaining };
  })()`);
  console.log('solve L1:', solved);
  ok(solved && solved.finished && solved.overlay === 'win' && solved.left === 0, 'level 1 solved -> win');
  await b.sleep(900);
  await b.screenshot(path.join(shots, '04_win_L1.png'));

  const l37 = await b.evaluate(`(() => {
    window.__JSL.openLevel(37);
    const g = window.__JSL.state;
    return { id: g.id, colors: g.meta.colors, layers: g.meta.layers, n: g.meta.n, NC: g.meta.NC, overlay: window.__JSL.overlay };
  })()`);
  console.log('L37:', l37);
  ok(l37 && l37.id === 37 && l37.colors === 5 && l37.n === 66, 'jump to level 37 (no lock)');
  await b.sleep(400);
  await b.screenshot(path.join(shots, '05_play_L37.png'));

  const solved25 = await b.evaluate(`(() => {
    window.__JSL.openLevel(25);
    const g = window.__JSL.state;
    const lvl = window.LEVELS_DATA.levels[24];
    for (const s of lvl.solution) { if (g.finished) break; if (!window.__JSL.isTopmost(s)) return { err: 'blocked' }; window.__JSL.tryPick(s); }
    return { finished: g.finished, overlay: window.__JSL.overlay, stars: window.__JSL.save.stars[25], score: g.score, left: g.remaining };
  })()`);
  console.log('solve L25:', solved25);
  ok(solved25 && solved25.finished && solved25.overlay === 'win', 'level 25 solved -> win');

  const solved60 = await b.evaluate(`(() => {
    window.__JSL.openLevel(60);
    const g = window.__JSL.state;
    const lvl = window.LEVELS_DATA.levels[59];
    for (const s of lvl.solution) { if (g.finished) break; if (!window.__JSL.isTopmost(s)) return { err: 'blocked' }; window.__JSL.tryPick(s); }
    return { finished: g.finished, overlay: window.__JSL.overlay, stars: window.__JSL.save.stars[60], score: g.score, left: g.remaining };
  })()`);
  console.log('solve L60:', solved60);
  ok(solved60 && solved60.finished && solved60.overlay === 'win', 'level 60 solved -> win');

  // blocked screw: clicking covered screw must not change state
  const blocked = await b.evaluate(`(() => {
    for (let id = 1; id <= 20; id++) {
      window.__JSL.openLevel(id);
      const g = window.__JSL.state;
      for (let s = 0; s < g.meta.n; s++) {
        if (!window.__JSL.isTopmost(s)) {
          const before = g.remaining;
          window.__JSL.tryPick(s);
          return { id, before, after: g.remaining, overlay: window.__JSL.overlay };
        }
      }
    }
    return null;
  })()`);
  ok(blocked && blocked.before === blocked.after && blocked.overlay === null, 'covered screw rejected without state change (L' + (blocked && blocked.id) + ')');

  // items: slot / melt / clear
  const items = await b.evaluate(`(() => {
    window.__JSL.openLevel(1);
    const g = window.__JSL.state, s = window.__JSL.save;
    const b0 = { slot: s.items.slot, melt: s.items.melt, tempSlots: g.tempSlots };
    window.__JSL.useItem('slot');
    return { b0, tempSlots: g.tempSlots, slotItem: s.items.slot, usedSlot: g.stats.usedSlot };
  })()`);
  console.log('slot item:', items);
  ok(items.tempSlots === items.b0.tempSlots + 1 && items.slotItem === items.b0.slot - 1, 'add slot works');
  // melt removes a screw (even covered) and consumes item
  const meltRes = await b.evaluate(`(() => {
    window.__JSL.openLevel(1);
    const g = window.__JSL.state, s = window.__JSL.save;
    const before = g.remaining, item = s.items.melt;
    window.__JSL.useItem('melt');
    const mode = g.meltMode;
    // simulate tapping first screw via handleTap through coordinates -> use internal apply? expose not; use tryPick won't melt.
    return { before, item, mode };
  })()`);
  ok(meltRes.mode === true && meltRes.item > 0, 'melt mode toggles');
  const meltDone = await (async () => {
    const pos = await b.evaluate(`(() => {
      const g = window.__JSL.state;
      for (let i = 0; i < g.meta.n; i++) if (!g.removed[i]) return { x: g.meta.screws[i].x, y: g.meta.screws[i].y, s: i, rem: g.remaining, item: window.__JSL.save.items.melt };
    })()`);
    await b.sleep(80);
    await b.tap(pos.x, pos.y);
    await b.sleep(250);
    return await b.evaluate('({ rem: window.__JSL.state.remaining, mode: window.__JSL.state.meltMode, item: window.__JSL.save.items.melt, used: window.__JSL.state.stats.usedMelt })');
  })();
  console.log('melt after tap:', meltDone);
  ok(meltDone.rem === 17 && meltDone.item === meltRes.item - 1 && meltDone.used === 1 && meltDone.mode === false, 'melt removes screw and consumes item');

  const exc = b.exceptions.length;
  ok(exc === 0, 'no page exceptions (' + exc + ')');
  const errLogs = b.consoleMsgs.filter(m => m.type === 'error' || m.type === 'log:error');
  ok(errLogs.length === 0, 'no console errors (' + errLogs.length + ')');
  if (b.consoleMsgs.length) console.log('console:', b.consoleMsgs.slice(0, 8));
  if (b.exceptions.length) console.log('exceptions:', JSON.stringify(b.exceptions.slice(0, 3)).slice(0, 800));
} catch (e) {
  console.error('TEST ERROR', e);
  fail++;
} finally {
  b.close();
  console.log(`RESULT pass=${pass} fail=${fail}`);
  process.exit(fail ? 1 : 0);
}
