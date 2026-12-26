// Parallel, reproducible full battles. Arguments: seed, then optional waves:classes:AI:map:difficulty or --matrix.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,settings} from '../app/public/castle/rules.js'

if(isMainThread){
 const [seed='23',...args]=process.argv.slice(2)
 // Matched groups on all difficulties, with every class and roster size.
 const matrix=[
  ...Array.from({length:9},(_,i)=>'30:'+i+':2:8'),
  ...['30:03:2:8','30:678:2:9','30:1354:2:8','30:44678:2:10','20:123456:2:8',
   '15:0135782:2:9','20:02468135:2:10','30:012345678:2:8','10:0123456780:2:9',
   '10:01234567801:2:10','30:012345678012:2:8'],
  ...[0,1].flatMap(ai=>['30:1:'+ai+':8','30:1354:'+ai+':8','20:078:'+ai+':10'])
 ]
 const queue=args[0]==='--matrix'?matrix.flatMap(group=>settings.difficulty[1].map((_,d)=>group+':'+d)):args.length?args:[
  ...[10,20,30,50].flatMap(w=>['1','03','1354','012345678'].map(ids=>w+':'+ids)),
  ...[10,30,50].flatMap(w=>[0,1].map(ai=>w+':1354:'+ai)),
  ...[...'02345678','17','678','44678'].map(ids=>'30:'+ids),
  '30:038:2:9','30:038:2:10','5:8','15:12','40:17','60:038','80:15','100:1354'
 ]
 const work=async()=>{
  while(queue.length)await new Promise((ok,fail)=>{
   const workerData={seed:+seed,scenario:queue.shift()}
   new Worker(new URL(import.meta.url),{workerData}).on('message',r=>console.log(JSON.stringify(r)))
    .on('error',fail).on('exit',code=>code?fail(Error('Worker '+code)):ok())
  })
 }
 await Promise.all(Array.from({length:Math.min(10,Math.max(1,availableParallelism()-2),queue.length)},work))
}else{
 const {scenario,seed}=workerData
 const [length,ids,ai='2',map='8',difficulty=defaults.difficulty]=scenario.split(':')
 let state=seed
 Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32)
 const seats=[...ids].map((k,slot)=>({slot,id:'b'+slot,k:+k,name:'KI',bot:true,botLevel:+ai}))
 const b=new Battle({...defaults,layout:+map,difficulty:+difficulty,mode:0,waves:+length},seats),t=b.teams[0]
 const stages=[],tiers=[],tech=[],checkpoints={},levels=[]
 let eye=0,mine=0,bastion=0,guards=0
 const summary=()=>[t.hp,t.heroes[0].level,t.stone,t.tech.filter(Boolean).length,
  t.buildings.filter(o=>o.k<7&&o.level>=4&&!o.time).length]
 // Include the march and the remaining fight after the last portal closes.
 while(!b.winners&&b.tick<((+length||140)+24)*500){
  const wave=b.wave
  b.step()
  t.fx.length=0
  if(b.wave!==wave&&[5,10,15,20,25,30,50,80].includes(wave))checkpoints[wave]=summary()
  if(t.castle>stages.length)stages.push(b.wave)
  while(t.heroes[0].level>levels.length+1)levels.push(Math.round(b.tick/10))
  if(b.tick%10)continue
  if(!mine&&t.buildings.some(o=>o.k===7&&!o.time))mine=b.wave
  if(!eye&&t.buildings.some(o=>o.k===8&&!o.time))eye=b.wave
  if(!bastion&&t.buildings.some(o=>o.k===10&&!o.time))bastion=b.wave
  guards=Math.max(guards,t.pets.filter(p=>p.bastion).length)
  for(const o of t.buildings)if(o.k<7&&!o.time)tiers[o.level-1]??=b.wave
  t.tech.forEach((v,i)=>{if(v)tech[i]??=b.wave})
 }
 if(!b.winners)throw Error('Kein Ergebnis für '+scenario)
 parentPort.postMessage({seed,scenario,difficulty:+difficulty,ai:+ai,size:ids.length,won:t.hp>0,seconds:b.tick/10,wave:b.wave,final:summary(),eye,mine,bastion,guards,stages,tiers,tech,checkpoints,mastery:t.mastery,artifacts:t.heroes.map(h=>h.artifact),hall:t.buildings.some(o=>o.k===18),
  deaths:t.heroes.reduce((n,h)=>n+h.deaths,0),levels})
}
