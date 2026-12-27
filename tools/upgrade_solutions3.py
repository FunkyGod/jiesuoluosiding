#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import os, json, time, sys, io, importlib.util
from concurrent.futures import ProcessPoolExecutor, as_completed
sys.stdout=io.TextIOWrapper(sys.stdout.buffer,encoding='utf-8')
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec=importlib.util.spec_from_file_location('g',ROOT+'/tools/gen_levels.py'); g=importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
d=json.load(open(ROOT+'/src/levels.json',encoding='utf-8'))
def work(idx):
    lv=d['levels'][idx-1]
    comp_screws=[[] for _ in range(len(lv['components']))]
    for s in lv['screws']: comp_screws[s['comp']].append(s['id'])
    t=time.time()
    res=g.solve_level(lv['colors'], lv['screws'], comp_screws, lv['coveredBy'], lv['boxes'], node_cap=150000, peak_limit=3)
    return idx, res, round(time.time()-t,2)
if __name__=='__main__':
    targets=[x['id'] for x in d['levels'] if x['peak']>3]
    print('targets',len(targets),flush=True)
    updated=0
    with ProcessPoolExecutor(max_workers=10) as ex:
        futs=[ex.submit(work,i) for i in targets]
        for fut in as_completed(futs):
            idx,res,dt=fut.result()
            if res is None:
                print('FAIL',idx,dt,flush=True)
            else:
                sol,peak,nodes=res
                d['levels'][idx-1]['solution']=sol
                d['levels'][idx-1]['peak']=peak
                updated+=1
                print('OK',idx,'peak',peak,'nodes',nodes,'t',dt,flush=True)
    json.dump(d,open(ROOT+'/src/levels.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    print('updated',updated,'/',len(targets))
