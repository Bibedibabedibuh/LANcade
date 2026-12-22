import fs from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,driverClass,LEFT,RIGHT,GAS,BRAKE,DRIFT} from '../app/public/kart95/track.js'
import assert from 'node:assert/strict'
import {cameraPose} from '../app/public/kart95/camera.js'
import {turnUnit,scale} from '../app/public/kart95/physics.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {mixer} from './kart95-audio-mixer.mjs'
const folder='out/kart95-snes/'
const pad={B:GAS,L:LEFT,R:RIGHT,Y:BRAKE,r:DRIFT}
const make=(driver,mirror=false)=>makeRace([{id:0,driver,profile:driverClass[driver],online:true}],
  {track:0,cc:1,laps:5,mode:'trial',mirror,enabled:0,driftTurbo:false})

import {finishFlag,finishTiles,victoryPose} from '../app/public/kart95/guide.js'
const name=process.argv.includes('--check')?'finish-check':'finish'
const before=process.argv.includes('--before')
const results=[],media={}
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  const source=parsePack(fs.readFileSync(file,'utf8')).pack
  setExpansions([source])
  const data=JSON.parse(fs.readFileSync(folder+name+'-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,'0x'+source.version)
  assert.equal(data.runs.length,8)
  if(!before){
    const onset=pack==='classic'?70:69
    const cues=[]
    for(const begin of [0,97]){
      const {audio,events,send}=mixer(source.audio)
      for(const t of [begin,begin+3,192,336]){
        await send({tick:100+t,phase:'running',round:1,settings:{track:0,mode:'trial',laps:5}},
          {id:0,finishAge:t,finish:60000,rank:1})
      }
      assert.equal(events.length,1)
      const [cue]=events
      assert.equal(cue.key,'checkered')
      assert.equal(cue.start,100+Math.max(begin,onset))
      assert.equal(Math.round(cue.offset*60),Math.max(0,begin-onset))
      cues.push(cue)
      audio.reset()
    }
    media[pack]={start:cues[0].start-100,tiles:{},poses:[]}
  }
  for(const {driver,keys,frames,input_delta} of data.runs)for(const mirror of [false,true]){
    const r=make(driver,mirror),p=r.players[0],flip=mirror?-1:1
    assert.equal(input_delta,null)
    assert.equal(frames.length,337)
    while(r.tick< -1)step(r,new Map())
    const mask=s=>[...s].reduce((a,c)=>a|(mirror&&c==='L'?RIGHT:mirror&&c==='R'?LEFT:pad[c]),0)
    for(const input of keys.slice(0,-1))step(r,new Map([[0,{keys:mask(input)}]]))
    assert.equal(p.finish,null)
    const angle=a=>Math.round((a*flip+Math.PI/2)/turnUnit)<<16>>16
    let dist=0,max=0,first=null,delta=0
    const issues={}
    for(const [t,[n,video,stamp,k,c,objects,guide]] of frames.entries()){
      assert.equal(n,337+keys.length-1+t)
      const input=t?(mirror?'BRr':''):keys.at(-1)
      step(r,new Map([[0,{keys:mask(input)}]]))
      assert.equal(Math.round(p.finish*10),stamp)
      const pos=[p.x/.4+512,p.y*flip/.4+512,p.v/scale,angle(p.dir),angle(p.heading),angle(p.dir+(p.faceOffset||0)*turnUnit),
        p.rack*flip,p.dx,p.dy*flip,p.force,p.finishPad,p.zone]
      const error=Math.hypot(pos[0]-k[0],pos[1]-k[1])
      dist+=error;max=Math.max(max,error)
      function check(id,v,ref){
        if(!(Math.abs(v-ref)<1e-8)){
          issues[id]??=[t,v,ref]
          first??=t
        }
      }
      pos.forEach((v,i)=>check('kart'+i,v,k[i]))
      check('tick',p.finishAge,t)
      if(!before){
        check('wheel',p.wheelTimer,frames[t][8])
        if(t>=85&&t<=184&&!mirror)(media[pack].poses[driver]??=[]).push([victoryPose(p),p.wheelDark])
        if(t===2)assert.equal(frames[t][7],9)
        const flag=finishFlag(t)
        if(flag){
          check('flagX',flag.x,guide[0]&65535)
          check('flagY',flag.y,guide[1])
          const parts=objects.filter(o=>o[3]===106&&o[2]!==224)
          check('pose',parts[0]?.[2],[74,108,140][flag.frame])
        }
        let count=0
        const tiles=[]
        finishTiles(p,(...args)=>{count++;tiles.push(args)})
        if(!driver&&!mirror&&[256,288,320,336].includes(t))media[pack].tiles[t]=tiles
        check('glyphs',count,Math.max(0,Math.min(75,t-247)))
      }
      if(!t)delta=pos[4]-k[4]
      const pose=cameraPose(p,mirror)
      if(t){
        const prev=frames[t-1][4]
        ;[pose.cx,pose.cy,pose.h,pose.vScroll,p.camera[2]<<16>>16].forEach((v,i)=>check('reg'+i,v,prev[i]))
      }
      ;[pose.a,pose.b,pose.c,pose.d].forEach((v,i)=>check('hdma'+i,0x4000+2*v,c[6+i]))
    }
    if(!before){
      assert.ok(!r.done)
      const splits=p.splits.slice()
      for(let t=337;t<=390;t++){
        step(r,new Map([[0,{keys:mask('BLr')}]]))
        assert.equal(r.done,t===390)
        assert.equal(p.finishAge,t)
        assert.deepEqual(p.splits,splits)
        assert.equal(Math.round(p.finish*10),frames.at(-1)[2])
      }
    }
    const result={pack,driver,mirror,first,delta,mean:dist/frames.length,max,issues}
    results.push(result)
    if(!before&&Object.keys(issues).length&&!mirror)console.log(pack,driver,JSON.stringify(issues))
  }
}
if(!before&&name==='finish')fs.writeFileSync(folder+'finish-media.json',JSON.stringify(media))
const target=folder+name+(before?'-before':'-comparison')+'.json'
if(before)assert.ok(!fs.existsSync(target))
fs.writeFileSync(target,JSON.stringify(results))
console.log('trial finish',results.length,'runs,',results.filter(x=>x.first==null).length,'exact. Mean / max position error',results.reduce((a,x)=>a+x.mean,0)/results.length,Math.max(...results.map(x=>x.max)))
if(!before)assert.ok(results.every(x=>x.first==null))
