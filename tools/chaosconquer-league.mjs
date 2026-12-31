// Run from the repository root with Node. Uses the real simulation, no lobby,
// timers, disconnected human profiles, or persistent player results.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {writeFileSync,mkdirSync} from 'node:fs'
import {match,tick} from '../app/games/chaosconquer/world.mjs'
import {startingOrder} from '../app/public/chaosconquer/rules.js'

function schedules(n,suite){
 const all=Array(n).fill(1)
 const runs=[],seen=new Set()
 function series(levels,minutes,team=false){
  const list=levels.map((bot,i)=>({id:'sim-'+i,bot,online:true,...team&&{team:i%2}}))
  for(let turn=0;turn<n;turn++){
   const seats=startingOrder(list,team?'teams':'ffa',turn)
   const key=minutes+':'+seats.map(p=>p.bot+'-'+(p.team??'')).join(',')
   if(seen.has(key))continue
   seen.add(key)
   runs.push({seats,turn,minutes})
  }
 }
 if(suite==='screen'){
  for(const k of [1,0,2])series(all.map(()=>k),4)
  series([2,...all.slice(1)],4)
  series([0,...all.slice(1)],4)
  series(all.map((_,i)=>i%3),4)
 }else if(suite==='check'){
  series([1,...all.slice(1).map(()=>2)],8)
  series(all.map((_,i)=>i%3===0?2:i%3===1?0:1),8)
  if(n===2)series([1,0],8)
 }else if(suite==='long'){
  // All level combinations for the two smallest maps. In larger groups,
  // rotate an easy and a hard opponent among normal crews.
  if(n<=3){
   for(let j=0;j<3**n;j++)series(all.map((_,i)=>Math.floor(j/3**i)%3),12)
  }else series([2,0,...all.slice(2)],12)
 }else if(suite==='verify'){
  if(n===2){
   // Cross every ordered difficulty pairing with both initial tie priorities.
   for(const minutes of [4,8,12])for(let a=0;a<3;a++)for(let b=0;b<3;b++){
    const seats=[a,b].map((bot,i)=>({id:'sim-'+i,bot,online:true}))
    for(const turn of [0,1])runs.push({seats,turn,minutes})
   }
  }else{
   // Six additional mixed lineups, rotated through all seats.
   for(const [minutes,front] of [[4,[2,2]],[4,[0,2,2]],[8,[0,2,0]],
     [8,[2,1,2,0]],[12,[2,0,2]],[12,[0,0,2,2]]]){
    series([...front,...all].slice(0,n),minutes)
   }
  }
 }else if(suite==='audit'&&n>=5){
  // Separate final check with different neighbours at the same limits.
  for(const [minutes,front] of [[4,[0,0]],[4,[2,1,0,2]],[8,[0,2,2,0]],
    [8,[2,0,0]],[12,[2,1,0,0]],[12,[0,2,2,2]]]){
   series([...front,...all].slice(0,n),minutes)
  }
 }else if(suite==='teams'&&n>=3){
  series(all,4,true)
 }else if(suite==='quick'){
  for(const k of [1,0,2])series(all.map(()=>k),4)
 }
 return runs
}
function run({seats,turn,minutes}){
 const g=match(seats,minutes,turn),n=seats.length
 const stats=g.players.map(p=>({bot:p.bot,team:p.team,early:0,mill:0,press:0,garage:0,attacked:0}))
 while(!g.done){
  tick(g)
  const m=g.mill.owner
  if(m<n)stats[m].mill++
  for(let i=0;i<n;i++){
   const p=stats[i]
   if(g.tick===1200)p.early=g.players[i].seconds
   if(!p.press&&g.sites[i+n].owner===i)p.press=g.tick
   if(!p.garage&&g.sites[i+2*n].owner===i)p.garage=g.tick
   if(!p.attacked&&(g.homes[i].hp<1500||g.homes[i].cap))p.attacked=g.tick
  }
 }
 for(const [i,p] of g.players.entries()){
  const tied=g.standings.filter(r=>r.rank===p.rank).length
  Object.assign(stats[i],{rank:p.rank+(tied-1)/2,win:p.rank===1?1/tied:0,seconds:p.seconds,out:p.out,kills:p.kills,caps:p.caps})
 }
 return {n,turn,minutes,ticks:g.tick,reason:g.reason,stats}
}
if(!isMainThread){
 for(const task of workerData){
  const result=run(task.game)
  parentPort.postMessage({id:task.id,result})
 }
}else{
 const [name='current',suite='screen',...sizes]=process.argv.slice(2)
 if(!['screen','check','teams','long','quick','verify','audit'].includes(suite)||!/^[a-z0-9-]+$/i.test(name))throw Error('Use name and screen, check, teams, long, quick, verify or audit')
 const start=Date.now(),jobs=[]
 const counts=sizes.length?sizes.map(Number):Array.from({length:11},(_,i)=>i+2)
 for(const n of counts.sort((a,b)=>b-a))for(const game of schedules(n,suite))jobs.push({id:jobs.length,game})
 if(!jobs.length)throw Error('No matches scheduled')
 const buckets=Array.from({length:Math.min(14,Math.max(1,availableParallelism()-2),jobs.length)},()=>[])
 jobs.forEach((job,i)=>buckets[i%buckets.length].push(job))
 const results=[],file='out/chaosconquer/'+name+'-'+suite+'.json'
 mkdirSync('out/chaosconquer',{recursive:true})
 let done=0
 await Promise.all(buckets.map(workerData=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL(import.meta.url),{workerData})
  w.on('message',({id,result})=>{
   results[id]=result
   if(++done%20===0||done===jobs.length){
    console.log(file,done+'/'+jobs.length,Math.round((Date.now()-start)/1000)+'s')
    writeFileSync(file,JSON.stringify(results))
   }
  })
  w.on('error',reject);w.on('exit',code=>code?reject(Error('worker '+code)):resolve())
 })))
}
