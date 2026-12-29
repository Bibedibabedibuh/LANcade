import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RaceMusic} from '../app/public/galopp/music.js'
import {beatCue,beatDistance} from '../app/public/galopp/timing.js'
import {courses} from '../app/public/galopp/courses.js'
import {makeRace} from '../app/games/galopp/race.mjs'

test('only the onset lights the target, independent of the scoring window',()=>{
  for(const {interval} of courses){
    const at=interval*3
    for(const delta of [-95,-40,-15,-1,0,1,64,65,95]){
      const cue=beatCue(at+delta,at,interval)
      assert.equal(cue.hot,delta>=0&&delta<65)
      assert.equal(cue.pulse===1,delta===0)
      if(cue.hot)assert.equal(beatDistance(-delta,interval),0)
      if(delta<0)assert.ok(beatDistance(-delta,interval)>0)
    }
    assert.equal(beatCue(at-interval/2,at,interval).approach,.5)
    assert.equal(beatCue(at,undefined,interval).pulse,0)
    assert.ok(beatDistance(-interval,interval)<-5)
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
