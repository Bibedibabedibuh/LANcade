// Generate with --gp-coast-fast --gp-road-check --cup-index 1 or 2, or 3 for --special.
// Score the ROM order independently so a driving error cannot hide a
// scoring error. Each replay begins on the original grid for that heat.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step,priority} from '../app/games/kart95/race.mjs'
import {scoreHeat,nextGrid} from '../app/games/kart95/index.mjs'
import {driverClass,classicItems,GAS,LEFT,RIGHT,tracks} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const dir='out/kart95-snes/gp-road-',rom=[0,3,2,5,1,7,4,6]
const mirror=process.argv.includes('--mirror'),flip=mirror?-1:1
// Coordinates in the captures are unsigned 16.8, including negative
// positions beyond the northern edge during a fall.
const signed=v=>v>=0x800000?v-0x1000000:v
const report=[]
const special=process.argv.includes('--special')
for(const cup of special?[3]:[1,2])for(const pack of ['classic','horizons']){
  let grid,heat=0,attempts=4,previousSeed
  const board=Array.from({length:8},(_,i)=>({id:7-i,points:0,wins:0}))
  for(let n=0;heat<5&&attempts>0;n++){
    const ref=JSON.parse(readFileSync(dir+'cup'+cup+'-'+pack+'-'+n+'.json'))
    if(special)assert.equal(ref.cc,1)
    assert.equal(ref.start,attempts)
    assert.equal(ref.heat,heat)
    assert.deepEqual(board.map(p=>p.id),ref.board)
    assert.deepEqual(ref.drivers.map((_,id)=>board.find(p=>p.id===id).points),ref.total)
    const track=(pack==='classic'?0:24)+5*cup+heat
    const seats=grid??ref.drivers.map((d,id)=>({id,driver:rom.indexOf(d),profile:driverClass[rom.indexOf(d)],online:true,bot:id?1:null}))
    const probe=track===35?dir+'cup2-probe-horizons-'+n:null
    const pan=probe?JSON.parse(readFileSync(probe+'-pan.json')):null
    const school=probe?JSON.parse(readFileSync(probe+'.json')).school:null
    const moles=track===15
    if(moles&&n)assert.equal(previousSeed,ref.resetSeed)
    const race=makeRace(seats,{mode:'cup',track,cc:special?1:0,laps:5,enabled:classicItems,mirror},
      moles?previousSeed:pan?.[0][2],moles?n>0:!!pan&&n>1)
    race.gpAttempts=attempts
    if(pan||moles)assert.equal(race.itemRandom.seed,ref.seed)
    else race.itemRandom.seed=ref.seed
    assert.deepEqual(race.players.map(p=>rom[p.driver]),ref.drivers)
    assert.deepEqual(race.players.map(p=>p.gridRank),ref.grid)
    assert.deepEqual(race.players.map(p=>2*priority(p)),ref.priority)
    const field=seats.map((q,id)=>({...q,rank:ref.result[id],finish:ref.finish-337}))
    const outcome=scoreHeat(field,board,attempts,pack)
    assert.deepEqual(field.map(p=>p.points),ref.points)
    assert.deepEqual(board.map(p=>p.id),ref.standing)
    assert.equal(outcome.attempts,ref.after??ref.minimum)
    grid=nextGrid(field,board)
    const row={pack,cup,n,track,name:tracks[track].name,steps:ref.frames.length,first:{},mean:0,max:0}
    let k=0,expected
    for(let t=race.tick+1;t<ref.frames.length;t++){
      const pad=t<0?ref.countdown[121+t]??'':ref.pads[t]
      const keys=(pad.includes('B')?GAS:0)|(pad.includes('L')?(mirror?RIGHT:LEFT):0)|(pad.includes('R')?(mirror?LEFT:RIGHT):0)
      step(race,new Map([[0,{keys}]]))
      if(t<0)continue
      if(ref.crossings[k]?.[0]===t)expected=ref.crossings[k++][1]
      const f=ref.frames[t]
      if(moles){
        for(const [i,o] of race.moles.slots.entries()){
          const [,,z,v,state,timer]=f[24][i]
          assert.ok(o.z===z&&o.state===state&&o.timer===timer&&(state!==4||o.v===v),
            'Donut Plains 3 mole '+i+' attempt '+n+' step '+t)
        }
        if(n===0&&t>=8711&&t<=8721||n===3&&(t>=3384&&t<=3396||t>=6182&&t<=6192)){
          const q=race.players[0]
          assert.deepEqual([q.dx,q.dy*flip||0,q.bump||0,q.hopZ||q.waterZ||0],
            [0,1,12,15].map(i=>f[23][i]),'Donut Plains 3 impulse '+n+' step '+t)
        }
      }
      if(school){
        assert.equal(race.players[0].coins,f[23][13],'Evening Isles 2 coins '+n+' step '+t)
        assert.deepEqual(race.fish.objects.map(o=>[o.x,o.y,o.dx+0,o.dy+0,o.z]),
          school[t].map((o,i)=>[...o.slice(0,4),f[24][i][2]]),'Evening Isles 2 '+n+' step '+t)
      }
      if(track===5&&t>=3958&&t<=3991||track===29&&(n===0?
        t>=4394&&t<=4400||t>=10870&&t<=10877:t>=3680&&t<=3690||t>=6125&&t<=6136)){
        const q=race.players[0]
        assert.deepEqual([q.dx,q.dy*flip||0,Math.floor(q.v*912/26+1e-8),q.force,q.slide*flip||0,q.rampZ||q.waterZ||0],
          [f[23][0],f[23][1],f[9],f[23][2],f[23][7],f[23][15]],tracks[track].name+' motion at '+t)
      }
      if(track===35&&n>=2&&t>=469&&t<=510){
        assert.deepEqual(race.players.map(q=>q.rank),f[25].map(a=>a[6]),'Evening Isles 2 order at '+t)
        const q=race.players[0]
        assert.deepEqual([q.dx,q.dy*flip],[f[23][0],f[23][1]],'Evening Isles 2 contact at '+t)
      }
      if(track===6&&n>=2&&t>=73&&t<=82){
        const q=race.players[0]
        assert.deepEqual([q.hopZ||0,q.bump||0,(q.slide||0)*flip||0,q.dx,q.dy*flip],
          [15,12,7,0,1].map(i=>f[23][i]),'Ghost Valley 2 seam contact at '+t)
      }
      for(const [id,p] of race.players.entries()){
        const [x,y]=id?f[22][id-1]:[f[17]*256,f[18]*256]
        const error=Math.hypot(Math.round((p.x/.4+512)*256)-signed(x),Math.round((p.y*flip/.4+512)*256)-signed(y))/256
        if(track===39&&n===0&&!id&&t>=5962&&t<=6145)
          assert.equal(error,0,'Jungle Ruins 3 wrong-way to lava rescue, step '+t)
        assert.ok(Number.isFinite(error))
        if(!id){row.mean+=error/ref.frames.length;row.max=Math.max(row.max,error)}
        if(error)row.first[id?'cpu':'human']??=[t,id]
        if(id&&[p.cpuStyle,p.force??0,p.cpuTarget].some((v,j)=>v!==f[25][id][j]))row.first.control??=[t,id]
        if(p.rank!==f[25][id][6])row.first.rank??=[t,id]
        if(p.linePass!==expected[id][0]||(p.gate?p.lap:-1)!==expected[id][1])row.first.crossing??=[t,id]
      }
    }
    assert.equal(k,ref.crossings.length)
    const p=race.players[0]
    const splits=ref.times.map((time,i)=>(Math.floor(time/100)-Math.floor((ref.times[i-1]??0)/100))*10)
    row.times=p.finish===ref.times[4]/10&&JSON.stringify(p.splits)===JSON.stringify(splits)&&p.best===Math.min(...splits)
    row.line=race.players.every((q,i)=>q.rank===ref.line[i])
    for(let age=0;p.finish!=null&&!race.done&&age<60000;age++){
      if(age>940&&age%80===0)race.confirmRankOut=true
      step(race,new Map())
    }
    row.result=!!race.done&&race.players.every((q,i)=>q.rank===ref.result[i])
    previousSeed=race.itemRandom.seed
    report.push(row)
    console.log(track,n,row.first,row.times,row.line,row.result)
    attempts=outcome.attempts
    if(!outcome.failed)heat++
  }
}
writeFileSync(dir+(special?'special':'cups')+(mirror?'-mirror':'')+'.json',JSON.stringify(report,null,2))
console.log('PASS isolated points, standings, grid and attempts',report.length)
if(special){
  assert.equal(report.length,8)
  const exact=report.filter(r=>!Object.keys(r.first).length&&r.times&&r.line&&r.result)
  assert.equal(exact.filter(r=>r.track===15).length,4,'Donut Plains 3 with all retries')
  console.log('Special Cup exact races',exact.length,'/',report.length)
  assert.equal(exact.length,report.length,'Special Cup including Jungle Ruins 3 landings')
}else{
const choco=report.filter(r=>r.track===11),isles=report.filter(r=>r.track===35)
assert.equal(choco.length,4)
assert.equal(isles.length,4)
assert.ok(choco.every(r=>!Object.keys(r.first).length&&r.times&&r.line&&r.result),'Choco Island 2 plant projection')
assert.ok(isles.every(r=>r.max===0&&r.times&&r.line&&r.result&&!r.first.rank&&!r.first.crossing))
console.log('PASS Evening Isles 2 fish, coins, player positions and race order',isles.reduce((n,r)=>n+r.steps,0))
const beach=report.find(r=>r.track===10&&r.n===0)
assert.equal(beach.max,0,'Koopa Beach 1 grip recovery from step 120')
assert.ok(beach.times&&beach.line&&beach.result&&!beach.first.rank&&!beach.first.crossing)
console.log('PASS Koopa Beach 1 player positions and race order',beach.steps)
const valley=report.filter(r=>r.track===6)
assert.equal(valley.length,4)
assert.ok(valley.every(r=>!Object.keys(r.first).length&&r.result&&r.line&&r.times))
console.log('PASS Ghost Valley 2 contact, positions, laps and rankings',valley.length)
const skips=report.filter(r=>r.track===5||r.track===29)
assert.equal(skips.length,5)
assert.ok(skips.every(r=>!Object.keys(r.first).length&&r.result&&r.line&&r.times))
console.log('PASS Choco Island 1 and Sparkle Oasis 2 trap, ramp and water',skips.length)
assert.equal(report.length,19)
assert.ok(report.every(r=>r.max===0&&r.times&&r.line&&r.result&&!Object.keys(r.first).length),
  'unassisted field positions, CPU controls, laps and rankings')
console.log('PASS field positions, CPU controls, laps and rankings',report.length,'races',report.reduce((n,r)=>n+r.steps,0),'steps')
}
