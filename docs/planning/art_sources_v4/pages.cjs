// Offline V4 page artwork. This module does not run in the game.
const fs=require('fs'),path=require('path'),{createCanvas,loadImage,GlobalFonts,Path2D}=require('@napi-rs/canvas')
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyhbd.ttc','V4Bold')
const doc=path.resolve(__dirname,'..'),root=path.resolve(doc,'../..'),pages=path.join(doc,'pages_v4'),out=path.join(root,'assets_v4')
const v3=JSON.parse(fs.readFileSync(path.join(doc,'art_manifest_v3.json'),'utf8')).assets
const levels=JSON.parse(fs.readFileSync(path.join(root,'src/levels.json'),'utf8').replace(/^\uFEFF/,'')).levels
const catalog={},imgs={},fresh=[],pageRows=[],used=new Set()
let c,canvas,watch=false,usedHere
function init(w,h,f){
 canvas=createCanvas(Math.round(w*f),Math.round(h*f));c=canvas.getContext('2d');c.scale(f,f)
 c.imageSmoothingQuality='high';c.lineJoin='round';c.lineCap='round'
}
const ink='#15417C',muted='#47729C',white='#FFFFFF'
function g(y,h,...cols){let r=c.createLinearGradient(0,y,0,y+h);cols.forEach((v,i)=>r.addColorStop(i/(cols.length-1),v));return r}
function local(x,y,fn,a=0,k=1){c.save();c.translate(x,y);c.rotate(a*Math.PI/180);c.scale(k,k);fn();c.restore()}
function paint(p,f,s,w=1){if(f){c.fillStyle=f;c.fill(p)}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke(p)}}
function rr(x,y,w,h,r,...st){let p=new Path2D();p.roundRect(x,y,w,h,r);paint(p,...st);return p}
function dot(x,y,r,...st){let p=new Path2D();p.arc(x,y,r,0,7);paint(p,...st)}
function shape(d,...st){paint(new Path2D(d),...st)}
function txt(x,y,s,n=15,col=ink,edge='',line=0,align='center'){
 c.save();c.textAlign=align;c.textBaseline='middle';c.font='bold '+n+'px V4Bold'
 s=String(s);let m=c.measureText(s);y+=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2
 if(edge){c.lineWidth=line;c.strokeStyle=edge;c.strokeText(s,x,y)}
 c.fillStyle=col;c.fillText(s,x,y);c.restore();return m.width
}
function shine(x,y,k){local(x,y,()=>shape('M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10','white'),0,k)}
async function asset(name,w,h,note,fn,slice){
 init(w,h,4);fn();let icon=createCanvas(w*2,h*2),ctx=icon.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(canvas,0,0,w*2,h*2)
 const png=icon.toBuffer('image/png')
 fs.writeFileSync(path.join(out,name+'.png'),png)
 fresh.push(catalog[name]={name,path:'assets_v4/'+name+'.png',logicalW:w,logicalH:h,anchor:[.5,.5],slice,note,bytes:png.length})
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
 init(360,640,3.2);watch=true;usedHere=new Set()
 fn()
 fs.writeFileSync(path.join(pages,'page_'+name+'.png'),canvas.toBuffer('image/png'))
 pageRows.push({name,path:'docs/planning/pages_v4/page_'+name+'.png',assets:[...usedHere]})
 watch=false
}
async function buildArt(){
 const colors={
  green:['#208838','#A9EF43','#60D736','#32B849'],
  pale:['#9ABFDF','#FFFFFF','#F8FBFF','#E4F3FF'],
  danger:['#C6484F','#FF9F82','#FF736D','#EF5761'],
  muted:['#A6BDD1','#E9F1F9','#DEE7EF','#D5DFEC']}
 for(let [k,v] of Object.entries(colors))await asset('action_'+k,120,50,'空白操作键，文字另叠',()=>{
   rr(1,4,118,45,20,v[0]);rr(1,1,118,44,20,g(1,44,...v.slice(1)),k==='pale'?'#A3CFEB':white,1.5)
   rr(17,4,86,2,1,'#FFFFFF9C')
 },[23,19,23,21])
 for(let k of ['back','close'])await asset('nav_'+k,40,40,'圆形导航按钮',()=>{
  dot(20,21,18,'#25689E');dot(20,19,18,g(0,35,'#6FD8FF','#2486EC'),white,1.8)
  shape(k==='back'?'M23 11L15 19L23 27':'M13 12L27 26M27 12L13 26',null,white,4.2)
 })
 await asset('case_icon',42,42,'工具箱入口',()=>{
  rr(12,4,18,12,4,null,'#175395',4)
  rr(2,10,38,29,6,g(10,30,'#36C9FE','#2274D2'),ink,1.5)
  rr(2,10,38,14,4,g(10,16,'#FFEA64','#FFA72C'),ink,1.6)
  for(let x of [8,27])rr(x,19,7,10,2,'#FFF7C9',ink,1.5)
  rr(6,13,30,1.7,.8,'#FFFFFF9C')
 })
 for(let active of [true,false]){
  await asset('chapter_'+(active?'on':'off'),60,39,'章节页签，无文字',()=>{
    rr(1,4,58,34,12,active?'#CD7E11':'#72A6CB');rr(1,1,58,34,12,active?g(0,30,'#FFF179','#FFBC20'):g(0,30,'#FFFFFF','#E3F3FF'),white,1.6)
  })
  await asset('sound_'+(active?'on':'off'),64,33,'音效开关，圆钮和开关文字双重区分',()=>{
   rr(1,1,62,31,16,active?'#1AA875':'#8CA5C3')
   dot(active?48:16,17,13,'#40709166');dot(active?48:16,16,13,'white')
   txt(active?19:44,16,active?'开':'关',14,'white')
  })
 }
 await asset('victory_ribbon',310,90,'空白过关缎带，在横幅中央叠加标题',()=>{
   shape('M3 31L61 27L68 80L6 88L20 58ZM307 31L249 27L242 80L304 88L290 58Z','#2365B9',white,3)
   shape('M34 63L68 80L61 38M276 63L242 80L249 38','#144786')
   shape('M34 17 Q155 -11 276 17L276 65Q155 43 34 65Z',g(0,69,'#62DBFF','#259CF3','#176AD5'),white,3)
   shape('M42 20 Q155 -6 268 20',null,'#BDEEFF',2)
 })
 await asset('tutorial_hand',52,62,'手指点击示意，指尖坐标为 (15,4)',()=>{
   shape('M10 30L10 10Q10 3 15 3Q21 3 21 10V23Q25 18 30 24Q35 21 39 27Q48 26 48 38Q48 47 41 54L20 54Q13 49 4 37Q-1 28 10 30Z',g(5,49,'#FFFFFF','#FBFDFF','#CDE7FF'),ink,2)
   rr(17,49,27,10,4,'#2599EE',ink,2)
   for(let x of [21,30,39])shape('M'+x+' 27v6',null,'#92B4DA',1.8)
 })
 await asset('tutorial_bubble',140,48,'提示气泡，尾部居中，文字独立',()=>{
   rr(1,1,138,37,14,'#153F79',white,2)
   shape('M61 36L70 46L79 36','#153F79',white,2)
   rr(61,32,18,5,2,'#153F79')
 })
 await asset('card_level',100,100,'无字通用关卡卡片',()=>{
   rr(1,4,98,95,16,'#6296C5');rr(1,1,98,95,16,g(0,95,'#FFFFFF','#F0FAFF'),white,1.5)
 },[17,17,17,20])
 await asset('count_badge',23,23,'蓝色库存角标，无文字',()=>dot(11.5,11.5,10,'#184786',white,1.5))
 await asset('advice_slot',36,36,'续命增加一格',()=>{
   dot(18,18,16,'#DDFF90','#258953',1.7)
   shape('M18 10V26M10 18H26',null,'#27904A',4)
 })
 for(let i=0;i<3;i++)await asset('party_'+i,16,30,'礼花碎片',()=>{
  const d=['M4 1L15 4L12 27L2 23Z','M2 1Q20 7 9 15Q2 21 14 25L11 29Q-6 20 6 13Q13 7 1 5Z','M1 7L15 3L7 26Z'][i]
  shape(d,['#FFD331','#FF7592','#79EBA8'][i])
 })
}


const money=360,gear=['slot','clear','melt'],tools=['加孔位','清空孔位','熔玻璃']
function bg(){img('bg_light_v3',180,320,360,640)}
function btn(y,text,kind='green',w=240,x=180,size=17){
 let name=kind==='blue'?'btn_primary':'action_'+kind
 if(kind==='blue')img(name,x,y,w,48)
 else nine(name,x-w/2,y-24,w,48)
 txt(x,y-2,text,size,kind==='pale'?ink:kind==='muted'?muted:white,kind==='green'?'#26923C':kind==='blue'?'#0F74BD':'',2.5)
}
function purse(x,y,n=money){
 rr(x-38,y-14,76,28,14,'#E2F3FF','#9DCCEA',1.3);img('coin',x-22,y,24);txt(x+10,y,n,15)
}
function stars(x,y,n,width=18){
 for(let i=0;i<3;i++)img('star_'+(i<n?'full':'empty'),x+(i-1)*(width+2),y+(i===1?-1:1),width)
}
function piece([id,tone,x,y,w,a,colors,dim=0],r=25){
 const key='comp_'+id+'_'+tone,m=catalog[key]
 let k=w/m.face[2]
 local(x,y,()=>{
  if(dim)c.filter='saturate(0.28) brightness(1.05)'
  img(key,0,0,k*m.logicalW,k*m.logicalH,0,dim?.82:.94)
  c.filter='none'
  m.sockets.forEach(([px,py],i)=>{
   let hues=['green','cyan','yellow','orange','purple','blue','gray']
   let color=dim?'gray':hues[+colors[i]]
   img('screw_'+color,(px-m.logicalW/2)*k,(py-m.logicalH/2)*k,r*1.25,undefined,0,dim?.8:1)
  })
 },a)
}
function title(){
 bg()
 img('icon_settings',323,36,38)
 for(let [x,y,k] of [[47,72,.66],[264,91,.65],[45,233,1.3],[321,349,1],[49,400,.65],[305,490,.82]])shine(x,y,k)
 img('logo',180,128,322)
 piece(['L','coral',125,317,156,6,'301'],33)
 piece(['arch','lilac',248,280,140,10,'143'],32)
 piece(['cloud','pink',148,242,222,-10,'521'],35)
 piece(['heart','mint',226,343,153,14,'052'],34)
 img('screw_yellow',308,205,38,38,18)
 img('screw_purple',47,341,35,35,-15)
 rr(53,437,254,41,21,'#FFFFFFDD','#FCFFFF',1.5)
 txt(109,457,'已通关  5 / 60',14)
 rr(178,447,1,20,.5,'#B5D6E9')
 img('star_full',203,457,21);txt(256,457,'13 / 180',14)
 nine('action_green',60,512,240,62)
 txt(180,541,'开始游戏',25,white,'#248B38',3)
}
function map(ch=0){
 bg()
 img('nav_back',28,33,38)
 txt(180,34,'选择关卡',24,ink,white,3)
 img('case_icon',292,32,28);txt(330,33,'工具箱',12)
 for(let i=0;i<5;i++){img(i===ch?'chapter_on':'chapter_off',48+i*66,89,60);txt(48+i*66,87,'第'+(i+1)+'章',14,i===ch?'#7C420E':ink)}
 const list=levels.slice(12*ch,12*(ch+1))
 txt(18,137,list[0].chapterName,20,ink,white,2.5,'left')
 txt(342,137,['入门 · 3 色 · 2 层','轻松 · 4 色 · 2–3 层','进阶 · 4 色 · 3–4 层','挑战 · 5 色 · 4–5 层','挑战 · 5 色 · 5–6 层'][ch],13,ink,'',0,'right')
 list.forEach((lv,i)=>{
  const x=68+112*(i%3),y=214+111*Math.floor(i/3),won=ch===0&&i<5,current=ch===0&&i===5
  nine('card_level',x-52,y-52,104,104)
  if(current)rr(x-52,y-52,104,101,16,null,'#F6A918',2.5)
  img(won?'node_clear':current?'node_current':'node_open',x-30,y-26,33)
  txt(x-30,y-26,lv.id,15,white,'#205184',1.7)
  txt(x+16,y-25,lv.name,12.8)
  stars(x,y+6,won?[3,3,2,3,2][i]:0,18)
  txt(x,y+32,'最佳 '+(won?[180,180,180,180,180][i]:'—'),12.5,muted)
 })
 txt(180,613,'60 关全部开放，点任意关卡开始',13)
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
function play(hard=false,mode='normal',step=0){
 bg()
 rr(-10,-42,380,234,28,'#7296B3');rr(-10,-46,380,234,28,white)
 img('icon_pause',31,28,34)
 rr(126,14,108,28,14,'#214A82')
 let level=mode==='tutorial'?1:hard?48:2
 txt(180,28,'第'+level+'关',16,white);purse(307,28)
 let tones=hard?['purple','green']:['cyan','yellow']
 if(mode==='tutorial'&&step===3)tones=['green','yellow']
 for(let i=0;i<4;i++){
  let x=54+84*i
  img('box_'+(tones[i]||'locked'),x,95,76,85.5)
  if(i>=2&&mode!=='tutorial'){dot(x+30,65,6,i===2?'#FB8121':'#2484F2',white,1.5)}
 }
 for(let i=0;i<5;i++){
  let x=52+46*i
  img('slot_empty',x,161,30)
  if(mode==='fail')img('screw_'+['orange','blue','cyan','orange','yellow'][i],x,161,30)
 }
 img('progress_box',309,165,48)
 txt(309,193,mode==='fail'?'进度 54%':mode==='tutorial'?'进度 '+[0,11,33,55][step]+'%':'进度 0%',12,ink,white,2)
 if(mode==='tutorial')demo(step)
 else (hard?high:low).forEach(p=>piece(p,hard?21:23))
 gear.forEach((k,i)=>{
  let x=65+115*i
  img('tool_'+k,x,585,90)
  img('count_badge',x-35,563,22)
  txt(x-35,563,[2,1,1][i],12,white)
 })
}


function overlay(y,h,titleText,close=true){
 rr(0,0,360,640,0,'#0B285DB3')
 nine('panel',21,y,318,h)
 if(titleText)txt(180,y+40,titleText,23)
 if(close)img('nav_close',309,y+31,32)
}
function win(){
 bg()
 rr(0,0,360,640,0,'#123664B8')
 for(let i=0;i<22;i++)local(180,182,()=>shape('M0 0L-18 -212L17 -212Z',g(-212,212,'#FFEB7800','#FFF1A653')),i*360/22)
 nine('panel',34,188,292,354)
 img('victory_ribbon',180,238,317)
 txt(180,227,'干得漂亮！',31,white,'#1351AA',4.3)
 img('star_glow',89,159,101,101,-15)
 img('star_glow',271,159,101,101,15)
 img('star_glow',180,117,137)
 for(let i=0;i<54;i++){
  let x=(i*37)%46+(i%2?306:8),y=(i*67)%405+18
  if(i%4===0){x=(i*31)%296+32;y=14+(i*23)%52}
  img('party_'+(i%3),x,y,8+(i%3),undefined,i*31)
 }
 txt(180,291,'第2关   ·   云后藏心',16,muted)
 rr(75,315,210,55,27,'#FFF1BB','#FDD467',1.5)
 img('coin',121,341,40);txt(194,341,'+66',32,'#E98A09','#FFFFFF',3)
 txt(180,392,'本关得分   180',17)
 btn(444,'下一关')
 btn(499,'重玩','pale',112,115,16);btn(499,'关卡','pale',112,245,16)
}
function fail(){
 play(true,'fail');overlay(124,394,'暂存槽满啦',false)
 ;['orange','blue','cyan','orange','yellow'].forEach((k,i)=>{
  img('slot_empty',92+44*i,222,35);img('screw_'+k,92+44*i,222,35)
 })
 txt(180,263,'加一个暂存孔，就能继续拆',15,muted)
 btn(316,'加孔位续命')
 img('advice_slot',98,313,23)
 txt(180,355,'本关首次免费',14,'#1D8355')
 btn(404,'重开本关','blue')
 btn(462,'返回关卡','pale')
}
function toolbox(alt=false){
 map()
 overlay(80,482,'工具箱')
 purse(180,165,alt?40:360)
 let costs=[60,80,120],counts=alt?[3,1,0]:[2,1,1]
 gear.forEach((k,i)=>{
  let y=241+102*i
  rr(39,y-46,282,91,16,'#E3F3FF','#C7E6F9',1)
  img('icon_'+k,70,y-5,42)
  txt(98,y-22,tools[i],16,ink,'',0,'left')
  txt(99,y+1,'持有 '+counts[i]+' / 3',12,muted,'',0,'left')
  txt(99,y+24,['本关增加 1 个孔','移除暂存的螺丝','移除任意 1 颗螺丝'][i],12.5,ink,'',0,'left')
  img('coin',247,y-22,18);txt(277,y-22,costs[i],14)
  btn(y+14,alt?(counts[i]===3?'已满':'金币不足'):'购买',alt?'muted':'green',83,269,14)
 })
 txt(180,522,'通关可获得金币',13,muted)
}
function options(pause=false,off=false){
 if(pause)play();else title()
 overlay(115,410,pause?'已暂停':'设置')
 rr(53,191,254,54,17,'#E2F4FF')
 txt(82,218,'音效',16,ink,'',0,'left');img(off?'sound_off':'sound_on',253,218,65)
 btn(281,'工具箱','pale');img('case_icon',94,278,26)
 if(pause){
  btn(339,'返回关卡','pale');btn(397,'返回标题','pale')
  btn(465,'继续游戏')
 }else{
  btn(339,'返回标题','pale');btn(397,'重置进度','danger')
  btn(465,'完成','blue')
 }
}
function reset(){
 title()
 overlay(180,278,'重置全部进度？',false)
 txt(180,269,'星级、最佳分、金币和道具',16)
 txt(180,297,'将恢复初始值，无法撤销。',16)
 btn(355,'取消','blue')
 btn(411,'确认重置','danger')
}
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
function tutorial(which){
 play(false,'tutorial',which)
 const hints=['点一下拧下螺丝','同色螺丝放同色盒','装满三颗自动清盒','拆光螺丝组件掉落']
 const pins=[[182,291],[54,79.6],[54,79.6],[243,441]]
 const [x,y]=pins[which]
 if(which===1||which===2){
  for(let j=0;j<(which===1?1:3);j++){
   let [u,v]=catalog.box_cyan.holesUV[j]
   img('screw_cyan',54+(u-.5)*76,95+(v-.5)*85.5,29)
  }
 }
 if(which===3){img('screw_green',54,79.6,29);img('screw_yellow',138,79.6,29)}
 dot(x,y,18,'#FFEF5020','#FFF',2)
 dot(x,y,21,null,'#FFBE11',2.4)
 const [tipX,tipY]=[[181,232],[108,216],[108,216],[221,245]][which]
 if(which===1||which===2)local(tipX,tipY,()=>{c.scale(1,-1);img('tutorial_bubble',0,0,151)})
 else img('tutorial_bubble',tipX,tipY,151)
 txt(tipX,tipY+(which===1||which===2?4:-5),hints[which],14,'white')
 if(which===1||which===2)img('tutorial_hand',99,87,42,50,-60)
 else img('tutorial_hand',x+13,y+39,45,54,-18)
}
async function main(){
 for(let m of v3)catalog[m.name]=m
 await Promise.all(v3.map(async m=>{imgs[m.name]=await loadImage(path.join(root,m.path))}))
 await buildArt()
 page('title',title)
 page('map',()=>map())
 for(let ch=1;ch<5;ch++)page('map_ch'+(ch+1),()=>map(ch))
 page('play_easy',()=>play())
 page('play_hard',()=>play(true))
 page('win',win)
 page('fail',fail)
 page('toolbox',()=>toolbox())
 page('toolbox_limited',()=>toolbox(true))
 page('settings',()=>options(false,true))
 page('pause',()=>options(true))
 page('reset',reset)
 for(let i=0;i<4;i++)page(i?'tutorial_'+(i+1):'tutorial',()=>tutorial(i))
 const reused=[...used].filter(n=>catalog[n].path.startsWith('assets_v3/')).sort().map(n=>catalog[n])
 const sum=items=>items.reduce((a,b)=>a+b.bytes,0)
 const manifest={version:4,design:[360,640],scale:2,designPNG:[1152,2048],sliceOrder:['left','top','right','bottom'],totalBytes:sum(fresh),reuseBytes:sum(reused),assets:fresh,reuse:reused,pages:pageRows}
 fs.writeFileSync(path.join(doc,'art_manifest_v4.json'),JSON.stringify(manifest,null,2))
 console.log(fresh.length,sum(fresh),reused.length,sum(reused),pageRows.length)
 init(800,660,1.5)
 rr(0,0,800,660,0,'#D3EBFF')
 txt(36,37,'V4   /   页面新增切图',25,ink,'',0,'left')
 fresh.forEach((m,i)=>{
   let x=104+i%4*196,y=110+Math.floor(i/4)*116
   rr(x-90,y-44,180,101,14,'#F5FBFF')
   let k=Math.min(1.25,164/m.logicalW,66/m.logicalH)
   img(m.name,x,y-5,m.logicalW*k)
   txt(x,y+40,m.name,13,muted)
 })
 fs.writeFileSync(path.join(out,'preview_sheet.png'),canvas.toBuffer('image/png'))
}
main().catch(err=>{console.error(err);process.exitCode=1})

