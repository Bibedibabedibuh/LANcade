import {hitTicks} from './hud-events.js'

// Asymmetric jets in HUD coordinates. The denser drops travel less far.
// Angles in degrees, reach in pixels, radius of the leading drop.
const jets=[
  [-167,29,.92],[-150,20,1.35],[-141,34,1.75],[-136,21,2.1],
  [-129,27,1.2],[-121,18,2.8],[-114,22,1.95],[-109,29,1.25],
  [-101,17,1.85],[-86,24,1.05],[-57,32,.84],[-39,20,1.15],
  [-27,29,1.75],[-19,18,2.25],[-11,22,1.55],[-5,26,.88],
  [6,32,1.25],[10,19,1.95],[21,23,1.25],[47,29,.79],
  [77,18,1.4],[83,27,.96],[110,29,.89],[132,20,1.25],[139,32,1.7],
  [145,18,2.05],[151,22,1.46],[169,26,.72]
]
const frames=[]
function sprayFrame(age){
  const u=age/hitTicks,travel=u*(2-u)
  const shadow=new Path2D(),blood=new Path2D(),light=new Path2D()
  function spot(path,x,y,a,w,h){
    path.moveTo(x+w*Math.cos(a),y+w*Math.sin(a))
    path.ellipse(x,y,w,h,a,0,Math.PI*2)
  }
  for(const [degrees,reach,r] of jets){
    const a=degrees*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a)
    // The thin tail breaks away as the leading drop slows and rounds off.
    const d=10+(reach-10)*(.27+.73*travel)
    const x=dx*d,y=dy*d+3*u*u
    const w=r*(2.25-1.42*u),h=r*(.86+.14*u)
    spot(shadow,x,y,a,w+.55,h+.55)
    spot(blood,x,y-.25,a,w,h)
    if(r>1.5)spot(light,x-.25,y-h*.52,a,w*.5,h*.22)
    const tail=9+r+(d-9-r)*.31
    spot(shadow,dx*tail,dy*tail+u*u,a,r*(1.58-u),r*(1-u))
    spot(blood,dx*tail,dy*tail+u*u,a,r*(1.42-u),r*.63*(1-u))
    // Fine mist follows a wider arc, as in the world-space blood effect.
    for(const side of [-1,1]){
      const offset=side*(.95+travel*r*2.35)
      const dist=d+(side===1?5:-3)*(.5+.5*travel)
      const size=.38+r*.2
      spot(shadow,dx*dist-dy*offset,dy*dist+dx*offset+4*u*u,a,size*(2-u),size)
    }
  }
  return {shadow,blood,light}
}

export function hitMarker(c,t,confirmed,x,y){
  const age=t-confirmed
  if(confirmed==null||confirmed<0||!(age>=0&&age<hitTicks))return
  const reduced=globalThis.LANcadeMotion?.matches
  // Cache the nine poses. Repeated snapshots and redraws never restart the spray.
  const frame=reduced?Math.floor(hitTicks/3):Math.floor(age)
  const {shadow,blood,light}=frames[frame]??=sprayFrame(frame)
  c.save()
  c.translate(x,y)
  if(!reduced)c.globalAlpha*=Math.min(1,(hitTicks-age)/6)
  c.fillStyle='#6a0411ec';c.fill(shadow)
  c.fillStyle='#e61722';c.fill(blood)
  c.fillStyle='#ef7470a0';c.fill(light)
  c.restore()
}
