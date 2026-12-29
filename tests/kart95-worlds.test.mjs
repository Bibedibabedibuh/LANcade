import {test} from 'node:test'
import {waitOnGrid} from './kart95-match-start.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {interpolateCamera,cameraPose,scanline,floorPoint} from '../app/public/kart95/camera.js'
import {setExpansions,tracks,course,driverClass,classicItems,GAS,RIGHT,LEFT,DRIFT,recoveryTicks,rescuePose} from '../app/public/kart95/track.js'
import {recoveryAnimation,rescueSprites} from '../app/public/kart95/rescue.js'
import {botKeys,makeRace,step,cupLineup} from '../app/games/kart95/race.mjs'
import {addProjectile,hazard} from '../app/games/kart95/rivals.mjs'
import {collect,equip,weapons} from '../app/games/kart95/items.mjs'
import {alignTrialStart} from './kart95-trial-start.mjs'
import {updateSchools} from '../app/games/kart95/fish.mjs'

const dir=process.env.LANCADE_KART95_PACKS||'app/kart95-packs'
const files=['classic','horizons'].map(name=>join(dir,name+'.kart95'))
const worlds=files.map(file=>parsePack(readFileSync(file,'utf8')).pack)
setExpansions(worlds)
test('GP last-lap rank colours follow the pack qualification table',()=>{
  for(const [track,limit] of [[0,4],[24,7]])for(const mirror of [false,true]){
    const seats=Array.from({length:8},(_,id)=>({id,driver:id,profile:driverClass[id],online:true,bot:id?1:null}))
    const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',track,cc:1,mirror,laps:5,enabled:classicItems})
    while(r.tick<0)step(r,new Map())
    const order=r.players.slice()
    for(const [i,p] of order.entries()){
      p.lap=4
      p.rank=i+1
      p.windowInk=0x0e0e0e
    }
    step(r,new Map())
    for(const [i,p] of order.entries()){
      assert.equal(p.rankInk,0x0e0e0e)
      assert.equal(p.windowInk,i<limit?0x101f:0x100000)
    }
  }
})
test('Original GP attacks share two slots, preserve orbit phase and reset per race',()=>{
  for(const mirror of [false,true])for(const track of [0,24]){
    const roster=Array.from({length:8},(_,id)=>({id,driver:id,profile:driverClass[id],online:true,bot:id?1:null}))
    const race=enabled=>makeRace(cupLineup(roster,'cup'),{mode:'cup',track,cc:1,mirror,laps:5,enabled})
    const r=race(classicItems)
    assert.ok(r.road.art.rivalArt)
    assert.equal(race(0).rivals,undefined)
    assert.equal(race(classicItems|1<<15).rivals,undefined)
    const p=r.players[0]
    const actor={id:4,seat:2}
    const a=hazard(actor,false),b=hazard(actor,true),c=hazard(actor,false)
    addProjectile(r,a);addProjectile(r,b)
    r.rivals.angles[0]=1024
    addProjectile(r,c)
    assert.deepEqual(r.objects,[b,c])
    assert.equal(c.phase,1024)
    assert.equal(c.slot,0)
    assert.deepEqual(race(classicItems).rivals.angles,[0,0])
    const flip=mirror?-1:1
    for(const [id,kind] of [[6,16],[8,2],[10,3],[14,4],[4,9]]){
      const o=hazard({id,seat:2},false)
      assert.equal(o.kind,kind)
      r.objects=[]
      addProjectile(r,o)
      Object.assign(o,{x:p.x,y:p.y,px:Math.round((p.x/.4+512)*256),py:Math.round((p.y*flip/.4+512)*256),
        carry:0,armed:0,cx:Math.floor(p.x/.4+512),cy:Math.floor(p.y*flip/.4+512)})
      Object.assign(p,{star:32,dx:128,dy:64*flip,mini:0,shield:0,spin:0,contactLock:0,banana:0,shellSpin:0,
        inDir:p.dir,inSpeed:5,inX:128,inY:64*flip})
      weapons(r)
      assert.equal(o.flight,256)
      assert.ok(!p.spin&&!p.mini)
      p.star=0
      // Only a fresh hazard can hit after the star wears off.
      weapons(r)
      assert.ok(!p.spin&&!p.mini)
      Object.assign(o,{flight:undefined,vz:0,px:Math.round((p.x/.4+512)*256),py:Math.round((p.y*flip/.4+512)*256)})
      weapons(r)
      assert.ok(o.flight>0)
      if(kind===16)assert.deepEqual([p.mini,p.dx,p.dy],[1088,64,32*flip])
      else assert.ok(p.spin)
    }
  }
})

test('Original GP dodges are timed by the thrower, with a 36-step jump or a locked hit',()=>{
  for(const mirror of [false,true])for(const track of [0,24]){
    const roster=Array.from({length:8},(_,id)=>({id,driver:id,profile:driverClass[id],online:true,bot:id?1:null}))
    for(const [owner,threshold] of [[4,16],[5,30]])for(const phase of [threshold-1,threshold])for(const id of [6,10]){
      const r=makeRace(cupLineup(roster,'cup'),{mode:'cup',track,cc:1,mirror,laps:5,enabled:classicItems})
      const p=r.players[2],flip=mirror?-1:1
      const o=hazard({id,seat:owner},false)
      addProjectile(r,o)
      Object.assign(o,{carry:0,armed:0,px:Math.round((p.x/.4+512)*256),py:Math.round((p.y*flip/.4+512)*256)})
      Object.assign(p,{inX:129,inY:-63*flip,inSpeed:4,inHeading:p.dir})
      r.tick=(phase-337)&31
      r.views=[{order:[p.n,1,9+o.slot]}]
      weapons(r)
      assert.equal(o.flight,undefined)
      assert.equal(p.cpuJump,undefined)
      r.views[0].order=[p.n,9+o.slot]
      weapons(r)
      if(phase<threshold){
        assert.deepEqual([p.rampZ,p.cpuJump,o.armed,o.flight],[1,454,7,undefined])
        delete r.views
        r.objects=[]
        let peak=0
        for(let i=1;i<=36;i++){
          step(r,new Map())
          peak=Math.max(peak,p.rampZ)
          assert.equal(p.rampZ,Math.max(0,1+454*i-13*i*(i-1)))
        }
        assert.equal(peak,4195)
        assert.equal(p.cpuJump,0)
        assert.ok(p.cpuStart)
      }else{
        assert.equal(p.cpuLock,7)
        assert.equal(o.flight,256)
        if(id===6)assert.deepEqual([p.mini,p.dx,p.dy],[1088,64,-32*flip])
        else assert.deepEqual([p.cpuRate,p.dx,p.dy],[8192,0,0])
      }
    }
  }
})

test('Original GP lobby uses the human drivers to place all rivals and preserves every seat',async t=>{
  const {createGame}=await import('../app/games/kart95/index.mjs')
  const {EventEmitter}=await import('node:events')
  const host={id:'host',name:'One'},other={id:'other',name:'Two'}
  let countdown
  const game=createGame({host,onStart:(ids,ms)=>{countdown=ms}})
  t.after(()=>game.close())
  let state
  const connect=user=>{
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},send(data){
      const packet=JSON.parse(data)
      if(packet.type==='state')state=packet.state
    }})
    game.connect(ws,user)
    return msg=>ws.emit('message',JSON.stringify(msg))
  }
  const first=connect(host)
  first({type:'option',key:'mode',value:'cup'})
  const add=()=>first({type:'bot',action:'add',level:1})
  for(let i=0;i<7;i++)add()
  const check=expected=>{
    assert.deepEqual(state.players.map(p=>p.driver),expected)
    assert.equal(new Set(state.players.map(p=>p.id)).size,8)
    for(const p of state.players)assert.equal(p.profile,p.driver%4)
  }
  check([0,3,2,7,4,5,1,6])
  first({type:'driver',value:1})
  check([1,3,5,4,6,0,7,2])
  first({type:'bot',action:'clear'})
  first({type:'driver',value:0})
  const second=connect(other)
  second({type:'driver',value:4})
  for(let i=0;i<6;i++)add()
  check([0,4,7,6,1,3,2,5])
  const seats=state.players.map(p=>p.id)
  first({type:'start'})
  assert.equal(state.phase,'running')
  assert.equal(countdown,5600)
  assert.equal(state.tick,-336)
  check([0,4,7,6,1,3,2,5])
  assert.deepEqual(state.players.map(p=>p.id),seats)
  assert.deepEqual(state.players.map(p=>p.gridRank),[8,7,6,5,4,3,2,1])
})

test('GP steering past a kart at +4 and contact at -4 on the last boost tick',()=>{
  for(const mirror of [false,true])for(const left of [false,true]){
    const driver=left?1:0
    const roster=[driver,...Array.from({length:8},(_,d)=>d).filter(d=>d!==driver)]
      .map((d,id)=>({id,driver:d,profile:d%4,bot:id?1:null,online:true}))
    const r=makeRace(cupLineup(roster,'cup'),{mode:'cup',cc:0,track:0,mirror,laps:5,enabled:classicItems})
    const [human,,opponent]=r.players
    const turn=left!==mirror?LEFT:RIGHT
    for(let t=r.tick+1;t<=31;t++){
      const keys=(t>=(left?-124:-127)?GAS:0)|(t>=0&&t<(left?15:10)?turn:0)
      step(r,new Map([[0,{keys}]]))
      if(t===23){
        const x=p=>Math.floor(512+p.x/.4+1e-8)
        assert.equal(x(opponent)-x(human),left?4:-4)
        assert.equal(human.bump||0,left?0:7)
        assert.equal(human.boost,left?0:1)
        if(!left)assert.deepEqual([human.dx,human.dy],[49,mirror?566:-566])
      }
      if(!left&&t>=24&&t<=30)assert.equal(human.boost,1)
    }
    assert.equal(human.boost,0)
    assert.equal(human.coins,left?5:4)
  }
})

test('Dual GP retains the signed 45 degree boundary and the throttle latched before contact',()=>{
  for(const mirror of [false,true])for(const [driver,on,off] of [[1,0,0],[0,19,38],[0,19,24],[0,22,32]]){
    const drivers=[driver,4,...Array.from({length:8},(_,d)=>d).filter(d=>d!==driver&&d!==4)]
    const seats=drivers.map((d,id)=>({id,driver:d,profile:d%4,bot:id>=2?1:null,online:true}))
    const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',cc:0,track:0,mirror,laps:5,enabled:classicItems})
    const second=r.players[1]
    for(let t=r.tick+1;t<=53;t++){
      const gas=t>=-124?GAS:0
      step(r,new Map([[0,{keys:gas}],[1,{keys:t>=on&&t<off?0:gas}]]))
      assert.equal(r.tick,t)
      if(t===22)assert.equal(second.boost,on===19?0:2)
      if(t===30)assert.equal(second.force,off===24?4:50)
      if(t===31)assert.equal(second.force,off===38?-8:off===24?4:50)
      if(driver===1&&t===44){
        assert.equal(second.slide,mirror?8192:-8192)
        assert.equal(second.kartSpin,false)
      }
      if(driver===1&&t===53){
        // The displayed velocity angle uses the slide before steering.
        const heading=Math.round((second.heading*(mirror?-1:1)+Math.PI/2)*32768/Math.PI)
        assert.equal(heading,-8032)
      }
    }
  }
})

test('Single GP uses the last sorted neighbour and the projected -119 row for avoidance',()=>{
  for(const mirror of [false,true])for(const driver of [0,2]){
    const ids=[driver,...[0,1,2,3,4,5,6,7].filter(id=>id!==driver)]
    const seats=ids.map((d,id)=>({id,driver:d,profile:d%4,bot:id?1:null,online:true}))
    const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',cc:0,track:0,mirror,laps:5,enabled:classicItems,driftTurbo:false})
    const arrow=!!driver!==mirror?RIGHT:LEFT
    for(let t=r.tick+1;t<=74;t++){
      const turn=t>=0&&t<(driver?10:18)?arrow:0
      step(r,new Map([[0,{keys:(t>=(driver?-127:-122)?GAS:0)|turn}]]))
      if(t<68)continue
      const view=r.views[0]
      if(driver){
        if(t===68)assert.deepEqual([view.q.n,view.distance,view.rows[6],view.scales[6]],[6,45,-80,504])
        if(t===72)assert.deepEqual([view.q.n,view.distance],[7,52])
      }else{
        if(t===73)assert.deepEqual([view.q.n,view.distance,view.rows[7],view.visible],[7,16,-120,true])
        if(t===74)assert.deepEqual([view.q.n,view.distance,view.rows[7],view.visible],[7,43,-117,false])
      }
    }
  }
})

test('Dual GP swaps one projected pair per view and resolves a centred CPU deflection',()=>{
  for(const mirror of [false,true])for(const bend of [false,true]){
    const humans=bend?[1,3]:[3,2]
    const drivers=humans.concat([0,1,2,3,4,5,6,7].filter(d=>!humans.includes(d)))
    const seats=drivers.map((driver,id)=>({id,driver,profile:driver%4,bot:id>=2?1:null,online:true}))
    const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',cc:0,track:0,mirror,laps:5,enabled:classicItems,driftTurbo:false})
    const start=bend?[-125,-124]:[-123,-127]
    const end=bend?47:44,flip=mirror?-1:1
    for(let t=r.tick+1;t<=end;t++){
      const turn=t>=(bend?30:27)&&t<(bend?37:36)?(mirror?LEFT:RIGHT):0
      step(r,new Map(start.map((on,id)=>[id,{keys:(t>=on?GAS:0)|turn}])))
      if(t===end-1)assert.equal(r.players[0].bump,0)
    }
    const lists=r.views.map(v=>v.list.map(n=>n-1))
    if(bend){
      // At step 47 only the second view still links karts 0 and 4.
      // A full sort would put kart 4 before 0 and miss the -4 edge.
      assert.deepEqual(lists,[[2,0,3,4,1,5,6,7],[2,3,0,4,1,5,6,7]])
      assert.deepEqual([r.players[0].dx,r.players[0].dy],[245,268*flip])
    }else{
      assert.deepEqual(lists,Array(2).fill([2,0,4,3,1,5,6,7]))
      const [,human,,,,cpu]=r.players
      assert.equal(human.bump,7)
      assert.ok(cpu.x<human.x)
      assert.deepEqual([cpu.dx,cpu.dy],[469,-657*flip])
    }
    assert.equal(r.players[0].bump,7)
  }
})

test('HUD holds the large rank mask for eleven fields after a place change',()=>{
  const roster=Array.from({length:8},(_,id)=>({id,driver:id,profile:driverClass[id],online:true}))
  const r=makeRace(roster,{track:0,mirror:false,mode:'cup',cc:1,laps:5,enabled:0})
  const inputs=new Map()
  while(r.tick<1)step(r,inputs)
  const p=r.players[0]
  p.lastPlace=p.rank-1
  const frames=[]
  for(let i=0;i<13;i++){
    const coins=p.coins
    step(r,inputs)
    assert.equal(p.hudCoins,coins)
    frames.push(p.rankLarge)
  }
  assert.deepEqual(frames,[false,...Array(11).fill(true),false])
})

test('Eight GP grid places and continued steering work on all 40 tracks in both directions',()=>{
  const roster=Array.from({length:8},(_,id)=>({id,driver:id,profile:id%4,online:true,bot:id?1:null}))
  const inputs=new Map()
  for(const [track,art] of tracks.entries())if(!art.arena)for(const mirror of [false,true]){
    const r=makeRace(roster,{track,mirror,mode:'cup',cc:mirror?3:1,laps:1,enabled:0})
    assert.ok(r.road.art.hudArt,art.name)
    const slots=new Set()
    for(const [i,p] of r.players.entries()){
      assert.equal(p.gridRank,8-i)
      assert.equal(p.coins,5-Math.floor(i/2))
      const tile=r.road.surface(p.x,p.y+(mirror?.4:-.4))
      assert.ok(tile>=64&&tile<96,art.name+' '+tile)
      slots.add(r.road.tileIndex(p.x,p.y))
    }
    assert.equal(slots.size,8)
    while(r.tick<220){
      const before=r.players.map(p=>[p.x,p.y])
      step(r,inputs)
      for(const [j,p] of r.players.entries()){
        const [x,y]=before[j]
        assert.ok(Math.hypot(p.x-x,p.y-y)<3.2,art.name+' '+j+' '+r.tick)
        assert.ok(Number.isFinite(p.s)&&Number.isFinite(p.heading))
      }
    }
    assert.ok(r.players.slice(1).every(p=>p.s>0&&(!p.cpuStart||!mirror&&Number.isInteger(p.cpuTarget)&&p.v>0)),art.name)
  }
})

test('Seven rivals finish one GP lap on each of 40 courses in both directions',()=>{
  const roster=Array.from({length:8},(_,id)=>({id,driver:id,profile:driverClass[id],online:true,bot:id?1:null}))
  const inputs=new Map()
  for(const [track,art] of tracks.entries())if(!art.arena)for(const mirror of [false,true]){
    const r=makeRace(cupLineup(roster,'cup'),{track,mirror,mode:'cup',cc:1,laps:1,enabled:classicItems})
    r.itemRandom.seed=0
    const bots=r.players.slice(1)
    while(!r.done&&r.tick<4400&&bots.some(p=>!p.lap)){
      step(r,inputs)
      for(const p of bots)assert.ok(Number.isFinite(p.x+p.y+p.v+p.heading+p.s),art.name)
    }
    for(const p of bots){
      assert.ok(p.finish>0&&p.splits.length===1,art.name+' '+mirror+' seat '+p.n)
      if(track===0||track===24)assert.equal(p.cpuStart,true,art.name)
    }
  }
})

test('GP finish keeps individual cameras, time and rank with twelve simultaneous LAN drivers',()=>{
  const roster=Array.from({length:12},(_,id)=>({id,driver:id,profile:driverClass[id],online:true}))
  for(const [track,art] of tracks.entries())if(!art.arena)for(const mirror of [false,true]){
    const settings={mode:'cup',track,cc:3,mirror,laps:1,enabled:0}
    const r=makeRace(roster,settings),flip=mirror?-1:1
    const [left,y,width]=art.finish
    const commands=new Map()
    r.tick=1000
    const arrivals=new Map()
    // Cross in three groups. The early arrivals keep coasting while
    // the other eight continue to race under their own input.
    for(let i=0;i<270;i++){
      if(i%12===0&&i<36)for(let j=0;j<4;j++){
        const p=r.players[i/3+j]
        Object.assign(p,{gate:4,linePass:0,s:r.road.length-.4,x:(left+width*(j+1)/5-512)*.4,
          y:(y+1-512)*.4*flip,dx:0,dy:-640*flip,dir:-Math.PI/2*flip,
          heading:-Math.PI/2*flip,v:640*26/912,force:0,rack:0,slide:0,lean:0})
      }
      for(const p of r.players)commands.set(p.id,{keys:p.finish==null?0:GAS|LEFT|DRIFT})
      step(r,commands)
      const n=Math.min(12,4*(1+Math.floor(i/12)))
      assert.equal(r.players.filter(p=>p.finish!=null).length,n)
      assert.equal(r.done,i>=264,art.name+' '+i)
      assert.equal(new Set(r.players.map(p=>p.rank)).size,12)
      for(const p of r.players.slice(0,n)){
        const start=12*Math.floor(p.id/4)
        assert.equal(p.finishTick,1001+start)
        assert.equal(p.gpAge,Math.min(240,i-start))
        assert.equal(Math.floor(p.finish/10)*10,p.splits[0])
        assert.equal(p.splits.length,1)
        // Each group takes four consecutive places, frozen at the line.
        if(!arrivals.has(p.id))arrivals.set(p.id,p.rank)
        assert.equal(p.rank,arrivals.get(p.id))
        assert.equal(Math.floor((p.rank-1)/4),Math.floor(p.id/4))
        assert.equal(p.gpOut,p.rank>(track>=24?7:4))
        assert.ok([p.x,p.y,p.v,p.heading,...p.camera].every(Number.isFinite))
      }
    }
    const next=makeRace(roster,settings)
    assert.ok(next.players.every(p=>p.finish==null&&p.gpAge==null&&!p.gpFixed&&!p.gpOut))
  }
})

test('Second GP heat moves the previous winners to the narrower start window',()=>{
  const roster=Array.from({length:8},(_,id)=>({id,driver:id,profile:id%4,gridRank:id+1,online:true}))
  for(const cc of [0,1,2,3])for(const from of [-179,-128,-124,-120,-60]){
    const r=makeRace(roster,{track:0,mode:'cup',cc,laps:5,enabled:0})
    const inputs=new Map(roster.map(({id})=>[id,{keys:GAS}]))
    while(r.tick<from-1)step(r,new Map())
    while(r.tick<0)step(r,inputs)
    for(const p of r.players){
      const front=p.gridRank<=2
      assert.equal(!!p.overrev,from===-179||front&&from===-128)
      assert.equal(p.boost,from===-124||!front&&from===-128?23:0)
      assert.equal(p.v,0)
    }
  }
})

test('Camera interpolation preserves console rows and projects objects back to the same point',()=>{
  for(const mirror of [false,true]){
    const r=makeRace([{id:0,driver:0,profile:0,online:true}],{track:0,mode:'trial',mirror,cc:1,laps:5,enabled:0,driftTurbo:false})
    r.tick=0
    const p=r.players[0],commands=new Map([[0,{keys:GAS}]])
    for(let i=1;i<=360;i++){
      const before=p.camera
      if(i===81)commands.get(0).keys|=mirror?LEFT:RIGHT
      step(r,commands)
      if(!before)continue
      const after=p.camera,half=interpolateCamera(before,after,.5)
      assert.equal(interpolateCamera(before,after,0),before)
      assert.equal(interpolateCamera(before,after,1),after)
      const [a,b,m]=[before,after,half].map(camera=>cameraPose({camera},mirror))
      const rows=new Float64Array(84*4)
      for(let y=24;y<108;y++){
        const s=scanline(m,y,[]),u=scanline(a,y,[]),v=scanline(b,y,[])
        for(let j=0;j<4;j++)assert.equal(s[j],(u[j]+v[j])*.5)
        rows.set([s[0]*2,(mirror?1024-s[1]:s[1])*2,s[2]*2*m.flip,s[3]*2],(y-24)*4)
      }
      for(const row of [8,20,45,72])for(const offset of [-72,0,72]){
        const x=rows[4*row]+offset*rows[4*row+2],y=rows[4*row+1]+offset*rows[4*row+3]
        const [u,v]=floorPoint(rows,(x-1024)/5,(y-1024)/5)
        assert.ok(Math.abs(u-offset)<1e-8&&Math.abs(v-row)<1e-8)
      }
    }
  }
})

test('Original boost and optional turbo do not stack or release a second time',()=>{
  for(const driftTurbo of [false,true]){
    const r=makeRace([{id:0,driver:0,profile:0,online:true}],{track:0,mode:'trial',cc:1,laps:5,enabled:0,driftTurbo})
    r.tick=0
    const p=r.players[0],commands=new Map([[0,{keys:GAS|LEFT|DRIFT}]])
    // Starting from rest, the extra charge starts only after reaching speed.
    const release=driftTurbo?125:74
    for(let tick=1;tick<=release+48;tick++){
      if(tick===release)commands.get(0).keys=GAS
      step(r,commands)
      if(tick===73)assert.equal(p.snesCharge,128)
      if(tick===74)assert.equal(p.snesBoost,47)
      if(tick===release&&driftTurbo)assert.deepEqual([p.spark,p.snesReady,p.turbo],[0,false,30])
      if(tick>=release&&driftTurbo)assert.equal(p.snesBoost,0)
    }
    assert.equal(p.snesBoost,0)
  }
})

test('Time trial uses the bare map in both orientations without changing race overlays',()=>{
  for(const [index,t] of tracks.entries()){
    if(t.arena)continue
    for(const mirror of [false,true]){
      const tt=course(index,mirror,'trial'),race=course(index,mirror,'race')
      assert.ok(t.trialGround&&t.trialTerrain)
      assert.equal(tt.art.ground,t.trialGround)
      assert.equal(race.art.ground,t.ground)
      assert.deepEqual(tt.art.drops,[])
      if(index===19){
        const y=(25-512)*.4*(mirror?-1:1)
        assert.equal(tt.surface((386-512)*.4,y),64)
        assert.equal(race.surface((386-512)*.4,y),16)
      }
    }
  }
})
test('Match Race starts respect item switches, mode and field size in both packs',()=>{
  const roster=Array.from({length:3},(_,id)=>({id,driver:id,profile:0,online:true}))
  const game=(track,enabled,mode='race',count=2)=>makeRace(roster.slice(0,count),
    {track,enabled,mode,mirror:false,cc:1,laps:5})
  for(const [track,t] of tracks.entries()){
    if(t.arena)continue
    for(const enabled of [0,2,4,classicItems]){
      const r=game(track,enabled)
      const allowed=t.matchStart.filter(([,kind])=>enabled&1<<(kind-1))
      assert.deepEqual(r.objects.map(o=>[o.slot,o.kind,o.px,o.py,o.vx,o.vy]),allowed)
      assert.ok(r.objects.every(o=>o.placed&&!o.owner))
    }
    assert.equal(game(track,classicItems,'trial',1).objects.length,0)
    assert.equal(game(track,classicItems,'race',3).objects.length,0)
  }
  assert.equal(game(18,2).objects.length,4)
  assert.equal(game(24,4).objects.length,2)
})
test('Match Race projection separates two karts on Alpine Pass at the four-pixel boundary',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    const r=makeRace([0,1].map(id=>({id,driver:2+id*4,profile:2,online:true})),
      {mode:'race',track,mirror,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
    r.tick=0
    // Reproduce the delay recorded by --empty, including moving obstacles.
    waitOnGrid(r,track?429:444)
    const hits=[]
    for(let i=1;i<=360;i++){
      const turn=i>90&&i<=126
      step(r,new Map(r.players.map(p=>[p.id,{keys:GAS|(turn?(p.id===Number(mirror)?RIGHT:LEFT):0)}])))
      if(r.players[0].bump===7)hits.push(i)
    }
    assert.deepEqual(hits,[126,148,167,187,212,track?232:231,251,277,track?354:353])
  }
})
test('A coinless bump keeps the recoil and pauses an ongoing spin without granting an item shield',()=>{
  for(const mirror of [false,true])for(const track of [0,24]){
    const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
      {mode:'race',track,mirror,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
    r.tick=0
    const [a,b]=r.players
    const until=frame=>{
      while(r.tick<frame){
        const turn=r.tick>=90&&r.tick<126
        step(r,new Map(r.players.map(p=>[p.id,{keys:GAS|(turn?(p.id===Number(mirror)?RIGHT:LEFT):0)}])))
      }
    }
    until(248)
    assert.equal(b.bump,7)
    assert.equal(b.coins,0)
    assert.equal(b.coinSpin,true)
    assert.ok(!b.shield)
    if(track){
      assert.equal(a.coins,1)
      assert.ok(!a.coinSpin)
      until(288)
      assert.equal(a.coins,1)
      assert.equal(a.bump,7)
      continue
    }
    assert.equal(a.coins,0)
    assert.equal(a.coinSpin,true)
    until(268)
    const lean=a.lean
    assert.equal(lean,mirror?-14976:14976)
    until(269)
    assert.equal(a.bump,7)
    until(276)
    assert.equal(a.lean,lean)
    until(277)
    assert.equal(a.lean,mirror?-16128:16128)
    until(320)
    assert.ok(!a.coinSpin&&!a.spin&&!a.shield)
    until(321)
    assert.ok(a.v>0)
  }
})
test('All 40 courses include the lost coin frames and distinguish jumps from high flight',()=>{
  for(const [track,t] of tracks.entries()){
    if(t.arena)continue
    assert.ok(t.coinArt)
    for(const height of [0,856,1279,1280]){
      const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
        {mode:'race',track,cc:1,laps:1,enabled:classicItems})
      const [a,b]=r.players
      r.tick=0
      b.x=a.x+1;b.y=a.y
      if(height){
        // Account for gravity before the collision test.
        Object.assign(a,{air:8,rampZ:height,rampV:26,rampForce:0,launch:8})
      }
      step(r,new Map())
      assert.equal(!!a.contactLock,height<1280,t.name+' height '+height)
      assert.equal(!!b.contactLock,height<1280)
    }
  }
})
test('Music is assigned per course and package, with separate menu and arena loops',()=>{
  const themes=['12061302615346125047','12065231064531062437']
  for(const [i,world] of worlds.entries()){
    assert.equal(Object.keys(world.audio).length,68)
    for(const key of ['grass','gravel','snow','roulette'])assert.ok(world.audio[key].loopEnd>.05)
    assert.ok(world.audio.slotend.url.endsWith('.ogg'))
    assert.ok(world.audio.checkered.url.endsWith('.ogg'))
    assert.notEqual(world.audio.star.url,world.audio.arena.url)
    assert.ok(world.audio.star.loopEnd>512/60)
    assert.ok(world.audio.star.loopStart>3&&world.audio.star.loopStart<3.5)
    const music=world.cups.flatMap(c=>c.tracks.map(t=>t.music))
    assert.deepEqual(music,[...themes[i]].map(n=>'theme'+n).concat(Array(4).fill('arena')))
    for(const key of [...music,'title','menu','star','podium','loss','skid','motor0','lava','abyss']){
      const clip=world.audio[key]
      if(key==='lava'||key==='abyss')assert.ok(!clip.loopEnd)
      else assert.ok(clip.loopStart>=0&&clip.loopEnd>clip.loopStart)
      assert.ok(!clip.data&&clip.url.endsWith('.ogg'))
    }
  }
  assert.notEqual(worlds[0].audio.theme1.url,worlds[1].audio.theme1.url)
})
test('Classic and Horizons contain 48 maps with distinct artwork and stable identities',()=>{
  assert.equal(tracks.length,48)
  assert.equal(new Set(tracks.map(t=>t.key)).size,48)
  assert.equal(new Set(tracks.map(t=>t.ground)).size,48)
  assert.notEqual(tracks[0].drivers,tracks[24].drivers)
  assert.notEqual(tracks[0].turns,tracks[24].turns)
  assert.equal(tracks[0].name,'Mario Circuit 1')
  assert.equal(tracks[24].name,'Alpine Pass 1')
  for(const world of worlds){
    assert.deepEqual(world.cups.map(c=>c.tracks.length),[5,5,5,5,4])
    assert.equal(world.cups[4].arena,true)
    assert.equal(world.cups[3].tracks[4].name,'Rainbow Road')
  }
  for(const [index,t] of tracks.entries()){
    assert.ok(t.drops.some(d=>d[2]))
    const a=course(index),b=course(index,true)
    for(let i=0;i<16384;i++){
      const {x,y}=a.world(i%128+.5,(i>>7)+.5)
      assert.equal(a.surface(x,y),b.surface(x,-y))
    }
  }
})
test('Breakable tiles change material in four passes and restore from snapshots on every map',()=>{
  let worldsWithBlocks=0
  for(const [index,t] of tracks.entries()){
    if(!t.blockTypes)continue
    worldsWithBlocks++
    for(const mirror of [false,true]){
      const host=course(index,mirror),guest=course(index,mirror)
      const point=i=>host.world(i%128+.5,(i>>7)+.5)
      const surface=(road,i)=>{const {x,y}=point(i);return road.surface(x,y)}
      const wall=t.blockTypes[3]===32?130:132
      const cells=[]
      for(let i=0;i<16384;i++)if(surface(host,i)===wall)cells.push(i)
      assert.ok(t.blockArt&&cells.length>=9)
      // Eight occupied slots block a ninth write until the cursor wraps.
      for(const i of cells.slice(0,9))host.hitBlock(i)
      assert.deepEqual(host.broken,[])
      for(let pass=0;pass<4;pass++){
        for(let slot=0;slot<8;slot++){
          const i=cells[slot]
          assert.equal(surface(host,i),pass?t.blockTypes[pass-1]:wall)
          host.advanceBlocks(pass*8+slot)
          assert.equal(surface(host,i),t.blockTypes[pass])
        }
        assert.equal(surface(host,cells[8]),wall)
        if(pass===0)continue
        for(const [j,i] of host.broken.entries()){
          guest.breakBlock(i,host.blockStages[j])
          guest.breakBlock(i,1)
          assert.equal(surface(guest,i),surface(host,i))
        }
        assert.deepEqual(guest.broken,host.broken)
        assert.deepEqual(guest.blockStages,host.blockStages)
      }
      host.hitBlock(cells[8])
      host.advanceBlocks(32)
      assert.equal(surface(host,cells[8]),t.blockTypes[0])
      assert.equal(surface(course(index,mirror),cells[0]),wall)
    }
  }
  assert.equal(worldsWithBlocks,11)
})
test('Ghost Valley breaks the rail, drops the kart and returns it to safe ground in both directions',()=>{
  for(const track of [2,6,17])for(const mirror of [false,true]){
    const r=makeRace([{id:1,profile:0,online:true}],{track,mirror,mode:'trial',cc:1,laps:1,enabled:0})
    const p=r.players[0],input=new Map([[1,{keys:GAS}]])
    assert.match(r.road.name,/Ghost Valley/)
    assert.ok(r.road.art.lakitu)
    while(!p.rescue&&r.tick<600)step(r,input)
    const ticks=r.road.art.navigation?({2:282,6:216,17:260})[track]:recoveryTicks
    assert.equal(p.rescue,ticks)
    if(r.road.art.start){
      // The starting lane straddles the seam. The first recoil nudges the
      // kart into the adjacent block, which breaks on the second contact.
      const first=({2:504,6:1036,17:396})[track]
      assert.deepEqual(r.road.broken,[first,first-1])
    }else assert.equal(r.road.broken.length,1)
    const block=r.road.broken[0],point=r.road.world(block%128+.5,(block>>7)+.5)
    assert.equal(r.road.surface(point.x,point.y),32)
    assert.equal(course(track,mirror).surface(point.x,point.y),130)
    const target=p.fall.target,gate=p.gate
    p.coins=4
    for(let i=1;i<ticks;i++){
      step(r,input)
      assert.equal(p.gate,gate)
      assert.equal(p.v,0)
      if(i===40)assert.equal(p.fall.duration?recoveryAnimation(p.fall,p.rescue).sink:rescuePose(p.rescue).sink,1)
      if(i===61&&p.fall.duration)assert.equal(p.rescueZ,48)
    }
    assert.equal(p.rescue,0)
    assert.equal(p.coins,4)
    assert.ok(p.shield>0)
    assert.equal(p.x,target.x)
    assert.equal(p.y,target.y)
    const type=r.road.surface(p.x,p.y)
    assert.ok(type<128&&(type<32||type>=64))
    step(r,input)
    assert.equal(p.coins,4)
    step(r,input)
    assert.equal(p.coins,2)
    for(let i=2;i<5;i++)step(r,input)
    assert.ok(p.v>0)
  }
})
test('A second wall on the recoil path deflects the kart locally instead of resetting it',()=>{
  const track=tracks.findIndex(t=>t.name==='Sunrise Ridge 3')
  for(const mirror of [false,true]){
    const r=makeRace([{id:1,profile:0,online:true}],{track,mirror,mode:'trial',cc:1,laps:5,enabled:0})
    r.tick=0
    const p=r.players[0],input=new Map([[1,{keys:GAS}]])
    const start=r.road.world(359.08/8,313.15/8)
    Object.assign(p,start,{dx:148,dy:mirror?222:-222,v:7.6,launch:0,side:30})
    for(let i=0;i<4;i++){
      step(r,input)
      assert.ok(Math.hypot(p.x-start.x,p.y-start.y)<3)
      assert.equal(p.rescue,0)
      assert.equal(p.shield,0)
    }
    assert.ok(p.dx<0&&p.dy*(mirror?-1:1)>0)
  }
})
test('Deep water permits steering to shore before Lakitu takes over, including mirror',()=>{
  for(const mirror of [false,true])for(const escape of [true,false]){
    const r=makeRace([{id:1,profile:0,online:true}],{track:10,mirror,mode:'trial',cc:1,laps:5,enabled:0})
    r.tick=0
    const p=r.players[0],input={keys:GAS},commands=new Map([[1,input]])
    const dir=mirror?Math.PI/2:-Math.PI/2
    Object.assign(p,r.road.world(22,34),{dir,heading:dir})
    for(let i=1;i<=160;i++)step(r,commands)
    if(escape)input.keys|=mirror?LEFT:RIGHT
    step(r,commands)
    assert.equal(p.water,-1)
    const gate=p.gate
    while(r.tick<167)step(r,commands)
    assert.equal(p.water,1)
    while(r.tick<426&&p.water)step(r,commands)
    assert.equal(p.gate,gate)
    if(escape){
      assert.ok(Math.abs(r.tick-354)<=1,JSON.stringify({mirror,tick:r.tick,x:p.x,y:p.y}))
      assert.equal(p.waterExit,1)
      for(let i=0;i<19;i++)step(r,commands)
      assert.equal(p.waterExit,0)
      assert.equal(p.rescue,0)
      assert.equal(r.road.surface(p.x,p.y),92)
    }else{
      const ticks=r.road.art.navigation?256:recoveryTicks
      assert.equal(p.rescue,ticks)
      assert.ok(p.fall.water)
      for(let i=1;i<ticks;i++)step(r,commands)
      assert.equal(p.rescue,0)
      assert.equal(p.water,0)
      const tile=r.road.surface(p.x,p.y)
      assert.ok(tile<32||tile>=64&&tile<128)
    }
  }
})
test('Fish move in shared sectors, mirror their impulse and respect player protection',()=>{
  const track=tracks.findIndex(t=>t.name==='Evening Isles 2')
  const newRace=(mirror=false,n=1)=>makeRace(Array.from({length:n},(_,id)=>({id,online:true,profile:0})),
    {mode:'trial',track,mirror,cc:1,laps:5,enabled:0,driftTurbo:false})
  const input=new Map([[0,{keys:GAS}]])
  const normal=newRace(),mirror=newRace(true)
  normal.tick=mirror.tick=0
  // This hit was recorded from field 378 on Evening Isles 2.
  for(const r of [normal,mirror])alignTrialStart(r,378)
  for(let i=1;i<=280;i++){
    step(normal,input);step(mirror,input)
    const a=normal.players[0],b=mirror.players[0]
    assert.ok(Math.abs(a.x-b.x)<1e-8&&Math.abs(a.y+b.y)<1e-8,'frame '+i)
    assert.equal(a.spin,i>=188&&i<252?252-i:0)
    assert.equal(a.spin,b.spin)
    assert.ok((a.faceOffset||0)===-(b.faceOffset||0))
  }
  for(const key of ['star','shield','ghost']){
    const r=newRace()
    r.tick=0
    alignTrialStart(r,378)
    while(r.tick<187)step(r,input)
    r.players[0][key]=20
    step(r,input)
    assert.equal(r.players[0].spin,0,key)
  }
  const r=newRace(false,12)
  const update=()=>{
    r.tick+=2
    updateSchools(r)
    assert.ok(Object.values(r.swimmers).every(group=>group.length===4))
  }
  r.tick=0
  r.players.forEach((p,i)=>{p.zone=i%2?7:2})
  update()
  assert.deepEqual(Object.keys(r.swimmers),['0','1'])
  const kept=r.swimmers[0]
  assert.ok(Math.abs(kept[0].x-r.swimmers[1][0].x)>50)
  r.players.forEach(p=>{p.zone=2})
  update()
  assert.deepEqual(Object.keys(r.swimmers),['0'])
  assert.ok(Math.abs(kept[0].x-r.swimmers[0][0].x)<.2)
})
test('Lava splash, submersion and release on a castle and a jungle course in both directions',()=>{
  for(const [track,straight,turn,side,fall,release] of [[8,141,56,1,364,563],[39,0,54,-1,165,310]]){
    for(const mirror of [false,true]){
      const r=makeRace([{id:0,online:true,profile:0}],{mode:'trial',track,mirror,cc:1,laps:5,enabled:0,driftTurbo:false})
      assert.ok(r.road.art.lavaArt&&r.road.art.lakitu)
      r.tick=0
      const p=r.players[0],button=(side>0)!==mirror?RIGHT:LEFT
      for(let f=1;f<=release;f++){
        const keys=GAS|(f>straight&&f<=straight+turn?button:0)
        step(r,new Map([[0,{keys}]]))
        assert.equal(!!p.rescue,f>=fall&&f<release,[track,mirror,f].join(' '))
        if(f===fall+2)assert.equal(rescueSprites(p).splash,0)
        if(f===fall+20)assert.ok(rescueSprites(p).hidden&&p.fall.lava)
        if(f===fall+76)assert.equal(p.rescueZ,7)
      }
      assert.ok(!p.fall&&p.shield>0&&p.lakituExit>0)
    }
  }
})
test('Wrong-way signal yields to water rescue, including the mirrored beach',()=>{
  for(const mirror of [false,true]){
    const r=makeRace([{id:0,online:true,profile:0}],{mode:'trial',track:10,mirror,cc:1,laps:5,enabled:0,driftTurbo:false})
    r.tick=0
    assert.ok(r.road.art.warningArt)
    const p=r.players[0]
    p.guideClock=392
    for(let f=1;f<=710;f++){
      step(r,new Map([[0,{keys:GAS|(f>160?(mirror?LEFT:RIGHT):0)}]]))
      assert.equal(!!p.warning,f>=472&&f<699,[mirror,f].join(' '))
      if(f===504)assert.equal(p.warning.y,6460)
      if(f===710)assert.equal(rescueSprites(p).top,-31)
    }
  }
})
test('All race and arena panels match the four physical cells in each orientation',()=>{
  const counts=[0,0]
  for(const [index,t] of tracks.entries()){
    const boxes=t.drops.filter(d=>d[2])
    counts[index<24?0:1]+=boxes.length
    assert.ok(t.panelArt)
    assert.equal(t.panelStyles.length,boxes.length)
    for(const mirror of [false,true]){
      const road=course(index,mirror,t.arena?'arena':'race')
      const occupied=new Set()
      for(const [x,y] of boxes){
        for(const a of [-.5,.5])for(const b of [-.5,.5]){
          const pos=road.world(x+a,y+b)
          assert.equal(road.surface(pos.x,pos.y),20)
          occupied.add(road.tileIndex(pos.x,pos.y))
        }
      }
      assert.equal(occupied.size,boxes.length*4)
      let total=0
      for(let j=0;j<16384;j++){
        const pos=road.world((j&127)+.5,(j>>7)+.5)
        if(road.surface(pos.x,pos.y)===20)total++
      }
      assert.equal(total,occupied.size)
      road.syncPanels('',false)
      for(const [x,y] of boxes){
        const pos=road.world(x,y)
        assert.equal(road.surface(pos.x,pos.y),64)
      }
    }
  }
  assert.deepEqual(counts,[394,763])
})
test('Alternating panel checks and the shared seed reproduce the two Match Race starts in Mirror',()=>{
  for(const [track,seed,phase,first,second] of [[1,0x24e5,1,127,116],[25,0xc256,0,130,139]]){
    const r=makeRace([0,1].map(id=>({id,online:true,profile:0})),
      {mode:'race',track,cc:1,laps:5,enabled:classicItems,mirror:true})
    r.tick=0
    r.itemRandom.seed=seed;r.panelPhase=phase
    for(let f=1;f<=160;f++){
      step(r,new Map([[0,{keys:GAS}],[1,{keys:GAS}]]))
      for(const [i,t] of [first,second].entries()){
        assert.equal(!!r.players[i].pending,f>=t)
        if(f===t)assert.equal(r.players[i].pending,(track===1?[1,17]:[17,22])[i])
      }
    }
  }
})
test('All 40 courses restore coin grip for the host, a reconnect and a custom respawn',()=>{
  const surfaces=[[64,64,70,76,78,74,68,64],[64,64,70,76,72,74,68,64]]
  let count=0
  for(const [track,art] of tracks.entries()){
    if(art.arena)continue
    for(const mirror of [false,true])for(const enabled of [0,classicItems,1<<6]){
      const r=makeRace([{id:0,driver:0,profile:0,online:true}],{mode:'race',track,cc:1,laps:5,enabled,mirror})
      const coin=r.pickups.find(o=>!o.box),p=r.players[0]
      assert.ok(coin,art.name)
      const remote=course(track,mirror,'race')
      const ground=surfaces[Number(art.key.startsWith('horizons/'))][art.theme]
      const sync=()=>remote.syncPanels(r.pickups.map(o=>o.wait?'0':'1').join(''),enabled)
      const at=road=>road.surface(coin.x,coin.y)
      const before=p.coins
      assert.equal(at(r.road),26)
      Object.assign(p,{x:coin.x,y:coin.y})
      r.panelPhase=0
      collect(r,p,true)
      collect(r,p,true)
      assert.equal(p.coins,before+1)
      sync()
      assert.equal(at(r.road),ground,art.name)
      assert.equal(at(remote),ground,art.name)
      assert.equal(coin.wait,enabled===classicItems?-1:300)
      if(enabled!==classicItems){
        p.online=false
        coin.wait=1;r.tick=0
        step(r,new Map())
        sync()
        assert.equal(at(r.road),26)
        assert.equal(at(remote),26)
      }
      count++
    }
  }
  assert.equal(count,240)
})

test('A panel only serves one driver, survives occupied slots and restores all its cells after custom cooldown',()=>{
  for(const mirror of [false,true]){
    const r=makeRace(Array.from({length:12},(_,id)=>({id,online:true,profile:id%4})),
      {mode:'race',track:1,cc:3,laps:3,mirror,enabled:1<<6})
    r.tick=0
    const box=r.pickups.find(o=>o.box),[p,q,z]=r.players
    const road=r.road,remote=course(1,mirror,'race')
    const pos=(x,y)=>road.world((box.cell&127)+x,(box.cell>>7)+y+.125)
    const surface=(track,x,y)=>{
      const a=pos(x,y-.125)
      return track.surface(a.x,a.y)
    }
    Object.assign(p,pos(-.001,1))
    collect(r,p)
    assert.equal(p.item,0)
    Object.assign(p,pos(0,0))
    equip(p,1)
    collect(r,p)
    assert.equal(box.wait,0)
    equip(p,0)
    Object.assign(q,pos(1.999,1.999))
    collect(r,q)
    assert.equal(q.item,0)
    collect(r,p)
    Object.assign(z,pos(1,1))
    collect(r,z)
    assert.equal(p.item,7)
    assert.equal(z.item,0)
    assert.equal(box.wait,240)
    const sync=()=>remote.syncPanels(r.pickups.map(o=>o.wait?'0':'1').join(''),true)
    sync()
    for(const map of [road,remote])assert.equal(surface(map,1.5,.5),64)
    r.players.forEach(p=>{p.online=false})
    for(let i=0;i<240;i++)step(r,new Map())
    sync()
    for(const map of [road,remote])assert.equal(surface(map,1.5,.5),20)
    assert.equal(box.wait,0)
  }
})
// Feed steering commands through the human input path, without the guided bot integration.
test('All 320 combinations of course, cc and mirror complete a lap using normal input',()=>{
  for(let track=0;track<tracks.length;track++){
    if(tracks[track].arena)continue
    for(const mirror of [false,true])for(const cc of [0,1,2,3]){
      const r=makeRace([{id:0,online:true,profile:0}],{mode:'trial',track,cc,laps:1,mirror,enabled:0})
      const p=r.players[0],input={keys:0},commands=new Map([[0,input]])
      const label=[track,r.road.name,cc,mirror].join(' ')
      while(!r.done&&p.finish==null&&r.tick<36000){
        input.keys=botKeys({...p,bot:2,n:2},r)
        step(r,commands)
      }
      assert.ok(p.finish&&p.lap===1,label)
      const time=p.finish,crossing=r.tick
      assert.equal(p.finishAge,0,label)
      assert.equal(p.finishTick,crossing,label)
      input.keys=GAS|RIGHT|DRIFT
      for(let t=1;t<=390;t++){
        step(r,commands)
        assert.equal(r.done,t===390,label)
        assert.equal(p.finishAge,t,label)
        assert.equal(p.finish,time,label)
        assert.ok([p.x,p.y,p.v,p.dir,p.heading,...p.camera].every(Number.isFinite),label)
      }
      assert.deepEqual(p.splits,[Math.floor(time/10)*10],label)
    }
  }
})
test('Twelve 200 cc karts complete all mirrored courses and time out in every arena',()=>{
  for(let track=0;track<tracks.length;track++){
    const arena=tracks[track].arena
    const players=Array.from({length:12},(_,i)=>({id:i,online:true,profile:i%4,bot:i%3}))
    const r=makeRace(players,{mode:arena?'arena':'race',track,laps:1,cc:3,mirror:true,enabled:arena?65535:0})
    const inputs=new Map()
    if(!arena)assert.ok(r.players.every(p=>512-p.y/.4>=r.road.art.finish[1]),r.road.name)
    while(!r.done)step(r,inputs)
    if(arena){
      assert.equal(r.tick,5400)
      assert.equal(r.players.find(p=>p.rank===1).hits,Math.max(...r.players.map(p=>p.hits)))
    }else assert.ok(r.players.every(p=>p.finish&&p.lap===1),r.road.name)
  }
})
test('Crossing back over the stripe during a shallow skip or Lakitu carry restores the balance only',()=>{
  for(const mirror of [false,true])for(const [track,turn,tick] of [[6,RIGHT,297],[25,LEFT,260]]){
    const r=makeRace([{id:0,driver:1,profile:driverClass[1],online:true}],{track,mode:'trial',cc:1,laps:5,mirror,enabled:0,driftTurbo:false})
    const p=r.players[0]
    while(r.tick< -1)step(r,new Map())
    for(let t=0;t<=tick;t++){
      const steer=mirror?(turn===LEFT?RIGHT:LEFT):turn
      const keys=GAS|(t>=10?steer:0)|([81,167,213,268].includes(t)?DRIFT:0)
      step(r,new Map([[0,{keys}]]))
      if(t===tick-1)assert.equal(p.linePass,-1)
    }
    if(track===6)assert.equal(p.rescue,117)
    else assert.equal(p.water,-1)
    assert.equal(p.linePass,0)
    assert.equal(p.lap,0)
    assert.deepEqual(p.splits,[])
    assert.equal(p.finish,null)
  }
})
test('Ghost Valley 2 bump overrides a hop while the wheels are still down',()=>{
  for(const mirror of [false,true])for(const driver of [2,6]){
    const r=makeRace([{id:0,driver,profile:driverClass[driver],online:true}],{track:6,mode:'trial',cc:1,laps:5,mirror,enabled:0,driftTurbo:false})
    const p=r.players[0]
    while(r.tick< -1)step(r,new Map())
    const arc=[1,103,179,229,253,251,223,169,89,0]
    for(let t=0;t<232;t++){
      const keys=GAS|(t>=14?(mirror?RIGHT:LEFT):0)|([77,155,221].includes(t)?DRIFT:0)
      step(r,new Map([[0,{keys}]]))
      if(t>=222){
        assert.equal(p.hopZ,arc[t-222])
        assert.equal(p.skipV??0,t===231?0:128-26*(t-222))
        assert.equal(p.air,0)
      }
    }
  }
})
