import test from 'node:test'
import assert from 'node:assert/strict'
import {domination} from '../app/games/jumpprix/domination.mjs'
import {collectionLimit,ticks} from '../app/public/jumpprix/contest.js'
import {guidance,explainFinish} from '../app/public/jumpprix/target.js'
import {disciplines} from '../app/public/jumpprix/territories.js'

function arena(rule='speed',id=42){
  const game=domination('all',{mode:'speed',minutes:3,events:false},()=>.5)
  const players=['A','B','C'].map((seat,skin)=>({id:seat,skin,scene:'level',level:id,rank:1,points:0,room:1,online:true}))
  const {match}=game,site=match.sites[id]
  site.rule=rule
  players[2].difficulty=2
  const tick=(t,seats=[],exit=false)=>game.tick(t,players,seats.map(p=>[p,{}, {},{exit}]))
  return {game,players,match,site,tick}
}
const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]
test('Three concurrent finishes use one record, one bonus and one ghost in all six orders',()=>{
  for(const held of [false,true])for(const bonus of [false,true]){
    const results=orders.map(order=>{
      const {tick,players,match,site}=arena('speed',37)
      const [a,b,c]=players
      if(held){
        tick(1,[a]);tick(501,[a],true)
        a.scene='map';tick(502,[a]);a.scene='level'
      }
      if(bonus)match.event={kind:'rush',bonus:20,until:990,targets:[37]}
      tick(601,[a]);tick(621,[b]);tick(641,[c])
      tick(900,order.map(i=>players[i]),true)
      assert.equal(site.owner,'C')
      assert.equal(site.best.time,260)
      assert.equal(match.history.length,held?2:1)
      assert.equal(match.history[0].points,(held?35:50)+(bonus?20:0))
      assert.equal(a.lastFinish.status,'outpaced')
      assert.equal(b.lastFinish.status,'outpaced')
      assert.equal(c.captures,1)
      a.scene='map';tick(901,[a]);a.scene='level';tick(902,[a])
      assert.equal(a.ghost.skin,c.skin)
      return {site,history:match.history,players}
    })
    for(const result of results)assert.deepEqual(result,results[0])
  }
})

test('Tied leaders leave free and occupied sites unchanged, including the first castle bonus',()=>{
  for(const held of [false,true]){
    const {tick,players,site,match}=arena('speed',37)
    const [a,b,c]=players
    if(held){tick(1,[a]);tick(501,[a],true)}
    tick(530,[b,c]);tick(600,[b,c],true)
    assert.equal(site.owner,held?'A':undefined)
    assert.equal(site.best?.time,held?501:undefined)
    assert.equal(match.history.length,+held)
    for(const p of [b,c]){
      assert.equal(p.lastFinish.status,'tie')
      assert.equal(p.personal[37].time,71)
      assert.equal(p.points,0)
      assert.match(explainFinish('speed',p.lastFinish).reason,held?/Besitz bleibt/:/weiter frei/)
    }
    tick(601,[b,c],true)
    assert.equal(match.history.length,+held)
    if(!held){tick(620,[a]);tick(700,[a],true);assert.equal(a.points,50)}
  }
})

test('Equal adjusted times break on raw time only between concurrent challengers',()=>{
  const {tick,players,site}=arena()
  const [a,b,c]=players
  tick(1,[a]);tick(501,[a],true)
  c.rank=3
  tick(602,[c])
  b.rank=1
  tick(602+ticks(3),[b]);tick(1001,[c,b],true)
  assert.equal(site.owner,'B')
  assert.equal(b.lastFinish.attempt.credit,0)
  assert.equal(c.lastFinish.attempt.credit,3)
  assert.match(explainFinish('speed',c.lastFinish).reason,/Ohne Abzug/)
  const x=arena()
  const [owner,attacker]=x.players
  x.tick(1,[owner]);x.tick(501,[owner],true)
  attacker.rank=3
  x.tick(600,[attacker]);x.tick(1100+ticks(3),[attacker],true)
  assert.equal(x.site.owner,'A')
  assert.match(explainFinish('speed',attacker.lastFinish).reason,/Zeitgleich/)
})

test('A higher score outranks two faster finishes',()=>{
  for(const order of orders){
    const {game,players}=arena('coins',21)
    const c=players[2]
    const rows=order.map(i=>[players[i],{}, {},{coins:i+1,exit:true}])
    game.tick(1,players,[[c,{}, {},{}]])
    game.tick(80,players,rows)
    assert.equal(game.match.sites[21].owner,c.id)
    assert.equal(game.match.history.length,1)
    assert.match(explainFinish('coins',c.lastFinish).reason,/3 Münzen gegen 2/)
  }
})

test('Different sites settle independently with history in deterministic map order',()=>{
  for(const order of orders){
    const {tick,players,match,site}=arena()
    const [a,b,c]=players
    a.level=37
    tick(1,[c]);tick(80,[a,b])
    tick(100,order.map(i=>players[i]),true)
    assert.equal(site.owner,b.id)
    assert.equal(match.sites[37].owner,a.id)
    assert.deepEqual(match.history.map(h=>h.id),[37,42])
  }
})

test('A capture invalidates an ongoing attack immediately even without new input',()=>{
  const {tick,players,site}=arena()
  const [a,b,c]=players
  tick(1,[a]);tick(501,[a],true);tick(502,[b,c])
  assert.ok(c.run.credit>0&&c.ghost)
  tick(550,[b],true)
  assert.equal(c.run.credit,0)
  assert.equal(c.ghost,undefined)
  tick(551,[c],true)
  assert.equal(site.owner,'B')
  assert.equal(c.lastFinish.reference.time,49)
  assert.equal(c.lastFinish.attempt.credit,0)
  assert.match(explainFinish('speed',c.lastFinish).reason,/1 Tick langsamer/)
})

test('Final targets survive the inclusive last tick and later input cannot change the result',()=>{
  for(const offset of [-1,0,1]){
    const {tick,players,match}=arena()
    const [a]=players
    tick(match.end-ticks(120))
    const original=match.event
    a.level=original.targets[0]
    tick(match.end-100,[a])
    tick(match.end+offset,[a],true)
    if(offset<0)tick(match.end)
    assert.equal(match.event,original)
    assert.equal(match.done,true)
    assert.equal(match.history.length,offset>0?0:1)
    assert.equal(a.lastFinish?.bonus,offset>0?undefined:30)
    const prior=structuredClone(players)
    tick(match.end+2,players,true)
    assert.deepEqual(players,prior)
  }
})

test('All nine disciplines show preview, live requirement and final comparison',()=>{
  for(const rule of Object.keys(disciplines)){
    const {players,match,site}=arena(rule)
    const p=players[0],state={t:100,players,match}
    const value=['boss','speed','ride'].includes(rule)?0:2
    assert.match(guidance(state,p,42).reward,/Frei/)
    Object.assign(site,{owner:'B',best:{time:601,value},since:1})
    assert.match(guidance(state,p,42).action,/unter/i)
    p.run={id:42,start:1,credit:0,value,flawless:true}
    p.mounted=true
    const guide=guidance(state,p,42)
    assert.ok(guide.action&&!JSON.stringify(guide).includes('undefined'))
    const report={status:'miss',attempt:{value,time:602},reference:site.best}
    assert.match(explainFinish(rule,report).reason,/1 Tick/)
    if(rule==='ride'){
      p.mounted=false
      assert.match(guidance(state,p,42).details.join(' '),/zu Fuß/)
      site.best.value=1
      assert.match(guidance(state,p,42).action,/Yoshi fehlt/)
      assert.match(explainFinish(rule,report).reason,/Vorrang/)
      assert.match(explainFinish(rule,report).detail,/Zu Fuß/)
    }
  }
})

test('Coin comparison, frozen collection, event eligibility and final margin use actual ticks',()=>{
  const {players,match,site}=arena('coins')
  const p=players[0],state={t:ticks(46),players,match}
  Object.assign(site,{owner:'B',best:{time:ticks(48),value:23},since:1})
  match.event={kind:'stars',targets:[42],bonus:20}
  p.run={id:42,start:1,credit:2,value:22,flawless:true}
  let g=guidance(state,p,42)
  assert.match(g.action,/Noch 1/)
  assert.match(g.details.join(' '),/50,00 s oder 24/)
  assert.match(g.progress,/Aktuell 22 Münzen/)
  assert.match(g.duration,/Abzug −2 s · Gewertet/)
  assert.match(g.reward,/55/)
  p.run.flawless=false
  state.t=ticks(52)
  g=guidance(state,p,42)
  assert.match(g.action,/24 Münzen/)
  assert.match(g.reward,/kein Bonus/)
  state.t=1+collectionLimit
  assert.equal(guidance(state,p,42).closed,false)
  state.t++
  assert.equal(guidance(state,p,42).closed,true)
  assert.match(guidance(state,p,42).progress,/Sammelstopp/)
  p.run.value=24
  assert.match(guidance(state,p,42).action,/Vorsprung/)
})
