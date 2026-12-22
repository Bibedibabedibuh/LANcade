// Port 2 follows a lane from its natural lightning pickup. Branches
// change input timing only. Save the complete directions for both cores.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,step,botKeys} from '../app/games/kart95/race.mjs'
import {crushPose,setExpansions,GAS,BRAKE,LEFT,RIGHT,DRIFT,classicItems,FIRE} from '../app/public/kart95/track.js'
import {scale,turnUnit} from '../app/public/kart95/physics.js'
const out='out/kart95-snes/'
const mask={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,r:DRIFT,A:FIRE}
function fresh(initial,mirror=false){
 const r=makeRace([0,1].map(id=>({profile:0,id,driver:4*id,online:true})),{mode:'race',track:0,cc:1,laps:5,enabled:classicItems,driftTurbo:false,mirror})
 while(r.tick< -1)step(r,new Map())
 r.itemRandom.seed=initial[0]
 return r
}
function go(r,input,mirror=false){
 const buttons=mirror?{...mask,L:RIGHT,R:LEFT}:mask
 const entries=input.map((s,i)=>[i,{keys:[...s].reduce((v,k)=>v|buttons[k],0)}])
 step(r,new Map(mirror?entries.reverse():entries))
}
function plan(pack){
 const {initial,keys}=JSON.parse(fs.readFileSync(out+'lightning-'+pack+'.json'))
 const cases=[],middle=pack==='classic'?3:-3
 for(let side=middle-3;side<=middle+3;side++){
   const r=fresh(initial)
   keys.forEach(v=>go(r,v))
   const [p,q]=r.players
   assert.equal(q.item,21)
   const guide={...r,road:{...r.road,at:s=>r.road.at(s,side)}}
   const pads=[]
   let best=Infinity,end
   for(let j=0;j<1100;j++){
     const v=botKeys({...q,bot:2,n:2},guide)
     const pad=Object.keys(mask).filter(k=>v&mask[k]).join('')
     pads.push(pad)
     go(r,['',pad+(j===0?'A':'')])
     const d=Math.hypot(p.x-q.x,p.y-q.y)
     if(d<best){best=d;end=j}
     if(best<12&&j>end+45)break
   }
   assert.ok(best<12)
   const add=(name,gas=0,press=0,jump=null,steer='',hop=null)=>{
     const input=Array.from({length:end+285},(_,j)=>{
       const rel=j-end
       return [(gas&&rel>=gas?'B'+steer:'')+(rel===jump?'r':''),
         (pads[j]??'Y')+(j===(press?end+press:0)?'A':'')+(rel===hop?'r':'')]
     })
     cases.push({name,side,end,keys:input})
   }
   add('lane'+(side-middle))
   if(side!==middle)continue
   add('held',1)
   add('moving',-40)
   add('slow',-25)
   add('turnLeft',-30,0,null,'L')
   add('turnRight',-30,0,null,'R')
   for(const j of [-3,-9,-16])add('jump'+j,1,0,j)
   for(const j of [-6,-14])add('above'+j,1,0,null,'',j)
   for(const j of [-100,-65,-32,-4,-1])add('late'+j,1,j)
   // Independent controls after the original 22 approaches.
   for(const j of [-13,-47,-54])add('roll'+j,j)
   for(const j of [-5,-12])add('hop'+j,2,0,j)
   for(const j of [-60,-45,-23,-11,-2])add('spin'+j,2,j)
 }
 fs.writeFileSync(out+'crush-input-'+pack+'.json',JSON.stringify(cases))
}
const before=process.argv.includes('--before')
const rows=[]
for(const pack of ['classic','horizons']){
 const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
 const source=parsePack(fs.readFileSync(file,'utf8')).pack
 setExpansions([source])
 if(process.argv.includes('--plan')){plan(pack);continue}
 const data=JSON.parse(fs.readFileSync(out+'crush-'+pack+'.json'))
 const inputs=JSON.parse(fs.readFileSync(out+'crush-input-'+pack+'.json'))
 assert.equal(data.pack,pack)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(data.cases.length,32)
 assert.equal(new Set(data.cases.map(c=>JSON.stringify(c.keys))).size,32)
 for(const mirror of [false,true])for(const {name,end,keys,frames} of data.cases){
   assert.deepEqual(inputs.find(c=>c.name===name).keys,keys)
   const r=fresh(data.initial,mirror),flip=mirror?-1:1
   const issues={},errors=[]
   const angle=d=>Math.round((d*flip+Math.PI/2)/turnUnit)<<16>>16
   const play=(input,ports,t)=>{
     go(r,input,mirror)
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
       check('height',(p.hopZ||0)/256,k[9]===4096?0:k[9])
       check('vx',p.dx||0,k[10])
       check('vy',(p.dy||0)*flip,k[11])
       check('force',p.force||0,k[12])
       check('rank',p.rank,k[13])
       check('lap',p.linePass,k[14])
       check('yaw',p.camera[3]<<16>>16,k[20])
       check('timer',p.mini||0,k[26])
       if(k.length>33){
         check('crush',+!!p.crush,+(k[33]===2))
         check('phase',p.crush?.phase||0,k[34])
         check('wait',p.shellWait||0,k[32])
         check('growth',p.growthPose||0,k[41])
         const flat=crushPose(p,0)
         if(k[33]===2&&k[34]>0){
           check('flat',+!!flat,+(k[37]<24))
           if(flat){
             check('pose',flat.frame,k[37])
             check('rise',flat.rise,102-(k[36]>>8))
           }
         }
       }
     }
   }
   data.keys.forEach((v,j)=>play(v,data.frames[j],j-data.keys.length-end))
   assert.equal(r.players[1].item,21)
   assert.equal(keys.length,frames.length)
   keys.forEach((v,j)=>play(v,frames[j],j-end))
   const first=Object.values(issues).map(a=>a[0])
   const hit=frames.findIndex(f=>f[0][33]===2)
   const row={pack,mirror,name,hit:hit<0?null:hit-end,issues,first:first.length?Math.min(...first):null,
     mean:errors.reduce((a,b)=>a+b,0)/errors.length,max:Math.max(...errors),ticks:errors.length/2}
   rows.push(row)
   if(!mirror&&Object.keys(issues).length)console.log(pack,name,row.hit,JSON.stringify(issues))
 }
}
if(!process.argv.includes('--plan')){
 const fail=rows.filter(v=>Object.keys(v.issues).length)
 fs.writeFileSync(out+'crush-'+(before?'before':'after')+'.json',JSON.stringify(rows))
 console.log(rows.length,'runs,',fail.length,'mismatches, max error',Math.max(...rows.map(r=>r.max)))
 if(!before)assert.equal(fail.length,0)
}
