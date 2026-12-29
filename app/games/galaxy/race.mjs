// Store rank changes only. The first element is elapsed milliseconds,
// followed by one rank per immutable seat. Bound memory in long matches.
export function recordRanks(g,rows){
  const n=rows.length,last=g.history.at(-1)
  if(last&&rows.every(p=>last[1+p.slot]===p.rank))return
  const point=[Math.max(0,Math.round(g.time*1000))]
  for(const p of rows)point[1+p.slot]=p.rank
  // When the graph fills up, double the time bucket for old AND future
  // samples. Otherwise late changes progressively erase the early race.
  const bucket=ms=>Math.floor(ms/g.bucketMs)
  if(g.bucketMs&&g.history.length>1&&bucket(last[0])===bucket(point[0]))g.history.pop()
  g.history.push(point)
  while(g.history.length>640){
    g.bucketMs=g.bucketMs?g.bucketMs*2:50
    g.history=g.history.filter((entry,i,all)=>i===0||i===all.length-1||
      bucket(entry[0])!==bucket(all[i+1][0]))
  }
  // Preserve the last strict ordering through ties. Initial separation
  // from a tied start isn't an overtake.
  const passes=new Map()
  function changed(p,q,ahead){
    const old=passes.get(p.slot)
    if(!old)passes.set(p.slot,{ahead,slot:q.slot,more:0,t:0})
    else if(old.ahead===ahead)old.more++
  }
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const a=rows[i],b=rows[j]
    if(a.rank===b.rank)continue
    const key=Math.min(a.slot,b.slot)*n+Math.max(a.slot,b.slot)
    if(g.order[key]===b.slot){
      changed(a,b,true)
      changed(b,a,false)
    }
    g.order[key]=a.slot
  }
  for(const [slot,event] of passes)g.players[slot].pass=event
}
