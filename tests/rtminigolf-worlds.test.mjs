import test from 'node:test'
import assert from 'node:assert/strict'
import {courses,tours,onMat,HZ,W,H} from '../app/public/rtminigolf/courses.js'
import {launch,fly,cup} from '../app/public/rtminigolf/flight.js'
import {match,step,shoot} from '../app/games/rtminigolf/match.mjs'
import {remaining} from '../app/games/rtminigolf/routes.mjs'
import {landmarks,project} from '../app/public/rtminigolf/projection.js'
import {readFileSync} from 'node:fs'

// Start x,y and [angle, power] per stroke. Identical 64-tick pause on all courses.
const routes=[
  [[240,480,[0,65],[0,36]],[310,480,[0,71]]], // Marketplace
  [[1350,725,[-131.75,54],[-167.5,63]],[1390,665,[-156.25,81]]], // Double Doors
  [[340,745,[-28.25,46],[-29,29]],[390,715,[-31.25,61]]], // Underpass
  [[745,160,[110.25,52],[75.25,29]],[825,155,[104.25,61]]], // Temple Crossing
  [[220,470,[39.5,40],[-0.25,81],[-96.5,56]],[240,350,[0,88]]], // Office Hours
  [[245,475,[21.75,61],[-27,59]],[245,430,[0,81]]], // Reactor Core
  [[240,550,[30.75,49],[0.75,69],[-95,53]],[240,280,[0,82]],[240,490,[0,81],[-86,33]]], // Warehouse Raid
  [[1235,688,[-90,59],[-91.25,36]],[1440,688,[-90,68]]], // Port Authority
  [[1400,685,[-96.5,54],[-179.5,68],[163.5,41]],[1380,630,[-159.75,81],[-173.75,35]]], // Last Shipment
  [[1355,350,[165.5,59],[168.75,37]],[1340,310,[164,70]]], // Winterlager
  [[235,680,[0,80],[-89,43],[180,79]],[260,625,[23.5,100],[-173.75,68]]], // Palisadenkehre
  [[320,745,[-47.5,48],[26.75,64],[64,41]],[365,730,[-55,43],[42,64]]], // Mühlgraben
  [[850,730,[-97.5,48],[-71.5,34]],[825,745,[-84.25,60]]], // Hügelwacht
  [[245,690,[4.75,59],[-1.25,50],[-79.75,54]],[250,615,[0,72]]], // Goldmine
  [[725,735,[-144,52],[8.5,42],[-50.75,32]],[910,715,[-31.25,61],[173.75,42]]], // Burgaufzug
  [[235,545,[-57,45],[-2.25,61],[8,39]],[280,545,[0,81],[-91.5,38]]], // Turnierplatz
  [[1370,700,[-106.25,55],[149,47],[150,46],[-110.5,54]],[1290,675,[-96.5,68],[136,66],[-111.25,51]]], // Zwinger
  [[250,220,[89.5,42],[-4.25,45],[-84.5,42],[0.75,67],[93.25,50]],[275,250,[87.75,49],[1,73],[-147.25,11]]], // Kaiserhöhe
  [[290,415,[-21,59],[27.25,57]],[355,470,[-5.75,77]]], // Seelensenke
  [[1330,645,[-99.5,50],[-179,72],[98,51]],[1260,580,[-127.75,98]]], // Obsidianspitze
  [[250,575,[31.25,41],[0,64],[-48,44]],[295,465,[0,71]]], // Geisterschmiede
  [[700,730,[-178,51],[-90.5,51],[-4.25,59]],[800,725,[-83,57]]], // Drachenkiefer
  [[1205,710,[-131.75,49],[-98.5,73],[-93.5,51]],[1350,690,[-74.5,81]]], // Splitterwelten
  [[1365,515,[120.75,40],[-180,79],[-124.75,39]],[1400,345,[171.5,83]]], // Sonne und Mond
  [[225,675,[-90,53],[-3.5,61],[-0.75,46],[13.25,31]],[240,645,[0,87]]], // Runenschlüssel
  [[845,160,[1.5,59],[90,51],[-179.75,87],[-100.5,43],[0.25,58]],[935,168,[-0.5,56],[92.25,51],[-179,100],[-0.25,60]]], // Kryptenspirale
  [[245,710,[-92,42],[-2,41],[-91.5,38],[2.25,66],[-6.25,27]],[260,675,[0,82],[-76,61]]], // Eclipse
]
const marathon=tours.findIndex(t=>t.name==='Mayhem Marathon · Classic'),holes=tours[marathon].holes
test('All 27 environments cover the court without inverted or missing texture regions',()=>{
  assert.equal(landmarks.length,holes.length)
  const pictures=[]
  for(const [scene,hole] of holes.entries()){
    const c=courses[hole]
    assert.equal(c.scene,scene)
    const file=readFileSync(new URL('../app/public/rtminigolf/site'+scene+'.webp',import.meta.url))
    assert.equal(file.toString('ascii',8,12),'WEBP')
    assert(!pictures.some(previous=>previous.equals(file)),c.name)
    pictures.push(file)
    let destination=0,source=0
    const g={drawImage(img,sx,sy,sw,sh,x,y,w,h){
      assert(sw>0&&sh>0&&w>0&&h>0,c.name)
      assert(sx>=0&&sy>=0&&sx+sw<=img.naturalWidth&&sy+sh<=img.naturalHeight,c.name)
      assert(x>=0&&y>=0&&x+w<=W&&y+h<=H,c.name)
      destination+=w*h;source+=sw*sh
    }}
    project(g,c,{naturalWidth:W,naturalHeight:H})
    assert.equal(destination,W*H)
    assert.equal(source,W*H)
  }
  assert.equal(pictures.length,27)
})
const dust=tours.find(t=>t.art==='dust').holes[0]
test('Dust courtyard – direct ace, bank shot and two putts through the doors',()=>{
  const c=courses[dust]
  assert(!holes.includes(dust))
  for(const [y,banks,...shots] of [[618,0,[-14.75,81]],[660,1,[-17.75,93]],[660,0,[-18.25,63],[-15,51]]]){
    const p={x:235,y,z:0},events=[]
    assert(onMat(c,p))
    for(const [angle,power] of shots){
      launch(p,angle,power)
      for(let k=0;p.rolling&&k<12*HZ;k++){
        if(fly(p,dust,false,k)==='bank')events.push('bank')
        if(cup(p,dust)==='cup')events.push('cup')
      }
    }
    assert.deepEqual(events,[...Array(banks).fill('bank'),'cup'])
    assert.deepEqual([p.x,p.y],c.cup)
  }
})
test('Dust courtyard – walls, crates, barrels and both doors rebound',()=>{
  for(const [x,y,a] of [[400,350,-90],[350,268,180],[1460,670,90],[600,435,0],[600,569,0]]){
    const p={x,y,z:0}
    launch(p,a,40)
    let tick=0
    while(p.rolling&&tick<500&&!p.banks)fly(p,dust,false,tick++)
    assert.equal(p.banks,1)
    assert(Math.hypot(p.x-x,p.y-y)<175)
  }
})
test('Marathon contains all three sets in order',()=>{
  assert.equal(holes.length,27)
  assert.equal(new Set(holes.map(h=>courses[h].name)).size,27)
  assert.deepEqual(tours.slice(marathon-3,marathon).flatMap(t=>t.holes),holes)
})
for(const [i,h] of holes.entries())test(courses[h].name+' – both routes and free placement',()=>{
  const c=courses[h]
  for(const [x,y,...shots] of routes[i]){
    const p={x,y,z:0},events=[]
    assert(onMat(c,p))
    assert(Number.isFinite(remaining(h,p)))
    let tick=0
    for(const [angle,power] of shots){
      launch(p,angle,power)
      for(let k=0;p.rolling&&k<12*HZ;k++){
        const type=fly(p,h,false,tick++)
        if(type)events.push(type)
        assert.notEqual(type,'water')
        if(cup(p,h)==='cup')events.push('cup')
      }
      assert.equal(p.rolling,false)
      tick+=64
    }
    assert.equal(events.at(-1),'cup')
    assert.deepEqual([p.x,p.y],c.cup)
    if(i===4)assert.equal(events.includes('glass'),shots.length===1)
    if(i===6){
      assert.equal(events.includes('tunnel'),shots.length===1)
      assert.equal(events.includes('clear'),shots.length===2)
    }
    if(i===24&&shots.length===1)assert.deepEqual(events,['light','gate','cup'])
  }
})
test('Window is personal, closed door bounces at a later phase, flat shots cannot enter roof vent',()=>{
  for(const [i,y,power,tick,expected] of [[4,350,55,0,'blocked'],[6,490,81,240,'blocked'],[6,280,65,0,'bank']]){
    const p={x:240,y,z:0},effects=[]
    launch(p,0,power)
    for(let k=0;k<1000&&p.rolling;k++)effects.push(fly(p,holes[i],false,k+tick))
    assert(effects.includes(expected))
    assert(!p.broken&&!p.transit)
  }
  const m=match([{id:'a'},{id:'b'}],1,60,Math.random,{tour:marathon,contacts:false})
  m.index=4;m.hole=holes[4];m.phase='playing';m.tick=0
  assert(shoot(m,m.players[0],{round:1,hole:m.hole,version:1,tee:{x:240,y:350},angle:0,power:88}))
  for(let n=0;n<400;n++)step(m)
  assert(m.players[0].broken&&m.players[0].holed)
  assert(!m.players[1].broken)
})
for(const scoring of ['strokes','time'])test('27-hole bot match in '+scoring,()=>{
  let seed=217
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const m=match([0,1,2].map(level=>({id:'b'+level,level})),1,60,rng,{tour:marathon,contacts:scoring==='time',scoring})
  for(let i=0;i<27*70*HZ&&m.phase!=='finished';i++)step(m)
  assert.equal(m.phase,'finished')
  for(const p of m.players){
    assert.equal(p.cards.length,27)
    assert(p.holes>=20)
    assert(Number.isFinite(p.rest))
    assert.equal(p.total,p.cards.reduce((s,c)=>s+c.shots,0))
    assert.equal(p.elapsed,p.cards.reduce((s,c)=>s+c.ticks,0))
  }
})
