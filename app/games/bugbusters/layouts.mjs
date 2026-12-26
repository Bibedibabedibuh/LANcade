import {W,SIZE,BUG,hues} from '../../public/bugbusters/rules.js'
export function random(seed){
 let x=seed>>>0
 return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
}
export function shuffle(items,rng){
 for(let i=items.length-1;i>0;i--){
  const j=Math.floor(rng()*(i+1))
  ;[items[i],items[j]]=[items[j],items[i]]
 }
 return items
}
// Twelve fixed seeds per density. A clear shaft above a pair makes the opening verifiable.
export function layout(count,index,mirror=false,colors=[1,2,3]){
 const rng=random(80341+index*107+count*7),height=count===9?5:count===15?7:9
 for(;;){
  const g=new Uint8Array(SIZE),x=1+index%7
  const top=2+index%(height-2)
  g[x+W*top]=g[x+W*(top-1)]=1
  const free=shuffle(Array.from({length:W*height},(_,i)=>i).filter(i=>i%W!==x||i<W*(top-1)),rng)
  for(let n=2;n<count;n++)g[free.pop()]=1
  // Balance the two reserved red anchors.
  const rest=shuffle(colors.flatMap((c,i)=>Array(Math.floor(count/colors.length)+Number(i<count%colors.length)-(i===0?2:0)).fill(i+1)),rng)
  for(let i=0;i<g.length;i++)if(g[i]&&i!==x+W*top&&i!==x+W*(top-1))g[i]=rest.pop()
  const out=new Uint8Array(SIZE),thirds=new Set()
  let ok=true
  for(let i=0;i<g.length;i++)if(g[i]){
   const col=i%W
   if((col>=3&&[1,2,3].every(k=>g[i-k]===g[i]))||[1,2,3].every(k=>g[i-k*W]===g[i])||
      (col>0&&col<8&&g[i-1]&&g[i+1]&&g[i+W]&&g[i-W])||
      (!col&&g.slice(i,i+W).every(Boolean))){ok=false;break}
   thirds.add(Math.floor(col/3))
   out[mirror?i+8-2*col:i]=BUG|colors[g[i]-1]
  }
  if(ok&&thirds.size===3)return out
 }
}
export function deal(seed,bugs,four=false){
 const rng=random(seed),index=Math.floor(rng()*12),mirror=rng()<.5,colors=shuffle(hues(four),rng)
 const grid=layout(bugs,index,mirror,colors),pairs=[]
 const bag=colors.flatMap(a=>colors.map(b=>[a,b]))
 // Same sequence for each transformed version, including the opening double.
 const draw=random(index+bugs*313)
 for(let i=0;i<300;i++)pairs.push(...(i?shuffle(bag.slice(),draw):[bag[0],...shuffle(bag.slice(1),draw)]))
 return {grid,pairs,index,mirror}
}

// Choose three distinct columns, starting with an exposed virus, then a
// sheltered one and finally a distant one. Targets remain anchored until cleared.
export function hotspots(grid){
 const sites=[],depth=Array(W).fill(0)
 for(let i=grid.length-1;i>=0;i--)if(grid[i]&BUG)sites.push({i,x:i%W,cover:depth[i%W]++})
 const pick=score=>sites.reduce((a,b)=>score(a)>=score(b)?a:b)
 const a=pick(v=>v.i)
 const b=pick(v=>v.x===a.x?-1:v.cover*10+Math.abs(v.x-a.x))
 const c=pick(v=>Math.min(Math.abs(v.x-a.x),Math.abs(v.x-b.x))*10-v.cover)
 return [a.i,b.i,c.i]
}
