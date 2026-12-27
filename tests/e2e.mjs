import { launch } from './cdp.mjs';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(import.meta.dirname, '..');
const url = 'file:///' + path.join(ROOT, 'dist', 'index.html').replace(/\\/g, '/');
const shots = path.join(ROOT, 'tests', 'shots');
fs.mkdirSync(shots, { recursive: true });

const b = await launch(url, { width: 390, height: 844, mobile: true, dpr: 2, wait: 1600, port: 9467 });
let pass = 0, fail = 0;
const fails = [];
function ok(cond, name) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; fails.push(name); console.log('FAIL', name); }
}
try {
  const all = await b.evaluate(`(() => {
    const out = [];
    for (let id = 1; id <= 60; id++) {
      window.__JSL.openLevel(id);
      const g = window.__JSL.state;
      const lvl = window.LEVELS_DATA.levels[id - 1];
      let err = null;
      for (const s of lvl.solution) {
        if (g.finished) break;
        if (!window.__JSL.isTopmost(s)) { err = 'blocked:' + s; break; }
        window.__JSL.tryPick(s);
        if (window.__JSL.overlay === 'fail') { err = 'fail'; break; }
      }
      out.push({ id, finished: g.finished, overlay: window.__JSL.overlay, err, left: g.remaining, comps: g.meta.NC });
    }
    return out;
  })()`);
  const bad = all.filter(x => !x.finished || x.overlay !== 'win' || x.err || x.left !== 0);
  ok(bad.length === 0, 'all 60 levels replay -> win (' + (60 - bad.length) + '/60)');
  if (bad.length) console.log('BAD:', JSON.stringify(bad.slice(0, 5)));

  // reset & UI flow: title -> map -> chapter 5 -> L60
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); location.reload();`);
  await b.sleep(1800);
  ok(await b.evaluate('window.__JSL.screen === "title"'), 'reload -> title');
  await b.tap(180, 522);
  await b.sleep(250);
  ok(await b.evaluate('window.__JSL.screen === "map"'), 'tap start -> map');
  // chapter 5 tab: bx=18+4*66=282, w=60,h=34, y=64 -> center (312,81)
  await b.tap(312, 86);
  await b.sleep(200);
  // level 60 node: col3,row2; sx=28,sy=116; x=28+3*78+35=297, y=116+2*94+41=345
  await b.tap(289, 545);
  await b.sleep(450);
  const l60 = await b.evaluate('({screen: window.__JSL.screen, id: window.__JSL.state && window.__JSL.state.id, overlay: window.__JSL.overlay})');
  console.log('open L60 via map:', l60);
  ok(l60.screen === 'play' && l60.id === 60 && !l60.overlay, 'any level (L60) open via map without locks');
  await b.screenshot(path.join(shots, '06_L60_map_open.png'));

  // pause overlay from play
  await b.tap(34, 34);
  await b.sleep(250);
  ok(await b.evaluate('window.__JSL.paused === true'), 'pause overlay opens');
  await b.screenshot(path.join(shots, '06b_pause.png'));
  await b.tap(180, 130 + 118 + 24); // continue game
  await b.sleep(200);
  ok(await b.evaluate('window.__JSL.paused === false'), 'pause continue resumes');
  await b.tap(34, 34); await b.sleep(200);
  await b.tap(180, 130 + 280 + 21); // pause -> return title
  await b.sleep(250);
  ok(await b.evaluate('window.__JSL.screen === "title"'), 'pause return title works');
  // settings overlay from title gear
  await b.tap(325, 35);
  await b.sleep(250);
  ok(await b.evaluate('window.__JSL.overlay === "settings"'), 'settings overlay opens');
  await b.screenshot(path.join(shots, '06c_settings.png'));
  await b.tap(294, 128); // close X
  await b.sleep(200);
  ok(await b.evaluate('window.__JSL.overlay === null'), 'settings close works');

  // fail flow + free revive
  const failSetup = await b.evaluate(`(() => {
    for (let id = 1; id <= 60; id++) {
      window.__JSL.openLevel(id);
      const g = window.__JSL.state;
      let guard = 0;
      while (window.__JSL.overlay !== 'fail' && guard++ < 30) {
        let chosen = -1;
        for (let s = 0; s < g.meta.n; s++) {
          if (g.removed[s] || !window.__JSL.isTopmost(s)) continue;
          const c = g.meta.screws[s].color;
          const hasBox = g.shelf.some(b => b.color === c && b.occ < b.cap);
          if (!hasBox) { chosen = s; break; }
        }
        if (chosen < 0) break;
        window.__JSL.tryPick(chosen);
        if (window.__JSL.overlay === 'fail') return { id, reason: 'ok' };
      }
    }
    return { reason: 'not-found' };
  })()`);
  console.log('failSetup:', failSetup);
  ok(failSetup.reason === 'ok', 'can reach fail state by temp overflow (L' + failSetup.id + ')');
  await b.sleep(300);
  await b.screenshot(path.join(shots, '07_fail_panel.png'));
  ok(await b.evaluate('window.__JSL.overlay === "fail"'), 'fail overlay shown');
  const tempBefore = await b.evaluate('window.__JSL.state.tempSlots');
  await b.tap(180, 352 + 98 + 24); // revive button center
  await b.sleep(300);
  const revived = await b.evaluate('({overlay: window.__JSL.overlay, slots: window.__JSL.state.tempSlots, revived: window.__JSL.state.revived})');
  console.log('revive:', revived, 'before', tempBefore);
  ok(revived.overlay === null && revived.slots === tempBefore + 1 && revived.revived, 'free revive adds slot and resumes');

  // toolbox purchase
  await b.evaluate('window.__JSL.openLevel(1); window.__JSL.save.coins = 500;');
  await b.tap(34, 34);
  await b.sleep(200);
  await b.tap(180, 130 + 280 + 21); // pause -> return title
  await b.sleep(200);
  await b.tap(180, 522); // start -> map
  await b.sleep(250);
  await b.tap(324, 32); // 工具箱 button
  await b.sleep(250);
  ok(await b.evaluate('window.__JSL.overlay === "toolbox"'), 'toolbox overlay opens from map');
  const buyBefore = await b.evaluate('({coins: window.__JSL.save.coins, slot: window.__JSL.save.items.slot})');
  // toolbox: px=28,py=110,pw=304; first buy btn x=28+304-100+38=270, y=110+88+20+19=237
  await b.tap(270, 237);
  await b.sleep(200);
  const buyAfter = await b.evaluate('({coins: window.__JSL.save.coins, slot: window.__JSL.save.items.slot})');
  console.log('buy:', buyBefore, buyAfter);
  ok(buyAfter.coins === buyBefore.coins - 60 && buyAfter.slot === Math.min(3, buyBefore.slot + 1), 'toolbox buy 加孔位 (60 coins)');
  await b.screenshot(path.join(shots, '08_toolbox.png'));

  // persistence
  await b.evaluate('location.reload()');
  await b.sleep(1800);
  const persisted = await b.evaluate('({coins: window.__JSL.save.coins, slot: window.__JSL.save.items.slot})');
  console.log('persisted:', persisted);
  ok(persisted.coins === buyAfter.coins && persisted.slot === buyAfter.slot, 'coins/items persisted after reload');

  // custom reset modal flow (title -> settings -> reset -> cancel -> confirm)
  await b.tap(325, 35); await b.sleep(250);
  await b.tap(180, 140 + 288 + 20); await b.sleep(250);
  ok(await b.evaluate('window.__JSL.overlay === "reset"'), 'reset modal opens');
  await b.screenshot(path.join(shots, '09_reset.png'));
  await b.tap(112, 166 + 144 + 23); await b.sleep(200);
  ok(await b.evaluate('window.__JSL.overlay === "settings"'), 'reset cancel returns to settings');
  await b.tap(180, 140 + 288 + 20); await b.sleep(200);
  await b.tap(248, 166 + 144 + 23); await b.sleep(300);
  const afterReset = await b.evaluate('({screen: window.__JSL.screen, overlay: window.__JSL.overlay, coins: window.__JSL.save.coins, stars: Object.keys(window.__JSL.save.stars).length})');
  ok(afterReset.screen === 'title' && afterReset.overlay === null && afterReset.coins === 0 && afterReset.stars === 0, 'reset confirm clears save and returns title');

  // mobile fit
  const rect = await b.evaluate(`(() => { const r = document.getElementById('game').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,iw:innerWidth,ih:innerHeight}; })()`);
  console.log('mobile rect:', rect);
  ok(rect.w <= rect.iw + 1 && rect.h <= rect.ih + 1 && rect.x >= -1 && rect.y >= -1, 'canvas fits mobile viewport (safe centered)');

  ok(b.exceptions.length === 0, 'no page exceptions (' + b.exceptions.length + ')');
  const errs = b.consoleMsgs.filter(m => m.type === 'error' || m.type === 'log:error');
  ok(errs.length === 0, 'no console errors (' + errs.length + ')');
  if (b.exceptions.length) console.log(JSON.stringify(b.exceptions.slice(0, 2)).slice(0, 1000));
  if (errs.length) console.log(errs.slice(0, 5));
} catch (e) {
  console.error('TEST ERROR', e);
  fail++;
} finally {
  b.close();
  console.log(`RESULT pass=${pass} fail=${fail}`);
  if (fails.length) console.log('FAILED:', fails);
  process.exit(fail ? 1 : 0);
}
