// Generate with --navigation --slalom --slalom-driver N for each ROM.
// --slalom-check selects independent timings. Require exact motion every frame.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,driverClass,angle,GAS,BRAKE,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {alignTrialStart} from './kart95-trial-start.mjs'
const dir='out/kart95-snes/',pad={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT}
const signed=x=>x>=32768?x-65536:x
const yaw=(a,b)=>Math.abs(angle(a+Math.PI/2-b*Math.PI/32768)*32768/Math.PI)
const results=[]
const confirm=process.argv.includes('--slalom-confirm')
const banks=process.argv.includes('--banks'),verify=confirm||process.argv.includes('--slalom-check')
assert.ok(!(banks&&verify))
const rescue=process.argv.includes('--slalom-rescue')
const series=rescue?'slalom-rescue':banks?'banks':confirm?'slalom-confirm':verify?'slalom-check':'slalom'
const driver=process.argv.includes('--driver')?Number(process.argv[process.argv.indexOf('--driver')+1]):0
assert.ok(Number.isInteger(driver)&&driver>=0&&driver<8)
const suffix=driver?'-d'+driver:''
const mirror=process.argv.includes('--mirror'),flip=mirror?-1:1
if(mirror){pad.L=RIGHT;pad.R=LEFT}
for(const pack of rescue?['classic']:['classic','horizons']){
  setExpansions([parsePack(readFileSync('app/kart95-packs/'+pack+'.kart95','utf8')).pack])
  const {crc,runs,driver:slot=0}=JSON.parse(readFileSync(dir+series+'-'+pack+suffix+'.json'))
  assert.equal(slot,driver)
  assert.equal(crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(runs.length,rescue?33:banks?(pack==='classic'?96:48):verify?32:80)
  for(const {name,initial,actions,frames,profile,start_clock} of runs){
    assert.equal(profile,driverClass[driver])
    const track=Number(name),delay=actions[0][0],side=actions[1][1][1]
    const key=[pack,track,side,delay].join('-')+(banks?'-'+actions[4][1]:rescue?'-'+actions[8][1]:'')+suffix
    const r=makeRace([{id:0,driver,profile,online:true}],{track,mirror,cc:1,laps:5,mode:'trial',enabled:0,driftTurbo:false})
    r.tick=0
    alignTrialStart(r,start_clock)
    const p=r.players[0]
    assert.deepEqual([p.x,p.y*flip,p.v],[(initial[0][0]-512)*.4,(initial[0][1]-512)*.4,0])
    let first=null
    const events=[],rom=[],rebounds=[]
    const max=Array(banks?7:4).fill(0),sum=max.slice(),history=[]
    for(const [count,buttons] of actions){
      const inputs=new Map([[0,{keys:[...buttons].reduce((v,k)=>v|pad[k],0)}]])
      for(let n=0;n<count;n++){
        step(r,inputs)
        const [ref]=frames[r.tick-1]
        if(rescue){
          if([4,6,10].includes(ref[11])!==!!(rom.length%2))rom.push(r.tick)
          if(!!p.rescue!==!!(events.length%2)){
            events.push(r.tick)
            if(p.fall?.rebound)rebounds.push([r.tick,p.fall.rebound.at])
          }
        }
        const [x,y,v,dir,heading]=ref
        const errors=[Math.hypot(p.x/.4+512-signed(x),p.y*flip/.4+512-signed(y)),Math.abs(p.v*912/26-v),yaw(p.dir*flip,dir),yaw(p.heading*flip,heading)]
        if(banks)errors.push(Math.abs((p.hopZ||p.waterZ||p.rampZ||0)-ref[9]*256),
          Math.abs((p.rack||0)*flip-ref[6]),yaw((p.dir+(p.faceOffset||0)*Math.PI/32768)*flip,ref[5]))
        if(process.argv.includes(key))history.push({tick:r.tick,buttons,ref,errors,kart:{...p}})
        if(!first&&Math.max(...errors)>1e-8)first={tick:r.tick,errors,tile:ref[7],state:ref[11]}
        errors.forEach((value,i)=>{assert.ok(Number.isFinite(value));sum[i]+=value;max[i]=Math.max(max[i],value)})
      }
    }
    assert.equal(r.tick,frames.length)
    if(history.length)writeFileSync(dir+key+'.json',JSON.stringify(history))
    results.push({key,driver,profile,delay,frames:r.tick,track:tracks[track].name,first,mean:sum.map(v=>v/r.tick),max,
      ...(rescue?{events,rom,rebounds}:{})})
  }
}
assert.equal(new Set(results.map(r=>r.key)).size,rescue?33:banks?144:verify?64:160)
writeFileSync(dir+series+suffix+(mirror?'-mirror':'')+'-results.json',JSON.stringify(results))
for(const delay of new Set(results.map(r=>r.delay))){
  const group=results.filter(r=>r.delay===delay)
  console.log(delay,group.filter(r=>!r.first).length,'/',group.length,group[0].max.map((_,i)=>group.filter(r=>r.max[i]<1e-8).length))
}
const deviations=results.filter(r=>r.first).map(r=>r.key)
if(deviations.length)console.log('Divergent',deviations)
assert.deepEqual(deviations,[])
if(rescue)for(const r of results)assert.deepEqual(r.events,r.rom,r.key)
