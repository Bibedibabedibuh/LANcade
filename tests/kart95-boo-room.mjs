// Match Race from countdown to Boo activation. Only the initial game RNG,
// timers and sockets are controlled. Steering and pickup take the room path.
import {test} from 'node:test'
import {EventEmitter} from 'node:events'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {createGame} from '../app/games/kart95/index.mjs'
import {draw} from '../app/games/kart95/random.mjs'
import {GAS,BRAKE,FIRE,LEFT,RIGHT,setExpansions,classicOrder,stolenIcon} from '../app/public/kart95/track.js'

for(const pack of ['classic','horizons'])for(const mirror of [false,true])for(const owner of [0,1])for(const offline of [false,true]){
 test('Boo transfer, '+pack+(mirror?' Mirror':'')+', port '+(owner+1)+', delayed input and '+(offline?'disconnect':'handover'),t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync('out/kart95-snes/boo-'+pack+'.json'))
  const {keys,frames,initial,button}=data.runs.find(a=>a.owner===owner&&a.name===(mirror?'control-cross-middle':'cross-entry'))
  const delay=data.clock-336
  // Recover a starting seed for the idle period before the first pad stream.
  const seed=pack==='classic'?20134:10745
  const rng={seed}
  for(let n=0;n<delay;n++)draw(rng)
  assert.equal(rng.seed,initial[0])
  const buttons={B:GAS,Y:BRAKE,A:FIRE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
  let clock=0,view
  const users=[{id:'one',name:'P1'},{id:'two',name:'P2'}]
  const game=createGame({host:users[0],clock:()=>clock,session:true,broadcastView:s=>{view=s}})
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
  peers[1].command({type:'driver',value:4})
  peers[0].command({type:'driver',value:0})
  for(const [key,value] of Object.entries({track:1,laps:5,cc:1,mirror}))peers[0].command({type:'option',key,value})
  const random=t.mock.method(Math,'random',()=>seed/65536)
  peers[0].command({type:'start'})
  random.mock.restore()
  const {round,tick:start}=state()
  assert.equal(start,-336)
  let shared=0,icons=0,contacts=0
  for(let tick=start;tick<delay+keys.length;tick++){
   clock=(tick-start+.125)*1000/60
   const j=tick-delay
   if(j>=0){
    for(const i of tick%2?[1,0]:[0,1]){
     const value=[...keys[j][i]].reduce((n,k)=>n|buttons[k],0)
     peers[i].command({type:'input',round,seq:tick*2+1,keys:value})
     if(j%4===0||value&FIRE)peers[i].command({type:'input',round,seq:tick*2,keys:value^FIRE})
    }
   }
   t.mock.timers.tick(20)
   const lost=button+6
   if(offline&&j===lost){
    peers[1-owner].close()
    assert.equal(state().players[1-owner].online,false)
   }
   if(offline&&j>=lost&&j<lost+5)continue
   if(j===lost+(offline?5:0)){
    // Neither handover nor reconnect grants an extra shield or resets
    // the stolen item timer. Snapshot the exact kart before reattaching.
    game.watch({send(){}},{id:'spectator'})
    const detached=state().players[1-owner]
    const queued=frames[lost][3-owner][7]
    peers[1-owner]=connect(1-owner)
    const p=state().players[1-owner]
    assert.equal(p.online,true)
    assert.equal(p.stolen,queued)
    assert.deepEqual(p,{...detached,online:true})
   }
   if(j<0)continue
   const s=state()
   if(s.tick!==tick)continue
   assert.equal(peers[0].latest,view)
   assert.equal(peers[1].latest,view)
   shared++
   for(const [i,p] of s.players.entries()){
    const k=frames[j][2+i]
    if(offline&&j>=lost){
     assert.equal(p.ghost||0,k[12])
     if(i!==owner){
      const previous=frames[j-5][2+i]
      assert.equal(p.stolen??-1,previous[6]===0x9000?previous[7]:-1)
     }
     if(p.hudItem===stolenIcon)icons++
     continue
    }
    const point=pack+' '+owner+' slot '+i+' tick '+tick
    assert.ok(Math.abs(p.x/.4+512-k[0])<.00012501,point)
    assert.ok(Math.abs(p.y*(mirror?-1:1)/.4+512-k[1])<.00012501,point)
    assert.equal(p.coins,k[5],point)
    assert.equal(p.ghost||0,k[12],point)
    assert.equal(p.stolen??-1,k[6]===0x9000?k[7]:-1,point)
    assert.equal(p.item,k[6]>>12===12?classicOrder[k[6]&15]:0,point)
    if(p.hudItem===stolenIcon)icons++
    if(p.bump)contacts++
   }
  }
  assert.ok(shared>100&&icons>5&&(offline||contacts>0),[shared,icons,contacts].join(','))
 })
}
