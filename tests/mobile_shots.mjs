import { launch } from './cdp.mjs';
import path from 'node:path';
import fs from 'node:fs';
const ROOT = path.resolve(import.meta.dirname, '..');
const url = 'file:///' + path.join(ROOT, 'dist', 'index.html').replace(/\\/g, '/');
const out = path.join(ROOT, 'tests', 'mobile_shots');
fs.mkdirSync(out, { recursive: true });
const b = await launch(url, { width: 390, height: 844, mobile: true, dpr: 2, wait: 1700, port: 9471 });
const shot = (name) => b.screenshot(path.join(out, name));
try {
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); location.reload();`);
  await b.sleep(1800);
  await shot('01_title.png');
  await b.tap(180, 522);
  await b.sleep(350);
  await shot('02_map.png');
  for (const [id, name] of [[1, '03_L1.png'], [13, '04_L13.png'], [25, '05_L25.png'], [37, '06_L37.png'], [60, '07_L60.png']]) {
    await b.evaluate(`window.__JSL.openLevel(${id});`);
    await b.sleep(500);
    await shot(name);
  }
  await b.evaluate(`(() => {
    window.__JSL.openLevel(1);
    const lvl = window.LEVELS_DATA.levels[0];
    for (const s of lvl.solution) { window.__JSL.tryPick(s); if (window.__JSL.overlay === 'win') break; }
  })()`);
  await b.sleep(1100);
  await shot('08_win_L1.png');
  const failOk = await b.evaluate(`(() => {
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
        if (window.__JSL.overlay === 'fail') return id;
      }
    }
    return 0;
  })()`);
  await b.sleep(400);
  if (failOk) await shot('09_fail.png');
  console.log('done fail=', failOk, 'exceptions', b.exceptions.length, 'errors', b.consoleMsgs.filter(m => m.type === 'error').length);
} finally { b.close(); }
