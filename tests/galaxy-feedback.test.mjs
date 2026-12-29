import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame,view} from '../app/games/galaxy/index.mjs'
import {createMatch,tick} from '../app/games/galaxy/engine.mjs'
import {specialFeedback} from '../app/public/galaxy/special.js'
import {borderNotice,specialPosition} from '../app/public/galaxy/render.js'
import {attacks,debuffDuration} from '../app/public/galaxy/rules.js'

const roster=Array.from({length:12},(_,i)=>({id:String(i),name:'Pilot '+i,ship:i%3}))

test('manual target confirmation keeps the full name and yields to sabotage notices',()=>{
  const name='Langstreckenpilot-123456'
  const pilot={name,color:'#ff9941'}
  assert.deepEqual(borderNotice({},false,pilot),{title:'ZIEL GEWÄHLT',detail:name,color:pilot.color})
  assert.equal(borderNotice({},false),undefined)
  assert.equal(borderNotice({},false,{...pilot,dead:1}),undefined)
  assert.equal(borderNotice({},false,{...pilot,lock:3}),undefined)
  const w={pending:{from:'Rivale',t:.3},outgoing:{kind:0,name,t:.2}}
  assert.equal(borderNotice(w,true,pilot).detail,'Von Rivale')
  assert.equal(borderNotice(w,false,pilot).detail,'→ '+name)
  assert.equal(borderNotice({...w,targetRefused:true},false,pilot).title,'ZIEL NICHT VERFÜGBAR')
})

test('one receipt per special press, including two presses in one tick, only for the sender',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  let now=0,viewer
  const game=createGame({host:roster[0],clock:()=>now,broadcastView:frame=>viewer=JSON.parse(frame())})
  t.after(()=>game.close())
  const [pilot,other]=roster.slice(0,2).map(user=>{
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){},send(m){this.frame=JSON.parse(m)}})
    ws.input=message=>ws.emit('message',Buffer.from(JSON.stringify(message)))
    game.connect(ws,user)
    return ws
  })
  const advance=ms=>{now+=ms;t.mock.timers.tick(34)}
  pilot.input({type:'start'})
  for(let i=0;i<4;i++)advance(800)
  const press=id=>pilot.input({type:'input',keys:['special'],specialId:id})
  press(1)
  press(99) // held
  pilot.input({type:'input',keys:[]})
  press(2)
  pilot.bufferedAmount=70000
  advance(34)
  pilot.bufferedAmount=0
  advance(34)
  const launches=pilot.frame.world.fx.filter(f=>f.type==='special')
  assert.equal(launches.length,1)
  assert.deepEqual(pilot.frame.specialResults,[{id:1,launch:launches[0].id},{id:2,reason:'reload',left:4.5}])
  assert.equal(other.frame.specialResults,undefined)
  assert.equal(viewer.specialResults,undefined)
  advance(34)
  assert.equal(pilot.frame.specialResults,undefined)
})

test('all ships distinguish launch, reload and jam with 20 attempts per outcome',()=>{
  for(const pilot of roster.slice(0,3))for(let i=0;i<20;i++){
    const g=createMatch([pilot],{},i),p=g.players[0]
    g.time=0
    for(let id=1;id<=3;id++){
      if(id===3){p.effect=1;p.debuffUntil=g.time+10}
      p.actions={special:true,specialIds:[id]}
      tick(g)
      const response=p.specialResults.shift()
      assert.equal(response.id,id)
      const launches=p.fx.filter(f=>f.type==='special')
      assert.equal(launches.length,1)
      if(id===1)assert.equal(response.launch,launches[0].id)
      else {
        assert.equal(response.reason,id===2?'reload':'jam')
        assert.equal(response.left,id===2?p.special:p.afflicted)
      }
    }
  }
})

test('special confirmation tolerates late frames, suppresses duplicate clicks and expires on release or death',()=>{
  const f=specialFeedback(),state={rows:[{slot:0}],time:1,world:{slot:0,special:3.9,effect:-1}}
  const id=f.input(true,0)
  assert.equal(f.input(true,10),undefined)
  assert.equal(f.current(100).pending,true)
  assert.equal(f.current(155),undefined)
  state.specialResults=[{id,reason:'reload',left:4}]
  assert.equal(f.update(state,175),true)
  assert.equal(f.current(176).left,3.9)
  assert.ok(!f.update(state,190))
  f.input(false,190)
  state.specialResults[0].id=f.input(true,200)
  assert.equal(f.update(state,220),false)
  state.world.special=0
  f.update(state,260)
  assert.equal(f.current(260),undefined)
  f.input(false,300)
  state.specialResults=[{id:f.input(true,340),reason:'jam',left:10}]
  Object.assign(state.world,{effect:1,afflicted:9.9})
  assert.equal(f.update(state,370),true)
  assert.equal(f.current(380).reason,'jam')
  assert.ok(f.current(1200).alpha<1)
  state.rows[0].dead=2
  f.update(state,1210)
  assert.equal(f.current(1210),undefined)
})

test('ship hint changes sides to avoid bullets and uses the sidebar if surrounded',()=>{
  const w={bullets:[],enemies:[]}
  assert.deepEqual(specialPosition(w,232,150,0),[254,142])
  w.bullets.push([1,0,254,150])
  assert.deepEqual(specialPosition(w,232,150,0),[102,142])
  w.enemies.push([2,'core',232,150,280,130])
  assert.equal(specialPosition(w,232,150,0),undefined)
})

test('simultaneous sabotage occupies two independent edge fields, for 8 and 12 pilots',()=>{
  for(const n of [8,12]){
    const g=createMatch(roster.slice(0,n),{},60412)
    g.time=0
    for(const p of g.players){
      p.attack=100
      p.actions={sabotage:true,target:g.players[(p.slot+1)%n].id}
    }
    tick(g)
    for(const p of g.players){
      const w=view(p)
      assert.equal(w.notice,'')
      assert.equal(borderNotice(w,true).detail,'Von '+g.players[(p.slot+n-1)%n].name)
      assert.equal(borderNotice(w,false).detail,'→ '+g.players[(p.slot+1)%n].name)
    }
    for(let i=0;i<60;i++)tick(g)
    for(const p of g.players){
      const w=view(p)
      assert.equal(borderNotice(w,false),undefined)
      assert.equal(borderNotice(w,true).title,attacks[w.alert.kind].toUpperCase())
    }
  }
})

test('all sabotage types preserve their timer and explanation with long names',()=>{
  for(const [kind,name] of attacks.entries()){
    const w={alert:{kind,from:'Quasar'.repeat(8)},afflicted:10,missiles:[],reinforcements:5,theft:'Plasma -1'}
    const notice=borderNotice(w,true)
    assert.equal(notice.title,name.toUpperCase())
    assert.ok(notice.detail.length<=27)
    assert.equal(notice.time,debuffDuration[kind]?'10,0 s':'')
  }
})
