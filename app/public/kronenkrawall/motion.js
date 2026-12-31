import {texture,fighter,structure,spellEffect,villageScale,worldScale,troopBody} from './art.js'
import {heroBody,heroLift} from './champion-art.js'
import {sheets} from './motion-data.js'
import {width} from './defense.js'
import {flightTime} from './rules.js'

const turn=2*Math.PI
const clamp=f=>Math.max(0,Math.min(f,1))
export function prepareBattle(){
 for(const name of ['flag','spark','blast','smoke','ice','rock','arrow','fire','magic','ball','crater','cracks','beam','aura','frost','snow','u12'])texture('motion/'+name+'.webp')
}
function frame(c,key,tag,f,x,y,w,center=false){
 const sheet=sheets[key]
 if(!sheet)return false
 const img=texture('motion/'+key+'.webp')
 if(!img.naturalWidth)return false
 const {size,cols,seq}=sheet,[start,count]=seq[tag]
 const i=start+Math.min(count-1,Math.floor(count*clamp(f)))
 c.drawImage(img,i%cols*size,Math.floor(i/cols)*size,size,size,
  x-w*(center?.5:sheet.x),y-w*(center?.5:sheet.y),w,w)
 return true
}
// The archive's flag has a separate mast and a seven-pose cloth loop.
// Reuse each dyed strip across the keep, islands and world map.
const banners=new Map()
const flagWidth=108,flagHeight=140
function bannerStrip(img,color){
 const {size,cols,seq}=sheets.flag,[start,count]=seq.idle
 const strip=document.createElement('canvas')
 strip.width=flagWidth*count;strip.height=flagHeight
 const c=strip.getContext('2d',{willReadFrequently:true})
 for(let j=0;j<count;j++){
  const i=start+j
  c.drawImage(img,i%cols*size+70,Math.floor(i/cols)*size+6,60,54,
   j*flagWidth+10,6,94,68)
 }
 // Preserve the dark creases and the reflected light along the upper hem.
 const pixels=c.getImageData(0,0,strip.width,76),p=pixels.data
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue
  const light=(p[i]+2*p[i+1]+p[i+2])/4
  const shade=Math.min(1,light/187),glint=Math.max(0,light-187)/100
  for(let k=0;k<3;k++)p[i+k]=rgb[k]*shade+(255-rgb[k])*glint
 }
 c.putImageData(pixels,0,0)
 for(let j=0;j<count;j++)c.drawImage(img,54,0,32,140,j*flagWidth,0,28,140)
 if(banners.size>=24)banners.delete(banners.keys().next().value)
 banners.set(color,strip)
 return strip
}
export function flag(c,x,y,height,color,time){
 const img=texture('motion/flag.webp')
 if(!img.naturalWidth)return
 const strip=banners.get(color)??bannerStrip(img,color)
 const [,count,ms]=sheets.flag.seq.idle
 const i=Math.floor(time%ms*count/ms),scale=height/132
 shadow(c,x,y,height*.32)
 c.drawImage(strip,i*flagWidth,0,flagWidth,flagHeight,
  x-14*scale,y-height,flagWidth*scale,flagHeight*scale)
}
function particle(c,key,f,x,y,w,alpha=1,angle=0){
 c.save();c.globalAlpha*=clamp(alpha);c.translate(x,y);c.rotate(angle)
 frame(c,key,'idle',f,0,0,w,true)
 c.restore()
}
// The footprint lies on the ground, while light shafts and ice rise vertically.
export function fieldArt(c,k,x,y,z,radius,ms,reduced){
 const r=z*radius*Math.SQRT2
 const phase=reduced?.42:(ms%1200)/1200
 const floor=['crater',null,null,'cracks','aura','snow'][k]
 if(floor){
  c.save();c.translate(x,y);c.scale(1,.54)
  particle(c,floor,phase,0,0,r*2.15,k<4?.81:.59+.15*Math.sin(phase*turn))
  c.restore()
 }else{
  const heal=k===1,key=heal?'beam':'frost'
  for(let i=0;i<8;i++){
   const a=i*2.4,d=r*Math.sqrt((i+.5)/8)*.9
   const f=reduced?.58:(ms/sheets[key].seq.idle[2]+i*.37)%1
   const h=Math.min(z*2.2,r*.76)
   particle(c,key,f,x+Math.cos(a)*d,y+Math.sin(a)*d*.54-h*(heal?.4*f:.21),h,
    heal?.72*Math.sin(Math.PI*f):.78+.17*Math.sin(phase*turn+i))
  }
 }
}
function glow(c,x,y,r,color,alpha=1){
 c.save();c.globalAlpha*=clamp(alpha)
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#ffffe9');g.addColorStop(.26,color);g.addColorStop(1,color+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
}
function shadow(c,x,y,w){
 c.fillStyle='#182a244f';c.beginPath();c.ellipse(x,y,w*.36,w*.13,0,0,turn);c.fill()
}
export function facing(dx,dy){
 const sx=dx-dy,sy=(dx+dy)*.5
 const slope=sy/Math.max(.00001,Math.abs(sx))
 return {left:sx<0,view:slope<-.4142?0:slope>.4142?2:1,angle:Math.atan2(sy,sx),
  turret:(Math.round(Math.atan2(dy,dx)*8/turn)+8)%8}
}

// phase is negative during windup, zero on release, positive during recovery.
// The source action frame varies by weapon and even by archer viewing angle.
export function actor(c,k,x,y,tile,face,time,walk=false,phase=null){
 const {view,left,angle}=face,key='u'+k,s=sheets[key]
 const scale=worldScale(tile)
 const w=s.span*s.factor*scale
 const attacking=phase!=null
 const tag=(attacking?'attack':walk?'walk':'idle')+view
 const [, ,ms,hit]=s.seq[tag]
 const f=attacking?(phase<=0?(1+phase)*hit:hit+phase*(1-hit)):(time%ms)/ms
 if(walk&&k<9){
  const dust=Math.min(tile*1.6,troopBody(k).width*scale)
  const step=(time%370)/370
  particle(c,'smoke',step*.6,x-Math.cos(angle)*dust*step*.48,y-dust*step*.16,dust*(.17+.28*step),.35*(1-step))
 }
 c.save();c.translate(x,y)
 // The catapult exports face the opposite way to the other troops.
 if(left!==(k===7))c.scale(-1,1)
 if(k===11&&attacking){
  // The dragon uses the same wing cycle for flight and attack.
  const thrust=1-Math.abs(phase)
  // Rotate around the ground pivot to keep the baked shadow in place.
  c.rotate(.09*thrust)
 }
 if(!frame(c,key,tag,f,0,0,w))fighter(c,k,0,0,tile,time,walk)
 c.restore()
}
export function building(c,b,x,y,z,time,shot,now,reduced,busy=false,links=0){
 const {k,l}=b,buildingUp=b.until&&!b.repair,ruin=b.repair||(!b.hp&&!b.until)
 const w=z*(k===16?1.62:k===18?1.32:1.75)
 const key='b'+k+'-'+l,s=sheets[key]
 const idle=time?time+b.x*391+b.y*59:0
 const {angle=0,turret=0}=shot?.face??{}
 const age=shot?now-shot.at:Infinity
 const kick=reduced?0:Math.sin(Math.PI*clamp(age/230))*.065*w
 let drawn=false
 if(s&&!ruin&&!buildingUp&&!(busy&&k===22)){
  const tag=s.seq.wall?'wall':s.seq.aim?'aim':'idle'
  const f=s.seq.wall?links/4:s.seq.aim?turret/8:(idle%s.seq.idle[2])/s.seq.idle[2]
  const scale=villageScale(k,z)
  drawn=frame(c,key,tag,f,x-Math.cos(angle)*kick,y-z-Math.sin(angle)*kick,s.span*scale)
 }
 if(!drawn){
  structure(c,k,x,y,z*(buildingUp?.75:1),l,ruin,false)
  if(k===8&&!ruin&&!buildingUp){
   actor(c,2,x,y-z*(.75+.13*l),z/width(k),shot?.face??facing(1,0),idle,false,
    !reduced&&age<360?age/360:null)
  }
 }
 if(buildingUp&&k!==16){
  const scaffold='build'+(k===0||k===4?k:1)
  frame(c,scaffold,'idle',0,x,y+w*.32,w/sheets[scaffold].body)
  if(k!==17&&k!==18){
   const [,,ms,hit]=sheets.u12.seq.attack1
   const phase=reduced?0:idle%ms/ms,f=(phase+1-hit)%1
   const tile=z/width(k),worker=sheets.u12
   const size=worker.span*worker.factor*worldScale(tile)
   frame(c,'u12','attack1',phase,x-w*.26,y+w*.25,size)
   if(!reduced&&f<.45)particle(c,'spark',f*2,x-w*.26+tile*.65,y+w*.25-tile*(.38+f),tile,1-2*f)
  }
 }
 if(reduced||ruin||buildingUp)return
 if(k===19)glow(c,x,y-w*.15,w*(.28+.024*Math.sin(idle/90)),'#ff912a',.48)
 if(k===0&&l<=3){
  const f=(idle%1600)/1600
  particle(c,'smoke',.4+f*.55,x-w*(.04+f*.14),y-w*(.61+f*.31),w*(.12+.14*f),.46*(1-f))
 }
 if((k===9||k===23)&&age<390){
  const f=age/390,d=k===9?.12+.084*l:.15
  const a=x+w*d*Math.cos(angle),b=y-w*(k===9?.2:.39)+w*d*Math.sin(angle)
  glow(c,a,b,w*.44,'#ffa41e',1-3*f)
  particle(c,'smoke',f,a,b-w*f*.4,w*(.3+.36*f),1-f)
 }
}
export function burning(c,x,y,w,time){
 for(let j=0;j<2;j++){
  const f=(time/1180+.5*j)%1,a=x+w*(j?.13:-.13)
  particle(c,'smoke',f,a+w*f*.16,y-w*(.4+f*.66),w*(.33+.36*f),.86)
  particle(c,'blast',f,a,y-w*(.25+.09*j),w*(.36+.08*Math.sin(16*f)),.91)
 }
}
export function shellBall(c,x,y,z,f){
 particle(c,'smoke',f*.55,x,y,z*.66,.5)
 glow(c,x,y,z*.4,'#ff7700')
 particle(c,'ball',0,x,y,z*.38)
}
function burst(c,x,y,w,f,id,fire){
 if(fire){
  particle(c,'smoke',f,x,y-w*f*.37,w*(.75+f),.88)
  particle(c,'blast',f,x,y-w*f*.22,w*(.76+f*.55),1-f*f)
  glow(c,x,y,w*.54,'#ff9721',1-f*2)
 }else glow(c,x,y,w*.48,'#ffd961',1-f)
 for(let j=0;j<(fire?9:5);j++){
  const dir=j*2.4+id,d=w*f*(.4+.12*(j%4))
  const a=x+Math.cos(dir)*d,b=y+Math.sin(dir)*d*.48-w*f*(1-f)*(j%3+.5)
  particle(c,fire&&j%2?'rock':'spark',f,a,b,w*(fire&&j%2?.13:.26),1-f*f,dir+f*7)
 }
}
const colors=['#ff622a','#52ffa6','#74dfff','#ffa15c','#ed4f83','#568aff']
function hitHeight(k,skin,tile){
 const {top,bottom}=skin?heroBody(skin):troopBody(k)
 return (top+bottom)*.5*worldScale(tile)+(skin&&k>=9?heroLift(tile):0)
}
export function combat(c,data,elapsed,pos,tile,reduced){
 const [,x,y,a,b,k,id,,source,victim,attackerSkin,targetSkin]=data
 const z=tile*1.78
 const [X,Y]=pos(x,y),[A,B]=pos(a,b)
 if(reduced){
  if(elapsed<260)glow(c,A,B,z*(k>=10?1.6:.62),colors[k-10]||'#ffcb67',.7)
  return
 }
 if(k>=10){
  const f=clamp(elapsed/850),color=colors[k-10]
  if(f===1)return
  c.save();c.globalAlpha=1-f*f
  c.beginPath();c.ellipse(A,B,z*(1+3*f),z*(.54+1.62*f),0,0,turn)
  c.fillStyle=color+'60';c.fill();c.strokeStyle=color;c.lineWidth=2;c.stroke()
  c.restore()
  if(k===10||k===13)burst(c,A,B,z*2.1,f,id,k===10)
  else for(let j=0;j<9;j++){
   const angle=j*turn/9+f,r=z*(.68+f*2.5),u=A+r*Math.cos(angle),v=B+.54*r*Math.sin(angle)-z*f
   if(k===12)particle(c,'ice',f,u,v,z*.76,1-f*f)
   else glow(c,u,v,z*.3,color,1-f*f)
  }
  spellEffect(c,k-10,A,B,z,f)
  return
 }
 if(k===4||source===-19||k===5||k===6){
  const f=clamp(elapsed/(k===6?520:760))
  if(f<1)burst(c,A,B-z*.17,z*(k===6?1.35:2.24),f,id,k!==6)
  return
 }
 const from=Y-(source!=null&&source>=0?hitHeight(source,attackerSkin,tile):
  z*(source===-9?2.07:source===-1?1.82:source===-16?2.8:source===-10?.68:.5))
 const to=B-(victim!=null?hitHeight(victim,targetSkin,tile):z*.44)
 const flight=k===0?0:flightTime(x,y,a,b)
 const angle=Math.atan2(to-from,A-X)
 const frost=source===-16,heal=k===3,arrow=k===1||source===2||source===-1
 const color=heal?'#52ffa6':frost?'#8defff':'#ffb431'
 if(elapsed<flight){
  const f=elapsed/flight,arc=z*(source===7?4.8:arrow?1.8:.62)
  const u=X+(A-X)*f,v=from+(to-from)*f-arc*f*(1-f)
  const dir=Math.atan2(to-from-arc*(1-2*f),A-X)
  if(arrow)particle(c,'arrow',0,u,v,z*.74,1,dir+Math.PI/2)
  else if(source===-10||source===7)particle(c,'ball',0,u,v,z*.38)
  else{
   glow(c,u,v,z*.44,color)
   if(!heal&&!frost)particle(c,source===11?'fire':'magic',f,u,v,z*1.02,1,dir-Math.PI/2)
  }
  return
 }
 const f=clamp((elapsed-flight)/350)
 if(f===1)return
 if(frost||heal){
  glow(c,A,to,z*.85,color,1-f)
  if(frost)particle(c,'ice',f,A,to,z*1.55)
 }else{
  burst(c,A,to,z*(arrow?.62:1),f,id,false)
  if(k===0){
   c.save();c.translate(A,to);c.rotate(angle);c.globalAlpha=1-f
   c.beginPath();c.arc(-z*.58,0,z*.64,-1.3+f,1.3+f)
   c.strokeStyle='#fff9ce';c.lineWidth=z*.09;c.stroke();c.restore()
  }
 }
}
