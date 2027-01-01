import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {streamCodec} from '../app/public/jumpprix/stream.js'
import {tileIndex} from '../app/public/jumpprix/pixels.js'
import {framePose,machine,bootPad} from '../app/public/jumpprix/machine.js'
import {areaFor,travel} from '../app/public/jumpprix/territories.js'
import {startZone,zoneStep} from '../app/public/jumpprix/zones.js'
import {territoryPixels} from '../app/public/jumpprix/flags.js'
import {remaster} from '../app/public/jumpprix/remaster.js'
import {climate,weather} from '../app/public/jumpprix/climate.js'
import {environment} from '../app/public/jumpprix/atmosphere.js'

const rom=readFileSync(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
const mod=await WebAssembly.compile(readFileSync('out/jumpprix/wasm/world.wasm'))
const game=machine(mod,{rom,hash:d=>createHash('sha256').update(d).digest()})
const area=areaFor('all'),r=game.ram()
const step=pad=>zoneStep(game,area,pad)
for(let n=1;n<=1990;n++)game.step(bootPad(n),n>1755?1:0)
startZone(r,area)
for(let i=0;i<100;i++)step(0)
const seed=game.memory().slice()
const shots=process.argv.includes('--shots')
const output='out/jumpprix/remaster'
const PNG=shots&&createRequire(import.meta.url)('pngjs').PNG
if(shots)mkdirSync(output,{recursive:true})
const word=i=>(r[i]|r[i+1]<<8)<<16>>16
const state={t:0,round:2,players:[],match:{end:54000}}
const profiles=['original','enhanced','ultra']
const renderers=profiles.map(()=>remaster())
const stream=streamCodec(tileIndex),viewer=stream.viewer(),watchFX=remaster()
const actors=new Uint8ClampedArray(256*224*4)
for(let i=0;i<actors.length;i+=4)actors.set([251,63,i>>10,i>>2&255],i)
function checkComposition(){
  viewer.read(stream.encode(game,1))
  assert.deepEqual(viewer.compose(actors),game.compose(actors),'coverage, alpha and light must match the WASM compositor')
}
let verified=0
function compare(seq,image,fx=watchFX){
  const n=viewer.read(stream.encode(game,seq))
  assert.equal(n,seq)
  assert.deepEqual(framePose(viewer),framePose(game))
  assert.deepEqual(viewer.video(),game.video())
  assert.deepEqual(viewer.visibility(),game.visibility())
  const output=fx.draw(viewer.compose(),framePose(viewer),n,state,viewer,'ultra',false)
  assert.equal(Buffer.compare(Buffer.from(output.buffer,output.byteOffset,output.byteLength),Buffer.from(image.buffer,image.byteOffset,image.byteLength)),0,'Ultra spectator mismatch at '+seq+' in '+r[0x13bf])
  verified++
}
function pose(){
  const map=r[256]===14
  return {scene:map?'map':'level',level:r[0x13bf],room:word(0xce),light:game.frameLight(),mode:r[256],map:r[0x1f11],
    cx:word(26),cy:word(28),x:word(map?0x1f17:148),y:word(map?0x1f19:150),mounted:!!r[0x187a]}
}
function save(name,images){
  if(!shots)return
  const out=new PNG({width:images.length*256,height:224})
  images.forEach((rgba,j)=>{
    for(let i=0;i<224;i++)out.data.set(rgba.subarray(i*1024,i*1024+1024),(i*images.length+j)*1024)
  })
  writeFileSync(output+'/'+name+'.png',PNG.sync.write(out))
}
const times=[]
function check(name,seq){
  const p=pose(),raw=game.compose(),memory=game.memory().slice()
  assert.equal(p.light,15,name)
  const frames=profiles.map((profile,i)=>{
    const start=performance.now()
    const result=renderers[i].draw(raw,p,seq,state,game,profile,false)
    if(i===2)times.push(performance.now()-start)
    const vis=game.visibility()
    for(let j=0;j<40*256;j++)if(p.scene==='map'||[2,4,6].includes(vis[j]&7)){
      for(let k=j*4;k<j*4+4;k++)assert.equal(result[k],raw[k],'unaltered HUD')
    }
    if(!i)assert.deepEqual(result,raw)
    return result
  })
  assert.notDeepEqual(frames[0],frames[1],name)
  assert.deepEqual(game.memory(),memory,'presentation changed machine state')
  compare(seq,frames[2])
  save(name,frames)
  checkComposition()
  console.log(name,environment(r,p),state.weather)
}
for(const [i,kind] of Object.keys(weather).entries()){
  state.weather=kind;state.t=6000*i
  check('map-'+kind,180+i*70)
}
// Use a real map and marker plane with controlled ownership changes.
{
  const owner={id:1,profileColor:'#ff5555'},rival={id:2,online:true,profileColor:'#70caff'}
  const p=pose(),ids=[37,38,39,41,42],sites=Object.fromEntries(ids.map(id=>[id,{owner:id===41?2:1,since:20}]))
  const scene={...state,players:[owner,rival],t:700,weather:'clear',daylight:'day',
    match:{domination:true,ids,sites,end:5000,history:[]}}
  const fx=remaster(),remote=remaster()
  const render=t=>{
    const over=new Uint8ClampedArray(256*224*4)
    territoryPixels(scene,p,[],true,(x,y,c)=>{
      over.set([parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),255],(y*256+x)*4)
    })
    fx.mark(over,true);remote.mark(over,true)
    viewer.read(stream.encode(game,t))
    const local=fx.draw(game.compose(over),p,t,scene,game,'ultra',false)
    const watched=remote.draw(viewer.compose(over),framePose(viewer),t,scene,viewer,'ultra',false)
    assert.deepEqual(watched,local)
    return local.slice()
  }
  const normal=render(700)
  rival.run={id:42}
  scene.match.event={kind:'final',targets:[37,39,41]}
  const final=render(733)
  delete rival.run
  scene.match.history=[{n:1,old:1,player:2,id:42}];sites[42]={owner:2,since:700}
  render(745)
  scene.t+=12
  const won=render(757)
  assert.notDeepEqual(final,normal);assert.notDeepEqual(won,final)
  save('territories',[normal,final,won])
}
state.weather='clear'
for(const [phase,hour] of [['day',.35],['sunset',.83],['night',1]]){
  state.daylight=phase
  assert.deepEqual(climate(state),climate({...state,daylight:'cycle',t:hour*state.match.end}))
}
state.daylight='cycle'
const scenes=[[42,'clear',.32],[38,'rain',.55],[17,'snow',.36],[37,'storm',.93],[4,'storm',.75],[62,'clear',.78],[66,'wind',.51],[34,'clear',.81],[21,'rain',.98],[16,'cloud',.4],[58,'clear',.4],[88,'clear',.4],[79,'clear',.65]]
for(const [id,kind,progress] of scenes){
  game.memory().set(seed)
  state.weather=kind;state.t=Math.round(state.match.end*progress)
  step(travel+id)
  for(let i=0;i<100;i++)step(0)
  step(1)
  for(let i=0;i<320&&r[256]!==20;i++){
    step(0)
    if(id===42&&i%3===0)checkComposition()
  }
  for(let i=0;i<([37,4].includes(id)?560:45);i++)step(0)
  assert.equal(r[256],20)
  check('level-'+id,196)
  if(id===42){
    const raw=game.compose(),p=pose()
    save('weather',['snow','fog','storm'].map(weather=>{
      const sample={...state,t:703,weather,daylight:'day'}
      const result=remaster().draw(raw,p,441,sample,game,'ultra',false)
      viewer.read(stream.encode(game,441))
      assert.deepEqual(result,remaster().draw(viewer.compose(),framePose(viewer),441,sample,viewer,'ultra',false))
      return result
    }))
    // Fire form in an isolated test fork. Use a real shot and compare
    // against exactly the same video without a dynamic light source.
    const saveState=game.memory().slice()
    r[0x19]=3
    for(let i=0;i<24;i++)step(i===1?2:0)
    const slot=r.subarray(0x170b,0x1715).indexOf(5)
    assert.ok(slot>=0,'native player projectile')
    const rawFire=game.compose(),shot=remaster().draw(rawFire,pose(),220,state,game,'ultra',false)
    compare(220,shot,remaster())
    const projectile=(r[0x171f+slot]|r[0x1733+slot]<<8)-word(26)+4
    const height=(r[0x1715+slot]|r[0x1729+slot]<<8)-word(28)+4
    r[0x170b+slot]=0
    const dark=remaster().draw(rawFire,pose(),220,state,game,'ultra',false)
    const changes=[]
    for(let i=0;i<256*224;i++)if(shot[i*4]!==dark[i*4])
      changes.push(Math.hypot((i%256)-projectile,(i>>8)-height))
    assert.ok(changes.length>45&&Math.min(...changes)<8)
    save('fire',[rawFire,dark,shot])
    game.memory().set(saveState)
    const ref=machine(mod,{snapshot:game.memory().slice()})
    for(let i=0;i<200;i++){
      const mask=128|2|(i%70<31?1:0)
      const n=step(mask),m=zoneStep(ref,area,mask)
      const raw=game.compose(),p=pose()
      const start=performance.now()
      const image=renderers[2].draw(raw,p,197+i,state,game,'ultra',false)
      times.push(performance.now()-start)
      compare(197+i,image)
      if(i===92)save('movement',[raw,image])
      assert.deepEqual(game.ram(),ref.ram())
      assert.deepEqual(game.video(),ref.video())
      assert.deepEqual(game.audio(n),ref.audio(m))
    }
  }
}
console.log('PASS pixel-identical Ultra viewer frames',verified)
times.sort((a,b)=>a-b)
console.log('PASS untouched memory, HUD, controller replay, audio and raw frames. Ultra ms (median, p95)',times[Math.floor(times.length/2)].toFixed(2),times[Math.floor(times.length*.95)].toFixed(2))
