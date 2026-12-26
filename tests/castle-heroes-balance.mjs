// Run isolated seeded server battles. Usage: node tests/castle-heroes-balance.mjs 64 23 2
import {appendFileSync,readFileSync,existsSync} from 'node:fs'
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,settings} from '../app/public/castle/rules.js'

if(isMainThread){
 const [end='64',seed='23',bots='2',...roster]=process.argv.slice(2)
 // --matrix <file> <wave limit> <seeds,comma-separated> [party ...]
 // CASTLE_WORKERS limits concurrency. Use CASTLE_AI=2 for expert bots,
 // CASTLE_LAYOUTS=13,14 for the two fields and CASTLE_DIFFICULTIES=1 for Normal.
 // Resume interrupted runs only against the same code and settings.
 const matrix=end==='--matrix'
 const file=matrix?seed:null,limit=matrix?+bots:0
 const seeds=matrix?[...new Set((roster.shift()??'').split(',').map(Number))]:[]
 const lineups=roster.length?[...new Set(roster)]:['0','1','2','3','4','5','6','7','8','03','47','12','58','036','257','481','01234','23578','012345678','012345678345']
 const botLevels=process.env.CASTLE_AI?.split(',').map(Number)??[2,1,0]
 if(!botLevels.every(k=>[0,1,2].includes(k)))throw Error('Invalid CASTLE_AI')
 const layouts=process.env.CASTLE_LAYOUTS?.split(',').map(Number)??settings.layout[1]
 const difficulties=process.env.CASTLE_DIFFICULTIES?.split(',').map(Number)??[1,2,0]
 if(!layouts.every(id=>settings.layout[1].includes(id))||!difficulties.every(id=>[0,1,2].includes(id)))throw Error('Invalid map or difficulty')
 const tasks=[]
 if(matrix){
  const key=r=>[r.layout,r.seed,r.ids,r.difficulty,r.bots,r.end].join('/')
  const completed=new Set(existsSync(file)?readFileSync(file,'utf8').trim().split(/\r?\n/).filter(Boolean).map(line=>key(JSON.parse(line))):[])
  for(const ids of lineups)for(const seed of seeds)for(const difficulty of new Set(difficulties))for(const layout of new Set(layouts))for(const bots of new Set(botLevels)){
   if(!/^[0-8]{1,12}$/.test(ids)||!Number.isInteger(seed)||seed<1||!Number.isInteger(limit)||limit<1)throw Error('Invalid simulation arguments')
   const job={layout,ids,seed,bots,difficulty,end:limit}
   if(!completed.has(key(job)))tasks.push(job)
  }
 }else for(const difficulty of [1,0,2])for(const ids of lineups)tasks.push({layout:8,end:+end,seed:+seed,bots:+bots,ids,difficulty})
 const workers=Number(process.env.CASTLE_WORKERS??(matrix?28:10))
 if(workers<1||!Number.isInteger(workers))throw Error('Invalid CASTLE_WORKERS')
 const concurrency=Math.min(workers,Math.max(1,availableParallelism()-2),tasks.length)
 if(matrix)console.log(tasks.length+' Partien, '+concurrency+' Worker')
 for(let i=0;i<concurrency;i++){
  const worker=new Worker(new URL(import.meta.url))
  const next=()=>tasks.length?worker.postMessage(tasks.shift()):worker.postMessage(null)
  worker.on('message',r=>{
   if(file)appendFileSync(file,JSON.stringify(r)+'\n')
   else console.log(JSON.stringify(r))
   next()
  })
  next()
 }
}else parentPort.on('message',job=>{
 if(!job)return parentPort.close()
 const {end,seed,bots,ids,difficulty,layout}=job
 let s=seed
 Math.random=()=>((s=s*16807%2147483647)/2147483647)
 const b=new Battle({...defaults,layout,mode:0,waves:0,difficulty},[...ids].map((k,slot)=>({slot,k:+k,id:'p'+slot,team:1,bot:true,botLevel:bots,name:'Bot'+slot})))
 const t=b.teams[0]
 // Optional regression scenario. Use a separate matrix file for these runs.
 if(process.env.CASTLE_STARTER==='4'){
  const command=b.command.bind(b)
  b.command=(id,m)=>{
   if(['upgrade','research','mastery','champion'].includes(m.type))return 'Nur Starttürme'
   const count=t.buildings.length+t.heroes.reduce((n,h)=>n+h.buildQueue.length,0)
   if(m.type==='build'&&(m.i>=7||count>=4))return 'Höchstens vier Starttürme'
   return command(id,m)
  }
 }
 let first=0,peak=0,backlog=0,fortified=0
 const levelsAt={},hpAt={},queueAt={}
 let damaged=0,previous=t.hp,waitingTicks=0,longestQueue=0,overlappingGroups=0
 while(!b.winners&&!(b.wave===end&&b.tick+1===b.waveEnd)&&b.tick<=(end+3)*600){
  if(t.portalQueue.waiting.length&&b.tick+1===(b.remaining?b.next:b.waveEnd))overlappingGroups++
  b.step();t.fx.length=0
  waitingTicks=t.portalQueue.waiting.length?waitingTicks+1:0
  longestQueue=Math.max(longestQueue,waitingTicks)
  if(!first&&t.hp<t.maxHp)first=b.wave
  if(t.hp<previous)damaged+=previous-t.hp
  previous=t.hp
  if(b.tick+1===b.waveEnd&&(b.wave%10===0||b.wave%25===0||b.wave===105)){
   hpAt[b.wave]=t.hp
   queueAt[b.wave]=t.portalQueue.waiting.length
  }
  peak=Math.max(peak,t.mobs.length)
  backlog=Math.max(backlog,t.portalQueue.waiting.length)
  if(t.castle===4&&!fortified)fortified=b.wave
  if(b.tick+1===b.waveEnd&&[5,10,20,30,50,75,90,100,125,150].includes(b.wave))levelsAt[b.wave]=t.heroes.map(h=>h.level)
 }
 if(!b.winners&&(b.wave!==end||b.tick+1!==b.waveEnd))throw Error('Simulation stopped early')
 parentPort.postMessage({...job,wave:Math.min(b.wave,end),hp:t.hp,first,kills:t.kills,peak,backlog,longestQueue,overlappingGroups,fortified,levelsAt,hpAt,queueAt,mastery:t.mastery,damaged,towers:t.buildings.filter(b=>b.k<7).length,rescue:t.rescue,
  levels:t.heroes.map(h=>h.level),deaths:t.heroes.map(h=>h.deaths),casts:t.heroes.map(h=>h.record.casts)})
})
