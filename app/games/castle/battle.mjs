import {combatSkin,reinforcements} from '../../public/castle/reinforcements.js'
import {quarry,quarrySeconds,buildingCurrency,buildingFunds,repairCost,repairCooldown,repairAmount,expansionCooldown,spellCooldown,curseCooldown,counterCooldown} from '../../public/castle/rules.js'
import {pickupRadius,spellStrength,spellDamage,upgradeSeconds,canShop,heroAttack,attackInterval,attackRange,recovery,defense,healthRegen,manaRegen} from '../../public/castle/rules.js'
import {Vision} from './vision.mjs'
import {fireRadius,fireDelay,CELL,courtyardRadius,courtyardOnly,repairKit,serviceStatus} from '../../public/castle/rules.js'
import {torsoHeight,shotRange,enemyRange,petReach} from '../../public/castle/units.js'
import {spriteRow,windupTicks} from '../../public/castle/melee.js'
import {projectiles,heroMissiles,towerMissiles,skillMissiles} from '../../public/castle/projectiles.js'
import {Navigation} from './navigation.mjs'
import {meleeHero,canTarget,heroes,aimed,radius,mana,buildings,tech,limit,upgradeLock,unlocked,upgrade,range,goods,curses,mapFor,distance,inside,blocked,nextXP,effects,factions,waveTicks,waveSize,aura,mineIncome,towerDamage,supportPower,defaultBotLevel,onRoad} from '../../public/castle/rules.js'

import {makeReport,record,standings} from '../../public/castle/results.js'
import {buildSite,workPoint,occupiedSite,waveFor,bossPath,breachCost,layoutId,equipment,equipped,inventoryItem,relicStart,relics,counters,castRange} from '../../public/castle/rules.js'

import {groupTicks,finalWave,raidBoss,maxLevel,activeSkills,talentLock,respawnTime,spellCapacity,spellSource,skillOrder,skillLevels,castleStages,completedWaves,buildingLock,researchLock,researchSeconds} from '../../public/castle/rules.js'
import {capacity,freeSlot,available,bosses} from '../../public/castle/advancement.js'
const dt=.1
// All castles receive the same ten batches, including any extra units.
export function spawnTimes(base,random=Math.random){
 const count=base+1+Math.floor(random()*Math.floor(base*.2))
 const groups=waveTicks/groupTicks
 return Array.from({length:count},(_,i)=>Math.floor(i*groups/count)*groupTicks)
}
const pace=.8
// Solo endurance per class in roster order. Group healing and haste have fewer
// targets in solo, particularly once siege damage ramps up after wave 16.
const soloPressure=[.74,.93,.91,.84,.93,.75,.93,.83,.97]
const botProfiles=[
 {interval:22,plan:[0,1],max:5,reach:320,spells:[0],retreat:.15},
 {interval:10,plan:[0,1,2,6,0,1],max:10,reach:490,spells:[2,5,0,1],retreat:.23,guardRadius:185,curse:true},
 {interval:4,plan:[0,1,2,6,3,1,5,0],max:12,reach:520,retreat:.2,guardRadius:265,curse:true,expert:true}
]
// Each plan spends the same three points per level. Alternate between
// offense and survivability, without dropping queued points after a big kill.
function botAttribute(h,profile){
 if(!profile.expert)return (h.level+h.points)%3
 const plan=meleeHero(h)?[0,1,0,2,1,0]:[2,0,2,1,2,0]
 return plan[h.attr.reduce((sum,n)=>sum+n,0)%plan.length]
}
// Strong bots save support spells for an actual need. Interrupt casters
// before spending mana on another hit, and respect melee/area reach.
function tacticalSpell(t,h,m){
 const k=h.k
 const interrupt=k===6&&['summoner','mage','healer'].includes(m.role)&&!m.silence
 const order=interrupt?[1,2,0,5]:k===1&&m.resist==='Feuer'?[5,1,0]:[2,0,1,5]
 for(const i of order){
  if(spellError(h,i))continue
  const r=radius(k,i)
  if(!near(h,m,aimed(k,i)?castRange(h):r||310))continue
  const friend=condition=>t.heroes.some(a=>alive(a)&&near(h,a,r)&&condition(a))
  if(k===5&&i===0&&!friend(a=>a.hp<a.max*.8))continue
  if(k===5&&i===5&&!friend(a=>a.mp<a.cap*.65))continue
  if(k===7&&i===1&&!friend(a=>a.hp<a.max*.8||a.mp<a.cap*.65))continue
  if(k===7&&i===2&&h.beat)continue
  if(k===0&&i===5&&!friend(a=>!a.guard&&a.hp<a.max*.6))continue
  if(k===8&&i===1&&!t.buildings.some(b=>b.k<7&&!b.time&&!b.boost&&near(h,b,r)))continue
  if(i===2&&!m.boss&&t.mobs.filter(a=>visible(t,a)&&near(aimed(k,i)?m:h,a,r||310)).length<3)continue
  if(i===2&&m.boss&&m.ward&&aimed(k,i))continue
  return i
 }
}
const decay=v=>Math.max(0,Math.round((v-dt)*100)/100)
const index=(i,n)=>Number.isInteger(i)&&i>=0&&i<n
const alive=h=>!h.dead
const near=(a,b,r)=>distance(a,b)<=r
const point=({x,y})=>({x,y})
function heal(h,n,source){
 const restored=Math.min(h.max-h.hp,n)
 if(source&&source!==h)source.record.healing+=restored
 h.hp+=restored
}
const restore=(h,n)=>h.mp=Math.min(h.cap,h.mp+n)
const bonus=(h,i)=>h.skills[i]
function nearest(a,list,max,check=()=>true){
 let found
 for(const b of list){
  const d=distance(a,b)
  if(d<=max&&check(b)){found=b;max=d}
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
function interrupt(t,h,order){
 t.swings.delete(h)
 t.nav.routes.delete(h)
 if(h.constructing){
  const i=t.buildings.findIndex(b=>b.id===h.constructing&&b.time&&b.level===1)
  if(i>=0)refund(t,h,t.buildings.splice(i,1)[0])
  t.nav.refresh()
  h.constructing=null
 }
 for(const plan of h.buildQueue)refund(t,h,plan)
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
 h.max=hp+vital*30+(h.k===5?50*bonus(h,4):0)+(has(3)?180:0)+(has(4)?60:0)
 h.max=Math.round(h.max*(1+(h.level>=50?.1:0)+(h.paths[2]===1?.15:0)))
 h.cap=110+mind*12+(has(5)?60:0)
 h.damage=dmg+power*4+(has(0)?24:0)+(has(2)?10:0)
 h.spell=(1+.06*mind+(h.k===1?.13*bonus(h,4):0)+(has(1)?.35:0))*(h.bag.includes(relicStart)?1.2:1)
 h.damage=Math.round((h.damage+20*h.prizes[0])*(1+(h.paths[2]===1?.1:0)+(h.level===100?.1:0)))
 h.spell=(h.spell+.15*h.prizes[1]+(h.paths[2]===2?.2:0))*(h.level===100?1.1:1)
 h.range=r+(h.k===4?shotRange(30)*bonus(h,3):h.k===6?shotRange(25)*bonus(h,4):0)+(has(2)&&!meleeHero(h)?shotRange(65):0)
 if(h.hp!==undefined){h.hp=Math.min(h.hp,h.max);h.mp=Math.min(h.mp,h.cap)}
}
function stand(h,p){
 Object.assign(h,point(p),{dead:0,hp:h.max,mp:h.cap,guard:3,goal:null,target:null,channel:null,hold:false})
}
function makeHero(s,t,end,i){
 const h={...s,level:1,paths:[],prizes:[0,0,0],chests:[],attr:[0,0,0],skills:skillLevels.map(()=>0),talents:0,points:0,xp:0,gold:460,bag:Array(6).fill(null),
  cd:skillLevels.map(()=>0),shot:0,shots:0,record:record(),deaths:0,power:0,haste:0,armor:0,sabotage:0,counter:0,
  beat:0,orders:[],site:null,constructing:null,
  get buildQueue(){const sites=this.orders.filter(o=>o.site).map(o=>o.site);if(this.site)sites.unshift(this.site);return sites},
  get waypoints(){return this.orders.filter(o=>o.goal)}}
 stats(h,t)
 const angle=2.3+i*2.4
 h.home={x:end.x+Math.cos(angle)*158,y:end.y+Math.sin(angle)*150}
 h.home=t.nav.place(h,h.home)
 stand(h,h.home)
 return h
}
function visible(t,m){
 return m.hp>0&&(!t.fog||t.fog.sees(m))
}
// A direct order keeps its target. Automatic attacks prefer a reachable
// front rank before pursuing anything behind it.
function inReach(t,a,m,reach,melee){
 return near(a,m,reach)&&(!melee||t.nav.strikeClear(a,m))
}
function fx(t,type,p,r,color,to,actor=type==='shot'?p:null,event){
 if(t.fx.length<100)t.fx.push({type,...point(p),r,color,to:to&&point(to),actor:actor?.id,...event,victim:type==='blood'?p.id:undefined})
}
// A wind-up is a cancellable action of a living attacker, unlike a missile.
// Only the phase and the facing point cross the network.
function windup(t,a,kind,target,range,color,apply,{skill,wall=false,pending=false}={}){
 const ticks=windupTicks(spriteRow(a,kind),a.beat)
 t.swings.set(a,{target,range,color,apply,skill,wall,kind,ticks,age:pending?-1:0})
}
function swingViews(t){
 return Array.from(t.swings,([a,s])=>({actor:a.id,to:point(s.target),age:Math.max(0,s.age),ticks:s.ticks}))
}
export function advanceSwings(t){
 for(const [a,s] of t.swings){
  const {target,range,color,apply,skill,wall,kind}=s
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
  fx(t,'contact',a,4,color,target,a,{action:wall?'siege':undefined,height:wall?6:torsoHeight(target)})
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
 const view={...point(from),to:point(to),projectile,windup,age:options.pending?-1:0,
  steps:Math.max(1,Math.ceil(distance(from,to)/projectiles[projectile].speed)),
  height:tower?40:torsoHeight(from),endHeight:ground?6:torsoHeight(to)}
 const target=ground?null:to
 t.missiles.push({view,target,deaths:target?.deaths,apply,color,r})
 fx(t,'shot',from,5,color,to,chain?null:from,{projectile,windup,skill,action})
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
  if(target&&valid)view.to=point(target)
  if(++view.age<view.windup+view.steps){t.missiles.push(shot);continue}
  fx(t,'impact',view.to,r,color,null,null,{projectile:view.projectile,height:view.endHeight})
  if(valid)apply(view.to)
 }
}
function revive(t,h){
 stand(h,t.nav.place(h,h))
 fx(t,'ring',h,85,'#91ff97',null,null,{action:'revive'})
}
function companions(t,h,n,duration,sprite){
 const room=10-t.pets.filter(p=>!p.royal&&p.owner===h.id).length
 if(!sprite&&room<n)return false
 for(let j=0;j<Math.min(n,room);j++){
  const hp=sprite===0?180:((sprite===7?105:185)+h.level*(sprite===7?8:12))*(sprite===7&&h.paths[0]===1?2:1)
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
  interrupt(t,h,t.nav.place(h,h.home))
 }
 if(k===7)revive(t,h)
 if(k===8&&!companions(t,h,2,null,0))return 'Zwei freie Begleiterplätze benötigt'
 h.bag[i]=null
 fx(t,'ring',h,66,'#ffec99',null,null,{action:'item'})
}
// Credit actual damage once, including lethal poison ticks and reflected hits.
function hurt(m,value,h,source='hero',element){
 if(m.hp<=0)return
 const amount=Math.min(m.hp,value*(element&&m.resist===element?.35:1)*(m.trait==='Panzer'&&element!=='arcane'?.75:1))
 m.hp-=amount
 const r=h.record
 r.damage+=amount
 if(m.hp>0)return amount
 r.kills++
 if(m.boss)r.bosses++
 if(m.elite)r.elite++
 if(source==='tower')r.towerKills++
 if(source==='pet')r.petKills++
 return amount
}
const physicalSkill=(k,i)=>k===0&&i<2||k===3&&i===0
function spellError(h,i){
 if(!h.skills[i])return 'Erst ab Heldenstufe '+skillLevels[i]
 if(h.cd[i])return 'Noch nicht bereit'
 if(h.mp<mana[i])return 'Zu wenig Mana'
}
function cast(t,h,i,p,map,pending=false){
 if(!activeSkills.includes(i))return
 const error=spellError(h,i)
 if(error)return error
 const k=h.k,L=h.skills[i],target=aimed(k,i)?p:h,r=radius(k,i)
 if(!inside(target,map)||!near(h,target,castRange(h)))return 'Ziel außerhalb der Reichweite'
 if(t.swings.get(h)?.skill!=null)return 'Schlag läuft noch'
 if(physicalSkill(k,i)&&h.constructing)return 'Bau läuft noch'
 t.swings.delete(h)
 h.channel=null;h.mp-=mana[i];h.cd[i]=recovery(h,i)
 h.record.casts++
 const strength=spellStrength(h,L)
 const color=['#ffe580',i===1?'#7eeaff':'#ff793d','#d879ff','#ffc199','#acff5c','#52ffaf','#65ceff','#ffe291','#ff9b53'][k]
 const projectile=skillMissiles[k]?.[i],specialty=bonus(h,3)
 if(k===1&&!i&&h.paths[0]===1){
  for(const dx of [-38,0,38])launch(t,h,{x:target.x+dx,y:target.y},'fire',{ground:true,color,skill:i,r,pending},at=>resolveCast(t,h,i,at,r,L,strength*.45,specialty))
  return
 }
 const resolve=at=>resolveCast(t,h,i,at,r,L,strength,specialty)
 if(physicalSkill(k,i))return windup(t,h,0,h,r,color,resolve,{skill:i,pending})
 if(projectile)return launch(t,h,target,projectile,{ground:true,color,skill:i,r,pending},resolve)
 fx(t,'ring',target,r||86,color,null,h,{skill:i})
 resolve(target)
}
function resolveCast(t,h,i,target,r,L,strength,specialty){
 const k=h.k,q=i===0?h.paths[0]:null,legend=i===2&&h.level>=75
 // Resolve the whole sweep against one formation, before removing casualties.
 const physical=physicalSkill(k,i)
 const nearby=t.mobs.filter(m=>m.hp>0&&near(target,m,r))
 // Taunt can draw attention through cover, but cannot deal a free hit.
 if(k===3&&i===0)for(const m of nearby){m.taunt=h.id;m.lure=3+L;m.weaken=q===1}
 const group=physical?nearby.filter(m=>t.nav.strikeClear(h,m)):nearby
 // Large ranged blasts spread their energy across dense packs. Healing is unaffected.
 // Repeated offensive spells on a boss within the same two seconds lose impact.
 const ward=m=>{
  if(!m.boss)return 1
  const held=m.ward>0
  m.ward=2
  return held?.55:1
 }
 const blast=strength/(1+Math.min(.65,Math.max(0,group.length-5)*(aimed(k,i)?.095:0)))
 if(i===5){
  const friends=t.heroes.filter(a=>alive(a)&&near(h,a,r))
  if(k===0){for(const a of friends)a.guard=Math.max(a.guard,1+L*.1);return}
  if(k===3){h.power=6;heal(h,95*strength);return}
  if(k===5){for(const a of friends)restore(a,30+L*5);return}
  const before=h.record.kills
  for(const m of group){
   if(k===2||k===8)m.slow=Math.max(m.slow,5)
   if(k===4||k===7)m.stun=Math.max(m.stun,(1.5+L*.1)*(m.boss?.35:1))
   if(k===6)m.aim=null
   if(k!==7)hurt(m,spellDamage(k,i)*blast*ward(m),h,'hero',k===2?'Eis':k===1?'arcane':'')
  }
  h.record.burst=Math.max(h.record.burst,h.record.kills-before)
  return
 }
 if(k===0&&q===0)h.armor=Math.max(3,h.armor)
 if(k===0&&q===1)heal(h,h.max*.04*Math.min(group.length,5))
 if(k===7&&q===1&&group.length)restore(h,20)
 if(k===1&&(q===0||legend)||k===8&&q===1)t.zones.push({...point(target),owner:h.id,time:4,r,damage:spellDamage(k,i)*blast*.13})
 if(legend){
  if(k===0)for(const a of t.heroes.filter(alive))a.guard=Math.max(3,a.guard)
  if(k===3)heal(h,h.max*.4)
  if(k===5)for(const a of t.heroes.filter(alive))restore(a,a.cap)
  if(k===7)for(const a of t.heroes.filter(alive))heal(a,a.max*.3,h)
  if(k===8)for(const b of t.buildings)if(b.k<7)b.boost=Math.max(8,b.boost||0)
 }
 const element=k===1?(i===1?'Eis':'Feuer'):''
 if(k===7&&i){
  for(const a of t.heroes.filter(alive)){
   if(i===2){a.beat=Math.max(a.beat,12+L);continue}
   if(!near(h,a,r))continue
   heal(a,(55+15*bonus(h,4))*strength,h)
   restore(a,12+4*bonus(h,4))
  }
  return
 }
 if(k===8&&i===1){
  for(const b of t.buildings)if(b.k<7&&near(h,b,r))b.boost=Math.max(b.boost||0,4+L)
  return
 }
 if(k===2&&i!==1)return companions(t,h,i?(legend?7:5):q===0?4:2,(i?31:15)+L*4,7)
 if(k===5&&i!==1){
  for(const a of t.heroes.filter(alive))if(i||near(h,a,r)){
   heal(a,(i?500:q===0?154:110)*strength,h)
   if(q===1)restore(a,28)
   if(q===2)a.armor=Math.max(a.armor,3)
  }
  if(i)companions(t,h,3,32+L*3,5)
  return
 }
 if(k===0&&i===2)heal(h,280*strength)
 if(k===3&&i===0){h.armor=4+L;h.rage=0}
 if(k===3&&i===2)h.guard=9+L
 const before=h.record.kills
 for(const m of group){
  if(k===1&&q===2&&!m.boss)t.nav.walk(m,target,Math.min(420,distance(m,target)*10))
  if(k===0&&q===2||k===6&&q===0)m.stun=Math.max(m.stun,(k===0?.8:1)*(m.boss?.35:1))
  if(k===4&&q===0||k===8&&q===0)m.slow=Math.max(m.slow,k===8?5:4)
  if(k===4&&(q===2||legend)){
   m.poison=legend?6:3;m.venom=spellDamage(k,i)*blast*.1;m.poisoner=h.id;m.poisonSource='hero'
  }
  if(k===6&&(legend||q===1)||k===7&&q===0){m.silence=legend?6:3;m.aim=null}
  if(i===1&&[0,1,3,5].includes(k)&&m.resist!=='Eis')m.stun=(1.85+L*.1)*(m.boss?.35:1)
  if(k===4&&i===1){m.poison=5;m.venom=18*blast;m.slow=5;m.poisoner=h.id;m.poisonSource='hero'}
  if(k===2)heal(h,20*strength)
  if(k===6&&i===1){m.silence=3+L;m.aim=null}
  if(k===6&&i===2)m.stun=(3+.25*L)*(m.boss?.35:1)
  if(k===7)m.slow=2+L
  const factor=k===6&&['healer','mage','summoner'].includes(m.role)?1+.25*specialty:k===8&&m.trait==='Panzer'?1.65:1
  const mod=k===4&&q===1&&m.hp<m.max*.4?1.5:k===6&&q===2?1.35:(k===7||k===8)&&q===2?1.4:1
  hurt(m,spellDamage(k,i)*blast*factor*mod*ward(m),h,'hero',element)
 }
 h.record.burst=Math.max(h.record.burst,h.record.kills-before)
}
// The same boss in parallel arenas carries the same bonus item.
// One drop at most, independent of the guaranteed team crystal.
export function bossLoot(roll){
 if(roll<.01)return 7
 if(roll<.06)return 6
 if(roll<.2)return roll<.13?4:5
 if(roll>=.5&&roll<.62)return repairKit
 return roll<.5?Math.min(3,Math.floor((roll-.2)/.075)):null
}
function pickups(t,tick,base){
 if(!t.drops.length)return
 t.drops=t.drops.filter(drop=>{
  if(tick>=drop.until)return false
  if(tick<drop.ready)return true
  const repair=drop.item===repairKit
  if(repair&&(!t.hp||t.hp>=base))return true
  const hero=nearest(drop,t.heroes,pickupRadius,a=>alive(a)&&a.hp>0&&(repair||drop.gold||freeSlot(a)>=0)&&t.nav.clear(a,drop))
  if(!hero)return true
  if(drop.gold){
   hero.gold+=drop.gold;hero.record.goldEarned+=drop.gold
   fx(t,'pickup',hero,24,'#ffde79',null,hero,{gold:drop.gold,action:'item'})
   return false
  }
  if(repair){
   const amount=Math.min(base-t.hp,Math.ceil(base*.1))
   t.hp+=amount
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
  this.teams=[];this.tick=0;this.wave=0;this.pause=config.wait;this.remaining=0;this.winners=null
  for(const s of seats){
   const id=config.mode===0?1:config.mode===1?s.slot+1:s.team
   let t=this.teams.find(a=>a.id===id)
   if(!t){
    t={id,stone:0,stoneProgress:0,repairCD:0,boneRain:0,goldCurse:0,huntKills:{},zones:[],rescue:null,shield:0,warcry:0,echo:0,delay:0,protection:0,competitive:!!config.mode,hp:config.base,castle:0,expansion:0,expansionCD:0,spellCD:0,
     heroes:[],mobs:[],buildings:[],pets:[],drops:[],fx:[],serial:0,crystals:0,tech:tech.map(()=>false),rush:0,ban:0,night:0,portal:0,ward:0,kills:0,breaches:0}
    const field=arena(layout,config.land)
    t.side=0
    Object.defineProperty(t,'fog',{value:config.fog?new Vision(field):null,writable:true})
    Object.defineProperty(t,'signals',{value:new Map()})
    Object.defineProperty(t,'nav',{value:new Navigation(field,t)})
    Object.defineProperty(t,'swings',{value:new Map()})
    Object.defineProperty(t,'missiles',{value:[]})
    this.teams.push(t)
   }
   t.heroes.push(makeHero(s,t,t.nav.map.end,t.heroes.length))
  }
  for(const t of this.teams)t.fog?.refresh(t)
 }
 team(id){return this.teams.find(t=>t.heroes.some(h=>h.id===id))}
 command(id,m){
  const t=this.team(id),h=t?.heroes.find(a=>a.id===id)
  if(!h||!t.hp||this.winners)return
  const {type,i}=m
  if(type==='ping'){
   if(!inside(m,t.nav.map)||this.tick-(t.signals.get(id)?.tick??-Infinity)<5)return
   t.signals.delete(id)
   if(t.signals.size>=8)t.signals.delete(t.signals.keys().next().value)
   t.signals.set(id,{...point(m),slot:h.slot,tick:this.tick})
   return
  }
  if(type==='rescue'&&index(i,4)){
   if(t.rescue!=null||t.hp>this.c.base*.2)return 'Letzte Verteidigung nicht verfügbar'
   t.rescue=i
   const p=t.nav.map.end
   if(i===0)for(let j=0;j<4;j++){
    const hp=400+this.wave*60
    t.pets.push({owner:h.id,id:++t.serial,k:0,royal:true,...t.nav.place({k:0},{x:p.x+(j-1.5)*55,y:p.y+105}),hp,max:hp,life:30,shot:0})
   }
   if(i===1)t.shield=15
   if(i===2)t.warcry=15
   if(i===3)for(const m of t.mobs)if(near(m,p,340))hurt(m,m.max*(m.boss?.28:1),h,'hero','arcane')
   fx(t,'ring',p,i===3?340:152,i===3?'#ffc573':'#80cfff',null,h,{action:i===3?'blast':'revive'})
   return
  }
  if(type==='item')return useItem(t,h,i)
  if(type==='swap'&&index(i,capacity(h))&&index(m.to,capacity(h))){
   const old=h.bag[i]
   h.bag[i]=h.bag[m.to];h.bag[m.to]=old
   return
  }
  if(h.dead||h.hp<=0)return 'Du bist gefallen'
  if(type==='prize'&&index(i,3)){
   if(!h.chests.length||h.chests[0]!==m.b)return 'Truhe bereits geöffnet'
   h.chests.shift();h.prizes[i]++
   if(i===2){h.gold+=250;h.record.goldEarned+=250}
   stats(h,t);fx(t,'level',h,55,'#ffdd72');return
  }
  if(type==='path'&&index(i,3)){
   const stage=available(h)
   if(stage<0||m.b!==stage)return 'Auswahl nicht verfügbar'
   h.paths[stage]=i
   if(stage===1)h.attr[i]+=4
   stats(h,t);fx(t,'level',h,55,'#ffdd72');return
  }
  if(type==='attr'&&index(i,3)&&h.points){
   const n=m.bulk?Math.min(10,h.points):1
   h.attr[i]+=n;h.points-=n;stats(h,t);return
  }
  if(type==='talent'&&skillOrder.includes(i)){
   const lock=talentLock(h,i)
   if(lock||!h.talents)return lock||'Keine Fähigkeitspunkte'
   h.skills[i]++;h.talents--;stats(h,t);return
  }
  if(type==='repair'){
   if(t.castle<3||t.repairCD||!repairAmount(t,this.c))return 'Reparatur nicht verfügbar'
   if(t.stone<repairCost)return 'Zu wenig Stein'
   t.stone-=repairCost;t.repairCD=repairCooldown
   t.hp+=repairAmount(t,this.c)
   fx(t,'ring',t.nav.map.end,120,'#98f8b4',null,h,{action:'revive'})
   return
  }
  if(type==='expand'){
   const next=castleStages[t.castle]
   if(!next||t.expansion||i!==t.castle+1)return 'Ausbau nicht verfügbar'
   if(t.expansionCD)return 'Nächster Ausbau in '+Math.ceil(t.expansionCD)+' s'
   if(completedWaves(this)<next.wave)return 'Erst nach Welle '+next.wave
   if(t.stone<next.cost)return 'Zu wenig Stein · '+next.cost+' Stein benötigt'
   t.stone-=next.cost
   t.expansion=next.seconds*100/this.c.speed
   return
  }
  if(type==='follow'){
   if(i===id||!t.heroes.some(a=>a.id===i&&alive(a)))return 'Wähle einen lebenden Verbündeten'
   return issue(t,h,t.nav.map,{follow:i},m.append)
  }
  if((type==='move'||type==='patrol')&&inside(m,t.nav.map)){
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
   // An aimed spell may require a walk. Only the cast itself spends mana and starts recovery.
   if(activeSkills.includes(i)&&aimed(h.k,i)&&inside(m,t.nav.map)){
    const error=spellError(h,i)
    if(error)return error
    if(m.append||!near(h,m,castRange(h)))return issue(t,h,t.nav.map,{castOrder:i,goal:point(m)},m.append)
    if(h.castOrder!=null)interrupt(t,h)
   }
   return cast(t,h,i,m,t.nav.map,true)
  }
  if(type==='build'&&index(i,buildings.length)){
   if(!unlocked(t,i))return 'Benötigt '+buildingLock(t,i)
   const error=blocked(t.nav.map,t,m,i,h)
   if(error)return error
   const price=buildings[i][1]
   if(buildingFunds(t,h,i)<price)return 'Zu wenig '+buildingCurrency(i)
   const site={...buildSite(m),k:i,paid:price}
   const failure=issue(t,h,t.nav.map,{site},m.append||h.site||h.constructing)
   if(failure)return failure
   payBuilding(t,h,i,price)
   return
  }
  const magic=type==='counter'||type==='curse'
  const source=magic&&spellSource(t)
  if(magic&&!source)return 'Zuerst einen Spellbringer bauen'
  if(magic&&t.spellCD)return 'Spellbringer bereit in '+Math.ceil(t.spellCD)+' s'
  if(type==='counter'&&index(i,counters.length)&&this.teams.length>1){
   if(h.counter||this.pause)return 'Nur im Gefecht und alle 25 s'
   if(i===0&&!curses.some(c=>t[c[3]]))return 'Kein Fluch aktiv'
   if(i===1&&t.ward)return 'Runenschutz bereits aktiv'
   if(source.mana<counters[i][1])return 'Zu wenig Spellbringer-Mana'
   source.mana-=counters[i][1];h.counter=counterCooldown;t.spellCD=spellCooldown;h.record.counters++
   if(i===1)t.ward=12
   else for(const c of curses)t[c[3]]=0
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
  if(!b||b.time||(b.study&&type!=='research'))return
  if(['buy','equip','trade'].includes(type)){
   if(!canShop(h,b))return 'Dein Held muss beim Händler stehen'
   if(type==='trade'&&index(i,capacity(h))&&h.bag[i]!=null){
    const k=h.bag[i]
    h.gold+=Math.floor(inventoryItem(k)[1]/2)
    h.bag[i]=null
    stats(h,t)
    return
   }
   const gear=type==='equip',catalog=gear?equipment:goods
   if(!index(i,catalog.length))return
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
  if(type==='research'&&index(i,tech.length)&&b.k===(i<6?13:14)){
   const lock=researchLock(t,h,i,b)
   if(lock)return lock
   const price=tech[i][1]
   const order={i,time:researchSeconds(i)*100/this.c.speed,owner:id}
   if(b.study)(b.queue??=[]).push(order)
   else b.study=order
   h.gold-=price
   return
  }
  if(b.owner!==id&&!(b.k===quarry&&type==='upgrade'))return
  if(type==='sell'){
   refund(t,h,b,.5)
   t.buildings.splice(t.buildings.indexOf(b),1)
   t.nav.refresh()
  }
  if(type==='upgrade'&&(b.k<13||b.k===quarry)){
   const lock=upgradeLock(t,b)
   if(lock)return lock
   const price=upgrade(b)
   if(buildingFunds(t,h,b.k)<price)return 'Zu wenig '+buildingCurrency(b.k)
   payBuilding(t,h,b.k,price);b.paid+=price;b.upgrader=id;b.level++;b.time=upgradeSeconds*100/this.c.speed
  }
 }
 spawn(t,j,source=null){
  const {map}=t.nav,c=this.c,w=Math.max(1,this.wave)
  const boss=!source&&j===0&&(this.finalBoss||raidBoss(w,c))
  const path=source?.path??(j+bossPath(w,c,map.paths.length))%map.paths.length
  const [,,type,model,hunt]=this.finalBoss?finalWave:waveFor(w)
  const role=source?'grunt':type,skin=source?1:model
  const base=combatSkin(skin),k=factions.findIndex(group=>group.includes(base))
  const weight=role==='tank'?1.16:role==='healer'||role==='mage'?.8:[7,21].includes(base)?1.2:[6,12,14,20].includes(base)?.78:1
  const elite=source?.portal||(!source&&!hunt&&!boss&&w%10===9)
  const trait=boss?['Panzer','Regeneration','Eile'][Math.floor(w/c.boss)%3]:role==='tank'?'Panzer':elite?['Eile','Panzer','Regeneration'][w%3]:''
  // Use the starting roster, never the number of survivors, to price a wave.
  const perAlly=map.perAlly
  const allies=t.heroes.length-1
  const overtime=c.waves===0?Math.max(0,w-30):c.finale===2?Math.max(0,w-c.waves):0
  const pressure=Math.min(24,Math.max(0,w-6))
  // Lone melee heroes rely on their first towers against early flying groups.
  const solo=t.heroes[0].k,late=Math.min(1,Math.max(0,w-16)/14)
  const support=allies===0?soloPressure[solo]-late*(solo===5?.25:solo===7?.23:0)
   :1+.022*Math.min(allies,6)+Math.min(.4,Math.max(0,allies-1)*.075)*late
  // Melee-only parties rely on towers against flyers, even during overlapping waves.
  const airFactor=role==='air'&&t.heroes.every(meleeHero)?.76:1
  const scale=support*airFactor*[.48,.75,1,1.3,1.65][c.difficulty]*(.81+perAlly*allies/(1+.15*allies))*1.16**Math.min(50,overtime)
  // The two lanes merge at the ford. Account for overlapping area spells.
  const overlap=1+Math.min(18,Math.max(0,w-12))*.05*Math.min(1,allies*.31)
  const siege=1+Math.max(0,w-16)/14*(.36+Math.min(.85,allies*.15))
  const extraRanks=Math.max(0,allies-6)*.055
  const formation=1+(Math.max(0,allies-4)*.085+extraRanks)*pressure/24
  // Ramp up only after the economy is established. Larger groups can rotate
  // their ultimates across an entire boss phase.
  const rotation=1+Math.min(1,Math.max(0,allies-1)/3)*Math.min(1,Math.max(0,w-10)/14)*(boss?.5:.23)
  const endurance=(1+pressure*(.01+.015*Math.min(1,allies/2)))*overlap*siege*formation*rotation
  // Bosses outlive the opening volley. Sustained attacks keep their full damage.
  const tenacity=boss?1+pressure*.018:1
  const max=Math.round((46+w*10+w*w*1.45)*endurance*scale*weight*tenacity*(boss?(this.finalBoss?32:7):elite?1.22:source?.45:hunt?.55:1))
  const m={...map.paths[path][0],id:++t.serial,k,skin,path,next:1,hp:max,max,boss,elite:!!elite,trait,role,
   resist:k===2?'Feuer':k===1?'Eis':'',summoned:!!source,
   speed:pace*(k===3?96:k===4?91:72)*(trait==='Eile'?1.24:1)*(boss?.8:1)/weight,
   dmg:(8+w*2.3)*(1+pressure*.08)*(boss?2.75:elite?1.5:1)*[.5,.75,1,1.32,1.6][c.difficulty],
   shot:0,stun:0,slow:0,poison:0,lure:0,silence:0,spell:role==='summoner'?3:0,calls:0}
  // Bounty belongs to this wave, even when stragglers die much later.
  if(boss)m.loot=this.waveLoot
  m.bounty=8+Math.round(2*allies)
  m.experience=Math.round((11+1.1*w)*t.heroes.length)
  if(hunt&&!source){m.hunt=hunt;m.wave=w;m.dmg=0}
  if(overtime)m.dmg*=1+.15*overtime
  if(source)Object.assign(m,point(source),{next:source.next})
  if(boss){
   m.crown=(Math.max(1,Math.floor(w/c.boss))-1)%bosses.length
   m.pulse=m.crown===1?4:8;m.meals=0
   if(m.crown===1){
    m.speed=Math.max(m.speed,pace*160)
    m.hp=m.max=Math.round(m.max*.68)
   }
   if(m.crown===3){
    t.fog??=new Vision(map);t.fog.refresh(t);t.dark=true
   }
  }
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
  if(h.owner!=null){
   if(h.hp>0){
    h.hp=Math.max(0,h.hp-dmg)
    if(!h.hp){
     t.swings.delete(h)
     fx(t,h.k===7?'bones':'blood',h,1,null,null,null,{owner:h.owner})
    }
   }
   return
  }
  const damage=Math.min(h.hp,dmg*(1-defense(h,t)))
  h.hp-=damage;h.record.taken+=damage
  if(h.k===3){
   if(h.armor&&h.paths[0]===2)h.rage=Math.min(5,(h.rage||0)+1)
   hurt(m,dmg*(bonus(h,4)*.4+(h.armor&&h.paths[0]===0?.65:0)),h)
  }
  if(h.hp<=0){
   h.hp=0;h.dead=respawnTime(h);h.deaths++;interrupt(t,h)
   fx(t,'blood',h,1.8)
  }
 }
 reward(t,m){
  t.kills++
  // The victim can be gone before the first client frame that shows it.
  const death={deathSkin:m.skin,boss:m.boss||undefined}
  if(!m.boss&&reinforcements[m.skin]?.id==='ballista')fx(t,'ring',m,36,'#ff9944',null,null,{action:'blast',...death})
  else fx(t,'blood',m,m.boss?2.3:m.elite?1.5:1,null,null,null,death)
  if(m.summoned||m.copy)return
  if(m.boss)t.stone+=10
  else if(!m.hunt&&++t.stoneProgress===3){t.stone++;t.stoneProgress=0}
  if(!m.boss&&!m.hunt){
   for(const king of t.mobs)if(king.crown===0&&king.hp>0&&near(king,m,260)){
    king.graves=Math.min(3,(king.graves||0)+1);break
   }
  }
  if(m.boss){
   if(m.crown!=null){
    for(const a of t.heroes)a.chests.push(m.id)
    fx(t,'nova',m,106,'#ff182b')
    const treasure=(offset,data)=>{
     const p=t.nav.place({}, {x:m.x+offset,y:m.y+32})
     t.drops.push({...p,...data,ready:this.tick+6,until:this.tick+900})
    }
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
   if(m.hunt==='life'&&t.hp)t.hp=Math.min(this.c.base,t.hp+60)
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
   h.gold+=amount;h.record.goldEarned+=amount
   if(h.level===maxLevel)continue
   h.xp+=share(xp,i)
   while(h.level<maxLevel&&h.xp>=nextXP(h)){
    h.xp-=nextXP(h);h.level++;h.points+=3;h.talents++
    const skill=skillLevels.indexOf(h.level)
    if(skill!==-1){
     h.skills[skill]=1
     stats(h,t)
    }
    if(h.level===20)h.skills[3]++
    if([20,50,maxLevel].includes(h.level))stats(h,t)
    if(h.level===maxLevel)h.xp=0
    fx(t,'level',h,70,'#ffe175',null,null,{action:'level'})
   }
  }
 }

 hero(t,h){
  for(const key of ['guard','haste','power','armor','sabotage','counter','beat','shot'])h[key]=decay(h[key])
  h.cd=h.cd.map(decay)
  if(h.dead){
   h.dead=decay(h.dead)
   if(!h.dead)stand(h,t.nav.place(h,h.home))
   return
  }
  heal(h,dt*healthRegen(h))
  const healing=aura(t,h,9)
  if(healing){
   const shrine=t.buildings.find(b=>b.k===9&&!b.time&&b.level===healing&&near(h,b,range(b,t)))
   heal(h,dt*supportPower(9,healing),t.heroes.find(a=>a.id===shrine.owner))
  }
  restore(h,dt*manaRegen(h,t))
  const shrine=t.nav.map.shrine
  if(shrine&&near(h,shrine,shrine.radius))heal(h,dt*h.max*shrine.rate)
  if(h.k===5)for(const a of t.heroes)if(!a.dead&&near(h,a,185))heal(a,dt*3*bonus(h,3),h)
  if(t.swings.has(h))return
  const speed=pace*(h.haste?335:177)*(1+(equipped(h,4)?.25:0)+(h.k===7?.08*bonus(h,3):0)+(h.beat?.3:0))
  if(h.channel){
   const a=t.heroes.find(a=>a.id===h.channel.id)
   if(!a?.dead||!t.crystals||a.deaths!==h.channel.deaths)h.channel=null
   else if(!near(h,a,85)){
    if(!h.channel.approach||t.nav.walk(h,a,speed))h.channel=null
   }else{
    h.channel.approach=false
    if(!(h.channel.time=decay(h.channel.time))){
     revive(t,a);h.channel=null;t.crystals--;h.record.revives++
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
   if(spellError(h,i)){h.castOrder=h.goal=null;return}
   if(!near(h,goal,castRange(h))&&!t.nav.walk(h,goal,speed))return
   h.castOrder=h.goal=null
   t.nav.routes.delete(h)
   cast(t,h,i,goal,t.nav.map)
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
   if(work&&!t.nav.walk(h,work,speed))return
   if(!work||!near(h,work,.01)||occupiedSite(t,site,h)){
    refund(t,h,site)
    h.site=h.goal=null
    nextOrder(t,h,t.nav.map)
    return
   }
   h.site=h.goal=null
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
   if(!h.hold)t.nav.approach(h,m,speed,reach)
   return
  }
  if(h.shot)return
  h.shot=attackInterval(h)/(t.warcry?1.5:1);h.shots++
  const double=h.k===4&&h.shots%3===0?1+bonus(h,4):1
  const damage=heroAttack(h,t)*double
  const color=effects[[0,2,5,1,4,3,2,0,1][h.k]]
  const amulet=equipped(h,6),drain=h.k===2?damage*.12*bonus(h,3):0
  const hit=()=>{
   const dealt=hurt(m,damage,h)
   // Front liners can sustain a stand by landing blows, never through cover.
   if(melee&&!h.dead&&dealt)restore(h,3)
   if(!h.dead&&(amulet||drain))heal(h,(amulet?dealt*.15:0)+drain)
  }
  if(melee)windup(t,h,0,m,reach,color,hit)
  else launch(t,h,m,heroMissiles[h.k],{color},hit)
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
    const income=mineIncome(b,this.c)+(b.remainder??0)
    const amount=Math.floor(income)
    b.remainder=income-amount
    owner.gold+=amount;owner.record.goldEarned+=amount
   }
  }
  if(b.k>=7|| (b.shot=Math.max(0,Math.round((b.shot-(t.ban?.05:.1))*100)/100)))return
  const k=b.k
  const m=towerTarget(t,b)
  if(!m)return
  const interval=buildings[k][5]
  const owner=t.heroes.find(h=>h.id===b.owner)
  const dmg=towerDamage(b,t)
  b.shot=interval/(t.warcry?1.5:1)/(t.tech[5]?1.25:1)/(b.boost?1.7:1)
  const color=effects[k]
  launch(t,b,m,towerMissiles[k],{color,tower:true,ground:k===1,r:k===1?90:0},at=>{
   if(k===1){
    // Shells land at the original aim point, even when the target is gone.
    for(const a of t.mobs)if(a.hp>0&&a.k!==4&&near(a,at,90))hurt(a,a===m?dmg:dmg*.72,owner,'tower')
    return
   }
   hurt(m,dmg,owner,'tower',k===2?'Eis':k===5?'Feuer':'')
   if(k===2&&m.resist!=='Eis')m.slow=2
   if(k===3)for(const a of t.mobs.filter(a=>a!==m&&near(a,at,145)&&visible(t,a)).slice(0,2)){
    launch(t,at,a,'lightning',{color,chain:true},()=>hurt(a,dmg*.72,owner,'tower'))
   }
   if(k===4){m.poison=4;m.venom=dmg;m.poisoner=owner.id;m.poisonSource='tower'}
  })
 }
 monster(t,m){
  for(const key of ['shot','stun','slow','poison','lure','silence','spell'])m[key]=decay(m[key])
  if(m.ward)m.ward=decay(m.ward)
  if(m.poison)hurt(m,dt*m.venom,t.heroes.find(h=>h.id===m.poisoner),m.poisonSource)
  if(m.hp<=0)return
  if(near(m,t.nav.map.end,82)||t.nav.atGate(m)){
   if(m.hunt){m.escaped=true;m.hp=0;return}
   if(this.c.gate===1){
    if(!t.shield)t.hp=Math.max(0,t.hp-breachCost(m)/(m.split?2:1));t.breaches++
    m.escaped=true;m.hp=0
    fx(t,'ring',m,80,'#ff4535',null,null,{action:'breach'})
    return
   }
   m.atGate=near(m,t.nav.wallPoint(m),enemyRange(m))
  }
  if(m.stun){m.aim=null;return}
  if(m.hunt){
   // A blocked bonus runner leaves the arena after three minutes.
   if(this.tick-m.arrived>=1800){m.escaped=true;m.hp=0;return}
   t.nav.march(m,t.nav.map.paths[m.path],m.speed*(m.slow?.5:1));return
  }
  if(m.crown===0&&!(m.pulse=decay(m.pulse))){
   m.pulse=8
   for(let j=0;j<m.graves;j++)this.spawn(t,j,m)
   if(m.graves)fx(t,'ring',m,85,'#ae88ff',null,m,{action:'summon'})
   m.graves=0
  }
  if(m.crown===1&&m.meals<6&&!(m.pulse=decay(m.pulse))){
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
     if(!t.shield)t.hp=Math.max(0,t.hp-Math.ceil(m.dmg*1.25))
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
     for(const a of t.heroes)if(near(a,m.aim,fireRadius))this.strike(t,m,a,m.dmg*2.2)
     for(const p of t.pets)if(p.hp>0&&near(p,m.aim,fireRadius))this.strike(t,m,p,m.dmg*2.2)
     fx(t,'ring',m.aim,fireRadius,'#ff623e',null,m,{action:'blast'});m.aim=null
    }
    return
   }
   if(!m.spell&&m.role==='mage'){
    const a=nearest(m,t.heroes,shotRange(315),alive)??nearest(m,t.pets,shotRange(315),p=>p.hp>0)
    if(a){m.aim={...point(a),time:fireDelay};m.spell=5;return}
   }
   if(!m.spell&&m.role==='healer'){
    const ally=nearest(m,t.mobs,shotRange(255),a=>a!==m&&a.hp>0&&a.hp<a.max)
    if(ally){
     m.spell=2.8
     const amount=Math.min(ally.max*.22,m.max*.5)*(ally.role==='healer'?.45:1)
     launch(t,m,ally,'heal',{color:'#68ff94',action:'heal'},()=>heal(ally,amount))
    }
   }
   if(!m.spell&&m.role==='summoner'&&m.calls<2&&(m.atGate||near(m,t.nav.map.end,550)||t.heroes.some(a=>alive(a)&&near(a,m,400)))){
    m.calls++;m.spell=6;this.spawn(t,m.calls,m);fx(t,'ring',m,55,'#ac78ff',null,m,{action:'summon'})
   }
  }else m.aim=null
  const melee=m.k!==4&&m.role!=='archer'&&m.role!=='mage'
  const reach=enemyRange(m)
  const ready=a=>alive(a)&&inReach(t,m,a,reach,melee)
  const taunted=m.lure&&t.heroes.find(a=>a.id===m.taunt&&alive(a)&&near(m,a,200))
  const focused=m.focus!=null&&(t.heroes.find(a=>a.id===m.focus&&ready(a))||
   t.pets.find(p=>p.id===m.focus&&p.hp>0&&ready(p)))
  const h=taunted&&ready(taunted)?taunted:focused||nearest(m,t.heroes,reach,ready)||nearest(m,t.pets,reach,p=>p.hp>0&&ready(p))
  m.focus=h?.id
  const speed=m.speed*(m.slow?.5:1)*(t.rush?1.55:1)
  if(h){
   t.nav.assaults.delete(m)
   if(m.shot)return
   m.shot=1.15
   if(melee){
    windup(t,m,1,h,reach,'#ff6656',()=>this.strike(t,m,h,m.dmg))
   }else{
    const damage=m.dmg,archer=m.role==='archer'
    launch(t,m,h,enemyMissile(m),{color:archer?'#ffcd76':'#ff6656'},()=>this.strike(t,m,h,damage))
   }
   return
  }
  const nav=t.nav,line=nav.map.paths[m.path]
  const siege=this.c.gate===0&&near(m,nav.map.end,228)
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
   const damage=Math.ceil(m.dmg*1.6)
   const hit=()=>{if(!t.shield)t.hp=Math.max(0,t.hp-damage)}
   if(melee)windup(t,m,1,wall,reach,'#ff7547',hit,{wall:true})
   else launch(t,m,wall,enemyMissile(m,true),{color:'#ff7547',ground:true,action:'siege'},hit)
   return
  }
  if(melee){
   const defender=taunted||nearest(m,t.heroes,106,a=>alive(a)&&nav.clear(m,a))||nearest(m,t.pets,106,p=>p.hp>0&&nav.clear(m,p))
   if(defender&&nav.surround(m,defender,speed,reach))return
   if(taunted){nav.approach(m,taunted,speed,reach);return}
  }
  nav.march(m,line,speed)
 }
 bot(t,h,profile){
  if(h.dead){
   const stone=h.bag.indexOf(7)
   if(stone>=0)this.command(h.id,{type:'item',i:stone})
   return
  }
  if(t.hp<=this.c.base*.2&&t.rescue==null&&t.heroes.every(a=>a.bot))this.command(h.id,{type:'rescue',i:t.mobs.some(m=>near(m,t.nav.map.end,330))?3:1})
  if(h.chests.length)this.command(h.id,{type:'prize',i:h.gold<200?2:meleeHero(h)||h.k===5||h.k===7?0:1,b:h.chests[0]})
  const stage=available(h)
  if(stage>=0)this.command(h.id,{type:'path',b:stage,i:stage===0?[1,1,2,0,1,2,0,2,2][h.k]:meleeHero(h)?1:2})
  if(h.points)this.command(h.id,{type:'attr',i:botAttribute(h,profile)})
  if(profile.curse&&!h.counter&&t.hp&&!this.pause&&(t.portal||t.ban||t.delay||t.echo||t.boneRain||t.goldCurse&&t.buildings.some(b=>b.k===7)||t.night||t.rush&&profile.expert))this.command(h.id,{type:'counter',i:0})
  if(h.talents){
   const i=skillOrder.filter(i=>!talentLock(h,i)).sort((a,b)=>h.skills[a]-h.skills[b])[0]
   if(i!=null)this.command(h.id,{type:'talent',i})
  }
  if(h.constructing)return
  const steward=h===t.heroes.find(alive)&&t.heroes.every(a=>a.bot)
  if(steward&&t.castle>=3&&t.hp<this.c.base*.7&&!t.repairCD&&t.stone>=repairCost)this.command(h.id,{type:'repair'})
  let budget=h.gold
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
  if(h.hp<h.max*profile.retreat&&!urgent&&!near(h,h.home,55)){
   this.command(h.id,{type:'move',...h.home})
   return
  }
  const own=t.buildings.filter(b=>b.owner===h.id&&b.k<13)
  let i=profile.plan[own.length%profile.plan.length]
  if(profile.expert&&own.length>=3&&t.castle>=3){
   const planned=k=>t.buildings.some(b=>b.k===k)||t.heroes.some(a=>a.buildQueue.some(b=>b.k===k))
   const forge=t.buildings.find(b=>b.k===13)
   const shop=t.buildings.find(b=>b.k===15)
   if(forge&&!forge.time){
    const next=[3,0,5,4,1,2].find(k=>!researchLock(t,h,k,forge))
    if(next!==undefined&&budget>=tech[next][1])this.command(h.id,{type:'research',i:next,b:forge.id})
    budget=h.gold
   }
   if(!serviceStatus(t,13))i=13
   else if(t.tech[0]&&!serviceStatus(t,15))i=15
   else if(!planned(12))i=12
   else if(!planned(9))i=9
   else if(shop&&!shop.time&&!threat&&this.tick%300<80&&freeSlot(h)>=0){
    const item=(meleeHero(h)?[0,6,3]:[1,5,7]).find(k=>!equipped(h,k))
    if(item!=null&&budget>=equipment[item][1]){
     if(!canShop(h,shop)){
      if(!h.goal)this.command(h.id,{type:'move',...point(shop)})
      return
     }
     this.command(h.id,{type:'equip',b:shop.id,i:item})
    }
   }
  }
  if(profile.expert&&t.castle>=3&&t.heroes.every(meleeHero)&&!t.buildings.some(b=>b.k===6)&&own.length>=3)i=6
  if(profile.expert&&i<7&&own.length>=3&&!threat&&t.castle>=2&&this.wave<(this.c.waves||Infinity)-4&&!serviceStatus(t,7,h))i=7
  if(profile.curse&&t.competitive&&t.castle>=2&&own.length>=2&&!serviceStatus(t,16))i=16
  if(steward&&profile.expert&&t.castle>=2&&this.wave+5<(this.c.waves||Infinity)){
   const pit=t.buildings.find(b=>b.k===quarry)
   if(!serviceStatus(t,quarry)&&own.length>=2)i=quarry
   else if(pit&&!pit.time&&!upgradeLock(t,pit)&&t.stone>=upgrade(pit)+12)this.command(h.id,{type:'upgrade',b:pit.id})
  }
  // Mixed parties let human players allocate their shared budget.
  if(!unlocked(t,i)||i>=13&&(!steward||t.stone<buildings[i][1]+(t.castle===2&&i!==quarry?castleStages[2].cost:0)))i=own.length%2
  if(meleeHero(h)&&this.wave<=5&&own.length<3)i=0
  budget=h.gold
  let site
  // Leave room for unlocked towers instead of filling the courtyard with
  // duplicate arrow towers while waiting for the next castle stage.
  const cap=profile.guardRadius&&t.castle<3?t.castle+2:Math.max(4,Math.ceil(profile.max/Math.sqrt(t.heroes.length)))
  if(t.castle&&!urgent&&courtyardOnly(i)&&buildingFunds(t,h,i)>=buildings[i][1]){
   // Try every courtyard cell, including narrow corners missed by the tower spiral.
   const map=t.nav.map,center=buildSite(map.end)
   for(let dy=-courtyardRadius;dy<=courtyardRadius;dy+=CELL){
    for(let dx=-courtyardRadius;dx<=courtyardRadius;dx+=CELL){
     const p={x:center.x+dx,y:center.y+dy}
     if(site&&distance(site,map.end)<=distance(p,map.end))continue
     if(!blocked(map,t,p,i,h))site=p
    }
   }
  }else if(t.castle&&!urgent&&i<13&&budget>=buildings[i][1]&&(i>=7||own.length<cap)){
   for(let j=0;j<(profile.expert?40:24);j++){
    const a=j*2.4+h.slot,r=136+j*8
    const {x,y}=buildSite({x:t.nav.map.end.x+r*Math.cos(a),y:t.nav.map.end.y+r*Math.sin(a)})
    if(blocked(t.nav.map,t,{x,y},i,h))continue
    if(t.buildings.some(b=>distance(b,{x,y})<95))continue
    site??={x,y}
    if(!profile.expert||onRoad(t.nav.map,{x,y},110)){site={x,y};break}
   }
  }
  if(site)return this.command(h.id,{type:'build',i,...site})
  else if(i<13){
   const b=nearest(h,own,Infinity,b=>b.level<limit(t,b.k)&&!b.time&&budget>=upgrade(b))
   if(b)this.command(h.id,{type:'upgrade',b:b.id})
  }
  if(profile.curse&&this.teams.length>1&&!h.sabotage&&spellSource(t)?.mana>=95&&!this.pause){
   const rival=this.teams.filter(a=>a!==t&&a.hp).sort((a,b)=>b.hp-a.hp)[0]
   if(rival&&!rival.ward&&!rival.protection){
    const i=Array.from({length:curses.length},(_,j)=>(h.slot+this.wave+j)%curses.length).find(k=>(k!==6||rival.buildings.some(b=>b.k===7&&!b.time))&&!rival[curses[k][3]]&&curses[k][1]<=spellSource(t).mana)
    if(i!==undefined)this.command(h.id,{type:'curse',team:rival.id,i})
   }
  }
  const valid=a=>canTarget(h,a)&&visible(t,a)
  const m=(urgent&&nearest(t.nav.map.end,t.mobs,265,valid))||nearest(h,t.mobs,Math.min(attackRange(h,t),castRange(h)),valid)||
   nearest(t.nav.map.end,t.mobs,this.wave===(this.c.waves||Infinity)&&!this.remaining?Infinity:profile.reach,valid)
  if(m){
   if(h.target!==m.id)this.command(h.id,{type:'attack',i:m.id})
   if(profile.expert){
    const skill=tacticalSpell(t,h,m)
    if(skill!=null)cast(t,h,skill,m,t.nav.map)
   }else for(const i of profile.spells)if(h.skills[i]&&(i!==2||m.boss||t.mobs.length>=5)&&near(h,m,aimed(h.k,i)?castRange(h):[7,8].includes(h.k)||h.k===5||h.k===2?310:155)&&!h.cd[i]&&h.mp>=mana[i]){
    cast(t,h,i,m,t.nav.map);break
   }
  }else if(!near(h,h.home,55))this.command(h.id,{type:'move',...h.home})
 }
 step(){
  if(this.winners)return
  this.tick++
  const active=this.teams.filter(t=>t.hp)
  for(const t of active)t.nav.begin()
  // One clock for all teams. Surviving units keep marching after the switch.
  if(this.pause)this.pause=decay(this.pause)
  if(!this.pause&&(!this.wave||this.tick===this.waveEnd)){
   if(this.c.waves===0||this.wave<this.c.waves||this.c.finale===2){
    this.wave++
    this.waveLoot=raidBoss(this.wave,this.c)?bossLoot(Math.random()):null
    this.arrivals=spawnTimes(waveSize(this.wave,this.c.difficulty))
    this.count=this.remaining=this.arrivals.length
    this.next=this.tick
    this.waveEnd=this.tick+waveTicks
   }else if(this.c.finale===1&&!this.finalBoss){
    this.finalBoss=true
    this.waveLoot=bossLoot(Math.random())
    for(const t of active)this.spawn(t,0)
   }
  }
  while(this.remaining&&this.tick>=this.next){
   for(const t of active)this.spawn(t,this.count-this.remaining)
   this.remaining--
   this.next=this.waveEnd-waveTicks+(this.arrivals[this.count-this.remaining]??waveTicks)
  }
  for(const t of active){
   if(t.spellCD)t.spellCD=decay(t.spellCD)
   if(t.expansionCD)t.expansionCD=decay(t.expansionCD)
   if(t.expansion){
    if(!t.delay)t.expansion=decay(t.expansion)
    if(!t.expansion){
     t.castle++
     if(castleStages[t.castle])t.expansionCD=expansionCooldown
     fx(t,'level',t.nav.map.end,115,'#ffcb51')
    }
   }else if(!t.expansionCD&&castleStages[t.castle]?.wave<=completedWaves(this)&&t.heroes.every(h=>h.bot)){
    const bot=t.heroes.find(h=>alive(h)&&t.stone>=castleStages[t.castle].cost)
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
   for(const key of ['rush','ban','night','ward','echo','delay','protection','shield','warcry'])t[key]=decay(t[key])
   if(t.portal&&!(t.portal=decay(t.portal))){
    for(let j=0;j<3;j++){
     const path=(this.wave+j)%t.nav.map.paths.length,line=t.nav.map.paths[path],next=line.length-2
     this.spawn(t,j,{...line[next-1],next,path,portal:true})
    }
   }
   t.fog?.refresh(t)
   advanceMissiles(t)
   advanceSwings(t)
   const existing=t.buildings.length
   for(const h of t.heroes){
    if(h.bot&&!t.swings.has(h)){
     const profile=botProfiles[h.botLevel??defaultBotLevel]
     if(this.tick%profile.interval===1)this.bot(t,h,profile)
    }
    this.hero(t,h)
   }
   pickups(t,this.tick,this.c.base)
   for(let i=0;i<existing;i++)this.structure(t,t.buildings[i])
   if(t.goldCurse)t.goldCurse=decay(t.goldCurse)
   for(const p of t.pets){
    if(p.hp<=0)continue
    p.shot=decay(p.shot)
    if(p.life!=null&&!(p.life=decay(p.life))){
     t.swings.delete(p)
     if(p.k===7)fx(t,'bones',p,1,null,null,p,{owner:p.owner})
     continue
    }
    const h=t.heroes.find(h=>h.id===p.owner)
    if(p.royal){
     const target=nearest(t.nav.map.end,t.mobs,320,m=>visible(t,m)&&m.k!==4)
     if(!target)continue
     if(!inReach(t,p,target,petReach,true))t.nav.approach(p,target,pace*238,petReach)
     else if(!p.shot&&!t.swings.has(p)){
      p.shot=.8
      windup(t,p,2,target,petReach,'#ffdf69',()=>hurt(target,80+this.wave*15,h,'pet'))
     }
     continue
    }
    // Keep the search anchored to the owner, not to the last chase target.
    // Rejoin the inner formation before acquiring another target.
    if(!near(h,p,185))p.returning=true
    if(p.returning&&!near(h,p,72)){
     t.swings.delete(p)
     t.nav.walk(p,h,pace*270)
     continue
    }
    p.returning=false
    if(t.swings.has(p))continue
    const valid=a=>a.k!==4&&visible(t,a)&&near(h,a,185)
    const m=nearest(p,t.mobs,petReach,a=>valid(a)&&t.nav.strikeClear(p,a))??nearest(p,t.mobs,260,valid)
    if(!m){if(!near(h,p,60))t.nav.walk(p,h,pace*210)}
    else if(!inReach(t,p,m,petReach,true))t.nav.approach(p,m,pace*195,petReach)
    else if(!p.shot){
     p.shot=.9
     const damage=18+h.damage*.3+(h.k===2?bonus(h,4)*5:0)
     windup(t,p,2,m,petReach,'#b7ff99',()=>hurt(m,damage,h,'pet'))
    }
   }
   for(const p of t.pets)if(p.k===7&&(p.life===0||p.hp<=0)){
    const owner=t.heroes.find(a=>a.id===p.owner)
    if(owner.paths[0]===2){
     for(const m of t.mobs)if(near(m,p,95))hurt(m,owner.damage*.85,owner,'pet')
     fx(t,'ring',p,95,'#db6eff')
    }
   }
   for(const zone of t.zones){
    zone.time=decay(zone.time)
    const owner=t.heroes.find(a=>a.id===zone.owner)
    for(const m of t.mobs)if(near(zone,m,zone.r))hurt(m,zone.damage*dt,owner,'hero','Feuer')
   }
   if(t.zones.length)t.zones=t.zones.filter(z=>z.time>0)
   t.pets=t.pets.filter(p=>p.life!==0&&!(p.hp<=0))
   for(const m of t.mobs){
    this.monster(t,m)
    if(m.hp<=0&&!m.escaped)this.reward(t,m)
   }
   t.mobs=t.mobs.filter(m=>m.hp>0)
   if(t.dark&&!t.mobs.some(m=>m.crown===3)){
    t.dark=false
    if(!this.c.fog)t.fog=null
   }
   t.fog?.refresh(t)
   if(!t.hp){t.fall=this.tick;t.missiles.length=0;t.swings.clear()}
  }
  const live=active.filter(t=>t.hp)
  if(this.c.waves===0){
   if(!live.length)this.finish()
   return
  }
  if(!live.length||this.teams.length>1&&live.length===1)this.finish()
  else if(this.c.finale!==2&&(this.c.finale!==1||this.finalBoss)&&this.wave===this.c.waves&&this.tick>=(this.waveEnd??0)&&!this.remaining&&live.every(t=>!t.mobs.length&&!t.portal&&!t.boneRain&&!t.missiles.length))this.finish()
 }
 finish(early=false){
  if(this.report)return
  for(const t of this.teams){t.missiles.length=0;t.swings.clear()}
  this.report=makeReport(this,early)
  const leaders=standings(this.report).filter(r=>r.rank===1&&(r.alive||this.report.endless&&this.c.mode))
  this.winners=[...new Set(leaders.map(r=>r.team))]
 }
 snapshot(t){
  const round=Math.round,vision=t.fog?.snapshot(t)
  const mobs=t.mobs.filter(m=>visible(t,m)),seen=new Set(mobs.map(m=>m.id))
  const hidden=new Set(t.mobs.filter(m=>!seen.has(m.id)).map(m=>m.id))
  const within=p=>!t.fog||t.fog.sees(p)
  const disclosed=f=>!hidden.has(f.actor)&&within(f)&&(!f.to||within(f.to))
  const fx=t.fx.filter(disclosed)
  const missiles=t.missiles.filter(s=>!hidden.has(s.target?.id)).map(flightView).filter(disclosed)
  const swings=swingViews(t).filter(s=>!hidden.has(s.actor)&&within(s.to))
  return {tick:this.tick,wave:this.wave,finalBoss:!!this.finalBoss,pause:this.pause,pausedBy:this.pausedBy,waveLeft:Math.max(0,Math.ceil(((this.waveEnd??0)-this.tick)/10)),remaining:this.remaining,winners:this.winners,
   scores:this.teams.map(a=>({id:a.id,hp:a.hp,fall:a.fall||0,kills:a.kills,breaches:a.breaches,rush:a.rush,ban:a.ban,night:a.night,portal:a.portal,ward:a.ward,goldCurse:a.goldCurse,boneRain:a.boneRain,echo:a.echo,delay:a.delay,protection:a.protection,players:a.heroes.map(h=>[h.name,h.level,h.deaths,h.slot,h.record.kills])})),
   team:{...t,bosses:t.mobs.filter(m=>m.boss&&m.hp>0).map(({id,skin,k,hp,max,trait,crown,role,meals})=>({id,skin,k,hp:round(hp),max,trait,crown,role,meals,boss:true})),drops:t.drops.filter(within),signals:[...t.signals.values()].filter(p=>this.tick-p.tick<50),vision,horde:t.mobs.length,fx,swings,missiles,heroes:t.heroes.map(h=>({...h,record:undefined,x:round(h.x),y:round(h.y),hp:round(h.hp),mp:round(h.mp)})),
    mobs:mobs.map(m=>({id:m.id,k:m.k,skin:m.skin,role:m.role,hunt:m.hunt,dmg:round(m.dmg),path:m.path,aim:m.aim,silence:m.silence,x:round(m.x),y:round(m.y),hp:round(m.hp),max:m.max,boss:m.boss,crown:m.crown,elite:m.elite,trait:m.trait,
     arrival:m.arrived===this.tick?(m.summoned?'rift':'gate'):undefined,
     resist:m.resist,hidden:false,slow:!!m.slow,stun:!!m.stun,poison:!!m.poison})),
    pets:t.pets.map(p=>({id:p.id,k:p.k,life:p.life,royal:p.royal,hp:p.hp==null?undefined:Math.ceil(p.hp),max:p.max,owner:p.owner,x:round(p.x),y:round(p.y)}))}}
 }
}
