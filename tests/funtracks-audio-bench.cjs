// Run from the repository root with a local Chrome and Playwright.
// Use the same native race capture for each pass. No soundtrack is loaded.
const {chromium}=require('playwright'),fs=require('node:fs'),{spawn}=require('node:child_process')
const dir='out/funtracks/sfx-remaster/',name=process.argv[2]||'after'
const server=spawn(process.execPath,['app/server.mjs','--test'],{windowsHide:true})
const address=new Promise((resolve,reject)=>{
  const t=setTimeout(()=>reject(Error('server timeout')),30000)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(t);resolve(url)}
  })
})
let browser
async function start(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']})
  for(const track of (process.argv[3]||'7,0').split(',').map(Number)){
    const page=await browser.newPage()
    page.on('console',m=>{if(/Turbo Rally audio/.test(m.text()))console.error(m.text())})
    await page.route(url+'probe',r=>r.fulfill({contentType:'text/html',body:'<title>QA</title>'}))
    await page.goto(url)
    await page.click("#profile")
    await page.fill("#nick","SFXprobe")
    await page.click("#saveName")
    await page.waitForFunction(()=>window.PARTY?.preferenceProfile)
    await page.goto(url+'probe')
    if(name==='before')await page.route('**/funtracks/audio.js',r=>r.fulfill({path:dir+'original/app/public/funtracks/audio.js',contentType:'text/javascript'}))
    const result=await page.evaluate(async({track,frames})=>{
      const {raceAudio}=await import('/funtracks/audio.js')
      const mixer=raceAudio(),players=Array.from({length:12},(_,slot)=>({slot}))
      const native=AudioContext,connect=AudioNode.prototype.connect,play=AudioBufferSourceNode.prototype.start
      let ctx,bus,now,live=0,max=0,first=0,starts=0
      const samples=[],used=new Set(),cost=[],latencies=[]
      window.AudioContext=class extends native{
        constructor(){
          super({sampleRate:48000})
          ctx=this
          bus=this.createGain()
          const tap=this.createScriptProcessor(1024,2,2)
          tap.onaudioprocess=e=>samples.push(e.inputBuffer.getChannelData(0).slice(),e.inputBuffer.getChannelData(1).slice())
          bus.connect(tap)
          // Output buffers stay silent, recording only the test input.
          connect.call(tap,this.destination)
        }
      }
      AudioNode.prototype.connect=function(node,...args){
        return connect.call(this,node===ctx?.destination?bus:node,...args)
      }
      AudioBufferSourceNode.prototype.start=function(...args){
        live++
        max=Math.max(live,max)
        starts++
        used.add(this.buffer)
        if(!first)first=performance.now()-begin
        if(!this.loop)latencies.push(performance.now()-now)
        this.addEventListener('ended',()=>live--)
        return play.apply(this,args)
      }
      const wait=n=>new Promise(r=>setTimeout(r,n))
      const begin=performance.now()
      let late=0,peakLag=0
      for(const [index,[ms,model,nitro,nitroReserve,words]] of frames.entries()){
        const due=begin+28*index
        await wait(Math.max(0,due-performance.now()))
        const poses=Int32Array.from(words)
        now=performance.now()
        peakLag=Math.max(peakLag,now-due)
        if(now-due>=28)late++
        mixer.update(-1,{slot:0,model,nitro,nitroReserve},track,1,false,true)
        mixer.telemetry(poses,0,false,players,index*.028)
        cost.push(performance.now()-now)
      }
      mixer.update(-1,null,track,1,false)
      await wait(260)
      mixer.close()
      const percentile=(a,p)=>a.sort((x,y)=>x-y)[Math.floor(p*a.length)]
      let peak=0,power=0,clipped=0
      const pcm=new Int16Array(samples.length*1024)
      for(let j=0;j<samples.length;j++)for(let i=0;i<1024;i++){
        const v=samples[j][i]
        peak=Math.max(peak,Math.abs(v));power+=v*v
        if(Math.abs(v)>=1)clipped++
        pcm[(j>>1)*2048+2*i+j%2]=Math.round(32767*Math.max(-1,Math.min(1,v)))
      }
      let raw=''
      const bytes=new Uint8Array(pcm.buffer)
      for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return {first,starts,max,live,buffers:[...used].reduce((s,c)=>s+c.length*c.numberOfChannels*4,0),
        mean:cost.reduce((a,b)=>a+b)/cost.length,p95:percentile(cost,.95),cueP95:percentile(latencies,.95),
        late,peakLag,peak,rms:Math.sqrt(power/pcm.length),clipped,raw:btoa(raw)}
    },{track,frames:JSON.parse(fs.readFileSync(dir+'trace'+track+'.json'))})
    const {raw,...stats}=result
    console.log(track,stats)
    const p=dir+name+track
    fs.writeFileSync(p+'.json',JSON.stringify(stats,null,2))
    const pcm=Buffer.from(raw,'base64'),h=Buffer.alloc(44)
    h.write('RIFF');h.writeUInt32LE(pcm.length+36,4);h.write('WAVEfmt ',8)
    h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22)
    h.writeUInt32LE(48000,24);h.writeUInt32LE(192000,28);h.writeUInt16LE(4,32)
    h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40)
    fs.writeFileSync(p+'.wav',Buffer.concat([h,pcm]))
    if(!(stats.peak>0)||stats.clipped||stats.live)throw Error('Signal or cleanup failed')
    await page.close()
  }
}
start().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{server.kill();await browser?.close()})
