import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,input} from '../app/games/vectorfall/engine.mjs'
import {costs} from '../app/public/vectorfall/rules.js'
import {planAbility} from '../app/public/vectorfall/abilities.js'
import {powerReadout} from '../app/public/vectorfall/power-ui.js'

function setup(seed=7,t=75,mode='standard'){
  const g=match(Array.from({length:mode==='solo'?1:3},(_,id)=>({id})),{tempo:100,protect:0,sector:-1,mode,events:true},seed)
  while(g.t<t&&!g.done)tick(g)
  return [g,...g.players]
}
function use(g,p){input(g,p,{cmd:'use',tick:g.t,seq:p.seq+1})}

test('Every preview matches the five real commands, including cost and drone target',()=>{
  for(const a of [0,1,2,3,4]){
    const [g,p,q]=a===4?setup(28,230):setup()
    p.ability=a;p.shield=0;p.energy=costs[a]-1;q.energy=71
    if(a===2)p.threat={a:3,at:g.t+80,x:p.x}
    assert.equal(planAbility(g,p).reason,'energy')
    use(g,p)
    assert.equal(p.energy,costs[a]-1)
    p.energy++
    const before=JSON.stringify(g.players)
    const preview=planAbility(g,p)
    assert.equal(preview.reason,'ready')
    assert.equal(JSON.stringify(g.players),before)
    use(g,p)
    assert.equal(p.energy,0)
    if(a===0)assert.equal(planAbility(g,p).reason,'shield')
    if(a===1){assert.equal(p.scan,g.t+240);assert.equal(planAbility(g,p).reason,'scanning')}
    if(a===2)assert.equal(planAbility(g,p).reason,'idle')
    if(a>2){assert.equal(preview.target,q);assert.equal(q.threat.at,preview.at)}
  }
})
test('Unsafe drones, protection, duel, no target and disabled modes explain a refused action',()=>{
  const [g,p,q]=setup()
  q.energy=90;p.energy=100
  function denied(ability,reason){
    p.ability=ability
    assert.equal(planAbility(g,p).reason,reason)
    use(g,p)
    assert.equal(p.energy,100)
  }
  denied(4,'unsafe')
  g.r.protect=15
  denied(3,'protected')
  g.r.protect=0;q.energy=0
  denied(3,'target')
  g.duel=true
  denied(4,'duel')
  g.sudden=true
  denied(1,'mode')
  for(const mode of ['pure','hard']){
    const [game,pilot]=setup(7,50,mode)
    assert.equal(planAbility(game,pilot).reason,'mode')
  }
})
test('Energy HUD shows the amount that actually fits, readiness and a live scan timer, then clears on spectating',()=>{
  const [g,p]=setup(7,75,'solo'),hud=powerReadout(),tr=de=>de
  const elements={},$=id=>elements[id]??={dataset:{},style:{}}
  const text=(id,msg)=>$(id).value=msg
  const s={tick:g.t,players:g.players,settings:g.r}
  function draw(t=g.t,show=true){hud.draw(s,t,p,g.track,k=>k,tr,text,$,show)}
  p.ability=1;p.energy=p.total=100
  hud.update(s,p,{...p,energy:98,total:95},g.track,tr)
  draw()
  assert.equal($('gain').value,'Zelle +2 Energie')
  assert.equal($('powerState').value,'Bereit')
  assert.equal($('costMark').style.left,'35%')
  const old={...p}
  use(g,p)
  hud.update(s,p,old,g.track,tr)
  draw(g.t+66)
  assert.equal($('powerState').value,'Aktiv 3 s')
  draw(g.t+70,false)
  assert.equal($('purpose').value,'')
  assert.equal($('gain').value,'')
  assert.equal($('costMark').hidden,true)
})
