// node tests/triggerfriends-map-bench.mjs [matches per map & level] [seed base] [map indices]
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import assert from 'node:assert/strict'
import {tacticalMatch,tacticalTick} from '../app/games/triggerfriends/tactics.mjs'
const roster=Array.from({length:12},(_,i)=>({id:'s'+i,team:i%2,avatar:i,name:'Test'+i,online:true}))
function play({map,level,seed}){
  const mode=map<5?3:4
  const s=tacticalMatch(roster.map(p=>({...p,level})),seed,map%5,{mode})
  const rounds=[]
  while(s.phase==='play'){
    assert.equal(s.stage,'buy')
    s.t=s.until-1
    tacticalTick(s)
    let first=null,escort=false,plant=null
    while(s.stage==='live'){
      tacticalTick(s)
      if(!first){
        const p=s.players.find(p=>!p.alive)
        if(p)first=[p.role,Math.round(p.x*56/s.map.W),Math.round(p.y*28/s.map.H)]
      }
      if(!escort&&s.civilians.some(q=>q.leader))escort=true
      if(!plant&&s.planted)plant=s.planted.y<s.map.H/2?'A':'B'
    }
    const ct=s.reason.startsWith('Counter-')
    rounds.push({ct,first,plant,escort,saved:s.rescued,reason:s.reason.split(' · ')[1],seconds:Math.round((s.t-s.liveAt)/60)})
    s.t=s.until-1
    tacticalTick(s)
    assert(rounds.length<=9)
  }
  assert.equal(s.places.flat().length,12)
  return {map,name:s.map.name,level,seed,rounds}
}
if(!isMainThread){
  parentPort.on('message',job=>parentPort.postMessage(play(job)))
}else{
  const repeat=Number(process.argv[2]||4),base=Number(process.argv[3]||231789)
  const indices=(process.argv[4]||'0123456789').split('').map(Number)
  const jobs=[],results=[]
  for(let i=0;i<repeat;i++)for(let level=0;level<3;level++)for(const map of indices){
    const seed=(Math.imul(i*31+level*10+map,104729)+base)>>>0
    jobs.push({map,level,seed})
  }
  const size=jobs.length
  await Promise.all(Array.from({length:Math.min(size,12,Math.max(1,availableParallelism()-2))},()=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url))
    const next=()=>jobs.length?w.postMessage(jobs.shift()):w.terminate().then(resolve)
    w.on('error',reject)
    w.on('message',v=>{results.push(v);next()})
    next()
  })))
  assert.equal(results.length,size)
  console.log(JSON.stringify(results.sort((a,b)=>a.seed-b.seed)))
}
