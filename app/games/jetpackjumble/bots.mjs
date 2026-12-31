import {flight,missile} from '../../public/jetpackjumble/director.js'
import {trailAt,speed,available,phaseY,shape} from '../../public/jetpackjumble/rules.js'

// Only control edges, including landing and charging, go through the flight model.
export function steer(g,p,b){
  if(g.tick<b.at)return
  const skill=p.bot,sight=[23,34,44][skill],rng=b.rnd
  b.at=g.tick+[18,10,5][skill]+Math.floor(rng()*[8,6,5][skill])
  let goal=0,dx=Infinity
  const look=[6,8,7][skill]
  for(let i=p.next;g.items[i]?.x<=p.x+sight;i++){
    const a=g.items[i]
    if(!available(p,a,g.tick)||a.kind==='belt'&&p.catchup>=4)continue
    if(a.x<p.x+look||a.kind==='coin'&&rng()>[.38,.75,.98][skill])continue
    if(dx===Infinity||a.kind!=='coin'){
      goal=a.y;dx=a.x-p.x
      if(a.kind!=='coin')break
    }
  }
  if(p.cool<=g.tick&&rng()<[.1,.35,.7][skill]){
    for(const o of g.players){
      const y=trailAt(o,p.x)
      if(y!=null&&Math.abs(y-p.y)<4){goal=y;break}
    }
  }
  let risk
  for(let i=p.passed;g.hazards[i]?.x<=p.x+sight;i++){
    const a=g.hazards[i],gap=a.x-p.x
    if(gap< -6||a.kind==='vent'||a.x===p.burned||flight(a,g.mode)==='dud')continue
    if(a.x!==b.seen){
      b.seen=a.x
      b.mistake=rng()<[.34,.14,.035][skill]
    }
    if(gap<[16,21,26][skill]){
      risk=a
      if(a.kind==='gate')goal=b.mistake?6:skill===2||skill===1&&a.phase%2?11.5:a.high?21:2
      else if(a.formation==='split')goal=p.y<11?3:20
      else if(a.formation==='sweep'){
        const s=shape(a,g.tick+gap*60/speed(g.tick),p,g.mode)
        goal=Math.abs(s.y1-s.parts.at(-1).y1)>15?11.5:s.y1<11?17:6
      }
      else if(missile(a)&&p.aim?.x===a.x)goal=p.aim.y<11?18:4
      else if(a.kind==='switch'&&!a.formation)goal=b.mistake?a.y:11.5
      else if(b.mistake)goal=a.y
      else if(a.high)goal=Math.max(16,goal)
      else goal=Math.min(5,goal)
    }
    break
  }
  if(p.shot&&p.shot.at-g.tick<55&&skill>0&&Math.abs(goal-p.shot.y)<5)
    goal=p.shot.y>11?p.shot.y-6:p.shot.y+6
  goal+=(rng()-.5)*[13,6,1.3][skill]
  const launch=risk&&goal>9&&(risk.x-p.x)/speed(g.tick)<.98
  switch(p.ride){
    case 1:p.down=p.y===0?(launch||!risk&&goal>7):p.vy>0&&goal>10;break
    case 2:p.down=!launch&&(!!risk||goal<9||p.charge<28);break
    case 3:p.down=!p.down&&p.y+p.vy*.24<goal-.6;break
    case 4:p.down=!p.down&&p.invert!==(goal>p.y+p.vy*.23);break
    case 5:{
      const target=phaseY(p,g.tick)
      p.down=!p.down&&Math.abs(goal-target)+1<Math.abs(goal-p.y)&&Math.abs(goal-target)<[6,4,3][skill]
      break
    }
    case 6:p.down=launch?false:goal<10||p.y+p.vy*.36>goal;break
    case 7:p.down=p.y+p.vy*.21>goal;break
    default:p.down=p.y+p.vy*[.34,.26,.18][skill]<goal
  }
}
