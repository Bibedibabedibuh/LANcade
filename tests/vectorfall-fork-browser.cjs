// Exercise the real LANcade client and rendering loop with synthetic server snapshots.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const pub=path.resolve(__dirname,'../app/public'),out=path.resolve(__dirname,'../out/vectorfall/fork')
async function run(){
  fs.mkdirSync(out,{recursive:true})
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
  try{
    for(const mobile of [false,true]){
      const tag=mobile?'mobile':'desktop'
      const p=await browser.newPage({viewport:mobile?{width:800,height:450}:{width:1280,height:720},
        ...(mobile?{userAgent:'Android LANcadeHandheld',hasTouch:true}:{})})
      const errors=[]
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
      p.setDefaultTimeout(7500)
      await p.addInitScript(()=>{
        window.LANcadeAudio={effects:true,music:false}
        window.sent=[]
        window.PARTY={
          keys:{label:(_,k)=>k,padLabel:(_,k)=>k,padLayout:()=>({left:[14],right:[15]}),
            action:(_,k)=>({ArrowLeft:'left',ArrowRight:'right'})[k]},
          gameSocket:()=>window.socket={readyState:1,send:m=>sent.push(JSON.parse(m)),close(){}}
        }
        let button=-1
        navigator.getGamepads=()=>[{axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:i===button}))}]
        window.padButton=v=>button=v
        window.lcPersonal={quality:2,ghosts:0}
        window.pans=[]
        const make=AudioContext.prototype.createStereoPanner
        AudioContext.prototype.createStereoPanner=function(){
          const pan=make.call(this)
          pans.push(pan)
          return pan
        }
      })
      await p.route('**/*',route=>{
        const file=new URL(route.request().url()).pathname
        if(file.endsWith('/disc/count'))return route.fulfill({json:0})
        if(!/^\/[\w./-]+$/.test(file)||file.includes('..'))return route.abort()
        const source=path.join(pub,file)
        if(!fs.existsSync(source))return route.abort()
        if(file.endsWith('/index.html')){
          const body=fs.readFileSync(source,'utf8').replace('<script defer src="/ui.js"></script>','')
          return route.fulfill({body,contentType:'text/html'})
        }
        return route.fulfill({path:source})
      })
      await p.goto('http://localhost:4417/vectorfall/index.html')
      await p.evaluate(async()=>{
        const {course,pilot}=await import('/vectorfall/rules.js')
        const post=m=>socket.onmessage({data:JSON.stringify(m)})
        post({type:'welcome',id:'p0'})
        const settings={mode:'standard',sector:0,tempo:100,protect:15,events:true}
        const b=course(31415,settings)(3)
        if(!b.fork)throw Error('Missing fork')
        window.snap=(local,side,watch=false)=>{
          const players=Array.from({length:12},(_,i)=>pilot({id:'p'+i,ship:3,name:'Pilot '+(i+1)},i,settings))
          for(const q of players){
            if(local<108)q.choice=q.slot%3?1:-1
            else q.branch=q.slot%3?1:-1
          }
          const p=players[0]
          p.seq=sent.at(-1)?.seq??0
          if(local<108)p.choice=side
          else p.branch=side
          if(watch)post({type:'welcome',id:'visitor',watch:true})
          post({type:'state',state:{players,phase:'running',round:1,tick:b.base+local,seed:31415,settings}})
        }
        window.bots=(hostId,botFinish)=>{
          const players=[pilot({id:'p0',name:'Pilot'},0,settings),pilot({id:'b1',name:'One',bot:0},1,settings),pilot({id:'b2',name:'Two',bot:1},2,settings)]
          Object.assign(players[0],{exit:120,cause:0,metres:100,rank:3})
          post({type:'state',state:{players,hostId,botFinish,phase:'running',round:2,tick:350,duel:true,seed:31415,settings}})
        }
        snap(22,-1)
      })
      const shot=async label=>p.screenshot({path:path.join(out,tag+'-'+label+'.png')})
      await p.locator('#gallery[aria-pressed=true]').waitFor()
      assert.equal(await p.locator('#packA i').count(),4)
      assert.equal(await p.locator('#packB i').count(),8)
      await shot('A')
      if(mobile)await p.locator('#outer').tap()
      else await p.keyboard.press('ArrowRight')
      await p.locator('#outer[aria-pressed=true]').waitFor()
      assert.equal(await p.locator('#packB i.own').count(),1)
      assert.equal(await p.locator('#packB i').count(),9)
      await shot('B')
      await p.evaluate(()=>padButton(14))
      await p.locator('#gallery[aria-pressed=true]').waitFor()
      await p.evaluate(()=>padButton(-1))
      await p.evaluate(()=>snap(88,-1))
      await p.waitForTimeout(120)
      await shot('line')
      await p.evaluate(()=>snap(128,-1))
      await p.locator('#routes').waitFor({state:'hidden'})
      await shot('enter')
      const a=await p.evaluate(()=>({sent,pans:pans.slice(-3).map(p=>Math.sign(p.pan.value))}))
      assert.deepEqual(a.sent.map(m=>[m.cmd,m.fork]),[['right',3],['left',3]])
      assert.deepEqual(a.pans,[1,-1,-1])
      await p.keyboard.press('ArrowRight')
      assert.equal(await p.evaluate(()=>sent.at(-1).fork),undefined)
      await p.evaluate(()=>snap(173,1))
      await p.waitForTimeout(140)
      await shot('outer')
      await p.evaluate(()=>snap(64,1,true))
      await p.locator('#routes:not([hidden])').waitFor({state:'attached'})
      assert.ok(await p.locator('#routes').isHidden())
      assert.equal(await p.locator('#outer').isDisabled(),true)
      // Rejoin as an eliminated pilot. Only the current room host can
      // request the simulated finish, and a pending request is disabled.
      await p.evaluate(()=>{
        socket.onmessage({data:JSON.stringify({type:'welcome',id:'p0'})})
        bots('other','available')
      })
      const skip=p.locator('#skipBots')
      assert.equal(await skip.isVisible(),false)
      await p.evaluate(()=>bots('p0','available'))
      await skip.waitFor()
      if(mobile)await skip.tap()
      else await skip.click()
      assert.deepEqual(await p.evaluate(()=>sent.at(-1)),{type:'skipBots',round:2})
      await p.evaluate(()=>bots('p0','pending'))
      assert.ok(await skip.isDisabled())
      assert.deepEqual(errors,[])
      console.log(tag,a)
      await p.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
