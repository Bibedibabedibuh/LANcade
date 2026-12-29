import {champions,returnTicks} from '../../public/thronewars/champions.js'
import {distance} from '../../public/thronewars/kingdoms.js'
import {windupTicks} from '../../public/castle/melee.js'
import {navigation} from './hero-roads.mjs'
import {strike,enchant,strength} from './abilities.mjs'
import {acquire} from './acquire.mjs'
import {heroStats} from '../../public/thronewars/hero-levels.js'
import {learn,specialize,autoSpecialize} from './hero-levels.mjs'
import {trade,shopAt,supplyBot} from './merchant.mjs'
import {bonus} from '../../public/thronewars/gear.js'

export const rangeErrors=['Keine Feinde in Reichweite.','Keine Verwundeten in Reichweite.']
const active=(w,p)=>w.units.find(u=>u.id===p.hero?.id&&u.hp)
const enemy=(w,h,id)=>id==null?null:w.units.find(v=>v.id===id&&v.hp&&v.team!==h.team)

function spawn(w,p){
  const gate=w.byId.get(p.castle).gate
  w.navigation??=navigation(w.map,w.land)
  const spot=w.spawnPoint(gate,p,true)
  if(!spot)return
  const hero=p.hero,s=champions[hero.kind],stats=heroStats(hero)
  hero.id=++w.uid
  hero.spawn=0
  hero.shop=shopAt(w,{...spot,team:p.team,hp:stats.max})
  hero.foe=hero.fort=hero.goal=null
  w.units.push({...spot,id:hero.id,owner:p.id,team:p.team,hero:hero.kind,kind:5,home:p.castle,
    max:stats.max,hp:stats.max,damage:stats.damage,range:s.range,row:s.row,race:p.race,
    level:hero.level,skillRadius:stats.radius,
    angle:Math.atan2(w.map.end.y-spot.y,w.map.end.x-spot.x),walk:0,reload:0,attack:0,
    stunned:0,hasteUntil:0,route:[],way:0})
}

function route(w,h,goal){
  h.route=w.navigation.path(h,goal)
  h.way=0
  w.players[h.owner].hero.goal=h.route.at(-1)
}

export function heroCommand(w,p,m){
  if(m.action==='recruit'){
    if(!p.heroUnlocked)return 'Verbessere zuerst ein Gebäude auf Stufe II.'
    if(p.hero)return 'Du hast bereits einen Helden gewählt.'
    if(!Number.isInteger(m.kind)||champions[m.kind]?.race!==p.race)return 'Ungültiger Held.'
    p.hero={kind:m.kind,ready:0,spawn:w.tick,id:null,xp:0,level:1,ranks:[0,0,0],
      inventory:Array(6).fill(null),drinkReady:0,shop:null}
    spawn(w,p)
    return
  }
  const h=active(w,p)
  if(m.action==='specialize'&&p.hero){
    const error=specialize(p.hero,m.branch)
    if(!error&&h)h.skillRadius=heroStats(p.hero).radius
    return error
  }
  if(!h)return 'Kein Held im Feld.'
  if(['buy','sell','equip','remove','drink'].includes(m.action))return trade(w,p,h,m)
  if(m.action==='skill')return skill(w,p,h)
  let goal,foe=null,fort=null
  if(m.action==='move'){
    const {x,y}=m
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>w.map.W||y>w.map.H)return 'Ziel außerhalb der Karte.'
    goal={x,y}
  }else if(m.action==='attack'){
    const v=enemy(w,h,m.unit)
    if(!v)return 'Dieses Ziel ist nicht mehr verfügbar.'
    foe=v.id
    goal={x:v.x,y:v.y}
  }else if(m.action==='castle'){
    const f=w.byId.get(m.to)
    if(!f?.hp)return 'Diese Burg ist gefallen.'
    if(f.team!==p.team)fort=f.id
    goal=f.gate
  }else if(m.action==='stop'){
    goal=null
  }else return 'Unbekannter Heldenbefehl.'
  h.attack=0;h.victim=null
  h.counter=null;h.retaliateUntil=0
  Object.assign(p.hero,{foe,fort,goal:null})
  if(goal)route(w,h,goal)
  else h.route=[]
}

function skill(w,p,h,bot=false){
  const hero=p.hero,s=champions[h.hero],now=w.tick
  if(h.stunned>now)return 'Dein Held ist betäubt.'
  if(hero.ready>now)return 'Die Fähigkeit lädt noch auf.'
  const friendly=['guard','heal','fury'].includes(s.effect)
  const stats=heroStats(hero)
  const nearby=w.units.filter(v=>v.hp&&distance(h,v)<=stats.radius)
  const contested=nearby.some(v=>v.team!==h.team)
  if(bot&&friendly&&s.effect!=='heal'&&!contested)return
  const targets=nearby.filter(v=>(v.team===h.team)===friendly&&
    (s.effect!=='heal'||v.hp<v.max)&&
    (!bot||strength(v,s.effect,now)<stats.power))
  if(!targets.length)return rangeErrors[friendly?1:0]
  // Bot casters reserve area skills for a group, an important opponent
  // or an emergency. Manual casts always remain the player's decision.
  if(bot&&h.hp>h.max/2&&targets.length===1){
    const v=targets[0]
    if(s.effect==='heal'&&v.max-v.hp<stats.power/2)return
    if(!friendly&&v.kind!==5&&v.kind!==4&&!v.attack&&h.hp===h.max)return
  }
  targets.sort(s.effect==='heal'?(a,b)=>(b.max-b.hp)-(a.max-a.hp):(a,b)=>distance(a,h)-distance(b,h))
  for(const v of targets.slice(0,stats.targets)){
    if(!friendly&&v.paceUntil)v.paceUntil=0
    if(s.effect==='heal'){
      w.heal(v,stats.power)
      continue
    }else if(s.effect==='ice'||s.effect==='quake'){
      v.attack=0;v.victim=null
      if(s.effect==='ice')v.stunned=Math.max(v.stunned,now+stats.duration)
      w.hit(v,stats.power,h.owner,false,h.team,h)
      v.symbol=s.effect==='ice'?'❄':'✹'
    }else{
      enchant(v,s.effect,stats.power,now+stats.duration)
      v.symbol={guard:'◆',curse:'↓',fury:'↑'}[s.effect]
    }
    v.showUntil=now+12
  }
  if(contested||s.effect==='heal')learn(w,h,5)
  hero.ready=now+stats.cooldown
  h.pulse=now+8
}

export function maintainHero(w,p,bot,computerSeat){
  if(!p.hero&&p.heroUnlocked&&computerSeat){
    const peers=w.players.filter(v=>v.team===p.team&&v.race===p.race)
    // Rotate the extra roles in larger teams as well, independent of castle count.
    const kind=3*p.race+(peers.indexOf(p)+w.heroOffset)%3
    heroCommand(w,p,{action:'recruit',kind})
  }
  if(!p.hero)return
  const hero=p.hero
  if(!hero.id&&hero.spawn<=w.tick)spawn(w,p)
  if(!bot||!hero.id)return
  const h=active(w,p)
  if(!h)return
  if(computerSeat){
    supplyBot(w,p,h)
    autoSpecialize(hero)
    h.skillRadius=heroStats(hero).radius
    const chest=w.treasure.point
    if(chest&&chest.at<=w.tick&&w.tick<chest.expires&&distance(h,chest)<500&&!h.attack&&!h.reload&&
       !w.units.some(v=>v.team===h.team&&v.kind===5&&v.id!==h.id&&distance(v,chest)<distance(h,chest))){
      if(!hero.goal||distance(hero.goal,chest)>1)heroCommand(w,p,{action:'move',x:chest.x,y:chest.y})
      return
    }
  }
  if(hero.fort!==p.target&&w.byId.get(p.target).team!==p.team)heroCommand(w,p,{action:'castle',to:p.target})
  else if(p.target===p.castle&&hero.fort!=null)heroCommand(w,p,{action:'castle',to:p.castle})
  if(hero.ready<=w.tick)skill(w,p,h,true)
}

export function advanceHero(w,h){
  const p=w.players[h.owner],hero=p.hero,s=champions[h.hero]
  if(!w.byId.get(p.castle).hp){h.hp=0;return}
  if(w.tick%10===0)w.heal(h,bonus(hero,'regen'))
  if(h.stunned>w.tick)return
  h.reload=Math.max(0,h.reload-(h.hasteUntil>w.tick?100+h.haste:100)-bonus(hero,'tempo'))
  if(h.attack){
    if(!--h.attack){
      const t=h.victim
      h.victim=null
      if(t.hp&&distance(h,t)<=s.range+(t.owners?105:10)){
        strike(w,h,t)
      }
    }
    return
  }
  const fort=w.byId.get(hero.fort),foe=enemy(w,h,hero.foe)
  if((hero.foe!=null&&!foe)||(hero.fort!=null&&!fort?.hp)){
    heroCommand(w,p,{action:'stop'})
  }
  if(h.counter&&(!enemy(w,h,h.counter)||w.tick>=h.retaliateUntil)){
    h.counter=null;h.route=[];hero.goal=null
  }
  const moving=h.way<h.route.length
  let victim
  if(foe){
    if(distance(foe,h)<=s.range)victim=foe
    else if(w.tick%5===0&&(!moving||distance(foe,hero.goal)>32))route(w,h,{x:foe.x,y:foe.y})
  }else if(!moving||fort?.hp||h.counter){
    victim=acquire(w,h)
    if(victim&&distance(h,victim)>s.range){
      // Only an idle hero may leave their post to retaliate. Manual orders win.
      if(hero.fort==null&&(!moving||h.counter)&&(h.counter!==victim.id||!moving||
          w.tick%5===0&&distance(victim,hero.goal)>32)){
        h.counter=victim.id
        route(w,h,{x:victim.x,y:victim.y})
      }
      victim=null
    }
    if(!victim&&fort?.hp&&distance(h,fort)<=s.range+105)victim=fort
  }
  if(victim){
    if(h.counter){h.counter=null;h.route=[];hero.goal=null}
    if(victim.paceUntil)victim.paceUntil=0
    h.angle=Math.atan2(victim.y-h.y,victim.x-h.x)
    if(!h.reload){
      h.victim=victim;h.attack=windupTicks(h.row,false);h.reload=s.reload*100
    }
    return
  }
  const point=h.route[h.way]
  if(!point)return
  const d=Math.min(10+bonus(hero,'speed'),distance(h,point))
  h.angle=Math.atan2(point.y-h.y,point.x-h.x)
  const next={x:h.x+Math.cos(h.angle)*d,y:h.y+Math.sin(h.angle)*d}
  // Crowded gates can push a hero off the computed path.
  if(!w.navigation.open(next)){
    route(w,h,hero.goal)
    return
  }
  h.x=next.x;h.y=next.y;h.walk+=d
  if(distance(h,point)<.1&&++h.way===h.route.length)hero.goal=null
}

export function fallenHero(w,h){
  const hero=w.players[h.owner].hero
  hero.spawn=w.tick+returnTicks
  hero.shop=null
  hero.id=hero.goal=hero.foe=hero.fort=null
}

