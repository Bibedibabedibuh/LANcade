import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,troops} from '../app/public/thronewars/kingdoms.js'
import {marchTable,marchKinds,marchLabel} from '../app/public/thronewars/march.js'

test('Marschdauer ab Tor stimmt bis zur ersten Angriffsposition oder Wache mit der Simulation überein',t=>{
  let probes=0,worst=0
  for(const [seed,count,teams,shared,side,target] of [
    [7822,12,3,false,8,0], // neighbour
    [7822,12,3,false,9,8], // through the centre
    [7822,12,3,false,0,3], // allied gate
    [7919,12,2,true,0,1],  // central road
    [7919,12,2,true,2,1],  // flanks
    [7919,12,2,true,5,0],
    [105,8,2,true,3,0],
    [431,3,3,false,2,0]
  ])for(const race of [0,1])for(const kind of troops.keys()){
    const slots=formation(count,teams,shared)
    slots[side].race=race
    const w=new War(seed,slots,{duration:360,land:0,grouped:true})
    const p=w.players[side],times=marchTable(w.map,side,p)
    assert.equal(times.has(p.castle),false)
    p.gold=200
    assert.equal(w.command(side,{type:'target',to:target}),undefined)
    assert.equal(w.command(side,{type:'build',kind,plot:0}),undefined)
    while(!w.units.length&&w.tick<210)w.step()
    const [unit]=w.units,start=w.tick
    assert.ok(unit)
    p.plots[0]=null // isolate a single march, including slower siege weapons
    while(!unit.attack&&!unit.guarding&&w.tick<1200)w.step()
    const goal=w.byId.get(target)
    if(goal.team===p.team)assert.ok(unit.guarding)
    else assert.equal(unit.victim,goal)
    const ticks=times.get(target)[kind]
    assert.ok(Math.abs(ticks-(w.tick-start))<=1,[seed,side,target,race,kind,ticks,w.tick-start].join(' / '))
    for(const speed of [1,2]){
      const label=marchLabel(times.get(target),[kind],speed)
      const real=(w.tick-start)/(10*speed)
      worst=Math.max(worst,Math.abs(parseInt(label.slice(1),10)-real))
    }
    probes++
  }
  assert.ok(worst<=0.6)
  t.diagnostic(probes+' Märsche bei 1× und 2× ausgewertet, größte Anzeigeabweichung '+worst.toFixed(2)+' s')
})

test('Ohne Gebäude gilt Infanterie, gemischte Produktion und freie Wachen ergeben eine Spanne',()=>{
  const p={id:0,plots:[null,null,null,null]}
  const state={units:[],reserves:[]},times=[110,130,120,140,200]
  assert.equal(marchLabel(times,marchKinds(p,state),1),'≈11 s')
  assert.equal(marchLabel(undefined,[0],1),'')
  p.plots=[{kind:4},{kind:4},{kind:1},null]
  assert.equal(marchLabel(times,marchKinds(p,state),1),'≈13–20 s')
  state.units=[{0:7,1:0,10:0},{0:8,1:0,10:5}]
  state.reserves=[7,8]
  assert.equal(marchLabel(times,marchKinds(p,state),2),'≈6–10 s')
  state.reserves=[]
  assert.equal(marchLabel(times,marchKinds(p,state),2),'≈7–10 s')
})
