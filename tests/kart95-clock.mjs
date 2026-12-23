// Generate once before a comparison. Only button strings and capture
// requests go to Snes9x. The host replay never reads console positions.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import * as track from '../app/public/kart95/track.js'
import {makeRace,botKeys,step} from '../app/games/kart95/race.mjs'
const {setExpansions,tracks,LEFT,RIGHT,GAS,BRAKE,DRIFT,driverClass}=track
const folder='out/kart95-snes/'
const pad={B:GAS,L:LEFT,R:RIGHT,Y:BRAKE,r:DRIFT}
const make=(index,driver,mirror=false)=>makeRace([{id:0,driver,profile:driverClass[driver],online:true}],
  {track:index,cc:1,laps:5,mode:'trial',mirror,enabled:0,driftTurbo:false})
function plan(pack){
  const cases=[]
  for(let index=0;index<20;index++){
    for(const name of ['normal','hop']){
      const keys=Array.from({length:105},(_,i)=>i>=32&&i<=62&&name==='hop'?'Br':'B')
      cases.push({name,driver:0,index,keys})
    }
  }
  cases.push({name:'circles',driver:0,index:0,keys:Array(500).fill('BL')})
  for(const driver of [0,1,2,3,4,5,6,7]){
    const r=make(0,driver),p=r.players[0]
    const keys=[],ticks=[]
    // Two distinct lines. Keep clear of the pipe at (524,220) on
    // Alpine Pass 1. Its direct impact is a separate collision test.
    const side=(pack==='horizons'?5:0)+(driver>=4 ? .25 : 0)
    const guide={...r,road:{...r.road,at:s=>r.road.at(s,side)}}
    while(r.tick< -1)step(r,new Map())
    while(!r.done&&p.finish==null&&r.tick<36000){
      const input=botKeys({...p,bot:2,n:2},guide)
      const lap=p.lap
      keys.push(Object.keys(pad).filter(k=>input&pad[k]).join(''))
      step(r,new Map([[0,{keys:input}]]))
      if(driver===0&&p.lap!==lap)ticks.push(r.tick-1,r.tick)
    }
    assert.equal(p.lap,5)
    cases.push({name:'five',driver,index:0,keys,ticks})
  }
  fs.writeFileSync(folder+'clock-input-'+pack+'.json',JSON.stringify(cases))
}
const before=process.argv.includes('--before')
if(before)assert.ok(!fs.existsSync(folder+'clock-before.json'),'Vorhermessung bereits vorhanden')
const results=[]
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(fs.readFileSync(file,'utf8')).pack])
  if(process.argv.includes('--plan')){plan(pack);continue}
  compare(pack)
}

function compare(pack){
  const data=JSON.parse(fs.readFileSync(folder+'clock-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(data.runs.length,49)
  const hud=[]
  for(const {driver,index,name,keys,frames,initial,line,map,laps,times,finish} of data.runs)for(const mirror of [false,true]){
    const r=make(index,driver,mirror),p=r.players[0],flip=mirror?-1:1
    assert.deepEqual([r.road.art.id,line],['map-'+map,r.road.art.finish[1]])
    const coords=()=>[p.x/.4+512,p.y*flip/.4+512]
    assert.ok(coords().every((v,i)=>Math.abs(v-initial[i])<1e-8))
    while(r.tick< -1)step(r,new Map())
    const actual=[],stamps=[]
    let dist=0,maximum=0,first=null,clockFirst=null,clockSum=0,clockMax=0,exitAngle=null
    for(const [t,input] of keys.entries()){
      const [n,frame,time,x,y,speed,d,h,balance,credit]=frames[t]
      assert.equal(n,337+t)
      assert.equal(frame,n)
      const mask=[...input].reduce((v,k)=>v|pad[k],0)
      const prev=p.gate
      const lap=p.lap
      step(r,new Map([[0,{keys:mirror?((mask&~3)|((mask&1)<<1)|((mask&2)>>1)):mask}]]))
      const [u,v]=coords(),error=Math.hypot(u-x,v-y)
      if(first===null&&error>1e-8)first=t
      dist+=error;maximum=Math.max(maximum,error)
      if(!prev&&p.gate||lap!==p.lap)actual.push(t)
      if(lap!==p.lap)stamps.push(before?Math.round(p.last*10000/60):Math.round(p.last*10))
      const elapsed=before?Math.round((t+1)*10000/60):Math.round(track.raceTime(t+1)*10)
      const delta=Math.abs(elapsed-time)
      clockMax=Math.max(clockMax,delta);clockSum+=delta
      if(delta&&clockFirst==null)clockFirst=t
      if(!before){
        assert.equal(p.linePass,balance,[pack,index,name,driver,mirror,t].join(' '))
        assert.equal(credit,actual.length-1)
        const angle=a=>Math.round((a*flip+Math.PI/2)*32768/Math.PI)<<16>>16
        assert.equal(angle(p.dir),d)
        if(p.finish!=null)exitAngle=angle(p.heading)-h
        assert.equal(angle(p.heading),h)
        assert.ok(Math.abs(p.v*912/26-speed)<1e-8)
      }
    }
    const race=finish==null?null:Math.round(p.finish*10)
    const result={pack,index,driver,mirror,name,frames:keys.length,dist:dist/keys.length,maximum,first,
      laps,actual,times,stamps,finish,race,exitAngle,clockFirst,clockMax,clockMean:clockSum/keys.length}
    results.push(result)
    if(!before){
      assert.deepEqual(actual,laps)
      assert.deepEqual(stamps,times)
      assert.equal(race,finish)
      assert.equal(clockFirst,null)
      assert.ok(maximum<1e-8,JSON.stringify(result))
      if(name==='circles'){
        assert.equal(p.lap,0)
        assert.equal(p.linePass,0)
        assert.deepEqual(frames.filter((a,i)=>a[8]!== (frames[i-1]?.[8]??-1)).map(a=>a[8]),[0,-1,0,-1,0])
      }
      if(name==='five'){
        assert.equal(laps.length,6)
        const splits=times.map((v,i)=>(Math.floor(v/100)-Math.floor((times[i-1]||0)/100))*10)
        assert.deepEqual(p.splits,splits)
        // Read independently from the console's LAP TIME result screen.
        if(!driver)assert.deepEqual(splits,pack==='classic'?[18670,17130,17150,17130,17100]:[25410,24090,24050,24070,24050])
        assert.equal(p.best,Math.min(...splits))
        if(!driver&&!mirror)for(const [t] of frames.entries())hud.push(track.clockText(track.displayTime(t,t>=r.tick?p.finish:null)))
      }
    }
  }
  if(!before)fs.writeFileSync(folder+'clock-text-'+pack+'.json',JSON.stringify(hud))
}
if(results.length){
  fs.writeFileSync(folder+(before?'clock-before':'clock-comparison')+'.json',JSON.stringify(results))
  for(const pack of ['classic','horizons']){
    const rows=results.filter(a=>a.pack===pack&&!a.mirror)
    console.log(pack,'ticks',rows.reduce((n,a)=>n+a.frames,0),'wrong position',rows.filter(a=>a.first!==null).map(a=>[a.index,a.driver,a.name,a.first,a.maximum]))
    console.log('line mismatch',rows.filter(a=>a.actual.join()!==a.laps.join()).length,'max clock error',Math.max(...rows.map(a=>a.clockMax)))
    for(const a of rows.filter(a=>a.finish))console.log(a.driver,a.finish,a.race,a.race-a.finish)
  }
}
