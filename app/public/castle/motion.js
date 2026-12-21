// Four 4×8 sprite sheets packed side by side. Each row is a single combatant.
const heroRows=[0,1,2,3,4,5,28,29,30]
const mobRows=[6,7,24,25,26,27,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23]
const gait=[0,1,2,1]
export function spriteRow(a,kind){
 if(kind===0)return heroRows[a.k]
 if(kind===1)return a.role==='healer'?31:mobRows[a.skin]
 return a.k // Companions use knight, druid and skeleton poses.
}

export class Motion{
 tracks=new Map()
 update(team,prev,now){
  const active=new Map()
  for(const group of [team.heroes,team.mobs,team.pets,team.buildings])for(const a of group){
   const track=this.tracks.get(a.id)??{walk:0,facing:1,attack:-Infinity,tower:group===team.buildings}
   const old=prev.get(a.id)??a,dx=a.x-old.x,dy=a.y-old.y
   track.walk=(track.walk+(track.travel||0))%3600
   track.travel=a.dead||a.stun?0:Math.hypot(dx,dy)
   if(dx&&now-track.attack>260)track.facing=Math.sign(dx)
   if(a.dead||a.stun)track.attack=-Infinity
   active.set(a.id,track)
  }
  this.tracks=active
  for(const f of team.fx){
   const track=active.get(f.actor)
   if(!track)continue
   const target=f.to??f
   const origin=f.to?f:prev.get(f.actor)??f
   const dx=target.x-origin.x,dy=target.y-origin.y
   if(dx)track.facing=Math.sign(dx)
   track.attack=now
   track.angle=dx||dy?Math.atan2(dy,dx):track.facing<0?Math.PI:0
   track.color=f.color
  }
 }
 unit(c,img,a,kind,x,y,size,alpha,now){
  const t=this.tracks.get(a.id),row=spriteRow(a,kind)
  const flying=kind===1&&(a.k===4||a.skin===10)
  const phase=flying?now/135+a.id:(t.walk+t.travel*alpha)/(kind===0?18:12)
  const walking=!a.stun&&(flying||t.travel>0)
  const age=a.constructing?now%500:Math.max(0,now-t.attack),attack=age<265&&!a.stun
  const frame=attack||a.aim?3:walking?gait[Math.floor(phase)%4]:1
  const column=Math.floor(row/8)*4+frame
  // Plant the feet on the passing pose and shift weight into a strike.
  const stride=walking&&!flying?Math.max(0,Math.cos(phase*Math.PI))*size*.045:0
  const thrust=attack?Math.sin(Math.PI*Math.sqrt(age/265))*size*.17:0
  const scale=size*1.14
  c.save()
  c.translate(Math.round(x+Math.cos(t.angle??0)*thrust),Math.round(y-stride+Math.sin(t.angle??0)*thrust))
  c.scale(t.facing,1)
  c.drawImage(img,column*128,row%8*128,128,128,-scale*.5,-scale*.85,scale,scale)
  c.restore()
 }
}

function glow(c,x,y,r,color,strength){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#fffada');g.addColorStop(.28,color);g.addColorStop(1,color+'00')
 c.save();c.globalAlpha=strength;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
}

// Draw a fixed masonry base and a separate, pivoting weapon in local sprite space.
function launcher(c,k,angle,recoil){
 c.fillStyle='#191525';c.beginPath();c.ellipse(0,4,31,11,0,0,2*Math.PI);c.fill()
 c.fillStyle='#856046';c.beginPath();c.ellipse(0,2,27,8,0,0,2*Math.PI);c.fill()
 c.rotate(angle);c.translate(-recoil*13,0)
 if(k===1){
  c.fillStyle='#151321';c.fillRect(-16,-16,57,32)
  c.fillStyle='#45506d';c.fillRect(-14,-13,54,24)
  c.fillStyle='#9eaccb';c.fillRect(-14,-11,52,5)
  c.fillStyle='#272942';c.fillRect(-14,4,52,6)
  for(const x of [-10,26]){
   c.fillStyle='#804322';c.fillRect(x,-16,7,32)
   c.fillStyle='#ffc947';c.fillRect(x,-16,5,27)
   c.fillStyle='#fff0a5';c.fillRect(x,-11,5,6)
  }
  c.fillStyle='#b9c9e8';c.fillRect(39,-16,5,32)
  c.fillStyle='#111325';c.fillRect(41,-12,4,24)
 }else{
  c.strokeStyle='#e2dbaf';c.lineWidth=2;c.beginPath();c.moveTo(7,-33)
  c.lineTo(-16+recoil*20,0);c.lineTo(7,33);c.stroke()
  for(const [color,width] of [['#241622',10],['#bc7634',6],['#ffcd72',2]]){
   c.beginPath();c.moveTo(7,-33);c.quadraticCurveTo(41,0,7,33)
   c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  c.fillStyle='#392228';c.fillRect(-19,-8,55,16)
  c.fillStyle='#b47739';c.fillRect(-16,-6,50,12)
  c.fillStyle='#ffcb53';c.fillRect(-9,-7,7,14)
  if(recoil<.5){
   c.fillStyle='#e5edf8';c.fillRect(-14,-2,59,4)
   c.beginPath();c.moveTo(49,0);c.lineTo(36,-7);c.lineTo(36,7);c.fill()
  }
 }
}
export function towerMotion(c,img,b,size,track,now){
 const k=b.k,sx=k%4*128+2,sy=Math.floor(k/4)*128+2
 const age=Math.max(0,now-track.attack),angle=track.angle??-.6
 const recoil=age<330?Math.sin(Math.PI*Math.sqrt(age/330)):0
 const pulse=.5+.5*Math.sin(now*.004+b.id)
 c.save();c.translate(b.x,b.y);c.scale(size/124,size/124)
 const base=-102
 if(k===1||k===6){
  c.drawImage(img,sx,sy+54,124,70,-62,base+54,124,70)
  c.save();c.translate(0,-52);launcher(c,k,angle,recoil);c.restore()
 }else{
  c.drawImage(img,sx,sy,124,124,-62,base,124,124)
  if(k>=2&&k<=5){
   const color=['#6beaff','#ffe965','#9bf237','#ce77ff'][k-2]
   const spin=now*.003+b.id
   glow(c,0,-74,24+10*pulse+recoil*28,color,.38+.32*pulse)
   for(let j=0;j<3;j++){
    const a=spin+j*2*Math.PI/3
    c.fillStyle=color;c.fillRect(Math.cos(a)*32-3,-74+Math.sin(a)*13,5,5)
   }
  }else if(k>=7){
   const color=['#ffc636','#fe8941','#96ffff','#fff197','#ffc540','#7bbaff','#ff9433','#9d93ff','#ffbf5b'][k-7]
   glow(c,0,-53,18+pulse*12,color,.27+pulse*.26)
   if(k<=12)for(let i=0;i<3;i++){
    const u=(now/1450+i/3+b.id*.14)%1
    c.globalAlpha=Math.sin(u*Math.PI);c.fillStyle=color
    c.fillRect(Math.sin(i*12+b.id)*32,-22-u*70,4,6)
   }
  }else{
   // The archer moves between the watchtower windows.
   c.fillStyle='#ffe493';c.fillRect(30*Math.cos(angle)-4,-48+Math.sin(angle)*9,7,8)
  }
 }
 if(age<230){
  const u=age/230,dir=Math.cos(angle),rise=Math.sin(angle)
  const length=k===1||k===6?42:27
  const x=dir*length,y=(k>=2&&k<=5?-74:-52)+rise*length
  glow(c,x,y,32*(1-u)+8,track.color,1-u)
  c.globalAlpha=1-u;c.fillStyle=k===1?'#ffe9a8':track.color
  for(let i=-2;i<=2;i++){
   const a=angle+i*.24
   c.fillRect(x+Math.cos(a)*u*45,y+Math.sin(a)*u*45-u*9,6,5)
  }
 }
 c.restore()
}
