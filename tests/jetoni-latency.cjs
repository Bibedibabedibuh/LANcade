// node tests/jetoni-latency.cjs. Single local training socket and real C# worker.
// Load the probe only in our fork. Neither timing data nor extra frames go to clients.
const cp=require('node:child_process')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const capacity=256

function probe(){
  const {WebSocket}=require('../app/node_modules/ws')
  const {createInterface}=require('node:readline')
  const ring=Array(capacity)
  const {emit,send}=WebSocket.prototype,spawn=cp.spawn
  function mark(data,stage){
    const match=(stage==='start'?/"idRequest":(\d+)/:/"ack":(\d+)/).exec(data)
    if(!match)return
    const id=Number(match[1]),i=id%capacity
    if(stage==='start')ring[i]={id}
    if(ring[i]?.id===id)ring[i][stage]=performance.now()
  }
  WebSocket.prototype.emit=function(event,data,...rest){
    if(event==='message')mark(data,'start')
    return emit.call(this,event,data,...rest)
  }
  WebSocket.prototype.send=function(data,...rest){
    mark(data,'end')
    return send.call(this,data,...rest)
  }
  cp.spawn=function(file,...args){
    const child=spawn(file,...args)
    if(/JetoniEngine/i.test(file)){
      const write=child.stdin.write
      child.stdin.write=function(data,...rest){
        mark(data,'enter')
        return write.call(this,data,...rest)
      }
      createInterface({input:child.stdout}).on('line',line=>mark(line,'exit'))
    }
    return child
  }
  require('node:module').syncBuiltinESMExports()
  process.once('message',()=>process.send(ring.filter(Boolean)))
}

async function sample(browser,enabled){
  const {start,player,card,source}=require('./jetoni-browser.cjs')
  const server=cp.fork(source,['--test'],{
    silent:true,windowsHide:true,execArgv:enabled?['--require',__filename]:[]
  })
  let page
  try{
    const host=await player(browser,await start(server),'Probe',1280,720)
    page=host.page
    await page.click(card+' .enter')
    await host.frame.locator('#practice').click()
    await host.wait(d=>d.mode==='demo','demo')
    const game=page.frames().find(f=>f.url().includes('/jetoni/'))
    const rows=await game.evaluate(async()=>{
      const ws=socket,receive=ws.onmessage,draw=frame,now=()=>performance.now()
      const samples=[]
      let pendingSample,done
      ws.onmessage=e=>{
        const t=now()
        receive(e)
        const end=now(),d=JSON.parse(e.data)
        if(d.trayAck&&d.ack===pendingSample?.id)Object.assign(pendingSample,{receive:t,handled:end})
      }
      frame=t=>{
        const start=now()
        draw(t)
        if(pendingSample?.handled){
          samples.push({...pendingSample,draw:start,finish:now()})
          pendingSample=null
          done()
        }
      }
      try{
        for(let i=0;i<136;i++)await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('Missing tray reply or render')),2500)
          done=()=>{clearTimeout(timer);resolve()}
          pendingSample={id:serial+1,sent:now()}
          steer(4.4+i%6,true)
        })
        return samples.slice(16)
      }finally{ws.onmessage=receive;frame=draw}
    })
    if(enabled){
      const reply=once(server,'message',{signal:AbortSignal.timeout(3000)})
      server.send('timings')
      const [stages]=await reply
      const lookup=new Map(stages.map(s=>[s.id,s]))
      for(const row of rows){
        const s=lookup.get(row.id)
        assert(s&&s.start<=s.enter&&s.enter<=s.exit&&s.exit<=s.end)
        row.engine=s.exit-s.enter
        row.node=s.end-s.start-row.engine
        row.transport=row.receive-row.sent-(s.end-s.start)
      }
    }
    return rows
  }finally{server.kill();await page?.close()}
}

async function main(){
  const {chromium}=require('playwright')
  const {errors}=require('./jetoni-browser.cjs')
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const plain=await sample(browser,false),rows=await sample(browser,true)
    const quant=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.ceil(q*a.length)-1]
    const latency=r=>r.handled-r.sent
    const delta=quant(rows.map(latency),.5)-quant(plain.map(latency),.5)
    const stages={
      engine:r=>r.engine,node:r=>r.node,transport:r=>r.transport,
      handler:r=>r.handled-r.receive,waitForFrame:r=>r.draw-r.handled,render:r=>r.finish-r.draw
    }
    const worst=rows.slice().sort((a,b)=>latency(b)-latency(a)).slice(0,6)
    const metrics={}
    for(const [name,fn] of Object.entries({...stages,reply:latency,throughDraw:r=>r.finish-r.sent})){
      metrics[name]=[.5,.95].map(q=>Number(quant(rows.map(fn),q).toFixed(3)))
    }
    const slowest=worst.map(r=>['engine','node','transport','handler'].sort((a,b)=>stages[b](r)-stages[a](r))[0])
    console.log(JSON.stringify({samples:rows.length,medianDeltaMs:delta,metrics,slowest},null,2))
    assert.deepEqual(errors,[])
    assert.equal(rows.length,120)
  }finally{await browser.close()}
}

if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
else if(process.send&&process.argv.includes('--test'))probe()
