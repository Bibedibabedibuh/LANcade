import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame,view} from '../app/games/galaxy/index.mjs'
import {createMatch,tick,standings,finalScores} from '../app/games/galaxy/engine.mjs'

const roster=Array.from({length:3},(_,i)=>({name:'Tester '+i,id:String(i)}))
test('the first mine row signals its actual corridor before contact even at full speed',()=>{
  for(const ship of [0,1,2]){
    const g=createMatch([{...roster[0],ship}],{},60412)
    g.time=10
    const p=g.players[0]
    Object.assign(p,{x:15,y:18,wave:3,scroll:470})
    let seen,gap,spawn
    for(let i=0;i<180;i++){
      tick(g)
      const w=view(p)
      if(w.gap!=null){seen??=i;gap=w.gap}
      if(i===0)assert.equal(w.gap,undefined)
      if(!spawn&&p.wave===4){
        spawn=i
        assert.ok(spawn-seen>=54)
        const mines=p.enemies.filter(e=>e.type==='mine')
        assert.ok(mines.length&&mines.every(e=>Math.abs(gap-e.x)>=66))
      }
      if(i>=seen+24)p.keys={right:true,down:true}
    }
    assert.ok(spawn)
    assert.equal(p.deaths.length,0)
    assert.equal(view(p).gap,undefined)
  }
})
function room(t){
  t.mock.timers.enable({apis:['setInterval']})
  let now=0
  const game=createGame({host:roster[0],clock:()=>now})
  t.after(()=>game.close())
  function join(user){
    const ws=Object.assign(new EventEmitter(),{
      readyState:1,bufferedAmount:0,close(){},send(m){this.frame=JSON.parse(m)},
      command(message){this.emit('message',Buffer.from(JSON.stringify(message)))}
    })
    game.connect(ws,user)
    return ws
  }
  const [host,a,b]=roster.map(join)
  host.command({type:'config',key:'mode',value:'sabotage'})
  host.command({type:'config',key:'difficulty',value:0})
  host.command({type:'start'})
  function step(ms=34){now+=ms;t.mock.timers.tick(34)}
  for(let i=0;i<4;i++)step(800)
  return {host,a,b,step,join}
}
test('sabotage binds to the target on press, even if selection changes within a tick',t=>{
  const {host,a,b,step}=room(t)
  for(const ws of [host,a,b])ws.command({type:'input',keys:['fire']})
  for(let i=0;i<100&&host.frame.world.attack<100;i++)step(160)
  assert.equal(host.frame.world.attack,100)
  host.command({type:'input',keys:['sabotage'],target:'1'})
  host.command({type:'input',keys:[],target:'2'})
  step()
  assert.equal(host.frame.world.outgoing.slot,1)
  assert.equal(a.frame.world.pending.slot,0)
  assert.equal(b.frame.world.pending,undefined)
  step(1000)
  assert.equal(a.frame.world.alert.from,roster[0].name)
  assert.deepEqual(host.frame.rows,a.frame.rows)
  assert.deepEqual(host.frame.rows,b.frame.rows)
})
test('replacement socket stops held fire and accepts first fresh special without replaying it',t=>{
  const {a,step,join}=room(t)
  a.command({type:'input',keys:['fire','special'],specialId:1})
  step()
  assert.ok(a.frame.specialResults[0].launch)
  const resumed=join(roster[1])
  step(150)
  assert.equal(resumed.frame.world.muzzle,0)
  resumed.command({type:'input',keys:['special'],specialId:2})
  step()
  assert.equal(resumed.frame.specialResults[0].reason,'reload')
  assert.equal(resumed.frame.world.fx.filter(f=>f.type==='special').length,1)
})
test('automatic boss teardown gives no kills, points or drops for surviving pods on the last tick',()=>{
  for(const direct of [false,true]){
    const g=createMatch(roster,{mode:'boss',minutes:1},60412)
    g.time=0;tick(g)
    const [p,q]=g.players
    g.time=60-1/60
    q.hp=1;q.bullets.push({id:++q.uid,x:q.x,y:q.y,vx:0,vy:0,t:0})
    for(const e of p.enemies)if(direct||e.type==='core')e.hp=0
    tick(g);tick(g)
    assert.ok(g.finished)
    assert.equal(q.deaths.length,1)
    assert.equal(p.bosses,1)
    assert.equal(p.kills,direct?3:1)
    assert.equal(p.score,direct?5500:4700)
    assert.equal(p.items.length,1)
    assert.equal(finalScores(g)[0].base,p.score)
  }
})
test('all configured respawn delays end at the exact 60 Hz boundary',()=>{
  for(let seconds=1;seconds<=15;seconds++){
    const g=createMatch(roster.slice(0,1),{respawn:seconds},60412)
    g.time=0
    const p=g.players[0]
    p.hp=1;p.bullets.push({id:1,x:p.x,y:p.y,vx:0,vy:0,t:0})
    tick(g)
    const distance=p.distance
    for(let i=1;i<seconds*60;i++){
      tick(g)
      assert.equal(standings(g)[0].dead,Math.ceil((seconds*60-i)/60))
    }
    tick(g)
    assert.equal(p.dead,0)
    assert.equal(p.distance,distance)
    assert.equal(p.hp,100)
    assert.equal(p.safe,1.7)
  }
})
