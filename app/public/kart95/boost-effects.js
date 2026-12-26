import {turboColors} from './item-catalog.js'

// The same dash timer powers mushrooms, boost panels and launch starts.
export function boostColor(p){
  if(p.finish!=null||p.eliminated||p.dnf||p.spin||p.crush||p.rescue||p.water||p.rocket)return 0
  if(p.boost>0)return 4
  if(p.turbo>0)return p.turboLevel||1
  return p.draftBoost>0||p.snesBoost>0?1:0
}

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const palettes=[
  null,
  ['#ffffff','#c2ffff','#54eaff',turboColors[1],'#1351ff'],
  ['#ffffff','#ffcf69',turboColors[2],'#ff5200','#c52400'],
  ['#ffffff','#ffe2fc','#ff98e9',turboColors[3],'#b819bc'],
  ['#fffffb','#fffbc4','#ffcd08','#ffae00','#ff6900']
]

const tints=palettes.map((palette,i)=>{
  if(!palette)return null
  const rgb=parseInt((i===4?palette[2]:turboColors[i]).slice(1),16)
  return [rgb>>16,rgb>>8&255,rgb&255]
})

// RGB and inverse kart scale share the headlight's world position and yaw.
// The terrain pass applies the night transition once, along with the beams.
export function boostLight(out,index,p,fx){
  if(!fx||p.grabTicks>0&&p.grabTicks<=59)return
  const height=Math.max(p.viewRamp??p.rampZ??0,p.viewHop??p.hopZ??0)
  const lift=height>0?height*.4/256:p.air?(p.launch?1.9:.86)*Math.sin(Math.PI*p.air/(p.launch?35:19)):0
  const gain=fx.power*(.26+.018*Math.sin(fx.age*.69))/(1+lift*lift)
  const tint=tints[fx.color]
  for(let i=0;i<3;i++)out[index+i]=tint[i]*gain/255
  out[index+3]=p.mega?1/1.55:p.mini?1/.58:1
}

// Keep the attack on the render clock. A pad reloads every tick, whereas
// another mushroom can refill a timer before the previous dash runs out.
export function boostAnimation(){
  // Snapshots replace player objects. Keep each kart's timestamps by seat,
  // independent of draw order, camera target and the other drivers' timers.
  const active=new Map()
  return (state,p)=>{
    const now=state.renderTick??state.tick
    const color=boostColor(p)
    const key=p.id??p.n
    if(!color||now<0||state.reduced||!state.settings?.speedFx||state.graphics==='classic'){
      active.delete(key)
      return null
    }
    let history=active.get(key)
    if(!history||history.round!==state.round||now<history.last-2||now-history.last>12){
      history={started:now,burst:now,round:state.round}
      active.set(key,history)
    }else if(p.boost>history.dash+3||p.turbo>history.turbo+3){
      history.burst=now
    }
    history.last=now
    history.dash=p.boost||0
    history.turbo=p.turbo||0
    const age=now-history.started
    const left=Math.max(history.dash,history.turbo,p.draftBoost||0,p.snesBoost||0)
    return {color,age,sparks:now-history.burst,power:smooth((age+1)/5)*smooth(left/7)}
  }
}

function dot(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),w,h)
}

// Fixed trajectories keep successive frames and LAN replays consistent.
const fraction=i=>{const x=Math.sin(12.9898*i+9)*43758.5453;return x-Math.floor(x)}
const particles=Array.from({length:36},(_,i)=>({
  sign:i%2?1:-1,delay:3*fraction(i),duration:8+6*fraction(i+40),
  reach:24+85*fraction(i+80),height:6+38*fraction(i+120),drop:10+22*fraction(i+160)
}))

// A single burst of ballistic sparks from both tyre contacts.
function sparks(c,age,small,colors){
  if(age<0||age>=17)return
  c.save()
  const alpha=c.globalAlpha
  for(let i=0;i<(small?12:particles.length);i++){
    const {sign,delay,duration,reach,height,drop}=particles[i]
    const t=(age-delay)/duration
    if(t<0||t>=1)continue
    const x=sign*(26+t*reach),y=-3+t*drop-4*t*(1-t)*height
    c.globalAlpha=alpha*(1-t*t)
    if(small){dot(c,x,y,5,4,colors[2]);continue}
    dot(c,x-sign*3,y+1,5,2,colors[3])
    dot(c,x,y,3,2,colors[2])
    if(height>34)dot(c,x+1,y-2,1,6,colors[1])
    dot(c,x+1,y,2,1,colors[0])
  }
  c.restore()
}

// Match the quantised rear sprite rectangle, including hops, suspension,
// miniature karts and manual camera zoom. All coordinates use an 80px kart.
export function paintBoost(c,fx,left,top,size,grounded,pose=0){
  const angle=pose*Math.PI/10,side=Math.sin(angle),depth=Math.cos(angle)
  const small=size<24
  // Rotated centres on the two-pixel grid can round three pixels apart.
  const pixel=pose%5===0?2:3
  c.save()
  c.translate(left+size/2,top+size)
  c.scale(size/80,size/80)
  // Follow the rear axle of the displayed sprite. The two exhausts
  // converge in profile instead of stacking vertically as the kart turns.
  c.translate(-27*side,-6*(1-depth))
  const colors=palettes[fx.color]
  if(grounded){
    c.save()
    c.scale(.55+.45*Math.abs(depth),1)
    sparks(c,fx.sparks,small,colors)
    c.restore()
  }
  c.globalAlpha*=fx.power
  const frame=Math.floor(fx.age*.4)
  for(const sign of pose===5||pose===15?[0]:[-1,1]){
    c.save()
    c.translate(sign*14*depth,-9+sign*3*side)
    const length=Math.floor(fx.power*(13+2*Math.sin(frame*1.72+sign)+3*smooth(1-fx.age/25)))
    if(small){
      if(pose)c.rotate(angle)
      dot(c,-6,0,12,length*2,colors[3])
      dot(c,-3,0,6,length,colors[1])
      c.restore()
      continue
    }
    for(let j=0;j<length;j++){
      const u=j/length
      const half=Math.max(1,Math.round((1-u)*5+Math.sin(j*.83+frame)*.65))
      const x=2*Math.round(sign*depth*(j*.23+u*u*1.7)+Math.sin(frame*1.7+j*.47)*u)
      for(let i=-half;i<half;i++){
        const q=Math.abs((i+.5)/(half+.12))*.70+u*.88
        // Rotate the emission positions, keeping individual pixels square.
        const dx=x+2*i
        dot(c,dx*depth-2*j*side,dx*side+2*j*depth,pixel,pixel,colors[q<.30?0:q<.58?1:q<.80?2:q<1?3:4])
      }
    }
    for(let i=0;i<7;i++){
      const t=(i*7+frame*2)%17/17
      const dx=sign*(7+t*(10+i*5%9)),dy=t*28*fx.power+4
      dot(c,dx*depth-dy*side,dx*side+dy*depth,2,3,colors[2+i%2])
    }
    c.restore()
  }
  c.restore()
}
