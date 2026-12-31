export const W=464,H=360, length=3600
export const levelNumber=stage=>String(stage+1).padStart(2,'0')
export const countdown=3
export const secondsRemaining=(settings,time)=>settings.mode==='survival'?Infinity:Math.max(0,settings.minutes*60-time-1e-8)
export const reserveInterval=120, spectatorCooldown=30
// A respawn already paid for counts as the current ship, even during its countdown.
export function livesLeft(p,time){
  if(p.outAt!=null)return 0
  const expired=Math.floor((Math.max(0,time)+1e-8)/reserveInterval)
  return Math.max(1,3-p.deaths.length-expired)
}
export const waveDistance=180,cashPoints=350
export const warpDuration=.55,railMuzzle=16,railDuration=.25
export const throttle=y=>1+Math.min(1,Math.max(-1,(180-y)/160))*.2
export const speedPercent=speed=>Math.floor(100*speed+1e-8)
export function speedBonus(mode,speed){
  if(mode!=='score'&&mode!=='team')return 0
  const percent=speedPercent(speed)
  return percent>=115?10:percent>=105?5:0
}
export const ships=[
  {name:'Viper',hp:100,speed:178,gun:0,skill:'Raketenfächer',info:'Allrounder · Plasma'},
  {name:'Phantom',hp:75,speed:221,gun:1,skill:'Impulssprung',info:'Abfangjäger · Laser'},
  {name:'Titan',hp:145,speed:142,gun:2,skill:'Breitseite',info:'Panzerjäger · Streufeuer'}
]
export const guns=['Plasma','Laser','Streufeuer']
export const weaponLevels=5,maxNova=5
// Indexed by earned upgrades. The base gun is already level 1.
export const plasmaPorts=[[-6,6],[-6,6],[-7,0,7],[-9,-3,3,9],[-10,-3,3,10]]
export const laserPorts=[[-4,4],[-4,4],[-4,4],[-7,0,7],[-9,0,9]]
export const laserLength=[21,34,34,34,48]
export const spreadCount=[3,5,5,7,9]
export const primaryRadius=[
  [2,3,3,3,4],
  [2,2,3,3,4],
  [2,2,3,3,3]
]
// Slot 2 already fires at level one. Only earned upgrades can be lost or stolen.
export const upgradeLimit=slot=>slot===1?weaponLevels-1:slot===5?maxNova:3
export const upgrades=['Tempo','Waffe','Heck','Drohne','Lenkraketen','Nova']
export const upgradeName=(p,slot)=>slot===1?guns[p.weapon]:upgrades[slot]
export const upgradeValue=(p,slot)=>slot===5?p.nova:p.up[slot]
export const salvageSeconds=8,fullUpgradePoints=250
export const seekerKind=9
export const seekerInterval=[0,3,2.5,2]
export const attacks=['Spiegelung','Waffenstörung','Verstärkung','EMP','Diebstahl','Schatten','Lenkrakete','Magnetstörung','Schwere Fracht','Schrottregen','Fehlzündung']
export const debuffDuration=[10,10,0,10,0,10,0,10,10,10,10]
export const finaleDuration=1.65
export const openSpace=stage=>stage===8||stage===9
export const trackingTime=1.6
// Offsets for the two destructible components, in world pixels.
export function mount(stage,side,age){
  const pulse=Math.sin(age*2.7)
  switch(stage){
    case 1:return [side*(56+4*pulse),20+5*pulse]
    case 2:return [side*51,-8+3*pulse]
    case 3:return [side*58*Math.cos(age*.72),side*49*Math.sin(age*.72)]
    case 4:return [side*59,-24+4*pulse]
    case 5:return [side*(54+4*pulse),14+7*pulse]
    case 6:return [side*63,-14+5*pulse]
    case 7:return [side*47,8+4*pulse]
    case 8:return [side*52,side*21]
    case 9:return [side*(62+7*pulse),22*Math.sin(age*1.35)*side]
    default:return [side*65,8]
  }
}
export const vanguard=['Sable-7','Rotklaue','Fanglicht','Vesper','Reifzahn','Dornenkuss','Glutwind','Pulsjäger','Korsar VX','Nadir']
export const levels=[
  ['Orbital Assault','Aegis IX','#60ceff','#122e58'],
  ['Crimson Canyon','Kharax','#ff9953','#542523'],
  ['Neon Abyss','Noxmaul','#29e1d9','#063145'],
  ['Iron Cathedral','Sanctum Zero','#e7ba75','#383d48'],
  ['Frozen Horizon','Iskaryon','#abe8ff','#30567a'],
  ['Toxic Genesis','Belladonna Rex','#b3e955','#184334'],
  ['Solar Inferno','Heliovar','#ffc645','#752715'],
  ['Bio Infestation','Pulsar Mortis','#ff7187','#591834'],
  ['The Armada','Imperatrix','#afadff','#292849'],
  ['Event Horizon','Der Nullgott','#e588ff','#3e1b5b']
]
export const modes={
  score:['Score Attack','Sammle die meisten Punkte durch Abschüsse und Boni.'],
  survival:['Survival','Drei Leben. Alle zwei Minuten verfällt ein Ersatzleben. Wer zuletzt übrig bleibt, gewinnt. Solo zählt die Überlebenszeit.'],
  team:['Team Battle','Die Gesamtpunkte deines Geschwaders zählen.'],
  boss:['Boss Rush','Besiege möglichst viele Bosse. Bei Gleichstand zählen Punkte.'],
  sabotage:['Sabotage','Doppelte Laderate und 300 Punkte pro Störangriff.']
}
export const difficulties=['Gemütlich','Konsole','Veteran','Bullet Hell']
export function canLaunch(rows,mode){
  return rows.length>0&&(mode!=='team'||new Set(rows.map(p=>p.team)).size===2)
}
export {botLevels as ai} from '../bot-levels.js'
export const catchup=['Aus','Bessere Beute','Sabotage nach Rang','Beides']
// A leader has four times the weight of the last pilot. Ties share weight.
export function sabotageTarget(rows,roll){
  if(!rows.length)return
  const last=Math.max(...rows.map(p=>p.rank))
  const weights=rows.map(p=>1+3*(last-p.rank)/Math.max(1,last-1))
  let ticket=roll*weights.reduce((a,b)=>a+b,0)
  return rows.find((p,i)=>(ticket-=weights[i])<0)
}
export const defaults={mode:'score',minutes:5,respawn:3,difficulty:1,catchup:3,stage:0}
export const colors=['#50e5ff','#ff9941','#b497ff','#ff7076','#67ed79','#ffdf53','#739fff','#ff78d5','#c6eb56','#edf4ff','#d39e81','#39e6ba']
// Older snapshots and local simulations may use a slot index.
export function pilotColor(p){
  return typeof p?.color==='string'?p.color:colors[p?.color??p?.slot]
}
