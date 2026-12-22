import {FieldBattle} from './castle-fixture.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/castle/index.mjs'
import {Battle,advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults,unlocked} from '../app/public/castle/rules.js'
import {pick,resolve,portalPosition} from '../app/public/castle/selection.js'
import {orderRoute} from '../app/public/castle/field.js'
import {deathPhase} from '../app/public/castle/gore.js'

function setup(fog=0,count=1){
 const b=new FieldBattle({...defaults,mode:0,wait:90,fog},Array.from({length:count},(_,slot)=>({id:String(slot),slot,k:0,team:1})))
 const t=b.teams[0],h=t.heroes[0]
 const mob=(x,y,options={})=>Object.assign(b.spawn(t,0),{k:0,skin:0,role:'grunt',x,y,hp:500,max:500,stun:90,...options})
 const send=(type,args)=>b.command(h.id,{type,...args})
 const plan=x=>send('build',{x,y:740,i:0,append:true})
 const state=()=>JSON.parse(JSON.stringify(b.snapshot(t))).team
 return {b,t,h,mob,send,plan,state}
}

test('Zwei Türme, Angriff und Rückweg folgen einer gemeinsamen Reihenfolge',()=>{
 const {b,t,h,mob,send,plan,state}=setup()
 const a=mob(512,832,{hp:2})
 plan(850);plan(740)
 send('attack',{i:a.id,append:true})
 send('move',{x:860,y:790,append:true})
 const view=state()
 assert.deepEqual(orderRoute(view.heroes[0],view).map(p=>p.x),[864,736,512,860])
 assert.equal(h.gold,280)
 for(let tick=0;tick<130;tick++){
  b.step()
  if(h.target)assert.deepEqual(t.buildings.map(b=>b.time),[0,0])
  if(h.goal?.x===860)assert.equal(a.hp,0)
 }
 assert.equal(h.record.built,2)
 assert.equal(h.record.kills,1)
 assert.equal(h.record.towerKills,0)
 assert.deepEqual([h.x,h.y,h.orders.length],[860,790,0])
})

test('Reservierungen hinter Laufzielen warten. Ein verlorenes Ziel wird übersprungen und Stopp erstattet offene Bauten',()=>{
 const {b,h,mob,plan,send}=setup()
 const a=mob(512,832)
 send('move',{x:840,y:800})
 send('attack',{i:a.id,append:true})
 plan(740)
 send('move',{x:864,y:830,append:true})
 plan(650)
 assert.equal(h.goal.x,840)
 assert.equal(h.buildQueue.length,2)
 assert.equal(h.gold,280)
 a.hp=0
 for(let i=0;i<60&&!h.constructing;i++)b.step()
 assert.ok(h.constructing)
 assert.equal(h.target,null)
 assert.equal(h.orders[0].goal.x,864)
 const before=h.gold
 send('stop')
 assert.deepEqual([h.gold,h.orders.length,h.buildQueue.length],[before+180,0,0])
})

test('Türme wechseln automatisch zum nächsten erreichbaren Ziel und ignorieren alte Zielbefehle',()=>{
 const {b,t,h,mob,send,state}=setup(0,2)
 const tower={owner:h.id,id:++t.serial,k:0,level:1,x:640,y:600,shot:0}
 t.buildings.push(tower)
 const close=mob(650,600),healer=mob(600,600,{role:'healer'})
 mob(570,600,{hp:1000})
 const shot=()=>{tower.shot=0;b.structure(t,tower);return t.fx.at(-1)?.to?.x}
 send('priority',{i:2,b:tower.id})
 assert.equal(state().buildings[0].priority,undefined)
 assert.equal(shot(),close.x)
 close.hp=0
 assert.equal(shot(),healer.x)
 const air=mob(642,610,{k:4,role:'air'})
 tower.k=1
 assert.equal(shot(),healer.x)
 tower.k=6
 assert.equal(shot(),air.x)
})

test('Heimkehr lässt einen anfliegenden Pfeil am Abreiseort auslaufen',()=>{
 const {b,t,h,mob,state,send}=setup()
 Object.assign(h,{x:540,y:832,guard:0})
 const a=mob(660,832,{role:'archer',stun:0})
 b.monster(t,a);advanceMissiles(t)
 h.x+=15;h.bag[0]=6
 send('item',{i:0})
 assert.ok(h.x>800)
 assert.equal(state().missiles[0].to.x,555)
 for(let i=0;i<5;i++)advanceMissiles(t)
 assert.equal(h.hp,h.max)
 assert.equal(t.fx.at(-1).x,555)
 assert.equal(t.fx.at(-1).type,'impact')
})

test('Teamsicht endet sofort mit Wegzug, Tod oder Verlust des Spähers',()=>{
 const {t,h,mob,state,send}=setup(1,2)
 const a=mob(150,160),scout=t.heroes[1]
 const first=state()
 assert.equal(first.vision.explored,undefined)
 assert.equal(first.mobs.length,0)
 assert.equal(first.horde,1)
 assert.ok(send('attack',{i:a.id}))
 const old={x:scout.x,y:scout.y}
 Object.assign(scout,{x:180,y:170})
 assert.equal(state().mobs[0].id,a.id)
 assert.equal(send('attack',{i:a.id}),undefined)
 scout.dead=10
 assert.equal(state().mobs.length,0)
 Object.assign(scout,old,{dead:0})
 t.fx.push({type:'ring',x:a.x,y:a.y})
 const later=state()
 assert.deepEqual([later.mobs,later.fx],[[],[]])
 t.pets.push({id:++t.serial,owner:h.id,x:180,y:170,life:5})
 assert.equal(state().mobs.length,1)
 t.pets.length=0
 t.buildings.push({id:++t.serial,k:0,level:1,owner:h.id,x:210,y:180,time:1})
 assert.equal(state().mobs.length,0)
 t.buildings[0].time=0
 assert.equal(state().mobs.length,1)
})

test('Aus zeigt alle Gegner einschließlich entfernter Schatten und sperrt das Wachauge',()=>{
 const {t,mob,state,send}=setup()
 mob(80,140)
 const a=mob(150,160,{role:'shade'})
 t.castle=2
 assert.equal(state().vision,undefined)
 assert.equal(state().mobs.length,2)
 assert.equal(send('attack',{i:a.id}),undefined)
 assert.equal(unlocked(t,8),false)
 assert.equal(unlocked(state(),8),false)
})

test('An zeigt Schatten genau innerhalb der Teamsicht und erlaubt das Wachauge',()=>{
 const {t,h,mob,state}=setup(1)
 const a=mob(h.x-170,h.y,{role:'shade'})
 assert.equal(state().mobs[0].id,a.id)
 Object.assign(a,{x:150,y:160})
 assert.equal(state().mobs.length,0)
 t.castle=2
 assert.equal(unlocked(t,8),true)
 assert.equal(unlocked(state(),8),true)
 t.buildings.push({id:++t.serial,k:8,x:530,y:160,level:1,owner:h.id,time:0})
 assert.equal(state().mobs[0].id,a.id)
 a.x--
 assert.equal(state().mobs.length,0)
})

test('Portale lassen sich nur im sichtbaren Bereich auswählen',()=>{
 const {b,h,state}=setup(1)
 const p=portalPosition(b.map,b.map.paths[0][0])
 assert.equal(pick(state(),b.map,p),null)
 const old={x:h.x,y:h.y}
 Object.assign(h,{x:p.x+100,y:p.y})
 const ref=pick(state(),b.map,p)
 assert.equal(ref.kind,'portal')
 Object.assign(h,old)
 assert.equal(resolve(ref,state(),b.map),undefined)
 assert.deepEqual(pick(setup().state(),b.map,p),ref)
})

test('Alle 32 Figuren haben endliche Todesfolgen. Skelette zerfallen ohne Schlag und ohne Fleischphase',()=>{
 for(let row=0;row<32;row++){
  const phases=Array.from({length:150},(_,i)=>deathPhase(row,i*100))
  assert.ok(phases.every(p=>p.pose>=0&&p.pose<12))
  assert.equal(phases.at(-1).opacity,0)
  if(row===7)assert.ok(phases.every(p=>[1,4,7,11].includes(p.pose)&&(p.body===null||p.body>=10)))
  if([16,17,22,23,25].includes(row))assert.deepEqual([...new Set(phases.map(p=>p.pose))],[9,10,11])
 }
})

test('Wiedereinstieg erhält Aufträge und Teamsicht. Nur vor dem Start darf der Host den Nebel ändern',ctx=>{
 ctx.mock.timers.enable({apis:['setInterval']})
 const host={id:'a',name:'A'},guest={id:'b',name:'B'}
 const room=createGame({host,onChange(){}})
 const join=user=>{
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
   send(raw){const msg=JSON.parse(raw);this[msg.type]=msg},
   cmd(type,args){this.emit('message',JSON.stringify({type,...args}))}})
  room.connect(ws,user)
  return ws
 }
 try{
  const a=join(host),b=join(guest)
  for(const [key,value] of [['fog',1],['mode',1],['wait',90]])a.cmd('set',{key,value})
  a.cmd('start')
  a.cmd('move',{x:530,y:800})
  a.cmd('build',{x:672,y:2784,append:true,i:0})
  assert.match(a.error.message,/Vorposten/)
  a.cmd('move',{x:672,y:2784,append:true})
  a.cmd('move',{x:864,y:830,append:true})
  ctx.mock.timers.tick(1500)
  const back=join(host)
  assert.equal(back.state.team.heroes[0].orders.length,2)
  assert.deepEqual(back.state.team.heroes[0].orders,a.state.team.heroes[0].orders)
  assert.deepEqual(back.state.team.vision,a.state.team.vision)
  assert.notDeepEqual(back.state.team.vision.circles,b.state.team.vision.circles)
  assert.equal(b.state.team.heroes[0].orders.length,0)
  back.cmd('fog',{value:0})
  back.cmd('set',{key:'fog',value:0})
  ctx.mock.timers.tick(100)
  const guestBack=join(guest)
  assert.equal(guestBack.room.config.fog,1)
  assert.ok(back.state.team.vision&&guestBack.state.team.vision)
  back.cmd('reset')
  back.cmd('set',{key:'fog',value:0})
  guestBack.cmd('set',{key:'fog',value:1})
  assert.equal(guestBack.room.config.fog,0)
  back.cmd('start')
  back.cmd('fog',{value:1})
  back.cmd('set',{key:'fog',value:1})
  ctx.mock.timers.tick(100)
  assert.equal(guestBack.room.config.fog,0)
  assert.equal(back.state.team.vision,undefined)
  assert.equal(guestBack.state.team.vision,undefined)
 }finally{room.close()}
})

test('Grenze der Warteschlange lehnt weitere Reservierungen ohne Goldverlust ab',()=>{
 const {h,send,plan}=setup()
 send('move',{x:600,y:800})
 for(let i=0;i<32;i++)send('move',{x:700+i,y:800,append:true})
 assert.match(plan(850),/32/)
 assert.equal(h.gold,460)
 assert.equal(h.orders.length,32)
 assert.equal(h.buildQueue.length,0)
})
