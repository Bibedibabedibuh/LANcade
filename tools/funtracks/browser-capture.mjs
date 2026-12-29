import {raceAsset} from '../../app/games/funtracks/engine.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const root='out/funtracks/pairs/'
  for(const spec of process.argv.slice(2)){
    const dir=root+spec+'/'
    if(!/^[0-6]-\d+-\d{3}$/.test(spec))throw Error(spec)
    const track=+spec[0],{shots,frames,wait}=JSON.parse(readFileSync(dir+'data.json'))
    const page=await browser.newPage({viewport:{width:320,height:200}})
    page.on('pageerror',console.error)
    page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,200))})
    await page.route('**/*',async r=>{
      const path=new URL(r.request().url()).pathname
      if(path==='/')return r.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:320px;height:200px"></canvas>'})
      if(path.startsWith('/funtracks/')){
        const [,,k,id]=path.split('/')
        try{return await r.fulfill({body:raceAsset(k,+id)})}catch{return r.abort()}
      }
      if(path==='/lancade-logo.webp')return r.fulfill({contentType:'image/webp',path:'app/public/lancade-logo.webp'})
      if(path==='/audio.js')return r.fulfill({contentType:'text/javascript',body:readFileSync('app/public/funtracks/audio.js','utf8').replace('return {update,telemetry,close','return {buffer,update,telemetry,close')})
      if(path.endsWith('.js'))return r.fulfill({contentType:'text/javascript',path:'app/public/funtracks'+path})
      return r.abort()
    })
    await page.goto('http://localhost:38975/')
    const raw=await page.evaluate(async({track,frames})=>{
      const {raceAudio}=await import('/audio.js')
      // Schedule every telemetry update on its simulation timestamp, without
      // introducing real-time browser or network jitter.
      let clock=0
      const ctx=new OfflineAudioContext(2,Math.ceil(frames.length*.028*22050),22050)
      window.AudioContext=class{constructor(){
        return new Proxy(ctx,{get:(o,k)=>{
          if(k==='currentTime')return clock
          if(k==='state')return 'running'
          if(k==='createBufferSource')return ()=>{
            const src=o.createBufferSource(),start=src.start.bind(src)
            src.start=(_,offset)=>start(clock,offset)
            return src
          }
          const v=o[k];return typeof v==='function'?v.bind(o):v
        }})
      }}
      const player={slot:0,model:0},audio=raceAudio()
      audio.update(-1,player,track,1,false)
      const pause=n=>new Promise(r=>setTimeout(r,n))
      const ids=new Set(track===0?[80]:track===1?[98]:[])
      for(const [t,p,events,loops] of frames)for(const l of [events,loops])for(let i=0;i<l.length;i+=8){
        const id=l[i]>=0?144:l[i+2]
        if(id!==136&&id!==183)ids.add(id)
      }
      await Promise.all(['engine/0',...[...ids].map(id=>'fx/'+id)].map(audio.buffer))
      for(const [t,p,events,loops] of frames){
        clock=(t-frames[0][0])*.028
        const positions=[...p,...loops,...events]
        audio.telemetry(positions,0,0,[player],(t+200)*.028)
        if(clock===0)await pause(15)
        await Promise.resolve();await Promise.resolve()
      }
      await pause(10)
      const b=await ctx.startRendering()
      return Array.from(b.getChannelData(0),(v,i)=>Math.round(Math.max(-1,Math.min(1,(v+b.getChannelData(1)[i])*.5))*32767))
    },{track,frames})
    writeFileSync(dir+'web.raw',Buffer.from(new Int16Array(raw).buffer))
    if(!process.env.SOUNDONLY){
      await page.evaluate(async track=>{
        const {raceScene}=await import('/scene.js')
        window.lcPersonal={graphicsSet:1}
        window.scene=raceScene(document.querySelector('canvas'),document.createElement('canvas'),console.error)
        window.state={round:1,players:[{slot:0,model:0,profileColor:'#ea2324'}],track}
      },track)
      for(const [t,...packets] of shots){
        if(+spec.slice(-3)<200&&![wait-36,wait+2,wait+14,wait+43].includes(t)){
          if(Buffer.from(packets[0],'base64').length>788)await page.evaluate(b=>window.scene.packet(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer,window.state,0),packets[0])
          continue
        }
        await page.evaluate(packets=>{
          delete document.querySelector('canvas').dataset.draws
          for(const b of packets)window.scene.packet(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer,window.state,0)
        },packets)
        await page.waitForFunction(()=>+document.querySelector('canvas').dataset.draws>0,null,{timeout:5000})
        if(t>=wait-1)await page.screenshot({path:dir+'web'+t+'.png'})
      }
    }
    console.log(spec)
    await page.close()
  }
}finally{await browser.close()}
