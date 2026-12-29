import test from 'node:test'
import assert from 'node:assert/strict'
import {tacticalMatch,tacticalInput,tacticalTick,tacticalView} from '../app/games/triggerfriends/tactics.mjs'
import {deadlineHint} from '../app/public/triggerfriends/hud-events.js'

function game(mode=3,n=12){
  const players=Array.from({length:n},(_,i)=>({id:'s'+i,team:i%2,name:'Delta'+i,avatar:i,online:true}))
  return tacticalMatch(players,412,0,{mode,buyTime:5,fuse:20,defuseTime:4,winTarget:3})
}
function send(s,p,data){
  tacticalInput(s,p,{seed:s.seed,seq:p.seq+1,tick:s.t,x:0,y:0,a:p.a,...data})
}
function run(s,n){for(let i=0;i<n;i++)tacticalTick(s)}
function defusing(offset=-1,work=119){
  const s=game(),p=s.players[0]
  send(s,p,{action:'buy7'})
  run(s,300)
  Object.assign(p,s.targets[0])
  s.planted={...s.targets[0]};s.carrier=null;s.until=s.t+120-offset
  for(let i=0;i<work;i++){
    if(i%8===0)send(s,p,{use:true})
    tacticalTick(s)
  }
  assert.equal(p.work,work)
  return [s,p]
}

test('DE · a complete trigger pulse between ticks interrupts the last defuse step exactly once',()=>{
  const [s,p]=defusing()
  send(s,p,{use:true,fire:true})
  send(s,p,{use:true,fire:false})
  tacticalTick(s)
  assert.equal(s.stage,'live')
  assert.equal(p.guns[0].ammo,11)
  assert.equal(p.work,0)
  assert.equal(tacticalView(s,p).players[0].interruption.reason,'Schuss')
  assert.equal(p.missions,0)
  tacticalTick(s)
  assert.deepEqual(s.score,[0,1])
  assert.equal(p.cash,1800)
})

test('DE · letting go and pressing again between ticks restarts the task',()=>{
  const [s,p]=defusing()
  send(s,p,{use:false})
  send(s,p,{use:true})
  tacticalTick(s)
  assert.equal(p.work,1)
  assert.equal(p.interruption.reason,'Losgelassen')
  assert.equal(p.guns[0].ammo,12)
  tacticalTick(s)
  assert.deepEqual(s.score,[0,1])
})

for(const mode of [3,4]){
  test('Mode '+mode+' · input from the buy phase cannot fire or move in live play',()=>{
    const s=game(mode),p=s.players[0]
    run(s,300)
    const x=p.x
    send(s,p,{tick:s.t-1,fire:true,x:-1})
    tacticalTick(s)
    assert.equal(p.x,x)
    assert.equal(p.guns[0].ammo,12)
    send(s,p,{fire:true,x:-1})
    tacticalTick(s)
    assert.equal(p.guns[0].ammo,11)
    assert(p.x<x)
  })
  test('Mode '+mode+' · buy, quick buy and rebuy need a current round timestamp',()=>{
    const s=game(mode,2),p=s.players[0]
    send(s,p,{action:'buy6'})
    run(s,300);p.alive=false;run(s,181)
    assert.equal(s.round,2)
    const cash=p.cash
    for(const action of ['buy6','quick','rebuy'])send(s,p,{action,tick:s.t-1})
    assert.equal(p.cash,cash)
    assert.deepEqual(p.order,[])
    send(s,p,{action:'rebuy'})
    assert.equal(p.cash,cash-600)
    assert.equal(p.armor,100)
  })
}
test('DE · the displayed deadline agrees with detonation at equality',()=>{
  for(const offset of [-1,0,1]){
    // At +1 the bomb has already exploded by step 119.
    const [s,p]=defusing(offset,118)
    const state=tacticalView(s,p)
    assert.equal(deadlineHint(state,state.players[0]),offset>=0?'ZU SPÄT':'KNAPP')
    run(s,2)
    assert.deepEqual(s.score,offset<0?[1,0]:[0,1])
    assert.equal(p.missions,+(offset<0))
    assert.equal(deadlineHint(s,p),'')
  }
})

test('DE · only the last second of positive slack is tight, CS promises no instant rescue',()=>{
  const s={stage:'live',until:200,t:40},p={task:'Platzieren',total:120,work:20}
  assert.equal(deadlineHint(s,p),'KNAPP')
  s.t--
  assert.equal(deadlineHint(s,p),'')
  s.t=100
  assert.equal(deadlineHint(s,p),'ZU SPÄT')
  p.task='Geisel begleiten'
  assert.equal(deadlineHint(s,p),'')
})

test('CS · loss of escort inside EVAC awards nothing until a live CT takes over',()=>{
  const s=game(4),[a,,b]=s.players
  run(s,300)
  const q=s.civilians[0]
  Object.assign(q,s.map.exit,{leader:a.id})
  a.alive=false;tacticalTick(s)
  assert.equal(q.leader,null)
  assert.equal(s.rescued,0)
  assert.equal(a.cash,800)
  Object.assign(b,s.map.exit)
  send(s,b,{use:true});run(s,24)
  assert.equal(s.rescued,1)
  assert.equal(b.cash,1700)
  assert.equal(s.stage,'live')
})
