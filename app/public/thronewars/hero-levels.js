import {champions} from './champions.js'
import {bonus} from './gear.js'

// Cumulative thresholds. Five points cannot buy all nine upgrades.
export const thresholds=[0,10,55,120,215,340]
export const rankLimit=3
export const waveLimit=40
export const nextLevel=hero=>thresholds[hero.level]
export const points=hero=>hero.level-1-hero.ranks.reduce((a,b)=>a+b,0)

const skills={
  guard:{base:40,step:5,power:'Schutz',unit:' %',duration:60,extra:'Dauer',gain:10},
  ice:{base:32,step:10,power:'Schaden',unit:'',duration:15,extra:'Betäubung',gain:3},
  heal:{base:75,step:15,power:'Heilung',unit:' LP',extra:'Ziele'},
  quake:{base:65,step:15,power:'Schaden',unit:'',extra:'Radius'},
  curse:{base:45,step:5,power:'Schwächung',unit:' %',duration:70,extra:'Dauer',gain:10},
  fury:{base:40,step:5,power:'Verstärkung',unit:' %',duration:60,extra:'Ziele'}
}
export function heroStats(hero){
  const s=champions[hero.kind],skill=skills[s.effect]
  const [power,extra,tempo]=hero.ranks,factor=1+.04*(hero.level-1)
  return {
    max:Math.round(s.max*factor)+bonus(hero,'hp'),damage:Math.round(s.damage*factor)+bonus(hero,'damage'),
    power:skill.base+skill.step*power,cooldown:s.cooldown-20*tempo-bonus(hero,'cooldown'),
    radius:s.radius+(s.effect==='quake'?25*extra:0)+bonus(hero,'radius'),
    targets:6+(['heal','fury'].includes(s.effect)?extra:0),
    duration:(skill.duration??0)+(skill.gain??0)*extra
  }
}
const time=t=>String(t/10).replace('.',',')+' s'
export function skillText(hero){
  const {power,targets,duration,radius}=heroStats(hero)
  switch(champions[hero.kind].effect){
    case 'guard':return 'Du und bis zu '+(targets-1)+' Verbündete erleiden '+time(duration)+' lang '+power+' % weniger Schaden.'
    case 'ice':return 'Trifft bis zu '+targets+' Gegner für je '+power+' Schaden und betäubt sie '+time(duration)+' lang.'
    case 'heal':return 'Heilt bis zu '+targets+' verwundete Verbündete um je '+power+' LP, dich eingeschlossen.'
    case 'quake':return 'Trifft bis zu '+targets+' Gegner im Radius '+radius+' für je '+power+' Schaden und unterbricht ihren Angriff.'
    case 'curse':return 'Bis zu '+targets+' Gegner verursachen '+time(duration)+' lang '+power+' % weniger Angriffsschaden.'
    case 'fury':return 'Du und bis zu '+(targets-1)+' Verbündete verursachen '+time(duration)+' lang '+power+' % mehr Angriffsschaden.'
  }
}
export function upgrades(hero){
  const s=skills[champions[hero.kind].effect]
  const current=heroStats(hero)
  const extra=s.gain?v=>time(v.duration):champions[hero.kind].effect==='quake'?v=>v.radius:v=>v.targets
  return [[s.power,v=>v.power+s.unit],[s.extra,extra],['Abklingzeit',v=>time(v.cooldown)]].map(([label,format],i)=>{
    const ranks=hero.ranks.slice(),rank=ranks[i]++
    const next=rank<rankLimit?format(heroStats({...hero,ranks})):null
    return {label,rank,current:format(current),next}
  })
}
