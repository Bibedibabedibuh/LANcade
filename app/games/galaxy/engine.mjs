import {W,H,length,waveDistance,cashPoints,ships,defaults,attacks,mount,speedBonus,secondsRemaining,maxNova,debuffDuration,trackingTime,upgrades,guns,throttle,openSpace,sabotageTarget,railMuzzle,railDuration,warpDuration,countdown,finaleDuration,seekerKind,seekerInterval} from '../../public/galaxy/rules.js'
import {recordRanks} from './race.mjs'
import {livesLeft,spectatorCooldown} from '../../public/galaxy/rules.js'
import {plasmaPorts,laserPorts,laserLength,spreadCount,primaryRadius} from '../../public/galaxy/rules.js'
import {available,activateUpgrade,advanceUpgrade,gainUpgrade,wreckage} from './equipment.mjs'
import {combatPoints,surface,groundBlast,strafe,groundFire,clearLane,shotContact} from './ground.mjs'
import {achievements,achievementPoints,rankRows,scoreAt} from '../../public/galaxy/results.js'

const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const collision=(a,b,r=0)=>Math.abs(a.x-b.x)<b.w+r&&Math.abs(a.y-b.y)<b.h+r
// Queued side flights are visible to the warning system only.
const activeTarget=e=>!e.cross||(e.x>=0&&e.x<=W)
const round=Math.round
export const dt=1/60
export {throttle}
function targetLock(game,p){
  if(p.pending)return -1
  if(!p.lockUntil)return 0
  const left=p.lockUntil-game.time
  if(left>1e-8)return Math.ceil(left-1e-8)
  // Respawns may pause a reinforcement wave beyond its normal lifetime.
  return p.enemies.some(e=>e.reinforcement&&e.hp>0)||p.bullets.some(b=>b.homing)?-1:0
}
const rivals=(game,p)=>game.players.filter(q=>q!==p&&!q.dead&&(game.mode!=='team'||p.team!==q.team)&&!targetLock(game,q))
function random(p){
  p.seed=(Math.imul(p.seed,1664525)+1013904223)>>>0
  return p.seed/4294967296
}
export function createMatch(roster,options={},seed=Date.now()){
  const g={...defaults,...options,time:-countdown,finished:false,players:[],awards:[],history:[],order:[]}
  g.players=roster.map(({id,name,ship=0,bot=-1,team,color,profileColor},i)=>({
    id,name,ship,bot,profileColor,color:profileColor??color??i,slot:i,team:team??i%2,x:W/2,y:286,hp:ships[ship].hp,
    stage:g.stage,sector:0,distance:0,seed:(seed^Math.imul(i,0x9e3779b9))>>>0,dropSeed:seed>>>0,score:0,kills:0,bosses:0,deaths:[],best:0,life:0,
    dead:0,safe:0,attack:0,effect:-1,afflicted:0,shade:0,attacker:'',theft:null,notice:'',noticeTime:0,
    up:[0,0,0,0,0],cursor:-1,weapon:ships[ship].gun,nova:1,rocketReload:0,
    bank:0,cd:0,special:0,keys:{},actions:{},think:0,brain:(seed+i*7919)>>>0,
    cruise:1,approach:0,startIn:0,scroll:0,wave:0,mid:false,boss:0,slow:0,enemies:[],bullets:[],shots:[],items:[],
    ground:[],fx:[],trail:[],uid:0,groundKills:0,loot:0,sabotagesTaken:0,novaBest:0,
    lastTicks:0,hitsTaken:0,flightTicks:0,lastHit:null,longestGap:0,shotsFired:0,shotsHit:0,inputs:0,
    earlyHits:0,respawnWindow:0,criticalTicks:0,longestCritical:0,
    streak:0,cleanTicks:0,recentKills:[],velocityX:0,velocityY:0
  }))
  for(const p of g.players)surface(p)
  recordRanks(g,standings(g))
  return g
}
export function flightSpeed(p){
  return p.dead||p.slow||p.startIn?0:throttle(p.y)*p.cruise*p.cruise*(3-2*p.cruise)
}
function note(p,text,incoming=false){p.notice=text;p.noticeTime=1.65;p.incoming=incoming}
function effect(p,o,type='boom',size=12,pickup){
  const fx={x:o.x,y:o.y,type,size,t:0,id:++p.uid,pickup}
  if(type==='boom'&&(o.type==='core'||o.type==='guard'))fx.hull=o.type
  p.fx.push(fx)
}
function enemy(p,x,y,type,vx=0,vy=40,hp=3,w=10,h=10){
  const e={id:++p.uid,type,x,y,vx,vy,hp,max:hp,w,h,age:0,cd:.45+(x%37)/42}
  p.enemies.push(e)
  return e
}
// Only destroy() advances this shared counter. An escape or collision
// therefore invalidates the bonus without retaining old waves on the pilot.
function markFormation(p,start){
  const members=p.enemies.slice(start).filter(e=>!terrain.includes(e.type))
  if(members.length<3)return
  const formation={remaining:members.length,points:50*members.length}
  for(const e of members)e.formation=formation
}
// Each pair of ten-wave runs brackets a mid-boss. Reuse formations,
// but keep each sector's routes and bonus locations fixed across pilots.
// N needle squad, I interceptor pair, A artillery, S spinner, L layer, C carrier
// F echelon, X crossfire, B braid, G gunship escort, V splitting fan, D diamond
const routes=[
  '0NF3IV6A89SB5L6C3X87','1C3X3ND6I8AG53S33LB8','0LBC5F8N65IVA35G8S66',
  '4SLG83X8D6CNI388B5A6','1A33FSBL85CG355NIV38','1XI2ADS836FL958CNG56',
  '0NIV5GA3865SXLCB4388','0CB85NIG56AD43SFL986','6LGC48N3F658IV9AXS68',
  '3VSL8CX356N3BIA83G56'
]
// Time to the edge is independent of background scroll, including during
// a boss slowdown. All flight paths use screen coordinates in native pixels.
function crossing(p,code,dir,lane){
  function add(type,side,y,delay,drift=0){
    const [speed,hp,w,h]=type==='corsair'?[111,16,19,15]:type==='manta'?[154,5,13,13]:[190,3,13,9]
    const x=(side>0?0:W)-side*speed*(.82+delay)
    const e=enemy(p,x,y,type,side*speed,0,hp,w,h)
    e.cross=true;e.lane=y;e.drift=drift
    e.cd=.82+delay+(type==='corsair'?.94:type==='manta'?.96:.63+delay*.35)
  }
  if(code==='F'){
    for(let i=0;i<4;i++)add('falcon',dir,lane+(i-1.5)*32,i*.28)
  }else if(code==='X'){
    for(const d of [-1,1])for(let i=0;i<2;i++)
      add('falcon',dir*d,lane-54+i*34,i*.31+(d>0?.2:0),108)
  }else if(code==='B'){
    for(let i=-1;i<=1;i++)add('manta',dir,lane+34*i,(i+1)*.33,i===0?-1:1)
  }else{
    add('corsair',dir,lane,0)
    for(const d of [-1,1])add('falcon',dir,lane+46*d,.59)
  }
}
const bonuses=['nova','cash','teleport']
function bonus(p,x,y,source,anchored=false){
  // Key the roll to the route, independent of skipped waves and sabotage RNG.
  const roll={seed:p.dropSeed^Math.imul(1+p.sector*22+source,0x9e3779b1)}
  random(roll)
  const type=bonuses[Math.floor(random(roll)*bonuses.length)]
  p.items.push({x,y,type,anchored})
}
const laneCenter=(p,n)=>85+((n*79+p.stage*113+p.sector*23)%290)
function approachingGap(g,p){
  if(g.mode==='boss'||p.dead||p.boss||p.wave>=length/waveDistance)return
  const code=routes[p.stage][p.wave]
  if(code!=='3'&&code!=='8')return
  const distance=p.wave*waveDistance-p.scroll
  if(distance<0||distance>60)return
  const center=laneCenter(p,p.wave)
  // Stations can suppress the entire obstacle row in space.
  if(openSpace(p.stage)){
    const at={stage:p.stage,scroll:p.wave*waveDistance}
    for(let x=19;x<W;x+=39){
      const gap=Math.abs(x-center)
      if(gap>=66&&clearLane(at,x,-18))return center
      if(code==='8'&&gap>104&&(clearLane(at,x,-54)||gap>144&&clearLane(at,x,-90)))return center
    }
    return
  }
  return center
}
function wave(p,n){
  const s=p.stage,code=routes[s][n],pattern=Number(code),sign=n%2?1:-1
  const side=sign>0?60:W-60
  const center=laneCenter(p,n)
  // Rear flights announce their lanes before crossing the lower HUD.
  if(n===4+s%3||n===14+s%4){
    const rear=p.enemies.length
    for(const d of [-1,1])enemy(p,center+d*48,H+144,'raider',0,-119,4,11,12).cd=1.96
    markFormation(p,rear)
  }
  const start=p.enemies.length
  if('FXBG'.includes(code)){
    crossing(p,code,(s+n)%2?1:-1,122+(center%80))
  }else if(code==='V'){
    for(let i=-2;i<=2;i++){
      const e=enemy(p,W/2+i*25,-21-Math.abs(i)*30,'talon',0,48,4,12,12)
      e.fan=i;e.cd=1.28+Math.abs(i)*.45
    }
  }else if(code==='D'){
    const axis=clamp(center,106,W-106)
    enemy(p,axis,-88,'heavy',0,29,22,22,15)
    for(let i=0;i<4;i++){
      const e=enemy(p,axis,-88+56*Math.sin(i*Math.PI/2),'talon',0,29,4,12,12)
      e.orbit=i*Math.PI/2;e.axis=axis;e.cd=1.65+i*.37
    }
  }else if(code==='N'){
    for(let i=0;i<7;i++){
      const e=enemy(p,center,-16-i*25,'needle',0,72,1,7,9)
      e.axis=center;e.phase=-i*.64
      e.x=center+Math.sin(e.phase)*57
      e.cd=1.1+i*.2
    }
  }else if(code==='I'){
    for(const d of [-1,1])enemy(p,232+d*156,-25,'interceptor',-d*84,26,6,14,12).cd=1.4
  }else if(code==='A'){
    for(const d of [-1,1])enemy(p,center+d*60,-22,'sniper',0,39,9,12,17).cd=d===1?2.45:1.9
  }else if(code==='S'){
    enemy(p,center,-25,'spinner',sign*37,9,16,16,16).cd=1.45
  }else if(code==='L'){
    enemy(p,side,-21,'layer',sign*69,6,18,19,14).cd=1.15
  }else if(code==='C'){
    enemy(p,center,-25,'carrier',-sign*27,8,28,24,17).cd=1.5
  }else if(pattern===3||pattern===8){
    // Keep the corridor open. Only space sectors have asteroid fields.
    for(let i=0;i<12;i++){
      const x=19+i*39
      if(Math.abs(x-center)<66)continue
      if(!openSpace(s)){
        enemy(p,x,-18,'mine',0,0,5,13,13)
        continue
      }
      if(clearLane(p,x,-18))enemy(p,x,-18,pattern===8&&i%3===0?'wall':'rock',0,0,9,19,17)
      if(pattern===8&&Math.abs(x-center)>104){
        if(clearLane(p,x,-54))enemy(p,x,-54,'wall',0,0,9,19,17)
        if(Math.abs(x-center)>144&&clearLane(p,x,-90))enemy(p,x,-90,'wall',0,0,9,19,17)
      }
    }
    p.items.push({x:center,y:-54,type:'cell'})
    if(pattern===8)bonus(p,center>232?32:W-32,-138,n,true)
  }else if(pattern===5){
    for(let i=0;i<4;i++)enemy(p,65+i*108,-24-i*26,'mine',sign*(24+i*3),0,5,13,13)
  }else if(pattern===6){
    enemy(p,center,-16,'heavy',sign*21,12,22,22,15)
    for(const dir of [-1,1])enemy(p,center+dir*56,-55,'turret',0,0,9,14,13)
  }else if(pattern===9){
    for(let i=0;i<5;i++)enemy(p,sign===1?52:412,-18-i*28,'sweeper',sign*96,16,4,13,9)
  }else if(pattern%2){
    for(let i=0;i<6;i++)enemy(p,side,-12-i*22,'dart',sign*63,43,2)
  }else{
    for(let i=-2;i<=2;i++)enemy(p,center+i*35,-12-Math.abs(i)*22,'wing',0,29,3)
  }
  markFormation(p,start)
}
function boss(p,kind){
  p.boss=kind
  const [w,h]=kind===1?[30,17]:[[48,25],[38,22],[37,25],[35,35],[35,23],
    [35,34],[39,22],[32,27],[38,36],[36,36]][p.stage]
  const core=enemy(p,232,-44,kind===1?'guard':'core',0,0,(kind===1?75:165)+p.stage*6,w,h)
  core.cd=1.4
  core.initialHits=p.hitsTaken
  if(kind===2)for(const d of [-1,1]){
    const [dx,dy]=mount(p.stage,d,0)
    const pod=enemy(p,core.x+dx,core.y+dy,'pod',0,0,35,17,18)
    pod.side=d
  }
  note(p,kind===1?'VORHUT':'ALARM')
}
function shot(p,x,y,vx,vy,kind,power,special=false){
  p.shotsFired++
  const b={x,y,vx,vy,kind,power,special,t:0,id:++p.uid}
  p.shots.push(b)
  return b
}
function bolt(p,x,y,angle,speed,homing=false){
  p.bullets.push({id:++p.uid,x,y,vx:Math.sin(angle)*speed,vy:Math.cos(angle)*speed,homing,t:0})
}
function attack(g,p,id){
  const remaining=secondsRemaining(g,g.time)
  if(p.attack<100||id==null||p.outgoing||remaining<=1)return
  const q=rivals(g,p).find(a=>a.id===id)
  if(!q){
    if(p.bot<0)p.targetRefused=1
    return
  }
  // Claim the target before the next pilot acts, even within the same tick.
  // A flight takes one second. Only short strikes may land in the final five.
  const roll=random(p)
  const kind=remaining<=6?[4,6][Math.floor(roll*2)]:Math.floor(roll*attacks.length)
  const ahead=q.distance>p.distance||(q.distance===p.distance&&q.slot>p.slot)
  q.sabotagesTaken++
  q.pending={id:q.sabotagesTaken,slot:p.slot,from:p.name??'Pilot',ahead:!ahead,t:0,kind}
  p.outgoing={slot:q.slot,kind,name:q.name,ahead,t:0,x:p.x,y:p.y}
  p.targetRefused=0
  p.attack=0
  if(p.outAt!=null)p.spectatorSince=g.time
  if(g.mode==='sabotage')p.score+=300
}
function impact(g,q){
  const {slot,kind:type,from,id}=q.pending
  const p=g.players[slot]
  q.pending=p.outgoing=undefined
  q.lockUntil=g.time+10+20*q.rankFraction
  q.alert={id,kind:type,from,t:0}
  note(q,from+' · '+attacks[type],true)
  if(type===2){
    const start=q.enemies.length
    for(let i=-2;i<=2;i++)enemy(q,232+i*64,-10,'dart',0,66,2).reinforcement=true
    markFormation(q,start)
  }else if(type===4){
    const choices=q.up.map((v,i)=>v?i:-1).filter(i=>i>=0)
    if(choices.length){
      const i=choices[Math.floor(random(p)*choices.length)]
      q.theft={text:(i===1?guns[q.weapon]:upgrades[i])+' -1',left:2}
      q.up[i]--;gainUpgrade(p,i)
    }else{
      q.theft={text:q.cursor<0?'Keine Beute':'Kapsel verloren',left:2}
      q.cursor=-1;q.hint=null;advanceUpgrade(p)
    }
  }else if(type===6)bolt(q,232,0,0,125,true)
  else {
    q.effect=type;q.afflicted=debuffDuration[type];q.attacker=p.name
    q.debuffUntil=g.time+q.afflicted
    if(type===9)q.scrapTimer=0
    if(type===10)q.ignition=0
    if(type===5){
      // Rotate the mask for each hit without consuming the gameplay RNG.
      q.shadeAngle=(q.shadeAngle??(g.time+q.slot*1.7))+2.4
      if(!q.shade)q.shadePhase=q.shadeAngle
    }
  }
}
// A separate timer keeps the rear guns and drones on their normal cadence.
function firePrimary(p){
  const {x,y,weapon:k,up}=p
  const tier=up[1],power=1+tier*.35
  p.lastVolley=p.life
  // Split the original volley damage across the new barrels. Capture the
  // upgrade at launch so theft cannot alter a projectile already in flight.
  function primary(offset,height,vx,vy,damage){
    const b=shot(p,x+offset,y-height,vx,vy,k,damage)
    b.tier=tier
    b.radius=primaryRadius[k][tier]
  }
  if(k===2){
    const half=(spreadCount[tier]-1)/2
    const center=[1.75,2,2.4,2.7,3][tier]
    const side=(3.75*power-center)/(2*half)
    const step=Math.atan2(100,292)/(tier?2:1)
    for(let i=-half;i<=half;i++){
      const angle=i*step
      primary(0,0,310*Math.sin(angle),-310*Math.cos(angle),i?side:center)
    }
  }else{
    const laser=k===1,ports=(laser?laserPorts:plasmaPorts)[tier]
    const damage=power*(laser?2.7:2)/ports.length
    for(const offset of ports)primary(offset,laser?8:9,0,laser?-450:-328,damage)
  }
  if(p.effect===10)p.ignition=[.11,.16,.17][k]*(.65+random(p)*2.1)
}
function fireAuxiliary(p){
  const {x,y,up}=p
  for(const d of [-1,1]){
    if(up[2])shot(p,x,y,d*48,254,0,up[2]*.6)
  }
  for(let i=0;i<up[3];i++){
    const a=p.trail[(i+1)*9]||p
    shot(p,a.x,a.y,0,-300,0,.8)
  }
}
// Two presses can arrive within one tick. Only the first can launch.
function answerSpecial(p,ids,launch){
  if(!ids)return
  const results=p.specialResults??=[]
  for(const id of ids){
    if(results.length>=32)break
    if(launch)results.push({id,launch})
    else if(p.effect===1)results.push({id,reason:'jam',left:p.afflicted})
    else results.push({id,reason:'reload',left:p.special})
    launch=undefined
  }
}
const jumpY=y=>Math.max(22,y-80)
function controls(g,p,stepTime){
  const k=p.keys,a=p.actions
  p.actions={}
  const v=ships[p.ship].speed*(1+p.up[0]*.1)*(p.effect===3?.48:1)
  let dx=(k.right||0)-(k.left||0),dy=(k.down||0)-(k.up||0)
  if(p.bot>=0){
    // Interpolate steering every tick and brake when approaching a waypoint.
    const x=p.aimX-p.x,y=p.aimY-p.y
    const scale=Math.max(v*.22,Math.hypot(x,y))
    const blend=1-Math.exp(-dt/.065)
    dx=p.steerX=(p.steerX||0)*(1-blend)+x/scale*blend
    dy=p.steerY=(p.steerY||0)*(1-blend)+y/scale*blend
  }
  const move=v*(p.effect===0?-1:1)/Math.max(1,Math.hypot(dx,dy))
  // Heavy cargo changes acceleration and braking, not maximum thrust.
  const response=p.effect===8?1-Math.exp(-stepTime/.22):1
  p.velocityX+=(dx*move-p.velocityX)*response
  p.velocityY+=(dy*move-p.velocityY)*response
  const before=p.x
  p.x=clamp(p.x+p.velocityX*stepTime,15,W-15);p.y=clamp(p.y+p.velocityY*stepTime,18,H-18)
  p.bank+=(clamp((p.x-before)/(v*stepTime)*1.25,-1,1)*4-p.bank)*.2
  p.trail.unshift({x:p.x,y:p.y})
  if(p.trail.length>30)p.trail.pop()
  if(a.sabotage)attack(g,p,a.target)
  if(a.upgrade)activateUpgrade(p)
  p.speedBonus=speedBonus(g.mode,flightSpeed(p))
  if(p.effect===1)return answerSpecial(p,a.specialIds)
  if(k.fire||a.fire){
    if((p.effect===10?p.ignition:p.cd)<=0)firePrimary(p)
    if(p.cd<=0){
      p.cd=[.11,.16,.17][p.weapon]
      fireAuxiliary(p)
    }
  }
  if(a.special&&p.special<=0){
    p.special=4.5
    const launch={type:'special',id:++p.uid,t:0,x:p.x,y:p.y,ship:p.ship}
    answerSpecial(p,a.specialIds,launch.id)
    p.fx.push(launch)
    if(p.ship===1){
      p.y=jumpY(p.y)
      launch.endY=p.y
      p.speedBonus=speedBonus(g.mode,flightSpeed(p))
      for(let i=-1;i<=1;i++)shot(p,p.x+10*i,p.y,0,-420,1,6,true)
    }else for(let i=-4;i<=4;i++)shot(p,p.x,p.y,i*70,-222,p.ship===0?3:2,p.ship===0?3:6,true)
  }else if(a.special)answerSpecial(p,a.specialIds)
  if(a.nova&&p.nova){
    p.nova--
    effect(p,p,'nova',200)
    const before=p.groundKills
    groundBlast(p,g.time,28)
    let kills=p.groundKills-before
    p.bullets=p.bullets.filter(b=>b.homing)
    // Count only lethal hits from this pulse, before boss cleanup or gunfire.
    for(const e of p.enemies){
      if(e.type==='wall'||e.hp<=0||!activeTarget(e))continue
      e.hp-=28
      if(e.hp<=0)kills++
    }
    p.novaBest=Math.max(p.novaBest,kills)
  }
}
function damage(g,p,n,cause){
  if(p.dead||p.safe>0)return
  if(p.respawnWindow){
    p.earlyHits++
    p.respawnWindow=0
  }
  p.hitsTaken++
  p.cleanTicks=0
  if(p.lastHit!==null)p.longestGap=Math.max(p.longestGap,p.flightTicks-p.lastHit)
  p.lastHit=p.flightTicks
  p.hp=Math.max(0,p.hp-n)
  effect(p,p,'hit')
  if(p.hp){p.safe=.52;return}
  if(g.mode==='survival'&&livesLeft(p,g.time)===1)eliminate(g,p)
  else p.dead=g.respawn
  p.shots=p.shots.filter(b=>b.kind!==seekerKind)
  p.recentKills.length=0
  p.velocityX=p.velocityY=0
  p.cause=cause
  p.deaths.push(round(p.distance))
  wreckage(p,g.difficulty)
  effect(p,p,'boom',38)
}
export function eliminate(g,p){
  if(p.outAt!=null)return
  p.outAt=p.spectatorSince=Math.max(0,g.time)
  p.dead=g.respawn
  p.attack=0
  p.keys={}
  p.actions={}
  if(p.pending){
    g.players[p.pending.slot].outgoing=undefined
    p.pending=undefined
  }
}
function award(p,o,title,points){
  points=combatPoints(p,points)
  p.fx.push({type:'arcade',id:++p.uid,x:o.x,y:o.y,t:0,title,points})
}
function miss(p,e){
  if(!e.formation||e.formation.failed)return
  e.formation.failed=true
  p.streak=0
}
function destroy(p,e,time){
  effect(p,e,'boom',e.w*1.3)
  // Surviving mounts break up with the hull. Only directly destroyed
  // mounts earn kills, points and progress towards the next pickup.
  if(e.cleanup)return
  p.kills++
  combatPoints(p,e.max*10+50)
  if(e.bonus==='bonus')award(p,e,'BONUSZIEL',150)
  if(e.bonus==='weapon'){
    const slot=weaponSlot(p)
    if(slot!==undefined){
      gainUpgrade(p,slot)
      p.hint={slot,weapon:true,t:0}
    }else award(p,e,'BONUSZIEL',150)
  }
  if(!terrain.includes(e.type)){
    const times=p.recentKills
    while(times.length&&time-times[0]>3+1e-8)times.shift()
    times.push(time)
    if(times.length===10){
      award(p,e,'MULTIKILL',300)
      times.length=0
    }
  }
  if(e.formation&&--e.formation.remaining===0){
    const points=combatPoints(p,e.formation.points)
    p.fx.push({type:'formation',id:++p.uid,x:e.x,y:e.y,t:0,points})
    p.streak++
    if(p.streak===3)award(p,e,'3 IN FOLGE',500)
    if(p.streak===5){award(p,e,'5 IN FOLGE',1000);p.streak=0}
  }
  if(e.type==='core'||e.type==='guard'){
    p.bosses++
    combatPoints(p,1000*p.boss)
    if(e.initialHits===p.hitsTaken)award(p,e,'PERFECT',1000)
    p.finale=e.type==='core'
    p.slow=p.finale?finaleDuration:.84
    p.boss=0
    p.bullets=[]
    for(const a of p.enemies)if(a.type==='pod'&&a.hp>0){a.cleanup=true;a.hp=0}
    note(p,'BOSS DOWN')
    bonus(p,e.x,e.y,e.type==='guard'?20:21)
  }else if(p.kills%4===0||e.type==='heavy'||e.type==='carrier'){
    p.items.push({x:e.x,y:e.y,type:p.kills%12===0?'repair':'cell'})
  }
}
function maneuver(e,p,t,scroll){
  if(e.cross){
    e.x+=e.vx*t
    const progress=clamp((e.vx>0?e.x:W-e.x)/W,0,1)
    e.y=e.lane+e.drift*(e.type==='manta'?36*Math.sin(progress*Math.PI*2):progress)
    return
  }
  if(e.type==='talon'){
    if(e.orbit!==undefined){
      const a=e.orbit+e.age*1.52
      e.x=e.axis+76*Math.cos(a)
      e.y+=scroll+e.vy*t+56*(Math.sin(a)-Math.sin(a-t*1.52))
    }else{
      e.y+=scroll+e.vy*t
      e.x=W/2+e.fan*(25+60*Math.sin(Math.min(Math.PI,e.age*1.04))**2)
    }
    return
  }
  if(e.type==='raider'){
    e.y+=e.vy*t
    if(e.y<270)e.x+=Math.sin((270-e.y)*.019)*54*t
    return
  }
  if(e.type==='sniper'&&e.y>=62&&e.age<3.1){
    if(e.cd<=.72&&e.lock===undefined)e.lock=Math.atan2(p.x-e.x,p.y-e.y-railMuzzle)
    return
  }
  e.y+=scroll+e.vy*t
  if(e.type==='needle')e.x=e.axis+57*Math.sin(e.age*3.1+e.phase)
  else if(e.type==='interceptor'&&e.age>1.8){
    // Commit to the dive after the burst. No course corrections near the pilot.
    if(!e.diving){e.diving=true;e.vx=clamp((p.x-e.x)*.8,-96,96)}
    e.y+=t*108
    e.x+=t*e.vx
  }else{
    e.x+=t*(e.type==='wing'?Math.sin(e.age*3)*38:e.vx)
    if(e.type==='sweeper')e.y+=t*57*Math.sin(e.age*4)
  }
  if(e.x<e.w||e.x>W-e.w){
    e.x=clamp(e.x,e.w,W-e.w)
    e.vx=-e.vx
  }
}
function specialAttack(e,p,aim,speed,rate){
  switch(e.type){
    case 'falcon':
      bolt(p,e.x,e.y,aim,speed*1.28)
      e.cd=Infinity
      return true
    case 'manta':
      for(const d of [-1,1])bolt(p,e.x,e.y,aim+d*.24,speed)
      e.cd=Infinity
      return true
    case 'corsair':
      for(let i=-2;i<=2;i++)bolt(p,e.x,e.y,aim+i*.28,speed*.9)
      e.cd=1.48*rate
      return true
    case 'talon':
      // The follow-up shot stays on the first shot's bearing.
      if(e.bearing===undefined){e.bearing=aim;e.cd=.22}
      else e.cd=Infinity
      bolt(p,e.x,e.y,e.bearing,speed*1.1)
      return true
    case 'raider':
      for(const d of [-1,1])bolt(p,e.x+d*6,e.y-8,Math.PI+d*.12,speed*1.35)
      e.cd=Infinity
      return true
    case 'needle':
      bolt(p,e.x,e.y,0,speed*1.25)
      e.cd=Infinity
      return true
    case 'interceptor':
      e.burst=(e.burst||0)+1
      bolt(p,e.x,e.y,aim,speed*1.36)
      e.cd=e.burst<3?.14:Infinity
      return true
    case 'spinner':
      for(let j=0;j<8;j++)bolt(p,e.x,e.y,e.age+j*Math.PI/4,speed*.85)
      e.cd=1.7*rate
      return true
    case 'layer':
      if(e.y<220&&near(e,p)>86)enemy(p,e.x,e.y+13,'mine',-e.vx*.12,5,4,12,12)
      else bolt(p,e.x,e.y,aim,speed)
      e.cd=1.12*rate
      return true
    case 'carrier':
      if(e.y<175&&near(e,p)>92){
        const start=p.enemies.length
        for(const d of [-1,1])enemy(p,e.x+d*16,e.y+14,'dart',d*51,56,2).cd=.82
        markFormation(p,start)
      }else for(const d of [-1,1])bolt(p,e.x+d*16,e.y+10,d*.24,speed)
      e.cd=1.8*rate
      return true
    default:return false
  }
}
const lockable=a=>a.hp>0&&a.type!=='wall'&&a.x>=0&&a.x<W&&a.y>=0&&a.y<H
function seekerTargets(p,origin){
  return p.enemies.concat(p.ground).filter(lockable).sort((a,b)=>near(a,origin)-near(b,origin))
}
function launchSeekers(p){
  const level=p.up[4]
  if(!level){p.rocketReload=0;return}
  // Store the remaining fraction so an upgrade or theft keeps reload progress.
  p.rocketReload=Math.max(0,p.rocketReload-dt/seekerInterval[level])
  if(p.rocketReload>1e-8||p.effect===1||p.slow)return
  p.rocketReload=0
  const targets=seekerTargets(p,p).slice(0,level)
  if(!targets.length)return
  effect(p,p,'seekers',level)
  const salvo=Array.from({length:level},(_,i)=>targets[i%targets.length]).sort((a,b)=>a.x-b.x)
  for(const [i,target] of salvo.entries()){
    const side=level===1?Math.sign(target.x-p.x)||1:2*i/(level-1)-1
    const b=shot(p,p.x+side*10,p.y-6,side*152,-112,seekerKind,5)
    b.target=target
  }
  p.rocketReload=1
}
function guideSeeker(p,b,t){
  if(b.t>3){b.used=true;return}
  if(!lockable(b.target)||!(b.target.id<0?p.ground:p.enemies).includes(b.target)){
    b.target=seekerTargets(p,b)[0]
    if(!b.target){b.used=true;return}
  }
  // Tighten the turn near targets and the screen edge so the outer rocket
  // can leave the launch fan even when fired from a corner.
  const dx=b.target.x-b.x,dy=b.target.y-b.y
  const angle=Math.atan2(b.vy,b.vx)
  const delta=Math.atan2(dy,dx)-angle
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
  const speed=Math.min(340,155+550*b.t)
  const clearance=Math.max(1,Math.min(b.x,W-b.x,b.y,H-b.y))
  const limit=t*Math.max(8+900/Math.max(1,Math.hypot(dx,dy)),2*speed/clearance)
  const heading=angle+clamp(turn,-limit,limit)
  b.vx=speed*Math.cos(heading)
  b.vy=speed*Math.sin(heading)
}
function projectiles(p,t,time){
  for(const b of p.shots){
    const alreadyHit=b.onTarget
    b.t+=t
    if(b.kind===seekerKind){
      guideSeeker(p,b,t)
      if(b.used)continue
    }else if(b.kind===3){
      let target=null,dist=Infinity
      for(const e of p.enemies)if(e.hp>0&&activeTarget(e)&&e.y<b.y+15&&near(b,e)<dist){target=e;dist=near(b,e)}
      if(target)b.vx=clamp((target.x-b.x)*7,-235,235)
    }
    b.x+=b.vx*t;b.y+=b.vy*t
    if(b.kind===1&&b.tier>0)b.beam=Math.min(laserLength[b.tier],-b.vy*b.t)
    if(b.kind===5&&(b.x<1||b.x>W-1))b.vx*=-1
    if(b.kind===7&&b.t>.42)b.used=true
    for(const e of p.enemies){
      if(b.kind===seekerKind&&e!==b.target&&e.type!=='wall')continue
      if(b.used||e.hp<=0||!activeTarget(e)||b.hit?.includes(e.id)||!shotContact(b,e,2))continue
      if(!e.flash)effect(p,b,'impact',b.special||b.kind===seekerKind?11:e.type==='wall'?9:5)
      e.flash=.07
      if(e.type!=='wall'){
        b.onTarget=true
        e.hp-=b.power
        if(b.kind===4||b.kind===6){
          const chain=b.kind===6
          groundBlast(p,time,b.power*.8,e,chain?96:40)
          for(const a of p.enemies)if(a!==e&&activeTarget(a)&&a.type!=='wall'&&near(a,e)<(chain?96:40)){
            a.hp-=b.power*.8
            if(chain)p.fx.push({x:e.x,y:e.y,x2:a.x,y2:a.y,type:'arc',size:1,t:0,id:++p.uid})
          }
          if(!chain)effect(p,b,'boom',22)
        }
      }
      if(b.kind===1)(b.hit??=[]).push(e.id)
      else b.used=true
    }
    strafe(p,b,time)
    // Piercing fire and splash damage can hit several targets on multiple ticks.
    if(b.onTarget&&!alreadyHit)p.shotsHit++
  }
  p.shots=p.shots.filter(b=>!b.used&&b.y+(b.beam||0)>-20&&b.y<380&&b.x>-8&&b.x<W+8)
}
const terrain=['rock','wall','mine']
function railDistance(e,p){
  const dx=p.x-e.x,dy=p.y-e.y-railMuzzle,sin=Math.sin(e.lock),cos=Math.cos(e.lock)
  return dx*sin+dy*cos<0?Infinity:Math.abs(dx*cos-dy*sin)
}
function advanceEnemies(g,p,t,scroll){
  // Ramp smoothly through the last reserve, without unbounded bullet speeds.
  const pressure=g.mode==='survival'?3*g.time/(360+g.time):0
  const level=g.difficulty,rate=[1.6,1,.82,.65][level]/(1+.5*pressure)
  const speed=[61,84,108,124][level]+Math.min(65,p.sector*5)+30*pressure
  const core=p.enemies.find(e=>e.type==='core')
  for(const e of p.enemies){
    if(e.hp<=0){destroy(p,e,g.time);continue}
    const big=e.type==='core'||e.type==='guard',pod=e.type==='pod'
    const previousX=e.x,previousY=e.y
    e.age+=t;e.cd-=t;e.flash=Math.max(0,(e.flash||0)-t)
    if(big){
      e.y=Math.min(68,e.y+68*t)
      e.x=232+Math.sin(e.age*(.7+p.stage*.055))*119
      if(e.type==='core'&&[1,2,4,6].includes(p.stage)&&e.age>2)
        e.y=68+Math.max(0,Math.sin(e.age*1.6))**4*74
    }else if(pod&&core){
      const [dx,dy]=mount(p.stage,e.side,e.age)
      e.x=core.x+dx;e.y=core.y+dy
    }else maneuver(e,p,t,scroll)
    if(e.cross){
      // 64 discrete headings, shared by hull lighting, shadow and wakes.
      e.heading=round(Math.atan2(e.vx*t,e.y-previousY)*32/Math.PI)
      if(!activeTarget(e))continue
    }else if(!big&&!pod)e.bank=(e.bank||0)*.8+clamp((e.x-previousX)/(50*t),-1,1)*.8
    const obstacle=terrain.includes(e.type)
    if(!e.bonus&&collision(p,e,6)){
      damage(g,p,obstacle?999:24,obstacle?e.type:'collision')
      if(!big&&!pod&&!obstacle){miss(p,e);e.hp=0}
    }
    if(e.type==='sniper'){
      if(e.lock===undefined||e.cd>0)continue
      if(e.cd<=-railDuration){
        delete e.lock
        e.cd=Infinity
      }else if(!e.railHit&&railDistance(e,p)<8){
        damage(g,p,[10,14,18,14][level])
        e.railHit=true
      }
      continue
    }
    if(obstacle||e.cd>0||e.y<0||e.y>H-25)continue
    if(e.cross&&(e.x<42||e.x>W-42||near(e,p)<54))continue
    const phase=big&&e.hp<e.max*.5
    const fan=big?(phase?5:3)+level:level===3?2:e.type==='heavy'?1:0
    const aim=Math.atan2(p.x-e.x,p.y-e.y)
    if(specialAttack(e,p,aim,speed,rate))continue
    const spin=big&&(p.stage%3===1||phase)
    for(let i=-fan;i<=fan;i++){
      let angle=spin?e.age*2+i*Math.PI*2/(2*fan+1):aim+i*(big?.26:.19)
      if(e.type==='core'){
        switch(p.stage){
          case 1: angle=aim+i*.12+Math.sin(e.age*4)*.36;break
          case 2: angle=Math.sin(e.age*2)*.8+i*.18;break
          case 3: angle=e.age*1.4+i*2*Math.PI/(fan*2+1);break
          case 4: angle=Math.sin(e.age*3+i*.35)*1.5;break
          case 5: angle=aim+i*.62;break
          case 6: angle=aim+Math.sin(e.age*4)*.45+i*.25;break
          case 7: angle=i*.31+Math.sign(Math.cos(e.age*2))*.5;break
          case 8: angle=aim+i*.14;break
          case 9: angle=phase?-angle:e.age+i*.5;break
        }
      }
      bolt(p,e.x,e.y,angle,speed*(big&&i%2?.83:1))
    }
    if(big||pod)e.firedAt=e.age
    e.cd=(big?(phase?.51:.77):pod?1.55:2.5)*rate
  }
  groundFire(p,t,g.time,speed,rate,bolt)
  p.enemies=p.enemies.filter(e=>{
    if(e.hp<=0)return false
    const present=e.cross?(e.vx>0?e.x<W+36:e.x>-36):e.type==='raider'?e.y>-40:e.y<H+40
    if(!present)miss(p,e)
    return present
  })
  for(const b of p.bullets){
    b.t+=t
    if(b.type===2)b.vx=b.drift+54*Math.sin(b.t*5+b.id)
    if(b.homing&&b.t<trackingTime)b.vx=clamp((p.x-b.x)*4,-145,145)
    b.x+=b.vx*t;b.y+=b.vy*t
    if(near(p,b)<(b.type===2?11:b.homing?12:8)){
      if(b.type===2){damage(g,p,12,'Schrottregen');effect(p,b,'boom',9)}
      else damage(g,p,b.homing?35:[10,14,18,14][level])
      b.used=true
    }
  }
  p.bullets=p.bullets.filter(b=>!b.used&&b.x>-8&&b.x<W+8&&b.y>-8&&b.y<H+8)
}
function teleport(g,p){
  p.distance+=waveDistance
  if(g.mode!=='boss'){
    // Skip exactly one queued formation, never the guard or the sector boss.
    // Carry only the part of the jump beyond the end into the next sector.
    p.wave++
    const excess=clamp(p.scroll+waveDistance-length,0,waveDistance)
    p.carry=(p.carry||0)+excess
  }
  p.scroll+=waveDistance
  // Airborne threats keep their screen positions. Discard space obstacles
  // whose paths would now intersect a station on the new stretch of map.
  if(openSpace(p.stage))p.enemies=p.enemies.filter(e=>
    !['rock','wall'].includes(e.type)||clearLane(p,e.x,e.y))
  surface(p)
}
function collect(g,p,scroll,t){
  for(const item of p.items){
    if(item.type==='salvage'){
      if(p.dead)continue
      item.left-=dt
      if(item.left<1e-8){
        effect(p,item,'boom',12)
        item.y=400
      }else if(near(p,item)<=24&&gainUpgrade(p,item.slot,true))item.y=400
      continue
    }
    item.y+=scroll+(item.anchored?0:34*t)
    if(p.effect===7){
      const d=near(p,item)
      // Entering the pickup radius still wins, even while the field is active.
      if(d>24&&d<118){
        const push=105*t*(118-d)/(94*d)
        item.x=clamp(item.x+(item.x-p.x)*push,18,W-18)
        item.y+=(item.y-p.y)*push
      }
    }
    if(near(p,item)>24||p.dead)continue
    p.loot++
    item.y=400
    if(item.type==='nova')gainUpgrade(p,5)
    else if(item.type==='cash')p.score+=cashPoints
    else if(item.type==='teleport')teleport(g,p)
    else{
      // Test the lead after the base pickup, before any catch-up reward.
      const boost=(g.catchup&1)&&g.leader>metric(g,p)+(g.mode==='survival'?0:100)
      if(item.type==='repair'||boost)p.hp=Math.min(ships[p.ship].hp,p.hp+30)
      if(boost){gainUpgrade(p,5);p.score+=250}
      if(item.type==='cell')advanceUpgrade(p,true)
      else p.score+=100
    }
    effect(p,p,'up',12,item.type)
  }
  p.items=p.items.filter(i=>i.y<380)
}
function brain(g,p){
  if((p.think-=dt)>0)return
  const d=p.bot
  p.think=[.56,.29,.12][d]
  p.brain=(Math.imul(1664525,p.brain)+1013904223)>>>0
  const r=p.brain/4294967296
  const loot=p.items.filter(i=>{
    if(near(p,i)>=170)return false
    if(i.type==='salvage')return available(p,i.slot)
    return i.y>80&&i.y<310&&d>0&&(i.type!=='nova'||p.nova<maxNova)
  })
  const goal=loot.find(i=>i.type===(g.mode==='survival'?'repair':'cash'))||loot[0]||
    p.enemies.filter(e=>activeTarget(e)&&e.y<p.y&&e.y>0&&e.type!=='wall').sort((a,b)=>near(p,a)-near(p,b))[0]||
    p.ground.find(a=>a.hp>0&&a.y>0&&a.y<p.y-20)
  let x=goal?.x??232,y=g.mode==='survival'?156:262
  if(loot.includes(goal))y=goal.y
  let danger=0
  for(const a of [...p.enemies,...p.bullets]){
    if(a.lock!==undefined&&railDistance(a,p)<24&&r<[.36,.74,.96][d]){
      const direction=p.x<W/2?1:-1
      if(Math.abs(Math.cos(a.lock))>.55)x=p.x+direction*60
      else y=p.y+(p.y<H/2?60:-60)
      continue
    }
    const gap=a.y-p.y,dx=p.x-a.x
    if(a.cross){
      if(activeTarget(a)&&Math.abs(gap)<a.h+18&&dx/a.vx>=0&&dx/a.vx<.49){
        danger++
        if(r<[.36,.74,.96][d])y=p.y+(gap<0?62:-62)
      }
      continue
    }
    if(gap<-85||gap>16||Math.abs(dx)>(a.w||3)+21)continue
    danger++
    if(r<[.36,.74,.96][d]){
      x=p.x+(p.x<54?1:p.x>410?-1:Math.sign(dx)||1)*60
      y=Math.min(325,p.y+26)
    }
  }
  let special=r<.24+d*.21
  if(g.mode==='survival'&&p.ship===1){
    // Use the corridor shown on the HUD, with the usual steering error.
    if(p.gap!=null)x=p.gap
    if(p.hp<ships[p.ship].hp*.3)y=Math.max(230,y)
    if(special&&p.special<=0){
      // Allow for movement between deciding and executing the jump.
      const landing={x:p.x,y:jumpY(p.y)}
      if(p.enemies.some(e=>collision(landing,e,15))||p.bullets.some(b=>near(b,landing)<18))special=false
    }
  }
  const err=(r-.5)*[100,44,12][d]
  p.aimX=clamp(x+err,15,W-15)
  p.aimY=clamp(y,18,H-18)
  p.keys={fire:r>.18-d*.08}
  const targets=rivals(g,p)
  let target=targets.length?targets[p.brain%targets.length]:null
  if(g.catchup&2){
    // Keep the draw independent of the decision to fire and the loot stream.
    p.brain=(Math.imul(1664525,p.brain)+1013904223)>>>0
    target=sabotageTarget(targets,p.brain/4294967296)
  }
  const canUpgrade=available(p,p.cursor)
  p.actions={upgrade:canUpgrade&&(r>.44||p.cursor===5),special,
    nova:danger>=4-d&&r<.6,sabotage:r<.27+d*.27,target:target?.id}
}
const weaponSlot=p=>[1,2,3,4,5].find(i=>available(p,i))
function bonusTargets(g,p){
  // Gold targets are shared opportunities. Green targets require sustained
  // time behind the lead and only improve the shooter's own weapons.
  const left=secondsRemaining(g,g.time)
  if(left<=15&&left>3){
    const pass=left>9?1:2
    if(p.bonusPass!==pass){
      p.bonusPass=pass
      const drone=enemy(p,pass===1?98:W-98,-11,'dart',pass===1?61:-61,58,2)
      drone.bonus='bonus';drone.cd=Infinity
    }
  }
  if(!(g.catchup&1)||p.rank===1||weaponSlot(p)===undefined){
    p.chase=0
    return
  }
  if(left<=3)return
  p.chase=(p.chase||0)+dt/(20-8*p.rankFraction)
  if(p.chase<1-1e-8)return
  p.chase=0
  const drone=enemy(p,p.x>W/2?W-106:106,-12,'wing',0,48,3)
  drone.bonus='weapon';drone.cd=Infinity
}
function step(g,p){
  if(p.targetRefused)p.targetRefused=Math.max(0,p.targetRefused-dt)
  if(p.outAt!=null){
    const elapsed=g.time-p.spectatorSince
    p.attack=elapsed+1e-8>=spectatorCooldown?100:100*elapsed/spectatorCooldown
    if(p.actions.sabotage)attack(g,p,p.actions.target)
    else if(p.bot>=0&&p.attack===100){
      p.think-=dt
      if(p.think<=0){
        p.think=1
        const targets=rivals(g,p)
        const target=g.catchup&2?sabotageTarget(targets,random(p)):targets[Math.floor(random(p)*targets.length)]
        if(target)attack(g,p,target.id)
      }
    }
    p.actions={}
    return
  }
  if(p.hint&&(p.hint.t+=dt)>=1.25)p.hint=undefined
  if(p.alert&&(p.alert.t+=dt)>=1.65)p.alert=undefined
  for(const f of p.fx)f.t+=dt
  p.fx=p.fx.filter(f=>f.t<(f.hull==='core'?finaleDuration:f.type==='formation'||f.type==='arcade'||f.type==='maximum'?1.5:f.type==='impact'?.15:f.pickup==='teleport'?warpDuration:.55))
  if(p.pass&&(p.pass.t+=dt)>=1.65)p.pass=undefined
  if(p.theft&&(p.theft.left-=dt)<=0)p.theft=null
  // Count match seconds even during respawn, independent of pilot order.
  if(p.effect>=0){
    p.afflicted=p.debuffUntil-g.time
    if(p.afflicted<1e-8){
      if(p.effect===9)p.bullets=p.bullets.filter(b=>b.type!==2)
      p.afflicted=0;p.effect=-1
    }
  }
  const shade=p.effect===5?Math.min(1,p.afflicted/.45):0
  p.shade=clamp(shade,p.shade-dt/.45,p.shade+dt/.32)
  if(p.shade)p.shadePhase=Math.min(p.shadeAngle,p.shadePhase+dt*4)
  if(p.startIn){
    p.startIn-=dt
    if(p.startIn>1e-8){p.actions={};return}
    p.startIn=0
  }
  if(p.dead){
    p.actions={}
    if((p.dead-=dt)<=1e-8){
      p.dead=0;p.hp=ships[p.ship].hp;p.life=0;p.x=232;p.y=292;p.safe=1.7;p.trail=[];p.bank=0
      p.respawnWindow=2/dt
      p.lastHit=null
      p.think=p.steerX=p.steerY=0
      p.bullets=[];p.lastVolley=undefined
    }
    return
  }
  p.flightTicks++
  p.life+=dt;p.best=Math.max(p.best,p.life)
  for(const key of ['special','safe','noticeTime','slow'])p[key]=Math.max(0,p[key]-dt)
  // Only the pilot finishing this stage enters slow motion. Lobby clocks,
  // debuff timers and other pilots keep real time.
  const cinematic=p.finale&&p.slow>0
  const t=cinematic?dt*(.09+.91*(1-p.slow/finaleDuration)**3):p.slow?dt*.25:dt
  p.cd=Math.max(0,p.cd-(cinematic?t:dt))
  if(p.effect===10)p.ignition-=cinematic?t:dt
  if(p.effect===9&&(p.scrapTimer-=dt)<=0){
    // Mix wide passes with lanes near the pilot. Scrap never tracks after launch.
    const x=random(p)<.5?clamp(p.x+random(p)*120-60,18,W-18):18+random(p)*(W-36)
    const drift=(random(p)-.5)*104
    p.bullets.push({id:++p.uid,type:2,x,y:-6,vx:drift,drift,vy:104+random(p)*80,t:0})
    p.scrapTimer=.22+random(p)*.22
  }
  // Count active flight only, starting on the first vulnerable tick.
  const exposed=p.respawnWindow>0&&!p.safe
  if(p.bot>=0)brain(g,p)
  const bonus=.05*p.rankFraction
  p.attack=Math.min(100,p.attack+dt*(g.mode==='sabotage'?12:6)*(1+bonus))
  // Ease a shared scroll factor so terrain, waves, pickups and distance stay in sync.
  if(p.boss)p.cruise=Math.max(0,p.cruise-dt/1.35)
  else if(!p.slow)p.cruise=Math.min(1,p.cruise+dt/1.55)
  controls(g,p,cinematic?t:dt)
  const scroll=flightSpeed(p)*55*dt
  p.distance+=scroll;p.scroll+=scroll
  if(g.mode==='boss'&&!p.boss&&!p.slow){
    if(p.mid){
      p.sector++;p.stage=(p.stage+1)%10;p.scroll=0
      p.mid=false;p.approach=2
    }
    p.approach=Math.max(0,p.approach-dt)
    if(!p.approach){p.mid=true;boss(p,2)}
  }else if(g.mode!=='boss'){
    if(p.scroll>=length&&!p.boss&&!p.slow&&p.mid){
      if(p.end){
        p.scroll=p.carry||0;p.carry=0;p.mid=false;p.end=false
        p.wave=Math.max(0,p.wave-length/waveDistance);p.sector++;p.stage=(p.stage+1)%10
      }else{p.end=true;boss(p,2)}
    }
    if(p.scroll>=length/2&&!p.mid){p.mid=true;boss(p,1)}
  }
  if(p.mapStage!==p.stage)p.enemies=p.enemies.filter(e=>e.type!=='rock'&&e.type!=='wall')
  if(p.mapSector!==p.sector){
    p.startIn=countdown
    p.shots=p.shots.filter(b=>b.kind!==seekerKind)
    p.think=p.steerX=p.steerY=0
    surface(p)
    return
  }
  bonusTargets(g,p)
  if(g.mode!=='boss'&&!p.boss&&p.wave<length/waveDistance&&p.scroll>=p.wave*waveDistance)wave(p,p.wave++)
  surface(p,t)
  launchSeekers(p)
  projectiles(p,t,g.time)
  advanceEnemies(g,p,t,scroll)
  collect(g,p,scroll,t)
  if(!p.dead&&p.lastHit!==p.flightTicks&&!p.slow&&++p.cleanTicks===1800){
    award(p,p,'30 S OHNE TREFFER',250)
    p.cleanTicks=0
  }
  if(exposed&&p.respawnWindow)p.respawnWindow--
  if(p.hp>0&&p.hp<ships[p.ship].hp*.15){
    p.criticalTicks++
    p.longestCritical=Math.max(p.longestCritical,p.criticalTicks)
  }else p.criticalTicks=0
}
export function tick(g){
  if(g.finished)return
  g.time+=dt
  if(g.time<0)return
  g.leader=Math.max(...g.players.map(p=>metric(g,p)))
  const rows=standings(g)
  const lastRank=rows.findLast(p=>p.outAt==null)?.rank??1
  const span=Math.max(1,lastRank-1)
  for(const row of rows){
    const pilot=g.players[row.slot]
    if(pilot.outAt!=null)continue
    pilot.rank=row.rank
    if(row.rank>1&&row.rank===lastRank)pilot.lastTicks++
    pilot.rankFraction=(row.rank-1)/span
    if(pilot.lockUntil&&!row.lock)pilot.lockUntil=0
  }
  // Resolve flights before input so both pilots see the same 60-tick warning.
  for(const q of g.players)if(q.pending){
    const flight=q.pending
    flight.t+=dt
    g.players[flight.slot].outgoing.t=flight.t
    if(flight.t>=1-1e-8)impact(g,q)
  }
  for(const p of g.players){
    step(g,p)
    p.gap=approachingGap(g,p)
  }
  recordRanks(g,standings(g))
  // Resolve the first kill only after every pilot has played this tick.
  if(g.firstKill===undefined&&g.players.some(p=>p.kills)){
    const pilots=g.players.filter(p=>p.kills)
    g.firstKill=pilots.length===1?pilots[0].slot:null
    g.firstKillTime=g.time
  }
  if(g.mode==='survival'){
    // Resolve every pilot in the same tick before deciding the last survivor.
    const alive=g.players.filter(p=>p.outAt==null).length
    g.finished=alive<=(g.players.length===1?0:1)
  }else if(secondsRemaining(g,g.time)<=0){g.time=g.minutes*60;g.finished=true}
}
const metrics={
  first:(p,g)=>Number(g.firstKill===p.slot),
  ground:p=>p.groundKills,loot:p=>p.loot,sabotage:p=>p.sabotagesTaken,
  last:p=>p.lastTicks,hits:p=>p.hitsTaken,deaths:p=>p.deaths.length,
  accuracy:p=>p.shotsFired?p.shotsHit/p.shotsFired:0,
  gap:p=>p.longestGap,inputs:p=>p.bot<0?p.inputs:0,nova:p=>p.novaBest,
  unlucky:p=>p.earlyHits,survivor:p=>p.longestCritical
}
const decimal=n=>n.toFixed(2).replace('.',',')
function awardResult(id,value,p,g){
  if(id==='first')return decimal(g.firstKillTime)+' s'
  if(id==='last'||id==='gap'||id==='survivor')return decimal(value*dt)+' s'
  if(id==='accuracy')return decimal(value*100)+' % ('+p.shotsHit+'/'+p.shotsFired+')'
  return String(value)
}
// Fix eligibility before revealing any awards. Each team contributes once
// to the midpoint, even with uneven rosters.
function bonusLimits(rows,mode,unit){
  const field=mode==='team'?[rows[0],rows.at(-1)]:rows
  const a=field[Math.floor((field.length-1)/2)],b=field[Math.floor(field.length/2)]
  const middle=(a.value+b.value)/2
  const limits=[]
  for(const p of rows){
    // One regular award plus up to two earned catch-up awards.
    const step=mode==='survival'?1:unit
    let extra=Math.floor((middle-p.value)/step)
    if(mode==='boss'){
      extra=a.bosses===b.bosses&&p.bosses===middle
        ?Math.floor(((a.score+b.score)/2-p.score)/unit)
        :Math.ceil(middle-p.bosses)
    }
    limits[p.slot]=1+clamp(extra,0,2)
  }
  return limits
}
export function finalScores(g){
  // Compare the unrounded statistics before any bonuses change the ranking.
  const rows=standings(g).map(p=>({...p,base:p.score}))
  const unit=achievementPoints(g.time)
  const limits=bonusLimits(rows,g.mode,unit)
  const earned=g.players.map(()=>0)
  g.awards=[]
  for(const award of achievements){
    const values=g.players.map(p=>metrics[award.id](p,g))
    const best=Math.max(...values)
    if(!best||values.indexOf(best)!==values.lastIndexOf(best))continue
    const p=g.players[values.indexOf(best)]
    const slot=p.slot,number=++earned[slot]
    const points=number<=limits[slot]?unit:0
    g.awards.push({...award,slot,points,catchup:number>1&&points>0,result:awardResult(award.id,best,p,g)})
  }
  return scoreAt(rows,g.mode,g.awards,g.awards.length)
}
function metric(g,p){
  if(g.mode==='survival')return livesLeft(p,g.time)
  if(g.mode==='boss')return p.bosses*1000000+p.score
  if(g.mode==='team')return g.players.reduce((sum,q)=>sum+(q.team===p.team?q.score:0),0)
  return p.score
}
export function standings(g){
  const rows=g.players.map(p=>{
    const {id,name,slot,ship,score,kills,team,bosses,stage,bot}=p
    return {id,name,slot,ship,color:p.color,score,kills,team,bosses,stage,sector:p.sector,bot,bank:round(p.bank*2)/2,x:round(p.x),y:round(p.y),
      lives:g.mode==='survival'?livesLeft(p,g.time):undefined,outAt:p.outAt,
      lock:targetLock(g,p),dead:p.dead?Math.ceil(p.dead-1e-8):0,distance:p.distance,best:Math.floor(p.best),deaths:p.deaths.length,last:p.deaths.at(-1)}
  })
  return rankRows(rows,g.mode)
}
