// Both actual game sockets and the watcher use the server's JSON path.
// Only the transport and timer are virtual. Inputs cross in opposite
// orders, stale packets follow newer ones and a client rejoins at the line.
import {test} from 'node:test'
import {EventEmitter} from 'node:events'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {createGame} from '../app/games/kart95/index.mjs'
import {GAS,BRAKE,LEFT,RIGHT,DRIFT,setExpansions} from '../app/public/kart95/track.js'

for(const pack of ['classic','horizons'])for(const mirror of [false,true])for(const stripe of [false,true]){
 test((stripe?'Contact on line, ':'Photo finish, ')+pack+(mirror?' Mirror':'')+', late packets, watcher and rejoin',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync('out/kart95-snes/'+(stripe?'stripe-':'photo-')+pack+'.json'))
  const group=data.groups[Number(mirror)]
  const {input,frames}=group.cases.find(c=>c.name===(stripe?'one-contact0':mirror?'control-v0':'y1'))
  const first=frames[input.length-1][0][13]-1
  assert.equal(first,stripe?Number(mirror):mirror?0:1)
  const buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT,r:DRIFT}
  let clock=0,report,view
  const users=[{id:'one',name:'P1'},{id:'two',name:'P2'}]
  const game=createGame({host:users[0],clock:()=>clock,session:true,
    onResult:v=>{assert.equal(report,undefined);report=v},broadcastView:s=>{view=s}})
  t.after(()=>game.close())
  function connect(i){
   const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,close(){this.emit('close')},
     send(s){this.latest=s},command(m){this.emit('message',JSON.stringify(m))}})
   game.connect(ws,users[i])
   return ws
  }
  const peers=[connect(0),connect(1)]
  const state=()=>JSON.parse(view).state
  game.watch({send(){}},{id:'spectator'})
  peers[1].command({type:'driver',value:group.profiles[1]+4})
  peers[0].command({type:'driver',value:group.profiles[0]})
  peers[0].command({type:'option',key:'laps',value:5})
  peers[0].command({type:'option',key:'mirror',value:mirror})
  peers[0].command({type:'start'})
  const {round,tick:start}=state()
  assert.equal(start,-336)
  const keys=group.keys.concat(input)
  const finish=keys.length-1
  let shared=0
  for(let tick=start;tick<=finish+390;tick++){
   clock=(tick-start+.125)*1000/60
   if(tick>=0){
    for(const i of tick%2?[1,0]:[0,1]){
     const sequence=keys[tick]?.[i]??'BYr'
     const value=[...sequence].reduce((n,k)=>n|buttons[k],0)
     peers[i].command({type:'input',round,seq:tick*2+1,keys:value})
     if(tick%4===0)peers[i].command({type:'input',round,seq:tick*2,keys:value^GAS})
    }
   }
   t.mock.timers.tick(20)
   if(tick===finish+3){
    const closing=peers[first]
    closing.close()
    peers[first]=connect(first)
    assert.equal(state().players[first].online,true)
   }
   if(tick>=finish+3){
    assert.equal(peers[0].latest,view)
    assert.equal(peers[1].latest,view)
    const s=state()
    if(s.tick===tick)shared++
    const a=s.players[first],b=s.players[1-first]
    assert.equal(a.rank,1)
    assert.equal(b.rank,2)
    assert.equal(a.winnerDriver,a.driver)
    assert.equal(b.winnerDriver,a.driver)
    assert.equal(a.duelTime,b.duelTime)
    const ref=frames[input.length-1+Math.min(s.tick-finish,336)]
    assert.equal(Math.round(a.finish*10),ref[first][15])
    assert.equal(Math.round(b.finish*10),ref[1-first][15])
    for(const [i,p] of s.players.entries()){
     assert.equal(p.coins,ref[i][8])
     if(s.tick-finish>336)continue
     // index.mjs rounds world units to four decimals, i.e. half a
     // quantum is 0.00005 / 0.4 map pixels before floating point noise.
     assert.ok(Math.abs(p.x/.4+512-ref[i][0])<=.000125+1e-9)
     assert.ok(Math.abs(p.y*(mirror?-1:1)/.4+512-ref[i][1])<=.000125+1e-9)
    }
    assert.equal(a.duelAge,s.tick-finish)
    assert.equal(b.duelAge,s.tick-finish)
   }
  }
  assert.ok(shared>=120)
  assert.equal(state().phase,'finished')
  assert.deepEqual(report.places,[[users[first].id],[users[1-first].id]])
  assert.deepEqual(report.dnfIds,[])
 })
}
