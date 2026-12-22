// Full controller approach through the room, followed by a socket
// replacement while the first driver spins, is flattened or returns to full size.
import {test} from 'node:test'
import {EventEmitter} from 'node:events'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {createGame} from '../app/games/kart95/index.mjs'
import {GAS,BRAKE,FIRE,LEFT,RIGHT,DRIFT,setExpansions} from '../app/public/kart95/track.js'

for(const pack of ['classic','horizons'])for(const mirror of [false,true])for(const name of ['hop7','resume','held','moving']){
 test('Lightning '+name+', '+pack+(mirror?' Mirror':'')+', stale input, spectator and handover',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const crush=name==='held'||name==='moving'
  const data=JSON.parse(readFileSync('out/kart95-snes/'+(crush?'crush-':'lightning-')+pack+'.json'))
  const sample=data.cases.find(c=>c.name===name)
  const keys=data.keys.concat(sample.keys),frames=data.frames.concat(sample.frames)
  const button=data.keys.length+(crush?sample.end:sample.delay)
  const seed=data.initial[0]
  const buttons={B:GAS,Y:BRAKE,A:FIRE,r:DRIFT,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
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
  for(const [key,value] of Object.entries({track:0,laps:5,cc:1,mirror}))peers[0].command({type:'option',key,value})
  const random=t.mock.method(Math,'random',()=>seed/65536)
  peers[0].command({type:'start'})
  random.mock.restore()
  const {round,tick:start}=state()
  assert.equal(start,-336)
  let shared=0,spins=0,growth=0,crushed=0
  for(let tick=start;tick<keys.length;tick++){
   clock=(tick-start+.125)*1000/60
   const j=tick
   if(j>=0){
    for(const i of tick%2?[1,0]:[0,1]){
     const value=[...keys[j][i]].reduce((n,k)=>n|buttons[k],0)
     peers[i].command({type:'input',round,seq:tick*2+1,keys:value})
     if(j%4===0||value&FIRE)peers[i].command({type:'input',round,seq:tick*2,keys:value^FIRE})
    }
   }
   t.mock.timers.tick(20)
   if(j===button+(name==='resume'?1092:24))peers[0]=connect(0)
   if(j<0)continue
   const s=state()
   if(s.tick!==tick)continue
   assert.equal(peers[0].latest,view)
   assert.equal(peers[1].latest,view)
   shared++
   for(const [i,p] of s.players.entries()){
    const k=frames[j][i],point=pack+' '+name+' slot '+i+' tick '+tick
    assert.ok(Math.abs(p.x/.4+512-k[0])<.00012501,point)
    assert.ok(Math.abs(p.y*(mirror?-1:1)/.4+512-k[1])<.00012501,point)
    assert.equal(p.coins,k[8],point)
    assert.equal(p.mini||0,k[26],point)
    assert.equal(!!p.lightningSpin,k[19]===26,point)
    assert.equal(p.crush?.phase||0,k[34]||0,point)
    if(p.crush)crushed++
    if(p.lightningSpin)spins++
    if(p.shellWait)growth++
   }
  }
  assert.ok(shared>500&&spins>15&&(!crush||crushed>30)&&(name!=='resume'||growth>4),[shared,spins,growth,crushed].join(','))
 })
}
