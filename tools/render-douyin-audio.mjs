// 离线渲染《结束螺丝钉》程序化音效与背景音乐为 44.1kHz 单声道 MP3（供抖音小站适配版播放）
// 用法：node tools/render-douyin-audio.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch } from '../tests/cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTWAV = path.join(ROOT, '.tmp', 'douyin-audio-wav');
const OUTMP3 = path.join(ROOT, 'publish', 'common', 'douyin-audio');
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
fs.rmSync(OUTWAV, { recursive: true, force: true });
fs.mkdirSync(OUTWAV, { recursive: true });
fs.mkdirSync(OUTMP3, { recursive: true });

const html = `<!DOCTYPE html><html><body><canvas id="game"></canvas><script>
window.__renderAll = async function () {
  const SR = 44100;
  function makeCtx(dur) { return new OfflineAudioContext(1, Math.ceil(SR * dur), SR); }
  function tone(ctx, freq, dur, type, vol, delay, slideTo) {
    const t0 = (delay || 0) + 0.01;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(ctx, dur, vol, freq, delay) {
    const t0 = (delay || 0) + 0.01;
    const len = Math.floor(SR * dur);
    const buf = ctx.createBuffer(1, len, SR);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1200;
    const g = ctx.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(t0);
  }
  const defs = {
    tap: [0.2, (c) => { tone(c, 1200, 0.04, 'square', 0.12, 0, 800); noise(c, 0.05, 0.06, 2500); }],
    ding0: [0.2, (c) => tone(c, 880, 0.09, 'sine', 0.22)],
    ding1: [0.2, (c) => tone(c, 1046, 0.09, 'sine', 0.22)],
    ding2: [0.2, (c) => tone(c, 1318, 0.09, 'sine', 0.22)],
    temp: [0.2, (c) => tone(c, 420, 0.06, 'triangle', 0.18)],
    drop: [0.4, (c) => { noise(c, 0.18, 0.3, 110); tone(c, 70, 0.18, 'sine', 0.25); }],
    fail: [0.6, (c) => { tone(c, 330, 0.16, 'sawtooth', 0.14, 0, 220); tone(c, 220, 0.22, 'sawtooth', 0.14, 0.14, 150); noise(c, 0.08, 0.15, 600); }],
    win1: [0.9, (c) => { [523, 659, 784, 1046, 1318].forEach((n, i) => tone(c, n, 0.16, 'sine', 0.18, i * 0.09)); }],
    win3: [1.3, (c) => { [523, 659, 784, 1046, 1318].forEach((n, i) => tone(c, n, 0.16, 'sine', 0.18, i * 0.09)); tone(c, 1568, 0.4, 'triangle', 0.16, 0.48); tone(c, 1318, 0.4, 'triangle', 0.12, 0.48); }],
    buy: [0.3, (c) => { tone(c, 880, 0.08, 'sine', 0.16); tone(c, 1174, 0.12, 'sine', 0.16, 0.06); }],
  };
  for (let combo = 1; combo <= 6; combo++) {
    defs['clear' + combo] = [0.5, (c) => {
      const k = Math.min(12, combo * 2 - 2);
      tone(c, 1046 * Math.pow(2, k / 12), 0.12, 'sine', 0.2, 0);
      tone(c, 1318 * Math.pow(2, k / 12), 0.12, 'sine', 0.18, 0.06);
      tone(c, 1568 * Math.pow(2, k / 12), 0.18, 'sine', 0.18, 0.12);
      noise(c, 0.12, 0.05, 3500);
    }];
  }
  // 背景音乐：16 步 × 0.43s 循环
  defs.music = [7.0, (c) => {
    const SEQ = [523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25, 523.25, 659.25, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33];
    for (let step = 0; step < 16; step++) {
      const f = SEQ[step % SEQ.length];
      const t0 = step * 0.43 + 0.02;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.035, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
      o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 0.4);
      if (step % 4 === 0) {
        const o2 = c.createOscillator(), g2 = c.createGain();
        o2.type = 'triangle'; o2.frequency.setValueAtTime(f / 4, t0);
        g2.gain.setValueAtTime(0.0001, t0);
        g2.gain.exponentialRampToValueAtTime(0.04, t0 + 0.06);
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
        o2.connect(g2); g2.connect(c.destination); o2.start(t0); o2.stop(t0 + 0.55);
      }
    }
  }];
  const out = {};
  for (const [name, [dur, fn]] of Object.entries(defs)) {
    const ctx = makeCtx(dur);
    fn(ctx);
    const buf = await ctx.startRendering();
    const data = buf.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
    const scale = peak > 0.95 ? 0.95 / peak : 1;
    const bytes = new Uint8Array(44 + data.length * 2);
    const dv = new DataView(bytes.buffer);
    const wstr = (o, s) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
    wstr(0, 'RIFF'); dv.setUint32(4, 36 + data.length * 2, true); wstr(8, 'WAVEfmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, SR, true); dv.setUint32(28, SR * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    wstr(36, 'data'); dv.setUint32(40, data.length * 2, true);
    for (let i = 0; i < data.length; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i] * scale)) * 32767, true);
    let bin = ''; const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    out[name] = btoa(bin);
  }
  return out;
};
</script></body></html>`;
const pagePath = path.join(ROOT, '.tmp', 'audio-render.html');
fs.writeFileSync(pagePath, html);
const url = 'file:///' + pagePath.replace(/\\/g, '/');
const b = await launch(url, { width: 320, height: 240, wait: 300, port: 9581 });
let sounds;
try {
  sounds = await b.evaluate('window.__renderAll()');
} finally {
  b.close();
}
for (const [name, b64] of Object.entries(sounds)) {
  const wav = path.join(OUTWAV, name + '.wav');
  fs.writeFileSync(wav, Buffer.from(b64, 'base64'));
  const mp3 = path.join(OUTMP3, name + '.mp3');
  execFileSync(FFMPEG, ['-y', '-i', wav, '-ac', '1', '-ar', '44100', '-b:a', '64k', mp3], { stdio: 'ignore' });
  console.log(name, (fs.statSync(mp3).size / 1024).toFixed(1) + ' KB');
}
console.log('audio done ->', OUTMP3);
