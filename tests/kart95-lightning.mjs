// Match Race, port 2 takes its first box in lap two. The emulator and
// LANcade use identical input streams, never any post-start WRAM values.
import assert from 'node:assert/strict'
import {scale,turnUnit} from '../app/public/kart95/physics.js'
import fs from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,step,botKeys} from '../app/games/kart95/race.mjs'
import {setExpansions,lightningSize,GAS,BRAKE,LEFT,RIGHT,DRIFT,classicItems,FIRE} from '../app/public/kart95/track.js'
const out='out/kart95-snes/'
const mask={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT,A:FIRE}
const before=process.argv.includes('--before')
const rows=[]
for(const pack of ['classic','horizons']){
 const path=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
 const source=parsePack(fs.readFileSync(path,'utf8')).pack
 setExpansions([source])

 const make=mirror=>makeRace([0,1].map(id=>({profile:0,id,driver:4*id,online:true})),{mode:'race',track:0,cc:1,laps:5,enabled:classicItems,driftTurbo:false,mirror})
 if(process.argv.includes('--plan')){
   const {keys}=JSON.parse(fs.readFileSync(out+'duel-input-'+pack+'.json'))[0]
   const r=make(false),q=r.players[1],classic=pack==='classic'
   r.tick=-1
   const guides=(classic?[-4,0]:[-14,5]).map(side=>({...r,road:{...r.road,at:s=>r.road.at(s,side)}}))
   const inputs=[]
   const end=classic?1684:2148
   for(let t=0;t<=end;t++){
     const v=t<(classic?125:183)?0:botKeys({...q,bot:2,n:2},guides[+!!q.lap])
     const k=Object.keys(mask).filter(k=>v&mask[k]).join('')
     inputs.push([keys[t][0],k])
     step(r,new Map(inputs[t].map((s,i)=>[i,{keys:[...s].reduce((v,k)=>v|mask[k],0)}])))
     if(t<end)assert.ok(!q.pending&&!q.item)
   }
   assert.equal(q.lap,1)
   fs.writeFileSync(out+'lightning-input-'+pack+'.json',JSON.stringify(inputs))
   continue
 }
 const data=JSON.parse(fs.readFileSync(out+'lightning-'+pack+'.json'))
 assert.equal(data.pack,pack)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(new Set(data.cases.map(c=>JSON.stringify(c.keys))).size,32)
 assert.equal(data.cases.length,32)
 assert.deepEqual(data.keys.slice(0,-870),JSON.parse(fs.readFileSync(out+'lightning-input-'+pack+'.json')))
 for(const mirror of [false,true])for(const {name,delay,keys,frames} of data.cases){
   const r=make(mirror),flip=mirror?-1:1,buttons=mirror?{...mask,L:RIGHT,R:LEFT}:mask
   while(r.tick< -1)step(r,new Map())
   r.itemRandom.seed=data.initial[0]
   assert.equal(keys.length,frames.length)
   const issues={},errors=[]
   const angle=d=>Math.round((d*flip+Math.PI/2)/turnUnit)<<16>>16
   const play=(input,ports,t)=>{
     const commands=input.map((s,i)=>[i,{keys:[...s].reduce((v,k)=>v|buttons[k],0)}])
     step(r,new Map(mirror?commands.reverse():commands))
     for(const [i,p] of r.players.entries()){
       const k=ports[i]
       const check=(field,x,y)=>{if(!(Math.abs(x-y)<1e-8))issues[i+field]??=[t,x,y]}
       const d=Math.hypot(p.x/.4+512-k[0],p.y*flip/.4+512-k[1])
       errors.push(d)
       check('position',d,0)
       check('speed',p.v/scale,k[2])
       check('dir',angle(p.dir),k[3])
       check('heading',angle(p.heading),k[4])
       check('face',angle(p.dir+(p.faceOffset||0)*turnUnit),k[5])
       check('rack',(p.rack||0)*flip,k[6])
       check('coins',p.coins,k[8])
       check('height',(p.hopZ||0)/256,k[9])
       check('vx',p.dx||0,k[10])
       check('vy',(p.dy||0)*flip,k[11])
       check('force',p.force||0,k[12])
       check('rank',p.rank,k[13])
       check('lap',p.linePass,k[14])
       check('yaw',p.camera[3]<<16>>16,k[20])
       check('timer',p.mini||0,k[26])
       if(i===1)check('slot',p.item||0,k[29]===0xc008?21:0)
       if(t>=0&&name!=='control'&&!i){
         if(k[26])check('size',lightningSize(p.mini),(k[31]&0x7fc0)===64 ? .75 : .625)
         if(t>=3){
           const source=frames[t+delay-3][0]
           check('display',lightningSize(p.lightningView||0),lightningSize(source[26]))
           if(source[26])check('pose',Math.abs(p.lightningTurn)>>11,(source[31]&63)>>1)
         }
         check('spin',+!!p.lightningSpin,+(k[19]===26))
         check('lean',(p.lean||0)*flip,k[27])
       }
     }
   }
   data.keys.forEach((v,j)=>play(v,data.frames[j],j-data.keys.length-delay))
   assert.equal(r.players[1].item,21)
   keys.forEach((v,j)=>play(v,frames[j],j-delay))
   const first=Object.values(issues).map(a=>a[0])
   const row={pack,mirror,name,issues,first:first.length?Math.min(...first):null,
     mean:errors.reduce((a,b)=>a+b,0)/errors.length,max:Math.max(...errors),ticks:errors.length/2}
   rows.push(row)
   if(!mirror&&Object.keys(issues).length)console.log(pack,name,JSON.stringify(issues))
 }
}
if(!process.argv.includes('--plan')){
 const fail=rows.filter(v=>Object.keys(v.issues).length)
 fs.writeFileSync(out+'lightning-'+(before?'before':'after')+'.json',JSON.stringify(rows))
 console.log(rows.length,'runs,',fail.length,'mismatches, max error',Math.max(...rows.map(r=>r.max)))
 if(!before)assert.equal(fail.length,0)
}
