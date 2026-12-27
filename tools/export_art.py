"""将三张确认原图和两张重绘稿切为 @2x 游戏图，写出清单及校样。
运行 python tools/export_art.py (Pillow / numpy / opencv-python)。
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageColor, ImageOps
import numpy as np
import cv2

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / "docs/planning"
SRC = DOC / "art_sources"
DST = ROOT / "assets"
DST.mkdir(exist_ok=True)
game, title, win = [Image.open(DOC / "originals" / ("original_"+n+".png")).convert("RGB")
                    for n in ("gameplay","key_art","win")]
L = Image.Resampling.LANCZOS
colors = dict(green="#6DC22E", cyan="#2EC4D6", yellow="#F5C227", pink="#F06CA8",
              purple="#A66BE0", orange="#F58A2E")
manifest = dict(scale=2, design=[360,640], palette=colors,
                aliases=dict(title_bg="bg_autumn",map_bg="bg_autumn",btn_next="btn_primary",
                             btn_replay="btn_secondary",chapter_tab="btn_secondary"),
                assets=[])
images = {}

def put(name, im, size, *, anchor=(.5,.5), **kwargs):
    im = im.resize(size,L)
    path = DST/(name+".png")
    if name=="bg_autumn":
        path=path.with_suffix(".webp")
        im.convert("RGB").save(path,quality=83,method=6)
    else:
        im=im.convert("RGBA")
        a=np.array(im)
        a[a[:,:,3]<3]=0
        im=Image.fromarray(a)
        im.save(path, optimize=True)
    images[name]=Image.open(path).convert("RGBA")
    manifest["assets"].append(dict(name=name,path=path.relative_to(ROOT).as_posix(),
        logicalW=size[0]//2,logicalH=size[1]//2,anchor=anchor,bytes=path.stat().st_size,**kwargs))

def roundmask(size,radius,inset=0):
    mask=Image.new("L",tuple(v*4 for v in size))
    d=ImageDraw.Draw(mask)
    d.rounded_rectangle((inset*4,inset*4, mask.width-1-inset*4,mask.height-1-inset*4),
                        radius*4,255)
    return mask.resize(size,L)

def masked(im,mask):
    im=im.convert("RGBA")
    im.putalpha(mask)
    return im

def circle(im,x,y,r):
    sz=r*2
    return masked(im.crop((x-r,y-r,x+r,y+r)),roundmask((sz,sz),r))

def tint(src,hexcode):
    # Remap shadows and specular highlights separately. Neutrals stay uncolored.
    a=np.array(src.convert("RGB")).astype(float)
    mx=a.max(2,keepdims=True)
    mn=a.min(2,keepdims=True)
    t=np.array(ImageColor.getrgb(hexcode))/255.
    t=(t-t.min()*.65)/(t.max()-t.min()*.65)
    h=mn+(mx-mn)*t
    h+=(mx-mn)*np.clip((mx-199)/70,0,1)*t*(1-t)*.32
    out=Image.fromarray(h.clip(0,255).astype('uint8'))
    return masked(out,src.getchannel('A'))

def mark(im,cx,cy,index,r):
    # Pad printing in the same lower-right quadrant on each screw.
    n=64
    m=Image.new('RGBA',(2*n,2*n))
    d=ImageDraw.Draw(m)
    dark='#312231'
    if index==0:
        d.ellipse((5,5,123,123),'white',dark,13)
    elif index==1:
        d.polygon((64,0,126,116,2,116),dark)
        d.polygon((64,28,105,103,23,103),'white')
    elif index==2:
        d.rounded_rectangle((5,5,123,123),13,'white',dark,12)
    elif index==3:
        for off,col in ((0,dark),(13,'white')):
            d.ellipse((1+off,10+off,72-off//2,84-off),col)
            d.ellipse((56+off//2,10+off,127-off,84-off),col)
            d.polygon((1+off,52,64,124-off*1.4,127-off,52,64,36+off),col)
    elif index==4:
        d.polygon((64,0,128,64,64,128,0,64),dark)
        d.polygon((64,18,110,64,64,110,18,64),'white')
    else:
        for x in (12,72):
            d.rounded_rectangle((x,5,x+44,123),14,'white',dark,10)
    im.alpha_composite(m.resize((r*2,r*2),L),(cx-r,cy-r))

def cut(im,mask,erode=1):
    contours,_=cv2.findContours(mask.astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    a=np.zeros(mask.shape,dtype='uint8')
    cv2.drawContours(a,[max(contours,key=cv2.contourArea)],-1,255,-1)
    a=cv2.erode(a,np.ones((3,3),'uint8'),iterations=erode)
    return masked(im,Image.fromarray(cv2.GaussianBlur(a,(5,5),.86)))

def trim_bezier(im,points):
    # Ordered cubic control points, three per segment after the start anchor.
    outline=[points[0]]
    for start in range(0,len(points)-1,3):
        a,b,c,d=np.array(points[start:start+4],dtype=float)
        for t in np.linspace(0,1,30):
            outline.append(tuple(a*(1-t)**3+3*b*(1-t)**2*t+3*c*(1-t)*t*t+d*t**3))
    mask=Image.new('L',(im.width*4,im.height*4))
    ImageDraw.Draw(mask).polygon([(4*x,4*y) for x,y in outline],255)
    return masked(im,mask.resize(im.size,L))

def core():
    background=Image.open(SRC/'bg.png').convert('RGB').resize((720,1280),L)
    y,x=np.mgrid[:1280,:720]
    t=np.clip(np.minimum((y-275)/220,(1220-y)/160),0,1)
    mix=t*(.44+.46*np.sin(x/720*np.pi))
    fog=Image.blend(background.filter(ImageFilter.GaussianBlur(8)),
                    Image.new('RGB',background.size,'#FFEFCD'),.32)
    put('bg_autumn',Image.composite(fog,background,Image.fromarray((mix*255).astype('uint8'))),
        (720,1280),anchor=(0,0))

    # Rebuild the white liner to keep holes circular at the wider target ratio.
    frame=game.crop((122,141,461,310))
    frame=masked(frame,roundmask(frame.size,47,1)).resize((352,128),L)
    # Use clean vertical sample bands between holes, retaining corner highlights.
    strip=frame.crop((124,0,130,128)).resize((352,128))
    strip.putalpha(255)
    blend=np.zeros((128,352),dtype=float)
    for x in range(352):
        blend[:,x]=np.clip((min(x,351-x)-40)/13,0,1)
    frame=Image.composite(strip,frame,Image.fromarray((blend*255).astype('uint8')))
    hole=circle(game,201,227,32).resize((56,56),L)
    screw=circle(game,223,851,44).resize((120,120),L)
    for i,(k,c) in enumerate(colors.items()):
        head=tint(screw,c)
        mark(head,89,88,i,14)
        put('screw_'+k,head,(60,60),symbol=i)
        box=tint(frame,c)
        for x in (84,176,268):
            box.alpha_composite(hole,(x-28,64-28))
            mark(box,x,64,i,13)
        put('box_'+k,box,(352,128),symbol=i,holes=[[42,32],[88,32],[134,32]],capDiameter=30)
    put('slot_empty',circle(game,470,386,47),(92,92))
    put('gear',circle(game,64,69,47),(88,88))
    put('coin',circle(win,307,952,99),(96,96))
    star=win.crop((318,232,619,520))
    star=trim_bezier(star,[
        (149,8),(174,8),(185,38),(209,74),
        (255,85),(290,84),(292,121),
        (293,148),(263,170),(244,196),
        (248,233),(259,270),(227,278),
        (208,285),(177,264),(149,253),
        (111,271),(85,285),(68,278),
        (36,268),(54,220),(55,196),
        (32,169),(8,147),(8,122),
        (8,87),(45,87),(90,76),
        (116,39),(124,8),(149,8)])
    full=Image.new("RGBA",(304,304))
    full.alpha_composite(star,(1,8))
    put('star_full',full,(160,160))
    gray=ImageOps.colorize(full.convert('L'),'#52495A','#C9C1BB')
    put('star_empty',masked(gray,full.getchannel('A')),(160,160))
    glow=Image.new('RGBA',(200,200))
    glow.paste('#FFDF6A',(26,26,174,174),full.getchannel('A').resize((148,148),L))
    glow=glow.filter(ImageFilter.GaussianBlur(10))
    glow.alpha_composite(full.resize((148,148),L),(26,26))
    put('star_glow',glow,(160,160))
    logo=title.crop((23,130,929,405))
    a=np.array(logo,dtype=float)
    region=(a[:,:,0]-a[:,:,2]>24)&(a[:,:,0]>45)
    region[:129,:176]=False
    outline=trim_bezier(logo,[
        (14,138),(9,121),(24,101),(33,78),
        (45,51),(67,41),(96,65),
        (105,63),(107,64),(111,61),
        (116,31),(151,23),(172,47),
        (184,45),(193,48),(198,50),
        (207,96),(205,151),(184,164),
        (119,171),(32,189),(14,138)])
    region |= np.array(outline.getchannel('A'))>100
    logo=cut(logo,region)
    put('logo',logo,(560,160))

    # Blank stretchable pill made from text-free ends of the win CTA.
    btn=win.crop((180,1198,752,1399))
    mid=btn.crop((99,0,103,201)).resize((572,201))
    # Preserve highlight and rim while removing every glyph and its shadow.
    alpha=np.minimum(np.arange(572),np.arange(571,-1,-1))
    alpha=np.tile(np.clip((alpha-91)/13,0,1),(201,1))
    btn=Image.composite(mid,btn,Image.fromarray((255*alpha).astype('uint8')))
    btn=masked(btn,roundmask(btn.size,100,2))
    # Rejoin clean round caps for map nodes. Runtime supplies the level and stars.
    node=Image.new('RGBA',(202,201))
    node.paste(btn.crop((0,0,101,201)))
    node.paste(btn.crop((471,0,572,201)),(101,0))
    node_rgb=node.convert("RGB")
    node_rgb.paste(node_rgb.crop((89,0,113,201)).resize((2,201),L).resize((24,201),Image.Resampling.BILINEAR),(89,0))
    node=masked(node_rgb,roundmask(node.size,100,3))
    put('node_open',node,(120,120))
    put('node_clear',tint(node,'#FFAA16'),(120,120))
    muted=ImageOps.colorize(node.convert('L'),'#364054','#E7EDFC')
    put('node_locked',masked(muted,node.getchannel('A')),(120,120))
    put('btn_primary',btn,(344,120),slice=[34,19,34,20])
    put('btn_secondary',tint(btn,'#924FFA'),(344,120),slice=[34,19,34,20])

    tools=Image.open(SRC/'icons.png')
    for key,x,y in [('undo',330,321),('addslot',916,321),('refresh',329,911),('drill',915,911)]:
        put('icon_'+key,circle(tools,x,y,266),(120,120))
    # Sample board materials from the original at their native lighting direction.
    # Rotate the diagonal slats flat before sampling.
    for k,x,y,angle in [('cream',469,852,0),('pink',272,653,41),
                        ('lilac',662,655,-41),('mint',288,1045,44)]:
        plane=game.crop((x-100,y-100,x+100,y+100)).rotate(-angle,Image.Resampling.BICUBIC)
        grain=plane.crop((68,62,132,138)).filter(ImageFilter.GaussianBlur(1.8))
        a=np.array(grain,dtype=float)
        a=a.mean(axis=1,keepdims=True)*.82+a*.18
        a+=np.linspace(9,-10,76)[:,None,None]
        put('plate_'+k,Image.fromarray(a.clip(0,255).astype('uint8')),(88,88),anchor=(0,0))
    frame=Image.new('RGBA',(176,176))
    d=ImageDraw.Draw(frame)
    d.rounded_rectangle((1,2,174,175),54,fill='#BFB3AB')
    d.rounded_rectangle((1,1,174,169),54,fill='#FFFEF5')
    d.rounded_rectangle((20,21,155,151),35,fill='#FFF6ECB0')
    d.rounded_rectangle((23,26,152,147),32,fill='#00000000')
    put('plate_frame',frame,(88,88),anchor=(0,0),slice=[16,16,16,16])

def preview():
    out=Image.new('RGB',(1060,1160),'#293648')
    pen=ImageDraw.Draw(out)
    def paste(key,x,y,w=None):
        im=images[key]
        if w: im=im.resize((w,round(w*im.height/im.width)),L)
        out.paste(im,(x,y),im)
    paste('bg_autumn',24,24,378)
    paste('logo',448,30)
    for i,k in enumerate(colors):
        y=207+i*98
        paste('box_'+k,450,y,246)
        paste('screw_'+k,720,y+15)
        pen.text((804,y+38),k+'   '+colors[k],font=ImageFont.load_default(19),fill='white')
    for i,k in enumerate(('undo','addslot','refresh','drill')):
        paste('icon_'+k,26+i*151,838)
    for i,k in enumerate(('slot_empty','gear','coin')):
        paste(k,669+i*131,850)
    for i,k in enumerate(('full','empty','glow')):
        paste('star_'+k,425+134*i,999,125)
    for i,k in enumerate(('cream','pink','lilac','mint')):
        base=images['plate_'+k].resize((74,74),L)
        out.paste(base,(31+i*97,721),roundmask((74,74),21))
        paste('plate_frame',24+i*97,714)
    for i,k in enumerate(('primary','secondary')):
        paste('btn_'+k,24,977+i*86,226)
    for i,k in enumerate(('locked','open','clear')):
        paste('node_'+k,843+(i%2)*96,968+(i//2)*92,84)
    out.resize((795,870),L).save(DST/'preview_sheet.png',optimize=True)

if __name__=='__main__':
    core()
    preview()
    manifest['symbols']=['circle','triangle','square','heart','diamond','bars']
    manifest['sliceOrder']=['left','top','right','bottom']
    manifest['totalBytes']=sum(e['bytes'] for e in manifest['assets'])
    (DOC/'art_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(len(images),'assets',manifest['totalBytes'],'bytes')

