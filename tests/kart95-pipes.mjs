import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,driverClass,LEFT,RIGHT,GAS,BRAKE,DRIFT} from '../app/public/kart95/track.js'
import {makeRace,step,botKeys} from '../app/games/kart95/race.mjs'
const folder='out/kart95-snes/'
const pad={B:GAS,L:LEFT,R:RIGHT,Y:BRAKE,r:DRIFT}
const make=(driver,mirror=false)=>makeRace([{id:0,driver,profile:driverClass[driver],online:true}],
  {track:0,cc:1,laps:5,mode:'trial',mirror,enabled:0,driftTurbo:false})
const check=process.argv.includes('--check')
const prefix=check?'pipes-check':'pipes'
function plan(pack){
  const cases=[]
  const offsets=check?(pack==='classic'?[6.5,7.25,7.5,7.75,-5.5,-5.75]:[-.75,-.5,-.25,.25,.5,.75]):
    (pack==='classic'?[7,6,8,-6,-5]:[0,-1,1,-1.5,1.5])
  for(const driver of check?[4,5,6,7]:[0,1,2,3]){
    for(const offset of offsets){
      const r=make(driver),p=r.players[0]
      r.road.obstacles=[];r.road.pipes=null
      const keys=[]
      const guide={...r,road:{...r.road,at:s=>r.road.at(s,offset)}}
      while(r.tick< -1)step(r,new Map())
      const target=pack==='classic'?460:360
      while(keys.length<target){
        const input=botKeys({...p,bot:2,n:2},guide)
        keys.push(Object.keys(pad).filter(k=>input&pad[k]).join(''))
        step(r,new Map([[0,{keys:input}]]))
      }
      cases.push({driver,index:0,name:String(offset),keys})
    }
  }
  if(!check){
    const lap=JSON.parse(fs.readFileSync(folder+'clock-input-'+pack+'.json')).find(a=>a.name==='five'&&!a.driver)
    cases.push({driver:0,index:0,name:'lap',keys:lap.keys.slice(0,pack==='classic'?1100:1490)})
  }
  fs.writeFileSync(folder+prefix+'-input-'+pack+'.json',JSON.stringify(cases))
}
const before=process.argv.includes('--before')
if(before)assert.ok(!fs.existsSync(folder+'pipes-before.json'),'Vorhermessung bereits vorhanden')
const results=[]
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(fs.readFileSync(file,'utf8')).pack])
  if(process.argv.includes('--plan')){plan(pack);continue}
  compare(pack)
}

function compare(pack){
  const data=JSON.parse(fs.readFileSync(folder+prefix+'-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(data.runs.length,check?24:21)
  for(const {driver,name,keys,frames} of data.runs)for(const mirror of [false,true]){
    const r=make(driver,mirror),p=r.players[0],flip=mirror?-1:1
    while(r.tick< -1)step(r,new Map())
    const hits=[],actual=[]
    let dist=0,maximum=0,first=null,banks=0
    const angle=a=>Math.round((a*flip+Math.PI/2)*32768/Math.PI)<<16>>16
    for(const [t,input] of keys.entries()){
      const [n,frame,time,x,y,speed,d,h,,,,,,pipes,dx,dy,,lock]=frames[t]
      assert.equal(n,337+t)
      const mask=[...input].reduce((v,k)=>v|pad[k],0)
      step(r,new Map([[0,{keys:mirror?((mask&~3)|((mask&1)<<1)|((mask&2)>>1)):mask}]]))
      const u=p.x/.4+512,v=p.y*flip/.4+512,error=Math.hypot(u-x,v-y)
      if(lock===7)hits.push(t)
      if(before?p.spin===38:p.contactLock===8)actual.push(t)
      const bank=r.road.pipes?.[p.pipeSector]||r.road.obstacles
      if(bank.length!==4||!bank.every((o,i)=>Math.abs(o.x/.4+512-pipes[i][0])+Math.abs(o.y*flip/.4+512-pipes[i][1])<1e-8)){
        if(!banks&&process.env.PIPE_DEBUG&&!mirror)console.log(pack,driver,name,'bank',t,p.zone,p.pipeSector,pipes[0])
        banks++
      }
      const a=[u,v,p.v*912/26,angle(p.dir),angle(p.heading),p.dx,p.dy*flip]
      const b=[x,y,speed,d,h,dx,dy]
      if(first===null&&a.some((val,i)=>Math.abs(val-b[i])>1e-8)){
        first=t
        if(process.env.PIPE_DEBUG&&!mirror)console.log(pack,driver,name,t,a.map(x=>+x.toFixed(3)).join(),b.map(x=>+x.toFixed(3)).join(),p.zone)
      }
      dist+=error;maximum=Math.max(maximum,error)
    }
    if(!before){
      assert.deepEqual(actual,hits)
      assert.equal(first,null,[pack,driver,name,mirror,first].join(' '))
      assert.equal(banks,0)
      assert.ok(maximum<1e-8)
    }
    results.push({pack,driver,name,mirror,frames:keys.length,hits,actual,first,banks,mean:dist/keys.length,maximum})
  }
}
if(results.length){
  fs.writeFileSync(folder+prefix+(before?'-before':'-comparison')+'.json',JSON.stringify(results))
  for(const pack of ['classic','horizons']){
    const rows=results.filter(a=>a.pack===pack&&!a.mirror)
    if(!before)assert.equal(rows.flatMap(a=>a.hits).length,check?(pack==='classic'?34:46):(pack==='classic'?31:27))
    console.log(pack,'ticks',rows.reduce((n,a)=>n+a.frames,0),'bank mismatch',rows.reduce((n,a)=>n+a.banks,0),
      'hits',rows.flatMap(a=>a.hits).length,'actual',rows.flatMap(a=>a.actual).length,'exact',rows.filter(a=>a.first===null).length)
  }
}
