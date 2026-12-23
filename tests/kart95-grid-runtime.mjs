import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {partyClients} from './party-clients.mjs'
import ready from './ready-players.cjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {botKeys} from '../app/games/kart95/race.mjs'
import {course,FIRE} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const exe=resolve('runtime/LANcade.exe')
const deadline=process.env.KART_DEADLINE==='1'
for(const track of [0,24])for(const mirror of [false,true]){
  const laps=mirror&&!deadline?3:1
  test('Runtime grid '+track+' mirror '+mirror, {timeout:240000},async t=>{
    const {join,until}=await partyClients(t,{exe})
    const all=await Promise.all(Array.from({length:13},(_,i)=>join('Grid'+i,i)))
    const host=all[0].party
    host.send({type:'open',game:'kart95'})
    await until(()=>host.state.active.kart95)
    const seats=all.slice(0,12),rooms=seats.map(c=>c.connect('kart95'))
    await until(()=>host.state.active.kart95.ready?.players.length===12)
    const audience=all[12].connect('kart95?watch=1')
    const view=()=>audience.state?.state
    await until(()=>view()?.players.length===12&&rooms.every(c=>c.welcome))
    const settings={track,laps,mirror,cc:2,enabled:1<<18}
    for(const [key,value] of Object.entries(settings))rooms[0].send({type:'option',key,value})
    await until(()=>Object.entries(settings).every(([k,v])=>view().settings[k]===v))
    await ready('kart95',seats,until)
    const road=course(track,mirror,'race')
    const reference=new Map(),history=rooms.map(()=>new Map()),finished=new Map()
    const ids=rooms.map(c=>c.welcome.id),progress=new Map()
    assert.equal(new Set(ids).size,12)
    let failure,rejoin=-1,offline,back,star=false,final,limit
    const outages=new Map()
    function monitor(room,i){
      let seq=0,previous=-1
      room.ws.on('message',raw=>{
        if(failure||final&&i<0)return
        try{
          const {type,state:s}=JSON.parse(raw)
          if(type!=='state'||s.phase==='lobby')return
          assert.ok(s.revision>previous)
          previous=s.revision
          const digest=createHash('sha256').update(raw).digest('hex')
          if(i>=0){
            history[i].set(s.revision,digest)
            const p=s.players.find(q=>q.id===ids[i])
            if(p.finish==null&&s.tick>=0&&s.phase==='running'&&room.ws.readyState===1){
              const keys=botKeys({...p,bot:1},{tick:s.tick,settings:s.settings,road})|(p.item?FIRE:0)
              room.send({type:'input',round:s.round,seq:++seq,keys})
              if(seq%15===0)room.send({type:'input',round:s.round,seq:seq-1,keys:0})
            }
            return
          }
          reference.set(s.revision,digest)
          limit??=s.end
          assert.equal(s.players.length,12)
          assert.deepEqual(new Set(s.players.map(p=>p.id)),new Set(ids))
          if(deadline&&s.tick>=100&&!outages.size){
            for(const i of [1,2]){
              outages.set(i,{closed:s.revision})
              rooms[i].ws.close()
            }
          }
          for(const [i,out] of outages){
            const p=s.players.find(q=>q.id===ids[i])
            if(!p.online&&!out.offline){
              out.offline=s.revision
              out.tick=s.tick
            }
            if(p.dnf){
              assert.equal(i,2)
              assert.equal(p.rank,null)
              assert.equal(p.online,false)
              out.dnf??=s.revision
            }
            if(!out.joined&&out.offline&&(i===1?s.tick-out.tick>=480:p.dnf)){
              out.joined=s.revision
              rooms[i]=seats[i].connect('kart95')
              monitor(rooms[i],i)
            }
            if(i===1&&out.joined&&p.online)out.back??=s.revision
          }
          for(const p of s.players){
            if(deadline&&p.id===ids[2]&&p.dnf)continue
            assert.ok(!p.dnf)
            if(p.star>0)star=true
            assert.equal(p.lap,p.splits.length)
            const prev=progress.get(p.id)
            if(prev){
              assert.deepEqual(p.splits.slice(0,prev.lap),prev.splits)
              if(p.lap===prev.lap)assert.equal(p.last,prev.last)
              else{
                assert.equal(p.lap,prev.lap+1)
                // The public clock advances by 16.6 ms per simulation step.
                const crossing=Math.round(p.last/16.6)
                assert.equal(p.last,166*crossing/10)
                assert.ok(prev.tick<crossing&&crossing<=s.tick)
                assert.equal(p.splits.at(-1),10*(Math.floor(p.last/10)-Math.floor(prev.last/10)))
              }
            }
            progress.set(p.id,{tick:s.tick,lap:p.lap,last:p.last,splits:p.splits})
            if(p.finish==null){
              assert.ok(p.lap<laps)
              assert.ok(!finished.has(p.id))
              continue
            }
            assert.equal(p.lap,laps)
            assert.equal(p.finish,p.last)
            assert.equal(p.splits.reduce((a,b)=>a+b,0),Math.floor(p.finish/10)*10)
            assert.equal(p.best,Math.min(...p.splits))
            const result=[p.finish,p.rank,p.splits]
            if(finished.has(p.id))assert.deepEqual(result,finished.get(p.id))
            else finished.set(p.id,result)
            if(!deadline&&rejoin<0&&s.phase==='running'){
              rejoin=ids.indexOf(p.id)
              rooms[rejoin].ws.close()
            }
          }
          if(rejoin>=0){
            const p=s.players.find(q=>q.id===ids[rejoin])
            if(!p.online&&!offline){
              offline=s.revision
              rooms[rejoin]=seats[rejoin].connect('kart95')
              monitor(rooms[rejoin],rejoin)
            }else if(p.online&&offline&&!back)back=s.revision
          }
          if(s.phase==='finished')final=s
        }catch(e){failure=e}
      })
    }
    rooms.forEach(monitor)
    monitor(audience,-1)
    rooms[0].send({type:'start'})
    while(!final){
      const rev=view()?.revision
      await until(()=>failure||final||view()?.revision>rev)
      if(failure)throw failure
    }
    await until(()=>failure||history.every(rows=>rows.has(final.revision)))
    if(failure)throw failure
    if(deadline){
      assert.ok(outages.get(1)?.back<final.revision)
      assert.ok(outages.get(2)?.dnf<final.revision)
      assert.deepEqual(final.players.filter(p=>p.dnf).map(p=>p.id),[ids[2]])
      for(const [i,out] of outages){
        assert.equal(rooms[i].welcome.id,ids[i])
        out.firstReceived=[...history[i].keys()].find(rev=>rev>out.joined)
        assert.ok(out.firstReceived<final.revision)
      }
    }else assert.ok(star&&offline&&back&&back<final.revision)
    let compared=0
    for(const [rev,digest] of reference)for(const [i,rows] of history.entries()){
      if(i===rejoin&&rev>=offline&&rev<back)continue
      const out=outages.get(i)
      if(out&&rev>out.closed&&rev<out.firstReceived&&!rows.has(rev))continue
      assert.equal(rows.get(rev),digest,'seat '+i+' revision '+rev)
      compared++
    }
    const order=final.players.filter(p=>!p.dnf).sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s)
    for(const [i,p] of order.entries()){
      const prev=order[i-1]
      const tied=prev&&prev.finish===p.finish&&prev.s===p.s
      assert.equal(p.rank,tied?prev.rank:i+1)
    }
    assert.ok(finished.size>=1)
    assert.equal(final.end,Math.min(limit,Math.round(order[0].finish/16.6)+1200))
    if(finished.size<order.length)assert.equal(final.tick,final.end)
    else assert.equal(final.tick,Math.round(order.at(-1).finish/16.6))
    t.diagnostic(JSON.stringify({track,mirror,laps,compared,revisions:reference.size,offline,back,outages:[...outages],
      tick:final.tick,finishers:finished.size,times:order.map(p=>p.finish)}))
  })
}
