// Match Race item activation from unmodified controller input and initial RNG.
// Capture mushrooms with --panels or the coin item with --coins. No equip().
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicOrder,classicItems,GAS,BRAKE,FIRE,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const coin=process.argv.includes('--coins')
const series=coin?'coins':'mushroom'
const dir='out/kart95-snes',rows=[]
const buttons={B:GAS,Y:BRAKE,A:FIRE,L:LEFT,R:RIGHT}
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync(dir+'/'+series+'-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  for(const {name,keys,initial,frames,button,ready} of data.runs){
    const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
      {mode:'race',track:1,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
    r.tick=0
    r.itemRandom.seed=initial[0]
    r.panelPhase=initial[1]
    const issues={},log=[],errors=[],rom=[],events=[],p=r.players[0]
    const check=(field,a,b)=>{
      if(Math.abs(a-b)>1e-8)issues[field]??=[r.tick,a,b]
    }
    assert.equal(frames.findIndex(f=>f[6]===(coin?0xc007:0xc000))+1,ready)
    for(const [index,ref] of frames.entries()){
      step(r,new Map([[0,{keys:[...keys[index]].reduce((n,k)=>n|buttons[k],0)}]]))
      const [x,y,v,dir,tile,coins,status,timer,result,cursor,cell,pad,force,remaining,mode,dx,dy]=ref
      const px=p.x/.4+512,py=p.y/.4+512,speed=p.v*912/26
      const d=Math.hypot(px-x,py-y)
      errors.push(d)
      const phase=status>>>12
      const local=p.item?12:p.cycle!=null?(p.flash!=null?8:10):0
      check('phase',phase,local)
      check('symbol',phase?status&255:-1,classicOrder.indexOf(p.item||p.shown))
      check('timer',phase?timer:0,p.flash||p.roll||0)
      check('pick',phase?result:-1,classicOrder.indexOf(p.item||p.pending))
      check('coins',coins,p.coins)
      check('pos',d,0)
      check('speed',v,speed)
      check('dir',dir,Math.round((p.dir+Math.PI/2)*32768/Math.PI)<<16>>16)
      check('dx',dx,p.dx||0)
      check('dy',dy,p.dy||0)
      check('force',force,Math.floor(p.force||0))
      if(coin){
        if(coins!==3&&!rom.length)rom.push(r.tick)
        if(p.coins!==3&&!events.length)events.push(r.tick)
        check('credit',coins,button>ready&&r.tick>=button?5:3)
      }else{
        if((mode===16)!==!!(rom.length%2))rom.push(r.tick)
        if(!!p.boost!==!!(events.length%2))events.push(r.tick)
      }
      check('boost',mode===16?remaining:0,p.boost)
      log.push([r.tick,x,y,v,tile,mode,force,remaining,dx,dy,px,py,speed,p.boost,p.force,p.dx,p.dy,p.impact])
    }
    const row={pack,name,frames:log.length,issues,rom,events,mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
    rows.push(row)
    writeFileSync(dir+'/'+series+'-'+pack+'-'+name+'.json',JSON.stringify(log))
    console.log(pack,name,row.max.toFixed(5),JSON.stringify(issues),rom.join('/'),events.join('/'))
  }
}
writeFileSync(dir+'/'+series+'-comparison.json',JSON.stringify(rows,null,2))
assert.equal(rows.length,coin?18:22)
for(const row of rows){
  assert.deepEqual(row.issues,{},row.pack+' '+row.name)
  assert.deepEqual(row.rom,row.events)
}
