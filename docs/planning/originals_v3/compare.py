from PIL import Image,ImageDraw,ImageFont,ImageOps
from pathlib import Path
import sys
root=Path(__file__).parent
screens=[Path(sys.argv[1]),Path(sys.argv[2])]+[root/('original_v3_'+k+'.png') for k in ('easy','medium','hard')]
labels=['参考 01','参考 02','低难度 · 14 件','中难度 · 19 件','高难度 · 24 件']
im=Image.new('RGB',(2320,1080),'#152943')
d=ImageDraw.Draw(im)
font=lambda n:ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',n)
d.text((48,28),'结束螺丝钉  /  关卡原画 V3',font=font(34),fill='white')
d.text((2272,50),'等宽对照 · 保留原始画幅',font=font(23),fill='#AACDE9',anchor='rm')
for i,(p,t) in enumerate(zip(screens,labels)):
    photo=Image.open(p)
    w=420
    photo=photo.resize((w,round(w*photo.height/photo.width)),Image.Resampling.LANCZOS)
    x=46+i*452
    d.text((x+210,105),t,font=font(24),fill='#8FDCF6' if i<2 else 'white',anchor='mm')
    im.paste(photo,(x,143))
im.save(root/'compare_v3.png')
im.thumbnail((1080,600))
im.save(Path(sys.argv[3]))
