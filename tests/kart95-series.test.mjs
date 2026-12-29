import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {roomRules,randomCourses} from '../app/games/kart95/room-rules.mjs'
import {createGame} from '../app/games/kart95/index.mjs'
import {tracks,cupFor,cupBoardMs,lanCupOrder,courseVoteMs,courseDrawMs,selectableCourse} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
test('Series validation and random pools exclude arenas and exhaust all tracks before repeating',()=>{
  const {settings,change}=roomRules(false)
  assert.ok(change('mode','series',1))
  assert.equal(settings.seriesCount,4)
  for(const n of [1,0,81,1.5,'3',null])assert.equal(change('seriesCount',n),false)
  for(const n of [2,17,80])assert.ok(change('seriesCount',n))
  assert.equal(change('seriesPick','voting'),false)
  assert.equal(change('seriesPack','missing'),false)
  assert.equal(roomRules(true).change('mode','series',1),false)
  for(const [pack,count] of [['classic',20],['horizons',20],['super-circuit',20],['deluxe',30],['all',90]]){
    assert.ok(change('seriesPack',pack))
    const draw=randomCourses(pack)
    let last
    for(let i=0;i<3;i++){
      const list=Array.from({length:count},draw)
      assert.notEqual(last,list[0])
      assert.equal(new Set(list).size,count)
      assert.ok(list.every(n=>tracks[n]&&!tracks[n].arena&&(pack==='all'||pack===cupFor(n).pack)))
      last=list.at(-1)
    }
  }
})

test('Original GBA races and arenas remain selectable, Classic copies retain inactive indices',()=>{
  const {settings,change}=roomRules(false)
  assert.ok(change('track',48))
  for(let i=68;i<88;i++){
    assert.ok(tracks[i].name.startsWith('SNES '))
    assert.equal(change('track',i),false)
    assert.equal(settings.track,48)
  }
  assert.ok(change('mode','arena',2))
  for(let i=88;i<92;i++)assert.ok(change('track',i))
  assert.ok(change('mode','race',2))
  assert.equal(settings.track,48)
})

function series(t,pick,count,bots=0,humans=2){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  let now=0,state
  const reports=[],clients=[],starts=[]
  const host={id:'host',name:'Host'}
  const game=createGame({host,clock:()=>now,onStart:ids=>starts.push(ids),onResult:r=>reports.push(r),broadcastView:data=>{state=JSON.parse(data).state}})
  t.after(()=>game.close())
  function join(i){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
      send(raw){if(raw.startsWith('{"type":"state"'))this.latest=JSON.parse(raw).state},
      close(){this.readyState=3;this.emit('close')}})
    clients[i]=ws
    game.connect(ws,i?{id:'p'+i,name:'Driver '+i}:host)
  }
  for(let i=0;i<humans;i++)join(i)
  const send=(i,msg)=>clients[i].emit('message',JSON.stringify(msg))
  const option=(key,value)=>send(0,{type:'option',key,value})
  for(const [k,v] of Object.entries({format:1,mode:'series',seriesCount:count,seriesPick:pick,seriesPack:'super-circuit',
    track:5,laps:1,enabled:0,mirror:true,bonusAwards:false}))option(k,v)
  send(1,{type:'option',key:'seriesCount',value:3})
  for(let i=0;i<bots;i++)send(0,{type:'bot',action:'add',level:1})
  send(0,{type:'start'})
  function advance(ms){now+=ms;t.mock.timers.tick(ms)}
  function finish(){
    for(let i=0;i<420&&!state.next&&state.phase==='running';i++)advance(1000)
    assert.ok(state.next||state.phase==='finished')
    for(const ws of clients)if(ws.readyState===1)assert.deepEqual(ws.latest,state)
    return state
  }
  return {advance,finish,send,join,clients,reports,starts,get state(){return state},
    handover(){host.id='p1';game.leaderChanged()}}
}
test('Only host can pick after standings, even after reconnect. Six heats can cross pack boundaries',t=>{
  const order=[5,24,48,92,35,3]
  const r=series(t,'host',order.length)
  let previous
  for(const [heat,track] of order.entries()){
    const s=r.state
    assert.equal(s.settings.mode,'series')
    assert.equal(s.settings.seriesCount,order.length)
    assert.equal(s.settings.track,track)
    assert.equal(s.settings.mirror,true)
    assert.equal(s.heat,heat)
    assert.equal(s.attempts,null)
    assert.ok(!s.cutAt)
    assert.equal(r.reports.length,0)
    if(previous){
      assert.deepEqual(s.cup,previous.cup)
      assert.deepEqual(s.players.map(p=>p.gridRank),previous.players.map(p=>p.rank))
    }
    const choose=(i,track,round=s.round)=>r.send(i,{type:'seriesTrack',track,round})
    const after=r.finish()
    previous=after
    assert.equal(after.cup.reduce((sum,c)=>sum+c.points,0),27*(heat+1))
    if(!after.next)break
    choose(0,0)
    assert.equal(r.state.round,s.round)
    r.advance(cupBoardMs+30000)
    assert.equal(r.state.pickTrack,true)
    if(!heat){
      r.clients[0].close();r.join(0)
      assert.equal(r.clients[0].latest.pickTrack,true)
      assert.deepEqual(r.clients[0].latest.cup,after.cup)
    }
    choose(1,1);choose(0,68);choose(0,20);choose(0,tracks.length);choose(0,'3');choose(0,3,s.round-1)
    assert.equal(r.state.round,s.round)
    choose(0,order[heat+1]);choose(0,0)
    assert.equal(r.state.round,s.round+1)
  }
  assert.equal(r.state.heat,5)
  assert.equal(r.state.phase,'finished')
  assert.equal(r.reports.length,1)
  const sorted=r.state.players.slice().sort(lanCupOrder(r.state.cup))
  assert.deepEqual(r.reports[0].places,sorted.map(p=>[p.id]))
  r.send(0,{type:'lobby'})
  assert.equal(r.state.settings.track,5)
  assert.equal(r.state.phase,'lobby')
})
test('Automatic series announces the draw to everyone and ends after the requested number of races',t=>{
  const r=series(t,'random',2)
  const first=r.state.settings.track
  assert.equal(cupFor(first).pack,'super-circuit')
  const board=r.finish()
  assert.equal(board.pickTrack,false)
  assert.notEqual(board.nextTrack,first)
  assert.equal(cupFor(board.nextTrack).pack,'super-circuit')
  r.advance(cupBoardMs)
  assert.equal(r.state.settings.track,board.nextTrack)
  assert.equal(r.state.heat,1)
  assert.equal(r.finish().phase,'finished')
  assert.equal(r.reports.length,1)
})

test('A handover at the track picker changes who may start the next race',t=>{
  const r=series(t,'host',2)
  const {round,cup}=r.finish()
  r.advance(cupBoardMs)
  r.handover()
  assert.equal(r.clients[1].latest.hostId,'p1')
  assert.equal(r.state.pickTrack,true)
  r.send(0,{type:'seriesTrack',round,track:3})
  assert.equal(r.state.round,round)
  r.send(1,{type:'seriesTrack',round,track:24})
  assert.equal(r.state.settings.track,24)
  assert.deepEqual(r.state.cup,cup)
})

test('Open choice counts once without a ticket, including opening ballot and reconnect',t=>{
  const r=series(t,'vote',2,1)
  const round=r.state.round
  r.send(1,{type:'seriesAbstain',round:round-1})
  assert.ok(!r.state.ballot.entries[1].abstained)
  r.send(1,{type:'seriesAbstain',round})
  r.clients[1].close();r.join(1)
  assert.equal(r.clients[1].latest.ballot.entries[1].abstained,true)
  r.send(1,{type:'seriesVote',round,track:24})
  r.advance(courseVoteMs-1)
  assert.equal(r.state.ballot.winner,null)
  r.send(0,{type:'seriesVote',round,track:48})
  assert.equal(r.state.ballot.entries[1].track,null)
  assert.equal(r.state.ballot.winner,0)
  assert.equal(r.state.nextTrack,48)
  r.advance(courseDrawMs)
  r.finish()
  r.advance(cupBoardMs)
  for(const i of [0,1])r.send(i,{type:'seriesAbstain',round:r.state.round})
  assert.equal(r.state.ballot.winner,-1)
  const pick=r.state.nextTrack
  assert.ok(selectableCourse(pick)&&!tracks[pick].arena)
  r.advance(courseDrawMs)
  assert.equal(r.state.settings.track,pick)
})
test('Twelve voters keep duplicate proposals and each open choice closes one seat',t=>{
  const r=series(t,'vote',2,0,12)
  const round=r.state.round
  for(const i of [1,6]){
    r.send(i,{type:'seriesVote',round,track:24})
    r.send(i,{type:'seriesAbstain',round})
  }
  for(let i=0;i<12;i++){
    assert.equal(r.state.ballot.winner,null)
    r.send(i,{type:'seriesAbstain',round})
    r.send(i,{type:'seriesAbstain',round})
  }
  assert.ok([1,6].includes(r.state.ballot.winner))
  assert.equal(r.state.ballot.entries.filter(e=>e.track===24).length,2)
  assert.equal(r.state.nextTrack,24)
  for(const ws of r.clients)assert.deepEqual(ws.latest.ballot,r.state.ballot)
})
test('Series vote takes one ticket per active human, survives rejoin and locks a shared draw',t=>{
  const r=series(t,'vote',3,1)
  const opening=r.state
  assert.equal(opening.ballot.raceNumber,1)
  assert.equal(opening.tick,undefined)
  assert.equal(opening.ballot.entries.length,2)
  r.send(1,{type:'seriesVote',round:opening.round,track:87})
  assert.equal(r.state.ballot.entries[1].track,null)
  r.send(1,{type:'seriesVote',round:opening.round,track:24})
  r.clients[1].close();r.join(1)
  assert.equal(r.clients[1].latest.ballot.entries[1].track,24)
  r.send(0,{type:'start'})
  r.send(0,{type:'seriesVote',round:opening.round,track:48})
  const selected=r.state.nextTrack
  assert.equal(selected,[48,24][r.state.ballot.winner])
  r.advance(courseDrawMs-1)
  assert.deepEqual(r.starts,[])
  r.advance(1)
  assert.deepEqual(r.starts,[['host','p1']])
  assert.equal(r.state.settings.track,selected)
  assert.equal(r.state.heat,0)
  assert.ok(r.state.tick<0)
  assert.equal(r.state.cup.length,3)
  assert.ok(r.state.cup.every(c=>c.points===0))
  const {round,cup}=r.finish()
  const vote=(player,track,number=round)=>r.send(player,{type:'seriesVote',track,round:number})
  vote(0,8)
  r.advance(cupBoardMs)
  assert.equal(r.state.ballot.raceNumber,2)
  assert.deepEqual(r.state.ballot.entries,[{id:'host',track:null},{id:'p1',track:null}])
  vote(1,20);vote(1,-1);vote(0,'0');vote(0,2,round-1)
  r.send(0,{type:'seriesTrack',track:3,round})
  assert.ok(r.state.ballot.entries.every(e=>e.track===null))
  vote(1,0);vote(1,4)
  r.clients[1].close()
  r.join(1)
  assert.equal(r.clients[1].latest.ballot.entries[1].track,0)
  vote(0,48)
  const draw=r.state
  assert.ok([0,1].includes(draw.ballot.winner))
  assert.equal(draw.nextTrack,[48,0][draw.ballot.winner])
  vote(1,6)
  for(const client of r.clients)assert.deepEqual(client.latest.ballot,draw.ballot)
  r.advance(courseDrawMs)
  assert.equal(r.state.settings.track,draw.nextTrack)
  assert.deepEqual(r.state.cup,cup)
  assert.equal(r.state.ballot,undefined)
  r.finish()
  r.advance(cupBoardMs)
  assert.equal(r.state.ballot.raceNumber,3)
  vote(0,24)
  assert.equal(r.state.ballot.entries[0].track,null)
  vote(0,24,round+1);vote(1,24,round+1)
  assert.equal(r.state.nextTrack,24)
  assert.deepEqual(r.state.ballot.entries.map(e=>e.track),[24,24])
  r.advance(courseDrawMs)
  assert.equal(r.finish().phase,'finished')
  assert.equal(r.state.ballot,undefined)
  assert.equal(r.reports.length,1)
  assert.equal(r.starts.length,1)
})
for(const first of [true,false])for(const partial of [true,false])test('Player selection timeout before race '+(first?1:2)+' with '+(partial?'one':'no')+' ticket',t=>{
  const r=series(t,'vote',2)
  if(!first){
    for(const i of [0,1])r.send(i,{type:'seriesVote',round:r.state.round,track:5})
    r.advance(courseDrawMs)
    r.finish()
    r.advance(cupBoardMs)
  }
  const {round}=r.state
  if(partial)r.send(1,{type:'seriesVote',round,track:24})
  r.advance(courseVoteMs-1)
  assert.equal(r.state.ballot.winner,null)
  r.advance(1)
  const track=r.state.nextTrack
  assert.equal(r.state.ballot.winner,partial?1:-1)
  if(partial)assert.equal(track,24)
  assert.ok(tracks[track]&&!tracks[track].arena)
  r.advance(courseDrawMs)
  assert.equal(r.state.settings.track,track)
  assert.equal(r.state.heat,first?0:1)
})
test('Leaving during the opening ballot removes the vacant seat before the countdown',t=>{
  const r=series(t,'vote',2,1)
  r.send(0,{type:'seriesVote',round:r.state.round,track:0})
  r.send(1,{type:'leave'})
  r.advance(courseDrawMs)
  assert.deepEqual(r.starts,[['host']])
  assert.equal(r.state.cup.length,2)
  assert.equal(r.state.players.length,2)
  assert.equal(r.state.settings.track,0)
})
test('Leaving before voting cannot block the remaining driver',t=>{
  const r=series(t,'vote',2)
  for(const i of [0,1])r.send(i,{type:'seriesVote',round:r.state.round,track:5})
  r.advance(courseDrawMs)
  const {round}=r.finish()
  r.advance(cupBoardMs)
  r.send(0,{type:'seriesVote',round,track:0})
  r.send(1,{type:'leave'})
  assert.equal(r.state.nextTrack,0)
  r.advance(courseDrawMs)
  assert.equal(r.state.heat,1)
})
