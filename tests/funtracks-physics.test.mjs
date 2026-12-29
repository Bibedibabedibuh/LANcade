import {test} from 'node:test'
import assert from 'node:assert/strict'
import {available,launch} from '../app/games/funtracks/engine.mjs'

// Two nearly level asphalt starts. Measure relative yaw, since the grids
// face different compass directions. No AI, drafting or obstacles.
function run(track,model,steer){
  return new Promise((resolve,reject)=>{
    const samples=[]
    const stop=launch({models:[model],total:1,track,difficulty:1,obstacles:false,
      lapCount:1,slipstream:false},s=>{
      if(s.start>=0)return ()=>Buffer.alloc(12)
      const n=samples.length
      samples.push({speed:s.cars[0].speed,yaw:s.poses.readInt32LE(20)/10})
      if(n===36){stop();resolve(samples);return}
      const mask=n<20?4:steer?(n<26?6:4):8
      return ()=>Buffer.alloc(12,mask)
    },reject,0)
  })
}

for(const model of [0,5,10])test('Alpine and Tokyo share throttle, brake and steering response, model '+model,
  {skip:!available,timeout:30000},async()=>{
    const turn=(samples,n)=>(samples[n].yaw-samples[20].yaw+540)%360-180
    for(const steer of [true,false]){
      const base=await run(6,model,steer),pass=await run(7,model,steer)
      for(const n of [10,20,26,28,32,36]){
        assert.ok(Math.abs(base[n].speed-pass[n].speed)<=5,
          'tick '+n+' speed '+base[n].speed+' vs '+pass[n].speed)
      }
      if(steer){
        for(const n of [26,32]){
          assert.ok(Math.abs(turn(base,n)-turn(pass,n))<2,
            'tick '+n+' yaw '+turn(base,n)+' vs '+turn(pass,n))
        }
        assert.ok(turn(pass,32)>turn(pass,26)&&turn(pass,26)>0)
      }else assert.ok(pass[28].speed<pass[20].speed)
    }
  })
