// Isolated Kickring browser tests. Keep process startup separate from UI timeouts.
const {spawn}=require('node:child_process')
const path=require('node:path')
const root=path.resolve(__dirname,'..')

function startServer(exe,{timing=false,timeout=exe?60000:20000}={}){
 if(exe&&path.resolve(exe).toLowerCase()===process.execPath.toLowerCase())throw Error('Expected the LANcade executable')
 const start=performance.now()
 const child=spawn(exe?path.resolve(exe):process.execPath,exe?['--test']:['app/server.mjs','--test'],{
  cwd:root,windowsHide:true,env:{...process.env,LANCADE_KICKRING_TIMING:timing?'1':'0'}
 })
 let output='',booting=true,checking=false
 const elapsed=()=>Math.round(performance.now()-start)
 const append=data=>{output=(output+data).slice(-4096)}
 const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>fail('timeout'),timeout)
  function fail(reason){
   if(!booting)return
   booting=false
   clearTimeout(timer)
   child.kill()
   reject(Error('Kickring startup ('+elapsed()+' ms): '+reason+'\n'+output))
  }
  child.once('error',e=>fail(e.message))
  child.once('exit',(code,signal)=>fail('exit '+(signal??code)))
  child.stderr.on('data',append)
  child.stdout.on('data',async data=>{
   append(data)
   if(!booting||checking)return
   const url=output.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
   if(!url)return
   checking=true
   try{
    const response=await fetch(url+'kickring/index.html',{redirect:'error',signal:AbortSignal.timeout(timeout)})
    if(!response.ok||!(await response.text()).includes('id="pitch"'))throw Error('Kickring HTML unavailable, HTTP '+response.status)
    if(!booting)return
    clearTimeout(timer)
    booting=false
    console.log('READY Kickring '+(exe?'EXE':'source')+' '+elapsed()+' ms')
    resolve(url)
   }catch(error){fail(error.message)}
  })
 })
 async function close(){
  if(child.exitCode!==null||child.signalCode!==null||!child.pid)return
  await new Promise(resolve=>{child.once('close',resolve);child.kill()})
 }
 return {ready,close,log:()=>output}
}
module.exports={startServer}

if(require.main===module){
 const count=Number(process.argv[3]||1)
 ;(async()=>{
  for(let i=0;i<count;i++){
   const server=startServer(process.argv[2])
   try{await server.ready}finally{await server.close()}
  }
 })().catch(e=>{console.error(e);process.exitCode=1})
}
