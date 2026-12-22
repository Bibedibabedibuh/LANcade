// Record both cartridges with build/kart95-snes.py --contacts, --empty or --order.
import {raceTimeline} from '../app/public/kart95/prediction.js'
import {waitOnGrid} from './kart95-match-start.mjs'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicItems,lostCoinPose,GAS,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {scale,turnUnit} from '../app/public/kart95/physics.js'

const empty=process.argv.includes('--empty'),order=process.argv.includes('--order')
const test=order?'order':empty?'empty':'contacts'
let projected=0,interrupted=0
const dir='out/kart95-snes',rows=[]
const bearing=dir=>Math.round((dir+Math.PI/2)/turnUnit)<<16>>16
function measure(p){
  const flip=p.mirror?-1:1,dir=bearing(p.dir*flip)
  return [p.x/.4+512,p.y*flip/.4+512,p.v/scale,dir,bearing(p.heading*flip),
    (dir+flip*(p.faceOffset||0))<<16>>16,(p.rack||0)*flip||0,0,p.coins,(p.hopZ||0)/256,
    p.dx||0,(p.dy||0)*flip,p.bump||0,0,(p.slide||0)*flip,Math.floor(p.force||0)]
}
// Mirror is an extension. Invert the inputs and reflect the measured
// coordinates to compare against the original unmirrored SNES run.
for(const mirror of [false,true])for(const pack of ['classic','horizons']){
  const buttons={B:GAS,R:mirror?LEFT:RIGHT,L:mirror?RIGHT:LEFT,r:DRIFT}
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync(dir+'/'+test+'-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  const history=[]
  for(const {name,profiles,keys,initial,frames,seed,slot,phase,grid_clock} of data.runs){
    assert.equal(frames.length,keys.length,'Incomplete contact capture '+name)
    const r=makeRace(profiles.map((profile,id)=>({id,driver:profile+4*id,profile,online:true})),
      {mode:'race',mirror,track:0,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
    r.tick=0
    waitOnGrid(r,grid_clock)
    r.itemRandom.seed=seed
    r.panelPhase=slot
    r.coinPhase=phase
    const issues={},log=[],errors=[],rom=[],events=[],spins=[[],[]],expectedSpins=[[],[]]
    for(const [i,p] of r.players.entries()){
      assert.deepEqual(measure(p).slice(0,7),initial[i].slice(0,7))
      assert.equal(p.coins,initial[i][8])
    }
    const candidates=[],views=[]
    for(const [index,ref] of frames.entries()){
      const mask=r.matchOrder
      const input=new Map(keys[index].map((s,id)=>[id,{keys:[...s].reduce((n,k)=>n|buttons[k],0)}]))
      step(r,input)
      const actual=r.players.map(measure)
      const [a,b]=ref
      const x=Math.floor(b[0])-Math.floor(a[0]),y=Math.floor(b[1])-Math.floor(a[1])
      if(Math.max(Math.abs(x),Math.abs(y))<=4&&Math.abs(x-y)<8&&r.tick-(rom.at(-1)??-8)>=7){
        const expected=Number(a[21]===4352||a[22]===4352)+2*Number(b[21]===4096||b[22]===4096)
        candidates.push([r.tick,expected,mask])
        if(mask!==expected)issues.order??=[r.tick,expected,mask]
      }
      if(ref[0][13]===-32761)rom.push(r.tick)
      if(actual[0][12]===7)events.push(r.tick)
      for(const [i,p] of actual.entries()){
        const check=(field,a,b)=>{
          if(!(Math.abs(a-b)<1e-8))issues[field]??=[r.tick,i,a,b]
        }
        const v=ref[i],d=Math.hypot(v[0]-p[0],v[1]-p[1])
        errors.push(d)
        check('pos',d,0)
        if(empty){
          const expected=v[24]===16,spinning=!!r.players[i].coinSpin
          check('spin',Number(expected),Number(spinning))
          if(expected!==!!(expectedSpins[i].length%2))expectedSpins[i].push(r.tick)
          if(spinning!==!!(spins[i].length%2))spins[i].push(r.tick)
        }
        check('animation',v[23]?.[0]??0,r.players[i].coinLoss||0)
        // During the gap only extrapolate an existing loss. A new
        // pickup can cancel it. Verify correction upon receipt as well.
        const kart=r.players[i]
        if(kart.coinLoss===42){
          const timeline=raceTimeline()
          timeline.accept({round:1,tick:r.tick,phase:'running',settings:r.settings,players:structuredClone(r.players)},0)
          views[i]={timeline,start:r.tick}
        }
        if(views[i]){
          const {timeline,start}=views[i],dt=r.tick-start
          const changed=v[23]?.[0]!==42-dt
          const now=dt*1000/60
          if(changed){
            timeline.accept({round:1,tick:r.tick,phase:'running',settings:r.settings,players:structuredClone(r.players)},now)
            interrupted++
          }
          for(const driver of [null,i]){
            const sample=timeline.sample(now,r.road,driver,0)
            const displayed=lostCoinPose(sample.players[i],0)
            assert.deepEqual(displayed&&[displayed[0],displayed[1],[96,134,162][displayed[2]]],v[23]?.[5]??null)
            projected++
          }
          if(changed||dt===6)views[i]=null
        }
        const pose=lostCoinPose(r.players[i],0)
        const sprite=v[23]?.[5]??null
        if(JSON.stringify(sprite)!==JSON.stringify(pose&&[pose[0],pose[1],[96,134,162][pose[2]]])){
          issues.sprite??=[r.tick,i,sprite,pose]
        }
        for(const [k,field] of Object.entries(['','','speed','dir','travel','face','rack','','coins','height','dx','dy','bump','','slide','force'])){
          if(field)check(field,v[k],p[k])
        }
      }
      log.push(actual)
    }
    const row={pack,mirror,name,profiles,frames:log.length,issues,rom,events,candidates,mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
    if(empty)Object.assign(row,{expectedSpins,spins})
    rows.push(row)
    history.push(log)
  }
  writeFileSync(dir+'/'+(order?'order':empty?'empty':'contact')+'-log-'+pack+(mirror?'-mirror':'')+'.json',JSON.stringify(history))
}
writeFileSync(dir+'/'+test+'-comparison.json',JSON.stringify(rows,null,2))
if(empty){
  const before=existsSync(dir+'/empty-before.json')?JSON.parse(readFileSync(dir+'/empty-before.json')):[]
  const first=row=>row?Math.min(...Object.values(row.issues).map(v=>v[0])):''
  const number=v=>v.toFixed(6).replace('.',',')
  const stats=row=>row?[Number.isFinite(first(row))?first(row):'keiner',number(row.mean),number(row.max)]:['–','–','–']
  const names=['Mario / Luigi','Peach / Yoshi','Bowser / Donkey Kong Jr.','Koopa / Toad']
  const table=['# K04 · Kontakt ohne Münzen','',
    'Je 360 Frames im Match Race bei 100 cc. Angegeben sind der erste fehlerhafte Frame über alle Messgrößen und der mittlere und maximale Positionsfehler beider Karts in Kartenpixeln. Ein Strich kennzeichnet fehlende Vorhermessungen. Die letzten beiden Spalten nennen die Frames der Kartkontakte.','',
    '| Paket | Mirror | Fahrer | Eingabe | Erster vorher | Mittel vorher | Max. vorher | Erster jetzt | Mittel jetzt | Max. jetzt | ROM | Simulation |',
    '|---|---|---|---|---:|---:|---:|---:|---:|---:|---|---|']
  for(const row of rows){
    const previous=before.find(t=>t.pack===row.pack&&t.name===row.name&&t.mirror===row.mirror&&t.profiles.join()===row.profiles.join())
    const values=[row.pack,row.mirror?'ja':'nein',names[row.profiles[0]],row.name,...stats(previous),...stats(row),row.rom.join(', '),row.events.join(', ')]
    table.push('| '+values.join(' | ')+' |')
  }
  writeFileSync(dir+'/empty-report.md',table.join('\n')+'\n')
}
const differences=rows.filter(r=>Object.keys(r.issues).length||r.rom.join()!==r.events.join())
console.log({projected,interrupted})
console.log(rows.length,'runs,',differences.length,'differences')
assert.equal(rows.length,order?32:empty?52:464)
for(const row of differences){
  const first=Math.min(...Object.values(row.issues).map(issue=>issue[0]))
  console.error(row.pack,row.mirror?'mirror':'normal',row.profiles.join('/'),row.name,'first difference',first,'max',row.max)
}
assert.equal(differences.length,0,'See '+test+'-comparison.json for all recorded differences')
