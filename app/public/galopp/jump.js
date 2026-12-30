import {ruleMs} from './timing.js'

// All boundaries are milliseconds before crossing the hurdle. The HUD
// predicts from known pace changes, only the server grades the actual crossing.
export const jump = Object.freeze({duration:760, early:640, late:125, cooldown:1100})
const perfectStart=440, perfectEnd=320, riskStart=195

// Use the same tolerance for the interpolated crossing and the trainer.
export const clearsJump=ms=>ms>=jump.late-1e-6&&ms<=jump.early+1e-6
export const jumpEnergy=grade=>grade==='perfect'?15:8

export function jumpGrade(ms){
  ms=ruleMs(ms)
  if(ms<=riskStart)return 'risk'
  return ms<=perfectStart&&ms>=perfectEnd?'perfect':'safe'
}

export function jumpPosition(ms){
  return (jump.early-ms)*100/(jump.early-jump.late)+'%'
}

export const jumpStops=[perfectStart,perfectEnd,riskStart].map(jumpPosition)
