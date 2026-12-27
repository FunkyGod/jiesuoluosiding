import { launch } from './cdp.mjs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const url = 'file:///' + path.join(ROOT, 'dist', 'index.html').replace(/\\/g, '/');
let pass = 0, fail = 0; const fails = [];
function ok(c, n) { if (c) { pass++; console.log('PASS', n); } else { fail++; fails.push(n); console.log('FAIL', n); } }
const sizes = [[360,640],[390,844],[412,915],[430,932],[768,1024],[844,390]];
let port = 9490;
for (const [w,h] of sizes) {
  const b = await launch(url, { width: w, height: h, mobile: true, dpr: 2, wait: 1200, port: port++ });
  try {
    const fit = await b.evaluate(`(() => {
      const r = document.getElementById('game').getBoundingClientRect();
      const rot = getComputedStyle(document.getElementById('rotate')).display;
      return { x:r.x, y:r.y, w:r.width, h:r.height, iw:innerWidth, ih:innerHeight, rot };
    })()`);
    const landscape = w > h;
    if (landscape) {
      ok(fit.rot === 'flex', `rotate hint shown at ${w}x${h}`);
    } else {
      ok(fit.w <= fit.iw + 1 && fit.h <= fit.ih + 1 && fit.x >= -1 && fit.y >= -1 && fit.w / fit.h > 0.55, `canvas fits ${w}x${h}`);
    }
    ok(b.exceptions.length === 0, `no exceptions at ${w}x${h}`);
    if (w === 390) {
      // FPS check on L60
      await b.evaluate('window.__JSL.openLevel(60);');
      await b.sleep(400);
      const fps = await b.evaluate(`new Promise(res => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 1500) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); } requestAnimationFrame(f); })`);
      ok(fps >= 45, `L60 rendering fps >= 45 (${fps.toFixed(1)})`);
      // tutorial skip visible on L1 and works
      await b.evaluate('window.__JSL.openLevel(1);'); await b.sleep(300);
      const tut = await b.evaluate('window.__JSL.save.flags.tutorialDone');
      await b.tap(321, 520); await b.sleep(250);
      const skipped = await b.evaluate('window.__JSL.save.flags.tutorialDone === true');
      ok(skipped || tut, 'L1 tutorial skip works');
      // go to map via pause -> return map
      await b.tap(34, 34); await b.sleep(200);
      await b.tap(180, 130 + 230 + 21); await b.sleep(300);
      const onMap = await b.evaluate('window.__JSL.screen === "map"');
      ok(onMap, 'navigate back to map');
      // swipe from chapter1 left -> chapter2
      await b.evaluate(`(() => { const c = document.getElementById('game'); const r = c.getBoundingClientRect(); const ev = (type, x) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: r.left + x / 360 * r.width, clientY: r.top + 300 / 640 * r.height, pointerId: 1, pointerType: 'touch', isPrimary: true })); ev('pointerdown', 260); ev('pointerup', 160); })()`);
      await b.sleep(250);
      const ch = await b.evaluate('window.__JSL.save.mapChapter');
      ok(ch === 2, 'map swipe left switches to chapter 2');
    }
  } finally { b.close(); }
}
console.log(`RESULT pass=${pass} fail=${fail}`);
if (fails.length) console.log('FAILED:', fails);
process.exit(fail ? 1 : 0);
