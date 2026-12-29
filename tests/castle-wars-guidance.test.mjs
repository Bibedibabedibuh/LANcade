import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/thronewars/index.mjs'
import {War} from '../app/games/thronewars/war.mjs'
import {balancedLineup,teamTotals} from '../app/public/thronewars/lineup.js'
import {formation,checkSetup} from '../app/public/thronewars/kingdoms.js'
import {firstWave} from '../app/public/thronewars/production.js'

test('Aufstellung behält Sitze und Völker, nur gültige gleich große Teams für 2–12 Plätze',()=>{
  for(let n=2;n<=12;n++)for(let teams=2;teams<=n;teams++)for(const shared of [false,true]){
    const slots=formation(n,teams,shared),seats=slots.map((_,i)=>i%3?{id:i}:null)
    const before=structuredClone(slots)
    const next=balancedLineup(slots,seats,shared)
    assert.deepEqual(slots,before)
    if(n%teams===0){assert.equal(next,undefined);continue}
    assert.ok(next.length>=n&&next.length<=12)
    assert.equal(checkSetup(next),undefined)
    assert.deepEqual(next.slice(0,n).map(s=>s.race),slots.map(s=>s.race))
    const totals=teamTotals(next)
    assert.ok(totals.every(t=>t.hp===totals[0].hp&&t.forts.size===(shared?1:t.places)))
    assert.equal(balancedLineup(next,seats,shared),undefined)
  }
})

test('Manuelle Teams behalten Burgnummern, Bots wechseln vor Menschen',()=>{
  const slots=[7,7,7,2].map(team=>({team,castle:team,race:0}))
  const next=balancedLineup(slots,[{},null,{},{}],true)
  assert.deepEqual(next.map(s=>s.castle),[7,2,7,2])
  assert.deepEqual(teamTotals(next).map(t=>t.hp),[3000,3000])
  slots[1].castle=2
  assert.equal(balancedLineup(slots,[],true),undefined)
})

const game=()=>new War(80,formation(3,3,false),{duration:360,grouped:true,land:0})
test('Beitritt verwirft den Vorschlag. Nur der Host darf die aktuelle Aufstellung ausgleichen',t=>{
  const host={id:1,name:'Test'},room=createGame({host,onChange(){}})
  t.after(()=>room.close())
  function join(user){
    const ws=new EventEmitter()
    ws.readyState=1
    ws.send=raw=>{const m=JSON.parse(raw);ws[m.type]=m}
    room.connect(ws,user)
    ws.command=m=>ws.emit('message',JSON.stringify(m))
    return ws
  }
  const a=join(host)
  a.command({type:'size',count:3})
  const stale=a.room.revision
  const b=join({id:2,name:'Gast'})
  a.command({type:'balance',revision:stale})
  assert.match(a.error.message,/erneut prüfen/)
  b.command({type:'balance',revision:b.room.revision})
  assert.equal(a.room.slots.length,3)
  a.command({type:'balance',revision:a.room.revision})
  assert.equal(b.room.slots.length,4)
  assert.equal(b.room.seats[1].id,2)
  assert.equal(b.room.seats[3],null)
  assert.equal(room.status().readyRevision,1)
})

test('Erste Ausbildung wechselt beim Ausbau zum früher fertigen Platz, endet erst am Tor',()=>{
  const w=game(),p=w.players[0]
  p.gold=500
  assert.equal(firstWave(p,0,w.end).timing,'Bau 5 s → Ausbildung 15 s')
  w.command(0,{type:'build',kind:0,plot:0})
  while(w.tick<50)w.step()
  assert.equal(firstWave(p,w.tick,w.end,2).timing,'Ausbildung 15 s · ≈8 s real')
  w.command(0,{type:'build',kind:1,plot:1})
  while(w.tick<100)w.step()
  w.command(0,{type:'upgrade',plot:0})
  assert.equal(firstWave(p,w.tick,w.end).plot,1)
  assert.match(firstWave(p,w.tick,240).status,/Rundenende/)
  while(w.tick<250)w.step()
  assert.equal(p.firstTrained,250)
  assert.equal(firstWave(p,w.tick,w.end),undefined)
})

test('Vorschau und Flagge erfassen nur die eigenen freien Torwachen',()=>{
  const w=game(),p=w.players[0]
  w.setTarget(p,p.castle)
  w.command(0,{type:'build',kind:0,plot:0})
  while(w.tick<200)w.step()
  const guard=w.units[0]
  for(const props of [{owner:1},{kind:5},{reload:2},{attack:2},{engagedUntil:222},{stunned:223},{hp:0},{to:1}]){
    w.units.push({...guard,...props,id:++w.uid})
  }
  assert.deepEqual(w.flagReserves(p),[guard])
  w.units.push({...guard,id:++w.uid})
  assert.equal(w.flagReserves(p).length,2)
  w.setTarget(p,2)
  assert.equal(p.dispatched,2)
  assert.equal(w.flagReserves(p).length,0)
})
