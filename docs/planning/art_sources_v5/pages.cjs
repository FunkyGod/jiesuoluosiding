// Offline V5 page artwork. This module does not run in the game.
const fs=require('fs'),path=require('path'),{createCanvas,loadImage,GlobalFonts,Path2D}=require('@napi-rs/canvas')
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyhbd.ttc','V5Bold')
const doc=path.resolve(__dirname,'..'),root=path.resolve(doc,'../..'),pages=path.join(doc,'pages_v5'),out=path.join(root,'assets_v5')
const v3=JSON.parse(fs.readFileSync(path.join(doc,'art_manifest_v3.json'),'utf8')).assets
const levels=JSON.parse(fs.readFileSync(path.join(root,'src/levels.json'),'utf8').replace(/^\uFEFF/,'')).levels
const catalog={},imgs={},fresh=[],pageRows=[],used=new Set()
let c,canvas,watch=false,usedHere
function init(w,h,f){
 canvas=createCanvas(Math.round(w*f),Math.round(h*f));c=canvas.getContext('2d');c.scale(f,f)
 c.imageSmoothingQuality='high';c.lineJoin='round';c.lineCap='round'
}
const ink='#204E88',muted='#47729C',white='#FFFFFF'
function g(y,h,...cols){let r=c.createLinearGradient(0,y,0,y+h);cols.forEach((v,i)=>r.addColorStop(i/(cols.length-1),v));return r}
function local(x,y,fn,a=0,k=1){c.save();c.translate(x,y);c.rotate(a*Math.PI/180);c.scale(k,k);fn();c.restore()}
function paint(p,f,s,w=1){if(f){c.fillStyle=f;c.fill(p)}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke(p)}}
function rr(x,y,w,h,r,...st){let p=new Path2D();p.roundRect(x,y,w,h,r);paint(p,...st);return p}
function dot(x,y,r,...st){let p=new Path2D();p.arc(x,y,r,0,7);paint(p,...st)}
function shape(d,...st){paint(new Path2D(d),...st)}
function txt(x,y,s,n=15,col=ink,edge='',line=0,align='center'){
 c.save();c.textAlign=align;c.textBaseline='middle';c.font='bold '+n+'px V5Bold'
 s=String(s);let m=c.measureText(s);y+=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2
 if(edge){c.lineWidth=line;c.strokeStyle=edge;c.strokeText(s,x,y)}
 c.fillStyle=col;c.fillText(s,x,y);c.restore();return m.width
}
function shine(x,y,k){local(x,y,()=>shape('M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10','white'),0,k)}
async function asset(name,w,h,note,fn,slice){
 init(w,h,4);fn();let icon=createCanvas(w*2,h*2),ctx=icon.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(canvas,0,0,w*2,h*2)
 const png=icon.toBuffer('image/png')
 fs.writeFileSync(path.join(out,name+'.png'),png)
 fresh.push(catalog[name]={name,path:'assets_v5/'+name+'.png',logicalW:w,logicalH:h,anchor:[.5,.5],slice,note,bytes:png.length})
 imgs[name]=await loadImage(png)
}
function img(n,x,y,w,h,rot=0,alpha=1){
 const im=imgs[n],m=catalog[n]
 if(!im)throw Error(n)
 if(watch){used.add(n);usedHere.add(n)}
 w=w??m.logicalW;h=h??w*m.logicalH/m.logicalW
 local(x,y,()=>{c.globalAlpha*=alpha;c.drawImage(im,-w/2,-h/2,w,h)},rot)
}
function nine(n,x,y,w,h){
 if(watch){used.add(n);usedHere.add(n)}
 const m=catalog[n],[l,t,r,b]=m.slice,im=imgs[n]
 const X=[0,l,m.logicalW-r,m.logicalW],Y=[0,t,m.logicalH-b,m.logicalH],dx=[x,x+l,x+w-r,x+w],dy=[y,y+t,y+h-b,y+h]
 for(let a=0;a<3;a++)for(let i=0;i<3;i++)c.drawImage(im,X[i]*2,Y[a]*2,(X[i+1]-X[i])*2,(Y[a+1]-Y[a])*2,dx[i],dy[a],dx[i+1]-dx[i]+.08,dy[a+1]-dy[a]+.08)
}
function page(name,fn){
 init(360,640,2);watch=true;usedHere=new Set()
 fn()
 fs.writeFileSync(path.join(pages,'page_'+name+'.png'),canvas.toBuffer('image/png'))
 pageRows.push({name,path:'docs/planning/pages_v5/page_'+name+'.png',assets:[...usedHere]})
 watch=false
}


async function buildArt(){
 const panels={
 panel_light:[72,68,18,'#FAFEFF','#DCF1FF','#85C6F6'],
 panel_modal:[88,88,25,'#FFFFFF','#EFF8FF','#61A9EB'],
 panel_card:[90,84,16,'#FFFFFF','#ECF9FF','#73ADD9'],
 panel_row:[80,64,15,'#F6FCFF','#DBEDFF','#A3CBEA'],
 panel_pill:[80,34,15,'#D6EDFF','#F8FDFF','#ADD9F4'],
 map_tray:[88,88,24,'#7CBFEF','#A1DDFB','#3A89CB']}
 for(let [name,[w,h,r,a,b,d]] of Object.entries(panels)){
 await asset(name,w,h,'通用九宫格，含下缘阴影',()=>{
   rr(1,4,w-2,h-5,r,d)
   rr(1,1,w-2,h-6,r,g(1,h-6,a,b),name==='map_tray'?'#5B9FD9':d,1.4)
   rr(2.5,2.5,w-5,h-9,r-1,null,'#FFFFFFD0',2)
   if(name==='panel_modal')rr(6,6,w-12,h-16,r-4,null,'#D6EFFF',1)
 },[r+2,Math.min(r+2,Math.floor((h-5)/2)),r+2,Math.min(r+6,Math.ceil((h+2)/2))])
 }
 const colors={
 green:['#16883F','#97F44B','#65DB21','#34BB3C','#58C91C'],
 blue:['#1559B8','#6DD9FF','#26B3FC','#1688F2','#288DEF'],
 pale:['#84ADD5','#FFFFFF','#F0FBFF','#DCEFFF','#B4D5EF'],
 danger:['#C9374B','#FFA082','#FF736C','#F25961','#F3746D'],
 muted:['#98ADBF','#E6F1F8','#D4E3ED','#C8D6E5','#B3CDDF'],
 tool:['#1961AB','#8BEDFF','#4FC8FF','#26A4FB','#39A8ED']}
 for(let [k,[dark,hi,mid,lo,border]] of Object.entries(colors)){
 for(let down of (k==='muted'||k==='tool'?[false]:[false,true])){
 let r=k==='tool'?15:19
 await asset('btn_'+k+(down?'_down':''),118,52,'空按钮，文字与图标另绘',()=>{
   let delta=down?3:0
   rr(1,6,116,45,r,dark)
   rr(1,1+delta,116,45,r,g(0,46,hi,mid,lo),dark,1.4)
   rr(2.7,2.7+delta,112.6,41.4,r-1.3,null,'#FFFFFFC7',1.65)
   rr(16,5.5+delta,86,4,2,g(5,5,'#FFFFFF8C','#FFFFFF00'))
 },[r+3,r-1,r+3,r+5])
 }}
 await asset('tool_badge',25,25,'数量角标，数字动态绘制',()=>{
  dot(12.5,13.5,11,'#1A518F');dot(12.5,12.5,10.4,g(1,21,'#3B7ADD','#18427E'),white,1.6)
 })
 await asset('box_preview',80,88,'非交互预告盒底板，动态叠加预告标和颜色帽',()=>{
  rr(18,1,44,20,7,'#51BDB9','#248C9A',1.3);rr(25,6,30,7,3,'#C3EEEF')
  rr(2,16,76,71,13,'#3BA5AC')
  rr(2,12,76,70,13,g(12,70,'#99F0E0','#61D8CF'),'#349FA8',1.4)
  rr(4,14,72,66,11,null,'#CEF9EF',1.6)
  for(let x of [10,70])dot(x,22,1.8,'#3DA9A7')
  dot(40,57,17,'#51B3B5','#C0FBF0',1.5)
 })
 await asset('preview_tag',48,21,'仅显示预告两字',()=>{
   rr(1,1,46,19,9,'#19777E')
   txt(24,10,'预告',13.4,white)
 })
 for(let full of [true,false])await asset(full?'slot_full':'slot_empty',38,38,'金属槽，满槽另叠螺丝',()=>{
   dot(19,19,18,g(1,36,'#6291B8','#F6FFFF'),full?'#238AF2':'#A2BAD7',1)
   dot(19,19,15.8,g(2,34,'#F5FAFF','#C0D8E8'))
   dot(19,19,13.8,full?'#6EA5DA':g(4,26,'#7B94B2','#B0C9E2'))
 })
 for(let fill of [false,true])await asset(fill?'progress_fill':'progress_track',48,12,'进度条，短进度用裁剪',()=>{
  rr(.5,.5,47,11,5.5,fill?g(1,11,'#C4F961','#73DA2B','#46B03B'):g(0,11,'#6F9BCB','#A6C5E4'),fill?'#35AA56':'#E4FAFF',.9)
  rr(5,2,38,2,1,'#FFFFFF75')
 },[7,4,7,4])
 for(let on of [true,false])await asset(on?'switch_on':'switch_off',69,35,'左右位置和文字同时区分状态',()=>{
   rr(1,1,67,33,17,on?'#149E76':'#7592B5')
   rr(2,3,65,30,15,on?g(0,33,'#42D796','#24B880'):'#89A5C3')
   dot(on?51:18,18,13.5,'#3368969C');dot(on?51:18,16.8,13.3,'white');txt(on?20:48,17,on?'开':'关',15,'white')
 })
 const star='M0 -19C4 -19 5 -10 8 -9C12 -8 20 -8 20 -5C21 -1 14 2 13 5C12 8 16 16 12 18Q10 20 0 14C-3 13 -10 21 -13 18Q-15 16 -13 6C-12 3 -20 0 -20 -5C-20 -9 -11 -8 -8 -9C-5 -10 -4 -19 0 -19Z'
 await asset('coin_gold',50,50,'星纹金币',()=>{
  dot(25,26,23,'#D5740A')
  dot(25,24,22,g(2,44,'#FFF687','#FFB422','#FFF486'),'#F89705',1.5)
  dot(25,24,17,g(6,36,'#F19A07','#FFCD16'),'#EA8D09',1.6)
  local(25,24,()=>shape(star,'#FFF18D','#D77D00',1.8),0,.66)
  shape('M8 18Q12 8 20 7',null,'#FFFDF1',2.6)
 })
 for(let full of [true,false])await asset(full?'rank_full':'rank_empty',76,76,'星级显示，已含厚度和高光',()=>{
  local(38,38,()=>{
   c.save();c.translate(0,2);shape(star,full?'#D8770A':'#829FBA',white,2.7);c.restore()
   shape(star,full?g(-19,38,'#FFF98F','#FFD732','#FFA312'):g(-19,38,'#D4E3F3','#A6BED4'),full?'#E68600':'#95A9BD',1.1)
   shape('M-14 -4L-8 -5Q-5 -5 -2 -13',null,'#FFFFFFA6',2)
  },0,1.68)
 })
 await asset('guide_hand',48,58,'指尖在 (14,4)',()=>{
  shape('M10 29V9Q10 3 15 3Q20 3 20 10V22Q26 17 30 23Q36 20 39 27Q46 26 46 38L41 51H18L4 36Q-1 27 10 29Z',g(4,44,'#FFFFFF','#F7FBFF','#B8DAFF'),'#214C91',2.4)
  for(let x of [20,30,39])shape('M'+x+' 25v6',null,'#8AB4DB',1.6)
  rr(16,46,27,10,4,'#47C6FF','#1E508B',2);dot(37,51,2,'white')
 })
 await asset('guide_tip',178,53,'气泡尾巴向下，提示另画',()=>{
  rr(2,3,174,40,16,'#1A4B87');rr(2,1,174,39,16,g(1,39,'#2666B9','#19447E'),white,2)
  shape('M80 39L89 50L98 39','#19447E',white,2)
  rr(80,36,18,3,1,'#19447E')
 })
 await asset('decor_glow',220,220,'柔光光斑',()=>{
  let z=c.createRadialGradient(110,110,3,110,110,109)
  z.addColorStop(0,'#FFFFFFDC');z.addColorStop(.54,'#FFFFFF64');z.addColorStop(1,'#FFFFFF00')
  dot(110,110,110,z)
 })
 await asset('chapter_strip',318,42,'章节横条，字另画',()=>{
  rr(1,3,316,38,15,'#2B77BD')
  rr(1,1,316,37,15,g(1,37,'#53BEFF','#2C92EB'),'#9AE4FF',1.3)
  shape('M2 17L14 2H45L8 34Z M20 38L56 1H74L37 38Z','#FFFFFF15')
  for(let x of [12,306]){dot(x,20,4,'#AEDFFF');shape('M'+(x-2)+' 20h4',null,'#3D80BE',1.2)}
 })
 await asset('card_shine',98,25,'关卡卡片头部高光',()=>{
  shape('M2 22Q0 1 15 1H83Q96 1 96 12Q40 7 2 22',g(0,24,'#FFFFFFFC','#FFFFFF20'))
 })
 await asset('best_chip',82,21,'最佳分衬底，分数动态显示',()=>{
  rr(1,1,80,19,8,g(1,19,'#CDEAFF','#E2F1FF'))
 })
 await asset('badge_sound',30,30,'音效行图标',()=>{
  shape('M2 11H7L15 5V25L7 19H2Z','#3287D7','#2467B7',1.5)
  shape('M19 10Q24 15 19 20 M23 6Q32 15 23 24',null,'#388ADD',2.8)
 })
 await asset('resume_plus',36,36,'续命孔位小标记',()=>{
  dot(18,18,16,'#B0EF60','#266B40',1.8)
  shape('M18 10V26M10 18H26',null,white,5)
 })
}


const tones=['green','cyan','yellow','pink','purple','orange']
function back(hero=false){
 img('bg_light_v3',180,320)
 img('decor_glow',178,hero?245:310,hero?510:420,600,0,.87)
 img('decor_glow',37,130,90,90,0,.58);img('decor_glow',306,522,148,148,0,.47)
 if(hero){
  for(let i=0;i<20;i++)local(180,282,()=>shape('M0 0L-24 -307H24Z',g(-307,307,'#FFFFFF00','#FFFFFF66')),18*i+4)
  for(let [x,y,r] of [[48,93,17],[312,200,11],[50,485,30],[288,380,19],[325,532,35],[198,40,19],[19,276,10]])dot(x,y,r,'#FFFFFF1F','#FFFFFF40',1)
 }
}
function btn(x,y,w,h,s,k='green',size=17){
 nine('btn_'+k,x-w/2,y-h/2,w,h)
 const mutedBtn=k==='pale'||k==='muted'
 txt(x,y-2,s,size,mutedBtn?(k==='pale'?ink:muted):white,mutedBtn?'':k==='blue'?'#115EBA':k==='danger'?'#C23D42':'#228A3E',mutedBtn?0:2.6)
}
function purse(x,y,n=360){
 nine('panel_pill',x-42,y-16,84,34)
 img('coin_gold',x-26,y-1,27)
 txt(x+10,y-2,n,16)
}
function bar(x,y,w,q){
 nine('progress_track',x,y,w,12)
 if(q>0){
 c.save();c.clip(rr(x+.5,y+.3,Math.max(1,(w-1)*q),11,5))
 nine('progress_fill',x,y,Math.max(16,w*q),12)
 c.restore()
 }
}
function nodeStars(x,y,count){
 for(let a=0;a<3;a++)img(a<count?'rank_full':'rank_empty',x+(a-1)*23,y+(a===1?-2:0),a===1?23:20,undefined,(a-1)*9)
}
function heroPiece(id,x,y,w,angle,col){
 const m=catalog[id],k=w/m.face[2]
 local(x,y,()=>{
   c.save();c.shadowColor='#1B64915C';c.shadowBlur=16;c.shadowOffsetY=13;img(id,0,0,m.logicalW*k);c.restore()
   m.sockets.forEach(([u,v],i)=>img('screw_'+tones[col[i]],(u-m.logicalW/2)*k,(v-m.logicalH/2)*k,39))
 },angle)
}
function title(resume=false){
 back(true)
 img('icon_settings',325,36,40)
 for(let [x,y,size] of [[28,186,1.1],[291,167,.8],[71,59,.8],[327,369,1.4],[51,414,.9],[268,77,1]])shine(x,y,size)
 img('logo',180,117,324)
 c.save();c.filter='blur(4px)';rr(62,394,231,14,9,'#2863AB32');c.restore()
 heroPiece('comp_teardrop_sky',111,309,143,-29,[4,1,2])
 heroPiece('comp_cloud_pink',157,241,233,-11,[2,1,4])
 heroPiece('comp_heart_mint',236,323,158,13,[5,2,1])
 for(let [x,y,r,col] of [[58,256,6,'white'],[110,203,8,'white'],[283,334,6,'white']])shine(x,y,r/9)
 img('screw_orange',304,219,46,undefined,18)
 img('screw_purple',45,363,39,undefined,-16)
 nine('panel_light',47,423,266,51)
 img('node_clear',69,447,23);shape('M63 447L67 451L75 442',null,white,2.8)
 txt(130,446,resume?'已通关 5 / 60':'已通关 0 / 60',14)
 rr(179,432,1.4,29,.7,'#A6CAE9')
 img('rank_full',203,446,24);txt(259,446,resume?'13 / 180':'0 / 180',15)
 btn(180,527,251,62,resume?'继续第 6 关':'开始游戏','green',24)
 shine(74,506,1.05)
 txt(180,584,'选择关卡',16,ink,white,2)
 rr(146,597,68,1.2,.6,ink)
}
function map(ch=0){
 back()
 img('nav_back',29,33,39)
 txt(180,33,'选择关卡',24,ink,white,4)
 img('case_icon',284,31,28);txt(325,33,'工具箱',13)
 for(let i=0;i<5;i++){
   img(i===ch?'chapter_on':'chapter_off',48+66*i,84,60)
   txt(48+66*i,82,'第'+(i+1)+'章',14,i===ch?'#713800':ink)
 }
 let list=levels.slice(ch*12,(ch+1)*12)
 nine('map_tray',8,110,344,469)
 img('chapter_strip',180,134,330)
 txt(38,132,list[0].chapterName,19,white,'#2464B4',2,'left')
 let layers=list.map(l=>l.layers),lo=Math.min(...layers),hi=Math.max(...layers)
 txt(320,132,['入门','轻松','进阶','挑战','高手'][ch]+' · '+list[0].colors+' 色 · '+lo+(lo===hi?'':'–'+hi)+' 层',13,white,'#2769B2',1,'right')
 list.forEach((lv,i)=>{
  let x=71+109*(i%3),y=206+103*Math.floor(i/3),pass=ch===0&&i<5,sel=ch===0&&i===5
  nine('panel_card',x-52,y-49,104,99)
  img('card_shine',x,y-35)
  if(sel)rr(x-51,y-48,102,94,15,null,'#FFA707',2.5)
  img(pass?'node_clear':sel?'node_current':'node_open',x-31,y-25,32)
  txt(x-31,y-26,lv.id,15,white,'#316198',1.6)
  txt(x+15,y-25,lv.name,13.2)
  nodeStars(x,y+4,pass?[3,3,2,3,2][i]:0)
  img('best_chip',x,y+29,86)
  txt(x,y+28,'最佳 '+(pass?[500,480,450,530,500][i]:'—'),13,muted)
 })
 txt(21,597,'本章 '+(ch===0?5:0)+' / 12',13,ink,'',0,'left')
 bar(110,591,100,ch===0?5/12:0)
 txt(340,597,'60 关全部开放',14,ink,'',0,'right')
}
function hud(lv,progress=0,boxes,slots=[],occupied=[0,0]){
 back()
 nine('panel_light',-4,-27,368,224)
 img('icon_pause',30,28,36)
 rr(120,13,120,30,15,'#185090')
 rr(121,16,118,26,13,'#2467B2')
 txt(180,28,'第'+lv+'关',17,white);purse(302,29)
 boxes.forEach((k,i)=>{
  let x=54+84*i
  if(i<2){
   img('box_'+k,x,92,74)
   for(let j=0;j<occupied[i];j++){
     let [u,v]=catalog['box_'+k].holesUV[j]
     img('screw_'+k,x+(u-.5)*74,92+(v-.5)*83.25,28)
   }
  }else{
   img('box_preview',x,93,74)
   img('preview_tag',x,78,44)
   if(k)img('screw_'+k,x,105,32)
   else txt(x,105,'—',16,'#246481')
  }
 })
 for(let j=0;j<5;j++){
  let x=33+42*j
  img(slots[j]?'slot_full':'slot_empty',x,162,35)
  if(slots[j])img('screw_'+slots[j],x,162,34)
 }
 img('progress_box',235,159,32)
 txt(298,153,'进度 '+progress+'%',13)
 bar(255,166,86,progress/100)
 nine('panel_light',6,551,348,77)
 ;['slot','clear','melt'].forEach((name,i)=>{
  let x=68+i*112
  nine('btn_tool',x-53,564,106,51)
  img('icon_'+name,x-33,588,28)
  txt(x+14,588,['加孔位','清空孔位','熔玻璃'][i],i===1?14:15,white,'#1261AB',2.5)
  img('tool_badge',x+44,565,23)
  txt(x+44,564,[2,1,1][i],13,white)
 })
}
function piece([id,tone,x,y,w,a,colors,dim=0],r=24){
 const key='comp_'+id+'_'+tone,m=catalog[key],k=w/m.face[2]
 local(x,y,()=>{
  c.save()
  if(dim)c.filter='saturate(0.18) brightness(1.02)'
  else {c.shadowColor='#294C8370';c.shadowBlur=9;c.shadowOffsetY=6}
  img(key,0,0,k*m.logicalW,k*m.logicalH,0,dim?.68:.985)
  c.restore()
  m.sockets.forEach(([px,py],i)=>{
    let color=dim?'gray':['green','cyan','yellow','orange','purple','pink'][+colors[i]]
    img('screw_'+color,(px-m.logicalW/2)*k,(py-m.logicalH/2)*k,r*1.25,undefined,0,dim?.78:1)
  })
 },a)
}
function play(hard=false,fail=false){
 let n=hard?60:12
 const boxes=levels[n-1].boxes.slice(0,4).map(i=>tones[i])
 hud(n,fail?54:hard?17:0,boxes,fail?['cyan','green','orange','purple','green']:hard?['cyan','orange']:[],hard?[1,2]:[0,0])
 const data=hard?high:low
 data.forEach(row=>{
  let p=[...row]
  if(!hard)p[6]=['012','120','201'][data.indexOf(row)%3]+(p[0]==='rounded_rect'?'0':'')
  if(!hard&&p[0]==='rounded_rect')return
  if(hard&&['hex','arch'].includes(p[0]))p[7]=1
  p[3]=p[3]*.98+6
  piece(p,hard?21:23)
 })
}

const low=[
 ['pill','sky',101,358,200,-52,'321',1],['pill','lilac',246,349,212,53,'025',1],
 ['arch','lilac',196,414,174,8,'401',1],['heart','mint',69,355,105,-9,'012',1],
 ['heart','mint',162,475,125,4,'315',1],
 ['L','coral',96,282,125,90,'154',1],['L','coral',259,282,128,180,'231'],
 ['L','coral',97,453,133,0,'234'],['L','coral',259,452,132,-90,'130',1],
 ['rounded_rect','coral',178,349,94,90,'4123'],
 ['cloud','pink',112,252,145,0,'215'],['cloud','pink',251,331,143,0,'301'],
 ['cloud','pink',109,376,143,0,'315'],['cloud','pink',257,444,141,0,'251']]
const high=[
 ['pill','sky',128,372,248,-46,'012',1], ['flower','cream',257,311,151,13,'4105',1],
 ['tri','coral',154,291,173,-15,'135',1],['hex','lilac',191,438,149,-6,'1240',1],
 ['heart','mint',279,367,112,12,'130',1],['pill','cream',74,390,162,70,'143',1],
 ['rounded_rect','lilac',76,272,113,-13,'1452',1],['L','coral',252,453,137,-90,'430',1],
 ['L','coral',99,286,137,90,'045',1],['petal','mint',165,260,106,0,'1450',1],
 ['flower','mint',261,277,133,-12,'3401',1],['teardrop','sky',81,458,111,21,'310',1],
 ['L','coral',269,287,120,180,'143'],['L','coral',86,465,118,0,'015'],
 ['arch','lilac',169,365,133,0,'120'],['hex','lilac',275,422,110,0,'4125'],
 ['heart','mint',168,467,114,0,'103'],['heart','mint',75,331,102,0,'123'],
 ['cloud','pink',99,246,143,0,'401'],['pill','cream',201,281,128,-22,'305'],
 ['cloud','pink',267,340,139,0,'153'],['cloud','pink',99,387,135,0,'021'],
 ['pill','mint',207,406,136,-18,'402'],['cloud','pink',265,472,135,0,'314']]
function demo(step){
 // 3 pieces, 3 colors, 9 screws. Only the top cloud moves after its final screw.
 const parts=[
 ['comp_L_coral',121,389,207,[2,1,0]],
 ['comp_heart_mint',243,411,166,[2,1,0]],
 ['comp_cloud_pink',181,304,236,[2,1,0]]]
 for(let [i,[item,x,y,w,colors]] of parts.entries()){
  const e=catalog[item],k=w/e.face[2]
  if(step===3&&i===2) {x=130;y=397}
  local(x,y,()=>{
   img(item,0,0,k*e.logicalW,k*e.logicalH,0,step===3&&i===2?.71:.94)
   e.sockets.forEach(([a,b],j)=>{
    const gone=colors[j]===1&&(step>=2||i===2&&step===1)||step===3&&i===2
    const xx=(a-e.logicalW/2)*k,yy=(b-e.logicalH/2)*k
    if(gone){dot(xx,yy,10,'#4982AACC','white',3);dot(xx,yy,6,'#94CFEA')}
    else img('screw_'+['green','cyan','yellow'][colors[j]],xx,yy,36)
   })
  },step===3&&i===2?26:0)
 }
}


function dark(){rr(0,0,360,640,0,'#092551BA')}
function modal(y,h,s,icon,close=true){
 dark()
 c.save();c.shadowColor='#0C285A70';c.shadowBlur=20;c.shadowOffsetY=12
 rr(27,y+5,306,h-9,26,'#DAF3FF')
 c.restore()
 nine('panel_modal',21,y,318,h)
 img('decor_glow',180,y+24,240,100)
 if(icon)img(icon,180,y-6,54)
 txt(180,y+42,s,23,ink,white,3)
 if(close)img('nav_close',308,y+30,35)
}
function win(){
 back();dark()
 for(let i=0;i<20;i++)local(180,151,()=>shape('M0 0L-18 -244L20 -244Z',g(-244,244,'#E0F5FF00','#FFFFFF42')),18*i)
 img('decor_glow',180,160,355,283,0,.76)
 nine('panel_modal',31,198,298,360)
 for(let i=0;i<34;i++){
  const x=i%2?324+(i*13)%34:4+(i*9)%31
  img('party_'+i%3,x,43+(i*83)%397,8+(i%4),undefined,i*31)
 }
 for(let [x,y,w,r] of [[96,144,67,-13],[264,144,67,13],[180,110,94,0]]){
  img('rank_full',x,y,w,w,r)
  shine(x-w*.23,y-w*.14,.73)
 }
 shine(53,91,1);shine(277,64,1.4);shine(225,155,.7)
 img('victory_ribbon',180,228,319)
 txt(180,219,'干得漂亮！',29,white,'#145FA6',4)
 txt(180,274,'第1关  ·  '+levels[0].name,16)
 rr(79,296,202,54,27,g(296,54,'#FFF9E0','#FFE999'),'#FFCD44',1.6)
 img('coin_gold',126,322,39);txt(198,322,'+92',33,'#E98300',white,3)
 txt(180,377,'本关得分  500',20)
 rr(74,396,212,27,14,'#DAF7E3')
 txt(180,409,'三星达成  ·  暂存峰值 3',14,'#197958')
 btn(180,458,247,54,'下一关','green',21)
 btn(116,518,117,48,'重玩','pale',16);btn(244,518,117,48,'关卡','pale',16)
}
function fail(){
 play(true,true);modal(129,408,'暂存槽满啦','progress_box',false)
 txt(180,210,'加一个暂存孔，就能继续拆',15,muted)
 ;['cyan','green','orange','purple','green'].forEach((k,i)=>{
  let x=90+i*45
  img('slot_full',x,261,39);img('screw_'+k,x,261,37)
 })
 btn(180,331,248,55,'加孔位续命','green',19);img('resume_plus',91,328,28)
 txt(180,374,'本关首次免费',14,'#17815C')
 btn(180,420,248,49,'重开本关','blue')
 btn(180,477,248,48,'返回关卡','pale')
 txt(180,514,'也可以去关卡页选一关试试',12,muted)
}
function toolsPage(limited=false){
 map()
 modal(79,492,'工具箱','case_icon')
 purse(180,165,limited?40:360)
 ;['slot','clear','melt'].forEach((k,i)=>{
  let y=247+i*106,count=limited?[3,0,1][i]:[2,1,1][i]
  nine('panel_row',38,y-49,284,98)
  img('icon_'+k,68,y-11,42)
  txt(96,y-22,['加孔位','清空孔位','熔玻璃'][i],17,ink,'',0,'left')
  txt(96,y+3,'持有 '+count+' / 3',13,muted,'',0,'left')
  txt(51,y+26,['本关增加 1 个暂存孔','移除暂存的全部螺丝','移除任意 1 颗螺丝'][i],13,muted,'',0,'left')
  img('coin_gold',244,y-24,21)
  txt(277,y-24,[60,80,120][i],15)
  btn(262,y+13,92,46,limited?(i===0?'已满':'金币不足'):'购买',limited?'muted':'green',15)
 })
 txt(180,533,'通关可获得金币，每种道具最多持有 3 个',12.5,muted)
}
function options(pause=false){
 if(pause)play();else title()
 modal(108,424,pause?'已暂停':'设置',pause?'icon_pause':'icon_settings')
 nine('panel_row',46,179,268,61)
 img('badge_sound',77,208,27);txt(118,208,'音效',16)
 img(pause?'switch_on':'switch_off',261,208,68)
 btn(180,273,262,47,'工具箱','pale')
 img('case_icon',88,270,26)
 if(pause){
  btn(180,328,262,47,'返回关卡','pale')
  btn(180,383,262,47,'返回标题','pale')
  btn(180,462,250,52,'继续游戏','green',19)
 }else{
  btn(180,328,262,47,'返回标题','pale')
  btn(180,383,262,47,'重置进度','danger')
  btn(180,462,250,52,'完成','blue',19)
  txt(180,504,'重置后将清除所有本地进度',12,muted)
 }
}
function confirmReset(){
 title();modal(174,292,'确认重置进度？','icon_settings',false)
 txt(180,264,'星级、最佳分、金币和道具',16)
 txt(180,294,'将恢复初始值，无法撤销。',16)
 btn(180,361,240,51,'取消','blue')
 btn(180,420,240,48,'确认重置','danger')
}
function tutorial(step){
 hud(1,[0,6,17,28][step],step===3?['green','yellow','cyan','yellow']:['cyan','yellow','green','yellow'],[],[[0,0],[1,0],[3,0],[1,1]][step])
 demo(step)
 nine('panel_pill',280,204,65,34);txt(312,219,'跳过',14)
 const hints=['点一下，拧下螺丝','同色螺丝放同色盒','装满三颗自动清盒','拆光螺丝组件掉落']
 let [x,y]=[[182,291],[54,77],[54,77],[243,441]][step]
 let atBox=step===1||step===2
 let [u,v]=atBox?[110,216]:step===0?[182,226]:[243,375]
 dot(x,y,20,'#FFE91335','#FFF',3)
 dot(x,y,22,null,'#F5A217',2)
 if(atBox)local(u,v,()=>{c.scale(1,-1);img('guide_tip',0,0,159)})
 else img('guide_tip',u,v,159)
 txt(u,v+(atBox?4:-4),hints[step],14,'white')
 if(atBox)img('guide_hand',100,79,44,53,-58)
 else img('guide_hand',x+13,y+40,48,58,-20)
}
async function main(){
 const v4=JSON.parse(fs.readFileSync(path.join(doc,'art_manifest_v4.json'),'utf8')).assets
 const all=[...v3,...v4]
 for(let m of all)catalog[m.name]=m
 await Promise.all(all.map(async m=>{imgs[m.name]=await loadImage(path.join(root,m.path))}))
 await buildArt()
 page('title',title)
 page('map',()=>map())
 page('play_easy',()=>play())
 page('play_hard',()=>play(true))
 page('win',win)
 page('fail',fail)
 page('toolbox',()=>toolsPage())
 page('settings',()=>options())
 page('pause',()=>options(true))
 page('tutorial',()=>tutorial(0))
 for(let ch=1;ch<5;ch++)page('map_ch'+(ch+1),()=>map(ch))
 page('toolbox_limited',()=>toolsPage(true))
 page('reset',confirmReset)
 page('title_continue',()=>title(true))
 for(let i=1;i<4;i++)page('tutorial_'+(i+1),()=>tutorial(i))
 const reuse=Array.from(used).filter(n=>!catalog[n].path.startsWith('assets_v5/')).sort().map(n=>catalog[n])
 const sum=items=>items.reduce((a,b)=>a+b.bytes,0)
 const manifest={version:5,design:[360,640],scale:2,designPNG:[720,1280],sliceOrder:['left','top','right','bottom'],totalBytes:sum(fresh),reuseBytes:sum(reuse),assets:fresh,reuse,pages:pageRows}
 fs.writeFileSync(path.join(doc,'art_manifest_v5.json'),JSON.stringify(manifest,null,2))
 console.log(fresh.length,sum(fresh),reuse.length,sum(reuse),pageRows.length)
 let H=78+Math.ceil(fresh.length/5)*112
 init(940,H,1.3);rr(0,0,940,H,0,'#D6ECFF')
 txt(26,36,'V5   /   界面切图',24,ink,'',0,'left')
 txt(910,36,'360 × 640     ·     2× PNG',15,muted,'',0,'right')
 fresh.forEach((m,i)=>{
  let x=98+(i%5)*186,y=110+Math.floor(i/5)*112
  rr(x-86,y-40,172,103,14,'#F5FCFF')
  let k=Math.min(1.6,154/m.logicalW,60/m.logicalH)
  img(m.name,x,y-3,m.logicalW*k)
  txt(x,y+43,m.name,13)
 })
 fs.writeFileSync(path.join(out,'preview_sheet.png'),canvas.toBuffer('image/png'))
}
main().catch(e=>{console.error(e);process.exitCode=1})
