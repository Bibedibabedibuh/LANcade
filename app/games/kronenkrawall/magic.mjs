import {capacity,canHeal} from '../../public/kronenkrawall/champions.js'
import {health,towers,keepProtection} from '../../public/kronenkrawall/rules.js'
import {center,distance,edgeDistance} from '../../public/kronenkrawall/defense.js'
import {barrier} from '../../public/kronenkrawall/routes.js'
import {ability,spellStats} from '../../public/kronenkrawall/magic.js'

const eps=1e-8
const living=u=>u?.n&&!u.back
const friendly=(g,p,u)=>g.players[u.i]?.team===p.team
const local=(g,to,here)=>{
 const guard=g.champions[to]
 return guard?.to===to?[...here,guard]:here
}
const eligible=b=>b.hp>0&&b.k!==18
const source=(g,i,to)=>({i,to,k:-1,raid:g.groups.find(u=>u.to===to&&u.i===i&&!u.back&&u.raid)?.raid})

export function activate(g,p,rescue=false){
 const a=ability(p),h=g.champions[p.i],w=a.active,t=g.t
 p.skill=t+a.cooldown;p.boost=t+a.duration
 h.hp=Math.min(h.stats.max,h.hp+a.heal)
 if(a.primary==='king'){
  h.vial=p.boost;h.vialDamage=w.damage;h.vialSpeed=w.speed
 }else if(a.primary==='queen'){
  h.hidden=p.boost;h.flat=w.flat
 }else if(a.primary==='warden'){
  h.aura={...w,start:t,next:t,left:w.pulses}
  tome(g,p,h,g.groups.filter(u=>u.to===h.to&&u.eta<=t))
 }else{
  if(a.primary==='champion'){h.disarm=p.boost;h.winding=null}
  g.powers.push({kind:a.primary,hero:h,to:h.to,weapon:w,at:t+(rescue?0:w.delay??0),aim:h.target,rival:h.rival,seen:new Set()})
 }
 if(a.puppet){
  // A continuous LAN round permits repeated casts but only one escort per hero.
  for(const u of g.groups)if(u.i===p.i&&u.summon)u.n=0
  const summon=a.puppet
  if(summon.hide)h.hidden=t+summon.hide
  for(let n=summon.count,j=0;n>0;n-=summon.batch,j++){
   const eta=t+j*summon.gap,count=Math.min(n,summon.batch)
   g.groups.push({summon,id:++g.uid,i:p.i,to:h.to,k:summon.k,n:count,hp:count*summon.hp,
    x:h.x,y:h.y,eta,start:t,edge:h.edge??0,order:0,hit:0,assist:h.to===p.i||h.assist,
    hidden:summon.invisible?eta+summon.duration:0,vial:eta+summon.duration,
    vialSpeed:summon.extraSpeed,vialDamage:summon.damage})
  }
 }
}

// The tome follows its bearer. Its last pulse continues protecting units
// outside the circle for the shield time specified by the aura.
function tome(g,p,h,here){
 const a=h.aura
 if(!a||a.next>g.t+eps)return
 for(const u of here.includes(h)?here:[...here,h]){
  if(living(u)&&friendly(g,p,u)&&distance(u,h)<=a.radius+eps)
   u.tome=Math.max(u.tome||0,a.next+a.linger)
 }
 a.next+=a.interval
 if(!--a.left)delete h.aura
}
// Each source pulses on its own deployment clock. Overlap changes the cap
// without refilling damage already absorbed by the unit's extra HP.
function lifeGem(g,h,here){
 if(h.stats?.skin!=='warden'||h.lifeAt>g.t+eps)return
 const a=ability(g.players[h.i]).life
 const elapsed=g.t-h.eta
 const pulse=Math.round(elapsed/a.interval)
 if(!pulse||Math.abs(elapsed-pulse*a.interval)>eps)return
 h.lifeAt=g.t+a.interval
 for(const u of here){
  if(u===h||!living(u)||!friendly(g,g.players[h.i],u)||!canHeal(u)||distance(u,h)>a.radius+eps)continue
  if(!(u.lifeUntil>=g.t-eps)){u.life=0;u.lifeCap=0;u.sources=new Map()}
  const total=Math.min(a.cap*u.n,capacity(u)*a.bonus)
  u.sources.set(h.id,{until:h.lifeAt,cap:total})
  let cap=total
  for(const [id,source] of u.sources){
   if(source.until<g.t-eps)u.sources.delete(id)
   else cap=Math.max(cap,source.cap)
  }
  u.life=Math.max(0,u.life+cap-u.lifeCap)
  u.lifeCap=cap;u.lifeUntil=h.lifeAt
 }
}

function freeze(v,until){
 v.ice=Math.max(v.ice||0,until)
 v.winding=null
}
function rage(u,r,at){
 const preferred=[1,3,4,5,6,7].includes(u.k)
 const speed=u.stats?r.speed*r.heroSpeed:preferred?r.preferred:r.speed
 const damage=r.damage*(u.stats?r.heroScale:1)
 if(u.fury>at&&u.rageDamage>damage)return
 u.fury=at+r.linger;u.rageDamage=damage;u.rageSpeed=speed
}

const quakes=new WeakMap()
function pulse(g,f,here,hurt,hitBuilding,effect){
 const {i,to,k,stats:r,next:at}=f,p=g.players[i],target=g.players[to]
 if(!f.count)effect(g,to,f,f,10+k)
 for(const u of local(g,to,here)){
  if(!living(u)||distance(u,f)>r.radius+eps)continue
  if(!friendly(g,p,u)){
   if(k===0)hurt(g,u,r.hit,p)
   if(k===0||k===2||k===5)freeze(u,at+r.duration)
  }else if(canHeal(u)){
   if(k===1)u.hp=Math.min(capacity(u),u.hp+r.heal*(u.stats?r.heroScale:1))
   if(k===4)rage(u,r,at)
   if(k===5){
    freeze(u,at+r.duration)
    u.protection=Math.max(u.guard>at?u.protection:0,r.protection)
    u.guard=at+r.duration
   }
  }
 }
 if(!target||target.out||target.dnf||target.team===p.team||![0,2,3].includes(k))return
 const caster=source(g,i,to)
 for(const b of target.base){
  if(!eligible(b)||edgeDistance(f,b)>r.radius+eps)continue
  if(k===2){freeze(b,at+r.duration);continue}
  if(b.k===14||b.k===20)continue
  if(k===0){
   if(!b.k||b.k===13)continue
   freeze(b,at+r.duration)
   hitBuilding(g,target,caster,b,r.hit,true)
  }else{
   // Count casts per structure, not the five individual pulses of each cast.
   if(!f.depths.has(b)){
    const depth=b.hp===health(b.k,b.l)?1:(quakes.get(b)??0)+1
    quakes.set(b,depth);f.depths.set(b,depth)
   }
   const n=f.depths.get(b)
   const fraction=barrier(b)?r.damage/n+r.wall*(n-1)**2/100/r.pulses:r.damage/(2*n-1)
   hitBuilding(g,target,caster,b,health(b.k,b.l)*fraction/keepProtection(g,to,b.k),true)
  }
 }
}
export function cast(g,p,k,to,x,y){
 const level=p.spellLevels[k],stats=spellStats(k,level),start=g.t+stats.delay
 g.fields.push({i:p.i,to,k,x,y,level,stats,start,end:start+stats.duration,next:start,count:0,
  depths:k===3?new Map():undefined})
}

// The shield prefers defenses and never visits a target twice. The orb
// travels straight along the initial heading, including targets behind it.
function projectile(g,s,here,hurt,hitBuilding,effect){
 const {hero:h,to,weapon:w,seen}=s,p=g.players[h.i],v=g.players[to]
 if(s.at>g.t+eps)return true
 if(!s.origin&&(!living(h)||h.to!==to))return false
 const origin=s.origin??{x:h.x,y:h.y}
 const targets=[]
 for(const u of local(g,to,here))if(living(u)&&!friendly(g,p,u)&&!(u.hidden>g.t)&&!seen.has(u))
  targets.push({obj:u,pos:u})
 if(v&&v.team!==p.team&&!v.out&&!v.dnf)for(const b of v.base)
  if(eligible(b)&&!barrier(b)&&!seen.has(b))targets.push({obj:b,pos:center(b),building:true})
 const impact=q=>{
  seen.add(q.obj)
  if(q.building)hitBuilding(g,v,h,q.obj,w.hit)
  else hurt(g,q.obj,w.hit,p)
  if(w.slow){q.obj.chill=g.t+w.chill;q.obj.slow=w.slow}
 }
 if(s.kind==='champion'&&s.pending){
  const q=targets.find(a=>a.obj===s.pending)
  if(q)impact(q)
  if(seen.size>=w.targets)return false
 }
 const rank=q=>(q.building&&towers.includes(q.obj.k)?0:1000)+distance(origin,q.pos)
 const nearest=targets.sort((a,b)=>rank(a)-rank(b))[0]
 if(!nearest)return false
 const aim=!s.origin&&targets.find(q=>q.obj===s.aim||q.obj.id!=null&&q.obj.id===s.rival)
 const first=aim&&(s.kind==='prince'||(rank(aim)<1000)===(rank(nearest)<1000))?aim:nearest
 if(s.kind==='champion'){
  const d=distance(origin,first.pos)
  if(s.origin&&d>w.range)return false
  effect(g,to,!s.origin?h:{...origin,k:2,n:1},first.pos,2)
  s.origin={x:first.pos.x,y:first.pos.y};s.pending=first.obj;s.at+=d/w.speed
  return true
 }
 if(!s.origin){
  s.origin=origin
  const d=distance(origin,first.pos)
  s.dx=d?(first.pos.x-origin.x)/d:Math.SQRT1_2
  s.dy=d?(first.pos.y-origin.y)/d:Math.SQRT1_2
  const reach=w.speed*w.duration
  effect(g,to,h,{x:h.x+s.dx*reach,y:h.y+s.dy*reach},2)
 }
 const reach=w.speed*Math.min(w.duration,g.t-s.at)
 for(const q of targets){
  const x=q.pos.x-origin.x,y=q.pos.y-origin.y,along=x*s.dx+y*s.dy
  if(along>=0&&along<=reach+eps&&Math.abs(x*s.dy-y*s.dx)<=w.radius+eps)impact(q)
 }
 return g.t<s.at+w.duration-eps
}

export function updateFields(g,battles,hurt,hitBuilding,effect){
 for(const h of g.champions)if(living(h)&&h.eta<=g.t){
  const here=battles[h.to]
  if(h.aura)tome(g,g.players[h.i],h,here)
  if(here.length)lifeGem(g,h,local(g,h.to,here))
 }
 if(g.powers.length)g.powers=g.powers.filter(s=>projectile(g,s,battles[s.to],hurt,hitBuilding,effect))
 if(!g.fields.length)return
 g.fields=g.fields.filter(f=>{
  if(g.players[f.i].dnf||g.players[f.i].out)return false
  if(f.count<f.stats.pulses&&g.t+eps>=f.next){
   pulse(g,f,battles[f.to],hurt,hitBuilding,effect)
   f.next=f.start+(++f.count)*f.stats.interval
  }
  return f.end>g.t+eps
 })
}
