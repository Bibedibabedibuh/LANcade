import {C,SIZE,buildings,units,towers,power,health,limits,buildCost,buildSeconds,cost,training,siegeAttackers,siegeFinale,
 housing,occupied,foundation,firstSquad,established,unlocked,canAdvance,choices} from '../../public/kronenkrawall/rules.js'
import {approach,center,covers,distance,footprint,threats,busySlots,strip,vacant} from '../../public/kronenkrawall/defense.js'
import {entry,resource,scout} from '../../public/kronenkrawall/routes.js'
import {upgrade,manaCost,spellStats} from '../../public/kronenkrawall/magic.js'
import {plans,cavalry} from './bot-plans.mjs'

// Host only. Plan per player, issue the same commands as the human controls.
const memory=new WeakMap()
const edges=[0,1,2,3]
const count=(p,k)=>p.base.filter(b=>b.k===k).length
const weight=u=>u.stats?4:u.n*units[u.k][9]
const strength=groups=>groups.reduce((n,u)=>n+weight(u),0)
const danger=u=>u.k!==9&&u.n>0&&!u.back
const defending=(g,p)=>g.r.mode==='horde'||g.r.mode==='siege'&&!p.i
function best(items,score){
 let winner,top=-Infinity
 for(const item of items){
  const value=score(item)
  if(value>top){top=value;winner=item}
 }
 return winner
}
function mind(g,p){
 if(!memory.has(p)){
  const seed=(g.seed+p.i*13+Math.floor(p.i/4))>>>0
  memory.set(p,{plan:plans[seed%plans.length],rotation:(seed>>>2)%4,turn:0,
   // Offset economic decisions without consuming the shared event RNG.
   rhythm:(Math.imul(seed,0x85ebca77)>>>0)/4294967296,
   next:2+p.i*.5,depart:0,react:0,last:-1})
 }
 return memory.get(p)
}

// Fit relative campaign offsets to the local grid. Keep four unobstructed
// five-tile strips for walls. Put fire support inside and camps outside.
const radius=b=>Math.max(Math.abs(b.x-C),Math.abs(b.y-C))
const plots=Array.from({length:SIZE*SIZE},(_,i)=>({x:i%SIZE,y:Math.floor(i/SIZE)}))
function layout(p,m,k,alert){
 const offsets=m.plan.plots[k]||m.plan.plots[k===3?2:4]
 let [dx,dy]=offsets[count(p,k)%offsets.length]
 for(let i=0;i<m.rotation;i++)[dx,dy]=[-dy,dx]
 const gun=towers.includes(k),trap=k===18
 const depth=gun?4:k===20||k===13?5:resource({k})?9:10
 const scale=depth/Math.max(1,Math.abs(dx),Math.abs(dy))
 const target={x:C+dx*scale,y:C+dy*scale}
 const occupied=new Set()
 for(const b of p.base)for(const c of footprint(b.k,b.x,b.y))occupied.add(c.y*SIZE+c.x)
 const lanes=edges.map(i=>approach(p,i,k===21))
 const focus=alert?.edge
 const same=p.base.filter(b=>b.k===k)
 return best(plots,pos=>{
  const cells=footprint(k,pos.x,pos.y)
  if(cells.some(c=>c.x<0||c.y<0||c.x>=SIZE||c.y>=SIZE||occupied.has(c.y*SIZE+c.x)))return -Infinity
  const b={k,...pos},mid=center(b)
  let score=-distance(mid,target)-4*Math.abs(radius(mid)-depth)
  if(cells.some(c=>radius(c)===6))score-=60
  for(const other of same)if(distance(other,pos)<2.5)score-=6
  if(gun)for(const lane of lanes){
   // Cover the approach, including the tile just outside the firing slit.
   const value=(lane.edge===focus?12:5)/(1+lane.guns.length)
   if(covers(b,lane.point(6),k===21))score+=value
   if(covers(b,lane.point(8),k===21))score+=value*.6
  }
  if(trap)for(const lane of lanes){
   if(distance(lane.point(8),pos)<=1)score+=(lane.edge===focus?30:14)+lane.guns.length
  }
  return score
 })
}
function wallRow(p,alert){
 const lanes=edges.map(i=>approach(p,i)).filter(lane=>{
  const {x,y}=lane.point(6)
  return vacant(p.base,strip(x,y,5,lane.axis))
 })
 const lane=best(lanes,a=>(a.edge===alert?.edge?10:0)-a.guns.length)
 if(lane)return {cmd:'row',k:16,...lane.point(6),axis:lane.axis,count:5}
}

function develop(g,p,m,send,alert){
 const {speed:r,t}=g
 if(busySlots(p)>=limits(p,r).slots)return 0
 const build=k=>{
  if(!unlocked(p,'build',k)||count(p,k)>=buildings[k][5])return false
  const [gold,wood]=buildCost(p,k)
  if(p.gold<gold||p.wood<wood)return false
  const pos=layout(p,m,k,alert)
  return !!pos&&send({cmd:'build',k,...pos})
 }
 const wall=()=>{
  if(!unlocked(p,'build',16)||count(p,16)>=20)return false
  const row=wallRow(p,alert)
  return !!row&&send(row)
 }
 // Stagger solo saving and the forced upgrade together. Neither side
 // should repeatedly open its keep on the same economic turn as its rival.
 const offset=g.r.mode==='siege'&&siegeAttackers(g)===1?(m.rhythm-.5)*.08:0
 const save=canAdvance(p)&&!p.base[0].until&&t>=r.time*([0,.08,.23,.42,.6][p.age]+offset)
 const wonder=p.age===5&&g.r.mode==='wonder'&&!count(p,13)
 const reserve=save?cost(0,p.age)[0]:wonder?cost(13)[0]:0
 const defend=defending(g,p)
 if(alert&&alert.eta>t){
  const air=alert.k>=10,lane=approach(p,alert.edge,air)
  const k=air&&unlocked(p,'build',21)?21:8
  if(lane.guns.length<2&&t+buildSeconds(r,k)<=alert.eta&&build(k))return reserve
  if(!air&&!lane.wall&&t+1.25*r.build<=alert.eta&&wall())return reserve
 }
 if(defend&&count(p,8)<3&&build(8))return reserve
 if(save){
  // The keep cannot fire during an upgrade. Hold cash through a short raid,
  // but do not let an endless siege prevent age progression.
  if(alert&&t<r.time*([0,.115,.265,.455,.635][p.age]+offset))return reserve
  if(send({cmd:'up',x:C,y:C}))return 0
  if(p.wood>=cost(0,p.age)[1]+100&&p.gold<reserve)send({cmd:'trade'})
  return reserve
 }
 if(wonder)return build(13)?0:reserve
 // Buy a specialised spell before optional construction consumes the budget.
 // Reserve the keep, wonder and emergency defences first.
 if(p.bot>=2&&g.r.magic&&p.age>=3&&p.base.some(b=>b.k===12&&power(b))){
  const upgrades=p.spellLevels.reduce((n,l)=>n+l-1,0)
  const priority=defend?[5,1,0,2,4]:[4,2,1,3,5,0]
  if(upgrades<=(p.age-3)*2){
   const k=priority.find(k=>upgrade(p,k)?.level<=p.age-1)
   if(k!=null){
    const offer=upgrade(p,k)
    if(offer.ready&&send({cmd:'spellUp',k,level:p.spellLevels[k]}))return 0
    if(p.age===5&&!alert)return offer.gold
   }
  }
 }
 // Keep two producers for each resource. Rebuild scarce supplies first.
 if(p.stage>=1){
  const producer=best([1,2,3].filter(k=>count(p,k)<2),k=>-[0,p.gold,p.wood,p.food][k])
  if(producer&&build(producer))return 0
 }
 const available=choices(p).filter(k=>!count(p,k)&&(k!==13||['crown','team','wonder'].includes(g.r.mode)))
 if(available.length){
  const priority=[8,19,5,6,12,9,7,10,11,21,23,15]
  if(defend||m.plan.stage===93)priority.unshift(12,9,11)
  if(m.plan.stage===94)priority.unshift(10,21)
  const k=priority.find(k=>available.includes(k))??available[0]
  if(k===16?wall():build(k))return 0
  return cost(k)[0]
 }
 const cap=limits(p,r).cap
 const addCamp=occupied(g,p)>=cap*.7&&cap<r.cap
 const wants=g.r.mode==='siege'&&p.i?[19,5,6,12,19,7,10,11,20,19,22,19]:[8,19,5,16,8,6,12,9,16,20,22,7,10,11,18,16,21,23,15,16,14,9,18,8,19,23,18,19]
 if(addCamp&&build(19))return 0
 const wanted=new Map()
 for(const k of wants){
  wanted.set(k,(wanted.get(k)||0)+(k===16?5:1))
  if(count(p,k)>=wanted.get(k)||!unlocked(p,'build',k))continue
  if(k===16?wall():build(k))return 0
 }
 // No random upgrades: technologies, production, camp space and the weakest guns.
 if(count(p,12))for(const k of [0,1,2].sort((a,b)=>p.tech[a]-p.tech[b])){
  if(send({cmd:'research',k}))break
 }
 const candidates=p.base.filter(b=>power(b)&&b.l<Math.min(p.age,3)&&
  (towers.includes(b.k)||[1,2,3,4,19,20].includes(b.k))&&(!alert||!towers.includes(b.k)))
 const b=best(candidates,b=>(b.k===19&&addCamp?8:towers.includes(b.k)?4:3)-b.l*2)
 if(b)send({cmd:'up',x:b.x,y:b.y})
 return 0
}

// Use recipe ratios as desired head counts, then budget by actual housing.
// Missing facilities never block recruiting a useful alternative.
function recruit(g,p,m,send,budget,alert){
 const used=occupied(g,p),cap=limits(p,g.speed).cap
 if(used>=cap||p.queue.length>=8)return
 const army=p.reserve.slice()
 for(const q of p.queue)army[q.k]+=q.n
 for(const u of g.groups)if(u.i===p.i&&!u.stats)army[u.k]+=u.n
 const weights=[8,0,6,0,0,0,0,0,0,0,0,0]
 const recipe=m.plan.stage===95&&p.age>=3?cavalry:m.plan.army
 for(const [k,n] of Object.entries(recipe))weights[k]=n
 if(!weights[1])weights[1]=5
 if(!weights[8])weights[8]=4
 if(m.plan.stage===94)weights[10]=8
 if(g.r.mode==='gold')weights[4]+=14
 if(m.walled||g.r.mode==='siege'){weights[5]=Math.max(2,weights[5]);weights[6]=2;weights[7]=3}
 else weights[5]=0 // Save camp space until a blocked approach calls for breachers.
 if(m.flak&&p.bot>=2){
  weights[11]=0;weights[10]=0;weights[7]+=3
 }
 if(g.r.mode==='siege'&&p.i){
  weights[3]+=12;weights[8]+=14;weights[6]+=4
  weights[11]+=4;weights[10]+=6
 }
 if(alert||defending(g,p)){
  weights[0]+=8;weights[2]+=8;weights[8]+=6
  for(const k of [4,5,6,9])weights[k]=0
 }else if(p.bot>=2&&army[1]>=3)weights[9]=Math.max(1,weights[9])
 if(!army.some((n,k)=>n&&k!==9&&k!==5))weights[5]=weights[9]=0
 const options=[]
 for(const k of units.keys()){
  if(!weights[k]||!unlocked(p,'unit',k))continue
  const offer=training(p,g.speed,k,null,used)
  const amount=Math.min(offer.n,Math.floor((p.gold-budget)/units[k][4]))
  if(offer.reason||amount<=0)continue
  const busy=p.queue.some(q=>units[q.k][1]===offer.facility)
  options.push({k,amount,score:weights[k]/(army[k]+1)*(busy?.45:1)})
 }
 const choice=best(options,q=>q.score)
 if(!choice)return
 const {k,amount}=choice
 const batch=g.r.mode==='siege'&&p.i?12:6
 const n=Math.min(amount,Math.max(1,Math.floor(batch/units[k][9])),Math.max(1,Math.ceil(weights[k]/3)))
 send({cmd:'train',k,n,fill:true})
}

// Score objectives from the shared battlefield, without inspecting other players'
// queues, bank balances, hidden traps or future commands.
export function objective(g,p,last=-1){
 if(defending(g,p))return
 const {players,speed:r,t}=g,n=players.length,mode=g.r.mode
 const options=[],force=housing(p.reserve)
 const pressure=new Map(),opposition=new Map()
 for(const u of g.groups)if(danger(u)){
  const allied=players[u.i]?.team===p.team
  const forces=allied?pressure:opposition
  forces.set(u.to,(forces.get(u.to)||0)+weight(u))
 }
 for(const v of players){
  if(v.team===p.team||v.out||v.dnf||v.shield>t||t<r.peace)continue
  const keep=v.base[0],guns=v.base.filter(b=>towers.includes(b.k)&&power(b))
  const economic=v.base.filter(b=>resource(b)&&power(b)).length
  const wonder=v.base.some(b=>b.k===13&&b.hp)
  const weak=1-keep.hp/health(0,keep.l)
  let score=mode==='siege'?150:mode==='gold'?80+economic*3:mode==='last'?70:
   mode==='wonder'&&wonder?125:mode==='hill'?5:39
  score+=Math.min(24,force/2)+Math.max(0,weak)*25+(keep.until?12:0)
  score-=guns.length*(p.bot>=2?2:1)
  if(pressure.has(v.i))score+=mode==='team'?9:-12
  if(opposition.has(v.i))score-=Math.min(60,20+opposition.get(v.i))
  if(mode==='hill')score-=30
  if(last===v.i&&mode!=='siege')score-=15
  if(v.rank===1&&p.bot>=2)score+=9
  const storm=mode==='siege'||mode==='last'||keep.until||weak>.35
  const order=mode==='gold'?1:!storm&&guns.length>=4&&p.age>=3&&p.bot>0?2:0
  options.push({to:v.i,score,order})
 }
 g.sites.forEach((s,j)=>{
  const to=n+j
  if(players[s.owner]?.team===p.team){
   if(!j&&['hill','team','crown'].includes(mode)&&opposition.get(to)>(pressure.get(to)||0)*.8)
    options.push({to,score:92,order:4})
   return
  }
  let score=j===0?(mode==='hill'?115:['team','crown'].includes(mode)?69:24):31
  if(!j&&force<16)score-=50
  if(j===4&&!g.r.magic)return
  if(j&&j<4&&[0,p.gold,p.wood,p.food][j]<150)score+=12
  if(!p.conquests&&j&&s.owner<0)score+=16
  if(!j&&t>=r.time*.75)score+=16
  if(last===to)score-=8
  score-=Math.min(26,((pressure.get(to)||0)+(opposition.get(to)||0))*.8)
  options.push({to,score,order:4})
 })
 // Rotate tie breaks, so the first seat isn't everyone's preferred target.
 return best(options,o=>o.score+((o.to+3*p.i)%n)/n)
}

// Compare approach lanes for the actual troop class. Hard bots also check the
// attack path and exposure along it rather than just counting towers.
export function invasion(target,army,order,difficulty,rotation=0){
 const air=army[10]*units[10][9]+army[11]*units[11][9]>housing(army)*.5
 const lead=air?(army[11]?11:10):order===1&&army[4]?4:army[6]?6:0
 const guns=target.base.filter(b=>power(b)&&towers.includes(b.k))
 const resources=target.base.filter(b=>power(b)&&resource(b))
 return best(edges.map(edge=>{
  const lane=approach(target,edge,air),start=entry(edge)
  const path=difficulty>=2?scout(target.base,lead,edge,order):null
  const wall=!!path?.wall||lane.wall
  let risk=lane.guns.length*4+(wall?(army[5]||army[6]?1:6):0)
  if(order===1&&resources.length)risk+=Math.min(...resources.map(b=>distance(start,b)))*3
  if(path)for(const point of path.points){
   risk+=.18
   for(const gun of guns)if(covers(gun,point,air))risk+=.22*gun.l
  }
  return {edge,wall,risk}
 }),a=>-a.risk+((a.edge+rotation)%4)*.1)
}

// Training exercises 91 and 93 lead with a shield before the breach.
// Each wave is a regular, cancellable march with its own start delay.
export function waves(p,target,plan,hold){
 const troops=p.reserve.slice()
 for(const k of [0,2,8,3,1,10,11,7,6,4]){
  if(hold<=0)break
  const n=Math.min(troops[k],Math.ceil(hold/units[k][9]))
  troops[k]-=n;hold-=n*units[k][9]
 }
 if(!target||!plan.wall)troops[5]=0
 if(!troops.slice(0,9).some(Boolean))troops[9]=0
 if(!troops.some((n,k)=>n&&k!==9&&k!==5))return []
 const wave=(troops,order,delay)=>({cmd:'march',to:plan.to,edge:plan.edge,order,delay,troops})
 if(!target||!p.bot||!(troops[1]||troops[6]))return [wave(troops,plan.order,0)]
 const front=troops.map((n,k)=>k===1||k===6?n:0)
 const rear=troops.map((n,k)=>n-front[k])
 if(!rear.some(Boolean))return [wave(front,plan.order,0)]
 return [wave(front,plan.order===1?2:plan.order,0),wave(rear,plan.order,rear[5]?1:2)]
}
function campaign(g,p,m,send,alert){
 if(defending(g,p)||alert||m.depart>g.t||g.t+g.speed.travel>=g.speed.time)return
 const ready=housing(p.reserve),cap=limits(p,g.speed).cap
 // A lone attacker with a large camp needs a concentrated wave against
 // a mature garrison. Release the last wave in time to reach the keep.
 const mass=p.i&&cap>=180&&p.age>=4&&siegeAttackers(g)===1&&g.t+g.speed.travel*2<g.speed.time
 const required=g.r.mode==='siege'?cap*(mass?80:55+5*p.bot)/100:cap*(p.bot>=2?.65:.55)
 const threshold=Math.max(9,Math.ceil(required))
 if(ready<threshold)return
 const choice=objective(g,p,m.last)
 if(!choice)return
 const target=g.players[choice.to]
 const siege=g.r.mode==='siege'&&!!target
 const solo=siege&&siegeAttackers(g)===1
 const hold=siege?0:Math.max(2,Math.floor(ready*(g.r.mode==='last'?.3:.18)))
 if(siege&&!target.base[0].until&&p.age>=2){
  // A lone army has no partner to finish the keep after the towers fall.
  if(solo)choice.order=!m.hitTowers&&g.t<siegeFinale(g)?2:0
  else{
   // Keep one squad on the garrison. A second needs another army
   // behind it to cover the towers. Reassign roles after a departure.
   const armies=g.players.filter(v=>v.i&&!v.out&&!v.dnf)
   const slot=armies.indexOf(p)+1
   if(slot===4||slot===8&&armies.length>slot)choice.order=3
   else if(slot%4===1)choice.order=2
  }
 }
 // Rally on a shared departure time using the normal 0–15 second delay control.
 const period=Math.max(20,g.speed.travel*2)
 const wait=siege&&!solo?(period-g.t%period)%period:0
 if(wait>13&&g.t+g.speed.travel+wait<g.speed.time)return
 const side=target?invasion(target,p.reserve,choice.order,p.bot,m.rotation):{edge:(p.i+m.turn)%4,wall:false}
 if(target){
  m.walled=side.wall
  m.flak=target.base.some(b=>b.k===21&&power(b))
 }
 const orders=waves(p,target,{...choice,...side},hold)
 if(g.t+g.speed.travel+wait+2<g.speed.time)for(const order of orders)order.delay+=wait
 const hero=g.champions[p.i]
 if(orders.length&&hero?.to===p.i&&hero.hp>=hero.stats.max*.75&&!(hero.ice>g.t)&&!p.base[0].repair&&
    (target||choice.to===g.players.length||!p.stars.length)){
  orders[0].heroPoint=side.edge*SIZE+C
 }
 if(!orders.length||!send(orders[0]))return
 if(orders[1])send(orders[1])
 if(solo)m.hitTowers=choice.order===2
 m.last=choice.to
 m.depart=g.t+Math.max(16,g.speed.travel*2)-(siege?12:0)
}

function react(g,p,send,incoming){
 const {t,speed:r}=g
 const hero=g.champions[p.i]
 if(hero?.n&&p.bot>=2&&!hero.back){
  if(hero.to!==p.i&&(hero.hp<hero.stats.max*.22||incoming.length&&hero.assist||
     hero.assist&&hero.eta<t&&!threats(g,g.players[hero.to]).length))
   send({cmd:'heroReturn',to:hero.to})
  if(g.r.mode==='team'&&!incoming.length&&hero.to===p.i&&hero.hp>=hero.stats.max*.8){
   const ally=g.players.find(v=>v!==p&&v.team===p.team&&!v.out&&!v.dnf&&
    !g.champions.some(u=>u?.to===v.i&&!u.back)&&threats(g,v).some(danger))
   if(ally)send({cmd:'march',to:ally.i,heroPoint:C,edge:0,order:0,troops:p.reserve.map(()=>0)})
  }
 }
 const own=g.groups.filter(u=>u.i===p.i&&!u.back&&!u.summon&&u.n)
 const reserve=housing(p.reserve)
 const recall=own.filter(u=>u.to>=g.players.length&&u.eta<=t&&g.sites[u.to-g.players.length].owner===p.i)
 const returning=strength(g.groups.filter(u=>u.i===p.i&&u.back))
 if(incoming.length&&reserve+returning<strength(incoming)*.65){
  const expendable=v=>v.to!==g.players.length
  const u=best(recall.filter(expendable),weight)??best(own.filter(expendable),weight)
  if(u&&incoming[0].eta+r.travel>=t)send({cmd:'return',to:u.to})
 }else if(!incoming.length&&reserve<limits(p,r).cap*.55){
  const u=recall.find(u=>u.to>g.players.length&&t-u.eta>r.travel&&!g.groups.some(v=>
   v.to===u.to&&danger(v)&&g.players[v.i]?.team!==p.team))
  if(u)send({cmd:'return',to:u.to})
 }
 const active=incoming.filter(u=>u.eta<=t)
 const fight=own.filter(u=>!u.back&&u.eta<=t&&(!u.assist||g.players[u.to].invaded)&&(u.to<g.players.length||
  g.players[g.sites[u.to-g.players.length].owner]?.team!==p.team))
 if(!active.length&&!fight.length)return
 const trigger=hero&&(hero.to===p.i?active.some(u=>distance(u,hero)<=8):fight.includes(hero))
 if(p.hero>=0&&p.skill<=t&&trigger)send({cmd:'skill'})
 if(!g.r.magic||!p.bot||p.mana<manaCost||p.spell>t)return
 const cell=x=>Math.max(0,Math.min(SIZE-1,Math.round(x)))
 const cast=(k,to,point)=>unlocked(p,'spell',k)&&send({cmd:'spell',k,to,x:cell(point.x),y:cell(point.y)})
 if(active.length){
  const radius=spellStats(0,p.spellLevels[0]).radius
  const cluster=best(active,a=>strength(active.filter(b=>distance(a,b)<=radius)))
  // In a large siege a medium defender interrupts the strongest cluster
  // before healing, but only once three different armies are in contact.
  const block=cluster.hp>300&&!(cluster.ice>t)
  if(block&&p.bot===1&&!p.i&&g.r.mode==='siege'&&siegeAttackers(g)>=5&&
     new Set(active.map(u=>u.i)).size>=3&&cast(5,p.i,cluster))return
  if(hero?.to===p.i&&hero.hp<hero.stats.max*.55&&cast(1,p.i,hero))return
  if(block&&(p.bot>=2||g.r.mode!=='siege')&&cast(5,p.i,cluster))return
  if(cast(0,p.i,cluster))return
  cast(2,p.i,cluster)
 }else if(p.bot>=2||g.r.mode==='siege'){
  const group=best(fight,weight)
  if(g.r.mode==='siege'&&group.to===0&&cast(3,0,{x:C,y:C}))return
  const wounded=fight.find(u=>u.hp<(u.stats?.max??u.n*units[u.k][5])-25)
  if(wounded&&cast(1,wounded.to,wounded))return
  if(!(group.fury>t)&&cast(4,group.to,group))return
  const base=g.players[group.to]?.base
  if(base){
   const tower=base.find(b=>power(b)&&towers.includes(b.k)&&covers(b,group,group.k>=9)&&!(b.ice>t))
   if(tower&&cast(2,group.to,tower))return
   if(group.target?.hp)cast(3,group.to,center(group.target))
  }
 }
}
export function think(g,p,act){
 const m=mind(g,p),send=command=>act(g,p,command)
 if(!established(p)){
  if(m.next>g.t)return
  const k=foundation[p.progress]
  if(k!=null&&!count(p,k))send({cmd:'build',k,...layout(p,m,k)})
  else if(k==null&&!p.queue.length)send({cmd:'train',k:0,n:firstSquad})
  m.next=g.t+1
  return
 }
 if(m.next>g.t&&m.react>g.t)return
 const incoming=threats(g,p).filter(danger)
 if(m.react<=g.t){
  react(g,p,send,incoming)
  m.react=g.t+4-p.bot
 }
 if(m.next>g.t){
  // Refill between turns for a shared rally. A lone besieger can
  // spend the next turn's budget on development before recruiting.
  if(g.r.mode==='siege'&&p.i&&p.queue.length<2&&siegeAttackers(g)>1)recruit(g,p,m,send,m.budget||0)
  return
 }
 const pace=Math.max(2,g.speed.build*.6)
 if(g.r.mode==='siege'){
  // Decisions run on whole seconds. Carry the fractional remainder into
  // the next turn, without banking turns during the opening tutorial.
  const interval=pace*(1.3-.2*p.bot+.8*(m.rhythm-.5))
  m.next=Math.max(g.t-1,m.next)+interval
 }else m.next=g.t+pace*(1.55-.4*p.bot)
 m.turn++
 const alert=best(incoming,u=>weight(u)/(1+Math.max(0,u.eta-g.t)))
 const budget=develop(g,p,m,send,alert)
 m.budget=budget
 recruit(g,p,m,send,budget,alert)
 campaign(g,p,m,send,alert)
}

