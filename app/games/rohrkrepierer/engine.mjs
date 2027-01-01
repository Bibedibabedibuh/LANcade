import {W,bed,col,floor,G,HZ,clamp,ax,muzzle,charge,weapons,lengthFor,colors,ground,surface,steer,ranked,onFoam,
  available,remoteShot,inZone,NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD,TELEPORT,lead,BOUNTY,
  allies,TEAMS,LIVES,ROULETTE,teleportLanding} from '../../public/rohrkrepierer/rules.js'
import {beforeStep,afterStep,spin} from './finale.mjs'
import {startTurns,beforeTurn,afterTurn,canAct,accepts,pass,shotFired} from './turns.mjs'
import {terrain,materialAt,crater,build,settle,foamTick} from './terrain.mjs'
import {supplies,detonate,storeWeapon} from './supply.mjs'
import {bot} from './bots.mjs'
import {deploy,advanceSquads} from './squads.mjs'
import {records,recordHit} from './awards.mjs'
import {teamPlan} from './lineup.mjs'
import {launch,contact,finishSalvo,loss as recordLoss,knockout} from './recap.mjs'

export function match(roster,settings={},seed=123,positions){
  const {map=0,duration=180,wind=5,bounty=2,mode=0,teams=2,tiebreak=0}=settings
  let s=seed>>>0
  const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
  const n=roster.length
  const columns=terrain(map,random,n)
  const breeze=wind?(random()<.5?-1:1)*(1+Math.floor(random()*wind)):0
  const g={tick:-180,end:duration*HZ,wind:breeze,bounty,mode,tiebreak,
    map,seed,random,L:lengthFor(n),rev:0,changes:[],unstable:new Set(),columns,original:columns.map(a=>a[0]),
    packs:[],zones:[],squads:[],dropAt:60,contestAt:45*HZ,players:[],foam:[],shots:[],events:[],serial:0}
  const plan=mode===TEAMS?teamPlan(roster,teams):null
  for(const [slot,user] of roster.entries()){
    const position=positions?.[slot]??(slot%2?n-1-(slot>>1):slot>>1)
    const x=(position+.5)*W/n
    const p={...user,slot,color:user.profileColor||colors[slot],x,y:surface(g,x),vx:0,vy:0,tilt:0,dir:0,
      hp:100,shield:0,absorb:0,shieldReady:0,special:TELEPORT,reserve:[],lock:0,safe:0,dead:0,
      timer:3,approach:x<W/2?1:-1,
      angle:x<W/2?52:128,goal:x<W/2?52:128,power:68,weapon:0,since:null,
      kills:0,assists:0,losses:0,self:0,score:0,bonus:0,streak:Array(n).fill(0),earth:0,airHits:0,long:0,shots:0,
      seq:0,last:0,think:Math.floor(random()*38),moveUntil:0,damage:new Map(),records:records()}
    if(mode===LIVES)p.lives=3
    if(mode===TEAMS){
      p.team=plan.members[slot].team
      p.color=colors[p.team]
    }
    g.players.push(p)
  }
  if(mode===ROULETTE){spin(g);g.spinAt=15*HZ}
  if(settings.combat===1)startTurns(g,settings)
  return g
}
function event(g,type,p,x=p.x,y=p.y,extra={}){
  const e={id:++g.serial,t:g.tick,type,i:p.slot,x,y,...extra}
  g.events.push(e)
  return e
}
function recordBlock(g,p,h,n){
  // The number belongs only to the defender. The shared event carries
  // the side of the impact and identifies who should see a shield icon.
  let block=p.block?.t===g.tick&&g.events.findLast(e=>e.type==='block'&&e.i===p.slot&&e.t===g.tick)
  if(!block){
    p.block={t:g.tick,n:0}
    block=event(g,'block',p,p.x,p.y,{shooters:[],side:Math.sign(-h.dx||h.o.x-p.x)||1})
  }
  p.block.n+=n
  if(!block.shooters.includes(h.o.slot))block.shooters.push(h.o.slot)
}
export function act(g,p,key,targetX){
  const t=g.tick
  if(t<0||p.dead||p.dnf||g.done||g.last)return
  if(g.turn&&!canAct(g,p,key))return
  if(g.sudden&&(key==='shield'||p.weapon!==0))return
  if(g.roulette!=null&&p.weapon!==g.roulette&&p.weapon!==TELEPORT)return
  if(key==='shield'&&p.shieldReady<=t){
    if(g.turn){p.shield=g.end;g.turn.shielded=true}
    else{p.shield=t+90;p.shieldReady=t+9.5*HZ}
    p.absorb=g.turn?25:50;event(g,'shield',p)
  }
  if(key==='mode'&&p.weapon===BOUNCE)p.timer=p.timer===5?2:p.timer+1
  if(key==='mode'&&p.weapon===STRIKE)p.approach*=-1
  if(key==='down'&&t>=p.lock&&p.since==null)p.since=t
  if(key==='cancel')p.since=null
  const w=p.weapon
  let destination
  if(key==='teleport'){
    if(w!==TELEPORT||t<p.lock)return
    destination=teleportLanding(g,p,targetX)
    if(!destination)return
  }else{
    if(key!=='up'||p.since==null)return
    p.power=charge(p,t)
  }
  p.since=null
  if(w>=4&&w!==g.roulette&&!available(p,w))return
  if(w>=4&&w!==g.roulette){
    if(w===p.special)p.special=p.reserve.shift()??null
    else p.reserve.splice(p.reserve.indexOf(w),1)
    if(!available(p,w))p.weapon=g.roulette??0
  }
  p.safe=t
  if(destination&&g.turn)g.turn.teleported=true
  else p.shots++
  if(destination)return warp(g,p,destination)
  const m=muzzle(p,g.L,p.power)
  p.vx-=m.vx*.05
  const b={...m,id:++g.serial,owner:p.slot,w,born:t,origin:p.x,angle:p.angle,power:p.power,life:p.losses}
  launch(p,b)
  if(w===BOUNCE)b.fuse=t+p.timer*HZ
  if(w===STRIKE)b.approach=p.approach
  g.shots.push(b)
  event(g,'fire',p,m.x,m.y,{w})
  if(g.turn)shotFired(g)
}
export function input(g,p,m){
  if(g.done||g.last||p.dnf||!Number.isSafeInteger(m.seq)||m.seq<=p.seq||!Number.isInteger(m.tick)||
    m.tick<g.tick-30||m.tick>g.tick+8||![-1,0,1].includes(m.dir)||!Number.isFinite(m.angle)||
    !Number.isInteger(m.weapon)||!weapons[m.weapon]||(m.weapon>=4&&m.weapon!==g.roulette&&!available(p,m.weapon))||!Number.isFinite(m.power))return
  if(g.sudden&&m.weapon!==0||g.roulette!=null&&m.weapon!==g.roulette&&m.weapon!==TELEPORT)return
  if(g.turn&&!accepts(g,p,m))return
  p.last=g.tick;p.seq=m.seq
  if(p.dead)return
  if(g.turn){
    if(m.action==='pass')return pass(g)
    if(g.turn.stage==='escape'){p.dir=g.turn.distance>0?m.dir:0;return}
    if(g.turn.stage==='resolve'){
      const b=remoteShot(g,p)
      if(b&&b.id===m.shot)b.trigger=true
      return
    }
  }
  p.dir=m.dir;p.goal=clamp(m.angle,-12,192);p.weapon=m.weapon
  if(g.turn&&g.turn.capacity&&g.turn.distance<=0)p.dir=0
  // Pre-aim while simulation is paused. The first live tick keeps this angle.
  if(g.tick<0||g.turn)p.angle=p.goal
  if(m.adjust)p.power=clamp(Math.round(m.power),10,100)
  // Reject presses sent before the round or sudden-death duel opened.
  if((m.action==='down'||m.action==='teleport')&&m.tick<p.lock)return
  if(m.action==='trigger'){
    p.since=null
    const b=remoteShot(g,p)
    if(b&&b.id===m.shot)b.trigger=true
    return
  }
  act(g,p,m.action,m.targetX)
}
// One combined announcement per gunner and simulation step, independent of points.
function feat(g,p,tag){
  const badge=g.events.findLast(e=>e.t===g.tick&&e.type==='feat'&&e.i===p.slot)
  if(!badge)event(g,'feat',p,p.x,p.y,{tags:[tag]})
  else if(!badge.tags.includes(tag))badge.tags.push(tag)
}
function award(g,p,killer,collapse=false,weapon){
  if(p.dead)return
  const t=g.tick
  // All eliminations on the same tick use the standings before the first one.
  if(g.beforeKO?.t!==t)g.beforeKO={t,...lead(g.players,g.bounty)}
  let paired=false
  p.dead=t+120;p.losses++;p.since=null;p.dir=0;p.hp=0
  knockout(p,t,killer,g.sudden)
  if(g.sudden){
    p.out=true;p.tie=0
    event(g,'ko',p,p.x,p.y,{by:killer?.slot??p.slot})
    return
  }
  if(g.mode===LIVES&&--p.lives===0){p.out=true;p.exit=t}
  if(killer&&killer!==p){
    if(weapon===SHEEP)killer.records.sheep++
    const wins=killer.streak[p.slot]=(killer.streak[p.slot]||0)+1
    const revenge=p.streak[killer.slot]>=2
    p.streak[killer.slot]=0
    const bounty=g.beforeKO.wanted===p.slot&&!killer.dnf
    if(bounty){killer.score+=BOUNTY;killer.bonus+=BOUNTY}
    const rival=(who,other,kind)=>event(g,'rival',who,who.x,who.y,{other:other.slot,kind})
    if(wins===2)rival(p,killer,'nemesis')
    if(wins===3)rival(killer,p,'domination')
    if(revenge)rival(killer,p,'revenge')
    if(g.beforeKO.leader===p.slot)rival(killer,p,bounty?'bounty':'king')
    const counter=killer.damage.get(p.slot)?.lastHit
    if(t-counter<=2*HZ)rival(p,killer,'denied')
    killer.kills++;killer.score+=3
    const previous=g.events.findLast(e=>e.type==='ko'&&e.by===killer.slot&&e.i!==killer.slot)
    if(previous&&t-previous.t<=HZ/2&&!previous.paired){
      feat(g,killer,'double')
      paired=true
    }
    if(killer.hp===1&&!killer.dead)feat(g,killer,'last')
    if(collapse)feat(g,killer,'slide')
    const assist=[...p.damage].filter(([i,a])=>i!==killer.slot&&t-a.t<=300&&(a.n>=25||a.floor))
      .sort((a,b)=>b[1].n-a[1].n||a[0]-b[0])[0]
    if(assist){const a=g.players[assist[0]];a.assists++;a.score++;p.lastKO.assist=a.slot}
  }else{p.self++;p.score--;feat(g,p,'self')}
  event(g,'ko',p,p.x,p.y,{by:killer?.slot??p.slot,paired})
}
function credit(p,i,t,n,broken=false){
  if(i===p.slot)return
  const old=p.damage.get(i)
  p.damage.set(i,{n:n+(old&&t-old.t<=300?old.n:0),t,lastHit:n?t:old?.lastHit,floor:broken||!!(old?.floor&&t-old.t<=240)})
}
function respawn(g,p){
  let best=-Infinity,x=0
  for(let u=30;u<W-20;u+=12){
    const y=surface(g,u)
    let score=Math.min(...g.players.filter(q=>q!==p&&!q.dead&&!q.dnf).map(q=>Math.hypot(q.x-u,q.y-y)),560)
    // Do not respawn a duellist outside practical cannon range.
    if(g.players.length===2){
      const other=g.players[1-p.slot]
      score-=Math.max(0,Math.abs(other.x-u)-1250)
    }
    score-=Math.abs(surface(g,u-15)-surface(g,u+15))*.7
    if(g.zones.some(z=>inZone(z,u)||inZone(z,u-30)||inZone(z,u+30)))score-=600
    for(const b of g.shots)for(let f=.05;f<=.8;f+=.1)
      if(Math.hypot(b.x+b.vx*f-u,b.y+b.vy*f+G*f*f/2-y)<58){score-=160;break}
    if(score>best){best=score;x=u}
  }
  Object.assign(p,{x,y:surface(g,x),vx:0,vy:0,air:false,tilt:0,hp:100,shield:0,absorb:0,shieldReady:0,dead:0,fall:null,hit:null,safe:g.tick+90})
  p.damage.clear()
  const spawn=event(g,'spawn',p)
  // Only a real return on the last life restores a spent capsule.
  if(g.mode===LIVES&&p.lives===1&&!g.sudden&&!available(p,TELEPORT)){
    storeWeapon(p,TELEPORT)
    spawn.teleportRestored=true
  }
}
function warp(g,p,{x,y}){
  event(g,'warp',p,x,y,{fromX:p.x,fromY:p.y})
  p.salvo=p.comparison=null
  Object.assign(p,{x,y,vx:0,vy:0,tilt:0,air:false,fall:null,hit:null})
}
function teleport(g,b,land){
  const p=g.players[b.owner],L=g.L
  if(land){
    for(let i=0;i<=2*L;i++){
      const x=b.x+(i%2?1:-1)*Math.ceil(i/2)*2
      const destination=teleportLanding(g,p,x)
      if(destination)return warp(g,p,destination)
    }
  }
  storeWeapon(p,TELEPORT)
  event(g,'refund',p)
}
function splitBanana(g,b,live){
  for(let i=-2;i<=2;i++){
    live.push({...b,id:++g.serial,volley:b.id,born:g.tick,split:true,trigger:false,bounces:0,
      vx:i*59,vy:-142+Math.abs(i)*14,y:b.y-7})
  }
  event(g,'split',g.players[b.owner],b.x,b.y)
}
function fly(g,b,live,impacts){
  const t=g.tick
  const warp=b.w===TELEPORT
  if(warp&&(g.players[b.owner].dead||g.players[b.owner].losses!==b.life))return
  const level=x=>floor(g.columns,g.foam,x,t)
  if(b.trigger){
    if(b.w===SHEEP){impacts.push(b);return}
    if(b.w===BANANA){splitBanana(g,b,live);return}
    if(b.w===6){b.guided=true;event(g,'guide',g.players[b.owner],b.x,b.y)}
    b.trigger=false
  }
  if(b.fuse&&t>=b.fuse){impacts.push(b);return}
  if(b.rolling){
    const slope=clamp((level(b.x+12)-level(b.x-12))/24,-1,1)
    b.vx=clamp(b.vx*.98+slope*9,-120,120)
    b.x=clamp(b.x+b.vx/HZ,1,W-1)
    b.y=Math.min(b.y+4,level(b.x)-4)
    if(detonate(g,b,impacts))return
    if(t>=b.rolling||g.players.some(p=>!p.dead&&!p.dnf&&!allies(p,g.players[b.owner])&&p.safe<=t&&Math.hypot(p.x-b.x,p.y-b.y)<g.L*.48))impacts.push(b)
    else live.push(b)
    return
  }
  if(b.w===6&&b.guided){
    const target=g.players.filter(p=>p.slot!==b.owner&&!allies(p,g.players[b.owner])&&!p.dead&&!p.dnf&&p.safe<=t)
      .map(p=>({p,d:Math.hypot(p.x-b.x,p.y-b.y)})).sort((a,b)=>a.d-b.d)[0]
    if(target&&target.d<260){
      const seconds=Math.max(.12,(target.p.y-b.y)/Math.max(80,b.vy))
      b.vx+=clamp((target.p.x-b.x)/seconds-b.vx,-7,7)
    }
  }
  if(b.w===2&&!b.split&&b.vy>=0){
    for(const k of [-1,0,1])live.push({...b,id:++g.serial,split:true,vx:b.vx+k*68,vy:20+Math.abs(k)*10})
    event(g,'split',g.players[b.owner],b.x,b.y);return
  }
  const steps=Math.ceil(Math.hypot(b.vx,b.vy)/90)+1,dt=1/HZ/steps
  for(let j=0;j<steps;j++){
    if(b.drill!=null){
      b.x+=b.vx*dt;b.y+=b.vy*dt
      b.drill-=Math.hypot(b.vx,b.vy)*dt
      if(b.drill<=0||b.y>bed(col(b.x),g.map)){impacts.push(b);return}
      continue
    }
    b.vx+=ax(g.wind)*dt;b.vy+=G*dt
    b.x+=b.vx*dt;b.y+=b.vy*dt
    if(b.fuse&&(b.x<0||b.x>=W)){b.x=clamp(b.x,1,W-1);b.vx=-b.vx}
    if(b.x<0||b.x>=W||(!b.fuse&&t-b.born>480)){
      if(warp)teleport(g,b,false)
      return
    }
    if(warp){
      if(ground(g.columns,g.foam,b.x,b.y,t))impacts.push(b)
      else continue
      return
    }
    if(detonate(g,b,impacts))return
    const hit=b.w!==3&&g.players.find(p=>!p.dead&&!p.dnf&&!allies(p,g.players[b.owner])&&p.safe<=t&&(p.slot!==b.owner||t-b.born>9)&&
      Math.hypot(b.x-p.x,(b.y-p.y+g.L*.27)*1.32)<g.L*(p.shield>t?.91:.48))
    if(hit||ground(g.columns,g.foam,b.x,b.y,t)){
      if(b.w===SQUAD){
        contact(g,b)
        deploy(g,b)
        event(g,'deploy',g.players[b.owner],b.x,b.y,{w:b.w,angle:b.angle,power:b.power})
        return
      }
      if(b.w===SHEEP&&!hit){
        b.fuse??=t+300
        b.rebounded=true
        b.vx=(Math.sign(b.vx)||1)*112
        b.vy=-145
        b.y=level(b.x)-8
        event(g,'bleat',g.players[b.owner],b.x,b.y)
        live.push(b);return
      }
      if(!hit&&(b.w===BOUNCE||b.w===BANANA&&!b.bounces)){
        const slope=clamp((level(b.x+6)-level(b.x-6))/12,-1,1)
        const normal=(b.vy-slope*b.vx)/(1+slope*slope)
        b.vx=clamp((b.vx+2*slope*normal)*.52,-150,150)
        b.vy=-clamp(Math.abs(b.vy-2*normal)*.48,58,140)
        b.y=Math.min(b.y,level(b.x))-4
        b.bounces=(b.bounces||0)+1
        b.rebounded=true
        event(g,'bounce',g.players[b.owner],b.x,b.y)
        live.push(b);return
      }
      if(b.w===BANANA&&!b.split)splitBanana(g,b,live)
      if(b.w===4&&!hit){
        b.rolling=t+105;b.vy=0;b.vx=Math.sign(b.vx)*54;b.y=level(b.x)-4
        live.push(b);return
      }
      if(b.w===5&&!b.split){
        contact(g,b)
        for(let k=-2;k<=2;k++)live.push({...b,id:++g.serial,split:true,vx:k*59,vy:-115+Math.abs(k)*17,y:b.y-5})
        event(g,'split',g.players[b.owner],b.x,b.y);return
      }
      if(b.w===1&&!hit&&!g.foam.some(f=>onFoam(f,b.x,b.y,t))){
        b.drill=g.L*.58;b.vx=Math.sign(b.vx)*58;b.vy=111
        event(g,'drill',g.players[b.owner],b.x,b.y);continue
      }
      if(weapons[b.w].zone&&!b.bomb){
        const {id,owner,x,y,w,origin,angle,power,approach}=b
        const z={id,owner,x,y,w,origin,angle,power,approach,salvo:b.salvo,start:t,end:t+weapons[w].duration}
        if(w===NAPALM){
          z.left=z.right=weapons[w].r
          if(g.turn){z.end=g.end;z.burns={}}
        }
        g.zones.push(z)
        if(w!==NAPALM){
          contact(g,b)
          event(g,'signal',g.players[owner],x,y,{w,angle,power})
          return
        }
      }
      if(hit)b.target=hit.slot
      impacts.push(b);return
    }
  }
  live.push(b)
}
// Use the original gunner for delayed effects, even after a respawn.
function advanceZones(g,live,impacts){
  g.zones=g.zones.filter(z=>{
    const age=g.tick-z.start
    if(z.w===NAPALM){
      for(const dir of [-1,1]){
        const side=dir<0?'left':'right',front=z.x+dir*z[side]
        const slope=clamp((surface(g,front+dir*12)-surface(g,front))/12,-1,1)
        const rate=clamp(18+dir*g.wind*2+14*slope,2,42)
        z[side]=Math.min(weapons[NAPALM].zone*1.6,z[side]+rate/HZ,dir<0?z.x:W-z.x)
      }
    }
    if(z.w===NUKE&&g.tick===z.end)impacts.push({...z,id:++g.serial})
    if(z.w===STRIKE&&age>=60&&(age-60)%12===0){
      const x=z.x+((age-60)/12-2)*44*(z.approach??1)
      if(x>=0&&x<W)live.push({...z,id:++g.serial,born:g.tick,bomb:true,x,
        y:floor(g.columns,g.foam,x,g.tick)-320,vx:0,vy:225})
    }
    return g.tick<z.end
  })
}
// All projectiles in a step see the same terrain. Only after contact collection
// are craters, shield absorption, damage, and finally support resolved.
export function resolve(g,impacts){
  const t=g.tick,L=g.L
  const hits=g.players.map(()=>[])
  for(const z of g.zones){
    if(z.w!==NAPALM||t===z.start||(t-z.start)%30)continue
    for(const p of g.players){
      if(p.dead||p.dnf||p.safe>t||allies(p,g.players[z.owner])||!inZone(z,p.x))continue
      if(surface(g,p.x)-p.y>18)continue
      if(g.turn){
        z.burns??={}
        if((z.burns[p.slot]??0)>=4)continue
        z.burns[p.slot]=(z.burns[p.slot]??0)+1
      }
      hits[p.slot].push({o:g.players[z.owner],n:8,broken:false,dx:0,noImpulse:true,source:'fire'})
    }
  }
  impacts.sort((a,b)=>a.id-b.id)
  // Sample before digging. An earlier id cannot harden a simultaneous impact.
  const materials=impacts.length>1?impacts.map(b=>b.w===SQUAD?undefined:materialAt(g,b.x)):null
  for(const [index,b] of impacts.entries()){
    const o=g.players[b.owner],{r,damage}=weapons[b.w]
    if(b.w===TELEPORT)continue
    if(b.w===SQUAD){
      hits[b.target].push({o,n:damage,broken:false,dx:0,noImpulse:true,source:SQUAD})
      continue
    }
    contact(g,b)
    event(g,'impact',o,b.x,b.y,{w:b.w,angle:b.angle,power:b.power})
    if(b.w===3){build(g,b);continue}
    for(const s of g.squads){
      s.units=s.units.filter(u=>Math.hypot(u.x-b.x,u.y-8-b.y)>r)
    }
    g.squads=g.squads.filter(s=>s.units.length)
    const before=g.players.map(p=>surface(g,p.x))
    crater(g,b,r,materials?.[index])
    for(const p of g.players){
      if(p.dead||p.dnf||p.safe>t||allies(p,o))continue
      const dx=p.x-b.x,dy=p.y-L*.25-b.y,d=Math.hypot(dx,dy),direct=p.slot===b.target
      const broken=!p.air&&surface(g,p.x)>before[p.slot]+4
      const n=direct?damage:Math.round(damage*clamp(1-(d-L*.24)/(r+9),0,1))
      if(!n&&!broken)continue
      if(direct&&o!==p){
        if(p.air&&p.vy>0)o.airHits++
        if(Math.abs(b.origin-p.x)>=W/3)o.long++
      }
      hits[p.slot].push({o,n,broken,dx,direct,shot:b})
    }
  }
  const defeated=[]
  for(const p of g.players){
    const hp=p.hp,moving=!p.air&&p.dir!==0&&p.vx*p.dir>g.L*.1
    let direct=false
    let killer,weapon,best=0
    for(const h of hits[p.slot]){
      const absorbed=p.shield>t?Math.min(p.absorb,h.n):0
      p.absorb-=absorbed
      if(!p.absorb)p.shield=0
      if(absorbed)recordBlock(g,p,h,absorbed)
      const n=h.n-absorbed
      const lost=Math.max(0,Math.min(p.hp,n))
      recordHit(p,h,lost,absorbed)
      recordLoss(p,t,lost,h.o.slot,h.source??h.shot.w)
      if(!n&&!h.broken)continue
      p.hp-=n
      if(!h.noImpulse){p.vx+=Math.sign(h.dx)*n*2.2;p.vy-=n*1.45}
      credit(p,h.o.slot,t,n,h.broken)
      if(h.o!==p){
        const collapse=h.broken||(p.air&&p.hit?.slot===h.o.slot&&p.hit.collapse)
        p.hit={slot:h.o.slot,t,collapse,weapon:h.shot?.w}
        if(n&&h.direct){
          direct=true
          feat(g,h.o,'direct')
          if(Math.abs(h.shot.origin-p.x)>=W/3)feat(g,h.o,'long')
          if(moving)feat(g,h.o,'moving')
        }
        if(n&&h.shot?.rebounded)feat(g,h.o,'bank')
      }
      if(n>best){killer=h.o;best=n;weapon=h.shot?.w}
    }
    if(best)event(g,'hit',p,p.x,p.y,{n:hp-Math.max(0,p.hp),direct})
    if(g.turn?.stage==='resolve'&&g.rules.turnSlow&&(best>=45||p.hp<=0&&!p.dead))g.turn.slowUntil=t+15
    if(p.hp<=0&&!p.dead)defeated.push({p,killer,weapon})
    else if(best&&p.hp>0)p.records.close=Math.max(p.records.close,100-p.hp)
  }
  // Evaluate LAST STAND after simultaneous damage, regardless of seat order.
  for(const {p,killer,weapon} of defeated)award(g,p,killer,false,weapon)
  for(const b of impacts)if(b.w===TELEPORT&&!g.players[b.owner].dead)teleport(g,b,true)
}
function flood(g,level){
  for(const p of g.players){
    if(p.dead||p.dnf||p.out||p.y<level)continue
    const n=Math.min(35,p.hp)
    recordLoss(p,g.tick,n,undefined,'flood')
    p.hp-=n
    event(g,'hit',p,p.x,p.y,{n})
    if(!p.hp)award(g,p)
  }
}
export function tick(g){
  if(g.done)return
  const t=++g.tick
  if(t<0)return
  if(g.turn)beforeTurn(g)
  else beforeStep(g)
  g.events=g.events.filter(e=>t-e.t<55)
  for(const p of g.players){
    if(p.dnf||p.out||g.last)continue
    if(p.dead){if(t>=p.dead)respawn(g,p);continue}
    if(g.turn&&p.slot!==g.turn.slot)continue
    if(p.bot!=null)bot(g,p,act)
    else if(t-p.last>30){p.dir=0;p.since=null}
    p.angle+=clamp(p.goal-p.angle,-2.5,2.5)
  }
  const live=[],hits=[]
  advanceZones(g,live,hits)
  advanceSquads(g,hits,event)
  for(const b of g.shots)fly(g,b,live,hits)
  g.shots=live
  if(hits.length||g.zones.some(z=>z.w===NAPALM&&(t-z.start)%30===0))resolve(g,hits)
  settle(g);foamTick(g)
  for(const p of g.players){
    if(p.dnf||p.dead)continue
    const old=p.y,left=p.x
    const driving=g.turn?.slot===p.slot&&g.turn.capacity&&['aim','escape'].includes(g.turn.stage)
    steer(g,p)
    if(driving){
      g.turn.distance=Math.max(0,g.turn.distance-Math.abs(p.x-left))
      if(!g.turn.distance){p.dir=0;p.vx=0}
    }
    finishSalvo(g,p)
    if(p.air)p.fall=Math.min(p.fall??old,p.y)
    else if(p.fall!=null){
      const n=clamp(Math.floor((p.y-p.fall-g.L)*.46),0,45)
      p.fall=null
      if(n&&p.safe<=t){
        const loss=Math.min(p.hp,n)
        recordLoss(p,t,loss,undefined,'fall')
        p.hp-=loss
        event(g,'hit',p,p.x,p.y,{n:loss})
        if(p.hp<=0)award(g,p,p.hit&&t-p.hit.t<=240?g.players[p.hit.slot]:null,p.hit?.collapse,p.hit?.weapon)
        else p.records.close=Math.max(p.records.close,100-p.hp)
      }
      if(p.hit)p.hit.collapse=false
    }
  }
  if(!g.sudden&&!g.last)supplies(g,event)
  if(g.turn)afterTurn(g,flood)
  else afterStep(g)
}
export function result(players){
  const humans=players.filter(p=>p.bot==null),places=[]
  for(const p of ranked(players))if(p.rank){
    while(places.length<p.rank)places.push([])
    if(p.bot==null)places[p.rank-1].push(p.id)
  }
  return {places,participants:humans.map(p=>p.id),dnfIds:humans.filter(p=>p.dnf).map(p=>p.id)}
}
