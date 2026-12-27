// 录制《结束螺丝钉》真实实机玩法视频（TapTap 开发者平台实机录屏）
// 用法：node tools/record-gameplay.mjs [level=60] [seconds=26]
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEVEL = Number(process.argv[2] || 60);
const SECONDS = Number(process.argv[3] || 26);
const TMP = path.join(ROOT, '.tmp', 'video-frames');
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
const OUT = path.join(ROOT, 'publish', 'materials', 'gameplay-demo.mp4');
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const url = 'file:///' + path.join(ROOT, 'dist', 'index.html').replace(/\\/g, '/');
const port = 9591;
const prof = (process.env.TEMP || '/tmp') + '/chrome-lw-rec-' + Date.now();
const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${port}`, '--user-data-dir=' + prof, '--autoplay-policy=no-user-gesture-required', url], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target = null;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(200);
  try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = list.find((t) => t.type === 'page'); } catch {}
}
if (!target) { proc.kill(); throw new Error('no chrome target'); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const frames = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Page.screencastFrame') {
    const p = m.params;
    frames.push({ ts: p.metadata.timestamp, data: p.data });
    ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId: p.sessionId } }));
  }
});
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(2500);
const rect = await evaluate(`(()=>{const el=document.getElementById('game');const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
const tapLogical = async (lx, ly) => {
  const x = rect.x + lx * rect.w / 360, y = rect.y + ly * rect.h / 640;
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(35);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};
// 直接进入目标关卡（真实对局画面，无菜单/结算）
await evaluate(`window.__JSL.openLevel(${LEVEL});`);
await sleep(500);
const plan = await evaluate(`(() => {
  const lv = window.LEVELS_DATA.levels[${LEVEL} - 1];
  const meta = window.__JSL.state.meta;
  return lv.solution.map(s => ({ s, x: meta.screws[s].x, y: meta.screws[s].y }));
})()`);
console.log('level', LEVEL, 'solution', plan.length, 'screws');
await send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
const t0 = Date.now();
let idx = 0;
while ((Date.now() - t0) / 1000 < SECONDS && idx < plan.length - 6) {
  const p = plan[idx++];
  await tapLogical(p.x, p.y);
  await sleep(430);
  if (idx % 10 === 0) console.log('picked', idx, 'elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
await sleep(400);
await send('Page.stopScreencast');
await sleep(200);
try { ws.close(); } catch {}
proc.kill();
console.log('frames', frames.length, 'span', ((frames[frames.length - 1].ts - frames[0].ts)).toFixed(2) + 's');

// 写帧 + concat 时间表
const list = [];
let lastTs = frames[0].ts;
for (let i = 0; i < frames.length; i++) {
  const name = `f-${String(i).padStart(5, '0')}.jpg`;
  fs.writeFileSync(path.join(TMP, name), Buffer.from(frames[i].data, 'base64'));
  const nextTs = i + 1 < frames.length ? frames[i + 1].ts : frames[i].ts + 0.04;
  const dur = Math.max(0.01, Math.min(0.5, nextTs - frames[i].ts));
  list.push(`file '${name}'`, `duration ${dur.toFixed(4)}`);
  lastTs = nextTs;
}
list.push(`file 'f-${String(frames.length - 1).padStart(5, '0')}.jpg'`);
fs.writeFileSync(path.join(TMP, 'list.txt'), list.join('\n'));
const probe = () => {
  try { return execFileSync(FFMPEG, ['-i', OUT], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(); } catch (e) { return (e.stderr || '').toString(); }
};
execFileSync(FFMPEG, ['-y', '-f', 'concat', '-safe', '0', '-i', path.join(TMP, 'list.txt'),
  '-vf', 'fps=30,scale=780:1688:flags=lanczos,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-movflags', '+faststart', '-an', OUT], { stdio: 'inherit' });
const info = probe();
const m = info.match(/Duration: ([0-9:.]+)/);
console.log('video', OUT, fs.statSync(OUT).size, 'B', m ? m[1] : '');
