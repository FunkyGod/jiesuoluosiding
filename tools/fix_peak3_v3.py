#!/usr/bin/env python3
import os, json, random, time, sys, io, importlib.util
from concurrent.futures import ProcessPoolExecutor, as_completed
sys.stdout=io.TextIOWrapper(sys.stdout.buffer,encoding='utf-8')
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec=importlib.util.spec_from_file_location('g',ROOT+'/tools/gen_levels.py'); g=importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
d=json.load(open(ROOT+'/src/levels.json',encoding='utf-8'))
def work(idx):
    lv=d['levels'][idx-1]
    comp_screws=[[] for _ in range(len(lv['components']))]
    for s in lv['screws']: comp_screws[s['comp']].append(s['id'])
    base=lv['boxes']
    rng=random.Random(idx*7919+12345)
    t=time.time()
    cands=[base]
    for _ in range(300):
        q=list(base); rng.shuffle(q); cands.append(q)
    for i,q in enumerate(cands):
        res=g.solve_level(lv['colors'], lv['screws'], comp_screws, lv['coveredBy'], q, node_cap=40000, peak_limit=3)
        if res is not None:
            sol,peak,nodes=res
            return idx, q, sol, peak, i, round(time.time()-t,1)
    return idx, None, None, None, None, round(time.time()-t,1)
if __name__=='__main__':
    targets=[int(x) for x in sys.argv[1:]]
    ok=0
    with ProcessPoolExecutor(max_workers=10) as ex:
        futs=[ex.submit(work,i) for i in targets]
        for fut in as_completed(futs):
            idx,q,sol,peak,i,dt=fut.result()
            if q is None:
                print('FAIL',idx,dt,flush=True)
            else:
                lv=d['levels'][idx-1]; lv['boxes']=q; lv['solution']=sol; lv['peak']=peak
                ok+=1; print('OK',idx,'peak',peak,'try',i,'t',dt,flush=True)
    json.dump(d,open(ROOT+'/src/levels.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    print('updated',ok,'/',len(targets))
