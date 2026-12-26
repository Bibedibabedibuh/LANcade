// Run from the repository root with node tests/triggerfriends-survival-bench.mjs [compare|small|solo|verify|counts|check-counts].
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {match,tick} from '../app/games/triggerfriends/game.mjs'
import {RATE} from '../app/public/triggerfriends/rules.js'
import {waveAt,waveSize} from '../app/games/triggerfriends/survival.mjs'

function trial({n,arena,layout,seed,waveDuration,strength,base}){
  const roster=Array.from({length:n},(_,i)=>({id:'bot'+i,avatar:i,level:1}))
  const s=match(roster,seed,arena,layout,{mode:2,waveDuration,strength})
  // Candidate runs vary only the automatic first wave, keeping growth and
  // all other settings unchanged. Verification uses the production values.
  if(base)s.firstWave=base
  s.t=-1
  let incomplete=0,peak=0
  while(s.phase==='play'&&s.t<180*RATE){
    tick(s)
    peak=Math.max(peak,s.zombies.length)
    if((s.t+1)%(s.waveSeconds*RATE)===0&&s.waveSpawned!==waveSize(s,waveAt(s.t,s.waveSeconds)))incomplete++
  }
  const first=Math.min(...s.players.map(p=>p.outAt??s.t))
  return {n,arena,layout,seed,waveDuration,strength,base:s.firstWave,incomplete,peak,seconds:s.waveSeconds,power:s.zombiePower,
    survival:s.t/RATE,first:first/RATE,wave:waveAt(s.t,s.waveSeconds),
    kills:s.players.reduce((sum,p)=>sum+p.kills,0),timeout:s.phase==='play'}
}
if(!isMainThread){
  parentPort.on('message',job=>parentPort.postMessage(trial(job)))
}else{
  const verify=process.argv[2]==='verify',small=process.argv[2]==='small',solo=process.argv[2]==='solo'
  const counts=process.argv[2]==='counts',check=process.argv[2]==='check-counts'
  const queue=[]
  for(let n=1;n<=(solo?1:small?4:12);n++){
    const choices=solo?[[20,50],[25,50],[25,55],[25,60],[30,60]]:verify?[[20,100],[0,0]]:small?[[15,60],[15,70],[20,60],[20,70],[20,75],[25,75]]:
      [[20,100],[15,85],[20,85],[25,85],[15,100]]
    for(let arena=0;arena<5;arena++)for(let layout=0;layout<2;layout++){
      if(counts||check){
        const seed=(check?816371:4231)+n*113+arena*11+layout
        const base=12+2*n
        for(const candidate of check?[0]:[-6,-3,0,3,6].map(d=>base+d)){
          queue.push({n,arena,layout,seed,waveDuration:0,strength:0,base:candidate})
        }
        continue
      }
      const seed=(verify?816371:4231)+n*113+arena*11+layout
      for(const [waveDuration,strength] of choices)queue.push({n,arena,layout,seed,waveDuration,strength})
    }
  }
  const workers=Math.max(1,Math.min(8,availableParallelism()-1))
  for(let i=0;i<workers;i++){
    const worker=new Worker(new URL(import.meta.url))
    const next=()=>queue.length?worker.postMessage(queue.pop()):worker.terminate()
    worker.on('message',result=>{console.log(JSON.stringify(result));next()})
    next()
  }
}
