import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/castle/index.mjs'
import {Battle,advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults,buildings,mana,recovery} from '../app/public/castle/rules.js'
import {flightPosition,skillMissiles} from '../app/public/castle/projectiles.js'

function setup(k=4,waves=defaults.waves){
 const b=new Battle({...defaults,waves,wait:60},[{id:'host',k,slot:0,team:1}])
 const t=b.teams[0],h=t.heroes[0]
 Object.assign(h,{x:800,y:800,guard:0,hold:true})
 const mob=(dx,options={})=>Object.assign(b.spawn(t,0),{x:h.x+dx,y:h.y,hp:500,max:500,stun:20,
  k:0,role:'grunt',trait:'',resist:'',hidden:false,...options})
 const tower=k=>({owner:h.id,id:++t.serial,k,x:h.x,y:h.y,level:1,shot:0})
 const state=()=>JSON.parse(JSON.stringify(b.snapshot(t))).team
 return {b,t,h,mob,tower,state}
}

test('Pfeil fliegt synchron zur Serverzeit. Erst der Treffer zählt für Tod, Gold und Erfahrung',()=>{
 const {b,t,h,mob,state}=setup()
 h.range+=34 // Mondbogen
 const m=mob(200,{hp:10}),gold=h.gold
 b.step()
 const first=state().missiles[0]
 assert.deepEqual([first.projectile,first.windup,first.steps,first.age],['arrow',1,3,0])
 assert.ok(!('target' in first)&&!('apply' in first))
 assert.equal(flightPosition(first,.99),null)
 for(let tick=1;tick<=3;tick++){
  assert.deepEqual([m.hp,h.record.damage,h.gold,h.xp,t.kills],[10,0,gold,0,0])
  t.fx=[]
  b.step()
  const shot=state().missiles[0]
  assert.equal(shot.age,tick)
  assert.deepEqual(state().numbers,[])
  assert.equal(flightPosition(shot,1).u,tick/3)
  assert.equal(t.fx.length,0)
 }
 assert.equal(m.hp,10)
 b.step()
 assert.deepEqual([m.hp,h.record.damage,h.record.kills,t.kills,state().missiles.length],[0,10,1,1,0])
 assert.deepEqual(state().numbers,[[m.id,10,0,Math.round(m.x),Math.round(m.y)]])
 assert.ok(h.gold>gold&&h.xp>0)
 assert.deepEqual(t.fx.map(f=>f.type),['impact','blood'])
})

test('Pfeile starten beim Helden und treffen auch kleine und fliegende Ziele auf Körperhöhe',()=>{
 for(const [options,height] of [[{},9],[{elite:true},11],[{role:'air',k:4},21],[{boss:true,role:'air',k:4},31]]){
  const {b,t,h,mob,state}=setup()
  const m=mob(160,options)
  b.hero(t,h)
  const f=state().missiles[0]
  assert.equal(flightPosition({...f,age:f.windup},0).y,h.y-10)
  assert.equal(flightPosition({...f,age:f.windup+f.steps},0).y,m.y-height)
 }
})

test('Direktschüsse behalten Ziel und Stärke. Lebensentzug erfolgt beim Treffer',()=>{
 const {b,t,h,mob,state}=setup()
 const m=mob(110)
 h.hp-=40;h.bag[2]=15
 b.hero(t,h)
 const hp=h.hp,damage=h.damage
 h.damage=1000
 m.x+=60
 const other=mob(110)
 assert.equal(state().missiles[0].to.x,m.x)
 advanceMissiles(t);advanceMissiles(t)
 assert.deepEqual([m.hp,h.hp,other.hp],[500,hp,500])
 advanceMissiles(t)
 assert.deepEqual([m.hp,h.hp,other.hp],[500-damage,hp+damage*.15,500])
 assert.equal(t.fx.at(-1).x,m.x)
})

test('Verlorene Ziele und wiederbelebte Helden erhalten keinen verspäteten Treffer',()=>{
 const {b,t,h,mob}=setup()
 const m=mob(90)
 b.hero(t,h)
 m.hp=0;m.escaped=true
 const archer=mob(90,{role:'archer',stun:0})
 b.monster(t,archer)
 b.strike(t,archer,h,h.max)
 h.bag[0]=7
 b.command(h.id,{type:'item',i:0})
 h.guard=0
 advanceMissiles(t);advanceMissiles(t)
 assert.deepEqual([h.dead,h.hp,h.record.kills,archer.hp,t.missiles.length],[0,h.max,0,500,0])
})

test('Kanonenkugeln treffen den Bodenpunkt und prüfen dort die aktuelle Gruppe',()=>{
 const {b,t,mob,tower,state}=setup()
 const cannon=tower(1),a=mob(215),entering=mob(340),air=mob(230,{k:4,role:'air'})
 b.structure(t,cannon)
 assert.equal(state().missiles[0].steps,4)
 a.x-=100;entering.x-=110;cannon.level=4
 for(let i=0;i<3;i++)advanceMissiles(t)
 assert.equal(entering.hp,500)
 advanceMissiles(t)
 assert.deepEqual([a.hp,air.hp,entering.hp],[500,500,500-buildings[1][4]*.72])
 assert.equal(t.fx.at(-1).x,cannon.x+215)
})

test('Eis, Gift und Kettenblitze wirken erst bei ihrer jeweiligen Ankunft',()=>{
 for(const k of [2,3,4]){
  const {b,t,mob,tower}=setup()
  const a=mob(145),other=mob(235)
  b.structure(t,tower(k))
  advanceMissiles(t)
  assert.deepEqual([a.hp,a.slow,a.poison,other.hp],[500,0,0,500])
  advanceMissiles(t)
  assert.deepEqual([a.hp,a.slow,a.poison,other.hp],[500-buildings[k][4],k===2?2:0,k===4?4:0,500])
  if(k===3){
   assert.equal(t.missiles[0].view.age,0)
   advanceMissiles(t)
   assert.ok(other.hp<500)
  }
 }
})

test('Gezielte Geschosszauber bezahlen sofort und treffen erst nach dem Flug',()=>{
 for(const [key,skills] of Object.entries(skillMissiles))for(const [i,name] of skills.entries()){
  if(!name)continue
  const {b,t,h,mob,state}=setup(Number(key))
  const a=mob(210),mp=h.mp
  h.shot=10;h.skills[i]=1
  assert.equal(b.command(h.id,{type:'cast',i,x:a.x,y:a.y}),undefined)
  assert.deepEqual([h.mp,h.cd[i],a.hp],[mp-mana[i],recovery(h,i),500])
  b.step()
  const shot=state().missiles[0]
  assert.deepEqual([shot.projectile,shot.age],[name,0])
  for(let n=0;n<shot.steps+shot.windup;n++){
   assert.equal(a.hp,500)
   b.step()
  }
  assert.ok(a.hp<500)
  assert.equal(t.fx.filter(f=>f.type==='impact').length,1)
 }
})

test('Berserker und Axtwerfer werfen Äxte, Schaden erst bei Ankunft',()=>{
 for(const wave of [7,17]){
  const {b,t,h}=setup()
  b.wave=wave
  const archer=Object.assign(b.spawn(t,1),{x:h.x+80,y:h.y,shot:0})
  h.guard=0
  const hp=h.hp
  b.monster(t,archer)
  assert.equal(t.missiles[0]?.view.projectile,'axe')
  assert.equal(h.hp,hp)
  for(let i=0;i<10;i++)advanceMissiles(t)
  assert.ok(h.hp<hp)
 }
})
test('Der letzte gegnerische Schuss erreicht die Burg vor dem Wellenende, auch nach Tod des Schützen',()=>{
 const {b,t,h,mob}=setup(4,30)
 b.pause=0;b.wave=b.c.waves
 const archer=mob(500,{role:'archer',stun:0,atGate:true})
 const hp=t.hp
 b.monster(t,archer)
 assert.equal(t.hp,hp)
 assert.equal(t.missiles[0].view.projectile,'arrow')
 archer.hp=0
 h.shot=5
 for(let i=0;i<100&&t.missiles.length;i++){
  assert.equal(b.winners,null)
  assert.equal(t.hp,hp)
  b.step()
 }
 assert.equal(t.hp,hp-Math.ceil(archer.dmg*1.6))
 assert.deepEqual(b.snapshot(t).team.numbers,[[null,hp-t.hp,0]])
 assert.deepEqual(b.winners,[1])
})

test('Wiedereinstieg und Zuschauer sehen dieselbe Flugphase ohne erneuten Abschuss',ctx=>{
 ctx.mock.timers.enable({apis:['setInterval']})
 const host={id:'host',name:'Waldläufer'},room=createGame({host,onChange(){}})
 const socket=()=>Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
  send(data){const m=JSON.parse(data);if(m.type==='state')this.state=m}})
 try{
  const a=socket(),back=socket(),viewer=socket()
  room.connect(a,host)
  a.emit('message',JSON.stringify({type:'set',key:'mode',value:0}))
  a.emit('message',JSON.stringify({type:'choose',id:host.id,k:4}))
  a.emit('message',JSON.stringify({type:'start'}))
  for(let i=0;i<1000&&!a.state?.team.missiles.length;i++)ctx.mock.timers.tick(100)
  const shot=a.state.team.missiles[0]
  assert.equal(shot.projectile,'arrow')
  ctx.mock.timers.tick(100)
  room.watch(viewer)
  room.connect(back,host)
  for(const client of [viewer,back]){
   assert.deepEqual(client.state.team.missiles,a.state.team.missiles)
   assert.deepEqual(client.state.team.fx,[])
  }
  ctx.mock.timers.tick(100*(shot.windup+shot.steps-1))
  assert.ok(back.state.team.fx.some(f=>f.type==='impact'&&f.projectile==='arrow'))
 }finally{room.close()}
})
