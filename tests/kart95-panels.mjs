// Record with build/kart95-snes.py --panels, once per pack.
// Use only the initial RNG and polling phase. All subsequent draws, movement
// and player interactions come from the normal authoritative race loop.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicOrder,classicItems,GAS,BRAKE,DRIFT,FIRE} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes',rows=[]
// CRC32 of the visible RGB565 window interiors on stable SNES frames.
// A blank in the blink phase and the two empty driver slots have different
// graphics. No feather was drawn in the Classic sample.
const windows={
  classic:[2145144332,null,2601583513,1404891728,3022715993,2063638069,565249141,357986339,677695243],
  horizons:[2223528105,2874134119,2601583513,52374146,2663491501,3334298232,871067753,357986339,3112725045]
}
const empty={classic:[436126089,2547389523],horizons:[1474894306,3873074531]}
const buttons={B:GAS,Y:BRAKE,r:DRIFT,A:FIRE}
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync(dir+'/panels-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  for(const {name,keys,initial,frames} of data.runs){
    const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
      {mode:'race',track:1,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
    r.tick=0
    r.itemRandom={seed:initial[0]}
    r.panelPhase=initial[1]
    const issues={},log=[],errors=[],rom=[[],[]],events=[[],[]]
    const check=(field,a,b)=>{
      if(a!==b)issues[field]??=[r.tick,a,b]
    }
    function record(trace,phase,symbol){
      if(phase!==(trace.at(-1)?.[1]??0))trace.push([r.tick,phase,symbol])
    }
    for(const [i,p] of r.players.entries()){
      const [x,y,v,dir,,coins]=initial[i+4]
      assert.deepEqual([p.x,p.y,p.v,p.dir,p.coins],[(x-512)*.4,(y-512)*.4,v,dir*Math.PI/32768-Math.PI/2,coins])
    }
    for(const [index,[seed,slot,used,roll,...drivers]] of frames.entries()){
      const input=new Map(keys[index].map((s,id)=>[id,{keys:[...s].reduce((n,k)=>n|buttons[k],0)}]))
      step(r,input)
      check('seed',seed,r.itemRandom.seed)
      check('slot',slot,r.panelPhase)
      check('used',used,r.pickups.filter(o=>o.box&&o.wait).length)
      const entries=[]
      for(const [i,p] of r.players.entries()){
        const [x,y,speed,dir,tile,coins,status,timer,result,cursor,cell,pad]=drivers[i]
        assert.ok(Number.isInteger(drivers[i][12]))
        const previous=frames[index-(slot===i?2:1)]
        const expectedIcon=previous?previous[i+4][12]:-1
        const pixels=drivers[i+2]
        const visible=empty[pack].includes(pixels)||pixels===1183454787?-1:windows[pack].indexOf(pixels)
        assert.ok(visible>=0||empty[pack].includes(pixels)||pixels===1183454787,'unidentified SNES item pixels')
        check('buffer',expectedIcon,visible)
        check('hud',visible,classicOrder.indexOf(p.hudItem))
        const d=Math.hypot(p.x/.4+512-x,p.y/.4+512-y)
        errors.push(d)
        const phase=status>>>12
        const local=p.item?12:p.cycle!=null?(p.roll===0&&p.flash>=0?8:10):0
        const symbol=phase?status&255:-1,shown=classicOrder.indexOf(p.item||p.shown)
        const clock=p.flash||p.roll||0
        const selected=phase?result:-1,pick=classicOrder.indexOf(p.pending||p.item)
        record(rom[i],phase,selected)
        record(events[i],local,pick)
        if(d>1e-8)issues.pos??=[r.tick,i,d]
        if(Math.abs(speed-p.v*912/26)>1e-8)issues.speed??=[r.tick,i,speed,p.v*912/26]
        check('coins',coins,p.coins)
        check('phase',phase,local)
        check('timer',timer,clock)
        check('symbol',symbol,shown)
        check('pick',selected,pick)
        entries.push([x,y,speed,tile,cell,coins,phase,timer,symbol,selected,pad,cursor,
          p.x/.4+512,p.y/.4+512,p.v*912/26,p.coins,local,clock,shown,pick,p.air,visible,classicOrder.indexOf(p.hudItem),pixels])
      }
      log.push([r.tick,seed,slot,used,roll,...entries])
    }
    const row={pack,name,frames:log.length,issues,rom,events,mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
    rows.push(row)
    writeFileSync(dir+'/panels-'+pack+'-'+name+'.json',JSON.stringify(log))
    console.log(pack,name,row.max.toFixed(5),JSON.stringify(issues))
  }
}
writeFileSync(dir+'/panels-comparison.json',JSON.stringify(rows,null,2))
assert.equal(rows.length,24)
for(const row of rows){
  assert.equal(row.frames,450)
  assert.deepEqual(row.issues,{},row.pack+' '+row.name)
  assert.deepEqual(row.rom,row.events)
}
