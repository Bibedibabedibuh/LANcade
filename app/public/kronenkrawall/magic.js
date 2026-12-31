import {profile} from './champions.js'
import {curves,gear,levels} from './magic-data.js'
import {heroLevel,power,unlocked} from './rules.js'

export const manaCost=35
export const equipment=['Wutphiole|Rage vial','Ewiger Foliant|Eternal tome']
export const gearFiles=['rage-vial','eternal-tome']
export const forge=p=>p.base.some(b=>b.k===12&&power(b))
export const canEquip=p=>p.hero>=0&&p.age>=3&&forge(p)
export function ability(p){
 const level=heroLevel(p),i=level-1
 const skin=profile(p).skin,kit=gear[i],secondary=kit[skin]
 const primary=['king','warden'][p.gear]??skin
 const active=kit[primary],base=curves[skin][i]
 const heal=base+active.heal+(secondary.puppet?.heal??secondary.gem??0)
 return {level,skin,primary,base,heal,active,puppet:secondary.puppet,life:secondary.life,
  duration:active.duration,cooldown:46-level,vial:kit.king,tome:kit.warden}
}
const names=['Lightning','Healing','Freeze','Earthquake','Rage','Ice Block']
export const spellColors=['#ff8434','#75f69d','#63dfff','#fbbb54','#fa83ff','#75aaff']
export function spellStats(k,level=1){
 const r=levels[names[k]][level-1]
 const common={radius:r.radius,delay:r.delay,interval:r.interval,pulses:r.pulses,duration:(r.pulses-1)*r.interval}
 switch(k){
  case 0:return {...common,hit:r.damage,duration:r.stun}
  case 1:return {...common,heal:r.heal,heroScale:r.heroScale}
  case 2:return {...common,duration:r.freeze}
  case 3:return {...common,damage:r.buildingDamage,wall:r.preferredDamage}
  case 4:return {...common,damage:r.damageBoost/100,speed:r.speedBoost/8,preferred:r.speedBoost2/8,
   heroScale:r.heroScale,heroSpeed:r.heroSpeed,linger:r.boost,duration:r.pulses*r.interval}
  case 5:return {...common,protection:r.protection,duration:r.freeze}
 }
}
export function upgrade(p,k){
 if(!unlocked(p,'spell',k))return
 const level=p.spellLevels[k]
 if(level>=3)return
 const row=levels[names[k]][level]
 const gold=5*Math.round((50+Math.cbrt(row.cost)*.65+level*15)/5)
 const wood=30+20*level,age=level+2
 return {gold,wood,age,level:level+1,ready:p.age>=age&&forge(p)&&p.gold>=gold&&p.wood>=wood}
}
export function viable(s,p,k,to){
 const target=s.players[to]
 if(target?.out||target?.dnf)return false
 if(k===3&&(!target||target.team===p.team))return false
 return to===p.i||s.groups.some(u=>u.to===to&&u.i===p.i&&u.n&&!u.back&&u.eta<=s.t)
}
