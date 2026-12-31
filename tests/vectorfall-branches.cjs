// Compare identical cameras in the same seeded fork, with the actual HUD.
// The baseline is an offline copy under out/vectorfall/twin/before/vectorfall.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const pub=path.resolve(__dirname,'../app/public'),out=path.resolve(__dirname,'../out/vectorfall/twin')
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
 try{
 for(const version of ['before','after']){
   const dir=path.join(out,version)
   if(version==='before'&&!fs.existsSync(path.join(dir,'vectorfall/scene.js')))continue
   fs.mkdirSync(dir,{recursive:true})
   const page=await browser.newPage({viewport:{width:1280,height:720}})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1000))})
   await page.route('**/*',route=>{
     const file=new URL(route.request().url()).pathname
     if(!/^\/[\w./-]+$/.test(file)||file.includes('..'))return route.abort()
     const source=path.join(version==='before'&&file.startsWith('/vectorfall/')?dir:pub,file)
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
     const {course,pilot}=await import('./rules.js')
     const get=id=>document.getElementById(id)
     get('flight').hidden=false
     const canvas=get('race'),s=scene(canvas)
     let track,r
     window.show=(sector,local,side)=>{
       if(r?.sector!==sector){
         r={mode:'standard',sector,events:true,protect:15,tempo:100}
         track=course(31415,r)
       }
       const t=2160+local
       const players=Array.from({length:6},(_,i)=>pilot({name:['Nova','Rook','Kite','Blitz','Vega','Lynx'][i],id:'p'+i,ship:3},i,r))
       for(const q of players){
         const road=q.slot===0?side:q.slot%2?1:-1
         if(local<108)q.choice=road
         else q.branch=road
         q.shift=q.slot===0?0:q.slot%2?-6:6
       }
       const me=players[0]
       const others=local>=108&&local<=164?[{...players[1],ahead:6.67,branch:-side,profileColor:'#48dbff'}]:[]
       s.render({r,t,track,me,others,prefs:{quality:2,retro:false,ghosts:1}})
       hud({players,tick:t,settings:r},t,me,track,false,k=>({left:'←',right:'→',cycle:'Q',use:'E',jump:'↑',down:'↓'})[k],false,me)
     }
     window.done=()=>s.close()
   })
   for(const sector of [0,1,2]){
     for(const [name,time,side] of [['portal',76,1],['split',121,-1],['gallery',242,-1],['outer',242,1]]){
       for(const i of [time-9,time-4,time])await page.evaluate(a=>show(...a),[sector,i,side])
       await page.screenshot({path:path.join(dir,sector+'-'+name+'.png')})
     }
   }
   await page.evaluate(()=>done())
   assert.deepEqual(errors,[])
   console.log(version,'3 sectors × 4 views OK')
   await page.close()
 }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
