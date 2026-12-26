// A wave limit ends a match early. All parties use the same 100-wave economy.
// Unlocks count completed waves. At normal speed the build itself takes
// roughly three, five and seven more waves respectively.
export const castleStages=[
 {name:'Vorposten',wave:0,seconds:12,cost:4,plans:[0,1]},
 {name:'Burg',wave:6,seconds:150,cost:71,plans:[2,6,8,7,17,15,19,20,16]},
 {name:'Festung',wave:22,seconds:240,cost:195,plans:[9,12,13,4]},
 {name:'Zitadelle',wave:44,seconds:360,cost:391,plans:[10,11,14,3,5,18]}
]
const plan={cost:3.55,time:2,stages:castleStages,runes:52,mastery:73,breakTime:30,openingStone:0}
export const paceFor=()=>plan
export const stagesFor=()=>castleStages
export const researchWave=(t,i)=>i===1?plan.runes:i===2?plan.mastery:0
export const researchSeconds=i=>([45,75,120,45,60,75][i]??45)*plan.time
export const upgradeSeconds=level=>[0,20,30,45,60][level]*plan.time

export const phases=[
 {from:1,name:'Aufbau',hint:'Vorposten errichten, Burg ausbauen und die ersten Türme sichern.'},
 {from:16,name:'Expansion',hint:'Wirtschaft ausbauen. Ab Welle 23 deckt nur das Wachauge Geister auf.'},
 {from:36,name:'Festigung',hint:'Spezialtürme kombinieren und die Zitadelle vorbereiten.'},
 {from:61,name:'Dominanz',hint:'Meisterbau erforschen, Türme voll ausbauen und Relikte nutzen.'},
 {from:101,name:'Apokalypse',hint:'Die Zahl der Angriffsgruppen steigt bis Welle 145 auf 20. Danach steigen Leben und Schaden der Gegner schneller.'}
]
export const phaseFor=wave=>phases.findLast(p=>wave>=p.from)??phases[0]
export const apocalypseStart=phases.at(-1).from
// Keep the combat curve and experience budget of the original 100-wave game.
export const combatWave=w=>1+(w-1)*29.8/99
export const heroXpScale=3.5

// The portals already send an extra group every five waves. Let frequency
// carry most of the opening of endless play. Once the portals are at their
// maximum rate, individual monsters take over again. Keep XP on the
// original clock, independently of the selected wave limit.
export function siegeCurve(wave){
 const extra=Math.max(0,wave-apocalypseStart+1)
 const surge=Math.max(0,extra-45)
 return {
  power:combatWave(wave-.60*Math.min(extra,45)),
  health:1+.011*extra+.026*surge,
  damage:1+.010*extra+.012*surge
 }
}

export function stoneQuota(t){
 if(t.mined<4)return 3
 return t.mined<334?2:3
}

// The same percentage applies to every starting fortitude and mastery rank.
export const rescueThreshold=.30
export const keepFactor=stage=>1+.05*stage
export const teamPressure=size=>size<4?[1,1]:size<6?[.95,1]:size<9?[size===8?.875:.90,.95]:[.85,.92]
export const spawnRate=count=>count<=120?1:count<=160?.9:count<=200?.75:count<=250?.6:.4
export const recoveryGroups=w=>w>25?([0,2,1][w%25]??0):0

// A tower maze gives ground defenders a much longer firing window. Phase
// this in after the opening, independently of the actual route, so adding
// a detour always helps. Flyers and the bonus hunt use their usual stats.
export const fieldRamp=wave=>Math.min(1,Math.max(0,(wave-6)/26))
export function fieldPressure(wave,size,support,difficulty){
 // Tower fire matters more than personal melee range here. Reduce the
 // solo class discount gradually, keeping the opening identical.
 const extra=size===1?.68+.82*(1-support)/support:size===2?.45:size===3?.17:.05
 const factor=[.62,1,1.28][difficulty]
 return 1+fieldRamp(wave)*extra*factor
}

// Only small parties struggle to cover the early merge in Natternhain
// and the short final straight in Frostgeflecht. Ramp in before wave 30.
export function laneRelief(wave,size,map){
 return (map.siegeRelief??0)*Math.max(0,(4-size)/3)*Math.min(1,Math.max(0,(wave-18)/12))
}

// The denser stream already makes the first endless waves harder. Scale
// down only the extra health attributed to overlapping attacks, not base HP.
export function synergyShare(wave,size){
 if(size<3)return 1
 return .68-.18*Math.min(1,Math.max(0,(wave-100)/16))
}
