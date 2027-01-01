// Drive the real HUD with synthetic race snapshots. Optional argument: runtime/LANcade.exe
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {timing,launch}=require('./motocross-timing.cjs')
const log=timing('hud'),errors=[]
const {address,stop}=launch(process.argv[2]&&path.resolve(process.argv[2]),log,e=>errors.push(e))
let browser
async function run(){
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1200,height:640}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    if(location.pathname!=='/motocross/')return
    window.WebSocket=class extends WebSocket{
      constructor(...args){super(...args);window.link=this}
    }
    const start=AudioBufferSourceNode.prototype.start
    window.samples=[]
    AudioBufferSourceNode.prototype.start=function(...args){
      samples.push([this.buffer?.duration,this.loop])
      return start.apply(this,args)
    }
  })
  await page.goto(await address)
  await page.click('[data-game=motocross] .enter')
  await page.frameLocator('#game iframe').locator('#readyToggle').waitFor()
  await page.waitForSelector('#roomLoad',{state:'hidden'})
  const frame=page.frames().find(f=>f.url().includes('/motocross/'))
  await frame.evaluate(async()=>{
    const {createRider,ground,slope,RADIUS,step}=await import('/motocross/physics.js')
    const packet=m=>link.onmessage({data:JSON.stringify(m)})
    packet({type:'welcome',id:'s',watch:false})
    window.inputs=[]
    link.send=value=>inputs.push(JSON.parse(value))
    window.sceneAt=(x,count=3,rank=2,boostCount=0,design='alpine',gap=null)=>{
      const players=Array.from({length:count},(_,i)=>{
        const id=['s','a','h'][i]||'p'+i
        const place=i===0?rank:i<rank?i:i+1
        const u=x+(rank-place)*4
        const rider={...createRider({id}),rank:place,name:['Daniel','Mika','Leni'][i]||'MX Racer '+i,
          x:u,y:ground(u)+RADIUS,angle:slope(u),vx:21.7,elapsed:6.24,nitro:60,tricks:150,boostCount,boost:boostCount?1.35:0}
        if(x<60){
          const jump=createRider({id})
          for(let tick=0;tick<300&&jump.x<u;tick++)step(jump,{gas:true})
          Object.assign(rider,jump)
        }
        return rider
      })
      if(gap===0)Object.assign(players[0],{swept:true,out:374})
      packet({type:'state',state:{phase:'running',round:1,hostId:'s',mode:'classic',design,
        pursuit:gap==null?'off':'normal',front:gap==null?null:x-gap,
        players,elapsed:6.24,countdown:0,remaining:70,report:{}}})
    }
    sceneAt(109)
  })
  async function shot(label){
    if(!process.env.LC_MOTOCROSS_LOG)return
    log.save()
    await page.waitForTimeout(500)
    await frame.locator('#play').screenshot({path:path.join(process.env.LC_MOTOCROSS_LOG,label+'.png')})
  }
  await frame.click('#race')
  assert(await frame.isHidden('#nearby'))
  await shot('race')
  await frame.evaluate(()=>sceneAt(48))
  assert.match(await frame.innerText('#warning'),/Gletscherspalte/)
  await shot('gap')
  await frame.evaluate(()=>sceneAt(109,12,6))
  assert.deepEqual(await frame.locator('#nearby b').allTextContents(),['5','6','7'])
  await frame.evaluate(()=>sceneAt(109,12,5))
  assert.equal(await frame.innerText('#nearby .focus b'),'5')
  assert.equal(await frame.innerText('#position'),'5')
  await shot('pack')
  await frame.click('#liveRanks')
  assert.equal(await frame.locator('#rows .line').count(),12)
  await frame.click('#close')
  await frame.evaluate(()=>{
    window.button=5
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{mapping:'standard',
      buttons:Array.from({length:16},(_,i)=>({pressed:i===button})),axes:[]}]})
  })
  await frame.waitForFunction(()=>inputs.at(-1)?.nitro)
  assert.equal(await frame.innerText('#boostKey'),'B / RB')
  await frame.evaluate(()=>window.button=-1)
  await frame.waitForFunction(()=>inputs.at(-1)?.nitro===false)
  await frame.waitForFunction(()=>[2.91,5.93].every(d=>samples.some(([len,loop])=>loop&&Math.abs(len-d)<.001)))
  await frame.evaluate(()=>sceneAt(109,12,5,1))
  await frame.waitForFunction(()=>samples.some(([len,loop])=>!loop&&len>.8&&len<1))
  await frame.evaluate(()=>sceneAt(109,12,5,2))
  assert.equal(await frame.evaluate(()=>samples.filter(([len,loop])=>!loop&&Math.abs(len-.92)<.001).length),2)
  await frame.evaluate(()=>{window.lcPersonal={names:false};sceneAt(109,12,5,2)})
  assert(await frame.isHidden('#nearby'))
  await frame.evaluate(()=>{window.lcPersonal={names:true}})
  assert(await frame.isHidden('#front'))
  for(const [index,design] of ['alpine','forest','canyon','desert','city'].entries()){
    await frame.evaluate(d=>sceneAt(109,2,2,0,d,3),design)
    await frame.waitForFunction(n=>samples.filter(([len,loop])=>loop&&Math.abs(len-4.4)<.001).length===n,index+1)
    assert.equal(await frame.innerText('#danger.critical span'),'3 m')
    assert(await frame.isVisible('#front'))
    await shot('force-'+design)
  }
  await frame.evaluate(()=>sceneAt(109,2,2,0,'city',0))
  await frame.locator('#swept:visible').waitFor()
  await shot('swept')
  await frame.locator('#watch:visible').waitFor()
  assert.equal(await frame.innerText('#focus'),'Mika')
  assert.deepEqual(errors,[])
  console.log('PASS race HUD, gap warning, ranks, RB, audio, all five disasters and spectator transition')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
 .finally(async()=>{await browser?.close();await stop()})
