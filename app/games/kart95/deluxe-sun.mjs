import {cancelDrift} from '../../public/kart95/track-core.js'
import {draw} from './random.mjs'

// Deluxe US $88:91D3. Each human port has its own sun. Extend this to
// each LAN seat. Keep the clock on the host and send the actual poses.
export function desertSuns(r){
  const paths=r.road.art.dxSun
  if(!paths)return
  const suns=r.sun=[]
  const flip=r.road.mirror?-1:1
  for(const p of r.players){
    if(!(p.lap&1)||p.finish!=null||p.dnf||p.eliminated||!p.online){
      delete p.sunAttack
      continue
    }
    const s=p.sunAttack??={lap:p.lap,start:r.tick,seed:(r.tick+337+19*p.n)&65535}
    if(s.done||s.lap!==p.lap)continue
    const age=r.tick-s.start
    if(age===32)s.wait=120+(draw(s)&127)
    const phase=age-33-(s.wait??0)
    let side=0,z=3584
    if(age<32)z+=64*(32-age)
    if(phase>=0&&phase<112){
      const large=phase>=56,index=large?phase-56:phase%28
      side=-paths[large?3:1][index]
      z=2816+paths[large?2:0][index]
      // First contact in the deep sweep occurs 24 fields into the dive.
      if(phase>=80&&phase<=87&&!s.hit&&!p.air&&!p.hopZ&&!p.rampZ&&!p.rescue&&
        !p.star&&!p.shield&&!p.ghost&&!p.rocket&&!p.mega&&!p.spin&&!p.crush){
        cancelDrift(p)
        p.lean??=0
        p.skidSpin=p.lean*flip<0?-flip:flip
        p.spin=1;p.slide=p.skid=p.slideTime=0
        s.hit=true
      }
    }else if(phase>=112){
      if(!s.hit){
        s.start=r.tick-32
        s.wait=120+(draw(s)&127)
      }else if(phase>=144){
        s.done=true
        continue
      }else z+=64*(phase-112)
    }
    const offset=side*.4/256*flip
    suns.push({dxRow:7,x:p.x-Math.sin(p.dir)*offset,y:p.y+Math.cos(p.dir)*offset,lift:z*.4/256})
  }
}

