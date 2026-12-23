// Extend a controller branch to the player's finish without importing IRQ
// timings, opponents or lap updates from the reference into the simulation.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {driverClass,classicItems,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {interruptedJobs} from './kart95-irq-helper.mjs'
import {raceTimeline} from '../app/public/kart95/prediction.js'

installPacks('app/kart95-packs',new Map())
const dir='out/kart95-snes/'
const read=name=>JSON.parse(readFileSync(dir+'gp-'+name+'.json'))
const mirror=process.argv.includes('--mirror')
// Reproduce the approach using measured dispatch timing only up to the
// end of the short branch. No IRQ corrections during the landing test.
const landing=process.argv.includes('--spin-landing')
const diagnostic=landing||process.argv.includes('--diagnostic-irq')
const swapOnly=process.argv.includes('--swap')
const swap=['load-tight','load-BL11','load-BR1']
const reports=[]
for(const name of landing?['load-right']:swapOnly?swap:['load-base','crowd-base',...swap,'load-right','crowd-BR6']){
  const ref=read(name+'-finish'),short=read(name)
  assert.equal(ref.frames.length,ref.finish-336)
  assert.equal(ref.pads.length,ref.frames.length)
  assert.deepEqual(ref.frames.slice(0,short.frames.length),short.frames)
  assert.deepEqual(ref.pads.slice(0,short.pads.length),short.pads)
  if(name.endsWith('-base')){
    const source=read('road-check-classic-'+(name==='load-base'?5:4))
    for(const key of ['pads','frames','crossings','line'])assert.deepEqual(ref[key],source[key],name+' '+key)
  }
  const irq=new Map(short.rows.filter(a=>a[6]===337+a[0]).map(a=>[a[0],a]))
  const seats=ref.drivers.map((rom,id)=>{
    const driver=[0,3,2,5,1,7,4,6].indexOf(rom)
    return {id,driver,profile:driverClass[driver],online:true,bot:id?1:null,
      gridRank:ref.grid[id],cpuPriority:ref.priority[id]/2}
  })
  const r=makeRace(seats,{mode:'cup',track:3,cc:0,laps:5,enabled:classicItems,mirror})
  r.itemRandom.seed=ref.seed
  const errors={},splits=[],actualSplits=[]
  function record(key,t){
    const stat=errors[key]??={first:t,count:0}
    stat.count++
    stat.last=t
    if(stat.count===1||stat.end===t-1)stat.end=t
  }
  let k=0,expected,mean=0,max=0,hoistSamples=0
  const px=x=>Math.round((x/.4+512)*256)
  const stop=landing?ref.stalls.find(n=>n>short.frames.length):ref.frames.length
  if(landing)assert.ok(short.frames.length<3084&&stop>3095)
  for(let t=r.tick+1;t<stop;t++){
    const input=t<0?(t>=-121?ref.countdown[121+t]:''):ref.pads[t]
    const keys=(input.includes('B')?GAS:0)|(input.includes('L')?(mirror?RIGHT:LEFT):0)|
      (input.includes('R')?(mirror?LEFT:RIGHT):0)
    // Optional counterfactual, limited to the original short branch.
    const a=diagnostic&&irq.get(t)
    const old=a&&r.players.map(q=>[q.cpuStyle,q.force??0,q.cpuTarget])
    if(a)r.queue.delay=a[5]-a[6]+Number(a[9]===255&&short.stalls.includes(t+1))
    if(diagnostic&&t===short.frames.length)r.queue.delay=short.stalls.length
    step(r,new Map([[0,{keys}]]))
    if(a)interruptedJobs(a,r.players,old)
    if(t<0)continue
    if(ref.crossings[k]?.[0]===t)expected=ref.crossings[k++][1]
    const f=ref.frames[t],p=r.players[0]
    if(name==='crowd-BR6'&&!diagnostic&&t>=short.branch){
      for(const q of r.players.slice(1)){
        const i=q.n-1
        assert.deepEqual([q.cpuStyle,q.force??0,q.cpuTarget],f[25][i].slice(0,3),'crowd CPU '+i+' at '+t)
      }
      assert.equal(r.queue.delay,ref.stalls.filter(n=>n<=t+1).length,'display count at '+t)
    }
    if(landing&&t>=short.frames.length){
      assert.ok(!a)
      const flip=mirror?-1:1
      for(const q of r.players.slice(1)){
        const i=q.n-1
        assert.deepEqual([q.cpuStyle,q.force??0,q.cpuTarget],f[25][i].slice(0,3),'CPU '+i+' engine at '+t)
      }
      if(t>=3084&&t<=3095){
        const q=r.players[6]
        assert.ok(q.cpuSpin)
        assert.deepEqual([q.rampZ,q.faceOffset*flip,q.dx+0,q.dy*flip],
          [...f[22][5].slice(2,4),...f[25][6].slice(7,9)],'spin landing '+t)
      }
    }
    if(name==='load-BR1'&&!diagnostic){
      if(ref.hoist_coins&&t>=9200)assert.equal(p.coins,ref.hoist_coins[t],'crush and rescue coins '+t)
      const flip=mirror?-1:1
      const yaw=Math.round(p.dir*flip*32768/Math.PI+16384)<<16>>16
      if(t>=6833&&t<=6870){
        assert.deepEqual([p.dx,p.dy*flip,yaw,p.rack*flip,p.lean*flip].map(x=>x+0),
          [0,1,3,6,8].map(i=>f[23][i]),'coinless contact during banana recovery '+t)
      }
      if(t>=9291&&t<=9490){
        assert.deepEqual([p.dx,p.dy*flip,yaw,p.rampZ||256*(p.rescueZ||0)].map(x=>x+0),
          [0,1,3,15].map(i=>f[23][i]),'crush during ramp landing over lava '+t)
        if(p.crush?.hoist&&!p.crush.hoist.landed){
          const wire=JSON.parse(JSON.stringify(p,(_,v)=>typeof v==='number'?Math.round(v*10000)/10000:v))
          const confirmed=structuredClone(wire)
          let predicted
          for(const hz of [30,60,144]){
            const timeline=raceTimeline()
            timeline.accept({round:1,tick:t,phase:'running',settings:r.settings,players:[wire]},0)
            for(let i=1;i*1000/hz<100;i++)timeline.sample(i*1000/hz,r.road,p.id,keys)
            const pose=timeline.sample(100,r.road,p.id,keys).players[0]
            assert.deepEqual(wire.crush,confirmed.crush,'render mutated hoist at '+t+' / '+hz+' Hz')
            if(predicted)assert.deepEqual(pose,predicted,'frame-dependent hoist at '+t)
            predicted=structuredClone(pose)
          }
          const future=ref.frames[t+6]
          assert.deepEqual([px(predicted.x),px(predicted.y*flip),256*(predicted.rescueZ||0)],
            [256*future[17],256*future[18],future[23][15]],'predicted hoist position at '+(t+6))
          hoistSamples++
        }
      }
    }
    const distance=Math.hypot(px(p.x)-256*f[17],px(mirror?-p.y:p.y)-256*f[18])/256
    assert.ok(Number.isFinite(distance))
    mean+=distance/ref.frames.length
    max=Math.max(max,distance)
    if(distance)record('position',t)
    if(r.players.some((q,i)=>i&&(px(q.x)!==f[22][i-1][0]||px(mirror?-q.y:q.y)!==f[22][i-1][1])))record('cpu',t)
    if(expected[0][1]>splits.length)splits.push(t)
    if(p.gate&&p.lap>actualSplits.length)actualSplits.push(t)
    if(p.rank!==f[10])record('humanRank',t)
    if(r.players.some((q,i)=>q.rank!==f[25][i][6]))record('order',t)
    if(r.players.some((q,i)=>q.linePass!==expected[i][0]||(q.gate?q.lap:-1)!==expected[i][1]))record('crossing',t)
  }
  if(landing){
    assert.equal(r.tick,stop-1)
    assert.equal(k,ref.crossings.filter(([t])=>t<stop).length)
    for(const stat of Object.values(errors))assert.ok(stat.last<short.frames.length)
    console.log('Spin landing after IRQ setup, verified ticks',short.frames.length,r.tick,'mirror',mirror)
    continue
  }
  assert.equal(k,ref.crossings.length)
  assert.equal(splits.length,5)
  if(name==='load-BR1'&&!diagnostic)assert.ok(hoistSamples>0)
  const report={name,diagnostic,errors,mean,max,hoistSamples,splits,actualSplits,line:ref.line,actual:r.players.map(q=>q.rank)}
  console.log(JSON.stringify(report))
  reports.push(report)
}
if(!landing)writeFileSync(dir+(diagnostic?'diagnostic-finish':'branch-finish')+(swapOnly?'-swap':'')+
  (mirror?'-mirror':'')+'.json',JSON.stringify(reports,null,2))
for(const q of reports){
  assert.deepEqual(q.actualSplits,q.splits,q.name+' laps')
  assert.deepEqual(q.actual,q.line,q.name+' order at player finish')
  assert.deepEqual(q.errors,{},q.name+' live order and crossing counters')
}
