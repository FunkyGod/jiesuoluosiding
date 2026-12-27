#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成 Sculta-Pipe 3D 模型配方（《结束螺丝钉》v2 异形组件版）
- 与 docs/planning/originals_v2/ 原画、assets_v2/ 素材保持同色同形
- 输出 tools/sculta_recipes/*.sculta
"""
import os, json, math, os, random, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tools', 'sculta_recipes')
os.makedirs(OUT, exist_ok=True)

LV = json.load(open(os.path.join(ROOT, 'src', 'levels.json'), encoding='utf-8'))
SHAPES = LV['shapes']

# ---------- 色板（与 assets_v2 / 原画一致） ----------
PAL = {
    'white': (1.0, 1.0, 1.0),
    'pink': (1.0, 0.62, 0.77),
    'coral': (1.0, 0.56, 0.48),
    'mint': (0.61, 0.89, 0.74),
    'lavender': (0.78, 0.67, 0.97),
    'cream': (1.0, 0.88, 0.54),
    'sky': (0.60, 0.85, 0.97),
    'box_green': (0.43, 0.76, 0.18),
    'box_cyan': (0.18, 0.77, 0.84),
    'box_yellow': (0.96, 0.76, 0.15),
    'box_pink': (0.94, 0.42, 0.66),
    'box_purple': (0.65, 0.42, 0.88),
    'box_orange': (0.96, 0.54, 0.18),
    'teal': (0.37, 0.85, 0.73),
    'teal_dark': (0.20, 0.62, 0.52),
    'slot_gray': (0.68, 0.71, 0.75),
    'slot_dark': (0.36, 0.40, 0.44),
    'hole_dark': (0.42, 0.46, 0.52),
    'tool_blue': (0.18, 0.48, 0.84),
    'tool_blue_l': (0.35, 0.68, 0.97),
    'cardboard': (0.85, 0.63, 0.35),
    'cardboard_l': (0.94, 0.77, 0.52),
    'gold': (1.0, 0.80, 0.25),
    'gold_l': (1.0, 0.92, 0.60),
    'broom': (1.0, 0.76, 0.20),
    'broom_d': (0.80, 0.50, 0.12),
    'liquid': (0.29, 0.83, 0.42),
    'liquid_l': (0.70, 0.97, 0.78),
    'metal': (0.78, 0.81, 0.85),
    'title_blue': (0.18, 0.37, 0.66),
    'bg_blue': (0.56, 0.84, 0.96),
    'bg_blue_d': (0.42, 0.74, 0.90),
}
# 螺丝颜色（与 assets_v2 screw_* 对应）
SCREW_COLORS = {
    'green': (0.43, 0.76, 0.18),
    'cyan': (0.18, 0.77, 0.84),
    'yellow': (0.96, 0.76, 0.15),
    'pink': (0.94, 0.42, 0.66),
    'purple': (0.65, 0.42, 0.88),
    'orange': (0.96, 0.54, 0.18),
}


def mat_defs():
    lines = ['units("mm")']
    for name, c in PAL.items():
        lines.append(f'def m_{name}(x)=x | mat("{name}", color=({c[0]}, {c[1]}, {c[2]}), metallic={0.06 if name not in ("gold","metal","slot_gray") else 0.55}, roughness={0.26 if name not in ("slot_gray","cardboard") else 0.38})')
    for name, c in SCREW_COLORS.items():
        lines.append(f'def s_{name}(x)=x | mat("screw_{name}", color=({c[0]}, {c[1]}, {c[2]}), metallic=0.15, roughness=0.22)')
    lines.append('def m_gloss(x)=x | mat("gloss_white", color=(1.0, 1.0, 1.0, 0.42), metallic=0.0, roughness=0.12, alpha=0.42)')
    lines.append('def m_silver(x)=x | mat("metal_silver", color=(0.76, 0.79, 0.83), metallic=0.8, roughness=0.25)')
    return lines


def fmt_pts(pts):
    return '[' + ', '.join(f'({x:.2f}, {y:.2f})' for x, y in pts) + ']'


def shape_poly_mm(name, w, sx=1.0):
    """levels.json 归一化多边形 → Sculta 2D 坐标 (x, y_up)，y_up = -y_down*h；超过 26 点时均匀抽稀"""
    sh = SHAPES[name]
    h = w * sh['aspect']
    src = sh['poly']
    if len(src) > 26:
        step = len(src) / 26.0
        src = [src[int(i * step)] for i in range(26)]
    poly = [(round(x * w * sx, 2), round(-y * h * sx, 2)) for x, y in src]
    return poly, w, h


def point_in_poly(x, y, poly):
    inside = False
    n = len(poly); j = n - 1
    for i in range(n):
        xi, yi = poly[i]; xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def dist_seg(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay; wx, wy = px - ax, py - ay
    c1 = vx * wx + vy * wy
    if c1 <= 0: return math.hypot(px - ax, py - ay)
    c2 = vx * vx + vy * vy
    if c2 <= c1: return math.hypot(px - bx, py - by)
    t = c1 / c2
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def dist_boundary(x, y, poly):
    d = 1e9; n = len(poly)
    for i in range(n):
        a = poly[i]; b = poly[(i + 1) % n]
        d = min(d, dist_seg(x, y, a[0], a[1], b[0], b[1]))
    return d


def anchors(poly, w, h, n, margin=10.0, spacing=30.0, seed=1):
    rng = random.Random(seed)
    xs = [p[0] for p in poly]; ys = [p[1] for p in poly]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    cands = []
    step = 3.0
    y = y0
    while y <= y1:
        x = x0
        while x <= x1:
            if point_in_poly(x, y, poly) and dist_boundary(x, y, poly) >= margin:
                cands.append((x, y))
            x += step
        y += step
    if len(cands) < n:
        return anchors(poly, w, h, n, max(5.0, margin - 2), max(18.0, spacing - 4), seed + 7)
    best = None
    for _ in range(30):
        chosen = [rng.choice(cands)]
        while len(chosen) < n:
            bestp = None; bestd = -1
            for p in cands:
                dmin = min(math.hypot(p[0] - q[0], p[1] - q[1]) for q in chosen)
                if dmin > bestd:
                    bestd = dmin; bestp = p
            if bestp is None or bestd < spacing:
                break
            chosen.append(bestp)
        if len(chosen) == n:
            best = chosen
            break
    return best


def scaled_poly(poly, f):
    cx = sum(p[0] for p in poly) / len(poly)
    cy = sum(p[1] for p in poly) / len(poly)
    return [(cx + (x - cx) * f, cy + (y - cy) * f) for x, y in poly]


def screw_head_code(var, color, x, y, z, r=12.0, h=6.0):
    """局部 Z 轴螺丝头，rot(90,0,0) 后朝向 -Y（正面），放在 (x,y,z)，y 为背面接触面"""
    fn = f's_{color}'
    return (f'{var} = {fn}(cyl({r}, {h}, 56) | bevel(top_rim, 1.5, 2) | '
            f'cut(box({r*1.45:.2f}, {r*0.30:.2f}, {h*0.40:.2f}), at=(0, 0, {h/2 - h*0.20:.2f})) | '
            f'cut(box({r*0.30:.2f}, {r*1.45:.2f}, {h*0.40:.2f}), at=(0, 0, {h/2 - h*0.20:.2f})) | '
            f'rot(90, 0, 0) | move({x:.2f}, {y - h/2:.2f}, {z:.2f}))')


def component_code(prefix, shape, w, color, screw_cols, n_screws=3, cx=0, cz=0, y_base=0, screws=True):
    """生成一个异形组件的 Sculta 代码：白底 + 彩色面 + 高光带 + 螺丝
    y_base: 白底背面位置（0 表示贴墙），越负越靠前
    """
    poly, ww, hh = shape_poly_mm(shape, w)
    wpoly = scaled_poly(poly, 1.075)
    lines = []
    # 临时多边形
    lines.append(f'_poly = {fmt_pts(poly)}')
    lines.append(f'_wpoly = {fmt_pts(wpoly)}')
    # 白底（后层）
    lines.append(f'{prefix}_base = m_white(extrude2d(_wpoly, 0, 4) | bevel(top_rim, 1.0, 2) | rot(90, 0, 0) | move({cx:.2f}, {y_base:.2f}, {cz:.2f}))')
    # 彩色面（前层，突出 1mm）
    lines.append(f'{prefix}_face = m_{color}(extrude2d(_poly, 0, 7) | bevel(top_rim, 1.5, 2) | rot(90, 0, 0) | move({cx:.2f}, {y_base - 1:.2f}, {cz:.2f}))')
    # 高光带：两条斜向白带，与彩色面求交
    # 带子多边形（2D，宽 ww 范围，旋转 -32° 的平行四边形）
    ang = math.radians(-32)
    ca, sa = math.cos(ang), math.sin(ang)
    def rot2(x, y):
        return (x * ca - y * sa, x * sa + y * ca)
    def band(offset, bw=14.0, bl=ww * 1.6):
        pts = [(-bl/2, -bw/2), (bl/2, -bw/2), (bl/2, bw/2), (-bl/2, bw/2)]
        return [(x + offset, y) for x, y in (rot2(px, py) for px, py in pts)]
    # 用本地彩色面实体做求交（位于 y_base-1 前移，深度 7）
    lines.append(f'_solid = extrude2d(_poly, 0, 7) | rot(90, 0, 0) | move({cx:.2f}, {y_base - 1:.2f}, {cz:.2f})')
    for bi, off in enumerate([-ww * 0.20, ww * 0.12]):
        bpoly = [(x + cx, y + cz) for x, y in band(off)]
        lines.append(f'_band = extrude2d({fmt_pts(bpoly)}, 0, 2) | rot(90, 0, 0) | move(0, {y_base - 6.5:.2f}, 0)')
        lines.append(f'{prefix}_gloss{bi} = m_gloss(_band | intersect(_solid))')
    # 螺丝
    if screws:
        if n_screws == 3:
            ancs = anchors(poly, ww, hh, 3, margin=10, spacing=30, seed=hash(shape) % 999)
        else:
            ancs = anchors(poly, ww, hh, 4, margin=8, spacing=24, seed=hash(shape) % 999)
        if ancs is None:
            ancs = [(0, 0)]
        for si, (ax, az) in enumerate(ancs):
            col = screw_cols[si % len(screw_cols)]
            lines.append(screw_head_code(f'{prefix}_screw{si+1}', col, cx + ax, y_base - 8.0, cz + az, r=12.0, h=6.0))
    return lines


# ---------- 1) 螺丝套装 ----------
def gen_screws():
    lines = mat_defs()
    lines.append('# 六色十字螺丝（圆头 + 十字槽 + 螺纹杆），朝向正面 -Y')
    xs = [-100, -60, -20, 20, 60, 100]
    for i, name in enumerate(['green', 'cyan', 'yellow', 'pink', 'purple', 'orange']):
        x = xs[i]
        lines.append(f'screw_{name}_head = s_{name}(cyl(13, 6, 56) | bevel(top_rim, 1.6, 2) | cut(box(18.8, 3.9, 2.4), at=(0, 0, 2.4)) | cut(box(3.9, 18.8, 2.4), at=(0, 0, 2.4)) | rot(90, 0, 0) | move({x}, 0, 0))')
        lines.append(f'screw_{name}_shank = m_silver(thread(3.2, 4.0, 1.8, 5) | rot(90, 0, 0) | move({x}, 12.0, 0))')
    open(os.path.join(OUT, 'screws.sculta'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    return len(lines)


# ---------- 2) 收集盒套装 ----------
def box_code(prefix, color, cx, cz, locked=False):
    """收集盒：竖向圆角方盒 + 提手 + 白内衬 + 3 孔；locked=True 为解锁盒子（青绿+挂锁）"""
    lines = []
    w, d, h = 80.0, 18.0, 90.0
    col = 'teal' if locked else ('box_' + color)
    lines.append(f'{prefix}_body = m_{col}(box({w}, {d}, {h}) | bevel(all, 6, 3) | move({cx}, 0, {cz}))')
    # 提手（顶部拱形）
    lines.append(f'{prefix}_handle = m_{col}(arc_tube(center=({cx}, 0, {cz + h/2 + 4}), rx=20, rz=12, start=0, end=180, r=4) | bevel(all, 0.6, 1))')
    if not locked:
        # 白内衬面板
        lines.append(f'{prefix}_panel = m_white(box(64, 4, 68) | bevel(all, 1.8, 2) | move({cx}, -11, {cz}))')
        # 3 个孔（按 manifest holes：上中、左下、右下）
        holes = [(0.0, 16.2), (-17.6, -17.28), (17.6, -17.28)]
        for i, (hx, hz) in enumerate(holes):
            lines.append(f'{prefix}_hole{i+1} = m_hole_dark(cyl(9.5, 4, 36) | bevel(top_rim, 0.8, 1) | rot(90, 0, 0) | move({cx + hx:.2f}, -15.0, {cz + hz:.2f}))')
    else:
        # 挂锁 + 4 个文字块（示意“解锁盒子”）
        lines.append(f'{prefix}_lockbody = m_white(box(26, 4, 22) | bevel(all, 1.8, 2) | move({cx}, -11, {cz + 16}))')
        lines.append(f'{prefix}_shackle = m_white(arc_tube(center=({cx}, -15.6, {cz + 27}), rx=7.5, rz=9, start=0, end=180, r=2.6))')
        lines.append(f'{prefix}_keyhole = m_teal_dark(cyl(3.0, 3, 20) | rot(90, 0, 0) | move({cx}, -14.5, {cz + 16}))')
        # 2x2 白色方块示意 4 个汉字
        for i, (dx, dz) in enumerate([(-11, -10), (11, -10), (-11, -27), (11, -27)]):
            lines.append(f'{prefix}_txt{i+1} = m_white(box(15, 3, 11) | bevel(all, 1.35, 2) | move({cx + dx}, -10.5, {cz + dz}))')
    return lines


def gen_boxes():
    lines = mat_defs()
    lines.append('# 六色三孔收集盒 + 青绿「解锁盒子」占位，朝向正面 -Y，底部 z=0')
    cols = ['green', 'cyan', 'yellow', 'pink', 'purple', 'orange']
    pos = [(-110, 45), (0, 45), (110, 45), (-110, 185), (0, 185), (110, 185)]
    for i, c in enumerate(cols):
        lines += box_code(f'box_{c}', c, pos[i][0], pos[i][1])
    lines += box_code('box_locked', 'teal', 0, 330, locked=True)
    open(os.path.join(OUT, 'boxes.sculta'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    return len(lines)


# ---------- 3) 道具 / 槽 / 进度箱 / 星星金币 ----------
def gen_tools():
    lines = mat_defs()
    lines.append('# 暂存槽、三道具按钮（加孔位/清空孔位/熔玻璃）、进度箱、金币、星星，朝向正面 -Y')
    # 暂存槽：金属圆环 + 内凹圆盘
    lines.append('slot_ring = m_slot_gray(torus(R=17, r=4.5, segs=56, rings=28) | rot(90, 0, 0) | move(-150, -2, 40))')
    lines.append('slot_inner = m_slot_dark(cyl(13, 3, 48) | bevel(top_rim, 0.8, 1) | rot(90, 0, 0) | move(-150, -1.5, 40))')
    # 道具按钮底板 3 个
    xs = [-45, 75, 195]
    for i, x in enumerate(xs):
        lines.append(f'tool_btn{i+1}_base = m_tool_blue(box(108, 10, 54) | bevel(all, 12, 3) | move({x}, 0, 40))')
        lines.append(f'tool_btn{i+1}_rim = m_tool_blue_l(box(100, 3, 46) | bevel(all, 10, 2) | move({x}, -5.5, 40))')
    # 加孔位：灰圆 + 加号
    bx = xs[0]
    lines.append(f'icon_slot_disc = m_slot_gray(cyl(16, 5, 48) | bevel(top_rim, 1.2, 2) | rot(90, 0, 0) | move({bx - 26}, -9, 40))')
    lines.append(f'icon_slot_plus_h = m_white(box(17, 3, 5.5) | bevel(all, 2, 2) | move({bx - 26}, -10.5, 40))')
    lines.append(f'icon_slot_plus_v = m_white(box(5.5, 3, 17) | bevel(all, 2, 2) | move({bx - 26}, -10.5, 40))')
    # 清空孔位：扫帚（黄色梯形刷头 + 橙棕柄 + 刷毛）
    bx = xs[1]
    # 柄：旋转圆角长条
    lines.append(f'icon_clear_handle = m_broom_d(box(34, 4, 7) | bevel(all, 3, 2) | rot(0, -38, 0) | move({bx - 22}, -9, 46))')
    # 刷头梯形（2D 多边形，x,y_up）
    broom = [(-16, -10), (14, -10), (10, 10), (-10, 10)]
    lines.append(f'icon_clear_head = m_broom(extrude2d({fmt_pts([(bx - 24 + x, 40 + y) for x, y in broom])}, 0, 5) | bevel(top_rim, 1.2, 2) | rot(90, 0, 0) | move(0, -9, 0))')
    for k in range(4):
        lines.append(f'icon_clear_bristle{k+1} = m_broom_d(box(3, 4, 9) | bevel(all, 1, 1) | move({bx - 31 + k * 5.5:.1f}, -9, 33))')
    # 熔玻璃：烧瓶（瓶身多边形 + 瓶颈 + 绿色液体 + 高光）
    bx = xs[2]
    flask = [(-12, 0), (12, 0), (12, 10), (18, 28), (14, 36), (-14, 36), (-18, 28), (-12, 10)]
    lines.append(f'icon_melt_flask = m_white(extrude2d({fmt_pts([(bx - 20 + x, 24 + y) for x, y in flask])}, 0, 5) | bevel(top_rim, 1.5, 2) | rot(90, 0, 0) | move(0, -9, 0))')
    liquid = [(-14, 2), (14, 2), (18, 18), (-18, 18)]
    lines.append(f'icon_melt_liquid = m_liquid(extrude2d({fmt_pts([(bx - 20 + x, 24 + y) for x, y in liquid])}, 0, 2.5) | rot(90, 0, 0) | move(0, -12.5, 0))')
    lines.append(f'icon_melt_neck = m_white(box(16, 5, 8) | bevel(all, 3, 2) | move({bx - 20}, -9, 65))')
    # 进度箱：纸箱 + 打开的箱盖
    lines.append('progress_box_body = m_cardboard(box(34, 20, 24) | bevel(all, 3, 2) | move(-150, 0, 130))')
    lines.append('progress_box_lip = m_cardboard_l(box(38, 3, 7) | bevel(all, 2, 2) | move(-150, -10.5, 133))')
    lines.append('progress_box_flap_l = m_cardboard_l(box(16, 2.5, 16) | bevel(all, 2, 2) | rot(0, 0, 28) | move(-166, -10, 148))')
    lines.append('progress_box_flap_r = m_cardboard_l(box(16, 2.5, 16) | bevel(all, 2, 2) | rot(0, 0, -28) | move(-134, -10, 148))')
    lines.append('progress_box_flap_b = m_cardboard_l(box(34, 2.5, 12) | bevel(all, 2, 2) | rot(-28, 0, 0) | move(-150, 0, 147))')
    # 金币
    lines.append('coin_body = m_gold(cyl(18, 5, 56) | bevel(top_rim, 1.2, 2) | rot(90, 0, 0) | move(-50, -2.5, 130))')
    star = []
    for i in range(10):
        r = 11 if i % 2 == 0 else 5.2
        a = math.pi / 2 + i * math.pi / 5
        star.append((-50 + r * math.cos(a), 130 + r * math.sin(a)))
    lines.append(f'coin_star = m_gold_l(extrude2d({fmt_pts(star)}, 0, 2.5) | bevel(top_rim, 0.8, 1) | rot(90, 0, 0) | move(0, -6.5, 0))')
    # 大金星 + 灰星
    def star_poly(cx, cz, ro=26, ri=12.5):
        pts = []
        for i in range(10):
            r = ro if i % 2 == 0 else ri
            a = math.pi / 2 + i * math.pi / 5
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
        return pts
    lines.append(f'star_full = m_gold(extrude2d({fmt_pts(star_poly(40, 130))}, 0, 7) | bevel(top_rim, 2.0, 2) | rot(90, 0, 0) | move(0, -1, 0))')
    lines.append(f'star_empty = m_slot_gray(extrude2d({fmt_pts(star_poly(120, 130))}, 0, 7) | bevel(top_rim, 2.0, 2) | rot(90, 0, 0) | move(0, -1, 0))')
    open(os.path.join(OUT, 'tools.sculta'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    return len(lines)


# ---------- 4) 12 种异形组件 ----------
SHAPE_COLORS = {
    'cloud': ('pink', ['green', 'yellow', 'purple']),
    'heart': ('mint', ['cyan', 'pink', 'yellow']),
    'L': ('coral', ['purple', 'green', 'cyan']),
    'teardrop': ('sky', ['yellow', 'pink', 'cyan']),
    'rounded_rect': ('cream', ['green', 'purple', 'pink']),
    'pill': ('pink', ['cyan', 'yellow', 'green']),
    'arch': ('lavender', ['cyan', 'yellow', 'pink']),
    'petal': ('mint', ['pink', 'green', 'purple']),
    'tri': ('pink', ['purple', 'cyan', 'yellow']),
    'hex': ('coral', ['green', 'cyan', 'purple']),
    'star': ('cream', ['pink', 'green', 'cyan']),
    'flower': ('lavender', ['yellow', 'pink', 'green']),
}
SHAPE_ORDER = ['cloud', 'heart', 'L', 'teardrop', 'rounded_rect', 'pill', 'arch', 'petal', 'tri', 'hex', 'star', 'flower']


def gen_components():
    lines = mat_defs()
    lines.append('# 12 种异形糖果组件（白描边 + 彩色面 + 高光带 + 3 颗异色十字螺丝），4 列 × 3 行')
    # 布局：列 x = -180,-60,60,180；行 z = 270, 110, -50
    cols_x = [-180, -60, 60, 180]
    rows_z = [260, 100, -60]
    for idx, sh in enumerate(SHAPE_ORDER):
        cx = cols_x[idx % 4]
        cz = rows_z[idx // 4]
        color, scols = SHAPE_COLORS[sh]
        lines += component_code(f'comp_{sh}', sh, 112, color, scols, 3, cx=cx, cz=cz, y_base=0)
    # 额外两个 4 螺丝组件变体（云朵/心形），放在下方一行
    lines += component_code('comp_cloud4', 'cloud', 124, 'pink', ['green', 'cyan', 'yellow', 'purple'], 4, cx=-90, cz=-180, y_base=0)
    lines += component_code('comp_heart4', 'heart', 124, 'mint', ['cyan', 'pink', 'yellow', 'purple'], 4, cx=90, cz=-180, y_base=0)
    open(os.path.join(OUT, 'components.sculta'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    return len(lines)


# ---------- 5) 游戏场景（3D 版原画 original_easy） ----------
def gen_scene():
    lines = mat_defs()
    lines.append('# 《结束螺丝钉》3D 游戏场景（对齐 docs/planning/originals_v2/original_easy.png 构图）')
    # 背景板（浅蓝） + 顶部白色托盘
    lines.append('scene_backdrop = m_bg_blue(box(360, 12, 640) | bevel(all, 18, 3) | move(0, 26, 0))')
    lines.append('scene_backdrop_inner = m_bg_blue_d(box(344, 4, 624) | bevel(all, 14, 2) | move(0, 20, 0))')
    lines.append('scene_top_tray = m_white(box(348, 8, 180) | bevel(all, 20, 3) | move(0, 13, 230))')
    # 顶部四盒：2 激活（青/黄）+ 2 解锁盒子
    lines += box_code('scene_box_cyan', 'cyan', -122, 225)
    lines += box_code('scene_box_yellow', 'yellow', -41, 225)
    lines += box_code('scene_box_lock1', 'teal', 41, 225, locked=True)
    lines += box_code('scene_box_lock2', 'teal', 122, 225, locked=True)
    # 暂存槽 5 个（圆环+内盘）
    for i in range(5):
        sx = -110 + i * 46
        lines.append(f'scene_slot{i+1}_ring = m_slot_gray(torus(R=17, r=4.5, segs=56, rings=28) | rot(90, 0, 0) | move({sx}, 2, 130))')
        lines.append(f'scene_slot{i+1}_inner = m_slot_dark(cyl(13, 3, 48) | bevel(top_rim, 0.8, 1) | rot(90, 0, 0) | move({sx}, 2.5, 130))')
    # 进度箱
    lines.append('scene_progress_body = m_cardboard(box(34, 20, 24) | bevel(all, 3, 2) | move(124, 0, 134))')
    lines.append('scene_progress_lip = m_cardboard_l(box(38, 3, 7) | bevel(all, 2, 2) | move(124, -10.5, 137))')
    lines.append('scene_progress_flap_l = m_cardboard_l(box(16, 2.5, 16) | bevel(all, 2, 2) | rot(0, 0, 28) | move(108, -10, 152))')
    lines.append('scene_progress_flap_r = m_cardboard_l(box(16, 2.5, 16) | bevel(all, 2, 2) | rot(0, 0, -28) | move(140, -10, 152))')
    # 中层异形组件（按原画构图：L / 云朵 / 拱 / 心 / 水滴 / 药丸），带前后层次
    comps = [
        # prefix, shape, w, color, screws, cx, cz, y_base, n_screws
        ('scene_comp_L', 'L', 112, 'coral', ['cyan', 'yellow', 'green'], -100, 30, -2, 3),
        ('scene_comp_cloud', 'cloud', 132, 'pink', ['yellow', 'cyan', 'pink'], -5, 72, -16, 3),
        ('scene_comp_arch', 'arch', 118, 'lavender', ['pink', 'yellow', 'cyan'], 78, -8, -2, 3),
        ('scene_comp_heart', 'heart', 126, 'mint', ['green', 'cyan', 'pink'], -70, -86, -18, 3),
        ('scene_comp_teardrop', 'teardrop', 110, 'sky', ['cyan', 'yellow', 'green'], 92, -102, -18, 3),
        ('scene_comp_pill', 'pill', 138, 'cream', ['green', 'pink', 'yellow'], -20, -188, -2, 3),
    ]
    for (pre, sh, w, color, scols, cx, cz, yb, ns) in comps:
        lines += component_code(pre, sh, w, color, scols, ns, cx=cx, cz=cz, y_base=yb)
    # 底部三道具按钮
    tool_x = [-116, 0, 116]
    for i, x in enumerate(tool_x):
        lines.append(f'scene_tool{i+1}_base = m_tool_blue(box(108, 10, 54) | bevel(all, 12, 3) | move({x}, 4, -284))')
        lines.append(f'scene_tool{i+1}_rim = m_tool_blue_l(box(100, 3, 46) | bevel(all, 10, 2) | move({x}, -1.5, -284))')
    # 道具图标
    x = tool_x[0]
    lines.append(f'scene_icon_slot_disc = m_slot_gray(cyl(16, 5, 48) | bevel(top_rim, 1.2, 2) | rot(90, 0, 0) | move({x - 26}, -5, -284))')
    lines.append(f'scene_icon_slot_plus_h = m_white(box(17, 3, 5.5) | bevel(all, 2, 2) | move({x - 26}, -6.5, -284))')
    lines.append(f'scene_icon_slot_plus_v = m_white(box(5.5, 3, 17) | bevel(all, 2, 2) | move({x - 26}, -6.5, -284))')
    x = tool_x[1]
    lines.append(f'scene_icon_clear_handle = m_broom_d(box(34, 4, 7) | bevel(all, 3, 2) | rot(0, -38, 0) | move({x - 22}, -5, -278))')
    broom = [(-16, -10), (14, -10), (10, 10), (-10, 10)]
    lines.append(f'scene_icon_clear_head = m_broom(extrude2d({fmt_pts([(x - 24 + px, -286 + py) for px, py in broom])}, 0, 5) | bevel(top_rim, 1.2, 2) | rot(90, 0, 0) | move(0, -5, 0))')
    for k in range(4):
        lines.append(f'scene_icon_clear_bristle{k+1} = m_broom_d(box(3, 4, 9) | bevel(all, 1, 1) | move({x - 31 + k * 5.5:.1f}, -5, -291))')
    x = tool_x[2]
    flask = [(-12, 0), (12, 0), (12, 10), (18, 28), (14, 36), (-14, 36), (-18, 28), (-12, 10)]
    lines.append(f'scene_icon_melt_flask = m_white(extrude2d({fmt_pts([(x - 20 + px, -284 + py) for px, py in flask])}, 0, 5) | bevel(top_rim, 1.5, 2) | rot(90, 0, 0) | move(0, -5, 0))')
    liquid = [(-14, 2), (14, 2), (18, 18), (-18, 18)]
    lines.append(f'scene_icon_melt_liquid = m_liquid(extrude2d({fmt_pts([(x - 20 + px, -284 + py) for px, py in liquid])}, 0, 2.5) | rot(90, 0, 0) | move(0, -8.5, 0))')
    lines.append(f'scene_icon_melt_neck = m_white(box(16, 5, 8) | bevel(all, 3, 2) | move({x - 20}, -5, -243))')
    open(os.path.join(OUT, 'gameplay_scene.sculta'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    return len(lines)


if __name__ == '__main__':
    for name, fn in [('screws', gen_screws), ('boxes', gen_boxes), ('tools', gen_tools), ('components', gen_components), ('gameplay_scene', gen_scene)]:
        n = fn()
        p = os.path.join(OUT, name + '.sculta')
        print(name, n, 'lines', os.path.getsize(p), 'bytes')
