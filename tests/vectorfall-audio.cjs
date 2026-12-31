const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const root='out/vectorfall/impact/'
fs.mkdirSync(root,{recursive:true})
const order=['pickup','boost','brake','hit','blast','jump','land','low','up','shield','activate','perfect']
async function render({order}){
 const {audio}=await import('/vectorfall/audio.js')
 const expected=Object.keys((await import('/vectorfall/sfx.js')).lengths).length
 let ctx
 window.AudioContext=class extends OfflineAudioContext{
   constructor(){super(2,24000*2,24000);ctx=this}
   resume(){return Promise.resolve()}
   close(){}
 }
 const clips={},meter={}
 window.LANcadeAudio={effects:true,music:false}
 for(const kind of [...order,'mixed','mute']){
   window.cached=0
   const fx=audio()
   for(let i=0;i<200&&window.cached<expected;i++)await new Promise(r=>setTimeout(r,10))
   if(window.cached!==expected)throw Error('sound bank failed '+window.cached)
   window.LANcadeAudio.effects=kind!=='mute'
   window.dispatchEvent(new Event('pointerdown'))
   fx.set(true);fx.speed(0)
   if(kind==='mixed'||kind==='mute'){
     fx.speed(720,1)
     fx.approach({hazard:'traffic',closed:[1]},21,0)
     for(const k of ['boost','blast','hit','pickup'])fx.effect(k)
   }else fx.effect(kind)
   const result=await ctx.startRendering(),l=result.getChannelData(0),r=result.getChannelData(1)
   let peak=0,sum=0,last=0
   for(let i=0;i<l.length;i++){
     peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
     if(i<12000)sum+=(l[i]*l[i]+r[i]*r[i])*.5
     if(Math.abs(l[i])>.008)last=i
   }
   meter[kind]={peak:+peak.toFixed(4),rms500:sum?+(10*Math.log10(sum/12000)).toFixed(2):null,ms:Math.round(last/24)}
   if(kind!=='mute'&&kind!=='mixed'){
     const n=Math.min(l.length,last+4560),samples=new Int16Array(n*2)
     for(let i=0;i<n;i++){samples[2*i]=Math.max(-1,Math.min(1,l[i]))*32767;samples[2*i+1]=Math.max(-1,Math.min(1,r[i]))*32767}
     let b='',bytes=new Uint8Array(samples.buffer)
     for(let i=0;i<bytes.length;i+=4096)b+=String.fromCharCode(...bytes.subarray(i,i+4096))
     clips[kind]=btoa(b)
   }
   fx.close()
 }
 return {meter,clips}
}
function save(file,pcm){
 const head=Buffer.alloc(44)
 head.write('RIFF');head.writeUInt32LE(pcm.length+36,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16)
 head.writeUInt16LE(1,20);head.writeUInt16LE(2,22);head.writeUInt32LE(24000,24);head.writeUInt32LE(96000,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34)
 head.write('data',36);head.writeUInt32LE(pcm.length,40)
 fs.writeFileSync(root+file+'.wav',Buffer.concat([head,pcm]))
}
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const values={}
 try{
 for(const old of [true,false]){
   if(old&&!fs.existsSync(root+'before/vectorfall/audio.js'))continue
   const page=await browser.newPage(),errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.context().route('**/*',route=>{
     const url=new URL(route.request().url()).pathname
     if(url==='/')return route.fulfill({contentType:'text/html',body:'<body></body>'})
     if(url.endsWith('/count'))return route.fulfill({json:0})
     if(!/^\/(vectorfall\/)?[\w-]+\.js$/.test(url))return route.abort()
     const file=path.join(old&&url.startsWith('/vectorfall/')?root+'before':'app/public',url)
     const body=fs.readFileSync(file,'utf8').replace('samples.set(kind,buffer)','samples.set(kind,buffer);window.cached++')
     return route.fulfill({contentType:'text/javascript',body})
   })
   await page.goto('http://localhost:4417/')
   const {meter,clips}=await page.evaluate(render,{order})
   assert.deepEqual(errors,[])
   const label=old?'Vorher':'Nachher'
   values[label]=meter
   console.table(meter)
   assert.equal(meter.mute.peak,0)
   if(!old){
     for(const k of order)assert.ok(meter[k].peak>.04&&meter[k].peak<.60,k)
     assert.ok(meter.mixed.peak<.80)
     if(values.Vorher)for(const k of ['pickup','boost','brake','hit','blast'])assert.ok(meter[k].rms500<values.Vorher[k].rms500-5,k)
   }
   save(label,Buffer.concat(order.map(k=>Buffer.from(clips[k],'base64'))))
   await page.close()
 }
 fs.writeFileSync(root+'Mix.json',JSON.stringify(values,null,2))
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
