import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/castle/index.mjs'
import {Battle,advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults} from '../app/public/castle/rules.js'
import {Orders} from '../app/public/castle/order-feedback.js'
function session(ctx){
 ctx.mock.timers.enable({apis:['setInterval','setTimeout']})
 const host={id:'a',name:'Probe'},results=[]
 const room=createGame({host,onChange(){},onResult:r=>results.push(r)})
 ctx.after(()=>room.close())
 const connect=id=>{
  const c=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,log:[],
   send(raw){const m=JSON.parse(raw);this.log.push(m);this[m.type]=m},
   close(code){this.code=code},
   do(type,data){this.emit('message',JSON.stringify({type,...data}))}})
  room.connect(c,{id,name:'Test-'+id});return c
 }
 const a=connect('a'),b=connect('b'),tick=ms=>ctx.mock.timers.tick(ms)
 a.do('set',{key:'mode',value:0});a.do('set',{key:'waves',value:1})
 a.do('set',{key:'wait',value:5});a.do('start');tick(100)
 return {a,b,tick,results,connect}
}
test('Baubefehl erhält wie Bewegung genau eine private Antwort, Lücken sind zulässig',ctx=>{
 const {a,b}=session(ctx)
 const orders=new Orders()
 const seq=orders.begin('build',{i:0})
 a.do('build',{seq:seq??1,i:0,x:736,y:2912})
 assert.equal(a.receipt?.status,'failed')
 assert.match(a.receipt.message,/Vorposten/)
 assert.equal(seq,1)
 assert.equal(b.receipt,undefined)
 a.do('move',{seq:4,x:736,y:2912})
 assert.equal(a.receipt.seq,4)
})
test('Doppelte und ältere Aufträge dürfen das letzte Ziel nicht überschreiben',ctx=>{
 const {a,b,tick}=session(ctx)
 a.do('move',{seq:5,x:736,y:2912})
 a.do('move',{seq:5,x:928,y:2912})
 a.do('move',{seq:3,x:992,y:2848})
 tick(100)
 assert.equal(b.state.team.heroes[0].goal.x,736)
 assert.equal(a.log.filter(m=>m.type==='receipt').length,1)
})
test('Rundenende, Auswertung und Revanche bei voller Sendewarteschlange',ctx=>{
 const {a,b,tick,results,connect}=session(ctx)
 const late=connect('late');assert.equal(late.code,4001)
 // Change to fast forward only after receiving the shared starting frame.
 a.do('tempo',{value:16});a.bufferedAmount=131072
 const start=a.state.tick
 tick(200);assert.equal(a.state.tick,start)
 for(let i=0;i<200&&!b.state.winners;i++)tick(100)
 assert.ok(b.state.winners)
 tick(5000);a.bufferedAmount=0
 assert.deepEqual(a.state.winners,b.state.winners)
 assert.equal(a.decision?.round,1)
 a.do('showReport',{round:1});a.do('showReport',{round:1})
 assert.equal(results.length,1);assert.deepEqual(a.report.entries,b.report.entries)
 a.do('reset');a.do('start');tick(100)
 a.do('move',{seq:10,round:1,x:992,y:2848});tick(100)
 assert.equal(a.state.team.heroes[0].goal,null)
 const back=connect('b')
 assert.equal(back.state.round,2)
})
for(const k of [0,1,2,3,4,5,6])test('Wachauge · Sicht beim Einschlag für Turm '+k,()=>{
 for(const lost of [true,false]){
  const b=new Battle({...defaults,mode:0},[{id:'a',slot:0,k:0}]),t=b.teams[0]
  b.wave=17
  const w={k,level:1,owner:'a',id:++t.serial,x:736,y:2912,shot:0}
  const m=Object.assign(b.spawn(t,0),{x:832,y:3000,hp:500,max:500,k:k===6?4:0,role:k===6?'air':'grunt',invisible:true,boss:false,trait:'',resist:''})
  t.buildings.push(w,{...w,id:++t.serial,k:8,y:2848})
  b.structure(t,w);assert.equal(t.missiles.length,1)
  if(lost)t.buildings.pop()
  m.y+=12;for(let i=0;i<12;i++)advanceMissiles(t)
  assert.equal(500-m.hp,lost&&k!==1?0:[22,47,19,31,17,61,108][k])
  if(lost&&k!==1){assert.equal(m.slow,0);assert.equal(m.poison,0)}
 }
})
test('Bau während des Anlaufens freigeben, erstatten oder abbrechen',()=>{
 for(const status of ['building','refunded','cancelled']){
  const b=new Battle({...defaults,mode:0,layout:8,wait:90},['a','b'].map((id,slot)=>({id,slot,k:4})))
  const t=b.teams[0],[h,ally]=t.heroes,gold=h.gold,orders=new Orders(),responses=[]
  const site={type:'build',i:0,x:736,y:2912},seq=orders.begin('build',site)
  t.castle=1
  assert.equal(b.command(h.id,site,(status,message)=>responses.push({seq,status,message})),undefined)
  assert.equal(h.gold,gold-90)
  assert.equal(orders.receive({seq,status:'accepted'}).failed,false)
  orders.begin('move',{x:928,y:2912})
  if(status==='refunded')Object.assign(ally,{x:site.x,y:site.y})
  if(status==='cancelled')b.command(h.id,{type:'stop'})
  for(let i=0;i<30;i++)b.step()
  assert.deepEqual(responses.map(a=>a.status),[status])
  assert.equal(t.buildings.length,Number(status==='building'))
  assert.equal(h.gold,status==='building'?gold-90:gold)
  const result=orders.receive(responses[0])
  if(status==='refunded'){
   assert.equal(result.current,false)
   assert.match(result.message,/90 Gold zurück/)
  }else assert.equal(result,undefined)
  assert.equal(orders.pending.has(seq),false)
 }
})
test('Eingabezeit bleibt privat und ist nur bei Messung in der Antwort enthalten',ctx=>{
 const {a,b}=session(ctx)
 a.do('move',{seq:1,x:736,y:2912})
 assert.equal(a.receipt.tick,undefined)
 a.do('move',{seq:2,x:928,y:2912,trace:true})
 assert.equal(a.receipt.tick,a.state.tick)
 assert.equal(b.receipt,undefined)
})
test('Eingabezeit zählt nur gezeichnete und bestätigte Marker, höchstens 100 Aufträge',async()=>{
 const {OrderTiming}=await import('../app/public/castle/order-feedback.js')
 const timing=new OrderTiming()
 assert.equal(timing.begin(1,'move',0,1),false)
 timing.toggle()
 timing.begin(1,'attack',0,2)
 const next=cb=>cb(30)
 timing.drawn(1,10,next)
 assert.equal(timing.samples[0].draw,undefined)
 timing.begin(2,'move',1,3)
 timing.receive({seq:1,tick:4},4)
 timing.drawn(1,10,next)
 assert.equal(timing.samples[0].frame,undefined)
 timing.receive({seq:2,tick:5,status:'accepted'},5)
 timing.drawn(2,12,next)
 timing.drawn(2,18,next)
 assert.deepEqual(timing.samples[1],{seq:2,type:'move',input:1,send:2,ack:4,tick:5,status:'accepted',draw:11,frame:29})
 assert.match(timing.summary(),/1 von 2/)
 for(let n=3;n<=102;n++)timing.begin(n,'build',0,1)
 assert.equal(timing.samples.length,100)
 assert.equal(timing.samples[0].seq,3)
 timing.toggle()
 assert.equal(timing.samples.length,0)
})
