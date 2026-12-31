import {readyHero,maintain,knockout,bringHome,awardStar,sentry} from './champions.mjs'
import {firePool} from '../../public/kronenkrawall/balance-data.js'
import {capacity,canHeal} from '../../public/kronenkrawall/champions.js'
import {validPin,deployments,validDrops,position,pin,sideOf,spoils} from '../../public/kronenkrawall/raids.js'
import {activate,cast,updateFields} from './magic.mjs'
import {canEquip,upgrade,manaCost,viable} from '../../public/kronenkrawall/magic.js'
import {think} from './bots.mjs'
import {MAX,C,SIZE,defaults,buildings,units,side,limits,pace,health,power,cost,colors,
 foundation,firstSquad,established,council,buildCost,buildSeconds,training,occupied,production,siegeAttackers,siegeArmor,garrisonReadyAt,unlocked,canAdvance,choices} from '../../public/kronenkrawall/rules.js'
import {center,edgeDistance,footprint,planMove,refund,wallOffer,strip,vacant,threats,canHit,inRange,weapon,baseHit,busySlots,distance} from '../../public/kronenkrawall/defense.js'
import {acquire,attackPlan,barrier,rangeOf,resource,terrain} from '../../public/kronenkrawall/routes.js'

const sum=a=>a.reduce((x,y)=>x+y,0)
const level=(p,k)=>p.base.reduce((n,b)=>n+(b.k===k?power(b):0),0)
const cell=n=>Number.isInteger(n)&&n>=0&&n<SIZE
const asInt=(n,max)=>Number.isInteger(n)&&n>=0&&n<max
const now=(g,dt)=>g.t+Math.ceil(dt*4)/4
const online=p=>p&&!p.out&&!p.dnf
const building=(k,x,y,l=1)=>({k,x,y,l,hp:health(k,l)})
export function match(roster,settings={},seed=7351){
 if(roster.length<2||roster.length>MAX||new Set(roster.map(p=>p.id)).size!==roster.length)throw Error('2–12')
 const r={...defaults,...settings},speed=pace(r)
 const players=roster.map((p,i)=>{
  const team=side(r.mode,i)
  const hero=p.hero??i%8
  const base=[building(0,C,C)]
  return {...p,i,team,color:['team','siege'].includes(r.mode)?colors[team]:p.profileColor||colors[i],base,age:1,progress:0,
   gold:0,wood:0,food:0,mana:0,stage:0,built:[],reserve:Array(units.length).fill(0),queue:[],tech:[0,0,0],
   stars:[],rest:0,gear:-1,spellLevels:Array(6).fill(1),hero:r.heroes?hero:-1,spell:0,skill:0,shield:speed.peace,losses:0,kills:0,conquests:0,raids:0,
   loot:0,glory:0,crown:0,wonder:0,attacks:0,score:0,rank:1}
 })
 return {players,r,speed,seed,t:0,uid:0,champions:[],groups:[],sites:[0,1,2,3,4].map(j=>({owner:-1,hp:j?220:630,max:j?220:630})),
  raids:new Map(),fields:[],powers:[],fires:[],history:[],news:[],fx:[],shells:[],bombs:[],wave:0,event:-1,done:false}
}
function random(g,n){
 g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0
 return Math.floor(g.seed/4294967296*n)
}
function log(g,i,type,to){
 g.news.unshift({i,type,to,t:g.t})
 g.news.length=Math.min(8,g.news.length)
}
function effect(g,to,a,b,k){
 // Non-negative sources are troop types, negative ones are buildings.
 const source=k>=10||a.k==null?null:a.n==null?-1-a.k:a.k
 const origin=source<0?center(a):a
 if(g.fx.length>=100)return
 const fx=[to,origin.x,origin.y,b.x,b.y,k,++g.uid,k>=10?0:a.id??0,source,k>=10||b.n==null?null:b.k]
 // Heroes share weapon IDs with troops, but projectile heights follow their own models.
 if(k<10&&(a.n!=null||b.stats?.skin||a.fired!=null))fx.push(a.stats?.skin,b.stats?.skin,a.fired)
 g.fx.push(fx)
}
function pay(p,gold,wood=0,food=0){
 if(p.gold<gold||p.wood<wood||p.food<food)return false
 p.gold-=gold;p.wood-=wood;p.food-=food
 return true
}
// Each attacker owns a separate record per keep. Reinforcements share the
// opening roster of buildings. Repaired structures cannot score twice.
function startRaid(g,p,v,troops){
 const key=p.i*MAX+v.i
 let raid=g.raids.get(key)
 if(!raid||!g.groups.some(u=>u.i===p.i&&u.to===v.i&&alive(u))){
  const standing=new Set(v.base.filter(b=>b.hp&&!barrier(b)&&b.k!==18))
  raid={i:p.i,to:v.i,at:g.t,sent:0,lost:0,gold:0,broken:0,total:standing.size,keep:false,standing}
  g.raids.set(key,raid)
 }
 raid.sent+=sum(troops)
 return raid
}
export function raidSnapshots(g){
 return Array.from(g.raids.values()).filter(r=>g.players[r.i].bot==null).map(({standing,...record})=>record)
}
function sendGroup(g,i,to,k,n,edge,order,delay=0,point=pin(edge),raid){
 const travel=g.speed.travel*(g.event===4?.65:1)
 let {x,y}=position(point)
 // On islands the voyage ends at the beach, close to the objective.
 if(to>=g.players.length){x=C+Math.sign(x-C)*3;y=C+Math.sign(y-C)*3}
 g.groups.push({id:++g.uid,i,to,k,n,hp:n*units[k][5],x,y,edge:sideOf(point),raid,order,start:g.t+delay,eta:now(g,travel+delay),hit:0})
}
function recall(g,u){
 if(u.summon){u.n=0;return}
 if(u.back)return
 u.back=true;u.start=g.t;u.eta=now(g,g.speed.travel)
}
const alive=u=>u.n>0&&!u.back
const present=(g,u)=>alive(u)&&u.eta<=g.t
export function act(g,p,m){
 if(!online(p)||g.done)return false
 const {k,x,y,to}=m,r=g.speed,base=p.base
 const opening=!established(p)
 if(opening){
  const next=foundation[p.progress]
  if(next!=null){
   if(m.cmd!=='build'||k!==next||base.some(v=>v.k===k))return false
  }else if(m.cmd!=='train'||k!==0||m.n!==firstSquad||p.queue.length)return false
 }
 if((m.cmd==='skill'||m.cmd==='spell')&&!council(p))return false
 const b=base.find(v=>v.x===x&&v.y===y)
 const {slots,cap}=limits(p,r)
 switch(m.cmd){
 case 'row':case 'move':{
  const {count,axis}=m
  if(!cell(x)||!cell(y)||!asInt(axis,2)||![1,3,5].includes(count))return false
  const cells=strip(x,y,count,axis)
  if(m.cmd==='move'){
   if(!cell(m.fromX)||!cell(m.fromY)||!asInt(m.fromAxis,2)||threats(g,p).length)return false
   const {parts,valid,swap}=planMove(base,m)
   if(!valid||!!swap!==(m.swap===true))return false
   if(swap){swap.x=m.fromX;swap.y=m.fromY}
   parts.forEach((v,j)=>Object.assign(v,cells[j]))
   return true
  }
  if(k!==16||!unlocked(p,'build',16)||busySlots(p)>=slots||!vacant(base,cells)||
     base.filter(v=>v.k===16).length+count>buildings[16][5]||!pay(p,...cost(16).map(n=>n*count)))return false
  const batch=++g.uid,until=now(g,r.build*.25*count)
  for(const c of cells)base.push({...building(16,c.x,c.y),until,batch})
  return true
 }
 case 'cancelUpgrade':{
  if(!b?.up||b.repair||!b.job||m.job!==b.job||b.until<=g.t||p.invaded)return false
  const [gold,wood]=refund(b),{store}=limits(p,r)
  p.gold=Math.min(store,p.gold+gold);p.wood=Math.min(store,p.wood+wood)
  delete b.until;delete b.job;delete b.up
  return true
 }
 case 'wallsUp':case 'build':case 'up':{
  if(m.cmd==='wallsUp'||m.cmd==='up'&&b?.k===16){
   const offer=m.cmd==='wallsUp'?wallOffer(p,x,y,m.count,m.axis):wallOffer(p,x,y,1,0)
   if(!offer||busySlots(p)>=slots||p.invaded||!pay(p,...offer.price))return false
   for(const v of offer.parts)v.hp=health(16,++v.l)
   return true
  }
  const up=m.cmd==='up',a=up?b?.k:k
  if(!asInt(a,buildings.length)||!cell(x)||!cell(y)||up!==!!b)return false
  const def=buildings[a]
  if(!up&&!vacant(base,footprint(a,x,y)))return false
  if(busySlots(p)>=slots)return false
  if(up?!a&&!canAdvance(p):!opening&&!unlocked(p,'build',a))return false
  if(up?(!power(b)||b.l>=(a===0?5:Math.min(p.age,3))):base.filter(v=>v.k===a).length>=def[5])return false
  if(!pay(p,...(up?cost(a,b.l):buildCost(p,a))))return false
  const v=b||building(a,x,y)
  if(!b)base.push(v)
  if(up)v.job=++g.uid
  v.up=up;v.until=now(g,buildSeconds(r,a,b?.l,opening))
  return true
 }
 case 'sell':{
  if(!b||!b.k||!power(b)||b.hp<health(b.k,b.l)||threats(g,p).length)return false
  base.splice(base.indexOf(b),1);p.wood=Math.min(limits(p,r).store,p.wood+Math.floor(cost(b.k)[1]/2));return true
 }
 case 'train':{
  const n=m.n
  if(!asInt(k,units.length)||!asInt(n,cap+1)||!n||(!opening&&!unlocked(p,'unit',k)))return false
  if(m.fill!==true&&![1,3,5,10].includes(n))return false
  const offer=training(p,r,k,n,occupied(g,p))
  if(offer.reason||!pay(p,offer.gold,0,offer.food))return false
  const start=Math.max(g.t,...p.queue.filter(q=>units[q.k][1]===offer.facility).map(q=>q.end))
  p.queue.push({k,n,job:++g.uid,start,end:start+offer.duration})
  return true
 }
 case 'cancelTraining':{
  const i=p.queue.findIndex(q=>q.job===m.job)
  if(i<0||!Number.isSafeInteger(m.job)||p.queue[i].end<=g.t)return false
  const [q]=p.queue.splice(i,1),[,facility,,food,gold]=units[q.k]
  const saved=q.end-Math.max(q.start,g.t)
  for(const later of p.queue.slice(i))if(units[later.k][1]===facility){
   later.start-=saved;later.end-=saved
  }
  const {store}=limits(p,r)
  p.gold=Math.min(store,p.gold+gold*q.n)
  p.food=Math.min(store,p.food+food*q.n)
  return true
 }
 case 'research':
  if(!asInt(k,3)||!unlocked(p,'research',k)||!level(p,12)||p.tech[k]>=p.age||!pay(p,120+80*p.tech[k],70))return false
  p.tech[k]++;return true
 case 'trade':
  if(!level(p,14)||!pay(p,0,100))return false
  p.gold+=75;return true
 case 'march':{
  if(!asInt(to,g.players.length+5))return false
  const v=g.players[to],site=g.sites[to-g.players.length],assist=v?.team===p.team
  const hero=m.heroPoint===undefined?null:readyHero(g,p)
  if(m.heroPoint!==undefined&&(!hero||!validPin(m.heroPoint)||to===p.i))return false
  if(!asInt(m.edge,4)||!asInt(m.order,5)||!asInt(m.delay??0,16)||
   !Array.isArray(m.troops)||m.troops.length!==units.length||!m.troops.every((n,i)=>asInt(n,p.reserve[i]+1))||!sum(m.troops)&&!hero)return false
  if(!validDrops(m.drops,site,units.length))return false
  if(!site&&(!online(v)||(assist?(!hero||sum(m.troops)>0):v.shield>g.t||g.t<r.peace)))return false
  if(m.breach!==undefined&&(typeof m.breach!=='boolean'||site&&m.breach))return false
  const waves=hero&&!sum(m.troops)&&!m.breach?[]:deployments(m.troops,m.delay,m.breach)
  if(!waves||g.groups.filter(u=>u.i===p.i&&alive(u)).length+waves.length+Number(!!hero)>32)return false
  const raid=!site&&!assist?startRaid(g,p,v,m.troops):undefined
  for(const {k,n,delay} of waves){
   p.reserve[k]-=n
   sendGroup(g,p.i,to,k,n,m.edge,m.order,delay,m.drops?.[k],raid)
  }
  if(hero){
   const point=m.heroPoint
   sendGroup(g,p.i,to,hero.k,1,m.edge,m.order,m.delay??0,point,raid)
   const u=g.groups.at(-1)
   Object.assign(u,{hero:p.hero,hp:hero.hp,stats:hero.stats,assist})
   g.champions[p.i]=u
   if(raid)raid.sent++
  }
  if(!site&&!assist){p.shield=Math.min(p.shield,g.t);p.attacks++}
  return true
 }
 case 'heroReturn':{
  const u=g.champions[p.i]
  if(!u?.n||u.back||u.to===p.i||u.to!==to)return false
  recall(g,u)
  return true
 }
 case 'return':{
  const here=g.groups.filter(u=>u.i===p.i&&u.to===to&&alive(u))
  for(const u of here)recall(g,u)
  return !!here.length
 }
 case 'equip':
  if((k!==-1&&!asInt(k,2))||p.gear===k||p.boost>g.t||!canEquip(p)||!hasHero(g,p))return false
  p.gear=k
  return true
 case 'spellUp':{
  if(!g.r.magic||!asInt(k,6)||m.level!==p.spellLevels[k])return false
  const offer=upgrade(p,k)
  if(!offer?.ready||!pay(p,offer.gold,offer.wood))return false
  p.spellLevels[k]++
  return true
 }
 case 'skill':
  if(!hasHero(g,p)||p.rest>g.t||g.champions[p.i]?.back||g.champions[p.i]?.eta>g.t||p.skill>g.t||p.base[0].repair)return false
  const hero=g.champions[p.i]
  if(!hero?.n||hero.ice>g.t)return false
  if(hero.hp<hero.stats.max*.75)awardStar(g,p,hero.to,'recover')
  activate(g,p)
  return true
 case 'spell':{
  if(!g.r.magic||!asInt(k,6)||!unlocked(p,'spell',k)||!cell(x)||!cell(y)||p.mana<manaCost||p.spell>g.t||
     !asInt(to,g.players.length+5)||!viable(g,p,k,to))return false
  p.mana-=manaCost;p.spell=now(g,6)
  cast(g,p,k,to,x,y)
  return true
 }
 }
 return false
}
const hasHero=(g,p)=>g.r.heroes&&p.hero>=0&&council(p)
function hurt(g,u,amount,p){
 if(u.tome>g.t)return
 const q=g.players[u.i],old=u.n
 const armor=1+(q?.tech[1]||0)*.12
 amount*=(1-(u.guard>g.t?u.protection:0))/armor
 if(u.lifeUntil>g.t){
  const absorbed=Math.min(u.life,amount)
  amount-=absorbed;u.life-=absorbed
 }
 u.hp=Math.max(0,u.hp-amount)
 // An unused active can rescue its bearer once before the cooldown starts.
 if(!u.hp&&old&&q&&g.champions[u.i]===u&&hasHero(g,q)&&q.skill<=g.t&&!q.base[0].repair){
  awardStar(g,q,u.to,'recover')
  activate(g,q,true)
 }
 u.n=u.stats?Number(u.hp>0):Math.ceil(u.hp/((u.summon?.hp??units[u.k][5])-(u.decay||0)))
 if(u.stats&&old&&!u.n)knockout(g,u)
 if(old&&!u.n&&u.wave&&!g.groups.some(v=>v.n&&v.to===u.to&&v.wave===u.wave))for(const guard of g.champions){
  if(guard?.to===u.to)awardStar(g,g.players[guard.i],u.to,-u.wave)
 }
 if(u.raid)u.raid.lost+=old-u.n
 if(p){p.kills+=old-u.n;p.glory+=(old-u.n)*2}
 if(old>u.n&&u.k===5&&g.players[u.to]&&!u.back&&u.eta<=g.t)blast(g,g.players[u.to],u,old-u.n)
}
function damage(g,u){
 const p=g.players[u.i]
 const base=u.stats?.hit??(u.summon?u.summon.dps*u.summon.interval:units[u.k][6]/units[u.k][13])
 const bonus=Math.max(u.fury>g.t?u.rageDamage:0,u.vial>g.t?u.vialDamage:0)
 return (base+(u.hidden>g.t?(u.flat||0):0))*u.n*(1+(p?.tech[0]||0)*.12+bonus)
}
function removeArmy(g,p){
 g.champions[p.i]=null
 for(const u of g.groups)if(u.i===p.i)u.n=0
 for(const s of g.sites)if(s.owner===p.i){s.owner=-1;s.hp=s.max}
}
function breakBuilding(g,p,b,u){
 const a=g.players[u.i]
 // Keep paid upgrades on their original clock. Repair must finish too.
 if(b.up)b.resume=b.until
 b.hp=0;b.repair=true;b.until=now(g,g.speed.build*2+10)
 if(a){
  if(u.stats&&!barrier(b))awardStar(g,a,p.i,'breach')
  const loot=spoils(p.gold,b.k,u.k===4)
  if(u.raid){
   u.raid.gold+=loot
   if(u.raid.standing.delete(b))u.raid.broken++
   if(!b.k)u.raid.keep=true
   if(u.raid.broken*2>=u.raid.total)awardStar(g,a,p.i,0)
   if(!b.k)awardStar(g,a,p.i,1)
   if(u.raid.broken===u.raid.total)awardStar(g,a,p.i,2)
  }
  p.gold-=loot;a.gold+=loot;a.loot+=loot;a.glory+=!b.k?350:b.k===16?2:18
 }
 if(b.k)return
 log(g,u.i,'sack',p.i);p.losses++
 if(a)a.raids++
 if(['last','horde'].includes(g.r.mode)||g.r.mode==='siege'&&p.i===0){
  p.out=g.t;removeArmy(g,p)
 }else{
  p.shield=now(g,g.speed.travel*2+24)
  for(const v of p.base)if(v.repair)v.until=g.t+8
  if(established(p))p.reserve[0]+=Math.min(5,Math.max(0,limits(p,g.speed).cap-occupied(g,p)))
  if(g.r.assist&&p.progress){p.gold+=100;p.wood+=100}
 }
 for(const v of g.groups)if(v.to===p.i){if(v.i<0)v.n=0;else recall(g,v)}
}

// Host-only state. Snapshots contain positions and visible effects, never paths
// or target references. A newly opened gap invalidates every route in this base.
const grids=new WeakMap(),locks=new WeakMap()
function battlefield(p){
 const stamp=p.base.filter(b=>b.hp&&b.k!==18&&(!barrier(b)||power(b))).map(b=>b.k+':'+b.x+':'+b.y).join('/')
 let grid=grids.get(p)
 if(!grid||grid.stamp!==stamp){
  grid={...terrain(p.base),stamp}
  grids.set(p,grid)
 }
 return grid
}
const combatStep=.05
function speed(g,u){
 const base=u.stats?.speed??u.summon?.speed??units[u.k][8]
 const bonus=Math.max(u.fury>g.t?u.rageSpeed:0,u.vial>g.t?u.vialSpeed:0)
 return (base+bonus)*(1-(u.chill>g.t?u.slow:0))*Math.min(combatStep,Math.max(0,g.t-u.eta))
}
function advance(u,pos,budget,stop=0){
 const d=distance(u,pos),step=Math.min(budget,Math.max(0,d-stop))
 if(step>0){u.x+=(pos.x-u.x)*step/d;u.y+=(pos.y-u.y)*step/d}
 return budget-step
}
// Preparation and recovery are separate. Changing targets cancels a windup.
function strike(g,u,target,aim=target){
 if(u.disarm>g.t)return false
 const row=units[u.k],interval=u.stats?.interval??u.summon?.interval??row[10],first=u.stats?.first??u.summon?.first??row[12]
 if(u.chill>g.t){
  if(u.hit>g.t-combatStep)u.hit+=combatStep*u.slow
  else if(u.winding===target)u.release+=combatStep*u.slow
 }
 const count=row[13],delay=row[14]
 if(u.shots&&u.winding!==target){
  u.shots=0;u.hit=g.t+interval-first-(count-1)*delay
 }
 if(u.hit>g.t+1e-8)return false
 if(u.winding!==target){
  const start=Math.max(g.t-combatStep,u.eta,u.hit||0)
  u.winding=target;u.shots=0;u.release=start+first
  u.pose=[aim.x,aim.y,start,u.release]
 }
 if(g.t+1e-8<u.release)return false
 // Carry the exact deadline across ticks so fractional shot gaps never drift.
 u.fired=u.release
 if(count>1&&++u.shots<count){
  u.release+=delay
  u.pose=[aim.x,aim.y,u.fired,u.release]
 }else{
  u.shots=0;u.winding=null
  u.hit=u.release+interval-first-(count-1)*delay
 }
 return true
}
function support(g,u,here){
 const ally=v=>v.i===u.i&&v.k<9&&canHeal(v)&&alive(v)
 const injured=v=>v.hp<capacity(v)
 const friends=here.filter(ally)
 if(!friends.length){
  if(!g.groups.some(v=>v.to===u.to&&ally(v)))recall(g,u)
  return
 }
 const nearest=list=>list.reduce((a,b)=>distance(u,a)<=distance(u,b)?a:b)
 const wounded=friends.filter(injured)
 const candidates=wounded.length?wounded:friends
 const follow=u.patient=candidates.includes(u.patient)?u.patient:nearest(candidates)
 const range=rangeOf(u)
 if(distance(u,follow)>range+.001){
  u.winding=null;advance(u,follow,speed(g,u),range);return
 }
 if(!injured(follow)||!strike(g,u,follow))return
 const heal=units[u.k][15]
 for(const v of friends)if(distance(follow,v)<=heal.radius)
  v.hp=Math.min(capacity(v),v.hp+units[u.k][6]*u.n*(v.stats?heal.heroScale:1))
 effect(g,u.to,u,follow,3)
}
function hitBuilding(g,p,u,b,amount,spell=false){
 if(!b.hp||b.k===18||p.out)return
 // One siege defender shares the same camp and build slots against every rival.
 const fortification=g.r.mode==='siege'&&!p.i?siegeArmor(g,b.k):1
 b.hp-=spell?amount:amount/(fortification*(1+p.tech[1]*.13))
 if(b.hp<=0){
  breakBuilding(g,p,b,u)
  grids.delete(p)
 }
}
function blast(g,p,u,count,target,strength=0){
 const {death,deathRadius,radius}=units[5][15],pos=target&&center(target)
 effect(g,p.i,u,u,4)
 for(const b of p.base){
  const impact=pos&&edgeDistance(pos,b)<=radius?strength:0
  const dying=edgeDistance(u,b)<=deathRadius?death*count:0
  if(impact||dying)hitBuilding(g,p,u,b,(impact+dying)*(barrier(b)?units[5][11]:1))
 }
}
// All Flame Flinger pools on a building share one burn allowance. Each
// projectile still contributes its direct pulse, including the wall bonus.
const exposure=new WeakMap()
function updateFires(g,battles){
 const f=firePool
 g.fires=g.fires.filter(pool=>{
  const {to,source}=pool,p=g.players[to]
  if(!online(p)||!battles[to].some(u=>u.i===source.i&&alive(u)))return false
  if(pool.next>g.t+1e-8)return true
  const at=pool.next
  for(const b of p.base){
   if(!b.hp||b.k===18||edgeDistance(pool,b)>f.radius)continue
   const state=exposure.get(b)??{since:at,last:-Infinity,budget:0}
   if(at>state.last+f.linger+6)state.since=at
   const cap=f.dps*f.interval
   state.budget=Math.min(cap,state.budget+Math.max(0,at-state.last)*f.dps)
   const burn=Math.min(state.budget,cap*Math.min(1,(at-state.since+f.interval)/5))
   state.budget-=burn;state.last=Math.max(state.last,at)
   exposure.set(b,state)
   hitBuilding(g,p,source,b,f.hit*(barrier(b)?f.wall:1)+burn)
  }
  pool.next+=f.interval
  return --pool.left>0
 })
}
function assault(g,p,u){
 const grid=battlefield(p),a=g.players[u.i]
 if(!u.target?.hp||barrier(u.target)&&!power(u.target)){
  u.target=acquire(p.base,u,grid)
  u.path=null
 }
 if(!u.target)return
 let b=u.target
 const range=rangeOf(u)
 if(edgeDistance(u,b)>range+.001){
  if(u.grid!==grid||!u.path?.length){
   u.path=attackPlan(grid,u,b)
   u.grid=grid
  }
  let budget=speed(g,u)
  while(u.path.length&&budget>1e-6){
   const next=u.path[0]
   if(next.wall){
    b=next.wall
    if(edgeDistance(u,b)>range+.001){
     u.winding=null;advance(u,next,budget)
     return
    }
    break
   }
   budget=advance(u,next,budget)
   if(distance(u,next)<1e-6)u.path.shift()
  }
  if(edgeDistance(u,b)>range+.001){u.winding=null;return}
 }
 if(!strike(g,u,b,center(b)))return
 const strength=damage(g,u)
 if(u.k===5){
  if(u.raid)u.raid.lost+=u.n
  const count=u.n
  u.hp=u.n=0;blast(g,p,u,count,b,strength);return
 }
 effect(g,p.i,u,center(b),rangeOf(u)>2?2:0)
 if(u.order===3&&!b.k&&sum(p.reserve)){
  const j=p.reserve.findIndex(n=>n>0),lost=Math.min(p.reserve[j],Math.ceil(strength/units[j][5]))
  p.reserve[j]-=lost
  if(a){a.kills+=lost;a.glory+=lost*2}
  return
 }
 const radius=u.stats||u.summon?0:units[u.k][15].radius,pos=center(b)
 const impact=v=>{
  const bonus=u.k===4?(resource(v)||[0,13,14].includes(v.k)):(u.k===6||u.k===7)&&barrier(v)
  hitBuilding(g,p,u,v,strength*(bonus?units[u.k][11]:1))
 }
 impact(b)
 if(!radius)return
 effect(g,p.i,u,pos,4)
 for(const other of p.base)if(other!==b&&edgeDistance(pos,other)<=radius)impact(other)
 if(u.k===7){
  g.fires.push({...pos,to:p.i,source:{i:u.i,k:u.k,raid:u.raid},next:u.fired+firePool.delay,left:firePool.pulses})
 }
}
function duel(g,u,v,amount){
 const owner=g.players[u.i]
 hurt(g,v,amount,owner)
 if(u.stats&&!v.n)awardStar(g,owner,u.to,'duel')
}
function defend(g,p,here,guards){
 const hit=(u,v)=>{
  effect(g,p.i,u,v,rangeOf(u)>2?2:0)
  duel(g,u,v,damage(g,u))
 }
 for(const u of guards)if(alive(u))sentry(g,p,u,here,speed(g,u),advance,strike,hit)
 if(!here.length)return
 const i=p.i
 const boost=g.r.mode==='siege'&&!p.i?Math.sqrt(siegeAttackers(g)):1
 for(const b of p.base){
  const w=weapon(b.k)
  if(!w||b.ice>g.t)continue
  if(!power(b)){
   if(p.i||b.k||!b.hp||!b.up||siegeAttackers(g)!==1||garrisonReadyAt(g,b)>g.t)continue
  }
  const origin=center(b)
  let range=Infinity,target
  const lock=locks.get(b)
  const locked=lock&&lock.last>=g.t-combatStep-1e-8?lock.target:null
  for(const u of here){
   if(!alive(u)||u.hidden>g.t||!canHit(b.k,u.k>=9))continue
   const d=distance(u,origin)
   if(!inRange(b.k,d))continue
   if(u===locked){target=u;range=d;break}
   if(d<range){range=d;target=u}
  }
  if(!target){locks.delete(b);continue}
  // A new draw/charge starts on acquisition, never before post-shot recovery.
  const windup=w.windup??0
  const aim=target===locked?lock:{target,release:Math.max(g.t+windup,b.hit??0)}
  if(b.chill>g.t&&target===locked)aim.release+=b.slow*combatStep
  aim.last=g.t
  locks.set(b,aim)
  if(aim.release>g.t+1e-8)continue
  b.fired=aim.release
  aim.release+=w.rate
  b.hit=aim.release
  const strength=b.k?baseHit(b):p.reserve.reduce((s,n,j)=>s+(j===9?0:units[j][15].dps*n*.35),0)*(1+.45*(b.l-1))
  if(!strength)continue
  // The monolith's percentage is per target, independent of Rage and squad size.
  const bonus=w.bonus?w.bonus[b.l-1]*(target.stats?.max??target.summon?.hp??units[target.k][5]):0
  const amount=strength*boost*(1+p.tech[0]*.1)+bonus
  if(b.k===18){
   g.bombs.push({to:i,...origin,end:g.t+w.delay,amount})
   b.hp=0;b.repair=true;b.until=g.t+w.delay+35
   continue
  }
  if(b.k===23){
   g.shells.push({to:i,x:target.x,y:target.y,fromX:b.x,fromY:b.y,start:g.t,end:g.t+range/w.speed,amount})
   continue
  }
  effect(g,i,b,target,b.k===8?1:2)
  hurt(g,target,amount,p)
 }
 for(const u of here){
  if(!alive(u))continue
  if(u.ice>g.t){u.winding=null;continue}
  if(u.k===9){support(g,u,here);continue}
  // Siege engines and sappers stay on structures. Fighters engage a
  // defending hero within weapon range before resuming the building order.
  if(guards.length&&![4,5,6,7].includes(u.k)){
   const canShoot=v=>alive(v)&&!(v.hidden>g.t)&&(!(v.stats?.air??v.k>=9)||(u.stats?.targets??[2,8,10,11].includes(u.k)))&&
    distance(u,v)<=rangeOf(u)+1e-6
   const target=guards.find(v=>v.id===u.winding&&canShoot(v))??guards.find(canShoot)
   if(target){
    if(strike(g,u,target.id,target))hit(u,target)
    continue
   }
  }
  assault(g,p,u)
 }
}
function battle(g,j,here){
 const s=g.sites[j],to=g.players.length+j,owner=g.players[s.owner],centre={x:C,y:C}
 const team=u=>g.players[u.i].team
 let target
 for(const u of here){
  if(!alive(u))continue
  const ally=team(u)===owner?.team
  if(!ally&&!(u.hidden>g.t)&&(!target||distance(u,centre)<distance(target,centre)))target=u
  if(u.ice>g.t){u.winding=null;continue}
  if(u.k===9){support(g,u,here);continue}
  const rival=v=>v&&present(g,v)&&!(v.hidden>g.t)&&v.to===to&&team(v)!==team(u)
  let v=here.find(other=>other.id===u.rival&&rival(other))
  if(!v){
   for(const other of here)if(rival(other)&&(!v||distance(u,other)<distance(u,v)))v=other
   u.rival=v?.id
  }
  if(ally&&!v){
   const angle=u.id*2.4
   advance(u,{x:C+Math.cos(angle)*1.5,y:C+Math.sin(angle)*1.5},speed(g,u))
   u.winding=null;continue
  }
  const goal=v||centre,range=rangeOf(u)+(v?0:.85)
  advance(u,goal,speed(g,u),range)
  if(distance(u,goal)>range+.001){u.winding=null;continue}
  if(!strike(g,u,v?.id??s,goal))continue
  const amount=damage(g,u)
  effect(g,to,u,goal,u.k===5?4:rangeOf(u)>2?2:0)
  if(u.k===5)u.n=u.hp=0
  if(v){
   duel(g,u,v,amount)
   const radius=u.stats||u.summon?0:units[u.k][15].radius
   if(radius)for(const other of here){
    if(other!==v&&rival(other)&&(v.k>=9)===(other.k>=9)&&distance(v,other)<=radius)hurt(g,other,amount,g.players[u.i])
   }
  }else{
   s.hp-=amount
   if(s.hp<=0){
    s.owner=u.i;s.hp=s.max
    const a=g.players[u.i];a.conquests++;awardStar(g,a,to,0);a.glory+=j?65:150
    log(g,u.i,'take',to);return
   }
  }
 }
 if(target?.n&&distance(target,centre)<=4.5&&!(s.hit>g.t)){
  hurt(g,target,j?13:32,owner);s.hit=g.t+1;effect(g,to,centre,target,2)
 }
}
function economy(g,p){
 const {r,t,speed}=g
 for(const b of p.base){
  if(b.until&&b.until<=t){
   if(b.k===foundation[p.progress]){
    p.progress++
    if(b.k===2)p.wood+=speed.stock
    if(b.k===1)p.gold+=speed.stock
    if(b.k===3)p.food+=speed.bread
   }
   if(b.k&&!p.built.includes(b.k)){
    if(choices(p).includes(b.k)&&p.age<5)p.stage++
    p.built.push(b.k)
   }
   if(b.resume){
    b.hp=health(b.k,b.l)
    if(b.resume>t)b.until=b.resume
    delete b.resume;delete b.repair
    if(b.until>t)continue
   }
   if(!b.repair&&b.up){b.l++;if(!b.k){p.age=b.l;if(p.age===2&&g.r.magic)p.mana=Math.max(p.mana,manaCost);p.stage++;p.glory+=85}}
   b.hp=health(b.k,b.l);delete b.until;delete b.up;delete b.repair;delete b.batch;delete b.job
  }
  if(t%2===0&&b.hp>0&&b.hp<health(b.k,b.l)&&!p.invaded)b.hp=Math.min(health(b.k,b.l),b.hp+6)
 }
 while(p.queue.some(q=>q.end<=t)){
  const q=p.queue.splice(p.queue.findIndex(q=>q.end<=t),1)[0]
  p.reserve[q.k]+=q.n
  if(!established(p))p.progress++
 }
 if(t%1)return
 const {store}=limits(p,speed)
 const owns=j=>g.sites[j].owner===p.i
 for(const [j,key] of ['gold','wood','food'].entries()){
  p[key]=Math.min(store,p[key]+production(g,p,j+1))
 }
 if(r.magic&&council(p))p.mana=Math.min(100,p.mana+(.65+level(p,11)*.5+(owns(4)?1:0))*(g.event===2?3:1))
 if(owns(0)){
  p.crown+=t>=speed.time*.75?2:1
  p.glory+=(t>=speed.time*.75?2:1)*1800/speed.time*3
 }
 if(level(p,13)){p.wonder++;p.glory+=1}
 if(p.bot!=null)think(g,p,act)
}
function standings(g){
 const {players,r}=g
 const siegeLost=r.mode==='siege'&&!online(players[0])
 for(const p of players){
  p.score=Math.floor(({hill:p.crown,gold:p.loot,wonder:p.wonder,last:p.out||g.t+1,
   siege:+(siegeLost===!!p.team),horde:g.wave})[r.mode]??p.glory)
 }
 if(r.mode==='team')for(const team of [0,1]){
  const members=players.filter(p=>p.team===team&&!p.dnf),points=sum(members.map(p=>p.score))
  for(const p of members)p.score=points
 }
 for(const p of players)p.rank=p.dnf?players.length+1:1+players.filter(q=>!q.dnf&&q.score>p.score).length
}
// Preserve the 250 ms LAN snapshot, economy and command cadence. Combat
// advances at 20 Hz, so 700, 850, 1200, 1300 and 1800 ms stay distinct.
export function tick(g){
 if(g.done)return
 const end=g.t+.25
 for(let j=4;j>0;j--){
  if(!g.groups.length&&!g.shells.length&&!g.bombs.length&&!g.fields.length&&!g.powers.length&&!g.champions.some(Boolean))break
  g.t=(end*20-j)/20
  fight(g,false)
 }
 g.t=end
 const {t,players,r,speed}=g
 if(t%1===0&&r.events){
  const cycle=Math.round(speed.time/7)
  if(t%cycle===0)g.event=random(g,5)
  if(t%cycle===Math.min(35,Math.floor(cycle/3)))g.event=-1
 }
 if(r.mode==='horde'&&t>=speed.time*(.075+.085*g.wave)){
  g.wave++
  for(const p of players)if(online(p)){
   const k=[0,3,6,7,11][Math.floor(g.wave/3)]
   const n=Math.ceil((4+g.wave*2)/units[k][9])
   for(let j=0;j<1+Math.floor(g.wave/4);j++){
    // Full-strength siege engines lead one lane. The others bring escorts.
    const siege=k===6||k===7
    const kind=siege&&j?(j===1?2:1):k
    const count=!siege?n:j?Math.ceil(n*1.5/j):1
    sendGroup(g,-1,p.i,kind,count,(j+g.wave)%4,0)
    g.groups.at(-1).wave=g.wave
   }
  }
 }
 fight(g,true)
 const active=players.filter(online)
 g.done=t>=speed.time||r.mode==='last'&&active.length<=1||r.mode==='siege'&&(!online(players[0])||active.length===1)||!active.length
 if(t%1===0||g.done)standings(g)
 if(t%Math.max(1,Math.floor(speed.time/120))===0||g.done)g.history.push({
  t,owners:g.sites.map(s=>s.owner),scores:players.map(p=>p.score),
  ages:players.map(p=>p.age),out:players.map(p=>!!(p.out||p.dnf))
 })
}
function fight(g,frame){
 const {t,players}=g,n=players.length
 const battles=Array.from({length:n+5},()=>[])
 for(const u of g.groups){
  if(u.summon){
   const h=g.champions[u.i]
   if(!h?.n||h.to!==u.to||h.back||u.back){u.n=0;continue}
  }
  if(u.back&&u.eta<=t&&u.n){
   if(u.stats)bringHome(g,u)
   else {players[u.i].reserve[u.k]+=u.n;u.n=0}
  }
  if(!present(g,u))continue
  const stats=units[u.k][15]
  if(!u.stats&&stats.decay){
   // Each machine loses HP from deployment onward, independent of armour.
   const loss=Math.floor((t-u.eta+1e-8)/stats.decayTime)*stats.decay
   if(loss>(u.decay||0)){
    const old=u.n
    u.hp=Math.max(0,u.hp-old*(loss-(u.decay||0)))
    u.decay=loss
    u.n=u.hp?Math.ceil(u.hp/(units[u.k][5]-loss)):0
    if(u.raid)u.raid.lost+=old-u.n
    if(!u.n)continue
   }
  }
  battles[u.to].push(u)
 }
 updateFields(g,battles,hurt,hitBuilding,effect)
 if(g.fires.length)updateFires(g,battles)
 // Both explosions stay at their original coordinates, even if the target has moved.
 const pendingBlast=(shell,k)=>{
  if(shell.end>t+1e-8)return true
  const p=players[shell.to]
  if(online(p)){
   for(const u of battles[p.i])if(alive(u)&&!u.assist&&u.k<9&&distance(u,shell)<=weapon(k).splash+1e-9)hurt(g,u,shell.amount,p)
   if(k===18)effect(g,p.i,{...shell,k},shell,2)
   else effect(g,p.i,shell,shell,4)
  }
  return false
 }
 if(g.shells.length)g.shells=g.shells.filter(s=>pendingBlast(s,23))
 if(g.bombs.length)g.bombs=g.bombs.filter(s=>pendingBlast(s,18))
 for(const p of players)if(online(p)){
  if(!frame&&!battles[p.i].length&&g.champions[p.i]?.to!==p.i)continue
  const here=battles[p.i].filter(u=>!u.assist&&alive(u))
  p.invaded=!!here.length
  if(frame){economy(g,p);maintain(g,p)}
  const guards=battles[p.i].filter(u=>u.assist&&alive(u))
  const home=g.champions[p.i]
  if(home?.to===p.i)guards.push(home)
  if(here.length||guards.length)defend(g,p,here,guards)
 }
 g.sites.forEach((s,j)=>{if(battles[n+j].length)battle(g,j,battles[n+j])})
 g.groups=g.groups.filter(u=>u.n>0)
}
export function quit(g,p){
 p.dnf=true;removeArmy(g,p)
 for(const u of g.groups)if(u.to===p.i){if(u.i===-1)u.n=0;else recall(g,u)}
}
export function result(g){
 const places=[],participants=[],dnfIds=[]
 for(const p of g.players){
  if(p.bot!=null)continue
  participants.push(p.id)
  if(p.dnf){dnfIds.push(p.id);continue}
  if(g.r.mode==='horde'&&!g.players.some(online))continue
  while(places.length<p.rank)places.push([])
  places[p.rank-1].push(p.id)
 }
 return {places,participants,dnfIds}
}
