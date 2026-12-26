// World units, independent of camera zoom. The navigation footprint is the
// solid part of a sprite, excluding weapon tips and the wings of flying units.
export const heroSize=25.5
export const mobSize=24
export const unitSize=(a,kind)=>kind===0?heroSize:a.titan!=null?84+3*(a.meals??0):a.boss||a.champion!=null?51:a.brood?Math.round(mobSize*.75):a.elite?30:mobSize
export const heroRadius=15,mobRadius=12
export const bodyRadius=a=>a.boss?19:a.skills?heroRadius:a.elite?14:mobRadius
export const flightHeight=12
export const torsoHeight=a=>Math.round(unitSize(a,a.skills?0:1)*.375)+(a.role==='air'?flightHeight:0)

// Keep ranged weapons and aimed spells on the same scale for both sides.
// The original distances were tuned for a 46-unit standard enemy.
export const shotRange=value=>Math.round(value*mobSize/46)
export const knightReach=heroRadius+mobRadius+Math.round(heroSize*.43)
export const warriorReach=knightReach-2
export const petReach=mobSize+Math.round(mobSize*.42)
export function enemyRange(a){
 if(a.raid===2)return 410
 if(a.raid===1)return 290
 if(a.role==='archer')return shotRange(235)
 if(a.k===4||a.role==='mage')return shotRange(76)
 return bodyRadius(a)+heroRadius+Math.round(unitSize(a,1)*.375)
}
