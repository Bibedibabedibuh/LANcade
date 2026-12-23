// Two-player Battle. Use the same input sequence from race start and never
// copy later reference coordinates into the running simulation.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicItems,GAS,BRAKE,FIRE,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {scale,turnUnit} from '../app/public/kart95/physics.js'

const dir='out/kart95-snes/',rows=[]
const balloons=process.argv.includes('--balloons')
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync(dir+(balloons?'balloons-':'star-')+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  const count=pack==='classic'?23:24
  assert.equal(data.runs.length,count)
  assert.equal(new Set(data.runs.map(r=>r.name)).size,count)
  const race=(track,mirror)=>makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
    {mode:'arena',track,cc:1,laps:5,enabled:classicItems,driftTurbo:false,mirror,balloons})
  for(const mirror of [false,true]){
    const flip=mirror?-1:1
    const input={B:GAS,Y:BRAKE,A:FIRE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
    const angle=v=>Math.round((v*flip+Math.PI/2)/turnUnit)<<16>>16
    assert.equal(data.grids.length,4)
    for(const {index,map,start} of data.grids){
      const r=race(index,mirror)
      assert.equal(r.road.art.id,'map-'+map)
      for(const [j,p] of r.players.entries()){
        const [x,y,,dir]=start[j]
        assert.deepEqual([p.x,p.y,angle(p.dir)],[(x-512)*.4,(y-512)*.4*flip,dir])
      }
    }
    for(const {name,frames,button,keys,pads,lives} of data.runs){
      const sampled=process.env.KART_EXTERNAL?keys:pads
      const changed=pads.flatMap((s,i)=>[...s].sort().join('')===[...keys[i]].sort().join('')?[]:[i-button+2])
      const r=race(data.index,mirror)
      r.tick=0
      ;[r.itemRandom.seed,r.panelPhase,r.coinPhase,r.starPhase]=data.initial
      const issues={},errors=[],log=[]
      let hit=0,release=0
      assert.equal(frames[button-2][0][15],0xc002)
      assert.equal(frames[button-1][0][16],512)
      for(const [index,pair] of frames.entries()){
        step(r,new Map([[0,{keys:[...sampled[index]].reduce((n,k)=>n|input[k],0)}],[1,{keys:0}]]))
        const t=r.tick-button+1
        if(!hit&&pair[1][11]===20)hit=t
        if(!release&&t>1&&!pair[0][16])release=t
        const trace=[]
        pair.forEach((a,j)=>{
          const p=r.players[j]
          const check=(field,x,y)=>{if(!(Math.abs(x-y)<1e-8))issues[(j?'q.':'')+field]??=[t,x,y]}
          if(balloons)check('balloons',lives[index][j],p.balloons)
          const x=p.x/.4+512,y=p.y*flip/.4+512
          const dist=Math.hypot(a[0]-x,a[1]-y)
          errors.push(dist)
          check('pos',dist,0)
          check('speed',a[2],p.v/scale)
          check('dir',a[3],angle(p.dir))
          check('heading',a[4],angle(p.heading))
          check('face',a[5],(angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16)
          check('rack',a[6],(p.rack||0)*flip)
          check('dx',a[12],p.dx||0)
          check('dy',a[13],(p.dy||0)*flip)
          check('force',a[14],p.force||0)
          check('slot',a[15]>>>12,p.item?12:p.cycle!=null?(p.flash!=null?8:10):0)
          check('star',a[16],p.star||0)
          check('protected',!!(a[19]&32768),!!p.star)
          if(j===0&&a[16])check('palette',a[22],p.starPalette)
          if(j===0&&index&&frames[index-1][0][16])check('display',frames[index-1][0][22],p.starView)
          check('yaw',a[17],p.camera[3]<<16>>16)
          check('spin',a[11]===20,!!p.shellSpin)
          if(t>=0&&process.env.KART_DEBUG&&!mirror)trace.push([x,y,p.v/scale,angle(p.dir),angle(p.heading),p.faceOffset,p.rack,p.dx,p.dy,p.force,p.star,p.impact,p.bump,p.skid,p.slide,p.lean,p.shellSpin,p.shellLock,p.hits,p.camera[3]])
        })
        if(trace.length)log.push(trace)
      }
      if(r.players[0].hits!==Number(!!hit))issues.points=[hit,Number(!!hit),r.players[0].hits]
      rows.push({pack,name,mirror,frames:frames.length,hit,release,changed,issues,
        mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)})
      if(log.length)writeFileSync(dir+'debug-star-'+pack+'-'+name+'.json',JSON.stringify(log))
    }
  }
}
const external=!!process.env.KART_EXTERNAL
writeFileSync(dir+(balloons?'balloons':'star')+(external?'-external.json':'-comparison.json'),JSON.stringify(rows,null,2))
const bad=rows.filter(r=>Object.keys(r.issues).length)
console.log(rows.length,'runs,',rows.reduce((s,r)=>s+r.frames,0),'frames,',bad.length,'differences')
if(external){
  // The game repeats the last pad word on a missed poll. Keep these
  // differences visible instead of shifting the whole trace by a tick.
  const expected={'spin-left':46,'spin-right':46,'hit-brake':38}
  assert.equal(bad.length,6)
  for(const r of bad){
    assert.equal(r.pack,'classic')
    assert.equal(r.issues.force[0],expected[r.name])
    assert.ok(r.changed.includes(r.issues.force[0]))
  }
}else{
  const path=dir+'star-before.json'
  const before=existsSync(path)?JSON.parse(readFileSync(path)):[]
  const fmt=n=>n==null?'–':n.toFixed(5).replace('.',',')
  const report=['# Stern im Battle-Modus','',
    'Schritt 1 ist der Tastendruck. Abstände beider Karts in Kartenpixeln über alle Frames ab Start. Die ursprünglichen 40 Fahrten haben Vorherwerte mit angeglichenen Startplätzen. Die Spalte Eingabe nennt abweichende Abtastzeitpunkte der Konsole. Die Messung verwendet die abgetasteten Tasten.','',
    '| Paket | Fahrt | Mirror | Frames | Eingabe | Rammen | Schutz aus | Erste Abweichung vorher | Mittel vorher | Max. vorher | Erste Abweichung jetzt | Mittel jetzt | Max. jetzt |',
    '| --- | --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
  const first=r=>Object.values(r?.issues||{})[0]?.[0]??'–'
  for(const r of rows){
    const old=before.find(b=>b.pack===r.pack&&b.name===r.name&&b.mirror===r.mirror)
    report.push('| '+[r.pack,r.name,r.mirror?'ja':'nein',r.frames,r.changed.join(', ')||'–',r.hit||'–',r.release||'–',
      first(old),fmt(old?.mean),fmt(old?.max),first(r),fmt(r.mean),fmt(r.max)].join(' | ')+' |')
  }
  writeFileSync(dir+(balloons?'balloons':'star')+'-report.md',report.join('\n')+'\n')
  assert.equal(bad.length,0,JSON.stringify(bad[0]))
}
