// V5 print / storefront art. Uses the original vector curves, not enlarged bitmaps.
const fs=require('fs'),path=require('path')
const {board,c,path2,paint,rr,ball,line,grad,tx,local,spark,shapes,screws}=require('../originals_v3/draw.cjs')
const {createCanvas}=require('@napi-rs/canvas')
const out=path.resolve(__dirname,'../../../release/marketing_v5')
fs.mkdirSync(out,{recursive:true})
let scene={},f
function start(w,h,q=1){
 f=q;scene={w,h}
 c.resetTransform();c.clearRect(0,0,board.width,board.height)
 c.scale(q,q);c.lineCap='round';c.lineJoin='round'
 c.save();c.clip(rr(0,0,w,h,0))
}
function finish(name){
 const {w,h}=scene
 const result=createCanvas(w,h),r=result.getContext('2d')
 r.imageSmoothingQuality='high';r.drawImage(board,0,0,w*f,h*f,0,0,w,h)
 c.restore();fs.writeFileSync(path.join(out,name+'.png'),result.toBuffer('image/png'))
}
const painters={}
function draw(name,w,h,fn,info){painters[name]={fn,w,h,...info}}

const codes=['cloud','heart','L','teardrop','rounded_rect','pill','arch','petal','tri','hex','star','flower']
const fills={pink:'#FF92D0',coral:'#FF8080',mint:'#91EFA0',lilac:'#B58BFB',cream:'#FFDD70',sky:'#75D3FF'}
function mix(hex,col,q){
 const a=parseInt(hex.slice(1),16),b=parseInt(col.slice(1),16)
 return '#'+[16,8,0].map(k=>Math.round(((a>>k)&255)*(1-q)+((b>>k)&255)*q).toString(16).padStart(2,'0')).join('')
}
function comp(i,tone){
 const [label,d,fasteners]=shapes[i],p=path2(d),[x0,y0,x1,y1]=p.computeTightBounds()
 const x=(x0+x1)/2,y=(y0+y1)/2
 const faceW=Math.round((x1-x0)/2),faceH=Math.round((y1-y0)/2)
 const w=faceW+20,h=faceH+20
 const col=fills[tone],dark=mix(col,'#22396B',.35)
 draw('comp_'+codes[i]+'_'+tone,w,h,()=>{
   c.translate(-x,-y)
   // 14 logical px thickness viewed at 22 degrees projects to 5.2 logical pixels.
   c.save();c.translate(0,10)
   c.shadowColor='#22487561';c.shadowBlur=13;c.shadowOffsetY=5
   paint(p,dark,dark,12);c.restore()
   const side=c.createLinearGradient(x0,0,x1,0)
   for(let [pos,t] of [[0,.43],[.08,.26],[.24,.12],[.56,.19],[.9,.26],[1,.43]])side.addColorStop(pos,mix(col,'#2A4164',t))
   for(let j=10;j>0;j-=2){
    c.save();c.translate(0,j)
    paint(p,j===10?dark:side,j===10?dark:side,12)
    c.restore()
   }
   paint(p,col,grad(y0,y1-y0,'#FFFFFF','#FFFFFF','#F5FAFF','#DEEDFF'),12)
   c.save();c.clip(p)
   paint(p,grad(y0,y1-y0,mix(col,'#FFFFFF',.24),col,mix(col,'#FA6584',.038),mix(col,'#395497',.11)))
   // Inset bevel casts a narrow darker line below and a white strip above.
   c.save();c.translate(0,-4);paint(p,null,'#32487629',8);c.restore()
   c.save();c.translate(0,4);paint(p,null,'#FFFFFF65',8);c.restore()
   c.save();c.translate(0,2);paint(p,null,'#FFFFFFAC',2.5);c.restore()
   paint(path2('M-249 110L54 -193H85L-218 110Z M-209 115L104 -198H112L-201 115Z M-65 185L166 -46V-10L-29 185Z'),'#FFFFFF2E')
   c.restore()
 },{
   category:'component',shape:codes[i],label,tone,anchor:[.5,.5],face:[10,10,faceW,faceH],
   sockets:fasteners.map(([a,b])=>[+(w/2+(a-x)/2).toFixed(2),+(h/2+(b-y)/2).toFixed(2)])
 })
}
for(let i=0;i<12;i++)for(let tone of Object.keys(fills))comp(i,tone)
const metals=['green','cyan','yellow','orange','purple','blue','gray','pink']
for(let [i,k] of metals.entries()){
 const [hi,mid,low]=i===7?['#FF95BE','#FF468F','#971151']:screws[i]
 draw('screw_'+k,40,40,()=>{
   c.shadowColor='#17264F57';c.shadowBlur=7;c.shadowOffsetY=5
   ball(0,2,31.3,'#445274')
   c.shadowColor='transparent'
   ball(0,1,31,grad(-30,64,'#FAFFFF','#7D92B0','#485577','#B1C4DA'))
   ball(0,-.5,29,low)
   const dome=c.createRadialGradient(-11,-14,3,0,0,30)
   for(let [p,v] of [[0,mix(hi,'#FFFFFF',.30)],[.35,hi],[.60,mid],[.86,mid],[1,mix(mid,low,.48)]])dome.addColorStop(p,v)
   ball(0,-1,28.7,dome)
   paint(path2('M-24 -10 Q-16 -28 4 -26'),null,'#FFFFFFAB',2)
   paint(path2('M-18 -17 Q-15 -21 -10 -22'),null,'#FFFFFFD6',3)
   paint(path2('M15 20 Q21 17 23 11'),null,'#FFFFFF55',1.7)
   let slot=path2('M-5 -7V-17Q-5 -20 -2 -20H2Q5 -20 5 -17V-7Q5 -5 7 -5H17Q20 -5 20 -2V2Q20 5 17 5H7Q5 5 5 7V17Q5 20 2 20H-2Q-5 20 -5 17V7Q-5 5 -7 5H-17Q-20 5 -20 2V-2Q-20 -5 -17 -5H-7Q-5 -5 -5 -7Z')
   c.translate(0,.8);paint(slot,'#FFFFFFB0','#FFFFFF73',1)
   c.translate(0,-2);paint(slot,grad(-18,35,mix(low,'#0C1641',.32),low,mix(low,'#101C3E',.22)),mix(low,'#101C3E',.4),.9)
 },{category:'screw',tone:k,visibleRatio:.8})
}

function steel(x,y,diameter,tone,a=0){
 local(x,y,a,diameter/63,()=>{painters['screw_'+tone].fn()})
}
function glossyPlate(i,tone,x,y,w,angle,sockets=[],dia=112){
 let item=painters['comp_'+codes[i]+'_'+tone]
 local(x,y,angle,w/(item.face[2]*2),()=>{
  c.save();item.fn();c.restore()
  sockets.forEach((s,j)=>{
    if(!s)return
    const [a,b]=item.sockets[j]
    steel((a-item.w/2)*2,(b-item.h/2)*2,dia*item.face[2]*2/w,s,-angle*.48)
  })
 })
}
function logo(x,y,w,a=0){
 local(x,y,a,w/615,()=>{
  tx(0,12,'结束螺丝钉',115,'#2565A7','#17427F',24)
  tx(0,-2,'结束螺丝钉',115,'#174883','white',30)
  tx(0,-2,'结束螺丝钉',115,grad(-38,72,'#FFFFFF','#FFF8CA','#FFDD32'),'#184C92',13)
 })
}
function field(cx,cy,r,top='#55BCFC',bottom='#1682E4',ray=true){
 const {w,h}=scene
 rr(0,0,w,h,0,grad(0,h,top,'#99DAFF',bottom))
 const glow=c.createRadialGradient(cx,cy,r*.02,cx,cy,r)
 for(let [k,t] of [[0,'#FAFFFF'],[.48,'#CBF3FF87'],[1,'#8CD2FF00']])glow.addColorStop(k,t)
 rr(0,0,w,h,0,glow)
 if(ray)for(let i=0;i<22;i++)local(cx,cy,360*i/22+6,1,()=>{
   paint(path2('M0 0L-129 -1600L118 -1600Z'),grad(-1600,1660,'#FFFFFF00','#FFFFFF2C','#FFFFFF40'))
 })
}
function dazzle(x,y,r){
 spark(x,y,r,'#FFFFFF')
 spark(x+r*.89,y-r*.89,r*.35,'#FFFFFFAA')
}
function cloudbank(x,y,w,fill){
 local(x,y,0,w/305,()=>paint(path2(shapes[0][1]),fill))
}
function bubbles(ps){
 for(const [x,y,r] of ps){
  ball(x,y,r,'#EBFCFF1F','#F2FFFF4F',2)
  local(x,y,-27,r/36,()=>paint(path2('M-19 -20Q-12 -30 -2 -30'),null,'#FFFFFF66',4))
 }
}
function hero(x,y,size){
 local(x,y,0,size,()=>{
   c.save();c.filter='blur(18px)'
   c.beginPath();c.ellipse(0,444,302,33,0,0,Math.PI*2)
   c.fillStyle='#135EAE42';c.fill();c.restore()
   glossyPlate(3,'sky',-193,125,436,-31,[null,'cyan',null],112)
   steel(-120,263,103,'yellow',-15)
   glossyPlate(0,'pink',-64,-161,766,-13,['purple','cyan','orange'],110)
   glossyPlate(1,'mint',164,124,523,15,['orange','purple','pink'],125)
   dazzle(-351,-213,29);dazzle(334,181,28)
 })
}
function pill(x,y,w,h,s,n){
 local(x,y,0,1,()=>{
   rr(-w/2,7-h/2,w,h,h/2,'#1763AD')
   rr(-w/2,-h/2,w,h,h/2,grad(-h/2,h,'#FFFFFF','#E0F6FF'),'#FFFFFF',6)
   rr(-w/2+6,-h/2+6,w-12,h-12,h/2-6,null,'#8FC6EB',2)
   tx(0,0,s,n,'#15498E')
 })
}
function icon(){
 start(1024,1024,2)
 field(493,627,735,'#82D4FF','#177FE9')
 bubbles([[50,338,40],[932,444,72],[179,898,96],[536,980,41]])
 logo(512,221,862)
 glossyPlate(0,'pink',310,568,476,-9)
 glossyPlate(1,'mint',760,673,365,11)
 steel(277,543,114,'cyan');steel(455,588,91,'yellow',-9)
 steel(731,639,116,'purple',6);steel(800,741,83,'pink',-7)
 dazzle(101,446,31);dazzle(858,400,32);dazzle(516,817,25)
 finish('icon_1024')
}
function cover(){
 start(1080,1920,2)
 field(522,921,1160)
 cloudbank(82,107,430,'#F6FFFF5C');cloudbank(1068,397,410,'#F2FFFF44')
 cloudbank(82,1880,730,'#DCFCFFC9');cloudbank(883,1910,1130,'#F5FFFFD3')
 bubbles([[64,575,58],[992,164,33],[834,85,70],[1074,1106,103],[210,1610,130],[714,1790,44],[888,1601,52],[0,1360,70]])
 logo(540,313,961,-4)
 dazzle(180,159,29);dazzle(932,414,40)
 hero(540,966,1.035)
 steel(872,631,129,'yellow',15);steel(84,1291,116,'purple',-18)
 dazzle(100,787,27);dazzle(896,1380,33)
 tx(540,1520,'拧下螺丝，层层拆开',71,'#194C91','#FFFFFF',14)
 pill(540,1668,856,127,'60 关 · 离线单文件 · 无广告',53)
 finish('cover_1080x1920')
}
function banner(){
 start(1920,1080)
 field(1420,524,1390,'#66C5FF','#268CEF')
 cloudbank(192,1086,780,'#EDFFFF8B');cloudbank(866,1175,1050,'#DFFFFF83')
 cloudbank(1758,47,430,'#F7FFFF49')
 bubbles([[59,203,51],[504,28,89],[1803,996,118],[771,824,33],[896,78,30],[22,655,64]])
 hero(1424,529,1.008)
 steel(1759,186,107,'yellow',19);steel(986,849,112,'purple',-13)
 dazzle(152,228,28);dazzle(878,308,39);dazzle(853,807,27);dazzle(1765,906,38)
 logo(509,432,860,-4)
 pill(514,670,810,122,'60 关自由选，离线玩，无广告',49)
 finish('banner_1920x1080')
}
const slides=[
 ['01_title','离线也能玩','单文件打开，专心解谜无广告','pink','cloud','cyan'],
 ['02_map','60 关自由选择','五个章节，想从哪关开始都行','cream','star','orange'],
 ['03_play_L1','拧开糖果色组件','拆光一片的螺丝，露出下一层','mint','heart','purple'],
 ['04_play_L60','看预告，排顺序','同色入盒，给暂存槽留点空间','sky','teardrop','yellow'],
 ['05_win','挑战三星通关','不用道具和续命，暂存不超过四颗','cream','star','cyan'],
 ['06_toolbox','通关攒金币','加孔位、清空孔位、熔玻璃','lilac','flower','yellow']
]
function frame(slide,i){
 const [id,headline,sub,tone,kind,accent]=slide
 start(1080,1920,2)
 field(538,800,1440,'#8AD9FF','#2089EA')
 bubbles([[27,378,59],[1045,327,36],[93,1210,61],[978,1500,79],[1023,923,27],[0,1809,97],[227,8,64]])
 cloudbank(114,1900,570,'#EFFAFF80');cloudbank(955,1930,690,'#FFFFFF8A')
 const stripe=c.createLinearGradient(0,0,1080,0)
 stripe.addColorStop(0,'#FFFFFF00');stripe.addColorStop(.5,'#FFFFFF55');stripe.addColorStop(1,'#FFFFFF00')
 rr(0,0,1080,175,0,stripe)
 dazzle(85,154,31);dazzle(986,82,24)
 tx(540,62,headline,80,'#145094','#FFFFFF',15)
 tx(540,137,sub,37,'#123F77')
 for(let side of [0,1]){
   local(side?1025:43,side?1392:590,side?19:-22,1,()=>{
     glossyPlate(codes.indexOf(kind),tone,0,0,250,0)
     steel(side?1:9,0,102,accent)
   })
 }
 steel(57,1514,96,'pink',14);steel(1020,447,100,'green',-15)
 dazzle(64,883,33);dazzle(1017,1153,38)
 c.save();c.shadowBlur=50;c.shadowColor='#164F96AB';c.shadowOffsetY=22
 rr(132,178,816,1724,41,'#0A407A');c.restore()
 const edge=c.createLinearGradient(130,0,950,0)
 ;[[0,'#93CEEE'],[.015,'#F6FDFF'],[.042,'#ACD6F6'],[.50,'#F5FCFF'],[.972,'#C3E7FF'],[.993,'#F5FCFF'],[1,'#83B9E2']].forEach(([x,s])=>edge.addColorStop(x,s))
 rr(131,177,818,1726,39,edge,'#1663A4',3)
 rr(139,185,802,1710,28,'#183B66','#7FAECC',2)
 rr(144,190,792,1700,14,'#0C243F')
 // The compositor inserts the untouched 780 x 1688 capture at (150,196).
 finish('store_'+id)
}
icon();cover();banner();slides.forEach(frame)

