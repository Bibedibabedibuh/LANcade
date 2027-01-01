export const presets=[
  {turnTime:20,turnShots:1,turnDrive:5,turnEscape:3,turnDrops:1,turnWind:1,turnFlood:10},
  {turnTime:20,turnShots:2,turnDrive:0,turnEscape:3,turnDrops:3,turnWind:2,turnFlood:7},
  {turnTime:10,turnShots:1,turnDrive:2,turnEscape:1,turnDrops:2,turnWind:0,turnFlood:5}
]
export const presetNames=['Tactical','Chaos','Blitz']
export const defaults={combat:0,...presets[0],turnPlan:1,turnRounds:12,turnSlow:1}
const choices={
  combat:[0,1],turnTime:[0,10,15,20,25,30,45],turnShots:[1,2],turnDrive:[0,2,5,8],
  turnEscape:[0,1,3,5],turnDrops:[0,1,2,3],turnWind:[0,1,2],turnFlood:[0,5,7,10],
  turnPlan:[0,1],turnRounds:[5,7,10,12,15,20],turnSlow:[0,1]
}
export function changeRules(settings,msg){
  if(Number.isInteger(msg.turnPreset)&&presets[msg.turnPreset])Object.assign(settings,presets[msg.turnPreset])
  for(const [key,allowed] of Object.entries(choices))if(allowed.includes(msg[key]))settings[key]=msg[key]
  return settings
}
export function presetIndex(settings){
  return presets.findIndex(p=>Object.keys(p).every(k=>p[k]===settings[k]))
}
export function turnSeconds(rules,n){
  return rules.turnTime||(n<=3?25:n<=5?20:n<=8?15:10)
}
