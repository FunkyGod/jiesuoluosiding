// Feed 沉浸流场景：全幅糖果色背景 + 自绘主入口（单击进入详情）
export function createFeed(ctx) {
  const { ui, audio } = ctx;
  let time = 0;
  let pressed = false;
  let tapFx = 0;
  let tapX = 0;
  let tapY = 0;
  let btn = { x: 0, y: 0, w: 0, h: 0 };

  function layout() {
    const W = ui.W, H = ui.H;
    const h = Math.max(52, Math.min(64, H * 0.075));
    const y = ui.safe.bottom - 44 - h;
    const band = ui.symmetricBand(y - 8, y + h + 8);
    const w = Math.min(W * 0.76, Math.max(160, band.width - 12));
    btn = { x: band.cx - w / 2, y, w, h };
    return { W, H, cx: band.cx, band };
  }

  function pointerDown(x, y) {
    audio.unlock();
    layout();
    pressed = x >= btn.x - 6 && x <= btn.x + btn.w + 6 && y >= btn.y - 6 && y <= btn.y + btn.h + 6;
    if (!pressed) { tapFx = time + 0.45; tapX = x; tapY = y; audio.play('tap'); }
    return null;
  }

  function pointerUp(x, y) {
    if (!pressed) return null;
    pressed = false;
    layout();
    if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
      audio.play('clear1');
      return 'enter-detail';
    }
    return null;
  }

  function pointerCancel() { pressed = false; }
  function update(dt) { time += dt; }
  function mount() {}
  function unmount() {}
  function onHide() {}
  function onShow() {}

  function drawComp(cx, cy, w, h, rot, main, dark, light, screws) {
    const c = ui.ctx;
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    // 厚度侧面
    ui.rr(-w / 2, -h / 2 + 8, w, h, Math.min(w, h) * 0.32);
    c.fillStyle = dark; c.fill();
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 8; c.stroke();
    // 顶面
    ui.rr(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.32);
    c.fillStyle = main; c.fill();
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 7; c.stroke();
    // 高光
    c.save();
    c.globalAlpha = 0.28;
    ui.rr(-w / 2 + 12, -h / 2 + 10, w * 0.42, Math.max(6, h * 0.14), 8);
    c.fillStyle = light; c.fill();
    c.restore();
    // 螺丝
    for (const s of screws) {
      const sx = s[0] * w, sy = s[1] * h;
      c.beginPath(); c.arc(sx, sy, 15, 0, Math.PI * 2);
      c.fillStyle = '#3B4A6E'; c.fill();
      c.beginPath(); c.arc(sx, sy - 2, 13.5, 0, Math.PI * 2);
      c.fillStyle = s[2]; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx - 6, sy - 2); c.lineTo(sx + 6, sy - 2);
      c.moveTo(sx, sy - 8); c.lineTo(sx, sy + 4); c.stroke();
    }
    c.restore();
  }

  function render() {
    const c = ui.ctx;
    const { W, H, cx, band } = layout();
    // 全幅背景
    c.save();
    c.fillStyle = '#8FD0F6';
    c.fillRect(0, 0, W, H);
    // 放射光
    c.translate(W / 2, H * 0.36);
    for (let i = 0; i < 12; i++) {
      c.save();
      c.rotate((i / 12) * Math.PI * 2 + time * 0.05);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-H * 0.16, -H * 1.1);
      c.lineTo(H * 0.16, -H * 1.1);
      c.closePath();
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fill();
      c.restore();
    }
    c.restore();
    // 云朵底部
    c.fillStyle = 'rgba(239,250,255,0.55)';
    for (const [bx, by, br] of [[W * 0.12, H * 0.94, W * 0.32], [W * 0.88, H * 0.97, W * 0.42], [W * 0.5, H * 1.02, W * 0.5]]) {
      c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fill();
    }
    // 顶部小标题
    ui.text('解压拆螺丝 · 离线单机', cx, ui.safe.top + 18, { size: 13, weight: 800, color: 'rgba(21,73,142,0.8)' });
    // 标题
    const titleSize = Math.min(44, Math.max(30, W * 0.105));
    ui.text('结束螺丝钉', cx, ui.safe.top + 62, { size: titleSize, weight: 900, color: '#FFE24A', stroke: '#1B4E96', strokeW: 10 });
    ui.text('结束螺丝钉', cx, ui.safe.top + 62, { size: titleSize, weight: 900, color: '#FFE24A' });
    ui.text('拧下螺丝 · 同色入盒 · 拆光掉落', cx, ui.safe.top + 102, { size: 14, weight: 800, color: '#FFFFFF', stroke: 'rgba(27,78,150,0.85)', strokeW: 4 });

    // 主视觉：三个糖果组件 + 螺丝（全部位于安全区居中）
    const midY = Math.max(ui.safe.top + 210, H * 0.44);
    const k = Math.min(1, band.width / 330);
    const bob = Math.sin(time * 1.5) * 4;
    c.save();
    c.translate(cx, midY);
    c.scale(k, k);
    drawComp(-66, -46 + bob, 170, 112, -0.14, '#FF92D0', '#D95BA8', '#FFD3EC', [
      [-0.30, 0.05, '#1FD0EE'], [0.18, 0.22, '#FFCB0F'], [-0.02, -0.22, '#AB4AFA'],
    ]);
    drawComp(74, 34 - bob * 0.8, 136, 124, 0.16, '#91EFA0', '#5DBE66', '#DCFFD9', [
      [-0.18, -0.06, '#F7690E'], [0.26, 0.12, '#AB4AFA'], [0.04, 0.32, '#F06CA8'],
    ]);
    drawComp(-30, 108 + bob * 0.6, 108, 104, -0.05, '#75D3FF', '#3494CC', '#C9EEFF', [
      [-0.12, 0.22, '#1FD0EE'], [0.22, 0.26, '#FFCB0F'],
    ]);
    // 散落螺丝
    for (const [sx, sy, col] of [[-150, 96, '#AB4AFA'], [158, -70, '#FFCB0F'], [144, 122, '#FFCB0F']]) {
      c.save();
      c.translate(sx, sy);
      c.rotate(Math.sin(time * 2 + sx) * 0.12);
      c.beginPath(); c.arc(0, 0, 16, 0, Math.PI * 2);
      c.fillStyle = '#3B4A6E'; c.fill();
      c.beginPath(); c.arc(0, -2, 14.5, 0, Math.PI * 2);
      c.fillStyle = col; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-6, -2); c.lineTo(6, -2); c.moveTo(0, -8); c.lineTo(0, 4); c.stroke();
      c.restore();
    }
    c.restore();

    // 点击空白处的小反馈：波纹 + 螺丝闪光
    if (time < tapFx) {
      const p = 1 - (tapFx - time) / 0.45;
      c.save();
      c.globalAlpha = (1 - p) * 0.7;
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 3;
      c.beginPath(); c.arc(tapX, tapY, 12 + p * 46, 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    // 玩法小标签
    const tagY = Math.min(btn.y - 78, midY + 190 * k);
    ui.text('60 关全部开放 · 无广告 · 无内购', cx, tagY, { size: 13, weight: 800, color: '#1B4E96' });
    ui.text('点一下拧下螺丝，同色满 3 清空', cx, tagY + 24, { size: 12, weight: 700, color: 'rgba(27,78,150,0.82)' });

    // 主入口按钮（自绘）
    const oy = pressed ? 3 : 0;
    ui.rr(btn.x, btn.y + 5, btn.w, btn.h, btn.h / 2);
    c.fillStyle = '#1B5FA8'; c.fill();
    ui.rr(btn.x, btn.y + oy, btn.w, btn.h, btn.h / 2);
    c.fillStyle = '#2E7BD6'; c.fill();
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 4; c.stroke();
    ui.rr(btn.x + 8, btn.y + oy + 7, btn.w - 16, Math.max(10, btn.h * 0.28), btn.h * 0.14);
    c.fillStyle = 'rgba(255,255,255,0.26)'; c.fill();
    const fs = Math.min(22, ui.fitText('拧螺丝，开始挑战', btn.w - 40, 22, 14, 900));
    ui.text('拧螺丝，开始挑战', btn.x + btn.w / 2, btn.y + oy + btn.h / 2 + 1, { size: fs, weight: 900, color: '#FFFFFF' });
  }

  return { mount, unmount, layout, pointerDown, pointerUp, pointerCancel, update, render, onHide, onShow };
}
