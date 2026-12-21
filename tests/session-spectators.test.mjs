import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import WebSocket from '../app/node_modules/ws/wrapper.mjs'

test('a session seat missed at launch can watch, reconnect and play the next round',async t=>{
  const server=spawn(process.execPath,['app/server.mjs','--test'],{
    cwd:new URL('../',import.meta.url),windowsHide:true
  })
  const sockets=[],errors=[]
  let log=''
  t.after(()=>{
    for(const ws of sockets)ws.terminate()
    server.kill()
  })
  server.stdout.on('data',data=>{log+=data})
  server.stderr.on('data',data=>errors.push(String(data)))
  server.on('error',e=>errors.push(e.message))
  async function until(check){
    for(let i=0;i<500;i++){
      assert.deepEqual(errors,[])
      const value=check()
      if(value)return value
      await wait(20)
    }
    assert.fail('Timeout '+check)
  }
  const url=await until(()=>log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0])
  async function join(name,priority){
    const origin=priority===0?url:url.replace('127.0.0.1','localhost')
    const res=await fetch(origin)
    await res.text()
    const Cookie=res.headers.get('set-cookie').split(';')[0]
    function connect(id){
      const ws=new WebSocket(origin.replace('http','ws')+'/socket/'+id,{origin,headers:{Cookie}})
      sockets.push(ws)
      const c={ws,frames:0,send:m=>ws.send(JSON.stringify(m))}
      ws.on('error',e=>errors.push(e.message))
      ws.on('message',raw=>{
        const m=JSON.parse(raw)
        if(m.type==='error'||m.type==='denied')errors.push(m.message)
        if(m.type==='state')c.frames++
        c[m.type]=m
      })
      return c
    }
    const p=connect('party')
    await until(()=>p.me)
    p.send({type:'name',name})
    await until(()=>p.me.name===name)
    p.series=(action,extra)=>p.send({type:'series',action,key:p.state.series?.key,...extra})
    return {connect,party:p,priority}
  }
  const list=['toyboxtnt','triggerfriends','rohrkrepierer','toyboxtnt']
  const [host,a,b]=await Promise.all([join('Host',0),join('Lena',1),join('Ben',2)])
  const h=host.party
  h.series('create',{list})
  for(const p of [host,a,b]){
    await until(()=>p.party.state?.series?.phase==='pick')
    p.party.series('pick',{priority:p.priority})
  }
  await until(()=>h.state.series.players.length===3)
  for(const [round,game] of list.entries()){
    h.series('start')
    await until(()=>h.state.series.round===round&&h.state.active[game])
    const [player,late]=round%2?[b,a]:[a,b]
    const owner=host.connect(game),peer=player.connect(game)
    await until(()=>owner.state?.state.players.length===2)
    delete h.confirmStart
    owner.send({type:'start',round:0})
    await until(()=>h.confirmStart)
    assert.deepEqual(h.confirmStart.missing,[late.party.me.name])
    h.series('confirmStart',{request:h.confirmStart.request})
    await until(()=>h.state.active[game]?.phase==='running')
    delete late.party.enter
    late.party.send({type:'open',game})
    await until(()=>late.party.enter)
    assert.equal(late.party.enter.watch,true,game)
    // Session auto-entry also connects directly without a watch query.
    const viewer=late.connect(game)
    await until(()=>viewer.frames>=2)
    assert.equal(viewer.state.state.players.some(p=>p.id===late.party.me.id),false)
    if(game==='rohrkrepierer')assert.equal(viewer.welcome.watch,true)
    peer.ws.close()
    await until(()=>peer.ws.readyState===WebSocket.CLOSED)
    const back=player.connect(game)
    await until(()=>back.frames>=2&&h.state.active[game]?.viewerKeys.length===1)
    assert.deepEqual(h.state.active[game].viewerKeys,[late.party.me.portraitKey])
    assert.ok(h.state.active[game].playerIds.includes(player.party.me.id))
    assert.equal(back.welcome.id,player.party.me.id)
    h.series('skip')
    await until(()=>!h.state.active[game])
  }
  assert.equal(h.state.series.phase,'done')
})
