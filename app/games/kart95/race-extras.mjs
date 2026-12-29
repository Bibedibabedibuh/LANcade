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
export function nextCut(r){
  const active=r.players.filter(p=>!p.eliminated&&!p.dnf).length
  const count=active<2?0:r.settings.compactKnockout&&r.players.length>=8&&active>=6?2:1
  return {count,active}
}

export function knockout(r){
  let {active,count}=nextCut(r)
  if(active>1&&r.tick>=r.cutAt){
    // Both places come from the same authoritative tick, before any removal.
    const out=r.players.filter(p=>!p.eliminated&&!p.dnf).sort((a,b)=>b.rank-a.rank).slice(0,count)
    for(const p of out)p.eliminated=r.tick
    r.cutAt+=900
    r.objects=r.objects.filter(o=>!out.some(p=>p.n===o.owner))
    active-=out.length
  }
  if(active<=1){
    if(active)r.players.find(p=>!p.eliminated&&!p.dnf).survived=r.tick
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
      if(p.reserveRoll&&!--p.reserveRoll)p.reserveRouletteAt=r.tick
      promote(r,p)
    }
    if(!roadRace||p.dnf||p.eliminated||p.finish!=null&&p.finishTick!==r.tick)continue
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
    delete p.photo
    if(p.rank===1&&next?.rank===2&&p.finish!=null&&next.finish!=null){
      const gap=next.finish-p.finish
      if(gap>0&&gap<=500)p.photo=gap
    }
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
