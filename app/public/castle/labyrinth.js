// The maze is a rectangle on the normal build grid. Only orthogonal
// neighbours share an edge wide enough for a ground unit, including a boss.
const stride=26
export const cellId=p=>Math.floor(p.x/64)+stride*Math.floor(p.y/64)
export const cellCenter=id=>({x:(id%stride)*64+32,y:Math.floor(id/stride)*64+32})
export function makeField([left,top,right,bottom],index,entries,exit){
 const cells=new Int16Array((bottom+2)*stride).fill(-1)
 for(let y=top;y<=bottom;y++)cells.fill(0,y*stride+left,y*stride+right+1)
 return {left,top,right,bottom,index,entries:entries.map(cellId),exit:cellId(exit),cells}
}
export const inField=(field,p)=>!!field&&field.cells[cellId(p)]===0
export function plots(team,plans=false){
 const list=team.buildings.slice()
 if(plans)for(const h of team.heroes??[])list.push(...h.buildQueue??[])
 return list
}

// Flood from the single exit. A fresh distance map is also used to test a
// hypothetical plot. Never mutate the arena shared by a preview or a replay.
const directions=[stride,-1,1,-stride]
export function flow(field,sites){
 const cost=field.cells.slice(),queue=new Int16Array(cost.length)
 for(const p of sites)if(inField(field,p))cost[cellId(p)]=-1
 if(cost[field.exit]<0)return null
 queue[0]=field.exit
 cost[field.exit]=1
 let end=1
 for(let head=0;head<end;head++){
  const id=queue[head],next=cost[id]+1
  for(const d of directions){
   const n=id+d
   if(cost[n]!==0)continue
   cost[n]=next
   queue[end++]=n
  }
 }
 if(field.entries.some(id=>cost[id]<=0))return null
 return cost
}

export function nextCell(cost,id,preferred=stride){
 if(cost[id]<=1)return id
 if(cost[id+preferred]===cost[id]-1)return id+preferred
 for(const d of directions)if(cost[id+d]===cost[id]-1)return id+d
 return id
}

export function lanes(field,cost){
 if(!cost)return []
 return field.entries.map(id=>{
  const line=[cellCenter(id)]
  let d=stride
  while(id!==field.exit){
   const next=nextCell(cost,id,d)
   d=next-id
   id=next
   line.push(cellCenter(id))
  }
  return line
 })
}

export function fieldError(field,t,p){
 if(!inField(field,p))return
 const id=cellId(p)
 if(field.entries.includes(id)||field.exit===id)return 'Ein- und Ausgänge freihalten'
 const sites=plots(t,true).filter(site=>site!==p)
 sites.push(p)
 const cost=flow(field,sites)
 if(!cost)return 'Von beiden Portalen muss ein Weg zur Burg frei bleiben'
 // Reject a new pocket even in fog. Only new cuts matter, as removing
 // a completely surrounded building can uncover a pre-existing hollow.
 if(cost.includes(0)){
  const prior=flow(field,sites.slice(0,-1))
  if(!prior||directions.some(d=>cost[id+d]===0&&prior[id+d]>0))return 'Keine Felder einschließen'
 }
 // At placement, queued towers may not yet exist. Check the physical
 // layout independently of other players' plans and any construction order.
 const now=sites.length>t.buildings.length+1?flow(field,[...t.buildings,p]):cost
 if(!now||t.mobs?.some(m=>m.hp>0&&m.k!==4&&inField(field,m)&&now[cellId(m)]<=0))
  return 'Der Bau würde Gegner einschließen'
}

export function saleLock(field,t,b,waveLeft){
 if(!inField(field,b)||waveLeft<=4)return ''
 if(!t.mobs.some(m=>m.hp>0&&m.k!==4&&inField(field,m)))return ''
 const before=flow(field,t.buildings),after=flow(field,t.buildings.filter(a=>a!==b))
 if(!before||!after)return ''
 if(field.entries.some(id=>before[id]>after[id])||t.mobs.some(m=>m.k!==4&&inField(field,m)&&before[cellId(m)]>after[cellId(m)]))
  return 'Wegändernder Verkauf in den letzten 4 Sekunden der Welle oder bei freiem Baufeld'
 return ''
}
