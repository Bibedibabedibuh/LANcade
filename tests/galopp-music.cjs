// Render the game's actual Web Audio score without a device or network connection.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const rate=24000

async function render(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    const src=fs.readFileSync(path.join(__dirname,'../app/public/galopp/music.js'))
    return await page.evaluate(async ({rate,src})=>{
      const {RaceMusic}=await import('data:text/javascript;base64,'+src)
      const ctx=new OfflineAudioContext(1,rate*32,rate), music=new RaceMusic()
      music.setup(ctx)
      music.bus=music.mix
      for(let i=0;i<128;i++){
        music.section=i<64?0:i<96?1:2
        music.step(i,i/4)
      }
      const buf=(await ctx.startRendering()).getChannelData(0)
      function energy(t){
        let e=0
        for(const v of buf.subarray(t*rate,t*rate+rate*.055))e+=v*v
        return Math.sqrt(e/(rate*.055))
      }
      const hits=Array.from({length:64},(_,i)=>energy(i/2))
      const tails=hits.map((_,i)=>energy(i/2+.4))
      const peak=buf.reduce((a,b)=>Math.max(a,Math.abs(b)),0)
      const bytes=new Uint8Array(Int16Array.from(buf,(s,i)=>
        Math.round(s*32767*Math.min(1,(buf.length-i)/2400))).buffer)
      let pcm=''
      for(let i=0;i<bytes.length;i+=8192)pcm+=String.fromCharCode(...bytes.subarray(i,i+8192))
      return {hits,tails,peak,pcm:btoa(pcm)}
    },{rate,src:src.toString('base64')})
  }finally{await browser.close()}
}
render().then(({hits,tails,peak,pcm})=>{
  assert.ok(peak>.2&&peak<1,'clipping or silent score')
  assert.ok(hits.every((v,i)=>v>.035&&v>tails[i]*2),'missing quarter-note pulse')
  const data=Buffer.from(pcm,'base64'),header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(36+data.length,4)
  header.write('WAVEfmt ',8);header.writeUInt32LE(16,16)
  header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28)
  header.writeUInt16LE(2,32);header.writeUInt16LE(16,34)
  header.write('data',36);header.writeUInt32LE(data.length,40)
  const shots=path.join(__dirname,'../shots')
  fs.mkdirSync(shots,{recursive:true})
  fs.writeFileSync(path.join(shots,'Galopp-Blitz.wav'),Buffer.concat([header,data]))
  console.log('PASS 64 pulses at 120 BPM in all three arrangements, peak',peak.toFixed(3))
}).catch(error=>{console.error(error);process.exitCode=1})
