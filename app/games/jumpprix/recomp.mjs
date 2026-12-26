import {zones,zonePad,startZone,zoneStep} from '../../public/jumpprix/zones.js'
import {areaFor} from '../../public/jumpprix/territories.js'
import {lines} from './lines.mjs'
import {navigator,routes} from './routes.mjs'
import {controller,mapRoute} from './bot.mjs'
import {Worker} from 'node:worker_threads'
import {readFileSync,existsSync} from 'node:fs'
import {getAsset,isSea,getAssetKeys} from 'node:sea'
import {deflate} from 'node:zlib'
import {promisify} from 'node:util'
import {bootPad,machine,fields,tag} from '../../public/jumpprix/machine.js'

// One independent verifier per active seat. The worker only ever consumes
// a validated pad word and a server-owned, monotonically growing map.
function verify(machine,bootPad,controller){
  const {parentPort:port,workerData}=require('node:worker_threads')
  const {createHash}=require('node:crypto')
  const {deflateSync}=require('node:zlib')
  const {module,rom,snapshot,area,difficulty}=workerData
  const hash=data=>createHash('sha256').update(data).digest()
  const game=machine(module,{rom,hash,snapshot})
  if(!snapshot){
    for(let i=1;i<=1990;i++)game.step(bootPad(i))
    if(game.ram()[256]!==14||game.ram()[0x13d9]!==3)throw Error('SMW start')
    port.postMessage(game.memory())
    return
  }
  startZone(game.ram(),area)
  const bot=difficulty==null?null:controller(difficulty,area,Math.random,machine(module,{snapshot}))
  port.on('message',({keys,map,watch,skin,goal,time})=>{
    if(keys===null){
      port.postMessage({checkpoint:deflateSync(game.memory(),{level:1})})
      return
    }
    if(map)game.share(map)
    game.costume(skin)
    const r=game.ram()
    if(bot&&goal)keys=bot(r,goal)
    if(time)game.raceTime(...time)
    const n=zoneStep(game,area,keys)
    const frame={ram:game.read(Buffer.alloc(199))}
    if(watch){
      const src=game.video(),pixels=new Uint16Array(src.length)
      for(let i=0;i<src.length;i++){
        const c=src[i]
        pixels[i]=(c>>8&0xf800)|(c>>5&0x7e0)|(c>>3&31)
      }
      frame.video=new Uint8Array(pixels.buffer)
      frame.pcm=game.audio(n)
    }
    port.postMessage(frame)
  })
}
const workerCode=[mapRoute,zonePad,startZone,zoneStep].join('\n')+
  '\nconst botNavigator='+navigator+',botRoutes='+JSON.stringify(routes)+',botLines='+JSON.stringify(lines)+
  ';const fields='+JSON.stringify(fields)+';('+verify+')('+machine+','+bootPad+','+controller+')'
let cached
function prepare(code,rom){
  return WebAssembly.compile(code).then(module=>new Promise((resolve,reject)=>{
    const task=new Worker(workerCode,{eval:true,execArgv:[],workerData:{module,rom}})
    task.once('error',reject)
    task.once('message',snapshot=>resolve({snapshot,module}))
    task.once('exit',()=>reject(Error('WebAssembly startup failed')))
  }))
}
export function localRecomp(rom){
  const asset='jumpprix/world.wasm'
  const path=new URL('../../../out/jumpprix/wasm/world.wasm',import.meta.url)
  if(isSea()?!getAssetKeys().includes(asset):!existsSync(path))return
  const core=(zone='all',difficulty,open=false,count=1)=>{
    if(!cached){
      const code=isSea()?Buffer.from(getAsset(asset)):readFileSync(path)
      cached={code,ready:prepare(code,rom)}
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
          frame.video=Buffer.from(frame.video)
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
