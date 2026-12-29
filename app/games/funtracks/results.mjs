// Sample only the authoritative simulation clock. Lap one includes the start,
// so consistency compares the two flying laps.
export function record(player,car,elapsed,lapCount=3){
  player.peak=Math.max(player.peak||0,car.speed||0)
  if(car.laps!==player.laps+1||(lapCount>0&&car.laps>lapCount))return
  const at=car.laps===lapCount&&car.ms>0?car.ms:elapsed
  const splits=player.splits??=[]
  if(splits.length!==car.laps-1||at<=(splits.at(-1)||0))return
  if(lapCount===0){
    const lap=at-(splits.at(-1)??0)
    player.lastLap=lap
    if(!player.bestLap||lap<player.bestLap){
      player.bestLap=lap
      player.bestNumber=car.laps
    }
  }
  splits.push(at)
  if(car.laps===1)player.firstRank=car.rank
}

function titles(players){
  const eligible=players.filter(p=>!p.dnf&&p.bot==null)
  const awards=[]
  if(eligible.length<2)return awards
  function award(key,name,goal,points,lower,format){
    const candidates=eligible.filter(p=>Number.isFinite(p[key]))
    if(candidates.length<2)return
    candidates.sort((a,b)=>lower?a[key]-b[key]:b[key]-a[key])
    const [p,next]=candidates
    if(p[key]===next[key]||!lower&&p[key]<=0)return
    awards.push({key,id:p.id,name,goal,result:format(p[key]),points})
  }
  const seconds=n=>(n/1000).toFixed(3)+' s'
  award('bestLap','Rundenblitz','Schnellste Runde',2,true,seconds)
  award('gain','Aufholjagd','Meiste Plätze seit Runde eins gewonnen',2,false,n=>'+'+n)
  award('peak','Bleifuß','Höchstes Tempo',1,false,n=>n+' km/h')
  award('gap','Uhrwerk','Kleinster Zeitunterschied zwischen Runde zwei und drei',1,true,seconds)
  return awards
}

// Make a complete, immutable-by-convention leaderboard for each reveal.
// Clients select the step; they never settle points or submit a score.
function board(players,awards){
  const groups=new Map(),rows=[]
  for(const p of players){
    const bonus=awards.reduce((sum,a)=>sum+(a.id===p.id?a.points:0),0)
    const row={slot:p.slot,rank:null,bonus,points:p.base+bonus}
    rows.push(row)
    if(p.dnf)continue
    const key=p.team??p.id
    if(!groups.has(key))groups.set(key,{members:[],points:0,last:0})
    const group=groups.get(key)
    group.members.push(row)
    group.points+=row.points
    group.last=Math.max(group.last,p.place)
  }
  const compare=(a,b)=>b.members.length-a.members.length||b.points-a.points||a.last-b.last
  const sorted=[...groups.values()].sort(compare)
  let rank
  sorted.forEach((g,i)=>{
    if(!i||compare(sorted[i-1],g))rank=i+1
    for(const row of g.members)Object.assign(row,{rank,total:g.points})
  })
  return rows
}

export function scoreRace(players){
  const sorted=players.slice().sort((a,b)=>(a.finish||Infinity)-(b.finish||Infinity)||a.slot-b.slot)
  for(const [i,p] of sorted.entries()){
    if(!p.finish)p.dnf=true
    p.place=p.dnf?null:i&&sorted[i-1].finish===p.finish?sorted[i-1].place:i+1
    p.base=p.place?(players.length+1-p.place)*3:0
    if(p.firstRank>0&&p.place&&p.laps!==1)p.gain=p.firstRank-p.place
    if(p.place&&p.splits?.length){
      const laps=p.splits.map((ms,i)=>ms-(p.splits[i-1]??0))
      p.bestLap=Math.min(...laps)
      if(laps.length>=3)p.gap=Math.abs(laps[1]-laps[2])
    }
  }
  const awards=titles(sorted)
  const boards=Array.from({length:awards.length+1},(_,i)=>board(players,awards.slice(0,i)))
  const final=boards.at(-1)
  players.forEach((p,i)=>{p.rank=final[i].rank})
  const participants=[],places=[],dnfIds=[]
  for(const p of sorted){
    if(p.bot!=null)continue
    participants.push(p.id)
    if(p.dnf)dnfIds.push(p.id)
    else{
      while(places.length<p.rank)places.push([])
      places[p.rank-1].push(p.id)
    }
  }
  return {awards,boards,result:{participants,places,dnfIds}}
}
