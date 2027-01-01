// Schedule complete MIDI loops with the real Web Audio voices in headless Chrome.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
async function run(){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  const {remixes}=await import('../app/public/bugbusters/remixes.js')
  const js=fs.readFileSync(path.resolve(__dirname,'../app/public/bugbusters/soundtrack.js'),'utf8')
  await page.addScriptTag({content:js.replace('export function chipScore','function chipScore')})
  assert.deepEqual(remixes.map(s=>[s.id,s.events.length,s.bpm,s.beats]),[['chill',2261,120,253],['fever',2282,125,374]])
  for(const song of remixes){
   assert.equal(song.events[0][0],0)
   assert.equal(new Set(song.events.map(e=>e[1])).size,10)
   song.events.forEach(([tick,part,n,len,velocity],i)=>{
    assert.ok(tick>=(song.events[i-1]?.[0]??0)&&tick+len<=song.ppq*song.beats)
    assert.ok(song.programs[part]&&n>0&&n<=127&&len>0&&velocity>0&&velocity<=127)
   })
   for(const stress of [false,true]){
    const levels=await page.evaluate(async({song,stress})=>{
     const rate=24000,duration=60*song.beats/song.bpm
     const ctx=new OfflineAudioContext(2,Math.ceil((duration+2)*rate),rate)
     const score=chipScore(ctx,song,ctx.destination)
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
      at+=score.step(at,stress?{last:true,team:true,boss:3,chain:4,ratio:1}:{})
     }
     starts.push(at)
     await ctx.resume()
     const channels=await render
     let peak=0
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
     return {peak,min:Math.min(...rms),avg:rms.reduce((a,b)=>a+b)/rms.length,max:Math.max(...rms),loop:rms.at(-1),seconds:at}
    },{song,stress})
    console.log(song.name,stress?'boss':'normal',JSON.stringify(levels))
    assert.ok(levels.peak<.95&&levels.min>.001&&levels.loop>.005)
    assert.ok(levels.avg>.01&&levels.avg<.09)
    if(!stress)assert.ok(Math.abs(levels.seconds-60*(song.beats+4)/song.bpm)<1e-6)
    else assert.ok(levels.seconds<60*song.beats/song.bpm)
   }
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
