// Shared LANcade API for the host, prediction, renderer and garage.
export * from './track-core.js'
export * from './driving-extras.js'
export * from './drivers.js'
export * from './item-catalog.js'

// Shared by the LAN intermission and final podium. The solo GP keeps
// the ROM's separate ordering of equally scoring championship rows.
export function lanCupOrder(cup){
  const rows=new Map(cup.map(row=>[row.id,row]))
  return (a,b)=>{
    const left=rows.get(a.id),right=rows.get(b.id)
    return Number(!!a.dnf)-Number(!!b.dnf)||right.points-left.points||
      right.wins-left.wins||left.last-right.last
  }
}
