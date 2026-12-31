// Render all broadcast lenses using actual ships, road, sky and HUD.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const pub=path.resolve(__dirname,'../app/public'),out=path.resolve(__dirname,'../out/vectorfall/broadcast')
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
   for(const mobile of [false,true]){
   const dir=path.join(out,mobile?'handheld':'angles')
   fs.mkdirSync(dir,{recursive:true})
   const page=await browser.newPage(mobile?{viewport:{width:720,height:405},userAgent:'Android LANcadeHandheld'}:{viewport:{width:960,height:540}})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1000))})
   await page.route('**/*',route=>{
     const file=new URL(route.request().url()).pathname
     if(!/^\/[\w./-]+$/.test(file)||file.includes('..'))return route.abort()
     const source=path.join(pub,file)
     if(!fs.existsSync(source))return route.abort()
     if(file.endsWith('index.html')){
       const body=fs.readFileSync(source,'utf8').replace(/<script[^>]*><\/script>/g,'')
       return route.fulfill({body,contentType:'text/html'})
     }
     return route.fulfill({path:source})
   })
   await page.goto('http://localhost:4417/vectorfall/index.html')
   await page.evaluate(async()=>{
     const {scene}=await import('./scene.js'),{hud}=await import('./ui.js')
     const {course,pilot,flight}=await import('./rules.js')
     const get=id=>document.getElementById(id)
     get('flight').hidden=false
     const canvas=get('race'),s=scene(canvas)
     let track,r
     window.show=(sector,mode)=>{
       if(r?.sector!==sector){
         r={mode:'standard',sector,events:true,protect:15,tempo:100}
         track=course(31415,r)
       }
       const players=Array.from({length:3},(_,i)=>pilot({name:['Nova','Rook','Kite'][i],id:'p'+i,ship:3+i,profileColor:['#eb4027','#39ccef','#f6d262'][i]},i,r))
       const [p,q,me]=players
       q.x=q.to=-1;q.shift=3;me.exit=180;me.rank=3;me.cause=1;me.metres=150
       const hero=mode===8
       if(hero){q.exit=195;q.rank=2;q.cause=1;q.metres=164;p.rank=1}
       const shot={mode:hero?7:mode,kind:hero?'hero':mode===2?'duel':mode===5?'fork':'field',sign:1}
       const time=mode===5?2295:mode===6?620:220
       shot.start=time-(hero?36:mode===7?105:21)
       for(let j=0;j<=21;j++){
         const t=time+j-21
         if(mode===5){p.branch=1;q.branch=-1}
         const others=hero?[]:[{...q,ahead:flight(q,t,r).d-flight(p,t,r).d}]
         s.render({r,t,track,me:p,others,prefs:{quality:2,retro:false,ghosts:1},shot})
         hud({players,tick:t,settings:r,duel:!hero,closing:hero?100:null},t,p,track,true,k=>k==='cycle'?'Q':'↑',false,me,shot)
       }
       return [shot.active,canvas.getContext('webgl2').getError(),get('lens').textContent]
     }
     window.done=()=>s.close()
   })
   for(const sector of [0,1,2]){
     for(let mode=0;mode<9;mode++){
       const [actual,error,label]=await page.evaluate(a=>show(...a),[sector,mode])
       assert.equal(error,0);assert.equal(actual,Math.min(mode,7),sector+' '+mode+' '+label)
       await page.screenshot({path:path.join(dir,sector+'-'+mode+'.png')})
     }
   }
   await page.evaluate(()=>done())
   assert.deepEqual(errors,[])
   console.log(mobile?'Android profile':'Windows','3 sectors × 8 cameras + victory OK')
   await page.close()
   }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
