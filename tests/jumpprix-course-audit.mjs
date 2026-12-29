// Run from the project root against the same embedded data as both builds.
// Only controller input enters the game, including travel and preparation.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {loadPack} from '../app/games/jumpprix/pack.mjs'
import {controller} from '../app/games/jumpprix/bot.mjs'
import {approaches} from '../app/games/jumpprix/approaches.mjs'
import {machine} from '../app/public/jumpprix/machine.js'
import {areaFor} from '../app/public/jumpprix/territories.js'
import {startZone,zoneStep} from '../app/public/jumpprix/zones.js'
const area=areaFor('all')
const doubles=[4,9,10,19,21,45,60,62,15,65,66,68,71,67,36,35,57,56,51,88,84,86,89,90]
const tapes=[4,19,45,15,65,35]
if(isMainThread){
  const pack=loadPack()
  const mod=await WebAssembly.compile(pack.code)
  const boot=machine(mod,{snapshot:pack.snapshot})
  const r=boot.ram()
  startZone(r,area)
  for(let i=0;r[256]!==14||r[0x13d9]!==3||boot.frameLight()!==15;i++){
    if(i>180)throw Error('map')
    zoneStep(boot,area,0)
  }
  const jobs=process.argv.slice(2)
  if(!jobs.length)for(const id of area.ids){
    jobs.push(id+':'+(doubles.includes(id)?'regular':id===42?'spinCoins':'exit')+
      (approaches[id]?.[0][1]===2?':0:2:cape':''))
    if(doubles.includes(id))jobs.push(id+':'+(tapes.includes(id)?'exit':'key')+
      ([4,9].includes(id)?':0:2:cape':[89,90].includes(id)?':0:2:blue':''))
  }
  const snapshot=boot.memory()
  for(let i=0;i<Math.min(jobs.length,Number(process.env.JOBS||6));i++){
    const worker=new Worker(new URL(import.meta.url),{workerData:{mod,snapshot}})
    worker.on('message',result=>{
      if(result)console.log(JSON.stringify(result))
      worker.postMessage(jobs.shift())
    })
  }
}else{
  const {mod,snapshot}=workerData
  const fork=()=>machine(mod,{snapshot})
  const g=fork(),scratch=fork()
  function test(job){
    const [stage,goal='exit',seed='0',skill='2',prep]=job.split(':'),id=+stage
    if(!area.ids.includes(id))throw Error(job)
    let s=+seed
    const random=()=>seed==='0'?.46:((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
    g.memory().set(snapshot);scratch.memory().set(snapshot)
    const bot=controller(+skill,area,random,scratch),r=g.ram(),read=i=>r[i]|r[i+1]<<8
    if(prep){
      const get=prep==='cape'?{id:21,goal:'key'}:prep==='blue'?{id:84,goal:'supply'}:{id:42,goal:'berries'}
      let found=false
      for(let t=0;t<7500;t++){
        if(r[256]===20&&!r[0x71]&&(prep==='cape'?r[25]===2:r[0x187a]))found=true
        if(found&&r[256]===14&&r[0x13d9]===3)break
        zoneStep(g,area,bot(r,get))
      }
      if(!found)return {job,id,goal,exit:0,ok:false,failed:prep}
    }
    let started=false,key=false,n=0,stuns=0,hit=false,furthest=0,x,y,room,changes=0,last=0,exit=0,alt=0
    const task={id,goal}
    for(let i=0;i<+seed%32;i++)zoneStep(g,area,0)
    const rooms=[]
    let jumpFrames=0
    const limit=Number(process.env.LIMIT||([49,50].includes(id)?21000:10000))
    for(let i=0;i<limit;i++){
      const k=bot(r,task)
      if(k<4096&&((k&192)===192||(k&48)===48)||k>4095&&k!==4096+id&&k!==8192)throw Error(job+' pad '+k)
      if(k!==last){last=k;changes++}
      zoneStep(g,area,k)
      if(r[256]===20){
        if(k&1)jumpFrames++
        if(r[0x13bf]!==id)throw Error(job+' wrong stage')
        started=true;n++
        x=read(148);y=read(150);room=read(206).toString(16)
        if(rooms.at(-1)!==room)rooms.push(room)
        if(x<32768)furthest=Math.max(furthest,x)
        if(g.stun()&&!hit)stuns++
        hit=!!g.stun()
        if(r[0x1434])key=true;if(r[0x141c])alt=r[0x141c]
        if(process.env.TRACE&&n%+process.env.TRACE===0)console.error(job,n,room,x,y,r[25],r[0x72],r[0x1407],r[0x1470],r[0x187a],r[20],k,g.stun(),r.slice(0xf31,0xf34).join(''))
      }
      if(started&&[1,2].includes(r[0xdd5])){exit=r[0xdd5];break}
      if(started&&r[256]===14)break
    }
    // Both houses use the opposite event order. Check actual native
    // event IDs and not just the first frame of the goal animation.
    const secret=doubles.includes(id)&&goal!=='regular'
    const expected=secret!==[4,65].includes(id)?2:1
    return {job,id,goal,exit,key,alt,expected,ok:exit===expected&&(!secret||tapes.includes(id)||key),n,stuns,room,rooms,x,y,furthest,changes,jumpFrames}
  }
  parentPort.on('message',job=>job?parentPort.postMessage(test(job)):parentPort.close())
  parentPort.postMessage(null)
}

