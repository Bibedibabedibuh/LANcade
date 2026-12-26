import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/kart95/index.mjs'
import {collectLine} from '../app/games/kart95/coin-line.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {threats,closestDuel} from '../app/public/kart95/race-feedback.js'
import {tracks} from '../app/public/kart95/track.js'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {classicItems,FIRE} from '../app/public/kart95/track.js'
import {equip} from '../app/games/kart95/items.mjs'
installPacks('app/kart95-packs',new Map())
function race(n=2,mode='race',preset='custom',track=0){const r=makeRace(Array.from({length:n},(_,id)=>({id,driver:id,profile:0,online:true,bot:id>1?1:null})),{track,mode,cc:1,laps:3,preset,enabled:classicItems});r.tick=-1;return r}
function tick(r,k=0,b=0){step(r,new Map([[0,{keys:k}],[1,{keys:b}]]))}

function shot(item){
  const r=race(),[p,q]=r.players
  Object.assign(q,{x:p.x,y:p.y-36,s:p.s+36})
  equip(p,item);equip(q,item===12?15:2);tick(r,FIRE)
  return {r,p,q}
}
test('Both reds can be blocked on warning. The horn breaks a locked spiny.',()=>{
  for(const item of [6,17,12]){
    const {r,p,q}=shot(item)
    let alert
    for(let i=0;i<60&&!alert;i++){
      alert=threats(r.objects,q,r.road)[0]
      if(!alert)tick(r)
    }
    assert.ok(alert)
    assert.equal(alert.blue,item===12)
    if(alert.blue)assert.ok(alert.horn&&alert.eta===50)
    assert.equal(threats(r.objects,p,r.road).length,0)
    for(let i=0;i<65&&q.parryTick==null;i++)tick(r,0,FIRE)
    assert.ok(q.parryTick>0)
    assert.equal(q.itemHit,undefined)
    assert.equal(threats(r.objects,q,r.road).length,0)
    assert.equal(q.item,0)
  }
})
test('Approach estimates reject other stretches, moving away, broken and expired shells',()=>{
  const p={n:2,x:0,y:0,s:80,dir:0,v:0}
  const o={kind:17,target:2,life:100,x:-42,y:2,s:38,vx:640,vy:0}
  const read=props=>threats([{...o,...props}],p,{})
  assert.equal(read()[0].side,1)
  assert.equal(read({y:-2})[0].side,-1)
  for(const patch of [{s:-300},{vx:-640},{flight:0},{life:0},{x:-65,s:15}])assert.deepEqual(read(patch),[])
})
test('A shell keeps the item-only guard through recovery and 36 ticks. Lightning cannot chain.',()=>{
  const {r,p,q}=shot(17)
  for(let n=0;n<200&&q.itemGuard!==35;n++)tick(r)
  assert.equal(q.itemGuard,35)
  assert.equal(q.shield,0)
  equip(p,21);tick(r,FIRE)
  assert.ok(!q.mini&&!q.shockPending)
  for(let n=0;n<34;n++)tick(r)
  assert.equal(q.itemGuard,0)
  equip(p,21);tick(r,FIRE)
  assert.ok(q.mini&&q.itemGuard===36)
})
test('Original preset and battle do not extend item immunity',()=>{
  for(const r of [race(2,'race','snes'),race(2,'arena','custom',20)]){
    const [p,q]=r.players
    equip(p,21);tick(r,FIRE)
    assert.ok(!q.itemGuard)
  }
})
test('One optional line per actual course and mirror, collected individually and once per lap',()=>{
  let count=0
  for(const [track,t] of tracks.entries())if(!t.arena)for(const mirror of [false,true]){
    const r=makeRace([0,1].map(id=>({id,driver:id,profile:0,online:true})),
      {track,mode:'race',mirror,preset:'custom',coinLine:true,enabled:classicItems,cc:1,laps:3})
    const [p,q]=r.players
    const {coins,s}=r.line
    assert.equal(coins.length,3)
    p.coins=8;r.tick=100
    for(const coin of coins){
      const tile=r.road.surface(coin.x,coin.y)
      assert.ok(tile>=64&&tile<80)
      Object.assign(p,coin,{s})
      collectLine(r)
    }
    assert.equal(p.coins,10)
    assert.equal(p.linePrize,100)
    assert.equal(p.turbo,30)
    assert.ok(!q.lineMask)
    r.tick++;p.coins=0
    collectLine(r)
    assert.equal(p.coins,0)
    p.lap++;p.s+=r.road.length
    collectLine(r)
    assert.equal(p.coins,1)
    count++
  }
  assert.equal(count,220)
  const {change,settings}=roomRules(false)
  assert.ok(change('coinLine',true))
  change('preset','snes')
  assert.ok(!settings.coinLine)
  change('preset','custom')
  assert.ok(settings.coinLine)
})
test('The automatic camera follows the chaser of the closest live pair',()=>{
  const a={s:110},b={s:50},c={s:49}
  assert.deepEqual(closestDuel([a,c,{s:49,finish:0},{s:50,dnf:true},b]),{driver:c,rival:b})
  assert.equal(closestDuel([a,{...b,online:false}]).driver,a)
})
for(const session of [false,true])test('Rematch validates round, host, readiness and session '+session,t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  let now=0,state,gates=0,approved=true
  const host={id:'a',name:'A'}
  const game=createGame({host,session,clock:()=>now,broadcastView:data=>state=JSON.parse(data).state,
    beforeStart(ws,start){gates++;if(approved)start()}})
  t.after(()=>game.close())
  function join(user){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(){},close(){}})
    game.connect(ws,user)
    return msg=>ws.emit('message',JSON.stringify(msg))
  }
  const send=join(host),peer=join({id:'b',name:'B'})
  send({type:'option',key:'laps',value:1})
  send({type:'option',key:'coinLine',value:true})
  send({type:'start'})
  const {round,players,settings}=state
  for(let n=0;n<180&&state.phase==='running';n++){now+=1000;t.mock.timers.tick(17)}
  assert.equal(state.phase,'finished')
  const request={type:'rematch',round,mirror:true}
  peer(request);send({...request,round:0})
  assert.equal(gates,1)
  approved=false;send(request)
  assert.equal(state.phase,'finished')
  approved=true;send(request)
  if(session){
    assert.equal(gates,1)
    assert.equal(state.phase,'finished')
    return
  }
  assert.equal(gates,3)
  assert.equal(state.round,round+1)
  assert.equal(state.phase,'running')
  assert.deepEqual(state.settings,{...settings,mirror:true})
  assert.deepEqual(state.players.map(p=>p.driver),players.map(p=>p.driver))
  assert.ok(state.tick<0&&state.line)
})
