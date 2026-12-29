import {scoreRace} from './results.mjs'

// A retired driver has no place. A knockout is a normal classified finish.
function classify(players,boards,awards=[]){
  const final=boards.at(-1),participants=[],places=[],dnfIds=[]
  for(const p of players){
    p.rank=final[p.slot].rank
    if(p.bot!=null)continue
    participants.push(p.id)
    if(p.dnf)dnfIds.push(p.id)
    else{
      while(places.length<p.rank)places.push([])
      places[p.rank-1].push(p.id)
    }
  }
  return {boards,awards,result:{participants,places,dnfIds}}
}

// The same clock and comparison drive the live order and final podium.
// Until the first complete lap there is no classified position.
export function rankSprints(players){
  for(const p of players)p.rank=null
  const timed=players.filter(p=>!p.dnf&&p.bestLap>0).sort((a,b)=>a.bestLap-b.bestLap)
  timed.forEach((p,i)=>{
    const previous=timed[i-1]
    p.rank=previous?.bestLap===p.bestLap?previous.rank:i+1
  })
}

export function sprintResult(players){
  rankSprints(players)
  const board=players.map(p=>{
    if(!p.rank)p.dnf=true
    p.place=p.rank
    return {slot:p.slot,rank:p.rank}
  })
  return classify(players,[board])
}

export function cupStage(players){
  const {awards,boards}=scoreRace(players)
  for(const p of players){
    const row=boards.at(-1)[p.slot]
    p.history.push({place:p.place,base:p.base,bonus:row.bonus,points:row.points})
    p.cupPoints=(p.cupPoints??0)+row.points
    p.cupWins=(p.cupWins??0)+Number(p.place===1)
    p.cupFinishes=(p.cupFinishes??0)+Number(!!p.place)
    p.dnf=!p.cupFinishes||!!p.withdrawn
  }
  // Earlier stages are already paid. Only the last leg is revealed here.
  const totals=boards.map(board=>{
    const rows=board.map(row=>{
      const p=players[row.slot]
      const points=p.cupPoints-p.history.at(-1).points+row.points
      return {...row,points,total:p.dnf?null:points,rank:null}
    })
    if(players[0].team){
      const teams=new Map()
      for(const row of rows){
        const p=players[row.slot]
        if(p.dnf)continue
        const team=teams.get(p.team)??{rows:[],points:0,wins:0,finishes:0}
        team.rows.push(row)
        team.points+=row.points
        team.wins+=p.cupWins
        team.finishes+=p.cupFinishes
        teams.set(p.team,team)
      }
      const compare=(a,b)=>b.points-a.points||b.wins-a.wins||b.finishes-a.finishes
      const sorted=[...teams.values()].sort(compare)
      let rank
      sorted.forEach((team,i)=>{
        if(!i||compare(sorted[i-1],team))rank=i+1
        for(const row of team.rows)Object.assign(row,{rank,total:team.points})
      })
      return rows
    }
    const compare=(a,b)=>b.points-a.points||players[b.slot].cupWins-players[a.slot].cupWins||
      players[b.slot].cupFinishes-players[a.slot].cupFinishes
    const sorted=rows.filter(row=>row.total!=null).sort(compare)
    sorted.forEach((row,i)=>row.rank=i&&!compare(sorted[i-1],row)?sorted[i-1].rank:i+1)
    return rows
  })
  return classify(players,totals,awards)
}

export function elimination(r){
  const field=r.players.filter(p=>!p.dnf&&!p.outAt).sort((a,b)=>a.rank-b.rank||a.slot-b.slot)
  field.forEach((p,i)=>p.rank=i+1)
  const decided=()=>field.length<=1||field[0].team&&field.every(p=>p.team===field[0].team)
  if(decided()||field.some(p=>p.finish)||r.elapsed>=r.end)return true
  if(r.elapsed>=r.cut){
    const last=field.pop()
    last.outAt=r.elapsed
    r.cut+=8000
    return decided()
  }
  return false
}

export function lastStanding(players,elapsed){
  const order=players.filter(p=>!p.dnf).sort((a,b)=>(b.outAt??Infinity)-(a.outAt??Infinity)||a.rank-b.rank)
  const rows=players.map(p=>({slot:p.slot,rank:null,points:0,total:null,bonus:0}))
  for(const [i,p] of order.entries()){
    p.place=i+1
    p.survival=p.outAt??elapsed
    p.base=(players.length-i)*3
    Object.assign(rows[p.slot],{rank:p.place,points:p.base,total:p.base})
  }
  // The best surviving car decides the team place, including its knocked-out partner.
  if(players[0].team){
    const teams=new Map()
    for(const p of order){
      if(!teams.has(p.team))teams.set(p.team,{rank:teams.size+1,total:p.base})
      Object.assign(rows[p.slot],teams.get(p.team))
    }
  }
  return classify(players,[rows])
}

// Progress and dirt are sampled once per simulation tick, independent of FPS.
// Store sector times on the race, not in every player's network snapshot.
export function telemetry(r,p,poses,weather){
  const offset=p.slot*160
  if(!poses||poses.length<offset+96)return
  const segment=poses.readInt32LE(offset+92),flags=poses.readUInt32LE(offset+28)
  const progress=(p.laps??0)*1000+Math.min(999,Math.max(0,segment))
  const sector=Math.floor(progress/100)
  const times=r.sectors[p.slot]??=[]
  if(times[sector]==null)times[sector]=r.elapsed
  const leader=r.first[sector]??=times[sector]
  p.gapMs=sector?times[sector]-leader:null
  r.progress=Math.max(r.progress,Math.min(1,progress/(1000*(r.lapCount??3))))
  const surface=(flags>>>8&255)%10
  if(flags&1||flags&128||!p.speed||p.speed<5)return
  const wet=surface===6||flags&32
  const loose=[1,2,4,5,9].includes(surface)
  const rate=wet?-.003:loose?.0014:weather?.0003:.00009
  const level=(r.dirt[p.slot]??0)+rate*Math.min(1.6,p.speed/90)
  r.dirt[p.slot]=Math.max(0,Math.min(1,level))
  p.dirt=Math.round(r.dirt[p.slot]*100)
}
