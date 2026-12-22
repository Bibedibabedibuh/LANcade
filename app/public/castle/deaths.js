import {reinforcements} from './reinforcements.js'

// Match the actual skin, including bonus waves, summons and named leaders.
// Pitch offsets are in semitones, before the small per-play variation.
const skins=[
 ['orc',0],['bones',0],['fiend',-1],['claw',1],['fiend',0],
 ['guard',0],['imp',0],['ogre',0],['troll',0],['rot',0],
 ['wisp',0],['lich',0],['fang',-1],['fiend',2],['fang',1],
 ['claw',-1],['wing',0],['fiend',1],['guard',2],['mage',0],
 ['claw',3],['fang',-4]
]
const packs={
 gnoll:['fang',2],berserker:['orc',1],ogre:['ogre',1],boar:['claw',0],
 twin:['ogre',-1],iron:['ogre',-2],axeman:['orc',-1],bonecaller:['lich',-2],
 blade:['guard',-1],thrower:['troll',1],ballista:['siege',0],mage:['mage',1]
}
const pools={bones:['skeleton-death','fall-bones'],human:['hdead'],warlock:['odead']}
for(const [group] of [...skins,...Object.values(packs)])pools[group]??=['fall-'+group+'1','fall-'+group+'2']
pools.orc.push('odead')
export const deathSamples=Object.values(pools).flat()

export function deathProfile(event,victim){
 if(event.type==='bones')return ['bones',0]
 if(event.deathSkin!=null)return packs[reinforcements[event.deathSkin]?.id]??skins[event.deathSkin]
 if(event.type!=='blood')return
 if(victim?.row===7)return ['bones',0]
 if(victim?.hero)return [victim.k===2?'warlock':'human',0]
 return event.owner!=null?['human',0]:['orc',0]
}

export function deathPicker(){
 const previous=new Map()
 return ([group,offset],boss)=>{
  const clips=pools[group],last=clips.length>1?previous.get(group):undefined
  let index=Math.floor(Math.random()*(clips.length-(last===undefined?0:1)))
  if(last!==undefined&&index>=last)index++
  previous.set(group,index)
  const semitones=offset+(Math.random()*2-1)-(boss?2:0)
  return {id:clips[index],rate:2**(semitones/12)}
 }
}
