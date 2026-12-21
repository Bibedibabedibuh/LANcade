// Render in Chromium without a sound device. Optional argument saves a 6 s stereo WAV.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
if(process.argv[2])assert.equal(path.extname(process.argv[2]).toLowerCase(),'.wav','Expected a WAV output path')
const rate=44100

async function render(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    const src=fs.readFileSync(path.join(__dirname,'../app/public/aimgott/audio.js'),'base64')
    return await page.evaluate(async ({src,rate,save})=>{
      const {Soundtrack}=await import('data:text/javascript;base64,'+src)
      const c=new OfflineAudioContext(2,rate*14,rate)
      const s=new Soundtrack()
      const start=performance.now()
      s.setup(c)
      const setupMs=performance.now()-start
      const times=[.15,1.35,2.75,4.35]
      const guns=['pistol','m4','ak','awp']
      guns.forEach((gun,i)=>s.trigger('shoot',gun,times[i]))
      s.trigger('shoot','pistol',.66)
      for(let i=0;i<4;i++){
        s.trigger('shoot','m4',1.96+i*.10)
        s.trigger('shoot','ak',3.43+i*.115)
      }
      // Full cadence, superimposed hit/miss feedback and background loop.
      for(let i=0;i<46;i++) s.beat(i,6+i*60/96/4)
      for(const [gun,at,dt] of [['m4',7,.1],['ak',10,.115]]){
        for(let i=0;i<24;i++){
          s.trigger('shoot',gun,at+i*dt)
          s.trigger(i%2?'hit':'miss',gun,at+i*dt+.023)
        }
      }
      s.trigger('appear',null,12.95)
      s.trigger('rival',null,13.2)
      const rendered=await c.startRendering()
      const l=rendered.getChannelData(0), r=rendered.getChannelData(1)
      const rms=(at,span,stereo=false)=>{
        let e=0
        for(let i=Math.round(rate*at);i<Math.round(rate*(at+span));i++)
          e+=(stereo?l[i]-r[i]:l[i])**2
        return Math.sqrt(e/(rate*span))
      }
      let peak=0
      for(let i=0;i<l.length;i++) peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
      const shots=times.map(at=>({attack:rms(at,.04),tail:rms(at+.14,.12),width:rms(at+.015,.1,true)}))
      const results={setupMs,peak,shots,bolt:rms(5.08,.06),music:rms(6,.9),automatic:rms(7,2.4)}
      if(save){
        const samples=new Int16Array(rate*12)
        for(let i=0;i<rate*6;i++){
          samples[i*2]=Math.round(l[i]*32767)
          samples[i*2+1]=Math.round(r[i]*32767)
        }
        let pcm=''
        const bytes=new Uint8Array(samples.buffer)
        for(let i=0;i<bytes.length;i+=8192) pcm+=String.fromCharCode(...bytes.subarray(i,i+8192))
        results.pcm=btoa(pcm)
      }
      return results
    },{src,rate,save:!!process.argv[2]})
  }finally{await browser.close()}
}

render().then(({pcm,...result})=>{
  console.log(result)
  assert.ok(result.peak>.5 && result.peak<.97)
  assert.ok(result.shots.every(s=>s.attack>.05 && s.tail>.0005 && s.width>.001))
  assert.ok(result.bolt>.005)
  assert.ok(result.music>0 && result.automatic>result.music*4)
  if(!pcm)return
  const data=Buffer.from(pcm,'base64'),header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(36+data.length,4)
  header.write('WAVEfmt ',8);header.writeUInt32LE(16,16)
  header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28)
  header.writeUInt16LE(4,32);header.writeUInt16LE(16,34)
  header.write('data',36);header.writeUInt32LE(data.length,40)
  fs.writeFileSync(process.argv[2],Buffer.concat([header,data]))
}).catch(error=>{console.error(error);process.exitCode=1})
