// Paired courses and rosters. Report both the finish spread and the time
// of the fastest rider so slowing the leaders never looks like a win.
import {race,tick} from '../app/games/hoehenrausch/race.mjs'
import {HZ} from '../app/public/hoehenrausch/rules.js'

import {duels,sprintDuel} from './hoehenrausch-routes.mjs'

// --sprint covers every ordered pair of seats for each duration. The
// normal mixed-skill benchmark below also rotates the whole roster.
if(process.argv.includes('--sprint')){
  for(let n=2;n<=12;n++)for(const seconds of [60,90]){
    let safe=0,risk=0,tie=0
    for(const match of duels(n)){
      const {win}=sprintDuel(n,seconds,match)
      if(win>0)safe++
      else if(win<0)risk++
      else tie++
    }
    const percent=(100*(safe+tie/2)/(safe+risk+tie)).toFixed(1)
    console.log(n,seconds,{safe,risk,tie,percent})
  }
}else mixed()

function mixed(){
  for(const count of [2,6,12]){
    const trials=Math.ceil(20/count)*count
    const roster=Array.from({length:count},(_,i)=>({id:'s'+i,bot:i===0?2:(i-1)%3}))
    for(const assist of [0,1,2]){
      let spread=0,first=0,slow=0,missed=0,drafts=0
      for(let i=1;i<=trials;i++){
        const offset=(i-1)%count
        const seats=roster.slice(offset).concat(roster.slice(0,offset))
        const g=race(seats,i*432194,{assist})
        while(!g.done)tick(g)
        const times=g.players.map(p=>(p.finish??g.end)/HZ)
        first+=Math.min(...times)
        spread+=Math.max(...times)-Math.min(...times)
        slow+=times[g.players.findIndex(p=>p.id===roster[1].id)]
        missed+=g.players.filter(p=>p.finish==null).length
        drafts+=g.players.reduce((n,p)=>n+p.drafts,0)
      }
      const avg=n=>(n/trials).toFixed(2)
      console.log(count,['Aus','Normal','Party'][assist],{first:avg(first),spread:avg(spread),slow:avg(slow),missed,drafts})
    }
  }
}
