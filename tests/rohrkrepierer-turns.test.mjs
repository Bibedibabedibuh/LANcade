import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,input,result} from '../app/games/rohrkrepierer/engine.mjs'
import {presets,defaults,changeRules,turnSeconds,presetIndex} from '../app/public/rohrkrepierer/turn-settings.js'
import {TELEPORT,TEAMS,LIVES,ROULETTE,HZ,NUKE,STRIKE,SQUAD,SHEEP,BANANA,NAPALM,BOUNCE} from '../app/public/rohrkrepierer/rules.js'

const roster=n=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'Seat'+i,online:true}))
const active=g=>g.players[g.turn.slot]
function until(g,ok,limit=2000){
  while(!ok()&&!g.done&&limit-->0)tick(g)
  assert.ok(ok(),JSON.stringify(g.turn))
}
function setup(settings={},n=2){
  const g=match(roster(n),{combat:1,...settings},777)
  g.columns=g.columns.map(()=>[410])
  for(const p of g.players)p.y=410
  until(g,()=>g.turn.stage==='aim')
  return g
}
function send(g,action,changes={},p=active(g)){
  input(g,p,{seq:p.seq+1,turn:g.turn.id,tick:g.tick,weapon:p.weapon,angle:p.angle,dir:0,power:68,action,...changes})
}
function skip(g){
  const id=g.turn.id
  send(g,'pass')
  until(g,()=>g.done||g.turn.id!==id&&g.turn.stage==='aim')
}
test('Turn presets, automatic timers and bounded server settings',()=>{
  assert.equal(defaults.combat,0)
  assert.deepEqual([2,3,4,5,6,8,9,12].map(n=>turnSeconds({turnTime:0},n)),[25,25,20,20,15,15,10,10])
  const s={...defaults}
  for(const [i,preset] of presets.entries()){
    changeRules(s,{turnPreset:i})
    assert.equal(presetIndex(s),i)
    for(const k in preset)assert.equal(s[k],preset[k])
  }
  changeRules(s,{turnDrive:-1,turnTime:999,turnWind:'1',combat:true,turnShots:2.5})
  assert.equal(presetIndex(s),2);assert.equal(s.combat,0)
  assert.equal(setup({turnPreset:2}).wind,0)
})
test('Only the active tank can act, and stale turn inputs cannot fire',()=>{
  const g=setup(),p=active(g),q=g.players.find(x=>x!==p)
  const before=structuredClone(q)
  for(const a of ['pass','down','up','shield','teleport','mode'])send(g,a,{weapon:TELEPORT,angle:34,targetX:1210,dir:1},q)
  assert.deepEqual(q,before)
  send(g,'down',{turn:0});assert.equal(p.since,null)
  send(g,'down',{tick:g.turn.since-1});assert.equal(p.since,null)
  send(g,'down');assert.equal(p.since,g.tick)
  const end=g.turn.until
  until(g,()=>g.tick>=end)
  assert.equal(p.since,null);assert.equal(p.shots,0)
  assert.equal(g.turn.slot,q.slot)
  until(g,()=>g.turn.stage==='aim')
  skip(g)
  send(g,'down',{turn:1})
  assert.equal(p.since,null)
  p.dnf=true;tick(g);assert.ok(g.done)
})
test('Distance in either direction, teleport, shield and escape are separate allowances',()=>{
  const g=setup({turnDrive:2,turnDrops:0}),p=active(g),x=p.x
  for(let i=0;i<270;i++){send(g,undefined,{dir:i<60?1:-1});tick(g)}
  assert.equal(g.turn.distance,0)
  assert.ok(Math.abs(p.x-x)<2*g.L)
  send(g,'shield');assert.equal(p.absorb,25)
  send(g,'teleport',{weapon:TELEPORT,targetX:1200})
  assert.equal(p.x,1200);assert.equal(p.shots,0);assert.equal(g.turn.shots,1)
  p.special=TELEPORT
  send(g,'teleport',{weapon:TELEPORT,targetX:810});assert.equal(p.x,1200)
  send(g,'down',{weapon:0});send(g,'up')
  assert.equal(g.turn.stage,'resolve')
  send(g,'pass');send(g,'down')
  assert.equal(p.since,null);assert.equal(p.shots,1)
  until(g,()=>g.turn.stage==='escape')
  assert.equal(g.turn.distance,g.L)
  send(g,'down');assert.equal(p.since,null)
  skip(g)
  assert.ok(p.shield>g.tick)
  skip(g);assert.equal(p.shield,0)
})
test('Chaos pauses the clock for both volleys and ends after the second',()=>{
  const g=setup({turnPreset:1}),p=active(g)
  for(let i=0;i<2;i++){
    const left=g.turn.until-g.tick
    send(g,'down');send(g,'up')
    assert.equal(g.turn.remaining,left)
    assert.equal(g.turn.shots,1-i)
    until(g,()=>g.turn.stage!=='resolve')
    assert.equal(g.shots.length,0)
    assert.equal(g.turn.stage,i?'escape':'aim')
    if(!i)assert.equal(g.turn.until-g.tick,left)
  }
  assert.equal(p.shots,2)
})
test('Delayed strikes, bouncing weapons, squads and all submunitions finish before retreat',()=>{
  for(const w of [2,5,NUKE,STRIKE,SQUAD,SHEEP,BANANA,BOUNCE]){
    const g=setup({turnDrops:0}),p=active(g)
    p.special=w
    send(g,'down',{weapon:w});send(g,'up')
    assert.equal(g.turn.stage,'resolve')
    if(w===SHEEP||w===BANANA)send(g,'trigger',{shot:g.shots[0].id})
    until(g,()=>g.turn.stage!=='resolve')
    assert.equal(g.shots.length+g.zones.length+g.squads.length,0)
    if(w===STRIKE)assert.ok(g.tick>180)
  }
})
test('Napalm damage is capped per tank and ends on the owner’s next turn',()=>{
  const g=setup(),p=active(g),q=g.players.find(a=>a!==p)
  g.zones=[{w:NAPALM,x:q.x,y:q.y,start:g.tick,end:g.end,left:40,right:40,owner:p.slot}]
  for(let i=0;i<360;i++)tick(g)
  assert.equal(q.hp,68)
  skip(g);skip(g);assert.equal(g.zones.length,0)
})
test('Team order, full-round wind, supplies, roulette and fixed scoring rounds',()=>{
  for(const mode of [0,TEAMS,ROULETTE]){
    const g=setup({mode,turnRounds:5,turnPreset:1},6)
    const wind=g.wind
    assert.ok(g.packs.length>0)
    const order=g.turn.order
    if(mode===TEAMS)for(let i=1;i<order.length;i++)assert.notEqual(g.players[order[i]].team,g.players[order[i-1]].team)
    if(mode===ROULETTE)g.nextRoll=NUKE
    for(let i=0;i<30;i++){
      if(i<6)assert.equal(g.wind,wind)
      if(i===6){
        assert.notEqual(g.wind,wind)
        if(mode===ROULETTE)assert.ok(g.players.every(p=>p.weapon===NUKE))
      }
      assert.equal(g.turn.number,1+Math.floor(i/6))
      skip(g)
    }
    assert.ok(g.done)
    assert.equal(result(g.players).participants.length,6)
  }
})
test('Flood resolves lives matches, and dropouts skip remaining turns',()=>{
  const g=setup({mode:LIVES,turnFlood:5},3)
  const q=g.players.find(p=>p!==active(g))
  q.dnf=true
  for(let i=0;i<60&&!g.done;i++){assert.notEqual(g.turn.slot,q.slot);skip(g)}
  assert.ok(g.done&&g.turn.number>=5)
  assert.deepEqual(result(g.players).dnfIds,[q.id])
})
test('All bot levels finish Tactical, Chaos and Blitz with bounded turns',()=>{
  for(const turnPreset of [0,1,2]){
    const g=match(roster(4).map((p,i)=>({...p,bot:i%3})),{combat:1,turnPreset,turnRounds:5},100+turnPreset)
    until(g,()=>g.done,40000)
    assert.ok(g.players.every(p=>p.shots>0))
    assert.ok(g.players.every(p=>p.shots<=5*presets[turnPreset].turnShots))
  }
})
