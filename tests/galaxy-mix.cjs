// Exercise the real Web Audio nodes on a deterministic clock without playing
// through the host speakers. Compare repeated network frames to one alert.
const {chromium}=require('playwright')
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const root=path.join(__dirname,'..')
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    const files=['score','sound','local-audio','rules'].map(name=>readFileSync(path.join(root,'app/public/galaxy',name+'.js'),'utf8'))
    const sample=await page.evaluate(async([score,source,local,rules])=>{
      const module=js=>URL.createObjectURL(new Blob([js],{type:'text/javascript'}))
      const {sound}=await import(module(source.replace('./score.js',module(score)).replace('./local-audio.js',module(local)).replace('./rules.js',module(rules))))
      const ctx=new OfflineAudioContext(1,24000*4,24000)
      let now=0,music,notes=0
      const gains=[]
      const make=ctx.createOscillator.bind(ctx)
      ctx.createOscillator=()=>{notes++;return make()}
      window.AudioContext=class{
        get state(){return 'running'}
        get currentTime(){return now}
        get destination(){return ctx.destination}
        createGain(){const g=ctx.createGain();gains.push(g);return g}
      }
      window.setInterval=fn=>{music=fn}
      sound.unlock()
      const levels=gains.map(g=>g.gain.value)
      music()
      sound.update({phase:'running',world:null})
      music()
      if(notes!==0)throw Error('Missing world started a lobby jingle')
      sound.update({phase:'lobby'})
      music()
      if(!notes)throw Error('Lobby jingle missing')
      const w={boss:0,stage:1,fx:[],shots:[],weapon:0}
      const update=()=>sound.update({phase:'running',world:w})
      const added=[]
      for(let i=0;i<76;i++){
        now=i*.05
        if(i>=14&&i<66&&i%2===0)w.shots=[[i,0,232,140]]
        if(i>=10&&i<30)w.pending={id:1}
        else delete w.pending
        if(i>=31&&i<64)w.alert={id:1}
        else delete w.alert
        if(i===11)w.fx=[{id:1,type:'seekers',size:3}]
        if(i===48)w.fx=[{id:2,type:'boom',size:24}]
        if(i===55)w.fx=[{id:3,type:'formation',points:250}]
        if(i===67)w.fx=[{id:4,type:'maximum'}]
        if(i>=68&&i%2===0){
          w.weapon=(i-68)/2%3
          w.shots=[[i,w.weapon,232,140,w.weapon===1?48:0,4]]
        }
        const start=notes
        update()
        if([10,11,13,31,33,55,57,67,68,69,70,72].includes(i))added.push(notes-start)
        music()
      }
      const calls=[],counts=[]
      Object.defineProperty(window,'speechSynthesis',{value:{
        getVoices:()=>[{lang:'en-US',localService:true}],cancel(){},speak(u){calls.push(u.text)}
      }})
      window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
      for(const left of [31,30,30,15,14,14,5,5,4,3,2,1,0]){
        const before=notes
        sound.update({phase:'running',world:w,time:60-left,settings:{minutes:1,mode:'score'},rows:[{slot:left>14?0:1,rank:1}]})
        counts.push(notes-before)
      }
      const result=await ctx.startRendering()
      const data=result.getChannelData(0),pcm=new Int16Array(data.length)
      let peak=0
      for(let j=0;j<data.length;j++){
        peak=Math.max(peak,Math.abs(data[j]))
        pcm[j]=Math.round(data[j]*32767)
      }
      let raw=''
      const bytes=new Uint8Array(pcm.buffer)
      for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return {audio:btoa(raw),levels,peak,added,calls,counts}
    },files)
    assert.deepEqual(sample.levels.map(n=>+n.toFixed(2)),[.46,.60,1.20])
    assert.deepEqual(sample.added,[2,2,0,5,0,3,0,5,3,0,3,3])
    assert.deepEqual(sample.calls,[],'Countdown must use tones only')
    assert.deepEqual(sample.counts,[0,1,0,0,3,0,1,0,1,1,1,1,0])
    assert.ok(sample.peak>.04&&sample.peak<1)
    const pcm=Buffer.from(sample.audio,'base64'),header=Buffer.alloc(44)
    header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8)
    header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
    header.writeUInt32LE(24000,24);header.writeUInt32LE(48000,28);header.writeUInt16LE(2,32)
    header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
    mkdirSync(path.join(root,'shots'),{recursive:true})
    writeFileSync(path.join(root,'shots/galaxy-mix.wav'),Buffer.concat([header,pcm]))
    console.log('PASS music, rapid fire, single alarm, explosion. Peak',sample.peak)
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
