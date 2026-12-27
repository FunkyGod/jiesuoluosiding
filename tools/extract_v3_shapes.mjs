import { launch } from '../tests/cdp.mjs';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
// V3 shape path data from docs/planning/originals_v3/draw.cjs
const shapes = [
 ["cloud","M-106 59C-176 59 -160 -27 -102 -32Q-82 -32 -68 -51C-45 -79 0 -83 23 -52Q32 -43 45 -48C81 -61 104 -38 109 -16C165 -8 160 59 115 59Z",[[-111,25],[0,-24],[110,25]]],
 ["heart","M-1 106Q-13 106 -98 23C-190 -71 -65 -155 0 -77C70 -155 186 -61 99 23Q11 106 -1 106Z",[[-70,-40],[70,-40],[0,45]]],
 ["L","M-135 -70A65 65 0 0 1 -5 -70V2H68A66 66 0 0 1 68 134H-70Q-135 134 -135 69Z",[[-71,-73],[-71,69],[71,69]]],
 ["teardrop","M-16 -110Q0 -130 16 -110C47 -65 103 -19 103 30C103 160 -103 160 -103 30C-103 -19 -47 -65 -16 -110Z",[[0,-54],[-51,44],[51,44]]],
 ["rounded_rect","M-102 -88H102Q140 -88 140 -50V50Q140 88 102 88H-102Q-140 88 -140 50V-50Q-140 -88 -102 -88Z",[[-91,-40],[91,-40],[-91,40],[91,40]]],
 ["pill","M-95 -56H95A56 56 0 0 1 95 56H-95A56 56 0 0 1 -95 -56Z",[[-97,0],[0,0],[97,0]]],
 ["arch","M-135 68V15A135 135 0 0 1 135 15V68A43 43 0 0 1 49 68V15A49 49 0 0 0 -49 15V68A43 43 0 0 1 -135 68Z",[[-92,65],[0,-77],[92,65]]],
 ["petal","M0 -74C60 -184 184 -60 74 0C184 60 60 184 0 74C-60 184 -184 60 -74 0C-184 -60 -60 -184 0 -74Z",[[-57,-57],[57,-57],[-57,57],[57,57]]],
 ["tri","M-31 -92Q0 -143 31 -92L129 54Q163 109 95 109H-95Q-163 109 -129 54Z",[[0,-53],[-80,60],[80,60]]],
 ["hex","M-47 -110H47Q61 -110 70 -96L125 -14Q135 0 125 14L70 96Q61 110 47 110H-47Q-61 110 -70 96L-125 14Q-135 0 -125 -14L-70 -96Q-61 -110 -47 -110Z",[[0,-65],[74,0],[-74,0],[0,65]]],
 ["star","M-21 -120Q0 -158 21 -120L51 -61L119 -49Q160 -41 127 -7L78 40L89 102Q95 144 56 125L0 95L-56 125Q-95 144 -89 102L-78 40L-127 -7Q-160 -41 -119 -49L-51 -61Z",[[0,-67],[-56,55],[56,55]]],
 ["flower","M-43 -85C-37 -148 37 -148 43 -85C106 -123 150 -43 103 0C150 43 106 123 43 85C37 148 -37 148 -43 85C-106 123 -150 43 -103 0C-150 -43 -106 -123 -43 -85Z",[[0,-69],[-69,0],[69,0],[0,69]]]
];
const html = '<!doctype html><html><body><svg id="s" xmlns="http://www.w3.org/2000/svg" width="800" height="800"></svg><canvas id="game" width="10" height="10" style="position:absolute;left:0;top:0"></canvas></body></html>';
const b = await launch('data:text/html,'+encodeURIComponent(html), { width: 800, height: 800, wait: 400, port: 9481 });
const res = await b.evaluate(`(() => {
  const shapes = ${JSON.stringify(shapes)};
  const svg = document.getElementById('s');
  const out = {};
  for (const [name, d, anchors] of shapes) {
    const p = document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d', d); svg.appendChild(p);
    const L = p.getTotalLength();
    const N = 72;
    const pts = [];
    for (let i=0;i<N;i++) { const pt = p.getPointAtLength(L*i/N); pts.push([pt.x, pt.y]); }
    const bbox = p.getBBox();
    const cx = bbox.x + bbox.width/2, cy = bbox.y + bbox.height/2;
    const poly = pts.map(([x,y]) => [ (x-cx)/bbox.width, (y-cy)/bbox.height ]);
    out[name] = { poly, aspect: +(bbox.height/bbox.width).toFixed(4), w: bbox.width, h: bbox.height, anchors };
    svg.removeChild(p);
  }
  return out;
})()`);
fs.writeFileSync(path.join(ROOT,'docs','planning','shapes_v3.json'), JSON.stringify(res,null,1));
console.log(Object.keys(res), 'saved');
for (const [k,v] of Object.entries(res)) console.log(k, v.aspect, v.poly.length);
b.close();
