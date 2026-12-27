from pathlib import Path
from PIL import Image
import json
doc=Path('docs/planning')
m=json.loads((doc/'art_manifest_v4.json').read_text(encoding='utf8'))
s=set()
for k in ('assets','reuse'):
 for a in m[k]:
  assert a['name'] not in s
  s.add(a['name'])
  p=Path(a['path'])
  assert p.stat().st_size==a['bytes'],str(p)
  Image.open(p).verify()
  im=Image.open(p);assert im.size==(2*a['logicalW'],2*a['logicalH'])
  if k=='assets':
   assert im.mode=='RGBA' and im.getchannel('A').getextrema()==(0,255),a['name']
assert set.union(*[set(page['assets']) for page in m['pages']])==s
assert not set(a['name'] for a in m['assets']) & set(p.stem for p in Path('assets_v3').iterdir())
assert len(m['pages'])==19
for entry in m['pages']:
 p=Path(entry['path']);im=Image.open(p);assert im.size==(1152,2048)
 im.verify()
print('verified',len(s),'pages',len(m['pages']),'bytes',m['totalBytes'],m['reuseBytes'],sum(p.stat().st_size for p in Path('assets_v4').iterdir()))
print(sorted(a['name'] for a in m['reuse']))
