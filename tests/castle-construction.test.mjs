import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,distance,mapFor} from '../app/public/castle/rules.js'
import {constructionCue,makeSound} from '../app/public/castle/construction.js'
import {context,pick} from '../app/public/castle/selection.js'
import {weatherTypes} from '../app/public/castle/weather.js'

function team(){
 const b=new Battle({...defaults,wait:90},['a','b'].map((id,slot)=>({id,slot,k:0,team:1})))
 const t=b.teams[0]
 return {b,t,h:t.heroes[0]}
}
const build=(x,i=0)=>({type:'build',i,x,y:740})

test('Nur der Frostpass hat Schnee und die Auswahl entscheidet über den Rechtsklick',()=>{
 assert.deepEqual(weatherTypes.flatMap((w,i)=>w==='snow'?[i]:[]),[1])
 const {b,t}=team(),mob=b.spawn(t,0)
 const p={x:304,y:200},poses=new Map([[mob.id,p]])
 const ref=pick(t,b.map,p,poses)
 assert.equal(context(ref,false,t,b.map),'inspect')
 assert.equal(context(ref,true,t,b.map),'attack')
 mob.hidden=true
 assert.equal(pick(t,b.map,p,poses),null)
 assert.equal(context(null,true,t,b.map),'move')
 t.heroes[1].dead=12
 assert.equal(context({kind:'heroes',id:'b'},true,t,b.map),'revive')
 t.buildings.push({id:28,k:15})
 assert.equal(context({kind:'buildings',id:28},true,t,b.map),'service')
})

test('Angehängte Wegpunkte warten auf den Bauabschluss und Stopp leert die Route',()=>{
 const {b,t,h}=team()
 b.command('a',build(850))
 for(let i=0;i<10;i++)b.step()
 assert.ok(h.constructing)
 for(const x of [200,400])b.command('a',{type:'move',append:true,x,y:740})
 assert.equal(h.waypoints.length,2)
 while(h.constructing&&b.tick<50)b.step()
 b.step()
 assert.equal(t.buildings[0].time,0)
 assert.equal(h.goal.x,200)
 assert.equal(h.waypoints.length,1)
 b.command('a',{type:'stop'})
 assert.equal(h.waypoints.length,0)
 assert.equal(h.goal,null)
 assert.equal(t.buildings.length,1)
})

test('Längere Routen und reduziertes Tempo gelten auch für Beschworene',()=>{
 const lengths=[3154,1960,1130,3108,5956,8278,3936]
 lengths.forEach((total,layout)=>{
  const path=mapFor(layout).paths[0]
  assert.equal(Math.round(path.slice(1).reduce((sum,p,i)=>sum+distance(path[i],p),0)),total)
 })
 const {b,t,h}=team(),mob=b.spawn(t,0)
 const p={owner:h.id,x:h.x-150,y:h.y,life:5,shot:0}
 t.pets.push(p)
 const first={...p},hero={...h},enemy={...mob}
 b.command(h.id,{type:'move',x:200,y:740})
 b.step()
 assert.ok(Math.abs(distance(h,hero)-14.16)<.001)
 assert.ok(Math.abs(distance(p,first)-14)<.001)
 assert.ok(Math.abs(distance(mob,enemy)-5.76)<.001)
})
test('Der Held läuft auch zu entfernten Bauplätzen und beginnt erst bei Ankunft',()=>{
 const {b,t,h}=team()
 assert.equal(b.command('a',build(300)),undefined)
 assert.equal(b.command('a',build(180)),undefined)
 assert.equal(h.gold,280)
 assert.equal(b.command('b',build(300)),'Bauplatz belegt')
 for(let i=0;i<40;i++)b.step()
 assert.equal(t.buildings.length,0)
 assert.equal(b.snapshot(t).team.heroes[0].buildQueue.length,2)
 for(let i=0;i<10&&!t.buildings.length;i++)b.step()
 assert.deepEqual([h.x,h.y,t.buildings[0].time],[288,778,3])
 assert.equal(h.goal,null)
 assert.equal(b.command('b',build(270)),'Bauplatz belegt')
 for(let i=0;i<30;i++){
  b.step()
  assert.deepEqual([h.x,h.y,t.buildings.length],[288,778,1])
 }
 assert.equal(t.buildings[0].time,0)
 assert.equal(h.goal.x,160)
 for(let i=0;i<10;i++)b.step()
 assert.deepEqual(t.buildings.map(site=>site.x),[288,160])
 assert.equal(h.x,160)
 assert.equal(h.buildQueue.length,0)
 assert.equal(h.gold,280)
 assert.equal(h.record.built,1)
 for(let i=0;i<30;i++)b.step()
 assert.equal(h.record.built,2)
})
test('Abbruch und Tod erstatten nur die offenen Aufträge und geben die Plätze frei',()=>{
 for(const type of ['stop','move','attack','death','recall']){
  const {b,t,h}=team()
  b.command('a',build(850))
  b.command('a',build(300,15))
  for(let i=0;i<10;i++)b.step()
  assert.equal(t.buildings.length,1)
  assert.equal(b.command('b',build(150,15)),'Im Team bereits vorhanden')
  if(type==='death'){h.guard=0;b.strike(t,{},h,9999)}
  else if(type==='recall'){h.bag[0]=6;b.command('a',{type:'item',i:0})}
  else b.command('a',{type,i:b.spawn(t,0).id,x:1000,y:600})
  assert.equal(h.buildQueue.length,0)
  assert.equal(h.gold,460)
  assert.equal(h.constructing,null)
  assert.equal(b.command('b',build(300,15)),undefined)
  assert.equal(t.buildings.length,0)
 }
})
test('Baustellen erzeugen Holz-, Nagel- und Abschlussklänge nur bei Zustandswechseln',()=>{
 const site=(time,owner='a',id=1)=>({time,owner,id})
 assert.equal(constructionCue(null,[site(3)],'a'),undefined)
 assert.equal(constructionCue([],[],'a'),undefined)
 assert.equal(constructionCue([site(0)],[site(0)],'a'),undefined)
 assert.equal(constructionCue([site(3)],[],'a'),undefined)
 for(const [prev,time,kind] of [[[],3,'start'],[[site(0)],2,'start'],[[site(3)],2.9,'nail'],[[site(2.5)],2.4,'wood'],[[site(.1)],0,'done']]){
  const cue=constructionCue(prev,[site(time),site(3,'b',2)],'a')
  assert.equal(cue.kind,kind)
  assert.ok(cue.own)
  const buffer=makeSound({sampleRate:44100,createBuffer:(n,size)=>{
   const data=new Float32Array(size)
   return {getChannelData:()=>data}
  }},kind)
  const data=buffer.getChannelData(0)
  assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
  assert.ok(data.some(v=>Math.abs(v)>.15))
  assert.ok(Math.abs(data.at(-1))<.001)
 }
})
