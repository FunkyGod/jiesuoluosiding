"""《结束螺丝钉》对局美术稿。Python 3.9+, Pillow 10+，不读取游戏资源。"""
import math
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageColor

S = 6
W, H = 360, 640
OUT = Path(__file__).resolve().with_name('mockup_a.png')
fonts = [os.getenv('MOCKUP_CJK_FONT'), 'C:/Windows/Fonts/msyhbd.ttc',
         '/System/Library/Fonts/PingFang.ttc',
         '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc']
font = next((p for p in fonts if p and Path(p).is_file()), None)
if not font:
    raise FileNotFoundError('Set MOCKUP_CJK_FONT to a Chinese TTF/TTC/OTF font.')
ink = '#153445'
ui = '#24505A'
cream = '#FFFCED'
colors = dict(red='#FF7066', blue='#55B7FF', gold='#FFD14B', green='#40D59D')
canvas = Image.new('RGBA', (W*S,H*S))

def mix(a,b,t):
    return tuple(round(x+(y-x)*t) for x,y in zip(ImageColor.getrgb(a),ImageColor.getrgb(b)))

def scaled(coords):
    return tuple(round(v*S) for v in coords)

def box(x,y,w,h,r,c,edge=None,lw=1):
    pen.rounded_rectangle(scaled((x,y,x+w,y+h)),round(r*S),c,edge,round(lw*S))

def dot(x,y,r,c,edge=None,lw=1):
    pen.ellipse(scaled((x-r,y-r,x+r,y+r)),c,edge,round(lw*S))

def stroke(points,c,w):
    pen.line(scaled(points),c,round(S*w),joint='curve')
    for x,y in zip(points[::2],points[1::2]):
        dot(x,y,w/2,c)

def poly(points,c):
    pen.polygon(scaled(points),c)

def label(x,y,s,size,c=ui):
    f = ImageFont.truetype(font,round(size*S))
    a,b,u,v = pen.textbbox((0,0),s,font=f)
    pen.text((round(x*S-(a+u)/2),round(y*S-(b+v)/2)),s,c,font=f)

def shadow(layer,x,y,blur=3,dy=4,opacity=.21):
    mask=layer.getchannel('A').filter(ImageFilter.GaussianBlur(blur*S))
    sh=Image.new('RGBA',layer.size,'#282524')
    sh.putalpha(mask.point(lambda v:round(v*opacity)))
    canvas.alpha_composite(sh,scaled((x,y+dy)))
    canvas.alpha_composite(layer,scaled((x,y)))

def symbol(x,y,k,r):
    if k=='red':
        stroke((x-r*.72,y,x+r*.72,y),ink,r*.55)
        stroke((x,y-r*.72,x,y+r*.72),ink,r*.55)
    elif k=='gold':
        stroke((x-r*.72,y,x+r*.72,y),ink,r*.57)
    elif k=='blue':
        poly((x,y-r,x+r,y+r*.74,x-r,y+r*.74),ink)
    else:
        box(x-.8*r,y-.8*r,1.6*r,1.6*r,.22*r,ink)

def head(x,y,k,r=18):
    c=colors[k]
    dot(x,y+r*.13,r*1.08,'#563C35' if r==18 else ink)
    dot(x,y,r*1.04,ink)
    dot(x,y,r*.95,mix(c,'#142136',.36))
    dot(x,y-r*.12,r*.87,mix(c,'#FFFFFF',.68))
    dot(x,y-r*.035,r*.83,c)
    pen.arc(scaled((x-.7*r,y-.75*r,x+.7*r,y+.65*r)),202,253,
            mix(c,'#FFFFFF',.78),max(2,round(.086*r*S)))
    dot(x+r*.52,y+r*.36,.065*r,mix(c,'#FFFFFF',.53))
    symbol(x,y-r*.04,k,.49*r)

def plank(x1,y1,x2,y2,width,face,side):
    global pen
    # Render one rounded, grained board in its own coordinates.
    length=math.hypot(x2-x1,y2-y1)+width
    m=16
    tile=Image.new('RGBA',scaled((length+2*m,width+2*m)))
    pen=ImageDraw.Draw(tile)
    box(m,m,length,width,14,face,'#81513A',1.6)
    box(m+1.7,m+1.7,length-3.4,width-5,12,face,mix(face,'white',.65),1.75)
    for a,b,h in [(.18,.42,7),(.45,.52,7),(.6,.82,width-8),(.24,.32,width-7),(.54,.71,13)]:
        stroke((m+a*length,m+h,m+b*length,m+h),mix(face,side,.29),1.5)
    for a,b,h in [(.38,.56,width-13),(.66,.72,8),(.2,.37,width-10)]:
        stroke((m+a*length,m+h,m+b*length,m+h),mix(face,'white',.5),1.6)
    tile=tile.rotate(-math.degrees(math.atan2(y2-y1,x2-x1)),Image.Resampling.BICUBIC,expand=True)
    x=(x1+x2-tile.width/S)/2
    y=(y1+y2-tile.height/S)/2
    base=Image.new('RGBA',tile.size,side)
    base.putalpha(tile.getchannel('A'))
    base.paste('#714536',(0,0,*tile.size),tile.getchannel('A'))
    shadow(base,x,y+6)
    base.paste(side,(0,0,*tile.size),tile.getchannel('A'))
    for offset in (4.5,3,1.5):
        canvas.alpha_composite(base,scaled((x,y+offset)))
    canvas.alpha_composite(tile,scaled((x,y)))
    pen=ImageDraw.Draw(canvas)

pen=ImageDraw.Draw(canvas)
for y in range(H*S):
    pen.line((0,y,W*S,y),mix('#DFF8ED','#9EDBCE',y/(H*S)))
for y in range(4,400,18):
    for x in range(9,360,18):
        dot(x,y,1,'#FFFFFF')
        dot(x,y-.55,.95,mix('#C6EBDE','#89C6B8',y/430))

# Raised ceramic controls
def button(x,y,w,h):
    box(x,y+4,w,h,16,'#83B8AD')
    box(x,y,w,h,16,cream,'white',1.5)

for x in (17,299):
    button(x,18,44,42)
for x in (35,43):
    stroke((x,32,x,46),ui,4.5)
pen.arc(scaled((311,29,331,49)),202,497,ui,round(3.5*S))
poly((309,26,309,38,320,36),ui)
label(180,31,'第 03 关',21)
box(108,50,144,12,6,'#80BDAF')
box(108,51,144,12,6,cream)
box(110,53,49,8,4,'#168670')
box(114,54,39,2,1,'#51CC98')

# House assembled from separate toy planks
maple=('#FFDA98','#C98146')
birch=('#FFE9BD','#D49E61')
cedar=('#F4AE71','#B8603A')
plank(259,117,259,182,44,*cedar)
for x,y in ((109,195),(180,143),(251,195)):
    plank(x,y,x,328,70,*maple)
for y in (231,333):
    plank(92,y,268,y,52,*birch)
plank(106,333,254,231,50,*cedar)
plank(180,107,309,203,54,*cedar)
plank(51,203,180,107,54,*birch)
for x,y,k in [(51,203,'blue'),(115,155,'red'),(180,107,'gold'),(245,155,'blue'),
              (309,203,'green'),(106,231,'gold'),(254,231,'red'),
              (106,282,'green'),(254,282,'blue'),(106,333,'blue'),(254,333,'gold')]:
    head(x,y,k)
dot(180,284,13,'#FFDDAD')
dot(180,282,13,'#77412D')
dot(180,284,10,'#A06440')
dot(180,284,7,'#55372E')

# Sorting tray
box(-2,390,364,290,30,'#74B9AB')
box(-2,387,364,290,30,'#EAF8EF','white',2)
box(17,401,326,48,19,'#B0D7CD')
box(17,403,326,47,19,'#CCE8DD')
label(52,425,'暂存',15)
for i in range(5):
    x=101+i*53
    dot(x,427,18,'#F4FFF8')
    dot(x,425,18,'#739E98')
    dot(x,427,16,'#99C2B8')
head(101,425,'green',15)

def case(cx,k,count):
    c=colors[k]
    x=cx-51
    box(x,467,102,70,14,'#ACCBC1')
    box(x,462,102,71,14,mix(c,'#132F39',.4),ink,1.5)
    box(x,458,102,70,14,c,ink,1.5)
    box(x+2,y=460,w=98,h=66,r=12,c=c,edge=mix(c,'white',.54),lw=1.6)
    box(cx-29,464,58,20,10,mix(c,'white',.65))
    symbol(cx-17,474,k,6)
    label(cx+8,474,f'{count} / 3',12,ink)
    for i in range(3):
        px=cx+(i-1)*31
        dot(px,507,14,mix(c,'white',.53))
        dot(px,505,14,mix(c,ink,.74))
        dot(px,507,12,mix(c,ink,.47))
        if i<count:
            head(px,505,k,13)
case(69,'red',1)
case(180,'blue',2)
case(291,'gold',0)

for x,s in [(67,'撤回'),(180,'提示'),(293,'加槽')]:
    button(x-49,555,98,47)
    label(x+15,578,s,15)
stroke((37,574,47,574,51,578,51,584,48,587,40,587),ui,3)
poly((31,574,41,566,41,582),ui)
dot(157,575,8.5,colors['gold'],ui,2.2)
stroke((154,584,160,584),ui,3)
stroke((155,589,159,589),ui,2.4)
for a,b in ((145,569),(157,562),(169,569)):
    dot(a,b,1.5,ui)
box(259,567,22,22,6,'#A4E9D1',ui,2.2)
stroke((265,578,275,578),ui,2.6)
stroke((270,573,270,583),ui,2.6)
canvas.convert('RGB').resize((1080,1920),Image.Resampling.LANCZOS).save(OUT)
