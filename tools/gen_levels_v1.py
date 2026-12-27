#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""《结束螺丝钉》关卡生成器 + 求解器校验
生成 60 关（5 章 × 12 关），难度单调递增，全部经求解器验证有解（零道具、暂存峰值 <= 5）。
输出：src/levels.json
用法：python tools/gen_levels.py [--out src/levels.json] [--start 1] [--end 60]
"""
import json
import math
import random
import sys
import time
from functools import lru_cache

GRID = 7
TOTAL_LEVELS = 60
TEMP_SLOTS = 5

PALETTE = ["green", "cyan", "yellow", "pink", "purple", "orange"]


def clamp(v, a, b):
    return a if v < a else b if v > b else v


def level_params(idx):
    """第 idx 关（1..60）的难度参数，单调不回退。"""
    chapter = (idx - 1) // 12 + 1
    within = (idx - 1) % 12  # 0..11
    t = (idx - 1) / 59.0  # 全局 0..1

    # 颜色数：1-2 关 2 色；第 3 关起 3 色；第 13 关起 4 色；第 37 关起 5 色
    if idx <= 2:
        colors = 2
    elif idx <= 12:
        colors = 3
    elif idx <= 36:
        colors = 4
    else:
        colors = 5

    # 层数：1 -> 6，按关卡平滑递增（每章起点抬升）
    layers = clamp(1 + int(round(t * 5)), 1, 6)
    if chapter == 1:
        layers = clamp(1 + (1 if idx >= 5 else 0) + (1 if idx >= 9 else 0), 1, 2)
    elif chapter == 2:
        layers = 2 + (1 if idx >= 17 else 0) + (1 if idx >= 21 else 0)
    elif chapter == 3:
        layers = 3 + (1 if idx >= 29 else 0)
    elif chapter == 4:
        layers = 4 + (1 if idx >= 43 else 0)
    else:
        layers = 5 + (1 if idx >= 55 else 0)
    layers = clamp(layers, 1, 6)

    # 螺丝数：6 -> 42 线性递增，3 的倍数；每章最后一关大关 +3（不超过 48）
    raw = 6 + 0.62 * (idx - 1)
    n = int(round(raw / 3.0)) * 3
    if within == 11 and idx != 48:
        n = min(42, n + 3)
    # 每色至少 1 盒 = 3 颗螺丝
    n = max(n, 3 * colors)
    n = clamp(n, 6, 48)
    # 保证单调
    return {"chapter": chapter, "colors": colors, "layers": layers, "screws": n}


# 预生成每关参数并强制单调
PARAMS = []
_last = {"screws": 0, "layers": 0, "colors": 0}
for _i in range(1, TOTAL_LEVELS + 1):
    p = level_params(_i)
    p["screws"] = max(p["screws"], _last["screws"])
    p["layers"] = max(p["layers"], _last["layers"])
    p["colors"] = max(p["colors"], _last["colors"])
    # 每章最后一关大关再补 3 螺丝
    if (_i - 1) % 12 == 11 and _i != 48:
        p["screws"] = min(42, max(p["screws"], _last["screws"] + 3))
    # 跨章边界严格递增（每章第 1 关至少比上一章末关多 3 颗螺丝）
    if _i > 1 and (_i - 1) % 12 == 0:
        p["screws"] = max(p["screws"], min(42, _last["screws"] + 3))
    _last = p
    PARAMS.append(p)


def plates_for_level(idx, p):
    """板子数目标：随关卡增加，3 -> 18。"""
    t = (idx - 1) / 59.0
    base = 3 + int(round(t * 15))
    return clamp(base, 3, 18)


def shuffle_for_level(idx):
    """队列乱序目标次数：按章节严格递增（0..9）。"""
    chapter = (idx - 1) // 12 + 1
    within = (idx - 1) % 12
    return (chapter - 1) * 2 + (1 if within >= 6 else 0)


def neighbors(cell):
    i, j = cell
    for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ni, nj = i + di, j + dj
        if 0 <= ni < GRID and 0 <= nj < GRID:
            yield (ni, nj)


def gen_plate_shape(rng, occupied, lower_cells, min_size=2, max_size=6):
    """在网格内生成一个连通板子单元集合（min_size..max_size 格）。"""
    free = [(i, j) for i in range(GRID) for j in range(GRID) if (i, j) not in occupied]
    if not free:
        return None
    # 若上层，优先从与下层重叠的格出发
    starts = [c for c in free if c in lower_cells] if lower_cells else []
    if not starts:
        if lower_cells:
            return None
        starts = free
    seed = rng.choice(starts)
    target_size = rng.randint(min_size, max_size)
    cells = {seed}
    frontier = [seed]
    while len(cells) < target_size:
        cand = []
        for c in list(cells):
            for nb in neighbors(c):
                if nb not in occupied and nb not in cells:
                    cand.append(nb)
        if not cand:
            break
        # 偏好靠拢已有集合的格子
        nxt = rng.choice(cand)
        cells.add(nxt)
    if len(cells) < 2:
        return None
    if lower_cells and not (cells & lower_cells):
        return None
    return cells


def build_layout(rng, p, plate_target):
    """生成板子布局（分层、同层不重叠、上层至少覆盖下层 1 格）。"""
    layers = p["layers"]
    colors = p["colors"]
    n = p["screws"]
    # 每层板子数分配：至少 1，最多 3，总数=plate_target
    counts = [1] * layers
    remaining = max(0, plate_target - layers)
    guard_c = 0
    while remaining > 0 and guard_c < 200:
        guard_c += 1
        z = rng.randrange(layers)
        if counts[z] >= (3 if layers >= 2 else plate_target):
            continue
        counts[z] += 1
        remaining -= 1
    if remaining > 0:
        return None
    plates = []
    lower_cells = set()
    for z in range(layers):
        layer_occ = set()
        made = 0
        attempts = 0
        while made < counts[z] and attempts < 80:
            attempts += 1
            if z == 0:
                if layers == 1:
                    shape = gen_plate_shape(rng, layer_occ, set(), 4, 9)
                else:
                    # 底层板子铺满大部分网格，保证高层有足够格子放螺丝
                    base_each = max(8, (GRID * GRID + counts[0] - 1) // counts[0])
                    lo = max(6, base_each - 2)
                    hi = min(GRID * GRID, base_each + 2)
                    shape = gen_plate_shape(rng, layer_occ, set(), lo, hi)
            else:
                shape = gen_plate_shape(rng, layer_occ, lower_cells, 2, 6)
            if shape is None:
                continue
            plates.append({"z": z, "cells": sorted(shape)})
            layer_occ |= shape
            made += 1
        if made < counts[z]:
            return None
        lower_cells |= layer_occ
    if len(plates) < 3:
        return None

    # 放置螺丝：每个格子最多 1 颗；每块板至少 1 颗，最多 4 颗；总数 n
    cell_to_plates = {}
    for pi, pl in enumerate(plates):
        for c in pl["cells"]:
            cell_to_plates.setdefault(c, []).append(pi)
    used_cells = set()
    plate_screw_counts = [1] * len(plates)
    if sum(plate_screw_counts) > n:
        # 板子太多而螺丝太少：返回 None 让上层调小 plate_target
        return None
    caps = [min(4, len(pl["cells"])) for pl in plates]
    if sum(caps) < n:
        return None
    extra = n - sum(plate_screw_counts)
    guard = 0
    while extra > 0 and guard < 6000:
        guard += 1
        pi = rng.randrange(len(plates))
        if plate_screw_counts[pi] >= caps[pi]:
            continue
        plate_screw_counts[pi] += 1
        extra -= 1
    if extra > 0:
        return None

    # 实际为每块板选格子：用二分图匹配保证每块板都分到不重复的格子
    slots = []
    for pi, k in enumerate(plate_screw_counts):
        slots += [pi] * k
    # 可用格子随机打乱，匹配结果带随机性
    match_cell = {}  # cell -> slot index

    def try_match(slot, seen):
        pi = slots[slot]
        cells = list(plates[pi]["cells"])
        rng.shuffle(cells)
        for c in cells:
            if c in seen:
                continue
            seen.add(c)
            if c not in match_cell or try_match(match_cell[c], seen):
                match_cell[c] = slot
                return True
        return False

    order_slots = list(range(len(slots)))
    rng.shuffle(order_slots)
    ok = True
    for slot in order_slots:
        if not try_match(slot, set()):
            ok = False
            break
    if not ok:
        return None
    screws = []
    for c, slot in match_cell.items():
        pi = slots[slot]
        screws.append({"i": c[0], "j": c[1], "plate": pi})
    if len(screws) != n:
        return None
    return plates, screws


def build_dag(plates, screws):
    """计算每颗螺丝的阻塞掩码：更高层、覆盖其所在格子的板子上的全部螺丝。"""
    cell_plates = {}
    for pi, pl in enumerate(plates):
        for c in pl["cells"]:
            cell_plates.setdefault(tuple(c), []).append(pi)
    plate_screws = [[] for _ in plates]
    for si, s in enumerate(screws):
        plate_screws[s["plate"]].append(si)
    blockers = [0] * len(screws)
    for si, s in enumerate(screws):
        cell = (s["i"], s["j"])
        pz = plates[s["plate"]]["z"]
        mask = 0
        for pi in cell_plates.get(cell, []):
            if plates[pi]["z"] > pz:
                for sj in plate_screws[pi]:
                    mask |= (1 << sj)
        blockers[si] = mask
    return blockers, plate_screws


def topo_order(rng, screws, blockers):
    n = len(screws)
    rem_mask = (1 << n) - 1
    order = []
    while len(order) < n:
        avail = [s for s in range(n) if ((rem_mask >> s) & 1) and (blockers[s] & rem_mask) == 0]
        if not avail:
            return None
        s = rng.choice(avail)
        order.append(s)
        rem_mask &= ~(1 << s)
    return order


def make_box_queue(rng, boxes, colors, no_adjacent=True):
    """生成盒子颜色队列（总数 boxes，每色至少 1 盒）。"""
    counts = [1] * colors
    for _ in range(boxes - colors):
        counts[rng.randrange(colors)] += 1
    pool = []
    for c, cnt in enumerate(counts):
        pool += [c] * cnt
    # 尝试重排，满足同色不近邻（距离 <=2 不重复）
    for _ in range(300):
        rng.shuffle(pool)
        ok = True
        for i in range(len(pool)):
            for d in (1, 2):
                if i + d < len(pool) and pool[i] == pool[i + d]:
                    ok = False
                    break
            if not ok:
                break
        if ok or not no_adjacent:
            return pool
    return None


def shuffle_queue(rng, queue, d):
    q = list(queue)
    if d <= 0 or len(q) <= 1:
        return q
    for _ in range(d):
        a = rng.randrange(len(q))
        b = rng.randrange(len(q))
        if a == b:
            continue
        q[a], q[b] = q[b], q[a]
    return q


def queue_ok(queue):
    """同色盒不近邻（距离 <=2）。"""
    for i in range(len(queue)):
        for d in (1, 2):
            if i + d < len(queue) and queue[i] == queue[i + d]:
                return False
    return True


def solve_level(colors, screws_colors, queue, blockers, temp_slots=TEMP_SLOTS, node_cap=120000, peak_limit=None):
    """DFS 求解。返回 (solution, peak, nodes) 或 None。
    状态：rem 掩码、货架（最多3个 (color,occ)，颜色唯一）、队列指针 p、暂存槽各色计数。
    """
    n = len(screws_colors)
    B = len(queue)
    temp_tpl = tuple([0] * colors)

    def auto_fill(shelf, p, temp):
        # shelf: tuple of (color, occ) sorted by color
        shelf = list(shelf)
        temp = list(temp)
        while True:
            acted = False
            # 先处理已满盒（正常不会停在满盒状态）
            for bi in range(len(shelf)):
                c, occ = shelf[bi]
                if occ >= 3:
                    shelf.pop(bi)
                    if p < B:
                        shelf.append((queue[p], 0))
                        p += 1
                    acted = True
                    break
            if acted:
                continue
            # 暂存槽同色补入空位
            for bi in range(len(shelf)):
                c, occ = shelf[bi]
                if temp[c] > 0 and occ < 3:
                    add = min(temp[c], 3 - occ)
                    occ += add
                    temp[c] -= add
                    shelf[bi] = (c, occ)
                    acted = True
                    break
            if not acted:
                break
        shelf.sort()
        return tuple(shelf), p, tuple(temp)

    # 初始货架
    shelf0 = []
    p0 = 0
    while len(shelf0) < 3 and p0 < B:
        shelf0.append((queue[p0], 0))
        p0 += 1
    shelf0, p0, temp0 = auto_fill(tuple(shelf0), p0, temp_tpl)

    nodes = 0
    failed = set()
    path = []
    sys.setrecursionlimit(10000)

    def dfs(rem, shelf, p, temp):
        nonlocal nodes
        nodes += 1
        if nodes > node_cap:
            raise TimeoutError()
        if rem == 0:
            if sum(temp) == 0 and len(shelf) == 0:
                return True
            return False
        key = (rem, shelf, p, temp)
        if key in failed:
            return False
        # 找出可拧螺丝
        moves = []
        for s in range(n):
            if not (rem >> s) & 1:
                continue
            if blockers[s] & rem:
                continue
            c = screws_colors[s]
            # 匹配货架同色盒？
            shelf_idx = -1
            for bi, (bc, bo) in enumerate(shelf):
                if bc == c and bo < 3:
                    shelf_idx = bi
                    break
            if shelf_idx >= 0:
                bo = shelf[shelf_idx][1]
                prio = 0 if bo == 2 else 1
                moves.append((prio, s, shelf_idx))
            else:
                if sum(temp) < temp_slots:
                    # 暂存已有该色越少越优先
                    moves.append((2 + temp[c], s, -1))
        if not moves:
            failed.add(key)
            return False
        moves.sort(key=lambda m: (m[0], m[1]))
        for prio, s, shelf_idx in moves:
            c = screws_colors[s]
            nshelf = list(shelf)
            ntemp = list(temp)
            np = p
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

    # 回放计算峰值
    peak = replay_peak(colors, screws_colors, queue, blockers, path, temp_slots)
    return path, peak, nodes


def replay_peak(colors, screws_colors, queue, blockers, path, temp_slots=TEMP_SLOTS):
    n = len(screws_colors)
    B = len(queue)
    temp = [0] * colors
    shelf = []
    p = 0
    while len(shelf) < 3 and p < B:
        shelf.append([queue[p], 0])
        p += 1

    def auto_fill():
        nonlocal shelf, p
        changed = True
        while changed:
            changed = False
            for bi in range(len(shelf)):
                c, occ = shelf[bi]
                if occ >= 3:
                    shelf.pop(bi)
                    if p < B:
                        shelf.append([queue[p], 0])
                        p += 1
                    changed = True
                    break
            if changed:
                continue
            for bi in range(len(shelf)):
                c, occ = shelf[bi]
                if temp[c] > 0 and occ < 3:
                    add = min(temp[c], 3 - occ)
                    shelf[bi][1] += add
                    temp[c] -= add
                    changed = True
                    break

    auto_fill()
    rem = (1 << n) - 1
    peak = sum(temp)
    for s in path:
        assert (rem >> s) & 1 and (blockers[s] & rem) == 0, "invalid solution step"
        c = screws_colors[s]
        idx = -1
        for bi, (bc, bo) in enumerate(shelf):
            if bc == c and bo < 3:
                idx = bi
                break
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
    colors = p["colors"]
    layers = p["layers"]
    n = p["screws"]
    plate_target = plates_for_level(idx, p)
    # 板子数不能超过螺丝数（每块板至少 1 颗），且每层最多 3 块
    plate_target = min(plate_target, n, 3 * layers)
    max_d = shuffle_for_level(idx)
    # 大关：乱序上限更高一点
    for attempt in range(200):
        rng = random.Random(seed_base + idx * 1009 + attempt * 7919)
        layout = build_layout(rng, p, plate_target)
        if layout is None:
            continue
        plates, screws = layout
        blockers, plate_screws = build_dag(plates, screws)
        order = topo_order(rng, screws, blockers)
        if order is None:
            continue
        # 颜色：按拓扑序每 3 颗一组，对应基础盒队列
        boxes = n // 3
        base_queue = make_box_queue(rng, boxes, colors, no_adjacent=True)
        if base_queue is None:
            continue
        screw_colors = [0] * n
        for k, s in enumerate(order):
            screw_colors[s] = base_queue[k // 3]
        # 目标最小暂存峰值：随章节抬升（难度来自必须临时占槽）
        if idx <= 24:
            want_min = 0
        elif idx <= 36:
            want_min = 1
        elif idx <= 48:
            want_min = 2 if idx >= 43 else 1
        else:
            want_min = 2
        # 后期尝试次数多了以后放宽目标，保证能出关
        if attempt > 40:
            want_min = max(0, want_min - 1)
        if attempt > 90:
            want_min = max(0, want_min - 1)

        best = None
        # 候选队列：优先按目标乱序次数洗牌；再尝试更多洗牌
        cands = []
        for d_try in range(max_d, -1, -1):
            cands.append((d_try, shuffle_queue(rng, base_queue, d_try)))
        # 额外随机排列（保持颜色计数与不近邻）
        for _ in range(8):
            q2 = list(base_queue)
            rng.shuffle(q2)
            if queue_ok(q2):
                cands.append((max_d, q2))
        for used_d, q in cands:
            if not queue_ok(q):
                okq = None
                for _ in range(60):
                    q2 = shuffle_queue(rng, base_queue, used_d)
                    if queue_ok(q2):
                        okq = q2
                        break
                if okq is None:
                    continue
                q = okq
            # 迭代求最小可行峰值（0..3，3★要求 peak<=3）
            found = None
            for lim in range(0, 4):
                res = solve_level(colors, screw_colors, q, blockers, TEMP_SLOTS,
                                  node_cap=40000, peak_limit=lim)
                if res is not None:
                    found = (res, lim)
                    break
            if found is None:
                continue
            res, min_peak = found
            sol, peak, nodes = res
            if min_peak >= want_min:
                best = (q, sol, peak, nodes, used_d, min_peak)
                break
            # 记录一个次优解兜底
            if best is None:
                best = (q, sol, peak, nodes, used_d, min_peak)
        if best is None:
            continue
        q, sol, peak, nodes, used_d, min_peak = best
        if attempt < 120 and min_peak < want_min:
            continue
        # 颜色名映射
        out_plates = []
        for pi, pl in enumerate(plates):
            out_plates.append({
                "id": pi,
                "z": pl["z"],
                "fill": pi % 4,
                "cells": [[c[0], c[1]] for c in pl["cells"]],
            })
        out_screws = []
        for si, s in enumerate(screws):
            out_screws.append({
                "id": si,
                "i": s["i"],
                "j": s["j"],
                "plate": s["plate"],
                "color": screw_colors[si],
            })
        lvl = {
            "id": idx,
            "chapter": p["chapter"],
            "colors": colors,
            "layers": layers,
            "screwCount": n,
            "plateCount": len(plates),
            "shuffle": used_d,
            "shuffleTarget": max_d,
            "plates": out_plates,
            "screws": out_screws,
            "boxes": q,
            "solution": sol,
            "peak": peak,
            "minPeak": min_peak,
            "verified": True,
        }
        return lvl, attempt + 1, nodes
    return None, 200, 0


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
        print(f"L{lvl['id']:02d} ch{lvl['chapter']} colors={lvl['colors']} layers={lvl['layers']} "
              f"screws={lvl['screwCount']} plates={lvl['plateCount']} shuffle={lvl['shuffle']} "
              f"peak={lvl['peak']} minPeak={lvl['minPeak']} nodes={nodes} attempts={attempts} {time.time()-t1:.2f}s")
    data = {
        "version": 1,
        "grid": {"cols": GRID, "rows": GRID, "pitch": 44, "ox": 48, "oy": 246},
        "tempSlots": TEMP_SLOTS,
        "palette": PALETTE,
        "levels": levels,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"WROTE {out_path} ({len(levels)} levels, {time.time()-t0:.1f}s)")


if __name__ == "__main__":
    main()
