import {GAS} from '../../public/kart95/track-core.js'
import {racing,promote} from './items.mjs'
import {lanAwards} from './lan-rules.mjs'

export function lineup(players,s){
  if(s.mode!=='race'||!(s.format>=2))return players
  let i=0
  return players.map(p=>p.online===false?p:{...p,team:1+i++%s.format})
}

// The second red light enters the guide strip on field -92.
// AI uses the same throttle windows and motor path as a human.
export function gridThrottle(r,inputs){
  if(!r.settings.startTurbo||r.settings.mode==='trial')return
  const tick=r.tick+1
  for(const p of r.players){
    const delay=((p.n*19+r.settings.track*7)%29)-14
    const down=p.bot==null?inputs.get(p.id)?.keys&GAS:tick>=-92+Math.round(delay*[2,1.15,.66][p.bot])
    if(!down||!p.online)delete p.gasAt
    else p.gasAt??=tick
    if(tick!==0)continue
    const error=Math.abs((p.gasAt??0)+92)
    p.startLevel=error<=5?3:error<=12?2:error<=21?1:0
    p.startReady=!!p.startLevel
    p.overrev=p.gasAt< -113
    if(p.overrev)p.revs=0x3000
  }
}

const steady=p=>racing(p)&&p.v>=10&&!p.spin&&!p.wrong&&!p.rocket&&!p.impact&&!p.crush&&!p.reverseSpeed&&!p.air
export function draft(r,p){
  if(!steady(p)||p.boost||p.turbo||p.draftBoost||p.draftUntil>r.tick){
    if(p.wake)p.wake=0
    return
  }
  let leader,nearest=32
  for(const q of r.players){
    if(q===p||!steady(q)||q.s<=p.s||q.s-p.s>38||Math.cos(q.dir-p.dir)<.90)continue
    const x=q.x-p.x,y=q.y-p.y,c=Math.cos(q.dir),s=Math.sin(q.dir)
    const gap=x*c+y*s
    if(gap<3||gap>=nearest||Math.abs(x*s-y*c)>2.6+gap*.04)continue
    let clear=true
    for(let d=1;d<gap;d+=1.5){
      const tile=r.road.surface(p.x+x*d/gap,p.y+y*d/gap)
      if(tile>=128||tile>=32&&tile<64){clear=false;break}
    }
    if(clear){leader=q;nearest=gap}
  }
  if(!leader){if(p.wake)p.wake=Math.max(0,p.wake-4);return}
  p.wake=leader.n===p.tow?(p.wake||0)+1:1
  p.tow=leader.n
  if(p.wake>=60){
    p.wake=0;p.draftBoost=54;p.draftUntil=r.tick+144;p.draftAt=r.tick
  }
}

export function knockout(r){
  const field=r.players.filter(p=>!p.eliminated&&!p.dnf).sort((a,b)=>a.rank-b.rank)
  if(field.length>1&&r.tick>=r.cutAt){
    const last=field.pop()
    last.eliminated=r.tick
    r.cutAt+=900
    r.objects=r.objects.filter(o=>o.owner!==last.n)
  }
  if(field.length<=1){
    if(field.length)field[0].survived=r.tick
    r.done=true
  }
}

// Store counters on the host. Event timestamps already travel in the LAN frame.
export function raceEvents(r){
  const s=r.settings
  const roadRace=!r.road.arena&&s.mode!=='trial'
  const front=Math.max(...r.players.filter(q=>!q.dnf&&!q.eliminated).map(q=>q.s))
  for(const p of r.players){
    if(p.reserve){
      if(p.reserveRoll)p.reserveRoll--
      promote(r,p)
    }
    if(!roadRace||p.dnf||p.eliminated||p.finish!=null&&p.finishTick!==r.tick)continue
    if(s.slipstream)draft(r,p)
    if(p.lastRank!=null&&p.rank!==p.lastRank){
      p.swapAt=r.tick
      p.gained=p.lastRank-p.rank
      if(p.gained>0&&r.tick>90&&r.tick-(p.passAt??-90)>24){
        p.passAt=r.tick
        p.passes=(p.passes||0)+p.gained
      }
    }
    p.lastRank=p.rank
    if(!r.cutAt&&p.lap===s.laps-1&&p.finalAt==null)p.finalAt=r.tick
    if(!s.bonusAwards)continue
    if(p.coinPickup===r.tick)p.collected=(p.collected||0)+1
    if(p.parryTick===r.tick)p.blocks=(p.blocks||0)+1
    if(p.itemHit===r.tick)p.lastHit=r.tick
    p.cleanRun=Math.max(p.cleanRun||0,r.tick-(p.lastHit||0))
    if(r.tick>=90){
      const gap=Math.max(0,front-p.s)
      p.maxGap=Math.max(p.maxGap||0,gap)
      p.recovered=Math.max(p.recovered||0,Math.floor(p.maxGap-gap))
    }
    if(r.tick===60)p.launchDistance=Math.round((p.s-p.gridS)*100)
    if(p.nearEdge&&!steady(p)){delete p.nearEdge;delete p.clearance}
    if(steady(p)&&!(r.tick%3)){
      const dx=Math.sin(p.dir),dy=-Math.cos(p.dir)
      const edge=k=>[32,40].includes(r.road.surface(p.x+k*dx,p.y+k*dy))
      if(edge(-1)||edge(1)){
        p.nearEdge=r.tick
        const clearance=[.25,.5,.75,1].find(d=>edge(-d)||edge(d))
        p.clearance=Math.min(p.clearance??1,clearance)
      }else if(p.nearEdge&&r.tick-p.nearEdge>=30){
        p.escape=Math.min(p.escape??1,p.clearance)
        delete p.nearEdge;delete p.clearance
      }
    }
  }
}

const categories=[
  ['drifts','Driftkönig','Drift-Turbos'],['accuracy','Scharfschütze','Trefferquote ab 3 Würfen','%'],
  ['blocks','Abwehrmeister','Angriffe abgewehrt'],['recovered','Aufholjäger','Streckeneinheiten aufgeholt'],
  ['collected','Münzmagnet','Münzen gesammelt'],['passes','Heißsporn','Plätze beim Überholen gewonnen'],
  ['launchDistance','Blitzstarter','Strecke in der ersten Sekunde','',100],
  ['photo','Eiskalt','Knappster Zielsieg',' s',1000],
  ['cleanRun','Unberührbar','Ohne gegnerischen Treffer',' s',60],['escape','Glückspilz','Knapp am Abgrund vorbei',' m'],
  ['hits','Volltreffer','Meiste Treffer'],['gain','Aufholjagd','Gewonnene Plätze']
]
export function awardRace(players){
  const field=players.filter(p=>!p.dnf).sort((a,b)=>a.rank-b.rank)
  const awards=[]
  for(const [i,p] of field.entries()){
    p.bonus=0;p.gain=Math.max(0,p.gridRank-p.rank)
    const next=field[i+1]
    if(next?.finish!=null&&p.finish!=null&&next.finish>p.finish&&next.finish-p.finish<=500)p.photo=next.finish-p.finish
    if(p.shots>=3)p.accuracy=Math.round(100*(p.directHits||0)/p.shots)
  }
  if(field.length>=2)for(const [key,name,goal,unit='',div=1] of categories){
    const sorted=field.filter(p=>p[key]>0).sort((a,b)=>(key==='photo'||key==='escape'?1:-1)*(a[key]-b[key]))
    const best=sorted[0]
    if(!best||best[key]===sorted[1]?.[key]||best.bonus>=2)continue
    best.bonus++
    awards.push({id:best.id,name,goal,points:1,result:String(+((best[key]/div).toFixed(3)))+unit})
    if(awards.length===6)break
  }
  return awards
}
export function raceScores(players){
  for(const p of players)p.points=p.dnf?0:(lanAwards[p.rank-1]||0)+(p.bonus||0)
  const teams=[...new Set(players.map(p=>p.team).filter(Boolean))].map(team=>{
    const members=players.filter(p=>p.team===team)
    return {team,points:members.reduce((sum,p)=>sum+p.points,0),best:Math.min(...members.map(p=>p.rank??99))}
  }).sort((a,b)=>b.points-a.points||a.best-b.best)
  for(const p of players)if(p.team)p.teamRank=teams.findIndex(t=>t.team===p.team)+1
  return teams
}
