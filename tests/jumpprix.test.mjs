import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/jumpprix/index.mjs'
import {readFileSync,existsSync} from 'node:fs'
import {loadPack} from '../app/games/jumpprix/pack.mjs'

test('Jump Mania rejects mismatched game data and has no racing fallback',()=>{
  const asset=name=>readFileSync(new URL('../app/jumpprix-pack/'+name,import.meta.url))
  for(const path of ['public/jumpprix/race','games/jumpprix/race.mjs','games/jumpprix/race-room.mjs','public/jumpprix/tracks.js'])
    assert.equal(existsSync(new URL('../app/'+path,import.meta.url)),false,path)
  for(const file of ['world.deflate','start.deflate']){
    assert.throws(()=>loadPack(name=>{
      const data=asset(name)
      if(name===file)data[0]^=1
      return data
    }),/beschädigte Ressource/)
  }
})
test('Figurwahl bleibt eindeutig bei konkurrierenden Wünschen, KI und Spielstart',()=>{
  const [host,user]=roster(2),room=createGame({host,clock:()=>0})
  const peer=u=>{
    const ws=Object.assign(new EventEmitter(),{readyState:1,close(){},send(raw){
      const {state}=JSON.parse(raw)
      if(state)this.state=state
    }})
    room.connect(ws,u)
    return ws
  }
  try{
    const a=peer(host),b=peer(user)
    const send=(ws,m)=>ws.emit('message',Buffer.from(JSON.stringify(m)))
    send(b,{type:'track',track:'wharf'})
    send(a,{type:'track',track:'invalid'})
    assert.equal(a.state.track,undefined)
    send(a,{type:'track',track:'grove'})
    assert.equal(b.state.track,undefined)
    send(a,{type:'bot',action:'fill',level:1})
    send(b,{type:'skin',skin:8})
    send(a,{type:'skin',skin:8})
    assert.equal(a.state.players[1].skin,8)
    assert.notEqual(a.state.players[0].skin,8)
    send(a,{type:'skin',skin:18})
    send(a,{type:'skin',skin:19})
    assert.equal(a.state.players[0].skin,18)
    const cast=a.state.players.map(p=>p.skin)
    assert.equal(new Set(cast).size,12)
    send(a,{type:'start'})
    send(a,{type:'track',track:'forge'})
    assert.equal(b.state.track,undefined)
    assert.deepEqual(b.state.players.map(p=>p.skin),cast)
  }finally{room.close()}
})

const roster=n=>Array.from({length:n},(_,i)=>({id:'h'+i,name:'Gast '+i,avatar:i}))
test('Zonenwahl, Wiederbeitritt, fehlender Spielkern und Hostrechte',()=>{
  class Peer extends EventEmitter{
    readyState=1
    send(data){const m=JSON.parse(data);if(m.state)this.state=m.state}
    msg(m){this.emit('message',Buffer.from(JSON.stringify(m)))}
    close(){this.readyState=3;this.emit('close')}
  }
  let now=0,reports=0
  const [host,user]=roster(2),h=new Peer(),g=new Peer(),back=new Peer()
  const room=createGame({host,clock:()=>now,onResult:()=>reports++})
  try{
    room.connect(h,host);room.connect(g,user);g.msg({type:'start'})
    assert.equal(room.status().phase,'lobby')
    g.msg({type:'zone',zone:'vanilla'})
    assert.equal(h.state.zone,'all')
    h.msg({type:'zone',zone:'vanilla'})
    h.msg({type:'zone',zone:'invalid'})
    g.close();room.connect(back,user)
    assert.equal(back.state.zone,'vanilla')
    h.msg({type:'start'})
    assert.equal(room.status().phase,'lobby')
    assert.equal(reports,0)
  }finally{room.close()}
})

