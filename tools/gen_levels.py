#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""《结束螺丝钉》v2 关卡生成器（异形组件版）+ 求解器校验
- 异形组件（云朵/心形/L/水滴/圆角矩形/药丸/拱形/花瓣/圆角三角/六边形/星形/花朵）
- 每组件 3~4 颗不同颜色十字螺丝；组件级层叠遮挡；组件螺丝清零即掉落
- 60 关全部开放；难度参数单调递增
输出：src/levels.json
"""
import json
import math
import random
import sys
import time

W, H = 360, 640
BOARD = (14, 244, 346, 552)  # x0,y0,x1,y1 组件中心范围（实际按 bbox 约束）
TEMP_SLOTS = 5
SHELF = 2
COLORS = ["green", "cyan", "yellow", "pink", "purple", "orange"]
TOTAL_LEVELS = 60


# ---------------- 形状库（归一化多边形，x/y ∈ [-0.5,0.5]） ----------------
def normalize_poly(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)
    cx, cy = (minx + maxx) / 2, (miny + maxy) / 2
    sx = max(1e-6, maxx - minx); sy = max(1e-6, maxy - miny)
    return [(round((x - cx) / sx, 4), round((y - cy) / sy, 4)) for x, y in pts]


def arc_pts(cx, cy, r, a0, a1, n=8):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / (n - 1)),
             cy + r * math.sin(a0 + (a1 - a0) * i / (n - 1))) for i in range(n)]


def make_shapes():
    shapes = {}

    # cloud: 5 瓣云朵
    pts = []
    for i in range(48):
        t = 2 * math.pi * i / 48
        r = 0.42 + 0.08 * math.cos(5 * t) + 0.04 * math.cos(2 * t + 0.6)
        pts.append((1.25 * r * math.cos(t), 0.82 * r * math.sin(t)))
    shapes["cloud"] = {"poly": normalize_poly(pts), "aspect": 0.72}

    # heart
    pts = []
    for i in range(60):
        t = 2 * math.pi * i / 60
        x = 16 * math.sin(t) ** 3
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((x, y))
    shapes["heart"] = {"poly": normalize_poly(pts), "aspect": 0.92}

    # L 形
    pts = [(-0.5, -0.5), (-0.06, -0.5), (-0.06, 0.06), (0.5, 0.06), (0.5, 0.5), (-0.5, 0.5)]
    shapes["L"] = {"poly": normalize_poly(pts), "aspect": 1.0}

    # teardrop
    pts = [(0, -0.5)]
    pts += arc_pts(0, 0.12, 0.36, math.radians(-48), math.radians(228), 26)
    shapes["teardrop"] = {"poly": normalize_poly(pts), "aspect": 1.05}

    # rounded rect
    def rr(w, h, r):
        x0, y0, x1, y1 = -w / 2, -h / 2, w / 2, h / 2
        pts = []
        pts += arc_pts(x1 - r, y0 + r, r, -math.pi / 2, 0, 6)
        pts += arc_pts(x1 - r, y1 - r, r, 0, math.pi / 2, 6)
        pts += arc_pts(x0 + r, y1 - r, r, math.pi / 2, math.pi, 6)
        pts += arc_pts(x0 + r, y0 + r, r, math.pi, 3 * math.pi / 2, 6)
        return pts
    shapes["rounded_rect"] = {"poly": normalize_poly(rr(1.0, 0.72, 0.16)), "aspect": 0.72}

    # pill
    pts = arc_pts(0.25, 0, 0.25, -math.pi / 2, math.pi / 2, 12) + arc_pts(-0.25, 0, 0.25, math.pi / 2, 3 * math.pi / 2, 12)
    shapes["pill"] = {"poly": normalize_poly(pts), "aspect": 0.52}

    # arch (倒 U 拱门)
    outer = arc_pts(0, 0.05, 0.46, math.pi, 2 * math.pi, 16)  # top semicircle
    pts = [(0.46, 0.5)] + outer + [(-0.46, 0.5), (-0.22, 0.5)]
    inner = arc_pts(0, 0.05, 0.22, 0, math.pi, 12)  # from right to left? we need inner curve bottom
    # 构造：外轮廓顺时针
    pts = [(-0.46, 0.5)]
    pts += arc_pts(0, 0.05, 0.46, math.pi, 2 * math.pi, 18)  # left -> top -> right
    pts += [(0.46, 0.5), (0.22, 0.5)]
    pts += arc_pts(0, 0.05, 0.22, 0, math.pi, 14)  # right -> top -> left (inner)
    pts += [(-0.22, 0.5)]
    shapes["arch"] = {"poly": normalize_poly(pts), "aspect": 0.95}

    # petal (花瓣/叶片)
    pts = []
    for i in range(40):
        t = 2 * math.pi * i / 40
        x = 0.45 * math.sin(t)
        y = -0.5 * math.cos(t) * (0.72 + 0.28 * abs(math.cos(t)))
        pts.append((x, y))
    shapes["petal"] = {"poly": normalize_poly(pts), "aspect": 0.86}

    # rounded triangle
    tri = [(-0.5, 0.4), (0.5, 0.4), (0, -0.5)]
    pts = []
    for i in range(3):
        a = tri[i]; b = tri[(i + 1) % 3]
        mx = (a[0] + b[0]) / 2; my = (a[1] + b[1]) / 2
        pts += [(a[0] * 0.86 + b[0] * 0.07, a[1] * 0.86 + b[1] * 0.07),
                (a[0] * 0.72 + b[0] * 0.14 + (a[0] - mx) * 0.16, a[1] * 0.72 + b[1] * 0.14 + (a[1] - my) * 0.16),
                (a[0] * 0.5 + b[0] * 0.25, a[1] * 0.5 + b[1] * 0.25)]
    # 简单用更多边近似圆角三角
    pts = []
    corners = [(-0.5, 0.38), (0.5, 0.38), (0, -0.5)]
    for i in range(3):
        p0 = corners[i]; p1 = corners[(i + 1) % 3]
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        L = math.hypot(dx, dy)
        ux, uy = dx / L, dy / L
        a = (p0[0] + ux * 0.12, p0[1] + uy * 0.12)
        b = (p1[0] - ux * 0.12, p1[1] - uy * 0.12)
        pts.append(a)
        pts.append(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))
        pts.append(b)
    shapes["tri"] = {"poly": normalize_poly(pts), "aspect": 0.86}

    # hexagon
    pts = [(0.5 * math.cos(math.radians(60 * i - 90)), 0.5 * math.sin(math.radians(60 * i - 90))) for i in range(6)]
    shapes["hex"] = {"poly": normalize_poly(pts), "aspect": 0.9}

    # star
    pts = []
    for i in range(10):
        r = 0.5 if i % 2 == 0 else 0.24
        a = -math.pi / 2 + i * math.pi / 5
        pts.append((r * math.cos(a), r * math.sin(a)))
    shapes["star"] = {"poly": normalize_poly(pts), "aspect": 0.95}

    # flower
    pts = []
    for i in range(48):
        t = 2 * math.pi * i / 48
        r = 0.33 + 0.13 * math.cos(5 * t)
        pts.append((r * math.cos(t), r * math.sin(t)))
    shapes["flower"] = {"poly": normalize_poly(pts), "aspect": 0.95}

    return shapes


# V3 形状：直接使用 docs/planning/shapes_v3.json（与 V3 原画 draw.cjs 同源）
import os as _os
_v3p = _os.path.join(_os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))), 'docs', 'planning', 'shapes_v3.json')
if _os.path.exists(_v3p):
    _raw = json.load(open(_v3p, encoding='utf-8'))
    SHAPES = {k: {'poly': [(float(x), float(y)) for x, y in v['poly']], 'aspect': float(v['aspect'])} for k, v in _raw.items()}
else:
    SHAPES = make_shapes()
SHAPE_NAMES = list(SHAPES.keys())


def point_in_poly(x, y, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]; xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def dist_point_seg(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    c1 = vx * wx + vy * wy
    if c1 <= 0:
        return math.hypot(px - ax, py - ay)
    c2 = vx * vx + vy * vy
    if c2 <= c1:
        return math.hypot(px - bx, py - by)
    t = c1 / c2
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def dist_to_boundary(x, y, poly):
    d = 1e9
    n = len(poly)
    for i in range(n):
        a = poly[i]; b = poly[(i + 1) % n]
        dd = dist_point_seg(x, y, a[0], a[1], b[0], b[1])
        if dd < d:
            d = dd
    return d


def poly_area(poly):
    s = 0
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2


def comp_poly(c):
    """组件世界坐标多边形"""
    base = SHAPES[c["shape"]]["poly"]
    cx, cy, w, h = c["x"], c["y"], c["w"], c["h"]
    return [(cx + x * w, cy + y * h) for x, y in base]


def bbox(c):
    return (c["x"] - c["w"] / 2, c["y"] - c["h"] / 2, c["x"] + c["w"] / 2, c["y"] + c["h"] / 2)


def overlap_area(ca, cb, step=6):
    """采样估算两组件多边形重叠面积"""
    ax0, ay0, ax1, ay1 = bbox(ca)
    bx0, by0, bx1, by1 = bbox(cb)
    x0, y0 = max(ax0, bx0), max(ay0, by0)
    x1, y1 = min(ax1, bx1), min(ay1, by1)
    if x1 - x0 < 2 or y1 - y0 < 2:
        return 0.0
    pa = comp_poly(ca); pb = comp_poly(cb)
    cnt = 0
    y = y0 + step / 2
    while y < y1:
        x = x0 + step / 2
        while x < x1:
            if point_in_poly(x, y, pa) and point_in_poly(x, y, pb):
                cnt += 1
            x += step
        y += step
    return cnt * step * step


def overlaps(ca, cb, step=6):
    return overlap_area(ca, cb, step) > 0


def gen_screw_anchors(c, m, rng, margin=12.0, spacing=34.0):
    """在组件多边形内选 m 个锚点：距边 >=margin，间距 >=spacing；返回全局坐标列表"""
    poly = comp_poly(c)
    x0, y0, x1, y1 = bbox(c)
    # 候选点网格
    cands = []
    step = 5
    y = y0 + margin
    while y <= y1 - margin:
        x = x0 + margin
        while x <= x1 - margin:
            if point_in_poly(x, y, poly) and dist_to_boundary(x, y, poly) >= margin:
                cands.append((x, y))
            x += step
        y += step
    if len(cands) < m:
        return None
    # 贪心最远点采样（多试几次起点）
    for _ in range(20):
        chosen = [rng.choice(cands)]
        while len(chosen) < m:
            best = None; bestd = -1
            for p in cands:
                dmin = min(math.hypot(p[0] - q[0], p[1] - q[1]) for q in chosen)
                if dmin > bestd:
                    bestd = dmin; best = p
            if best is None or bestd < spacing:
                break
            chosen.append(best)
        if len(chosen) == m:
            # 间距检查
            ok = True
            for i in range(m):
                for j in range(i + 1, m):
                    if math.hypot(chosen[i][0] - chosen[j][0], chosen[i][1] - chosen[j][1]) < spacing - 0.5:
                        ok = False
            if ok:
                return chosen
    return None


# ---------------- 关卡参数（按策划 v0.4 关键节点插值） ----------------
def params_for_level(idx):
    chapter = (idx - 1) // 12 + 1
    within = (idx - 1) % 12  # 0..11
    t = within / 11.0

    def interp(a, b, mult=1):
        v = a + (b - a) * t
        if mult == 1:
            return int(round(v))
        return int(round(v / mult)) * mult

    if chapter == 1:
        colors = 3; layers = 2
        # N=3（前半）→6（后半），保证 3 色 3 螺丝可均分
        N = 3 if idx <= 6 else 6
        k = 0
        D = 0 if idx <= 6 else 1
    elif chapter == 2:
        colors = 4
        layers = interp(2, 3)
        N = 7 if within <= 5 else 9
        k = 3 if within <= 5 else 6
        D = interp(2, 3)
    elif chapter == 3:
        colors = 4
        layers = interp(3, 4)
        N = 10 if within <= 5 else 12
        k = 6 if within <= 5 else 9
        D = interp(4, 5)
    elif chapter == 4:
        colors = 5
        layers = interp(4, 5)
        N = interp(13, 15)
        k = interp(9, 12, 3)
        D = interp(6, 7)
    else:
        colors = 5
        layers = interp(5, 6)
        N = interp(16, 18)
        k = interp(12, 15, 3)
        D = interp(8, 10)
    k = max(0, min(N, k))
    n = 3 * N + k
    return {"chapter": chapter, "colors": colors, "layers": layers, "N": N, "k": k, "screws": n, "shuffleTarget": D}


PARAMS = [params_for_level(i) for i in range(1, TOTAL_LEVELS + 1)]
# V4 关卡重设计：优先读取 docs/planning/levels_meta_v4.json
_v4p = _os.path.join(_os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))), 'docs', 'planning', 'levels_meta_v4.json')
if _os.path.exists(_v4p):
    _v4 = json.load(open(_v4p, encoding='utf-8'))
    _by = {x['id']: x for x in _v4.get('levels', [])}
    _newp = []
    for _i in range(1, TOTAL_LEVELS + 1):
        x = _by.get(_i)
        if not x:
            _newp.append(PARAMS[_i-1]); continue
        _newp.append({
            'chapter': x.get('chapter', 1), 'colors': x['C'], 'layers': x['L'],
            'N': x['N'], 'k': x['k'], 'screws': x['n'], 'shuffleTarget': x.get('D', 0),
            'shapes': x.get('shapes') or SHAPE_NAMES,
            'name': x.get('name', ''), 'hint': x.get('hint', ''),
            'chapterName': x.get('chapterName', '')
        })
    PARAMS = _newp
    print('[v4] loaded levels_meta_v4.json params')


# ---------------- 布局 ----------------
def place_components(rng, p):
    N = p["N"]; L = p["layers"]
    board_x0, board_y0, board_x1, board_y1 = 14, 246, 346, 552
    # 每层数量：尽量均匀分布，避免某层塞入过多大组件
    base = max(1, N // L)
    counts = [base] * L
    extra = N - base * L
    order = list(range(L)); rng.shuffle(order)
    for i in range(extra):
        counts[order[i % L]] += 1
    # 4 螺丝组件集合
    four = set(rng.sample(range(N), p["k"])) if p["k"] > 0 else set()
    allowed_shapes = [sh for sh in (p.get('shapes') or SHAPE_NAMES) if sh in SHAPES]
    if not allowed_shapes:
        allowed_shapes = SHAPE_NAMES
    comps = []
    idx = 0
    for z in range(L):
        placed_this_layer = []
        for _ in range(counts[z]):
            m = 4 if idx in four else 3
            ok = False
            for attempt in range(260):
                shape = rng.choice(allowed_shapes)
                asp = SHAPES[shape]["aspect"]
                # 尺寸：低层更大；组件越多尺寸越小
                base = 132 - 54 * ((min(N, 18) - 3) / 15.0) if N > 3 else 132
                if N > 18:
                    base = max(74, base - (N - 18) * 5.0)
                base *= (1.06 - 0.05 * z)
                w = base * rng.uniform(0.86, 1.16)
                if m == 4:
                    w = max(w, 96)
                w = max(68, min(146, w))
                h = max(50, min(116, w * asp))
                if m == 4:
                    h = max(h, 82)
                # 位置
                if z == 0 or not comps:
                    cx = rng.uniform(board_x0 + w / 2, board_x1 - w / 2)
                    cy = rng.uniform(board_y0 + h / 2, board_y1 - h / 2)
                else:
                    # 与某个低层组件重叠
                    lowers = [c for c in comps if c["z"] < z]
                    base_c = rng.choice(lowers)
                    cx = base_c["x"] + rng.uniform(-0.35, 0.35) * (base_c["w"] + w) / 2
                    cy = base_c["y"] + rng.uniform(-0.35, 0.35) * (base_c["h"] + h) / 2
                    cx = max(board_x0 + w / 2, min(board_x1 - w / 2, cx))
                    cy = max(board_y0 + h / 2, min(board_y1 - h / 2, cy))
                cand = {"id": idx, "shape": shape, "z": z, "x": round(cx, 1), "y": round(cy, 1),
                        "w": round(w, 1), "h": round(h, 1), "fill": 0, "screwCount": m}
                # 避开右上进度箱（y<250 且 x>288）
                if cand["x"] + cand["w"] / 2 > 286 and cand["y"] - cand["h"] / 2 < 252:
                    continue
                # 同层不重叠
                bad = False
                for other in placed_this_layer:
                    if overlap_area(cand, other, step=7) > 0:
                        bad = True; break
                if bad:
                    continue
                # 上层必须覆盖至少一个下层组件
                if z > 0:
                    covered = any(overlap_area(cand, lo, step=7) > 0 for lo in comps if lo["z"] < z)
                    if not covered:
                        continue
                # 锚点可行性（逐级放宽：12/34 -> 10/30 -> 8/26）
                anchors = gen_screw_anchors(cand, m, rng)
                if anchors is None:
                    anchors = gen_screw_anchors(cand, m, rng, 10.0, 30.0)
                if anchors is None:
                    anchors = gen_screw_anchors(cand, m, rng, 8.0, 25.0)
                if anchors is None:
                    anchors = gen_screw_anchors(cand, m, rng, 6.0, 21.0)
                if anchors is None:
                    continue
                cand["_anchors"] = anchors
                comps.append(cand)
                placed_this_layer.append(cand)
                idx += 1
                ok = True
                break
            if not ok:
                return None
    if len(comps) != N:
        return None
    # 按拓扑序排序（高 z 在前，同层随机）——只用于颜色分配与求解
    return comps


def bake_cover(comps):
    N = len(comps)
    covers = [[] for _ in range(N)]
    coveredBy = [[] for _ in range(N)]
    for i in range(N):
        for j in range(N):
            if comps[i]["z"] > comps[j]["z"]:
                if overlap_area(comps[i], comps[j], step=5) > 0:
                    covers[i].append(j)
                    coveredBy[j].append(i)
    return covers, coveredBy


def assign_colors(rng, comps, p):
    n = p["screws"]; C = p["colors"]; N = len(comps); B = n // 3
    # 每个组件内颜色互异 => 每种颜色最多 N 颗 => 该色盒数 <= floor(N/3)
    cap_boxes = N // 3
    if C * cap_boxes < B or B < C:
        return None
    counts = [1] * C
    rest = B - C
    guard = 0
    while rest > 0 and guard < 2000:
        guard += 1
        order = list(range(C)); rng.shuffle(order)
        for c in order:
            if rest <= 0:
                break
            if counts[c] < cap_boxes:
                counts[c] += 1; rest -= 1
    if rest > 0:
        return None
    tokens = [3 * x for x in counts]
    # 拓扑序：高 z 在前，同层随机（用于保底队列顺序）
    topo = sorted(range(len(comps)), key=lambda i: (-comps[i]["z"], rng.random()))
    for ci in comps:
        ci["_colors"] = None
    # Havel-Hakimi：先分配 4 螺丝组件（度数大的行先连剩余容量最大的颜色）
    by_degree = sorted(range(len(comps)), key=lambda i: (-comps[i]["screwCount"], rng.random()))
    for ci_idx in by_degree:
        c = comps[ci_idx]
        m = c["screwCount"]
        avail = [col for col in range(C) if tokens[col] > 0]
        if len(avail) < m:
            return None
        avail.sort(key=lambda col: (-tokens[col], rng.random()))
        chosen = avail[:m]
        rng.shuffle(chosen)
        for col in chosen:
            tokens[col] -= 1
        c["_colors"] = chosen
    if any(t != 0 for t in tokens):
        return None
    # 保底队列：按拓扑序螺丝中颜色首次出现顺序分组
    first_order = []
    for ci_idx in topo:
        for col in comps[ci_idx]["_colors"]:
            if col not in first_order:
                first_order.append(col)
    for col in range(C):
        if col not in first_order:
            first_order.append(col)
    base_queue = []
    for col in first_order:
        base_queue += [col] * counts[col]
    return counts, base_queue


def shuffle_queue(rng, queue, d):
    q = list(queue)
    for _ in range(d):
        if len(q) < 2:
            break
        a = rng.randrange(len(q)); b = rng.randrange(len(q))
        if a == b:
            b = (b + 1) % len(q)
        q[a], q[b] = q[b], q[a]
    return q


# ---------------- 求解器 ----------------
def solve_level(colors, screws, comp_screws, coveredBy, queue, temp_slots=TEMP_SLOTS, node_cap=120000, peak_limit=None):
    """screws: list of {comp,color}; comp_screws: list of lists of screw ids; coveredBy: list of lists of comp ids"""
    n = len(screws)
    NC = len(comp_screws)
    B = len(queue)
    temp_tpl = tuple([0] * colors)

    def auto_fill(shelf, p, temp):
        shelf = list(shelf); temp = list(temp)
        while True:
            acted = False
            for bi in range(len(shelf)):
                c, occ = shelf[bi]
                if occ >= 3:
                    shelf.pop(bi)
                    while p < B and queue[p] < 0:
                        p += 1
                    if p < B:
                        shelf.append((queue[p], 0)); p += 1
                    acted = True; break
            if acted:
                continue
            for bi in range(len(shelf)):
                c, occ = shelf[bi]
                if temp[c] > 0 and occ < 3:
                    add = min(temp[c], 3 - occ)
                    occ += add; temp[c] -= add
                    shelf[bi] = (c, occ); acted = True; break
            if not acted:
                break
        shelf.sort()
        return tuple(shelf), p, tuple(temp)

    shelf0 = []
    p0 = 0
    while len(shelf0) < SHELF and p0 < B:
        shelf0.append((queue[p0], 0)); p0 += 1
    shelf0, p0, temp0 = auto_fill(tuple(shelf0), p0, temp_tpl)

    nodes = 0
    failed = set()
    path = []
    sys.setrecursionlimit(100000)

    # 组件是否 topmost：其 coveredBy 中的组件全部无剩余螺丝
    def comp_topmost(comp, rem):
        for hi in coveredBy[comp]:
            for sid in comp_screws[hi]:
                if (rem >> sid) & 1:
                    return False
        return True

    def dfs(rem, shelf, p, temp):
        nonlocal nodes
        nodes += 1
        if nodes > node_cap:
            raise TimeoutError()
        if rem == 0:
            return sum(temp) == 0 and len(shelf) == 0
        key = (rem, shelf, p, temp)
        if key in failed:
            return False
        # 可点螺丝：所属组件存活且 topmost
        # 预计算组件是否 topmost（按需）
        moves = []
        for s in range(n):
            if not ((rem >> s) & 1):
                continue
            comp = screws[s]["comp"]
            # 组件存活（至少这颗螺丝在）
            if not comp_topmost(comp, rem):
                continue
            c = screws[s]["color"]
            shelf_idx = -1
            for bi, (bc, bo) in enumerate(shelf):
                if bc == c and bo < 3:
                    shelf_idx = bi
                    break
            if shelf_idx >= 0:
                bo = shelf[shelf_idx][1]
                # 组件剩余螺丝数越少越优先（尽快掉落）
                cs = comp_screws[comp]
                left = sum(1 for x in cs if (rem >> x) & 1)
                prio = (0 if bo == 2 else 1) * 10 + (0 if left == 1 else 1)
                moves.append((prio, s, shelf_idx))
            else:
                if sum(temp) < temp_slots:
                    moves.append((20 + temp[c], s, -1))
        if not moves:
            failed.add(key)
            return False
        moves.sort(key=lambda m: (m[0], m[1]))
        for prio, s, shelf_idx in moves:
            c = screws[s]["color"]
            nshelf = list(shelf); ntemp = list(temp); np = p
            if shelf_idx >= 0:
                bc, bo = nshelf[shelf_idx]
                nshelf[shelf_idx] = (bc, bo + 1)
            else:
                ntemp[c] += 1
            nshelf, np, ntemp = auto_fill(tuple(nshelf), np, tuple(ntemp))
            if sum(ntemp) > temp_slots:
                continue
            if peak_limit is not None and sum(ntemp) > peak_limit:
                continue
            path.append(s)
            if dfs(rem & ~(1 << s), nshelf, np, ntemp):
                return True
            path.pop()
        failed.add(key)
        return False

    try:
        ok = dfs((1 << n) - 1, shelf0, p0, temp0)
    except TimeoutError:
        return None
    if not ok:
        return None
    peak = replay_peak(colors, screws, comp_screws, coveredBy, queue, path, temp_slots)
    return path, peak, nodes


def replay_peak(colors, screws, comp_screws, coveredBy, queue, path, temp_slots=TEMP_SLOTS):
    n = len(screws); B = len(queue)
    temp = [0] * colors
    shelf = []
    p = 0
    while len(shelf) < SHELF and p < B:
        shelf.append([queue[p], 0]); p += 1

    def auto_fill():
        nonlocal shelf, p
        changed = True
        while changed:
            changed = False
            for bi in range(len(shelf)):
                c, occ = shelf[bi]
                if occ >= 3:
                    shelf.pop(bi)
                    while p < B and queue[p] < 0:
                        p += 1
                    if p < B:
                        shelf.append([queue[p], 0]); p += 1
                    changed = True; break
            if changed:
                continue
            for bi in range(len(shelf)):
                c, occ = shelf[bi]
                if temp[c] > 0 and occ < 3:
                    add = min(temp[c], 3 - occ)
                    shelf[bi][1] += add; temp[c] -= add
                    changed = True; break

    auto_fill()
    rem = (1 << n) - 1
    peak = sum(temp)
    for s in path:
        assert (rem >> s) & 1, "invalid step"
        comp = screws[s]["comp"]
        for hi in coveredBy[comp]:
            for sid in comp_screws[hi]:
                assert not ((rem >> sid) & 1), "picked blocked screw"
        c = screws[s]["color"]
        idx = -1
        for bi, (bc, bo) in enumerate(shelf):
            if bc == c and bo < 3:
                idx = bi; break
        if idx >= 0:
            shelf[idx][1] += 1
        else:
            temp[c] += 1
        auto_fill()
        peak = max(peak, sum(temp))
        rem &= ~(1 << s)
    assert rem == 0 and sum(temp) == 0 and len(shelf) == 0, "solution not finished"
    return peak


def generate_level(idx, seed_base=20261226):
    p = PARAMS[idx - 1]
    colors = p["colors"]; N = p["N"]; n = p["screws"]
    max_d = p["shuffleTarget"]
    for attempt in range(120):
        rng = random.Random(seed_base + idx * 1009 + attempt * 7919)
        comps = place_components(rng, p)
        if comps is None:
            continue
        # 形状颜色（板子/组件糖果色）
        fills = [0, 1, 2, 3]
        for i, c in enumerate(comps):
            c["fill"] = fills[(i + rng.randrange(4)) % 4]
        covers, coveredBy = bake_cover(comps)
        # 锚点/螺丝（按组件）
        # assign_colors 需要 comps 顺序与 id 对齐
        res_col = assign_colors(rng, comps, p)
        if res_col is None:
            continue
        box_counts, base_queue = res_col
        screws = []
        comp_screws = [[] for _ in range(N)]
        for c in comps:
            anchors = c["_anchors"]
            cols = c["_colors"]
            for k in range(c["screwCount"]):
                sid = len(screws)
                screws.append({"id": sid, "comp": c["id"], "x": round(anchors[k][0], 1), "y": round(anchors[k][1], 1), "color": cols[k]})
                comp_screws[c["id"]].append(sid)
        # 尝试乱序并求解
        best = None
        cands = []
        for d_try in range(max_d, -1, -1):
            cands.append((d_try, shuffle_queue(rng, base_queue, d_try)))
        for _ in range(36):
            q2 = list(base_queue); rng.shuffle(q2); cands.append((max_d, q2))
        for used_d, q in cands:
            # 队首两个盒颜色尽量不同（非必须，但更像参考图）
            if len(q) >= 2 and q[0] == q[1] and len(set(q)) > 1:
                for i in range(2, len(q)):
                    if q[i] != q[0]:
                        q[0], q[i] = q[i], q[0]; break
            res = solve_level(colors, screws, comp_screws, coveredBy, q, TEMP_SLOTS, node_cap=30000)
            if res is not None:
                sol, peak, nodes = res
                best = (q, sol, peak, nodes, used_d)
                break
        if best is None:
            continue
        q, sol, peak, nodes, used_d = best
        if peak > 5:
            continue
        # 输出
        out_comps = []
        for c in comps:
            out_comps.append({
                "id": c["id"], "shape": c["shape"], "z": c["z"],
                "x": c["x"], "y": c["y"], "w": c["w"], "h": c["h"],
                "fill": c["fill"], "screwCount": c["screwCount"]
            })
        lvl = {
            "id": idx, "chapter": p["chapter"], "colors": colors, "layers": p["layers"],
            "componentCount": N, "screwCount": n, "fourCount": p["k"],
            "shuffle": used_d, "shuffleTarget": max_d,
            "components": out_comps,
            "screws": screws,
            "covers": covers, "coveredBy": coveredBy,
            "boxes": q,
            "solution": sol,
            "peak": peak,
            "verified": True,
        }
        return lvl, attempt + 1, nodes
    return None, 120, 0


def main():
    out_path = "src/levels.json"
    args = sys.argv[1:]
    if "--out" in args:
        out_path = args[args.index("--out") + 1]
    start = int(args[args.index("--start") + 1]) if "--start" in args else 1
    end = int(args[args.index("--end") + 1]) if "--end" in args else TOTAL_LEVELS
    levels = []
    t0 = time.time()
    for idx in range(start, end + 1):
        t1 = time.time()
        lvl, attempts, nodes = generate_level(idx)
        if lvl is None:
            print(f"[FAIL] L{idx}")
            sys.exit(1)
        levels.append(lvl)
        print(f"L{lvl['id']:02d} ch{lvl['chapter']} C={lvl['colors']} L={lvl['layers']} "
              f"N={lvl['componentCount']} n={lvl['screwCount']} k={lvl['fourCount']} "
              f"D={lvl['shuffle']}/{lvl['shuffleTarget']} peak={lvl['peak']} nodes={nodes} att={attempts} {time.time()-t1:.2f}s")
    shapes_out = {k: {"poly": v["poly"], "aspect": v["aspect"]} for k, v in SHAPES.items()}
    data = {
        "version": 2,
        "board": {"w": W, "h": H},
        "tempSlots": TEMP_SLOTS,
        "shelf": SHELF,
        "palette": COLORS,
        "shapes": shapes_out,
        "levels": levels,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"WROTE {out_path} ({len(levels)} levels, {time.time()-t0:.1f}s)")


if __name__ == "__main__":
    main()
