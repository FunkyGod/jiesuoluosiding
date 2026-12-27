/* Offline art board only. Run with Node and @napi-rs/canvas. */
const fs=require("fs"), path=require("path"), {createCanvas,Path2D,GlobalFonts}=require("@napi-rs/canvas")
GlobalFonts.registerFromPath("C:/Windows/Fonts/msyhbd.ttc","ArtBold")
const board=createCanvas(2160,3840),c=board.getContext('2d')
c.scale(3,3); c.lineJoin='round'; c.lineCap='round'
function path2(str){return new Path2D(str)}
function paint(p,f,s,w=1){if(f){c.fillStyle=f;c.fill(p)} if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke(p)}}
function rr(x,y,w,h,r,...style){let p=new Path2D();p.roundRect(x,y,w,h,r);paint(p,...style);return p}
function ball(x,y,r,...style){let p=new Path2D();p.arc(x,y,r,0,Math.PI*2);paint(p,...style)}
function line(points,...style){let p=new Path2D();points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));paint(p,null,...style)}
function grad(y,h,...stops){let g=c.createLinearGradient(0,y,0,y+h);stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));return g}
function tx(x,y,s,n,f='#FFF',edge=null,lw=3){
 c.save();c.textAlign='center';c.textBaseline='middle';c.font='bold '+n+'px ArtBold'
 let m=c.measureText(s);y+=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2
 if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.strokeText(s,x,y)}
 c.fillStyle=f;c.fillText(s,x,y);c.restore()
}
function local(x,y,a,k,fn){c.save();c.translate(x,y);c.rotate(a*Math.PI/180);c.scale(k,k);fn();c.restore()}
function spark(x,y,r,col){local(x,y,0,r/10,()=>paint(path2("M0 -10 Q1 -1 10 0 Q1 1 0 10 Q-1 1 -10 0 Q-1 -1 0 -10"),col))}
function bg(){
  rr(0,0,720,1280,0,grad(0,1280,'#98CDF2','#ACD6F6','#C5E0F7','#9CCEF1'))
  paint(path2("M0 492L544 352L258 816Z M380 750L637 344L688 364Z M0 1134L431 771L330 985Z"),'#FFFFFF1D')
  local(37,447,42,1,()=>paint(path2('M-14 -22L-8 -2H8L14 -22Q36 -4 10 15V65A10 10 0 0 1 -10 65V15Q-36 -4 -14 -22'),'#347DC116'))
  for(let [x,y,r] of [[563,1109,11],[681,514,9],[112,414,7],[76,1103,13]])spark(x,y,r,'#FFFFFF8F')
}
function box(x,k,pigment){
 local(x,88,0,1,()=>{
  if(k>1){
    rr(-73,25,146,169,24,'#4CBFA8','#458C85',2)
    rr(-73,21,146,160,23,grad(21,180,'#78EBD7','#6FDFCE'),'#509E90',2)
    rr(-47,0,94,42,18,'#74E7D6','#509E90',2)
    rr(-31,14,62,9,4,'#317C73')
    rr(-49,24,98,22,1,'#75E8D6');line([[-46,23],[-47,21],[-41,10]],'#ABF7E2',2)
    tx(0,68,"解锁",36,'white','#397C76',4);tx(0,111,"盒子",36,'white','#397C76',4)
    rr(-26,138,35,26,5,'white','#448C86',2)
    paint(path2("M10 145L23 138Q27 136 27 141V161Q27 165 23 163L10 157Z"),'white','#448C86',2)
    paint(path2("M-13 145L-3 151L-13 157Z"),'#58CBB8','#448C86',1)
  }else{
    let [tone,dark]=Array.isArray(pigment)&&typeof pigment[0]==='string'?pigment:(k?['#FFD521','#AE700E']:['#2FC9E8','#13556A'])
    rr(-41,0,82,47,4,'#676767');rr(-26,17,52,28,0,'white')
    rr(-27,-2,54,20,2,tone);rr(-27,15,54,5,1,dark)
    const asset=typeof pigment?.[0]==='string'
    rr(-72,41,144,153,16,dark)
    rr(-72,29,144,asset?140:124,16,tone)
    rr(-64,39,128,asset?120:104,11,'#F3F4F6')
    rr(-64,39,128,16,9,grad(39,16,'#9A9A9A41','#9A9A9A00'))
    for(let [x,y] of asset?[[0,60],[-33.65,134.57],[33.65,134.57]]:[[0,72],[-28,117],[28,117]]){
      ball(x,y-2,17,'#B2B2B2');ball(x,y,16,grad(y-16,34,'#5C5B5E','#77767A'))
    }
  }
 })
}
function hud(level){
 rr(-2,-46,724,416,36,'#819DB1');rr(-2,-56,724,416,34,'#FFFFFF')
 ball(56,51,29,'#225792','#1A4269',2);ball(56,48,26,grad(22,52,'#60B6FB','#3276D5'))
 for(let x of [45,60])rr(x,34,8,29,4,'white','#23568E',1.5)
 rr(261,31,198,39,22,'#254576');tx(360,50,'第'+level+'关',23)
 ;[100,273,446,619].forEach(box)
 for(let i=0;i<5;i++){let x=156+i*69;ball(x,321,19,'#EFEFEF','#CBCCCD',1.6);ball(x,321,17.4,grad(304,34,'#999A9B','#BBBCBD'))}
 local(635,367,0,1,()=>{
  for(let i=0;i<14;i++)local(0,0,i*360/14,1,()=>paint(path2('M0 0L-9 -71L9 -71Z'),'#FFFFFF44'))
  paperBox()
  tx(0,59,'进度0%',21,'#182F46')
 })
}
function paperBox(){
  paint(path2('M-46 -18 L13 -31 L51 -16 V26L-6 38L-46 20Z'),grad(-21,52,'#CFD3DB','#878D98'),'#737984',2)
  paint(path2('M-46 -18 L10 -30 L51 -16L-6 -2Z'),'#777E89','#747A84',2)
  paint(path2('M-45 -18L-6 -2V38L-45 20Z'),grad(-16,55,'#D3D9E0','#ADB5C3'),'#7B8593',2)
  paint(path2('M-45 -18L-6 -2L-17 13L-61 -2Z M-6 -2L51 -16L63 -2L4 14Z'),grad(-17,30,'#FFFFFF','#D5DBE4'),'#87909B',2)
  line([[-6,1],[-6,36]],'#DCE2EA',2)
}
function tool(x,i,mode="full"){
 local(x,1142,0,1,()=>{
  if(mode!=="icon"){
  rr(-72,7,144,97,15,'#217CBA','#276991',2)
  rr(-72,0,144,97,15,grad(0,97,'#72E0FF','#36C3FC','#39B8F8'),'#FBFFFF',3)
  rr(-74,-2,148,101,17,null,'#22689B',2)
  }
  if(mode==="base")return
  if(!i){ball(0,37,30,'white','#246497',2);ball(0,37,26,'#78859D');ball(0,38,21,'#293B59');tx(0,36,'+1',23,'#8EFA46')}
  else if(i===1)local(0,34,-33,1,()=>{
    paint(path2("M-7 -28Q-7 -34 0 -34Q7 -34 7 -28V-12H17Q21 -12 21 -7V0H-21V-7Q-21 -12 -17 -12H-7Z M-20 0L-29 25Q0 33 29 25L20 0Z"),'#FFF','#FFF',8)
    paint(path2("M-7 -28Q-7 -34 0 -34Q7 -34 7 -28V-12H17Q21 -12 21 -7V0H-21V-7Q-21 -12 -17 -12H-7Z"),'#FF6A12','#A54114',2)
    paint(path2("M-20 0L-29 25Q0 33 29 25L20 0Z"),grad(0,28,'#F7A529','#FFF047'),'#A56527',2)
    for(let n of [-2,-1,0,1,2])line([[6*n,15],[8*n,27]],'#E89920',2)
  })
  else local(0,34,0,1,()=>{
    let p=path2("M-10 -25H10V-13L26 17Q32 30 17 30H-17Q-32 30 -26 17L-10 -13Z")
    paint(p,'#ABDEED','#FFF',8);paint(p,null,'#264969',2)
    paint(path2('M-16 4Q-7 9 0 4T16 4L24 20Q26 27 18 27H-18Q-27 27 -24 20Z'),'#55CE30','#216743',2)
    rr(-14,-30,28,8,3,'#DBFFFF','#2F5777',2);ball(-7,17,4,'#B0FA60');ball(6,11,3,'#B0FA60')
  })
  if(mode==="icon")return
  tx(0,83,['加孔位','清空孔位','熔玻璃'][i],24,'white','#194269',4)
  ball(65,5,19,'#9FEA33','#517F26',2);for(let [col,w] of [['#588D28',9],['white',5]]){line([[56,5],[74,5]],col,w);line([[65,-4],[65,14]],col,w)}
 })
}
function save(name){
 const dest=createCanvas(1152,2048),d=dest.getContext('2d')
 d.imageSmoothingQuality='high';d.drawImage(board,0,0,1152,2048)
 fs.writeFileSync(path.join(__dirname,'original_v3_'+name+'.png'),dest.toBuffer('image/png'))
}


const candy=['#FD91D1','#F97878','#9EED98','#AD81ED','#FFDC6D','#69C6F7','#64E8CB']
const screws=[
 ['#DFFF36','#AEF400','#27580E'],['#77F4FF','#07D7FA','#035576'],
 ['#FFFA67','#FFCB0F','#975604'],['#FFA144','#F7690E','#8E2410'],
 ['#D886FF','#AB4AFA','#561395'],['#6DAFFF','#287BFE','#081F91'],
 ['#D2D4D6','#A7AAA9','#454647']]
function cap(x,y,r,i){
 const [hi,mid,low]=screws[i]
 local(x,y,0,r/24,()=>{
  ball(0,1,24,low+'B5');ball(0,0,23,grad(-24,42,hi,mid,mid),low+'72',1)
  paint(path2('M-18 -8 Q-12 -21 3 -20'),null,'#FFFFFF83',2.5)
  rr(-16,-4.5,32,9,2.6,low);rr(-4.5,-16,9,32,2.6,low)
 })
}
const shapes=[
 // contours have local origin at center. Fasteners are per-piece local coordinates.
 ["云朵","M-106 59C-176 59 -160 -27 -102 -32Q-82 -32 -68 -51C-45 -79 0 -83 23 -52Q32 -43 45 -48C81 -61 104 -38 109 -16C165 -8 160 59 115 59Z",[[-111,25],[0,-24],[110,25]]],
 ["心形","M-1 106Q-13 106 -98 23C-190 -71 -65 -155 0 -77C70 -155 186 -61 99 23Q11 106 -1 106Z",[[-70,-40],[70,-40],[0,45]]],
 ["L 形","M-135 -70A65 65 0 0 1 -5 -70V2H68A66 66 0 0 1 68 134H-70Q-135 134 -135 69Z",[[-71,-73],[-71,69],[71,69]]],
 ["水滴","M-16 -110Q0 -130 16 -110C47 -65 103 -19 103 30C103 160 -103 160 -103 30C-103 -19 -47 -65 -16 -110Z",[[0,-54],[-51,44],[51,44]]],
 ["圆角矩形","M-102 -88H102Q140 -88 140 -50V50Q140 88 102 88H-102Q-140 88 -140 50V-50Q-140 -88 -102 -88Z",[[-91,-40],[91,-40],[-91,40],[91,40]]],
 ["药丸","M-95 -56H95A56 56 0 0 1 95 56H-95A56 56 0 0 1 -95 -56Z",[[-97,0],[0,0],[97,0]]],
 ["拱形","M-135 68V15A135 135 0 0 1 135 15V68A43 43 0 0 1 49 68V15A49 49 0 0 0 -49 15V68A43 43 0 0 1 -135 68Z",[[-92,65],[0,-77],[92,65]]],
 ["花瓣","M0 -74C60 -184 184 -60 74 0C184 60 60 184 0 74C-60 184 -184 60 -74 0C-184 -60 -60 -184 0 -74Z",[[-57,-57],[57,-57],[-57,57],[57,57]]],
 ["圆角三角","M-31 -92Q0 -143 31 -92L129 54Q163 109 95 109H-95Q-163 109 -129 54Z",[[0,-53],[-80,60],[80,60]]],
 ["六边形","M-47 -110H47Q61 -110 70 -96L125 -14Q135 0 125 14L70 96Q61 110 47 110H-47Q-61 110 -70 96L-125 14Q-135 0 -125 -14L-70 -96Q-61 -110 -47 -110Z",[[0,-65],[74,0],[-74,0],[0,65]]],
 ["星形","M-21 -120Q0 -158 21 -120L51 -61L119 -49Q160 -41 127 -7L78 40L89 102Q95 144 56 125L0 95L-56 125Q-95 144 -89 102L-78 40L-127 -7Q-160 -41 -119 -49L-51 -61Z",[[0,-67],[-56,55],[56,55]]],
 ["花朵","M-43 -85C-37 -148 37 -148 43 -85C106 -123 150 -43 103 0C150 43 106 123 43 85C37 148 -37 148 -43 85C-106 123 -150 43 -103 0C-150 -43 -106 -123 -43 -85Z",[[0,-69],[-69,0],[69,0],[0,69]]]
]
const tints=[0,2,1,5,4,0,3,6,0,1,4,3]
function plate(kind,x,y,k,a,colors,shade=0,tone=tints[kind],radius=23,stroke=8){
 let [,d,pts]=shapes[kind],p=path2(d)
 local(x,y,a,k,()=>{
   c.shadowColor='#294A6F47';c.shadowBlur=10;c.shadowOffsetY=7
   paint(p,null,'#6D7588', (stroke+3)/k)
   c.shadowColor='transparent'
   paint(p,null,'white',(stroke+4)/k)
   paint(p,candy[tone]+'DB')
   c.save(); c.clip(p);paint(p,grad(-133,266,'#FFFFFF30','#FFFFFF0A','#FFFFFF00'))
   paint(path2("M-190 76L42 -156H82L-150 76Z M-60 159L155 -56V-22L-26 159Z"),'#FFFFFF2A')
   if(shade)paint(p,'#CDDBE0'+(shade==1?'40':'92'))
   c.restore()
 })
 let r=a*Math.PI/180
 for(let [j,[u,v]] of pts.entries()){
    c.save();c.globalAlpha=shade===2?.60:shade===1?.76:1
    cap(x+k*(u*Math.cos(r)-v*Math.sin(r)),y+k*(u*Math.sin(r)+v*Math.cos(r)),radius,shade===2||shade===1&&j===1?6:+colors[j]);c.restore()
 }
}
function sheet(){
 bg();tx(360,54,'组件形状集',36,'#264977','white',6)
 for(let i=0;i<12;i++){
   let x=127+i%3*233,y=210+Math.floor(i/3)*285
   rr(x-107,y-120,214,260,24,'#FFFFFF49','#FFFFFF9E',2)
   plate(i,x,y,0.65,0,['125','304','145','123','3024','512','304','1503','213','0415','312','3214'][i],0,tints[i],17,6)
   tx(x,y+111,shapes[i][0],20,'#234976')
 }
 save('shapes')
}


function game(name,level,parts,r=23,w=8) {
 bg();hud(level)
 for(let [kind,x,y,k,angle,keys,shade,t] of parts)plate(kind,x,y,k,angle,keys,shade,t,r,w)
 ;[165,360,555].forEach(tool);save(name)
}
const easy=[
 [5,187,806,1.5,-54,'124',2,5],
 [5,472,706,1.5,57,'312',2,3],

 [6,404,911,1.22,8,'401',1],
 [1,135,753,.80,-9,'012',1],
 [1,332,984,.81,4,'310',1],
 [2,200,590,1,90,'154',1],
 [2,514,599,1,180,'231',0],
 [2,190,941,1,0,'234',0],
 [2,529,946,1,-90,'130',1],
 [4,341,741,.68,90,'4123',0,1],
 [0,225,518,.98,0,'215',0],
 [0,506,680,.99,0,'301',0],
 [0,219,779,1,0,'315',0],
 [0,512,918,1,0,'251',0],
]

const medium=[
 [5,193,796,1.45,-55,'301',2,3],[5,496,717,1.44,52,'134',2,5],
 [6,348,760,1.8,0,'401',2,2],[1,260,527,.95,-10,'021',1],
 [3,97,699,.67,0,'320',1],[1,367,979,.91,0,'213',1],
 [5,582,823,1.02,85,'412',1,4],[4,171,899,.8,23,'1320',1,3],
 [2,184,578,.95,90,'042',0],[2,516,583,1,180,'132',0],
 [6,335,753,.94,-9,'041',0],[2,196,950,.93,0,'324',0],
 [2,526,940,.92,-90,'341',0],[1,233,697,.78,-16,'204',0],
 [0,231,525,.94,0,'130',0],[5,407,828,.91,-15,'240',0,6],
 [0,521,697,.97,0,'234',0],[0,166,814,.79,0,'412',0],
 [0,513,910,.93,0,'140',0]
]
const hard=[
 [5,243,796,1.76,-44,'032',2,6],[4,468,728,1.35,60,'4351',2,2],
 [8,309,635,1.53,-30,'210',2,1],[9,387,951,1.12,-9,'4512',2,3],
 [1,585,769,.78,18,'120',1],[5,144,825,1.03,64,'125',1,4],
 [4,152,567,.75,-13,'4215',1,3],[2,514,936,1.01,-90,'024',1],
 [2,207,598,1.09,90,'135',1],[7,333,524,.9,0,'1053',1],
 [11,527,583,1.07,-12,'2530',1,6],[3,180,931,1.06,27,'134',1,5],
 [2,540,589,.91,180,'342',0],[2,169,962,.88,0,'140',0],
 [6,332,757,1.06,0,'451',0],[9,550,883,.87,0,'5214',0,3],
 [1,347,966,.83,0,'123',0],[1,139,696,.79,0,'251',0],
 [0,202,510,1,0,'410',0],[5,403,579,.81,-21,'305',0,4],
 [0,533,702,.95,0,'153',0],[0,199,805,.92,0,'021',0],
 [5,418,848,.91,-18,'402',0,6],[0,544,984,.91,0,'314',0]
]


function cta(str){
 rr(153,1045,414,117,58,'#106E9F','#155A84',3)
 rr(153,1034,414,117,58,grad(1034,118,'#6EE9FF','#2EBBFF','#2E9FF2'),'#FFFFFF',5)
 line([[224,1047],[495,1047]],'#B6F9FF',5)
 tx(360,1091,str,50,'white','#155591',7)
}
function titleArt(){
 bg()
 for(let [x,y,r] of [[102,114,14],[614,176,18],[548,893,13],[166,958,19]])spark(x,y,r,'white')
 tx(360,226,'结束螺丝钉',115,'#2964A3','#1A4477',20)
 tx(360,212,'结束螺丝钉',115,'#1A4477','white',28)
 tx(360,212,'结束螺丝钉',115,grad(176,71,'#FFFFFF','#FFF7AE','#FFDA33'),'#194C8D',14)
 plate(2,255,702,1.51,4,'032',0,1,35,12)
 plate(6,466,621,1.34,12,'123',0,3,35,12)
 plate(0,310,522,1.57,-13,'521',0,0,35,12)
 plate(1,431,760,1.35,14,'240',0,2,35,12)
 for(let [x,y,r,i] of [[123,358,26,1],[605,426,32,3],[607,857,27,2],[91,935,32,4]])cap(x,y,r,i)
 cta('开始游戏');save('title')
}
function winArt(){
 bg()
 for(let i=0;i<19;i++)local(360,488,i*360/19,.92,()=>paint(path2('M0 0L-59 -560L59 -560Z'),grad(-560,560,'#FFFFFF00','#FFFACC7C')))
 for(let i=0;i<53;i++){
   const x=(i%2?610:8)+(i*41)%100,y=(i*149)%968
   local(x,y,i*73,1,()=>rr(-6,-14,12,28,3,['#AF68F4','#FF6B68','#FCDB30','#26D494','#2764EC'][i%5]))
 }
 function star(x,y,a,k){
  local(x,y,a,k,()=>{
   let p=path2(shapes[10][1])
   c.shadowColor='#92500F60';c.shadowBlur=20;c.shadowOffsetY=12
   paint(p,'#E99713','white',18)
   c.shadowColor='transparent';c.translate(0,-7)
   paint(p,grad(-104,205,'#FFF790','#FFD517','#FFAD0A'),'#D68715',6)
   paint(p,null,'#FFE870',3)
   paint(path2('M-103 -22L-54 -31'),null,'#FFFFFFB0',9)
  })
 }
 star(156,396,-14,.72);star(564,396,14,.72);star(360,300,0,.97)
 for(let [x,y,r] of [[98,223,23],[551,159,18],[633,512,15],[198,126,14],[353,468,17]])spark(x,y,r,'white')
 tx(360,620,'干得漂亮',101,'#173D73','#FFFFFF',24)
 tx(360,620,'干得漂亮',101,'#FFFFFF','#1B538A',13)
 rr(166,747,388,136,68,'#F6FCFF9E','#FFFFFF',3)
 ball(263,813,51,'#FFBD09','#DB861A',5);ball(263,813,41,'#F5A91F','#FFF471',4)
 local(263,813,0,.22,()=>paint(path2(shapes[10][1]),'#FFF072','#D58607',11))
 tx(407,809,'+30',73,'#FFDF35','#935314',7)
 cta('下一关');save('win')
}

// Four vivid easy colors, then five and all six. Ensure distinct colors per plate.
function colorsFor(parts,allowed){
 return parts.map(p=>{
  let a=p.slice(),used=[]
  for(const k of a[5]) used.push(allowed.includes(k)&&!used.includes(k)?k:[...allowed].find(j=>!used.includes(j)))
  a[5]=used.join('');return a
 })
}
if(require.main===module){
game('easy',2,colorsFor(easy,'1235'));game('medium',18,colorsFor(medium,'01234'),21,7);game('hard',48,hard,19.5,7);sheet();titleArt();winArt()
}
module.exports={board,c,path2,paint,rr,ball,line,grad,tx,local,spark,bg,box,paperBox,tool,shapes,screws,candy,tints,cap}
