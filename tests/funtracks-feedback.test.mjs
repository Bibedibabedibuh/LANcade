import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/funtracks/index.mjs'
import {nitroField} from '../app/games/funtracks/nitro.mjs'
import {raceFeedback} from '../app/public/funtracks/feedback.js'
import {turboStarts} from '../app/public/funtracks/audio.js'
import {raceEffects} from '../app/public/funtracks/effects.js'

test('Only the requesting driver receives a result for the step that consumed a press',t=>{
  let frame
  const host={id:'a',name:'A'}
  const room=createGame({host,engine:(_,f)=>{frame=f;return ()=>{}},clock:()=>0})
  t.after(()=>room.close())
  function seat(user){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,replies:[],
      send(data){
        if(typeof data!=='string')return
        const msg=JSON.parse(data)
        if(msg.type==='turboReply')this.replies.push(msg)
      },close(){},post(m){this.emit('message',Buffer.from(JSON.stringify(m)))}})
    room.connect(ws,user)
    return ws
  }
  const a=seat(host),b=seat({id:'b',name:'B'})
  a.post({type:'track',value:7})
  a.post({type:'start'})
  const empty=Buffer.alloc(0)
  function step(flags=0,charge=100,status=0,start=-1){
    const poses=Buffer.alloc(320)
    poses[28]=flags
    poses[124]=status
    return frame({start,elapsed:0,cars:[0,1].map(i=>({charge,laps:0,rank:i+1,speed:0,model:i,turbo:+!!(flags&8)})),
      poses,cameras:Buffer.alloc(64),pages:empty,meshes:empty,palette:empty})
  }
  let seq=0
  for(const [flags,charge,status,start,result] of [
    [0,100,0,1,'countdown'],[0,7,0,-1,'charging'],[8,30,0,-1,'active'],
    [1,100,0,-1,'air'],[0,100,2,-1,'flat'],[128,0,1,-1,'recovery'],[0,100,0,-1,'started']
  ]){
    const read=step(flags,charge,status,start)
    a.post({type:'input',round:1,mask:64,seq:++seq})
    a.post({type:'input',round:1,mask:0})
    assert.equal(read()[0],64)
    assert.equal(a.replies.length,seq-1)
    step(result==='started'?8:flags)()
    assert.deepEqual(a.replies.at(-1),{type:'turboReply',round:1,seq,result})
    assert.equal(a.replies.length,seq)
  }
  assert.deepEqual(b.replies,[])
})

test('Eight simultaneous ignitions reserve the listener and two closest other cars without replay',()=>{
  const starts=turboStarts(),p=new Int32Array(320)
  starts(p,7,8,0)
  for(let i=0;i<8;i++){p[i*40+1]=i*90;p[i*40+7]=8}
  assert.deepEqual(starts(p,7,8,.028).map(s=>[s.i,s.channel]),[[7,0],[6,2],[5,3]])
  assert.deepEqual(starts(p,7,8,.056),[])
  assert.deepEqual(starts(p,0,8,.084),[])
  p[7]=p[47]=0
  starts(p,0,8,.112)
  p[7]=p[47]=8
  assert.deepEqual(starts(p,0,8,.14).map(s=>s.i),[0])
})

test('Overlapping bottles stop at full capacity and credit the actual destination across updates',()=>{
  const field=nitroField([[0,0,0],[0,0,0],[0,0,0],[0,0,0]])
  const p=Buffer.alloc(192),keys=Buffer.alloc(12),car={charge:80,turbo:0}
  const tick=ms=>field.tick([car],p,ms,true,keys)
  tick(0)
  assert.deepEqual([car.nitro,car.nitroTank,car.nitroReserve],[1,20,0])
  car.turbo=1
  tick(28)
  assert.deepEqual([car.nitro,car.nitroTank,car.nitroReserve],[4,20,100])
  car.turbo=car.charge=0
  tick(56)
  assert.equal(field.awards[0],100)
  assert.equal(car.nitroReserve,100)
  tick(84)
  assert.equal(car.nitroReserve,0)
  assert.equal(field.awards[0],0)
})

test('The local HUD ignores stale replies, announces real gains and waits for touchdown',t=>{
  const nodes={}
  function $(id){
    const classes=new Set()
    return nodes[id]??={hidden:true,style:{},setAttribute(){},removeAttribute(){},classList:{
      remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}}
  }
  const feedback=raceFeedback($,de=>de)
  t.after(feedback.reset)
  const state={round:1,boostMode:'expanded'},p={slot:0,nitro:0,nitroTank:0,nitroReserve:0}
  feedback.status(state,p,true)
  const old=feedback.press(),seq=feedback.press()
  feedback.reply({seq:old,result:'air'})
  assert.equal($('boostHint').hidden,true)
  feedback.reply({seq,result:'charging'})
  assert.equal($('boostHint').hidden,true)
  feedback.reply({seq:feedback.press(),result:'air'})
  assert.equal($('boostHint').textContent,'In der Luft')
  const poses=new Int32Array(40)
  function motion(flags){poses[7]=flags;feedback.motion(poses,0,true)}
  motion(8)
  feedback.status(state,p,true)
  assert.equal($('boostHint').hidden,true)
  assert.ok($('boost').classList.contains('active'))
  motion(129)
  motion(1)
  assert.equal($('returning').textContent,'Landung')
  motion(0)
  assert.equal($('returning').textContent,'Weiter!')
  feedback.status(state,{...p,nitro:2,nitroTank:20,nitroReserve:35},true)
  assert.equal($('nitroGain').textContent,'N₂O  Tank +20%')
  assert.equal($('reserve').style.width,'35%')
  assert.equal($('reserve').hidden,false)
  feedback.status(state,{...p,charge:36,nitro:2,nitroTank:20,nitroReserve:0},true)
  assert.ok($('reserve').classList.contains('converting'))
  assert.equal($('fuel').style.width,'36%')
  feedback.status(state,{...p,slot:1,nitro:4},false)
  assert.equal($('nitroGain').hidden,true)
})

test('Respawn light waits for the end of Alpine descent',()=>{
  const p=new Int32Array(960),fx=raceEffects(7),u=new Float32Array(352)
  function radius(flags,time){
    p[7]=flags
    fx.tick(p,1,time,0,[{}])
    u.fill(0)
    fx.lights(u,time,0,0,0)
    return u[291]
  }
  radius(129,0)
  assert.equal(radius(1,.1),0)
  assert.equal(radius(1,.2),0)
  radius(0,.3)
  assert.equal(radius(0,.4),258)
})
