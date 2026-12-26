// node tests/castle-wars-balance.mjs [maps] [offset] [1,2,3,4,5,6] [shared|separate] [1,1] [--json]
// Keep both legs on the same roads with the same build orders and seats.
// Each 30-map block covers all combinations of seed % 10 (variable plans)
// and seed % 3 (first hero). Fixed flank roles are assigned by the server.
import {availableParallelism} from 'node:os'
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {formation} from '../app/public/thronewars/kingdoms.js'
import {War} from '../app/games/thronewars/war.mjs'

function pair({size,index,shared,levels}){
  // Disperse the terrain seeds without coupling hero choice (%3) and plans (%10)
  // to a single parity, as happened with the previous even stride.
  const seed=(index*7919+3)%990000+1
  const land=(Math.floor(index/30)+Math.floor(index/5))%6
  const bots=Array(size*2).fill(true)
  const mixed=levels[0]!==levels[1]
  const legs=(mixed?[0,1,2,3]:[0,1]).map(swap=>{
    const slots=formation(size*2,2,shared)
    for(const slot of slots){
      slot.race^=swap&1
      slot.difficulty=levels[slot.team^(swap>>1)]
    }
    const w=new War(seed,slots,{duration:720,grouped:true,land})
    while(!w.order)w.step(bots)
    const result=w.places.at(-1)===1?2:slots[w.order[0]].race
    const damage=[0,0],kills=[0,0],heroes=[[],[]],plans=[[],[]]
    for(const p of w.players){
      damage[p.race]+=p.damage
      kills[p.race]+=p.kills
      heroes[p.race].push(p.hero?.kind??null)
      plans[p.race].push(w.plans[p.id].join(''))
    }
    const winner=result===2?2:slots[w.order[0]].team^(swap>>1)
    return {result,winner,damage,kills,heroes,plans,ticks:w.tick}
  })
  return {size,index,seed,land,shared,legs}
}

function summarize(rows){
  const wins=[0,0,0],byLevel=[0,0,0],damage=[0,0],kills=[0,0]
  let ticks=0,limit=0,games=0
  for(const {legs} of rows)for(const leg of legs){
    wins[leg.result]++
    byLevel[leg.winner]++
    games++
    ticks+=leg.ticks
    if(leg.ticks>=7200)limit++
    for(const race of [0,1]){
      damage[race]+=leg.damage[race]
      kills[race]+=leg.kills[race]
    }
  }
  return {wins,byLevel,damage,kills,limit,seconds:Math.round(ticks/(10*games))}
}

if(!isMainThread){
  parentPort.on('message',job=>parentPort.postMessage(pair(job)))
}else{
  const [count='30',start='0',sizes='1,2,3,4,5,6',layout='shared',profile='1,1']=process.argv.slice(2).filter(s=>s!=='--json')
  if(!/^[012],[012]$/.test(profile))throw Error('Bot-Stufen müssen 0, 1 oder 2 sein')
  const levels=profile.split(',').map(Number)
  const teams=sizes.split(',').map(Number)
  if(![+count,+start,...teams].every(Number.isSafeInteger)||+count<1||+start<0||
     +count + +start>990000||teams.some(n=>n<1||n>6)||!['shared','separate'].includes(layout))throw Error('Ungültige Testparameter')
  const jobs=teams.flatMap(size=>Array.from({length:+count},(_,i)=>({size,index:i+Number(start),shared:layout==='shared',levels})))
  const data=[]
  const workers=Math.min(10,Math.max(1,availableParallelism()-2),jobs.length)
  await Promise.all(Array.from({length:workers},()=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url))
    worker.on('error',reject)
    worker.on('message',row=>{
      data.push(row)
      if(jobs.length)worker.postMessage(jobs.pop())
      else worker.terminate().then(resolve,reject)
    })
    worker.postMessage(jobs.pop())
  })))
  data.sort((a,b)=>a.size-b.size||a.index-b.index)
  const summary=teams.map(size=>({size,...summarize(data.filter(r=>r.size===size))}))
  if(process.argv.includes('--json'))console.log(JSON.stringify({levels,summary,data}))
  else console.table(summary.map(s=>({
    Teams:s.size+'v'+s.size,Menschen:s.wins[0],Orks:s.wins[1],Remis:s.wins[2],
    ...(levels[0]===levels[1]?{}:{['Stufe '+levels[0]]:s.byLevel[0],['Stufe '+levels[1]]:s.byLevel[1]}),
    Zeitlimit:s.limit,Sekunden:s.seconds
  })))
}
