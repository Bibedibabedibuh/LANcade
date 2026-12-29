import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Battle} from '../app/games/castle/battle.mjs'
import {createGame} from '../app/games/castle/index.mjs'
import {defaults} from '../app/public/castle/rules.js'
import {Orders,rescueProgress,rescueOutcome} from '../app/public/castle/order-feedback.js'
import {HealthNumbers} from '../app/public/castle/health-numbers.js'

function setup(n=1,fog=0){
 const b=new Battle({...defaults,mode:0,wait:90,fog},Array.from({length:n},(_,i)=>({id:'h'+i,k:4,slot:i,team:1})))
 const t=b.teams[0],h=t.heroes[0]
 b.wave=1
 const spawn=(x,y)=>Object.assign(b.spawn(t,0),{x,y,hp:6000,max:6000,stun:25,k:0,role:'grunt',trait:'',resist:'',hidden:false})
 return {b,t,h,spawn,snap:()=>JSON.parse(JSON.stringify(b.snapshot(t).team))}
}

test('Befehle · nur eigene Quittungen, ohne fremde Vorschau und Wiederholung',ctx=>{
 ctx.mock.timers.enable({apis:['setInterval']})
 const host={id:'a',name:'A'},room=createGame({host,onChange(){}})
 const socket=()=>Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,results:[],
  command(m){this.emit('message',JSON.stringify(m))},
  send(raw){const m=JSON.parse(raw);if(m.type==='receipt')this.results.push(m);if(m.type==='state')this.state=m}})
 const a=socket(),friend=socket(),viewer=socket()
 try{
  room.connect(a,host);room.connect(friend,{id:'b',name:'B'})
  a.command({type:'set',key:'mode',value:0})
  a.command({type:'start'})
  room.watch(viewer)
  ctx.mock.timers.tick(100)
  const {x,y}=a.state.team.heroes[0]
  for(let i=0;i<30;i++){
   a.command({type:'patrol',seq:i*3+1,x,y})
   a.command({type:'patrol',seq:i*3+2,x:x+120,y})
   a.command({type:'move',seq:i*3+3,x,y:y+96,append:true})
   assert.deepEqual(a.results.slice(-3).map(m=>m.status),['failed','accepted','queued'])
   assert.equal(a.results.at(-1).position,1)
  }
  assert.equal(a.results.length,90)
  assert.deepEqual(friend.results,[])
  assert.deepEqual(viewer.results,[])
  const back=socket()
  room.connect(back,host)
  assert.deepEqual(back.results,[])
 }finally{room.close()}
})

test('Verspätete Zusage ersetzt keinen neueren Klick. Ablehnung hat keine Heldenstimme',()=>{
 const ui=new Orders()
 for(let i=0;i<30;i++){
  const first=ui.begin('move',{}),last=ui.begin('patrol',{})
  const ack={seq:last,status:'failed',message:'Patrouillenziel zu nah'}
  assert.equal(ui.receive(ack).voice,null)
  assert.equal(ui.receive({seq:first,status:'accepted'}),undefined)
  assert.equal(ui.receive(ack),undefined)
 }
 assert.equal(ui.receive({seq:ui.begin('attack',{}),status:'accepted'}).voice,'attack')
})

test('Fesselschuss · Anlauf mit Erfolg, Zielverlust, Stopp und Abbruch der Warteschlange',()=>{
 for(let i=0;i<10;i++)for(const action of ['cast','failed','stop','queue']){
  const {b,t,h,spawn}=setup()
  h.skills[0]=1;h.level=2
  const p={x:h.x,y:h.y+320}
  const target=spawn(p.x,p.y)
  const ui=new Orders(),results=[]
  const seq=ui.begin('cast',{i:0})
  if(action==='queue')b.command(h.id,{type:'move',x:h.x+150,y:h.y})
  const error=b.command(h.id,{type:'cast',i:0,...p,append:action==='queue'},(status,message)=>{
   results.push(ui.receive({seq,status,message}))
  })
  assert.equal(error,undefined)
  ui.receive({seq,status:action==='queue'?'queued':'approach'})
  for(let step=1;step<=13;step++){
   if(step===3&&action==='failed')t.mobs=[]
   if(step===3&&['stop','queue'].includes(action))b.command(h.id,{type:'stop'})
   b.step()
   if(step===8)assert.equal(h.mp,110)
   if(step===9)assert.equal(h.mp,action==='cast'?92:110)
  }
  assert.equal(results.length,1)
  assert.equal(ui.pending.size,0)
  if(action==='cast'){
   assert.equal(results[0].status,'cast')
   assert.equal(target.hp,5890)
  }else{
   assert.equal(h.cd[0],0)
   if(action==='failed')assert.equal(results[0].message,'Ziel weg · kein Mana verbraucht')
   else assert.equal(results[0],undefined)
  }
 }
})

test('Sichtverlust · kein verräterischer Einschlag, kein Ortswechsel im Geschossverlauf',()=>{
 for(const mode of ['eye','fog','seen']){
  const {b,t,h,spawn,snap}=setup(1,+(mode==='fog'))
  Object.assign(h,{x:800,y:800,hold:true,guard:0})
  const m=spawn(945,800)
  if(mode==='eye'){
   m.invisible=true
   t.buildings.push({id:++t.serial,k:8,x:945,y:800,level:1,owner:h.id,time:0,hp:500,max:500})
  }
  t.fog?.refresh(t)
  b.command(h.id,{type:'attack',i:m.id})
  b.step()
  assert.equal(snap().missiles.length,1)
  if(mode==='eye')t.buildings.length=0
  if(mode==='fog')h.y=1400
  for(let i=2;i<=4;i++){
   if(i===3)m.x+=20
   t.fx=[];b.step()
   if(mode!=='seen')assert.deepEqual(snap().missiles,[])
  }
  assert.equal(snap().fx.filter(f=>f.type==='impact').length,+(mode==='seen'))
  assert.equal(snap().numbers.length,+(mode==='seen'))
  assert.equal(m.hp,mode==='seen'?5965:6000)
 }
})

test('Acht gleichzeitige Treffer · 400 ms, acht Einträge, eine Summe, eigener Treffer am Bildrand',()=>{
 const {b,t,spawn,snap}=setup(8)
 const m=spawn(832,2950)
 for(const h of t.heroes){
  const a=h.slot*Math.PI/4
  Object.assign(h,{x:m.x+145*Math.cos(a),y:m.y+145*Math.sin(a),guard:0,hold:true})
  b.command(h.id,{type:'attack',i:m.id})
 }
 for(let i=0;i<3;i++){b.step();assert.equal(m.hp,6000)}
 b.step()
 const s=snap()
 assert.equal(m.hp,5720)
 assert.equal(s.numbers.length,8)
 assert.equal(new Set(s.numberOwners).size,8)
 assert.deepEqual(b.snapshot(t,false).team.numberOwners,Array(8).fill(-1))
 for(const slot of [0,4,7]){
  const numbers=new HealthNumbers(),paint=[]
  numbers.update(4,s.numbers,new Map(),0,s.heroes,s.numberOwners,slot)
  const lines=numbers.stacks.get(m.id).lines
  assert.deepEqual(lines.map(l=>l.text),['−280'])
  assert.equal(lines.filter(l=>l.mine).length,1)
  const c={canvas:{width:720,height:480},save(){},restore(){},resetTransform(){},strokeText(){},
   beginPath(){},moveTo(){},lineTo(){},closePath(){},stroke(){},fill(){},fillText(text,x,y){paint.push([x,y])}}
  const pose={x:2,y:22,ground:22,size:24,clearance:0}
  const view={scale:1,poses:new Map([[m.id,pose]]),left:0,top:0,reduced:{matches:true}}
  numbers.draw(c,view,207)
  assert.equal(paint.length,1)
  assert.ok(paint.every(([x,y])=>x>30&&y>pose.ground&&y<460))
  numbers.draw(c,view,2211)
  assert.equal(numbers.stacks.size,0)
 }
})

test('Rettung · zwei Helfer, gemeinsamer Fortschritt, einmaliger Erfolg, Abbruch oder automatische Rückkehr',()=>{
 for(const mode of ['success','cancel','auto']){
  const {b,t,h,snap}=setup(8)
  const [,a,c]=t.heroes
  Object.assign(h,{hp:0,dead:mode==='auto'?9:30,deaths:1})
  t.crystals=2
  for(const p of [a,c]){
   Object.assign(p,{x:h.x+40,y:h.y})
   b.command(p.id,{type:'revive',i:h.id})
   if(mode!=='success')break
  }
  for(let i=0;i<89;i++)b.step()
  const before=snap()
  assert.equal(rescueProgress(t,a).time,rescueProgress(t,h).time)
  if(mode==='cancel')b.command(a.id,{type:'stop'})
  for(let i=89;i<100;i++)b.step()
  const after=snap()
  for(const p of [h,a]){
   assert.equal(rescueProgress(t,p),undefined)
   assert.equal(rescueOutcome(before,after,p).success,mode==='success')
   assert.equal(rescueOutcome(after,after,p),undefined)
  }
  assert.equal(t.crystals,mode==='success'?1:2)
  assert.equal(a.record.revives+c.record.revives,+(mode==='success'))
  if(mode==='success')assert.equal(rescueOutcome(before,after,c).success,false)
 }
})
