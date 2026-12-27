from PIL import Image
from pathlib import Path
import json
doc=Path('docs/planning')
m=json.loads((doc/'art_manifest_v4.json').read_text(encoding='utf8'))
s=Image.new('RGB',(1650,2348),'#78A3CA')
order=['title','map','play_easy','play_hard','win','map_ch2','map_ch3','map_ch4','map_ch5','fail','toolbox','toolbox_limited','settings','pause','reset','tutorial','tutorial_2','tutorial_3','tutorial_4']
for i,name in enumerate(order):
 row=next(v for v in m['pages'] if v['name']==name)
 im=Image.open(row['path']);assert im.size==(1152,2048)
 s.paste(im.resize((324,576),Image.Resampling.LANCZOS),(5+i%5*329,5+i//5*586))
sheet=Image.open('assets_v4/preview_sheet.png')
s.paste(sheet.resize((324,267),Image.Resampling.LANCZOS),(1321,1914))
s.save(doc/'pages_v4'/'overview.png',optimize=True)
