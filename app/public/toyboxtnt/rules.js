// Cells are numbered row-major. Directions run clockwise from north.
export const DX=[0,1,0,-1,1,1,-1,-1], DY=[-1,0,1,0,-1,1,1,-1]
export const directionOf=(x,y)=>x>0?(y<0?4:y>0?5:1):x<0?(y<0?7:y>0?6:3):y<0?0:y>0?2:-1
export const FUSE=144, FIRE=18, RATE=60
export const finale=s=>(s.w>=17?120:90)*RATE+(s.extraTime||0)
export function timeLabel(seconds){
  const left=Math.max(0,Math.ceil(seconds))
  return [Math.floor(left/60),left%60].map(n=>String(n).padStart(2,'0')).join(':')
}
export const cell=(s,p)=>Math.round(p.y)*s.w+Math.round(p.x)
export function next(s,k,d){
  const x=k%s.w+DX[d],y=Math.floor(k/s.w)+DY[d]
  return x<0||y<0||x>=s.w||y>=s.h?-1:y*s.w+x
}
export function blocked(s,k,p){
  return k<0||'#X'.includes(s.grid[k])||(!p?.wallPass&&'+E'.includes(s.grid[k]))||
    (!p?.bombPass&&s.bombs.some(b=>b.k===k))
}
export function route(s,k,d,n){
  const path=[]
  for(let i=0;i<n;i++){
    const t=next(s,k,d)
    if(blocked(s,t)||s.players.some(p=>p.alive&&cell(s,p)===t))break
    path.push(t);k=t
  }
  return path
}
export const speed=p=>4.5*(1+.08*p.fast)*(p.curse==='slow' ? .6 : p.curse==='rush'?1.5:1)/RATE
export const HALF=.29
// Sweep a 0.58-tile footprint along one axis. Already overlapping a just-laid
// bomb is allowed until the centre exits its square. Returning then is blocked.
function slide(s,p,axis,delta){
  const across=axis==='x'?'y':'x',sign=Math.sign(delta)
  const max=axis==='x'?s.w:s.h,start=p[axis]
  let end=Math.max(HALF-.5,Math.min(max-.5-HALF,start+delta))
  const obstacle=Math.round(end+sign*HALF)
  if(obstacle<0||obstacle>=max)return {end}
  const low=Math.floor(p[across]+.5-HALF+1e-8),high=Math.floor(p[across]+.5+HALF-1e-8)
  for(let i=low;i<=high;i++){
    const k=axis==='x'?i*s.w+obstacle:obstacle*s.w+i
    if(!blocked(s,k,p)||k===cell(s,p))continue
    const edge=obstacle-sign*(.5+HALF)
    if(sign*(end-edge)<=1e-8)continue
    return {end:sign*Math.max(start*sign,edge*sign),k,offset:p[across]-i}
  }
  return {end}
}
// Host and renderer use identical movement. No centring in an open lane.
export function walk(s,p,d,fraction=1){
  if(d<0||!fraction)return
  const stride=speed(p)*fraction,step=d>=4?stride*Math.SQRT1_2:stride
  let hit
  for(const axis of ['x','y']){
    const delta=step*(axis==='x'?DX[d]:DY[d])
    if(!delta)continue
    const start=p[axis],part=slide(s,p,axis,delta)
    p[axis]=part.end
    if(part.k==null)continue
    hit=part.k
    // At a grazing contact use only the remaining travel to slip past the
    // corner. A head-on collision and a released key never move sideways.
    if(d<4&&Math.abs(part.offset)>.50){
      const across=axis==='x'?'y':'x'
      const lane=axis==='x'?(part.offset>0?2:0):(part.offset>0?1:3)
      if(blocked(s,next(s,hit,lane),p))continue
      const spare=Math.max(0,step-Math.abs(part.end-start))
      const move=Math.min(spare,.5+HALF-Math.abs(part.offset))
      p[across]=slide(s,p,across,Math.sign(part.offset)*move).end
    }
  }
  p.heading=d<4?d:DX[d]>0?1:3
  return hit
}
// Four bands, starting 1.5 s after the warning.
export function closing(s,k){
  const x=k%s.w,y=Math.floor(k/s.w)
  const band=Math.min(Math.floor(Math.min(x,s.w-1-x)*4/((s.w-3)/2)),
    Math.floor(Math.min(y,s.h-1-y)*4/((s.h-3)/2)))
  return band>=4?Infinity:finale(s)+90+band*150
}
export const animals=['Hoppel','Hedwig','Rosi','Piks','Minze','Schildi','Fips','Flocke','Kroko','Bibo','Flatter','Piep']
export const levels=['Lehrling','Geselle','Sprengmeister']
