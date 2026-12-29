// node tests/motocross-starts.cjs [runtime/LANcade.exe]
// Twenty fresh --test processes. Set LC_MOTOCROSS_LOG for JSON timestamps.
const path=require('node:path')
const {Worker,isMainThread,parentPort}=require('node:worker_threads')
const {timing,launch}=require('./motocross-timing.cjs')
const {once}=require('node:events')

async function measure(){
  const exe=process.argv[2]&&path.resolve(process.argv[2])
  const log=timing('starts')
  for(const load of [false,true]){
    const worker=load?new Worker(__filename):null
    try{
      if(worker)await once(worker,'message')
      for(let attempt=1;attempt<=10;attempt++){
        const errors=[]
        log.stage('trial')
        log.mark('trial',{load,attempt})
        const started=performance.now()
        const {address,stop}=launch(exe,log,s=>errors.push(s))
        try{
          const url=await address
          log.stage('server.assets')
          const response=await fetch(url+'motocross/',{signal:AbortSignal.timeout(15000)})
          if(!response.ok||!(await response.text()).includes('id="race"')||errors.length)
            throw new Error('Motocross unavailable')
          const ms=Math.round(performance.now()-started)
          console.log({load,attempt,ms})
          log.mark('ready',{load,attempt,ms})
        }catch(error){
          log.fail(error)
          process.exitCode=1
        }finally{
          await stop()
          log.save()
        }
      }
    }finally{await worker?.terminate()}
  }
}

async function raceLoad(){
  const {createRider,step,draft}=await import('../app/public/motocross/physics.js')
  const riders=Array.from({length:12},(_,i)=>createRider({id:'sim'+i}))
  parentPort.postMessage('ready')
  // Bounded to a single worker, no shared server or external requests.
  while(true){
    draft(riders)
    for(const rider of riders)step(rider,{gas:true},'freestyle')
  }
}

if(!isMainThread)raceLoad()
else measure().catch(e=>{console.error(e);process.exitCode=1})
