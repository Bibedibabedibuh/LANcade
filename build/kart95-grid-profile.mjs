// Local build tool. Estimate CPU time from WRAM register transitions.
// The two outputs are display repeats and allowed scan lengths. No
// positions, pad traces, per-driver schedules or ROM bytes are exported.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {createRace,cupLineup,step,lanes,cpuForce} from '../app/games/kart95/simulation.mjs'
import {opponents} from '../app/public/kart95/rules.js'
import {setExpansions,driverClass,GAS,BRAKE,LEFT,RIGHT,classicItems} from '../app/public/kart95/track.js'

const modes=['pair','pair-fast-all','duel','holdout','control','cross','follow','view']
const buttons={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT}
const pads=key=>[...key].reduce((s,c)=>s|buttons[c],0)
const profiles=['classic','horizons'].map(id=>parsePack(readFileSync('app/kart95-packs/'+id+'.kart95','utf8')).pack)
const samples=[],repeats=[],limits=[]

// A register that didn't change might have been recomputed. Admit
// every prefix of Enemy_drive_control consistent with all six rivals.
function allowed(nmi,repeat,changed,held,style){
  let mask=0
  for(let late=0;late<=repeat;late++){
    const lane=lanes[(nmi+late)&3]
    let jobs=0
    for(let k=0;k<=4;k++){
      if(!(changed&~jobs)&&!(held&jobs))mask|=1<<(k+5*late)
      jobs|=k<lane.length?1<<lane[k]:style
    }
  }
  assert.ok(mask,'Unexplained transition in the steering scan')
  return mask
}

function collect(data,run){
  const {name,driver,cc,rivals,clocks}=run
  const ids=[driver,Number(name.split('-')[0])]
  for(let i=0;i<8;i++)if(!ids.includes(i))ids.push(i)
  const seats=ids.map((driver,id)=>({id,driver,profile:driverClass[driver],online:true,bot:id<2?null:1}))
  const r=createRace(cupLineup(seats,'cup'),{mode:'cup',track:0,cc,laps:5,enabled:classicItems,driftTurbo:false})
  const stalled=new Set(run.repeats.map(row=>row[0]))
  // Run every style job to measure its candidate. Only the calibration
  // pass restores measured latches between steps. Free tests never do.
  r.policy={gridBudget(values){
    samples.push(values)
    return {repeat:Number(stalled.has(r.tick+1)),late:false,jobs:4}
  }}
  while(r.tick<data.first-1)step(r,new Map())
  const controls=new Map()
  for(const [a,b] of run.pads){
    controls.set(0,{keys:pads(a)})
    controls.set(1,{keys:pads(b)})
    const t=r.tick+1
    if(t<0){step(r,controls);continue}
    const bots=r.players.slice(2)
    const old=bots.map(p=>[p.force||0,p.cpuTarget,p.cpuStyle])
    const nmi=337+t+(r.queue?.delay??0)
    assert.equal(nmi,clocks[t][0])
    step(r,controls)
    const repeat=Number(stalled.has(t+1))
    let changed=0,held=0
    for(const [i,p] of bots.entries()){
      const values=rivals[t][i].slice(6,9)
      const candidate=[cpuForce({...p,cpuStyle:old[i][2]},opponents[cc],r.road.art.navigation.pace),
        ((r.road.bearing(p)||0)&0xff00)<<16>>16,p.cpuStyle]
      for(let k=0;k<3;k++){
        const bit=k===2?256:1<<(i+2)
        if(values[k]!==old[i][k]){
          assert.equal(candidate[k],values[k],name+' '+t+' '+i+' '+k)
          changed|=bit
        }else if(candidate[k]!==values[k])held|=bit
      }
      ;[p.force,p.cpuTarget,p.cpuStyle]=values
    }
    limits.push(allowed(nmi,repeat,changed,held,256))
    repeats.push(1<<repeat)
  }
}

for(const mode of modes)for(const pack of profiles){
  setExpansions([pack])
  const data=JSON.parse(readFileSync('out/kart95-snes/gp-'+mode+'-'+pack.id+'.json'))
  assert.equal(data.crc,'0x'+pack.version)
  for(const run of data.runs)collect(data,run)
}
assert.equal(samples.length,limits.length)
assert.equal(samples.length,2896*80)

// Partition workload counters by the number of compatible measurements
// on each side. Prefer a full scan if both outcomes are admissible.
const n=samples[0].length
const bins=Array.from({length:n},(_,k)=>Array.from(new Set(samples.map(row=>row[k]))).sort((a,b)=>a-b))
const ranks=bins.map((b,k)=>{
  const lookup=new Map(b.map((v,i)=>[v,i]))
  return Uint32Array.from(samples,row=>lookup.get(row[k]))
})
const used=bins.map((_,k)=>k)
function fit(indices,labels,size){
  let nodes=0,miss=0,depth=0
  function split(set,d){
    const freq=new Int32Array(size)
    for(const i of set){let m=labels[i];while(m){freq[31-Math.clz32(m&-m)]++;m&=m-1}}
    let best=size-1
    for(let i=size-2;i>=0;i--)if(freq[i]>freq[best])best=i
    if(freq[best]===set.length)return best
    const left=new Int32Array(size)
    let top=-Infinity,col=-1,pivot=0

    for(const key of used){
      const colValues=ranks[key],b=bins[key]
      const counts=new Int32Array(b.length),votes=new Int32Array(b.length*size)
      let changes=0
      for(const i of set){
        const bin=colValues[i]
        if(!counts[bin]++)changes++
        let m=labels[i]
        while(m){votes[bin*size+31-Math.clz32(m&-m)]++;m&=m-1}
      }
      if(changes<2)continue
      left.fill(0)
      let j=0
      for(let x=0;x<b.length;x++){
        if(!counts[x])continue
        const val=b[x]
        let l=0,r=0
        for(let k=0;k<size;k++){l=Math.max(l,left[k]);r=Math.max(r,freq[k]-left[k])}
        const score=j?l*l/j+r*r/(set.length-j)+.0001*Math.min(j,set.length-j):-Infinity
        if(score>top){top=score;col=key;pivot=val}
        j+=counts[x];for(let k=0;k<size;k++)left[k]+=votes[x*size+k]
      }
    }
    if(col<0){miss+=set.length-freq[best];return best}
    nodes++;depth=Math.max(d+1,depth)
    const a=[],b=[]
    for(const i of set)(samples[i][col]<pivot?a:b).push(i)
    return [col,pivot,split(a,d+1),split(b,d+1)]
  }
  const tree=split(indices,0)
  console.log({nodes,miss,depth})
  assert.equal(miss,0)
  return tree
}

const indices=samples.map((_,i)=>i)
const trees={repeatTree:fit(indices,repeats,2),scanTree:fit(indices,limits,10)}
function format(t){
  const short=JSON.stringify(t)
  return short.length<=160?short:'['+t[0]+','+t[1]+',\n'+format(t[2])+',\n'+format(t[3])+']'
}
const output=['// Generated by build/kart95-grid-profile.mjs. Nodes are [feature, threshold, below, otherwise].']
for(const [name,tree] of Object.entries(trees))output.push('export const '+name+'='+format(tree))
writeFileSync('app/games/kart95/grid-costs.mjs',output.join('\n')+'\n')
