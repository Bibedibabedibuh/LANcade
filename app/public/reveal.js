// All placements appear together. The server confirms when the scoring
// bonuses and the final result are visible.
export const baseMs=7600,bonusMs=10000,sessionFinalMs=10000
export const baseReadMs=2200,bonusReadMs=3000
export const scoringAward=award=>!award.honor&&Number.isFinite(award.points)&&award.points!==0
export const placementDuration=count=>baseMs+Math.max(0,count-4)*350
export const bonusDuration=count=>bonusMs+Math.min(8,Math.max(0,count-2))*400

export function showStep(count,awards,elapsed,step=0){
  if(elapsed<0)return {from:count,paid:0,done:false}
  const scored=awards.some(scoringAward)
  return {from:0,paid:scored?Math.min(step,awards.length):awards.length,done:!scored||step>awards.length}
}
