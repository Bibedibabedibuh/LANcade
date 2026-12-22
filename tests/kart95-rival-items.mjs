// Component comparison. Opponents, distances, rank, speed and flags
// come from the reference. The attack controller keeps its own state.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {decide,hazard,advanceHazard,starStep} from '../app/games/kart95/rivals.mjs'
import {draw} from '../app/games/kart95/random.mjs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {course,setExpansions} from '../app/public/kart95/track.js'

const q=(a,distance)=>a.length?{id:a[1],x:a[3],cpu:!!(a[2]&8192),seat:a[0]+1,distance}:null
const totals={ticks:0,actions:0,stars:0,objects:0,motion:0}
for(const pack of ['classic','horizons']){
  const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
  const source=parsePack(fs.readFileSync(file,'utf8')).pack
  setExpansions([source])
  const {anchors}=course(0,false,'cup').art.navigation
  for(const check of [false,true]){
    const prefix=check?'gp-rivals-check-':'gp-rivals-'
    const data=JSON.parse(fs.readFileSync('out/kart95-snes/'+prefix+pack+'.json'))
    assert.equal(data.pack,pack)
    assert.equal(data.crc,'0x'+source.version)
    assert.equal(data.runs.length,8)
    for(const {driver,cc,frames,initial} of data.runs){
      const r={seed:initial[5]},s={wait:0,action:0,roll:0,id:0,cool:0}
      const phases=new Map()
      const stars=Array(7).fill(0)
      for(const [t,f] of frames.entries()){
        const b=frames[t-1]??initial
        const msg=[pack,driver,cc,t].join('/')
        const input={flags:f[7],rank:f[10],special:f[6]&4,lap:(f[8]>>8)-128,speed:b[9],
          front:q(f[14],f[12]),back:q(f[13],f[11])}
        draw(r)
        const use=decide(s,input,()=>{draw(r);return r.seed})
        totals.ticks++
        assert.deepEqual([s.roll,s.wait,s.action,s.cool,s.id,r.seed],f.slice(0,6),msg)
        for(let i=0;i<7;i++)stars[i]=starStep(stars[i],i+2,t+337)
        if(use){
          totals.actions++
          const actor=use>=10?input.back:input.front
          if(use===8||use===12){
            totals.stars++
            stars[actor.seat-2]=300
          }else{
            const a=f[15].find(a=>a[3]===60)
            assert.ok(a,msg)
            const i=actor.seat-2
            assert.equal(a[1],(i+17)*256,msg)
            const o=hazard(actor,use===10)
            assert.equal(a[2],o.throwing?10:8,msg)
            o.phase=phases.get(a[0])??0
            totals.objects++
            let rearmed=false
            for(let n=1;t+n<frames.length;n++){
              const h=frames[t+n],obj=h[15].find(v=>v[0]===a[0])
              if(!obj||obj[4]===10)break
              const [x,y,,,zone]=h[22][i]
              const [,,z,angle]=frames[t+n-1][22][i]
              advanceHazard(o,{x,y,z,angle,zone},anchors,t+n+337)
              const got=[o.carry,o.armed,o.px,o.py,o.z,o.vx,o.vy,o.vz].map(n=>n+0)
              const want=obj.slice(3,11)
              if(obj[3]===60){
                // The old object still moved before the slot was reassigned.
                phases.set(a[0],o.phase)
                assert.deepEqual(got.slice(2),want.slice(2),msg+' reuse')
                break
              }
              if(obj[4]>5)rearmed=true
              // A new contact timer depends on collision order, not motion.
              if(rearmed){got.splice(1,1);want.splice(1,1)}
              assert.deepEqual(got,want,msg+' +'+n)
              phases.set(a[0],o.phase)
              totals.motion++
            }
          }
        }
        assert.deepEqual(stars,f[16],msg)
      }
    }
  }
}
assert.deepEqual(totals,{ticks:168259,actions:109,stars:27,objects:82,motion:82069})
console.log(totals)
