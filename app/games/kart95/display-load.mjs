// Approximate the original GP display workload in simulation time.
// Each transfer descriptor covers one row of a kart sprite.
const sizes=[224,192,160,128,112,96,80,64,48,32,0]
const facing=x=>((x<0?~x:x)&0x7800)>>10|(x<0?-32768:0)
function rows(id){
  if(id>=366)return 0
  if(id>=352)return [4,2,2,4,4,2,2][(id-352)>>1]
  return id>=256?1:id>=160?2:id>=96?3:4
}
function displayLoad(r){
  const view=r.views[0],player=r.players[0],t=r.tick-1
  const flip=player.mirror?-1:1
  const cache=r.queue.dma??={upper:1,lower:4,top:[],map:[],last:[],pose:[],rot:Array(8).fill(0)}
  const camera=player.camera?.[3]??192
  const current=[],map=[]
  for(let i=0;i<8;i++){
    const scale=view.scales[i+1],col=view.cols[i+1],row=view.rows[i+1]
    map[i]=64+facing(cache.rot[i])
    let id=32*sizes.findIndex(s=>scale>=s)+facing((cache.rot[i]-camera)<<16>>16)
    if(i&&(scale>=512||col< -272||col>=16||row< -288||row>=-96))id=320
    if((id&32767)===0)id=0
    current[i]=id
    const p=r.players[i]
    cache.rot[i]=Math.round((p.dir*flip+Math.PI/2)*32768/Math.PI+(p.faceOffset||0)*flip)<<16>>16
  }
  // $80:D6BB schedules a glance at the adjacent kart. It can replace
  // the straight-ahead frame even if neither kart has changed heading.
  const list=cache.list||view.list,cols=cache.cols||view.cols,screen=cache.screen||view.rows
  cache.list=view.list.slice();cache.cols=view.cols.slice();cache.screen=view.rows.slice()
  const pos=list.indexOf(1)
  if(pos>0&&player.v&&!cache.pose[0]){
    const q=list[pos-1]
    if(screen[q]>=-192&&screen[q]<-96&&cols[q]>=-256)cache.pose[0]=cols[q]>=-128?1:-1
  }
  if(pos<7){
    const q=list[pos+1]
    if(!cache.pose[q-1]&&!((cache.last[q-1]??current[q-1])&32767)&&cols[q]>=-256)cache.pose[q-1]=cols[q]>=-128?-1:1
  }
  for(let i=0;i<8;i++){
    let age=cache.pose[i]
    if(!age)continue
    if(i&&((337+t)&7)===i&&Math.abs(age)>1)age+=8*Math.sign(age)
    if(!(current[i]&32767)&&Math.abs(age)<=32){
      current[i]=[354,356,356,354][(Math.abs(age)-1)>>3]|(age<0?-32768:0)
      if(!i)age+=Math.sign(age)
    }
    if(i&&Math.abs(age)===1)age+=Math.sign(age)
    cache.pose[i]=Math.abs(age)>128?0:age
  }
  if(!t||!cache.last.length){
    cache.last=current
    cache.top=current.slice()
    cache.map=map
    return 0
  }
  let total=0
  function visit(i,low){
    const list=low?cache.map:cache.top
    const frame=low?map[i]:cache.last[i]
    if(frame===list[i])return total
    list[i]=frame
    const id=frame&32767
    const before=total
    total+=rows(id)
    // The alternate tile path at $80:8FE5 returns the old write offset.
    return r.players[i].driver===4&&id<96?before:total
  }
  // $80:8E91 runs first. The upper view at $80:8E60 shares its
  // descriptor offset, but reads the preceding frame identifiers.
  visit(1,true)
  for(let j=1;j<7;j++){
    do{cache.lower=(cache.lower+1)&7}while(cache.lower===1)
    if(visit(cache.lower,true)>=13)break
  }
  if(t&1)visit(0,false)
  for(let j=t&1;j<7;j++){
    cache.upper=cache.upper%7+1
    if(visit(cache.upper,false)>=5)break
  }
  cache.last=current
  return total
}
// Only the reverse odd lane has been measured under the combined
// projection and transfer load on beaches. This is a timing estimate,
// independent of the host renderer, the real frame rate and LAN jitter.
export function beachOverrun(r,phase){
  if(!r.fish||r.players.length!==8||r.views?.length!==1||r.tick<1)return false
  const transfers=displayLoad(r)
  r.queue.dma.transfers=transfers
  if(phase!==3||transfers<20||r.queue.dma.last.includes(320))return false
  // Two close rivals must still occupy the largest two size bands.
  // More distant fields have spare time even at the same DMA count.
  let large=0
  for(let i=2;i<=8;i++)if(r.views[0].scales[i]>=192)large++
  if(large<2)return false
  const p=r.players[0]
  // Six extra smoke sprites appear at the sustained slide threshold.
  const smoke=p.skid&&p.lastSteer*p.faceOffset>=6144&&!p.air
  return transfers>=24||!!smoke
}
