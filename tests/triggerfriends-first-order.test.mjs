import test from 'node:test'
import assert from 'node:assert/strict'
import {tacticalMatch as match,tacticalTick as tick,tacticalView as view,tacticalInput as input} from '../app/games/triggerfriends/tactics.mjs'
import {assignment,starterOffers} from '../app/public/triggerfriends/first-order.js'
import {equipment,available} from '../app/public/triggerfriends/operations.js'

const roster=Array.from({length:12},(_,i)=>({id:'s'+i,team:i%2,name:'Test'+i,avatar:i,online:true}))
const play=(mode=3,arena=0)=>match(roster,172,arena,{mode,buyTime:5,switchAt:1})
function send(s,p,data){
  input(s,p,{seed:s.seed,tick:s.t,seq:p.seq+1,x:0,y:0,a:p.a,...data})
}
function advance(s,n){for(let i=0;i<n;i++)tick(s)}
const basket=p=>JSON.stringify([p.cash,p.kit,p.armor,p.helmet,p.guns,p.utility,p.order,p.starter])

for(const mode of [3,4])test('First assignment and three legal packages on all five maps with 12 players, mode '+mode,()=>{
  for(let arena=0;arena<5;arena++){
    const s=play(mode,arena)
    for(const [i,p] of s.players.entries()){
      const state=view(s,p),self=state.players[i]
      const order=assignment(state,self,'F / LB')
      assert.match(order,mode===4?p.role?/Bewache/:/EVAC/:!p.role?/Entschärfen/:state.carrier===p.id?/Platzieren/:/Decke/)
      if(!p.role||p.id===state.carrier)assert(order.includes('F / LB'))
      const options=starterOffers(state,self)
      assert.deepEqual(options.map(o=>o.items),[[6,9],[10],mode===3&&!p.role?[7,9]:[21]])
      const quote=options[arena%3]
      send(s,p,quote)
      assert.equal(p.cash,800-quote.price)
      assert.deepEqual(p.order,quote.items)
      assert.deepEqual(starterOffers(s,p),[])
      const before=basket(p)
      send(s,p,quote)
      send(s,p,options[1-arena%2])
      assert.equal(basket(p),before)
      assert.equal(view(s,p).players[i].starter,true)
      assert.equal(view(s,s.players[(i+1)%12]).players[i].starter,undefined)
    }
  }
})

test('No partial order when an offer is forged, expired, changed, or already owned',()=>{
  const s=play(),[ct,t]=s.players,[vest,,kit]=starterOffers(s,ct)
  function reject(p,order){
    const before=basket(p)
    send(s,p,order)
    assert.equal(basket(p),before)
  }
  reject(t,kit)
  for(const action of ['starter:1:800:6,7','starter:1:800:7,7','starter:1:800:7,9,10','starter:1:800:4'])reject(ct,{action})
  ct.cash=700
  reject(ct,vest)
  ct.cash=800
  ct.utility.push(9)
  reject(ct,vest)
  ct.utility=[]
  ct.armor=100
  reject(ct,vest)
  ct.armor=0
  send(s,ct,{action:'buy10'})
  reject(ct,kit)
  s.t=s.until-1
  const [last]=starterOffers(s,ct)
  tick(s)
  reject(ct,last)
  s.until=s.t+1
  tick(s)
  advance(s,180)
  assert.equal(s.round,2)
  assert.equal(ct.role,1)
  assert.equal(ct.cash,800)
  reject(ct,vest)
  assert(!starterOffers(s,ct).some(o=>o.items.includes(7)))
  assert.match(assignment(s,t,'E'),/Entschärfen/)
  send(s,t,starterOffers(s,t)[2])
  send(s,t,{action:'buy10'})
  assert.deepEqual(t.order,[7,9])
  send(s,t,{action:'replace:2:9:10'})
  assert.deepEqual(t.utility,[10])
  assert.deepEqual(t.order,[7,10])
  assert.equal(t.cash,0)
})

test('Prices, duplicate utility, retained equipment and small balances',()=>{
  const s=play(),p=s.players[0]
  for(let mask=0;mask<64;mask++)for(const cash of [0,199,200,350,399,400,599,600,799,800,16000]){
    Object.assign(p,{cash,armor:mask&1?100:10,kit:!!(mask&2),helmet:!!(mask&4),utility:[8,9,10].filter((_,i)=>mask&(8<<i))})
    for(const {items,price} of starterOffers(s,p)){
      assert.equal(new Set(items).size,items.length)
      assert(items.every(k=>available(s,p,k)))
      assert.equal(price,items.reduce((sum,k)=>sum+equipment[k].price,0))
      assert(price<=cash)
    }
  }
  assert.equal(assignment({mode:1},p,'E'),'')
  assert.equal(assignment(s,null,'E'),'')
})

test('Only the actor sees the cause of an interrupted action, for at most 1.5 seconds',()=>{
  for(const [data,reason] of [[{x:1,use:true},'Bewegung'],[{fire:true,use:true},'Schuss'],[{},'Losgelassen']]){
    const s=play(),p=s.players[1]
    advance(s,300)
    Object.assign(p,s.targets[0])
    send(s,p,{use:true});advance(s,5)
    assert.equal(p.work,5)
    send(s,p,data);tick(s)
    assert.equal(p.work,0)
    assert.equal(view(s,p).players[1].interruption.reason,reason)
    assert.equal(view(s,s.players[3]).players[1].interruption,undefined)
    assert.equal(view(s,null).players[1].interruption,undefined)
    send(s,p,{});advance(s,90)
    assert.equal(view(s,p).players[1].interruption,undefined)
  }
})

test('Restart after losing a hostage target, then complete without a stale warning',()=>{
  const s=play(4),p=s.players[0],q=s.civilians[0]
  advance(s,300)
  Object.assign(p,{x:q.x,y:q.y})
  send(s,p,{use:true});advance(s,5)
  p.x+=4;tick(s)
  assert.equal(p.interruption.reason,'Ziel verloren')
  p.x=q.x
  send(s,p,{use:true});advance(s,24)
  assert.equal(q.leader,p.id)
  assert.equal(p.interruption,null)
  assert.equal(p.work,0)
})
