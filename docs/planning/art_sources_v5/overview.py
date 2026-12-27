from pathlib import Path
from PIL import Image
import json
d=Path('docs/planning')
m=json.loads((d/'art_manifest_v5.json').read_text(encoding='utf8'))
s=Image.new('RGB',(1620,2312),'#476893')
for i,p in enumerate(m['pages']):
 a=Image.open(p['path'])
 assert a.size==(720,1280)
 s.paste(a.resize((320,569),Image.Resampling.LANCZOS),(2+i%5*324,4+i//5*578))

s.save(d/'pages_v5/overview.png')

