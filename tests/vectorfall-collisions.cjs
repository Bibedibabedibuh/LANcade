// Capture the same inputs through the production tick, then render the
// resulting snapshots on the real scene clock. No live room or profile.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const momentum=process.argv.includes('--momentum')
const out=path.resolve(momentum?'out/vectorfall/momentum':'out/vectorfall/collisions'),pub=path.resolve('app/public')
const old=process.argv.includes('--before'),dir=out+(old?'/before':'/after')
const menu=[
  ['Gegenverkehr · Spectre',0,'traffic',0,0],['Transportkonvoi · Fracht',1,'convoy',1,0],
  ['Wartungsdrohne',4,'drone',1,2],['Schwebecontainer',3,'cargo',0,1],
  ['Fahrbahneinsturz',2,'collapse',0,0],['Sperrbalken unten',6,'rotor',1,1],
  ['Sperrbalken oben',14,'rotor',0,2],['Reaktordruckwelle',8,'wave',1,2],
  ['Fallender Stahlträger',10,'girder',0,1],
  ...['Einzelblock','Doppelblock','Blockreihe','Frachtkiste','Scanner-Drohne','Schiebesperre','Sprungrampe',
    'Schlucht I','Laserbarriere','Schlucht II','Rolltor','Kühlleitungen','Hubtor','Hydraulikpresse',
    'Schwenktor','Drehverschluss','Schlucht III','Irisblende'].map((name,k)=>[name,k,null,+(k%2===0&&![7,9,16].includes(k)),k%3]),
  ['Angriffsdrohne',4,'attack',0,2],['Gegenverkehr · Vanguard',0,'traffic',1,1,1],
  ['Gegenverkehr · Interceptor',0,'traffic',0,2,2],['Gegenverkehr · Phantom',0,'traffic',1,0,3],
  ['Transportkonvoi · Spule',1,'convoy',0,1],['Transportkonvoi · Kapsel',1,'convoy',1,2],
  ['Streifschuss',5,null,1,0,0,'graze'],['Knapp vorbei',0,'traffic',0,2,0,'near'],
  ['Startschutz',0,null,1,1,0,'protected'],['Schildreparatur',0,null,1,2,0,'repair']
]
async function fixtures(){
 if(old&&fs.existsSync(dir+'/fixtures.json'))return JSON.parse(fs.readFileSync(dir+'/fixtures.json'))
 const {tick,match,input}=await import('../app/games/vectorfall/engine.mjs')
 const {chasm,lateral,fall,move}=await import('../app/public/vectorfall/rules.js')
 const list=menu.map(([title,k,hazard,shield,sector,j=0,mode])=>{
   const r={tempo:100,sector:(sector+1)%3,mode:'solo',protect:mode==='protected'?300:0,events:false}
   const game=match([{id:'one',ship:3,profileColor:'#ea3725'}],r,31415),track=game.track,b=track(22)
   const {tick:at,d,v,phase,n}=b.gates[0]
   const gate={i:22,j,n,tick:at,d,v,phase,k,hazard,target:1,pick:1,closed:lateral(k)?(k===1?[0,-1]:k===2?[-1,0]:[0]):[]}
   if(fall(k))Object.assign(gate,chasm(gate))
   b.gates=hazard==='attack'?[]:[gate]
   const p=game.players[0]
   Object.assign(p,{slot:6,shield,n})
   if(hazard==='attack')p.threat={at,a:4,x:0}
   const poses=[]
   game.t=at-31
   for(let i=0;i<96;i++){
     if(mode==='graze'&&i===26||mode==='near'&&i===24)move(p,'right',n,game.t)
     if(mode==='repair'&&i===58){p.energy=80;p.ability=0;input(game,p,{cmd:'use',tick:game.t,seq:1})}
     if(p.exit==null)tick(game)
     poses.push(structuredClone(p))
   }
   if(mode==='near')assert.equal(p.near,1)
   else assert.ok(p.flash>0,title)
   return {title,gate,r,mode,sector,poses}
 })
 fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(dir+'/fixtures.json',JSON.stringify(list))
 if(!old){
   const before=JSON.parse(fs.readFileSync(out+'/before/fixtures.json'))
   for(const [i,row] of list.entries())for(const [j,p] of row.poses.entries()){
     const q=before[i].poses[j]
     for(const key of Object.keys(q))assert.deepEqual(JSON.parse(JSON.stringify(p))[key],q[key],row.title+' '+key+' '+j)
   }
 }
 return list
}
// VP8, one track, a single cluster of 48 frames. Audio is selected separately.
const bytes=(n,len=1)=>{const a=Buffer.alloc(len);a.writeUIntBE(n,0,len);return a}
const el=(tag,...chunks)=>{
 const data=Buffer.concat(chunks),n=data.length,l=n<127?1:n<16383?2:n<2097151?3:4
 return Buffer.concat([Buffer.from(tag,'hex'),bytes(n+2**(7*l),l),data])
}
function webm(frames){
 const text=s=>Buffer.from(s),duration=Buffer.alloc(8);duration.writeDoubleBE(1600)
 const header=el('1a45dfa3',el('4286',bytes(1)),el('42f7',bytes(1)),el('42f2',bytes(4)),el('42f3',bytes(8)),el('4282',text('webm')),el('4287',bytes(2)),el('4285',bytes(2)))
 const info=el('1549a966',el('2ad7b1',bytes(1000000,3)),el('4d80',text('VF')),el('5741',text('VF')),el('4489',duration))
 const track=el('1654ae6b',el('ae',el('d7',bytes(1)),el('73c5',bytes(1)),el('83',bytes(1)),el('86',text('V_VP8')),el('e0',el('b0',bytes(768,2)),el('ba',bytes(432,2)))))
 assert.equal(frames.length,48)
 const blocks=frames.map(([key,data],i)=>el('a3',bytes(129),bytes(Math.round(i*1000/30),2),bytes(key?128:0),Buffer.from(data,'base64')))
 return Buffer.concat([header,el('18538067',info,track,el('1f43b675',el('e7',bytes(0)),...blocks))])
}
async function render({list,perf,stress,stills,trace}){
 const {scene}=await import('/vectorfall/scene.js'),{course}=await import('/vectorfall/rules.js')
 const canvas=document.querySelector('canvas'),s=scene(canvas),ctx=canvas.getContext('webgl2')
 const result=[]
 const copy=document.createElement('canvas');copy.width=768;copy.height=432
 const c=copy.getContext('2d',{alpha:false})
 for(const [id,row] of list.entries()){
   const {gate,r,poses}=row,track=course(31415,r)
   track(22).gates=gate.hazard==='attack'?[]:[gate]
   const draw=(i,extra)=>s.render({t:gate.tick+i-30,r,track,me:poses[i],prefs:{quality:2,retro:perf},...extra})
   const frames=[],calls=[],tris=[],cpu=[],delta=[]
   if(trace){
     const positions=[]
     for(let i=29;i<96;i++){
       draw(i)
       positions.push(window.eye)
     }
     result.push({title:row.title,positions})
   }else if(stills){
     for(const i of [34,42,52,65,78,86]){
       draw(i);c.drawImage(canvas,0,0,768,432)
       await window.still(id,i,copy.toDataURL('image/jpeg',.92).split(',')[1])
     }
   }else if(stress){
     for(let v=0;v<3;v++)for(const i of [25,31,34,40,47,63,92,0]){
       const me={...poses[i],ship:(id+v)%12}
       draw(i,{me,reduced:v===1,prefs:{quality:v},others:[{...me,id:'other',slot:2,ahead:11,x:1}]})
     }
   }else if(perf){
     for(let i=0;i<96;i+=5)draw(i)
     let last
     for(let j=0;j<192;j++){
       const i=j%96,now=await new Promise(requestAnimationFrame)
       const t=performance.now();draw(i)
       if(i){cpu.push(performance.now()-t);delta.push(now-last)}
       last=now;calls.push(window.info.calls);tris.push(window.info.triangles)
     }
     const avg=a=>a.reduce((x,y)=>x+y,0)/a.length,p95=a=>a.sort((x,y)=>x-y)[Math.floor(.95*a.length)]
     result.push({title:row.title,fps:1000/avg(delta),p95:p95(delta),cpu:p95(cpu),calls:avg(calls),max:Math.max(...calls),triangles:Math.round(avg(tris)),n:delta.length})
   }else{
     let error
     const enc=new VideoEncoder({output:b=>{
       const arr=new Uint8Array(b.byteLength);b.copyTo(arr)
       let data='';for(let i=0;i<arr.length;i+=8192)data+=String.fromCharCode(...arr.subarray(i,i+8192))
       frames.push([b.type==='key',btoa(data)])
     },error:e=>{error=e}})
     enc.configure({codec:'vp8',width:768,height:432,bitrate:3400000,framerate:30,latencyMode:'quality'})
     for(let i=0;i<96;i++){
       draw(i)
       if(i%2)continue
       c.drawImage(canvas,0,0,768,432)
       const frame=new VideoFrame(copy,{timestamp:Math.round(i*1e6/60)})
       enc.encode(frame,{keyFrame:i%12===0});frame.close()
       if(enc.encodeQueueSize>8)await enc.flush()
     }
     await enc.flush();enc.close();if(error)throw error
     await window.save(id,frames)
   }
   if(ctx.isContextLost()||ctx.getError())throw Error('WebGL '+row.title)
 }
 s.close()
 return result
}
async function run(){
 const list=await fixtures()
 const perf=process.argv.includes('--perf'),stress=process.argv.includes('--stress'),trace=process.argv.includes('--trace')
 if(process.argv.includes('--data'))return
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
 for(const mobile of perf||stress?[false,true]:[false]){
 const p=await b.newPage({viewport:mobile?{width:800,height:450}:perf?{width:1280,height:720}:{width:768,height:432},...(mobile?{userAgent:'Android LANcadeHandheld'}:{})})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.exposeFunction('still',(id,i,data)=>fs.writeFileSync(dir+'/'+id+'-'+i+'.jpg',Buffer.from(data,'base64')))
 await p.exposeFunction('save',(i,frames)=>fs.writeFileSync(dir+'/'+i+'.webm',webm(frames)))
 await p.route('**/*',route=>{
   const f=new URL(route.request().url()).pathname
   if(f==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>'})
   if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(f))return route.abort()
   let body=fs.readFileSync(path.join(old&&f.startsWith('/vectorfall/')?dir:pub,f),'utf8')
   if(f.endsWith('/scene.js'))body=body.replace('gl.render(world,cam)','gl.render(world,cam);window.info=gl.info.render')
   if(trace&&f.endsWith('/scene.js'))body=body.replace('const frustum=viewVolume(cam,stage)','window.eye=d-cam.position.z;const frustum=viewVolume(cam,stage)')
   return route.fulfill({contentType:'text/javascript',body})
 })
 await require('./vectorfall-artwork.cjs')(p)
 await p.goto('http://localhost:4417/')
 const cases=momentum?[0,3,4,8,22,27,31]:[0,1,2,4,5,7,33]
 const rows=stress||!perf&&!momentum?list:cases.map(i=>list[i])
 const result=await p.evaluate(render,{list:rows,perf,stress,trace,stills:process.argv.includes('--stills')})
 assert.deepEqual(errors,[])
 if(trace){
   fs.writeFileSync(dir+'/eyes.json',JSON.stringify(result,null,2))
   for(const [i,{title,positions:a}] of result.entries()){
     const delta=a.map((d,j)=>j?d-a[j-1]:0).slice(1)
     console.log(title, (a.at(-1)-a[1]).toFixed(2),Math.min(...delta).toFixed(3))
     if(!old&&momentum&&rows[i].gate.hazard!=='collapse'){
       assert.ok(delta.every(v=>Number.isFinite(v)&&v>0),title)
       assert.ok(a.at(-1)-a[1]>15&&delta.at(-1)<delta[0],title)
     }
   }
 }
 if(perf)fs.writeFileSync(dir+(mobile?'/mobile':'/desktop')+'.json',JSON.stringify(result,null,2))
 console.log(dir,rows.length,mobile?'Mobile':'Windows',perf?'perf':stress?'stress':'films')
 await p.close()
 }
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
