import {courses,HZ,clamp,distance,onMat} from '../../public/rtminigolf/courses.js'
import {launch,fly,cup,deg} from '../../public/rtminigolf/flight.js'
import {remaining,targets} from './routes.mjs'

// A limited forward search. Only the current positions and speeds of other
// balls are available, no future input or access to another player's aim.
export function botPlan(m,p){
  const level=p.level,c=courses[m.hole],count=(c.parts?[16,32,64]:[8,24,64])[level]
  const lock=c.plan===47&&!p.lit
  const buttons=lock?c.parts.filter(o=>o.k==='e'):[]
  const fork={x:484,y:486.5}
  const [x,y]=c.cup,goals=targets(m.hole,p)
  const direct={x,y}
  if(!goals.length)goals.push(direct)
  const aims=[direct,...goals.slice(0,5)]
  if(lock)aims.unshift(fork,...buttons)
  if(c.ramps)aims.push(...c.ramps)
  if(c.ramp&&p.x<c.ramp.x)aims.splice(1,0,c.ramp)
  if(c.tunnel)aims.splice(1,0,c.tunnel)
  if(c.feature?.kind==='rail')aims.splice(1,0,c.feature)
  if(c.channels)aims.push(...c.channels)
  if(!m.hole)aims.push({x,y:2*(717-14)-y})
  const random=()=>m.random()*2-1
  let best=Infinity,choice
  const starts=c.channels&&!c.parts&&!p.shots?c.channels.map(ch=>({
    tee:{x:ch.x,y:c.tee[1]},target:ch
  })).filter(a=>onMat(c,a.tee)):[]
  for(let i=0;i<count;i++){
    const start=starts.length&&i<4?starts[i%starts.length]:null
    const from=start?.tee??p,target=start?.target??aims[i%aims.length],d=distance(from,target)
    const pass=Math.floor(i/aims.length)
    let angle=Math.atan2(target.y-from.y,target.x-from.x)/deg
    let power=Math.sqrt(480*d)/9
    if(i===0&&d>21)power=Math.sqrt(480*(d-12))/9
    if(pass===1)power+=2
    if(start)power=i<2?58:76
    if(target===c.ramp&&pass<2)power=c.feature?(pass?91:81):pass?100:94
    if(target===c.tunnel&&pass<2)power=pass?85:63
    if(pass>=2){
      angle+=random()*(pass>5?70:12)
      power*=1+random()*.43
    }
    if(i>=count-2){angle=180*random();power=45+random()*30}
    power=clamp(Math.round(power),3,100)
    angle=Math.round(angle*4)/4
    const ball={x:from.x,y:from.y,lit:p.lit,broken:p.broken}
    launch(ball,angle,power)
    let score=0,wet=false,holed=false
    for(let n=1;n<9*HZ&&ball.rolling;n++){
      const type=fly(ball,m.hole,(m.contacts?m:p).gate>m.tick+n,m.tick+n)
      if(type==='water'){wet=true;break}
      if(cup(ball,m.hole)==='cup'){holed=true;break}
      if(m.contacts&&!ball.z&&!ball.inside&&n%12===0&&n<=96&&level){
        for(const q of m.players){
          if(q===p||q.done||q.dnf||q.reset||q.z||q.inside||!q.shots)continue
          if(Math.hypot(q.x+q.vx*n/HZ-ball.x,q.y+q.vy*n/HZ-ball.y)<32)score+=35
        }
      }
    }
    if(wet)continue
    if(lock&&!ball.lit){
      score+=3000+Math.min(distance(fork,ball),...buttons.map(o=>distance(o,ball)))
      if(score<best){best=score;choice={angle,power}}
      continue
    }
    score+=holed?-10000:remaining(m.hole,ball)+ball.banks*(3-level)*9
    if(score<best){best=score;choice={angle,power,tee:start?.tee}}
    if(holed&&score===-10000)break
  }
  choice??={angle:Math.atan2(goals[0].y-p.y,goals[0].x-p.x)/deg,power:25}
  return {tee:choice.tee,angle:choice.angle+random()*[5,2,.6][level],
    power:clamp(Math.round(choice.power+random()*[10,5,2][level]),3,100)}
}
