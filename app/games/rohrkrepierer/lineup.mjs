// Physical positions, left to right, numbered from one. The two edges
// are separated by interior starts whenever there are enough seats.
const paths=[
  [],[1],[1,2],[1,2,3],[1,3,4,2],[1,3,5,2,4],
  [1,4,2,6,3,5],[1,4,2,6,3,7,5],[1,5,3,7,8,4,2,6],
  [1,5,3,7,9,4,2,6,8],[1,6,3,8,4,10,5,2,7,9],
  [1,6,3,9,5,11,4,8,2,7,10],[1,7,3,10,5,9,12,6,2,8,4,11]
]

export function rotation(random=Math.random){
  const next=new Map()
  return roster=>{
    const path=paths[roster.length]
    if(next.size!==path.length||roster.some(p=>!next.has(p.id))){
      next.clear()
      const order=roster.slice()
      for(let i=order.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1))
        ;[order[i],order[j]]=[order[j],order[i]]
      }
      order.forEach((p,i)=>next.set(p.id,i))
    }
    return roster.map(p=>{
      const i=next.get(p.id)
      next.set(p.id,(i+1)%path.length)
      return path[i]-1
    })
  }
}

export function teamPlan(roster,teams){
  const count=Math.min(roster.length,teams)
  const sizes=Array(count).fill(0)
  const members=roster.map(({id},slot)=>{
    const team=slot%count
    sizes[team]++
    return {id,team}
  })
  return {members,sizes,missing:count?sizes[0]*count-roster.length:0}
}
