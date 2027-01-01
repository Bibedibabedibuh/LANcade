// Offline smoke test with the user's local cartridge. Pass --bots to measure
// one deterministic hard-bot attempt per level (not a proof of solvability).
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {machine,bootPad} from '../app/public/jumpprix/machine.js'
import {areaFor,travel,castles,forts,points} from '../app/public/jumpprix/territories.js'
import {zones,startZone,zonePad,zoneStep} from '../app/public/jumpprix/zones.js'
import {controller} from '../app/games/jumpprix/bot.mjs'
import {position,gains} from '../app/games/jumpprix/world.mjs'
import {domination} from '../app/games/jumpprix/domination.mjs'

const rom=readFileSync(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
const mod=await WebAssembly.compile(readFileSync('out/jumpprix/wasm/world.wasm'))
const seed=machine(mod,{rom,hash:d=>createHash('sha256').update(d).digest()})
for(let t=1;t<=1990;t++)seed.step(bootPad(t))
const area=areaFor('all')
const rest=r=>r[256]===14&&r[0x13d9]===3
// Compare both halves with the original, uncompleted map before opening exits.
const buildings=r=>[...castles,...forts].map(id=>{
  const [m,x,y]=points[id]
  const tile=0xc800+(m?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15)
  return [id,r[tile-16],r[tile]]
})
const intact=buildings(seed.ram())
startZone(seed.ram(),area)
for(let t=0;t<200&&!rest(seed.ram());t++)zoneStep(seed,area,0)
const fork=()=>machine(mod,{snapshot:seed.memory()})
const home=seed.ram()
assert.ok(rest(home))
assert.deepEqual(buildings(home),intact)
assert.equal(home[0x1f2e],87)
assert.equal(Array.from(home.slice(0x1f02,0x1f11),v=>v.toString(2)).join('').match(/1/g).length,87)
assert.ok(area.ids.every(id=>home[0x1ea2+id]&128))

// Use accelerated walking to traverse the bank 04 graph in the scratch
// console. Pipes share translevel zero, so key positions by tile, not level.
const scratch=fork(),q=scratch.ram(),queue=[home],seen=new Set(),visited=new Set()
const walk=key=>zoneStep({ram:scratch.ram,step:scratch.predict},area,key)
// Assign non-course junctions independently of the pad restrictions. A pipe
// mouth is still on the local map, even when it leads outside the selection.
const names=Object.keys(zones).slice(1)
const areas=names.flatMap(name=>[zones[name],...names.map((_,i)=>areaFor(name,i+1))])
function region(r){
  const m=r[0x1f11],x=r[0x1f1f],y=r[0x1f21]
  const id=r[0xd000+(m?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15)]
  if(!id){
    if(m===2||!m&&y===3)return 'vanilla'
    if(!m&&y===7)return 'twin'
    return (m?y<5:y<20)?'donut':'chocolate'
  }
  return ({40:'island',22:'donut',44:'vanilla',18:'twin',30:'forest',48:'valley',72:'special',77:'special'})[id]||
    (m===6?'star':names.find(name=>zones[name].levels.some(v=>(v[1]??v)===id)))
}
let edges=0
for(const node of queue){
  const x=node[0x1f1f],y=node[0x1f21]
  const tile=(node[0x1f11]?1024:0)+(x>>4)*256+(y>>4)*512+(y&15)*16+(x&15)
  if(seen.has(tile))continue
  seen.add(tile)
  const id=node[0xd000+tile],kind=node[0xc800+tile]
  visited.add(id)
  assert.equal(node[0x1ea2+id]&15,home[0x1ea2+id]&15,'missing return path '+id)
  const keys=[128,64,32,16]
  if([0x82,0x5b,0x5f].includes(kind))keys.push(1)
  for(const key of keys){
    q.set(node)
    walk(key)
    for(let n=0;n<500&&!rest(q);n++)walk(0)
    assert.ok(rest(q),'stuck on '+id+' with key '+key)
    if(x!==q[0x1f1f]||y!==q[0x1f21]||node[0x1f11]!==q[0x1f11]){
      edges++
      const from=region(node),to=region(q)
      assert.ok(from&&to)
      for(const a of areas){
        const includes=name=>a.selected?a.selected.includes(name):a===zones[name]
        if(!includes(from))continue
        const pipeApproach=id===64&&key===32?'twin':id===15&&key===64?'vanilla':to
        const open=includes(pipeApproach)
        const keys=key===1?0x303:key
        assert.equal(zonePad(node,a,keys),open?keys:0,[a.name,a.selected,id,key,from,to].join(' '))
      }
    }
    queue.push(q.slice())
  }
}
assert.deepEqual(area.ids.filter(id=>!visited.has(id)),[])
assert.equal(seen.size,96)
console.log('PASS zone boundaries',edges,'directed connections in',areas.length,'selections')
for(const id of [3,8,20,63,69])assert.equal(visited.has(id),false,'closed node '+id)
{
  const game=fork(),r=game.ram(),step=k=>zoneStep(game,area,k)
  step(travel+3)
  assert.ok(rest(r))
  step(travel+4)
  for(let n=0;n<200&&!rest(r);n++)step(0)
  for(let n=0;n<310&&r[256]!==20;n++)step(n===1?1:0)
  assert.equal(r[0x13bf],4)
  // Return from Donut Ghost House with a secret outcome.
  r[0xdd5]=2;r[0x1de9]=1;r[256]=11
  for(let n=0;n<300;n++)step(0)
  step(16)
  assert.ok(rest(r))
  assert.deepEqual([r[0x1f1f],r[0x1f21],r[0x1ea5],r[0x1ea6]&8,r[0x1f03]&8],[5,10,0,0,0])
}
assert.equal(area.ids.length,70)
console.log('PASS 87 events, all 70 courses reachable without fast travel')
const branches=[[41,20,16,1],[9,8,64,2],[60,63,128,2],[68,69,128,2]]
for(const [id,palace,dir,exit] of [...branches,[43],[37],[11]]){
  const game=fork(),r=game.ram(),step=k=>zoneStep(game,area,k)
  if(palace){
    assert.equal(r.subarray(0xd000,0xd800).includes(palace),false)
    step(travel+palace)
    assert.ok(rest(r))
    assert.equal(r[0x1f1f],home[0x1f1f])
    assert.equal(r[0x1ea2+palace],0)
  }
  step(travel+id)
  for(let n=0;n<200&&!rest(r);n++)step(0)
  if(dir){
    assert.equal(r[0x1ea2+id]&(128/dir),0)
    step(dir)
    assert.ok(rest(r),'closed approach '+id)
  }
  for(let n=0;n<310&&r[256]!==20;n++)step(n===1?1:0)
  assert.equal(r[0x13bf],id)
  assert.equal(r[256],20)
  // Feed the native post-goal state. No controller input to dismiss prompts.
  r[0xdd5]=exit||1;r[0x1de9]=1;r[0x13ce]=1;r[256]=11
  if(!palace)r[0x13ca]=1 // request the normal post-clear save prompt
  for(let n=0;n<180;n++){
    step(0)
    assert.ok(r[256]!==14||r[0x1b87]===0,'unexpected overworld prompt '+id)
  }
  assert.ok(rest(r),'map ready without confirmation '+id)
  if(!palace){
    assert.equal(r[0x13ca],0)
    assert.equal(r[0x1f49+id],home[0x1ea2+id],'save buffer retained '+id)
  }
  assert.equal(r[0x1ea2+id],home[0x1ea2+id])
  assert.deepEqual(r.slice(0x1f02,0x1f11),home.slice(0x1f02,0x1f11))
  if(palace){
    assert.deepEqual([r[0x1f11],r[0x1f1f],r[0x1f21]],points[id])
    assert.equal(r.subarray(0xd000,0xd800).includes(palace),false)
    step(dir)
    assert.ok(rest(r))
  }
}
console.log('PASS palace routes disabled, normal and secret exits, no Save & Continue')
for(const id of area.ids){
  const game=fork(),r=game.ram()
  zoneStep(game,area,travel+id)
  for(let n=0;n<200&&(r[256]!==14||r[0x13d9]!==3);n++)zoneStep(game,area,0)
  assert.ok(rest(r))
  const replay=castles.includes(id)||forts.includes(id)
  if(replay)assert.deepEqual(buildings(r),intact)
  for(let t=0;t<310&&r[256]!==20;t++)zoneStep(game,area,t===1?1:0)
  assert.deepEqual([r[256],r[0x13bf]],[20,id])
  assert.deepEqual([...r.slice(0x1f27,0x1f2b)],[1,1,1,1])
  if(replay){
    // Let the castle intro finish, then leave with Start + Select.
    for(let n=0;n<1000&&!rest(r);n++)zoneStep(game,area,r[0x13d4]?4:n%60===37?8:0)
    assert.ok(rest(r),'return to map '+id)
    assert.deepEqual(buildings(r),intact)
    assert.equal(r[0x1f2e],87)
    assert.deepEqual([...r.slice(0x1f27,0x1f2b)],[1,1,1,1])
    for(let t=0;t<310&&r[256]!==20;t++)zoneStep(game,area,t===1?1:0)
    assert.deepEqual([r[256],r[0x13bf]],[20,id])
    assert.deepEqual([...r.slice(0x1f27,0x1f2b)],[1,1,1,1])
    console.log('Re-entered',id)
  }
}
console.log('Open entrances',area.ids.length)
const audit=process.argv.includes('--bots')
const results=[]
for(const id of audit?area.ids:[42]){
  const game=fork(),r=game.ram(),player=controller(2,area,()=>.46,fork())
  const session=domination('all',{mode:'speed',minutes:15,events:false},()=>.46)
  let a=game.read(Buffer.alloc(198)),entered=false
  const p={id:'bot',online:true,rank:1,difficulty:2}
  const task={id,goal:id===42?'spinCoins':[21,84,88].includes(id)?'key':'exit'}
  for(let t=1;t<=6000;t++){
    zoneStep(game,area,player(r,task))
    const b=game.read(Buffer.alloc(198))
    Object.assign(p,position(b))
    session.tick(t,[p],[[p,a,b,gains(a,b)]])
    if(p.scene==='level'){entered=true;assert.equal(p.level,id)}
    if(p.captures||entered&&p.scene==='map')break
    a=b
  }
  if(p.captures)results.push(id)
  if(audit)console.log(id,p.captures?'PASS':'miss')
}
assert.ok(results.includes(42))
console.log('Bot captures',results.length,results.join(','))
