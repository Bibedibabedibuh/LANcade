// Run with node tests/castle-legends-balance.mjs. Same formations and seeds for each balance pass.
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults} from '../app/public/castle/rules.js'

if(isMainThread){
 const teams=[...'012345678','03','17','385','01234','44678','012345678'].map(ids=>[ids,2,8])
 teams.push(['01234',0,8],['01234',1,8],['038',2,9],['038',2,10])
 const queue=[301,761,1253].flatMap(seed=>teams.map(team=>[...team,seed]))
 console.log('Startwert Klassen KI Karte Welle Burgleben Abschüsse Stufen Tode')
 await Promise.all(Array.from({length:4},async()=>{
  while(queue.length)await new Promise((ok,fail)=>{
   new Worker(new URL(import.meta.url),{workerData:queue.shift()}).on('error',fail).on('exit',code=>code?fail(Error('Worker '+code)):ok())
  })
 }))
}else{
 const [ids,botLevel,layout,start]=workerData
 let seed=start
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
 const seats=[...ids].map((k,slot)=>({slot,id:'b'+slot,k:+k,name:'KI',bot:true,botLevel}))
 const b=new Battle({...defaults,layout,mode:0},seats),t=b.teams[0]
 while(!b.winners&&b.tick<22000){b.step();t.fx.length=0}
 if(!b.winners)throw Error('Kein Ergebnis für '+workerData)
 console.log(start,ids,botLevel,layout,b.wave,t.hp,t.kills,t.heroes.map(h=>h.level).join('/'),t.heroes.reduce((n,h)=>n+h.deaths,0))
}
