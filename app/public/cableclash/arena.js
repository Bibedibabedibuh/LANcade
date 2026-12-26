// Shared by the server, bot search and client collision warning.
export const arenas={
  classic:['Classic',false,false,false],
  infinity:['Infinity',true,false,false],
  serverroom:['Serverroom',false,false,true],
  maze:['The Maze',false,false,true]
}
// Old room snapshots can include manual overrides of the preset flags.
export function preset(arena){
  const holes=arena==='wormhole'||arena==='wormholes'
  if(holes)arena='classic'
  if(arena==='crossconnect')arena='serverroom'
  if(typeof arena!=='string'||!Object.hasOwn(arenas,arena))return
  const [,wrap,tunnels,obstacles]=arenas[arena]
  return {arena,wrap,tunnels:holes||tunnels,obstacles}
}

// Indices along an edge, mirrored about the middle. Both faces use the
// same list. Infinity has more openings, never a fully permeable wall.
export function openings(size,infinity){
  const count=infinity?Math.max(2,Math.floor(size/7)):1
  const low=Array.from({length:count},(_,i)=>Math.round((i+1)*(size-1)/(2*count+1)))
  return low.concat(low.map(x=>size-1-x).reverse())
}
export function gates({w,h,options}){
  const dense=options.arena==='infinity'
  return {cols:openings(w,dense),rows:openings(h,dense)}
}

// Half of the maze, rotated 180 degrees for the opposite starting side.
// The outer lanes keep the two spawn areas connected even with walls on.
const halfMaze=[
  '................',
  '...###...#####..',
  '...#.#...#...#..',
  '.###.#.###.#.#..',
  '...#...#...#....',
  '.#.#####.#####..',
  '.#.......#......',
  '.###.###.#.####.',
  '...#.#...#....#.',
  '.....#.#####..#.'
]
export function mazeCells(w,h){
  const result=[]
  for(const [y,row] of halfMaze.entries())for(let x=0;x<row.length;x++){
    if(row[x]!=='#')continue
    const c=y*w+(w-row.length)/2+x
    result.push(c,w*h-1-c)
  }
  if(h>20){
    const c=10*w+w/2-2
    result.push(c,w*h-1-c)
  }
  return result
}
export const extras=['powers','events','retain']
export const powers={
  magnet:['Magnet','#ff7692','Zieht Glieder im Umkreis von zwei Feldern an (5 s).'],
  firewall:['Firewall','#ffad45','Fängt eine Kollision ab.'],
  ghost:['Ghost Mode','#b899ff','Durchquere andere Kabel (4 s).'],
  lag:['Netzwerk-Lag','#65deff','Dein Kabel fährt 30 % langsamer (5 s).'],
  clock:['Overclock','#aaff52','Alle anderen fahren 25 % schneller (5 s).']
}
export const happenings={
  storm:['Data Storm','Doppelt so viele Fundstücke',5000],
  gold:['Gold Rush','Neue Fundstücke sind Goldstecker',6000],
  blackout:['Blackout','Neonkabel im Dunkeln',6000],
  drive:['Overdrive','Alle fahren 20 % schneller',8000],
  overload:['System Overload','Mehr Rollen und Goldstecker',15000],
  jackpot:['Jackpot','In der Mitte warten 10 Glieder',8000]
}
export const phased=(p,time)=>p.ghost>time||p.safe>time
export function mate(portals,c){
  const i=portals.indexOf(c)
  return i<0?c:portals[i^1]
}
export const arenaFlags=['wrap','tunnels','obstacles']
export function adjacent(s,cell,d,wrap=false){
  const {w,h}=s
  if(cell<0)return -1
  if(d===0||d===2){
    const dx=d===0?1:-1
    if(cell%w!==(d===0?w-1:0))return cell+dx
    return wrap&&(s.gates??gates(s)).rows.includes(Math.floor(cell/w))?cell-dx*(w-1):-1
  }
  const to=cell+(d===1?w:-w)
  if(to<0||to>=w*h)return wrap&&(s.gates??gates(s)).cols.includes(cell%w)?(to+w*h)%(w*h):-1
  return to
}
export function move(s,cell,d){
  const c=adjacent(s,cell,d,s.options.wrap)
  if(c<0||(s.wallSet?s.wallSet.has(c):s.blocks.includes(c)))return -1
  return mate(s.portals,c)
}
