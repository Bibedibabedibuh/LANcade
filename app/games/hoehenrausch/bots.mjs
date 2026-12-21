import {at,absent,launchSpeed,JUMP,flight,delta,SPEED,HZ,stable} from '../../public/hoehenrausch/rules.js'

const skills=[
  {min:15,spread:7,error:1.04,risk:.06,miss:.155},
  {min:9,spread:5,error:.56,risk:.28,miss:.055},
  {min:5,spread:5,error:.16,risk:.88,miss:.012}
]
// Search from the actual airborne position, then from each candidate bounce.
// Only a currently visible charge may be relied upon.
function choose(g,p,x,y,vy,t,depth,risk){
  let pick=null,score=-Infinity
  const top=y+Math.max(0,vy)**2/40
  for(const a of g.pads){
    if(a.y<y-4.1)continue
    if(a.y>top+.00001)break
    const dt=flight(vy,a.y-y)
    if(!(dt>.015))continue
    const when=t+Math.ceil(dt*HZ),target=at(a,when)
    if(absent(a,when))continue
    const distance=Math.abs(delta(target,x))
    if(distance>SPEED*Math.max(0,dt-.08)+a.w/2-.16)continue
    const speed=launchSpeed(a,when,p.id,0)
    let value=(a.y-y)*2.3-dt-distance*.10+a.w*.11+(speed-JUMP)*.475
    if(!stable(a))value-=(1-risk)*2.4
    if(depth>1&&a.y>y){
      const next=choose(g,p,target,a.y,speed,when,depth-1,risk)
      value+=.64*(next?.score??-2)
    }
    if(value>score){score=value;pick={a,score,target,when}}
  }
  return pick
}
export function steer(g,p,brain){
  const level=p.bot,s=skills[level],rnd=brain.rnd
  if(brain.jump!==p.jumps){
    brain.jump=p.jumps
    brain.next=p.launch+s.min+Math.floor(rnd()*s.spread)
    brain.bias=(rnd()*2-1)*s.error
    // Occasional misjudgements leave time for a normal recovery attempt.
    if(rnd()<s.miss)brain.bias+=Math.sign(brain.bias)*1.55
    brain.aim=null
    p.dir=0
  }
  if(g.tick<brain.next)return
  const last=brain.aim
  if(!last||last.when<g.tick||absent(last.a,last.when)||last.a.y>p.y+.01&&p.vy<0){
    // A missed jump must not carry the same aiming error into every
    // recovery attempt below it.
    if(last)brain.bias=0
    brain.aim=choose(g,p,p.x,p.y,p.vy,g.tick,p.bot+1,s.risk)
  }
  const aim=brain.aim
  if(!aim){p.dir=0;return}
  const dx=delta(aim.target+brain.bias,p.x)
  const brake=p.vx*Math.abs(p.vx)/88
  p.dir=Math.abs(dx-brake)<.12?0:Math.sign(dx-brake)
}
