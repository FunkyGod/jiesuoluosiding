"""Offline v2 export. Run from any directory with Python + Pillow, NumPy, OpenCV."""
import json, math, hashlib
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageColor, ImageFilter, ImageOps, ImageFont

HERE=Path(__file__).resolve().parent
DOC=HERE.parent
ROOT=DOC.parents[1]
OUT=ROOT/'assets_v2'
OUT.mkdir(exist_ok=True)
L=Image.Resampling.LANCZOS
palette=dict(green='#5FD23A',cyan='#2EC4D6',yellow='#F5C227',pink='#F06CA8',
             purple='#A66BE0',orange='#F58A2E')
manifest=dict(version=2,design=[360,640],scale=2,palette=palette,
              sliceOrder=['left','top','right','bottom'],assets=[])
images={}
easy,win,title,mp=[Image.open(DOC/'originals_v2'/('original_'+n+'.png')).convert('RGB')
                   for n in ('easy','win','title','map')]

def export(name,im,w,h,**kw):
    im=im.resize((w*2,h*2),L)
    path=OUT/(name+'.png')
    if name=='bg_light':
        path=path.with_suffix('.webp')
        im.convert('RGB').save(path,quality=86,method=6)
    else:
        a=np.array(im.convert('RGBA'))
        a[a[:,:,3]<4]=0
        Image.fromarray(a).save(path,optimize=True)
    images[name]=Image.open(path).convert('RGBA')
    entry=dict(name=name,path=path.relative_to(ROOT).as_posix(),logicalW=w,logicalH=h,
               anchor=[0,0] if name=='bg_light' else [.5,.5],bytes=path.stat().st_size)
    entry.update(kw)
    manifest['assets'].append(entry)

def masked(im,mask):
    out=im.convert('RGBA')
    out.putalpha(mask)
    return out

def rnd(im,r,inset=0):
    m=Image.new('L',(im.width*4,im.height*4))
    ImageDraw.Draw(m).rounded_rectangle((inset*4,inset*4,m.width-1-inset*4,m.height-1-inset*4),
                                      4*r,255)
    return masked(im,m.resize(im.size,L))

def disk(im,x,y,r):
    return rnd(im.crop((x-r,y-r,x+r,y+r)),r)

def fit(im,w,h,gap=1):
    lay=Image.new('RGBA',(w,h))
    icon=ImageOps.contain(im,(w-2*gap,h-2*gap),L)
    lay.alpha_composite(icon,((w-icon.width)//2,(h-icon.height)//2))
    return lay

def outline(im,mask,minimum=1000,expand=0):
    cc,_=cv2.findContours(mask.astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    a=np.zeros(mask.shape,dtype='uint8')
    for c in cc:
        if cv2.contourArea(c)>minimum:
            cv2.drawContours(a,[c],-1,255,-1)
    if expand:
        op=cv2.dilate if expand>0 else cv2.erode
        a=op(a,np.ones((3,3),'uint8'),iterations=abs(expand))
    assert a.any()
    a=cv2.GaussianBlur(a,(5,5),.83)
    result=masked(im,Image.fromarray(a))
    return result.crop(result.getbbox())

def paint(src,hexcode):
    a=np.array(src.convert('RGB'),dtype=float)
    mx=a.max(2,keepdims=True)
    mn=a.min(2,keepdims=True)
    ink=np.array(ImageColor.getrgb(hexcode),dtype=float)
    t=(ink-.83*ink.min())/(ink.max()-.83*ink.min())
    data=mn+(mx-mn)*t
    data=np.where(mx-mn<38,a,data)
    return masked(Image.fromarray(data.clip(0,255).astype('uint8')),src.getchannel('A'))

def shelf():
    # Keep the artwork's rim and handle. Align all three holes to game.js boxHoles().
    piece=easy.crop((29,100,242,307))
    lock=easy.crop((477,100,690,307))
    body=Image.new('L',(213*4,207*4))
    d=ImageDraw.Draw(body)
    for box,r,f in [((55,2,157,48),21,255),((71,17,141,48),8,0),((1,32,211,205),35,255)]:
        d.rounded_rectangle(tuple(v*4 for v in box),r*4,f)
    alpha=body.resize(piece.size,L)
    lock=masked(lock,alpha)
    export('box_locked',lock,80,90,labelBaked=True)
    frame=masked(piece,alpha)
    # Reduce handle height for first hole clearance.
    shell=Image.new('RGBA',(336,368))
    shell.paste(frame.crop((0,0,213,32)).resize((336,40),L))
    shell.paste(frame.crop((0,32,213,207)).resize((336,328),L),(0,40))
    hole=disk(easy,136,191,23).resize((84,84),L)
    holes=[[.50,.32],[.28,.692],[.72,.692]]
    # Smooth liner cut from a vertical strip between adjacent cavities.
    inner=piece.crop((32,61,37,182)).resize((294,265),L)
    inner=Image.blend(inner,Image.new('RGB',inner.size,'#F3F6FF'),.32)
    inner=rnd(inner,35)
    for k,c in palette.items():
        box=paint(shell,c)
        box.alpha_composite(inner,(22,73))
        for u,v in holes:
            box.alpha_composite(hole,(round(u*336)-42,round(v*368)-42))
        export('box_'+k,box,80,90,holesUV=holes,holes=[[round(u*80,3),round(v*90,3)] for u,v in holes])
        # 10% transparent inset accommodates the renderer's 2.5*r draw size.
        head=paint(disk(easy,141,649,41),c)
        export('screw_'+k,fit(head,120,120,12),30,30,visibleRatio=.8)
    export('slot_empty',disk(easy,375,375,29),42,42)
    export('icon_pause',rnd(easy.crop((25,11,106,92)),24,1),44,44)
    p=easy.crop((636,327,758,418))
    a=np.array(p,dtype=float)
    export('progress_box',fit(outline(p,(a[:,:,0]-a[:,:,2]>24)),124,124),34,34)

def tools():
    export('icon_slot',fit(disk(easy,89,1593,40),90,90),44,44)
    for name,bb in [('clear',(343,1539,432,1649)),('melt',(660,1531,753,1637))]:
        p=easy.crop(bb)
        a=np.array(p,dtype=float)
        rgb=a[:,:,2]
        mask=((a[:,:,0]>60)&(rgb<190))|(rgb<135) if name=='clear' else (rgb<139)|(a[:,:,0]>123)
        mask=cv2.morphologyEx(mask.astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3),'uint8'))
        export('icon_'+name,fit(outline(p,mask,800,0),100,100,2),44,44)
    # Copy clean shell bands from either side of the labels.
    base=easy.crop((16,1531,307,1661))
    x=np.arange(base.width)
    alpha=np.clip((np.minimum(x,base.width-1-x)-20)/10,0,1)
    band=base.crop((118,0,124,130)).resize(base.size,L)
    blue=Image.composite(band,base,Image.fromarray(np.tile((255*alpha).astype('uint8'),(130,1))))
    blue=rnd(blue,41,1)
    export('btn_tool',blue,108,54,slice=[18,18,18,18])
    export('btn_secondary',blue,172,60,slice=[28,18,28,18])
    gear=Image.new('RGBA',(264,264))
    d=ImageDraw.Draw(gear)
    # Square cap from original pause control, cover white bars with an unprinted strip.
    cap=easy.crop((25,11,106,92))
    cap.paste(cap.crop((15,10,18,71)).resize((45,61)),(18,10))
    gear.alpha_composite(rnd(cap,24,1).resize(gear.size,L))
    teeth=[]
    for i in range(8):
        for t,r in [(-.40,61),(-.25,79),(.25,79),(.40,61)]:
            angle=(i+t)*math.pi/4
            teeth.append((132+r*math.cos(angle),132+r*math.sin(angle)))
    d.polygon(teeth,'white')
    d.ellipse((102,102,162,162),'#107DDC')
    export('icon_settings',gear,44,44)

def menu():
    p=title.crop((30,104,922,333))
    a=np.array(p)
    logo=outline(p,(a[:,:,0]<64)&(a[:,:,1]<98),4000,-1)
    export('logo',fit(logo,620,148,2),310,74)
    star=win.crop((330,45,609,314))
    r,g,b=np.array(star,dtype=float).transpose(2,0,1)
    star=fit(outline(star,(r-b>105)&(r>155),10000),300,300,4)
    export('star_full',star,80,80)
    muted=ImageOps.colorize(star.convert('L'),'#506483','#DFEFFF')
    export('star_empty',masked(muted,star.getchannel('A')),80,80)
    glow=Image.new('RGBA',star.size)
    glow.paste('#FFF588',(38,38,262,262),star.getchannel('A').resize((224,224),L))
    glow=glow.filter(ImageFilter.GaussianBlur(16))
    glow.alpha_composite(star.resize((224,224),L),(38,38))
    export('star_glow',glow,80,80)
    export('coin',disk(win,303,655,77),48,48)
    green=win.crop((157,1396,784,1624))
    band=green.crop((115,0,119,green.height)).resize(green.size,L)
    x=np.arange(green.width)
    t=np.clip((np.minimum(x,green.width-1-x)-102)/14,0,1)
    green=Image.composite(band,green,Image.fromarray(np.tile((255*t).astype('uint8'),(green.height,1))))
    export('btn_primary',rnd(green,114,2),172,60,slice=[33,18,33,18])
    # Blank round node. Match map colors and reflected stripe without a printed number.
    yy,xx=np.mgrid[-1:1:320j,-1:1:320j]
    radius=np.hypot(xx,yy)
    lit=np.clip((1-yy)*.31+np.exp(-((xx+yy+.91)**2)/.018)*.22,0,1)
    for state,dark,light in [('open','#0064DD','#0CE3FF'),('clear','#069B22','#84FF00'),('current','#F48515','#FFE836'),('locked','#71849C','#CFDDFA')]:
        a,b=[np.array(ImageColor.getrgb(c)) for c in (dark,light)]
        face=a+lit[:,:,None]*(b-a)
        face[radius>.89]=a*.78
        face[radius>.92]=[255,255,255]
        face[((xx+.55)**2/.11+(yy+.55)**2/.11<1)&(radius>.72)&(radius<.79)]=255
        export('node_'+state,rnd(Image.fromarray(face.astype('uint8')),160),60,60)
    # Crisp nine-patch dialog shell.
    p=Image.new('RGBA',(320,320))
    d=ImageDraw.Draw(p)
    for (x,y,u,v),r,fill in [((1,4,318,319),68,'#4288D5'),((1,0,318,310),68,'#77DAFF'),
                             ((8,7,311,304),62,'white'),((12,12,307,300),60,'#F6FBFF')]:
        d.rounded_rectangle((x,y,u,v),r,fill)
    export('panel',p,80,80,slice=[21,21,21,21])

def shapes():
    data=json.loads((ROOT/'src/levels.json').read_text(encoding='utf8'))
    shapes=data['shapes']
    assert len(shapes)==12
    manifest['shapeHash']=hashlib.sha256(json.dumps(shapes,sort_keys=True).encode()).hexdigest()
    for k,v in shapes.items():
        # Maps normalized (-.5,-.5)..(.5,.5) to texture bounds, without any padding.
        mask=Image.new('L',(768,768))
        ImageDraw.Draw(mask).polygon([(round((x+.5)*767),round((y+.5)*767)) for x,y in v['poly']],255)
        export('mask_'+k,masked(Image.new('RGB',mask.size,'white'),mask),96,96,
               shape=k,aspect=v['aspect'],role='mask')

def preview():
    board=Image.new('RGB',(1080,1300),'#213C61')
    pen=ImageDraw.Draw(board)
    def show(k,x,y,w=None):
        im=images[k]
        if w: im=im.resize((w,round(w*im.height/im.width)),L)
        board.paste(im,(x,y),im)
    show('bg_light',22,22,297)
    show('logo',380,25)
    for i,k in enumerate(palette):
        x=349+i*119
        show('box_'+k,x,206,110)
        show('screw_'+k,x+25,338)
        pen.text((x+55,417),k,font=ImageFont.load_default(16),fill='white',anchor='mm')
    show('box_locked',349,454,110)
    for i,k in enumerate(('slot_empty','progress_box','icon_pause','icon_settings','coin')):
        show(k,486+i*113,474,88)
    for i,k in enumerate(('icon_slot','icon_clear','icon_melt')):
        x=28+242*i
        show('btn_tool',x,610)
        show(k,x+71,626,76)
    show('panel',863,588)
    for i,k in enumerate(('btn_primary','btn_secondary')):
        show(k,24,756+117*i,289)
    for i,k in enumerate(('star_full','star_empty','star_glow')):
        show(k,341+i*114,808,110)
    for i,k in enumerate(('node_clear','node_open','node_current','node_locked')):
        show(k,699+i*92,821,83)
    for i,e in enumerate(m for m in manifest['assets'] if m.get('role')=='mask'):
        x=101+i%6*175
        y=1054+i//6*136
        w=108
        h=round(e['aspect']*w)
        mask=images[e['name']].getchannel('A').resize((w,h),L)
        board.paste('white',(x-w//2-3,y-h//2-3,x-w//2+w+3,y-h//2+h+3),mask.resize((w+6,h+6),L))
        board.paste(['#FF97CF','#81EDBE','#FF8B86','#71D2FF','#FFEB94','#D498F5'][i%6],
                    (x-w//2,y-h//2,x-w//2+w,y-h//2+h),mask)
        pen.text((x,y+65),e['shape'],font=ImageFont.load_default(14),fill='white',anchor='mm')
    board.resize((810,975),L).save(OUT/'preview_sheet.png',optimize=True)

if __name__=='__main__':
    export('bg_light',Image.open(HERE/'bg.png'),360,640)
    shelf()
    tools()
    menu()
    shapes()
    preview()
    manifest['totalBytes']=sum(e['bytes'] for e in manifest['assets'])
    (DOC/'art_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(len(images),manifest['totalBytes'])

