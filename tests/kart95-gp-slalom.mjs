// Both ROMs: build/kart95-snes.py ... --launch --gp-slalom
// Optional second set: --gp-slalom-control. Compare every step from green.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,step} from '../app/games/kart95/race.mjs'
import {interruptedJobs} from './kart95-irq-helper.mjs'
import {GAS,BRAKE,LEFT,RIGHT,DRIFT,driverClass,classicItems,angle} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const dir='out/kart95-snes/',rom=[0,3,2,5,1,7,4,6]
const mirror=process.argv.includes('--mirror'),flip=mirror?-1:1
const sampled=process.argv.includes('--sampled')
const cup=process.argv.includes('--cup-index')?Number(process.argv[process.argv.indexOf('--cup-index')+1]):0
assert.ok(Number.isInteger(cup)&&cup>=0&&cup<=3)
const reserve=process.argv.includes('--reserve'),control=process.argv.includes('--control')
assert.ok(!(reserve&&control))
const check=process.argv.includes('--gp-force-check')
const irq=check||process.argv.includes('--gp-force-irq')
const budget=process.argv.includes('--line-budget')
const inject=process.argv.includes('--replay-irq')
if(inject)assert.ok(irq)
const lines=new Map()
if(budget){
  assert.ok(irq&&!inject)
  const id=check?'check':'irq'
  for(const entry of JSON.parse(readFileSync(dir+'gp-line-summary.json'))){
    if(entry.tag===id)lines.set(entry.id,entry.first)
  }
  assert.equal(lines.size,128)
}
const scan=irq||process.argv.includes('--gp-force-scan')
if(scan)assert.ok(cup===2&&!reserve&&!control)
const displayHoldout=process.argv.includes("--display-holdout")
const displayControl=displayHoldout||process.argv.includes('--display-control')
if(displayControl)assert.ok(cup===2&&!scan&&!reserve&&!control)
const tag=(displayHoldout?'gp-display-holdout':displayControl?'gp-display-control':check?'gp-force-check':irq?'gp-force-irq':scan?'gp-force-scan':reserve?'gp-slalom-reserve':control?'gp-slalom-control':'gp-slalom')+(cup?'-cup'+cup:'')
const interrupts=new Map()
if(irq&&!budget){
  for(const [side,delay,t,address,x,y,a,display,step,saved] of JSON.parse(readFileSync(dir+tag+'-classic-irq.json'))){
    assert.equal(step,337+t)
    interrupts.set([side,delay,t].join('/'),[t,address,x,y,a,display,step,null,null,null,saved])
  }
}
const pad={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT,r:DRIFT}
const snes={B:32768,Y:16384,L:512,R:256,r:16}
const signed=v=>v>=32768?v-65536:v
const dist=(p,[x,y])=>Math.hypot(p.x/.4+512-signed(x),p.y*flip/.4+512-signed(y))
const turn=(a,b)=>Math.abs(angle(a*flip+Math.PI/2-b*Math.PI/32768)*32768/Math.PI)
const results=[]
for(const pack of scan?['classic']:['classic','horizons']){
  const {runs,crc}=JSON.parse(readFileSync(dir+tag+'-'+pack+'.json'))
  assert.equal(crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(runs.length,64)
  for(const {cc,driver,actions,grid,frames,seed,course} of runs){
    const key=[pack,cc,driver,actions[1][1][1],actions[0][0]].join('-')
    const roster=[driver,...rom.filter(n=>n!==driver)].map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id?1:null}))
    const r=makeRace(cupLineup(roster,'cup'),{mode:'cup',track:(pack==='classic'?0:24)+cup*5,cc,mirror,laps:5,enabled:classicItems,driftTurbo:false})
    assert.equal(r.road.art.id,'map-'+(cup?course:7))
    assert.deepEqual(r.players.map(q=>rom[q.driver]),grid)
    while(r.tick< -1)step(r,new Map())
    r.itemRandom.seed=seed
    const first={},max=[0,0,0,0],sum=[0,0,0,0],history=[],held=[]
    const p=r.players[0],events=[]
    for(const [count,buttons] of actions){
      const inputs=new Map([[0,{keys:[...buttons].reduce((a,b)=>a|pad[b],0)}]])
      const expected=[...buttons].reduce((a,b)=>a|snes[b],0)
      for(let n=0;n<count;n++){
        const [ref,latched,field,probe]=frames[r.tick+1]
        if(latched!==expected)held.push(r.tick+1)
        if(sampled)inputs.get(0).keys=Object.keys(snes).reduce((v,k)=>v|(latched&snes[k]?pad[k]:0),0)
        const id=[actions[1][1][1],actions[0][0],r.tick+1].join('/')
        const row=irq&&interrupts.get(id)
        const line=lines.get(id)
        if(irq&&!budget&&((338+r.tick)&3)===3)assert.ok(row)
        const previous=(row||line)&&r.players.map(q=>[q.cpuStyle,q.force,q.cpuTarget])
        step(r,inputs)
        if(line){
          // Diagnostic estimate for the descending odd lane, using only
          // the first observed line. Never use the final IRQ registers.
          const clock=337+r.tick
          assert.equal(clock&3,3)
          const remaining=211-line
          if(remaining<=34){
            const style=clock&7
            r.players[style].cpuStyle=previous[style][0]
            if(remaining<=32){
              const last=r.players[3]
              last.force=previous[3][1]
              last.cpuTarget=previous[3][2]
            }
            events.push({tick:r.tick,remaining})
          }
        }
        if(row){
          // Test only. Restore skipped updates from the simulation's own
          // previous state. No kart values are imported from the recording.
          const event=interruptedJobs(row,inject?r.players:r.players.map(q=>({...q})),previous)
          if(event)events.push(event)
        }
        assert.equal(field.length,8)
        const errors=[dist(p,ref),Math.abs(p.v*912/26-ref[2]),turn(p.dir,ref[3]),turn(p.heading,ref[4])]
        errors.forEach((v,i)=>{assert.ok(Number.isFinite(v));max[i]=Math.max(v,max[i]);sum[i]+=v})
        if(Math.max(...errors)>1e-8)first.motion??=r.tick
        if(p.coins!==ref[8])first.coins??=r.tick
        for(const [i,q] of r.players.entries()){
          if(scan&&i&&Math.floor(q.force??0)!==probe[2][i][3])first.force??=[r.tick,i,q.force??0,probe[2][i][3]]
          if(i&&dist(q,field[i])>1e-8)first.cpu??=[r.tick,i]
          if(q.rank!==field[i][2])first.rank??=[r.tick,i]
        }
        if(process.argv.includes(key))history.push({tick:r.tick,ref,latched,field,probe,buttons,errors,players:r.players.map(q=>({...q}))})
      }
    }
    assert.equal(r.tick+1,frames.length)
    if(history.length)writeFileSync(dir+tag+'-'+key+'.json',JSON.stringify(history))
    results.push({pack,cup,cc,driver,key,held,first,max,mean:sum.map(s=>s/frames.length),frames:frames.length,...(irq?{events}:{})})
  }
}
assert.equal(new Set(results.map(r=>r.key)).size,scan?64:128)
writeFileSync(dir+tag+(mirror?'-mirror':'')+(sampled?'-sampled':'')+(inject?'-replay':budget?'-budget':'')+'-results.json',JSON.stringify(results))
if(scan)console.log(results.filter(r=>Object.keys(r.first).length).map(r=>[r.key,JSON.stringify(r.first)]))
else for(const pack of ['classic','horizons'])for(const cc of (cup===3?[1,2]:[0,2])){
  const rows=results.filter(r=>r.cc===cc&&r.pack===pack)
  assert.equal(rows.length,32)
  console.log(pack,cc,'of',rows.length,Object.fromEntries(['motion','coins','cpu','rank'].map(k=>[k,rows.filter(r=>r.first[k]==null).length])))
}
assert.deepEqual(results.filter(r=>Object.keys(r.first).length),[])
