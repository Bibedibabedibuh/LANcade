import {heroFirst} from './balance-data.js'
import {profiles,journey} from './magic-data.js'
import {heroLevel,units} from './rules.js'

// The five LAN tiers use the imported source levels 1, 5, 10, 15 and 20.
const roles=[0,1,2,3,1,3,2,4]
const byLevel=roles.map((profile,hero)=>{
 const [skin,speed,reach,ms,air,targets,rows]=profiles[profile]
 return rows.map(([hp,dps],i)=>{
  const interval=ms/1000
  const tank=hero===1||hero===4
  return {skin,level:i+1,air,targets,interval,first:heroFirst[profile]/1000,range:reach/100,
   speed:speed/100,max:hp,dps,hit:dps*ms/1000,
   // Matching conventional weapon class for projectile, sound and route selection.
   k:air?10:tank?0:profile===2?8:2}
 })
})
export const profile=p=>byLevel[p.hero]?.[heroLevel(p)-1]
export const canHeal=u=>!!u.stats||!units[u.k][15].noHeal
export const capacity=u=>u.stats?.max??u.n*(u.summon?.hp??units[u.k][5])
export const questStars=Math.ceil(journey/5)
export const recovery=speed=>Math.round(15+speed.travel*1.5)

