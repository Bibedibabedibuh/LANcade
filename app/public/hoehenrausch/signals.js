import {contactTicks} from './feedback.js'

// Rim, body and hot edge of a reflected streak. All coordinates are in metres.
const amber=['#a63909','#ff891d','#ffe77c']
const aqua=['#006481','#00dacb','#9cfff1']
const ice=['#1855bf','#24beff','#c6fbff']
const ruby=['#8b1426','#ff4934','#ffb382']

export function pogoSignals(c,glow){
  // Two tapered ends and a narrow highlight along the inside of the curve.
  // The control point determines the direction of the sweep.
  function sweep(ink,x,y,cx,cy,ex,ey,width){
    const dx=ex-x,dy=ey-y,k=width/Math.hypot(dx,dy)
    const nx=-dy*k,ny=dx*k
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(cx-nx,cy-ny,ex,ey)
    c.quadraticCurveTo(cx+nx,cy+ny,x,y)
    const g=c.createLinearGradient(x,y,ex,ey)
    g.addColorStop(0,ink[1]+'33')
    g.addColorStop(.33,ink[1])
    g.addColorStop(.64,ink[2])
    g.addColorStop(1,ink[1]+'66')
    c.strokeStyle=ink[0]+'bd';c.lineWidth=.024;c.stroke()
    c.fillStyle=g;c.fill()
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(cx-nx*.56,cy-ny*.56,ex,ey)
    c.quadraticCurveTo(cx+nx*.03,cy+ny*.03,x,y)
    c.fillStyle='#fffef1e6';c.fill()
  }
  function glint(ink,x,y,w,h){
    glow(x,y,Math.max(w,h)*2,ink[1]+'cd')
    c.beginPath()
    c.moveTo(x-w,y)
    c.quadraticCurveTo(x,y,x,y-h)
    c.quadraticCurveTo(x,y,x+w,y)
    c.quadraticCurveTo(x,y,x,y+h)
    c.quadraticCurveTo(x,y,x-w,y)
    c.fillStyle='#fffff4';c.fill()
  }
  function spring(mark){
    c.save()
    if(mark==='press'){
      // Specular glint at the brass collar just above the leather tip.
      glow(0,-.12,.25,'#bdeeffb8')
      glint(ice,0,-.12,.31,.095)
    }else if(mark==='charge'){
      // An unfinished turn of the coil, wrapping around the bumper.
      glow(0,-.07,.42,'#ff991681')
      sweep(amber,-.26,.06,-.37,-.13,-.09,-.22,.065)
      sweep(amber,-.26,.06,.22,.11,.29,-.16,.101)
      glint(amber,.233,-.094,.083,.127)
    }else if(mark==='land'){
      // Sweep down to a small pool of reflected gold below the foot.
      for(const d of [-1,1])sweep(amber,d*.255,-.12,d*.22,.095,0,.24,.093)
      glow(0,.23,.35,'#ff8b21ad')
      sweep(amber,-.38,.22,0,.37,.38,.22,.073)
      glint(amber,0,.23,.19,.107)
    }else if(mark==='wait'){
      for(const d of [-1,1]){
        sweep(amber,d*.15,-.35,d*.37,-.13,d*.25,.05,.083)
        glint(amber,d*.264,0,.061,.092)
      }
    }else{
      glow(0,-.11,.36,'#ff492984')
      sweep(ruby,-.23,-.27,0,-.18,.23,.055,.105)
      sweep(ruby,-.23,.055,0,-.18,.23,-.27,.105)
    }
    c.restore()
  }
  function impact(p,t,reduced){
    const {hit,kind,dir}=p.impact,ink=hit?amber:aqua
    const f=reduced?0:(t-p.bump)/contactTicks
    const travel=1-(1-f)**2
    c.save()
    c.globalAlpha*=1-f*f
    if(kind==='head'){
      // Split the crown of the impact around the name marker. For the
      // jumper the same reaction opens at the base of the pogo instead.
      c.translate(0,hit?-1.57:.12)
      for(const d of [-1,1]){
        c.save();c.scale(d,1)
        const x=.56+.2*travel
        glow(x,.07,.41,ink[1]+'96')
        sweep(ink,hit?.24:.04,-.04,x,-.13,x+.24,.38,.115)
        sweep(ink,x-.11,.015,x+.07,-.09,x+.23,-.22,.072)
        glint(ink,x,.015,.12,.17)
        c.restore()
      }
    }else{
      // Keep the glancing blow in world space even if the rider faces back.
      const side=kind==='side'&&!hit?-dir:dir
      c.scale(side,1)
      c.translate(.68,kind==='lift'?(hit?-.34:-1.22):-.99)
      if(kind==='lift')c.rotate(hit?-.31:-.86)
      if(!hit)c.scale(.86,.86)
      c.translate(travel*.21,0)
      // A curved wave front and two shorter trails meet at the bright tip.
      glow(.1,0,.49,ink[1]+'a9')
      sweep(ink,-.16,-.36,.42,0,-.16,.36,.15)
      for(const d of [-1,1]){
        sweep(ink,-.30,d*.15,-.04,d*.17,.14,0,.075)
        if(!reduced){
          const x=.17+.17*travel
          sweep(ink,x,d*.09,x+.08,d*.13,x+.13,d*(.23+f*.08),.059)
        }
      }
      glint(ink,.14,0,.275,.15)
    }
    c.restore()
  }
  function ripple(x,y,f){
    const w=.17+.62*f,h=.05+.17*f
    c.save()
    c.globalAlpha*=(1-f)**2
    const g=c.createLinearGradient(x-w,y,x+w,y)
    g.addColorStop(0,ice[1]);g.addColorStop(.5,'#f1ffff');g.addColorStop(1,ice[1])
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2)
    c.lineWidth=.112;c.strokeStyle='#1b92ff65';c.stroke()
    c.lineWidth=.041;c.strokeStyle=g;c.stroke()
    glint(ice,x+w*.89,y+h*.45,.13,.087)
    c.restore()
  }
  return {spring,impact,ripple}
}
