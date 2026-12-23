import {next,closing} from '../../public/toyboxtnt/rules.js'

const duel=[
  "..+..#..+..",
  ".#.#...#.#.",
  "....#.#....",
  "..1.E+E.2..",
  "....#.#....",
  ".#.#...#.#.",
  "..+..#..+.."
]
const factory=[
  ".#E#.#.#E#.#.#E#.#.#E#.",
  "+...+.+...+.+...+.+...+",
  "..1..+..2..+..3..+..4..",
  ".#.#...#.#...#.#...#.#.",
  "..+..#..+..#..+..#..+..",
  ".#E#.#.#E#.#.#E#.#.#E#.",
  "+.........+.+.........+",
  "..5..W..6..+..7..W..8..",
  ".#.#...#.#...#.#...#.#.",
  "..+..#..+..#..+..#..+..",
  ".#E#.#.#E#.#.#E#.#.#E#.",
  "+...+.+...+.+...+.+...+",
  "..9..+..A..+..B..+..C..",
  ".#.#...#.#...#.#...#.#.",
  "..+..#..+..#..+..#..+.."
]
function medium(n){
  const [w,h,cols]=n<=4?[13,9,[2,10]]:n<=6?[15,9,[2,7,12]]:
    n<=8?[17,9,[1,6,10,15]]:[19,13,[1,5,9,13,17]]
  const rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    x%2&&y%2?'#':(Math.min(x,w-1-x)*7+Math.min(y,h-1-y)*3)%9<3?'+':'.'))
  const starts=cols.map(x=>[x,2]).concat(cols.map(x=>[x,h-3]))
  if(n%2)starts.splice(cols.length+Math.floor(cols.length/2),1)
  starts.forEach(([x,y],i)=>{
    const dy=y===2?1:-1
    for(const xx of [x-1,x,x+1])for(const yy of [y,y+dy])rows[yy][xx]='.'
    rows[y][x]=(i+1).toString(16).toUpperCase()
    rows[y-dy][x]='.'
    rows[y-2*dy][x]='E'
  })
  const cy=(h-1)/2,cx=(w-1)/2
  for(let x=0;x<w;x++)rows[cy][x]=x===cx&&n>=4?'W':x===cx-3||x===cx+3?'+':'.'
  for(let y=cy-1;y<=cy+1;y++)rows[y][cx]=y===cy?rows[y][cx]:'.'
  return rows.map(r=>r.join(''))
}
export function arena(n,switches=true,seed=0){
  const lines=n===2?duel:n>=11?factory:medium(n)
  const grid=[...lines.join('')],w=lines[0].length,h=lines.length,starts=[],gates={}
  for(const [k,c] of grid.entries()){
    if(c==='W'&&switches)gates[k]={d:k%w<w/2?1:3,until:0}
    if(/[1-9ABC]/.test(c)&&parseInt(c,16)<=n)starts.push(k)
    if(!'#E+'.includes(c))grid[k]='.'
  }
  const s={w,h,grid,gates,starts}
  // Keep the final 3×3 connected and reachable from the four main lanes.
  const center=Math.floor(w*h/2)
  for(const d of [0,1,2,3]){
    const k=next(s,center,d)
    if(grid[k]==='#')grid[k]='.'
  }
  // Two independent bends and the line to the guaranteed first upgrade
  // survive every seed. Leave a crate between neighbouring starting bays.
  const clear=new Set([...starts,...Object.keys(gates).map(Number)])
  for(const k of starts){
    const row=Math.floor(k/w)
    if(n===2){
      const side=k%w<w/2?1:-1
      for(const dy of [-w,w]){
        clear.add(k+dy);clear.add(k+dy-side)
      }
      clear.add(k+side)
    }else{
      const bend=n>=11||row>h/2?-w:w
      for(const dx of [-1,1]){
        clear.add(k+dx);clear.add(k+dx+bend)
      }
      clear.add(k+(n>=11?-w:-bend))
    }
  }
  const candidates=[]
  for(let k=0;k<grid.length;k++){
    if(grid[k]==='.'&&!clear.has(k))candidates.push(k)
  }
  // Shuffle independently from drops, bot choices and initial seat order.
  for(let i=candidates.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const j=Math.floor(seed/4294967296*(i+1))
    ;[candidates[i],candidates[j]]=[candidates[j],candidates[i]]
  }
  const target=Math.round(grid.filter(c=>c!=='#').length*.61)
  let count=grid.filter(c=>'+E'.includes(c)).length
  for(const k of candidates){
    if(count>=target)break
    grid[k]='+';count++
  }
  scheduleBands(s)
  return s
}
export function scheduleBands(s){
  s.bands={}
  for(let k=0;k<s.w*s.h;k++){
    const t=closing(s,k)
    if(isFinite(t))(s.bands[t]??=[]).push(k)
  }
}
