// Render a complete cycle in Chrome. Optional first argument writes an 8-bar WAV.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    await page.addScriptTag({path:path.resolve(__dirname,'../app/public/lobby-jazz.js')})
    const rate=24000
    const {peak,rms,wav}=await page.evaluate(async({rate,preview})=>{
      const ctx=new OfflineAudioContext(2,Math.ceil(32*4*60/76*rate),rate)
      const jazz=createLobbyJazz(ctx)
      for(let i=0;i<32;i++)jazz.bar(i,i*jazz.barSeconds)
      const buffer=await ctx.startRendering()
      const rms=Array(32).fill(0)
      let peak=0
      const length=Math.floor(8*jazz.barSeconds*rate)
      const pcm=new Int16Array(preview?length*2:0)
      for(let c=0;c<2;c++){
        const data=buffer.getChannelData(c)
        for(let i=0;i<data.length;i++){
          const v=data[i]
          peak=Math.max(peak,Math.abs(v))
          rms[Math.floor(i/(jazz.barSeconds*rate))]+=v*v
          if(preview&&i<length)pcm[i*2+c]=v*32767*Math.min(1,(length-i)/rate)
        }
      }
      const bytes=new Uint8Array(pcm.buffer)
      let wav=''
      for(let i=0;i<bytes.length;i+=16384)wav+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return {peak,rms:rms.map(sum=>Math.sqrt(sum/(2*rate*jazz.barSeconds))),wav:btoa(wav)}
    },{rate,preview:!!process.argv[2]})
    console.log('Jazz peak',peak,'RMS per bar',Math.min(...rms),Math.max(...rms))
    assert(peak<.4&&rms.every(r=>r>.005&&r<.08))
    if(process.argv[2]){
      const audio=Buffer.from(wav,'base64'),header=Buffer.alloc(44)
      header.write('RIFF');header.writeUInt32LE(audio.length+36,4);header.write('WAVEfmt ',8)
      header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
      header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28)
      header.writeUInt16LE(4,32);header.writeUInt16LE(16,34)
      header.write('data',36);header.writeUInt32LE(audio.length,40)
      fs.writeFileSync(process.argv[2],Buffer.concat([header,audio]))
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
