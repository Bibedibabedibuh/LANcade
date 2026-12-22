import {makeClassic} from './classics.js'
import {advanceStride} from './characters.js'
import {tracks,themed} from './tracks.js'
// Metres, positive Y up. Both branches share physical X and the same gates.
// Geometry (including moving surfaces) is shared by simulation, prediction and drawing.
export const LENGTH=780, GATES=[150,300,450,630], HZ=60, DT=1/HZ
export const PACK_COOLDOWN=210
// SMW US, bank 00. $D535 speeds, $D345 acceleration, $D2CD friction,
// $D2BD normal/spin pairs, $D7A5 gravity, $D96A P-meter. Keep the 60 Hz
// steps but scale the axes separately for the race's gaps and headroom.
const X_UNIT=1/6,Y_UNIT=1/9
// One unit of velocity in bank 00 advances 1/16 of a pixel per frame.
export const PX=HZ/(16*X_UNIT),PY=HZ/(16*Y_UNIT)
export const TILE_W=16/PX,TILE_H=16/PY
export const bodyHeight=p=>((p.big?28:16)+(p.riding?12:0))/PY
// $01:F314 / F332: extend 3 px each tick, wait eight ticks, retract by four.
export const tongueLength=age=>age>=8&&age<35?Math.min(3*(age-7),33,33-4*Math.max(0,age-26)):0
export const vineHeight=(s,a)=>Math.max(0,Math.min((s.t-s.opened[a.id])/PY,a.vineTop-a.y))
export const RUN=36*X_UNIT, SPRINT=48*X_UNIT, P_MAX=112
const JUMP=[80,82,85,87,90,92,95,97]
const SPIN=[74,76,78,80,82,85,87,90]
export const stompSpeed=held=>(held?88:48)*Y_UNIT
const speedByte=v=>Math.floor(v/X_UNIT+1e-8)
function launch(v,spin){
  const tier=Math.min(7,Math.abs(speedByte(v))>>3)
  return (spin?SPIN:JUMP)[tier]*Y_UNIT
}
export const FLOWER=9
export const ITEMS=['','Superstern','Grünpanzer','Sternschild','P-Schalter']
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export const active=(s,b)=>s.switches[b.i]?.end>s.t && s.switches[b.i].open<=s.t
export function height(s,p,x){
  if(p.profile){
    const points=p.profile
    for(let j=1;j<points.length;j++){
      const [u,h]=points[j]
      if(x>u)continue
      const [left,base]=points[j-1]
      return base+(h-base)*clamp((x-left)/(u-left),0,1)
    }
    return points.at(-1)[1]
  }
  if(p.kind==='slope'){
    const u=(x-p.a)/(p.z-p.a)
    return p.y*clamp(Math.min(u,1-u)/(p.ramp??.5),0,1)
  }
  if(p.kind==='ghost')return p.y+.55*Math.sin(s.t/35+p.a*.8)
  if(p.kind==='swing')return p.y+.9*Math.sin(s.t/37+p.b.i+(x-p.a)*.18)
  if(p.kind==='rail'){
    const k=s.switches[p.b.i]
    return p.y+clamp((x-p.a)/(p.z-p.a),0,1)*1.48*(k?clamp((s.t-k.open)/21,0,1)*clamp((k.end+21-s.t)/21,0,1):0)
  }
  if(p.kind==='lift')return 1.6+1.25*Math.sin(s.t/48+p.b.i)
  if(p.kind==='piston')return 1.4+1.08*Math.sin(s.t/31+p.y)
  if(p.kind==='secret'){
    const u=clamp((x-p.a)/(p.z-p.a),0,1)
    if(p.b.kind==='antenna')return p.y+.58*Math.sin(Math.PI*u)
    if(p.b.kind==='clock')return p.y-4*u
    return p.y+.5*Math.sin(2*Math.PI*u)
  }
  return p.y
}
// A patrol has a constant walking speed and turns at a physical boundary.
// Pausing the local clock lets a stunned enemy wake up at the same spot.
export function foeX(e,t,s){
  if(e.type!=null)return s?.actors?.[e.id]?.x??e.x
  const u=(Math.max(0,t-(s?.pause?.[e.id]||0))*e.speed/60+e.phase)%(2*e.span)
  return e.min+Math.abs(e.span-u)
}
export const switched=s=>s.pStart<=s.t&&s.t<s.pUntil
export const coinTaken=(p,id)=>p.seen?.has(id)||p.taken?.includes(id)
export function solid(s,a,p){
  if(a.kind==='bonus'&&(s.spentCoins?.[a.bonus]||switched(s)&&s.props&&s.opened[a.bonus]!=null))return false
  if(a.kind==='turn')return !(s.turns?.[a.id]>s.t)
  if(a.kind==='coin')return switched(s)&&!coinTaken(p,a.coin)
  if(a.kind==='crate')return !switched(s)
  if(a.kind==='secret')return p.openPath===a.b.i
  if(a.kind==='bridge')return active(s,a.b)||p.floor===a.id
  return true
}
export const foeY=(e,x)=>e.ramp?height(null,e.ramp,x):e.y??0

export const fanOn=t=>t%180<135
function makeCourse(track){
if(track.classic!=null)return makeClassic(track,TILE_W,TILE_H,FLOWER)
const {plan}=track
const blocks=[],surfaces=[],holes=[],chips=[],packs=[],enemies=[],bonuses=[]
let mushrooms=0
const blockAt=x=>blocks[clamp(Math.floor(x/30),0,plan.length-1)]
for(const [i,kind] of plan.entries()){
  const x=i*30,b={x,i,track:track.id,kind,parts:[],gaps:[],foes:[],high:false}
  blocks.push(b)
  function add(a,z,y=0,type='floor',speed=0){
    if(type==='pipe'||type==='crate'){
      const half=type==='pipe'?TILE_W:Math.max(1,Math.round((z-a)/TILE_W))*TILE_W/2
      a=(a+z)/2-half;z=a+2*half
      if(type==='crate')y=Math.max(1,Math.round(y/TILE_H))*TILE_H
    }
    const p={id:surfaces.length,a:x+a,z:x+z,y,kind:type,speed,b}
    b.parts.push(p);surfaces.push(p)
  }
  function base(...gaps){
    let a=i?0:-6
    for(const [l,r] of gaps){
      add(a,l)
      const gap={a:x+l,z:x+r}
      holes.push(gap);b.gaps.push(gap)
      a=r
    }
    add(a,i===25?38:30)
  }
  function foe(at,kind,radius){
    const danger=kind==='spiny'
    const e={id:enemies.length,x:x+at,kind,danger,radius}
    enemies.push(e);b.foes.push(e)
  }
  // A continuous floor profile. No collision seams between the incline,
  // plateau and run-out, even when travelling back up the course.
  function contour(index,...points){
    const floor=b.parts.filter(a=>a.kind==='floor')[index]
    const profile=points.map(([u,h])=>[x+u,h])
    if(profile[0][0]>floor.a)profile.unshift([floor.a,0])
    if(profile.at(-1)[0]<floor.z)profile.push([floor.z,0])
    floor.profile=profile
  }
  function coin(u,y,dragon=false){
    chips.push({id:chips.length,x:x+u,y,dragon})
  }
  function line(u,y,count,dx=1.05,dy=0){
    for(let n=0;n<count;n++)coin(u+n*dx,y+n*dy)
  }
  function dragon(u,y){coin(u,y,true)}
  // Sample the held jump at running pace, including gravity on frame one.
  function trail(start,y=0,steps=[10,20,30,40,50]){
    const impulse=launch(RUN,false)
    for(const n of steps){
      coin(start+n*DT*RUN,y+.65+DT*(n*impulse-3*Y_UNIT*n*(n+1)/2))
    }
  }
  function arc(at,w=6,y=0){
    for(let n=1;n<4;n++)chips.push({id:chips.length,x:x+at+n*w/4,y:y+.65+Math.sin(n*Math.PI/4)*(w===6?2:.55)})
  }
  // D = air jump, R/L = kick off the right/left plate. The trail is a clue,
  // not a set of mandatory pickups. Each runner opens their own folded path.
  function secret(name,order,launch,right,left,y,trail){
    b.high=true
    b.secret={name:track.names?.[kind]||name,order,launch,trail}
    b.walls=[right,left].map(([at,low,high],j)=>({x:x+at,low,high,side:j?-1:1}))
    add(right[0],24.9,y,'secret',18)
  }
  function hill(a,z,h,ramp=.5){
    add(a,z,h,'slope')
    b.parts.at(-1).ramp=ramp
  }
  function drag(a,z){
    add(a,z,0,'drag',-3)
  }
  switch(kind){
    case 'intro':
      base();add(14,15.2,.43,'crate');arc(13,3,.2)
      // A clear runway, one low hurdle, then a grassy staircase with a safe run-out.
      contour(0,[16,0],[20.8,1.6],[23.2,1.6],[26.4,.8],[28,0])
      add(20,23.2,3.9,'roof');add(24,27.2,5.1,'roof')
      line(21,4.65,2);line(24.8,5.85,2)
      foe(22,'goomba',1.45)
      break
    case 'training':
      base();add(6,11,1.3,'roof');add(14,21,1.3,'roof',2)
      b.high=true;add(8,22,3.85,'express',4)
      trail(3);line(10,4.6,3);dragon(15.6,4.8);line(18,4.6,3)
      foe(24.8,'koopa',1.4)
      break
    case 'fan':
      base([17,20.4]);b.high=true
      add(8,10,0,'fan');add(12,16,3.8,'cap');add(18,23.6,4.2,'cap',2.5)
      hill(21,29,1,.32);foe(12,'galoomba')
      line(9,1.5,3,0,1.1);line(13,4.55,2);trail(15.8)
      break
    case 'rail':case 'cross':
      b.high=true
      base([8,10.4],[11,22])
      add(11,22,-1.45,'trench',-2)
      add(11,22,0,'bridge',2.4)
      add(5,12,1.62,'rail')
      if(i===3){
        add(16,21.6,3.1,'roof',1.8);add(22.8,25.2,1.6,'roof')
        line(17,3.88,4)
      }else if(kind==='cross'){
        add(7,13,4.6,'swing',2);add(15,23,5.25,'zip',5)
        foe(25,'spiny',1.6);line(16,6.1,5,1.35)
      }else{
        add(14,17.2,2.4,'cap');add(18.4,21.6,3.6,'cap');add(22.8,26.8,4.8,'cap',3)
        line(19.2,4.38,2);dragon(24.7,5.75)
      }
      arc(1,6,.32)
      if(kind!=='cross')arc(11,6,3.1)
      break
    case 'spring':
      base([17,20.4]);b.high=true
      add(6,9,0,'spring');add(11,15,3.3,'swing',1);add(16,23,4.3,'zip',4)
      foe(12,'koopa');line(8.7,2.25,3,1,1.1);line(17,5.1,4,1.4);trail(15.7)
      break
    case 'clouds':
      base([17,20.4]);b.high=true
      add(6,9,0,'spring');add(10.4,14.4,3.3,'roof');add(16,20,4.5,'roof');add(22.4,26.4,5.7,'roof',3)
      foe(12,'goomba');line(11.2,4.1,3);line(16.8,5.3,3);line(23.2,6.5,3);trail(15.7)
      break
    case 'mushrooms':
      base([15,18.3]);b.high=true
      add(5.6,9.6,1.6,'cap');add(11.2,14.4,3.2,'cap')
      add(16,20.8,4.8,'cap',2);add(22.4,25.6,3.2,'cap')
      line(6.4,2.4,3);line(12,4,2);line(16.8,5.6,4)
      foe(11.8,'koopa',1.2);trail(13.7)
      break
    case 'lift':
      base([15,18.3]);add(6,12,1,'lift')
      add(14,17,2.5,'roof');add(19,22,3.6,'lift',1);add(24,27,4.7,'roof',4)
      b.high=true;line(14.5,3.32,3);line(24.6,5.5,3,.9)
      break
    case 'snow':
      base([15,18.3]);b.high=true
      contour(0,[3,0],[7,1.6],[10,1.6],[13,.8],[15,.8])
      contour(1,[18.3,.4],[21.5,1.6],[24.8,1.6],[29.6,0])
      add(7,11,3.6,'swing',1);add(13,17,4.4,'swing',2);add(19,24,5.2,'swing',3)
      trail(13.7,.8);line(20,6.1,3,1.25)
      break
    case 'zip':
      base([11,14.4],[21,23.5]);hill(2,10,1.1);add(6,11.6,2.6,'cap');add(12.8,19.2,3.8,'zip',2.5)
      add(16,17.6,.8,'pipe')
      b.high=true;trail(9.8);line(7,3.4,3);line(14,4.6,4)
      break
    case 'pipes':
      // Green pipes on the low road, three ascending grass islands above.
      base();b.high=true
      add(6.4,8,.8,'pipe');add(11.2,12.8,1.5,'pipe');add(17.6,19.2,1.2,'pipe')
      add(22.4,24,.8,'pipe')
      add(9.6,13.6,3.2,'roof');add(15.2,20.8,4.8,'roof',2);add(22.4,25.6,3.2,'roof')
      line(6.8,1.6,2,.8);line(10.4,4,3);dragon(18.4,5.75)
      foe(15.2,'galoomba',1.7);foe(20.8,'koopa',1)
      break
    case 'cave':
      base([9,12.5],[21,24.5]);b.high=true
      add(3,8,1.4,'roof');add(12,19.8,2.2,'roof',3)
      add(9,14.6,4.95,'express',5);add(16,21.6,5.6,'roof',3)
      trail(7.7,0,[10,20,30,40]);trail(19.7);line(10,5.75,4);line(17,6.35,4)
      foe(15,'buzzy',1.5)
      break
    case 'descent':
      // The drop into the stone channel is continuous, with stepping stones above it.
      base();b.high=true
      contour(0,[3.2,0],[7.2,-1.6],[11.2,-1.6],[14.4,-.8],[16,-.8],[20.8,1.6],[23.2,1.6],[26.4,0])
      add(5.6,8.8,1.6,'roof');add(10.4,13.6,2.4,'roof');add(16,20,3.2,'roof',2)
      line(6.4,2.4,3);line(11.2,3.2,2);line(16.8,4,3)
      foe(8.8,'buzzy',1.6);foe(14,'goomba',1.6)
      break
    case 'fort':
      base([8,10.8],[19.2,22.4]);b.high=true
      add(4.8,8,1.6,'roof');add(9.6,12.8,2.4,'roof');add(14.4,17.6,3.2,'roof')
      add(19.2,22.4,4,'roof');add(24,27.2,4.8,'roof',3)
      line(5.6,2.4,2);line(10.4,3.2,2);line(15.2,4,2);line(20,4.8,2)
      // A low catch ledge saves a short hop without connecting the two banks.
      add(18.4,21.6,1.2,'roof')
      foe(13,'goomba',1.3);foe(16.6,'goomba',1.3)
      break
    case 'islands':
      base([8,10.8],[19.2,22.4]);b.high=true
      add(4.8,8,1.6,'roof');add(9.6,13.6,2.4,'swing',1)
      add(15.2,19.2,3.2,'roof');add(20.8,25.6,4,'zip',4)
      trail(6.7,1.6,[10,20,30]);line(16,4,3);line(21.6,4.8,4)
      foe(25,'red',1.7)
      break
    case 'summit':
      base([9,12.5],[21,24.5]);b.high=true
      contour(0,[3,0],[6.2,1.6],[9,1.6])
      contour(1,[12.5,1.2],[15.7,0],[18.6,0],[21,.8])
      add(7.2,11.2,3.6,'roof');add(13.6,18.4,4.8,'express',5);add(20.8,26.4,4,'swing',3)
      trail(7.7,1.6,[20,30,40,50]);trail(19.8,.4);line(14.4,5.6,4)
      foe(16.8,'koopa',1.8)
      break
    case 'boxes':
      base();add(12,14,1,'crate');add(17,19,.7,'crate');foe(24,'red')
      // One-sided kick plates. X is the contact point of the runner's centre.
      b.walls=[{x:x+7.7,low:1.45,high:4.15,side:1},{x:x+4.7,low:2.9,high:5.7,side:-1}]
      b.high=true;add(7.7,24,4.85,'express',14)
      // Converted coins must leave the wall contact point free for the kick.
      arc(4);arc(5,6,4.4);break
    case 'antenna':
      base();drag(10,16);add(11,14,1.35,'roof');add(18,20,.85,'crate');foe(23,'buzzy')
      secret('Funkloch','DRL',2.55,[9,3.15,5.25],[6,5.35,7.85],7.35,
        [[4,2.25],[5.55,2.95,'D'],[7,4.42],[8.65,4.98],[7.5,6.45],[6.36,7.4],[8.25,9.45],[10,10.1]])
      break
    case 'clock':
      base([17,24]);add(17,24,-1.15,'trench',-2)
      add(17,24,0,'bridge',3.4);add(9.4,14,2.1,'roof',1.6)
      add(13,20,1.62,'rail');add(23,26,2.75,'roof',2)
      foe(11,'goomba');arc(14.8,6,.32);arc(9,4,2.3)
      secret('Zeitsprung','RLD',4.15,[7.7,1.45,4.15],[4.7,2.9,5.7],9.08,
        [[5.6,2.35],[7.1,2.94],[6.35,4.42],[5.1,5.52],[6.4,7.4],[8.15,8.48,'D'],[10,10.28],[11.5,10.72]])
      break
    case 'storm':
      base();drag(9,14);add(10.5,15,1.25,'roof');add(16,19,2.55,'roof',2);drag(18,23);foe(21,'spiny')
      add(1.7,5.25,3.15,'catch',7)
      secret('Blitzableiter','RDL',4.65,[8.35,1.5,3.85],[4.05,5.02,7.95],7.3,
        [[6,2.22],[7.7,2.87],[7.1,4.38],[5.8,5.45,'D'],[4.42,6.85],[5.95,9.12],[8.1,10.02]])
      break
    case 'cascade':
      base([17,20.4]);b.high=true
      add(4,6.5,0,'spring');add(9,14.4,3.15,'spring')
      add(15,23,6.35,'roof',5);foe(13,'buzzy');trail(15.7);line(10,4,3);dragon(19.8,7.3)
      break
    case 'subway':
      base([8,24]);b.high=true
      add(8,24,-1.45,'trench',-1.6);add(5.5,10,1.55,'roof')
      add(11.6,16.4,2.5,'swing');add(18,24,3.6,'roof',4)
      line(6.4,2.35,3);line(13,3.5,3);dragon(21.3,4.55);break
    case 'pistons':
      base();b.high=true
      for(let j=0;j<3;j++)add(5+j*5.2,8.5+j*5.2,j*Math.PI,'piston',2)
      add(20,25,3.15,'roof',5);drag(8.5,19);foe(22,'galoomba')
      arc(1.5);arc(16,6,1.65);break
    case 'finish':
      base([10,13.8],[21,25.25]);trail(8.8);trail(19.9)
      add(14.4,17.6,1.6,'roof');add(18.4,21.6,3.2,'roof')
      line(15.2,2.4,2);line(19.2,4,2);line(26.4,.8,3)
      break
    default:themed(b,{base,add,contour,line,trail,dragon,foe,hill})
  }
  if(track.id==='cloud'){
  if(i===7||i===9||i===15||i===19)hill(24.6,29.4,i===9?1.35:1.1,i===19?.33:.5)
  if(i===4)hill(20.1,22.5,.5)
  if(i===6||i===18)hill(26.9,29.9,.65)
  if(i===11)hill(21,29,1.5,.4)
  if(i===16)hill(1,5,1)
  if(i===25)hill(1,7,1,.35)
  if(i===7)add(21.2,22.8,1.25,'pipe')
  if(i===17)add(24.5,26.5,1.25,'pipe')
  if(i===9||i===10||i===15||i===17||i===19||i===21)b.reflect=x+(i===17?27:26)
  }else if(!b.secret&&i%4===2)b.reflect=x+27.5
  // Only solid obstacles and pit edges turn a walker. One-way platforms
  // overhead don't constrain the patrol. Keep a safe margin around gates.
  for(const e of b.foes){
    const floor=b.parts.find(a=>a.kind==='floor'&&a.a<=e.x&&a.z>=e.x)
    const radius=e.radius??(e.kind==='red'?3.5:2.4)
    if(floor.profile)e.ramp=floor
    let min=Math.max(x+1.5,floor.a+.44,e.x-radius),max=Math.min(x+28.5,floor.z-.44,e.x+radius)
    for(const a of b.parts){
      if(a.kind==='pipe'||a.kind==='crate'){
        if(a.z<e.x)min=Math.max(min,a.z+.44)
        if(a.a>e.x)max=Math.min(max,a.a-.44)
      }
      if(a.kind==='slope'&&a.a<max&&a.z>min)e.ramp=a
    }
    e.min=min;e.span=max-min;e.phase=max-e.x
    e.speed={galoomba:1.55,goomba:1.8,buzzy:1.3,koopa:1.6,red:6.5,spiny:1.25}[e.kind]
  }
  // Extra overhead boxes reward jumping. The low lane still has instant
  // pickups for a runner who doesn't want to slow down for a block.
  const spot=kind==='pistons'?26.4:kind==='cross'?27.9:i===0?3.15:3.6
  const prize=track.id!=='cloud'?(i%2===0&&!b.secret?[spot,i%4?1:5]:null):{0:[8,5],2:[4,1],3:[26.4,5],6:[26.8,1],7:[4,5],9:[3.8,1],
    10:[25.9,5],13:[4.5,1],15:[4.5,5],17:[3.5,1],19:[26.4,5],21:[4.5,1],23:[4,5],25:[8,1]}[i]
  if(prize){
    const [at,item]=prize
    add(at-TILE_W/2,at+TILE_W/2,1.25+2*TILE_H,'bonus')
    const a=surfaces.at(-1)
    a.bonus=bonuses.length
    // Alternate fixed flowers with mushroom upgrade blocks on long courses.
    const flower=item===5&&mushrooms++%2===1
    bonuses.push({id:a.bonus,x:x+at,y:a.y,item:flower?FLOWER:item})
    // Break up singles with short block runs. A rotating tile opens
    // a temporary hole for all runners, independent of the prize.
    if([0,2,7,9,13,19].includes(i)){
      for(const side of [-1,1])add(at+TILE_W*(side-.5),at+TILE_W*(side+.5),a.y,'turn')
    }
  }
  // Centre pickups above the feet of a small runner on this route.
  for(const chip of chips)if(chip.x>=x&&chip.x<x+30)chip.y-=.2
  // A blue P-switch makes the coin lines into shared temporary ledges.
  for(const chip of chips)if(!chip.dragon&&chip.x>=x&&chip.x<x+30){
    add(chip.x-x-TILE_W/2,chip.x-x+TILE_W/2,chip.y+TILE_H/2,'coin')
    surfaces.at(-1).coin=chip.id
  }
  for(const a of b.parts.filter(a=>a.kind==='crate')){
    a.coins=[]
    for(const fraction of [.25,.75]){
      const coin={id:chips.length,x:a.a+(a.z-a.a)*fraction,y:a.y/2,brown:true}
      chips.push(coin);a.coins.push(coin.id)
    }
  }
  if(i>=3&&i<25){
    // Keep the launch cue clear and leave an item for the low route.
    packs.push({x:x+(b.secret?8:2),y:kind==='islands'?1.08:.58,item:[1,4,3,2,1,3,2][(i-3)%7],id:packs.length})
    if(i%2===0&&i!==10&&i!==6)packs.push({x:x+27,y:kind==='orchard'?1.03:.58,item:i%4?2:3,id:packs.length})
  }
}
for(const b of blocks)b.chips=chips.filter(a=>a.x>b.x-.5&&a.x<b.x+30.5)
return {...track,length:LENGTH,gates:GATES,blocks,surfaces,holes,chips,packs,enemies,bonuses,blockAt,rails:blocks.filter(b=>b.parts.some(a=>a.kind==='rail'))}
}
export const courses=tracks.map(makeCourse)
const byId=new Map(courses.map(c=>[c.id,c]))
export const courseFor=s=>byId.get(s.track)??courses[0]
// Expose the original course to the standalone artwork generator and route tests.
export const {blocks,surfaces,holes,chips,packs,enemies,bonuses,blockAt,stages}=courses[0]
export const idle=()=>({dir:0,jump:false,use:false})
export function controls(p,input,t){
  if(input.dir&&t>=0)p.tap=input.dir
  if(input.jump&&!p.input.jump)p.buffer=t+7
  if(input.use&&!p.input.use)p.use=true
  p.input=input
}
function stride(p,t,dir,old){
  const ground=p.floor>=0,locked=p.lock>t||p.wall&&p.grip>t
  const forward=dir*speedByte(p.v)>=35
  // Holding a direction includes the run button. Only grounded strides
  // build charge, but a full-speed takeoff can sustain it in the air.
  const charging=!p.input.walk&&(forward&&ground||p.meter===P_MAX&&dir&&(locked||forward))
  p.meter=clamp((p.meter||0)+(charging?2:-1),0,P_MAX)
  if(locked)return
  if(!dir){
    if(ground)p.v-=clamp(p.v,-X_UNIT,X_UNIT)
    return
  }
  const slope=ground&&(old?.kind==='slope'||old?.profile)?Math.sign(height(null,old,p.x)-height(null,old,p.x+dir*.01)):0
  const limit=(p.boost>t?10.4:p.input.walk?20*X_UNIT:p.meter===P_MAX?SPRINT:RUN)+slope*1.35
  const speed=limit*(p.slow>t?p.factor:1)
  const reversing=p.v*dir<0
  if(ground&&reversing&&Math.abs(p.v)>2)p.skid=t
  // $D742 compares the signed high byte before accelerating. At the limit
  // friction applies for a frame, retaining the fractional byte for the next.
  const atLimit=dir*speedByte(p.v)>=Math.round(speed/X_UNIT)
  const accel=atLimit?-1:reversing?(p.input.walk?2.5:5):1.5+slope*.25
  p.v=Math.round((p.v/X_UNIT+dir*accel)*256)/256*X_UNIT
  if(p.slow>t)p.v=clamp(p.v,-speed,speed)
}

// $00:D7C8–D94F. Signed native vertical speed is positive down.
// Forward pumps towards the dive, back towards the lift. The deepest
// descent since the last pull-up sets the upward speed that can be stored.
const fallLimit=[0,16,48,48,56,56,64]
const maxLift=[0,0,0,8,8,8,12,16,56]
const forces=[0,-12,1,3,4,5,6]
function fly(p,t){
  let vy=Math.round(-p.vy/Y_UNIT),phase=p.flight
  if(phase!==1)p.lift=Math.max(p.lift,maxLift[clamp(vy>>3,0,8)])
  const steering=p.input.dir*p.flightDir
  // $D824 distinguishes a held pull from an automatic recovery. While
  // climbing, keep the nose up even if the player already presses forward.
  let mode=vy<0?3:steering>0?1:steering<0?0:phase>=4?3:2
  if(p.target===4)mode=4
  if(t>=p.pump||mode<2&&mode!==p.target){
    if(p.input.walk)mode=4
    const goal=[1,6,3,1,0][mode]
    if(phase!==goal){
      phase+=Math.sign(goal-phase)
      p.pump=t+(p.lift===56?2:8)
    }
  }
  p.target=mode;p.flight=phase
  if(!phase)return false
  let force=forces[phase]
  if(phase===1){
    if(!p.lift||p.v*p.flightDir<=0)force=1
    else if(vy>=0)p.flap=t
    else if(-vy>p.lift)p.lift=0
  }
  p.vy=-(clamp(vy,-56,fallLimit[phase])+force)*Y_UNIT
  return true
}
function airborne(p,t){
  const held=p.input.jump||p.spring||p.lock>t
  if(p.cape&&!p.riding){
    if(p.input.jump&&!(p.float>t))p.float=t+16
    if(p.takeoff&&p.vy<=0){
      if(!p.input.walk&&!p.carry){
        p.flight=1;p.pump=t+8;p.target=2;p.lift=0
      }
      p.takeoff=0
    }
    if(p.flight&&fly(p,t)){
      p.y+=p.vy*DT
      return
    }
  }
  p.vy=Math.max(-64*Y_UNIT,p.vy)-(held?3:6)*Y_UNIT
  if(p.cape&&!p.riding){
    if(p.takeoff>t&&p.float>t)p.vy=Math.max(56*Y_UNIT,p.vy)
    else if(p.float>t)p.vy=Math.max(-16*Y_UNIT,p.vy)
  }
  p.y+=p.vy*DT
}
const blockTile=a=>a.kind==='bonus'||a.kind==='turn'
const half=6/PX
const overlaps=(a,x)=>x>a.a-half+1e-7&&x<a.z+half-1e-7
// Resolve the horizontal sweep at the old height first. Then sweep the
// full head/foot width vertically. At a seam only the nearest block fires.
function blockSides(s,p,ox,oy,parts){
  const head=oy+bodyHeight(p)
  for(const a of parts){
    if(!blockTile(a)||!solid(s,a,p)||oy>=a.y-1e-7||head<=a.y-TILE_H+1e-7)continue
    if(!overlaps(a,p.x))continue
    if(ox<=a.a-half+1e-7)p.x=a.a-half
    else if(ox>=a.z+half-1e-7)p.x=a.z+half
    else continue
    if(Math.abs(p.v)>1)p.bump=s.t
    p.v=0;p.blocked=true
  }
}
function blockHead(s,p,oy,parts){
  if(p.vy<=0)return
  const head=bodyHeight(p)
  let target,dist=Infinity
  for(const a of parts){
    if(!blockTile(a)||!solid(s,a,p)||!overlaps(a,p.x))continue
    const base=a.y-TILE_H
    if(oy+head>base+1e-7||p.y+head<base-1e-7)continue
    const d=Math.abs(p.x-(a.a+a.z)/2)
    if(!target||a.y<target.y||a.y===target.y&&d<dist){target=a;dist=d}
  }
  if(!target)return
  p.y=target.y-TILE_H-head;p.vy=0;p.takeoff=p.flight=0
  if(target.kind==='turn'){p.turnAt=s.t;p.turnId=target.id}
  else {p.bonk=s.t;p.box=target.bonus}
}
export function move(s,p){
  const {surfaces,blockAt,length,triangle}=courseFor(s)
  const t=s.t
  if(p.dnf||p.finish!=null||p.reset>t)return
  if(p.floor>=0&&!solid(s,surfaces[p.floor],p))p.floor=-1
  const old=surfaces[p.floor],dir=p.input.dir||p.tap||0
  if(p.flight)p.facing=p.flightDir
  else if(p.riding){
    p.facing||=Math.sign(p.v)||1
    if(t===p.turnYoshi-8)p.facing=p.turnDir
    if(dir&&dir!==p.facing&&!(p.turnYoshi>t)&&!(p.tongue+35>t)){
      p.turnYoshi=t+16;p.turnDir=dir
    }
  }else if(dir)p.facing=dir
  p.tap=0
  if(s.props){
    const vine=courseFor(s).bonuses.find(a=>a.item==='vine'&&s.opened[a.id]!=null&&Math.abs(a.x-p.x)<.45&&
      p.y>=a.y-.04&&p.y<a.y+vineHeight(s,a))
    if(vine&&p.input.use&&!p.carry&&!p.riding&&p.buffer<t){
      p.x=vine.x;p.y=Math.min(vine.y+vineHeight(s,vine),p.y+1.5/PY)
      p.takeoff=p.flight=0;p.climbing=true;p.air=true;p.floor=-1;p.edge=t+2;p.v=p.vy=0
      return
    }
    p.climbing=false
  }
  const b=blockAt(p.x),walls=b.walls
  const kick=p.wallUntil>=t&&p.wall&&p.wall!==p.lastWall
  const nearWall=walls?.some(w=>w.side!==p.lastWall&&p.v*w.side>0&&Math.abs(w.x-p.x)<.65&&p.y>=w.low&&p.y<=w.high)
  const jumping=p.buffer>=t && (p.edge>=t||kick||p.air&&!nearWall)
  if(jumping){
    p.spin=false
    if(p.cape)p.takeoff=p.flight=0
    p.spring=old?.kind==='spring'
    if(kick){
      p.v=-p.wall*9.6;p.vy=104*Y_UNIT;p.lastWall=p.wall
      p.wallAt=t;p.lock=t+23;p.wall=0;p.wallUntil=-1
    }else if(p.edge>=t){
      p.vy=p.spring?117*Y_UNIT:launch(p.v,false);p.air=true
      if(p.cape&&!p.riding&&!p.carry&&!p.spring&&p.meter===P_MAX&&Math.abs(p.v)>=RUN){
        p.takeoff=t+80;p.flightDir=Math.sign(p.v)
      }
    }else{
      p.vy=launch(p.v,true);p.air=false;p.doubleAt=t;p.spin=true
    }
    if(b.secret&&(kick||p.doubleAt===t)){
      const step=kick?(p.lastWall===1?'R':'L'):'D'
      p.chain=((p.chain||'')+step).slice(-3)
      if(b.secret.order===p.chain){p.openPath=b.i;p.unfold=t}
    }
    p.jumpAt=t;p.edge=p.buffer=-100;p.floor=-1
  }
  if(p.takeoff&&p.v)p.flightDir=Math.sign(p.v)
  stride(p,t,p.flight?p.flightDir:dir,old)
  const ox=p.x,oy=p.y
  let carry=old?.speed||0
  if(old?.kind==='trench'&&p.x>=old.z-.25)carry=0
  const vx=p.lock>t?p.v:speedByte(p.v)*X_UNIT
  p.x=clamp(p.x+(vx+carry)*DT,0,length+1)
  // The purple triangle launches a running racer alongside the outlined
  // switch blocks. Jump over it to take the direct route under the pipes.
  if(triangle!=null&&ox<triangle&&p.x>=triangle&&p.floor>=0&&p.y===0&&vx>=RUN-.25){
    p.vy=166*Y_UNIT;p.spring=p.air=true;p.floor=-1;p.edge=-100;p.bounce=t
    p.v=RUN/2
  }
  if(old?.kind==='trench'&&p.x>=old.z&&!jumping){p.y=0;p.floor=-1}
  if(old?.kind==='trench'&&p.x<old.a&&!jumping){p.y=0;p.floor=-1}
  if(old?.kind==='rail'&&p.x>old.z&&!jumping&&active(s,old.b)){
    p.vy=76*Y_UNIT;p.spring=true;p.air=true;p.floor=-1;p.edge=-100;p.bounce=t
  }
  if(old?.kind==='fan'&&fanOn(t)&&!jumping){p.vy=116*Y_UNIT;p.spring=true;p.air=true;p.floor=-1;p.edge=-100}
  p.blocked=false
  blockSides(s,p,ox,oy,blockAt(p.x).parts)
  if(old&&p.floor===old.id&&(blockTile(old)?!overlaps(old,p.x):p.x<old.a||p.x>old.z)){
    if(old.kind==='slope')p.y=0
    p.floor=-1
  }
  if(p.floor>=0)p.y=height(s,old,p.x)
  else{
    airborne(p,t)
    if(walls)for(const w of walls){
      if(p.y<w.low||p.y>w.high||(w.x-ox)*w.side<0||(p.x-w.x)*w.side<0)continue
      p.x=w.x;p.v=0;p.lock=0
      if(w.side!==p.lastWall){
        if(p.wall!==w.side)p.grip=t+14
        p.wall=w.side;p.wallUntil=t+6;p.vy=Math.max(-2.2,p.vy)
      }
    }
  }
  // One-way ledges. An occupied hinged bridge stays solid until the rider leaves.
  const next=blockAt(p.x)
  if(next!==b){p.chain='';p.openPath=null}
  blockHead(s,p,oy,next.parts)
  for(const a of next.parts){
    if((blockTile(a)?!overlaps(a,p.x):p.x<a.a||p.x>a.z)||!solid(s,a,p))continue
    if(a.bottom!=null&&p.vy>0&&oy+bodyHeight(p)<=a.bottom&&p.y+bodyHeight(p)>a.bottom){
      p.y=a.bottom-bodyHeight(p);p.vy=0;p.takeoff=0
      continue
    }
    const h=height(s,a,p.x)
    if(p.vy>0||p.y>h+.001||oy<h-.045&&a.kind!=='floor'&&!(a.kind==='slope'&&old&&oy>=h-.15))continue
    if(a.kind==='floor'&&oy<h-.05&&old?.kind!=='trench'&&p.floor!==a.id)continue
    if(a.kind==='crate'&&oy<a.y-.05)continue
    if(p.floor<0||h>=p.y){p.y=h;p.floor=a.id}
  }
  // A solid side stops movement. Keep checking while pushing against it,
  // so a jump from rest clears the lip before horizontal acceleration resumes.
  const side=half
  for(const a of next.parts){
    if(!['pipe','crate','cliff'].includes(a.kind)||!solid(s,a,p)||p.y>=a.y-.001||p.y+bodyHeight(p)<=a.bottom)continue
    const right=ox<=a.a-side+1e-6&&p.x>=a.a-side
    const left=ox>=a.z+side-1e-6&&p.x<=a.z+side
    if(!right&&!left)continue
    p.x=right?a.a-side:a.z+side
    if(Math.abs(p.v)>1)p.bump=t
    p.v=0;p.blocked=true
  }
  if(p.floor>=0){
    p.chain=''
    if(p.flight>=5)p.pound=t
    if(p.cape)p.takeoff=p.flight=p.float=0
    if(surfaces[p.floor].kind!=='secret')p.openPath=null
    if(p.vy<-2)p.land=t
    p.vy=0;p.edge=t+6;p.spin=p.spring=p.air=false
    p.wall=p.lastWall=p.lock=0;p.wallUntil=-1
  }
  advanceStride(p,t,Math.abs(speedByte(p.v)))
}
