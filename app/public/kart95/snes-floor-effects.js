import {scale} from './physics.js'

// Car.asm BGsmorke: 0x54..58 are loose ground, 0x5a is grass,
// 0x5c and 0x5e share the same water animation with different palettes.
// The remaining drivable materials produce smoke only on slip or spin.
function select(p,tile){
  if(p.finish!=null||p.eliminated||p.dnf||p.rocket||p.crush)return
  if(p.rescue){
    const f=p.fall
    if(f?.water&&f.duration&&f.duration+1-p.rescue<=f.wait-27)return 'submerged'
    return
  }
  if(p.water>0)return 'sink'
  if(p.water<0||p.waterExit)return 'skip'
  if(p.air||p.rampZ||p.hopZ||p.skipV!=null||tile>=32&&tile<64)return
  const spin=p.spin||p.skidSpin||p.banana||p.fishSpin||p.impact&&p.wallSpin||p.bump&&p.kartSpin
  const speed=Math.floor(Math.abs(p.v)/scale+1e-8)
  if(tile===92||tile===94)return spin||speed>=32?'splash':'still'
  if(tile===90)return spin||speed>=16?'grass':'tuft'
  const loose=tile===84||tile===86||tile===88
  if(spin)return loose?'spinDust':'spin'
  // kart-drive.asm Check_smoke_slip sets ON_drift at 0x1800.
  // LANcade's explicitly held drift also owns that visual state.
  const drift=p.drift||p.skid&&Math.abs(p.lean||0)>=0x1800||p.pipePush||p.impact>8
  if(loose)return drift||speed>=128?'dust':undefined
  if(drift)return 'drift'
}

// Durations in move_anime include the tick that loaded the timer.
const waterEntry=[0,0,0,1,2,2,2,2,2,1,3,3,3,1,4,4,1,5,5,5,5,5]
const waterSkip=[2,2,2,1,3,3,1]
const spinFrames=[0,1,2,3,3,3,4,4,4,5,5,5,5,5,6,6,6,6,6,7,7,7,7,7,7,7]
function frame(mode,pose,mini,t){
  const step=t&3
  switch(mode){
    case 'submerged':
    case 'sink':return 193+(waterEntry[t]??(Math.floor((t-22)/17)%2?5:1))
    case 'skip':return t<waterSkip.length?193+waterSkip[t]:-1
    case 'still':return (mini?201:199)+(t>>4&1)
    case 'tuft':return 192
    case 'grass':{
      const k=t%14,index=k<3?0:k<7?1:k<10?2:3
      if(pose===0&&index===1)return 149
      if(pose===11&&index===0)return 184
      return 144+4*pose+index
    }
    case 'spin':
    case 'spinDust':
      if(t<2||t>=54)return -1
      return (mode==='spin'?203:211)+spinFrames[(t-2)%26]
    case 'splash':return 96+pose*4+step
    default:
      if(mini)return (mode==='drift'?219:231)+Math.min(2,pose>>1)*4+step
      return (mode==='drift'?0:48)+4*pose+step
  }
}

// Keep animation clocks local to the view, independent of frame rate and
// player visibility. LAN packets and the physics state stay unchanged.
export function snesFloorEffects(art){
  const karts=new Map()
  let last,round
  function update(state,road,yaw){
    const tick=Math.floor(state.renderTick??state.tick)
    if(tick<last||round!==state.round)karts.clear()
    round=state.round
    last=tick
    for(const p of state.players){
      const tile=road.surface(p.x,p.y+(road.mirror?.4:-.4))
      const mode=select(p,tile)
      if(!mode){karts.delete(p.n);continue}
      const angle=Math.round((p.dir-yaw)*10/Math.PI)
      const facing=((angle%20)+20)%20
      const mini=!!(p.mini||p.lightning)
      const spin=mode==='spin'||mode==='spinDust'
      const directional=mode==='grass'||mode==='drift'||mode==='dust'||mode==='splash'
      let pose=directional?Math.min(facing,20-facing):0
      // sd_data_X reuses the third turn for the side views.
      if(mode!=='grass'&&(!mini||mode==='splash')&&(pose===4||pose===5))pose=3
      let s=karts.get(p.n)
      if(!s||s.mode!==mode||s.pose!==pose||s.mini!==mini){
        s={mode,pose,mini,start:tick}
        karts.set(p.n,s)
      }
      if(mode==='skip'&&p.waterV>s.vertical)s.start=tick
      s.vertical=p.waterV
      s.flip=spin?(p.skidSpin||p.fishSpin||p.faceOffset||p.lean||0)<0:directional&&facing>10
      const age=mode==='sink'?Math.max(0,Math.floor(p.water)-1):
        mode==='submerged'?259+p.fall.duration+1-p.rescue:tick-s.start
      s.cell=mode==='skip'&&p.waterZ>=512?-1:frame(mode,pose,mini,age)
      s.sink=mode==='still'||mode==='splash'
    }
  }

  function draw(c,s,u,v,scale,density){
    if(s.cell<0)return
    const unit=scale*.0912,snap=value=>Math.round(value*density)/density
    c.save()
    c.translate(snap(u),snap(v))
    if(s.flip)c.scale(-1,1)
    const w=2*snap(40*unit)
    c.drawImage(art,(s.cell%16)*80,(s.cell>>4)*52,80,52,
      -w/2,-snap((s.sink?32:34)*unit),w,snap(52*unit))
    c.restore()
  }
  return {update,karts,draw}
}
