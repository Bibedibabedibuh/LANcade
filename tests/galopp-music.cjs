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
      const ctx=new OfflineAudioContext(2,rate*32,rate), music=new RaceMusic()
      music.setup(ctx)
      const groups=[5,3,5,3,3,5,3,3,5,10], beats=[], cues=[]
      let n=1
      for(const size of groups){
        for(let i=0;i<size;i++,n++){
          beats.push(n*500)
          cues.push([beats.length%8===0?'bonus':i%2?'perfect':'hit',n*500,i])
        }
        n+=2
      }
      music.sync(0,500,0,true,beats)
      const woodblocks=[]
      const synth=music.synth.bind(music)
      music.synth=(bus,t,type,from,to,...args)=>{
        if(to===710)woodblocks.push(t*1000)
        synth(bus,t,type,from,to,...args)
      }
      for(let i=0;i<128;i++){
        music.section=i<64?0:i<96?1:2
        music.step(i,i/4)
      }
      // Separate backing and effects during the render so that a loud beat
      // cannot mask a missing effect in the test. Sum both for the preview.
      const merger=ctx.createChannelMerger(2)
      music.bus.disconnect()
      music.mix.disconnect()
      music.bus.connect(merger,0,0)
      music.mix.connect(merger,0,1)
      merger.connect(ctx.destination)
      for(const [grade,ms,index] of cues)music.stroke(grade,ms,index,ms/1000+.035)
      music.stroke('miss',3200,0,3.2)
      music.enabled=false
      music.stroke('perfect',100,0,.1)
      const rendered=await ctx.startRendering()
      const backing=rendered.getChannelData(0), effects=rendered.getChannelData(1)
      const buf=backing.map((v,i)=>v+effects[i])
      function energy(t,channel=backing){
        let e=0
        for(const v of channel.subarray(t*rate,t*rate+rate*.055))e+=v*v
        return Math.sqrt(e/(rate*.055))
      }
      const hits=Array.from({length:64},(_,i)=>energy(i/2))
      const tails=hits.map((_,i)=>energy(i/2+.4))
      const peak=buf.reduce((a,b)=>Math.max(a,Math.abs(b)),0)
      const bytes=new Uint8Array(Int16Array.from(buf,(s,i)=>
        Math.round(s*32767*Math.min(1,(buf.length-i)/2400))).buffer)
      let pcm=''
      for(let i=0;i<bytes.length;i+=8192)pcm+=String.fromCharCode(...bytes.subarray(i,i+8192))
      return {hits,tails,peak,pcm:btoa(pcm),beats,woodblocks,
        strokes:beats.map(ms=>energy(ms/1000+.035,effects)),
        miss:energy(3.2,effects),muted:energy(.1,effects)}
    },{rate,src:src.toString('base64')})
  }finally{await browser.close()}
}
render().then(({hits,tails,peak,pcm,beats,woodblocks,strokes,miss,muted})=>{
  assert.ok(peak>.2&&peak<1,'clipping or silent score')
  assert.ok(hits.every((v,i)=>v>.022&&v>tails[i]*2),'missing quarter-note pulse')
  assert.deepEqual(woodblocks,beats)
  assert.ok(strokes.every(v=>v>.025)&&miss>.025,'missing impact sound')
  assert.equal(muted,0)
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
  console.log('PASS 64 pulses,',beats.length,'strokes, rests, miss and mute. Peak',peak.toFixed(3))
}).catch(error=>{console.error(error);process.exitCode=1})
