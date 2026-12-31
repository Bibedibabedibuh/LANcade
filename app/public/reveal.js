// All placements appear together. The server confirms when the scoring
// bonuses and the final result are visible.
export const baseMs=1600,bonusMs=1900
export const scoringAward=award=>!award.honor&&Number.isFinite(award.points)&&award.points!==0

export function showStep(count,awards,elapsed,step=0){
  if(elapsed<0)return {from:count,paid:0,done:false}
  const scored=awards.some(scoringAward)
  return {from:0,paid:scored?Math.min(step,awards.length):awards.length,done:!scored||step>awards.length}
}
