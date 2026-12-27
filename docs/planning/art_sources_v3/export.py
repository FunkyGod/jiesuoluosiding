"""V3 exporter. Python 3.10+ / Pillow and Node with @napi-rs/canvas 1.2.1."""
from pathlib import Path
import json, subprocess, sys, tempfile, math
from PIL import Image, ImageDraw, ImageFont, ImageOps
here=Path(__file__).resolve().parent
doc=here.parent
root=doc.parents[1]
out=root/'assets_v3'
out.mkdir(exist_ok=True)
originals=doc/'originals_v3'
L=Image.Resampling.LANCZOS
images={}
notes={
 'component':'白色包边与侧面已含，螺丝分离。face 为顶面矩形，sockets 为原画示范孔心，均相对整张左上。',
 'screw':'带金属边的圆头十字螺丝。按半径 × 2.5 绘制，gray 为遮挡态。',
 'box':'盒孔按 holesUV 相对整张定位，上、左下、右下顺序。box_locked 已印字。',
 'bg_light_v3':'背景按屏幕等比填满。',
 'slot_empty':'空槽居中叠放螺丝帽。',
 'btn_tool':'道具蓝色底板。可组合 icon_* 与动态文字。',
 'progress_box':'浅灰金属箱，不含进度文字。',
 'logo':'标题已印字。',
 'tool':'含图标、标签、右上加号的完整道具键，按整张显示。',
 'icon':'透明独立图标。暂停与设置含蓝色圆底。',
 'btn':'空白圆角按钮，文字随页面状态绘制。',
 'star':'亮星、空星和发光版。发光版自带星体并按原尺寸绘制。',
 'coin':'单枚星币，不含数量。',
 'node':'无锁关卡节点，序号与星级独立叠加。',
 'panel':'白底蓝边九宫格。',
}
def export(stage):
 rows=json.loads((stage/'index.json').read_text(encoding='utf8'))
 for e in rows:
    key=e['name']
    im=Image.open(stage/(key+'.png')).convert('RGBA')
    assert im.size==(2*e['logicalW'],2*e['logicalH'])
    kind=e.setdefault('category',key if key in notes else key.split('_')[0])
    if kind=='component' or key=='bg_light_v3':
        dst=out/(key+'.webp')
        if key=='bg_light_v3':im=im.convert('RGB')
        im.save(dst,'WEBP',quality=93,method=6,alpha_quality=100)
    else:
        dst=out/(key+'.png')
        im.save(dst,optimize=True)
    e['path']=dst.relative_to(root).as_posix()
    e['bytes']=dst.stat().st_size
    e['note']=notes[kind]
    images[key]=Image.open(dst).convert('RGBA')
    assert images[key].size==im.size
    if 'holesUV' in e:
        for u,v in e['holesUV']:
            assert images[key].getpixel((round(u*im.width),round(v*im.height)))[0]<145
    if kind=='component':
        for x,y in e['sockets']:
            assert images[key].getpixel((round(x*2),round(y*2)))[3]>220
    if key!='bg_light_v3':
        assert images[key].getchannel('A').getextrema()==(0,255)
 assert len({e['name'] for e in rows})==len(rows)
 assert sum(e['category']=='component' for e in rows)==72
 size=sum(e['bytes'] for e in rows)
 assert size<=1500000
 print(len(rows),size,sum(4*((e['bytes']+2)//3) for e in rows),flush=True)
 manifest=dict(version=3,scale=2,design=[360,640],totalBytes=size,count=len(rows),
               sliceOrder=['left','top','right','bottom'],units='logical px',assets=rows)
 (doc/'art_manifest_v3.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
 return {e['name']:e for e in rows}

def font(n):
 return ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',n)
def text(canvas,x,y,s,n,fill='#1A446B',anchor='lm'):
 ImageDraw.Draw(canvas).text((x,y),s,font=font(n),fill=fill,anchor=anchor)
def add(canvas,src,x,y,w=None,h=None):
 im=images[src] if isinstance(src,str) else src
 if w is not None: im=im.resize((round(w),round(h if h else im.height*w/im.width)),L)
 canvas.paste(im,(round(x-im.width/2),round(y-im.height/2)),im if im.mode=='RGBA' else None)
colors=['pink','coral','mint','lilac','cream','sky']
screws=['green','cyan','yellow','orange','purple','blue','gray','pink']
def preview(meta,reference):
 comp=[k for k in meta if k.startswith('comp_')]
 swatches=comp[::6]
 page=Image.new('RGB',(1610,1900),'#E5F3FF')
 text(page,48,57,'结束螺丝钉   /   V3 运行素材',39)
 text(page,1560,59,'12 种轮廓   ×   6 色    ·    2×',24,anchor='rm')
 for i,k in enumerate(swatches):
    x=108+127*i
    text(page,x,125,meta[k]['label'],20,anchor='mm')
    for j,tone in enumerate(colors):
        item=comp[i*6+j]
        im=images[item]
        add(page,ImageOps.contain(im,(127,138),L),x,213+135*j)
 ImageDraw.Draw(page).rounded_rectangle((30,977,1580,1860),32,'#C0DFEF')
 add(page,'bg_light_v3',193,1258,264)
 add(page,'logo',210,1104,259)
 add(page,'progress_box',156,1260)
 add(page,'slot_empty',266,1260,73)
 add(page,'btn_primary',196,1388,224)
 for i,k in enumerate(screws):
    add(page,'screw_'+k,414+145*i,1070,86)
 for i,k in enumerate(['green','cyan','yellow','orange','purple','blue','pink','locked']):
    add(page,'box_'+k,414+145*i,1213,128)
 for i,k in enumerate(['slot','clear','melt']):
    add(page,'tool_'+k,468+214*i,1401)
    add(page,'icon_'+k,1115+i*164,1401)
 for i,k in enumerate(['coin','star_full','star_empty','star_glow','node_clear','node_open','node_current','icon_pause','icon_settings']):
    add(page,k,131+i*166,1581)
 for i,k in enumerate(['btn_secondary','btn_tool','panel']):
    add(page,k,270+387*i,1740)
 for i,k in enumerate(['green','cyan','yellow']):
    x=1230+i*130
    add(page,'box_'+k,x,1736,110)
    for u,v in meta['box_'+k]['holesUV'][:i+1]:
        add(page,'screw_'+k,x+(u-.5)*110,1736+(v-.5)*123.75,41)
 page.resize((1288,1520),L).save(out/'preview_sheet.png',optimize=True)
 review=Image.new('RGB',(2080,1430),'#EAF6FF')
 text(review,44,57,'V3   /   糖果薄片与圆头十字螺丝',42)
 text(review,2032,57,'左侧为用户参考图，右侧为实际运行精灵组合',24,anchor='rm')
 ref=Image.open(reference).convert('RGB')
 ref=ImageOps.contain(ref,(592,1255),L)
 add(review,ref,333,748)
 skin=images['bg_light_v3'].resize((1360,1255),L)
 review.paste(skin,(672,120))
 indices=[0,2,1,5,4,0,3,2,0,1,4,3]
 for i in range(12):
    x=900+450*(i%3)
    y=246+310*(i//3)
    key=comp[i*6+indices[i]]
    e=meta[key]
    a=images[key]
    fac=min(407/a.width,262/a.height)
    add(review,a,x,y,a.width*fac)
    for j,(px,py) in enumerate(e['sockets']):
        s='screw_'+screws[(i+2*j+j//3)%6]
        add(review,s,x+(2*px-a.width/2)*fac,y+(2*py-a.height/2)*fac,min(72,65*fac))
    text(review,x,y+137,e['label'],24,anchor='mm')
 review.save(originals/'3d_style_preview.png',optimize=True)

if __name__=='__main__':
 with tempfile.TemporaryDirectory() as tmp:
    stage=Path(tmp)
    subprocess.run(['node',str(here/'render.cjs'),str(stage)],check=True)
    meta=export(stage)
    preview(meta,sys.argv[1])

