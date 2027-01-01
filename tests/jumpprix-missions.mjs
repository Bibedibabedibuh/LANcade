// Course audit. Run after building world.wasm with the private US ROM.
// node tests/jumpprix-missions.mjs [--from-start] [exits|zone|zone/goal|level/goal ...]
// An unfinished attempt is reported separately from an impossible mission.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {controller} from '../app/games/jumpprix/bot.mjs'
import {competition,gains} from '../app/games/jumpprix/world.mjs'
import {machine,bootPad} from '../app/public/jumpprix/machine.js'
import {zones,zoneStep,zoneGoals,startZone} from '../app/public/jumpprix/zones.js'
import {practiceRoute,practicePad} from './jumpprix-practice.mjs'
import {goals} from '../app/public/jumpprix/goals.js'

if(isMainThread){
  const skill=Number(process.env.SKILL??2)
  assert.ok([0,1,2].includes(skill),'SKILL must be 0, 1 or 2')
  const mod=await WebAssembly.compile(readFileSync('out/jumpprix/wasm/world.wasm'))
  const rom=readFileSync(process.env.LANCADE_SMW_ROM||new URL('../Privatarchiv/Quellen/Super Mario World (USA).sfc',import.meta.url))
  const g=machine(mod,{rom,hash:d=>createHash('sha256').update(d).digest()})
  for(let i=1;i<=1990;i++)g.step(bootPad(i))
  const snapshot=g.memory()
  const requested=process.argv.slice(2).filter(s=>s!=='--from-start')
  const fromStart=process.argv.includes('--from-start')
  if(fromStart)assert.ok(requested.every(s=>zones[s.split('/')[0]]?.levels),'Use zones for a fresh map')
  console.log(fromStart?'Fresh zone entrances, native progression':'Isolated courses, travel and unlocks excluded')
  const exits=['donut/attic','9/key','10/key','19/exit','21/key','45/exit','60/key','62/key','15/exit',
    '65/exit','66/key','68/key','71/key','67/key','36/key','35/exit','57/key','56/key','51/key',
    '88/key','84/key','86/key','89/key','90/key','43/exit','33/exit']
  const queue=(requested.length?requested:Object.keys(zones).filter(k=>zones[k].levels))
    .flatMap(k=>k==='exits'?exits:k.includes('/')?[k]:zoneGoals(k).map(goal=>k+'/'+goal))
  const total=queue.length
  let passed=0
  await Promise.all(Array.from({length:Math.min(+process.env.JOBS||6,total)},()=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{mod,snapshot,skill,fromStart}})
    worker.on('error',reject)
    worker.on('exit',code=>code?reject(Error('worker '+code)):resolve())
    worker.on('message',result=>{
      console.log(result)
      if(result.startsWith('OK '))passed++
      worker.postMessage(queue.shift()||null)
    })
    worker.postMessage(queue.shift())
  })))
  console.log('Completed',passed,'/',total)
  if(process.env.STRICT&&passed!==total)process.exitCode=1
}else{
  const fresh=()=>machine(workerData.mod,{snapshot:workerData.snapshot})
  parentPort.on('message',job=>{
    if(!job)return parentPort.close()
    const [zone,requestedGoal]=job.split('/'),attic=requestedGoal==='attic'
    const goal=attic?'exit':requestedGoal,id=v=>Array.isArray(v)?v[1]:v
    const base=zones[zone]??Object.values(zones).find(z=>z.levels?.some(v=>id(v)===+zone))
    const prep=({9:3,89:84,90:84})[zone]
    const area=zones[zone]??{...base,levels:[+zone,prep].filter(Boolean).map(n=>base.levels.find(v=>id(v)===n))}
    const g=fresh(),r=g.ram(),{fromStart}=workerData
    if(fromStart)startZone(r,area)
    else r[0x1f2a]=1
    const player=controller(workerData.skill,area,()=>attic?.23:.46,fresh(),fromStart?undefined:practiceRoute)
    const p={id:'bot',points:0,progress:0},race=competition(goal,1)
    let prev=g.read(Buffer.alloc(189)),t=0,progress=0
    const rooms=new Set()
    const limit=+process.env.FRAMES||(goal==='lives'?10800:goal==='coins'?14400:10500)
    for(;t<limit;t++){
      const mask=player(r,goal)
      assert.ok(!(mask&~0xfff)&&(mask&192)!==192&&(mask&48)!==48)
      if(fromStart)zoneStep(g,area,mask)
      else g.step(practicePad(r,area,mask))
      const now=g.read(Buffer.alloc(189))
      if(now[0]===20)rooms.add(now[3]+'.'+(now[4]+256*now[5]).toString(16))
      const delta=gains(prev,now)
      prev=now
      progress+=delta[goal]||0
      if(race.score([p],[[p,delta]]))break
    }
    const target=goals[goal].target
    assert.equal(race.match.done,progress>=target)
    assert.equal(p.points,Number(race.match.done))
    // Generic goal tape events also fire at the ordinary exit.
    const x=r[148]|r[149]<<8
    const secret=attic?rooms.has('3.c4c5')&&rooms.has('4.c3f5'):
      ({35:x>5600,15:x>5140,19:rooms.has('19.ca0c'),65:rooms.has('65.c3f5'),45:rooms.has('45.ce14')})[zone]??true
    const ok=race.match.done&&secret&&(!prep||r[0x13bf]===+zone)
    parentPort.postMessage([ok?'OK':'OPEN',job,progress+'/'+target,t,'x='+x,[...rooms].join(',')].join(' '))
  })
}
