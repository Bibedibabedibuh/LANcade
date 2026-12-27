// Course numbers are Deluxe's internal US map IDs, independent of pack order.
const rows=[0,1,-1,2,3,4,5,6,7,8,5,9,8,10,11,4,8,11,12,7,6,10,4,11,5,4,9,5,10,13]
export function deluxeStage(r){
  const id=r.road.dx
  if(r.tick<0)return 0
  if([25,35,45].includes(id))return +(((r.tick+337-152)&511)<192)
  if(![27,40,34,37,43].includes(id))return 0
  const laps=r.settings.laps||5
  const lap=Math.max(0,...r.players.filter(p=>!p.dnf).map(p=>p.finish!=null?laps:Math.max(p.lap,Math.min(p.lap+1,p.s/r.road.length))))
  const scaled=laps===1?lap*5:Math.floor(lap)*5/laps
  return Math.max(r.road.dxStage||0,scaled>=4||laps>1&&lap>=laps-1?2:scaled>=2?1:0)
}
// Four native slots. Absolute clocks allow late LAN joins, seeks and
// mirror views to sample the same frame without replaying the simulation.
function actorSampler(data){
  const raw=atob(data),byte=i=>raw.charCodeAt(i)
  const word=i=>byte(i)+256*byte(i+1),signed=i=>word(i)<<16>>16
  const fixed=i=>byte(i)+256*word(i+1)
  let offset=0
  const slots=Array.from({length:4},()=>{
    const count=word(offset),end=word(offset+2),loop=word(offset+4),start=offset+6
    offset=start+18*count
    return {start,count,end,loop}
  })
  return (o,i,tick,flip,lava)=>{
    const {start,count,end,loop}=slots[i&3]
    const t=tick<36000?tick:loop+(tick-loop)%(end-loop)
    let low=0,high=count
    while(high-low>1){
      const mid=(low+high)>>1
      if(word(start+18*mid)<=t)low=mid
      else high=mid
    }
    const k=start+18*low,n=t-word(k)
    if(!lava){
      o.x=(Math.floor((fixed(k+2)+n*signed(k+10))/256)-512)*.4
      o.y=(Math.floor((fixed(k+5)+n*signed(k+12))/256)-512)*.4*flip
    }
    const z=signed(k+8)+n*signed(k+14)+n*(n-1)/2*signed(k+16)
    o.lift=Math.max(0,z)*.4/256
    o.hidden=o.dxRow===5&&z>=20480
  }
}
// Rally 2 has fully enclosed dirt islands that can only be reached by
// flying over a wall. Flood from BOTH sections of the racing line so the
// lower roads and all connected off-road shortcuts remain playable.
function rallySections(road,cells){
  const connected=new Uint8Array(cells.length),queue=[]
  let section=0
  function visit(i){
    if(cells[i]<128&&!connected[i]){
      connected[i]=section
      queue.push(i)
    }
  }
  for(const s of [210,1040]){
    const {x,y}=road.at(s)
    section++
    visit(road.tileIndex(x,y))
    while(queue.length){
      const i=queue.pop()
      visit(i-128);visit(i+128)
      if(i%128)visit(i-1)
      if(i%128<127)visit(i+1)
    }
  }
  return (x,y)=>{
    const i=road.tileIndex(x,y)
    return cells[i]<128?connected[i]:undefined
  }
}

export function installDeluxe(road,cells){
  const id=road.dx=+road.art.id.slice(3)
  if(road.arena)return
  if(id===35)road.rallySection=rallySections(road,cells)
  const row=id===47?14:rows[id-20],rally=row===4,tiles=road.art.dxTiles
  const changes=road.dxChanges=[]
  const pits=[]
  const moving=new Set(road.art.dxMotion)
  const volcano=id===27||id===40
  if(tiles){
    const map=atob(tiles)
    for(let i=0;i<map.length;i++){
      const n=map.charCodeAt(i)
      if((row===7||row===9)&&n===121)pits.push(road.world(i%128+.5,(i>>7)+.5))
      if(moving.has(n))changes.push({i,n,motion:true})
      if(rally&&id!==42&&n>=176&&n<=179||volcano&&n>=40&&n<=127&&(n&8)){
        changes.push({i,n,stage:rally||n<88?1:2,base:cells[i],active:rally?22:36})
      }
    }
  }
  if(pits.length)road.sandPull=p=>{
    for(const pit of pits){
      const x=pit.x-p.x,y=pit.y-p.y,d=Math.hypot(x,y)
      if(d<.1||d>12)continue
      const drift=.32*(1-d/12)/d
      p.x+=x*drift;p.y+=y*drift
      break
    }
  }
  const sample=road.art.dxPaths&&actorSampler(road.art.dxPaths)
  const trace=road.art.dxActors&&atob(road.art.dxActors)
  const word=i=>trace.charCodeAt(i)+256*trace.charCodeAt(i+1)
  road.dxStage=0
  road.updateDeluxe=(tick,stage=0,sun)=>{
    if(stage!==road.dxStage){
      for(const a of changes)if(!a.motion)cells[a.i]=stage>=a.stage?a.active:a.base
      road.dxStage=stage
    }
    if(row===7){
      road.obstacles=Array.isArray(sun)?sun:[]
      return
    }
    const t=Math.max(0,tick)
    for(let i=0;i<road.obstacles.length;i++){
      const o=road.obstacles[i]
      o.dxRow=row
      if(sample){
        sample(o,i,Math.floor(t),road.mirror?-1:1,row===6||row===12)
      }else if(trace){
        // Moving actors retrace the sampled path at the end of the sequence
        // to avoid teleporting. Lava bubbles keep their forward clock.
        const lava=row===6||row===12
        const local=Math.floor(t)+(i>>2)*79
        const f=lava?local%1024:1023-Math.abs(1023-local%2046)
        const offset=24*f+(i%4)*6
        if(!lava){
          o.x=(word(offset)-512)*.4
          o.y=(word(offset+2)-512)*(road.mirror?-.4:.4)
        }
        o.lift=word(offset+4)*.4/256
        o.hidden=row===5&&o.lift>=32
      }
    }
  }
  road.updateDeluxe(-1)
}

