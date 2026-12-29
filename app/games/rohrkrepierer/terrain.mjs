import {W,step,col,bed,clamp,foamY} from '../../public/rohrkrepierer/rules.js'

// Each vertical slice alternates solid and empty intervals. The last solid
// interval continues to bedrock. This preserves holes until gravity closes them.
export function terrain(map,random,n){
  const count=[9,11,8][map]+(n>8?2:0)
  const heights=Array.from({length:count+1},(_,i)=>[438,414,450][map]+(i%2? -67:67)+(random()-.5)*55)
  return Array.from({length:W/step},(_,i)=>{
    const u=i*step/W*count,j=Math.floor(u),s=u-j
    const f=clamp((s-.09)/.82,0,1)
    const y=heights[j]*(1-f)+heights[j+1]*f+Math.sin(i*.19)*3+Math.sin(i*.049)*9
    return [Math.round(Math.min(bed(i,map)-16,clamp(y,300,550)))]
  })
}
export function mark(g,i,a){
  g.columns[i]=a
  g.changes[i]=++g.rev
  if(a.length>1)g.unstable.add(i)
}
export function settle(g){
  if(g.tick%3)return
  for(const i of g.unstable){
    const a=g.columns[i].slice()
    if(a.length<=1){g.unstable.delete(i);continue}
    const k=a.length-2,dy=Math.min(5,a[k+1]-a[k])
    for(let j=0;j<=k;j++)a[j]+=dy
    if(a[k]===a[k+1])a.splice(k,2)
    mark(g,i,a)
  }
}
export function materialAt(g,x){
  const i=col(x),depth=g.columns[i][0]-g.original[i]
  return depth<40?1:depth<90?.75:.48
}
export function crater(g,b,r,material=materialAt(g,b.x)){
  const p=g.players[b.owner]
  // Loose surface, compact rock and a resistant basalt core. A full table
  // should still have summits to fight for in the final minute.
  const scale=clamp(Math.sqrt(6/g.players.length),.68,1)
  r*=[1,1.12,.91][g.map]*scale*material*(b.w===1?.95:b.w===2?.7:.84)
  for(let i=col(b.x-r);i<=col(b.x+r);i++){
    const dx=i*step-b.x
    if(Math.abs(dx)>=r)continue
    const dy=Math.sqrt(r*r-dx*dx)
    const lo=Math.round(b.y-dy),hi=Math.min(bed(i,g.map),Math.round(b.y+dy))
    if(hi<=lo)continue
    const a=g.columns[i],out=[]
    let removed=0
    for(let j=0;j<a.length;j+=2){
      const start=a[j],end=a[j+1]??Infinity
      if(end<=lo||start>=hi)out.push(start,end)
      else{
        removed+=Math.min(end,hi)-Math.max(lo,start)
        if(start<lo)out.push(start,lo)
        if(end>hi)out.push(hi,end)
      }
    }
    if(!removed)continue
    out.pop()
    p.earth+=removed
    mark(g,i,out)
  }
  g.foam=g.foam.filter(f=>{
    const x=f.x+f.dir*clamp((b.x-f.x)*f.dir,0,f.size)
    return Math.hypot(b.x-x,b.y-foamY(f,x))>r+6
  })
}
export function build(g,b){
  const dir=Math.sign(b.vx)||1
  const x=clamp(b.x,1,W-1),y=g.columns[col(x)][0]
  if(Math.abs(y-b.y)>16)return
  // Extend back from a steep wall, or out over the lip of a crater.
  const side=g.columns[col(x+dir*15)][0]<y-4?-dir:dir
  const f={owner:b.owner,x,y,dir:side,size:2.55*g.L,slope:-side*.36,ready:g.tick+12,end:g.tick+732}
  const own=g.foam.filter(a=>a.owner===b.owner)
  if(own.length>=2)g.foam.splice(g.foam.indexOf(own[0]),1)
  g.foam.push(f)
}
export function foamTick(g){
  g.foam=g.foam.filter(f=>{
    if(g.tick>=f.end||Math.abs(g.columns[col(f.x)][0]-f.y)>12)return false
    if(g.tick===f.ready){
      for(const p of g.players){
        if(p.dead||p.dnf)continue
        const u=(p.x-f.x)*f.dir
        if(u<-.42*g.L||u>f.size+.42*g.L||p.y<foamY(f,p.x)-2)continue
        f.size=Math.min(f.size,u-.45*g.L)
      }
    }
    return f.size>4
  })
}
