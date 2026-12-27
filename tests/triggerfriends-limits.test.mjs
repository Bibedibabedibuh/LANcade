import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/triggerfriends/index.mjs'
import {match,tick,view} from '../app/games/triggerfriends/game.mjs'
import {RATE,roundRules} from '../app/public/triggerfriends/rules.js'
import {mouseDirection} from '../app/public/triggerfriends/aim.js'

const roster=[{id:'a',name:'A',avatar:0},{id:'b',name:'B',avatar:1}]
test('Automatische Grenzen je Besetzung und manuelle Einzelwerte',()=>{
  const counts=[6,10,10,10,12,12,12,12,14,14,14]
  for(let n=2;n<=12;n++){
    const seconds=n<5?120:n<10?135:150
    assert.deepEqual(roundRules(n),{seconds,target:counts[n-2]})
    assert.deepEqual(roundRules(n,{goal:8}),{seconds,target:8})
    assert.deepEqual(roundRules(n,{duration:300,goal:-1}),{seconds:300,target:0})
  }
  assert.deepEqual(roundRules(12,{duration:75}),{seconds:75,target:7})
  assert.deepEqual(roundRules(2,{duration:90,goal:50}),{seconds:90,target:50})
})
test('Ohne Abschusslimit zählt genau die Uhr, mit Limit endet die Partie sofort',()=>{
  const s=match(roster,32,1,1,{duration:30,goal:-1})
  s.players[0].kills=55
  while(s.t<30*RATE-2)tick(s)
  assert.equal(s.phase,'play')
  tick(s)
  assert.equal(s.phase,'finished')
  assert.equal(view(s).target,0)
  assert.equal(view(s).seconds,30)
  const duel=match(roster,32,1,1,{duration:300,goal:4})
  duel.t=0;duel.players[0].kills=4;tick(duel)
  assert.equal(duel.phase,'finished')
})
test('Nur der Host darf vor dem Start gültige Grenzen setzen. Revanche übernimmt die Auswahl.',()=>{
  class Socket extends EventEmitter{
    readyState=1
    bufferedAmount=0
    send(data){this.state=JSON.parse(data).state}
    cmd(type,value){this.emit('message',JSON.stringify({type,value}))}
    close(){this.readyState=3;this.emit('close')}
  }
  const host=new Socket(),guest=new Socket()
  let now=0
  const room=createGame({host:roster[0],clock:()=>now})
  try{
    room.connect(host,roster[0]);room.connect(guest,roster[1]);host.cmd('mode',0)
    guest.cmd('duration',300);guest.cmd('goal',7)
    assert.equal(host.state.duration,0);assert.equal(host.state.goal,0)
    host.emit('message',JSON.stringify({type:'add',level:1}))
    assert.equal(guest.state.target,10)
    host.cmd('duration',30);host.cmd('goal',9)
    for(const bad of ['30',-2,3.2,301,null,{},[]]){
      host.cmd('duration',bad);host.cmd('goal',bad)
    }
    assert.equal(guest.state.duration,30);assert.equal(guest.state.goal,9)
    host.cmd('start');host.cmd('duration',60);host.cmd('goal',2)
    const replacement=new Socket()
    room.connect(replacement,roster[1])
    assert.equal(replacement.state.seconds,30);assert.equal(replacement.state.target,9)
    now=34000;host.cmd('input')
    assert.equal(host.state.phase,'finished')
    host.emit('message',JSON.stringify({type:'start',seed:host.state.seed}))
    assert.equal(replacement.state.phase,'play')
    assert.equal(replacement.state.seconds,30);assert.equal(replacement.state.target,9)
  }finally{room.close()}
})
test('Mausrichtung wechselt direkt zwischen oben, unten und diagonal. Stillstand dreht nicht.',()=>{
  const motion=mouseDirection()
  assert.equal(motion.move(0,-9,10),-Math.PI/2)
  assert.equal(motion.move(0,9,11),Math.PI/2)
  assert.equal(motion.move(0,0,12),undefined)
  assert.equal(motion.move(-5,5,13),3*Math.PI/4)
  assert.equal(motion.move(1,-12,14),-Math.PI/2)
  assert.equal(motion.move(0,1,15),undefined)
  assert.equal(motion.move(0,1,18),Math.PI/2)
  assert.equal(motion.move(-1,0,25),undefined)
  motion.reset()
  assert.equal(motion.move(-1,0,29),undefined)
  assert.equal(motion.move(0,-5,30),-Math.PI/2)
})
