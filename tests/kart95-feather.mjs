// Match Race with two controllers. The first kart earns the feather on course.
import {waitOnGrid} from './kart95-match-start.mjs'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicItems,GAS,BRAKE,FIRE,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {scale,turnUnit} from '../app/public/kart95/physics.js'

const dir='out/kart95-snes/',rows=[]
const coord=v=>v>=32768?v-65536:v
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync(dir+'feather-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(data.runs.length,28)
  assert.equal(new Set(data.runs.map(r=>r.name)).size,28)
  for(const {name,initial,frames,button,keys} of data.runs)for(const mirror of [false,true]){
    const flip=mirror?-1:1
    const input={B:GAS,Y:BRAKE,A:FIRE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
    const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
      {mode:'race',track:data.index,cc:1,laps:5,enabled:classicItems,driftTurbo:false,mirror})
    r.tick=0
    waitOnGrid(r,data.clock)
    r.itemRandom.seed=initial[0]
    r.panelPhase=initial[1]
    r.coinPhase=data.phase
    const issues={},errors=[],log=[],[p]=r.players
    const angle=v=>Math.round((v*flip+Math.PI/2)/turnUnit)<<16>>16
    let drop=0,release=0
    assert.equal(frames[button-2][15],0xc001)
    assert.equal(frames[button-1][10],480)
    for(const [index,a] of frames.entries()){
      step(r,new Map([[0,{keys:[...keys[index]].reduce((n,k)=>n|input[k],0)}],[1,{keys:0}]]))
      const t=r.tick-button+1
      const check=(field,x,y)=>{if(!(Math.abs(x-y)<1e-8))issues[field]??=[t,x,y]}
      const x=p.x/.4+512,y=p.y*flip/.4+512
      const dist=Math.hypot(coord(a[0])-x,coord(a[1])-y)
      errors.push(dist)
      check('pos',dist,0)
      check('speed',a[2],p.v/scale)
      check('dir',a[3],angle(p.dir))
      check('heading',a[4],angle(p.heading))
      check('face',a[5],(angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16)
      check('rack',a[6],(p.rack||0)*flip)
      check('coins',a[8],p.coins)
      check('height',a[9]*256,p.rescue?p.rescueZ*256:p.hopZ||0)
      check('vz',a[10],p.hopV||0)
      check('jump',a[11]===2,!!p.feather)
      check('fall',a[11]===4,!!p.rescue)
      check('dx',a[12],p.dx||0)
      check('dy',a[13],(p.dy||0)*flip)
      check('force',a[14],p.force||0)
      check('slot',a[15]>>>12,p.item?12:p.cycle!=null?(p.flash!=null?8:10):0)
      check('yaw',a[17],p.camera[3]<<16>>16)
      if(t>=2&&t<=37)check('sprite',a[18],70-p.featherBuffer[0])
      if(t>=3&&t<=38)check('screen',frames[index-1][18],70-p.featherView[0])
      if(!drop&&a[11]===4)drop=t
      if(drop&&!release&&a[11]===0)release=t
      if(t>=0&&process.env.KART_DEBUG&&!mirror)log.push([t,x,y,p.v/scale,angle(p.dir),angle(p.heading),p.rack,p.hopZ,p.hopV,p.feather,p.dx,p.dy,p.force,p.impact,p.rescue,p.rescueZ,p.zone,p.coins,p.item,p.camera[3]])
    }
    const row={pack,name,mirror,frames:frames.length,drop,release,issues,
      mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
    rows.push(row)
    if(log.length)writeFileSync(dir+'debug-feather-'+pack+'-'+name+'.json',JSON.stringify(log))
  }
}
writeFileSync(dir+'feather-comparison.json',JSON.stringify(rows,null,2))
const before=existsSync(dir+'feather-before.json')?JSON.parse(readFileSync(dir+'feather-before.json')):[]
const fmt=n=>n==null?'–':n.toFixed(5).replace('.',',')
const report=['# Feder im Zweierduell','',
  'Schritt 1 ist der Tastendruck. Abstände in Kartenpixeln über alle Frames ab Rennbeginn. Die sechs nachträglichen Lenktests mit gehaltenen Tasten haben keinen Vorherwert.','',
  '| Paket | Fahrt | Mirror | Frames | Absturz | Absetzen | Erste Abweichung vorher | Mittel vorher | Max. vorher | Erste Abweichung jetzt | Mittel jetzt | Max. jetzt |',
  '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
const first=r=>Object.values(r?.issues||{})[0]?.[0]??'–'
for(const r of rows){
  const old=before.find(b=>b.pack===r.pack&&b.name===r.name&&b.mirror===r.mirror)
  report.push('| '+[r.pack,r.name,r.mirror?'ja':'nein',r.frames,r.drop||'–',r.release||'–',first(old),
    fmt(old?.mean),fmt(old?.max),first(r),fmt(r.mean),fmt(r.max)].join(' | ')+' |')
}
writeFileSync(dir+'feather-report.md',report.join('\n')+'\n')
const bad=rows.filter(r=>Object.keys(r.issues).length)
console.log(rows.length,'runs,',rows.reduce((s,r)=>s+r.frames,0),'frames,',bad.length,'failed',bad[0]??'')
assert.equal(bad.length,0)
