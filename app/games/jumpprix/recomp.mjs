import {streamCodec} from '../../public/jumpprix/stream.js'
import {tileIndex} from '../../public/jumpprix/pixels.js'
import {zones,zonePad,startZone,zoneStep} from '../../public/jumpprix/zones.js'
import {areaFor} from '../../public/jumpprix/territories.js'
import {lines} from './lines.mjs'
import {approaches} from './approaches.mjs'
import {regular} from './regular.mjs'
import {navigator,routes} from './routes.mjs'
import {controller,mapRoute} from './bot.mjs'
import {Worker} from 'node:worker_threads'
import {loadPack} from './pack.mjs'
import {deflate} from 'node:zlib'
import {promisify} from 'node:util'
import {machine,fields,tag} from '../../public/jumpprix/machine.js'

// One independent verifier per active seat. The worker only ever consumes
// a validated pad word and a server-owned, monotonically growing map.
function verify(machine,controller){
  const {parentPort:port,workerData}=require('node:worker_threads')
  const {deflateSync}=require('node:zlib')
  const {module,snapshot,area,difficulty}=workerData
  const game=machine(module,{snapshot})
  const stream=streamCodec(tileIndex)
  let initial=true
  const bot=difficulty==null?null:controller(difficulty,area,Math.random,machine(module,{snapshot}))
  port.on('message',({keys,map,watch,skin,goal,time})=>{
    if(map)game.share(map)
    if(keys!==null)game.costume(skin)
    if(initial){
      // Finish the initial map redraw before the first checkpoint. Joiners
      // already have the shared exits above. Later warps keep their fades.
      const r=game.ram()
      startZone(r,area)
      for(let i=0;r[256]!==14||r[0x13d9]!==3||game.frameLight()!==15;i++){
        if(i>=180)throw Error('SMW map startup')
        zoneStep(game,area,0)
      }
      initial=false
    }
    if(keys===null){
      port.postMessage({checkpoint:deflateSync(game.memory(),{level:1})})
      return
    }
    const r=game.ram()
    if(bot&&goal)keys=bot(r,goal)
    if(time)game.raceTime(...time)
    const n=zoneStep(game,area,keys)
    const frame={ram:game.read(Buffer.alloc(199))}
    if(watch){
      frame.video=stream.encode(game,watch)
      frame.pcm=game.audio(n)
    }
    port.postMessage(frame,watch?[frame.video.buffer]:[])
  })
}
const workerCode=[streamCodec,tileIndex,mapRoute,zonePad,startZone,zoneStep].join('\n')+
  '\nconst approaches='+JSON.stringify(approaches)+';'+
  '\nconst regular='+JSON.stringify(regular)+';'+
  '\nconst botNavigator='+navigator+',botRoutes='+JSON.stringify(routes)+',botLines='+JSON.stringify(lines)+
  ';const fields='+JSON.stringify(fields)+';('+verify+')('+machine+','+controller+')'
let cached
export function localRecomp(){
  const core=(zone='all',difficulty,open=false,count=1)=>{
    if(!cached){
      const {code,snapshot}=loadPack()
      cached={code,ready:WebAssembly.compile(code).then(module=>({module,snapshot}))}
      cached.ready.catch(()=>{cached=null})
    }
    let worker,closed=false,failed=false
    const requests=[]
    function fail(){
      failed=true
      for(const q of requests.splice(0)){
        clearTimeout(q.timeout)
        q.reject(Error('SNES replay unavailable'))
      }
    }
    const ready=cached.ready.then(data=>{
      if(closed)return
      worker=new Worker(workerCode,{eval:true,execArgv:[],workerData:{...data,area:open?areaFor(zone,count):zones[zone],difficulty}})
      worker.on('error',fail).on('exit',fail)
      worker.on('message',frame=>{
        const q=requests.shift()
        if(!q)return
        clearTimeout(q.timeout)
        if(frame.ram)frame.ram=Buffer.from(frame.ram)
        if(frame.pcm){
          frame.rate=32040;frame.pcm=Buffer.from(frame.pcm.buffer,frame.pcm.byteOffset,frame.pcm.byteLength)
          frame.video=Buffer.from(frame.video.buffer,frame.video.byteOffset,frame.video.byteLength)
        }
        q.resolve(frame)
      })
    })
    async function step(keys,map,watch=false,skin=0,goal,time){
      await ready
      if(closed||failed)throw Error('Replay closed')
      return new Promise((resolve,reject)=>{
        requests.push({resolve,reject,timeout:setTimeout(fail,15000).unref()})
        worker.postMessage({keys,map,watch,skin,goal,time})
      })
    }
    return {step,close(){closed=true;fail();worker?.terminate()},
      async checkpoint(round,epoch,seq,hasModule){
        const {checkpoint}=await step(null)
        const bytes=hasModule?Buffer.alloc(0):await (cached.zipped??=promisify(deflate)(cached.code,{level:1}))
        const header=Buffer.alloc(20)
        ;[tag,round,epoch,seq,bytes.length].forEach((v,i)=>header.writeUInt32LE(v,4*i))
        return Buffer.concat([header,bytes,checkpoint])
      }}
  }
  return core
}
