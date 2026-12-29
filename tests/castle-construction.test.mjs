import {FieldBattle} from './castle-fixture.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,distance,mapFor,upgrade,mineIncome} from '../app/public/castle/rules.js'
import {construction} from '../app/public/castle/samples.js'
import {constructionCue} from '../app/public/castle/construction.js'
import {context,pick,boxHitsHero} from '../app/public/castle/selection.js'
import {weatherTypes} from '../app/public/castle/weather.js'

function team(){
 const b=new FieldBattle({...defaults,mode:0,wait:90},['a','b'].map((id,slot)=>({id,slot,k:0,team:1})))
 const t=b.teams[0]
 return {b,t,h:t.heroes[0]}
}
const build=(x,i=0)=>({type:'build',i,x,y:740})

test('Auswahlrechteck trifft auch einen Teil der sichtbaren Heldenfigur in allen Zugrichtungen',()=>{
 const hero={id:'a',x:400,y:400},poses=new Map([['a',{x:120,y:140}]])
 for(const [x,x2] of [[126,220],[220,126]])for(const [y,y2] of [[90,135],[135,90]]){
  assert.ok(boxHitsHero(hero,poses,{origin:{x,y},end:{x:x2,y:y2}}))
 }
 assert.equal(boxHitsHero(hero,poses,{origin:{x:350,y:330},end:{x:450,y:415}}),false)
 assert.equal(boxHitsHero(hero,poses,{origin:{x:150,y:150},end:{x:200,y:210}}),false)
})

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

test('Begleiter folgen etwas schneller als der Held auf den längeren Routen',()=>{
 for(const path of mapFor(defaults.layout).paths){
  assert.equal(Math.round(path.slice(1).reduce((sum,p,i)=>sum+distance(path[i],p),0)),4785)
 }
 const {b,t,h}=team(),mob=b.spawn(t,0)
 const p={owner:h.id,x:h.x-150,y:h.y,life:5,shot:0}
 t.pets.push(p)
 const first={...p},hero={...h},enemy={...mob}
 b.command(h.id,{type:'move',x:200,y:740})
 b.step()
 assert.ok(Math.abs(distance(h,hero)-14.16)<.001)
 assert.ok(Math.abs(distance(p,first)-16.8)<.001)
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
 // The river separates this site from the castle. The hero must use the bridge.
 let crossed=false
 for(let i=0;i<90&&!t.buildings.length;i++){
  b.step()
  if(h.y<335&&h.x<430)crossed=true
 }
 assert.ok(crossed)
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
  t.castle=2;t.stone=53
  b.command('a',build(850))
  assert.equal(b.command('a',build(800,15)),undefined)
  for(let i=0;i<10;i++)b.step()
  assert.equal(t.buildings.length,1)
  assert.equal(b.command('b',build(1120,15)),'Im Team bereits vorhanden')
  if(type==='death'){h.guard=0;b.strike(t,{},h,9999)}
  else if(type==='recall'){h.bag[0]=6;b.command('a',{type:'item',i:0})}
  else b.command('a',{type,i:b.spawn(t,0).id,x:1000,y:600})
  assert.equal(h.buildQueue.length,0)
  assert.equal(h.gold,460)
  assert.equal(h.constructing,null)
  assert.equal(t.stone,53)
  assert.equal(b.command('b',build(800,15)),undefined)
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
  assert.equal(cue.site.time,time)
  assert.equal(construction[cue.kind],{start:'constrct',wood:'peonatak',nail:'thunk',done:'pswrkdon'}[kind])
 }
})

test('Nur eine Mine pro Held, auch während Anreise, Bau und Upgrade',()=>{
 const {b,t,h}=team()
 t.castle=2
 Object.assign(h,{x:736,y:778,gold:6000})
 assert.match(b.command('a',build(270,7)),/Burghof/)
 assert.equal(b.command('a',build(736,7)),undefined)
 assert.match(b.command('a',{...build(840,7),append:true}),/eine Goldmine/)
 assert.equal(h.gold,5850)
 b.step()
 assert.equal(t.buildings.length,1)
 assert.match(b.command('a',build(840,7)),/eine Goldmine/)
 assert.equal(b.command('b',build(1248,7)),undefined)
 for(let i=0;i<32;i++)b.step()
 const mine=t.buildings[0],cmd={type:'upgrade',b:mine.id}
 assert.equal(mine.owner,'a')
 assert.equal(mine.time,0)
 const before=h.gold
 for(let level=1;level<5;level++){
  if(level===4){assert.match(b.command('a',cmd),/Runenkunde/);t.tech[1]=true}
  const price=upgrade(mine,t),gold=h.gold
  assert.ok(price>0)
  assert.equal(b.command('a',cmd),undefined)
  assert.equal(h.gold,gold-price)
  assert.match(b.command('a',build(480,7)),/eine Goldmine/)
  for(let i=0;i<[0,400,600,900,1200][level];i++)b.structure(t,mine)
  assert.equal(mine.level,level+1)
  if(level<3){
   assert.match(b.command('a',cmd),/Schloss/)
   t.castle++
  }
 }
 assert.equal(h.gold,before-5243)
 assert.match(b.command('a',cmd),/Voll/)
 b.command('a',{type:'sell',b:mine.id})
 assert.equal(b.command('a',build(736,7)),undefined)
})
test('Persönliche Förderung zahlt jede Sekunde, pausiert im Tod und behält Bruchteile',()=>{
 const {b,t,h}=team(),mine={level:1,owner:h.id,k:7}
 const pay=()=>{for(let i=0;i<10;i++){b.tick++;b.structure(t,mine)}}
 for(let level=1;level<=5;level++){
  mine.level=level
  const gold=h.gold
  pay();pay()
  assert.equal(h.gold-gold,[0,2,4,7,10,14][level])
 }
 mine.level=2;b.c.gold=75
 assert.equal(mineIncome(mine,b.c),1.5)
 const gold=h.gold
 pay();h.dead=2;pay();h.dead=0;pay();pay();pay()
 assert.equal(h.gold-gold,6)
 assert.equal(t.heroes[1].gold,460)
})

test('Rechtsklick trifft durch den eigenen Helden das tatsächliche Ziel, Linksklick wählt ihn aus',()=>{
 const {b,t,h}=team(),mob=b.spawn(t,0)
 const p={x:304,y:200}
 const poses=new Map([[h.id,p],[mob.id,p]])
 const select=()=>pick(t,b.map,p,poses)
 const command=()=>context(pick(t,b.map,p,poses,null,h.id),true,t,b.map)
 assert.deepEqual(select(),{kind:'heroes',id:h.id})
 assert.equal(command(),'attack')
 mob.hidden=true
 assert.equal(command(),'move')
 poses.set(t.heroes[1].id,{...p,x:p.x+4})
 assert.equal(command(),'follow')
 t.heroes[1].dead=12
 assert.equal(command(),'revive')
 assert.deepEqual(select(),{kind:'heroes',id:h.id})
})
