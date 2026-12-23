// --gp-coast-fast --gp-panel-audit --gp-repeat-items with --gp-road-check
// and --gp-road-alt. Both packs start from an unmodified GP grid.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {driverClass,classicItems,classicOrder,GAS,LEFT,RIGHT,FIRE,BACK} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const dir='out/kart95-snes/',reports=[]
const mirror=process.argv.includes('--mirror')
const px=x=>Math.round((x/.4+512)*256)
const controls=['coast','right','lift','straight']
for(const pack of ['classic','horizons'])for(const variant of pack==='classic'?['auto','early']:['auto','early',...controls]){
  const ref=JSON.parse(readFileSync(dir+'gp-repeat-'+pack+'-'+variant+'.json'))
  if(controls.includes(variant)){
    const base=JSON.parse(readFileSync(dir+'gp-repeat-horizons-early.json'))
    assert.deepEqual(ref.pads.slice(0,6320),base.pads.slice(0,6320))
    assert.notDeepEqual(ref.pads.slice(6320,6330),base.pads.slice(6320,6330))
  }
  assert.equal(ref.pads.length,ref.frames.length)
  assert.equal(ref.panels.length,ref.frames.length)
  assert.equal(ref.finish,336+ref.frames.length)
  const seats=ref.drivers.map((rom,id)=>{
    const driver=[0,3,2,5,1,7,4,6].indexOf(rom)
    return {id,driver,profile:driverClass[driver],online:true,bot:id?1:null}
  })
  const r=makeRace(seats,{mode:'cup',cc:0,track:pack==='classic'?0:24,laps:5,enabled:classicItems,mirror})
  r.itemRandom.seed=ref.seed
  const errors={},events=[],p=r.players[0]
  // Follow each recorded throw separately, including overlapping weapons.
  const windows=pack==='classic'
    ?variant==='auto'?[[5521,5570]]:[[667,781],[1719,1847],[3243,3244],[4351,4705]]
    :variant==='auto'?[[817,980],[2173,2230],[6147,6771]]:[[649,1042],[2037,2134],[3343,3460]]
  let mean=0,max=0,crossing=0,counters
  for(let t=r.tick+1;t<ref.frames.length;t++){
    const pad=t<0?ref.countdown[121+t]??'':ref.pads[t]
    // Neutral A drops a banana on SNES. LANcade has separate forward
    // and backward controls. A roulette stop is always the primary key.
    const action=p.item===2?BACK:FIRE
    const keys=(pad.includes('B')?GAS:0)|(pad.includes('L')?(mirror?RIGHT:LEFT):0)|
      (pad.includes('R')?(mirror?LEFT:RIGHT):0)|(pad.includes('A')?action:0)
    step(r,new Map([[0,{keys}]]))
    if(t<0)continue
    const f=ref.frames[t],[seed,port,coins,status,timer,result]=ref.panels[t]
    const phase=status>>>12
    function check(key,actual,expected){
      if(actual!==expected)errors[key]??=[t,actual,expected]
    }
    if(phase===10&&timer===193)events.push({pickup:t,result,seed:seed&31})
    if(pad.includes('A')){
      const previous=ref.panels[t-1][3]>>>12
      if(previous===12)events.at(-1).use=t
      else events.at(-1).stop=t
    }
    check('phase',p.item?12:p.cycle!=null?(p.flash!=null?8:10):0,phase)
    check('timer',p.flash??p.roll??0,timer)
    check('selected',classicOrder.indexOf(p.pending||p.item),phase?result:-1)
    check('symbol',classicOrder.indexOf(p.item||p.shown),phase?status&255:-1)
    check('hud',classicOrder.indexOf(p.hudItem),ref.panels[t-(port?1:2)]?.[7]??-1)
    check('coins',p.coins,coins)
    for(const [start,end] of windows)if(t>=start&&t<=end){
      const o=r.objects.find(o=>o.projectile&&o.age===t-start+1)
      const a=f[15].find(a=>a[1]===4096&&a[0]===0x1a00+128*o?.slot)
      check('weapon',JSON.stringify(o?[o.px,o.py,o.flight??o.z,o.vx,o.vy]:null),JSON.stringify(a?.slice(5,10)))
    }
    if(pack==='horizons'&&variant==='auto'&&t>=944&&t<=980)
      check('height',r.players[6].rampZ??0,f[22][5][2])
    // Both contacts occur at clock phase 3 with the thrower in second.
    // The target of the red shell jumps, the green shell hits its target.
    if(pack==='horizons'&&variant==='auto'&&(t>=2194&&t<2229||t>=6770&&t<6779)){
      const i=t<2229?7:6,q=r.players[i]
      check('targetHeight',q.rampZ??0,f[22][i-1][2])
      check('targetX',q.dx,f[25][i][7])
      check('targetY',q.dy*(mirror?-1:1),f[25][i][8])
    }
    if(pack==='classic'&&variant==='early'){
      if(t>=1844&&t<=1962){
        const flip=mirror?-1:1,v=f[23]
        check('recoilSlide',p.slide*flip,v[7])
        check('recoilLean',p.lean*flip,v[8])
        check('recoilRack',p.rack*flip,v[6])
      }
      if(t===3245)check('wallRemoval',r.objects.some(o=>o.projectile),f[15].some(a=>a[1]===4096))
      if(t>=5398&&t<=5625){
        const o=r.objects.find(o=>o.slot===0),a=f[15].find(a=>a[0]===0x1a00)
        check('orbit',JSON.stringify(o?[o.px,o.py,o.z,o.vx,o.vy]:null),JSON.stringify(a?.slice(5,10)))
      }
      if(t===5823){
        check('rearHitX',p.dx,f[23][0])
        check('rearHitY',p.dy*(mirror?-1:1),f[23][1])
      }
    }
    // Star activation during an existing right-hand skid through expiry.
    if(pack==='horizons'&&variant==='auto'&&t>=4893&&t<5405){
      const flip=mirror?-1:1,v=f[23]
      check('starSlide',p.slide*flip,v[7])
      check('starLean',p.lean*flip,v[8])
      check('starRack',p.rack*flip,v[6])
      check('starX',p.dx,v[0])
      check('starY',p.dy*flip,v[1])
    }
    const distance=Math.hypot(px(p.x)-256*f[17],px(mirror?-p.y:p.y)-256*f[18])/256
    mean+=distance/ref.frames.length
    max=Math.max(max,distance)
    check('position',distance,0)
    if(ref.crossings[crossing]?.[0]===t)counters=ref.crossings[crossing++][1]
    for(const [i,q] of r.players.entries()){
      if(i&&pack==='horizons'&&variant!=='auto'&&t>=6320)check('style',q.cpuStyle,f[25][i][0])
      check('rank',q.rank,f[25][i][6])
      check('lap',q.gate?q.lap:-1,counters[i][1])
      if(i)check('cpu',Math.hypot(px(q.x)-f[22][i-1][0],px(mirror?-q.y:q.y)-f[22][i-1][1]),0)
    }
  }
  assert.ok(events.length>=2&&events.every(e=>e.use>e.pickup&&(variant==='auto'||e.stop<e.use)))
  const report={pack,variant,events,errors,mean,max,line:r.players.map(q=>q.rank),expected:ref.line}
  console.log(JSON.stringify(report))
  reports.push(report)
}
writeFileSync(dir+'gp-repeat-report'+(mirror?'-mirror':'')+'.json',JSON.stringify(reports,null,2))
for(const q of reports){
  assert.deepEqual(q.errors,{},q.pack+' '+q.variant)
  assert.deepEqual(q.line,q.expected)
}
