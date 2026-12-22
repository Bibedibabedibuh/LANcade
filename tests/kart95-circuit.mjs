// Frozen time trial inputs. The planner stopped at LANcade's first lap.
// The SNES may not finish a lap with these same buttons.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,raceTime,GAS,BRAKE,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'
import {makeRace,botKeys,step} from '../app/games/kart95/race.mjs'
const out='out/kart95-snes/'
const pad={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT}
const slow=process.argv.includes('--slow')
const coast=process.argv.includes('--coast')
const blind=process.argv.includes('--blind')
const objects=blind||process.argv.includes('--objects')
const prefix=blind?'circuit-blind':objects?'circuit-objects':coast?'circuit-coast':slow?'circuit-slow':process.argv.includes('--check')?'circuit-check':'circuit'
const planning=process.argv.includes('--plan')
const make=(track,mirror)=>{
  const r=makeRace([{id:0,driver:0,profile:0,online:true}],{track,cc:1,laps:5,mode:'trial',mirror,enabled:0,driftTurbo:false})
  while(r.tick< -1)step(r,new Map())
  return r
}
const results=[]
for(const pack of ['classic','horizons']){
  const source=parsePack(fs.readFileSync('runtime/kart95-packs/'+pack+'.kart95','utf8')).pack
  setExpansions([source])
  const fixed=JSON.parse(fs.readFileSync(new URL('./kart95-circuit-inputs.json',import.meta.url)))[prefix+'-input-'+pack]
  const decode=s=>Object.keys(pad).filter(k=>parseInt(s,32)&pad[k]).join('')
  if(process.argv.includes('--restore')){
    const inputs=fixed.map((s,index)=>({name:'circuit',driver:0,index,keys:[...s].map(decode)}))
    const path=out+prefix+'-input-'+pack+'.json'
    if(fs.existsSync(path))assert.deepEqual(JSON.parse(fs.readFileSync(path)),inputs)
    else fs.writeFileSync(path,JSON.stringify(inputs),{flag:'wx'})
    continue
  }
  if(planning){
    const inputs=[]
    for(let index=0;index<20;index++){
      const r=make(index,false),p=r.players[0],keys=[]
      const guide=blind?{...r,road:{...r.road,at:(s,offset=0)=>r.road.at(s,offset+.5)}}:r
      while(!p.lap&&!r.done&&keys.length<10000){
        const mask=keys.length<(blind?5:objects?3:coast?7:slow?12:0)?0:botKeys({...p,bot:coast?1:slow||blind?0:2,n:2},guide)
        assert.equal(mask&~31,0)
        keys.push(Object.keys(pad).filter(k=>mask&pad[k]).join(''))
        step(r,new Map([[0,{keys:mask}]]))
      }
      assert.equal(p.lap,1,pack+' '+index)
      inputs.push({name:'circuit',driver:0,index,keys})
    }
    fs.writeFileSync(out+prefix+'-new-input-'+pack+'.json',JSON.stringify(inputs),{flag:'wx'})
    console.log(pack,inputs.map(q=>q.keys.length))
    continue
  }
  compare(pack,source,fixed,decode)
}
function compare(pack,source,fixed,decode){
  const data=JSON.parse(fs.readFileSync(out+prefix+'-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,'0x'+source.version)
  assert.deepEqual(data.runs.map(q=>q.index),Array.from({length:20},(_,i)=>i))
  for(const {index,keys,frames,initial,map,laps,line,times} of data.runs)for(const mirror of [false,true])for(const sampled of [false,true]){
    const r=make(index,mirror),p=r.players[0],flip=mirror?-1:1
    if(sampled&&!r.road.art.fish)continue
    assert.deepEqual([r.road.art.id,line],['map-'+map,r.road.art.finish[1]])
    const xy=()=>[p.x/.4+512,p.y*flip/.4+512]
    assert.ok(xy().every((v,k)=>Math.abs(v-initial[k])<1e-8))
    const angle=a=>Math.round((a*flip+Math.PI/2)*32768/Math.PI)<<16>>16
    assert.deepEqual(keys,[...fixed[index]].map(decode))
    assert.equal(keys.length,frames.length)
    const row={pack,index,mirror,sampled,skipped:0,name:tracks[index].name,count:keys.length,laps,actual:[],mean:0,peak:0,first:null,errors:{}}
    for(const [t,f] of frames.entries()){
      const [n,frame,time,x,y,speed,d,h,balance,credit,z,state,buttons,dx,dy,rack,slide,lean,force,tile,zone]=f
      assert.equal(n,337+t)
      const requested=[...keys[t]].reduce((v,k)=>v|pad[k],0)
      const received=(buttons&32768?GAS:0)|(buttons&16384?BRAKE:0)|(buttons&512?LEFT:0)|(buttons&256?RIGHT:0)|(buttons&16?DRIFT:0)
      if(requested!==received){
        assert.ok(r.road.art.fish && t%8===7 && buttons===frames[t-1][12],pack+' '+index+' '+t+' '+buttons)
        row.skipped++
      }
      const mask=sampled?received:requested
      const prev=p.gate,lap=p.lap
      step(r,new Map([[0,{keys:mirror?((mask&~3)|((mask&1)<<1)|((mask&2)>>1)):mask}]]))
      if(r.road.art.fish){
        const expected=mirror?((received&~3)|((received&1)<<1)|((received&2)>>1)):received
        assert.equal(p.trialPad,expected,pack+' '+index+' controller '+t)
      }
      if(!prev&&p.gate||lap!==p.lap)row.actual.push(t)
      // The race clock advances after the crossing stamps the lap.
      assert.equal(Math.round(raceTime(r.tick+1)*10),time)
      if(lap!==p.lap){
        assert.equal(Math.round(p.last*10),times[lap])
        row.stamps??=[]
        row.stamps.push(Math.round(p.last*10))
      }
      if(objects){
        const [seed,slots]=f.slice(21)
        const group=r.road.pipes?.[p.pipeSector]||r.road.groupObjects?.(p.objectGroup)
        if(group){
          assert.equal(group.length,4)
          row.objectFrames=(row.objectFrames||0)+1
          const points=group.map(o=>[Math.round(o.x/.4+512),Math.round(o.y*flip/.4+512)])
          const expected=slots.map(o=>o.slice(0,2))
          if(JSON.stringify(points)!==JSON.stringify(expected)){
            row.badGroup=(row.badGroup||0)+1
            row.firstGroup??={t,zone,actual:p.zone,points,expected}
          }
        }
        if(r.moles){
          row.motionFrames=(row.motionFrames||0)+1
          const motion=r.moles.slots.map(({z,state,timer,v})=>[z,state,timer,v])
          const expected=slots.map(o=>o.slice(2))
          if(seed!==r.moles.seed||JSON.stringify(motion)!==JSON.stringify(expected)){
            row.badMotion=(row.badMotion||0)+1
            row.firstMotion??={t,seed,actual:r.moles.seed,motion,expected}
          }
        }
      }
      const [u,v]=xy(),dist=Math.hypot(u-(x>=32768?x-65536:x),v-(y>=32768?y-65536:y))
      assert.ok(Number.isFinite(dist))
      if(dist>1e-8&&row.first==null)row.first=t
      row.mean+=dist/keys.length
      row.peak=Math.max(row.peak,dist)
      const fields={speed:[p.v*912/26,speed],dir:[angle(p.dir),d],heading:[angle(p.heading),h],
        balance:[p.linePass,balance],credit:[row.actual.length-1,credit],dx:[p.dx||0,dx],dy:[(p.dy||0)*flip,dy],
        rack:[(p.rack||0)*flip,rack],slide:[(p.slide||0)*flip,slide],lean:[(p.lean||0)*flip,lean],force:[p.force||0,force]}
      for(const [k,[a,b]] of Object.entries(fields))if(Math.abs(a-b)>1e-8)row.errors[k]??=[t,a,b,tile,state,zone]
    }
    const splits=times.map((stamp,i)=>(Math.floor(stamp/100)-Math.floor((times[i-1]??0)/100))*10)
    assert.deepEqual(row.stamps??[],times)
    assert.deepEqual(p.splits,splits)
    assert.equal(p.best,splits.length?Math.min(...splits):0)
    assert.equal(p.splits.reduce((a,b)=>a+b,0),Math.floor((times.at(-1)??0)/100)*10)
    results.push(row)
    if(!mirror)console.log(pack,index,sampled?"pad":"raw",row.name,row.first,row.peak.toFixed(2),laps.join(','),row.actual.join(','),Object.entries(row.errors).map(([k,v])=>k+'='+v[0]).join(' '))
  }
}
if(!planning&&!process.argv.includes('--restore')){
  const file=out+prefix+'-'+(process.argv.includes('--before')?'before':'comparison')+'.json'
  fs.writeFileSync(file,JSON.stringify(results,null,2),{flag:process.argv.includes('--before')?'wx':'w'})
  const lines=['# '+prefix,'','Schritte ab 0. XY in Kartenpixeln. Strich bedeutet keine Abweichung bzw. keine gewertete Runde. Pad nutzt das gelesene Controllerwort.','','| Paket | Kurs | Mirror | Eingabe | Abweichende Tasten | Schritte | XY ab | Mittel | Maximum | Runde ROM | Runde LANcade |','|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|']
  for(const q of results)lines.push('| '+[q.pack,q.name,q.mirror?'ja':'nein',q.sampled?'Pad':'Vorgabe',q.skipped,q.count,q.first??'–',q.mean.toFixed(5),q.peak.toFixed(5),q.laps[1]??'–',q.actual[1]??'–'].join(' | ')+' |')
  fs.writeFileSync(out+prefix+'-report.md',lines.join('\n')+'\n')
  if(!process.argv.includes('--before'))for(const mirror of [false,true]){
    const rows=results.filter(q=>q.mirror===mirror&&!q.sampled)
    assert.equal(rows.length,40)
    assert.equal(rows.filter(q=>q.skipped>0).length,4)
    assert.equal(results.filter(q=>q.mirror===mirror&&q.sampled).length,4)
    for(const q of results.filter(q=>q.mirror===mirror)){
      const label=prefix+' '+q.name+(mirror?' Mirror':'')+(q.sampled?' pad':'')
      assert.equal(q.first,null,label)
      assert.deepEqual(q.errors,{},label)
      assert.deepEqual(q.actual,q.laps,label)
      if(objects){
        assert.equal(q.badGroup??0,0,label)
        assert.equal(q.badMotion??0,0,label)
      }
    }
    const completed=rows.filter(q=>q.laps.length>1).length
    assert.equal(completed,blind?37:objects?40:coast?33:slow?27:prefix==='circuit'?12:23)
    if(objects){
      assert.equal(rows.filter(q=>q.objectFrames).length,28)
      assert.equal(rows.reduce((n,q)=>n+(q.objectFrames||0),0),blind?49948:48302)
      assert.equal(rows.filter(q=>q.motionFrames).length,4)
      assert.equal(rows.reduce((n,q)=>n+(q.motionFrames||0),0),blind?7933:7737)
    }
  }
}
