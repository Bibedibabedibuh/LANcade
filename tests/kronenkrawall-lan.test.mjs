import test from 'node:test'
import assert from 'node:assert/strict'
import {partyClients} from './party-clients.mjs'

test('Clan Wars shares one battlefield between twelve human seats and a spectator',async t=>{
 const {join,until}=await partyClients(t,{exe:process.env.LANCADE_TEST_EXE})
 const game='kronenkrawall',host=await join('Test 0',0)
 const users=[host,...await Promise.all(Array.from({length:12},(_,i)=>join('Test '+(i+1),i+1)))]
 const h=host.party,room=()=>h.state.active[game]
 h.send({type:'open',game})
 await until(room)
 const a=host.connect(game)
 await until(()=>a.state)
 a.send({type:'settings',round:0,minutes:10,protect:0})
 a.send({type:'hero',round:0,hero:2})
 a.send({type:'bot',round:0,action:'fill'})
 await until(()=>a.state.state.players.length===12)
 const clients=[a]
 for(const user of users.slice(1,12)){
  const c=user.connect(game);clients.push(c)
  await until(()=>c.welcome)
  assert.ok(!c.welcome.watch)
 }
 await until(()=>room().ready?.players.length===12)
 assert.ok(a.state.state.players.every(p=>p.bot==null))
 const spectator=users[12].connect(game)
 await until(()=>spectator.welcome)
 assert.ok(spectator.welcome.watch||spectator.welcome.watching)
 h.send({type:'readyAll',game,key:room().ready.key})
 await until(()=>room().ready.all)
 a.send({type:'start',round:0})
 const all=[...clients,spectator]
 await until(()=>all.every(c=>c.state?.state.phase==='running'&&c.state.state.t>=.25))
 assert.ok(a.state.state.players.every(p=>p.progress===0&&p.base.length===1))
 for(const [i,k] of [2,1,3,4,0].entries()){
  for(const c of clients)c.send({type:'action',seq:i+1,round:1,...(k?{cmd:'build',k,x:2+i*4,y:2}:{cmd:'train',k,n:5})})
  await until(()=>all.every(c=>c.state.state.players.every(p=>p.progress===i+1)))
 }
 for(const c of clients.slice(0,2))c.send({type:'action',cmd:'march',seq:6,round:1,edge:1,order:0,to:12,troops:[5,...Array(11).fill(0)]})
 await until(()=>all.every(c=>c.state.state.groups.length===2))
 assert.deepEqual(spectator.state.state.groups,a.state.state.groups)
 for(const [i,c] of clients.entries())c.send({type:'action',cmd:'build',seq:7,round:1,k:i%2?8:19,x:2,y:7})
 await until(()=>all.every(c=>c.state.state.players.every((p,i)=>p.stage===1&&p.built.includes(i%2?8:19))))
 for(const c of clients)c.send({type:'action',cmd:'build',seq:8,round:1,k:5,x:7,y:7})
 await until(()=>all.every(c=>c.state.state.players.every(p=>p.stage===2&&p.built.includes(5))))
 // Split infantry and archers across opposite flanks, then recall both.
 const leader=clients[2]
 leader.send({type:'action',cmd:'train',seq:9,round:1,k:2,n:3})
 await until(()=>all.every(c=>c.state.state.players[2].reserve[2]===3))
 const troops=[3,0,2,...Array(9).fill(0)],drops=troops.map((_,k)=>k===2?67:1)
 leader.send({type:'action',cmd:'march',seq:10,round:1,to:3,edge:1,order:4,troops,drops})
 const deployed=c=>c.state.state.groups.filter(u=>u[1]===2&&u[2]===3)
 await until(()=>all.every(c=>deployed(c).length===2))
 for(const c of all){
  assert.deepEqual(deployed(c).map(u=>[u[3],u[5],u[6],u[11]]),[[0,-1,1,0],[2,28,11,2]])
  assert.equal(c.state.state.raids.find(r=>r.i===2&&r.to===3).sent,5)
 }
 leader.send({type:'action',cmd:'return',seq:11,round:1,to:3})
 await until(()=>all.every(c=>deployed(c).every(u=>u[9])))
 await until(()=>a.state.state.players[0].gold>=220&&a.state.state.players[0].wood>=170)
 a.send({type:'action',cmd:'up',x:13,y:13,seq:9,round:1})
 await until(()=>all.every(c=>c.state.state.players[0].age===2),1500)
 a.send({type:'action',cmd:'skill',seq:10,round:1})
 await until(()=>all.every(c=>c.state.state.players[0].mana>=35&&c.state.state.players[0].skill>0&&c.state.state.guards.some(u=>u[1]===0&&u[13]===1)))
 a.send({type:'action',cmd:'spell',k:1,to:0,x:5,y:6,seq:11,round:1})
 await until(()=>all.every(c=>c.state.state.fields.length===1))
 const field=a.state.state.fields[0]
 assert.deepEqual([field.k,field.i,field.to,field.level,field.x,field.y],[1,0,0,1,5,6])
 for(const c of all)assert.deepEqual(c.state.state.fields[0],field)
 await until(()=>all.every(c=>c.state.state.guards.some(u=>u[1]===0&&u[14]===2)))
 a.send({type:'action',cmd:'march',seq:12,round:1,to:13,order:0,edge:1,heroPoint:41,troops:Array(12).fill(0)})
 const wizard=c=>c.state.state.groups.find(u=>u[1]===0&&u[14]===2)
 await until(()=>all.every(c=>wizard(c)&&!c.state.state.guards.some(u=>u[1]===0)))
 for(const c of all)assert.deepEqual(wizard(c),wizard(a))
 a.send({type:'action',cmd:'heroReturn',seq:13,round:1,to:13})
 await until(()=>all.every(c=>wizard(c)?.[9]===1))
 await until(()=>all.every(c=>c.state.state.guards.some(u=>u[1]===0&&u[14]===2)&&!wizard(c)),1500)
 assert.equal(a.state.state.speed.time,600)
 assert.equal(room().count,12)
 h.send({type:'close',game})
 await until(()=>!room())
})
