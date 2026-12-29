// node tests/aimgott-feedback.cjs [runtime/LANcade.exe]
// Replay the real client with controlled frames. Nothing is sent to the room during replay.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {test}=require('node:test')

test('Aim Gott private shot feedback, readiness and sight protection',async t=>{
  const {partyClients}=await import('./party-clients.mjs')
  const {url}=await partyClients(t,{exe:process.argv[2]&&path.resolve(process.argv[2])})
  const browser=await chromium.launch({channel:'chrome',headless:true})
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:1366,height:840}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    if(!location.pathname.includes('/aimgott'))return
    const raf=requestAnimationFrame
    window.requestAnimationFrame=fn=>fn.name==='render'?(window.paintFrame=fn,1):raf(fn)
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        window.sock=this
        this.addEventListener('message',e=>{
          const msg=JSON.parse(e.data)
          if(msg.type==='state')window.base=msg.state
        })
      }
    }
  })
  await page.goto(url)
  await page.click('[data-game=aimgott] .enter')
  const game=page.frameLocator('#game iframe')
  await game.locator('#start:enabled').waitFor()
  const field=game.locator('#range')
  const cases=await field.evaluate(async()=>{
    const {RangeView,aimingFocalLength}=await import('/aimgott/range-view.js')
    const {sizeOf}=await import('/aimgott/perks.js')
    const cv=document.createElement('canvas'),w=cv.width=1366,h=cv.height=688
    const c=cv.getContext('2d',{willReadFrequently:true})
    c.translate(w/2,h/2)
    let count=0
    for(const n of [2,8])for(const zoom of [0,1,2])for(const depth of [9,38,94]){
      if(zoom&&depth!==94)continue
      for(const offset of [0,.75])for(const kind of ['regular','eagle','jackpot']){
        const f=aimingFocalLength(w,h)*[1,2.25,4.5][zoom]
        const plate={x:.5,y:.5,depth,kind:kind==='jackpot'?kind:undefined}
        const me={id:'me',buff:kind==='eagle'?{kind,start:0,until:5000}:null}
        const r=f*.49*sizeOf(plate,me,3000)/depth
        const view={w,h,f,zoom,scopeRadius:h*.475,sights:new Map(),yaw:0,driftX:0}
        const players=[me]
        for(let i=0;i<n-1;i++){
          const a=i*Math.PI*2/(n-1),d=offset*r
          players.push({id:String(i),online:true,ink:'#55ff77',
            aim:{x:.5+Math.cos(a)*d/(2*f),y:.5+Math.sin(a)*d/(1.125*f),at:3000}})
        }
        const sample=contents=>{
          c.clearRect(-w/2,-h/2,w,h)
          RangeView.prototype.otherSights.call(view,c,{now:3000,phase:'running',players,...contents},0,'me',1/60)
          return c.getImageData(w/2-48,h/2-48,96,96).data
        }
        const normal=sample({}),preview=sample({preview:plate})
        const visible=sample(plate.kind?{extra:plate}:{target:plate})
        let drawn=false
        for(let j=0;j<96;j++)for(let i=0;i<96;i++){
          const k=(j*96+i)*4+3,d=Math.hypot(i+.5-48,j+.5-48)
          if(normal[k]>0)drawn=true
          if(preview[k]!==normal[k])throw Error('Hidden plate leaked into sights')
          if(d<r*.6&&visible[k]>127)throw Error('Centre covered '+[n,zoom,depth,offset,kind,i,j])
          if(d>r+1&&visible[k]!==normal[k])throw Error('Sight lost outside the target')
        }
        if(!drawn||c.globalCompositeOperation!=='source-over')throw Error('Missing sight or leaked mask')
        count++
      }
    }
    return count
  })
  assert.equal(cases,60)
  await field.evaluate(()=>{
    let time=0,serial=0
    performance.now=()=>time
    const shots=[]
    sock.send=raw=>{
      const msg=JSON.parse(raw)
      if(msg.type==='shoot')shots.push(msg)
    }
    const emit=msg=>sock.onmessage({data:JSON.stringify(msg)})
    const el=id=>document.getElementById(id)
    const text=id=>el(id).textContent
    const ready=()=>Number(el('chamber').getAttribute('aria-valuenow'))
    const check=(test,why)=>{if(!test)throw Error(why+' at '+time)}
    const fire=()=>{
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'Space'}))
    }
    const paint=ms=>{time=ms;paintFrame(time)}
    const begin=(stage,side)=>{
      const me={...base.players[0],side,online:true,cooldownUntil:0}
      const players=[me,...Array.from({length:7},(_,i)=>({...me,id:'g'+i,name:'Gast '+(i+1)}))]
      const s={...base,phase:'running',roundId:'match'+(++serial),leg:stage*2-1,stage,players,
        startAt:0,endAt:180000,now:0,goal:3,target:{id:'disc',x:.5,y:.5,depth:9,shownAt:0}}
      time=0
      emit({type:'state',state:s})
      paint(0)
      return s
    }
    for(const hz of [60,20]){
      const s=begin(1,'ct')
      time=1;fire()
      const shot=shots.at(-1)
      time=13;emit({type:'miss',attempt:shot.attempt,until:233})
      const hit={...s.target,ms:29,at:29,playerId:'g6'}
      time=29;emit({type:'state',state:{...s,target:null,now:29,lastHit:hit}})
      for(let i=2;i*1000/hz<360;i++){
        paint(i*1000/hz)
        check(text('lateShot')==='Daneben!'&&text('feedback').includes('Gast 7'),'Lost personal result')
      }
      paint(464)
      check(!text('lateShot'),'Expired personal result')
    }
    for(const [stage,side,duration] of [[1,'ct',220],[2,'ct',100],[2,'t',115],[3,'ct',1050]]){
      const s=begin(stage,side)
      const before=shots.length
      fire()
      const first=shots.at(-1)
      check(ready()===0&&shots.length===before+1,'No immediate local lock')
      paint(duration-1);fire()
      check(ready()<100&&shots.length===before+1,'Early release')
      paint(duration);fire()
      check(shots.length===before+2,'Delayed release')
      const second=shots.at(-1)
      const late={type:'lateShot',roundId:s.roundId,leg:s.leg,targetId:'disc',winnerId:'g0'}
      emit({...late,attempt:first.attempt})
      check(!text('lateShot')&&ready()===0,'Old reply changed latest shot')
      emit({...late,attempt:second.attempt})
      check(text('lateShot').includes('Gast 1')&&ready()===100,'Wrong late release')
      fire()
      check(!text('lateShot'),'Previous target still named')
      const third=shots.at(-1)
      const until=2*duration+35
      time=duration+35
      emit({type:'miss',attempt:third.attempt,until})
      // Keep the estimated server clock fresh as in a real match.
      for(let ms=time;ms<until;ms+=50){
        time=ms
        emit({type:'state',state:{...s,now:time}})
        paint(time)
        if(stage===3)check(text('reloadTime').includes('s'),'Missing AWP time')
      }
      paint(until-1);fire()
      check(ready()<100&&shots.at(-1)===third,'Ignored server lock')
      paint(until)
      check(ready()===100&&!text('reloadTime'),'Gauge did not recover')
      fire()
      check(shots.length===before+4,'Did not fire at server deadline')
    }
  })
  assert.deepEqual(errors,[])
})
