// Offline sheet generator. 1 canvas unit = 1 output pixel at 2x design scale.
const fs=require('node:fs'),path=require('node:path')
const {board,c,path2,paint,rr,ball,line,grad,tx,local,spark,bg,box,paperBox,tool,shapes,screws,cap}=require('../originals_v3/draw.cjs')
const {createCanvas}=require('@napi-rs/canvas')
const dst=process.argv[2], rows=[]
function draw(name,w,h,fn,info={}){
 c.resetTransform();c.clearRect(0,0,board.width,board.height);c.save()
 c.scale(3,3);c.translate(w,h);c.lineJoin='round';c.lineCap='round'
 fn()
 c.restore()
 const canvas=createCanvas(w*2,h*2),g=canvas.getContext('2d')
 g.imageSmoothingQuality='high'
 g.drawImage(board,0,0,w*6,h*6,0,0,w*2,h*2)
 fs.writeFileSync(path.join(dst,name+'.png'),canvas.toBuffer("image/png"))
 rows.push({name,logicalW:w,logicalH:h,anchor:[.5,.5],...info})
}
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
const boxColors={green:['#86DA29','#458715'],cyan:['#2FC9E8','#13556A'],yellow:['#FFD521','#AE700E'],pink:['#FF65A9','#B41B63'],purple:['#B26BFF','#6926A6'],orange:['#FF902C','#BA4818'],blue:['#428BFF','#1D4CBA']}
for(let [k,clr] of Object.entries({...boxColors,locked:null})){
 draw('box_'+k,80,90,()=>{
  c.scale(1.046,.896);c.translate(0,-184)
  box(0,clr?0:2,clr)
 },{
  category:'box',tone:k,...(clr?{holesUV:[[.5,.32],[.28,.692],[.72,.692]],capDrawSize:30}:{labelBaked:true})
 })
}
draw('bg_light_v3',360,640,()=>{c.translate(-360,-640);bg()},{anchor:[0,0]})
draw('progress_box',52,40,()=>{c.scale(.80,.8);paperBox()})
draw('slot_empty',42,42,()=>{
 ball(0,1,40,'#738DAA')
 ball(0,0,39,grad(-37,78,'#FFFFFF','#CED6E4','#FCFFFF'))
 ball(0,0,33,grad(-30,62,'#687889','#C6D1DB'))
 ball(0,2,30,grad(-29,62,'#96A1AE','#C1CAD3'))
})
draw('btn_tool',108,54,()=>{c.scale(1.4,.94);c.translate(0,-1193);tool(0,0,'base')},{slice:[16,16,16,16]})
for(let [i,k] of ['slot','clear','melt'].entries()){
 draw('tool_'+k,90,68,()=>{c.translate(-5,-1187);tool(0,i)},{labelBaked:true})
 draw('icon_'+k,44,44,()=>{c.translate(0,-1176);tool(0,i,'icon')})
}
draw('logo',310,86,()=>{
 c.translate(-360,-218)
 tx(360,226,'结束螺丝钉',115,'#2964A3','#1A4477',20)
 tx(360,212,'结束螺丝钉',115,'#1A4477','white',28)
 tx(360,212,'结束螺丝钉',115,grad(176,71,'#FFFFFF','#FFF7AE','#FFDA33'),'#194C8D',14)
},{labelBaked:true})
for(let k of ['primary','secondary']){
 let primary=k==='primary'
 draw('btn_'+k,196,60,()=>{
  rr(-192,-49,384,105,51,primary?'#1363A0':'#288E88')
  rr(-192,-55,384,104,51,primary?grad(-55,105,'#6EE9FF','#2EBBFF','#2E9FF2'):grad(-55,104,'#93F8DE','#53DCBC','#2EBFA2'),'white',4)
  line([[-139,-45],[139,-45]],'#FFFFFF6A',4)
 },{slice:[30,21,30,21]})
}
for(let k of ['node_open','node_current','node_clear','icon_pause','icon_settings']){
 let b=k.startsWith('node'),a=k==='node_current',g=k==='node_clear'
 draw(k,b?60:44,b?60:44,()=>{
   c.scale(b?1.36:1,b?1.36:1)
   ball(0,2,40,a?'#BF7408':g?'#288E79':'#1F4D94')
   ball(0,-2,38,a?grad(-38,77,'#FFEE86','#FFBA12'):g?grad(-38,77,'#90FBCD','#33C0A0'):grad(-38,76,'#76D4FF','#3178DA'),'white',3)
   paint(path2('M-26 -16Q-17 -33 0 -33'),null,'#FFFFFF88',3)
   if(k==='icon_pause')for(let x of [-16,6])rr(x,-21,11,37,5,'white','#245898',2)
   if(k==='icon_settings'){
    for(let i=0;i<8;i++)local(0,-1,45*i,1,()=>rr(-5,-24,10,14,2,'white'))
    ball(0,-1,19,'white');ball(0,-1,9,'#438DE3')
   }
 })
}
draw('panel',84,84,()=>{
 rr(-81,-78,162,160,26,'#588BBC')
 rr(-81,-81,162,158,26,grad(-81,158,'#FFFFFF','#F5FCFF'),'#9DDAFA',4)
},{slice:[17,17,17,17]})
const star=path2(shapes[10][1])
for(let k of ['full','empty','glow']){
 let glow=k==='glow',gray=k==='empty'
 draw('star_'+k,glow?104:80,glow?104:80,()=>{
  if(glow){
   const g=c.createRadialGradient(0,0,22,0,0,101)
   g.addColorStop(0,'#FFFF97');g.addColorStop(1,'#FFF46A00');ball(0,0,101,g)
  }
  c.scale(.51,.51)
  paint(star,gray?'#798797':'#E19615','white',15)
  c.translate(0,-6)
  paint(star,gray?grad(-90,200,'#EBF3FA','#ADBCC5'):grad(-104,205,'#FFF790','#FFD517','#FFAD0A'),gray?'#8797AA':'#D68715',5)
  paint(path2('M-103 -22L-54 -31'),null,'#FFFFFFBC',10)
 })
}
draw('coin',48,48,()=>{
 ball(0,1,45,'#D0780C');ball(0,-2,42,grad(-43,82,'#FFEB45','#FFA60E'),'#FFEB6B',3);ball(0,-2,34,'#F8AB16','#E38412',2)
 local(0,-2,0,.20,()=>paint(star,'#FFF286','#DA870F',10))
})
fs.writeFileSync(path.join(dst,'index.json'),JSON.stringify(rows))

