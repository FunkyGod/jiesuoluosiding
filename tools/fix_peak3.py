#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import os, json, random, time, sys, io, importlib.util
from concurrent.futures import ProcessPoolExecutor, as_completed
sys.stdout=io.TextIOWrapper(sys.stdout.buffer,encoding='utf-8')
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec=importlib.util.spec_from_file_location('g',ROOT+'/tools/gen_levels.py'); g=importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
d=json.load(open(ROOT+'/src/levels.json',encoding='utf-8'))
meta=json.load(open(ROOT+'/docs/planning/levels_meta.json',encoding='utf-8'))
mmap={x['id']:x for x in meta['levels']}

def make_level(idx, rng, p, comps):
    fills=[0,1,2,3]
    for i,c in enumerate(comps): c['fill']=fills[(i+rng.randrange(4))%4]
    covers,coveredBy=g.bake_cover(comps)
    res_col=g.assign_colors(rng,comps,p)
    if res_col is None: return None,None
    box_counts, base_queue=res_col
    screws=[]; comp_screws=[[] for _ in range(p['N'])]
    for c in comps:
        for k in range(c['screwCount']):
            sid=len(screws); screws.append({'id':sid,'comp':c['id'],'x':round(c['_anchors'][k][0],1),'y':round(c['_anchors'][k][1],1),'color':c['_colors'][k]}); comp_screws[c['id']].append(sid)
    cands=[]
    for d_try in range(p['shuffleTarget'],-1,-1):
        cands.append((d_try, g.shuffle_queue(rng, base_queue, d_try)))
    for _ in range(6):
        q2=list(base_queue); rng.shuffle(q2); cands.append((p['shuffleTarget'], q2))
    for used_d,q in cands:
        res=g.solve_level(p['colors'], screws, comp_screws, coveredBy, q, g.TEMP_SLOTS, node_cap=50000, peak_limit=3)
        if res is not None:
            sol,peak,nodes=res
            out_comps=[{'id':c['id'],'shape':c['shape'],'z':c['z'],'x':c['x'],'y':c['y'],'w':c['w'],'h':c['h'],'fill':c['fill'],'screwCount':c['screwCount']} for c in comps]
            mi=mmap.get(idx,{})
            lvl={'id':idx,'chapter':p['chapter'],'colors':p['colors'],'layers':p['layers'],'componentCount':p['N'],'screwCount':p['screws'],'fourCount':p['k'],'shuffle':used_d,'shuffleTarget':p['shuffleTarget'],'components':out_comps,'screws':screws,'covers':covers,'coveredBy':coveredBy,'boxes':q,'solution':sol,'peak':peak,'verified':True,'name':mi.get('name',''),'hint':mi.get('hint',''),'chapterName':mi.get('chapterName','')}
            return lvl, nodes
    return None,None

def work(idx):
    p=g.PARAMS[idx-1]; t0=time.time()
    for attempt in range(300):
        rng=random.Random(20261226+idx*1009+attempt*7919)
        comps=g.place_components(rng,p)
        if comps is None: continue
        lvl,nodes=make_level(idx,rng,p,comps)
        if lvl is not None:
            return idx,lvl,attempt+1,round(time.time()-t0,1)
    return idx,None,300,round(time.time()-t0,1)

if __name__=='__main__':
    bad=[int(x) for x in sys.argv[1:]]
    res={}
    with ProcessPoolExecutor(max_workers=len(bad)) as ex:
        futs=[ex.submit(work,i) for i in bad]
        for fut in as_completed(futs):
            idx,lvl,att,dt=fut.result()
            print('L',idx,'OK' if lvl else 'FAIL','att',att,'peak',lvl['peak'] if lvl else None,'time',dt,flush=True)
            if lvl: res[idx]=lvl
    for idx,lvl in res.items():
        d['levels'][idx-1]=lvl
    if len(res)==len(bad):
        json.dump(d,open(ROOT+'/src/levels.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
        print('updated',len(res),'levels')
    else:
        print('not all fixed; not written', len(res),'/',len(bad))
