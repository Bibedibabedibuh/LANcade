import test from 'node:test'
import assert from 'node:assert/strict'
import {tacticalMatch,tacticalTick,tacticalView} from '../app/games/triggerfriends/tactics.mjs'
import {match,tick,view} from '../app/games/triggerfriends/game.mjs'
import {report,contact,teamCall,updateComms} from '../app/games/triggerfriends/bot-radio.mjs'
import {botLines} from '../app/public/triggerfriends/bot-lines.js'
import {recordings} from '../app/public/triggerfriends/sound-bank.js'

const squad=()=>Array.from({length:6},(_,i)=>({id:'s'+i,name:'Bot '+i,level:i<2?null:1,team:i%2,avatar:i,online:true}))
const game=(mode=3)=>tacticalMatch(squad(),32,0,{mode,buyTime:5,winTarget:1})
function advance(s,n){
  for(let i=0;i<n;i++)tacticalTick(s)
}
test('Both teams have independent synchronized exchanges, no enemy or spectator leak',()=>{
  for(const mode of [3,4]){
    const s=game(mode),[ct,t]=s.players
    advance(s,449)
    assert.equal(teamCall(s,ct),undefined)
    advance(s,1)
    const a=tacticalView(s,ct).botCall,b=tacticalView(s,t).botCall
    assert(a&&b)
    assert.deepEqual(Object.keys(a).sort(),['at','id','key'])
    assert.notEqual(a.id,b.id)
    assert.deepEqual(tacticalView(s,s.players[2]).botCall,a)
    assert.equal(tacticalView(s).botCall,undefined)
    assert.equal(s.players.find(p=>p.id===a.id).team,0)
    assert.equal(s.players.find(p=>p.id===b.id).team,1)
    advance(s,120)
    const reply=teamCall(s,ct)
    assert(reply&&reply.id!==a.id&&reply.key.startsWith('ack'))
    assert(botLines[reply.key])
    assert(recordings.includes('bot/'+botLines[reply.key][0]))
  }
})
test('No reply from a fallen bot or to an abandoned call. Mission radio takes precedence',()=>{
  const s=game(),[ct]=s.players
  advance(s,450)
  const first=teamCall(s,ct)
  assert(first)
  s.players[4].alive=false
  s.t+=120;updateComms(s)
  assert.equal(teamCall(s,ct),undefined)
  s.t+=400
  report(s,s.players[2],'help');updateComms(s)
  assert(teamCall(s,ct))
  s.radio={t:s.t,text:'Bomb planted'}
  updateComms(s);assert.equal(teamCall(s,ct),undefined)
  s.t+=160;updateComms(s)
  assert.equal(teamCall(s,ct),undefined)
})
test('A bot never replies to itself. Quiet periods, stale messages and priorities',()=>{
  const s=game(),[ct,,bot]=s.players
  advance(s,300)
  s.t+=180
  s.players[4].alive=false
  report(s,bot,'contact');report(s,bot,'help');updateComms(s)
  const line=teamCall(s,ct)
  assert(['help','help2','takingFire'].includes(line.key))
  s.t+=30;report(s,bot,'down');updateComms(s)
  assert.equal(teamCall(s,ct),line)
  s.t+=100;updateComms(s);assert.equal(teamCall(s,ct),undefined)
  s.t+=300;updateComms(s);assert.equal(teamCall(s,ct),undefined)
  contact(s,bot,[s.players[1]])
  updateComms(s)
  assert.equal(teamCall(s,ct).key,'carrier')
})
test('Arcade team and cooperative games only, no free-for-all radio',()=>{
  for(const mode of [0,1,2])for(const teams of [0,1]){
    const s=match(squad(),15,0,0,{mode,teams})
    s.t=1
    const [listener,other,bot]=s.players
    report(s,bot,'help');tick(s)
    const line=view(s,listener).botCall
    if(mode===2||teams)assert.equal(line?.id,bot.id)
    else assert.equal(line,undefined)
    if(mode!==2)assert.equal(view(s,other).botCall,undefined)
    assert.equal(view(s).botCall,undefined)
  }
})
