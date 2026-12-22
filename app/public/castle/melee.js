import {combatSkin} from './reinforcements.js'
const heroRows=[0,1,2,3,4,5,28,29,30]
const mobRows=[6,7,24,25,26,27,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23]
export function spriteRow(a,kind){
 if(kind===0)return heroRows[a.k]
 if(kind===1)return a.role==='healer'?31:mobRows[combatSkin(a.skin)]
 return a.k // Companions use knight, druid and skeleton poses.
}

// Each entry lists the wind-up poses, followed by the contact pose.
// The server advances one pose per 100 ms tick and confirms contact.
const normal=[5,6,7,8]
const sequences={
 7:[5,6,9],8:[5,6],9:[5,6,8],10:[5,6,7],
 14:[0,2,4],16:[0,5,6],17:[0,5,6],22:[0,5,6],23:[0,5,6],25:[0,5,6],
 27:[5,6,7]
}
export const meleeFrames=row=>sequences[row]??normal
export const windupTicks=(row,fast)=>Math.max(1,meleeFrames(row).length-1-(fast?1:0))
// Some sheets interleave the death sequence with the walk cycle.
const gait=[1,2,3,4]
const steps={7:[2,5,8,10],8:[5,6,5,8],14:[0,2,4,5]}
export const walkingPose=(row,phase)=>(steps[row]??gait)[Math.floor(phase)%4]
