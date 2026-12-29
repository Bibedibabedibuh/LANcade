import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defenseHint,defenseKeyName} from '../app/public/kart95/action-feedback.js'
import {threats} from '../app/public/kart95/race-feedback.js'
import {allItems,FIRE,BACK} from '../app/public/kart95/track.js'

const settings={preset:'custom',enabled:allItems}
const kart={x:0,y:0,s:60,n:1,dir:0,v:0,held:0,item:15}
const red={kind:6,x:-10,y:0,dir:0,s:50,life:80,target:1}
const blue={kind:12,x:0,y:0,life:21,lock:1}

for(const mirror of [false,true])test('Camera-relative warning at every heading, Mirror '+mirror,()=>{
  const flip=mirror?-1:1
  for(let i=0;i<16;i++){
    const dir=flip*i*Math.PI/8,p={...kart,dir}
    const o={...red,dir,x:-10*Math.cos(dir),y:-10*Math.sin(dir)}
    for(const delta of [-.35,0,.35]){
      const [a,b]=threats([blue,o],p,{mirror},dir+flip*delta)
      assert.equal(a.side,delta?Math.sign(delta)*flip:0)
      assert.equal(a.above,false)
      assert.ok(Math.abs(a.eta-8.2/2.35)<1e-6)
      assert.equal(a.horn,true)
      assert.equal(b.side,0)
      assert.equal(b.above,true)
    }
    const [front]=threats([{...o,x:-o.x,y:-o.y,dir:dir+Math.PI}],p,{arena:true,mirror})
    assert.equal(front.above,true)
  }
})

test('Horn range, overlapping warnings and pending physical presses',()=>{
  const far={...red,x:-12.01},near={...red,x:-12}
  const [outside,inside,locked]=[far,near,blue].map(o=>threats([o],kart,{})[0])
  assert.equal(defenseHint(kart,outside,settings),'WARTEN')
  assert.equal(defenseHint(kart,inside,settings),'HUPE!')
  const pair=[outside,locked]
  assert.deepEqual(pair.map(a=>defenseHint(kart,a,settings,0,pair)),['PANZER','HUPE!'])
  assert.equal(defenseHint({...kart,held:BACK},locked,settings,FIRE),'STACHI')
  assert.equal(defenseHint({...kart,held:BACK},locked,settings,BACK),'LOSLASSEN')
  assert.equal(defenseHint({...kart,spin:3},outside,settings),'PANZER')
  assert.equal(defenseHint({...kart,item:2},locked,settings),'STACHI')
  assert.equal(defenseHint({...kart,item:2},outside,settings),'HALTEN')
  assert.equal(defenseHint({...kart,item:2,trailing:BACK},inside,settings),'SCHUTZ')
})

test('Keycaps preserve modifiers, custom letters and gamepad axes within five glyphs',()=>{
  for(const name of ['Leertaste','Strg L','Strg R','Shift L','Shift R','Bild ↑','Bild ↓','Zurück',
    'Kreuz ←','Kreuz →','LS ↑','RS ↓','Num 1','Num −','Taste 24','Enter','B','ä','z']){
    assert.ok(defenseKeyName(name).length<=5,name)
  }
  assert.equal(defenseKeyName('ä'),'Ä')
  assert.equal(defenseKeyName('Kreuz →'),'D →')
  assert.notEqual(defenseKeyName('Shift L'),defenseKeyName('Shift R'))
  assert.notEqual(defenseKeyName('Strg L'),defenseKeyName('Strg R'))
})
