// Schedule complete MIDI loops with the real Web Audio voices in headless Chrome.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
async function run(){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  const {remixes}=await import('../app/public/panic/remixes.js')
  const js=fs.readFileSync(path.resolve(__dirname,'../app/public/panic/soundtrack.js'),'utf8')
  await page.addScriptTag({content:js.replace('export function remixScore','function remixScore')})
  assert.deepEqual(remixes.map(s=>s.id),["froggy-s-stage","gargantua-blargg-s-stage","lakitu-s-stage","lunge-fish-s-stage","poochie-s-stage","raphael-the-raven","yoshi-s-stage"])
  assert.deepEqual(remixes.map(s=>s.events.length),[476,4639,1472,456,1716,1891,668])
  // Isolate one short keyboard note. Its stereo return should outlast the
  // voice, while a warning pulse through the same score must end cleanly.
  const tails=await page.evaluate(async id=>{
    async function render(note){
      const rate=24000,ctx=new OfflineAudioContext(2,rate*2,rate)
      const score=remixScore(ctx,{id,ppq:96,beats:8,bpm:120,programs:[25],
        events:note?[[0,0,60,24,100,127,64]]:[]})
      for(let i=0;i<8;i++)score.step(i/4)
      if(!note)score.pulse(0)
      const output=await ctx.startRendering()
      const left=output.getChannelData(0),right=output.getChannelData(1)
      let peak=0,difference=0
      for(let i=rate*.7;i<rate*1.1;i++){
        peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
        difference=Math.max(difference,Math.abs(left[i]-right[i]))
      }
      return {peak,difference,attack:left.subarray(0,rate/5).some(x=>Math.abs(x)>.001)}
    }
    return {synth:await render(true),pulse:await render(false)}
  },remixes[1].id)
  assert.ok(tails.synth.attack&&tails.synth.peak>.0001&&tails.synth.difference>.0001)
  assert.ok(tails.pulse.attack&&tails.pulse.peak<.00001)
  // Test the grid with one supplied kick just before a beat. The renderer
  // should preserve its timing and fill the other three beats exactly once.
  const rhythm=await page.evaluate(async id=>{
    const rate=24000,ctx=new OfflineAudioContext(2,rate*4,rate)
    const scheduled=[]
    const create=ctx.createBufferSource.bind(ctx)
    ctx.createBufferSource=()=>{
      const source=create(),start=source.start.bind(source)
      source.start=at=>{
        scheduled.push([at,source.buffer])
        start(at)
      }
      return source
    }
    const score=remixScore(ctx,{id,ppq:100,beats:4,bpm:120,programs:[-1],
      events:[[99,0,36,20,100,127,64]]})
    for(let i=0;i<16;i++)score.step(i/4)
    const kick=scheduled[0][1]
    const rendered=await ctx.startRendering()
    const samples=rendered.getChannelData(0)
    return {
      kicks:scheduled.filter(([,buffer])=>buffer===kick).map(([time])=>Math.round(time*1000)),
      peaks:[0,.495,1,1.5].map(t=>samples.subarray(t*rate,(t+.1)*rate).some(x=>Math.abs(x)>.02))
    }
  },remixes[1].id)
  assert.deepEqual(rhythm.kicks,[0,495,1000,1500,2000,2495,3000,3500])
  assert.ok(rhythm.peaks.every(Boolean))
  for(const song of remixes){
   assert.equal(song.events[0][0],0)
   assert.equal(new Set(song.events.map(e=>e[1])).size,song.programs.length)
   song.events.forEach(([tick,part,n,len,velocity],i)=>{
    assert.ok(tick>=(song.events[i-1]?.[0]??0)&&tick+len<=song.ppq*song.beats)
    assert.ok(song.programs[part]&&n>0&&n<=127&&len>0&&velocity>0&&velocity<=127)
   })
   for(const stress of [false,true]){
    const levels=await page.evaluate(async({song,stress})=>{
     const rate=24000,duration=60*song.beats/song.bpm
     const ctx=new OfflineAudioContext(2,Math.ceil((duration+4)*rate),rate)
     const score=remixScore(ctx,song,ctx.destination)
     const starts=[]
     let at=0,render
     for(let i=0;i<song.beats*2+8;i++){
      // Keep the number of open voices bounded, just like live scheduling.
      if(i&&i%24===0){
       const wait=ctx.suspend(at-.05)
       if(!render)render=ctx.startRendering()
       else await ctx.resume()
       await wait
      }
      if(i%8===0||i===song.beats*2)starts.push(at)
      at+=score.step(at,stress?{urgent:true,finale:true,level:35,chain:5}:{})
     }
     starts.push(at)
     await ctx.resume()
     const channels=await render
     // Every arrangement should have audible stereo width and retain
     // most of its energy when a phone folds both channels down to mono.
     const left=channels.getChannelData(0),right=channels.getChannelData(1)
     let peak=0,mid=0,side=0
     for(let j=0;j<Math.floor(at*rate);j++){
       mid+=(left[j]+right[j])**2
       side+=(left[j]-right[j])**2
     }
     const rms=starts.slice(1).map((end,i)=>{
      const start=Math.floor(starts[i]*rate),stop=Math.floor(end*rate)
      let energy=0
      for(let c=0;c<2;c++){
       const data=channels.getChannelData(c)
       for(let j=start;j<stop;j++){
        peak=Math.max(peak,Math.abs(data[j]))
        energy+=data[j]*data[j]
       }
      }
      return Math.sqrt(energy/(2*(stop-start)))
     })
     return {peak,width:Math.sqrt(side/mid),min:Math.min(...rms),avg:rms.reduce((a,b)=>a+b)/rms.length,max:Math.max(...rms),loop:rms.at(-1),seconds:at}
    },{song,stress})
    console.log(song.name,stress?'duel':'normal',JSON.stringify(levels))
    assert.ok(levels.peak<.95&&levels.loop>.005)
    assert.ok(levels.width>.06&&levels.width<.45,'stereo and mono compatibility for '+song.name)
    assert.ok(levels.avg>.026&&levels.avg<.037,'matched level for '+song.name)
    if(!stress)assert.ok(Math.abs(levels.seconds-60*(song.beats+4)/song.bpm)<1e-6)
    else assert.ok(levels.seconds<60*song.beats/song.bpm)
   }
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
