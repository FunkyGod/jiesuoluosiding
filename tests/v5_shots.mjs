import { launch } from './cdp.mjs';
import path from 'node:path';
import fs from 'node:fs';
const ROOT = path.resolve(import.meta.dirname, '..');
const url = 'file:///' + path.join(ROOT, 'dist', 'index.html').replace(/\\/g, '/');
const out = path.join(ROOT, 'tests', 'v5_shots');
fs.mkdirSync(out, { recursive: true });
const b = await launch(url, { width: 390, height: 844, mobile: true, dpr: 2, wait: 1700, port: 9473 });
try {
  await b.evaluate(`localStorage.removeItem('jsls_save_v2'); location.reload();`);
  await b.sleep(1800);
  await b.screenshot(path.join(out, '01_title.png'));
  // settings from title gear
  await b.tap(325, 35); await b.sleep(300);
  await b.screenshot(path.join(out, '04_settings.png'));
  await b.tap(294, 128); await b.sleep(250);
  // map + toolbox
  await b.tap(180, 522); await b.sleep(300);
  await b.screenshot(path.join(out, '02_map.png'));
  await b.tap(321, 30); await b.sleep(300);
  await b.screenshot(path.join(out, '08_toolbox.png'));
  await b.tap(180, 110 + 420 - 56 + 21); await b.sleep(250);
  // play L1
  await b.tap(67, 209); await b.sleep(600);
  await b.screenshot(path.join(out, '03_play_L1.png'));
  // pause from play
  await b.tap(34, 34); await b.sleep(300);
  await b.screenshot(path.join(out, '05_pause.png'));
  await b.tap(180, 130 + 118 + 24); await b.sleep(250);
  // L60 / L37
  await b.evaluate('window.__JSL.openLevel(60);'); await b.sleep(600);
  await b.screenshot(path.join(out, '06_play_L60.png'));
  await b.evaluate('window.__JSL.openLevel(37);'); await b.sleep(600);
  await b.screenshot(path.join(out, '07_play_L37.png'));
  // win L1
  await b.evaluate(`(() => { window.__JSL.openLevel(1); const lvl = window.LEVELS_DATA.levels[0]; for (const s of lvl.solution) { window.__JSL.tryPick(s); if (window.__JSL.overlay === 'win') break; } })()`); await b.sleep(1200);
  await b.screenshot(path.join(out, '09_win.png'));
  // fail
  const fail = await b.evaluate(`(() => { for (let id = 1; id <= 60; id++) { window.__JSL.openLevel(id); const g = window.__JSL.state; let guard = 0; while (window.__JSL.overlay !== 'fail' && guard++ < 30) { let chosen = -1; for (let s = 0; s < g.meta.n; s++) { if (g.removed[s] || !window.__JSL.isTopmost(s)) continue; const c = g.meta.screws[s].color; if (!g.shelf.some(b => b.color === c && b.occ < b.cap)) { chosen = s; break; } } if (chosen < 0) break; window.__JSL.tryPick(chosen); if (window.__JSL.overlay === 'fail') return id; } } return 0; })()`);
  await b.sleep(500);
  await b.screenshot(path.join(out, '10_fail.png'));
  const md5s = ['04_settings.png','05_pause.png','08_toolbox.png'].map(f => { const c = fs.readFileSync(path.join(out, f)); return c.length; });
  console.log('shots done failLevel', fail, 'sizes', md5s.join(','), 'exceptions', b.exceptions.length, 'errors', b.consoleMsgs.filter(m => m.type === 'error').length);
} finally { b.close(); }
