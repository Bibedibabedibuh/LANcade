// Test-only, monotonic diagnostics. Never persist URLs, profiles or raw socket data.
const {spawn}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')

function timing(suite){
  const origin=performance.now(),dir=process.env.LC_MOTOCROSS_LOG
  const events=[]
  let phase='init'
  function mark(event,values={}){
    events.push({elapsedMs:+(performance.now()-origin).toFixed(2),phase,event,...values})
  }
  function stage(next){
    phase=next
    mark('begin')
  }
  function save(){
    if(!dir)return
    fs.mkdirSync(dir,{recursive:true})
    fs.writeFileSync(path.join(dir,suite+'.json'),JSON.stringify(events,null,2))
  }
  function fail(error){
    mark('failure',{reason:error.name})
    console.error('Last test events',events.slice(-5))
  }
  return {stage,mark,save,fail}
}

function launch(exe,log,onError){
  log.stage('server.start')
  const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
    {cwd:path.resolve(__dirname,'..'),windowsHide:true})
  const closed=new Promise(resolve=>server.once('close',resolve))
  server.stderr.on('data',d=>onError(String(d)))
  const address=new Promise((resolve,reject)=>{
    let output=''
    const timer=setTimeout(()=>reject(new Error('server timeout')),20000)
    function failed(error){
      clearTimeout(timer)
      reject(error)
    }
    server.once('error',failed)
    server.once('exit',code=>failed(new Error('Server exited: '+code)))
    server.once('spawn',()=>log.mark('spawn'))
    function ready(data){
      output+=data
      const url=output.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(!url)return
      clearTimeout(timer)
      server.stdout.off('data',ready)
      log.mark('listening')
      resolve(url)
    }
    server.stdout.on('data',ready)
  })
  async function stop(){
    server.kill()
    await closed
    log.mark('closed')
  }
  return {address,stop}
}

// Arrival at Playwright, not the physical scan-out time of the screen.
async function observe(page,role,log){
  await page.exposeFunction('motocrossTestFrame',state=>log.mark('frame',{role,state}))
  await page.addInitScript(()=>{
    if(location.pathname!=='/motocross/')return
    let last=''
    function inspect(){
      const visible=id=>document.getElementById(id)?.getClientRects().length
      const state=visible('results')?'results':visible('pending')?'pending':
        visible('play')?'race':visible('readyToggle')?'lobby':''
      if(state&&state!==last)window.motocrossTestFrame(state)
      last=state
      requestAnimationFrame(inspect)
    }
    requestAnimationFrame(inspect)
  })
  page.on('websocket',socket=>{
    let lastInput='',lastPhase='',lastScore=''
    socket.on('framesent',({payload})=>{
      if(typeof payload!=='string'||!payload.includes('"input"'))return
      let m
      try{m=JSON.parse(payload)}catch{return}
      if(m.type!=='input'||typeof m.gas!=='boolean')return
      const keys=['gas','brake','back','forward','nitro'].filter(k=>m[k]).join('+')
      if(keys!==lastInput)log.mark('input',{role,round:m.round,keys})
      lastInput=keys
    })
    socket.on('framereceived',({payload})=>{
      if(typeof payload!=='string'||!payload.includes('"players"'))return
      let m
      try{m=JSON.parse(payload)}catch{return}
      const s=m.state
      if(m.type!=='state'||!Array.isArray(s?.players)||!s.design)return
      const key=s.round+'/'+s.phase
      const tick=Math.round(s.elapsed*60)
      if(key!==lastPhase){
        log.mark('snapshot',{role,round:s.round,state:s.phase,tick})
        lastPhase=key
      }
      if(s.phase==='lobby')return
      const points=s.players.map(p=>[p.tricks,p.pending,p.bonus,p.rank])
      const score=key+JSON.stringify(points)
      if(score!==lastScore)log.mark('score',{role,round:s.round,tick,points})
      lastScore=score
    })
  })
}
module.exports={timing,launch,observe}
