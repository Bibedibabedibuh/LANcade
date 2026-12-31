import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RaceMusic} from '../app/public/galopp/music.js'
import {beatCue} from '../app/public/galopp/timing.js'
import {courses} from '../app/public/galopp/courses.js'
import {makeRace,advance,ride} from '../app/games/galopp/race.mjs'
import {clearsJump,jumpGrade} from '../app/public/galopp/jump.js'
import {beatPosition,distanceAfter,timeToFence} from '../app/public/galopp/pace.js'

test('a fading turbo never advertises an early jump at the first hurdle on any course',()=>{
  // With 13 opening hits these timings put the old, constant-speed cue about 60 ms too early.
  const cases={quick:[9500,13430],classic:[37300,41240],long:[52700,56640],rails:[17700,21660],
    night:[26300,30240],party:[37300,41240],hell:[39000,42950],photo:[15100,19070]}
  for(const {id} of courses){
    const [boost,approach]=cases[id]
    const race=makeRace([{id:'rider'}],0,true,id),p=race.players[0],fence=race.hurdles[0]
    for(const beat of p.beats.slice(0,13)){
      advance(race,race.startAt+beat)
      ride(race,p.id,{type:'hit'})
    }
    advance(race,race.startAt+boost)
    ride(race,p.id,{type:'turbo'})
    const now=race.startAt+approach
    advance(race,now)
    assert.ok(p.turboUntil>now&&p.turboUntil<now+105,id)
    assert.ok(clearsJump((fence-p.distance)*1000/p.speed),id+' old cue')
    const eta=timeToFence(p,now,fence)
    assert.ok(eta>race.jump.early,id+' wait for approach')
    const distance=distanceAfter(p,now,105)
    advance(race,now+105)
    assert.ok(Math.abs(distance-p.distance)<1e-6,id+' turbo ended between snapshots')
    const left=timeToFence(p,race.now,fence)
    assert.ok(clearsJump(left),id+' jump now')
    ride(race,p.id,{type:'jump'})
    advance(race,now+800)
    assert.equal(p.cleared,1,id)
    assert.equal(p.jumpGrade,jumpGrade(left),id)
    assert.ok(Math.abs(p.clearAt-now-eta)<1e-6,id+' actual crossing')
  }
})

test('jump grade and track markers account for both expiring boosts',()=>{
  const race=makeRace([{id:'rider'}],0),p=race.players[0],now=race.startAt
  advance(race,now)
  // 20 ms of both boosts, 50 ms more at turbo speed, then cruise to the hurdle.
  p.riskUntil=now+20
  p.turboUntil=now+70
  const fence=race.hurdles[0]
  p.distance=fence-p.cruise*(20*1.06*1.2+50*1.2+385)/1000
  const eta=timeToFence(p,now,fence)
  assert.ok(Math.abs(eta-455)<1e-6)
  assert.equal(jumpGrade(eta),'safe')
  const last=distanceAfter(p,now,eta-race.jump.late)
  assert.ok(Math.abs(last-(fence-p.cruise*race.jump.late/1000))<1e-6)
  ride(race,p.id,{type:'jump'})
  advance(race,now+500)
  assert.equal(p.jumpGrade,'safe')
  assert.equal(timeToFence(p,now,undefined),Infinity)
})

test('stripes hold their ground relative to hurdles through pace changes on all courses',()=>{
  for(const {id,interval} of courses){
    for(const mode of ['base','fast','turbo','recovery']){
      const race=makeRace([{id:'rider'}],0,true,id)
      const p=race.players[0],at=3*interval,start=race.startAt
      if(mode==='fast')p.cruise=29
      if(mode==='turbo'){
        p.riskUntil=start+interval
        p.turboUntil=start+at+25
      }
      if(mode==='recovery'){
        p.distance=10
        p.kickAt=start
      }
      const mark=beatPosition(p,start,-500,at)
      const separation=race.hurdles[0]-mark
      for(const elapsed of [0,80,240,480,750,at-100,at-1,at,at+30,at+90]){
        advance(race,start+elapsed)
        const projected=beatPosition(p,start,elapsed,at)
        assert.ok(Math.abs(race.hurdles[0]-projected-separation)<1e-6,id+' '+mode+' '+elapsed)
        if(elapsed===at)assert.ok(Math.abs(p.distance-mark)<1e-6)
        if(elapsed>at)assert.ok(projected<p.distance,'stripe stopped during flash')
      }
    }
  }
})

test('only the onset lights the target, independent of the scoring window',()=>{
  for(const {interval} of courses){
    const at=interval*3
    for(const delta of [-95,-40,-15,-1,0,1,64,65,95]){
      const cue=beatCue(at+delta,at,interval)
      assert.equal(cue.hot,delta>=0&&delta<65)
      assert.equal(cue.pulse===1,delta===0)
    }
    assert.equal(beatCue(at-interval/2,at,interval).approach,.5)
    assert.equal(beatCue(at,undefined,interval).pulse,0)
  }
})

test('speaker time, count-in and playable pulses follow all eight course grids',t=>{
  let now
  t.mock.method(performance,'now',()=>now)
  globalThis.document={hidden:false}
  t.after(()=>delete globalThis.document)
  for(const {id,interval} of courses){
    const {beats}=makeRace([],0,true,id)
    for(const [delay,offset,stale] of [[12,0,false],[235,-80,false],[65,55,true]]){
      const music=new RaceMusic(),origin=10000,marks=[],steps=[]
      const ctx=music.ctx={
        state:'running',get currentTime(){return now/1000},
        baseLatency:.005,outputLatency:(delay-5)/1000,
        getOutputTimestamp:()=>({contextTime:(now-delay-10)/1000,performanceTime:now-(stale?850:10)})
      }
      music.offset=offset
      music.stage=4
      music.neon=true
      music.synth=(bus,at,type,from,to)=>{
        if(to===710)marks.push(Math.round(at*1000+delay-origin-offset))
      }
      music.note=music.drum=()=>{}
      const step=music.step.bind(music)
      music.step=(n,at)=>{
        assert.ok(Math.abs(at*1000+delay-origin-offset-n*interval/2)<1e-6,id+' audio drift')
        steps.push(n)
        step(n,at)
      }
      now=origin-3000
      music.sync(origin,interval,2,true,beats)
      music.bus={}
      assert.ok(music.neon&&music.stage===4)
      for(;now<origin+beats.at(-1)+400;now+=24)music.schedule()
      assert.deepEqual(marks,[-4,-3,-2,-1].map(n=>n*interval).concat(beats),id)
      assert.equal(steps.length,new Set(steps).size)
      const last=steps.at(-1)
      ctx.state='suspended'
      now+=interval*8
      music.schedule()
      assert.equal(steps.at(-1),last)
      ctx.state='running'
      now=origin+offset-delay+(last+18)*interval/2-75
      music.schedule()
      assert.equal(steps.at(-1),last+18)
    }
  }
})
