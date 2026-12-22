// Capture the original USA run with build/kart95-snes.py --shell.
import {waitOnGrid} from './kart95-match-start.mjs'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicItems,scatteredCoins,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {scale,turnUnit} from '../app/public/kart95/physics.js'

const dir='out/kart95-snes/',rows=[]
const data=JSON.parse(readFileSync(dir+'shell-classic.json'))
const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/classic.kart95'
const {pack}=parsePack(readFileSync(file,'utf8'))
assert.equal('0x'+pack.version,data.crc)
setExpansions([pack])
for(const mirror of [false,true])for(const {player,delay,after,frames} of data.runs){
  const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
    {mode:'race',track:3,mirror,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
  r.tick=0
  r.panelPhase=data.slot
  r.coinPhase=data.phase
  waitOnGrid(r,data.clock)
  const p=r.players[player],issues={},flip=mirror?-1:1,errors=[]
  const angle=v=>Math.round((v*flip+Math.PI/2)/turnUnit)<<16>>16
  let hit=0,expected=0
  for(const [index,f] of frames.entries()){
    const keys=index<delay?0:index<261?GAS:!after?0:GAS|(after.length===1?0:(after==='BR')!==mirror?RIGHT:LEFT)
    step(r,new Map([[player,{keys}]]))
    if(!hit&&(p.shellSpin||p.spin))hit=r.tick
    if(!expected&&f[17])expected=r.tick
    const check=(field,a,b)=>{if(Math.abs(a-b)>1e-8)issues[field]??=[r.tick,a,b]}
    const d=Math.hypot(f[0]-(p.x/.4+512),f[1]-(p.y*flip/.4+512))
    errors.push(d)
    check('pos',d,0)
    check('speed',f[2],p.v/scale)
    check('rack',f[6],(p.rack||0)*flip)
    const o=r.objects.find(o=>o.slot===1)
    check('shell',Number(!!f[18]),Number(!!o))
    if(f[18]&&o){
      check('shellX',f[18][0],o.px)
      check('shellY',f[18][1],o.py)
      check('shellZ',f[18][2],o.flight||0)
    }
    check('dir',f[3],angle(p.dir))
    check('travel',f[4],angle(p.heading))
    check('face',f[5],(angle(p.dir)+(p.faceOffset||0)*flip)<<16>>16)
    check('coins',f[8],p.coins)
    const spray=scatteredCoins(p,0)
    check('scatter',f[19]?.[0]??0,spray.length?128-p.scatterAge:0)
    if(f[19]){
      const tiles=spray.filter(([,y,,,wait])=>!wait&&(!player||(y>>8)!==112))
        .map(([x,y,,,,tile])=>[x>>8,y>>8,[96,134,162][tile]])
      if(JSON.stringify(tiles)!==JSON.stringify(f[19][2]))issues.tiles??=[r.tick,f[19][2],tiles]
      check('count',f[19][1].length,spray.length)
      for(const [i,coin] of f[19][1].entries())for(const [j,value] of coin.entries()){
        check('coin'+i+'-'+j,value,spray[i]?.[j]??-99999)
      }
    }
    if(f[13]===26&&index>0&&frames[index-1][13]===26){
      check('yaw',f[20],angle(p.shellYaw))
      if(frames[index-2]?.[13]===26)check('displayYaw',frames[index-1][20],angle(p.shellView))
    }
    check('dx',f[10],p.dx||0)
    check('dy',f[11],(p.dy||0)*flip)
    check('force',f[12],Math.floor(p.force||0))
    check('spin',Number(f[13]===26),Number(!!p.shellSpin))
    check('lean',f[14],(p.lean||0)*flip)
  }
  rows.push({player,delay,after,mirror,hit,expected,issues,frames:frames.length,
    mean:errors.reduce((s,n)=>s+n,0)/errors.length,max:Math.max(...errors)})
}
writeFileSync(dir+'shell-comparison.json',JSON.stringify(rows,null,2))
const before=existsSync(dir+'shell-before.json')?JSON.parse(readFileSync(dir+'shell-before.json')):[]
const table=['# K08 · Schwarze Kugel auf Bowser Castle 1','',
  '100 cc, zwei Karts. Der andere Fahrer bleibt stehen. Eingaben gelten ab Frame 262. Die Lenkangaben beschreiben das ungespiegelte Manöver. Die Mirror-Kontrolle vertauscht links und rechts. Positionsfehler in Kartenpixeln. Ein Strich kennzeichnet fehlende Vorherwerte. Die frühere Messung prüfte die Flugbahnen der Münzen und den Kamerawinkel noch nicht.','',
  '| Fahrer | Mirror | Gas nach Frames | Eingabe | Erster Fehler vorher | Mittel vorher | Max. vorher | Erster Fehler jetzt | Mittel jetzt | Max. jetzt | Treffer ROM | Treffer vorher | Treffer jetzt |',
  '|---|---|---:|---|---|---:|---:|---|---:|---:|---:|---:|---:|']
const stats=r=>{
  if(!r)return ['–','–','–']
  const first=Object.entries(r.issues).sort((a,b)=>a[1][0]-b[1][0])[0]
  return [first?first[1][0]+' ('+(first[0]==='coins'?'Münzen':first[0])+')':'keiner',
    ...[r.mean,r.max].map(n=>n.toFixed(6).replace('.',','))]
}
for(const r of rows){
  const old=before.find(t=>t.player===r.player&&t.delay===r.delay&&t.mirror===r.mirror&&(t.after??'B')===r.after)
  const keys={B:'Gas',BL:'Gas + links',BR:'Gas + rechts','':'Ausrollen'}
  table.push('| '+[r.player?'Luigi':'Mario',r.mirror?'ja':'nein',r.delay,keys[r.after],...stats(old),...stats(r),
    r.expected||'vorbei',old?old.hit||'vorbei':'–',r.hit||'vorbei'].join(' | ')+' |')
}
writeFileSync(dir+'shell-report.md',table.join('\n')+'\n')
const bad=rows.filter(r=>r.hit!==r.expected||Object.keys(r.issues).length)
console.log(rows.length,'runs,',rows.filter(r=>r.expected).length,'hits,',bad.length,'differences')
assert.equal(rows.length,40)
assert.deepEqual(bad,[])
