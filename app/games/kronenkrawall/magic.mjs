import {capacity} from '../../public/kronenkrawall/champions.js'
import {health,power,towers} from '../../public/kronenkrawall/rules.js'
import {distance,edgeDistance} from '../../public/kronenkrawall/defense.js'
import {barrier} from '../../public/kronenkrawall/routes.js'
import {ability,spellStats} from '../../public/kronenkrawall/magic.js'

export function activate(g,p){
 const a=ability(p)
 p.skill=g.t+a.cooldown;p.boost=g.t+a.duration
 if(p.hero===2){p.mana=100;p.spell=g.t}
 // Equipment is an activation bonus for troops already fighting.
 const hero=g.champions[p.i]
 const home=hero?.to===p.i
 for(const u of home?[...g.groups,hero]:g.groups){
  if(u.i!==p.i||u.back||!u.n||u.eta>g.t)continue
  if(hero&&!home&&(u.to!==hero.to||distance(u,hero)>4))continue
  u.hp=Math.min(capacity(u),u.hp+a.heal)
  if(p.gear===0){
   u.vial=g.t+a.vial;u.vialDamage=a.damage;u.vialSpeed=a.haste
  }else if(p.gear===1)u.tome=g.t+a.tome
 }
}

function boost(v,k,stats,t){
 if(k===4){
  v.fury=t+stats.linger
  v.rageDamage=stats.damage;v.rageSpeed=stats.haste
 }else{
  v.guard=t+.5;v.armor=stats.armor
 }
}
function freeze(v,until){
 v.ice=Math.max(v.ice||0,until)
 v.winding=null
}
// Casts snapshot their level and position. Persistent fields use the same
// fixed host clock as combat, so late arrivals can benefit without recasting.
function pulse(g,f,here,hurt){
 const {i,to,k,stats:r}=f,p=g.players[i],target=g.players[to]
 const guard=g.champions[to]
 for(const u of guard?.to===to?[...here,guard]:here){
  if(u.back||!u.n||distance(u,f)>r.radius)continue
  const friendly=g.players[u.i]?.team===p.team
  if(!friendly){
   if(k===0)hurt(g,u,r.hit,p)
   if(k===2)freeze(u,f.end)
  }else if(k===1)u.hp=Math.min(capacity(u),u.hp+r.heal)
  else if(k===4||k===5)boost(u,k,r,g.t)
 }
 if(!target||target.out||target.dnf)return
 for(const b of target.base){
  if(!b.hp||b.k===18||edgeDistance(f,b)>r.radius)continue
  if(to===i){
   const hp=health(b.k,b.l)*(b.k===0&&g.r.mode==='siege'&&!i?g.players.length:1)
   if(k===1)b.hp=Math.min(hp,b.hp+r.heal)
   if(k===4||k===5){
    boost(b,k,r,g.t)
    if(!b.k)p[k===4?'fury':'guard']=f.end
   }
  }else if(target.team!==p.team){
   if(k===2&&towers.includes(b.k)&&power(b))freeze(b,f.end)
   if(k===3&&b.k!==20){
    const hit=health(b.k,b.l)*r.damage*(barrier(b)?r.wall:1)
    b.hp=Math.max(1,b.hp-hit)
   }
  }
 }
}
export function cast(g,p,k,to,x,y,hurt){
 const level=p.spellLevels[k],stats=spellStats(k,level)
 const field={i:p.i,to,k,x,y,level,stats,start:g.t,end:g.t+stats.duration,count:1}
 pulse(g,field,g.groups.filter(u=>u.to===to&&u.eta<=g.t),hurt)
 g.fields.push(field)
}
export function updateFields(g,battles,hurt){
 g.fields=g.fields.filter(f=>{
  if(f.end<=g.t||g.players[f.i].dnf||g.players[f.i].out)return false
  if(f.k===4||f.k===5)pulse(g,f,battles[f.to],hurt)
  else if(f.count<f.stats.pulses&&g.t>=f.start+f.count*f.stats.interval){
   pulse(g,f,battles[f.to],hurt);f.count++
  }
  return true
 })
}
