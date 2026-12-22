// Counterfactual replay only. Never count the ROM-guided run as a fidelity test.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {driverClass,classicItems,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const dir='out/kart95-snes/'
const fields=p=>[p.cpuStyle,p.force??0,p.cpuTarget]
const lanes=[[2,4,6],[6,4],[3,5,7],[7,5,3]]
function truncate(r,old,ref){
  // $80:A304 checks the IRQ flag before each remaining lane entry and
  // before the final style job. The first rival has already been updated.
  const phase=(337+r.tick+r.queue.delay)&3
  const lane=lanes[phase]
  const style=(337+r.tick)&7
  const jobs=lane.map(i=>[i,1,2])
  if(style)jobs.push([style,0])
  const current=r.players.map(fields)
  const matches=()=>current.every((row,i)=>!i||row.every((v,k)=>v===ref[i][k]))
  if(matches())return
  // Test suffixes from shortest to longest. Only retain prior simulated
  // values when this explains ALL 21 registers, including unchanged rivals.
  for(let n=jobs.length-1;n>=0;n--){
    const [i,...keys]=jobs[n]
    for(const k of keys)current[i][k]=old[i][k]
    if(!matches())continue
    for(const [id,...indices] of jobs.slice(n)){
      for(const k of indices)r.players[id][['cpuStyle','force','cpuTarget'][k]]=old[id][k]
    }
    return {tick:r.tick,phase,skipped:jobs.slice(n).map(([id,k])=>[id,k?'motion':'style']),
      spin:r.players[0].spin,objects:r.objects.length}
  }
  return {tick:r.tick,unexplained:true}
}

// Independent of the kart registers used by truncate(). An interrupted
// job still finishes. The following $0E8C check ends this lane's scan.
function interruptedJobs(row,players,old){
  const [tick,address,x,,,display,step]=row
  const pc=address&65535,phase=display&3
  const lane=lanes[phase]
  if(!(pc>=0xa304&&pc<=0xa354||pc>=0xad5e&&pc<0xad76||
       pc>=0xa55a&&pc<=0xa7fe||pc>=0xb015&&pc<=0xb0ed))return
  // PHX at $AD6F saves the kart address. TAX then loads a dispatch
  // index into X, so the interrupted JMP needs the saved stack word.
  const kart=address===0x80ad73?row[10]:x
  if(address===0x80ad73)assert.ok(kart>=0x1100&&kart<=0x1700&&!(kart&255),'recapture IRQ with saved X')
  let count=lane.indexOf((kart-4096)/256)+1
  // X already points at the next rival on the branches into the
  // flag test. An IRQ after LDA ($A32A/$A33F) cannot change its flags.
  if([0xa313,0xa318,0xa322,0xa327,0xa33a,0xa33c,0xa34f].includes(pc))count--
  if(pc>=0xa304&&pc<=0xa310||pc===0xa315||pc===0xa31a||pc===0xa31d||pc===0xa31f||pc===0xa324)count=0
  if(pc===0xa354)return
  if(pc===0xa351)count=lane.length
  if(count<0||!count&&pc>=0xa355)return
  const skipped=[]
  for(const id of lane.slice(count)){
    const p=players[id]
    p.force=old[id][1]
    p.cpuTarget=old[id][2]
    skipped.push([id,'motion'])
  }
  const style=step&7
  if(style){
    players[style].cpuStyle=old[style][0]
    skipped.push([style,'style'])
  }
  if(skipped.length)return {tick,phase,address:address.toString(16),skipped}
}

function replay(ref,track,mode,audit,irq,lower,omit=-1){
  const seats=ref.drivers.map((rom,id)=>{
    const driver=[0,3,2,5,1,7,4,6].indexOf(rom)
    return {id,driver,profile:driverClass[driver],online:true,bot:id?1:null,gridRank:ref.grid[id],
      ...(ref.priority?{cpuPriority:ref.priority[id]/2}:{})}
  })
  const r=makeRace(seats,{mode:'cup',track,cc:0,laps:5,enabled:classicItems})
  r.itemRandom.seed=ref.seed
  const first={},events=[]
  const blockTest=validation==='reserve'&&track===3&&mode==='strict'
  const px=x=>Math.round((x/.4+512)*256)
  let total=0,max=0,exact=0,delay=0
  for(let t=r.tick+1;t<ref.frames.length;t++){
    const k=t<0?(t>=-121?ref.countdown[121+t]:''):ref.pads[t]
    if(mode==='irq'&&t>0){
      // When $0E8C is already reset to $FF and this step spans
      // another field, the lane scan reads the next display count.
      const lateScan=irq[t][9]===255&&ref.stalls.includes(t+1)
      r.queue.delay=irq[t][5]-irq[t][6]+Number(lateScan)
    }
    else if(mode!=='strict'&&t>0){
      if(ref.stalls.includes(t))delay++
      r.queue.delay=delay
    }
    const old=r.players.map(fields)
    step(r,new Map([[0,{keys:(k.includes('B')?GAS:0)|(k.includes('L')?LEFT:0)|(k.includes('R')?RIGHT:0)}]]))
    if(t<0)continue
    const f=ref.frames[t],p=r.players[0]
    if(loadName==='load'&&t>=2797&&t<=2815){
      assert.deepEqual([p.dx,p.dy,p.rampZ].map(v=>v||0),[0,1,15].map(i=>f[23][i]),
        'spin, landing and wall reflection at '+t)
    }
    if(lower)assert.deepEqual(r.views[0].blockOrder??[0,3,2,1],lower[t].slice(2),'lower block order at '+t)
    if(blockTest){
      for(const [i,b] of r.castle.entries()){
        const slot=f[24][i]
        assert.equal(b.phase,slot[4],'block phase '+i+' at '+t)
        if([1,3,4].includes(b.phase))assert.equal(b.timer,slot[5],'block timer '+i+' at '+t)
      }
    }
    if(mode==='strict'&&r.queue.delay>delay){
      events.push({tick:t+1})
      delay=r.queue.delay
    }
    if(mode==='irq'){
      const yaw=Math.round(p.dir*32768/Math.PI+16384)<<16>>16
      if(validation==='reserve2'&&track===27&&t>=7418&&t<=7435){
        assert.deepEqual([p.dx,p.dy,Math.floor(p.force),p.rampZ].map(v=>v||0),
          [0,1,2,15].map(i=>f[23][i]),'shell recovery on launch at '+t)
      }
      if(yaw!==f[23][3])first.yaw??=t
      if(omit<0&&road&&ref.start===4&&t>=6236&&t<=6327){
        const q=r.players[7]
        assert.deepEqual([px(q.x),px(q.y),(q.rescueZ||0)*256,q.dx,q.dy],
          [...f[22][6].slice(0,3),...f[25][7].slice(7,9)],'last recoil and rival lift at '+t)
        if(t>=6248)assert.equal((p.rescueZ||0)*256,f[23][15],'lava lift at '+t)
      }
      if(omit<0&&road&&ref.stalls.length===2&&t>=6040&&t<=6086){
        const q=r.players[5],locks=ref.locks[t]
        assert.deepEqual([p.dx,p.dy,p.rack,p.lean,q.dx,q.dy].map(v=>v||0),
          [f[23][0],f[23][1],f[23][6],f[23][8],...f[25][5].slice(7,9)],'renewed contact at '+t)
        const remaining=k=>Math.max(0,(k.contactLock||0)-1)
        assert.deepEqual([remaining(p),remaining(q),q.cpuWall||0],
          [locks[0][4],locks[5][4],locks[5][3]],'kart and wall locks at '+t)
      }
      if(validation==='validation'&&track===27&&t>=6160&&t<=6173){
        assert.deepEqual([p.dx,p.dy,yaw,p.rack,p.lean].map(v=>v||0),
          [0,1,3,6,8].map(i=>f[23][i]),'second wall contact at '+t)
      }
      if(check&&!validation&&(track===3?t>=7592&&t<=7622:t>=5157&&t<=5162)){
        assert.deepEqual([p.dx,p.dy,yaw,p.rack,p.lean].map(v=>v||0),
          [0,1,3,6,8].map(i=>f[23][i]),'contact and release at '+t)
        if(track===3&&t===7604){
          assert.equal((r.views[0].q.n-1)*256+4096,ref.frames[t-1][26][0])
          assert.equal(r.views[0].distance,ref.frames[t-1][26][1])
        }
      }
      if(check&&!validation&&track===27&&t>=4034&&t<=4467){
        assert.deepEqual(r.objects.map(o=>0x1a00+128*o.slot).sort((a,b)=>a-b),
          f[15].map(o=>o[0]),'lava throw and slot reuse at '+t)
        if(t===4035){
          const o=r.objects.find(o=>o.slot===0)
          assert.deepEqual([o.px,o.py,o.z,o.vz,o.armed],[5,6,7,10,4].map(i=>f[15][0][i]))
        }
      }
      const event=t===omit?null:interruptedJobs(irq[t],r.players,old)
      if(event)events.push(event)
      if(r.players.some((q,i)=>i&&fields(q).some((v,j)=>v!==f[25][i][j])))first.register??=t
    }
    const error=Math.hypot(px(p.x)/256-f[17],px(p.y)/256-f[18])
    total+=error
    max=Math.max(max,error)
    if(error)first.player??=t
    else exact++
    if(f[22].some(([x,y],j)=>px(r.players[j+1].x)!==x||px(r.players[j+1].y)!==y))first.cpu??=t
    if(f[25].some((row,j)=>row[6]!==r.players[j].rank))first.rank??=t
    if(p.rank!==f[10])first.humanRank??=t
    if(mode==='suffix'&&first.unexplained==null&&first.cpu==null&&first.player==null){
      const event=truncate(r,old,f[25])
      if(event?.unexplained)first.unexplained=t
      else if(event)events.push(event)
    }
    // At the landing in the extra Classic run both cars overlap. With
    // the earlier scheduler differences isolated, test the actual impact,
    // including the rival's suspended vertical motion, against raw WRAM.
    if(mode==='suffix'&&!road&&track===3&&ref.stalls.length===2&&t>=5196&&t<=5199){
      assert.deepEqual([p.rampZ,r.players[7].rampZ,p.dx,p.dy],
        [f[23][15],f[22][6][2],f[23][0],f[23][1]],'landing at '+t)
      assert.equal(!!p.contactLock,t>=5198)
    }
    if(mode==='suffix'&&track===27&&ref.stalls.length===0){
      if(t===6936||t===6944){
        assert.equal(r.views[0].q,undefined)
        assert.equal(r.players[1].cpuStyle,f[25][1][0])
        if(audit)assert.deepEqual(audit.rows[t].slice(0,6),
          t===6936?[19,-3,8,9,0,0]:[18,-62,8,9,0,8])
      }
      if(t>=7657&&t<=7669){
        const yaw=Math.round(p.dir*32768/Math.PI+16384)<<16>>16
        // Signed integer registers have a single representation of zero.
        assert.deepEqual([p.dx,p.dy,yaw,p.rack,p.lean,p.rampZ].map(v=>v===0?0:v),
          [0,1,3,6,8,15].map(i=>f[23][i]),'airborne collision '+t)
        if(audit)assert.equal(Math.max(0,(p.contactLock||0)-1),audit.rows[t][6])
      }
    }
  }
  return {mode,first,exact,mean:total/ref.frames.length,max,events,
    ...(omit<0?{}:{line:r.players.map(q=>q.rank),expected:ref.line})}
}
const validation=['validation','reserve','reserve2'].find(k=>process.argv.includes('--'+k))
const report=[],check=validation||process.argv.includes('--irq-check')
const starts={queue:[3,3054],crowd:[4,5020],load:[5,2740]}
const loadName=Object.keys(starts).find(k=>process.argv.includes('--'+k+'-check')||process.argv.includes('--'+k+'-verify'))
const loadCheck=!!loadName
const verifyLoad=loadCheck&&process.argv.includes('--'+loadName+'-verify')
const road=loadCheck||process.argv.includes('--road-irq')
const branches=(verifyLoad?['BL2','BL6','BL10','BR2','BR6','BR10']:['base','left','right','coast','wide','tight']).map(k=>'gp-'+loadName+'-'+k)
const branchPads=new Set()
for(const [pack,track] of road?[['classic',3]]:[['classic',3],['horizons',27]]){
  for(const series of loadCheck?branches:road?[3,4,5,6].map(n=>'gp-road-check-classic-'+n):check?[validation?'gp-irq-'+validation+'-source':'gp-irq-source']:['gp-complete','gp-castle-control']){
    const data=JSON.parse(readFileSync(dir+series+(road?'':'-'+pack)+'.json'))
    const ref=road?data:data.runs.find(q=>q.heat===3)
    assert.equal(ref.heat,3)
    assert.equal(ref.pads.length,ref.frames.length)
    let audit
    if(!road&&!check&&process.argv.includes('--projection')){
      const variant=series==='gp-complete'?'complete':'control'
      audit=JSON.parse(readFileSync(dir+'gp-projection-'+variant+'-'+pack+'.json'))
      assert.equal(audit.course,ref.course)
      assert.deepEqual(audit.pads,ref.pads)
      assert.equal(audit.rows.length,ref.frames.length)
      for(const [t,row] of audit.rows.entries()){
        assert.equal(row[3],10-(t?ref.frames[t-1][15].length:0),pack+' sprite budget '+t)
      }
    }
    let irq
    if(loadCheck){
      const [run,start]=starts[loadName]
      assert.equal(ref.rows.length,ref.frames.length-start+ref.stalls.length)
      const source=JSON.parse(readFileSync(dir+'gp-road-check-classic-'+run+'.json'))
      assert.deepEqual(ref.pads.slice(0,start),source.pads.slice(0,start))
      if(series.endsWith('-base')){
        assert.deepEqual(ref.pads,source.pads.slice(0,ref.pads.length))
        assert.deepEqual(ref.frames.slice(start),source.frames.slice(start,ref.frames.length))
      }
      const inputs=ref.pads.slice(start).join(',')
      assert.ok(!branchPads.has(inputs),'duplicate controller branch')
      branchPads.add(inputs)
      assert.deepEqual(ref.rows.filter(q=>q[6]===337+q[0]).map(q=>q[0]),
        Array.from({length:ref.frames.length-start},(_,i)=>start+i))
    }else if(road||check||process.argv.includes('--irq')){
      const variant=validation|| (check?'check':series==='gp-complete'?'complete':'control')
      const capture=JSON.parse(readFileSync(dir+(road?series+'-irq':'gp-irq-'+variant+'-'+pack)+'.json'))
      assert.equal(capture.course,ref.course)
      assert.deepEqual(capture.pads,ref.pads)
      assert.deepEqual(capture.stalls,ref.stalls)
      assert.equal(capture.rows.length,ref.frames.length+ref.stalls.length)
      for(const row of capture.rows){
        assert.equal(row[5],row[7])
        assert.equal(row[6],row[8])
      }
      irq=capture.rows.filter(([tick,,,,,,step])=>step===337+tick)
      assert.equal(irq.length,ref.frames.length)
      for(const [t,row] of irq.entries()){
        assert.equal(row[0],t)
      }
    }
    let lower
    if(process.argv.includes('--block-order')){
      assert.ok(!road&&irq,'use --irq, --irq-check or a named validation run')
      const variant=validation||(check?'check':series==='gp-complete'?'complete':'control')
      const capture=JSON.parse(readFileSync(dir+'gp-block-order-'+variant+'-'+pack+'.json'))
      assert.equal(capture.course,ref.course)
      assert.deepEqual(capture.pads,ref.pads)
      assert.equal(capture.rows.length,ref.frames.length)
      lower=capture.rows
    }
    const modes=loadCheck||process.argv.includes('--free')?['strict']:check?['strict','clock','irq']:['strict','clock','suffix']
    if(irq&&!check&&!process.argv.includes('--free'))modes.push('irq')
    for(const mode of modes){
      const compareOrder=lower&&(mode==='irq'||mode==='strict'&&validation==='reserve'&&track===3)
      const row={pack,series,stalls:ref.stalls,...replay(ref,track,mode,audit,irq,compareOrder?lower:null)}
      if(compareOrder)row.blockFrames=lower.length
      // Restore one measured CPU job group at a time. This reports
      // sensitivity only and never contributes to a passing free run.
      if(process.argv.includes('--sensitivity')&&road&&mode==='irq'){
        assert.deepEqual(row.first,{})
        row.sensitivity=row.events.map(({tick})=>{
          const {first,line,expected}=replay(ref,track,mode,null,irq,null,tick)
          return {tick,first,line,expected}
        })
      }
      report.push(row)
      console.log(JSON.stringify(row))
    }
  }
}
const label=verifyLoad?loadName+'-verify':loadCheck?loadName:road?'road':validation||(check?'check':'report')
const suffix=process.argv.includes('--free')?'-free':''
writeFileSync(dir+'gp-queue-'+label+suffix+'.json',JSON.stringify(report,null,2))
if(validation==='reserve')assert.deepEqual(report.find(r=>r.pack==='classic'&&r.mode==='strict').first,{})
if(loadCheck)for(const row of report){
  assert.equal(row.first.player,undefined,row.series+' driver position')
  if(['gp-load-base','gp-load-coast','gp-load-wide','gp-crowd-base','gp-crowd-left','gp-crowd-coast'].includes(row.series)){
    assert.deepEqual(row.first,{})
    assert.deepEqual(row.events.map(e=>e.tick),row.stalls)
  }
}
if(loadCheck){
  const mismatches=report.filter(row=>Object.keys(row.first).length||
    row.events.map(e=>e.tick).join()!==row.stalls.join())
  assert.deepEqual(mismatches.map(row=>row.series),[],'free CPU field and display stalls')
}
for(const row of report)if(row.mode==='strict'&&row.series.startsWith('gp-road-check-classic-')){
  assert.deepEqual(row.events.map(e=>e.tick),row.stalls)
  assert.deepEqual(row.first,{})
}
for(const row of report)if(row.mode==='irq'){
  assert.deepEqual(row.first,{},row.pack+' '+row.series+' with measured interrupts')
}
