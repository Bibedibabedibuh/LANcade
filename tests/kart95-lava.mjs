// Run build/kart95-snes.py --lava with and without --patch first.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {rescueSprites} from '../app/public/kart95/rescue.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'

const dir='out/kart95-snes',results=[]
const angle=v=>(Math.round(v*32768/Math.PI)+16384)<<16>>16
// Mirror is a LANcade check against reflected console coordinates.
const mirror=process.argv.includes('--mirror'),flip=mirror?-1:1
const prefix=dir+'/lava-'+(mirror?'mirror-':'')
const input={B:GAS,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  setExpansions([parsePack(readFileSync(file,'utf8')).pack])
  const data=JSON.parse(readFileSync(dir+'/lava-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  for(const {name,index,profile,frames,visuals,pads,initial,actions,control} of data.runs){
    const r=makeRace([{id:0,driver:0,profile,online:true}],{track:index,cc:1,mirror,laps:5,mode:'trial',enabled:0,driftTurbo:false})
    r.tick=0
    const p=r.players[0],events=[],rom=[],errors=[],log=[],missed=[]
    assert.deepEqual([p.x,p.y*flip,angle(p.dir*flip)],[(initial[0][0]-512)*.4,(initial[0][1]-512)*.4,initial[0][3]])
    const visualErrors=[]
    let state=0,mode=0,speed=0,vertical=0,heading=0
    for(const [count,key] of actions){
      const keys=[...key].reduce((a,b)=>a|input[b],0)
      for(let i=0;i<count;i++){
        const pad=pads[r.tick]
        if(keys!==((pad&0x8000?GAS:0)|(pad&0x200?input.L:0)|(pad&0x100?input.R:0)))missed.push(r.tick+1)
        const [x,y,v,dir,,,,tile,,height,vz,act,zone,tx,ty,td]=frames[r.tick][0]
        step(r,new Map([[0,{keys}]]))
        const [cloud,splash,sounds,blocks]=visuals[r.tick-1]
        if(act===6&&state!==6)assert.ok(sounds.includes(40))
        assert.ok(blocks.every(z=>z===4096))
        assert.ok(r.road.obstacles.length&&r.road.obstacles.every(o=>o.lift===16*.4))
        if(p.fall?.lava||p.lakituExit){
          const pose=rescueSprites(p)
          const ids=[[8,6,32],[14,14,10,32],[14,14,14,32],[14,14,14,32],[32],[34]]
          if(pose.top!==cloud||(ids[pose.splash]||[]).join()!==splash.join()){
            visualErrors.push([r.tick,cloud,pose.top,splash,pose.splash])
          }
        }
        if(act!==state){rom.push([r.tick,act]);state=act}
        const current=p.rescue?6:p.air?2:0
        if(current!==mode){events.push([r.tick,current]);mode=current}
        const px=p.x/.4+512,py=p.y*flip/.4+512,z=p.rescue?p.rescueZ||0:(p.rampZ||0)/256
        errors.push(Math.hypot(px-x,py-y))
        speed=Math.max(speed,Math.abs(v-p.v*912/26))
        vertical=Math.max(vertical,Math.abs(height-z),Math.abs((p.rampV||0)-vz))
        heading=Math.max(heading,Math.abs((angle(p.dir*flip)-dir)<<16>>16))
        log.push([r.tick,x,y,v,tile,act,px,py,p.v*912/26,current,zone,p.zone,tx,ty,td,dir,angle(p.dir*flip),height,z])
      }
    }
    assert.equal(log.length,frames.length)
    const row={pack,name,track:tracks[index].name,control,frames:log.length,rom,events,missed,visualErrors,speed,vertical,heading,
      first:errors.findIndex(e=>e>1e-8)+1||null,mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
    results.push(row)
    writeFileSync(prefix+pack+'-'+name+'.json',JSON.stringify(log))
    console.log(pack,name,row.first,row.max.toFixed(5),events.join('/'),speed.toFixed(3),vertical,heading,missed.join('/'))
  }
}
writeFileSync(prefix+'comparison.json',JSON.stringify(results,null,2))
assert.equal(results.length,10)
assert.equal(results.filter(a=>a.rom.some(e=>e[1]===6)).length,9)
for(const row of results){
  assert.deepEqual(row.events,row.rom,row.name)
  assert.deepEqual(row.visualErrors,[],row.name)
  assert.deepEqual(row.missed,[],row.name)
  assert.ok(Math.max(row.speed,row.vertical,row.max,row.heading)<1e-8,JSON.stringify(row))
}
