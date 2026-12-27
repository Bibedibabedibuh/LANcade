import {explosion,rect,glow,hash} from './art.js'
import {W,H,finaleDuration} from './rules.js'

const reduced=globalThis.LANcadeMotion
// Fuse fires, paired engine failures, reactor breach, secondary explosions.
const charges=[
  [0,0,0,24,.4],[.11,-21,6,24,.44],[.21,17,-8,32,.48],
  [.29,-40,-6,42,.61],[.37,39,9,47,.65],[.46,-8,12,56,.66],
  [.57,0,0,103,.91],[.75,-58,30,39,.63],[.84,46,-12,45,.69],
  [.92,18,49,32,.53],[1.08,-27,-34,24,.49]
]
export function detonation(c,{id,t,x,y}){
  if(reduced?.matches){
    glow(c,x,y,76,'#ff6c153f')
    explosion(c,x,y,Math.min(1,t/finaleDuration),42)
    return
  }
  const age=t-.57
  const fire=Math.max(0,1-Math.abs(age)*1.6)
  c.save()
  glow(c,x,y,76+fire*96,'#ff6c153f')
  if(age>0&&age<.7){
    const u=age/.7,r=10+185*Math.sqrt(u)
    const ring=c.createRadialGradient(x,y,0,x,y,r)
    ring.addColorStop(0,'#ffd68800')
    ring.addColorStop(.85,'#ff6a1000')
    ring.addColorStop(.975,'#ffae46aa')
    ring.addColorStop(.99,'#fffee2')
    ring.addColorStop(1,'#ff933300')
    c.globalAlpha=1-u
    rect(c,x-r,y-r,2*r,2*r,ring)
  }
  for(const [delay,u,v,size,duration] of charges){
    const phase=(t-delay)/duration
    if(phase<0||phase>=1)continue
    c.globalAlpha=Math.min(1,3*(1-phase))
    explosion(c,x+u,y+v-phase*6,phase,size)
  }
  // Deterministic ballistic shrapnel. Sample its previous position for
  // a hot trail whose length decreases as the pieces cool down.
  for(let i=0;i<72;i++){
    const seed=hash(id+i,41),a=i*2.4+seed
    const elapsed=t-.22-.46*seed
    if(elapsed<=0)continue
    const speed=65+hash(i,id)*181
    const vx=speed*Math.cos(a),vy=speed*Math.sin(a)-31
    const u=x+vx*elapsed,v=y+vy*elapsed+99*elapsed*elapsed
    const hot=elapsed<.53
    c.globalAlpha=Math.min(1,(finaleDuration-t)*3)
    if(hot)for(let k=1;k<5;k++){
      const d=elapsed-k*.011
      rect(c,x+vx*d,y+vy*d+99*d*d,2,2,k<3?'#ff8b28':'#db3a1280')
    }
    const w=1+i%3
    rect(c,u-1,v-1,w+2,3,'#211d25')
    rect(c,u,v,w,1,hot?'#fff5b4':i%2?'#bdbdc5':'#e26f32')
  }
  // One short warm flash, clipped to the battlefield behind the pilot.
  if(age>-.04&&age<.24){
    c.globalAlpha=.6*(age<0?1+age/.04:(1-age/.24)**2)
    rect(c,0,0,W,H,'#fff5d5')
  }
  c.restore()
}
