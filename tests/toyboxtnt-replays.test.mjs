import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {match,tick,input} from '../app/games/toyboxtnt/game.mjs'
import {createGame} from '../app/games/toyboxtnt/index.mjs'

// Keep the normal suite short. Set TOYBOXTNT_REPLAYS=100 for the endurance run.
const repeats=Number(process.env.TOYBOXTNT_REPLAYS??1)
assert(Number.isSafeInteger(repeats)&&repeats>0)
const seats=n=>Array.from({length:n},(_,avatar)=>({id:'s'+avatar,avatar,online:true,name:'Test '+avatar}))

function checkpoint(scene,t,expected,actual){
  for(const key of Object.keys(expected)){
    assert.deepEqual(actual[key],expected[key],
      scene+' · tick '+t+' · '+key+' expected '+JSON.stringify(expected[key])+' got '+JSON.stringify(actual[key]))
  }
}

function kick(scene,beforeCheck){
  const s=match(seats(8).map(p=>({...p,level:2})),1711)
  const starts=s.players.map(p=>[p.x,p.y]).reverse()
  for(const p of s.players)[p.x,p.y]=starts[p.slot]
  // An ordinary kick may reach a tile after it cools. Treating it as a
  // Roller Skate changes the bot's decision on tick 713.
  while(s.phase==='play'&&s.t<3227){
    tick(s)
    if(s.t<712||s.t>714)continue
    beforeCheck?.(s)
    const bombs=s.bombs.map(b=>b.k)
    checkpoint(scene,s.t,{
      'field 113':true,'field 114':false,
      bombs:s.t===712?[97,113,15,112]:[97,113,15,112,32],
      actions:s.t===712?['plant 112']:s.t===713?['plant 32']:[]
    },{
      'field 113':bombs.includes(113),'field 114':bombs.includes(114),bombs,
      actions:s.events.filter(e=>e.t===s.t).map(e=>e.kind+' '+e.k)
    })
  }
  checkpoint(scene,s.t,{t:3227,phase:'pause',places:[6,6,4,1,3,2,4,8],wins:[0,0,0,1,0,0,0,0]},
    {t:s.t,phase:s.phase,places:s.players.map(p=>p.place),wins:s.players.map(p=>p.wins)})
}

function disconnect(scene){
  const [host,guest]=seats(2)
  let now=0
  const room=createGame({host,clock:()=>now})
  const join=user=>{
    const socket=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
      send(data){const m=JSON.parse(data);if(m.state)this.state=m.state},
      close(){this.readyState=3;this.emit('close')},
      command(m){this.emit('message',JSON.stringify(m))}})
    room.connect(socket,user)
    return socket
  }
  try{
    const h=join(host),g=join(guest)
    h.command({type:'mode',mode:'classic'})
    h.command({type:'start'})
    now=3000
    const cmd={type:'input',seed:h.state.seed,round:1,tick:0,seq:7,dir:1,bomb:true}
    g.command(cmd)
    now+=17
    g.close()
    // The room chooses its own seed. Compare ownership and relative position,
    // independent of which of the two equivalent starting seats was assigned.
    const back=join(guest)
    const {w,players}=back.state
    const start=h.state.players[1]
    const field=Math.round(start.x)+w*Math.round(start.y)
    checkpoint(scene,1,{t:1,owner:1,field,dir:-1,laid:1},
      {t:back.state.t,owner:back.state.bombs[0]?.owner,field:back.state.bombs[0]?.k,dir:players[1].dir,laid:players[1].laid})
    g.command({...cmd,seq:8})
    now=3050
    back.close()
    checkpoint(scene,3,{t:3,count:1,laid:1,dir:-1},
      {t:h.state.t,count:h.state.bombs.length,laid:h.state.players[1].laid,dir:h.state.players[1].dir})
  }finally{room.close()}
}

function doubleKO(scene){
  const s=match(seats(2),404,true,'classic')
  // One press per seat and an identical retransmission in each round.
  for(let round=1;round<=3;round++){
    while(s.t<0)tick(s)
    const label=scene+' · round '+round
    for(const p of s.players){
      const m={seed:404,round,tick:0,dir:-1,bomb:true,seq:round}
      assert(input(s,p,m),label)
      assert(!input(s,p,m),label)
    }
    for(let i=1;i<=145;i++)tick(s)
    checkpoint(label,145,{t:145,phase:'pause',hits:2,places:[1,1],wins:[0,0],laid:[round,round]},
      {t:s.t,phase:s.phase,hits:s.events.filter(e=>e.kind==='hit').length,places:s.players.map(p=>p.place),
        wins:s.players.map(p=>p.wins),laid:s.players.map(p=>p.laid)})
    // Only a new round resets the board. The ceremony freezes the last blast.
    const finalFire=[...s.fire.keys()]
    for(let i=0;i<180;i++)tick(s)
    checkpoint(label,'next',{phase:round===3?'finished':'play',round:Math.min(round+1,3),
      bombs:0,fire:round===3?finalFire:[],sums:[round,round],entries:[round,round]},
      {phase:s.phase,round:s.round,bombs:s.bombs.length,fire:[...s.fire.keys()],
        sums:s.players.map(p=>p.sum),entries:s.players.map(p=>p.rounds.length)})
  }
  assert.deepEqual(s.places.flat(),['s0','s1'],scene)
}

for(const [name,replay] of [['1711 reversed',kick],['17 ms reconnect',disconnect],['simultaneous KO',doubleKO]]){
  test('replay '+name+' × '+repeats,()=>{
    for(let i=1;i<=repeats;i++)replay(name+' #'+i)
  })
}

test('a displaced bomb reports the first affected field and tick',()=>{
  assert.throws(()=>kick('1711',s=>{
    if(s.t===713)s.bombs.find(b=>b.k===113).k=114
  }),/tick 713 · field 113 expected true got false/)
})
