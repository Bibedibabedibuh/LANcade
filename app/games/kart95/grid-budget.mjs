// The split display shares one CPU. Enemy_drive_control checks time_checker
// between jobs, not on every instruction. Estimate just two things from the
// current workload: an extra VBlank and how far the scan got before IRQ_5.
// See build/kart95-grid-profile.mjs for the calibration and its limits.
import {GAS,BRAKE,LEFT,RIGHT} from '../../public/kart95/track-core.js'
import {scale,turnUnit} from '../../public/kart95/physics.js'
import {repeatTree,scanTree} from './grid-costs.mjs'

export function openingGrid(r){
  // The profile covers the opening of Mario Circuit 1 and Alpine Pass 1.
  // Never extrapolate this workload to other road objects or LAN grids.
  const [a,b]=r.players
  return r.tick<80&&r.road.art.id==='map-7'&&r.settings.cc<=2&&
    r.players.length===8&&a.bot==null&&b.bot==null&&
    r.players.every((p,i)=>p.driver<8&&p.online&&!p.dnf&&(i<2||p.bot!=null&&p.cpuStart))
}

export function gridLoad(r,nmi,extra){
  const flip=r.players[0].mirror?-1:1
  const yaw=dir=>Math.round((dir*flip+Math.PI/2)/turnUnit)<<16>>16
  const speed=p=>Math.round(p.v/scale)
  const values=[Number(extra),nmi&3,(337+r.tick)&7,r.settings.cc]
  // Steering through a locked rack can have the same visible pose as
  // a fresh tap. Count the two held commands independently for each port.
  const age=r.queue.padAge??=[0,0,0,0]
  for(let i=0;i<2;i++){
    const p=r.players[i],k=i*2
    const steer=((p.held&RIGHT?1:0)-(p.held&LEFT?1:0))*flip
    age[k]=p.held&GAS?Math.min(32,age[k]+1):0
    age[k+1]=steer?Math.min(16,age[k+1]+1):0
    values.push(p.coinLoss||0,p.bump||0,p.overrev||0,steer,p.held&(GAS|BRAKE),
      speed(p),p.force|0,yaw(p.dir),p.profile,age[k],age[k+1],p.driver>>2)
  }
  for(const v of r.views){
    let visible=0,large=0,clipped=0,overlap=0,weight=0
    for(let i=1;i<=8;i++){
      const s=v.scales[i],x=v.cols[i]
      if(s>=512){clipped++;continue}
      weight+=s>>5
      if(x>=-272&&x<16){visible++;if(s>=128)large++}
      if(s>=256)overlap++
    }
    values.push(visible,large,clipped,overlap,weight,v.distance??65535)
  }
  for(const q of r.players.slice(2))values.push(q.profile,speed(q),yaw(q.heading))
  return values
}

function estimate(tree,values){
  while(Array.isArray(tree))tree=tree[values[tree[0]]<tree[1]?2:3]
  return tree
}

export function gridBudget(values){
  const repeat=estimate(repeatTree,values)
  // 0..3 steering jobs followed by one style job. A scan that
  // begins after VBlank already sees the next NMI counter.
  const scan=estimate(scanTree,values)
  return {repeat,late:repeat&&scan>=5,jobs:scan%5}
}
