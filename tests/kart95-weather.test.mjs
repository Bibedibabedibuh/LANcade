import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {raceFrame} from '../app/games/kart95/frame.mjs'
import {collect,interact,equip} from '../app/games/kart95/items.mjs'
import {allItems} from '../app/public/kart95/track.js'
import {packs,tracks,tyreSurface,FIRE} from '../app/public/kart95/track-core.js'
import {chooseSky,atmosphere,climates,ambientLight} from '../app/public/kart95/weather.js'
import {shellPose,prizeCoins} from '../app/public/kart95/race-art.js'
import {finishTiles} from '../app/public/kart95/guide.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks('app/kart95-packs',new Map())
const solo=[{id:1,driver:0,profile:0,online:true}]

test('Dusk retains its colour without headlights, including storms and progressive weather',()=>{
  for(const kind of ['clear','rain','snow','sand']){
    const weather={kind,intensity:1,dusk:1,night:0}
    const light=ambientLight(weather,120)
    assert.equal(light.beams,0)
    assert.ok(light.graded&&light.r>light.b)
    assert.equal(ambientLight({...weather,dusk:0,night:1},120).beams,1)
  }
  const lamps=p=>ambientLight(atmosphere('progressive',tracks[0],p),120).beams
  assert.equal(lamps(.5),0)
  assert.ok(lamps(.66)>0&&lamps(.66)<1)
  assert.equal(lamps(.8),1)
})
function start(){
  const {settings}=roomRules(false)
  const r=makeRace(solo,{...settings,enabled:allItems})
  r.tick=120
  return r
}
test('All 128 checklist entries gate menu, host, fixed and random conditions',()=>{
  const counts={}
  const {change}=roomRules(false)
  for(const [track,art] of tracks.entries()){
    const valid=climates(art)
    for(const weather of ['clear','night','dusk','rain','snow','sand','random','progressive']){
      assert.equal(change('localSky',{track,sky:weather}),valid.includes(weather),art.key+' '+weather)
      if(valid.includes(weather))counts[weather]=(counts[weather]||0)+1
      if(weather!=='random')assert.equal(chooseSky({track,weather},art),valid.includes(weather)?weather:'clear')
    }
    for(const sample of [0,.38,.72,.999]){
      const chosen=chooseSky({weather:'random'},art,()=>sample)
      assert.ok(valid.includes(chosen)&&!['random','progressive'].includes(chosen))
    }
    assert.ok(!valid.includes('progressive')||valid.includes('dusk')&&valid.includes('night'))
  }
  assert.deepEqual(counts,{clear:128,night:88,dusk:88,rain:53,snow:6,sand:10,random:94,progressive:88})
})
test('Same-named arenas and exceptions use their own pack and course IDs',()=>{
  const byKey=(pack,name)=>tracks.find(t=>t.key.startsWith(pack+'/')&&t.name===name)
  assert.ok(climates(byKey('classic','Battle Course 2')).includes('night'))
  assert.deepEqual(climates(byKey('super-circuit','Battle Course 2')),['clear','random'])
  assert.deepEqual(climates(byKey('horizons','Battle Arena 2')),['clear'])
  for(const name of ['Sunrise Ridge 1','Sunrise Ridge 2','Sunrise Ridge 3','Evening Isles 2']){
    const t=byKey('horizons',name)
    assert.deepEqual(climates(t),['clear','random'])
    assert.equal(chooseSky({weather:'random'},t,()=>.9),'clear')
    assert.equal(atmosphere('progressive',t,.9).night,0)
  }
  const rice=byKey('horizons','Rice Terrace 2')
  assert.deepEqual(climates(rice),['clear','rain','random'])
  assert.equal(chooseSky({weather:'rain-night'},rice),'rain')
  assert.equal(chooseSky({weather:'rain-night'},byKey('classic','Vanilla Lake 1')),'night')
  assert.equal(chooseSky({weather:'rain-night'},byKey('classic','Ghost Valley 1')),'clear')
  assert.deepEqual(atmosphere('rain-dusk',rice,.5),{kind:'rain',night:0,dusk:0,intensity:1})
  assert.deepEqual(atmosphere('rain-dusk',tracks[0],.5),{kind:'rain',night:0,dusk:1,intensity:1})
  assert.deepEqual(atmosphere('rain-night',tracks[0],.5),{kind:'rain',night:1,dusk:0,intensity:1})
})
test('Course overrides survive a cup switch and the race supplies one shared choice',()=>{
  const {change,settings}=roomRules(false)
  assert.ok(change('weather','progressive'))
  assert.ok(change('laps',8));assert.ok(!change('laps',7))
  assert.ok(!change('localSky',{track:0,sky:'sand'}))
  assert.ok(!change('localSky',{track:2,sky:'night'}))
  assert.ok(change('localSky',{track:25,sky:'sand'}))
  assert.ok(change('mode','cup',1))
  assert.ok(change('pack','horizons'))
  assert.equal(makeRace(solo,{...settings,track:25}).settings.sky,'sand')
  assert.ok(change('localSky',{track:25,sky:'inherit'}))
  const r=makeRace(solo,{...settings,track:25})
  assert.equal(r.settings.sky,'progressive')
  Object.assign(r.players[0],{lap:4,s:4*r.road.length})
  r.tick=100;step(r,new Map())
  assert.ok(raceFrame(r).skyProgress>0&&raceFrame(r).skyProgress<.01)
  assert.equal(settings.sky,undefined)
})
test('The three-lap progression darkens through rain to a dry night without discontinuities',()=>{
  const sky=t=>atmosphere('progressive',tracks[0],t)
  assert.equal(sky(.15).intensity,0)
  assert.equal(sky(.5).kind,'rain')
  assert.equal(sky(.5).intensity,1)
  assert.equal(sky(.9).night,1)
  assert.equal(sky(.9).intensity,0)
  for(let i=1;i<=1000;i++)for(const key of ['night','dusk','intensity'])
    assert.ok(Math.abs(sky(i/1000)[key]-sky((i-1)/1000)[key])<.012)
})
test('Eight-lap result tiles fit without overlapping the heading or total',()=>{
  const rows=new Set()
  finishTiles({finish:80000,finishAge:410,finishTick:240,splits:Array(8).fill(10000),best:10000},(_,y)=>rows.add(y))
  const y=[...rows].sort((a,b)=>a-b)
  assert.equal(y.length,11)
  assert.ok(y.every((n,i)=>n>=0&&n<=104&&(!i||n-y[i-1]>=8)))
})
test('Every pickup increases the coin total, gives a short boost and preserves a longer one',()=>{
  const r=start(),p=r.players[0]
  r.panelPhase=0
  for(const [coins,boost,expected] of [[9,0,0],[10,0,0],[99,25,25]]){
    const coin=r.pickups.find(o=>!o.box&&!o.wait)
    Object.assign(p,{coins,boost,x:coin.x,y:coin.y+.4})
    collect(r,p)
    assert.equal(p.coins,coins+1)
    assert.equal(p.boost,expected)
    assert.equal(p.coinPulse,12)
    assert.ok(coin.wait)
  }
  equip(p,20);interact(r,p,FIRE,false)
  assert.equal(p.coinPrize,r.tick)
  assert.equal(prizeCoins(8).length,1)
  assert.equal(prizeCoins(9).length,2)
  assert.equal(prizeCoins(43).length,0)
})
test('Both shell colours and triple variants have three distinct source poses',()=>{
  for(const kind of [3,5,6,17]){
    const poses=[2,6,10].map(n=>shellPose(kind,n))
    assert.equal(new Set(poses.map(p=>JSON.stringify(p))).size,3)
    assert.deepEqual(shellPose(kind,14),poses[0])
  }
})
test('Surface effects and audio commands survive room packet intervals',async()=>{
  for(const [material,name] of [[90,'grass'],[84,'gravel'],[88,'snow'],[64,undefined]]){
    assert.equal(tyreSurface({material,v:16}),name)
    assert.equal(tyreSurface({material,v:16,air:1}),undefined)
  }
  const {events,send}=mixer({...packs[0].audio,fireball:{url:'./fire-flower.ogg'}})
  const r=start(),p=r.players[0]
  const emit=(tick,fields)=>send({phase:'running',round:1,tick,settings:r.settings,players:[p]},{...p,...fields})
  await emit(120,{})
  await emit(123,{panelHit:121,roll:123,pending:9})
  await emit(126,{panelHit:121,roll:120,pending:9})
  await emit(150,{panelHit:121,roll:0,item:9,ammo:10})
  await emit(153,{item:9,ammo:9,fireShot:152})
  await emit(156,{coinPrize:155})
  await emit(165,{coinPrize:155})
  const count=key=>events.filter(e=>e.key===key).length
  for(const key of ['item','roulette','slotend','fireball'])assert.equal(count(key),1,key)
  assert.equal(count('coin'),2)
})

test('Finish cue and driver fanfare play once across focus, reel, results and rematch',async()=>{
  const {events,send,audio}=mixer(packs[0].audio)
  const r=start(),p={...r.players[0],driver:0,rank:1}
  const emit=(round,tick,elapsed,driver=p)=>send({round,tick,settings:r.settings,players:[driver],
    phase:elapsed==null?'running':'finished',report:{elapsed}},driver)
  try{
    await emit(1,500,null,{...p,winAge:0})
    await emit(1,600,null,{...p,id:8,gpAge:100})
    await emit(1,680,-3200)
    await emit(1,872,0)
    await emit(1,872,-10)
    await emit(1,872,10)
    assert.deepEqual(events.map(e=>e.key),['checkered','rank0'])
    await emit(2,1000,-3200)
    await emit(2,1192,0)
    assert.deepEqual(events.slice(2).map(e=>e.key),['checkered','rank0'])
    const duel={...p,duelAge:12,winnerDriver:0}
    await emit(3,1250,null,duel)
    await emit(3,1450,-3200,duel)
    await emit(3,1642,0,duel)
    assert.deepEqual(events.slice(4).map(e=>e.key),['rank0'])
  }finally{audio.reset()}
})

test('LAN snapshots play the wrong-way loop, horn and impact sounds only once',async()=>{
  const {events,send}=mixer({...packs[0].audio,horn:{url:'./super-horn.wav'}})
  const r=start(),p=r.players[0]
  const emit=(tick,fields)=>send({phase:'running',round:1,tick,settings:r.settings,players:[p]},{...p,...fields})
  await emit(120,{})
  const fields={wrong:true,hornShot:121,kartHit:121,kartSound:'kartvs',strike:122,strikeSound:'shellhit'}
  await emit(123,fields)
  await emit(126,fields)
  await emit(129,{...fields,wrong:false,itemHit:128,hitSound:'itemspin'})
  await emit(132,{...fields,kartHit:131,kartSound:'kartcpu'})
  for(const key of ['horn','kartvs','kartcpu','shellhit','itemspin'])assert.equal(events.filter(e=>e.key===key).length,1,key)
  assert.equal(events.filter(e=>e.key==='wrongway').length,2)
})

test('All extended grid slots stay on the start straight, including reversed layouts',()=>{
  const grid=Array.from({length:12},(_,id)=>({id,driver:id,online:true,profile:0}))
  for(const [track,t] of tracks.entries())if(!t.arena)for(const mirror of [false,true])for(const count of [8,9,10,11,12]){
    const r=makeRace(grid.slice(0,count),{track,mirror,mode:'race',cc:1,laps:3,preset:'custom',enabled:allItems})
    if(t.grid){
      for(const [i,p] of r.players.entries()){
        const tile=r.road.surface(p.x,p.y)
        // Yoshi Desert and the three Extra Ghost Valleys have grid seams.
        assert.ok(tile>=64&&tile<128||['gba-10','gba-34','gba-38','gba-49'].includes(t.id)&&tile===30,t.name+' #'+i+' tile '+tile)
        assert.ok(r.players.slice(0,i).every(q=>Math.hypot(p.x-q.x,p.y-q.y)>2.3))
        assert.ok((mirror?-p.y:p.y)>(t.finish[1]-512)*.4*t.resolution,t.name+' #'+i+' before stripe')
      }
      r.tick=-1;step(r,new Map())
      assert.deepEqual(r.players.map(p=>p.rank),grid.slice(0,count).map(p=>p.id+1))
      continue
    }
    const [x,y,x2]=t.start,flip=mirror?-1:1,base=r.road.surface(r.players[0].x,r.players[0].y)
    const pitch=Math.round((r.players[1].y-r.players[0].y)*flip/.4)
    assert.ok(pitch>=10&&pitch<=24)
    if(count===8)assert.equal(pitch,24)
    for(const [i,p] of r.players.entries()){
      assert.equal(Math.round(p.x/.4+512),x+(i%2?1.5:-.5)*(x2-x))
      assert.equal(Math.round(p.y*flip/.4+512),y+16+pitch*i)
      const tile=r.road.surface(p.x,p.y)
      const seam=t.music==='dx26'&&tile===30
      const jungle=t.music==='dx34'&&(tile===78||tile===82)
      assert.ok(tile===base||tile>=64&&tile<=78||jungle,t.name+' #'+i)
      assert.ok(seam||tile<128&&tile>=64)
    }
    r.tick=-1;step(r,new Map())
    assert.deepEqual(r.players.map(p=>p.rank),grid.slice(0,count).map(p=>p.id+1))
  }
})
