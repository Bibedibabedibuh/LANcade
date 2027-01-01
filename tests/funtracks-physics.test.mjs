import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {branches,count,position,sample,trailWidth} from '../app/public/funtracks/alpine.js'

// For the isolated stop/reverse comparison only, remove the uphill grade
// at the Alpine grid. All other runs query the actual rendered terrain.
const hook=registerHooks({load(url,ctx,next){
  const module=next(url,ctx)
  if(url.endsWith('/funtracks/alpine.mjs'))module.source=module.source.toString()
    .replace('ground.set(hit.heights,9*p.i)','ground.set(frame.flat?[0,0,0,0]:hit.heights,9*p.i)')
  return module
}})
const {available,launch}=await import('../app/games/funtracks/engine.mjs')
const {projectMotion}=await import('../app/games/funtracks/alpine.mjs')
hook.deregister()

test('Alpine route tracking preserves native world positions through bends and across laps',()=>{
  for(const branch of [null,...branches]){
    const short=!!branch
    for(let i=(branch?.from??0)+.5;i<(branch?.to??count)-.5;i+=.25){
      for(const sign of [-1,0,1]){
        const side=sign*(short?trailWidth(i,branch)-24:150)
        const [x,,z]=position(sample(i,short),side)
        const point=projectMotion(count+i-.25,short,branch,x,z)
        assert.ok(Math.abs(point.index-count-i)<1e-6&&Math.abs(point.side-side)<1e-5,
          'node '+i+', offset '+side)
      }
    }
  }
})

// Two nearly level asphalt starts. Measure relative yaw, since the grids
// face different compass directions. No AI, drafting or obstacles.
function run(track,model,steer,flat=false){
  return new Promise((resolve,reject)=>{
    const samples=[]
    const stop=launch({models:[model],total:1,track,difficulty:1,obstacles:false,
      lapCount:1,slipstream:false},Object.assign(s=>{
      if(s.start>=0)return ()=>Buffer.alloc(12)
      const n=samples.length
      samples.push({speed:s.cars[0].speed,yaw:s.poses.readInt32LE(20)/10,
        rpm:s.poses[60],skid:s.poses[28]&2,impact:s.poses[28]&16})
      // The fastest vehicle reaches Tokyo's barrier at tick 42.
      if(n===(flat?44:40)){stop();resolve(samples);return}
      const mask=n<20?4:!steer?8:n<26?6:n<32?4:n<38?8:4
      return ()=>Buffer.alloc(12,mask)
    },{flat}),reject,0)
  })
}

for(let model=0;model<11;model++)test('Alpine and Tokyo share throttle, brake and steering response, model '+model,
  {skip:!available,timeout:30000},async()=>{
    const turn=(samples,n)=>(samples[n].yaw-samples[20].yaw+540)%360-180
    for(const steer of [0,5,10].includes(model)?[true,false]:[true]){
      const base=await run(6,model,steer),pass=await run(7,model,steer)
      for(let n=0;n<base.length;n++){
        assert.equal(base[n].impact|pass[n].impact,0)
        // The incline affects the switch from braking to reverse at rest.
        // Check the precise stop and reverse timing on level ground below.
        const stopping=!steer&&n>20&&base[n].speed===0
        assert.ok(stopping?pass[n].speed<=3:Math.abs(base[n].speed-pass[n].speed)<=1,
          'tick '+n+' speed '+base[n].speed+' vs '+pass[n].speed)
        if(steer){
          assert.ok(Math.abs(base[n].rpm-pass[n].rpm)<=2,'engine response at '+n)
          assert.equal(base[n].skid,pass[n].skid,'tyre slip at '+n)
          assert.ok(Math.abs(turn(base,n)-turn(pass,n))<.11,'yaw at '+n)
        }
      }
      if(steer){
        assert.ok(turn(pass,32)>turn(pass,26)&&turn(pass,26)>0)
      }else assert.ok(pass[28].speed<pass[20].speed)
    }
  })

test('Level asphalt braking, standstill and reverse use the same timing as Tokyo',
  {skip:!available,timeout:30000},async()=>{
    const base=await run(6,10,false,true),pass=await run(7,10,false,true)
    for(let n=37;n<=44;n++){
      assert.equal(pass[n].speed,base[n].speed,'speed at '+n)
      assert.equal(pass[n].rpm,base[n].rpm,'rpm at '+n)
      assert.equal(pass[n].skid,base[n].skid,'slip at '+n)
    }
    assert.equal(pass[38].speed,0)
    assert.ok(pass[44].speed>0)
  })
