import {combatSkin} from './reinforcements.js'
const heroRows=[0,1,2,3,4,5,28,29,30]
const mobRows=[6,7,24,25,26,27,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23]
export function spriteRow(a,kind){
 if(kind===0)return heroRows[a.k]
 if(kind===1)return a.role==='healer'?31:mobRows[combatSkin(a.skin)]
 return a.k // Companions use knight, druid and skeleton poses.
}

// Wind-up length is a combat rule. Visual frames are shared across costumes,
// even when a short attack spans just one server tick.
const short=new Set([8])
const medium=new Set([7,9,10,14,16,17,22,23,25,27])
export const windupTicks=(row,fast)=>Math.max(1,(short.has(row)?1:medium.has(row)?2:3)-(fast?1:0))
export const windupPose=(age,ticks,alpha)=>5+Math.min(2,Math.max(0,Math.floor(3*(age+alpha)/ticks)))
export const walkingPose=(row,phase)=>1+Math.floor(phase)%4
