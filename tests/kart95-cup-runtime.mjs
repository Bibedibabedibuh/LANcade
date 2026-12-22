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
const awards=[15,12,10,9,8,7,6,5,4,3,2,1]
const exe=resolve('runtime/LANcade.exe')
for(const [track,mirror] of [[0,false],[24,true]]){
  test('Windows cup '+track,{timeout:900000},async t=>{
    const {until,join}=await partyClients(t,{exe})
    const clients=await Promise.all(Array.from({length:13},(_,i)=>join('Cup'+i,i)))
    const host=clients[0].party,seats=clients.slice(0,12)
    host.send({type:'open',game:'kart95'})
    await until(()=>host.state.active.kart95)
    const rooms=seats.map(c=>c.connect('kart95'))
    await until(()=>host.state.active.kart95.ready?.players.length===12)
    const audience=clients[12].connect('kart95?watch=1')
    const view=()=>audience.state?.state
    await until(()=>rooms.every(c=>c.welcome)&&view()?.players.length===12)
    const ids=rooms.map(c=>c.welcome.id)
    const options={mode:'cup',track,mirror,laps:1,cc:2,enabled:1<<18}
    for(const [key,value] of Object.entries(options))rooms[0].send({type:'option',key,value})
    await until(()=>Object.entries(options).every(([k,v])=>view().settings[k]===v))
    await ready('kart95',seats,until)
    const roads=Array.from({length:5},(_,i)=>course(track+i,mirror,'cup'))
    const history=ids.map(()=>new Map()),reference=new Map(),gaps=[],heats=[]
    const points=new Map(),wins=new Map(),fixed=new Map()
    let order=view().players.map(p=>p.id),heat=-1,error,final,scored=false,stars=0
    const drivers=new Map(view().players.map(p=>[p.id,p.driver]))
    assert.equal(new Set(drivers.values()).size,12)
    function listen(room,i){
      let prev=-1,seq=0,round
      room.ws.on('message',raw=>{
        if(error||final&&i<0)return
        try{
          const {type,state:s}=JSON.parse(raw)
          if(type!=='state'||s.phase==='lobby')return
          assert.ok(s.revision>prev)
          prev=s.revision
          const digest=createHash('sha256').update(raw).digest('hex')
          if(i>=0){
            history[i].set(s.revision,digest)
            if(room.ws.readyState!==1||s.next||s.phase!=='running')return
            if(round!==s.round){
              round=s.round
              seq=0
              room.send({type:'input',round:round-1,seq:999999,keys:127})
            }
            const p=s.players.find(q=>q.id===ids[i])
            if(p.finish!=null||s.tick<0)return
            const keys=botKeys({...p,bot:1},{tick:s.tick,settings:s.settings,road:roads[s.heat]})|(p.item?FIRE:0)
            room.send({type:'input',round,seq:++seq,keys})
            if(seq%19===0)room.send({type:'input',round,seq,keys:127})
            return
          }
          reference.set(s.revision,digest)
          assert.equal(s.round,s.heat+1)
          assert.equal(s.settings.track,track+s.heat)
          assert.equal(s.settings.mirror,mirror)
          assert.deepEqual(new Set(s.players.map(p=>p.id)),new Set(ids))
          if(heat!==s.heat){
            assert.equal(s.heat,heat+1)
            assert.equal(heats.length,s.heat)
            heat=s.heat
            scored=false
            fixed.clear()
            assert.ok(s.tick<0)
            for(const p of s.players){
              assert.equal(p.gridRank,order.indexOf(p.id)+1)
              assert.deepEqual([p.seq,p.lap,p.finish,p.held,p.star??0],[0,0,null,0,0])
              assert.equal(s.cup.find(q=>q.id===p.id).points,points.get(p.id)??0)
            }
          }
          for(const p of s.players){
            assert.equal(p.driver,drivers.get(p.id))
            assert.ok(!p.dnf&&p.seq<999999)
            if(p.star)stars++
            if(fixed.has(p.id))assert.equal(p.finish,fixed.get(p.id))
            if(p.finish!=null){
              fixed.set(p.id,p.finish)
              assert.deepEqual(p.splits,[Math.floor(p.finish/10)*10])
              assert.equal(p.last,p.finish)
            }
          }
          if(s.next||s.phase==='finished'){
            if(!scored){
              scored=true
              order=s.players.slice().sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s).map(p=>p.id)
              for(const p of s.players){
                const rank=1+s.players.filter(q=>q.finish!=null&&(p.finish==null||q.finish<p.finish)||
                  q.finish===p.finish&&q.s>p.s).length
                const v=s.cup.find(q=>q.id===p.id)
                points.set(p.id,(points.get(p.id)??0)+awards[rank-1])
                wins.set(p.id,(wins.get(p.id)??0)+Number(rank===1))
                assert.deepEqual([v.last,v.points,v.wins],[rank,points.get(p.id),wins.get(p.id)])
              }
              heats.push({heat,finishers:fixed.size,tick:s.tick})
              console.log('Cup',track,JSON.stringify(heats.at(-1)))
              if(s.next){
                const seat=ids.indexOf(order[0])
                gaps.push({seat,heat})
                rooms[seat].ws.close()
              }
            }
            for(const p of s.players)assert.equal(p.points,points.get(p.id))
            if(s.next){
              const gap=gaps.at(-1),i=gap.seat
              const p=s.players.find(p=>p.id===ids[i])
              if(!p.online&&!gap.offline){
                gap.offline=s.revision
                rooms[i]=seats[i].connect('kart95')
                listen(rooms[i],i)
              }else if(p.online&&gap.offline&&!gap.back)gap.back=s.revision
            }else{
              for(const p of s.cup){
                const ahead=s.cup.filter(q=>q.points>p.points||q.points===p.points&&
                  (q.wins>p.wins||q.wins===p.wins&&q.last<p.last))
                assert.equal(s.players.find(q=>q.id===p.id).rank,ahead.length+1)
              }
              final=s
            }
          }
        }catch(e){error=e}
      })
    }
    rooms.forEach(listen)
    listen(audience,-1)
    rooms[0].send({type:'start'})
    while(!final){
      const rev=view()?.revision
      await until(()=>error||final||view()?.revision>rev)
      if(error)throw error
    }
    await until(()=>error||history.every(h=>h.has(final.revision)))
    if(error)throw error
    assert.equal(heats.length,5)
    assert.ok(heats.every(h=>h.finishers>0))
    assert.ok(stars>0)
    assert.equal(gaps.length,4)
    assert.ok(gaps.every(g=>g.back>g.offline))
    let compared=0
    for(const [rev,digest] of reference)for(const [i,h] of history.entries()){
      if(gaps.some(g=>g.seat===i&&rev>=g.offline&&rev<g.back))continue
      assert.equal(h.get(rev),digest,'seat '+i+' revision '+rev)
      compared++
    }
    t.diagnostic(JSON.stringify({track,mirror,heats,gaps,compared,revisions:reference.size}))
  })
}
