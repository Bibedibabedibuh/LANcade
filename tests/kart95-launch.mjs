// Compare full countdown inputs through the host step. The GP grid
// comprises the human and the original rivals, with LANcade steering for AI.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,driverClass,GAS,BRAKE,LEFT,RIGHT,classicItems} from '../app/public/kart95/track.js'
import {turnUnit,scale} from '../app/public/kart95/physics.js'
import {makeRace,step,cupLineup} from '../app/games/kart95/race.mjs'
const dir='out/kart95-snes/',rows=[]
const duel=process.argv.includes('--gp-duel')
const control=process.argv.includes('--gp-control')
const follow=process.argv.includes('--gp-follow')
const independent=process.argv.includes('--gp-new-two')
const viewCheck=independent||process.argv.includes('--gp-view')
const cross=viewCheck||follow||process.argv.includes('--gp-cross')
const holdout=cross||control||process.argv.includes('--gp-holdout')
const fastPair=process.argv.includes('--gp-pair-fast-all')
const paired=fastPair||holdout||duel||process.argv.includes('--gp-pair')
const checking=process.argv.includes('--gp-check')
const validation=process.argv.includes('--gp-validation')
assert.ok(Number(validation)+Number(paired)+Number(checking)<=1)
const prefix=fastPair?'gp-pair-fast-all-':independent?'gp-new-two-':viewCheck?'gp-view-':follow?'gp-follow-':cross?'gp-cross-':control?'gp-control-':holdout?'gp-holdout-':duel?'gp-duel-':paired?'gp-pair-':checking?'gp-check-':validation?'gp-validation-':'launch-'
const external=!!process.env.KART_EXTERNAL
const romId=[0,3,2,5,1,7,4,6]
for(const pack of ['classic','horizons']){
  const data=JSON.parse(readFileSync(dir+prefix+pack+'.json'))
  assert.equal(data.pack,pack)
  if(paired){
    for(const run of data.runs){
      let extra=0
      for(const [t,[clock]] of run.clocks.entries()){
        if(run.repeats[extra]?.[0]===t){
          assert.equal(run.repeats[extra][6],clock-1)
          extra++
        }
        assert.equal(clock,337+t+extra)
      }
      assert.equal(run.clocks.length,80)
      if(run.repeats[extra]?.[0]===80)extra++
      assert.equal(extra,run.repeats.length)
    }
  }
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  if(paired)assert.equal(data.settled,true)
  assert.equal(data.runs.length,fastPair?280:viewCheck?96:follow?128:cross?64:holdout?96:duel?128:paired?560:checking||validation?64:250)
  assert.equal(data.first,-179)
  for(const {mode,driver,cc,name,frames,keys,pads,grid,rivals,rank,repeats,views,clocks} of data.runs)for(const mirror of [false,true]){
    assert.equal(frames.length,mode==='arena'?207:259)
    assert.equal(rivals.length,mode==='cup'?80:0)
    assert.equal(rank.length,rivals.length)
    assert.equal(keys.length,frames.length)
    assert.equal(pads.length,frames.length)
    const flip=mirror?-1:1,buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
    // Seat both players as selected, then fill in the same order as
    // the lobby. The reference grid is an assertion, never an input.
    const humans=paired?[driver,Number(name.split('-')[0])]:mode==='race'||mode==='arena'?[driver,4]:[driver]
    const lineup=mode==='cup'?humans.concat(romId.map((_,i)=>i).filter(i=>!humans.includes(i))):humans
    const roster=lineup.map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id>=humans.length?1:null}))
    const r=makeRace(cupLineup(roster,mode),{mode,track:mode==='arena'?21:0,cc,mirror,laps:5,enabled:classicItems,driftTurbo:false})
    while(r.tick<data.first-1)step(r,new Map())
    const chosen=r.players.map(p=>p.driver),expected=grid.map(v=>romId.indexOf(v[2]/2))
    const wrongOrder=chosen.some((v,i)=>v!==expected[i])
    assert.equal(grid.length,lineup.length)
    assert.ok(frames.every(f=>f.length===humans.length))
    assert.ok(rivals.every(f=>f.length===8-humans.length))
    assert.ok(rank.every(f=>f.length===8))
    const inputs=new Map()
    const places=[],zones=[],styles=[]
    const projection=cross?{lists:0,scales:0,mismatches:0,scaleErrors:0,...(viewCheck?{rear:0,range:0}:null)}:null
    if(cross)assert.equal(views.length,80)
    const cpu={},cpuErrors=[],issues={},errors=[],speed=[],history=[]
    const angle=v=>Math.round((v*flip+Math.PI/2)/turnUnit)<<16>>16
    const mapX=p=>p.x/.4+512,mapY=p=>p.y*flip/.4+512
    const gridError=r.players.some((p,i)=>Math.hypot(mapX(p)-grid[i][0],mapY(p)-grid[i][1])>1e-8)
    for(const [frame,ref] of frames.entries()){
      const t=frame+data.first
      ;(external?keys:pads)[frame].forEach((s,id)=>{
        inputs.set(id,{keys:[...s].reduce((n,c)=>n|buttons[c],0)})
      })
      step(r,inputs)
      assert.equal(r.tick,t)
      if(paired&&t>=0&&!independent&&!external){
        assert.equal(337+t+r.queue.meter.fields,clocks[t][0],'display clock '+name+' '+t)
      }
      if(cross&&t>=0){
        assert.equal(views[t].length,2)
        for(const [seat,view] of r.views.entries()){
          const list=view.list.map(n=>n-1)
          assert.deepEqual(list.slice().sort(),[0,1,2,3,4,5,6,7])
          projection.lists++
          if(viewCheck&&t){
            const [, , , , ,rear,distance]=views[t-1][seat]
            if((view.q?(view.q.n+15)*256:0)!==rear)projection.rear++
            if(t>=5&&(view.distance??65535)!==distance)projection.range++
          }
          if(list.some((n,i)=>n!==views[t][seat][0][i])){
            projection.mismatches++
            projection.first??=[t,seat,views[t][seat][0],list]
          }
          // The just-sorted list uses the preceding display's sizes.
          if(t)for(const [i,size] of views[t-1][seat][1].entries()){
            projection.scales++
            if(size!==view.scales[i+1])projection.scaleErrors++
          }
        }
      }
      if(rank?.[t])rank[t].forEach(([place,sector],i)=>{
        const p=r.players[i]
        if(place!==p.rank)places.push([t,i,place,p.rank])
        if((sector&127)!==p.zone)zones.push([t,i,sector&127,p.zone])
      })
      if(rivals[t])rivals[t].forEach(([x,y,v,heading,dx,dy,force,target,style],i)=>{
        const q=r.players[i+humans.length],e=Math.hypot(mapX(q)-x,mapY(q)-y)
        if(paired&&!external&&!independent)assert.equal(q.cpuTarget,target,pack+' target '+name+' '+t+' '+q.n)
        if(style!==q.cpuStyle)styles.push([t,q.n-1,style,q.cpuStyle])
        cpuErrors.push(e)
        const check=(field,a,b)=>{if(Math.abs(a-b)>1e-8)cpu[i+humans.length]??=[t,field,a,b]}
        check('pos',e,0);check('speed',v,q.v/scale);check('force',force,q.force||0)
        check('heading',heading,angle(q.heading));check('dx',dx,q.dx||0);check('dy',dy,(q.dy||0)*flip)
      })
      ref.forEach(([x,y,v,dir,heading,face,rack,dx,dy,force,rpm,ready,bog,state,boost,coins],id)=>{
        const p=r.players[id],dist=Math.hypot(mapX(p)-x,mapY(p)-y)
        const check=(field,a,b)=>{if(Math.abs(a-b)>1e-8)issues[(id?'other.':'')+field]??=[t,a,b]}
        if(t<0){
          check('rev',rpm,p.revs??256)
          check('ready',ready,Number(!!p.startReady))
          check('early',bog,Number(!!p.overrev))
          return
        }
        errors.push(dist);speed.push(Math.abs(v-p.v/scale))
        check('pos',dist,0);check('speed',v,p.v/scale)
        check('force',force,p.force||0);check('dir',dir,angle(p.dir));check('heading',heading,angle(p.heading))
        check('face',face,(angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16)
        check('rack',rack,(p.rack||0)*flip);check('dx',dx,p.dx||0);check('dy',dy,(p.dy||0)*flip)
        check('boost',state===16?boost:0,p.boost);check('early',bog,Number(!!p.overrev))
        check('coins',coins,p.coins)
        if(id===0&&[0,21,24,37,48,60,79].includes(t))history.push([t,v,p.v/scale,force,p.force,coins,p.coins])
      })
    }
    const metric=a=>[a.reduce((s,n)=>s+n,0)/a.length,Math.max(...a)]
    const start=frames[-data.first][0]
    rows.push({pack,mode,cc,driver,name,mirror,frames:frames.length,gridError,wrongOrder,chosen,expected,
      projection:projection??undefined,places:places[0],zones:zones[0],styles:styles[0],placeCount:places.length,zoneCount:zones.length,
      styleCount:styles.length,repeatCount:repeats.length,cpu,cpuPos:cpuErrors.length?metric(cpuErrors):null,
      type:start[13]===16?'boost':start[12]?'early':'normal',issues,pos:metric(errors),speed:metric(speed),history})
  }
}
const bad=rows.filter(r=>r.gridError||Object.keys(r.issues).length)
writeFileSync(dir+prefix+(external?'external':'comparison')+'.json',JSON.stringify(rows))
const differences=external?['gate-129','gate-121','release','brake','steer','second-129']:[]
for(const mirror of [false,true]){
  const runs=rows.filter(q=>q.mirror===mirror)
  const gp=runs.filter(q=>q.mode==='cup')
  const mismatch=bad.filter(q=>q.mirror===mirror)
  const exact=gp.filter(r=>!Object.keys(r.cpu).length)
  const max=Math.max(...gp.map(r=>r.cpuPos[1]))
  console.log(mirror?'Mirror':'ROM',external?'external':'latched',runs.length-mismatch.length,'/',runs.length,
    'human starts, GP opponents',exact.length,'/',gp.length,'maximum AI position error',max)
  console.log('wrong order',runs.filter(q=>q.wrongOrder).length)
  assert.ok(runs.every(r=>!r.gridError&&!r.wrongOrder))
  assert.equal(new Set(runs.map(r=>[r.pack,r.mode,r.cc,r.driver,r.name].join('/'))).size,runs.length)
  if(independent){
    assert.equal(gp.length,192)
    // New input timings, deliberately excluded from timing calibration.
    const wrongRanks=gp.filter(r=>r.placeCount).length
    console.log('independent grids with a rank error',wrongRanks)
    assert.ok(exact.length>=56&&mismatch.length<=60&&wrongRanks<=10)
    continue
  }
  if(paired){
    if(!external){
      assert.equal(mismatch.length,0)
      assert.equal(exact.length,gp.length)
      assert.ok(gp.every(q=>!q.placeCount&&!q.zoneCount&&!q.styleCount))
      if(cross)assert.ok(gp.every(({projection:v})=>!v.mismatches&&!v.scaleErrors&&!v.rear&&!v.range))
    }
    if(fastPair){
      assert.equal(gp.length,560)
      assert.ok(gp.every(q=>q.cc===2))
      assert.ok(mismatch.length<=100 && exact.length>=227)
      for(const q of gp)assert.equal(q.placeCount,0,`${q.pack} ${q.driver}/${q.name} ${q.places}`)
      assert.ok(Math.max(...gp.map(q=>q.pos[1]))<5.17 && max<29.28)
      const pair=gp.filter(q=>q.driver===0&&['4-both','4-zero'].includes(q.name))
      assert.equal(pair.length,4)
      for(const q of pair){
        assert.deepEqual(q.issues,{})
        assert.equal(q.placeCount,0)
        assert.ok(q.cpuPos[1]<(q.name==='4-both' ? .62 : 1e-8))
      }
      console.log('Rank errors',gp.reduce((n,q)=>n+q.placeCount,0),'human max',Math.max(...gp.map(q=>q.pos[1])))
      continue
    }
    // The full first impact, seven locked steps and subsequent
    // acceleration must match before the next possible GP contact.
    assert.ok(gp.every(r=>Object.values(r.issues).every(([t])=>t>=43)))
    if(viewCheck){
      assert.equal(gp.length,192)
      const sum=k=>gp.reduce((n,q)=>n+q.projection[k],0)
      for(const name of ['inside','outside','late','brake','return','coast'])
        assert.equal(gp.filter(q=>q.name.endsWith('-'+name)).length,32)
      assert.equal(sum('lists'),30720)
      assert.equal(sum('scales'),242688)
      assert.ok(sum('mismatches')<=712&&sum('scaleErrors')<=27775)
      assert.ok(sum('rear')<=692&&sum('range')<=2708)
      assert.ok(mismatch.length<=84&&Math.max(...gp.map(q=>q.pos[1]))<24.920)
      assert.ok(exact.length>=16&&max<17.725)
      assert.ok(gp.reduce((s,q)=>s+q.placeCount,0)<=234)
      assert.ok(gp.reduce((s,q)=>s+q.styleCount,0)<=1559)
      console.log('projection errors',sum('mismatches'),sum('scaleErrors'),sum('rear'),sum('range'))
      continue
    }
    if(cross){
      assert.equal(gp.length,follow?256:128)
      for(const name of ['left','right','split','throttle'])assert.equal(gp.filter(q=>q.name.endsWith('-'+name)).length,gp.length/4)
      const sum=k=>gp.reduce((n,q)=>n+q.projection[k],0)
      assert.equal(sum('lists'),gp.length*160)
      assert.equal(sum('scales'),gp.length*1264)
      // Bounds for the following 80 steps, including the samples
      // after the first CPU error. Do not ignore diverged karts.
      assert.ok(sum('mismatches')<=(follow?437:268))
      assert.ok(sum('scaleErrors')<=(follow?26996:17261))
      assert.ok(mismatch.length<=(follow?46:41))
      assert.ok(exact.length>=4&&max<(follow?15.898:17.015))
      assert.ok(Math.max(...gp.map(q=>q.pos[1]))<(follow?18.905:21.760))
      assert.ok(gp.reduce((s,q)=>s+q.placeCount,0)<=(follow?516:258))
      console.log('projection errors',sum('mismatches'),sum('scaleErrors'),'human max',Math.max(...gp.map(q=>q.pos[1])))
      continue
    }
    if(holdout){
      assert.equal(gp.length,192)
      assert.equal(gp.reduce((n,r)=>n+r.frames,0),49728)
      const cases=control?['release','recover','counter']:['coast','bend','restart']
      for(const name of cases)assert.equal(gp.filter(q=>q.name.endsWith('-'+name)).length,64)
      if(control){
        assert.ok(mismatch.length<=46&&Math.max(...gp.map(q=>q.pos[1]))<25.337)
        assert.ok(exact.length>=2&&max<14.917)
        assert.ok(gp.reduce((s,q)=>s+q.placeCount,0)<=98)
      }else{
        assert.ok(mismatch.length<=38&&Math.max(...gp.map(q=>q.pos[1]))<18.891)
        assert.ok(exact.length>=55&&max<13.958)
        assert.ok(gp.reduce((s,q)=>s+q.placeCount,0)<=169)
      }
      continue
    }
    if(duel){
      assert.equal(gp.length,256)
      assert.equal(gp.reduce((n,r)=>n+r.frames,0),66304)
      for(const name of ['lift','out','in','brake'])assert.equal(gp.filter(q=>q.name.endsWith('-'+name)).length,64)
      const braking=gp.filter(r=>r.name.endsWith('-brake'))
      assert.ok(braking.every(r=>!Object.keys(r.issues).length))
      assert.ok(mismatch.length<=53&&Math.max(...gp.map(q=>q.pos[1]))<14.653)
      assert.ok(exact.length>=38&&max<16.586)
      assert.ok(gp.reduce((s,q)=>s+q.placeCount,0)<=546)
      continue
    }
    assert.equal(gp.length,1120)
    assert.equal(gp.reduce((n,r)=>n+r.frames,0),290080)
    for(const pack of ['classic','horizons'])for(const cc of [0,1]){
      const group=gp.filter(r=>r.pack===pack&&r.cc===cc)
      assert.equal(group.length,280)
      assert.equal(new Set(group.map(r=>r.chosen.slice(0,2).join())).size,56)
    }
    // Keep repeated display intervals separate. Limits are regression
    // bounds on unresolved cases, not a claim of frame accuracy.
    assert.equal(gp.filter(q=>!q.repeatCount).length,788)
    assert.equal(gp.reduce((s,q)=>s+q.repeatCount,0),2130)
    assert.ok(mismatch.every(q=>q.repeatCount&&/-(first|both)$/.test(q.name)))
    assert.ok(mismatch.length<=97&&Math.max(...gp.map(q=>q.pos[1]))<18.905)
    for(const [pack,count] of [['classic',100],['horizons',59]]){
      const both=gp.filter(r=>r.pack===pack&&r.name.endsWith('-both'))
      assert.equal(both.length,112)
      assert.ok(both.filter(r=>!Object.keys(r.issues).length).length>=count)
    }
    assert.ok(exact.length>=692&&max<9.622)
    assert.ok(gp.every(q=>q.repeatCount||!q.placeCount))
    assert.ok(gp.reduce((s,q)=>s+q.placeCount,0)<=372)
    continue
  }
  assert.ok(gp.every(r=>!r.placeCount&&!r.zoneCount&&!r.styleCount))
  if(checking||validation){
    assert.equal(gp.length,128)
    assert.equal(gp.reduce((s,r)=>s+r.frames,0),33152)
    assert.equal(mismatch.length,0)
    assert.equal(exact.length,gp.length)
    assert.ok(max<1e-8)
    continue
  }
  assert.equal(runs.length,500)
  assert.equal(runs.reduce((n,r)=>n+r.frames,0),126276)
  assert.ok(mismatch.every(q=>q.mode==='arena'&&q.pack==='classic'&&differences.includes(q.name)))
  assert.ok(Math.max(...runs.map(q=>q.pos[1]))<=(external?66.606:1e-8))
  assert.equal(gp.length,208)
  assert.equal(exact.length,208)
  assert.ok(max<1e-8)
}
