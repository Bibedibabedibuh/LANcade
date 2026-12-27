// Run with the isolated --test server or a built runtime. No system audio.
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {chromium}=require('playwright')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{
  cwd:path.resolve(__dirname,'..'),windowsHide:true
})
async function run(){
  const url=await new Promise((resolve,reject)=>{
    server.once('error',reject)
    const timeout=setTimeout(()=>reject(Error('Start timeout')),25000)
    server.stdout.on('data',s=>{
      const address=String(s).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
      if(address){clearTimeout(timeout);resolve(address)}
    })
  })
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    const issues=[]
    page.on('pageerror',e=>issues.push(e.message))
    page.on('console',m=>{if(m.text().startsWith('Trigger Squad audio'))issues.push(m.text())})
    await page.goto(url)
    const result=await page.evaluate(async()=>{
      const {botLines}=await import('/triggerfriends/bot-lines.js')
      const {recordings,calls,guns,backgrounds}=await import('/triggerfriends/sound-bank.js')
      const decode=new OfflineAudioContext(2,1,24000)
      const energy=a=>a.reduce((s,v)=>s+v*v,0)
      let checked=0
      for(let i=0;i<recordings.length;i+=8){
        await Promise.all(recordings.slice(i,i+8).map(async file=>{
          const response=await fetch('/triggerfriends/audio/'+file+'.wav')
          if(!response.ok)throw Error('Missing '+file)
          try{
            const b=await decode.decodeAudioData(await response.arrayBuffer())
            if(!energy(b.getChannelData(0)))throw Error('silent')
            checked++
          }catch(e){throw Error(file+': '+e)}
        }))
      }
      const Original=window.AudioContext
      let index=0
      async function render(kind,k,pan=0,band=0,wall=false,level=80,stop=false){
        const ctx=new OfflineAudioContext(2,48000,24000)
        Object.defineProperty(ctx,'state',{value:'running'})
        window.AudioContext=class{constructor(){return ctx}}
        const audio=await import('/triggerfriends/sound.js?offline='+(++index))
        audio.unlock()
        await audio.sound(kind,k,{sound:level},pan,band,wall)
        if(stop)audio.stopSounds()
        const mix=await ctx.startRendering()
        return [0,1].map(n=>energy(mix.getChannelData(n)))
      }
      try{
        const left=await render('step',0,-1),right=await render('step',0,1)
        const far=await render('step',0,1,2,true)
        const muted=await render('radio','Bomb planted',0,0,false,0)
        const stopped=await render('reload',4,0,0,false,80,true)
        const silent=[]
        for(const [type,keys] of [['bot',Object.keys(botLines)],['radio',Object.keys(calls)],['rifle',Object.keys(guns).map(Number)],
          ['reload',Object.keys(guns).map(Number).filter(n=>n!==20)],['burst',[8,9,10,21]],['shot',[0,1,2,3,4,5,6,7,8,9]]]){
          for(const k of keys)if(!(await render(type,k))[0])silent.push(type+' '+k)
        }
        return {checked,left,right,far,muted,stopped,silent,levels:Object.keys(backgrounds).length}
      }finally{window.AudioContext=Original}
    })
    console.log(result)
    assert.deepEqual(issues,[])
    assert.equal(result.levels,10)
    assert.deepEqual(result.silent,[])
    assert.deepEqual(result.muted,[0,0])
    assert.deepEqual(result.stopped,[0,0])
    assert(result.left[0]>result.left[1]*3&&result.right[1]>result.right[0]*3)
    assert(result.far[1]>0&&result.far[1]<result.right[1]*.2)
    console.log('PASS Trigger Squad · WAV, Funk, Waffen, Stereo, Dämpfung, Stummschaltung, Szenenwechsel')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill())
