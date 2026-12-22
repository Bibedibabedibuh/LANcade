import {W,bed,col,floor,G,HZ,clamp,ax,muzzle,charge,weapons,lengthFor,colors,ground,surface,steer,ranked,onFoam,
  available,NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD} from '../../public/rohrkrepierer/rules.js'
import {terrain,crater,build,settle,foamTick} from './terrain.mjs'
import {supplies,detonate} from './supply.mjs'
import {bot} from './bots.mjs'
import {deploy,advanceSquads} from './squads.mjs'

export function match(roster,{map=0,duration=180,wind=5}={},seed=123){
  let s=seed>>>0
  const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
  const n=roster.length
  const columns=terrain(map,random,n)
  const g={tick:-180,end:duration*HZ,wind:wind?Math.min(3,wind):0,maxWind:wind,change:1440,nextWind:0,
    map,seed,random,L:lengthFor(n),rev:0,changes:[],unstable:new Set(),columns,original:columns.map(a=>a[0]),
    packs:[],zones:[],squads:[],dropAt:60,players:[],foam:[],shots:[],events:[],serial:0}
  const slots=Array.from({length:n},(_,i)=>i)
  // Spread neighbouring lobby seats across the landscape.
  for(let i=1;i<n;i+=2)slots[i]=n-1-(i>>1)
  for(let i=0;i<n;i+=2)slots[i]=i>>1
  for(const [slot,user] of roster.entries()){
    const x=(slots[slot]+.5)*W/n
    const p={...user,slot,color:user.profileColor||colors[slot],x,y:surface(g,x),vx:0,vy:0,tilt:0,dir:0,
      hp:100,energy:100,shield:0,absorb:0,regen:0,special:null,reserve:[],cd:Array(weapons.length).fill(0),lock:0,safe:0,dead:0,
      angle:x<W/2?52:128,goal:x<W/2?52:128,power:68,weapon:0,since:null,foam:2,
      kills:0,assists:0,losses:0,self:0,score:0,earth:0,airHits:0,long:0,shots:0,
      seq:0,last:0,think:Math.floor(random()*38),moveUntil:0,damage:new Map()}
    g.players.push(p)
  }
  return g
}
function event(g,type,p,x=p.x,y=p.y,extra={}){
  g.events.push({id:++g.serial,t:g.tick,type,i:p.slot,x,y,...extra})
}
export function act(g,p,key){
  const t=g.tick
  if(t<0||p.dead||p.dnf||g.done)return
  if(key==='shield'&&p.energy>=60&&p.shield<=t){
    p.energy-=60;p.shield=t+90;p.regen=t+120;p.absorb=50;event(g,'shield',p)
  }
  if(key==='down'&&p.since==null)p.since=t
  if(key==='cancel')p.since=null
  if(key!=='up'||p.since==null)return
  const w=p.weapon
  p.power=charge(p,t);p.since=null
  if((w>=4&&!available(p,w))||p.lock>t||(w===3?!p.foam:t<p.cd[w]))return
  const m=muzzle(p,g.L,p.power)
  if(w===3){if(p.foam===2)p.cd[w]=t+360;p.foam--}
  else p.cd[w]=t+weapons[w].delay
  if(w>=4){
    if(w===p.special)p.special=p.reserve.shift()??null
    else p.reserve.splice(p.reserve.indexOf(w),1)
    if(!available(p,w))p.weapon=0
  }
  p.lock=t+54;p.safe=t;p.shots++
  p.vx-=m.vx*.05
  g.shots.push({...m,id:++g.serial,owner:p.slot,w,born:t,origin:p.x,angle:p.angle,power:p.power})
  event(g,'fire',p,m.x,m.y,{w})
}
export function input(g,p,m){
  if(g.done||p.dnf||!Number.isSafeInteger(m.seq)||m.seq<=p.seq||!Number.isInteger(m.tick)||
    m.tick<g.tick-30||m.tick>g.tick+8||![-1,0,1].includes(m.dir)||!Number.isFinite(m.angle)||
    !Number.isInteger(m.weapon)||!weapons[m.weapon]||(m.weapon>=4&&!available(p,m.weapon))||!Number.isFinite(m.power))return
  p.last=g.tick;p.seq=m.seq
  if(p.dead)return
  p.dir=m.dir;p.goal=clamp(m.angle,-12,192);p.weapon=m.weapon
  if(m.adjust)p.power=clamp(Math.round(m.power),10,100)
  act(g,p,m.action)
}
function award(g,p,killer){
  if(p.dead)return
  const t=g.tick
  p.dead=t+120;p.losses++;p.since=null;p.dir=0;p.hp=0
  if(killer&&killer!==p){
    killer.kills++;killer.score+=3
    const assist=[...p.damage].filter(([i,a])=>i!==killer.slot&&t-a.t<=300&&(a.n>=25||a.floor))
      .sort((a,b)=>b[1].n-a[1].n||a[0]-b[0])[0]
    if(assist){const a=g.players[assist[0]];a.assists++;a.score++}
  }else{p.self++;p.score--}
  event(g,'ko',p,p.x,p.y,{by:killer?.slot??p.slot})
}
function credit(p,i,t,n,broken=false){
  if(i===p.slot)return
  const old=p.damage.get(i)
  p.damage.set(i,{n:n+(old&&t-old.t<=300?old.n:0),t,floor:broken||!!(old?.floor&&t-old.t<=240)})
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
    if(g.zones.some(z=>Math.abs(z.x-u)<weapons[z.w].zone+30))score-=600
    for(const b of g.shots)for(let f=.05;f<=.8;f+=.1)
      if(Math.hypot(b.x+b.vx*f-u,b.y+b.vy*f+G*f*f/2-y)<58){score-=160;break}
    if(score>best){best=score;x=u}
  }
  Object.assign(p,{x,y:surface(g,x),vx:0,vy:0,air:false,tilt:0,hp:100,energy:100,dead:0,fall:null,hit:null,safe:g.tick+90})
  p.damage.clear()
  event(g,'spawn',p)
}
function fly(g,b,live,impacts){
  const t=g.tick
  const level=x=>floor(g.columns,g.foam,x,t)
  if(b.fuse&&t>=b.fuse){impacts.push(b);return}
  if(b.rolling){
    const slope=clamp((level(b.x+12)-level(b.x-12))/24,-1,1)
    b.vx=clamp(b.vx*.98+slope*9,-120,120)
    b.x=clamp(b.x+b.vx/HZ,1,W-1)
    b.y=Math.min(b.y+4,level(b.x)-4)
    if(detonate(g,b,impacts))return
    if(t>=b.rolling||g.players.some(p=>!p.dead&&!p.dnf&&p.safe<=t&&Math.hypot(p.x-b.x,p.y-b.y)<g.L*.48))impacts.push(b)
    else live.push(b)
    return
  }
  if(b.w===6&&b.vy>0){
    const target=g.players.filter(p=>p.slot!==b.owner&&!p.dead&&!p.dnf&&p.safe<=t)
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
    if(b.x<0||b.x>=W||(!b.fuse&&t-b.born>480))return
    if(detonate(g,b,impacts))return
    const hit=b.w!==3&&g.players.find(p=>!p.dead&&!p.dnf&&p.safe<=t&&(p.slot!==b.owner||t-b.born>9)&&
      Math.hypot(b.x-p.x,(b.y-p.y+g.L*.27)*1.32)<g.L*(p.shield>t?.91:.48))
    if(hit||ground(g.columns,g.foam,b.x,b.y,t)){
      if(b.w===SQUAD){
        deploy(g,b)
        event(g,'deploy',g.players[b.owner],b.x,b.y,{w:b.w,angle:b.angle,power:b.power})
        return
      }
      if(b.w===SHEEP&&!hit){
        b.fuse??=t+300
        b.vx=(Math.sign(b.vx)||1)*112
        b.vy=-145
        b.y=level(b.x)-8
        event(g,'bleat',g.players[b.owner],b.x,b.y)
        live.push(b);return
      }
      if((b.w===BOUNCE||b.w===BANANA)&&!hit&&(b.bounces||0)<(b.w===BANANA?1:2)){
        const slope=clamp((level(b.x+6)-level(b.x-6))/12,-1,1)
        const normal=(b.vy-slope*b.vx)/(1+slope*slope)
        b.vx=clamp((b.vx+2*slope*normal)*.52,-150,150)
        b.vy=-clamp(Math.abs(b.vy-2*normal)*.48,58,140)
        b.y=Math.min(b.y,level(b.x))-4
        b.bounces=(b.bounces||0)+1
        event(g,'bounce',g.players[b.owner],b.x,b.y)
        live.push(b);return
      }
      if(b.w===BANANA&&!b.split){
        for(let i=-2;i<=2;i++){
          live.push({...b,id:++g.serial,born:t,split:true,bounces:0,vx:i*59,vy:-142+Math.abs(i)*14,y:b.y-7})
        }
        event(g,'split',g.players[b.owner],b.x,b.y)
      }
      if(b.w===4&&!hit){
        b.rolling=t+105;b.vy=0;b.vx=Math.sign(b.vx)*54;b.y=level(b.x)-4
        live.push(b);return
      }
      if(b.w===5&&!b.split){
        for(let k=-2;k<=2;k++)live.push({...b,id:++g.serial,split:true,vx:k*59,vy:-115+Math.abs(k)*17,y:b.y-5})
        event(g,'split',g.players[b.owner],b.x,b.y);return
      }
      if(b.w===1&&!hit&&!g.foam.some(f=>onFoam(f,b.x,b.y,t))){
        b.drill=g.L*.58;b.vx=Math.sign(b.vx)*58;b.vy=111
        event(g,'drill',g.players[b.owner],b.x,b.y);continue
      }
      if(weapons[b.w].zone&&!b.bomb){
        const {id,owner,x,y,w,origin,angle,power}=b
        g.zones.push({id,owner,x,y,w,origin,angle,power,start:t,end:t+weapons[w].duration})
        if(w!==NAPALM){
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
    if(z.w===NUKE&&g.tick===z.end)impacts.push({...z,id:++g.serial})
    if(z.w===STRIKE&&age>=60&&(age-60)%12===0){
      const x=z.x+((age-60)/12-2)*44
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
      if(p.dead||p.dnf||p.safe>t||Math.abs(p.x-z.x)>weapons[z.w].zone)continue
      if(surface(g,p.x)-p.y>18)continue
      hits[p.slot].push({o:g.players[z.owner],n:8,broken:false,dx:0,noImpulse:true})
    }
  }
  for(const b of impacts.sort((a,b)=>a.id-b.id)){
    const o=g.players[b.owner],{r,damage}=weapons[b.w]
    if(b.w===SQUAD){
      hits[b.target].push({o,n:damage,broken:false,dx:0,noImpulse:true})
      continue
    }
    event(g,'impact',o,b.x,b.y,{w:b.w,angle:b.angle,power:b.power})
    if(b.w===3){build(g,b);continue}
    const before=g.players.map(p=>surface(g,p.x))
    crater(g,b,r)
    for(const p of g.players){
      if(p.dead||p.dnf||p.safe>t)continue
      const dx=p.x-b.x,dy=p.y-L*.25-b.y,d=Math.hypot(dx,dy),direct=p.slot===b.target
      const broken=!p.air&&surface(g,p.x)>before[p.slot]+4
      const n=direct?damage:Math.round(damage*clamp(1-(d-L*.24)/(r+9),0,1))
      if(!n&&!broken)continue
      if(direct&&o!==p){
        if(p.air&&p.vy>0)o.airHits++
        if(Math.abs(b.origin-p.x)>=W/3)o.long++
      }
      hits[p.slot].push({o,n,broken,dx})
    }
  }
  for(const p of g.players){
    let killer,best=0
    for(const h of hits[p.slot]){
      const absorbed=p.shield>t?Math.min(p.absorb,h.n):0
      p.absorb-=absorbed
      if(!p.absorb)p.shield=0
      const n=h.n-absorbed
      if(!n&&!h.broken)continue
      p.hp-=n
      if(!h.noImpulse){p.vx+=Math.sign(h.dx)*n*2.2;p.vy-=n*1.45}
      credit(p,h.o.slot,t,n,h.broken)
      if(h.o!==p)p.hit={slot:h.o.slot,t}
      if(n>best){killer=h.o;best=n}
    }
    if(best)event(g,'hit',p,p.x,p.y,{n:best})
    if(p.hp<=0&&!p.dead)award(g,p,killer)
  }
}
export function tick(g){
  if(g.done)return
  const t=++g.tick
  if(t<0)return
  g.events=g.events.filter(e=>t-e.t<55)
  if(t===g.change-120)g.nextWind=Math.round((2*g.random()-1)*g.maxWind)
  if(t===g.change){g.wind=g.nextWind;g.change=t+1200+Math.floor(g.random()*481)}
  for(const p of g.players){
    if(p.dnf)continue
    if(p.foam<2&&t>=p.cd[3]){p.foam++;p.cd[3]=p.foam===2?0:t+360}
    if(p.dead){if(t>=p.dead)respawn(g,p);continue}
    if(t>=p.regen)p.energy=Math.min(100,p.energy+8/HZ)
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
    const old=p.y
    steer(g,p)
    if(p.air)p.fall=Math.min(p.fall??old,p.y)
    else if(p.fall!=null){
      const n=clamp(Math.floor((p.y-p.fall-g.L)*.46),0,45)
      p.fall=null
      if(n&&p.safe<=t){
        p.hp-=n
        event(g,'hit',p,p.x,p.y,{n})
        if(p.hp<=0)award(g,p,p.hit&&t-p.hit.t<=240?g.players[p.hit.slot]:null)
      }
    }
  }
  supplies(g,event)
  if(t>=g.end)g.done=true
}
export function result(players){
  const humans=players.filter(p=>p.bot==null),places=[]
  for(const p of ranked(players))if(p.rank){
    while(places.length<p.rank)places.push([])
    if(p.bot==null)places[p.rank-1].push(p.id)
  }
  return {places,participants:humans.map(p=>p.id),dnfIds:humans.filter(p=>p.dnf).map(p=>p.id)}
}
