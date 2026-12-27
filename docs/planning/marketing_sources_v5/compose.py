"""Add full-size captures without scaling, filtering or clipping."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import hashlib
root=Path(__file__).resolve().parents[3]
dest=root/'release/marketing_v5'
files=[
 ('01_title','v5_shots/01_title'),
 ('02_map','v5_shots/02_map'),
 ('03_play_L1','v5_shots/03_play_L1'),
 ('04_play_L60','v5_shots/06_play_L60'),
 ('05_win','v5_shots/09_win'),
 ('06_toolbox','shots/08_toolbox')]
def read(file):
 return Image.open(file).convert('RGB')
for name,src in files:
 cap=read(root/'tests'/(src+'.png'))
 assert cap.size==(780,1688)
 target=dest/('store_'+name+'.png')
 card=read(target)
 assert card.size==(1080,1920)
 card.paste(cap,(150,196))
 card.save(target,compress_level=6)
 check=read(target).crop((150,196,930,1884))
 assert check.tobytes()==cap.tobytes()
 print(name,'matched',hashlib.sha256(cap.tobytes()).hexdigest()[:12])
for key,dims in [('icon_1024',(1024,1024)),('cover_1080x1920',(1080,1920)),('banner_1920x1080',(1920,1080))]:
 im=Image.open(dest/(key+'.png'))
 assert im.size==dims
 if 'A' in im.getbands():assert im.getchannel('A').getextrema()==(255,255)
 im.convert('RGB').save(dest/(key+'.png'),compress_level=6)
L=Image.Resampling.LANCZOS
sheet=Image.new('RGB',(2160,1580),'#102E52')
d=ImageDraw.Draw(sheet)
def label(x,y,t,n=37,color='#FFFDF9'):
 d.text((x,y),t,fill=color,font=ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',n),anchor='lm')
def put(k,x,y,w):
 im=read(dest/(k+'.png'))
 sheet.paste(im.resize((w,round(w*im.height/im.width)),L),(x,y))
label(44,55,'结束螺丝钉  /  商店宣传图',48)
label(1600,55,'V5    ·    9 张成图    /    PNG',34,'#A8DDFF')
put('icon_1024',45,124,470)
label(48,649,'应用图标',35);label(48,706,'1024 × 1024',28,'#8BD7FF')
put('banner_1920x1080',559,124,1152)
put('cover_1080x1920',1753,124,364)
for i,(k,_) in enumerate(files):
 x=44+i*348
 put('store_'+k,x,827,330)
 label(x,1475,'0'+str(i+1)+'    '+['离线体验','自由选关','拆卸组件','预告策略','三星挑战','道具工具箱'][i],29)
 label(x,1526,'1080 × 1920',24,'#A8DDFF')
sheet.save(dest/'preview_sheet.png')
print('PNG bytes',sum(f.stat().st_size for f in dest.glob('*.png')))

