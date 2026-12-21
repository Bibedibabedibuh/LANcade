// Run from the repository root. Optional args: output JSON, scale, seed, simulation directory.
// Each worker runs independent, deterministic full games, using the real movement clock.
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const [file='out/cableclash/balance.json',scale='1',base='2601',dir='app/games/cableclash']=process.argv.slice(2)
const {createRound,advance}=await import(pathToFileURL(resolve(dir,'simulation.mjs')))
function random(seed){
  let state=Math.imul(seed,0x9e3779b1)
  return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
}
function batch(){
  const jobs=[]
  for(let n=2;n<=12;n++){
    if(process.env.DUEL_ONLY&&n!==2)continue
    for(const mode of ['mixed','easy','medium','hard','off','short','long','ninety']){
      if(process.env.MIXED_ONLY&&mode!=='mixed')continue
      const count=mode==='mixed'?(n===2?360:108):mode==='off'?48:mode==='ninety'?12:18
      for(let i=0;i<Math.max(1,Math.round(count*Number(scale)));i++){
        const level=['easy','medium','hard'].indexOf(mode)
        const seed=(Number(base)*100000+n*1000+i%1000+Math.floor(i/1000)*100000)>>>0
        const levels=Array.from({length:n},(_,j)=>level>=0?level:(i+(i%6<3?j:-j)+12)%3)
        const rng=random(seed^0xC0FFEE)
        for(let j=n-1;j>0;j--){
          const k=Math.floor(rng()*(j+1))
          ;[levels[j],levels[k]]=[levels[k],levels[j]]
        }
        jobs.push({n,seed,levels,mode})
      }
    }
  }
  return jobs
}
function simulate({n,seed,levels,mode}){
  const options=({short:{duration:60,speed:2},long:{duration:180,speed:0},off:{drop:false},ninety:{duration:90}})[mode]
  const s=createRound(levels.map((botLevel,id)=>({id,botLevel})),options,random(seed))
  const rows=s.players.map(p=>({level:p.botLevel,wait:[],returns:0,quick:0,first:0,spawnDirs:[0,0,0,0],
    observed:0,failed:0,used:0,steps:0,capped:0,checks:0,full:0,mid:0}))
  const lost=[],lastDrop=[],tail=[],lastSpawn=[]
  let lastScore=0
  while(!s.finished){
    for(const p of s.players)if(p.warn)tail[p.slot]=p.body.slice(-4)
    const tick=s.tick
    advance(s,Math.min(s.nextMove,s.nextScore,s.end))
    for(const {kind,slot:i,amount} of s.events){
      const p=s.players[i],r=rows[i]
      if(kind==='drop'){
        if(s.time<=s.end-2000){r.observed++;lastDrop[i]=s.time}
        tail[i].tick=s.tick
      }
      if(kind==='crash'||kind==='self'){
        if(s.time<=2000)r.first++
        if(s.time-lastSpawn[i]<=2000)r.quick++
        if(s.time-lastDrop[i]<=2000)r.failed++
        lost[i]=s.time
        lastDrop[i]=lastSpawn[i]=tail[i]=undefined
      }
      if(kind==='return'){
        r.wait.push(s.time-lost[i])
        r.spawnDirs[p.dir]++
        if(s.time<=s.end-2000){r.returns++;lastSpawn[i]=s.time}
      }
      if(kind==='score'){
        lastScore=s.time
        r.checks++
        if(amount===6)r.full++
        if(s.time<=s.end/2)r.mid=p.points
      }
    }
    for(const p of s.players){
      const i=p.slot,r=rows[i]
      if(!p.body.length||s.tick===tick)continue
      r.steps++
      if(p.body.length===24)r.capped++
      // Entry into one of the three additionally opened fields, assuming no further growth.
      if(tail[i]?.tick!=null){
        const index=tail[i].indexOf(p.body[0])
        if(index>=0&&index<3-(s.tick-tail[i].tick)){r.used++;tail[i]=undefined}
        else if(s.tick-tail[i].tick>=2)tail[i]=undefined
      }
    }
  }
  for(const p of s.players){
    const {points,crashes,cuts,drops,eaten,rank,lengthPoints,record}=p
    Object.assign(rows[p.slot],{points,crashes,cuts,drops,eaten,rank,lengthPoints,record})
  }
  return {n,seed,mode,rows,lastScore,w:s.w,h:s.h}
}
if(isMainThread){
  const jobs=batch(),count=Math.min(8,availableParallelism(),jobs.length)
  const start=performance.now()
  const result=await Promise.all(Array.from({length:count},(_,i)=>new Promise((res,rej)=>{
    const worker=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:jobs.filter((_,k)=>k%count===i)})
    worker.once('message',res).once('error',rej)
  })))
  mkdirSync(dirname(file),{recursive:true})
  const matches=result.flat().sort((a,b)=>a.n-b.n||a.seed-b.seed||a.mode.localeCompare(b.mode))
  writeFileSync(file,JSON.stringify(matches))
  console.log(file,matches.length,'games in',Math.round((performance.now()-start)/1000),'s')
}else{
  const {parentPort}=await import('node:worker_threads')
  parentPort.postMessage(workerData.map(simulate))
}
