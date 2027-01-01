import {inField,cellCenter,flow,lanes,plots,fieldError,saleLock} from '../../public/castle/labyrinth.js'
import {combatSkin,reinforcements} from '../../public/castle/reinforcements.js'
import {rescueThreshold,keepFactor,teamPressure,fieldRamp,fieldPressure,laneRelief,synergyShare,spawnRate,siegeCurve,heroXpScale,combatWave,stoneQuota,researchWave} from '../../public/castle/pacing.js'
import {paceFor,stagesFor,buildingCost,researchCost,quarry,quarrySeconds,buildingCurrency,buildingFunds,repairCost,repairCooldown,repairAmount,spellCooldown,curseCooldown,counterCooldown} from '../../public/castle/rules.js'
import {pickupRadius,upgradeSeconds,armory,apothecary,arcana,isStore,vendorFor,canShop,heroAttack,attackInterval,attackRange,recovery,defense,healthRegen,manaRegen} from '../../public/castle/rules.js'
import {Vision} from './vision.mjs'
import {lastFlag} from '../../public/castle/rules.js'
import {TeamCalls} from './team-calls.mjs'
import {fireRadius,fireDelay,CELL,supportSpacing,courtyardRadius,courtyardOnly,repairKit,serviceStatus} from '../../public/castle/rules.js'
import {torsoHeight,shotRange,enemyRange,petReach} from '../../public/castle/units.js'
import {spriteRow,windupTicks} from '../../public/castle/melee.js'
import {projectiles,towerMissiles} from '../../public/castle/projectiles.js'
import {Navigation} from './navigation.mjs'
import {meleeHero,canTarget,heroes,aimed,radius,mana,buildings,tech,limit,upgradeLock,unlocked,upgrade,range,goods,curses,mapFor,distance,inside,blocked,nextXP,effects,factions,waveTicks,waveSize,aura,mineIncome,towerDamage,supportPower,defaultBotLevel,onRoad} from '../../public/castle/rules.js'

import {makeReport,record,standings} from '../../public/castle/results.js'
import {buildSite,workPoint,occupiedSite,airDamage,airWave,ritualTime,ritualRange,raisedHealth,waveFor,bossPath,breachCost,layoutId,equipment,equipped,inventoryItem,relicStart,relics,counters,castRange} from '../../public/castle/rules.js'

import {difficultyRamp,buildingSight,spellGrowth,champions,championCost,championCooldown,passLayout,invaders,landingError,guardSeconds,invisibleWave,finalWave,raidBoss,maxLevel,activeSkills,respawnTime,spellCapacity,spellSource,skillLevels,completedWaves,buildingLock,researchLock,researchSeconds} from '../../public/castle/rules.js'
import {capacity,freeSlot,available,bossIndex,commands,commandRadius,broodQueen,ashenLord,stormLord} from '../../public/castle/advancement.js'
import {highMagic,highMagicCooldown,magicLock,boost,project,hall,masteries,rollArtifact,titans,titanPower,titanFor,attackGroups} from '../../public/castle/endgame.js'
import {engage,heroCombat,spellError} from './hero-combat.mjs'
import {develop,train,levelUp,canChange} from '../../public/castle/hero-kit.js'
const dt=.1
// All castles receive the same batches, including any extra units.
export function spawnTimes(base,random=Math.random,wave=1){
 const groups=attackGroups(wave)
 const regular=Math.ceil((base+1+Math.floor(random()*Math.floor(base*.2)))*groups/10)
 const count=titanFor(wave)==null?regular:1+Math.round((regular-1)*.85)
 return Array.from({length:count},(_,i)=>Math.floor(Math.floor(i*groups/count)*waveTicks/groups))
}
const pace=.8
// Bridge the gap until AA is available. Mixed groups also lose some direct fire.
function flightStrength(w,heroes){
 const melee=heroes.filter(meleeHero).length/heroes.length
 if(w===4)return .52-.21*melee
 const late=Math.max(0,Math.min(1,(w-34)/50))
 return (w===24?.82:1+.90*late)*(1-.38*melee)
}
// Solo endurance per class in roster order. Group healing and haste have fewer
// targets in solo, particularly once siege damage ramps up after wave 16.
const soloPressure=[.49,.78,.85,.435,.92,.765,.70,.65,.80]
// Even the slowest bot must notice a siege boss firing from 410 units away.
const botProfiles=[
 {interval:22,plan:[0,1,0,0],research:[0],max:6,reach:435,spells:[0,1],retreat:.15},
 {interval:10,plan:[0,1,2,0,0,1],research:[0,1,3],max:10,reach:490,spells:[2,0,1],retreat:.23,guardRadius:185,curse:true},
 {interval:4,plan:[0,1,2,0,3,1,5,0],max:12,reach:520,retreat:.2,guardRadius:265,curse:true,expert:true}
]
// Build a small hook in front of the exit first. Extend the funnel and
// stagger the next lines into the incoming lanes as the team can afford it.
// All builders evaluate the same reservations, including human orders.
function mazeTower(t,h,profile,wave,ready,budget){
 const map=t.nav.map,f=map.field,sites=plots(t,true)
 const towers=sites.filter(a=>inField(f,a)&&a.k<6)
 const limit=(profile.expert?16:profile.guardRadius?10:5)+Math.min(16,(t.heroes.length-1)*3)
 if(towers.length>=Math.min(limit,3+Math.floor(wave/3)+t.heroes.length-1))return
 const before=flow(f,sites)
 if(!before)return
 const origin=cellCenter(f.exit),x=Math.floor(origin.x/CELL),y=f.bottom
 const kind=towers.length%4===2?1:towers.length%4===3&&unlocked(t,2)?2:0
 const k=budget>=buildingCost(t,kind)?kind:0
 if(budget<buildingCost(t,k))return
 const at=(x,y)=>cellCenter(y*26+x)
 const hook=[[x,y-2],[x+1,y-1],[x+2,y]]
 const candidates=[...hook]
 // Grow the first arm past the western approach, leaving a gap.
 for(let j=1;x-j>f.left;j++)candidates.push([x-j,y-2])
 for(let row=1;y-2-row*4>f.top;row++){
  const east=row%2===1
  const stop=east?x+2:x-2
  for(let col=east?f.left:f.right;col!==stop;col+=east?1:-1)candidates.push([col,y-2-row*4])
 }
 const range2=buildings[k][3]**2
 let best=-Infinity,choice,tried=0
 for(const [col,row] of candidates){
  const p=at(col,row)
  if(!ready(p)||blocked(map,t,p,k,h)||!t.nav.work(h,p))continue
  const after=flow(f,[...sites,p])
  if(!after)continue
  const gain=f.entries.reduce((n,id)=>n+after[id]-before[id],0)
  let coverage=0
  for(const line of lanes(f,after))for(const a of line)if((a.x-p.x)**2+(a.y-p.y)**2<=range2)coverage++
  const opening=hook.findIndex(([u,v])=>col===u&&row===v)
  // Prefer extending the actual path, then stretches in firing range.
  const score=gain*35+coverage*2+(opening<0?0:100-22*opening)-tried*5-distance(p,h)/150
  if(score>best){best=score;choice={...p,i:k}}
  if(++tried>=6)break
 }
 return choice
}

// Check the last bend as well as the keep. A lookout behind the wall
// can be close to the keep while leaving a whole incoming lane invisible.
function lookoutSite(t,h,ready,junction){
 const map=t.nav.map,center=buildSite(map.end),approach=map.paths[0].at(-2)
 const sight=range({k:8,level:1},t)
 let site,best=Infinity
 for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){
  const p={x:center.x+dx*CELL,y:center.y+dy*CELL}
  const d=distance(p,map.end),cost=distance(p,approach)+d*.5
  if(d>(junction?sight:350)||cost>=best||!ready(p))continue
  if(junction&&!near(p,approach,sight))continue
  if(blocked(map,t,p,8,h)||junction&&!t.nav.work(h,p))continue
  site=p;best=cost
 }
 return site
}
// Ranged defenders cover separate lanes. The last approach remains the
// rally point for solo players and for wounded heroes.
function watchPost(t,h){
 const map=t.nav.map,slot=t.heroes.indexOf(h)
 if(t.heroes.length===1||slot===0)return h.home
 const road=map.paths[(slot-1)%map.paths.length]
 let left=190+Math.floor((slot-1)/map.paths.length)%3*65
 for(let j=road.length-1;j>0;j--){
  const a=road[j],b=road[j-1],len=distance(a,b)
  if(left>len){left-=len;continue}
  const lateral=slot%2?34:-34
  const p={x:a.x+((b.x-a.x)*left+(b.y-a.y)*lateral)/len,y:a.y+((b.y-a.y)*left-(b.x-a.x)*lateral)/len}
  return t.nav.free(p)?p:h.home
 }
 return h.home
}
function priorityTarget(t,h,reach){
 let chosen,best=Infinity
 for(const m of t.mobs){
  const d=distance(h,m)
  if(d>reach||!visible(t,m))continue
  const channel=m.aim||m.rite||m.incantation
  const value=d-(channel&&h.k===6?500:channel?100:0)-
   (m.crown===2?180:m.role==='healer'||m.role==='summoner'||m.role==='raiser'?105:m.boss?60:0)
  if(value<best){best=value;chosen=m}
 }
 return chosen
}
function tacticalSpell(t,h,m,profile,tick){
 const k=h.k
 const order=!profile.expert?profile.spells:k===5&&t.heroes.some(a=>alive(a)&&a.hp<a.max*.5)?[1,2,0]:k===1&&m.resist!=='Eis'&&!m.frost?[1,0,2]:k===6&&
  (m.aim||m.rite||m.incantation)?[0,2,1]:[2,0,1]
 for(const i of order){
  if(spellError(h,i))continue
  if(!near(h,m,aimed(k,i)?castRange(h):radius(k,i)||310))continue
  if(i===2&&!m.boss&&t.mobs.length<(profile.expert?3:5))continue
  if(profile.expert){
   if(i===1&&k===5&&!t.heroes.some(a=>alive(a)&&a.hp<a.max*.8))continue
   if(i===1&&k===7&&!t.heroes.some(a=>alive(a)&&a.mp<a.cap*.7))continue
   if(i===1&&k===0&&h.guard)continue
   if(i===0&&k===2&&t.pets.filter(p=>p.k===7&&p.owner===h.id&&!p.army).length>=4)continue
   if(i===2&&k===7&&h.beat)continue
   if(i===2&&t.strategy.ultimate>tick)continue
   if(i===1&&k===4&&t.fields.some(f=>f.owner===h.id&&f.kind==='trap'&&near(f,m,90)))continue
   if(i===2&&k===3&&!near(h,m,105))continue
   if(i===2&&m.boss&&m.ward)continue
  }
  if(k===8&&i===1){
   const tower=nearest(h,t.buildings,castRange(h),b=>!b.time&&b.k<7&&!b.boost&&(m.k===4?b.k===6:b.k!==6))
   if(!cast(t,h,i,tower||h,t.nav.map))return
  }else{
   // A gun fires forward. Put it between the engineer and the target.
   const p=k===8&&i===2?{x:h.x+(m.x-h.x)*.45,y:h.y+(m.y-h.y)*.45}:m
   if(!cast(t,h,i,p,t.nav.map)){
    if(profile.expert&&i===2)t.strategy.ultimate=tick+15
    return
   }
  }
 }
}
const decay=v=>Math.max(0,Math.round((v-dt)*100)/100)
const index=(i,n)=>Number.isInteger(i)&&i>=0&&i<n
const alive=h=>!h.dead
const near=(a,b,r)=>r>=0&&(a.x-b.x)**2+(a.y-b.y)**2<=r*r
const point=({x,y})=>({x,y})
// Record actual HP changes separately, even when both occur in one tick.
// Stat changes, summons, respawns and despawns deliberately bypass this.
const changes=new WeakMap()
// Source metadata must not change the existing damage/position tuples.
const hitOwner=Symbol('hitOwner')
function changeHealth(a,delta,slot){
 if(!delta)return
 const previous=Math.round(a.hp)
 a.hp+=delta
 // Match the health bar. Fractional regeneration counts as soon as the
 // displayed life changes, rather than rounding every small tick up.
 const amount=Math.round(a.hp)-previous
 if(!amount)return
 // Preserve hit order, including repeated hits from the same attacker.
 const entries=changes.get(a)
 const entry=slot==null?amount:{amount,slot}
 if(entries)entries.push(entry)
 else changes.set(a,[entry])
}
function hitCastle(t,amount){
 if(t.hp>0&&!t.shield)changeHealth(t,-Math.min(t.hp,amount))
}
function healthNumbers(t,mobs,pets){
 const result=[]
 // The keep has no unit ID. Its team number can also be a tower ID.
 const keep=changes.get(t)
 if(keep){
  changes.delete(t)
  for(const amount of keep)result.push([null,Math.max(0,-amount),Math.max(0,amount)])
 }
 for(const group of [t.heroes,pets,mobs,t.buildings])for(const a of group){
  const entries=changes.get(a)
  if(!entries)continue
  changes.delete(a)
  if(a.escaped||!detectable(t,a))continue
  for(const entry of entries){
   const amount=entry.amount??entry
   const row=[a.id,Math.max(0,-amount),Math.max(0,amount)]
   if(entry.slot!=null)Object.defineProperty(row,hitOwner,{value:entry.slot})
   // Keep the last known position for lethal hits, even on a new unit.
   if(a.hp<=0&&group!==t.buildings)row.push(Math.round(a.x),Math.round(a.y))
   result.push(row)
  }
 }
 return result
}
function heal(h,n,source,building=false){
 const restored=Math.min(h.max-h.hp,n)
 if(source&&source!==h)source.record.healing+=restored
 if(source&&restored>0&&!building)engage(source)
 changeHealth(h,restored)
}
const restore=(h,n)=>h.mp=Math.min(h.cap,h.mp+n)
function nearest(a,list,max,check=()=>true){
 let found,best=max*max
 for(const b of list){
  const d=(a.x-b.x)**2+(a.y-b.y)**2
  if(d<=best&&check(b)){found=b;best=d}
 }
 return found
}
function towerTarget(t,b){
 return nearest(b,t.mobs,range(b,t),m=>visible(t,m)&&(b.k!==6||m.k===4)&&(b.k!==1||m.k!==4))
}
// A reservation and its refund always draw on the same purse.
function payBuilding(t,h,k,amount){
 if(k>=13)t.stone-=amount
 else h.gold-=amount
}
function refund(t,h,site,share=1){
 payBuilding(t,h,site.k,-Math.floor(site.paid*share))
}
// Deferred casts and building reservations can outlive the click. Symbol keys
// keep the private response out of team snapshots and the serialized queue.
const receipt=Symbol('castReceipt')
function interrupt(t,h,order){
 h[receipt]?.('cancelled')
 delete h[receipt]
 for(const queued of h.orders)queued[receipt]?.('cancelled')
 t.swings.delete(h)
 t.nav.routes.delete(h)
 if(h.constructing){
  const i=t.buildings.findIndex(b=>b.id===h.constructing&&b.time&&b.level===1)
  if(i>=0)refund(t,h,t.buildings.splice(i,1)[0])
  t.nav.refresh()
  h.constructing=null
 }
 for(const plan of h.buildQueue){
  refund(t,h,plan)
  plan[receipt]?.('cancelled')
 }
 h.site=null;h.orders.length=0
 Object.assign(h,{goal:null,target:null,autoTarget:null,channel:null,hold:false,attackMove:false,patrol:null,follow:null,castOrder:null},order)
}
// One ordered list. Active construction becomes a building, so its refund
// must never also be counted among the pending site reservations.
function beginOrder(h,order,map){
 h.site=order.site??null
 h.goal=h.site?workPoint(map,h.site):order.goal??null
 h.patrol=order.patrol?point(h):null
 h.follow=order.follow??null
 h.castOrder=order.castOrder??null
 if(order[receipt])h[receipt]=order[receipt]
 h.attackMove=!!order.attackMove
 h.target=order.target??null
 h.hold=false;h.autoTarget=null
}
function nextOrder(t,h,map){
 while(h.orders.length){
  const order=h.orders.shift()
  if(order.target&&!t.mobs.some(m=>m.id===order.target&&canTarget(h,m)&&visible(t,m)))continue
  if(order.follow!=null&&!t.heroes.some(a=>a.id===order.follow&&alive(a)))continue
  beginOrder(h,order,map)
  return
 }
}
function issue(t,h,map,order,append){
 if(append&&(h.goal||h.follow!=null||h.target||h.constructing||h.channel||h.orders.length||t.swings.has(h))){
  if(h.orders.length>=32)return 'Höchstens 32 weitere Aufträge'
  h.orders.push(order)
 }else{
  interrupt(t,h)
  beginOrder(h,order,map)
 }
}
function stats(h,t){
 const [power,vital,mind]=h.attr.map((v,i)=>v+(t.tech[6+i]?4:0))
 const [,,hp,dmg,r]=heroes[h.k]
 const has=i=>equipped(h,i)
 const growth=h.level-1
 h.max=hp+growth*20+vital*60+(has(3)?180:0)+(has(4)?60:0)
 h.max=Math.round(h.max*boost(t,4)*(h.artifact===0?1.3:1)*(1+(h.level>=21?.1:0)))
 h.cap=110+growth*4+mind*24+(has(5)?60:0)
 h.damage=dmg+growth*(meleeHero(h)?7:3)+power*(h.k===3?16:h.k===0?10:8)+(has(0)?24:0)+(has(2)?10:0)
 h.spell=(1+growth*spellGrowth(h.k)+(has(1)?.35:0))*(h.bag.includes(relicStart)?1.2:1)
 h.damage=Math.round(boost(t,2)*(h.damage+20*h.prizes[0])*(1+(h.level===maxLevel?.1:0)))
 h.spell=boost(t,3)*(h.spell+.15*h.prizes[1])*(h.level===maxLevel?1.1:1)
 h.range=r+(has(2)&&!meleeHero(h)?shotRange(65):0)
 if(h.hp!==undefined){h.hp=Math.min(h.hp,h.max);h.mp=Math.min(h.mp,h.cap)}
}
function stand(h,p){
 Object.assign(h,point(p),{dead:0,hp:h.max,mp:h.cap,guard:3,goal:null,target:null,channel:null,hold:false})
}
function makeHero(s,t,end,i){
 const h={...s,artifact:null,phoenix:0,levelReady:0,xpScale:heroXpScale,level:1,paths:[],changed:[],bones:[],prizes:[0,0,0],chests:[],attr:[0,0,0],skills:skillLevels.map(()=>0),talents:0,points:0,xp:0,xpHalf:0,combatTicks:0,gold:460,bag:Array(6).fill(null),
  cd:skillLevels.map(()=>0),shot:0,shots:0,record:record(),deaths:0,power:0,haste:0,armor:0,sabotage:0,counter:0,
  beat:0,orders:[],site:null,constructing:null,
  get buildQueue(){const sites=this.orders.filter(o=>o.site).map(o=>o.site);if(this.site)sites.unshift(this.site);return sites},
  get waypoints(){return this.orders.filter(o=>o.goal)}}
 stats(h,t)
 const angle=2.3+i*2.4
 const approach=t.nav.map.paths[0].at(-2)
 const facing=t.nav.map.directions&&approach.y<end.y?-1:1
 h.home={x:end.x+Math.cos(angle)*158,y:end.y+facing*Math.sin(angle)*150}
 h.home=t.nav.place(h,h.home)
 stand(h,h.home)
 return h
}
function detectable(t,m){
 return (!t.fog||t.fog.sees(m))&&(!m.invisible||t.buildings.some(b=>b.k===8&&(!b.time||b.level>1)&&near(b,m,buildingSight(b,t))))
}
function visible(t,m){
 return m.hp>0&&detectable(t,m)
}
// A direct order keeps its target. Automatic attacks prefer a reachable
// front rank before pursuing anything behind it.
function inReach(t,a,m,reach,melee){
 return near(a,m,reach)&&(!melee||t.nav.strikeClear(a,m))
}
function fx(t,type,p,r,color,to,actor=type==='shot'?p:null,event){
 if(t.fx.length<100)t.fx.push({type,...point(p),r,color,to:to&&point(to),actor:actor?.id,...event,victim:type==='blood'?p.id:event?.victim})
}
// A wind-up is a cancellable action of a living attacker, unlike a missile.
// Only the phase and the facing point cross the network.
function windup(t,a,kind,target,range,color,apply,{skill,wall=false,pending=false}={}){
 const ticks=windupTicks(spriteRow(a,kind),a.beat)
 t.swings.set(a,{target,range,color,apply,skill,wall,kind,ticks,age:pending?-1:0})
}
function swingViews(t,hidden){
 return Array.from(t.swings).filter(([,s])=>!hidden.has(s.target.id)).map(([a,s])=>({actor:a.id,to:point(s.target),age:Math.max(0,s.age),ticks:s.ticks}))
}
export function advanceSwings(t){
 for(const [a,s] of t.swings){
  const {target,range,color,apply,skill,wall,kind}=s
  if((t.freeze||a.stasis)&&kind===1)continue
  if(a.dead||a.stun||a.hp<=0||a.life===0||target.dead||target.hp<=0){
   t.swings.delete(a)
   continue
  }
  if(++s.age<s.ticks)continue
  t.swings.delete(a)
  if(skill!=null){
   // Leave the contact pose visible before an automatic follow-up.
   a.shot=Math.max(a.shot,.3)
   fx(t,'ring',a,range,color,null,a,{skill,contact:true})
   apply(a)
   continue
  }
  const reach=kind===0?attackRange(a,t,target):range
  if(kind!==1&&!visible(t,target))continue
  if(wall&&!a.atGate)continue
  if(!inReach(t,a,target,reach,true))continue
  fx(t,'contact',a,4,color,target,a,{action:wall?'siege':undefined,height:wall?6:torsoHeight(target),victim:target.id})
  apply()
 }
}
// Gameplay payloads stay on the server. Reconnecting clients get the
// current flight phase without replaying the launch animation or sound.
function enemyMissile(m,siege=false){
 if(['berserker','thrower'].includes(reinforcements[m.skin]?.id))return 'axe'
 if(reinforcements[m.skin]?.id==='ballista')return siege||m.boss||m.elite?'flamingBolt':'siegeBolt'
 return m.role==='archer'?'arrow':'fire'
}
function launch(t,from,to,projectile,options,apply){
 const {ground=false,tower=false,chain=false,color,skill,action,r=0}=options
 const windup=tower||chain?0:1
 const view={...point(from),to:point(to),projectile,windup,school:from.skills?from.k:undefined,disc:options.disc,age:options.pending?-1:0,
  steps:Math.max(1,Math.ceil(distance(from,to)/projectiles[projectile].speed)),
  height:tower?40:torsoHeight(from),endHeight:ground?6:torsoHeight(to)}
 const target=ground?null:to
 t.missiles.push({view,target,deaths:target?.deaths,apply,color,r})
 fx(t,'shot',from,5,color,to,chain?null:from,{projectile,windup,skill,action,victim:target?.id})
}
function activeTarget({target,deaths,lost}){
 return !lost&&target&&target.hp>0&&!target.dead&&!target.escaped&&target.deaths===deaths
}
function flightView(shot){
 const {view,target}=shot
 if(!activeTarget(shot)||target.x===view.to.x&&target.y===view.to.y)return {...view}
 // Interpolate the aim point with the same movement as the target.
 return {...view,previous:view.to,to:point(target)}
}
export function advanceMissiles(t){
 // Drain only the old queue. Lightning jumps start a new flight on impact.
 for(const shot of t.missiles.splice(0)){
  const {view,target,apply,r,color}=shot
  const valid=!target||activeTarget(shot)
  const revealed=!target||detectable(t,target)
  // Never interpolate from an unseen coordinate if the target reappears.
  if(target&&valid&&revealed)view.to=point(target)
  if(++view.age<view.windup+view.steps){t.missiles.push(shot);continue}
  // Never publish the tracked position of an unseen target. A shell
  // aimed at the ground has no target and still lands at its fixed point.
  if(revealed)
   fx(t,'impact',view.to,r,color,null,null,{projectile:view.projectile,height:view.endHeight,victim:target?.id})
  // Targeted attacks need the defenders' sight at contact, including
  // chained shots. Enemy healing and attacks on defenders use their own side.
  if(!revealed&&view.projectile!=='heal'&&t.mobs.includes(target))continue
  if(valid)apply(revealed?view.to:point(target))
 }
}
function revive(t,h){
 stand(h,t.nav.place(h,h))
 fx(t,'ring',h,85,'#91ff97',null,null,{action:'revive'})
}
// A hero's entourage shares their fate. Garrison units belong to the castle.
const personal=p=>!p.royal&&!p.bastion&&p.champion==null
function defendPost(t,p,h){
 const spec=champions[p.champion]
 const valid=m=>visible(t,m)&&near(p.post,m,spec.radius)
 if(!p.champion){
  if(t.swings.has(p))return
  const m=nearest(p,t.mobs,2*spec.radius,a=>a.k!==4&&valid(a))
  if(!m||!near(p,p.post,spec.radius)){
   if(!near(p,p.post,35))t.nav.walk(p,p.post,pace*235)
   return
  }
  for(const a of t.mobs)if(a.k!==4&&near(p,a,145)&&valid(a)){
   a.lure=.4;a.taunt=p.id;a.weaken=false
  }
  if(!inReach(t,p,m,petReach,true))t.nav.approach(p,m,pace*220,petReach)
  else if(!p.shot){
   p.shot=.8
   windup(t,p,2,m,petReach,'#ffdf69',()=>{if(valid(m))hurt(m,p.damage,h,'garrison')})
  }
  return
 }
 if(p.shot)return
 const find=filter=>nearest(p,t.mobs,spec.radius,a=>filter(a)&&valid(a))
 const archer=p.champion===2
 const target=(archer&&(find(a=>a.k===4)||find(a=>a.boss)))||nearest(p,t.mobs,spec.radius,valid)
 if(!target)return
 p.shot=archer?.7:1.3
 if(archer)launch(t,p,target,'arrow',{color:'#ffdf69'},()=>hurt(target,p.damage*(target.k===4||target.boss?2:1),h,'garrison'))
 else launch(t,p,target,'fire',{color:'#ff8846',r:95},at=>{
  for(const a of t.mobs)if(near(a,at,95))hurt(a,p.damage,h,'garrison','Feuer')
 })
}
function companions(t,h,n,duration,sprite){
 const room=10-t.pets.filter(p=>personal(p)&&p.owner===h.id).length
 if(!sprite&&room<n)return false
 for(let j=0;j<Math.min(n,room);j++){
  const hp=180
  const health={hp,max:hp,life:sprite===0?undefined:duration}
  t.pets.push({owner:h.id,id:++t.serial,k:sprite,...t.nav.place({k:sprite},h),...health,shot:0})
 }
 return true
}
function useItem(t,h,i){
 if(!index(i,capacity(h))||h.bag[i]===null)return
 const k=h.bag[i]
 if(k>=goods.length)return 'Ausrüstung wirkt automatisch'
 if((k===7)!==!!h.dead)return k===7?'Seelenstein erst im Tod einsetzen':'Du bist gefallen'
 if(k===0)heal(h,h.max*.6)
 if(k===1)restore(h,80)
 if(k===2)h.haste=15
 if(k===3)h.power=15
 if(k===4)h.guard=6
 if(k===5)for(const a of t.heroes.filter(alive))heal(a,a.max*.45,h)
 if(k===6){
  // A return scroll breaks homing. The shot finishes at the departure
  // point without transferring damage or changing its original duration.
  for(const shot of t.missiles)if(shot.target===h&&activeTarget(shot)){
   shot.view.to=point(h)
   shot.lost=true
  }
  fx(t,'teleport',h,45,'#ad83ff')
  interrupt(t,h,t.nav.place(h,h.home))
  fx(t,'teleport',h,45,'#74faff',null,null,{action:'item'})
 }
 if(k===7)revive(t,h)
 if(k===8&&!companions(t,h,2,null,0))return 'Zwei freie Begleiterplätze benötigt'
 h.bag[i]=null
 if(k===6)t.fx.at(-1).action='item'
 else fx(t,'ring',h,66,'#ffec99',null,null,{action:'item'})
}
// Credit actual damage once, including lethal poison ticks and reflected hits.
// One commander per soldier. Check the source again at impact, even within a tick.
function order(m){
 const g=m.general
 return g&&g.hp>0&&!g.stasis&&!g.stun&&!g.silence&&near(m,g,commandRadius)?g.crown:undefined
}
const attackPower=m=>m.dmg*(m.fury?1.3:order(m)===4?1.25:1)*(m.quiet?.72:1)
function assignOrders(t){
 const leaders=t.mobs.filter(m=>commands[m.crown]&&m.hp>0&&!m.stasis&&!m.stun&&!m.silence)
 const banners=t.mobs.filter(m=>m.raid===0&&m.hp>0&&!m.stun&&!m.silence)
 for(const m of t.mobs){
  if(m.boss||m.hunt)continue
  m.fury=!m.summoned&&banners.some(g=>near(m,g,invaders[0].radius))
  if(leaders.length||m.general)m.general=nearest(m,leaders,commandRadius,g=>g.crown!==stormLord||m.k===4)
 }
}
function hurt(m,value,h,source='hero',element){
 if(m.hp<=0)return
 const armor=titanPower(m)===0&&!element ? .5 : 1
 const amount=Math.min(m.hp,value*armor*(m.exposed?1.25:1)*(order(m)===5?.8:1)*(element&&m.resist===element?.35:1)*(m.trait==='Panzer'&&element!=='arcane'?.75:1))
 changeHealth(m,-amount,h.slot)
 if(amount>0&&(source==='hero'||source==='pet'))engage(h)
 const r=h.record
 r.damage+=amount
 if(m.hp>0||m.raised)return amount
 m.killer=h.id
 r.kills++
 if(m.boss)r.bosses++
 if(m.elite)r.elite++
 if(source==='tower')r.towerKills++
 if(source==='pet'||source==='garrison')r.petKills++
 return amount
}
const {cast,basic,updateHero,onHit,corpse,fields}=heroCombat({nearest,visible,hurt,fx,launch,windup,heal,restore})
// The same boss in parallel arenas carries the same bonus item.
// One drop at most, independent of the guaranteed team crystal.
export function bossLoot(roll){
 if(roll<.01)return 7
 if(roll<.06)return 6
 if(roll<.2)return roll<.13?4:5
 if(roll>=.5&&roll<.62)return repairKit
 return roll<.5?Math.min(3,Math.floor((roll-.2)/.075)):null
}
function earn(h,gold){
 if(h.artifact===8){
  const quarters=gold+(h.coinCarry??0)
  h.coinCarry=quarters%4
  gold+=Math.floor(quarters/4)
 }
 h.gold+=gold;h.record.goldEarned+=gold
 return gold
}
function wear(t,h,i){
 h.artifact=i
 stats(h,t)
 fx(t,'pickup',h,32,'#ffe389',null,h,{artifact:i,action:'item'})
}
function pickups(t,tick,base){
 if(!t.drops.length)return
 t.drops=t.drops.filter(drop=>{
  if(tick>=drop.until)return false
  if(tick<drop.ready)return true
  const repair=drop.item===repairKit
  if(repair&&(!t.hp||t.hp>=base))return true
  const hero=nearest(drop,t.heroes,pickupRadius,a=>alive(a)&&a.hp>0&&(drop.artifact!=null?a.artifact==null:repair||drop.gold||freeSlot(a)>=0)&&t.nav.clear(a,drop))
  if(!hero)return true
  if(drop.artifact!=null){wear(t,hero,drop.artifact);return false}
  if(drop.gold){
   const gold=earn(hero,drop.gold)
   fx(t,'pickup',hero,24,'#ffde79',null,hero,{gold,action:'item'})
   return false
  }
  if(repair){
   const amount=Math.min(base-t.hp,Math.ceil(base*.1))
   changeHealth(t,amount)
   fx(t,'pickup',hero,24,'#8aff80',null,hero,{item:repairKit,amount,action:'item'})
   fx(t,'ring',t.nav.map.end,96,'#8aff80',null,null,{action:'revive'})
   return false
  }
  hero.bag[freeSlot(hero)]=drop.item
  fx(t,'pickup',hero,24,'#ffde79',null,hero,{item:drop.item,action:'item'})
  return false
 })
}
export class Battle{
 constructor(config,seats,arena=mapFor){
  const layout=layoutId(config.layout)
  this.c={...config,layout};this.map=arena(layout,config.land)
  this.lastFlag=config.waves===lastFlag
  if(this.lastFlag)Object.assign(this.c,{waves:100,finale:2})
  this.horizon=this.lastFlag?Infinity:config.waves||Infinity
  this.nextFast=17;this.fastWave=0
  this.teams=[];this.tick=0;this.wave=0;this.pause=config.wait;this.remaining=0;this.winners=null
  for(const s of seats){
   const id=config.mode===0?1:config.mode===1?s.slot+1:s.team
   let t=this.teams.find(a=>a.id===id)
   if(!t){
    t={id,eclipse:0,freeze:0,highCD:0,goldRush:0,maxHp:config.base,mastery:masteries.map(()=>0),fires:[],waves:config.waves,mined:0,stone:paceFor(config).openingStone,stoneProgress:0,repairCD:0,boneRain:0,goldCurse:0,huntKills:{},zones:[],fields:[],rescue:null,shield:0,warcry:0,echo:0,delay:0,protection:0,competitive:!!config.mode,hp:config.base,castle:0,expansion:0,expansionCD:0,spellCD:0,championCD:0,
     heroes:[],mobs:[],buildings:[],pets:[],drops:[],fx:[],serial:0,crystals:0,tech:tech.map(()=>false),rush:0,ban:0,night:0,portal:0,ward:0,kills:0,breaches:0}
    const field=arena(layout,config.land)
    t.side=0
    Object.defineProperty(t,'cleared',{enumerable:true,get:()=>completedWaves(this)})
    Object.defineProperty(t,'fog',{value:config.fog?new Vision(field):null,writable:true})
    Object.defineProperty(t,'portalQueue',{value:{waiting:[],credit:0,next:0}})
    Object.defineProperty(t,'strategy',{value:{ultimate:0}})
    Object.defineProperty(t,'graves',{value:[]})
    Object.defineProperty(t,'fallen',{get:()=>t.graves.length})
    Object.defineProperty(t,'signals',{value:new Map()})
    Object.defineProperty(t,'calls',{value:new TeamCalls()})
    Object.defineProperty(t,'nav',{value:new Navigation(field,t)})
    Object.defineProperty(t,'swings',{value:new Map()})
    Object.defineProperty(t,'missiles',{value:[]})
    this.teams.push(t)
   }
   t.heroes.push(makeHero(s,t,t.nav.map.end,t.heroes.length))
  }
  if(this.lastFlag&&this.teams.length<2)throw new Error('Letzte Fahne benötigt mindestens zwei Parteien.')
  for(const t of this.teams)t.fog?.refresh(t)
 }
 team(id){return this.teams.find(t=>t.heroes.some(h=>h.id===id))}
 command(id,m,onOrder){
  const t=this.team(id),h=t?.heroes.find(a=>a.id===id)
  if(!h||!t.hp||this.winners)return
  const {type,i}=m
  if(type==='call'||type==='acceptCall'||type==='cancelCall')return t.calls.command(t,h,m,this.tick)
  if(type==='ping'){
   if(!inside(m,t.nav.map)||this.tick-(t.signals.get(id)?.tick??-Infinity)<5)return
   t.signals.delete(id)
   if(t.signals.size>=8)t.signals.delete(t.signals.keys().next().value)
   t.signals.set(id,{...point(m),slot:h.slot,tick:this.tick})
   return
  }
  if(type==='rescue'&&index(i,4)){
   if(t.rescue!=null||t.hp>t.maxHp*rescueThreshold)return 'Letzte Verteidigung nicht verfügbar'
   t.rescue=i
   const p=t.nav.map.end
   if(i===0)for(let j=0;j<4;j++){
    const hp=400+this.wave*60
    t.pets.push({owner:h.id,id:++t.serial,k:0,royal:true,...t.nav.place({k:0},{x:p.x+(j-1.5)*55,y:p.y+105}),hp,max:hp,life:30,shot:0})
   }
   if(i===1){t.shield=15;t.divine=false}
   if(i===2)t.warcry=15
   if(i===3)for(const m of t.mobs)if(near(m,p,340))hurt(m,m.max*(m.boss?.28:1),h,'hero','arcane')
   fx(t,'ring',p,i===3?340:152,i===3?'#ffc573':'#80cfff',null,h,{action:i===3?'blast':'revive'})
   return
  }
  if(type==='champion'){
   const source=spellSource(t)
   if(!source)return 'Zuerst den Spellbringer bauen'
   if(this.pause||t.spellCD||t.championCD)return 'Beschwörung noch nicht bereit'
   if(source.mana<championCost)return 'Zu wenig Spellbringer-Mana'
   if(!index(i,champions.length)||!inside(m,t.nav.map))return 'Ungültiges Ziel'
   const power=Math.min(32,combatWave(this.wave))
   const hp=Math.round((650+power*65)*(i===0?2:1))
   if(m.targetSlot!=null){
    const target=this.teams.find(a=>a.heroes.some(o=>o.slot===m.targetSlot))
    if(!target||target===t||!target.hp)return 'Lebenden Gegner wählen'
    const post=buildSite(m),nav=target.nav
    const error=landingError(nav.map,target,post)
    if(error||!nav.free(post)||nav.occupied({boss:true,...post},post))return error||'Landekachel belegt'
    // Rejoin a nearby lane before marching, even when placed between two turns.
    let path=0,next=1,best=Infinity
    nav.map.paths.forEach((line,j)=>line.forEach((p,n)=>{
     const d=distance(post,p)
     if(n&&d<best){best=d;path=j;next=n}
    }))
    const {skin,role}=invaders[i]
    const unit={...post,id:++target.serial,path,next,boss:true,summoned:true,raid:i,
     arrived:this.tick,skin,role,k:factions.findIndex(g=>g.includes(skin)),hp,max:hp,
     trait:'Beschworen',dmg:22+power*3,speed:83,shot:0,spell:0,stun:0,slow:0,
     poison:0,lure:0,silence:0,call:100,calls:0,joining:true}
    target.mobs.push(unit)
    source.mana-=championCost;t.spellCD=spellCooldown;t.championCD=championCooldown
    fx(target,'ring',post,90,'#ff6947',null,null,{action:'summon'})
    return
   }
   if(!t.nav.free(m)||t.fog&&!t.fog.sees(m))return 'Eine sichtbare, begehbare Stelle wählen'
   const unit={champion:i,k:champions[i].k,owner:id,hp,max:hp,shot:0,damage:Math.round(65+power*9)}
   const post=t.nav.place(unit,m)
   if(!near(post,m,64)||!t.nav.clear(m,post)||t.fog&&!t.fog.sees(post))return 'Zu wenig Platz am Ziel'
   source.mana-=championCost;t.spellCD=spellCooldown;t.championCD=championCooldown
   t.pets.push({...unit,...post,post,id:++t.serial})
   fx(t,'ring',post,90,'#70ddff',null,null,{action:'revive'})
   return
  }
  if(type==='item')return useItem(t,h,i)
  if(type==='swap'&&index(i,capacity(h))&&index(m.to,capacity(h))){
   const old=h.bag[i]
   h.bag[i]=h.bag[m.to];h.bag[m.to]=old
   return
  }
  const magic=type==='great'||type==='counter'||type==='curse'
  if(!magic&&(h.dead||h.hp<=0))return 'Du bist gefallen'
  if(type==='artifact'){
   const drop=t.drops.find(d=>d.id===i&&d.artifact!=null)
   if(!drop||drop.ready>this.tick||drop.until<=this.tick||!near(h,drop,pickupRadius)||!t.nav.clear(h,drop))return 'Zum Artefakt gehen'
   const old=h.artifact
   wear(t,h,drop.artifact)
   if(old==null)t.drops.splice(t.drops.indexOf(drop),1)
   else {drop.artifact=old;drop.id=++t.serial}
   return
  }
  if(type==='prize'&&index(i,3)){
   if(!h.chests.length||h.chests[0]!==m.b)return 'Truhe bereits geöffnet'
   h.chests.shift();h.prizes[i]++
   if(i===2){earn(h,250)}
   stats(h,t);fx(t,'level',h,55,'#ffdd72');return
  }
  if(type==='path'){
   if(!index(i,2)||!index(m.b,2)||m.b!==available(h))return 'Auswahl nicht verfügbar'
   h.paths[m.b]=i
   fx(t,'level',h,55,'#ffdd72');return
  }
  if(type==='change'){
   if(!index(i,2)||!canChange(h,t.nav.map.end,i)||h.paths[i]!==m.b)return 'Wechsel nur einmal an der Burg möglich'
   h.changed[i]=true;h.paths[i]=1-m.b
   fx(t,'level',h,55,'#ffdd72');return
  }
  if(type==='attr'||type==='talent'){
   const error=train(h,type,i)
   if(error)return error
   const {max,cap}=h
   stats(h,t);h.hp+=h.max-max;h.mp+=h.cap-cap
   return
  }
  if(type==='repair'){
   if(t.castle<3||t.repairCD||!repairAmount(t,this.c))return 'Reparatur nicht verfügbar'
   if(t.stone<repairCost)return 'Zu wenig Stein'
   t.stone-=repairCost;t.repairCD=repairCooldown
   changeHealth(t,repairAmount(t,this.c))
   fx(t,'ring',t.nav.map.end,120,'#98f8b4',null,h,{action:'revive'})
   return
  }
  if(type==='expand'){
   const next=stagesFor(t)[t.castle]
   if(!next||t.expansion||i!==t.castle+1)return 'Ausbau nicht verfügbar'
   if(t.expansionCD)return 'Nächster Ausbau in '+Math.ceil(t.expansionCD)+' s'
   if(completedWaves(this)<next.wave)return 'Erst nach Welle '+next.wave
   if(t.stone<next.cost)return 'Zu wenig Stein · '+next.cost+' Stein benötigt'
   t.stone-=next.cost
   if(!t.castle)t.outpostBy=h.slot
   t.expansion=next.seconds*100/this.c.speed
   return
  }
  if(type==='follow'){
   if(i===id||!t.heroes.some(a=>a.id===i&&alive(a)))return 'Wähle einen lebenden Verbündeten'
   return issue(t,h,t.nav.map,{follow:i},m.append)
  }
  if(type==='move'||type==='patrol'){
   if(!inside(m,t.nav.map))return 'Ziel außerhalb der Karte'
   const patrol=type==='patrol'
   if(patrol&&!m.append&&near(h,m,32))return 'Patrouillenziel zu nah'
   const order={goal:point(m),attackMove:patrol||!!m.attack,patrol}
   return issue(t,h,t.nav.map,order,m.append)
  }
  if(type==='stop')interrupt(t,h,{hold:!!m.hold})
  if(type==='attack'){
   const enemy=t.mobs.find(a=>a.id===i&&visible(t,a))
   if(enemy&&!canTarget(h,enemy))return 'Nahkämpfer können Flieger nicht direkt angreifen'
   if(!enemy)return 'Ziel nicht mehr sichtbar'
   if(!m.append&&t.swings.get(h)?.target===enemy){
    // Reaffirming an attack must not restart its animation.
    const swing=t.swings.get(h)
    interrupt(t,h,{target:i})
    t.swings.set(h,swing)
    return
   }
   return issue(t,h,t.nav.map,{target:i},m.append)
  }
  if(type==='revive'){
   const target=t.heroes.find(a=>a.id===i&&a.dead)
   if(!target||!t.crystals)return 'Ein Lebenskristall wird benötigt'
   interrupt(t,h,{channel:{id:i,time:10,approach:!near(h,target,85),deaths:target.deaths}})
  }
  if(type==='cast'){
   if(!activeSkills.includes(i))return 'Unbekannte Fähigkeit'
   // An aimed spell may require a walk. Only the cast itself spends mana and starts recovery.
   if(aimed(h.k,i)){
    if(!inside(m,t.nav.map))return 'Ziel außerhalb der Karte'
    const error=spellError(h,i)
    if(error)return error
    if(m.append||!near(h,m,castRange(h))){
     const order={castOrder:i,goal:point(m)}
     if(onOrder)order[receipt]=onOrder
     return issue(t,h,t.nav.map,order,m.append)
    }
    if(h.castOrder!=null)interrupt(t,h)
   }
   return cast(t,h,i,m,t.nav.map,true)
  }
  if(type==='build'){
   if(!index(i,buildings.length))return 'Unbekanntes Gebäude'
   if(!unlocked(t,i))return 'Benötigt '+buildingLock(t,i)
   const error=blocked(t.nav.map,t,m,i,h)
   if(error)return error
   const price=buildingCost(t,i)
   if(buildingFunds(t,h,i)<price)return 'Zu wenig '+buildingCurrency(i)
   const site={...buildSite(m),k:i,paid:price}
   if(h.bot)site.ordered=this.tick
   if(onOrder)site[receipt]=onOrder
   const failure=issue(t,h,t.nav.map,{site},m.append||h.site||h.constructing)
   if(failure)return failure
   payBuilding(t,h,i,price)
   return
  }
  const source=magic&&spellSource(t)
  if(magic&&!source)return 'Zuerst einen Spellbringer bauen'
  if(magic&&t.spellCD)return 'Spellbringer bereit in '+Math.ceil(t.spellCD)+' s'
  if(type==='great'&&index(i,highMagic.length)){
   if(this.pause)return 'Nur im Gefecht'
   const a=i<3?this.teams.find(a=>a.id===m.team):t
   const lock=magicLock(this.wave,t,h,a,i)
   if(lock)return lock
   const cost=highMagic[i][1]
   if(source.mana<cost)return 'Zu wenig Spellbringer-Mana'
   source.mana-=cost;t.spellCD=spellCooldown;t.highCD=highMagicCooldown
   if(i<3){a.protection=90;h.sabotage=curseCooldown;h.record.curses++}
   if(i===0){
    for(const fallen of a.graves.splice(0))this.reanimate(a,fallen)
   }else if(i===1){
    a.eclipse=30;a.fog??=new Vision(a.nav.map);a.fog.refresh(a)
   }else if(i===2){
    const paths=a.nav.map.paths
    for(let j=0;j<6;j++){
     const path=j%paths.length
     this.spawn(a,j,{...paths[path][0],path,next:1,portal:true})
    }
   }else if(i===3)t.goldRush=30
   else if(i===4)t.freeze=5
   else {t.shield=10;t.divine=true}
   fx(a,'ring',a.nav.map.end,165,i<3?'#d588ff':'#8defff',null,null,{action:'counter'})
   return
  }
  if(type==='counter'&&index(i,counters.length)){
   if(h.counter||this.pause)return 'Nur im Gefecht und alle 25 s'
   if(i===0&&!t.mobs.some(a=>a.hp>0&&!a.summoned&&!a.stasis))return 'Keine beweglichen Welleneinheiten'
   if(i===1&&(t.ward||t.shield))return 'Burg bereits geschützt'
   if(source.mana<counters[i][1])return 'Zu wenig Spellbringer-Mana'
   source.mana-=counters[i][1];h.counter=counterCooldown;t.spellCD=spellCooldown;h.record.counters++
   if(i===1){t.ward=t.shield=15;t.divine=false}
   else for(const a of t.mobs)if(!a.summoned&&a.hp>0)a.stasis=15
   fx(t,'ring',t.nav.map.end,210,'#8defff',null,null,{action:'counter'})
   return
  }
  if(type==='curse'&&index(i,curses.length)){
   const a=this.teams.find(a=>a.id===m.team&&a!==t&&a.hp)
   if(!a||h.sabotage||this.pause)return 'Nur im Gefecht und alle 30 s'
   if(a.ward||a.protection||a[curses[i][3]])return 'Ziel geschützt oder Fluch bereits aktiv'
   if(source.mana<curses[i][1])return 'Zu wenig Spellbringer-Mana'
   source.mana-=curses[i][1];h.sabotage=curseCooldown;t.spellCD=spellCooldown;h.record.curses++
   const long=i===1||i>=4
   a[curses[i][3]]=long?30:i===2?4:12
   if(long)a.protection=90
   return
  }
  const b=t.buildings.find(o=>o.id===m.b)
  if(!b||b.time||b.project||(b.study&&type!=='research'))return
  if(['buy','equip','trade'].includes(type)){
   if(!canShop(h,b))return 'Dein Held muss direkt am Handelsgebäude stehen'
   if(type==='trade'){
    if(!index(i,capacity(h))||h.bag[i]==null)return 'Kein Gegenstand ausgewählt'
    const k=h.bag[i]
    h.gold+=Math.floor(inventoryItem(k)[1]/2)
    h.bag[i]=null
    stats(h,t)
    return
   }
   const gear=type==='equip',catalog=gear?equipment:goods
   if(!index(i,catalog.length))return
   if(b.k!==vendorFor(type,i))return 'Erhältlich im Gebäude „'+buildings[vendorFor(type,i)][0]+'“'
   if(gear&&equipped(h,i))return 'Bereits angelegt'
   const slot=freeSlot(h)
   if(slot<0)return 'Inventar voll'
   const price=catalog[i][1]
   if(h.gold<price)return 'Zu wenig Gold'
   h.gold-=price;h.bag[slot]=gear?goods.length+i:i
   const max=h.max,cap=h.cap
   stats(h,t);h.hp+=h.max-max;h.mp+=h.cap-cap
   return
  }
  if(type==='mastery'&&b.k===hall&&index(i,masteries.length)){
   const {lock,gold,stone,total}=project(t,h,b,i,this.c.speed)
   if(lock)return lock
   b.project={i,owner:id,time:total,total}
   h.gold-=gold;t.stone-=stone
   return
  }
  if(type==='research'&&index(i,tech.length)&&b.k===(i<6?13:14)){
   const lock=researchLock(t,h,i,b)
   if(lock)return lock
   const price=researchCost(t,i)
   const order={i,time:researchSeconds(i,t)*100/this.c.speed,owner:id}
   if(b.study)(b.queue??=[]).push(order)
   else b.study=order
   h.gold-=price
   return
  }
  if(b.owner!==id&&!(b.k===quarry&&type==='upgrade'))return
  if(type==='sell'){
   const lock=saleLock(t.nav.map.field,t,b,Math.ceil(((this.waveEnd??0)-this.tick)/10))
   if(lock)return lock
   if(b.k===10){
    for(const p of t.pets)if(p.bastion===b.id){p.hp=0;t.swings.delete(p)}
    t.pets=t.pets.filter(p=>p.bastion!==b.id)
   }
   refund(t,h,b,.5)
   t.buildings.splice(t.buildings.indexOf(b),1)
   t.nav.refresh()
  }
  if(type==='upgrade'&&(b.k<13||b.k===quarry)){
   const lock=upgradeLock(t,b)
   if(lock)return lock
   const price=upgrade(b,t)
   if(buildingFunds(t,h,b.k)<price)return 'Zu wenig '+buildingCurrency(b.k)
   payBuilding(t,h,b.k,price);b.paid+=price;b.upgrader=id;b.level++;b.time=upgradeSeconds(b.level-1,t)*100/this.c.speed
  }
 }
 reanimate(t,fallen,raised=false){
  const unit={...fallen,id:++t.serial,summoned:true,raised,hp:raised?Math.ceil(fallen.max*raisedHealth):fallen.max,arrived:this.tick,
   shot:0,stun:0,slow:0,poison:0,lure:0,silence:0,spell:fallen.role==='summoner'?3:0,calls:0}
  if(unit.role==='raiser')unit.role='grunt'
  Object.assign(unit,t.nav.place(unit,unit))
  t.mobs.push(unit)
  fx(t,'ring',unit,45,'#bc7aff',null,unit,{action:'summon'})
 }
 // Delay only ordinary portal traffic. Keep wave identity, fast flags and
 // path index, even while the next wave or the final boss is active.
 arrival(t,j){
  const q=t.portalQueue,rate=spawnRate(t.mobs.length)
  if(j===0&&raidBoss(this.wave,this.c))return this.spawn(t,j)
  if(!q.waiting.length&&rate===1)return this.spawn(t,j)
  q.waiting.push({wave:this.wave,j,fast:this.wave===this.fastWave})
  q.credit+=rate
  if(q.credit>=1-1e-8){
   q.credit=Math.max(0,q.credit-1)
   const job=q.waiting.shift()
   this.spawn(t,job.j,null,null,job)
  }
 }
 drain(t){
  const q=t.portalQueue
  if(!q.waiting.length||this.tick<q.next)return
  // Spread overflow across the interval between groups. Waiting for
  // every route to empty first starves the portals on long maps.
  const job=q.waiting.shift()
  q.next=this.tick+4
  this.spawn(t,job.j,null,null,job)
 }
 fortify(t){
  const max=Math.round(this.c.base*keepFactor(t.castle)*boost(t,1))
  if(t.hp)t.hp+=max-t.maxHp
  t.maxHp=max
 }
 spawn(t,j,source=null,titan=null,delayed=null){
  const {map}=t.nav,c=this.c,w=delayed?.wave??source?.brood??Math.max(1,this.wave),final=!delayed&&this.finalBoss
  const boss=titan!=null||!delayed&&!source&&j===0&&(final||raidBoss(w,c))
  const path=source?.path??(j+bossPath(w,c,map.paths.length))%map.paths.length
  const [,,type,model,hunt]=titan!=null?[null,null,'grunt',titans[titan][2]]:final?finalWave:waveFor(w)
  const role=source?.brood?'air':source?'grunt':type,skin=source?.brood?16:source?1:model
  const base=combatSkin(skin),k=factions.findIndex(group=>group.includes(base))
  const weight=role==='tank'?1.16:role==='healer'||role==='raiser'||role==='mage'?.8:[7,21].includes(base)?1.2:[6,12,14,20].includes(base)?.78:1
  const elite=source?.portal||(!source&&!hunt&&!boss&&w%10===9)
  const trait=titan!=null?'Titan':boss?['Panzer','Regeneration','Eile'][Math.floor(w/c.boss)%3]:role==='tank'?'Panzer':elite?['Eile','Panzer','Regeneration'][w%3]:''
  // Use the starting roster, never the number of survivors, to price a wave.
  const perAlly=map.perAlly
  const allies=t.heroes.length-1
  const {power,health,damage}=siegeCurve(w)
  const pressure=Math.min(24,Math.max(0,power-6))
  // Lone melee heroes rely on their first towers against early flying groups.
  const solo=t.heroes[0].k,late=Math.min(1,Math.max(0,power-16)/14)
  const support=allies===0?soloPressure[solo]-late*(solo===5?.06:solo===7?.23:solo===3?.045:0)
   :1+.022*Math.min(allies,6)+Math.min(.32,Math.max(0,allies-1)*.055)*late
  // Melee-only parties rely on towers against flyers, even during overlapping waves.
  const airFactor=role==='air'?flightStrength(w,t.heroes):1
  // Solo defenders need a first kill before they can buy their first tower.
  // Phase in the higher presets instead of front-loading the first two waves.
  const challenge=c.difficulty===2?difficultyRamp(w)*(allies?1:.55+.25*late):1
  const veteran=Math.min(1,Math.max(0,allies-3)/5)*Math.min(1,pressure/7)
  const difficulty=1+challenge*[-.36,0,.23][c.difficulty]
  const party=(.81+perAlly*allies/(1+.15*allies))*(1+veteran*[.04,.18,.42][c.difficulty])
  const closeCombat=allies?1-.28*t.heroes.filter(meleeHero).length/t.heroes.length:1
  const [hpFactor,damageFactor]=teamPressure(allies+1)
  const maze=map.field&&role!=='air'&&!hunt
  const field=maze?fieldPressure(w,allies+1,support,c.difficulty):1
  // A fixed lane gets less crossfire than a funnel built on open ground.
  // Never scale against actual kills or the number of defenders still alive.
  const stage=Math.min(1,Math.max(0,(w-49)/16))
  const relief=role==='air'||hunt ? 0 : laneRelief(w,allies+1,map)
  const approach=1+stage*(maze ? .055 : -.055)-relief
  const passPressure=c.layout===passLayout&&c.difficulty===1
   ?1+Math.min(1,Math.max(0,(w-12)/48))*(allies?.16:.055)*(boss?1.15:1):1
  // The pass funnels both lanes through the same opening. Give ground waves
  // enough health to survive crossfire until the existing siege curve takes over.
  const opening=c.layout===passLayout&&c.difficulty>0&&role!=='air'&&!hunt
   ?1+Math.max(0,Math.min(1,(w-6)/6,(45-w)/32))*(allies?.35:.57)*(boss?1.12:1):1
  const scale=hpFactor*support*closeCombat*airFactor*difficulty*party*field*health*approach*passPressure*opening
  // The two lanes merge at the ford. Account for overlapping area spells.
  const overlap=1+Math.min(18,Math.max(0,power-12))*.05*Math.min(1,allies*.31)
  const siege=1+Math.max(0,power-16)/14*(.36+Math.min(.80,allies*.14))
  // Beyond five heroes the lanes are already occupied. Extra defenders
  // have less room to attack, especially when the front is under siege.
  const formation=1+Math.max(0,allies-4)*.042*pressure/24
  // Ramp up only after the economy is established. Larger groups can rotate
  // their ultimates across an entire boss phase.
  const rotation=1+Math.min(1,Math.max(0,allies-1)/3)*Math.min(1,Math.max(0,power-10)/14)*(boss?.5:.23)
  // Area damage, extra ranks and alternating ultimates all benefit from
  // the same crowded choke. Avoid charging the full bonus three times.
  const synergy=overlap*formation*rotation
  // AA towers concentrate on single targets. Do not charge the entire
  // ground splash bonus against the air waves that precede caster waves.
  const crowd=1+(synergy-1)*synergyShare(w,allies+1)*(role==='air'?1-.35*stage:1)
  const endurance=(1+pressure*(.01+.015*Math.min(1,allies/2)))*crowd*siege
  // Bosses outlive the opening volley. Sustained attacks keep their full damage.
  const tenacity=boss?1+pressure*.018:1
  // The first upgrades are deliberately slower. Ease the transition into siege waves.
  // Ease the first Titan and the following ballistas for small parties.
  const transition=Math.max(0,1-Math.abs(w-26)/11)*Math.max(0,2-allies)*.035
  const ramp=1-.19*Math.min(1,pressure/10)-.09*late-transition
  // A regular boss can share the wave with a Titan. Preserve the Titan
  // and reduce its escort rather than weakening all the boss fights.
  const escort=w>=50&&titanFor(w)!=null&&!final
  const body=boss?(titan!=null?12:final?32:escort?5.5:7):elite?1.22:source ? .45-.09*stage : hunt?.55:1
  const max=Math.round((46+power*10+power*power*1.45)*ramp*endurance*scale*weight*tenacity*body)
  const m={...map.paths[path][0],id:++t.serial,k,skin,path,next:1,hp:max,max,boss,elite:!!elite,trait,role,
   resist:k===2?'Feuer':k===1?'Eis':'',summoned:!!source,
   speed:pace*(k===3?96:k===4?91:72)*(trait==='Eile'?1.24:1)*(boss?.8:1)/weight,
   dmg:damageFactor*(reinforcements[skin]?.id==='ballista'?.875:1)*(role==='archer'&&!boss?.8:1)*(8+power*2.3)*(1+pressure*.08)*(boss?2.75:elite?1.5:1)*(1+challenge*[-.34,0,.23][c.difficulty]),
   shot:0,stun:0,slow:0,poison:0,lure:0,silence:0,spell:role==='summoner'?3:0,calls:0}
  // Bounty belongs to this wave, even when stragglers die much later.
  if(boss){
   m.loot=this.waveLoot
   m.artifactDrop=titan!=null?this.titanArtifact:this.waveArtifact
  }
  m.bounty=8+Math.round(2*allies)
  m.experience=Math.round((11+1.1*Math.min(w,combatWave(w)))*t.heroes.length)
  if(hunt&&!source){m.hunt=hunt;m.wave=w;m.dmg=0}
  m.dmg*=damage*(1-.07*stage)
  if(source)Object.assign(m,point(source),{next:source.next})
  if(source?.brood){m.brood=true;m.dmg*=.55}
  if(titan!=null){
   Object.assign(m,{titan,phase:1,meals:0,pulse:2,call:6,trail:0})
  }else if(boss){
   m.crown=bossIndex(w,c,role==='air')
   if(m.crown===ashenLord)m.trail=0
   if(m.crown===broodQueen)m.broodWave=w
   m.pulse=m.crown===1?4:8;m.meals=0
   if(m.crown===1){
    m.speed=Math.max(m.speed,pace*160)
    m.hp=m.max=Math.round(m.max*.68)
   }
   if(m.crown===3){
    t.fog??=new Vision(map);t.fog.refresh(t);t.dark=true
   }
  }
  if(!source&&!boss&&(delayed?delayed.fast:w===this.fastWave)){
   m.fast=true
   m.speed*=1.5
  }
  // Keep the single-file lanes flowing once both streams merge.
  // A full maze needs to clear the entrance before the next groups arrive.
  // Increase throughput gradually, independently of any one team's backlog.
  if(maze)m.speed*=1+.10*fieldRamp(w)+.14*Math.min(1,Math.max(0,(w-49)/40))
  if(titan==null&&!source&&!final&&invisibleWave(w))m.invisible=true
  if(!source||source.portal||source.rain)m.arrived=this.tick
  Object.assign(m,t.nav.place(m,m))
  t.mobs.push(m)
  // Only rank-and-file portal arrivals split. No extra boss, bounty or hunt credit.
  if(t.echo&&!source&&!boss){
   m.hp=m.max=m.max/2;m.dmg/=2;m.split=true
   const twin={...m,id:++t.serial,copy:true}
   Object.assign(twin,t.nav.place(twin,m))
   t.mobs.push(twin)
  }
  return m
 }
 strike(t,m,h,dmg){
  if(h.guard||h.dead)return
  if(m.lure&&m.weaken)dmg*=.75
  if(h.skills&&h.k===3&&h.braced&&(m.k===4||m.role==='archer'||m.role==='mage'))dmg*=.85
  if(h.owner!=null){
   if(h.hp>0){
    changeHealth(h,-Math.min(h.hp,dmg))
    if(!h.hp){
     t.swings.delete(h)
     fx(t,h.k===7?'bones':'blood',h,1,null,null,h.k===7?h:null,{owner:h.owner})
    }
   }
   return
  }
  const damage=Math.min(h.hp,onHit(t,h,m,dmg)*(1-defense(h,t)))
  changeHealth(h,-damage);h.record.taken+=damage

  if(h.hp<=0){
   h.hp=0;h.combatTicks=0;h.bulwark=0;h.braced=false;h.still=0;h.encore=0;h.repeat=null;h.flower=null;h.bones=[];h.dead=respawnTime(h);delete h.savedBy;h.deaths++;interrupt(t,h)
   if(h.artifact===6&&!h.phoenix){h.dead=1;h.phoenix=180}
   for(const p of t.pets)if(p.owner===h.id&&personal(p)&&p.hp>0)this.strike(t,{},p,p.hp)
   fx(t,'blood',h,1.8)
  }
 }
 reward(t,m){
  corpse(t,m)
  if(!m.raised)t.kills++
  // The victim can be gone before the first client frame that shows it.
  if(detectable(t,m)){
   const death={deathSkin:m.skin,boss:m.boss||undefined,elite:m.elite||undefined,victim:m.id}
   if(m.boss)Object.assign(death,{crown:m.crown,raid:m.raid,titan:m.titan})
   if(m.flock)death.flock=true
   if(['raiser','healer','air'].includes(m.role))death.role=m.role
   if(!m.boss&&reinforcements[m.skin]?.id==='ballista')fx(t,'ring',m,36,'#ff9944',null,null,{action:'blast',...death})
   else fx(t,'blood',m,m.boss?2.3:m.elite?1.5:1,null,null,null,death)
  }
  if(m.summoned||m.copy)return
  // Reserve each corpse once, even when several casters are in range.
  const caster=!m.boss&&!m.hunt&&this.wave>=38&&nearest(m,t.mobs,ritualRange,
   a=>a!==m&&a.role==='raiser'&&!a.muted&&a.hp>0&&!a.calls&&!a.summoned&&!a.copy&&!a.stun&&!a.silence&&!a.lure&&!t.swings.has(a))
  if(caster||(t.competitive&&!m.boss&&!m.hunt&&this.wave>=74)){
   const {x,y,path,next,k,skin,role,max,dmg,speed,trait,resist,elite,invisible,split,fast}=m
   const fallen={x,y,path,next,k,skin,role,max,dmg,speed,trait,resist,elite,invisible,split,fast}
   if(caster){
    caster.calls++
    caster.rite={fallen,start:this.tick,time:ritualTime}
   }else{
    if(t.graves.length===6)t.graves.shift()
    t.graves.push({...fallen,expires:this.tick+120})
   }
  }
  const killer=t.heroes.find(h=>h.id===m.killer)
  if(killer?.artifact===1&&alive(killer)&&Math.random()<.2)companions(t,killer,1,18,7)
  if(m.boss)t.stone+=10
  else if(!m.hunt&&++t.stoneProgress===stoneQuota(t)){t.stone++;t.mined++;t.stoneProgress=0}
  if(!caster&&!m.boss&&!m.hunt){
   for(const king of t.mobs)if(king.crown===0&&king.hp>0&&near(king,m,260)){
    king.graves=Math.min(3,(king.graves||0)+1);break
   }
  }
  if(m.boss){
   if(m.crown!=null||m.titan!=null){
    for(const a of t.heroes)a.chests.push(m.id)
    fx(t,'nova',m,106,'#ff182b')
    const treasure=(offset,data)=>{
     const p=t.nav.place({}, {x:m.x+offset,y:m.y+32})
     t.drops.push({...p,...data,ready:this.tick+6,until:this.tick+900})
    }
    if(m.artifactDrop!=null)treasure(0,{id:++t.serial,artifact:m.artifactDrop})
    treasure(-50,{gold:35+Math.min(65,this.wave*2)})
    if(!index(m.loot,4))treasure(50,{item:this.wave%4})
   }
   t.crystals++
   if(m.loot!=null){
    const p=t.nav.free(m)?point(m):t.nav.place({},m)
    t.drops.push({...p,item:m.loot,ready:this.tick+6,until:this.tick+900})
   }
  }
  const living=t.heroes.filter(alive)
  if(m.hunt){
   const kills=(t.huntKills[m.wave]??0)+1
   t.huntKills[m.wave]=kills
   if(m.hunt==='life'&&t.hp)changeHealth(t,Math.min(t.maxHp-t.hp,60))
   if(m.hunt==='crystal'&&kills%5===0)t.crystals++
   if(m.hunt==='relic'&&kills%10===0){
    const item=relicStart+(kills/10-1)%relics.length
    const hero=living.filter(a=>!a.bag.includes(item)&&freeSlot(a)>=0)
     .sort((a,b)=>a.bag.filter(k=>k>=relicStart).length-b.bag.filter(k=>k>=relicStart).length)[0]
    if(hero){hero.bag[freeSlot(hero)]=item;stats(hero,t)}
    else t.crystals++
   }
  }
  if(!living.length)return
  const mult=m.boss?6:m.elite?2:1
  const gold=Math.round((m.bounty??8)*mult*this.c.gold/100)*(m.hunt==='gold'?3:1)
  const xp=Math.round((m.experience??11)*mult*this.c.xp/100)
  // Rotate indivisible remainders among the living. No share is deferred to respawn.
  const share=(pool,i)=>Math.floor(pool/living.length)+(i<pool%living.length?1:0)
  for(const [j,h] of living.entries()){
   const i=(j+t.kills)%living.length,amount=share(gold,i)
   earn(h,amount)
   if(h.level===maxLevel)continue
   // Apply the personal factor after sharing. Carry half points over
   // even across full awards so odd shares never bias the result.
   const portion=share(xp,i)
   if(h.combatTicks>0)h.xp+=portion
   else{
    const halves=portion+(h.xpHalf??0)
    h.xp+=Math.floor(halves/2)
    h.xpHalf=halves%2
   }
   this.advanceHero(t,h)
  }
 }

 advanceHero(t,h){
  if(h.level>=maxLevel||h.xp<nextXP(h)||this.tick<h.levelReady)return
  // Keep excess experience, even if an entire group dies on one tick.
  h.levelReady=this.tick+Math.round(25000/this.c.xp)
  h.xp-=nextXP(h);h.level++
  if(h.bot)develop(h)
  else levelUp(h)
  const {max,cap}=h
  stats(h,t);h.hp+=h.max-max;h.mp+=h.cap-cap
  if(h.level===maxLevel){h.xp=0;h.xpHalf=0}
  fx(t,'level',h,70,'#ffe175',null,null,{action:'level'})
 }

 hero(t,h){
  if(h.phoenix)h.phoenix=decay(h.phoenix)
  for(const key of ['guard','haste','power','armor','sabotage','counter','beat','shot'])h[key]=decay(h[key])
  h.cd=h.cd.map(decay)
  if(h.dead){
   h.dead=decay(h.dead)
   if(!h.dead)stand(h,t.nav.place(h,h.home))
   return
  }
  updateHero(t,h)
  if(h.xp>=nextXP(h))this.advanceHero(t,h)
  heal(h,dt*healthRegen(h))
  const healing=aura(t,h,9)
  if(healing){
   const shrine=t.buildings.find(b=>b.k===9&&!b.time&&b.level===healing&&near(h,b,range(b,t)))
   heal(h,dt*supportPower(9,healing),t.heroes.find(a=>a.id===shrine.owner),true)
  }
  restore(h,dt*manaRegen(h,t))
  const shrine=t.nav.map.shrine
  if(shrine&&near(h,shrine,shrine.radius))heal(h,dt*h.max*shrine.rate)
  if(t.swings.has(h))return
  const speed=pace*(h.haste?335:177)*(1+(equipped(h,4)?.25:0))
  if(h.bulwark&&(h.goal||h.follow!=null||h.channel))return
  if(h.channel){
   const a=t.heroes.find(a=>a.id===h.channel.id)
   if(!a?.dead||!t.crystals||a.deaths!==h.channel.deaths)h.channel=null
   else if(!near(h,a,85)){
    if(!h.channel.approach||t.nav.walk(h,a,speed))h.channel=null
   }else{
    h.channel.approach=false
    if(!(h.channel.time=decay(h.channel.time))){
     t.calls.rescued(h,a,this.tick)
     revive(t,a);a.savedBy=h.slot;t.crystals--;h.record.revives++
     for(const helper of t.heroes)if(helper.channel?.id===a.id)helper.channel=null
    }
   }
   return
  }
  if(h.constructing)return
  if(h.target&&!t.mobs.some(a=>a.id===h.target&&canTarget(h,a)&&visible(t,a)))h.target=null
  if(h.follow!=null&&!t.heroes.some(a=>a.id===h.follow&&alive(a)))h.follow=null
  if(!h.goal&&!h.target&&h.follow==null&&h.orders.length)nextOrder(t,h,t.nav.map)
  if(h.castOrder!=null){
   const goal=h.goal,i=h.castOrder
   const error=spellError(h,i)
   if(!error&&!near(h,goal,castRange(h))&&!t.nav.walk(h,goal,speed))return
   h.castOrder=h.goal=null
   t.nav.routes.delete(h)
   const reason=error||cast(t,h,i,goal,t.nav.map)
   h[receipt]?.(reason?'failed':'cast',reason)
   delete h[receipt]
   return
  }
  // Close the distance first. A guard fights within its leash and catches up
  // again as soon as its ally leaves the guard radius.
  const leader=h.follow!=null&&t.heroes.find(a=>a.id===h.follow)
  if(leader){
   if(!near(h,leader,72)){
    h.autoTarget=null
    t.nav.walk(h,leader,speed)
    return
   }
   if(h.orders.length){h.follow=null;nextOrder(t,h,t.nav.map);return}
  }
  if(h.site){
   const site=h.site
   const work=t.nav.work(h,site)
   const timeout=inField(t.nav.map.field,site)?360:150
   if(work&&(!h.bot||this.tick-site.ordered<=timeout)&&!t.nav.walk(h,work,speed))return
   if(!work||!near(h,work,.01)||occupiedSite(t,site,h)||fieldError(t.nav.map.field,t,site)){
    if(h.bot)h.failedSite={...point(site),retry:this.tick+500}
    refund(t,h,site)
    site[receipt]?.('refunded','Bauplatz nicht mehr frei oder erreichbar · '+site.paid+' '+(site.k<13?'Gold':'Stein')+' zurück')
    h.site=h.goal=null
    nextOrder(t,h,t.nav.map)
    return
   }
   h.site=h.goal=null
   site[receipt]?.('building')
   delete site[receipt]
   h.constructing=++t.serial
   t.buildings.push({...site,id:h.constructing,owner:h.id,time:(site.k>=13?5:3)*100/this.c.speed,level:1,shot:0})
   t.nav.refresh()
   for(const p of t.pets){
    if(p.owner!==h.id||p.hp<=0||Math.abs(p.x-site.x)>=41||Math.abs(p.y-site.y)>=41)continue
    t.swings.delete(p)
    Object.assign(p,t.nav.place(p,p,q=>Math.max(Math.abs(q.x-site.x),Math.abs(q.y-site.y))>=44))
   }
   return
  }
  const scan=attackRange(h,t,{boss:true})
  const melee=meleeHero(h)
  const valid=a=>canTarget(h,a)&&visible(t,a)
  const ready=a=>valid(a)&&inReach(t,h,a,attackRange(h,t,a),melee)
  let m=h.target&&t.mobs.find(a=>a.id===h.target&&valid(a))
  if(!m){
   h.target=null
   if(!h.goal||h.attackMove){
    m=h.autoTarget&&t.mobs.find(a=>a.id===h.autoTarget&&ready(a))
    // Tidewater ranks an immediately hittable flier above ground targets.
    // Keep a valid focus until it leaves reach, including during patrols.
    if(!m&&!melee)m=nearest(h,t.mobs,scan,a=>a.k===4&&ready(a))
    m??=nearest(h,t.mobs,scan,ready)
    if(!m&&!h.hold&&!leader)m=nearest(h,t.mobs,Math.max(scan,190),valid)
    h.autoTarget=m?.id
   }
  }
  if(!m){
   if(h.goal&&t.nav.walk(h,h.goal,speed)){
    if(h.patrol&&!h.orders.length&&!near(h,h.patrol,32)){
     const other=h.patrol
     h.patrol=point(h)
     h.goal=other
    }else{
     h.goal=h.patrol=null
     h.attackMove=false
    }
   }
   return
  }
  const reach=attackRange(h,t,m)
  if(!inReach(t,h,m,reach,melee)){
   if(!h.hold&&!h.bulwark)t.nav.approach(h,m,speed,reach)
   return
  }
  if(h.shot)return
  basic(t,h,m)
 }
 structure(t,b){
  if(b.boost)b.boost=decay(b.boost)
  if(b.time){
   if(t.delay&&b.level>1)return
   b.time=decay(b.time)
   if(!b.time){
    if(b.k===16)b.mana=100
    const owner=t.heroes.find(h=>h.id===(b.upgrader??b.owner))
    delete b.upgrader
    owner.record[b.level===1?'built':'upgrades']++
    if(owner.constructing===b.id){
     owner.constructing=null
     nextOrder(t,owner,t.nav.map)
    }
   }
   return
  }
  if(b.k===10){
   // One training slot per bastion. Only train while the garrison is short.
   const count=t.pets.filter(p=>p.bastion===b.id&&p.hp>0).length
   if(count>=b.level)return
   if(b.recruit&&(b.recruit=decay(b.recruit)))return
   const guard={bastion:b.id,owner:b.owner,k:0,shot:0,hp:260,max:260}
   const post=t.nav.place(guard,b)
   if(!near(post,b,range(b,t)))return
   t.pets.push({...guard,...post,post,id:++t.serial})
   b.recruit=guardSeconds
   return
  }
  if(b.project){
   if(t.delay)return
   const job=b.project
   if(!(job.time=decay(job.time))){
    t.mastery[job.i]++
    t.heroes.find(h=>h.id===job.owner).record.research++
    if(job.i===1)this.fortify(t)
    for(const h of t.heroes)stats(h,t)
    b.project=null
    fx(t,'level',b,80,'#ffcb51')
   }
   return
  }
  if(b.study){
   if(t.delay)return
   if(!(b.study.time=decay(b.study.time))){
    t.heroes.find(h=>h.id===b.study.owner).record.research++
    t.tech[b.study.i]=true;b.study=b.queue?.shift()??null
    for(const h of t.heroes)stats(h,t)
    fx(t,'level',b,80,'#8fe9ff')
   }
   return
  }
  if(b.k===16){
   b.mana=Math.min(spellCapacity,(b.mana??0)+(this.tick%10===0?2:0))
   return
  }
  if(b.k===quarry){
   // Track work in 300 units per cycle so upgrades keep partial progress.
   b.work=(b.work??0)+30/quarrySeconds(b.level)
   if(b.work>=300){b.work-=300;t.stone++}
   return
  }
  if(b.k===7&&!t.goldCurse&&this.tick%10===0){
   const owner=t.heroes.find(h=>h.id===b.owner)
   if(alive(owner)){
    // Keep fractional yields (75 %, 125 %, etc.) without ever paying a dead hero.
    const income=mineIncome(b,this.c)*(t.goldRush?2:1)+(b.remainder??0)
    const amount=Math.floor(income)
    b.remainder=income-amount
    earn(owner,amount)
   }
  }
  if(b.k>=7)return
  // Keep the fractional tick for sustained fire so that even a 1% rank has an effect.
  const remaining=b.shot-(t.ban?.05:.1)
  b.shot=remaining>1e-8?remaining:0
  if(b.shot)return
  const k=b.k
  const m=towerTarget(t,b)
  if(!m)return
  const interval=buildings[k][5]
  const owner=t.heroes.find(h=>h.id===b.owner)
  const dmg=towerDamage(b,t)
  const hit=a=>dmg*(a.k===4?airDamage(k):1)
  const carry=t.mastery[5]&&remaining>-.099999?Math.min(0,remaining):0
  b.shot=carry+interval/boost(t,5)/(owner.artifact===2?1.2:1)/(t.warcry?1.5:1)/(t.tech[5]?1.25:1)/(b.boost?1.7:1)/(!owner.dead&&owner.tuned===b.id?1.15+.04*owner.skills[3]:1)
  const color=effects[k]
  launch(t,b,m,towerMissiles[k],{color,tower:true,ground:k===1,r:k===1?90:0},at=>{
   if(k===1){
    // Shells land at the original aim point, even when the target is gone.
    for(const a of t.mobs)if(a.hp>0&&a.k!==4&&near(a,at,90))hurt(a,a===m?dmg:dmg*.72,owner,'tower')
    return
   }
   hurt(m,hit(m),owner,'tower',k===2?'Eis':k===5?'Feuer':'')
   if(k===2&&m.resist!=='Eis')m.slow=2
   if(k===3)for(const a of t.mobs.filter(a=>a!==m&&near(a,at,145)&&visible(t,a)).slice(0,2)){
    launch(t,at,a,'lightning',{color,chain:true},()=>hurt(a,hit(a)*.72,owner,'tower'))
   }
   if(k===4){m.poison=4;m.venom=hit(m);m.poisoner=owner.id;m.poisonSource='tower'}
  })
 }
 raidAction(t,m){
  if(m.raid===0||m.silence||m.muted)return
  if(--m.call>0)return
  m.call=150
  if(m.raid===1){
   const end=t.nav.map.end
   hitCastle(t,Math.ceil(m.dmg*3))
   fx(t,'ring',end,140,'#ff6025',null,null,{action:'blast'})
  }else{
   const flock=t.mobs.filter(a=>a.flock!=null&&a.hp>0).length
   const start=t.nav.map.paths[m.path][0]
   for(let j=flock;j<2;j++){
    const bird=this.spawn(t,j,{...start,next:1,path:m.path,brood:Math.max(1,this.wave)})
    bird.flock=m.id;bird.arrived=this.tick
   }
  }
 }
 monster(t,m){
  if(m.stasis){m.stasis=decay(m.stasis);return}
  if(m.rite&&(m.stun||m.silence||m.lure||t.freeze))m.rite=null
  for(const key of ['root','quiet','exposed','frost','muted'])if(m[key])m[key]=decay(m[key])
  if(m.root&&m.thorns)hurt(m,m.thorns*dt,t.heroes.find(h=>h.id===m.rootBy))
  for(const key of ['shot','stun','slow','poison','lure','silence','spell'])m[key]=decay(m[key])
  if(m.ward)m.ward=decay(m.ward)
  if(m.poison)hurt(m,dt*m.venom,t.heroes.find(h=>h.id===m.poisoner),m.poisonSource)
  if(m.hp<=0)return
  if(t.freeze)return
  if(near(m,t.nav.map.end,82)||t.nav.atGate(m)){
   if(m.hunt){m.escaped=true;m.hp=0;return}
   if(this.c.gate===1&&m.raid==null){
    hitCastle(t,breachCost(m)/(m.split?2:1))
    t.breaches++
    m.escaped=true;m.hp=0
    fx(t,'ring',m,80,'#ff4535',null,null,{action:'breach'})
    return
   }
   m.atGate=near(m,t.nav.wallPoint(m),enemyRange(m))
  }
  if(m.stun){m.aim=m.incantation=null;return}
  if(m.raid!=null)this.raidAction(t,m)
  if(m.incantation){
   if(!(m.incantation=decay(m.incantation))){
    if(m.crown===0){
     for(let j=0;j<m.graves;j++)this.spawn(t,j,m)
     m.graves=0
    }else{m.calls++;this.spawn(t,m.calls,m)}
    fx(t,'ring',m,55,'#ac78ff',null,m,{action:'summon'})
   }
   return
  }
  if(m.rite){
   if(m.rite.start!==this.tick&&!(m.rite.time=decay(m.rite.time))){
    this.reanimate(t,m.rite.fallen,true)
    m.rite=null
   }
   return
  }
  if(m.hunt){
   if(m.root)return
   // A blocked bonus runner leaves the arena after three minutes.
   if(this.tick-m.arrived>=1800){m.escaped=true;m.hp=0;return}
   t.nav.march(m,t.nav.map.paths[m.path],m.speed*(m.slow?.5:1));return
  }
  if(m.titan!=null){
   if(m.titan===3){
    const phase=m.hp<=m.max/3?3:m.hp<=m.max*2/3?2:1
    if(phase>m.phase){m.phase=phase;m.call=0;fx(t,'ring',m,110,titans[m.titan][3])}
   }
   const power=titanPower(m)
   if((power===1||power===5)&&!(m.call=decay(m.call))){
    m.call=8
    for(let i=0;i<2;i++)this.spawn(t,i,m)
    fx(t,'ring',m,85,'#ae88ff',null,m,{action:'summon'})
   }
   if((power===2||power===5)&&!(m.trail=decay(m.trail))){
    m.trail=1.5
    t.fires.push({...point(m),time:5,r:68,damage:m.dmg*.25})
   }
  }
  if(m.crown===broodQueen&&!m.muted&&!m.silence&&!(m.pulse=decay(m.pulse))){
   m.pulse=8
   for(let j=0;j<2;j++)this.spawn(t,j,{...point(m),path:m.path,next:m.next,brood:m.broodWave})
   fx(t,'ring',m,70,'#ffb157',null,m,{action:'summon'})
  }
  if(m.crown===ashenLord&&!m.silence&&!(m.trail=decay(m.trail))){
   m.trail=1.5
   t.fires.push({...point(m),time:5,r:68,damage:m.dmg*.25})
  }
  if(m.crown===0&&!m.muted&&!m.silence&&!(m.pulse=decay(m.pulse))){
   m.pulse=8
   if(m.graves){m.incantation=1.5;return}
  }
  if((m.crown===1||m.titan===4||m.titan===5)&&m.meals<6&&!(m.pulse=decay(m.pulse))){
   const snack=nearest(m,t.mobs,120,a=>!a.boss&&!a.hunt&&!a.summoned&&a.hp>0)
   m.pulse=snack?3:.5
   if(snack){
    snack.hp=0;snack.escaped=true;t.swings.delete(snack)
    m.meals++;m.max=Math.round(m.max*1.095);heal(m,m.max*.12);m.dmg*=1.06
    fx(t,'blood',snack,1.3);fx(t,'ring',m,52,'#ff5454')
   }
  }
  if(m.crown===2&&!m.lure&&!m.silence&&near(m,t.nav.map.end,410)){
   if(!m.shot){
    m.shot=2.8
    launch(t,m,t.nav.map.end,'shell',{ground:true,color:'#ff5930',action:'siege',r:88},()=>{
     hitCastle(t,Math.ceil(m.dmg*1.25))
    })
   }
   return
  }
  if(m.trait==='Regeneration')heal(m,Math.min(m.max*.009,35)*dt)
  if(t.swings.has(m))return
  if(!m.silence&&!m.lure){
   if(m.aim){
    m.aim.time=decay(m.aim.time)
    if(!m.aim.time){
     for(const a of t.heroes)if(near(a,m.aim,fireRadius))this.strike(t,m,a,attackPower(m)*2.2)
     for(const p of t.pets)if(p.hp>0&&near(p,m.aim,fireRadius))this.strike(t,m,p,attackPower(m)*2.2)
     fx(t,'ring',m.aim,fireRadius,'#ff623e',null,m,{action:'blast'});m.aim=null
    }
    return
   }
   if(!m.spell&&!m.muted&&m.raid==null&&m.role==='mage'){
    const a=nearest(m,t.heroes,shotRange(315),alive)??nearest(m,t.pets,shotRange(315),p=>p.hp>0)
    if(a){m.aim={...point(a),time:fireDelay};m.spell=5;return}
   }
   if(!m.spell&&!m.muted&&m.role==='healer'){
    const ally=nearest(m,t.mobs,shotRange(255),a=>a!==m&&a.hp>0&&a.hp<a.max)
    if(ally){
     m.spell=2.8
     const amount=Math.min(ally.max*.22,m.max*.5)*(ally.role==='healer'?.45:1)
     launch(t,m,ally,'heal',{color:'#68ff94',action:'heal'},()=>heal(ally,amount))
    }
   }
   if(!m.spell&&!m.muted&&m.role==='summoner'&&m.calls<2&&(m.atGate||near(m,t.nav.map.end,550)||t.heroes.some(a=>alive(a)&&near(a,m,400)))){
    m.spell=6;m.incantation=1.2;return
   }
  }else m.aim=null
  const melee=m.k!==4&&m.role!=='archer'&&m.role!=='mage'
  const reach=enemyRange(m)
  const ready=a=>alive(a)&&inReach(t,m,a,reach,melee)
  const taunted=m.lure&&(t.heroes.find(a=>a.id===m.taunt&&alive(a)&&near(m,a,200))||t.pets.find(p=>(p.defender||p.champion===0)&&p.id===m.taunt&&p.hp>0&&near(m,p,200)))
  const focused=m.focus!=null&&(t.heroes.find(a=>a.id===m.focus&&ready(a))||
   t.pets.find(p=>p.id===m.focus&&p.hp>0&&ready(p)))
  const fireTarget=m.raid===1&&nearest(m,t.heroes,reach,ready)
  const h=taunted&&ready(taunted)?taunted:fireTarget||focused||nearest(m,t.heroes,reach,ready)||nearest(m,t.pets,reach,p=>p.hp>0&&ready(p))
  m.focus=h?.id
  const sand=t.heroes.some(h=>h.artifact===9&&alive(h)&&near(m,h,185))
  const speed=m.speed*(m.slow?.5:1)*(sand?.8:1)*(t.rush?1.55:1)*(m.fury||order(m)===stormLord?1.3:1)
  if(h){
   t.nav.assaults.delete(m)
   if(m.shot)return
   m.shot=1.15
   if(melee){
    windup(t,m,1,h,reach,'#ff6656',()=>this.strike(t,m,h,attackPower(m)))
   }else{
    const damage=attackPower(m),archer=m.role==='archer'
    launch(t,m,h,enemyMissile(m),{color:archer?'#ffcd76':'#ff6656'},()=>this.strike(t,m,h,damage))
   }
   return
  }
  if(m.root)return
  const nav=t.nav,line=nav.map.paths[m.path]
  const siege=(this.c.gate===0||m.raid!=null)&&near(m,nav.map.end,228)
  if(m.raid!=null&&!melee&&near(m,nav.wallPoint(m),reach))m.atGate=true
  if(melee&&siege){
   // A group closes up to leave a lane behind the front rank.
   const wall=nav.wallPoint(m),gap=m.boss?28:20
   const ready=inReach(t,m,wall,reach,true)
   const seeking=!ready||t.mobs.length>1&&!near(m,wall,gap)||nav.assaults.get(m)?.flank
   if(!taunted&&seeking&&nav.surround(m,nav.wall,speed,gap)){
    m.atGate=false
    return
   }
   m.atGate=ready
  }
  if(m.atGate){
   nav.assaults.delete(m)
   if(m.shot)return
   const wall=t.nav.wallPoint(m)
   if(melee&&!inReach(t,m,wall,reach,true))return
   m.shot=1.15
   const damage=Math.ceil(attackPower(m)*1.6)
   const hit=()=>hitCastle(t,damage)
   if(melee)windup(t,m,1,wall,reach,'#ff7547',hit,{wall:true})
   else launch(t,m,wall,enemyMissile(m,true),{color:'#ff7547',ground:true,action:'siege'},hit)
   return
  }
  if(melee){
   const defender=taunted||nearest(m,t.heroes,106,a=>alive(a)&&nav.clear(m,a))||nearest(m,t.pets,106,p=>p.hp>0&&nav.clear(m,p))
   if(defender&&nav.surround(m,defender,speed,reach))return
   if(taunted){nav.approach(m,taunted,speed,reach);return}
  }
  if(m.joining&&!near(m,line[m.next],50)){
   if(!nav.walk(m,line[m.next],speed))return
  }
  m.joining=false
  nav.march(m,line,speed)
 }
 bot(t,h,profile){
  if(h.dead){
   const stone=h.bag.indexOf(7)
   if(stone>=0)this.command(h.id,{type:'item',i:stone})
   else if(profile.expert&&t.heroes.every(a=>a.bot)&&!t.championCD&&spellSource(t)?.mana>=championCost){
    const threat=nearest(t.nav.map.end,t.mobs,430,m=>visible(t,m))
    if(threat)this.command(h.id,{type:'champion',i:threat.boss||threat.k===4?2:1,...point(threat)})
   }
   return
  }
  if(t.hp<=t.maxHp*rescueThreshold&&t.rescue==null&&t.heroes.every(a=>a.bot))this.command(h.id,{type:'rescue',i:t.mobs.some(m=>near(m,t.nav.map.end,330))?3:1})
  if(h.chests.length)this.command(h.id,{type:'prize',i:h.gold<200?2:meleeHero(h)||h.k===5||h.k===7?0:1,b:h.chests[0]})
  const stage=available(h)
  if(stage>=0)this.command(h.id,{type:'path',b:stage,i:(h.slot+h.k+stage+(profile.expert?1:0))%2})
  if(profile.curse&&!h.counter&&t.hp&&!this.pause&&t.mobs.some(a=>!a.summoned&&!a.stasis&&near(a,t.nav.map.end,270)))this.command(h.id,{type:'counter',i:0})
  if(profile.expert&&this.wave>=75&&!t.highCD&&!t.spellCD&&t.heroes.every(a=>a.bot)){
   const energy=spellSource(t)?.mana??0
   const danger=t.mobs.some(m=>near(m,t.nav.map.end,180))
   if(danger&&energy>=255)this.command(h.id,{type:'great',i:energy>=285&&!t.shield?5:4})
   else if(!danger&&energy===spellCapacity&&t.competitive){
    const rival=this.teams.find(a=>a!==t&&a.hp&&!a.ward&&!a.protection)
    if(rival)this.command(h.id,{type:'great',team:rival.id,i:rival.fallen?0:2})
   }
  }
  // Choose spells independently of purchases and construction planning.
  // Never cancel an active building or interrupt a melee wind-up.
  if(h.constructing)return
  const reach=castRange(h)
  const target=profile.expert?priorityTarget(t,h,reach):nearest(h,t.mobs,reach,m=>visible(t,m))
  if(target)tacticalSpell(t,h,target,profile,this.tick)
  if(h.bulwark)return
  const steward=h===t.heroes.find(alive)&&t.heroes.every(a=>a.bot)
  if(steward&&t.castle>=3&&t.hp<t.maxHp*.7&&!t.repairCD&&t.stone>=repairCost)this.command(h.id,{type:'repair'})
  let budget=h.gold,reserve=0
  if(profile.expert){
   const slot=h.bag.findIndex(k=>
    k===0&&h.hp<h.max*.45||k===1&&h.mp<30||
    k===4&&!h.guard&&h.hp<h.max*.3||k===5&&t.heroes.some(a=>alive(a)&&a.hp<a.max*.4))
   if(slot>=0)this.command(h.id,{type:'item',i:slot})
  }
  if(h.buildQueue.length)return
  // Leave lanes open to the keep, and finish purchases between fights.
  const threat=nearest(t.nav.map.end,t.mobs,profile.reach,m=>visible(t,m))
  const urgent=profile.guardRadius&&threat&&near(threat,t.nav.map.end,profile.guardRadius)
  if(profile.expert&&!urgent){
   if(h.hp<h.max*.3)h.recovering=true
   if(h.hp>=h.max*.68)h.recovering=false
   const healer=h.recovering&&nearest(h,t.buildings,600,b=>b.k===9&&!b.time)
   if(healer&&!near(h,healer,90)){
    if(!h.goal||!near(h.goal,healer,90))this.command(h.id,{type:'move',...point(healer)})
    return
   }
   if(healer&&!target)return
  }
  if(h.hp<h.max*profile.retreat&&!urgent&&!near(h,h.home,55)){
   if(!h.goal||!near(h.goal,h.home,55))this.command(h.id,{type:'move',...h.home})
   return
  }
  const own=t.buildings.filter(b=>b.owner===h.id&&b.k<13&&b.k!==8)
  let i=profile.plan[own.length%profile.plan.length]
  // In bot-only teams one steward can spend stone. Basic bots follow
  // a fixed plan, one project at a time, without reserving any money.
  if(steward&&profile.research&&own.length>=3&&t.castle>=3){
   const forge=t.buildings.find(b=>b.k===13)
   if(!serviceStatus(t,13))i=13
   else if(forge&&!forge.time&&!forge.study){
    const next=profile.research.find(k=>!t.tech[k])
    if(next!=null&&!researchLock(t,h,next,forge))this.command(h.id,{type:'research',i:next,b:forge.id})
   }
  }
  if(profile.guardRadius&&!profile.expert&&own.length>=3&&t.castle>=3){
   const store=meleeHero(h)?armory:arcana
   const k=meleeHero(h)?0:1
   const shop=t.buildings.find(o=>o.k===store&&!o.time)
   if(steward&&serviceStatus(t,13)&&!serviceStatus(t,store))i=store
   if(shop&&!threat&&!equipped(h,k)&&freeSlot(h)>=0&&budget>=equipment[k][1]){
    if(canShop(h,shop))this.command(h.id,{type:'equip',i:k,b:shop.id})
    else if(!h.goal&&this.tick%300<80){this.command(h.id,{type:'move',...point(shop)});return}
   }
  }
  if(profile.expert&&own.length>=3&&t.castle>=3){
   const planned=k=>t.buildings.some(b=>b.k===k)||t.heroes.some(a=>a.buildQueue.some(b=>b.k===k))
   const forge=t.buildings.find(b=>b.k===13)
   const shops=t.buildings.filter(b=>!b.time&&isStore(b.k))
   const wish=meleeHero(h)?[0,6,3]:[1,5,7]
   const preferred=vendorFor('equip',wish[0])
   const extraStore=t.castle===4&&t.tech.every(Boolean)&&t.buildings.some(b=>b.k===hall&&!b.time)
    ?[armory,arcana,apothecary].find(k=>!planned(k)):undefined
   if(forge&&!forge.time){
    // Save for the next tower tier instead of spending the purse on lesser upgrades.
    const goal=[1,2].find(i=>!t.tech[i]&&forge.study?.i!==i&&!forge.queue?.some(q=>q.i===i))
    if(goal&&t.cleared+2>=researchWave(t,goal)&&t.tech[goal-1])reserve=researchCost(t,goal)
    const next=[0,3,1,2,5,4].find(k=>!researchLock(t,h,k,forge)&&(k===goal||budget>=researchCost(t,k)+reserve))
    if(next!==undefined&&budget>=researchCost(t,next))this.command(h.id,{type:'research',i:next,b:forge.id})
    budget=h.gold
   }
   const academy=t.buildings.find(b=>b.k===14&&!b.time&&!b.study)
   if(academy&&t.tech[1]&&budget>researchCost(t,6)+reserve+350){
    const k=[8,6,7].find(k=>!researchLock(t,h,k,academy))
    if(k!=null)this.command(h.id,{type:'research',i:k,b:academy.id})
   }
   if(!serviceStatus(t,13))i=13
   else if(t.castle===4&&!serviceStatus(t,14))i=14
   else if(t.castle===4&&!serviceStatus(t,preferred))i=preferred
   else if(extraStore!=null)i=extraStore
   else if(!planned(12))i=12
   else if(!planned(9))i=9
   else if(t.castle===4&&!planned(10))i=10
   else if(shops.length&&!threat&&this.tick%300<80&&freeSlot(h)>=0){
    const item=wish.find(k=>!equipped(h,k)&&shops.some(b=>b.k===vendorFor('equip',k)))
    const type=item!=null?'equip':'buy',slot=item??0
    const shop=shops.find(b=>b.k===vendorFor(type,slot))
    if(shop&&(item!=null||!h.bag.includes(0))&&budget>=(item!=null?equipment:goods)[slot][1]+reserve){
     if(!canShop(h,shop)){
      if(!h.goal)this.command(h.id,{type:'move',...point(shop)})
      return
     }
     this.command(h.id,{type,b:shop.id,i:slot})
    }
   }
  }
  if(profile.expert&&i<7&&own.length>=3&&!threat&&t.castle>=2&&this.wave<this.horizon-4&&!serviceStatus(t,7,h))i=7
  if(steward&&profile.curse&&t.castle>=4&&own.length>=2&&(t.competitive||profile.expert&&t.tech[1]&&t.stone>=buildingCost(t,16)+repairCost)&&!serviceStatus(t,16))i=16
  if(steward&&profile.expert&&t.castle>=2&&this.wave+3<this.horizon){
   const pit=t.buildings.find(b=>b.k===quarry)
   if(!serviceStatus(t,quarry)&&own.length>=2)i=quarry
   else if(pit&&!pit.time&&!upgradeLock(t,pit)&&t.stone>=upgrade(pit,t)+12)this.command(h.id,{type:'upgrade',b:pit.id})
  }
  if(steward&&profile.expert&&t.castle===4&&t.tech.every(Boolean)){
   const lab=t.buildings.find(o=>o.k===hall)
   if(!serviceStatus(t,hall))i=hall
   else if(lab?.id&&!lab.project&&!lab.time){
    const k=t.mastery.indexOf(Math.min(...t.mastery))
    this.command(h.id,{type:'mastery',b:lab.id,i:k})
   }
  }
  // Mixed parties let human players allocate their shared budget.
  if(!unlocked(t,i)||i>=13&&(!steward||t.stone<buildingCost(t,i)+(t.castle===2&&i!==quarry?stagesFor(t)[2].cost:0)))i=own.length%2
  if(meleeHero(h)&&this.wave<=5&&own.length<3)i=0
  // React to the public wave preview. Share a single lookout at the last approach.
  // In large teams reserve the watchtower before mines occupy all nearby support sites.
  const horizon=t.heroes.length>=6?16:profile.expert?3:profile.guardRadius?2:1
  // On Frostgeflecht the lanes merge only three plots before the gate.
  // Long approaches leave time to engage the wave further down the road.
  const approach=t.nav.map.paths[0].at(-2)
  const junction=profile.expert&&near(approach,t.nav.map.end,3*CELL)
  const missingEye=t.castle>=2&&!t.buildings.some(b=>b.k===8&&(junction
   ?near(b,t.nav.map.end,range(b,t))&&near(b,approach,range(b,t))
   :near(b,t.nav.map.end,350)))&&
   !t.heroes.some(a=>a.buildQueue.some(b=>b.k===8))
  const shadesAhead=n=>{
   for(let j=0;j<=n;j++)if(invisibleWave(this.wave+j)&&(!this.c.waves||this.wave+j<=this.c.waves||this.c.finale===2))return true
   return false
  }
  const ready=p=>!(h.failedSite?.retry>this.tick&&near(h.failedSite,p,1))
  const lookout=missingEye&&shadesAhead(horizon)
  if(lookout&&h.gold>=buildingCost(t,8)){
   const site=lookoutSite(t,h,ready,junction)
   if(site)return this.command(h.id,{type:'build',i:8,...site})
  }
  const nextFlight=this.wave+(14-this.wave%10)%10
  const prepare=t.castle>=2&&nextFlight>=24&&nextFlight-this.wave<=(profile.expert?3:profile.guardRadius?2:1)&&
   (!this.c.waves||nextFlight<=this.c.waves||this.c.finale===2)
  // Forecast the second cycle of air bosses. Alternate builders, leaving
  // gold for ground defence and the hall. Count existing human towers too.
  const secondLine=nextFlight>=(profile.expert?84:104)&&profile.guardRadius&&
   t.heroes.indexOf(h)%2===0&&t.buildings.filter(b=>b.k===6).length<Math.ceil(t.heroes.length*1.5)
  const airGoal=(nextFlight>=54&&meleeHero(h))||secondLine?2:1
  const needAir=prepare&&own.filter(b=>b.k===6).length<airGoal
  if(needAir){i=6;reserve=0}
  budget=h.gold-reserve
  let site
  // Leave room for unlocked towers instead of filling the courtyard with
  // duplicate arrow towers while waiting for the next castle stage.
  const cap=t.heroes.length>=6&&t.castle<3?3:profile.guardRadius&&t.castle<3?t.castle+2:Math.max(4,Math.ceil(profile.max/Math.sqrt(t.heroes.length)))
  const buildingNow=t.heroes.filter(a=>a.site||a.constructing).length
  const rotate=profile.expert&&buildingNow>=Math.max(1,Math.ceil(t.heroes.length/3))
  const field=t.nav.map.field
  if(field&&t.castle&&!urgent&&!lookout&&!needAir&&i<6&&own.length>=2&&
    buildingNow<Math.ceil(t.heroes.length/3)&&budget>=buildingCost(t,0)){
   const plot=mazeTower(t,h,profile,this.wave,ready,budget)
   if(plot)return this.command(h.id,{type:'build',...plot})
  }
  if(t.castle&&!rotate&&!urgent&&courtyardOnly(i)&&buildingFunds(t,h,i)>=buildingCost(t,i)){
   // Try every courtyard cell, including narrow corners missed by the tower spiral.
   const map=t.nav.map,center=buildSite(map.end)
   for(let dy=-courtyardRadius;dy<=courtyardRadius;dy+=CELL){
    for(let dx=-courtyardRadius;dx<=courtyardRadius;dx+=CELL){
     const p={x:center.x+dx,y:center.y+dy}
     if(h.failedSite?.retry>this.tick&&near(h.failedSite,p,1))continue
     if(site&&distance(site,h)<=distance(p,h))continue
     if(!blocked(map,t,p,i,h)&&t.nav.work(h,p))site=p
    }
   }
   // A mine reserves the same support spacing as an eye. Secure the
   // junction first if this particular mine would take its best site.
   if(site&&i===7&&junction&&t.heroes.length>1&&missingEye&&shadesAhead(16)){
    const eye=lookoutSite(t,h,ready,true)
    if(eye&&distance(site,eye)<supportSpacing)return this.command(h.id,{type:'build',i:8,...eye})
   }
  }else if(t.castle&&!rotate&&!urgent&&i<13&&budget>=buildingCost(t,i)&&(i>=6||own.length<cap)){
   const coverRoad=profile.expert||profile.guardRadius&&(own.length<2||needAir)
   for(let j=0;j<(profile.expert?40:24);j++){
    const a=j*2.4+h.slot,r=136+j*8
    const {x,y}=buildSite({x:t.nav.map.end.x+r*Math.cos(a),y:t.nav.map.end.y+r*Math.sin(a)})
    if(inField(field,{x,y})||!ready({x,y})||blocked(t.nav.map,t,{x,y},i,h))continue
    if(i!==6&&t.buildings.some(b=>distance(b,{x,y})<95))continue
    site??={x,y}
    if(!coverRoad||onRoad(t.nav.map,{x,y},110)){site={x,y};break}
   }
  }
  if(site)return this.command(h.id,{type:'build',i,...site})
  else {
   const active=t.buildings.filter(b=>b.k<7&&b.time).length
   const jobs=Math.max(1,Math.floor(t.buildings.filter(b=>b.k<7).length*.35))
   const canUpgrade=b=>!(b.k===6&&(prepare||t.mobs.some(m=>m.k===4)))&&b.level<limit(t,b.k)&&!b.time&&budget>=upgrade(b,t)&&
    (b.k>=7||active<jobs&&(!urgent||t.buildings.some(a=>a.k<7&&a!==b&&!a.time)))
   const mine=own.find(b=>b.k===7&&canUpgrade(b)&&this.wave+4<this.horizon)
   const b=mine??nearest(h,own,Infinity,b=>b.k!==7&&canUpgrade(b))
   if(b)this.command(h.id,{type:'upgrade',b:b.id})
  }
  if(profile.curse&&!(profile.expert&&this.wave>=75&&!t.highCD&&t.heroes.every(a=>a.bot))&&this.teams.length>1&&!h.sabotage&&spellSource(t)?.mana>=95&&!this.pause){
   const rival=this.teams.filter(a=>a!==t&&a.hp).sort((a,b)=>b.hp-a.hp)[0]
   if(rival&&!rival.ward&&!rival.protection){
    const i=Array.from({length:curses.length},(_,j)=>(h.slot+this.wave+j)%curses.length).find(k=>(k!==6||rival.buildings.some(b=>b.k===7&&!b.time))&&!rival[curses[k][3]]&&curses[k][1]<=spellSource(t).mana)
    if(i!==undefined)this.command(h.id,{type:'curse',team:rival.id,i})
   }
  }
  const valid=a=>canTarget(h,a)&&visible(t,a)
  // A packed junction can stall beyond the normal castle patrol.
  const relieve=t.mobs.length>=145
  // At severe congestion the front may be beyond the last bend. Send
  // reinforcements to a visible attacker, keeping one defender at the gate.
  const assistRadius=t.mobs.length>160&&h!==t.heroes.find(alive)?1200:650
  const watch=profile.expert?watchPost(t,h):h.home
  const m=(urgent&&nearest(t.nav.map.end,t.mobs,265,valid))||
   (profile.expert&&target&&valid(target)&&target)||nearest(h,t.mobs,Math.min(attackRange(h,t),castRange(h)),valid)||
   (profile.expert&&t.heroes.length>1&&nearest(watch,t.mobs,215,valid))||
   nearest(t.nav.map.end,t.mobs,this.wave===this.horizon&&!this.remaining?Infinity:profile.reach,valid)||
   (relieve&&nearest(t.nav.map.end,t.mobs,680,valid))||
   (t.heroes.length>1&&t.mobs.length>=90&&nearest(t.nav.map.end,t.mobs,assistRadius,a=>a.focus!=null&&valid(a)&&t.heroes.some(ally=>ally.id===a.focus&&alive(ally))))
  if(m){
   if(h.target!==m.id)this.command(h.id,{type:'attack',i:m.id})
  }else if(!near(h,watch,55)&&(!h.goal||!near(h.goal,watch,55)))this.command(h.id,{type:'move',...watch})
 }
 step(){
  if(this.winners)return
  this.tick++
  const active=this.teams.filter(t=>t.hp)
  for(const t of this.teams)if(!t.hp)t.numbers=[]
  for(const t of active){
   for(const h of t.heroes)if(h.combatTicks>0)h.combatTicks--
   t.nav.begin()
  }
  // One clock for all teams. Surviving units keep marching after the switch.
  if(this.pause)this.pause=decay(this.pause)
  if(!this.pause&&(!this.wave||this.tick===this.waveEnd)){
   if(this.c.waves===0||this.wave<this.c.waves||this.c.finale===2){
    this.wave++
    if(this.wave===this.nextFast){
     this.fastWave=this.wave
     // Roll once for every castle. Leave bonus hunts, Titans and shades distinct.
     const candidates=Array.from({length:7},(_,i)=>this.wave+8+i)
      .filter(w=>w%5&&!waveFor(w)[4]&&!invisibleWave(w)&&!airWave(w))
     this.nextFast=candidates[Math.floor(Math.random()*candidates.length)]
    }
    this.waveLoot=raidBoss(this.wave,this.c)?bossLoot(Math.random()):null
    const titan=titanFor(this.wave)
    this.waveArtifact=rollArtifact(this.wave)
    if(titan!=null){
     this.titanArtifact=rollArtifact(this.wave,true)
     for(const t of active)this.spawn(t,1,null,titan)
    }
    this.arrivals=spawnTimes(waveSize(this.wave,this.c.difficulty),Math.random,this.wave)
    this.count=this.remaining=this.arrivals.length
    this.next=this.tick
    this.waveEnd=this.tick+waveTicks
   }else if(this.c.finale===1&&!this.finalBoss){
    this.finalBoss=true
    this.waveArtifact=rollArtifact(this.wave)
    this.waveLoot=bossLoot(Math.random())
    for(const t of active)this.spawn(t,0)
   }
  }
  while(this.remaining&&this.tick>=this.next){
   for(const t of active)this.arrival(t,this.count-this.remaining)
   this.remaining--
   this.next=this.waveEnd-waveTicks+(this.arrivals[this.count-this.remaining]??waveTicks)
  }
  for(const t of active){
   this.drain(t)
   while(t.graves.length&&t.graves[0].expires<=this.tick)t.graves.shift()
   if(t.highCD)t.highCD=decay(t.highCD)
   if(t.spellCD)t.spellCD=decay(t.spellCD)
   if(t.championCD)t.championCD=decay(t.championCD)
   if(t.expansionCD)t.expansionCD=decay(t.expansionCD)
   if(t.expansion){
    if(!t.delay)t.expansion=decay(t.expansion)
    if(!t.expansion){
     t.castle++
     delete t.outpostBy
     this.fortify(t)
     if(stagesFor(t)[t.castle])t.expansionCD=paceFor(t).breakTime
     fx(t,'level',t.nav.map.end,115,'#ffcb51')
    }
   }else if(!t.expansionCD&&stagesFor(t)[t.castle]?.wave<=completedWaves(this)&&t.heroes.every(h=>h.bot)){
    const bot=t.heroes.find(h=>alive(h)&&t.stone>=stagesFor(t)[t.castle].cost)
    if(bot)this.command(bot.id,{type:'expand',i:t.castle+1})
   }
   if(t.repairCD)t.repairCD=decay(t.repairCD)
   if(t.boneRain){
    t.boneRain=decay(t.boneRain)
    if(t.boneRain%5===0){
     const paths=t.nav.map.paths
     for(let j=0;j<2;j++){
      const path=(this.wave+j+t.boneRain/5)%paths.length,line=paths[path],next=Math.max(1,line.length-2)
      const m=this.spawn(t,j,{...line[next-1],next,path,rain:true})
      fx(t,'boneRain',m,46,'#b5a2ff',null,m,{action:'summon'})
     }
    }
   }
   for(const key of ['rush','ban','night','ward','echo','delay','protection','warcry'])t[key]=decay(t[key])
   if(t.portal&&!(t.portal=decay(t.portal))){
    for(let j=0;j<3;j++){
     const path=(this.wave+j)%t.nav.map.paths.length,line=t.nav.map.paths[path],next=line.length-2
     this.spawn(t,j,{...line[next-1],next,path,portal:true})
    }
   }
   assignOrders(t)
   t.fog?.refresh(t)
   advanceMissiles(t)
   advanceSwings(t)
   fields(t)
   const existing=t.buildings.length
   for(const h of t.heroes){
    if(h.bot&&!t.swings.has(h)){
     const profile=botProfiles[h.botLevel??defaultBotLevel]
     if(this.tick%profile.interval===1)this.bot(t,h,profile)
    }
    this.hero(t,h)
   }
   pickups(t,this.tick,t.maxHp)
   for(let i=0;i<existing;i++)this.structure(t,t.buildings[i])
   if(t.goldCurse)t.goldCurse=decay(t.goldCurse)
   for(const p of t.pets){
    if(p.hp<=0)continue
    p.shot=decay(p.shot)
    // The druid's tree protects summoned units and garrisons as well as heroes.
    if(p.guard)p.guard=decay(p.guard)
    if(p.life!=null&&!(p.life=decay(p.life))){
     t.swings.delete(p)
     if(p.champion!=null)fx(t,'ring',p,64,'#70ddff')
     if(p.k===7)fx(t,'bones',p,1,null,null,p,{owner:p.owner})
     continue
    }
    const h=t.heroes.find(h=>h.id===p.owner)
    if(p.champion!=null){defendPost(t,p,h);continue}
    if(p.bastion){
     const base=t.buildings.find(o=>o.id===p.bastion)
     if(!base){p.hp=0;t.swings.delete(p);continue}
     const radius=range(base,t)
     const valid=m=>m.k!==4&&near(base,m,radius)&&visible(t,m)
     if(!near(p,base,radius))p.returning=true
     if(p.returning&&near(p,p.post,45))p.returning=false
     const m=!p.returning&&nearest(p,t.mobs,radius*2,valid)
     if(!m){
      t.swings.delete(p)
      if(!near(p,p.post,30))t.nav.walk(p,p.post,pace*225)
     }else if(!t.swings.has(p)){
      if(!inReach(t,p,m,petReach,true))t.nav.approach(p,m,pace*195,petReach)
      else if(!p.shot){
       p.shot=.9
       windup(t,p,2,m,petReach,'#ffdf69',()=>{if(valid(m))hurt(m,65,h,'garrison')})
      }
     }
     continue
    }
    if(p.royal){
     const target=nearest(t.nav.map.end,t.mobs,320,m=>visible(t,m)&&m.k!==4)
     if(!target)continue
     if(!inReach(t,p,target,petReach,true))t.nav.approach(p,target,pace*238,petReach)
     else if(!p.shot&&!t.swings.has(p)){
      p.shot=.8
      windup(t,p,2,target,petReach,'#ffdf69',()=>hurt(target,80+this.wave*15,h,'garrison'))
     }
     continue
    }
    // Keep the search anchored to the owner, not to the last chase target.
    // Rejoin the inner formation before acquiring another target.
    const anchor=p.post||h
    if(!near(anchor,p,185))p.returning=true
    if(p.returning&&!near(anchor,p,72)){
     t.swings.delete(p)
     t.nav.walk(p,anchor,pace*270)
     continue
    }
    p.returning=false
    if(t.swings.has(p))continue
    const valid=a=>(a.k!==4||p.archer)&&visible(t,a)&&near(anchor,a,185)
    const mark=p.k===7&&h.mark&&t.mobs.find(a=>a.id===h.mark&&valid(a))
    const m=mark||nearest(p,t.mobs,petReach,a=>valid(a)&&t.nav.strikeClear(p,a))||nearest(p,t.mobs,260,valid)
    const reach=p.archer?145:petReach
    if(!m){if(!near(anchor,p,60))t.nav.walk(p,anchor,pace*210)}
    else if(!inReach(t,p,m,reach,!p.archer))t.nav.approach(p,m,pace*(p.army?245:195),reach)
    else if(!p.shot){
     if(p.defender){m.taunt=p.id;m.lure=1;m.weaken=true}
     p.shot=h.beat?.6:.9
     const damage=p.k===7?(16+h.damage*.56+h.level*3)*(p.scale??1):18+h.damage*.3
     if(p.archer)launch(t,p,m,'arrow',{color:'#b7ff99'},()=>hurt(m,damage,h,'pet'))
     else windup(t,p,2,m,petReach,'#b7ff99',()=>hurt(m,damage,h,'pet'))
    }
   }
   for(const p of t.pets)if(p.k===7&&(p.life===0||p.hp<=0)){
    const owner=t.heroes.find(a=>a.id===p.owner)
    if(alive(owner)&&owner.k===2&&owner.skills[4]&&!owner.pact){
     owner.pact=.5;heal(owner,owner.max*(.05+.01*owner.skills[4]))
     fx(t,'ring',owner,36,'#db6eff')
    }
   }
   if(t.fires.length){
    // Overlapping flames from the same trail do not stack.
    if(this.tick%10===0)for(const a of [...t.heroes,...t.pets]){
     const fire=t.fires.find(f=>near(f,a,f.r))
     if(fire&&a.hp>0)this.strike(t,{},a,fire.damage)
    }
    t.fires=t.fires.filter(f=>(f.time=decay(f.time))>0)
   }
   for(const zone of t.zones){
    zone.time=decay(zone.time)
    const owner=t.heroes.find(a=>a.id===zone.owner)
    for(const m of t.mobs)if(near(zone,m,zone.r))hurt(m,zone.damage*dt,owner,'hero','Feuer')
   }
   if(t.zones.length)t.zones=t.zones.filter(z=>z.time>0)
   const pets=t.pets,mobs=t.mobs
   t.pets=pets.filter(p=>p.life!==0&&!(p.hp<=0))
   for(const m of t.mobs){
    m.lastStep=point(m)
    this.monster(t,m)
    if(m.hp<=0&&!m.escaped)this.reward(t,m)
   }
   t.mobs=mobs.filter(m=>m.hp>0)
   if(t.dark&&!t.mobs.some(m=>m.crown===3)){
    t.dark=false
   }
   for(const key of ['shield','goldRush','freeze','eclipse'])if(t[key])t[key]=decay(t[key])
   if(!this.c.fog&&!t.dark&&!t.eclipse)t.fog=null
   t.fog?.refresh(t)
   t.numbers=healthNumbers(t,mobs,pets)
   if(!t.hp){t.fall=this.tick;t.missiles.length=0;t.swings.clear()}
  }
  const live=active.filter(t=>t.hp)
  if(this.c.waves===0){
   if(!live.length)this.finish()
   return
  }
  if(!live.length||this.teams.length>1&&live.length===1)this.finish()
  else if(this.c.finale!==2&&(this.c.finale!==1||this.finalBoss)&&this.wave===this.c.waves&&this.tick>=(this.waveEnd??0)&&!this.remaining&&live.every(t=>!t.portalQueue.waiting.length&&!t.mobs.length&&!t.portal&&!t.boneRain&&!t.missiles.length))this.finish()
 }
 finish(early=false){
  if(this.report)return
  for(const t of this.teams){t.missiles.length=0;t.swings.clear()}
  this.report=makeReport(this,early)
  const leaders=standings(this.report).filter(r=>r.rank===1&&(r.alive||this.report.endless&&this.c.mode))
  this.winners=[...new Set(leaders.map(r=>r.team))]
 }
 snapshot(t,privateSignals=true){
  const round=Math.round,vision=t.fog?.snapshot(t)
  const mobs=t.mobs.filter(m=>visible(t,m)),seen=new Set(mobs.map(m=>m.id))
  const hidden=new Set(t.mobs.filter(m=>!seen.has(m.id)).map(m=>m.id))
  const within=p=>!t.fog||t.fog.sees(p)
  const disclosed=f=>!hidden.has(f.actor)&&!hidden.has(f.victim)&&within(f)&&(!f.to||within(f.to))
  const fx=t.fx.filter(disclosed)
  // Parallel indices survive fast-forward concatenation. Keep source slots
  // private to the team. Only the fact that it was a mob hit matters to viewers.
  const numberOwners=t.numbers?.some(row=>row[hitOwner]!=null)
   ?t.numbers.map(row=>row[hitOwner]==null?null:privateSignals?row[hitOwner]:-1):undefined
  const missiles=t.missiles.filter(s=>!hidden.has(s.target?.id)).map(flightView).filter(disclosed)
  const swings=swingViews(t,hidden).filter(s=>!hidden.has(s.actor)&&within(s.to))
  return {tempo:this.tempo??1,tick:this.tick,wave:this.wave,nextFast:this.nextFast,fastWave:this.fastWave,finalBoss:!!this.finalBoss,pause:this.pause,pausedBy:this.pausedBy,waveLeft:Math.max(0,Math.ceil(((this.waveEnd??0)-this.tick)/10)),remaining:this.remaining+t.portalQueue.waiting.length,winners:this.winners,
   scores:this.teams.map(a=>({id:a.id,hp:a.hp,fallen:a.fallen,eclipse:a.eclipse,maxHp:a.maxHp,fall:a.fall||0,kills:a.kills,breaches:a.breaches,rush:a.rush,ban:a.ban,night:a.night,portal:a.portal,ward:a.ward,goldCurse:a.goldCurse,boneRain:a.boneRain,echo:a.echo,delay:a.delay,protection:a.protection,players:a.heroes.map(h=>[h.name,h.level,h.deaths,h.slot,h.record.kills])})),
   team:{...t,numberOwners,hasWaveTargets:t.mobs.some(a=>!a.summoned&&!a.stasis&&a.hp>0),fields:t.fields.filter(within).map(({hit,saved,...f})=>f),fires:t.fires.filter(within),bosses:t.mobs.filter(m=>m.boss&&m.hp>0&&(!m.invisible||seen.has(m.id))).map(({id,skin,k,hp,max,trait,crown,titan,phase,role,raid,call,meals})=>({id,skin,k,hp:round(hp),max,trait,crown,titan,phase,role,raid,call,meals,boss:true})),drops:t.drops.filter(within),signals:privateSignals?t.calls.snapshot(t.signals,this.tick):[],vision,horde:t.mobs.length,fx,swings,missiles,heroes:t.heroes.map(h=>({...h,record:undefined,x:round(h.x),y:round(h.y),hp:round(h.hp),mp:round(h.mp)})),
    mobs:mobs.map(m=>({id:m.id,k:m.k,raid:m.raid,call:m.raid!=null?m.call:undefined,fury:m.fury||undefined,flock:m.flock,skin:m.skin,role:m.role,brood:m.brood,hunt:m.hunt,dmg:round(attackPower(m)),order:order(m),raised:m.raised||undefined,
     rite:m.rite&&within(m.rite.fallen)?{...point(m.rite.fallen),time:m.rite.time}:undefined,spent:m.role==='raiser'&&!!m.calls||undefined,path:m.path,aim:m.aim,incantation:m.incantation,silence:m.muted||m.silence,x:round(m.x),y:round(m.y),hp:round(m.hp),max:m.max,boss:m.boss,crown:m.crown,titan:m.titan,phase:m.phase,meals:m.meals,elite:m.elite,trait:m.trait,
     arrival:m.arrived===this.tick?(m.summoned?'rift':'gate'):undefined,
     resist:m.resist,fast:m.fast,invisible:m.invisible,hidden:false,root:!!m.root,frost:!!m.frost,slow:!!m.slow,stun:!!(t.freeze||m.stasis||m.stun),poison:!!m.poison})),
    pets:t.pets.map(p=>({id:p.id,k:p.k,life:p.life,archer:p.archer,defender:p.defender,champion:p.champion,bastion:p.bastion,royal:p.royal,hp:p.hp==null?undefined:Math.ceil(p.hp),max:p.max,owner:p.owner,x:round(p.x),y:round(p.y)}))}}
 }
}
