// Paired battles. Same budget, build times, level and position. Only replace
// the AA firing mechanism with a regular watchtower in the control group.
// node tests/castle-air-balance.mjs SEED waves:classes:AI:map:difficulty ...
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,airWave} from '../app/public/castle/rules.js'

if(isMainThread){
 const [seed='23',...args]=process.argv.slice(2)
 const queue=args.length?args:['0','1','2','3','4','5','6','7','8','03','17','038','1354','012345','012345678'].map(ids=>'64:'+ids)
 const work=async()=>{
  while(queue.length)await new Promise((ok,fail)=>{
   const w=new Worker(new URL(import.meta.url),{workerData:{seed:+seed,scenario:queue.shift()}})
   w.on('message',r=>console.log(JSON.stringify(r))).on('error',fail).on('exit',code=>code?fail(Error('Worker '+code)):ok())
  })
 }
 await Promise.all(Array.from({length:Math.min(12,Math.max(1,availableParallelism()-2),queue.length)},work))
}else{
 const {seed,scenario}=workerData
 const [waves,ids,ai='2',map='8',difficulty='1']=scenario.split(':')
 function simulate(control){
  let state=seed
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32)
  const seats=[...ids].map((k,slot)=>({slot,id:'b'+slot,k:+k,name:'KI',bot:true,botLevel:+ai}))
  const b=new Battle({...defaults,layout:+map,difficulty:+difficulty,mode:0,waves:+waves},seats),t=b.teams[0]
  const structure=b.structure.bind(b),monster=b.monster.bind(b),spawn=b.spawn.bind(b)
  const flights=new WeakMap(),airHits={},defense={}
  if(control)b.structure=(t,o)=>{
   if(o.k!==6||o.time)return structure(t,o)
   o.k=0
   try{return structure(t,o)}finally{o.k=6}
  }
  b.spawn=(t,j,source,titan)=>{
   const m=spawn(t,j,source,titan)
   if(m.k===4)flights.set(m,source?.brood??b.wave)
   return m
  }
  b.monster=(t,m)=>{
   const n=t.missiles.length
   monster(t,m)
   if(m.k!==4||!m.atGate||t.missiles.length===n)return
   const shot=t.missiles.at(-1),apply=shot.apply,w=flights.get(m)
   if(!shot.target&&shot.view.endHeight===6)shot.apply=at=>{
    const hp=t.hp
    apply(at)
    airHits[w]=(airHits[w]??0)+hp-t.hp
   }
  }
  while(!b.winners&&b.tick<(+waves+20)*500){
   if(b.tick+1===b.waveEnd)state=seed+7919*b.wave
   const old=b.wave
   b.step()
   if(b.wave!==old&&airWave(b.wave))defense[b.wave]=t.buildings.filter(o=>o.k===6&&!o.time).map(o=>o.level).join('')
   t.fx.length=0
  }
  if(!b.winners)throw Error('Kein Ergebnis für '+scenario)
  return {wave:b.wave,hp:t.hp,air:Object.values(airHits).reduce((a,v)=>a+v,0),airHits,defense}
 }
 parentPort.postMessage({seed,scenario,aa:simulate(false),control:simulate(true)})
}
