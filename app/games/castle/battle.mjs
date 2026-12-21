import {heroes,aimed,radius,mana,cooldown,buildings,tech,limit,unlocked,upgrade,range,goods,curses,mapFor,distance,inside,blocked,nextXP,effects,factions,defaultBotLevel,onRoad} from '../../public/castle/rules.js'

import {makeReport,record,standings} from '../../public/castle/results.js'
import {buildSite,workPoint,waveFor,bossPath,breachCost,crossroad,equipment,mastery,counters,castRange} from '../../public/castle/rules.js'

const dt=.1
const pace=.8
const botProfiles=[
 {interval:22,plan:[0,1],max:5,reach:320,spells:[0],retreat:.15},
 {interval:10,plan:[0,1,2,6,0,1],max:10,reach:490,spells:[2,0,1],retreat:.23,curse:true},
 {interval:4,plan:[0,1,2,6,3,1,5,0],max:12,reach:620,spells:[2,0,1],retreat:.3,curse:true,research:true}
]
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
function move(a,b,speed){
 const d=distance(a,b),f=d?Math.min(1,dt*speed/d):1
 a.x+=(b.x-a.x)*f;a.y+=(b.y-a.y)*f
 return f===1
}
function interrupt(t,h,order){
 if(h.constructing){
  const i=t.buildings.findIndex(b=>b.id===h.constructing&&b.time&&b.level===1)
  if(i>=0)h.gold+=t.buildings.splice(i,1)[0].paid
  h.constructing=null
 }
 h.waypoints.length=0
 for(const plan of h.buildQueue)h.gold+=plan.paid
 h.buildQueue.length=0
 Object.assign(h,{goal:null,target:null,channel:null,hold:false,attackMove:false},order)
}
function stats(h,t){
 const [power,vital,mind]=h.attr.map((v,i)=>v+(t.tech[6+i]?4:0))
 const [,,hp,dmg,r]=heroes[h.k]
 const [weapon,armor]=h.gear
 h.max=hp+vital*30+(h.k===5?50*bonus(h,4):0)+(armor===3?180:armor===4?60:0)+(h.mastery===1?120:0)
 h.cap=110+mind*12+(armor===5?60:0)
 h.damage=Math.round((dmg+power*4+(weapon===0?24:weapon===2?10:0))*(h.mastery===0?1.3:1))
 h.spell=1+.06*mind+(h.k===1?.13*bonus(h,4):0)+(weapon===1?.35:0)+(h.mastery===2?.25:0)
 h.range=r+(h.k===4?30*bonus(h,3):h.k===6?25*bonus(h,4):0)+(weapon===2?65:0)
 if(h.hp!==undefined){h.hp=Math.min(h.hp,h.max);h.mp=Math.min(h.mp,h.cap)}
}
function stand(h,p){
 Object.assign(h,point(p),{dead:0,hp:h.max,mp:h.cap,guard:3,goal:null,target:null,channel:null,hold:false})
}
function makeHero(s,t,end,i){
 const h={...s,level:1,attr:[0,0,0],skills:[1,1,1,1,1],picks:[],points:0,xp:0,gold:460,bag:Array(6).fill(null),
  cd:[0,0,0],shot:0,shots:0,record:record(),deaths:0,power:0,haste:0,armor:0,sabotage:0,counter:0,
  gear:[null,null,null],mastery:null,beat:0,buildQueue:[],constructing:null,waypoints:[]}
 stats(h,t)
 const angle=2.3+i*2.4
 h.home={x:end.x+Math.cos(angle)*158,y:end.y+Math.sin(angle)*150}
 stand(h,h.home)
 return h
}
function aura(t,a,k){
 let level=0
 for(const b of t.buildings)if(b.k===k&&!b.time&&near(a,b,range(b,t)))level=Math.max(level,b.level)
 return level
}
function visible(t,m){
 return m.hp>0&&(!m.hidden||aura(t,m,8)||t.heroes.some(h=>alive(h)&&near(m,h,120))||m.atGate)
}
function fx(t,type,p,r,color,to,actor=type==='shot'?p:null){
 if(t.fx.length<100)t.fx.push({type,...point(p),r,color,to:to&&point(to),actor:actor?.id})
}
function revive(t,h){
 stand(h,h)
 fx(t,'ring',h,85,'#91ff97')
}
function companions(t,h,n,duration,sprite){
 for(let j=0;j<n&&t.pets.filter(p=>p.owner===h.id).length<10;j++)
  t.pets.push({owner:h.id,id:++t.serial,k:sprite,x:h.x+j*7,y:h.y+12,life:duration,shot:0})
}
function useItem(t,h,i){
 if(!index(i,6)||h.bag[i]===null)return
 const k=h.bag[i]
 if((k===7)!==!!h.dead)return k===7?'Seelenstein erst im Tod einsetzen':'Du bist gefallen'
 if(k===0)heal(h,h.max*.6)
 if(k===1)restore(h,80)
 if(k===2)h.haste=15
 if(k===3)h.power=15
 if(k===4)h.guard=6
 if(k===5)for(const a of t.heroes.filter(alive))heal(a,a.max*.45,h)
 if(k===6)interrupt(t,h,h.home)
 if(k===7)revive(t,h)
 if(k===8)companions(t,h,2,30,0)
 h.bag[i]=null
 fx(t,'ring',h,66,'#ffec99')
}
// Credit actual damage once, including lethal poison ticks and reflected hits.
function hurt(m,value,h,source='hero',element){
 if(m.hp<=0)return
 const amount=Math.min(m.hp,value*(element&&m.resist===element?.35:1)*(m.trait==='Panzer'?.75:1))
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
function cast(t,h,i,p,map){
 if(!index(i,3))return
 if(h.cd[i])return 'Noch nicht bereit'
 if(h.mp<mana[i])return 'Zu wenig Mana'
 const k=h.k,L=h.skills[i],target=aimed(k,i)?p:h,r=radius(k,i)
 if(!inside(target,map)||!near(h,target,castRange(h)))return 'Ziel außerhalb der Reichweite'
 h.channel=null;h.mp-=mana[i];h.cd[i]=cooldown[i]*(h.gear[2]===7?.8:1)
 h.record.casts++
 const strength=h.spell*(1+.35*(L-1))
 const group=t.mobs.filter(m=>near(target,m,r))
 const element=k===1?(i===1?'Eis':'Feuer'):''
 fx(t,'ring',target,r||86,['#ffe580',i===1?'#7eeaff':'#ff793d','#d879ff','#ffc199','#acff5c','#52ffaf','#65ceff','#ffe291','#ff9b53'][k],null,h)
 if(k===7&&i){
  for(const a of t.heroes.filter(alive)){
   if(i===2){a.beat=Math.max(a.beat,6+L);continue}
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
 if(k===2&&i!==1)return companions(t,h,i?5:2,15+L*4,7)
 if(k===5&&i!==1){
  for(const a of t.heroes.filter(alive))if(i||near(h,a,r))heal(a,(i?290:110)*strength,h)
  if(i)companions(t,h,3,18+L*3,5)
  return
 }
 if(k===0&&i===2)heal(h,160*strength)
 if(k===3&&i===0)h.armor=4+L
 if(k===3&&i===2)h.guard=5+L
 const before=h.record.kills
 for(const m of group){
  if(k===3&&i===0){m.taunt=h.id;m.lure=3+L}
  if(i===1&&[0,1,3,5].includes(k)&&m.resist!=='Eis')m.stun=(1.6+L*.35)*(m.boss?.35:1)
  if(k===4&&i===1){m.poison=5;m.venom=18*strength;m.slow=5;m.poisoner=h.id;m.poisonSource='hero'}
  if(k===2)heal(h,20*strength)
  if(k===6&&i===1){m.silence=3+L;m.aim=null}
  if(k===6&&i===2)m.stun=(2+.25*L)*(m.boss?.35:1)
  if(k===7)m.slow=2+L
  const factor=k===1?1.35:k===6&&['healer','mage','summoner'].includes(m.role)?1+.25*bonus(h,3):k===8&&m.trait==='Panzer'?1.65:1
  hurt(m,[78,58,210][i]*strength*factor,h,'hero',element)
 }
 h.record.burst=Math.max(h.record.burst,h.record.kills-before)
}
export class Battle{
 constructor(config,seats){
  this.c={...config};this.map=mapFor(config.layout)
  this.teams=[];this.tick=0;this.wave=0;this.pause=config.wait;this.remaining=0;this.winners=null
  for(const s of seats){
   const id=config.mode===0?1:config.mode===1?s.slot+1:s.team
   let t=this.teams.find(a=>a.id===id)
   if(!t){
    t={id,hp:config.base,heroes:[],mobs:[],buildings:[],pets:[],fx:[],serial:0,crystals:0,tech:tech.map(()=>false),rush:0,ban:0,night:0,portal:0,ward:0,kills:0,breaches:0}
    this.teams.push(t)
   }
   t.heroes.push(makeHero(s,t,this.map.end,t.heroes.length))
  }
 }
 team(id){return this.teams.find(t=>t.heroes.some(h=>h.id===id))}
 command(id,m){
  const t=this.team(id),h=t?.heroes.find(a=>a.id===id)
  if(!h||!t.hp||this.winners)return
  const {type,i}=m
  if(type==='item')return useItem(t,h,i)
  if(type==='attr'&&index(i,3)&&h.points){
   h.attr[i]++;h.points--;stats(h,t);return
  }
  if(type==='talent'&&h.picks[0]?.includes(i)){
   h.skills[i]++;h.picks.shift();stats(h,t);return
  }
  if(h.dead)return 'Du bist gefallen'
  if(type==='mastery'&&index(i,mastery.length)&&h.level>=3&&h.mastery===null){
   h.mastery=i;stats(h,t);return
  }
  if(type==='move'&&inside(m,this.map)){
   const order={goal:point(m),attackMove:!!m.attack}
   if(m.append&&(h.goal||h.buildQueue.length||h.constructing||h.target)){
    if(h.waypoints.length<32)h.waypoints.push(order)
   }else interrupt(t,h,order)
  }
  if(type==='stop')interrupt(t,h,{hold:!!m.hold})
  if(type==='attack'){
   const enemy=t.mobs.find(a=>a.id===i&&visible(t,a))
   if(enemy)interrupt(t,h,{target:i})
  }
  if(type==='revive'){
   const target=t.heroes.find(a=>a.id===i&&a.dead)
   if(!target||!t.crystals)return 'Ein Lebenskristall wird benötigt'
   if(!near(h,target,85))return 'Gehe näher zum Leichnam'
   interrupt(t,h,{channel:{id:i,time:10}})
  }
  if(type==='cast')return cast(t,h,i,m,this.map)
  if(type==='build'&&index(i,buildings.length)){
   if(!unlocked(t,i))return 'Erst in der Schmiede erforschen'
   const error=blocked(this.map,t,m,i)
   if(error)return error
   const price=buildings[i][1]
   if(h.gold<price)return 'Zu wenig Gold'
   const site=buildSite(m)
   if(!h.buildQueue.length&&!h.constructing)interrupt(t,h,{goal:workPoint(this.map,site)})
   h.gold-=price
   h.buildQueue.push({...site,k:i,paid:price})
   return
  }
  if(type==='counter'&&index(i,counters.length)&&this.teams.length>1){
   if(h.counter||this.pause)return 'Nur im Gefecht und alle 25 s'
   if(i===0&&!curses.some(c=>t[c[3]]))return 'Kein Fluch aktiv'
   if(i===1&&t.ward)return 'Runenschutz bereits aktiv'
   if(h.gold<counters[i][1])return 'Zu wenig Gold'
   h.gold-=counters[i][1];h.counter=25;h.record.counters++
   if(i===1)t.ward=12
   else for(const c of curses)t[c[3]]=0
   fx(t,'ring',this.map.end,210,'#8defff')
   return
  }
  if(type==='curse'&&index(i,curses.length)){
   const a=this.teams.find(a=>a.id===m.team&&a!==t&&a.hp)
   if(!a||h.sabotage||this.pause)return 'Nur im Gefecht und alle 30 s'
   if(a.ward||a[curses[i][3]])return 'Ziel geschützt oder Fluch bereits aktiv'
   if(h.gold<curses[i][1])return 'Zu wenig Gold'
   h.gold-=curses[i][1];h.sabotage=30;a[curses[i][3]]=i===2?4:12;h.record.curses++
   return
  }
  const b=t.buildings.find(o=>o.id===m.b)
  if(!b||b.time||b.study)return
  if(type==='equip'&&b.k===15&&index(i,equipment.length)){
   const slot=Math.floor(i/3),old=h.gear[slot]
   if(old===i)return 'Bereits angelegt'
   const cost=equipment[i][1]-(old===null?0:Math.floor(equipment[old][1]/2))
   if(h.gold<cost)return 'Zu wenig Gold'
   h.gold-=cost;h.gear[slot]=i
   const max=h.max,cap=h.cap
   stats(h,t);h.hp+=Math.max(0,h.max-max);h.mp+=Math.max(0,h.cap-cap)
   return
  }
  if(type==='buy'&&b.k===15&&index(i,goods.length)){
   const j=h.bag.indexOf(null)
   if(j===-1)return 'Inventar voll'
   if(h.gold<goods[i][1])return 'Zu wenig Gold'
   h.gold-=goods[i][1];h.bag[j]=i
  }
  if(type==='research'&&index(i,tech.length)&&b.k===(i<6?13:14)){
   const [,price,,pre]=tech[i]
   if(t.tech[i]||pre!==undefined&&!t.tech[pre])return 'Voraussetzung fehlt oder bereits erforscht'
   if(h.gold<price)return 'Zu wenig Gold'
   b.study={i,time:600/this.c.speed,owner:id};h.gold-=price
  }
  if(b.owner!==id)return
  if(type==='sell'){
   h.gold+=Math.floor(b.paid/2)
   t.buildings.splice(t.buildings.indexOf(b),1)
  }
  if(type==='upgrade'&&b.k<13){
   if(b.level>=limit(t))return 'Ausbaustufe in der Schmiede freischalten'
   const price=upgrade(b)
   if(h.gold<price)return 'Zu wenig Gold'
   h.gold-=price;b.paid+=price;b.level++;b.time=200/this.c.speed
  }
 }
 spawn(t,j,source=null){
  const {map,c}=this,w=Math.max(1,this.wave)
  const boss=!source&&w%c.boss===0&&j===0
  const path=source?.path??(j+bossPath(w,c,map.paths.length))%map.paths.length
  const cycle=Math.floor((w-1)/10),plan=waveFor(w)[2]
  const role=source?'grunt':boss?'tank':cycle&&j%6===5?['summoner','mage','healer'][(cycle+j)%3]:plan[j%plan.length]
  const k={tank:5,archer:0,healer:1,summoner:1,mage:5,air:4,shade:1}[role]??[0,1,2,3,5][(w+j)%5]
  const variants=factions[k],skin={archer:8,healer:11,summoner:11,mage:19,shade:10,tank:5}[role]??variants[(w+j)%variants.length]
  const weight=role==='tank'?1.25:role==='healer'||role==='mage'?.8:[7,21].includes(skin)?1.2:[6,12,14,20].includes(skin)?.78:1
  const elite=source?.portal||(!source&&!boss&&w>=2&&(j+3*w)%9===0)
  const trait=boss?['Panzer','Regeneration','Eile'][Math.floor(w/c.boss)%3]:role==='tank'?'Panzer':elite?['Eile','Panzer','Regeneration'][(w+j)%3]:''
  // Split fronts leave less time for overlapping fire. Keep the solo base unchanged.
  const perAlly=map.perAlly??[.84,.57,.84,.79][c.layout]
  const scale=[.48,.75,1,1.3,1.65][c.difficulty]*(.92+perAlly*(t.heroes.length-1))
  const max=Math.round((50+w*12+w*w*2.1)*scale*weight*(boss?7:elite?1.8:source?.55:1))
  const m={...map.paths[path][0],id:++t.serial,k,skin,path,next:1,hp:max,max,boss,elite:!!elite,trait,role,
   hidden:role==='shade',resist:k===2?'Feuer':k===1?'Eis':'',summoned:!!source,
   speed:pace*(k===3?96:k===4?91:72)*(trait==='Eile'?1.4:1)*(boss?.8:1)/weight,
   dmg:(9+w*2.7)*(boss?2.75:elite?1.5:1)*[.5,.75,1,1.32,1.6][c.difficulty],
   shot:0,stun:0,slow:0,poison:0,lure:0,silence:0,spell:role==='summoner'?3:0,calls:0}
  if(source)Object.assign(m,point(source),{next:source.next})
  t.mobs.push(m)
  return m
 }
 strike(t,m,h,dmg){
  if(h.guard||h.dead)return
  const defense=(h.k===0?.12:h.k===3?.18:0)*bonus(h,3)+aura(t,h,10)*.09+(h.armor?.4:0)+(h.mastery===1?.15:0)
  const damage=Math.min(h.hp,dmg*(1-Math.min(.8,defense)))
  h.hp-=damage;h.record.taken+=damage
  if(h.k===3)hurt(m,dmg*bonus(h,4)*.4,h)
  if(h.hp<=0){
   h.hp=0;h.dead=this.c.revive;h.deaths++;interrupt(t,h)
   fx(t,'blood',h,1.8)
  }
 }
 reward(t,m){
  t.kills++
  fx(t,'blood',m,m.boss?2.3:m.elite?1.5:1)
  if(m.summoned)return
  if(m.boss)t.crystals++
  const mult=m.boss?6:m.elite?2:1
  for(const h of t.heroes.filter(alive)){
   const amount=Math.round(11*mult*this.c.gold/100)
   h.gold+=amount;h.record.goldEarned+=amount
   h.xp+=Math.round(14*mult*this.c.xp/100)
   while(h.xp>=nextXP(h)){
    h.xp-=nextXP(h);h.level++;h.points+=3
    const pool=[0,1,2,3,4],choices=[]
    while(choices.length<3)choices.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0])
    h.picks.push(choices)
    fx(t,'level',h,70,'#ffe175')
   }
  }
 }

 hero(t,h){
  for(const key of ['guard','haste','power','armor','sabotage','counter','beat','shot'])h[key]=decay(h[key])
  h.cd=h.cd.map(decay)
  if(h.dead){
   h.dead=decay(h.dead)
   if(!h.dead)stand(h,h.home)
   return
  }
  heal(h,dt*(1+(h.k===0?2*bonus(h,4):0)+(h.gear[2]===8?9:0)))
  const healing=aura(t,h,9)
  if(healing){
   const shrine=t.buildings.find(b=>b.k===9&&!b.time&&b.level===healing&&near(h,b,range(b,t)))
   heal(h,dt*7*healing,t.heroes.find(a=>a.id===shrine.owner))
  }
  if(!t.night)restore(h,dt*(2.5+(h.k===1?bonus(h,3):0)+4*aura(t,h,12)+(h.gear[1]===5?3:0)+(h.mastery===2?2:0)))
  if(h.k===5)for(const a of t.heroes)if(!a.dead&&near(h,a,185))heal(a,dt*3*bonus(h,3),h)
  if(h.channel){
   const a=t.heroes.find(a=>a.id===h.channel.id)
   if(!a?.dead||!t.crystals||!near(h,a,85))h.channel=null
   else if(!(h.channel.time=decay(h.channel.time))){
    revive(t,a);h.channel=null;t.crystals--;h.record.revives++
   }
   return
  }
  const speed=pace*(h.haste?335:177)*(1+(h.gear[1]===4?.25:0)+(h.k===7?.08*bonus(h,3):0)+(h.beat?.3:0))*(crossroad(this.map,h)?1.8:1)
  if(h.constructing)return
  if(h.buildQueue.length){
   const site=h.buildQueue[0]
   if(!move(h,workPoint(this.map,site),speed))return
   h.buildQueue.shift()
   h.goal=null
   h.constructing=++t.serial
   t.buildings.push({...site,id:h.constructing,owner:h.id,time:(site.k>=13?5:3)*100/this.c.speed,level:1,shot:0})
   return
  }
  if(!h.goal&&!h.target&&h.waypoints.length)Object.assign(h,h.waypoints.shift())
  const reach=h.range*(t.night?.5:1)
  let m=h.target&&t.mobs.find(a=>a.id===h.target&&visible(t,a))
  if(!m){
   h.target=null
   if(!h.goal||h.attackMove)m=nearest(h,t.mobs,h.hold?reach:Math.max(reach,190),a=>visible(t,a))
  }
  if(!m){
   if(h.goal&&move(h,h.goal,speed))h.goal=null
   return
  }
  if(!near(h,m,reach)){if(!h.hold)move(h,m,speed);return}
  if(h.shot)return
  h.shot=h.beat?.5:.8;h.shots++
  const double=h.k===4&&h.shots%3===0?1+bonus(h,4):1
  const damage=h.damage*(h.power?2:1)*double*(1+.15*aura(t,h,11))
  const dealt=hurt(m,damage,h)
  if(h.gear[2]===6)heal(h,dealt*.15)
  if(h.k===2)heal(h,damage*.12*bonus(h,3))
  fx(t,'shot',h,5,effects[[0,2,5,1,4,3,2,0,1][h.k]],m)
 }
 structure(t,b){
  if(b.boost)b.boost=decay(b.boost)
  if(b.time){
   b.time=decay(b.time)
   if(!b.time){
    const owner=t.heroes.find(h=>h.id===b.owner)
    owner.record[b.level===1?'built':'upgrades']++
    if(owner.constructing===b.id){
     owner.constructing=null
     if(owner.buildQueue.length)owner.goal=workPoint(this.map,owner.buildQueue[0])
    }
   }
   return
  }
  if(b.study){
   if(!(b.study.time=decay(b.study.time))){
    t.heroes.find(h=>h.id===b.study.owner).record.research++
    t.tech[b.study.i]=true;b.study=null
    for(const h of t.heroes)stats(h,t)
    fx(t,'level',b,80,'#8fe9ff')
   }
   return
  }
  if(b.k===7&&this.tick%50===0){
   const owner=t.heroes.find(h=>h.id===b.owner)
   if(alive(owner)){
    const amount=Math.round(8*b.level*this.c.gold/100)
    owner.gold+=amount;owner.record.goldEarned+=amount
   }
  }
  if(b.k>=7|| (b.shot=decay(b.shot)))return
  const k=b.k
  const m=nearest(b,t.mobs,range(b,t),a=>visible(t,a)&&(k!==6||a.k===4)&&(k!==1||a.k!==4))
  if(!m)return
  const [,,,,base,interval]=buildings[k]
  const owner=t.heroes.find(h=>h.id===b.owner)
  const dmg=base*(1+.62*(b.level-1))*(t.tech[3]?1.25:1)*(1+.15*aura(t,b,11))*(owner.k===8?1+.1*owner.skills[3]:1)
  b.shot=interval*(t.ban?2:1)/(t.tech[5]?1.25:1)/(b.boost?1.7:1)
  hurt(m,dmg,owner,'tower',k===2?'Eis':k===5?'Feuer':'')
  fx(t,'shot',b,k===1?8:5,effects[k],m)
  if(k===1){
   for(const a of t.mobs)if(a!==m&&a.k!==4&&near(a,m,90))hurt(a,dmg*.72,owner,'tower')
   fx(t,'ring',m,90,effects[k])
  }
  if(k===2&&m.resist!=='Eis')m.slow=2
  if(k===3)for(const a of t.mobs.filter(a=>a!==m&&near(a,m,145)&&visible(t,a)).slice(0,2)){
   hurt(a,dmg*.72,owner,'tower');fx(t,'shot',m,4,effects[k],a,null)
  }
  if(k===4){m.poison=4;m.venom=dmg;m.poisoner=owner.id;m.poisonSource='tower'}
 }
 monster(t,m){
  for(const key of ['shot','stun','slow','poison','lure','silence','spell'])m[key]=decay(m[key])
  if(m.poison)hurt(m,dt*m.venom,t.heroes.find(h=>h.id===m.poisoner),m.poisonSource)
  if(m.hp<=0)return
  if(near(m,this.map.end,82)){
   if(this.c.gate===1){
    t.hp=Math.max(0,t.hp-breachCost(m));t.breaches++
    m.escaped=true;m.hp=0
    fx(t,'ring',m,80,'#ff4535')
    return
   }
   m.atGate=true
  }
  if(m.stun){m.aim=null;return}
  if(m.trait==='Regeneration')heal(m,m.max*.009*dt)
  if(!m.silence&&!m.lure){
   if(m.aim){
    m.aim.time=decay(m.aim.time)
    if(!m.aim.time){
     for(const a of t.heroes)if(near(a,m.aim,105))this.strike(t,m,a,m.dmg*2.2)
     fx(t,'ring',m.aim,105,'#ff623e',null,m);m.aim=null
    }
    return
   }
   if(!m.spell&&m.role==='mage'){
    const a=nearest(m,t.heroes,315,alive)
    if(a){m.aim={...point(a),time:1.6};m.spell=5;return}
   }
   if(!m.spell&&m.role==='healer'){
    const ally=nearest(m,t.mobs,255,a=>a!==m&&a.hp>0&&a.hp<a.max)
    if(ally){heal(ally,Math.min(ally.max*.22,m.max*.5));m.spell=2.8;fx(t,'shot',m,6,'#68ff94',ally)}
   }
   if(!m.spell&&m.role==='summoner'&&m.calls<2){
    m.calls++;m.spell=6;this.spawn(t,m.calls,m);fx(t,'ring',m,55,'#ac78ff',null,m)
   }
  }else m.aim=null
  const h=(m.lure&&t.heroes.find(h=>h.id===m.taunt&&alive(h)&&near(m,h,200)))||nearest(m,t.heroes,m.role==='archer'?235:76,alive)
  if(h||m.atGate){
   if(m.shot)return
   m.shot=1.15
   if(!h){
    t.hp=Math.max(0,t.hp-Math.ceil(m.dmg*1.6))
    fx(t,'shot',m,6,'#ff7547',this.map.end)
    return
   }
   fx(t,'shot',m,3,m.role==='archer'?'#ffcd76':'#ff6656',h)
   this.strike(t,m,h,m.dmg)
   return
  }
  const line=this.map.paths[m.path]
  if(move(m,line[m.next],m.speed*(m.slow?.5:1)*(t.rush?1.55:1)))m.next++
 }
 bot(t,h,profile){
  if(h.dead)return
  if(h.points)this.command(h.id,{type:'attr',i:(h.level+h.points)%3})
  if(h.level>=3&&h.mastery===null)this.command(h.id,{type:'mastery',i:[0,2,2,1,0,2,2,2,0][h.k]})
  if(profile.curse&&!h.counter&&t.hp&&!this.pause&&(t.portal||t.ban||t.night||t.rush&&profile.research))this.command(h.id,{type:'counter',i:0})
  if(h.picks.length)this.command(h.id,{type:'talent',i:h.picks[0][0]})
  if(h.constructing)return
  if(h.hp<h.max*profile.retreat){this.command(h.id,{type:'move',...h.home});return}
  if(h.buildQueue.length)return
  const own=t.buildings.filter(b=>b.owner===h.id&&b.k<13)
  let i=profile.plan[own.length%profile.plan.length]
  if(profile.research&&own.length>=4){
   const forge=t.buildings.find(b=>b.k===13)
   const shop=t.buildings.find(b=>b.k===15)
   const planned=k=>t.heroes.some(a=>a.buildQueue.some(b=>b.k===k))
   if(!forge&&!planned(13))i=13
   else if(!shop&&t.tech[0]&&!planned(15))i=15
   else if(shop&&!shop.time&&h.gear.includes(null)&&h.gold>=220){
    const gear=[h.mastery===2?1:0,h.mastery===2?5:3,h.mastery===2?7:6]
    this.command(h.id,{type:'equip',b:shop.id,i:gear[h.gear.indexOf(null)]})
   }
   else if(forge&&!forge.time&&!forge.study){
    const next=[3,0,5,4,1,2].find(k=>!t.tech[k])
    if(next!==undefined&&h.gold>=tech[next][1])this.command(h.id,{type:'research',i:next,b:forge.id})
   }
  }
  if(!unlocked(t,i))i=0
  let site
  if(h.gold>=buildings[i][1]&&own.length<profile.max){
   for(let j=0;j<(profile.research?40:24);j++){
    const a=j*2.4+h.slot,r=136+j*8
    const {x,y}=buildSite({x:this.map.end.x+r*Math.cos(a),y:this.map.end.y+r*Math.sin(a)})
    if(blocked(this.map,t,{x,y},i))continue
    site??={x,y}
   if(!profile.research||onRoad(this.map,{x,y},110)===(i<13)){site={x,y};break}
   }
  }
  if(site)return this.command(h.id,{type:'build',i,...site})
  else if(i<13){
   const b=own.find(b=>b.level<limit(t)&&!b.time)
   if(b)this.command(h.id,{type:'upgrade',b:b.id})
  }
  if(profile.curse&&this.teams.length>1&&!h.sabotage&&h.gold>=260&&!this.pause){
   const rival=this.teams.filter(a=>a!==t&&a.hp).sort((a,b)=>b.hp-a.hp)[0]
   if(rival&&!rival.ward){
    const i=Array.from({length:4},(_,j)=>(h.slot+this.wave+j)%4).find(k=>!rival[curses[k][3]])
    if(i!==undefined)this.command(h.id,{type:'curse',team:rival.id,i})
   }
  }
  const front=[1,3].includes(this.c.layout)&&t.heroes.length>1
  const lane=t.heroes.indexOf(h)%this.map.paths.length
  const m=(front&&nearest(this.map.end,t.mobs,175,a=>visible(t,a)))||
   (front&&nearest(this.map.end,t.mobs,profile.reach+250,a=>a.path===lane&&visible(t,a)))||
   nearest(this.map.end,t.mobs,profile.reach,a=>visible(t,a))
  if(m){
   this.command(h.id,{type:'attack',i:m.id})
   for(const i of profile.spells)if((i!==2||m.boss||t.mobs.length>=5)&&near(h,m,aimed(h.k,i)?castRange(h):[7,8].includes(h.k)||h.k===5||h.k===2?310:155)&&!h.cd[i]&&h.mp>=mana[i]){
    cast(t,h,i,m,this.map);break
   }
  }else if(!near(h,h.home,55))this.command(h.id,{type:'move',...h.home})
 }
 step(){
  if(this.winners)return
  this.tick++
  const active=this.teams.filter(t=>t.hp)
  if(this.pause){
   this.pause=decay(this.pause)
   if(!this.pause){
    this.wave++
    this.count=this.remaining=Math.ceil((8+this.wave*1.35)*[.65,.85,1,1.2,1.4][this.c.difficulty])
    this.next=this.tick
   }
  }
  if(this.remaining&&this.tick>=this.next){
   for(const t of active)this.spawn(t,this.count-this.remaining)
   this.remaining--;this.next=this.tick+Math.max(3,10-Math.floor(this.wave/4))
  }
  for(const t of active){
   for(const key of ['rush','ban','night','ward'])t[key]=decay(t[key])
   if(t.portal&&!(t.portal=decay(t.portal))){
    for(let j=0;j<3;j++){
     const path=(this.wave+j)%this.map.paths.length,line=this.map.paths[path],next=line.length-2
     this.spawn(t,j,{...line[next-1],next,path,portal:true})
    }
   }
   const existing=t.buildings.length
   for(const h of t.heroes){
    if(h.bot){
     const profile=botProfiles[h.botLevel??defaultBotLevel]
     if(this.tick%profile.interval===1)this.bot(t,h,profile)
    }
    this.hero(t,h)
   }
   for(let i=0;i<existing;i++)this.structure(t,t.buildings[i])
   for(const p of t.pets){
    p.life=decay(p.life);p.shot=decay(p.shot)
    const h=t.heroes.find(h=>h.id===p.owner)
    const m=nearest(p,t.mobs,350,a=>visible(t,a))
    if(!m){if(!near(h,p,60))move(p,h,pace*175)}
    else if(!near(p,m,68))move(p,m,pace*195)
    else if(!p.shot){
     p.shot=.9;hurt(m,18+h.damage*.3+(h.k===2?bonus(h,4)*5:0),h,'pet')
     fx(t,'shot',p,3,'#b7ff99',m)
    }
   }
   t.pets=t.pets.filter(p=>p.life)
   for(const m of t.mobs){
    this.monster(t,m)
    if(m.hp<=0&&!m.escaped)this.reward(t,m)
   }
   t.mobs=t.mobs.filter(m=>m.hp>0)
   if(!t.hp)t.fall=this.tick
  }
  const live=active.filter(t=>t.hp)
  if(!live.length||this.teams.length>1&&live.length===1)this.finish()
  else if(!this.pause&&!this.remaining&&live.every(t=>!t.mobs.length&&!t.portal)){
   if(this.wave===this.c.waves)this.finish()
   else this.pause=this.c.wait
  }
 }
 finish(early=false){
  if(this.report)return
  this.report=makeReport(this,early)
  const leaders=standings(this.report).filter(r=>r.alive&&r.rank===1)
  this.winners=[...new Set(leaders.map(r=>r.team))]
 }
 snapshot(t){
  const round=Math.round
  return {tick:this.tick,wave:this.wave,pause:this.pause,remaining:this.remaining,winners:this.winners,
   scores:this.teams.map(a=>({id:a.id,hp:a.hp,kills:a.kills,breaches:a.breaches,rush:a.rush,ban:a.ban,night:a.night,portal:a.portal,ward:a.ward,players:a.heroes.map(h=>[h.name,h.level,h.deaths,h.slot])})),
   team:{...t,heroes:t.heroes.map(h=>({...h,record:undefined,x:round(h.x),y:round(h.y),hp:round(h.hp),mp:round(h.mp),picks:h.picks.slice(0,1)})),
    mobs:t.mobs.map(m=>({id:m.id,k:m.k,skin:m.skin,role:m.role,dmg:round(m.dmg),path:m.path,aim:m.aim,silence:m.silence,x:round(m.x),y:round(m.y),hp:round(m.hp),max:m.max,boss:m.boss,elite:m.elite,trait:m.trait,
     resist:m.resist,hidden:!visible(t,m),slow:!!m.slow,stun:!!m.stun,poison:!!m.poison})),
    pets:t.pets.map(p=>({id:p.id,k:p.k,life:p.life,owner:p.owner,x:round(p.x),y:round(p.y)}))}}
 }
}
