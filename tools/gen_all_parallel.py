#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import importlib.util, json, os, sys, time, io
from concurrent.futures import ProcessPoolExecutor, as_completed
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOD = os.path.join(ROOT, 'tools', 'gen_levels.py')

def load():
    spec = importlib.util.spec_from_file_location('gen_levels_mod', MOD)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m

def work(idx):
    m = load()
    t = time.time()
    lvl, att, nodes = m.generate_level(idx)
    return idx, lvl, att, nodes, time.time() - t

def main():
    workers = int(sys.argv[1]) if len(sys.argv) > 1 else 10
    m = load()
    results = {}
    t0 = time.time()
    with ProcessPoolExecutor(max_workers=workers) as ex:
        futs = {ex.submit(work, i): i for i in range(1, 61)}
        for fut in as_completed(futs):
            idx, lvl, att, nodes, dt = fut.result()
            if lvl is None:
                print(f'[FAIL] L{idx}', flush=True)
                continue
            results[idx] = lvl
            print(f'L{idx:02d} ok peak={lvl["peak"]} D={lvl["shuffle"]}/{lvl["shuffleTarget"]} nodes={nodes} att={att} {dt:.1f}s', flush=True)
    if len(results) != 60:
        print('INCOMPLETE', len(results)); sys.exit(1)
    # merge meta
    meta_path = os.path.join(ROOT, 'docs', 'planning', 'levels_meta_v4.json')
    if not os.path.exists(meta_path):
        meta_path = os.path.join(ROOT, 'docs', 'planning', 'levels_meta.json')
    if os.path.exists(meta_path):
        meta = json.load(open(meta_path, encoding='utf-8'))
        mmap = {x['id']: x for x in meta.get('levels', [])}
        for i, lvl in results.items():
            mi = mmap.get(i, {})
            lvl['name'] = mi.get('name', '')
            lvl['hint'] = mi.get('hint', '')
            lvl['chapterName'] = mi.get('chapterName', '')
    levels = [results[i] for i in range(1, 61)]
    shapes_out = {k: {'poly': v['poly'], 'aspect': v['aspect']} for k, v in m.SHAPES.items()}
    data = {'version': 2, 'board': {'w': 360, 'h': 640}, 'tempSlots': m.TEMP_SLOTS, 'shelf': m.SHELF,
            'palette': m.COLORS, 'shapes': shapes_out, 'levels': levels}
    out = os.path.join(ROOT, 'src', 'levels.json')
    json.dump(data, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'WROTE {out} 60 levels in {time.time()-t0:.1f}s')

if __name__ == '__main__':
    main()
