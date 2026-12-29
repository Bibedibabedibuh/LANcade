import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRider,step} from '../app/public/motocross/physics.js'
import {boostStarted,nitroHint,turnBadge,interpolateRider,landingZoneText,tunnelSpeed} from '../app/public/motocross/feedback.js'

test('Bremswarnung nur vor der Tunnelkante, am Boden und über 83 km/h',()=>{
  const rider={...createRider({}),x:360,vx:29}
  const warn=change=>tunnelSpeed({...rider,...change}).brake
  for(const x of [359.99,395,400,485])assert.equal(warn({x}),false)
  for(const x of [360,385,394.99])assert.equal(warn({x}),true)
  for(const v of [80,82.8,83])assert.equal(warn({vx:v/3.6}),false)
  assert.equal(warn({vx:83.01/3.6}),true)
  assert.equal(warn({vx:22,vy:9}),true)
  for(const change of [{grounded:false},{crash:.1},{dnf:true},{out:1},{finish:42}])
    assert.equal(warn(change),false)
})

test('Tunnelanfahrt mit Nitro lässt Zeit zum Bremsen, auch zwischen zwei Zustandsbildern',()=>{
  // Sample the 60 Hz simulation every 40 ms with different snapshot offsets.
  // A scripted reaction after 250 ms is a test case, not a human measurement.
  for(const offset of [0,8,16,24,32])for(const reaction of [250,Infinity]){
    const p=createRider({id:'m'})
    let sample=offset,first,brakeAt
    for(let k=1;k<1500&&p.x<420&&!p.crash;k++){
      const now=(k-1)*1000/60
      if(now>=sample){
        sample+=40
        if(first==null&&tunnelSpeed(p).brake)first=now
      }
      const brake=first!=null&&now-first>=reaction&&p.x<395
      if(brake)brakeAt??=p.x
      step(p,{gas:true,back:k>=150&&k<190,nitro:p.x>=380&&p.x<381,brake})
    }
    assert.ok(first!=null)
    if(reaction===Infinity)assert.equal(p.crashCause,'ceiling')
    else{
      assert.ok(brakeAt<391)
      assert.ok(!p.crash&&p.x>=420)
    }
  }
})

test('vor sichtbarem Radkontakt bleiben Staub und bestätigtes Drehsymbol aus',()=>{
  const air={...createRider({id:'m'}),grounded:false,x:173.98,y:-3.68,rotations:[1],angle:Math.PI*2}
  const landed={...air,x:174.82,y:-4.54,grounded:true,angle:-.04,feedback:'trick',tricks:150,landedAt:9.15}
  for(const fraction of [0,.5,.99,1]){
    const pose=interpolateRider(air,landed,fraction)
    assert.equal(pose.grounded,fraction===1)
    assert.equal(turnBadge(pose,9.15).landed,fraction===1)
    assert.equal(pose.tricks,150)
  }
  assert.ok(landed.grounded)
  const reset={...landed,x:90,feedback:'respawn'}
  assert.equal(interpolateRider(air,reset,.5),reset)
})

test('Zielzone verspricht bei vollem Tank keine weiteren 20 Einheiten',()=>{
  assert.equal(landingZoneText({precision:'hit',nitro:100},false),'Zielzone! Tank voll')
  assert.equal(landingZoneText({precision:'hit',nitro:100},true),'On target! Tank full')
  assert.equal(landingZoneText({precision:'hit',nitro:98},false),'Zielzone! +20 Nitro')
  assert.equal(landingZoneText({precision:'gravel'},false),'Kies!')
})

test('Nitrohinweis folgt dem letzten Tankstand, der Bremse und der Sprache',()=>{
  const p=createRider({id:'m'})
  assert.equal(nitroHint(p,false,false),'30 fehlen')
  assert.equal(nitroHint(p,false,true),'30 more needed')
  p.nitro=29.9
  assert.equal(nitroHint(p,false,false),'1 fehlt')
  p.nitro=30
  assert.equal(nitroHint(p,true,false),'Bremse lösen')
  assert.equal(nitroHint(p,true,true),'Release brake')
  assert.equal(nitroHint(p,false,false),'')
  assert.equal(p.nitro,30)
  step(p,{nitro:true})
  assert.equal(p.nitro,0)
  assert.equal(nitroHint(p,false,false),'')
  assert.equal(nitroHint({...p,boost:0,crash:.2},true,true),'')
})

test('Schubsignal nur bei bestätigtem Start, auch ohne Null zwischen zwei Schüben',()=>{
  const p=createRider({id:'m'}),idle={...p}
  step(p,{nitro:true})
  assert.equal(boostStarted(p,idle),false)
  p.nitro=60
  let cues=0
  for(let i=0;i<180;i+=3){
    const previous={...p}
    for(let n=0;n<3;n++)step(p,{nitro:true})
    if(boostStarted(p,previous))cues++
    assert.equal(boostStarted(p,p),false)
    assert.equal(boostStarted(p,undefined),false)
    assert.equal(boostStarted(p,{...idle,id:'other'}),false)
  }
  assert.equal(cues,2)
  assert.equal(p.nitro,0)
})

test('Drehanzeige zählt ganze Drehungen beider Richtungen und bestätigt erst beim Landen',()=>{
  const p=createRider({id:'m'})
  const badge=()=>turnBadge(p,p.elapsed)
  assert.equal(badge(),undefined)
  for(let i=0;i<600&&(p.checkpoint===0||p.grounded);i++)step(p,{gas:true})
  assert.ok(p.checkpoint>0&&!p.grounded)
  let reversed=false,shown=false
  for(let i=0;i<180&&!p.grounded;i++){
    if(p.angle>=2*Math.PI)reversed=true
    step(p,{gas:true,back:!reversed,forward:reversed&&p.angle>.5})
    if(!p.grounded){
      assert.equal(p.tricks,0)
      if(!p.rotations.length)assert.equal(badge(),undefined)
      else if(p.rotations.length===1){
        shown=true
        assert.deepEqual(badge(),{count:1,back:true,landed:false})
      }
    }
  }
  assert.ok(shown&&p.grounded)
  assert.deepEqual(badge(),{count:2,back:false,landed:true})
  assert.equal(p.tricks,350)
  assert.equal(turnBadge(p,p.elapsed+.46),undefined)
  assert.equal(turnBadge({...p,crash:.8},p.elapsed),undefined)
  assert.equal(turnBadge({...p,out:300},p.elapsed),undefined)
})
