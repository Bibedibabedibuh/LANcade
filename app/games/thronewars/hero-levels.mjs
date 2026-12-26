import {distance,waveTicks} from '../../public/thronewars/kingdoms.js'
import {heroStats,nextLevel,points,rankLimit,waveLimit} from '../../public/thronewars/hero-levels.js'

export function learn(w,h,amount){
  if(!h.hp||!w.byId.get(h.home).hp)return
  const p=w.players[h.owner],hero=p.hero
  if(hero.id!==h.id||!nextLevel(hero))return
  const wave=Math.floor(w.tick/waveTicks)
  if(h.earnedWave!==wave){h.earnedWave=wave;h.earned=0}
  const gain=Math.min(amount,waveLimit-h.earned)
  h.earned+=gain
  hero.xp+=gain
  while(nextLevel(hero)&&hero.xp>=nextLevel(hero)){
    const threshold=nextLevel(hero)
    hero.level++
    if(!nextLevel(hero))hero.xp=threshold
    const stats=heroStats(hero)
    // Keep existing wounds. A level up does not heal the hero to full.
    h.hp+=stats.max-h.max
    h.max=stats.max;h.damage=stats.damage;h.level=hero.level
    h.levelled=w.tick+16
  }
}

// The killing team shares credit locally, regardless of who landed the last hit.
export function battleCredit(w,target,team,damage){
  if(team==null||team===target.team||(!target.owners&&target.hp))return
  for(const h of w.units){
    if(h.kind!==5||h.team!==team||!h.hp||distance(h,target)>360)continue
    if(!target.owners)learn(w,h,target.kind===5?20:10)
    else{
      h.siege=(h.siege||0)+damage
      const chunks=Math.floor(h.siege/50)
      h.siege%=50
      if(chunks)learn(w,h,chunks*5)
    }
  }
}

export function train(w){
  for(const h of w.units){
    if(h.kind===5&&h.hp&&w.units.some(v=>v.kind!==5&&v.hp&&v.team===h.team&&distance(h,v)<=360))learn(w,h,5)
  }
}
export function specialize(hero,branch){
  if(!Number.isInteger(branch)||branch<0||branch>=hero.ranks.length)return 'Unbekannter Ausbau.'
  if(hero.ranks[branch]>=rankLimit)return 'Maximaler Rang erreicht.'
  if(points(hero)<1)return 'Kein Ausbaupunkt verfügbar.'
  hero.ranks[branch]++
}
export function autoSpecialize(hero){
  // Vary the emphasis by hero. Prefer an extra target for healers and a longer stun for mages.
  const path=[[0,1,0,2,0],[1,0,2,1,0],[1,0,2,0,2],[1,0,0,1,2],[0,2,1,0,1],[1,2,0,0,2]][hero.kind]
  while(points(hero)>0){
    const first=path[hero.level-1-points(hero)]
    const branch=hero.ranks[first]<rankLimit?first:hero.ranks.findIndex(r=>r<rankLimit)
    specialize(hero,branch)
  }
}
