const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const jump=process.argv.includes('--antigrav')
const crash=process.argv.includes('--descent')
const collisions=process.argv.includes('--collisions')
const root=collisions?'out/vectorfall/collisions/':crash?'out/vectorfall/descent/':jump?'out/vectorfall/antigrav/':'out/vectorfall/impact/'
fs.mkdirSync(root,{recursive:true})
const order=['pickup','boost','brake','hit','blast','jump','land','low','up','shield','activate','perfect']
async function render({order,old}){
 let seed=127
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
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
   if(!fx.ready){
     for(let i=0;i<200&&window.cached<expected;i++)await new Promise(r=>setTimeout(r,10))
     if(window.cached!==expected)throw Error('sound bank failed '+window.cached)
   }
   window.LANcadeAudio.effects=kind!=='mute'
   window.dispatchEvent(new Event('pointerdown'))
   fx.set(true)
   if(fx.ready&&!await fx.ready())throw Error('Missing remastered audio')
   fx.speed(0)
   if(kind==='mixed'||kind==='mute'){
     fx.speed(720,1)
     fx.approach({hazard:'traffic',closed:[1]},21,0)
     for(const k of ['boost','blast','hit','pickup'])fx.effect(k)
   }else fx.effect(kind)
   let rendered
   if(kind.startsWith('shaft')){
     const {course,flight,pilot,step,move,indicatedSpeed}=await import('/vectorfall/rules.js')
     const sector=Number(kind.at(-1)),settings={tempo:100,sector:(sector+1)%3,mode:'standard',protect:15,events:false}
     const b=course(31415,settings)(22),g=b.gates[0]
     const p=pilot({id:'one',ship:3},6,settings)
     const descend=old?null:(await import('/vectorfall/descent.js')).descent()
     const stops=[]
     for(let i=0;i<120;i++)stops.push(ctx.suspend(i/60).then(()=>{
       const t=g.tick+i-41
       if(p.exit==null){
         if(sector===1&&i===24)move(p,'down',b.n,t)
         if(sector===2&&i===29)move(p,'right',b.n,t)
         step(p,t,b.n,g.v,b)
         if(flight(p,t,settings).d>=g.start)Object.assign(p,{exit:t,cause:g.k,pitEnd:g.end,
           reason:p.low?'release':'height',hits:sector===2?2:1})
       }
       if(sector===1&&i===24)fx.effect('low')
       const run=flight(p,p.exit??t,settings),f=descend?.(p,t,b,run)
       if(!old)fx.descent(f,p)
       if(old&&i===68)fx.effect('blast')
       fx.speed(f?f.speed*(1-f.quiet):indicatedSpeed(p,t,run.v),0,0,0,run.d)
       return OfflineAudioContext.prototype.resume.call(ctx)
     }))
     rendered=ctx.startRendering()
     await Promise.all(stops)
   }
   if(kind==='flight'){
     // Use actual engine routing and sample gains, excluding music and HUD cues.
     const mag=old?null:await import('/vectorfall/magnetic.js')
     const speed=a=>fx.speed(560,0,0,0,0,-90,0,0,null,mag?mag.glide({air:a,jumpTicks:57}):0)
     speed(0)
     const stops=[]
     for(let i=0;i<120;i+=2){
       stops.push(ctx.suspend(i/60).then(()=>{
         const a=i-30
         speed(a>=0&&a<56?a+1:0)
         if(a===0)fx.effect(old?'jump':'jumpGap')
         if(a===56)fx.effect(old?'land':'landGap',mag?mag.impact(57,false):1)
         if(i===110)fx.speed(0)
         return OfflineAudioContext.prototype.resume.call(ctx)
       }))
     }
     rendered=ctx.startRendering()
     await Promise.all(stops)
   }
   const result=await (rendered||ctx.startRendering()),l=result.getChannelData(0),r=result.getChannelData(1)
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
async function renderCollisions({rows,old}){
 const {audio}=await import('/vectorfall/audio.js')
 const {drivePulse}=await import('/vectorfall/drive.js')
 const {course,flight,indicatedSpeed,fall}=await import('/vectorfall/rules.js')
 const {descent}=await import('/vectorfall/descent.js')
 const {shelter}=await import('/vectorfall/atmosphere.js')
 const {lengths}=await import('/vectorfall/sfx.js')
 const meter=[]
 let ctx
 window.AudioContext=class extends OfflineAudioContext{
   constructor(){super(2,38400,24000);ctx=this}
   resume(){return Promise.resolve()}
   close(){}
 }
 window.LANcadeAudio={effects:true,music:false}
 for(const [id,row] of rows.entries()){
   let seed=127
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   const {gate,r,poses}=row,b=course(31415,r)(22)
   const descend=descent()
   b.gates=gate.hazard==='attack'?[]:[gate]
   window.cached=0
   const fx=audio()
   // Verify the real worker once per bank. For the other takes the
   // same pre-rendered PCM is available through the synchronous fallback.
   if(!id&&!fx.ready){
     for(let i=0;i<400&&window.cached<Object.keys(lengths).length;i++)await new Promise(r=>setTimeout(r,10))
     if(window.cached!==Object.keys(lengths).length)throw Error('sound cache failed '+window.cached)
     window.Worker=undefined
   }
   fx.unlock();fx.set(true)
   if(fx.ready&&!await fx.ready())throw Error('Missing remastered audio')
   const stops=[]
   for(let i=0;i<96;i++){
     stops.push(ctx.suspend(i/60).then(()=>{
       const t=gate.tick+i-30,p=poses[i],run=flight(p,p.exit??t,r)
       const f=descend(p,t,b,run),wet=shelter(run.d)
       fx.descent(f,p)
       if(!old&&!f)fx.collision(p,t,wet)
       if(i===30&&old&&!fall(gate.k)){
         if(row.mode==='near')fx.beep(630,.085,750)
         else fx.effect(p.exit==null?'hit':'blast')
       }
       if(i===58&&row.mode==='repair')fx.effect('shield')
       fx.speed(f?f.speed*(1-f.quiet):indicatedSpeed(p,t,run.v),drivePulse(p,t),0,wet,run.d)
       return OfflineAudioContext.prototype.resume.call(ctx)
     }))
   }
   const rendering=ctx.startRendering()
   await Promise.all(stops)
   const result=await rendering,l=result.getChannelData(0),rgt=result.getChannelData(1)
   const pcm=new Int16Array(2*l.length)
   let peak=0,sum=0
   for(let i=0;i<l.length;i++){
     const fade=Math.min(1,i/360,(l.length-1-i)/1600)
     peak=Math.max(peak,Math.abs(l[i]),Math.abs(rgt[i]))
     if(i>=12000)sum+=(l[i]**2+rgt[i]**2)*.5
     pcm[2*i]=l[i]*32767*fade;pcm[2*i+1]=rgt[i]*32767*fade
   }
   let data='',bytes=new Uint8Array(pcm.buffer)
   for(let i=0;i<bytes.length;i+=4096)data+=String.fromCharCode(...bytes.subarray(i,i+4096))
   await window.writeTake(id,btoa(data))
   meter.push({title:row.title,peak,rmsDb:10*Math.log10(sum/(l.length-12000))})
   fx.close()
 }
 return meter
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
     if(/^\/vectorfall\/effects\/[\w-]+\.(ogg|txt)$/.test(url))return route.fulfill({path:path.join('app/public',url)})
     if(!/^\/(vectorfall\/)?[\w-]+\.js$/.test(url)&&url!=='/triggerfriends/three.module.min.js')return route.abort()
     const file=path.join(old&&url.startsWith('/vectorfall/')?root+'before':'app/public',url)
     let body=fs.readFileSync(file,'utf8').replace('samples.set(kind,buffer)','samples.set(kind,buffer);window.cached++')
     if(collisions&&url.endsWith('sfx.js'))body=body.replace('export function synthesize(kind){',
        'const memo=new Map(); export function synthesize(kind){if(!memo.has(kind))memo.set(kind,create(kind));return memo.get(kind)} function create(kind){')
     return route.fulfill({contentType:'text/javascript',body})
   })
   await page.goto('http://localhost:4417/')
   if(collisions){
     const dir=old?'before/':'after/'
     const rows=JSON.parse(fs.readFileSync(root+dir+'fixtures.json'))
     await page.exposeFunction('writeTake',(id,pcm)=>save(dir+id,Buffer.from(pcm,'base64')))
     const meter=await page.evaluate(renderCollisions,{rows,old})
     assert.deepEqual(errors,[])
     for(const m of meter)assert.ok(m.peak>.04&&m.peak<.8&&Number.isFinite(m.rmsDb),m.title)
     values[dir.slice(0,-1)]=meter
     console.log(dir,meter.length,Math.max(...meter.map(m=>m.peak)))
     await page.close()
     continue
   }
   const list=crash?['shaft0','shaft1','shaft2']:jump?['flight','jump','land',...(old?[]:['jumpGap','landGap','landHard'])]:order
   const {meter,clips}=await page.evaluate(render,{order:list,old})
   assert.deepEqual(errors,[])
   const label=old?'Vorher':'Nachher'
   values[label]=meter
   console.table(meter)
   assert.equal(meter.mute.peak,0)
   if(!old){
     for(const k of list)assert.ok(meter[k].peak>.04&&meter[k].peak<.60,k)
     assert.ok(meter.mixed.peak<.80)
     if(!jump&&!crash&&values.Vorher)for(const k of ['pickup','boost','brake','hit','blast'])assert.ok(meter[k].rms500<values.Vorher[k].rms500-5,k)
   }
   if(crash)for(const k of list)save(label+k,Buffer.from(clips[k],'base64'))
   else if(jump)save(label,Buffer.from(clips.flight,'base64'))
   else save(label,Buffer.concat(order.map(k=>Buffer.from(clips[k],'base64'))))
   await page.close()
 }
 fs.writeFileSync(root+'Mix.json',JSON.stringify(values,null,2))
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
