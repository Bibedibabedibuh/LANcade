// Shared LANcade API for the host, prediction, renderer and garage.
export * from './track-core.js'
export * from './driving-extras.js'
export * from './drivers.js'
export * from './item-catalog.js'

export const cupBoardMs=6500
export const victoryMs=3200
export const seriesDefaults={seriesCount:4,seriesPick:'host',seriesPack:'all'}
export const seriesMax=80
export const courseVoteMs=30000,courseDrawMs=4800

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
