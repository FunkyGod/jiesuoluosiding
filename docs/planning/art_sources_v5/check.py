from pathlib import Path
from PIL import Image
import json
d=Path("docs/planning")
manifest=json.loads((d/'art_manifest_v5.json').read_text(encoding='utf8'))
new=manifest['assets']
all_items=new+manifest['reuse']
seen=set()
for e in all_items:
    k=e['name']
    assert k not in seen,k
    seen.add(k)
    p=Path(e['path'])
    assert p.stat().st_size==e['bytes'],k
    Image.open(p).verify()
    im=Image.open(p)
    assert im.size==(e['logicalW']*2,e['logicalH']*2),k
    if e in new:
        assert im.mode=='RGBA',k
        a=im.getchannel('A')
        lo,hi=a.getextrema()
        assert lo==0 and hi>200,k
        if e.get('slice'):
            l,t,r,b=e['slice']
            assert l+r<e['logicalW'] and t+b<e['logicalH'],k
assert len(manifest['pages'])==20
for page in manifest['pages']:
    im=Image.open(page['path'])
    assert im.size==(720,1280)
    im.verify()
    assert set(page['assets'])<=seen
    assert not {'box_locked','tool_slot','tool_melt','tool_clear'}&set(page['assets'])
source=(d/'art_sources_v5/pages.cjs').read_text(encoding='utf8')
for word in ['预告','装满三颗自动清盒','已暂停','完成','工具箱','选择关卡','暂存槽满啦','清空孔位','熔玻璃','加孔位','已通关','开始游戏','继续第','干得漂亮！']:
    assert word in source,word
print('verified',len(new),'png',len(manifest['pages']),'pages','new',sum(e['bytes'] for e in new),'b64',sum(((e['bytes']+2)//3)*4 for e in new),'reuse',manifest['reuseBytes'])
print('total including preview',sum(f.stat().st_size for f in Path('assets_v5').glob('*.png')))
print([(e['name'],e.get('slice')) for e in new if e.get('slice')])
