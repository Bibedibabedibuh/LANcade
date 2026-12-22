// Both controllers earn their items in Match Race. No later RAM state
// is copied into the race. Repeat in Mirror with reversed packet order.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {waitOnGrid} from './kart95-match-start.mjs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {scale,turnUnit} from '../app/public/kart95/physics.js'
import {setExpansions,classicOrder,classicItems,booHidden,stolenIcon,GAS,BRAKE,FIRE,LEFT,RIGHT} from '../app/public/kart95/track.js'

const out='out/kart95-snes/'
const before=process.argv.includes('--before')
const rows=[]
const masks={B:GAS,Y:BRAKE,A:FIRE,L:LEFT,R:RIGHT}
const icons=[...classicOrder,stolenIcon]
// RGB565 CRC32 of all 16 x 14 item window interiors, including the
// alternate expression in the stolen slot and all three empty tiles.
const windows={
 classic:[2145144332,null,2601583513,1404891728,3022715993,2063638069,565249141,357986339,677695243,3805586123],
 horizons:[2223528105,2874134119,2601583513,52374146,2663491501,3334298232,871067753,357986339,3112725045,3383806750]
}
const empty={classic:[436126089,2547389523],horizons:[3873074531,1474894306]}
for(const pack of ['classic','horizons']){
 const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
 const source=parsePack(fs.readFileSync(file,'utf8')).pack
 setExpansions([source])
 const data=JSON.parse(fs.readFileSync(out+'boo-'+pack+'.json'))
 assert.equal(data.pack,pack)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(data.runs.length,50)
 assert.equal(new Set(data.runs.map(r=>JSON.stringify(r.keys))).size,50)
 for(const {owner,name,initial,keys,frames,button} of data.runs)for(const mirror of [false,true]){
  const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
    {mode:'race',track:data.index,cc:1,laps:5,enabled:classicItems,driftTurbo:false,mirror})
  const flip=mirror?-1:1
  r.tick=0
  r.itemRandom.seed=initial[0];r.panelPhase=initial[1];r.coinPhase=data.phase
  waitOnGrid(r,data.clock)
  assert.equal(keys.length,frames.length)
  const issues={},errors=[]
  let hud=0,stolen=0,active=0,inventory=0,firstUse,firstError,visiblePairs=0,impact
  const check=(field,x,y)=>{
   if(!(Math.abs(x-y)<1e-8)){
    issues[field]??=[r.tick,x,y]
    firstError??=r.tick
   }
  }
  for(const [j,[seed,slot,...ports]] of frames.entries()){
   const input=keys[j].map((s,id)=>[id,{keys:[...s].reduce((v,k)=>v|(mirror&&k==='L'?RIGHT:mirror&&k==='R'?LEFT:masks[k]),0)}])
   step(r,new Map(mirror?input.reverse():input))
   if(r.players[0].contactLock===8)impact??=r.tick
   const age=r.tick-button
   if(ports[0].length===18&&age>=3&&age<1152&&age%2){
    // Compare the average of successive fields where the original
    // alternates the driver's image. A missing opponent has no outline.
    for(const i of [0,1]){
     const samples=Number(ports[i][17]>=20)+Number(frames[j-1][2+i][17]>=20)
     const visible=i===owner||!booHidden(r.players[owner])
     check(i+'visibility',visible?1:0,samples)
     visiblePairs++
    }
   }
   check('seed',r.itemRandom.seed,seed)
   check('phase',r.panelPhase,slot)
   for(const [i,p] of r.players.entries()){
    const [x,y,v,dir,,coins,status,clock,pick,,,,ghost,,crc,dx,dy]=ports[i]
    const distance=Math.hypot(p.x/.4+512-x,p.y*flip/.4+512-y)
    errors.push(distance)
    const display=empty[pack].includes(crc)||crc===1183454787?0:icons[windows[pack].indexOf(crc)]
    assert.notEqual(display,undefined,'unknown item window '+crc)
    const phase=p.stolen!=null?9:p.item?12:p.flash!=null?8:p.cycle!=null?10:0
    const symbol=phase===9||!phase?0:classicOrder.indexOf(p.item||p.shown)
    const word=phase*4096+symbol
    const timer=p.stolen??p.flash??p.roll??0
    const chosen=phase===9||!phase?-1:classicOrder.indexOf(p.item||p.pending)
    const expectedPick=!status||status===0x9000?-1:pick
    check(i+'pos',distance,0)
    check(i+'v',p.v/scale,v)
    check(i+'dir',Math.round((p.dir*flip+Math.PI/2)/turnUnit)<<16>>16,dir)
    check(i+'dx',p.dx||0,dx)
    check(i+'dy',(p.dy||0)*flip,dy)
    check(i+'coins',p.coins,coins)
    check(i+'slot',word,status)
    check(i+'timer',timer,clock)
    check(i+'pick',chosen,expectedPick)
    check(i+'ghost',p.ghost||0,ghost)
    check(i+'hud',p.hudItem||0,display)
    if(i===owner&&p.ghost)firstUse??=r.tick
    if(status===0x9000)stolen++
    if(ghost)active++
    if(display!==(p.hudItem||0))hud++
    if(word!==status||timer!==clock||chosen!==expectedPick)inventory++
   }
  }
  if(name.includes('cross-')&&!before){
   assert.ok(impact>button)
   const hit=frames[impact-1]
   assert.equal(hit[2+owner][12]>0,!name.endsWith('expired'))
   for(const i of [2,3])assert.equal(frames[impact][i][5],hit[i][5]-1)
  }
  const row={pack,owner,name,mirror,button,firstUse,visiblePairs,impact,frames:frames.length,inventory,hud,active,stolen,
   firstError,issues,mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
  rows.push(row)
  if(!mirror&&firstError)console.log(pack,owner,name,JSON.stringify(issues))
 }
}
const target=out+'boo-'+(before?'before':'comparison')+'.json'
if(before)assert.ok(!fs.existsSync(target))
fs.writeFileSync(target,JSON.stringify(rows))
for(const control of [false,true]){
 const group=rows.filter(v=>v.name.startsWith('control')===control)
 const sum=key=>group.reduce((n,r)=>n+r[key],0)
 console.log(control?'control':'main',group.filter(r=>!r.firstError).length,'/',group.length,'exact incl. mirror',
  sum('frames'),'ticks',sum('visiblePairs'),'visibility pairs',sum('inventory'),'inventory mismatches',sum('hud'),'HUD errors',Math.max(...group.map(r=>r.max)),'max deviation')
}
if(!before){
 assert.ok(rows.every(r=>!r.firstError&&r.firstUse===r.button))
 const history=new Map()
 const key=r=>[r.pack,r.owner,r.name,r.mirror].join('/')
 for(const tag of ['before','contact-before']){
  const file=out+'boo-'+tag+'.json'
  if(fs.existsSync(file))for(const r of JSON.parse(fs.readFileSync(file))){
   if(r.name.includes('cross-')===(tag==='contact-before'))history.set(key(r),r)
  }
 }
 const report=['# Buu Huu im Zweierduell','',
  'Beide Ports zusammen. Inventar und Anzeige zählen abweichende Fenster je Konsolenschritt. Position in Kartenpixeln. Die Ausgangswerte für die Kreuzungsfahrten stammen aus der Version mit korrigiertem Inventar und der früheren Kollisionsregel.','',
  '| Paket und Eingabefolge | Nutzer | Mirror | Einsatz | Kontakt | Erste Abweichung alt / neu | Inventar alt / neu | Anzeige alt / neu | Positionsmittel alt / neu | Maximum alt / neu |',
  '|---|---:|---|---:|---:|---|---|---|---|---|']
 for(const r of rows){
  const old=history.get(key(r))
  if(old)for(const k of ['button','frames'])assert.equal(old[k],r[k])
  const compare=f=>[old?f(old):'k. A.',f(r)].join(' / ')
  report.push('| '+[r.pack+' '+r.name,r.owner+1,r.mirror?'ja':'nein',r.button,r.impact??'–',
    compare(v=>v.firstError??'–'),compare(v=>v.inventory),compare(v=>v.hud),
    compare(v=>v.mean.toExponential(4)),compare(v=>v.max.toExponential(4))].join(' | ')+' |')
 }
 fs.writeFileSync(out+'boo-report.md',report.join('\n')+'\n')
}
