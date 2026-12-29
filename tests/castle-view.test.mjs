import test from 'node:test'
import assert from 'node:assert/strict'
import {heroLabel,placeHeroLabels} from '../app/public/castle/hero-labels.js'
import {GroundBuffer} from '../app/public/castle/tiles.js'

function cluster(x,y,k){
 const canvas={width:1024,height:576}
 const c={canvas,font:'initial',getTransform:()=>({a:k,e:x,f:y}),measureText:()=>({width:260})}
 const tags=Array.from({length:12},(_,slot)=>heroLabel(c,{slot,level:99},'Langer Spielername','#fff',
  {x:0,y:0,size:26,clearance:20},slot===7))
 assert.equal(c.font,'initial')
 return tags
}

test('Zwölf Helden behalten am Bildrand und im Gedränge getrennte Namenszeilen',()=>{
 for(const [x,y] of [[0,0],[512,288],[1024,576]])for(const k of [.78,1,1.98]){
  const tags=cluster(x,y,k)
  const placed=placeHeroLabels(tags,1024,576)
  assert.equal(placed.length,12)
  assert.equal(placed[0].slot,7)
  const positions=placed.map(t=>[t.slot,t.left,t.top])
  for(const a of placed){
   assert.ok(a.left>=0&&a.left+a.w<=1024&&a.top>=0&&a.top+a.h<=576)
   for(const b of [...placed,...tags.map(t=>t.body)])if(a!==b){
    assert.ok(a.left+a.w<=b.left||b.left+b.w<=a.left||a.top+a.h<=b.top||b.top+b.h<=a.top)
   }
  }
  assert.deepEqual(placeHeroLabels(tags.reverse(),1024,576).map(t=>[t.slot,t.left,t.top]),positions)
 }
})

test('Geländepuffer erneuert sich bei Bewegung, Zoom, Resize und Kartenwechsel',t=>{
 const ctx={canvas:{width:640,height:360},resetTransform(){},save(){},restore(){},drawImage(){},
  getTransform:()=>({a:1,d:1,e:0,f:0})}
 const g={...ctx,canvas:{...ctx.canvas},setTransform(){},clearRect(){}}
 let restored,calls=0
 const doc=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>g,addEventListener:(type,fn)=>{if(type==='contextrestored')restored=fn}})}
 t.after(()=>{if(doc)globalThis.document=doc;else delete globalThis.document})
 const buffer=new GroundBuffer(),layer={draw:()=>calls++}
 const paint=(x=0,source=layer)=>buffer.draw(source,ctx,x,0,640,360)
 paint();paint();paint()
 assert.equal(calls,2)
 restored();paint()
 assert.equal(calls,3)
 paint(1);paint(2);paint(2);paint(2)
 assert.equal(calls,6)
 ctx.getTransform=()=>({a:1.6,d:1.6,e:0,f:0})
 paint(2);paint(2);paint(2)
 assert.equal(calls,8)
 ctx.canvas.width=660
 paint(2);paint(2);paint(2)
 assert.equal(calls,10)
 assert.equal(g.canvas.width,660)
 paint(2,{...layer})
 assert.equal(calls,11)
 buffer.release()
 assert.equal(g.canvas.width,0)
 assert.equal(buffer.buffer,null)
})
test('Zwanzig Begegnungen halten eigene Namen von Bauvorschau und Rangliste fern',()=>{
 const avoid=[{left:690,top:10,w:310,h:330},{left:457,top:295,w:72,h:72}]
 const history=new Map()
 for(let n=0;n<20;n++){
  const tags=cluster(570+n,300,1)
  const placed=placeHeroLabels(n%2?tags.reverse():tags,1024,576,avoid,history)
  assert.equal(placed.length,12)
  assert.equal(placed[0].slot,7)
  for(const a of placed)for(const b of [...placed,...avoid,...tags.map(t=>t.body)])if(a!==b){
   assert.ok(a.left+a.w<=b.left||b.left+b.w<=a.left||a.top+a.h<=b.top||b.top+b.h<=a.top)
  }
  const pos=placed.map(a=>[a.slot,a.left,a.top])
  assert.deepEqual(placeHeroLabels(tags.reverse(),1024,576,avoid,history).map(a=>[a.slot,a.left,a.top]),pos)
 }
 placeHeroLabels([],1024,576,avoid,history)
 assert.equal(history.size,0)
})
