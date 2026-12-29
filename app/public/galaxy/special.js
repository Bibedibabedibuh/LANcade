import {rect,glow,sprite} from './art.js'
import {pilotColor} from './rules.js'
const round=Math.round
const cold='#98f9ff',hot='#ffbe54',white='#ffffff'
export const lockColor='#70ffb2'

// Local input feedback only. The server's existing launch effect remains
// the sole source of successful shots and their sound.
export function specialFeedback(){
  let serial=0,held=false,pending,blocked
  const reset=()=>{held=false;pending=blocked=null}
  return {
    reset,
    input(down,now){
      if(held===down)return
      held=down
      if(!down)return
      pending={id:++serial,at:now}
      return serial
    },
    update(state,now){
      const w=state.world
      if(!w||state.time<0||state.freeze!=null||w.startIn||state.rows.find(p=>p.slot===w.slot)?.dead){
        pending=blocked=null
        return
      }
      const left=reason=>reason==='jam'?(w.effect===1?w.afflicted:0):w.special
      if(blocked&&(!left(blocked.reason)||now-blocked.at>=900))blocked=null
      if(blocked)blocked.left=left(blocked.reason)
      const result=pending&&state.specialResults?.find(r=>r.id===pending.id)
      if(!result)return
      pending=null
      if(result.launch||!left(result.reason)){blocked=null;return}
      const repeat=blocked?.reason===result.reason&&now-blocked.at<400
      blocked={at:now,reason:result.reason,left:left(result.reason)}
      return !repeat
    },
    current(now){
      if(blocked&&now-blocked.at<900)return {...blocked,alpha:Math.min(1,(900+blocked.at-now)/150)}
      if(pending&&now-pending.at<150)return {pending:true}
    }
  }
}

// Keep the lock clear of the target silhouette, even on large installations.
export function seekerLock(c,x,y,w,h,time){
  const pad=4+round(1.5*Math.cos(time*14))
  for(const d of [-1,1])for(const e of [-1,1]){
    const u=x+d*(w+pad),v=y+e*(h+pad)
    const l=d>0?u-5:u,t=e>0?v-5:v
    rect(c,l-1,v-1,8,3,'#071b21c0')
    rect(c,u-1,t-1,3,8,'#071b21c0')
    rect(c,l,v,6,1,lockColor)
    rect(c,u,t,1,6,lockColor)
    rect(c,u,v,1,1,white)
  }
}
export function seekerRound(c,x,y,heading,time){
  const dx=Math.cos(heading/100),dy=Math.sin(heading/100)
  glow(c,x-dx*7,y-dy*7,9,'#52dfffa0')
  // Rasterize the fins, hull and plume along the full flight direction.
  for(let i=-12-round(2*Math.sin(time*47));i<=5;i++){
    const span=i< -8||i===5?0:i===-4||i===-3?3:1
    for(let j=-span;j<=span;j++){
      const col=i< -5?(j?'#22bce8':'#dfffff'):i>2?lockColor:
        Math.abs(j)>1?'#459f9b':j<0?'#677992':j?'#aabed2':white
      rect(c,x+dx*i-dy*j,y+dy*i+dx*j,1,1,col)
    }
  }
}

// Draw the launch before the pilot and incoming bullets. Only the real
// projectiles get travelling cores, all other light stays at the muzzle.
export function launch(c,f,p,stage){
  const {ship,x,y,endY}=f
  const t=f.t/.55,fade=(1-t)**2
  c.save()
  c.globalAlpha=fade
  if(ship===1){
    const length=y-endY
    // Afterimages stop at the actual jump limit near the screen edge.
    for(let i=0;i<4&&length>12;i++){
      c.globalAlpha=(.18+i*.105)*fade
      sprite(c,'ghost',x,y-length*(i+t)/4,ship,1,0,pilotColor(p),stage)
    }
    c.globalAlpha=fade
    for(let i=-5;i<=5;i++){
      const u=x+i*3,v=endY+length*(.55+.45*Math.sin(i*28))*(1-t)
      rect(c,u,endY,1,v-endY,i%2?'#8f88ff':'#8de6ff')
    }
    glow(c,x,endY,42,'#94d9ff')
    for(const d of [-1,1]){
      const u=x+d*(15+24*t)
      rect(c,u-1,endY-5,3,11,cold)
      rect(c,u-4,endY,9,1,white)
    }
  }else{
    const titan=ship===2
    const radius=(titan?64:43)*Math.sqrt(t)
    glow(c,x,y-6,titan?40:32,titan?'#9ddaff':'#ffb445')
    for(let i=-14;i<=14;i++){
      const a=i*.098,r=radius*(1+.12*Math.cos(i*3))
      const u=x+Math.sin(a)*r,v=y-Math.cos(a)*r*.72
      rect(c,u-2,v,5,2,titan?'#9caaff':'#ff923f')
      rect(c,u,v-1,2,2,white)
    }
    for(const d of [-1,1]){
      const u=x+d*(titan?17:8)
      rect(c,u-10,y-9,21,2,titan?cold:hot)
      rect(c,u-1,y-17,3,19,white)
    }
  }
  c.restore()
}

export function specialRound(c,kind,x,y,heading,time,count=1){
  const slope=heading/100
  if(kind===1){
    // Triple pulse lance. A bright tip marks the head of each piercing ray.
    glow(c,x,y,15,'#96edff')
    rect(c,x-4,y,9,37,'#907dff58')
    rect(c,x-2,y-3,5,31,'#70d6ff')
    rect(c,x-1,y-3,3,22,white)
    rect(c,x-5,y,11,2,cold)
    rect(c,x,y-5,1,11,white)
    return
  }
  const missile=kind===3
  const len=missile?18:26
  // Homing missiles can converge on exactly the same target immediately.
  // Keep the contact point exact but fan out the individual exhausts.
  if(missile&&count>1){
    for(let i=0;i<count;i++){
      const spread=(i-(count-1)/2)*.22
      for(let j=6;j<28;j++){
        const u=x-slope*j+spread*(j-5)
        const w=j<14?2:1
        rect(c,u-w,y+j,2*w+1,1,j<12?'#fff5b4':j<19?'#ffa23fbd':'#ff854052')
      }
    }
    glow(c,x,y,17,'#90ccff')
  }
  glow(c,x,y,missile?10:14,missile?'#ffc062b0':'#82c7ffcd')
  // Project each pixel along the flight vector, avoiding canvas rotation
  // and bilinear filtering on small diagonals.
  const scale=1/Math.hypot(1,slope)
  for(let i=len;i>=-5;i--){
    const u=x-round(i*slope*scale),v=y+round(i*scale)
    if(missile){
      const w=i===4||i===3?3:i< -3?1:2
      const col=i>12?'#ffa14255':i>6?'#ff8e27':i>2?'#58677f':i>=-2?'#b3c0d0':'#ff532d'
      rect(c,u-w,v,w*2+1,2,col)
      if(i>=-2&&i<12+2*Math.sin(time*47))rect(c,u,v,1,2,i>5?'#ffef9a':white)
    }else{
      const w=i>15?1:i>6?2:i< -2?2:4
      rect(c,u-w,v,w*2+1,2,i>15?'#b59aff50':i>6?'#957affb8':'#779eff')
      if(i<11)rect(c,u-1,v,3,2,i<5?white:cold)
    }
  }
}
