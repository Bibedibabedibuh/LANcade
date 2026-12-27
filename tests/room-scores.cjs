// Render a complete cycle in Chrome and check the actual signal per bar.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    const {roomThemes}=await import('../app/public/room-themes.js')
    const source=fs.readFileSync(path.resolve(__dirname,'../app/public/room-score.js'),'utf8')
    await page.addScriptTag({content:source.replace('export function roomScore','function roomScore')})
    for(const [id,theme] of Object.entries(roomThemes)){
      const stats=await page.evaluate(async theme=>{
        const rate=24000,duration=theme.bass.length*30/theme.bpm
        const ctx=new OfflineAudioContext(2,Math.ceil(32*duration*rate),rate)
        const score=roomScore(ctx,theme)
        for(let i=0;i<32;i++)score.bar(i,i*score.barSeconds)
        const buffer=await ctx.startRendering()
        const energy=Array(32).fill(0)
        let peak=0
        for(let c=0;c<2;c++){
          const data=buffer.getChannelData(c)
          for(let i=0;i<data.length;i++){
            const v=data[i]
            peak=Math.max(peak,Math.abs(v))
            energy[Math.floor(i/(duration*rate))]+=v*v
          }
        }
        const rms=energy.map(sum=>Math.sqrt(sum/(2*duration*rate)))
        return {peak,min:Math.min(...rms),max:Math.max(...rms),avg:rms.reduce((a,b)=>a+b)/32}
      },theme)
      console.log(id,...Object.values(stats).map(x=>x.toFixed(4)))
      assert(stats.peak<.85&&stats.min>.004&&stats.avg>.015&&stats.avg<.023&&stats.max<.04,id)
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
