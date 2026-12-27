import { launch } from './cdp.mjs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const url = 'file:///' + path.join(ROOT, 'dist', 'index.html').replace(/\\/g, '/');
const b = await launch(url, { width: 390, height: 844, mobile: true, dpr: 2, wait: 1500, port: 9465 });
try {
  const all = await b.evaluate(`(() => {
    const out = [];
    for (let id = 1; id <= 60; id++) {
      window.__JSL.openLevel(id);
      const g = window.__JSL.state;
      const lvl = window.LEVELS_DATA.levels[id - 1];
      let err = null, steps = 0;
      for (const s of lvl.solution) {
        if (g.finished) break;
        if (!window.__JSL.isTopmost(s)) { err = 'blocked:' + s; break; }
        window.__JSL.tryPick(s);
        steps++;
        if (window.__JSL.overlay === 'fail') { err = 'fail'; break; }
      }
      out.push({ id, finished: g.finished, overlay: window.__JSL.overlay, steps, n: lvl.solution.length, err, score: g.score, peak: g.peakTemp, comps: g.meta.NC, left: g.remaining });
    }
    return out;
  })()`);
  const bad = all.filter(x => !x.finished || x.overlay !== 'win' || x.err || x.left !== 0);
  console.log('replay 60:', 60 - bad.length, '/60');
  if (bad.length) console.log(JSON.stringify(bad.slice(0, 8), null, 1));
  // blocked screw check on a level with covered comps
  const blocked = await b.evaluate(`(() => {
    for (let id = 1; id <= 60; id++) {
      window.__JSL.openLevel(id);
      const g = window.__JSL.state;
      for (let s = 0; s < g.meta.n; s++) {
        if (!window.__JSL.isTopmost(s)) {
          const before = g.remaining;
          window.__JSL.tryPick(s);
          return { id, s, before, after: g.remaining, top: window.__JSL.isTopmost(s), overlay: window.__JSL.overlay };
        }
      }
    }
    return null;
  })()`);
  console.log('blocked test:', blocked);
  console.log('exceptions', b.exceptions.length, 'console errors', b.consoleMsgs.filter(m => m.type === 'error').length);
  if (b.exceptions.length) console.log(JSON.stringify(b.exceptions.slice(0, 2)).slice(0, 800));
} finally { b.close(); }
