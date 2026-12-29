import {courses,HZ,clamp,distance,R} from '../../public/rtminigolf/courses.js'
import {launch,fly,cup,deg} from '../../public/rtminigolf/flight.js'
import {ground,cycle} from '../../public/rtminigolf/blue-motion.js'
import {islandAt} from '../../public/rtminigolf/workshop.js'
import {remaining,targets} from './routes.mjs'

// Leave space to accelerate before a precision jump. A missed run-up
// sometimes requires a backwards putt even when the cup is in sight.
function approach(r,run){
  return {x:r.x-run*Math.cos(r.angle),y:r.y-run*Math.sin(r.angle)}
}
function bankTargets(c,p,cup){
  const mirrors=[]
  for(const w of c.walls){
    if(w.water||w.len<140*140)continue
    const len=Math.sqrt(w.len),nx=-w.dy/len,ny=w.dx/len
    const side=q=>(q.x-w.x)*nx+(q.y-w.y)*ny
    const a=side(p),b=side(cup)
    if(a*b<=0||Math.min(Math.abs(a),Math.abs(b))<=R)continue
    const offset=Math.sign(a)*R,f=(a-offset)/(a+b-2*offset)
    const x=cup.x-2*(b-offset)*nx,y=cup.y-2*(b-offset)*ny
    const t=((p.x+f*(x-p.x)-w.x)*w.dx+(p.y+f*(y-p.y)-w.y)*w.dy)/w.len
    if(t>0&&t<1)mirrors.push({x,y,bank:true})
  }
  return mirrors.sort((a,b)=>distance(a,p)-distance(b,p)).slice(0,3)
}

// A limited forward search. Only the current positions and speeds of other
// balls are available, no future input or access to another player's aim.
export function botPlan(m,p){
  const level=p.level,c=courses[m.hole],retry=Math.max(0,p.shots-c.par+1)
  const count=[18,34,60][level]+Math.min(3,retry)*10
  const lock=c.plan===47&&!p.lit
  const buttons=lock?c.parts.filter(o=>o.k==='e'):[]
  const fork={x:484,y:486.5}
  const [x,y]=c.cup,goals=targets(m.hole,p)
  const direct={x,y}
  if(!goals.length)goals.push(direct)
  const aims=[direct,...goals.filter(q=>distance(q,direct)>R).slice(0,5)]
  if(lock)aims.unshift(fork,...buttons)
  if(c.ramps)aims.push(...c.ramps)
  if(c.channels)aims.push(...c.channels)
  if(level||retry)aims.push(...bankTargets(c,p,direct))
  const island=c.shores?islandAt(c,p.x,p.y):-1
  const windowJump=c.plan===34&&p.x<c.parts.find(o=>o.k==='w').x+50
  const ramp=windowJump?c.ramps[0]:c.ramps?.[island]
  const setup=ramp&&approach(ramp,windowJump?63:125)
  const jumpShots=[]
  if(ramp){
    aims.unshift(setup)
    const target=windowJump?c.parts.find(o=>o.k==='w'):island===0?approach(c.ramps[1],120):direct
    const heading=Math.atan2(target.y-p.y,target.x-p.x)/deg
    for(const power of (windowJump?[86,89,83,91]:[78,72,82,66,88,60,94]))
      for(const delta of [0,-3,3])jumpShots.push({angle:heading+delta,power})
  }
  const drag=c.parts?ground(c,{...p}):240
  const pendulums=c.parts?.filter(o=>o.k==='p')??[]
  // The second pendulum can push a stopped ball back into the pocket
  // behind the round post. Include side exits on recovery putts there.
  const nearAxle=pendulums.some(o=>distance(o,p)<130)||
    (retry>0&&c.plan===40&&p.x>pendulums[1].x&&distance(pendulums[1],p)<pendulums[1].r*.8)
  const random=()=>m.random()*2-1
  // Aim for the centre of a docked ferry, allowing time for the ball
  // to decelerate. Re-evaluate the timing after a bump or a missed trip.
  if(c.plan===39&&p.x<c.parts[0].x){
    const boat=c.channels.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b).platform
    const d=distance(boat,p)
    if(d>12){
      const power=clamp(Math.round(Math.sqrt(480*d)/9),3,100)
      const stop=Math.ceil(power*9*HZ/240)
      const phase=cycle(boat,m.tick+stop)
      if((phase<.07||phase>.21)&&m.limit-m.tick>HZ*(boat.period+6)){
        return {wait:Math.max(1,Math.round(((1.14-phase)%1)*boat.period*HZ))}
      }
      const shot={angle:Math.atan2(boat.y-p.y,boat.x-p.x)/deg+random()*[2,1,.25][level],power}
      const trial={x:p.x,y:p.y}
      launch(trial,shot.angle,power)
      for(let n=1;n<=stop+2;n++){
        const type=fly(trial,m.hole,false,m.tick+n)
        if(type==='load')return shot
        if(type==='water')break
      }
    }
  }
  let best=Infinity,choice
  // Near a pendulum pivot, a short putt at the cup can pin the ball
  // repeatedly. Include firm sideways and reverse escapes in the search.
  const extra=nearAxle?24:0
  for(let i=-jumpShots.length;i<count+extra;i++){
    const target=i<0?direct:aims[i%aims.length],d=distance(p,target)
    const pass=Math.floor(i/aims.length)
    let angle=Math.atan2(target.y-p.y,target.x-p.x)/deg
    let power=Math.sqrt(2*(pass===0?drag:240)*d)/9
    if(i===0&&target===direct&&d>21)power=Math.sqrt(2*drag*(d-12))/9
    if(target.bank)power*=1.06
    if(i<0)({angle,power}=jumpShots[i+jumpShots.length])
    if(pass===1)power+=2
    if(pass>=2){
      angle+=random()*(pass>5?70:12)
      power*=1+random()*.43
    }
    if(i>=count-2-retry){angle=180*random();power=45+random()*30}
    if(i>=count){angle=(i-count)*15;power=i%2?70:94}
    // Sample execution errors before simulation on precision jumps and
    // recovery shots. Never add a second, untested error over the water.
    if(ramp||retry||nearAxle){
      angle+=random()*[3,1,.35][level]/(1+retry)
      power+=random()*[5,2,1][level]/(1+retry)
    }
    power=clamp(Math.round(power),3,100)
    angle=Math.round(angle*4)/4
    const ball={x:p.x,y:p.y,lit:p.lit,broken:p.broken,tilt:p.tilt}
    launch(ball,angle,power)
    let score=0,wet=false,holed=false
    for(let n=1;n<9*HZ&&ball.rolling;n++){
      const type=fly(ball,m.hole,(m.contacts?m:p).gate>m.tick+n,m.tick+n)
      if(type==='water'||type==='fall'){wet=true;break}
      if(cup(ball,m.hole)==='cup'){holed=true;break}
      if(m.contacts&&!ball.z&&!ball.inside&&n%12===0&&n<=96&&level){
        for(const q of m.players){
          if(q===p||q.done||q.dnf||q.reset||q.z||q.inside||!q.shots)continue
          if(Math.hypot(q.x+q.vx*n/HZ-ball.x,q.y+q.vy*n/HZ-ball.y)<32)score+=35
        }
      }
    }
    if(wet||ball.rolling&&!holed)continue
    for(const pivot of pendulums)score+=Math.max(0,160-distance(ball,pivot))*3
    if(ramp&&!holed){
      if(windowJump?ball.x<900:islandAt(c,ball.x,ball.y)<=island){
        score+=3000+distance(setup,ball)
        if(score<best){best=score;choice={angle,power}}
        continue
      }
      if(island===0&&islandAt(c,ball.x,ball.y)===1)score+=2*distance(approach(c.ramps[1],120),ball)
    }
    if(lock&&!ball.lit){
      score+=3000+Math.min(distance(fork,ball),...buttons.map(o=>distance(o,ball)))
      if(score<best){best=score;choice={angle,power}}
      continue
    }
    score+=holed?-10000:remaining(m.hole,ball)+ball.banks*(3-level)*9
    if(score<best){best=score;choice={angle,power}}
    if(holed&&score===-10000)break
  }
  // At the teeth, short attempts against the same closed face can spend
  // the entire stroke allowance. Re-plan once the next slider retracts.
  if(c.plan===45&&retry&&best>=remaining(m.hole,p)-2*R){
    const tooth=c.parts.find(o=>o.k==='m'&&o.x>p.x&&o.x-p.x<o.w/2+5*R)
    if(tooth&&m.limit-m.tick>(tooth.period+4)*HZ){
      const phase=cycle(tooth,m.tick)
      if(phase<.55||phase>.8)return {wait:Math.ceil(((1.62-phase)%1)*tooth.period*HZ)}
    }
  }
  choice??={angle:Math.atan2(goals[0].y-p.y,goals[0].x-p.x)/deg,power:25}
  if(ramp||retry||nearAxle||c.plan===39)return choice
  return {angle:choice.angle+random()*[5,2,.6][level],
    power:clamp(Math.round(choice.power+random()*[9,4,1][level]),3,100)}
}
