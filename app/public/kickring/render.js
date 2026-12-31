import { TAU, sin, cos, clamp, colors, TEAM_SIZE, arena, at, lineup, ballStart, dist, mult, CLASSIC_GOAL_MS, SHORT_GOAL_MS, POWER_CHARGE } from './game.js'
import {teamPortraits,imageFor} from './portraits.js'
import {athlete} from './players.js'

let faces=[]
export function ballCamera(){
 const b=scene.balls?.find(b=>b[2]>=0)??scene.balls?.[0]
 if(!b||scene.goal||!W||!H)return
 return {canvas,x:(X0+b[0]*R)/W,y:(Y0+b[1]*R*Y)/H,fraction:.39,title:'Ballkamera'}
}
const stands=new Image()
stands.onload=()=>{cache=''}
stands.src='./stands.webp'
const reducedMotion=globalThis.LANcadeMotion
const $=id=>document.getElementById(id),canvas=$('pitch'),ctx=canvas.getContext('2d'),bg=document.createElement('canvas')
let pausedView=''
for(const surface of [canvas,bg])surface.addEventListener('contextrestored',()=>{cache=''})
let c=ctx,W=0,H=0,dpr=1,pad=0,R=0,Y=.84,X0=0,Y0=0,ar,cache='',scene=null,me=0,tick=0,fx=[],trail=[],shake=0,cin=null,mark=0
const ink='#070f22',lime='#d6ff00'
let pressId=0,pending=null,pulse=null,shakeAt=0
const contactSounds=[]
export function tackleBlock(){
 const t=scene.teams[me],index=me*TEAM_SIZE
 if(scene.paused||scene.end||scene.delay>0)return 'wait'
 // Older hosts send only rounded timers.
 if(t.block!=null)return t.block
 if(scene.p[index][4])return 'stun'
 if(scene.balls.some(b=>b[2]===index))return 'ball'
 return t.cd?'cooldown':''
}
export function pressAction(tackle){
 pending={id:++pressId,born:performance.now(),tackle}
 return pending.id
}
function actionRing(p){
 if(scene.paused||scene.end||scene.delay>0)return
 const waiting=pending&&tick-pending.born<90
 const active=pulse&&tick-pulse.born<120
 const block=tackleBlock()
 const locked=block==='stun'||(block&&active&&pulse.kind==='blocked')
 if(!waiting&&!active&&!locked)return
 const z=clamp(1/R,.83,1.9)
 c.save();c.translate(p[0],p[1]);c.scale(z,z/Y)
 if(waiting||active){
  const age=waiting?(tick-pending.born)/90:(tick-pulse.born)/120
  const r=reducedMotion.matches?21:19+4*clamp(age,0,1)
  const color=waiting?'#fff':locked?'#ffcb64':pulse.kind==='start'?lime:'#71f4ec'
  c.beginPath();c.ellipse(0,2,r,10,0,waiting?-.32:0,waiting?Math.PI+.32:TAU)
  c.strokeStyle=ink;c.lineWidth=5;c.stroke()
  c.strokeStyle=color;c.lineWidth=2.5;c.stroke()
 }
 if(locked){
  c.translate(0,13)
  oval(0,0,8,8,ink,'#ffcb64',2)
  line([-5,5,5,-5],'#ffcb64',2.5)
 }
 c.restore()
}
function box(x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
function shape(a,fill,line,lw=1,closed=true){
 c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])
 if(closed)c.closePath()
 if(fill){c.fillStyle=fill;c.fill()}
 if(line){c.lineWidth=lw;c.strokeStyle=line;c.stroke()}
}
function line(a,col,w=1){shape(a,null,col,w,false)}
function oval(x,y,r,h,fill,stroke,lw=1){
 c.beginPath();c.ellipse(x,y,r,h,0,0,TAU)
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
}
function word(s,x,y,size,color,stroke=0,font='italic 900'){
 c.font=font+' '+size+'px '+(font=='bold'?'Arial':'Impact, Arial Black, sans-serif')
 c.textAlign='center';c.textBaseline='middle'
 if(stroke){c.lineJoin='round';c.lineWidth=stroke;c.strokeStyle=ink;c.strokeText(s,x,y)}
 c.fillStyle=color;c.fillText(s,x,y)
}
function glow(x,y,r,color){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');box(x-r,y-r,r*2,r*2,g)
}
let seed=123
function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
function local(s){c.save();c.transform(-s.y,s.x,-s.x,-s.y,s.x*s.d,s.y*s.d)}
// All of these layers are painted once per arena/viewport, in field units.
function terrace(s,slope,col,span){
 // Stairways at the sector seams and an illuminated concourse between tiers.
 const rail=(y)=>s.w-y*slope
 for(const side of [-1,1]){
  const x=side*rail(-35),far=side*rail(-span)
  line([x,-35,far,-span],'#071632cf',22)
  line([x-side*8,-35,far-side*8,-span],'#8db6ce91',2)
 }
 for(let y=-167;y>-span;y-=198){
  const end=rail(y)
  box(-end,y-19,2*end,34,'#040f28')
  box(-end,y-14,2*end,17,'#243e70')
  line([-end,y+4,end,y+4],col,3)
  line([-end,y+7,end,y+7],'#def9ff',1)
  for(let x=-end;x<end;x+=72){
   shape([x,y-13,x+64,y-13,x+53,y+1,x-11,y+1],col+'88')
   box(x,y-9,43,2,'#d7faffae')
  }
 }
}
function boards(s){
 const length=s.w-(s.t<0?0:ar.g+10)
 if(length<16)return
 const team=colors[s.t]||'#488fff'
 const strip=c.createLinearGradient(0,-35,0,-6)
 strip.addColorStop(0,'#2d4a84');strip.addColorStop(.4,'#102654');strip.addColorStop(1,'#061439')
 for(const side of [-1,1]){
  c.save();c.translate(side*(s.w-length/2),0)
  const half=length/2
  box(-half,-34,length,25,strip)
  line([-half,-34,half,-34],'#94c9fc',2)
  line([-half,-11,half,-11],team,3)
  const cells=Math.max(1,Math.round(length/112)),w=length/cells
  for(let j=0;j<cells;j++){
   const x=-half+w*(j+.5)
   if(j%2===0&&w>76){
    shape([x-w*.44,-14,x-w*.36,-31,x+w*.44,-31,x+w*.36,-14],team+'88')
    c.save();c.translate(x,-22)
    if(s.y>.01)c.rotate(Math.PI)
    word('KICKRING',0,0,14,'white',2)
    c.restore()
   }else{
    for(let i=-1;i<=1;i++){
     const a=x+i*w*.22,b=w*.11
     shape([a-b,-30,a,-30,a+b,-22,a,-14,a-b,-14,a,-22],i===0?'#fff':team)
    }
   }
   box(x-w/2,-34,2,24,'#050e26')
  }
  c.restore()
 }
}
// Keep the low-contrast blades in a reusable alpha tile. Large compound
// paths are expensive to tessellate at every viewport change in Chromium.
let grass
function grassPattern(){
 if(!grass){
  const tile=document.createElement('canvas'),size=257
  tile.width=tile.height=size*2
  const g=tile.getContext('2d')
  g.scale(2,2)
  seed=271 // Independent of the number of seating sectors.
  for(let i=0;i<760;i++){
   const x=rnd()*size,y=rnd()*size,l=1.2+3*rnd()
   g.fillStyle=rnd()>.5?'#063c4538':'#e3ff963a'
   g.beginPath();g.moveTo(x,y);g.lineTo(x-l,y-l*.55)
   g.lineTo(x,y-1);g.lineTo(x+2,y-l*.67);g.fill()
  }
  grass=c.createPattern(tile,'repeat')
  grass.setTransform(new DOMMatrix().scale(.5))
 }
 return grass
}
function turf(poly,w,h){
 const sw=68*ar.scale
 for(let i=-12;i<12;i++){
  box(i*sw,-800,sw,1600,i%2?'#24ae6c':'#32bd71')
  box(i*sw,-800,2,1600,'#e5ffbd18')
 }
 box(-w,-h,2*w,2*h,grassPattern())
 // Sunlit centre, cooler turf in the roof shadow. Keep midfield unobstructed.
 const light=c.createRadialGradient(-w*.1,-h*.13,0,0,0,Math.max(w,h)*.61)
 light.addColorStop(0,'#fff47955');light.addColorStop(.52,'#b1eb4923')
 light.addColorStop(.86,'#00517140');light.addColorStop(1,'#06245585')
 box(-w,-h,2*w,2*h,light)
 for(const s of ar.goals){
  local(s)
  c.scale(1,.48)
  const wear=c.createRadialGradient(0,20,0,0,20,ar.g)
  wear.addColorStop(0,'#ffde7447');wear.addColorStop(1,'#f9d77600')
  box(-ar.g,0,2*ar.g,ar.g+20,wear)
  c.restore()
 }
 shape(poly,null,'#08255f28',124*ar.scale)
 shape(poly,null,'#061c502e',67*ar.scale)
 shape(poly,null,'#04223042',15)
}
function stadium(){
 c=bg.getContext('2d');c.setTransform(dpr,0,0,dpr,pad*dpr,pad*dpr);seed=201
 box(-pad,-pad,W+2*pad,H+2*pad,'#0e1931')
 let n=scene.num,vs=ar.v,min=Math.min(...vs.map(p=>p.y)),max=Math.max(...vs.map(p=>p.y)),w=Math.max(...vs.map(p=>p.x))*2,h=max-min
 Y=clamp(H/W*w/h*1.14,.76,.98)
 R=Math.min(W/(w+154),(H-58)/((h+136)*Y))
 X0=W/2;Y0=H/2+5-(max+min)*R*Y/2
 c.translate(X0,Y0);c.scale(R,R*Y)
 let poly=vs.flatMap(p=>[p.x,p.y]),span=Math.max(W/R,H/(R*Y))*1.3
 // Tile the illustrated grandstand along each side, clipped at the corners.
 const crowd=stands.naturalWidth&&c.createPattern(stands,'repeat')
 for(const [index,s] of ar.sides.entries()){
  local(s)
  let col=colors[s.t<0?0:s.t],slope=n==2?1:Math.tan(Math.PI/n)
  if(crowd)crowd.setTransform(new DOMMatrix().translate(-365+index*137,-38).scale(.55))
  shape([-s.w,0,s.w,0,s.w+span*slope,-span,-s.w-span*slope,-span],crowd||'#234579');c.clip()
  terrace(s,slope,col,span)
  let shade=c.createLinearGradient(0,-35,0,-520)
  shade.addColorStop(0,'#1022544c');shade.addColorStop(.26,'#0217508c');shade.addColorStop(1,'#061333f5')
  box(-span*2,-span,span*4,span,shade)
  // Reflections of the floodlights in the stands.
  for(let j=0;j<20;j++){
   let x=(rnd()-.5)*s.w*3,y=-60-rnd()*180
   glow(x,y,16,'#48bdffbb')
   shape([x-9,y,x-1,y-1,x,y-6,x+1,y-1,x+9,y,x+1,y+1,x,y+6,x-1,y+1],'#fffd')
  }
  for(let q of [-1,1]){
   for(let j=0;j<3;j++){
    let x=q*(s.w*.56+j*92),y=-66-j%2*47
    line([x,y+30,x-8,y-22],'#96a3b8',2)
    shape([x-8,y-22,x+21,y-17,x+39,y-22,x+43,y+8,x+24,y+12,x-4,y+6],col,ink,1)
    shape([x+17,y-15,x+8,y-3,x+17,y-4,x+14,y+6,x+29,y-8,x+21,y-8,x+24,y-14],'white')
   }
  }
  c.restore()
 }
 shape(poly,'#1a694b','#060f20',83);shape(poly,null,'#3b5276',75);shape(poly,null,'#101d36',69)
 for(let s of ar.sides){
  local(s)
  boards(s)
  c.restore()
 }
 shape(poly,'#177c55','#80ebb4',22);shape(poly,'#229958','#156d46',18)
 c.save();c.clip()
 turf(poly,w,h)
 for(let x of [-390,-365,-205,187,209,307]){
  let width=x===-365||x===209?92:12
  shape([x+390,-650,x+390+width,-650,x-390+width,650,x-390,650],'#fffcc914')
 }
 let white='#effff3db'
 if(n==2)line([0,-400,0,400],white,2.4)
 else for(let v of vs)line([0,0,v.x,v.y],'#edffdb36',1.8)
 oval(0,0,n==3?43:61,n==3?43:61,'#056b5638',white,3)
 oval(0,0,4,4,white)
 for(let v of vs)oval(v.x,v.y,19,19,null,white,2)
 for(let s of ar.goals){
  local(s)
  let w=ar.g,h=n==3?55:82
  if(n<6){c.beginPath();c.arc(0,h-19,34,.59,Math.PI-.59);c.strokeStyle=white;c.lineWidth=2;c.stroke()}
  line([-w-34,0,-w-34,h,w+34,h,w+34,0],white,2.5)
  line([-w-10,0,-w-10,32,w+10,32,w+10,0],white,2.3)
  oval(0,h*.72,3,3,white);c.restore()
 }
 c.restore();shape(poly,null,'#f3fff2',3)
 for(const s of ar.goals)net(s)
 c.setTransform(dpr,0,0,dpr,pad*dpr,pad*dpr)
 const scale=clamp(Math.min(W/1100,H/760),.30,1.20)
 const inset=Math.min(W*.26,Math.max(160+53*scale,W*.14))
 const edge=clamp((H-h*R*Y)*.24,56*scale,H*.2)
 for(const x of [inset,W-inset]){
  floodlight(x,edge,scale)
  floodlight(x,H-edge,scale)
 }
 c=ctx
}
// The corner rigs are painted into the cached stadium. Their beams point
// toward midfield even on a tall screen, and fade before the centre spot.
function floodlight(x,y,scale){
 c.save();c.translate(x,y)
 c.rotate(Math.atan2(H/2-y,W/2-x)-Math.PI/2)
 c.scale(scale,scale)
 const length=Math.hypot(H/2-y,W/2-x)/scale*.87
 const beam=c.createLinearGradient(0,0,0,length)
 beam.addColorStop(0,'#e1faff75');beam.addColorStop(.24,'#c4f7ff26');beam.addColorStop(1,'#a8e7ff00')
 shape([-45,0,45,0,154,length,-154,length],beam)
 for(let j of [-1,1]){
  shape([j*32,0,j*40,0,j*130,length,j*103,length],beam)
  shape([j*10,0,j*15,0,j*30,length,j*14,length],beam)
 }
 // Steel truss, brackets, an angled hood and three staggered lamp banks.
 for(let j of [-1,1]){
  line([j*12,-145,j*12,-16],ink,7)
  line([j*11,-145,j*11,-16],'#7795bc',3)
  line([j*13,-55,j*36,-18],ink,6)
  line([j*13,-55,j*36,-18],'#729fcd',2)
  for(let n=0;n<4;n++)line([j*11,-24-n*28,-j*11,-52-n*28],'#95b3d9',2)
 }
 c.lineJoin='round'
 shape([-51,-20,-41,-30,42,-30,51,-20,46,19,40,25,-40,25,-46,19],'#112749',ink,3)
 shape([-51,-20,-41,-30,42,-30,51,-20],'#80a6d9',ink,1.7)
 line([-45,-24,44,-24],'#dbfaff',2)
 shape([-50,-19,50,-19,46,19,-46,19],'#175198','#b6ddff',2)
 for(let row=-1;row<=1;row++)for(let col=-3;col<=3;col++){
  const lx=col*(13.4-row*.48),ly=row*12
  oval(lx,ly,6.1,5.9,'#94ecff','#0c3268',1.7)
  oval(lx,ly+.5,4.6,4.3,'#fff')
 }
 c.globalCompositeOperation='lighter'
 glow(0,5,106,'#489fff9e')
 for(let j of [-1,1])glow(29*j,3,44,'#4fcaff8e')
 c.restore()
 // Optical streaks stay horizontal, independent of tower rotation.
 c.save();c.translate(x,y);c.scale(scale,scale)
 c.globalCompositeOperation='lighter'
 const dx=x<W/2?16:-16,dy=y<H/2?11:-11
 c.translate(dx,dy)
 shape([-89,0,-6,-2,0,-38,3,-2,89,0,4,2,0,38,-3,2],'#eefeffc7')
 shape([-33,-26,0,-2,31,-21,3,1,29,25,0,3,-26,20,-2,1],'#a2edff8a')
 glow(0,0,24,'#fbfff7')
 c.restore()
}
const fins=new Path2D()
for(let j=0;j<8;j++){
 fins.addPath(new Path2D('M-.24 -.91 H.24 L.08 -.63 H-.27Z'),new DOMMatrix().rotate(j*45))
}
function obstacle(o){
 let r=o.r,lit=o.electric,col=lit?'#4efbff':'#ffb32e'
 let event=fx.find(f=>(f.type=='bump'||f.type=='zap')&&Math.abs(f.x-o.x)<2&&Math.abs(f.y-o.y)<2&&tick-f.born<240)
 let pulse=event?Math.max(0,1-(tick-event.born)/240):0
 c.save();c.translate(o.x,o.y)
 oval(4,6,r+4,r+2,'#06213688')
 if(lit){c.globalCompositeOperation='lighter';glow(0,-5,r*(1.9+pulse),'#08e1ff80');c.globalCompositeOperation='source-over'}
 oval(0,0,r+1,r+1,'#11192e',ink,2)
 oval(0,-4,r,r,'#394460',col,2)
 c.translate(0,-10+pulse*5)
 oval(0,0,r,r,'#1c2a43',ink,2)
 c.save()
 if(lit&&!reducedMotion.matches)c.rotate(tick*.001)
 c.scale(r,r);c.fillStyle=col;c.fill(fins)
 c.restore()
 oval(0,0,r*.58,r*.58,pulse>.4?'#fff':lit?'#163978':'#26334a',col,1.8)
 c.beginPath();c.arc(0,0,r*.95,3.54,5.25)
 c.strokeStyle='#e2ffff';c.lineWidth=1.6;c.stroke()
 if(lit){c.scale(r/20,r/20);shape([1,-10,7,-10,1,-2,7,-2,-6,11,-2,2,-7,2],'white')}
 else{oval(0,0,r*.27,r*.27,'#8293ac',ink,1.2);line([-3,2,3,-2],ink,2)}
 c.restore()
}
// The white goal line stays at y=0. Only the net behind the rigid frame
// follows the impact, with the mesh pinned to both posts and the crossbar.
function net(s,amount=0,u=0){
 local(s)
 const w=ar.g,col=colors[s.t],back=w-10,roof=-27,depth=47
 c.lineJoin='round';c.lineCap='round'
 const shade=c.createLinearGradient(0,-depth,0,1)
 shade.addColorStop(0,'#1c3462');shade.addColorStop(.58,'#101d39')
 shade.addColorStop(1,'#0e5b55')
 shape([-w,0,-w-3,roof,-back,-depth,back,-depth,w+3,roof,w,0],shade,ink,3)
 shape([-w,0,-back,-20,back,-20,w,0],col+'62')
 shape([-back,-depth,back,-depth,w+3,roof,-w-3,roof],'#abe2ff59')
 line([-back,-depth,back,-depth],col,6)
 line([-back,-depth+2,back,-depth+2],'#fff9',1)
 // Project a woven grid over the roof and the sloped back of the net.
 const cols=Math.round(w/4)*2,rows=9
 const points=[]
 for(let j=0;j<=rows;j++){
  const t=j/rows,row=[]
  for(let i=0;i<=cols;i++){
   const a=2*i/cols-1,x=a*(w-10*t)
   const hit=amount*Math.max(0,1-Math.abs(x-u)/50)**2*Math.min(1,(w-Math.abs(a*w))/9)
   const bend=hit*t*(2-t)*19
   row.push([x+(u-x)*hit*.4,-depth*t-2*(1-a*a)*sin(t*Math.PI)-bend])
  }
  points.push(row)
 }
 c.beginPath()
 for(let j=0;j<rows;j++){
  for(let i=0;i<cols;i++){
   const offset=(i+j)%2
   const a=points[j][i+offset],b=points[j+1][i+1-offset]
   c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1])
  }
 }
 c.strokeStyle=amount?'#fff':'#cde9ffcc';c.lineWidth=1.3;c.stroke()
 for(let i=0;i<=cols;i+=4){
  const lane=[]
  for(const row of points)lane.push(...row[i])
  line(lane,'#c7e9ff80',.9)
 }
 if(amount){
  const rim=points[rows].flat()
  line(rim,col,3);line(rim,'white',1)
  c.globalAlpha=clamp(amount,0,1)
  glow(u,-depth,55,col)
  for(let i=0;i<11;i++){
   const a=Math.PI*(1+i/10),l=amount*(40+i%3*13)
   shape([u,-34,u+l*cos(a),-34+l*sin(a),u+4,-34],'#fff9')
  }
  c.globalAlpha=1
 }
 for(const j of [-1,1]){
  const x=w*j,b=back*j
  shape([x,0,b,-20,b,-depth,x+3*j,roof],col+'80')
  line([x,0,b,-20,b,-depth,x+3*j,roof],'#cbe6ff',2.4)
  line([x,0,b,-depth],col,2)
  shape([x-6,1,x+6,1,x+13,11,x,9],'#06132b44')
 }
 // White enamel, blue shadow edge and team tape.
 line([-w,0,w,0],'#eefaff',2.5)
 const frame=[-w,0,-w-3,roof,w+3,roof,w,0]
 line(frame,ink,9);line(frame,'#8cb0db',6.6)
 line([-w-1,0,-w-4,roof-1,w+2,roof-1,w-1,0],'white',4)
 for(let j of [-1,1]){
  const x=j*w
  line([x,-1,x+1*j,-8],col,6)
  line([x+3*j,roof,x-10*j,roof],col,6)
  oval(x,0,4,2.4,'white',ink,.8)
  const f=x+2*j
  shape([f-12,roof,f-2,roof-2,f,roof-11,f+2,roof-2,f+12,roof,f+2,roof+2,f,roof+9,f-2,roof+2],'#fffd')
 }
 c.restore()
}
function playerScale(){
 return clamp(1.06/R,.84,1.28)*(scene.num>=6?.69:scene.num>2?.9:1)/Math.pow(ar.scale,.35)
}
// Draw our own marker above the crowd, but always leave the ball on top.
function playerLabel(p,t,own,lobby){
 const show=own&&globalThis.lcPersonal?.mark!==false
 const text=lobby&&show?'DU':t.c>=2?'×'+mult(t):''
 if(!show&&!text)return
 const [x,y,,,stun,dash]=p,z=playerScale()
 const size=clamp(11/R,8,31)/10
 const height=(stun||dash?62:112)*z+(t.charge>.05?6:0)
 const top=text?Math.max(19,19*z*R):3*size*R
 const h=Math.max(-height,(top-Y0-y*R*Y)/R)
 c.save();c.translate(x,y);c.scale(1,1/Y);c.translate(0,h)
 if(text)word(text,0,-10*z,15*z,lobby?lime:'#ffdc4c',4*z,'bold')
 if(show){
  c.scale(size,size)
  shape([-10,0,0,11,10,0,8,-2,0,1,-8,-2],lime,ink,2.1)
 }
 c.restore()
}
// One key light high on the left. Project the silhouette onto the pitch
// before drawing any bodies so no player casts a shadow across another.
const silhouette=new Path2D('M-16 0 L-8 0 0 6 8 0 16 0 7 8 10 12 20 9 21 12 8 17 Q9 23 0 24 Q-9 23 -8 17 L-20 13 -19 10 -9 12 -6 8Z')
function groundShadow([x,y,,,stun,dash],z){
 const length=(stun||dash) ? .44 : 1
 c.save();c.translate(x,y);c.scale(z,z/Y)
 c.save();c.transform(1,0,(.72+.35*x/ar.r)*length,(.83+.24*y/ar.r)*length,0,1)
 c.fillStyle='#07264a56';c.fill(silhouette);c.restore()
 oval(1,3,dash?23:17,5,'#031d278c')
 c.restore()
}
function player(p,k,i,t,lobby,protectHead){
 let [x,y,dx,dy,stun,dash,sp]=p,active=i===0,isMe=k==me&&active,charging=t.charge>.05&&active
 c.save();c.translate(x,y);c.scale(1,1/Y)
 const z=playerScale()
 c.scale(z,z)
 const prefs=globalThis.lcPersonal||{}
 if(isMe?prefs.mark!==false:active&&!lobby)oval(0,2,18,8,null,isMe?lime:'#fff9',isMe?3:1.4)
 const motion=!reducedMotion.matches
 if(motion&&(dash||sp>210)&&!stun){
  c.save();c.translate(0,dash?-8:-24);c.rotate(Math.atan2(dy*Y,dx))
  for(let j=-3;j<=3;j++){
   const l=37+((tick*.22+j*21)%33),v=j*6
   shape([-l,v,-10,v-1.6,1,v+1],j%2?'#ffffffca':colors[k]+'bf')
  }
  c.restore()
 }
 if(motion&&(dash||sp>160||p[7])&&!stun){
  c.save();if(dx<0)c.scale(-1,1)
  for(let j=0;j<7&&particles>0;j++,particles--){
   const f=(tick*.004+j*.381)%1
   const x=-12-(dash?48:26)*f,y=2-(5+j%4*3)*sin(Math.PI*f)
   shape([x,y,x-5,y-5,x+1,y-2,x+4,y],j%2?'#e1ff80':'#14734a')
  }
  c.restore()
 }
 if(charging){
  glow(0,-35,60,'#ffb826c0')
  for(let j=0;j<8;j++){
   const f=motion?(tick*.004+j*.618)%1:.43
   const x=(j%2?1:-1)*(20+j%4*3),y=-f*62
   shape([x,y+12,x*.86,y-7,x,y-2,x*.83,y-25,x*1.12,y-1,x,y-4],j%3?'#fff785':'white')
  }
 }
 if(motion&&p[7]&&active){
  c.save();if(dx<0)c.scale(-1,1)
  c.translate(0,-34)
  const angle=-1.24+(13-p[7])*.025
  for(let j=0;j<3;j++){
   c.beginPath();c.arc(0,0,45+j*4,angle+j*.25,1.4-j*.31)
   c.arc(0,0,40+j*5,1.4-j*.31,angle+j*.25,true)
   c.fillStyle=j===1?'#fff':colors[k]+'af';c.fill()
  }
  c.restore()
 }
 // Keepers shuffle along the line facing the pitch. Only the replay turns
 // them toward a missed ball, without moving the simulated player.
 let dive=0,angle=0
 if(!active){
  const side=ar.goals[k]
  if(motion&&scene.goal?.against===k){
   const target=at(side,scene.goal.u,-45)
   const age=goalAge()
   dive=clamp(Math.min(age*5,scene.delay*3),0,1)
   dive*=2-dive
   dx=target.x-x;dy=target.y-y
   // At the end lines a straight dive would hide the face behind the ball.
   // Show a lateral reach past it, keeping the keeper upright in projection.
   if(Math.abs(side.y)>.95){
    dx=dx>0?-1:1
    angle=side.y<0?1.02:1.55
    if(side.y<0)c.translate(dx*30*dive,0)
   }else angle=clamp(1.18+Math.atan2(dy*Y,Math.abs(dx)),.6,1.65)
   dy=clamp(dy*.25,-10,10)
  }else if(Math.abs(side.x)>.1)dx=-side.x*10
  p=[x,y,dx,dy,stun,dash,sp,p[7]]
 }
 athlete(c,p,k,!active,charging,faces[k],tick,dive,angle,protectHead)
 if(active&&!lobby&&prefs.names)word(t.face?faces[k].name:t.name.slice(0,12),0,20,13,'#fff',3,'bold')
 if(charging){box(-18,-105,36,5,ink);box(-17,-104,34*Math.min(1,t.charge/POWER_CHARGE),3,'#ffec36')}
 c.restore()
}
function football(x,y,r,angle){
 c.save();c.translate(x,y);c.scale(r,r)
 oval(0,0,1,1,'#fffcf4',ink,.14)
 c.save();c.rotate(angle)
 for(let i=0;i<5;i++){
  c.rotate(TAU/5);line([.28,0,.8,0],'#45435b',.07)
  shape([.64,0,.87,-.33,1,0,.87,.33],ink)
 }
 shape([.38,0,.12,.36,-.31,.22,-.31,-.22,.12,-.36],ink)
 c.restore()
 c.beginPath();c.arc(0,0,1,-.38,2.77);c.quadraticCurveTo(.47,.95,.93,-.37)
 c.fillStyle='#15388660';c.fill()
 oval(-.34,-.51,.24,.1,'#ffffffc0')
 c.restore()
}
// The ball's current direction controls the vanishing point of the speed lines.
function speedLines(pos,k){
 const x=X0+pos.x*R,y=Y0+pos.y*R*Y
 c.save();c.translate(x,y)
 for(let i=0;i<64;i++){
  const a=i*TAU/64,dx=cos(a),dy=sin(a)
  let d=Math.min((dx>0?W-x:-x)/dx,(dy>0?H-y:-y)/dy)
  if(d<80)continue
  c.save();c.rotate(a)
  const length=d*(.07+.22*((i*.38197+tick*.0025)%1))
  shape([d-length,0,d+4,-i%5,d+4,2],i%3?'#ffffff66':(colors[k]||'#ffee44')+'a0')
  c.restore()
 }
 c.restore()
}
let particles=0
function involved([,type,,,k,,target]){
 return me>=0&&(k===me||type==='hit'&&target===me)
}
function addFX(e){
 let [id,type,x,y,k,v,detail]=e
 if(type=='super'&&scene.ballCount==1)cin={born:performance.now(),k}
 if(type=='goal'&&scene.ballCount==1)trail=[]
 if(['goal','super','hit','blast','post','save'].includes(type)){
  shakeAt=performance.now()
  shake=type=='goal'?14:type=='hit'&&involved(e)?7:4
 }
 if(scene.ballCount>1)shake=Math.min(shake,5)
 const save=detail===0?'RETTUNG · SERIE VOLL':detail>0?'RETTUNG · SERIE +'+detail:'RETTUNG'
 let list={hit:v>1?'×'+v+' → ×1':'CRASH!',blast:'BAM!',save,post:'ABPRALLER!',super:'POWER!'}
 const born=performance.now()
 const local=involved(e)
 if(type==='hit'&&k===me&&pulse?.kind==='start')pulse=null
 if(type==='post'&&detail!=null){
  // Keep the latest label for this ball, without hiding other rebounds.
  for(const old of fx)if(old.type==='post'&&old.detail===detail)old.text=''
 }
 fx.push({type,x,y,k,v,detail,born,local,text:list[type],a:Math.random()*TAU})
}
function sparks(f,captions,guards){
 let a=(tick-f.born)/1000,goal=f.type=='goal',lite=f.type=='dash'||f.type=='kick',h=a/(goal?1.2:lite?.23:.59)
 if(h>=1||h<0)return
 c.save();c.translate(f.x,f.y);c.globalAlpha=clamp(1.6-h*1.7,0,1)
 if(goal){
  // The event lies on the goal line. Centre the burst inside the net.
  const side=ar.goals.find(s=>Math.abs(s.x*f.x+s.y*f.y-s.d)<14&&Math.abs(s.x*f.y-s.y*f.x)<=ar.g+2)
  if(side)c.translate(side.x*32,side.y*32)
 }
 let col=f.type=='zap'?'#43faff':f.type=='bump'?'#ffbf2e':colors[f.k]||'#fff',r=1+Math.sqrt(h)*(goal?167:lite?27:57)
 const motion=!reducedMotion.matches
 if(!motion)r=goal?47:23
 if(h<.54)oval(0,0,r,r,null,'#fff9',motion?(1-h)*3:2)
 const count=motion?(goal?30:f.count):0
 for(let j=0;j<count;j++){
  const z=f.a+j*2.4,d=r*(.62+(j%8)*.068),dx=cos(z),dy=sin(z)
  const x=dx*d,y=dy*d+(goal?72:22)*h*h
  const l=(goal?32:lite?9:17)*(1-h)*(.72+j%3*.32),w=(goal?3:2)*(1-h)
  shape([x-dx*l*.32,y-dy*l*.32,x-dy*w,y+dx*w,x+dx*l,y+dy*l,x+dy*w,y-dx*w],
   j%3===0?'white':j%3===1?col:'#ffdf44')
 }
 if(f.type==='hit'&&f.k===me&&a<.16&&f.detail!=null){
  const target=scene.p[TEAM_SIZE*f.detail],own=scene.p[TEAM_SIZE*me]
  if(target&&own){
   c.save();c.translate(own[0]-f.x,own[1]-f.y)
   c.rotate(Math.atan2(target[1]-own[1],target[0]-own[0]))
   c.globalAlpha=clamp((.16-a)/.125,0,1)
   shape([14,-9,30,0,14,9,18,0],lime,ink,2)
   c.restore()
  }
 }
 if(f.text){
  const contact=f.type==='hit'||f.type==='blast'
  if(contact&&(captions.filter(p=>p.contact).length>=2||captions.some(p=>
    p.text==='CRASH!'&&f.text===p.text&&Math.abs(p.origin.x-f.x)<115&&Math.abs(p.origin.y-f.y)<44
  ))){c.restore();return}
  const rise=motion?h*38:12
  const fontSize=f.type==='hit'?25:f.type==='save'?16:18
  c.font='italic 900 '+fontSize+'px Impact, Arial Black, sans-serif'
  const halfWidth=c.measureText(f.text).width/2+6
  const margin=Math.min(W/2,halfWidth*R)
  const x=clamp(f.x,(margin-X0)/R,(W-margin-X0)/R)
  const top=(19-Y0)/(R*Y)
  let y=Math.max(f.y-65-rise,top)
  // Reserve a separate line for combo losses and other simultaneous notices.
  const occupied=()=>captions.some(p=>Math.abs(p.x-x)<p.halfWidth+halfWidth&&Math.abs(p.y-y)<31)
  if(contact){
   // Follow the current pose, including rotating stunned players. Drop a generic
   // label if no local space remains, without hiding the hit itself.
   const base=y
   let placed=false
   for(const dy of [f.lane??0,0,-32,-64,-96,32,64,96]){
    y=base+dy
    if(y<top||y>(H-19-Y0)/(R*Y)||occupied())continue
    if(guards.some(p=>Math.abs(p.x-x)<halfWidth+p.w&&Math.abs(p.y-y)<17+p.h))continue
    f.lane=dy;placed=true;break
   }
   if(!placed){c.restore();return}
  }else{
   while(occupied())y-=32
   if(y<top){
    y=top
    while(occupied())y+=32
   }
  }
  captions.push({x,y,halfWidth,contact,text:f.text,origin:f})
  word(f.text,x-f.x,y-f.y,(motion?Math.min(1,.65+h*3):1)*fontSize,f.type=='save'?lime:'#ffe636',4)
 }
 c.restore()
}
function closeUp(k,x,y,w,h,mirror,push=0){
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
 c.translate(x+w/2,y+h/2);if(mirror)c.scale(-1,1)
 const gradient=c.createLinearGradient(-w/2,-h/2,w/2,h/2)
 gradient.addColorStop(0,ink);gradient.addColorStop(.68,colors[k]);gradient.addColorStop(1,'#fff')
 box(-w/2,-h/2,w,h,gradient)
 for(let j=0;j<20;j++){
  const y=h*((j*.712)%1-.5)
  shape([-w/2,y,-w/2,y+2+j%5,w/2,y-h*.3],'#ffffff80')
 }
 const pick=faces[k],photo=imageFor(pick)
 const side=Math.max(w,h)*(1+push)
 if(photo.naturalWidth){
  if(!pick.facesRight)c.scale(-1,1)
  c.drawImage(photo,-side*.5,-side*.5,side,side)
 }
 c.restore()
}
const moves=['Blitzschuss','Feuerstoß','Tigerpranke','Schattenstoß','Eislanze','Giftzahn','Sternenfall','Wirbelsturm','Polarlicht','Kometenstoß','Sturzflug','Donnerschlag']
function headline(label,x,y,w,h,color){
 c.save();c.translate(x,y)
 c.font='italic 900 '+h+'px Impact, Arial Black, sans-serif'
 c.scale(Math.min(1,w/c.measureText(label).width),1)
 word(label,0,h*.065,h,'#cc4221',h*.13)
 word(label,0,0,h,color,h*.06)
 c.restore()
}
function goalAge(){
 return (scene.goal.duration??CLASSIC_GOAL_MS/1000)-scene.delay
}
function ribbon(goal,age){
 const k=goal?goal.k:cin.k,short=goal?.duration===SHORT_GOAL_MS/1000
 const phase=!goal?age/.32:short?age/goal.duration:(age-.55)/1.34
 if(k<0||!imageFor(faces[k]).naturalWidth)return false
 if(!short&&(phase<=0||phase>=1))return true
 const f=short||reducedMotion.matches?1:clamp(Math.min(phase,1-phase)*8,0,1)
 const w=W*1.08,h=Math.min(W*.32,H*(goal?.41:.26))
 const ballY=Y0+scene.b[1]*R*Y
 c.save();c.translate(W/2,goal?H*.5:ballY<H/2?H*.73:H*.27);c.rotate(-.055)
 c.scale(1,f);box(-w/2,-h/2-7,w,h+14,ink);box(-w/2,-h/2-3,w,h+6,'white')
 box(-w/2,-h/2,w,h,colors[k])
 const grad=c.createLinearGradient(-w*.1,0,w*.5,0)
 grad.addColorStop(0,'#030921ee');grad.addColorStop(.8,'#03102e77');grad.addColorStop(1,'#05174233')
 box(-w/2,-h/2,w,h,grad)
 for(let j=0;j<52;j++){
  const t=reducedMotion.matches?0:tick*.0013
  const x=w*((j*.634+t)%1-.5),y=h*((j*.413)%1-.5)
  shape([x,y,x+w*(.07+j%8*.03),y,x,y+1+j%3],j%4?'#ffffff30':'#ffffff77')
 }
 c.save()
 const border=[-w*.51,-h/2,w*.04,-h/2,-w*.06,h/2,-w*.51,h/2]
 shape(border,null,ink,14);shape(border,null,'white',7);c.clip()
 closeUp(k,-w*.51,-h/2,w*.55,h,false,reducedMotion.matches?0:phase*.15)
 c.restore()
 const title=goal?(goal.reb?'ABSTAUBER!':'TOR!')+' +'+goal.points:moves[k].toUpperCase()
 headline(title,w*.224,goal?-h*.06:0,w*.39,Math.min(w*.088,h*(goal?.56:.41)),'#ffdf36')
 if(goal){
  c.save();c.translate(w*.206,h*.295)
  c.font='bold '+h*.113+'px Arial'
  const label=scene.teams[k].name+'  •  '+scene.teams[goal.against].name+' −1'
  c.scale(Math.min(1,w*.39/c.measureText(label).width),1)
  word(label,0,0,h*.113,'white',4,'bold');c.restore()
 }
 c.restore()
 return true
}
function faceOff(){
 const n=scene.num,rows=n>6?2:1,cols=Math.ceil(n/rows)
 const h=Math.min(H*.56,W/cols*1.08*rows)
 const f=reducedMotion.matches?1:clamp(Math.min(2.5-scene.delay,scene.delay-.8)*6,0,1)
 c.save();c.translate(W/2,H/2);c.globalAlpha=f
 c.scale(1,.7+.3*f);c.rotate(-.04)
 box(-W,-h/2-6,W*2,h+12,ink)
 box(-W,-h/2-3,W*2,h+6,'white')
 for(let row=0;row<rows;row++){
  const count=Math.min(cols,n-row*cols),w=W*1.06/count
  for(let i=0;i<count;i++){
   let k=row*cols+i,x=(i-count/2)*w,y=(row-rows/2)*h/rows
   closeUp(k,x,y,w,h/rows,i>=count/2)
   if(i)line([x,y,x,y+h/rows],ink,4)
   if(k===me)box(x,y+h/rows-5,w,5,lime)
  }
 }
 if(rows===2)line([-W,0,W,0],ink,4)
 let size=Math.min(H*.16,W*.14)
 if(n===2)headline('VS',0,0,size*1.8,size,'#ffe148')
 headline(String(Math.ceil(scene.delay)),0,h/2,size,size*.8,'white')
 c.restore()
}
// Multiball keeps running. Reserve the live balls, heads and preceding scores
// before placing another goal caption, including at the edges of the screen.
const goalSpots=[]
function goalLabels(shots,guards){
 const placed=[]
 const bounds=canvas.getBoundingClientRect()
 const hud=[]
 for(const id of ['mini','mode','wide','rankToggle']){
  const box=$(id)?.getBoundingClientRect()
  if(box?.width)hud.push({x:box.x-bounds.x,y:box.y-bounds.y,w:box.width,h:box.height})
 }
 const size=clamp(W*.019,13,19)
 for(const {goal,age,index} of shots)if(goal){
  const side=ar.goals[goal.against],pt=at(side,0,64)
  const name=scene.teams[goal.k]?.name||'Eigentor'
  const msg=name+(goal.points?' +'+goal.points:' −1')
  c.save()
  c.font='bold '+size+'px Arial'
  const width=c.measureText(msg).width,half=Math.min(width,W*.34)/2+9,h=size/2+5
  const x0=X0+pt.x*R,y0=Y0+pt.y*R*Y
  let best,prior=goalSpots[index]
  for(const row of [0,1,-1,2,-2,3,-3]){
   for(const shift of [0,1,-1]){
    const x=clamp(x0+shift*(half+24),half+4,W-half-4)
    const y=clamp(y0+row*(size+14),h+4,H-h-4)
    let cost=Math.hypot(x-x0,y-y0)
    if(prior&&prior.age<=age&&prior.x===x&&prior.y===y)cost-=250
    for(const p of hud)if(x+half>p.x-3&&x-half<p.x+p.w+3&&y+h>p.y-3&&y-h<p.y+p.h+3)cost+=6000
    for(const p of guards)if(Math.abs(X0+p.x*R-x)<half+p.w*R&&Math.abs(Y0+p.y*R*Y-y)<h+p.h*R*Y)cost+=p.ball?5000:500
    for(const p of placed)if(Math.abs(p.x-x)<half+p.half&&Math.abs(p.y-y)<2*h)cost+=5000
    if(!best||cost<best.cost)best={x,y,half,cost,age}
   }
  }
  goalSpots[index]=best
  placed.push(best)
  c.translate(best.x,best.y)
  c.globalAlpha=clamp((1.15-age)*5,0,1)
  box(-half,-h,2*half,2*h,'#07132def')
  box(-half,-h,4,2*h,colors[goal.k]||'#fff')
  c.scale(Math.min(1,(2*half-18)/width),1)
  word(msg,0,0,size,'#fff',0,'bold')
  c.restore()
 }
}
function draw(ts){
 requestAnimationFrame(draw)
 if(!scene)return
 let w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||h<80)return
 let key=[w,h,scene.num,scene.size,scene.obstacles,devicePixelRatio].join()
 // The canvas itself holds the last paused frame. Keep checking for local
 // display changes even when the server is no longer sending snapshots.
 if(scene.paused){
  const prefs=globalThis.lcPersonal
  const view=[prefs?.mark!==false,!!prefs?.names,!!prefs?.ball,reducedMotion.matches].join()
  if(cache===key&&pausedView===view)return
  if(pausedView)ts=tick
  pausedView=faces.every(p=>imageFor(p).complete)?view:''
 }
 tick=ts
 if(key!=cache){
  cache=key;W=w;H=h;dpr=Math.min(devicePixelRatio,2)
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  // Extra stands keep the frame filled when panning to a goal at the edge.
  pad=Math.ceil(Math.min(w,h)*.14)
  bg.width=Math.round((w+2*pad)*dpr);bg.height=Math.round((h+2*pad)*dpr)
  ar=arena(scene.num,scene.size,scene.obstacles);stadium()
 }
 let lobby=!scene.p,g=scene.goal,age=g?goalAge():0,s=g?ar.goals[g.against]:null
 c.setTransform(dpr,0,0,dpr,0,0);c.save()
 const amplitude=scene.paused||reducedMotion.matches?0:shake*Math.pow(.84,Math.max(0,ts-shakeAt)*.06)
 if(g&&!reducedMotion.matches){
  const f=clamp(Math.min(age*4.6,scene.delay*2.8),0,1),pan=f*(2-f)
  const z=1+(g.duration===SHORT_GOAL_MS/1000 ? .36 : 1.12)*pan
  const focus=at(s,g.u,-21)
  const shift=(size,p,dir)=>clamp((1-z)*p+pan*(size*(.5+dir*.20)-p),(1-z)*size-pad*z,pad*z)
  c.translate(shift(W,X0+focus.x*R,s.x),shift(H,Y0+focus.y*R*Y,s.y))
  c.scale(z,z)
 }
 c.translate((Math.random()-.5)*amplitude,(Math.random()-.5)*amplitude)
 c.drawImage(bg,-pad,-pad,W+2*pad,H+2*pad);c.translate(X0,Y0);c.scale(R,R*Y)
 let balls=scene.balls||Array.from({length:scene.ballCount},(_,i)=>{
  let pos=ballStart(i,scene.ballCount);return [pos.x,pos.y,-1]
 })
 let shots=balls.map((b,index)=>{
  let goal=g||b[8],age=goal?(g?goalAge():1.15-b[7]):0
  let bulge=goal?clamp(age*7,0,1)*(.56+.44*Math.cos((age-.14)*19)*Math.exp(-Math.max(0,age-.14)*3)):0
  let pos=goal?at(ar.goals[goal.against],goal.u,-bulge*46-5):{x:b[0],y:b[1]}
  return {b,index,pos,goal,age,bulge}
 })
 for(const hit of shots)if(hit.goal)net(ar.goals[hit.goal.against],hit.bulge,hit.goal.u)
 fx=fx.filter(f=>ts-f.born<(f.type==='goal'?1200:f.type==='dash'||f.type==='kick'?230:590))
 const captions=[],guards=[]
 particles=reducedMotion.matches?0:18
 for(const f of fx){
  if(f.type==='goal')continue
  f.count=Math.min(particles,f.type==='hit'?(f.local?6:2):f.type==='dash'?2:6)
  particles-=f.count
 }
 for(const f of fx)if(f.type==='goal')sparks(f,captions)
 let figures=ar.posts.map(o=>({p:[o.x,o.y],o}))
 let own
 scene.teams.forEach((t,k)=>{
  let side=ar.goals[k]
  for(let i=0;i<TEAM_SIZE;i++){
   let home=lobby&&(i===1?at(side,0,15):lineup(side))
   let p=lobby?[home.x,home.y,-side.x*10,-side.y*10,0,0,0,0]:scene.p[k*TEAM_SIZE+i]
   if(k===me&&i===0)own=p
   figures.push({p,k,i,t})
  }
 })
 for(let {b,pos,index,goal} of shots){
 let path=trail[index]||[]
 if(goal)path=[]
 if(!lobby&&!goal&&!scene.paused&&!scene.end){
  let tail=path.at(-1)
  if(!tail||dist(tail,pos)>3)path.push({...pos,ts})
 }
 path=trail[index]=path.filter(t=>ts-t.ts<(b[3]?260:130))
 if(b[2]<0&&path.length>1){
  const col=colors[b[5]]||'#ff8b00'
  c.save();c.lineCap='round'
  for(let j=1;j<path.length;j++){
   const a=path[j-1],end=path[j],f=j/path.length
   const length=dist(a,end)
   if(length>100||!length)continue
   const segment=[a.x,a.y,end.x,end.y]
   c.globalAlpha=f*.8
   if(b[3]){
    line(segment,col,32*f)
    line(segment,'#ffe950',18*f)
    const dx=(end.x-a.x)/length,dy=(end.y-a.y)/length
    for(const side of [-1,1]){
     const w=side*12*f
     line([a.x-dy*w,a.y+dx*w,end.x-dy*w,end.y+dx*w],'#fffab5',1.8*f)
    }
   }
   line(segment,'white',(b[3]?10:7)*f)
  }
  c.restore()
 }
 }
 const scale=playerScale()
 for(const {p,o} of figures)if(!o)groundShadow(p,scale)
 // Project the head anchor back into pitch space, including pose and camera.
 let protectHead
 const scoring=!g&&shots.some(s=>s.goal)
 const contacts=fx.some(f=>f.type==='hit'||f.type==='blast')
 if(contacts){
  const inverse=c.getTransform().inverse()
  protectHead=matrix=>{
   const {x,y}=inverse.multiply(matrix).transformPoint({x:0,y:-12})
   guards.push({x,y,w:25*scale,h:25*scale/Y})
  }
 }else if(scoring){
  // No contact animation to track. Reserve the full silhouette without
  // reading a separate canvas transformation for every athlete.
  for(const {p} of figures)if(p)guards.push({x:p[0],y:p[1]-42*scale/Y,w:29*scale,h:54*scale/Y})
 }
 if(scoring||contacts){
  const safe=Math.max(22,16/R)
  for(const {pos} of shots)guards.push({...pos,w:safe,h:safe/Y,ball:true})
  if(own&&globalThis.lcPersonal?.mark!==false){
   const h=(own[4]||own[5]?62:112)*scale+(scene.teams[me].charge>.05?6:0)
   guards.push({x:own[0],y:own[1]-h/Y,w:22,h:24/Y})
  }
 }
 figures.sort((a,b)=>a.p[1]-b.p[1])
 for(const {p,k,i,t,o} of figures){
  if(o)obstacle(o)
  else{
   player(p,k,i,t,lobby,protectHead)
   if(i===0&&k!==me&&t.c>=2)playerLabel(p,t,false,lobby)
  }
 }
 for(const f of fx)if(f.type!=='goal')sparks(f,captions,guards)
 if(own&&!lobby)actionRing(own)
 if(own)playerLabel(own,scene.teams[me],true,lobby)
 for(let {b,pos,goal,bulge} of shots){
 c.save();c.translate(pos.x,pos.y);c.scale(1,1/Y)
 if(goal&&!g){
  // Only live balls keep the football silhouette, even with ball marking on.
  c.scale(1/R,1/R)
  oval(0,0,9,9,ink,'#ffde45',2)
  line([-5,0,-1,4,5,-4],'#ffde45',2.5)
  c.restore();continue
 }
 let rad=clamp(10/R,8,14)*(goal?1+bulge*.68:1)
 if(b[3]||goal||b[4]){glow(0,0,47,'#ffce17');oval(0,0,rad+4,rad+4,null,'#fffd88',2)}
 oval(1,5,rad+2,rad*.66,'#061b2b88')
 if(!goal&&(scene.num>=5||R<.8))oval(0,-2,rad+1.6/R,rad+1.6/R,'#fffce1',ink,1.5/R)
 football(0,-2,rad,lobby?0:ts*.013)
 if(!lobby&&!goal&&me>=0&&b[2]===me*TEAM_SIZE){
  const r=rad+4/R
  for(const dir of [-1,1]){
   const bracket=[dir*r,-2-r*.55,dir*(r+3/R),-2,dir*r,-2+r*.55]
   line(bracket,ink,5/R);line(bracket,lime,2.5/R)
  }
 }
 if(globalThis.lcPersonal?.ball)oval(0,-2,rad+5,rad+5,null,'#ffe774',2.5)
 c.restore()
 }
 c.restore()
 if(lobby)return
 if(!g&&scene.ballCount===1&&scene.b[3]&&!reducedMotion.matches) speedLines(shots[0].pos,scene.b[5])
 if(scoring)goalLabels(shots,guards)
 else goalSpots.length=0
 if(cin&&!g&&!scene.paused){
  if(tick-cin.born>320)cin=null
  else if(!reducedMotion.matches)ribbon(null,(tick-cin.born)/1000)
 }
 if(g){
  if(!ribbon(g,age)){
   const size=Math.min(W*.135,H*.17)
   headline(g.k<0?'EIGENTOR!':(g.reb?'ABSTAUBER!':'TOR!')+' +'+g.points,W/2,H*.48,W*.86,size,'#ffdf23')
   word(scene.teams[g.against].name+' −1',W/2,H*.48+size*.76,Math.max(14,size*.24),'white',5,'bold')
  }
 }else if(scene.delay>.8&&faces.every(p=>imageFor(p).naturalWidth))faceOff()
 else if(scene.delay>0)word(scene.delay<=.72?'LOS!':Math.ceil(scene.delay),W/2,H/2,Math.min(105,W*.18),lime,8)
 onProbeDraw?.(scene)
}
let onProbeDraw
export function observeProbeDraw(fn){onProbeDraw=fn}
requestAnimationFrame(draw)

function setFrame(next,id,reset,joining=false) {
 pausedView=''
 const previous=!reset&&scene?.p&&me>=0?tackleBlock():null
 if(reset){
  mark=joining?next.ev?.at(-1)?.[0]||0:0
  fx=[];trail=[];cin=null;shake=0;contactSounds.length=0
  pending=pulse=null
 }
 if(!scene||scene.num!==next.num||next.teams.some((t,k)=>t.face!==scene.teams[k]?.face)){
  faces=teamPortraits(next.teams)
  faces.forEach(imageFor)
 }
 scene=next;me=scene.teams.findIndex(t=>t.id===id)
 if(!next.p||me<0||next.paused||next.end||next.delay>0){pending=pulse=null;return}
 const ack=next.teams[me].ack,block=tackleBlock(),born=performance.now()
 if(previous&&previous!=='wait'&&!block)pulse={born,kind:'ready'}
 if(joining&&ack)pressId=ack[0]
 if(pending&&!pending.confirmed&&ack?.[0]===pending.id){
  if(ack[1])pulse={born,kind:'start'}
  else if(block&&(pending.tackle||block==='stun'))pulse={born,kind:'blocked'}
  // A shot gets only the neutral press cue. Its launch belongs to the ball state.
  if(ack[1]||pending.tackle||block==='stun')pending=null
  else pending.confirmed=true
 }
 if(pending&&born-pending.born>350)pending=null
}
function playEvents(audioFX){
 const contacts=[]
 for(const e of scene.ev)if(e[0]>mark){
  mark=e[0]
  addFX(e)
  if(['hit','blast','dash'].includes(e[1]))contacts.push(e)
  else audioFX(e[1])
 }
 if(!contacts.length)return
 // Spend the sound and particle budgets on personal contacts first.
 const now=performance.now()
 while(contactSounds.length&&now-contactSounds[0]>=120)contactSounds.shift()
 const priority=f=>Number(f.local)*4+(f.type==='hit'&&f.v>1?2:f.type==='hit'||f.type==='blast'?1:0)
 fx.sort((a,b)=>priority(b)-priority(a)||b.born-a.born)
 contacts.sort((a,b)=>Number(involved(b))-Number(involved(a))||Number(a[1]==='dash')-Number(b[1]==='dash'))
 for(const e of contacts){
  if(contactSounds.length>=2)break
  // Leave room for a hit shortly after the lunge.
  if(e[1]==='dash'&&contactSounds.length)continue
  audioFX(e[1],involved(e))
  contactSounds.push(now)
 }
}
export { $, scene, me, faces, setFrame, playEvents }
