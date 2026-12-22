// Replays the entire approach. Only the button sequence reaches the simulation.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {rescueSprites} from '../app/public/kart95/rescue.js'
import {LEFT,RIGHT,GAS,BRAKE,DRIFT,driverClass} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const check=process.argv.includes('--check')
const dir='out/kart95-snes/'
const prefix=dir+(check?'release-check-':'release-drive-')
const pad={L:LEFT,R:RIGHT,B:GAS,Y:BRAKE,r:DRIFT}
const buttons=check?['BR','YL','BLr','YRr','BLY','BYr','Rr','L','BRr','YLr','Br','r']:['','B','Y','R','BL','BY','BRr','YLr']
const read=file=>JSON.parse(readFileSync(file+'.json'))
const results=[]
for(const [pack,base,crc] of [['classic',0,'0xcd80db86'],['horizons',24,'0x590679e5']]){
  const input=prefix+'input-'+pack
  const indices=pack==='classic'?[2,17,19]:[19]
  if(process.argv.includes('--plan')){
    const plans=[]
    const source=read(dir+'stripe-drive-'+pack)
    for(const index of indices){
      const run=source.runs[2*index+Number(check)]
      const down=run.frames.findIndex(f=>f[11]===4)
      const up=run.frames.findIndex((f,t)=>t>down&&f[11]!==4)
      assert.ok(down>0&&up>down+100)
      for(const key of buttons){
        const keys=run.keys.slice(0,up+25)
        assert.equal(keys.length,up+25)
        keys.fill('',up-20,up)
        const offset=check?({BRr:-1,YLr:-5,Br:1,r:-12}[key]??0):0
        keys.fill(key,up+offset)
        plans.push({index,driver:run.driver,name:key||'neutral',keys})
      }
    }
    writeFileSync(input+'.json',JSON.stringify(plans))
    continue
  }
  const plans=read(input),data=read(prefix+pack)
  assert.equal(data.crc,crc)
  assert.equal(data.cc,100)
  assert.equal(data.mode,'trial')
  assert.equal(data.runs.length,indices.length*buttons.length)
  for(const [i,ref] of data.runs.entries())for(const mirror of [false,true]){
    const {index,driver,name,keys,frames}=ref
    assert.deepEqual({index,driver,name,keys},plans[i])
    assert.equal(index,indices[Math.floor(i/buttons.length)])
    assert.equal(keys.length,frames.length)
    const r=makeRace([{id:0,driver,profile:driverClass[driver],online:true}],
      {track:base+index,cc:1,laps:5,mode:'trial',mirror,enabled:0,driftTurbo:false})
    const p=r.players[0],flip=mirror?-1:1
    assert.equal(r.road.art.id,'map-'+ref.map)
    while(r.tick< -1)step(r,new Map())
    const first={}
    const angle=v=>Math.round((v*flip+Math.PI/2)*32768/Math.PI)<<16>>16
    let down,up
    for(const [t,key] of keys.entries()){
      let keys=0
      for(const k of key)keys|=pad[mirror?({L:'R',R:'L'}[k]??k):k]
      step(r,new Map([[0,{keys}]]))
      const f=frames[t]
      assert.equal(f[0],337+t)
      const held=f[11]===4
      if(held)down??=t
      else if(down!=null)up??=t
      const compare=(field,v,expected)=>{
        if(!Number.isFinite(v)||Math.abs(v-expected)>1e-8)first[field]??=[t,v,expected]
      }
      compare('held',Number(!!p.rescue),Number(held))
      compare('x',p.x/.4+512,f[3]>=32768?f[3]-65536:f[3])
      compare('y',p.y*flip/.4+512,f[4]>=32768?f[4]-65536:f[4])
      compare('line',p.linePass,f[8])
      compare('lap',p.gate?p.lap:-1,f[9])
      if(down==null)continue
      const visible=y=>y!=null&&y> -32&&y<112?y:null
      const top=visible(rescueSprites(p).top)
      if(top!==visible(f[23]))first.cloud??=[t,top,visible(f[23])]
      compare('height',held?p.rescueZ*256:p.hopZ||0,f[21])
      compare('body',angle(p.dir),f[6])
      compare('heading',angle(p.heading),f[7])
      compare('speed',p.v*912/26,f[5])
      compare('dx',p.dx,f[13])
      compare('dy',p.dy*flip,f[14])
      compare('steer',p.rack*flip,f[15])
      compare('force',p.force??0,f[18])
    }
    assert.ok(down>0&&up===frames.length-25)
    results.push({pack,index,driver,mirror,name,down,up,first})
  }
}
if(results.length){
  writeFileSync(prefix+'report.json',JSON.stringify(results,null,2))
  const failures=results.filter(v=>Object.keys(v.first).length)
  console.log(results.length,'runs',failures.length,'differences')
  for(const row of failures.filter(v=>!v.mirror))console.log(row.pack,row.index,row.name,row.up,JSON.stringify(row.first))
  assert.equal(failures.length,0)
}
