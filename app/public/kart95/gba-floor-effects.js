import {themes} from './gba-materials.js'
import {recoveryTicks} from './track-core.js'

// AMKP sub_803E68C / 803DF10. The GBA shares the last three cells
// between snow and shallow water. Only water has a second contact cell.
function contact(p,tile){
  if(p.air||p.hopZ||p.rampZ||p.water||p.waterExit||p.skipV!=null||p.rocket||
     p.rescue||p.crush||p.grabTicks||p.finish!=null||p.eliminated||p.dnf)return null
  const moving=!!p.v
  const slip=p.drift||p.skid&&Math.abs(p.lean||0)>=0xc00||p.pipePush||p.v<0&&p.rack
  const active=!p.spin&&!p.banana&&!p.impact&&!(moving&&tile===80)&&
    (slip||moving&&tile>=80&&tile<96)
  return active?(tile===84?3:tile===90?6:tile===88||tile===92?9:0):-1
}

const step=Math.PI/64
const phase=(yaw,angle)=>31-Math.floor((yaw-angle)/step)
function advance(s,base,body,travel){
  // 8049D78 emits before 803E1A0 expires old cells. Six slots per kart.
  if(base!=null&&base>=0&&++s.count%4===0){
    s.side=-s.side
    if(s.trails.length<6){
      const angle=(body+24*s.side)*step
      s.trails.push({base,age:1,x:Math.trunc(Math.cos(angle)*16),
        y:8+Math.trunc(Math.sin(angle)*3),vx:Math.trunc(Math.cos((body+4*s.side)*step)*256)/128})
    }
  }
  if(!s.trails.length)return
  const dx=Math.trunc(Math.cos(travel*step)*512)/128
  const dy=Math.trunc(Math.sin(travel*step)*128/3)/128
  for(const a of s.trails){
    a.x+=a.vx+dx
    a.y+=dy
    a.age++
  }
  if(s.trails[0].age>29)s.trails.shift()
}

// The engine owns sinking and hoisting. Reconstruct the animation clock
// from the received timer, including when a LAN frame skips the first tick.
function recovery(s,p,ice,tick){
  const fall=p.rescue&&p.fall
  const elapsed=fall?.duration?fall.duration+1-p.rescue:recoveryTicks-p.rescue
  if(p.water>0||fall?.lava||fall?.water){
    const type=p.water>0||fall.water?'water':'lava'
    if(s.entry!==type){
      s.entry=type
      s.birth=tick-(p.water>0?p.water-1:elapsed)
      s.anchor=null
      s.effect=type==='lava'?'smoke':null
      s.start=s.birth
    }
  }else if(!fall){
    s.entry=null
  }
  if(fall?.water){
    const lifted=elapsed-(fall.duration?fall.wait-27:62)
    if(lifted>=0&&!s.effect){
      s.effect=ice?'ice':'drip'
      s.start=tick-lifted
    }
  }
  if(fall&&!fall.lava&&!fall.water||p.waterExit){
    s.effect=s.entry=null
  }
  s.frozen=s.effect==='ice'&&tick-s.start<381
}

export function circuitFloorEffects(art,id){
  const karts=new Map(),ice=themes[id]===8
  let last,round,tick,reduced
  function update(state,road,yaw){
    tick=Math.floor(state.renderTick??state.tick)
    reduced=state.reduced
    if(round!==state.round||tick<last)karts.clear()
    round=state.round
    const elapsed=last==null?1:tick-last
    last=tick
    for(const p of state.players){
      let s=karts.get(p.n)
      const fresh=!s
      if(fresh){
        s={trails:[],side:-1,count:0}
        karts.set(p.n,s)
      }
      const tile=p.floorTile??road.surface(p.x,p.y)
      const base=contact(p,tile)
      s.ripple=base!=null&&tile===92
      const body=phase(yaw,p.dir),travel=phase(yaw,p.heading??p.dir)
      if(elapsed>29)s.trails.length=0
      for(let i=fresh?1:Math.min(elapsed,29);i>0;i--)advance(s,base,body,travel)
      recovery(s,p,ice,tick)
    }
  }

  function draw(c,s,u,v,scale,density,axle,under=false){
    const px=scale*.0912
    const snap=n=>Math.round(n*density)/density
    function cell(frame,x,y,unit=px){
      const size=snap(64*unit)
      if(size>0)c.drawImage(art,frame%6*64,Math.floor(frame/6)*64,64,64,
        snap(x-size/2),snap(y-size/2),size,size)
    }
    if(under){
      c.save()
      c.globalAlpha*=reduced?.3:(tick&1)?.38:.22
      cell(12,u+2*px,v-2*px)
      c.restore()
      return
    }
    // At 15 fps the original every-fourth-tick skip can blank the whole
    // trail indefinitely. Keep the cadence with a softer opacity minimum.
    const alpha=c.globalAlpha
    for(const a of s.trails){
      c.globalAlpha=alpha*(!reduced&&!(a.age&3)?.68:1)
      const frame=a.base===9?(a.age<=5?0:a.age<=11?1:2):(a.age<=9?0:a.age<=19?1:2)
      cell(a.base+frame,u+Math.floor(a.x)*px,v+(Math.floor(a.y)-9)*px)
    }
    c.globalAlpha=alpha
    const age=tick-s.birth
    if(s.entry&&age>=0&&age<27){
      s.anchor??={u,v,px}
      cell(15+Math.floor(age/9),s.anchor.u,s.anchor.v,s.anchor.px*2)
    }
    const t=tick-s.start
    if(!s.effect||t<0)return
    const y=axle??v
    if(s.effect==='ice'){
      if(t>=381&&t<393)cell(t<386?18:t<390?19:20,u,y-16*px)
      return
    }
    // 805C19C / 805C388. Derive the small active set from the emission
    // clock so dropped frames and offscreen karts need no particle queue.
    const smoke=s.effect==='smoke'
    if(t>=(smoke?181+14:257+9))return
    for(let i=s.start;i<=tick&&i-s.start<(smoke?181:257);i+=5+(i&3)*4){
      const n=tick-i
      if(n>=(smoke?14:9))continue
      const dx=(i&31)-16,dy=(i&7)*2+(smoke?-16-n:-4+[0,0,1,2,3,5,7,10,13][n])
      cell(smoke?(n<7?13:14):21,u+dx*px,y+dy*px)
    }
  }
  return {update,karts,draw}
}
