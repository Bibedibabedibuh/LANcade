import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Motion,actorFrame} from '../app/public/castle/motion.js'
import {windupTicks,windupPose,walkingPose} from '../app/public/castle/melee.js'
import {deathPhase} from '../app/public/castle/gore.js'
import {masks} from '../app/public/castle/art/team-masks.js'
import {packs} from '../app/public/castle/art/packs.js'
import {regalia,regaliaFor,allies,retainers} from '../app/public/castle/regalia.js'
import {sizing} from '../app/public/castle/art/sizing.js'
import {designs} from '../tools/castle-company/regalia.cjs'

test('Jede Bossrolle, Greif, Seelenrufer und Belagerungsballiste hat eine eigene Identität',()=>{
 const chosen=[
  ...Array.from({length:9},(_,crown)=>regaliaFor({boss:true,crown})),
  ...[22,26,27,28,29,30,31].map(skin=>regaliaFor({boss:true,crown:2,skin})),
  ...Array.from({length:6},(_,titan)=>regaliaFor({boss:true,skin:27,titan})),
  regaliaFor({boss:true,skin:5,crown:2},true),
  ...[0,1,2].map(raid=>regaliaFor({boss:true,raid})),
  ...[0,1,2].map(champion=>regaliaFor({champion})),
  regaliaFor({flock:true}),regaliaFor({role:'raiser'}),regaliaFor({boss:true,deathSkin:32}),
  ...[{k:7,archer:true},{k:7,defender:true},{k:0,royal:true},{k:0,bastion:1},{k:0}].map(a=>regaliaFor({...a,owner:'test'}))
 ]
 assert.equal(new Set(chosen).size,37)
 assert.deepEqual(chosen,regalia)
 assert.deepEqual([...chosen].sort(),Object.keys(designs).sort())
 assert.equal(regaliaFor({skin:27}),undefined)
 const m=new Motion()
 m.update({mobs:[{id:7,skin:24,boss:true,crown:0,x:0,y:0}],heroes:[],pets:[],buildings:[],fx:[]},new Map(),0)
 assert.equal(m.tracks.get(7).lord,'bone')
 assert.equal(m.tracks.get(7).row,21)
})

test('Drei westliche Ansichten sind eigenständig und beide Auflösungen haben vollständige Masken',()=>{
 const ids=Object.keys(sizing)
 assert.equal(ids.length,86)
 for(const id of ids){
  for(const [folder,cols,n] of [['west',3,160],['west-small',3,40],...(regalia.includes(id)?[['lords',5,160],['small',5,40]]:[])]){
   const bytes=readFileSync(new URL('../app/public/castle/art/'+folder+'/'+id+'.png',import.meta.url))
   assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[cols*n,12*n])
   if(allies.includes(id)||retainers.includes(id)||[0,1,2,3,4,5,7,28,29,30,32,33,34].includes(+id))
    assert.equal(Object.keys(masks[folder+'/'+id]).length,12*cols)
  }
 }
})

test('Alle Wellenmodelle haben dasselbe Posenraster wie Helden in beiden Auflösungen',()=>{
 for(const [name,n,w,h,kind] of packs){
  if(kind!=='Welle')continue
  assert.deepEqual([n,w,h],[60,80,80])
  for(const [dir,cell] of [['packs',160],['small',40]]){
   const bytes=readFileSync(new URL('../app/public/castle/art/'+dir+'/'+name+'.png',import.meta.url))
   assert.equal(bytes.readUInt32BE(16),cell*5)
   assert.equal(bytes.readUInt32BE(20),cell*12)
  }
 }
})

test('Spielerfarben in allen Richtungen, auch für Aufstiege und beschworene Skelette',()=>{
 for(const i of [0,1,2,3,4,5,7,28,29,30,32,33,34]){
  for(let f=0;f<12;f++)for(let d=0;d<5;d++){
   const key=(i%8*200+d*40)+','+(Math.floor(i/8)*480+f*40)
   assert.ok(masks.actors[key]&&masks['company/'+i][d*160+','+f*160],i+' / '+d+' / '+f)
  }
 }
})

test('Laufen, Ausholen und Fallen sind getrennt und behalten die Trefferzeiten',()=>{
 for(let row=0;row<32;row++){
  const normal=row===8?1:[7,9,10,14,16,17,22,23,25,27].includes(row)?2:3
  assert.equal(windupTicks(row,false),normal)
  assert.equal(windupTicks(row,true),Math.max(1,normal-1))
  assert.deepEqual([0,1,2,3,4].map(t=>walkingPose(row,t)),[1,2,3,4,1])
  for(let i=0;i<normal;i++)for(const t of [0,.5,1])assert.ok([5,6,7].includes(windupPose(i,normal,t)))
  assert.deepEqual([0,450].map(ms=>deathPhase(row,ms).pose),[9,11])
 }
})

test('Alle acht Blickrichtungen wählen die richtige Spalte und Spiegelung',()=>{
 for(const pack of [undefined,'boar','ballista','gnoll'])for(let f=0;f<12;f++)for(let i=0;i<8;i++){
  let flipped=false
  const c={save(){},restore(){},translate(){},scale(x){flipped=x===-1},
   drawImage(img,x,y,w,h){
    assert.deepEqual([x,y,w,h],[40*Math.min(i,8-i),40*f,40,40])
   }}
  actorFrame(c,null,0,f,(i-2)*Math.PI/4,0,0,20,null,0,pack)
  assert.equal(flipped,i>4)
 }
})

test('Die Balliste löst die Sehne beim Geschossstart und verwendet keine Todespose',()=>{
 const unit={id:1,skin:32,x:100,y:100},motion=new Motion()
 motion.update({heroes:[],pets:[],buildings:[],mobs:[unit],fx:[
  {type:'shot',actor:1,projectile:'siegeBolt',windup:1,x:100,y:100,to:{x:140,y:100}}
 ]},new Map(),0)
 const poses=[],c={save(){},restore(){},translate(){},scale(){},drawImage(img,x,y){poses.push(y/40)}}
 for(const ms of [0,50,99,100,175,280])motion.unit(c,null,unit,1,100,100,24,0,ms)
 assert.deepEqual(poses,[5,6,6,7,8,0])
})
