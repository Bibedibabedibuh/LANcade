import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from '../app/public/triggerfriends/three.module.min.js'
import {recordContact,response} from '../app/public/vectorfall/contact.js'
import {debrisOffset,nacelleOffset} from '../app/public/vectorfall/inertia.js'

function victim(hazard='traffic',v=560,side=0){
  const p={id:'lost',slot:1,x:0,to:side,sweep:.5,n:3,exit:10.4,metres:101}
  recordContact(p,{hazard,k:0,closed:[0],tick:11,i:2,j:1,v},0,0,11,0,false,false)
  return Object.freeze(p)
}

test('Both eye and hull enter the impact at actual approach speed, then coast monotonically',()=>{
  const pose=response()
  for(const name of ['traffic','drone','convoy','block','cargo','laser']){
    let distance=0
    for(const kph of [180,360,560,720]){
      const p=victim(name),before=JSON.stringify(p)
      const epsilon=.00001
      assert.equal(pose(p,p.exit,true,kph).travel,0)
      const initial=pose(p,p.exit+epsilon,true,kph)
      for(const value of [initial.travel,initial.travel-initial.back]){
        assert.ok(Math.abs(value*60/epsilon-kph/3.6)<.002)
      }
      let last=0,eye=0,velocity=kph/216
      for(let i=1;i<=65;i++){
        const f=pose(p,p.exit+i,true,kph)
        const cam=f.travel-f.back
        assert.ok(f.travel>last&&cam>eye)
        assert.ok(cam-eye<=velocity+.00001)
        assert.ok(f.back> -3&&f.back<8)
        velocity=cam-eye
        last=f.travel;eye=cam
      }
      assert.ok(last>distance)
      distance=last
      assert.equal(JSON.stringify(p),before)
    }
  }
})
test('Sides mirror, speed overrides the nominal speed, seeks and frame rates agree',()=>{
  const p=victim('traffic',560,1),opposite=victim('traffic',560,-1)
  const render=response()
  for(let i=1;i<65;i++)render(p,p.exit+i,true)
  const a=render(p,p.exit+13,true)
  const b=response()(opposite,p.exit+13,true)
  assert.ok(a.drift>0&&a.eyeSide>0)
  assert.equal(a.drift,-b.drift)
  assert.equal(a.eyeSide,-b.eyeSide)
  assert.equal(a.travel,b.travel)
  assert.equal(a.travel,response()(p,p.exit+13,true).travel)
  assert.ok(response()(p,p.exit+13,true,240).travel<a.travel)
  const reduced=render(p,p.exit+13,false)
  assert.equal(reduced.travel,0)
  assert.equal(reduced.back,0)
  assert.equal(reduced.drift,0)
  const survivor={...p,exit:null,contact:{...p.contact,level:'shield'}}
  assert.equal(render(survivor,16,true).travel,0)
  assert.equal(render(victim('collapse'),16,true).travel,0)
})
test('The detached nacelles outpace panels, bounce on the deck and continue sliding forward',()=>{
  const pose=response(),p=victim(),pod=new Vector3(),wing=new Vector3()
  let previousPod=0,previousWing=0,low=false,bounce=false
  for(let i=4;i<=58;i+=.25){
    const f=pose(p,p.exit+i,true)
    nacelleOffset(pod,f,1)
    debrisOffset(wing,f,5.7,3.34,.099,.23)
    assert.ok(pod.z<=wing.z)
    assert.ok(pod.y+f.lift>=.349&&wing.y+f.lift>=.229)
    if(pod.y+f.lift<.36)low=true
    if(low&&pod.y+f.lift>.41)bounce=true
    assert.ok(f.travel-pod.z>previousPod&&f.travel-wing.z>previousWing)
    previousPod=f.travel-pod.z;previousWing=f.travel-wing.z
  }
  assert.ok(bounce)
})
