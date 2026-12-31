import {curves,gear,levels} from './magic-data.js'
import {heroLevel,power,unlocked} from './rules.js'

export const manaCost=35
export const equipment=['Wutphiole|Rage vial','Ewiger Foliant|Eternal tome']
export const gearFiles=['rage-vial','eternal-tome']
export const forge=p=>p.base.some(b=>b.k===12&&power(b))
export const canEquip=p=>p.hero>=0&&p.age>=3&&forge(p)
const heroes=['archerQueen','grandWarden','grandWarden','royalChampion','barbarianKing','royalChampion','barbarianKing','minionPrince']
export function ability(p){
 const level=heroLevel(p),i=level-1
 const [damage,speed,duration,shield]=gear[i]
 return {level,heal:Math.round(curves[heroes[p.hero]][i]/4),duration:12+2*level,cooldown:46-level,
  damage:(damage-1)/5,haste:(speed-1)/10,vial:duration,tome:Math.round(shield*4)/4}
}
const names=['Lightning','Healing','Freeze','Earthquake','Rage','Ice Block']
export const spellColors=['#ff8434','#75f69d','#63dfff','#fbbb54','#fa83ff','#75aaff']
export function spellStats(k,level=1){
 const r=levels[names[k]][level-1]
 const radius=Math.round(r.radius*10)/10
 switch(k){
  case 0:return {radius,hit:r.damage,duration:.5}
  case 1:return {radius,heal:r.heal/2,interval:r.interval,pulses:Math.ceil(r.pulses/2),duration:6.25}
  case 2:return {radius,duration:r.freeze}
  case 3:return {radius,damage:r.buildingDamage,wall:r.preferredDamage,pulses:r.pulses,interval:r.interval,duration:r.interval*r.pulses}
  case 4:return {radius,damage:r.damageBoost/200,haste:r.speedBoost/100,duration:r.pulses*r.interval/2,linger:r.boost}
  case 5:return {radius,armor:.65+(level-1)*.15,duration:r.freeze}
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
