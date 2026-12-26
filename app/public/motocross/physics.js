// Fixed 60 Hz simulation. Positions in metres, time in seconds, angles in
// radians. Positive y is up. A positive rotation lifts the front wheel.
export const HZ=60, WHEELBASE=1.5, RADIUS=.36
const dt=1/HZ, turn=2*Math.PI, gravity=20, maxSpin=8.5
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const smooth=t=>t*t*(3-2*t)
export const sector=90
export const modes={classic:'Classic Race',freestyle:'Freestyle',elimination:'Elimination',sudden:'Sudden Death'}
export const designs={alpine:'Alpenpass',canyon:'Red Rock Canyon',forest:'Schwarzwald',city:'Neon City',desert:'Wüste'}
export const recovery=.82
// Run-up, ramp length, rise, next pass height, approach rollers, hazard.
const course=[
  [24,12,4,0,0,'log'],
  [15,14,6,-5,1,'rock'],
  [22,13,5,1,2],
  [16,16,8,-3,1,'log'],
  [25,10,3,-7,2,'rock'],
  [19,12,5,-3,0,'log'],
  [13,15,8,2,1,'rock'],
  [24,13,5,6,2],
  [16,13,6,1,1,'rock'],
  [22,12,4,-5,2,'log'],
  [13,16,8,-9,0,'rock'],
  [19,15,6,-4,1,'log'],
  [20,11,4,0,2,'rock'],
  [12,16,11,-4,1,'log'],
]
export const LENGTH=course.length*sector
export const checkpoints=course.map((_,i)=>i*sector)
export const ramps=course.map(([run,len],i)=>({x:i*sector+run,end:i*sector+run+len}))
export const obstacles=course.flatMap(([,,,,,type],i)=>type?[{
  type,x:ramps[i].end+9+(i%4)*2,width:type==='rock'?2:1.55,height:type==='rock'?1.5:1.12,
}]:[])
export const section=x=>clamp(Math.floor(x/sector),0,course.length-1)
export function ground(x){
  if(x<=0)return 0
  if(x>=LENGTH)return course.at(-1)[3]
  const i=section(x), [run,len,height,next,bumps]=course[i]
  const base=i?course[i-1][3]:0
  const d=x-i*sector
  if(d<run){
    if(i===7)return base-3.6*Math.sin(Math.PI*d/run)**2
    return base+.42*(1-Math.cos(turn*bumps*d/run))
  }
  if(d<run+len)return base+height*((d-run)/len)**1.75
  const gap=d-run-len
  // Behind each lip the trail drops into a bowl and banks out to a flat
  // checkpoint. Both ends of the landing slope have zero grade.
  return base+height*(1-smooth(Math.min(1,gap/8)))+
    (next-base)*smooth(gap/(sector-run-len))
}
export const slope=x=>Math.atan((ground(x+.6)-ground(x-.6))/1.2)

// Shared by renderer and simulation. The moving parts run on race time.
export const bridges=[5,11].map(i=>({start:i*sector+47,end:i*sector+79}))
export const deepSnow=[2,5,8,11].map(i=>i*sector+79)
export const snowballs=[4,10].map(i=>i*sector+75)
export const iceFields=[3,9].map(i=>i*sector+66)
export const springs=[6,12].map(i=>ramps[i].end)
export const avalanche=t=>Math.min(900,630+Math.max(0,t-34)*18)
export function ballX(x,t){return x+7-14*((t%3)/3)}
export function gust(x,t){
  return [3,9,13].includes(section(x))?Math.sin(t*2.1)*3:0
}
export const multiplier=n=>[1,1,1.2,1.4,1.6,2][Math.min(5,n)]
export function trickValue(runs){
  const count=runs.reduce((sum,n)=>sum+Math.abs(n),0)
  return (count>=3?450+(count-3)*200:count===2?runs.length>1?300:250:count*100)
}

// Compute suspension support from both tyres, including when the bike is
// tilted. Centre-only tests let the front wheel clip through steep slopes.
function support(x,angle){
  const dx=Math.cos(angle)*WHEELBASE/2,dy=Math.sin(angle)*WHEELBASE/2
  return Math.max(ground(x+dx)-dy,ground(x-dx)+dy)+RADIUS
}
export function createRider(player){
  return {...player,x:0,y:RADIUS,vx:0,vy:0,angle:0,spin:0,grounded:true,
    elapsed:0,finish:null,crash:0,crashes:0,checkpoint:0,tricks:0,flips:0,
    event:0,feedback:'',combo:0,rotations:[],flight:0,lap:0,
    nitro:0,boost:0,turbo:0,draft:0,wheelie:0,wobble:0,slow:0,
    landedAt:0,snowTime:0,snowHit:-1,clearAt:0,near:false,closeCall:false,steered:false,
    landing:'',gain:0,streak:0,perfect:0,longest:0,airtime:0,best:0,
    takeoff:0,worst:1,comeback:0,bonus:0,out:null}
}
function charge(p,n){p.nitro=Math.min(100,p.nitro+n)}
export function draft(players){
  for(const p of players){
    const active=r=>!r.dnf&&r.out==null&&r.finish==null&&!r.crash&&r.vx>9
    const behind=active(p)&&players.some(r=>active(r)&&r.lap===p.lap&&
      r.x-p.x>.65&&r.x-p.x<4.8&&Math.abs(r.y-p.y)<1.25)
    p.draft=behind?p.draft+dt:0
    if(p.draft>=.45)charge(p,16*dt)
  }
}
function signal(p,feedback){
  p.event++
  p.feedback=feedback
}
function crash(p){
  p.rotations=[]
  p.combo=0
  p.crashes++
  p.crash=recovery
  p.wheelie=p.turbo=p.boost=p.slow=p.wobble=p.draft=p.streak=0
  p.snowTime=0
  p.clearAt=0
  p.vx=p.vy=p.spin=0
  signal(p,'crash')
}
function ride(p,gas,brake,lean){
  const i=section(p.x), lip=ramps[i].end
  p.snowTime=bridges.some(b=>p.x>=b.start&&p.x<=b.end)?p.snowTime+dt:0
  if(p.snowTime>=1.15&&p.snowTime-dt<1.15){
    p.slow=.75
    signal(p,'break')
  }
  const angle=slope(p.x),speed=Math.hypot(p.vx,p.vy)
  const ice=iceFields.some(x=>p.x>=x&&p.x<x+16)
  const deep=deepSnow.some(x=>p.x>x&&p.x<x+7)
  const force=(brake?(ice?-7:-18):gas?(p.boost?24:13):-2.7)-7*Math.sin(angle)
  const cap=p.slow?15:p.boost?29:deep?18:p.turbo?23*1.15:23
  const v=clamp(speed+force*dt,0,cap)
  p.wheelie=lean>0&&gas&&!brake&&v>9&&!p.wobble?p.wheelie+1:0
  if(p.wheelie&&p.wheelie%HZ===0){p.tricks+=25;charge(p,8);signal(p,'wheelie')}
  const oldX=p.x
  p.x+=v*Math.cos(angle)*dt
  p.angle=slope(p.x)+lean*.13+Math.min(1,p.wheelie/22)*.45+Math.sin(32*p.elapsed)*p.wobble*.32
  if(oldX<lip&&p.x>=lip&&v>3){
    const [,length,height]=course[i]
    const takeoff=Math.atan(1.75*height/length)
    p.angle=takeoff+lean*.13
    p.vx=v*Math.cos(takeoff)
    p.vy=v*Math.sin(takeoff)+(springs.includes(lip)?3:0)
    p.y=support(lip,p.angle)+(p.x-lip)*Math.tan(takeoff)
    p.takeoff=p.x
    p.near=p.steered=p.closeCall=false
    p.wheelie=0
    p.landing=''
    p.grounded=false
    p.rotations=[]
    p.combo=0
    // Predict the landing window from the actual launch speed and trail.
    // Bots use this estimate to decide whether to attempt a double.
    let t=.2
    while(t<3.5){
      const x=p.x+p.vx*t
      const floor=ground(x)
      if(p.y+p.vy*t-gravity*t*t/2<=floor+RADIUS)break
      t+=.025
    }
    p.flight=t
    return
  }
  p.vx=v*Math.cos(angle)
  p.vy=v*Math.sin(angle)
  p.y=support(p.x,p.angle)
}
// Signed runs keep the order of the flips. Only reaching the next full
// turn counts, so rocking back and forth across one mark adds nothing.
function recordTurns(p,angle){
  const runs=p.rotations
  const completed=runs.reduce((sum,n)=>sum+n,0)
  const extra=Math.trunc(angle/turn-completed)
  if(!extra)return
  if(runs.at(-1)*extra>0)runs[runs.length-1]+=extra
  else runs.push(extra)
}
function fly(p,lean){
  p.airtime+=dt
  if(lean)p.steered=true
  p.spin+=(lean*maxSpin-p.spin)*.24
  p.angle+=p.spin*dt
  recordTurns(p,p.angle)
  const level=Math.round(p.angle/turn)*turn
  const tilt=p.angle-level
  // Releasing near level gently squares the wheels. A half-turn or a
  // full-speed rotation at touchdown still throws the rider.
  if(!lean&&p.vy<0&&Math.abs(tilt)<1.05)p.angle-=tilt*.055
  p.vx=clamp(p.vx+(gust(p.x,p.elapsed)+(p.boost?2.5:0))*dt,0,p.takeoff>=ramps.at(-1).end?18:32)
  p.x+=p.vx*dt
  p.y+=p.vy*dt-gravity*dt*dt/2
  p.vy-=gravity*dt
  if(p.vy>0)return
  if(p.y>support(p.x,p.angle))return
  const angle=slope(p.x),error=Math.abs(p.angle-level-angle),spin=Math.abs(p.spin)
  if(error>.9||spin>7||hitObstacle(p))return crash(p)
  p.longest=Math.max(p.longest,p.x-p.takeoff)
  p.landedAt=p.elapsed
  p.grounded=true
  p.angle=angle
  p.y=support(p.x,angle)
  p.spin=p.flight=0
  p.vy=0
  // Only a valid touchdown may square up the last turn.
  recordTurns(p,level)
  const flips=p.rotations.reduce((sum,n)=>sum+Math.abs(n),0)
  p.landing=p.steered&&error<.135&&spin<1.6?'perfect':
    error<.4&&spin<3?'good':error<.67&&spin<5?'rough':'wobble'
  if(p.landing==='perfect'){
    p.turbo=1.5
    p.perfect++
    charge(p,18)
  }else if(p.landing==='rough')p.vx*=.8
  else if(p.landing==='wobble'){p.vx*=.6;p.wobble=.85}
  p.streak=flips?p.streak+1:0
  p.closeCall=!!flips&&(error>.76||spin>6)
  p.gain=flips?Math.round((trickValue(p.rotations)+(p.landing==='perfect'?50:p.closeCall?75:0))*multiplier(p.streak)):0
  p.tricks+=p.gain
  p.best=Math.max(p.best,p.gain)
  charge(p,flips*22)
  if(flips){
    p.combo=Math.sign(p.rotations[0])*flips
    p.flips+=flips
    signal(p,'trick')
  }else signal(p,'land')
}
function hitObstacle(p){
  const dx=Math.cos(p.angle)*WHEELBASE/2,dy=Math.sin(p.angle)*WHEELBASE/2
  return obstacles.some(o=>{
    if(Math.abs(p.x-o.x)>o.width/2+WHEELBASE/2+RADIUS)return false
    const top=ground(o.x)+o.height
    for(const end of [1,-1]){
      if(Math.abs(p.x+end*dx-o.x)>=o.width/2+RADIUS)continue
      const gap=p.y+end*dy-RADIUS-top
      if(gap<0)return true
      if(gap<.65&&!p.grounded)p.clearAt=o.x+o.width/2+WHEELBASE/2+RADIUS
    }
    return false
  })
}
export function step(p,input={},mode='classic'){
  if(p.finish!=null||p.out!=null||p.dnf)return
  p.elapsed+=dt
  if(p.crash>0){
    p.crash=Math.max(0,p.crash-dt)
    if(p.crash<1e-8){
      p.x=p.checkpoint
      p.y=ground(p.x)+RADIUS
      p.crash=p.angle=p.spin=p.flight=0
      p.grounded=true
      p.vx=9
      p.turbo=1.5
      signal(p,'respawn')
    }
    return
  }
  for(const k of ['boost','turbo','slow','wobble'])p[k]=Math.max(0,p[k]-dt)
  if(input.nitro&&!p.boost&&p.nitro>=30&&!input.brake){
    p.nitro-=30
    p.boost=1.35
  }
  if(p.grounded){
    for(const x of snowballs){
      if(p.snowHit!==x&&Math.abs(p.x-ballX(x,p.elapsed))<1.4){
        p.snowHit=x
        if(!p.boost&&p.wheelie<15){p.slow=.65;signal(p,'snow')}
      }
    }
    const front=avalanche(p.elapsed)
    if(front>630&&front<900&&p.x<front&&p.x>front-5&&!p.boost)p.slow=.3
  }
  const lean=Number(!!input.back)-Number(!!input.forward),from=p.x,event=p.event
  if(p.grounded)ride(p,input.gas,input.brake,lean)
  else fly(p,lean)
  if(p.crash)return
  if(hitObstacle(p))return crash(p)
  if(p.clearAt&&p.x>p.clearAt){
    charge(p,12)
    p.clearAt=0
    p.near=true
  }
  if(p.x>=LENGTH){
    if(mode==='freestyle'){
      p.lap++
      p.x=p.checkpoint=0
      p.y=RADIUS
      p.grounded=true
      p.angle=p.spin=p.vy=p.flight=p.snowTime=0
      p.snowHit=-1
      signal(p,'lap')
      return
    }
    p.finish=p.elapsed-dt*(p.x-LENGTH)/(p.x-from)
    p.x=LENGTH
    p.vx=p.vy=0
    signal(p,'finish')
  }else if(p.x>=p.checkpoint+sector){
    p.checkpoint+=sector
    if(p.event===event)signal(p,'checkpoint')
  }
}

export function botInput(p,level=1){
  const style=Number(String(p.id).split('-').at(-1))||0
  const index=section(p.x)+style
  const pace=[18.6,20.8,23][level]-.095*((7*style+section(p.x))%11)
  const input={gas:Math.hypot(p.vx,p.vy)<pace||p.boost>0,brake:false,back:false,forward:false,
    nitro:level>0&&p.grounded&&p.nitro>=30&&p.x%sector>5&&p.x%sector<18}
  if(level===0||p.grounded||p.crash||p.finish!=null)return input
  if(level===1?index%2:index%4===0)return input
  const count=level===2&&p.flight*maxSpin>turn*3+2?3:level===2&&index%3&&p.flight*maxSpin>turn*2+1.6?2:1
  const target=(index%3?1:-1)*turn*count
  // Use the ordinary lean controls and release before the target angle to
  // let the remaining angular momentum carry the bike into the landing.
  const delta=target-p.angle-p.spin*.058
  input.back=delta>.2
  input.forward=delta<-.2
  return input
}
export const score=p=>p.tricks+(p.bonus||0)
export function compare(a,b,mode='classic'){
  if(!!a.dnf!==!!b.dnf)return a.dnf?1:-1
  if(mode==='freestyle')return score(b)-score(a)
  if(a.out!=null||b.out!=null){
    if(a.out==null||b.out==null)return a.out==null?-1:1
    return b.out-a.out||b.x-a.x
  }
  if(a.finish!=null&&b.finish!=null)return a.finish-b.finish
  if(a.finish!=null)return -1
  if(b.finish!=null)return 1
  return b.x-a.x
}
