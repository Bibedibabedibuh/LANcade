import {HZ,END,TOP,fly,eject,ventAt,clamp,level,hallTicks} from './rules.js'

// Ease the display clock towards each 25 Hz snapshot. Keep the agreed six-tick
// prediction limit during packet loss. Only the local drawing copy advances.
export function displayTick(tick,received,time,previous,painted){
  const limit=Math.min(END,tick+6)
  const target=Math.min(limit,tick+Math.max(0,time-received)*HZ/1000+.5)
  if(previous==null||time-painted>150||previous<tick-3)return target
  const projected=previous+Math.max(0,time-painted)*HZ/1000
  return clamp(projected+clamp((target-projected)*.15,-.14,.14),Math.max(tick,previous),limit)
}

function project(p,t,hazards){
  if(p.dnf||t<=0)return
  if(p.ride&&p.until<=t)eject(p,t)
  fly(p,t,ventAt(p,hazards))
}
export function preview(src,tick,frame,down=src.down,hazards=[]){
  const p={...src,down}
  const whole=Math.floor(frame)
  for(let n=tick+1;n<=whole;n++)project(p,n,hazards)
  if(frame>whole){
    const future={...p}
    project(future,whole+1,hazards)
    for(const k of ['x','y','vy'])p[k]+=(future[k]-p[k])*(frame-whole)
  }
  return p
}

const unit=x=>clamp(x,0,1)
export function ease(x){
  const t=unit(x)
  return t*t*(3-2*t)
}

// Centre the wipe on the shared race clock, including for late spectators.
export function hallTransition(tick){
  const half=.9*HZ
  const from=level(tick-half),to=level(tick+half)
  const progress=from===to?0:ease(.5+(tick-to*hallTicks)/(2*half))
  return {from,to,progress}
}

export function blend(a,b,t){
  if(!t||a===b)return a
  const channel=i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t)
  return '#'+[1,3,5].map(i=>channel(i).toString(16).padStart(2,'0')).join('')
}

// Per-runner visual history. Events are anchored in metres, so the camera
// can move past exhaust, debris and the point of contact after a landing.
export class Motion {
  constructor(){
    this.states=new Map()
  }
  sample(p,time){
    let m=this.states.get(p.id)
    if(!m||time<m.time||time-m.time>12){
      m={time,prev:p,events:[],contact:-300,launch:-300,turn:-300,
        power:0,wing:-300,enter:-300,tilt:0,depth:0,flip:+p.invert}
      this.states.set(p.id,m)
    }
    const dt=time-m.time,old=m.prev
    const event=(kind,y=p.y,strength=1)=>m.events.push({kind,x:p.x,y,at:time,strength})
    while(m.events.length&&m.events[0].at<time-36)m.events.shift()
    if(time>=0){
      if(p.y===0&&old.y>0){
        m.contact=time
        m.depth=unit(-old.vy/16)
        if(m.depth>.12)event('dust',0,m.depth)
      }
      if(p.y>0&&!old.y){
        m.launch=time
        event('dust',0,p.ride ? 1 : .55)
      }
      if(p.y===TOP&&old.y<TOP&&(p.ride===4||!p.ride))event('arc',TOP)
      if(p.ride===3&&p.vy-old.vy>2)m.wing=time
      if(p.ride!==old.ride){
        m.turn=-100
        if(p.ride){m.enter=time;event('pickup')}
      }
      if(p.invert!==old.invert&&p.ride===4){
        m.turn=time
        m.flipFrom=m.flip
        event('arc')
      }
      if(p.coins>old.coins)event('coin')
      if(p.drafts>old.drafts)event('draft')
      if(p.hit>old.hit)event('impact')
      else if(p.broken>old.broken)event('wreck')
      else if(p.boom>old.boom&&p.shieldPop?.at!==p.boom)event('arc')
      if(p.boom>old.boom)m.loss=p.broken>old.broken?'SCHROTT!':old.ride?'AUSSTIEG':'SCHILD WEG!'
      if(p.shield&&!old.shield||p.magnet>old.magnet)event('pickup')
    }
    m.flip=time-m.turn<12 ? m.flipFrom+(+p.invert-m.flipFrom)*ease((time-m.turn)/12) : +p.invert
    const power=p.down&&!p.ride&&p.y>0?1:0
    // At 60 Hz the exhaust falls below its draw threshold after ~85 ms.
    m.power+=(power-m.power)*(1-Math.exp(-dt/(power?1.6:1.8)))
    const pitch=[.014,.011,.003,.017,0,0,.014,.012][p.ride]
    m.tilt+=(clamp(-p.vy*pitch,-.32,.32)-m.tilt)*(1-Math.exp(-dt/4))
    m.prev=p
    m.time=time
    return m
  }
}
