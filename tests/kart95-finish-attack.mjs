import {makeRace,step} from '../app/games/kart95/race.mjs'
import {allItems,GAS} from '../app/public/kart95/track.js'

export function finishAttack(track,mirror,delay){
  const seats=Array.from({length:4},(_,i)=>({id:'seat'+i,name:'Kart'+i,driver:i,profile:0,online:true}))
  const settings={mode:'race',track,cc:1,laps:1,enabled:allItems,mirror}
  const r=makeRace(seats,settings)
  const [a,b,c,d]=r.players
  r.tick=600
  const flip=mirror?-1:1
  for(const [p,s] of [[a,-85],[b,-.05],[c,-32],[d,-.05]]){
    const side=p===d?6:p===b?-6:0
    Object.assign(p,r.road.at(s,side),{s:r.road.length+s,side,gate:4,linePass:0,v:p===c?0:25,dir:-flip*Math.PI/2,heading:-flip*Math.PI/2})
    if(p===b||p===d)p.y=(r.road.art.finish[1]-512+.125)*.4*flip
  }
  r.objects.push({kind:12,owner:a.n,x:b.x,y:b.y,s:b.s,lock:b.n,age:95,life:delay+1})
  const inputs=new Map(seats.map(p=>[p.id,{keys:p.id===c.id?0:GAS}]))
  function packet(){
    return structuredClone({type:'state',state:{phase:'running',settings,hostId:b.id,players:r.players,tick:r.tick,
      available:'1'.repeat(r.pickups.length),objects:r.objects,end:r.end,heat:0,round:1,revision:r.tick}})
  }
  step(r,inputs)
  // One simulation step remains before both front karts cross.
  const before=packet()
  step(r,inputs)
  const crossing=packet()
  for(let i=0;i<15;i++)step(r,inputs)
  const warning=packet()
  for(let i=0;i<50;i++)step(r,inputs)
  return [before,crossing,warning,packet()]
}


