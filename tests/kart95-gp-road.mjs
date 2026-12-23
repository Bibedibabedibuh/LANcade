// Generate with --gp-coast-fast --gp-road-check (both packs) and
// --gp-coast-fast --gp-road-alt (both packs). Run the separate Classic
// control series with --classic-alt. One record per attempt.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step,priority} from '../app/games/kart95/race.mjs'
import {scoreHeat,nextGrid} from '../app/games/kart95/index.mjs'
import {driverClass,classicItems,classicOrder,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const dir='out/kart95-snes/gp-road-'
const mirror=process.argv.includes('--mirror'),flip=mirror?-1:1
const result=[],px=x=>Math.round((x/.4+512)*256)
const afterLine=process.argv.includes('--after-line')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const rom=[0,3,2,5,1,7,4,6]
const control=process.argv.includes('--classic-alt')
const panelPack=process.argv.includes('--panels')?process.argv[process.argv.indexOf('--panels')+1]:null
const panels=[]
const runs=control?[['classic','alt']]:[['classic','check'],['horizons','check'],['horizons','alt']]
for(const [pack,series] of runs){
  let heat=0,attempts=4,grid,transitionSeed
  let cup=Array.from({length:8},(_,i)=>({id:7-i,points:0,wins:0}))
  for(let n=0;heat<5&&attempts>0;n++){
    const ref=JSON.parse(readFileSync(dir+series+'-'+pack+'-'+n+'.json'))
    let panel
    if(panelPack===pack){
      panel=JSON.parse(readFileSync(dir+series+'-'+pack+'-'+n+'-panels.json'))
      assert.equal(panel.course,ref.course)
      assert.deepEqual(panel.pads,ref.pads)
      assert.equal(panel.rows.length,ref.frames.length)
      panels.push({pack,series,n,heat,errors:{}})
    }
    assert.equal(ref.heat,heat)
    assert.equal(ref.start,attempts)
    assert.deepEqual(ref.board,cup.map(q=>q.id))
    assert.deepEqual(ref.total,ref.drivers.map((_,id)=>cup.find(q=>q.id===id).points))
    const seats=grid??ref.drivers.map((d,id)=>({id,driver:rom.indexOf(d),profile:driverClass[rom.indexOf(d)],online:true,bot:id?1:null}))
    const r=makeRace(seats,{mode:'cup',track:(pack==='classic'?0:24)+heat,cc:0,laps:5,enabled:classicItems,mirror},transitionSeed)
    r.gpAttempts=attempts
    assert.deepEqual(r.players.map(q=>rom[q.driver]),ref.drivers)
    assert.deepEqual(r.players.map(q=>q.gridRank),ref.grid)
    assert.deepEqual(r.players.map(q=>2*priority(q)),ref.priority)
    if(r.fish?.shared){
      const pan=JSON.parse(readFileSync(dir+series+'-'+pack+'-'+n+'-pan.json'))
      assert.equal(transitionSeed,pan[0][2],'shared stream at Cup transition')
      assert.equal(r.itemRandom.seed,ref.seed,'school through countdown')
    }else r.itemRandom.seed=ref.seed
    const first={},laps=Array.from({length:5},()=>({})),p=r.players[0]
    // Distances are in SNES map pixels, from the raw 8.8 coordinates.
    const position=r.players.map(()=>({framesOff:0,mean:0,max:0}))
    const schoolErrors={}
    // Probe data is an assertion source only. Ignore interrupted samples
    // where the disposable core did not stop at the y subtraction.
    const jumps=new Map(ref.jumps?.filter(j=>j[1]===0xe02e).map(j=>[j[0],j]))
    let k=0,expected
    const problem=(type,t,id)=>{
      first[type]??=[t,id]
      laps[Math.max(0,Math.min(4,expected[0][1]))][type]??=[t,id]
    }
    for(let t=r.tick+1;t<ref.frames.length;t++){
      const pad=t<0?ref.countdown[121+t]??'':ref.pads[t]
      const keys=(pad.includes('B')?GAS:0)|(pad.includes('L')?(mirror?RIGHT:LEFT):0)|(pad.includes('R')?(mirror?LEFT:RIGHT):0)
      step(r,new Map([[0,{keys}]]))
      if(t<0)continue
      if(ref.crossings[k]?.[0]===t)expected=ref.crossings[k++][1]
      const f=ref.frames[t]
      if(panel){
        const [seed,port,coins,status,timer,result]=panel.rows[t]
        const phase=status>>>12
        const local=p.item?12:p.cycle!=null?(p.flash!=null?8:10):0
        const sample=panels.at(-1)
        const check=(key,actual,expected)=>{
          if(actual!==expected)sample.errors[key]??=[t,actual,expected]
        }
        if(phase&&!sample.pickup)sample.pickup=[t,seed&31,result]
        check('phase',local,phase)
        check('item',classicOrder.indexOf(p.pending||p.item),phase?result:-1)
        check('timer',p.flash??p.roll??0,timer)
        check('coins',p.coins,coins)
        const icon=panel.rows[t-(port?1:2)]?.[7]??-1
        check('hud',classicOrder.indexOf(p.hudItem),icon)
      }
      if(control&&n===3&&t>=9187&&t<=9200){
        assert.deepEqual([p.dx,p.dy*flip,p.force,p.rack*flip,p.slide*flip,p.lean*flip,p.bump].map(v=>v||0),
          [0,1,2,6,7,8,12].map(i=>f[23][i]),'castle recoil during banana spin at '+t)
      }
      if(ref.school){
        const probe=jumps.get(t)
        if(probe){
          const i=(probe[2]-0x1840)/128,o=r.fish.objects[i],k=8+i*8
          assert.deepEqual([(o.jumpX-o.dx)>>8,(o.jumpY-o.dy)>>8],
            [probe[k]-probe[k+2],probe[k+1]-probe[k+3]],'jump displacement at '+t)
        }
        if(f[5]!==r.itemRandom.seed)schoolErrors.seed??=t
        for(const [i,o] of r.fish.objects.entries()){
          const [x,y,vx,vy]=ref.school[t][i]
          if(x!==o.x||y!==o.y)schoolErrors.position??=[t,i]
          if(vx!==o.dx||vy!==o.dy)schoolErrors.velocity??=[t,i]
          if(f[24][i][2]!==o.z||f[24][i][3]!==o.dz)schoolErrors.jump??=[t,i]
        }
        if(t===0)assert.deepEqual(schoolErrors,{},'four fish at the start')
      }
      if(pack==='classic'&&series==='check'&&n===6&&t>=2415&&t<=2438){
        assert.deepEqual([Math.floor(p.v*912/26+1e-8),p.force,p.dx,p.dy*flip],
          [f[9],f[23][2],f[23][0],f[23][1]],'release above speed 2047 at '+t)
      }
      if(pack==='horizons'&&series==='alt'&&n===4&&t>=4982&&t<=6507){
        for(const [i,b] of r.castle.entries()){
          const block=f[24][i]
          assert.equal(b.z,block[2])
          assert.equal(b.phase,block[4])
          if(b.phase>0&&b.phase<5)assert.equal(b.timer,block[5])
        }
      }
      if(pack==='horizons'&&series==='alt'&&n===1&&t>=530&&t<=629){
        const yaw=Math.round(p.dir*flip*32768/Math.PI+16384)<<16>>16
        assert.deepEqual([p.dx,p.dy*flip,yaw,p.rack*flip,p.waterZ].map(v=>v||0),
          [0,1,3,6,15].map(i=>f[23][i]),'water and bank rebound at '+t)
      }
      for(const [id,q] of r.players.entries()){
        const [x,y]=id?f[22][id-1]:[f[17]*256,f[18]*256]
        const error=Math.hypot(px(q.x)-x,px(q.y*flip)-y)/256
        assert.ok(Number.isFinite(error))
        if(error){
          problem(id?'cpu':'human',t,id)
          const stats=position[id]
          stats.first??=t
          stats.framesOff++
          stats.mean+=error/ref.frames.length
          if(error>stats.max){stats.max=error;stats.peak=t}
        }
        if(pack==='classic'&&heat===2&&id&&[5,6].includes(id)){
          if(!!q.rescue!==(f[22][id-1][5]===4))problem('lift',t,id)
          if(q.rescue&&Math.round(q.rescueZ*256)!==f[22][id-1][2])problem('height',t,id)
        }
        if(q.rank!==f[25][id][6])problem('rank',t,id)
        if(q.linePass!==expected[id][0]||(q.gate?q.lap:-1)!==expected[id][1])problem('crossing',t,id)
        if(id&&[q.cpuStyle,q.force??0,q.cpuTarget].some((v,j)=>v!==f[25][id][j]))problem('control',t,id)
      }
    }
    if(ref.school)assert.deepEqual(schoolErrors,{},'fish motion and random stream through finish')
    assert.equal(k,ref.crossings.length)
    const splits=ref.times.map((time,i)=>(Math.floor(time/100)-Math.floor((ref.times[i-1]??0)/100))*10)
    const times=p.finish===ref.times[4]/10&&same(p.splits,splits)&&p.best===Math.min(...splits)
    const line=r.players.map(q=>q.rank)
    const tail=afterLine?JSON.parse(readFileSync(dir+series+'-'+pack+'-'+n+'-tail.json')):null
    const coast={first:{},changes:[]}
    if(tail){
      assert.deepEqual(tail[940][2].map(a=>a[2]),ref.result)
      const freeze=tail.findIndex(([clock],i)=>i>0&&clock===tail[i-1][0])
      if(freeze>0){
        coast.freeze=tail[freeze][0]-ref.finish
        assert.deepEqual(tail[freeze-1][2].map(a=>a[2]),ref.result)
      }
      let prev=ref.line
      for(const [clock,,field] of tail){
        const order=field.map(a=>a[2])
        if(!same(prev,order))coast.changes.push([clock-ref.finish,order])
        prev=order
      }
    }
    let age=0
    while(!r.done){
      // The reference controller first taps Start at age 961, then
      // repeats every 80 fields. Never inject a recorded placement.
      if(age>940&&age%80===0)r.confirmRankOut=true
      assert.ok(age<60000,'no results transition')
      step(r,new Map())
      age++
      if(!tail||age>tail.length)continue
      const [clock,,field]=tail[age-1]
      if(clock!==ref.finish+age){coast.first.clock??=age;continue}
      for(const [id,q] of r.players.entries()){
        const [x,y,rank,style,force,target,dx,dy]=field[id]
        for(const [name,actual,want] of [['x',px(q.x),x],['y',px(q.y*flip),y],['rank',q.rank,rank],
          ['dx',q.dx,dx],['dy',q.dy*flip,dy],...(id?[['style',q.cpuStyle,style],['force',q.force,force],['target',q.cpuTarget,target]]:[])]){
          if(actual!==want)coast.first[(id?'cpu':'human')+name]??=[age,id,actual,want]
        }
      }
    }
    coast.end=age
    if(times&&p.gpDecision){
      assert.equal(age,attempts===1?1002:1032)
      assert.equal(p.gpDecision.remaining,ref.minimum)
    }
    coast.finishes=r.players.map(q=>q.finish==null||p.finish==null?null:Math.round((q.finish-p.finish)/16.6))
    if(coast.freeze&&times&&same(line,ref.line))assert.equal(age,coast.freeze)
    const finish=r.players.map(q=>q.rank)
    const simulated=structuredClone(cup)
    const free=scoreHeat(r.players,simulated,attempts,pack)
    const scoring=same(finish,ref.result)&&same(r.players.map(q=>q.points),ref.points)&&
      same(simulated.map(q=>q.id),ref.standing)&&free.attempts===(ref.after??ref.minimum)
    const row={pack,series,n,heat,steps:ref.frames.length,stalls:ref.stalls,first,laps,position,times,line,finish,
      expectedLine:ref.line,expectedFinish:ref.result,scoring,schoolErrors,...(afterLine?{coast}:{})}
    result.push(row)
    console.log(pack,series,n,heat,JSON.stringify(first),times,scoring,finish.join(''),ref.result.join(''))
    // Score the reference order separately. Only the game's own results
    // may seed the next grid, priorities, remaining attempts and standings.
    const field=seats.map((q,id)=>({...q,rank:ref.result[id],finish:ref.finish-337}))
    const judged=scoreHeat(field,cup,attempts,pack)
    assert.deepEqual(field.map(q=>q.points),ref.points)
    assert.deepEqual(cup.map(q=>q.id),ref.standing)
    assert.equal(judged.attempts,ref.after??ref.minimum)
    assert.ok(scoring&&times&&same(line,ref.line)&&first.crossing==null&&first.rank==null,
      'race order, lap counting and scoring '+pack+' '+series+' '+n)
    cup=simulated
    attempts=free.attempts
    transitionSeed=free.failed?undefined:r.itemRandom.seed
    if(!free.failed)heat++
    grid=nextGrid(r.players,cup)
  }
}
const report=dir+(control?'alt-classic-':'')+(mirror?'mirror':'report')+'.json'
if(panelPack){
  assert.ok(panels.length)
  console.log(JSON.stringify(panels))
  writeFileSync(dir+panelPack+(control?'-alt':'')+(mirror?'-mirror':'')+'-panel-report.json',JSON.stringify(panels,null,2))
  for(const sample of panels)assert.deepEqual(sample.errors,{},'GP item and coin registers '+sample.series+' '+sample.n)
}
writeFileSync(report,JSON.stringify(result,null,2))
assert.equal(result.length,control?6:19)
console.log('PASS lap counters, ranks, times, points, attempts and next grid',result.length)
const clean=r=>!Object.keys(r.first).length&&r.times&&same(r.line,r.expectedLine)
for(const row of result){
  if(row.pack==='classic'&&row.series==='check'&&row.heat===3)assert.ok(clean(row)&&row.scoring,'rear view after fireball')
  if(row.pack==='classic'&&[1,2,4].includes(row.heat))assert.ok(clean(row)&&row.scoring,'Cup priority, repeated lift and clipped grid')
  if(row.pack==='horizons'&&row.series==='alt'&&[1,3,4].includes(row.n))assert.ok(clean(row)&&row.scoring,'water rebound, results transition and castle contact')
}
assert.ok(result.every(r=>clean(r)&&r.scoring&&!Object.keys(r.schoolErrors).length),
  'See '+report+' for differences in unassisted driving')
