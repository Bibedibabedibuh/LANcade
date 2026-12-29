// Cells are numbered row-major. Directions run clockwise from north.
export const DX=[0,1,0,-1,1,1,-1,-1], DY=[-1,0,1,0,-1,1,1,-1]
export const directionOf=(x,y)=>x>0?(y<0?4:y>0?5:1):x<0?(y<0?7:y>0?6:3):y<0?0:y>0?2:-1
export const FUSE=144, FIRE=18, RATE=60
export const FAST_FORWARD=8
export function botsOnly(s){
  if(s?.phase!=='play'||s.t<0)return false
  let bots=0
  for(const p of s.players){
    if(p.dnf)continue
    // A disconnected seat may return. Revenge ghosts can still intervene.
    if(p.level==null&&(p.alive||p.ghost))return false
    if(p.level!=null&&p.alive)bots++
  }
  return bots>=2
}
export const WARNING_TICKS=42
export const concealed=(b,slot,t)=>b.disguise&&b.owner!==slot&&b.at-t>WARNING_TICKS
export const modes={classic:'Classic',revenge:'Revenge',team:'Team TNT',hot:'Hot Potato'}
export const teams=['Rot','Blau']
export const allied=(a,b)=>a.team!=null&&a.team===b.team&&a!==b
export const facing8=[0,2,4,6,1,3,5,7]
export const finale=s=>s.mode==='hot'?Infinity:s.showdown?.final??((s.w>=17?120:90)*RATE+(s.extraTime||0))
export const GATE_LOCK=90
export const gateExit=incoming=>(incoming+3)%4
export const GHOST_COOLDOWN=8*RATE,FLIGHT=75
export const canLand=(s,t)=>t+FLIGHT<finale(s)
export function ghostStatus(s,p){
  if(!canLand(s,Math.max(s.t,p.ghost.ready)))return 'Finale'
  if(p.ghost.ready>s.t)return Math.ceil((p.ghost.ready-s.t)/RATE)+' s'
  return aim(s,p.ghost).k<0?'Kein Ziel':'Bereit'
}
// A continuous clockwise rail. Each side aims perpendicular to the edge.
export function aim(s,g){
  const {w,h}=s,r=g.rail
  let x,y,d
  if(r<w){x=Math.floor(r);y=-1;d=2}
  else if(r<w+h){x=w;y=Math.floor(r-w);d=3}
  else if(r<2*w+h){x=2*w+h-1-Math.floor(r);y=h;d=0}
  else{x=-1;y=2*(w+h)-1-Math.floor(r);d=1}
  const n=d%2?w:h
  let k=-1,best=Infinity
  for(let i=1;i<=n;i++){
    const tile=(y+i*DY[d])*w+x+i*DX[d]
    const distance=Math.abs(i-g.depth)
    if(distance<best&&!'#X'.includes(s.grid[tile])&&closing(s,tile)>s.t+FLIGHT){
      best=distance;k=tile
    }
  }
  const shift=r-Math.floor(r)-.5
  return {x:x+.5+DY[d]*shift,y:y+.5-DX[d]*shift,k,d,n}
}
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
export function route(s,k,d,n,instant=false){
  const path=[]
  for(let i=0;i<n;i++){
    // A Roller Skate crosses every tile in one tick. For ordinary kicks
    // future cells can cool down before the bomb gets there.
    if(instant&&(Array.isArray(s.fire)?s.fire.includes(k):s.fire.has(k)))break
    const t=next(s,k,d)
    if(blocked(s,t)||s.players.some(p=>p.alive&&cell(s,p)===t))break
    path.push(t);k=t
  }
  return path
}
export const speed=p=>4.5*(p.carrying?1.15:1)*(1+.08*p.fast)*(p.curse==='slow' ? .6 : p.curse==='rush'?1.5:1)/RATE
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
  p.facing=facing8[d]
  return hit
}
// Four bands, starting 1.5 s after the warning.
export function closing(s,k){
  const x=k%s.w,y=Math.floor(k/s.w)
  const dx=Math.min(x,s.w-1-x),dy=Math.min(y,s.h-1-y)
  // Two early rings leave room for the original ten-second finale.
  const inset=s.showdown?.rings??0
  if(Math.min(dx,dy)<inset)return s.showdown.start+(8+Math.min(dx,dy)*9)*RATE
  const band=Math.min(Math.floor((dx-inset)*4/((s.w-3)/2-inset)),
    Math.floor((dy-inset)*4/((s.h-3)/2-inset)))
  return band>=4?Infinity:finale(s)+90+band*150
}
export const animals=['Hoppel','Hedwig','Rosi','Piks','Minze','Schildi','Fips','Flocke','Kroko','Bibo','Flatter','Piep']
export const levels=['Lehrling','Geselle','Sprengmeister']
