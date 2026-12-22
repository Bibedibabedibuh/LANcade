import {unit,scale,turnUnit,integrate,vector,recoilSpeed,reflectWall,rebound,recover,collide,pipeContact,kartOverlap} from '../../public/kart95/physics.js'
import {course,angle,raceTime,pickups,drive,resetKart,LEFT,RIGHT,GAS,BRAKE,FIRE,classicItems} from '../../public/kart95/track.js'
import {classic,horizons,opponents,avoidance,rivals} from '../../public/kart95/rules.js'
import {draw} from './random.mjs'
import {rivalAttacks,starStep} from './rivals.mjs'
import {project,projection} from './projection.mjs'
import {distance,hit,interact,collect,updateItemHud,weapons} from './items.mjs'
import {matchItems,contactOrder} from './match.mjs'
import {makeSchool,updateSchools,fishContact} from './fish.mjs'

export const countdownTicks=art=>art.lightArt?336:180
export const active=p=>p.finish==null&&p.duelAge==null&&!p.dnf
// The ROM chooses the first heat's rivals by driver, not by join order.
// Reorder whole seats so that identity, profile, skin and AI level travel
// together. Later heats already carry their grid places from the result.
export function cupLineup(roster,mode){
  if(mode!=='cup'||roster.length!==8||roster.some(p=>p.gridRank!=null||!rivals[p.driver]))return roster
  const humans=roster.filter(p=>p.bot==null)
  if(humans.length<1||humans.length>2)return roster
  const bots=new Map(roster.filter(p=>p.bot!=null).map(p=>[p.driver,p]))
  const order=rivals[humans.at(-1).driver].map(id=>bots.get(id)).filter(Boolean)
  return humans.length+order.length===8?humans.concat(order):roster
}
export function makeRace(roster,settings){
  const road=course(settings.track,settings.mirror,settings.mode)
  const grid=road.art?.start
  const rules=road.art?.key?.startsWith('horizons/')?horizons:classic
  const pair=road.arena&&roster.length===2&&roster.every(p=>p.bot==null)&&rules.battleGrid[Number(road.art.id.slice(4))-20]
  const timeTrial=settings.mode==='trial'&&roster.length===1
  const grandPrix=grid&&!road.arena&&settings.mode==='cup'&&roster.length===8
  const match=settings.mode==='race'&&roster.length===2
  // A three-wide LAN grid on a bend can put its outer seat beyond
  // the stripe. Move the entire formation back together in that case.
  let setback=5
  if(road.art.finish&&!road.arena&&!timeTrial&&!grandPrix&&!match){
    const flip=road.mirror?-1:1
    const across=(_,i)=>{
      const pos=road.safe(-setback-Math.floor(i/3)*5,(i%3-1)*4.5*flip)
      return 512+pos.y*flip/.4<road.art.finish[1]
    }
    while(setback<60&&roster.some(across))setback+=5
  }
  const players=roster.map((person,i)=>{
    const s=road.arena?i*road.length/roster.length:-setback-Math.floor(i/3)*5,side=road.arena?0:(i%3-1)*4.5*(road.mirror?-1:1)
    let pos=road.safe(s,side)
    if(pair){
      const xy=road.world(pair[i*2]/8,pair[i*2+1]/8)
      pos={...xy,dir:(road.mirror?-1:1)*(i?1:-1)*Math.PI/2}
    }
    // $81:903C places eight GP entries in alternating lanes 24 map
    // pixels apart. The first human starts last in the opening heat.
    const rank=grandPrix?(person.gridRank??8-i):i+1
    if(grandPrix){
      const offset=grid[2]-grid[0]
      const xy=road.world((grid[0]+(rank%2?-.5:1.5)*offset)/8,(grid[1]+16+(rank-1)*24)/8)
      const {s:along,side:offsetSide}=road.locate({...xy,s:0,side:23})
      pos={...xy,s:Math.min(-.001,along),side:offsetSide,dir:(road.mirror?1:-1)*Math.PI/2}
    }
    if(grid&&!road.arena&&(timeTrial||match)){
      const xy=road.world(grid[i*2]/8,grid[1]/8)
      const {s:along,side:offset}=road.locate({...xy,s:0,side:23})
      pos={...xy,s:Math.min(-.001,along),side:offset,dir:(road.mirror?1:-1)*Math.PI/2}
    }
    const cpu=grandPrix&&i>0&&person.bot!=null&&road.bearing?{cpuStart:true,cpuTarget:0,cpuStyle:0}:null
    return {...person,...cpu,n:i+1,s,side,...pos,heading:pos.dir,v:0,turn:0,coins:grandPrix?Math.min(5,2+Math.floor((rank-1)/2)):road.arena||settings.mode==='trial'?0:settings.mode==='race'&&roster.length===2?3:Math.min(5,2+Math.floor(i/2)),item:0,held:0,
      mirror:!!settings.mirror,driftTurbo:settings.driftTurbo!==false,drift:false,driftDir:0,charge:0,spark:0,turbo:0,turboLevel:0,
      boost:0,spin:0,air:0,shield:0,rescue:0,rank,gridRank:rank,finish:null,gate:0,linePass:-1,lap:0,last:0,splits:[],best:0,hits:0,seq:0}
  })
  const end=road.arena?5400:Math.ceil(60*(60+road.length*settings.laps/13))
  const r={road,settings,players,fish:makeSchool(road),pickups:settings.mode==='trial'?[]:pickups(road,settings.enabled),objects:[],tick:-countdownTicks(road.art),end,done:false}
  // $10C2 first changes on an odd frame after the grid is set up.
  r.firstRev=road.arena?(rules===classic?-321:-317):settings.mode==='cup'?-335:timeTrial?-323:-317
  r.blockPhase=match&&road.art.matchClock?road.art.matchClock&7:road.art.blockPhase||0
  if(match&&!road.arena){
    r.matchOrder=3
    r.duel=!!(road.art.finish&&road.bearing&&roster.every(p=>p.bot==null))
    r.objects=matchItems(road,settings.enabled)
  }
  // A fresh start chooses one game seed. Only the server advances it.
  r.itemRandom={seed:Math.floor(Math.random()*65536)}
  if(grandPrix&&settings.enabled===classicItems&&road.bearing&&players[0].bot==null&&
     players.some(p=>p.bot!=null&&p.driver<8)){
    r.rivals={wait:0,action:0,cool:0,id:0,roll:0,angles:[0,0]}
  }
  r.panelPhase=0;r.coinPhase=match&&road.art.matchClock===336?1:0
  if(settings.enabled===0)road.syncPanels?.('',false)
  if(road.pipes)for(const p of players){road.updateZone?.(p);p.pipeSector=road.pipeSector(p.zone)}
  if(r.fish)updateSchools(r)
  return r
}
// $81:82E8 / $81:8328 swap just the first inverted pair per list.
// $81:9751 / $81:9777 then test consecutive sprites in either view.
// Use the last projected positions even when rendering runs at 120 Hz.
function projectGrid(r,view,index,x,y,flip,quarter){
  const human=r.players[index]
  const axes=projection((human.camera?.[3]??192)-(index?192:0))
  const scales=view.scales??=new Uint16Array(9)
  const rows=view.rows??=new Int16Array(9),cols=view.cols??=new Int16Array(9)
  const list=view.list??=r.players.map(q=>q.n)
  const previous=list[list.indexOf(human.n)-1]
  for(const q of r.players){
    if(q===human){scales[q.n]=264;continue}
    // $80:C70D updates clipped karts once per eight race ticks at
    // integer positions and retains the last on-screen coordinates.
    const clipped=scales[q.n]>=512
    if(clipped&&((r.tick+336)&7)!==q.n-1)continue
    const mask=clipped?-4:-1
    const [size,col,row]=project(axes,(quarter(q.x)&mask)-x,(quarter(q.y*flip)&mask)-y)
    scales[q.n]=size
    if(!clipped){rows[q.n]=row+index*112;cols[q.n]=col}
  }
  for(let j=1;j<list.length;j++){
    const a=list[j-1],b=list[j]
    if(scales[a]<scales[b]){list[j-1]=b;list[j]=a;break}
  }
  const links=view.links??=new Uint8Array(9*9)
  links.fill(0)
  for(let j=1;j<list.length;j++){
    const a=list[j-1],b=list[j]
    links[Math.min(a,b)*9+Math.max(a,b)]=a<b?1:2
  }
  return r.players[previous-1]
}

// $81:B20C selects the previous list's neighbour before the next
// swap. Latch its distance two ticks later, separately in each view.
function rearOpponent(r){
  const count=r.players[1].bot==null?2:1
  const pixel=x=>Math.floor(512+x/.4+1e-8),quarter=x=>Math.floor(x*10+1e-8)
  r.views??=Array.from({length:count},()=>({}))
  for(const [index,view] of r.views.entries()){
    const human=r.players[index],flip=human.mirror?-1:1
    const phase=(r.tick-(index?3:0))&(count===2?7:3)
    const behind=projectGrid(r,view,index,quarter(human.x),quarter(human.y*flip),flip,quarter)
    if(phase===0){
      view.x=pixel(human.x);view.y=pixel(human.y*flip)
      view.q=behind
    }else if(phase===2){
      view.distance=view.q?recoilSpeed(pixel(view.q.x)-view.x,pixel(view.q.y*flip)-view.y):65535
    }
    if(view.q){
      // $80:8828 uses the projected row and column, not world depth.
      const i=view.q.n,row=view.rows[i]
      view.side=view.cols[i]<-128?1:-1
      view.visible=index?row>=-6&&row<0:row< -119||row>=0
    }
  }
}
// $80:87D9. The sidestep contributes to this step's collision vector.
function passOpponent(r,p){
  if(!r.views||p.cpuLock!=null||p.v<128*scale)return
  const index=r.views.findIndex(view=>view.q===p)
  if(index<0)return
  const {visible,side,distance}=r.views[index]
  if(visible||distance==null)return
  const dir=r.players[index].inDir
  const offset={mirror:p.mirror,heading:dir-side*(p.mirror?-1:1)*Math.PI/2}
  if(Math.abs(Math.round(angle(offset.heading-p.heading)/turnUnit))<0x1800)return
  const small=r.road.art.theme===0||r.road.art.theme===7
  vector(offset,avoidance[(small?16:0)+Math.min(15,distance>>2)])
  p.inX+=offset.dx;p.inY+=offset.dy
  p.x+=offset.dx*unit;p.y+=offset.dy*unit
}
// $80:A304 alternates forward and reverse scans of the two lanes.
// $80:8B8F interrupts the queue at scanline 211. The late jobs keep
// their old throttle/target. The last job selects one driving style.
// The display counter $34 can advance without the race counter $38.
const lanes=[[2,4,6],[6,4],[3,5,7],[7,5,3]]
const recovering=p=>p.coinLoss&&p.v>=512*scale&&!p.bump
function planOpponents(r){
  const [a,b,c]=r.players
  const queue=r.queue??={delay:0,load:0}
  const phase=(337+r.tick+Math.floor(queue.delay+1e-8))&3
  const lane=lanes[phase]
  let slots=lane.length,style=true
  if(a.bot==null&&b.bot==null&&c.bot!=null){
    // Estimate the dual-view workload from the simulation, never from
    // wall time, a client's frame rate, or replay data. These are rates
    // measured on the opening grids, not a cycle-accurate SNES CPU.
    const extended=r.road.art.key.startsWith('horizons/')
    const first=recovering(a),second=recovering(b)
    const axis=angle(a.dir*(a.mirror?-1:1)+Math.PI/2)
    const inward=axis<0&&angle(b.dir*(b.mirror?-1:1)+Math.PI/2)>0
    const braking=(a.held|b.held)&BRAKE
    // The rack stays centred during recoil. Keep the steering input
    // entering its last locked frame separately from the visible angle.
    if(a.bump===1||b.bump===1)queue.steered=a.bump===b.bump&&!!(a.held&b.held&(LEFT|RIGHT))
    queue.load=first||second?queue.load+1:0
    if(first&&second){
      const aligned=Math.abs(angle(a.dir-b.dir))<256*turnUnit
      const peak=queue.load<=(extended?5:4)
      const steering=a.rack||b.rack
      const left=axis < -turnUnit
      const turn=aligned&&steering
      const throttle=a.held&GAS&&b.held&GAS
      // Two visible coin losses on leaving recoil. Classic loses
      // roughly two intervals in eleven steps with parallel cameras.
      // Horizons has a heavier initial burst, then about one in two.
      if(extended){
        if(inward){
          queue.delay+=1/3
          if(peak)slots=1
        }else{
          if(queue.load===1)queue.delay+=.5
          const busy=turn&&queue.load>3&&queue.load<=8
          queue.delay+=busy ? 1 : peak ? .7 : .5
        }
      }else{
        // The grid and camera origins are asymmetric. In Classic the
        // inside turn clears more work before the next video interval.
        if(aligned&&left&&queue.steered)queue.delay+=.1
        else if(steering&&!queue.steered)queue.delay+=.27
        else queue.delay+=aligned&&(b.held&GAS) ? 2/11 : .1
      }
      if(peak&&!a.boost&&!b.boost&&phase!==0){
        if(extended ? !turn : aligned&&!steering&&(throttle||phase===2))slots=1
        if(!extended&&turn&&queue.steered){
          if(left&&phase===1)slots=0
          if(!left)slots=1
        }
      }
    }else if(extended&&first&&!a.boost){
      // A single burst mostly affects the end of the longer lane.
      const peak=queue.load<8
      if(peak&&b.v>192*scale)slots=1
      else if(phase===0)slots=peak&&b.v<128*scale?1:2
    }else if(extended&&second&&a.overrev&&phase===2)slots=2
    // At the start the two cameras already turn while the first
    // steering jobs are pending. A turn entered later only affects
    // the end of the first sweep. Estimate which jobs fit before IRQ.
    if(r.tick<8&&lane.length===3){
      const steering=!!(a.rack&&b.rack)
      if(r.tick===1)queue.initialTurn=steering
      const early=queue.initialTurn&&inward
      if(extended&&(braking||early)&&phase===0)queue.delay++
      if(extended&&braking&&phase===3&&c.force)queue.delay++
      if(extended){
        const busy=braking||early
        if(phase===2&&(braking||queue.initialTurn&&!c.force||inward&&!queue.initialTurn&&c.force))style=false
        if(phase===3&&(!c.force&&busy||c.force&&inward))style=false
        const load=(a.overrev||b.overrev?2:0)+Number(!a.mushroom)+Number(!b.mushroom)-r.settings.cc
        if(!braking&&(c.force||phase===0)&&load>=(phase===0?2:1))style=false
      }else if((braking||early)&&phase===0||braking&&phase===2&&c.force)style=false
    }
  }
  queue.mask=2
  for(let n=0;n<slots;n++)queue.mask|=1<<lane[n]
  queue.style=style&&slots===lane.length
}
// $80:AD96..AF5F. $DA groups the front rivals, then separates the
// four slower grid entries. Gap limits at $80:AF0F use whole map pixels.
const priority=p=>Math.max(0,p.n-4)
const gapLimits=[[128,128,64,64,64,64,96,128],[160,160,80,80,128,160,192,192],
 [192,192,96,112,128,192,224,1280],[224,224,96,128,160,288,1280,1280],[256,160,128,8,128,1280,1280,1280]]
function cpuStyle(p,r,sorted){
  const rank=p.rank-1,front=sorted[rank-1],rear=sorted[rank+1],n=priority(p)
  // $80:AE38 leaves X at the kart ahead, including for last place.
  const threshold=gapLimits[(front??p).linePass]?.[rank]??128
  const gap=(a,b)=>{
    const x=q=>Math.floor(512+q.x/.4+1e-8),y=q=>Math.floor(512+q.y*(q.mirror?-1:1)/.4+1e-8)
    return recoilSpeed(x(a)-x(b),y(a)-y(b))
  }
  // $80:AECF uses the latched distance of the preceding screen entry.
  const behindHuman=()=>{
    const view=r.views?.[front.n-1]
    const phase=(r.tick-(front.n===2?3:0))&(r.views?.length===2?7:3)
    // After motion the list already exposes the next neighbour.
    // Avoidance at the start of this tick still used the old one.
    if(view&&phase===(r.views.length===2?7:3)){
      const q=r.players[view.list[view.list.indexOf(front.n)-1]-1]
      if(q!==p)return !q||gap(front,q)>=128?8:0
    }
    const distance=phase===1&&view?.q?gap({x:(view.x-512)*.4,y:(view.y-512)*.4},view.q):
      view?.q===p?view.distance:view?.q?gap(front,view.q):undefined
    return (distance??65535)>=128?8:0
  }
  // $80:AEBC uses the sampled distance if the leading CPU is
  // still the next entry in the human's projection list.
  const aheadOfHuman=()=>{
    const view=r.views?.[rear.n-1]
    return view?.front===p&&view.forward!=null?view.forward:gap(p,rear)
  }
  if(!front){
    if(rear.bot==null)return aheadOfHuman()>=320?16:0
    if(n<priority(rear))return 16
    if(p.linePass<0)return 0
    if(p.linePass===0)return 8
    if(gap(p,rear)>=threshold)return 0
    // $80:AE16 loads the fourth address, not the fourth driver's flags.
    return sorted[2].bot!=null?0:8
  }
  if(!rear){
    if(front.bot==null)return behindHuman()
    return priority(front)<n?8:gap(front,p)<threshold?16:0
  }
  if(rear.bot==null){
    if(front.cpuStyle===16||priority(front)>=n)return 16
    return aheadOfHuman()<320?0:16
  }
  if(n<priority(rear))return 16
  if(front.bot==null)return behindHuman()
  if(priority(front)<n)return 8
  return gap(p,front)<threshold?16:front.cpuStyle
}
// $80:B064..B0B0. The zone selects one of four speeds per style.
// The deceleration table is indexed by the excess speed in steps of 128.
function cpuForce(p,spec,pace){
  const speed=Math.floor(p.v/scale+1e-8)
  const bias=priority(p)?[0,4,8,16,0][priority(p)]:[0,-2,-4,-8,-12,-16,-20,-24][p.rank-1]
  if(!pace)return spec.acceleration[Math.min(15,speed>>6)]
  const target=spec.limits[(p.cpuStyle>>1)+(pace[p.zone]??3)]+bias
  if(speed<=target)return spec.acceleration[Math.min(15,speed>>6)]
  return [-4,-8,-16,-24][Math.min(3,(speed-target)>>7)]
}
// $80:A2E3, AD48, AFBE. GP opponents integrate the previous vector
// every step but take turns sampling the navigation grid and engine table.
function steerOpponent(p,r){
  const {road}=r,i=p.n-1
  const spec=opponents[Math.min(2,r.settings.cc)],flip=p.mirror?-1:1
  if(p.contactLock)p.contactLock--
  const x=p.x,y=p.y,probe=flip*.4
  if(p.cpuWall==null)passOpponent(r,p)
  else if(!p.cpuWall)delete p.cpuWall
  p.x+=(p.dx||0)*unit;p.y+=(p.dy||0)*unit
  const previousZone=p.zone
  road.updateZone(p)
  p.zoneTicks=p.zone===previousZone?(p.zoneTicks||0)+1:0
  const {s,side}=road.locate(p)
  p.s=s;p.side=side
  // A wall first reflects the incoming vector, then applies the same
  // restitution as a human kart. The CPU retains its engine and steering
  // angle for eight further ticks and continues sampling the route.
  const tile=road.surface(p.x,p.y-probe)
  const legacy=r.settings.cc>2||!road.art.navigation.pace
  const wall=tile>=128&&!legacy
  if(wall){
    const vertical=road.surface(p.x,y-probe)>=128
    const horizontal=road.surface(x,p.y-probe)>=128
    p.dx=p.inX;p.dy=p.inY
    reflectWall(p,vertical,vertical===horizontal)
    if(tile===130||tile===132)p.breakIndex=road.tileIndex(p.x,p.y-probe)
    p.cpuWall=8
    delete p.cpuLock
  }else if(p.cpuWall){
    if(p.cpuWall===8){p.dx=p.recoilX;p.dy=p.recoilY}
    p.cpuWall--
  }else if(p.cpuLock)p.cpuLock--
  else{
    delete p.cpuLock
    const speed=Math.max(0,Math.round(p.v/scale*65536)/65536+(p.force||0))
    p.v=speed*scale
    const heading=Math.round((p.heading*flip+Math.PI/2)/turnUnit)
    const delta=(p.cpuTarget-heading)<<16>>16
    const change=delta>=-512&&delta<512?delta:Math.sign(delta)*spec.steering[p.cpuStyle+7]
    p.faceOffset=flip*((heading+change)<<16>>16)
    p.heading=p.dir+p.faceOffset*turnUnit
    vector(p,Math.floor(speed))
  }
  if(r.queue.mask&1<<i)p.cpuTarget=((road.bearing(p)||0)&0xff00)<<16>>16
  // The LAN route follower handles ramps, gaps, items and recovery.
  // Packs without zone speeds and 200 cc keep the old cruising handover.
  const cruising=p.v>=spec.limits[(p.cpuStyle>>1)+3]*scale
  const hazard=tile>=128&&!wall||tile<64&&tile!==20&&tile!==26
  if(hazard||legacy&&(cruising||tile<64)||p.zoneTicks>300||
     p.item||p.spin||p.rocket||p.mini||p.crush||p.star&&!p.rivalStar||p.air||p.boost||p.lightning){
    p.cpuStart=false
    p.dir=p.heading;p.faceOffset=0
  }
}
// On imported courses the recorded route also carries the AI over jump gaps.
function followRoute(p,r,keys){
  const {road}=r,before=p.s,side=p.side
  drive(p,keys,road,r.settings.cc)
  if(p.rocket||p.crush)return
  if(!p.spin&&p.s>0)p.v=Math.max(p.v,5)
  p.rescue=0
  const next=before+p.v*unit/scale
  const lane=(((p.n-1)%3-1)*3.1+Math.sin(next/23+p.n)*1.3)*(p.mirror?-1:1)
  const offset=side+(lane-side)*.035
  const pos=road.at(next,offset)
  const t=road.surface(pos.x,pos.y)
  p.side=t>=128||t>=32&&t<64?0:offset
  const target=road.at(next,p.side)
  // A wide grid can meet a tight bend on another tangent. Close the
  // difference gradually so changing to the route never teleports a kart.
  if(p.cpuStart===false){
    const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)
    const limit=Math.max(.4,1.25*(next-before))
    if(d>limit){
      target.x=p.x+dx*limit/d;target.y=p.y+dy*limit/d
      target.dir=Math.atan2(dy,dx)
    }
  }
  Object.assign(p,target)
  p.s=next;p.heading=p.dir
  p.dx=Math.round(Math.cos(p.dir)*p.v/scale);p.dy=Math.round(Math.sin(p.dir)*p.v/scale)
}
export function botKeys(p,r){
  const {road,tick}=r,level=p.bot
  const limit=17+level*4+r.settings.cc*2
  // When displaced far from the line, approach at a shallow angle instead of
  // repeatedly aiming at a waypoint directly across the same barrier.
  const ahead=Math.max(10+p.v*.5,Math.abs(p.side)*2)
  let target=road.at(p.s+ahead)
  // Leave clearance before a pipe on the ideal line, including on the
  // approach immediately after a rebound. Mirror chooses the same lane.
  if(road.pipes)for(const o of road.pipes[p.pipeSector]){
    const distance=Math.hypot(o.x-p.x,o.y-p.y)
    if(distance>ahead+8)continue
    const path=road.locate({...o,s:p.s+distance,side:0})
    if(path.s<p.s-1||Math.abs(path.side)>3.2)continue
    const sign=Math.abs(path.side)<.1?(road.mirror?-1:1):-Math.sign(path.side)
    target=road.at(p.s+ahead,sign*4.5)
    break
  }
  const rack=p.rack||0
  const predicted=p.dir+turnUnit*rack*(1+Math.abs(rack)/112)/16
  const da=angle(Math.atan2(target.y-p.y,target.x-p.x)-predicted)
  let bend=0
  for(let i=0;i<42;i+=10){
    bend=Math.max(bend,Math.abs(angle(road.at(p.s+i+18).dir-road.at(p.s+i).dir)))
  }
  const speed=Math.max(9,Math.min(limit,8/Math.max(.1,bend),24-Math.abs(da)*10))
  return (Math.abs(da)>.025?(da>0?RIGHT:LEFT):0)|(p.v<speed?GAS:p.v>speed+1?BRAKE:0)|
    (p.item&&(tick+p.n*41)%73===0?FIRE:0)
}
// $81:9820 compares the integer height with four. A normal hop
// never reaches five pixels. Feather flight uses its separate timer.
const clearsKart=p=>p.air&&!p.hopping&&!(p.rampZ>0&&p.rampZ<5*256)
// $81:9751 and $81:9777 use the list order from the last swap,
// but test the signed scale after movement. Reproject only close pairs.
function contactView(r,view,index,a,b){
  const pair=a.n*9+b.n
  const direction=view.links[pair]
  if(!direction)return 0
  const q=direction===1?b:a,human=r.players[index]
  if(q===human)return direction
  const clipped=view.scales[q.n]>=512
  let size=view.scales[q.n]
  if(!clipped||((r.tick+337)&7)===q.n-1){
    const axes=projection((human.camera?.[3]??192)-(index?192:0))
    const quarter=x=>Math.floor(x*10+1e-8),mask=clipped?-4:-1,flip=q.mirror?-1:1
    size=project(axes,(quarter(q.x)&mask)-quarter(human.x),(quarter(q.y*flip)&mask)-quarter(human.y*flip))[0]
  }
  return size>=224&&size<32768?direction:0
}
// The solo GP lower screen is the map. $80:CA64 adds -112 to
// command 06's column. $81:9C1D compares the result with -128.
// Camera words $7E..$96 are independent of the player's zoom.
function mapLeft(p,lower){
  if(lower)return lower.cols[p.n]<-128
  const x=Math.floor(p.x*10+1e-8),y=Math.floor(p.y*10*(p.mirror?-1:1)+1e-8)
  const depth=8704-Math.sin(0x2a00*turnUnit)*(y+2048-3936)
  return 512*x< -16*depth
}
function contacts(r){
  const order=r.matchOrder
  if(order!=null)r.matchOrder=contactOrder(r)
  weapons(r)
  if(r.fish)updateSchools(r)
  if(r.road.obstacles)for(const p of r.players){
    if(r.road.pipes&&(r.tick&1))p.pipeSector=r.road.pipeSector(p.zone)
    if(!active(p)||!p.online||p.bot!=null||p.shield||p.rescue||p.star||p.ghost)continue
    if(r.road.pipes){pipeContact(p,r.road.pipes[p.pipeSector]);continue}
    if(r.fish){fishContact(r,p);continue}
    for(const obj of r.road.obstacles)if(!obj.lift&&distance(p,obj)<5){hit(p);break}
  }
  const {players}=r
  // Boo conceals the kart. It still exchanges momentum and loses coins.
  for(const a of players){
    if(!active(a)||!a.online||a.rescue||a.water||a.waterExit||clearsKart(a))continue
    for(let i=a.n;i<players.length;i++){
      const b=players[i]
      if(!active(b)||!b.online||b.rescue||b.water||b.waterExit||clearsKart(b))continue
      if(a.rocket||b.rocket||a.crush||b.crush)continue
      let direction=order
      if(b.cpuStart&&r.views?.[0]?.links){
        if(!kartOverlap(a,b))continue
        direction=contactView(r,r.views[0],0,a,b)
        if(r.views[1])direction|=contactView(r,r.views[1],1,a,b)
        if(!direction)continue
      }
      if(!!a.lightning!==!!b.lightning&&!a.star&&!b.star&&(!a.mini||!b.mini)){
        const small=a.lightning?a:b,large=small===a?b:a
        if(!small.shield&&kartOverlap(a,b,direction)&&collide(a,b,false,null,small,(r.tick+small.n-1)&1))large.hits++
        continue
      }
      if((a.star||b.star)&&!a.mini&&!b.mini&&a.bot==null&&b.bot==null){
        if(!kartOverlap(a,b,order)||a.star&&b.star)continue
        const winner=a.star?a:b,other=a.star?b:a
        if(other.shield||other.shellSpin||other.shellWait)continue
        if(collide(a,b,!r.road.arena,(r.starPhase??r.matchClock??r.road.art.matchClock??0)+r.tick))winner.hits++
        continue
      }
      if(a.mini||b.mini||a.star||b.star){
        if(a.air||b.air)continue
        if(distance(a,b)>=(a.mini||b.mini?1.6:2.2)**2)continue
      }else if(!kartOverlap(a,b,direction))continue
      if(a.star||b.star||!!a.mini!==!!b.mini){
        const winner=a.star||!b.star&&b.mini?a:b
        hit(winner===a?b:a,winner)
        continue
      }
      if(a.cpuStart)a.mapLeft=mapLeft(a,r.views?.[1])
      if(b.cpuStart)b.mapLeft=mapLeft(b,r.views?.[1])
      // Equal-mass contacts exchange vectors in projection list order.
      const reverse=direction===2&&b.cpuStart
      if(collide(reverse?b:a,reverse?a:b,!r.road.arena)){
        for(const p of [a,b])if(!p.shield&&!r.road.arena){
          if(!p.cpuStart&&p.coins&&!p.coinLoss)p.lostCoin=true
        }
      }
    }
  }
}
// $80:A01F promotes a kart on entering a higher navigation sector.
// Two karts within the same sector keep their previous order. Unwrap
// the sector number at the line using the existing lap/gate progress.
function cupOrder(r){
  const count=r.road.art.navigation.anchors.length
  for(const p of r.players){
    r.road.updateZone(p)
    const zone=p.zone??count-1
    const lap=Math.round(p.s/r.road.length-zone/count)
    const sector=zone+lap*count
    // $80:8962 calls $80:A01F only when this kart enters a new
    // zone. Reversing alone cannot promote a stationary opponent.
    if(r.duel){
      const changed=p.sector!==sector
      p.sector=sector
      const other=r.players[2-p.n]
      if(changed&&p.rank===2&&sector>other.sector&&!other.dnf){
        p.rank=1
        other.rank=2
      }
    }else{
      const changed=p.sector!==sector
      p.sector=sector
      if(changed)while(p.rank>1){
        const ahead=r.players.find(q=>q.rank===p.rank-1)
        if(!ahead||ahead.sector==null||ahead.sector>=sector)break
        ahead.rank++;p.rank--
      }
    }
  }
  if(r.duel)return (a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||a.rank-b.rank
  return (a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||(a.finish??Infinity)-(b.finish??Infinity)||
    b.sector-a.sector||(a.rank??Infinity)-(b.rank??Infinity)
}
export function order(a,b){
  return Number(!!a.dnf)-Number(!!b.dnf)||(a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s
}
// $80:9543 compares engine revs before each alternate-frame update.
// Releasing the throttle loses twice as much as holding it gains.
function revEngine(p,gas,wide,last){
  const revs=p.revs??0
  const low=wide?0x2dc0:0x2e80,high=wide?0x30c0:0x3000
  p.overrev=revs>=high
  p.startReady=!p.overrev&&gas&&revs>=low
  // $10C4 holds the limiter until revs drop below $3F00, even on release.
  if(p.limiting){
    p.revs=revs-640
    if(p.revs<0x3f00)delete p.limiting
  }else if(gas){
    p.revs=revs+192
    if(p.revs>=0x4f00)p.limiting=true
  }else p.revs=Math.max(256,revs-384)
  if(last){
    if(p.overrev)p.revs=0x3000
    delete p.limiting
  }
}
// $80:B7EB. On each zero crossing reload from the current speed.
// $80:83F3 uploads half of the kart palettes per field, using the
// previous simulation state. Driver indices follow the menu order.
const wheelPeriods=[0,12,11,10,9,8,7,6,5,4,3,3,3,2,2,2,2]
const wheelPhase=[0,1,0,1,1,0,1,0]
function wheels(p,tick){
  const n=p.wheelTimer||0
  if((tick&1)===wheelPhase[p.driver])p.wheelDark=n>0
  if(Math.abs(n)>1)p.wheelTimer=n-Math.sign(n)
  else{
    const v=Math.floor((p.v/scale+1e-8)/64)
    p.wheelTimer=(n===1?-1:1)*(wheelPeriods[v]??1)
  }
}
// $80:A375 takes control on the line. Steering follows the body angle,
// while the velocity follows a separate heading toward the navigation cell.
function finishStep(p,r){
  const road=r.road,flip=road.mirror?-1:1
  const age=p.finishAge=(p.finishAge??-1)+1
  if(!age){
    p.finishTick=r.tick
    p.boost=p.turbo=p.spark=p.charge=p.snesBoost=p.slide=p.lean=p.spin=p.bump=p.impact=p.air=0
    p.mushroom=p.snesReady=p.kartSpin=p.skidSpin=p.hopping=p.drift=p.pendingRecoil=false
    delete p.crush
    p.warning=null;p.wrong=false
  }
  const {dir,x,y}=p
  const slip=p.heading-dir
  if(age>=185){p.finishX=x;p.finishY=y}
  p.x+=p.dx*unit;p.y+=p.dy*unit
  road.updateZone(p)
  const target=road.bearing(p)>>8<<8
  const heading=Math.round((p.heading*flip+Math.PI/2)/turnUnit)
  const delta=target-heading<<16>>16
  const change=delta>=-512&&delta<512?delta:Math.sign(delta)*opponents[Math.min(2,r.settings.cc)].steering[7]
  const steer=target-Math.round((dir*flip+Math.PI/2)/turnUnit)-(p.rack*flip>>3)<<16>>16
  const turn=steer>=256?1:steer< -256?-1:0
  const gas=Math.round(p.v/scale*65536)/65536+p.force<512
  p.finishPad=(gas?32768:16384)|(turn===1?256:turn===-1?512:0)
  integrate(p,r.settings.cc,turn*flip,gas,!gas,true,64)
  if(!r.duel)wheels(p,r.tick)
  if(r.duel)p.coastHeading=p.dir+slip
  p.heading=((heading+change<<16>>16)-16384)*turnUnit*flip
  p.faceOffset=Math.round((p.heading-p.dir)/turnUnit)<<16>>16
  if(road.pipes&&(r.tick&1))p.pipeSector=road.pipeSector(p.zone)
  // $94 turns half a revolution over 64 steps, then the view stops
  // following the kart. Retain the last offset for the one-frame latch.
  if(age<=184){
    const prev=p.camera
    const yaw=age>=183?prev[3]:Math.round((dir*flip+Math.PI/2)/turnUnit)+
      (age<3?p.cameraBias??192:Math.min(32768,(age-3)*512))
    p.camera=[x,y,prev?.[3]??yaw,yaw]
  }
}

function rememberMotion(p){
  p.inDir=p.dir;p.inFace=p.faceOffset;p.inX=p.dx||0;p.inY=p.dy||0;p.inRack=p.rack||0
  p.inForce=p.force;p.inSpeed=p.v;p.inHeading=p.heading
  if(p.bot!=null)p.inLift=p.rampZ||p.hopZ||0
  if(p.lightningSpin)p.inShellRate=p.shellRate
}

// A contact can exchange vectors even on the last step. The kart that
// crossed keeps its incoming engine state and face through this field.
// The other kart still takes ordinary recoil until it reaches the stripe.
function finishContact(r){
  const [a,b]=r.players
  if(!r.players.some(p=>!p.online||p.dnf||p.rescue||p.water||p.waterExit||clearsKart(p)||
     p.star||p.rocket||p.mini||p.finishAir)&&kartOverlap(a,b,r.matchOrder)){
    if(collide(a,b,true))for(const p of r.players){
      if(p.finish==null&&p.coins&&!p.shield&&!p.coinLoss)p.lostCoin=true
    }
  }
  for(const p of r.players){
    if(p.finish==null){
      if(p.bump)p.coastFace=p.faceOffset
      continue
    }
    if(p.finishBump||p.contactLock===8){
      if(p.finishBump){p.dx=p.inX;p.dy=p.inY}
      p.v=p.inSpeed;p.force=p.inForce;p.rack=p.inRack
      p.heading=p.inHeading
      p.faceOffset=Math.round((p.inDir-p.dir)/turnUnit)+(p.inFace||0)
      p.coastHeading=p.dir+(p.inHeading-p.inDir)
      p.coastFace=p.inFace
      p.bump=0
    }
    delete p.finishBump
    delete p.finishAir
    wheels(p,r.tick)
  }
}

// Match Race locks both ranks together. The second kart can still
// coast over the stripe. Starting one step later each component loses
// eight units per field, even when either player holds the throttle.
function decideMatch(r){
  const [a,b]=r.players
  if(a.finish==null&&b.finish==null)return
  let winner=a.finish!=null?a:b
  if(a.finish!=null&&b.finish!=null){
    // $80:9D74 compares unsigned $1C (whole map Y), then $EA (whole
    // speed). Smaller wins in both comparisons. Equal words keep port 1.
    const flip=r.road.mirror?-1:1
    const row=p=>Math.round((512+p.y*flip/.4)*256)>>8
    const speed=p=>Math.floor(p.v/scale+1e-8)
    if(row(b)<row(a)||row(b)===row(a)&&speed(b)<speed(a))winner=b
    // $80:9DA7 subtracts one centisecond. Use the actual clock so
    // borrowing cannot copy the fractional BCD word over the seconds.
    // The LAN presentation follows the corrected ranks on both clients.
    winner.finish=winner.last=Math.max(0,winner.finish-10)
    const last=winner.splits.length-1
    winner.splits[last]=Math.max(0,winner.splits[last]-10)
    winner.best=Math.min(...winner.splits)
  }
  for(const p of r.players){
    p.rank=p===winner?1:2
    p.duelAge=0
    p.duelTime=winner.finish
    p.winnerDriver=winner.driver
    p.wrong=false;p.warning=null
    p.hudItem=0
    if(p===winner)p.finishTick=r.tick
  }
  r.end=r.tick+390
}

function coastMatch(p,r){
  const age=++p.duelAge
  const flip=p.mirror?-1:1
  const {x,y}=p
  p.x+=(p.dx||0)*unit
  p.y+=(p.dy||0)*unit
  const dir=p.dir
  if(age===1&&p.impact===1){
    // A hit on the line still has one pending locked turn.
    recover(p)
  }else{
    const damp=v=>Math.sign(v)*Math.max(0,Math.abs(v)-8)
    p.dx=damp(p.dx||0)
    p.dy=damp(p.dy||0)
    p.v=(Math.round(p.v/scale*65536)/65536%1)*scale
    p.rack=0;p.faceOffset=p.coastFace||0
    if(age===1){
      p.heading=p.coastHeading??p.dir+(p.slide||0)*turnUnit
      delete p.coastHeading
    }
    const wall=(x,y)=>r.road.surface(x,y-flip*.4)>=128
    if(wall(p.x,p.y)){
      if(!wall(x,y)){
        const vertical=wall(p.x,y)
        p.coastWall={vertical,corner:vertical===wall(x,p.y)}
        if(vertical||p.coastWall.corner)p.dx=-p.dx
        if(!vertical||p.coastWall.corner)p.dy=-p.dy
      }
    }else if(p.coastWall){
      // Restitution applies to the decelerated vector on exit.
      const {vertical,corner}=p.coastWall
      if(vertical||corner)p.dx=-p.dx
      if(!vertical||corner)p.dy=-p.dy
      p.lastSteer=0
      rebound(p,vertical,corner)
      recover(p)
      delete p.coastWall
    }
  }
  if(p.finish==null)advanceLap(r,p,y,p.s)
  if(p.lostCoin){
    if(p.finish==null){p.coins=Math.max(0,p.coins-1);p.coinLoss=48}
    p.lostCoin=false
  }
  collect(r,p,true)
  const angle=Math.round((dir*flip+Math.PI/2)/turnUnit)
  const yaw=p.rank===1&&age>=2?angle+Math.min(32768,(age-2)*512):angle+(p.cameraBias??192)
  p.camera=[x,y,p.camera?.[3]??yaw,yaw]
  wheels(p,r.tick)
}

function stripe(road,x,y,previousY){
  const line=road.art.finish,flip=road.mirror?-1:1
  const pixel=v=>Math.round((512+v/.4)*256)>>8
  const old=pixel(previousY*flip),now=pixel(y*flip)
  if((old<line[1])===(now<line[1]))return 0
  const column=pixel(x)
  if(column<line[0]||column>=line[0]+line[2])return 0
  return now<line[1]?1:-1
}

// $80:8994 tests the previous and current integer Y against $014A
// within the marked stripe. A reverse pass cancels forward progress
// but never erases a recorded split. $C1 and $F9 start at $7F.
function advanceLap(r,p,previousY,previousS){
  const {road,tick}=r
  const line=road.art.finish
  const gate=road.length*p.gate/4
  const passed=previousS<gate&&p.s>=gate
  if(line){
    // Keep the quarter gates for rescue placement, independent of lap credit.
    if(p.gate%4&&passed)p.gate++
    const pass=stripe(road,p.x,p.y,previousY)
    if(!pass)return
    p.linePass+=pass
    if(p.linePass<0||p.linePass<=p.lap&&p.gate)return
    p.gate=4*p.linePass+1
    if(p.linePass===0)return
  }else{
    if(!passed)return
    const next=p.gate++
    if(!next||next%4)return
  }
  // $80:8AA0 stores the running clock before the tick increment.
  // Subtract displayed totals, so the splits sum to the displayed result.
  const stamp=raceTime(tick)
  const split=(Math.floor(stamp/10)-Math.floor(p.last/10))*10
  p.splits.push(split)
  p.best=p.lap?Math.min(p.best,split):split
  p.last=stamp
  if(++p.lap===r.settings.laps){
    p.finish=stamp
    r.end=Math.min(r.end,tick+1200)
  }
}

export function step(r,inputs){
  if(r.done)return
  if(++r.tick<0){
    if(r.tick>=r.firstRev&&(r.tick&1))for(const p of r.players){
      if(!active(p)||p.bot!=null)continue
      const wide=r.road.arena||r.settings.mode==='trial'||r.settings.mode==='cup'&&p.gridRank>2
      revEngine(p,!!(p.online&&inputs.get(p.id)?.keys&GAS),wide,r.tick===-1)
    }
    return
  }
  // Match objects are sampled immediately before green. Tick zero
  // is already the first step of their movement and OBJ clock.
  if(!r.tick&&r.matchOrder!=null&&r.road.art.matchClock===336){
    r.matchClock=337
    r.blockPhase=337&7
  }
  if(r.tick>0)r.road.advanceBlocks?.(r.blockPhase+r.tick-1)
  if(r.players[0]?.duelAge!=null){
    r.panelPhase^=1
    for(const p of r.players)coastMatch(p,r)
    r.done=r.tick>=r.end
    return
  }
  if(r.players[0]?.finishAge!=null){
    const p=r.players[0]
    finishStep(p,r)
    r.done=r.tick>=r.end
    return
  }
  if(r.rivals||r.players.some(p=>p.cpuStart)){
    if(r.players[0].bot==null)rearOpponent(r)
    planOpponents(r)
  }
  draw(r.itemRandom)
  r.panelPhase^=1
  r.coinPhase=(r.coinPhase+1)%12
  for(const item of r.pickups){
    if(item.wait>0&&!--item.wait&&item.box)r.road.setPanel?.(item.cell,true)
  }
  // Match Race processes the second pad first. In particular a theft
  // on one port and use of that item on the other can share a field.
  // A new draw under a stationary kart comes after both pads. It
  // cannot be stolen in the field that freed the slot.
  const theft=r.duel&&r.settings.enabled===classicItems&&r.players.some(p=>p.item===22)
  const lightning=r.players.some(p=>p.item===21)
  const padOrder=(theft||lightning&&r.duel)?[r.players[1],r.players[0]]:r.players
  // Resolve global item commands before the first movement update.
  // Never run the roulette, tap edge or bot decision twice in one tick.
  const early=lightning?new Map():null
  if(early)for(const p of padOrder){
    if(!active(p)||!p.online)continue
    const input=inputs.get(p.id)
    const keys=p.bot!=null?botKeys(p,r):(input?.keys|input?.tap)
    if(input)p.held&=~input.tap
    early.set(p,keys)
    interact(r,p,keys,false)
  }
  for(const p of padOrder){
    if(!active(p))continue
    if(!p.online){p.v=p.dx=p.dy=p.force=0;continue}
    const input=inputs.get(p.id)
    const keys=early?early.get(p):p.bot!=null?botKeys(p,r):(input?.keys|input?.tap)
    if(input){p.seq=input.seq;p.held&=~input.tap;input.tap=0}
    if(!r.tick){
      // $80:B4F0 shares the mushroom acceleration path, with 24 ticks.
      if(p.startReady){p.mushroom=true;p.boost=24}
      delete p.startReady
      if(!p.overrev)delete p.revs
    }
    const before=p.s,previousY=p.y
    if((r.settings.mode==='trial'||r.duel)&&r.road.art.finish&&r.road.bearing&&p.gate&&p.linePass===p.lap&&
       p.lap+1===r.settings.laps&&!p.rescue&&!p.water&&!p.waterExit&&
       stripe(r.road,p.x+p.dx*unit,p.y+p.dy*unit,p.y)>0){
      if(r.duel){
        rememberMotion(p)
        p.finishBump=p.bump;p.finishAir=clearsKart(p)
        if(p.contactLock)p.contactLock--
      }
      finishStep(p,r)
      advanceLap(r,p,previousY,before)
      if(r.duel){
        delete p.finishAge
        continue
      }
      p.rank=1
      r.end=r.tick+390
      return
    }
    // $80:D840 and $85:E4AF. A second contact can rebound the kart
    // while the first lost coin is still displayed for 48 ticks.
    if(p.scatterAge!=null&&++p.scatterAge>128)delete p.scatterAge
    if(p.shellLoss&&p.coins){
      p.scatterCount=Math.min(4,p.coins)
      p.scatterAge=0;p.scatterLeft=r.panelPhase;p.scatterStart=r.coinPhase
    }
    if(p.coinLoss)p.coinLoss--
    else if(p.coinLoss===0)delete p.coinLoss
    if(p.lostCoin){
      p.coins=Math.max(0,p.coins-1)
      p.lostCoin=false;p.coinLoss=48
      p.coinLeft=r.panelPhase;p.coinStart=r.coinPhase
    }
    rememberMotion(p)
    if((r.road.pipes||r.rivals)&&!p.bump){
      const turn=(p.mirror?-1:1)*(Number(!!(p.held&RIGHT))-Number(!!(p.held&LEFT)))
      // $10C4 holds the buttons in the high byte and new edges below.
      const pad=(p.held&GAS?128:0)|(p.held&BRAKE?64:0)|(turn>0?1:turn<0?2:0)
      p.pipePad=pad<<8|pad&~(p.pipePad>>8)
    }
    if(!early)interact(r,p,keys,false)
    p.lastBoost=!!p.mushroom&&p.boost===1
    p.coastingIn=!(p.held&GAS)
    if(p.bot!=null){
      if(p.rivalStar){
        p.star=starStep(p.star,p.n,r.tick+337)
        if(!p.star){p.rivalStar=false;p.starView=null}
        else if(p.cpuStart)p.starView=(r.tick+337)&7
      }
      if(p.cpuStart)steerOpponent(p,r)
      else followRoute(p,r,keys)
      if(r.fish||r.road.pipes)r.road.updateZone?.(p)
    }
    else drive(p,keys,r.road,r.settings.cc,r.rivals?()=>collect(r,p,true):undefined)
    // The original GP rivals do not roll a player's item panel.
    // Custom pools keep their LAN roulette even during zone steering.
    if(!theft&&!(r.rivals&&p.bot!=null&&p.driver<8))collect(r,p)
    if(p.breakIndex!=null){
      r.road.hitBlock(p.breakIndex)
      p.breakIndex=null
    }
    if(p.rescue||p.water||p.waterExit||r.road.arena)continue
    advanceLap(r,p,previousY,before)
  }
  if(theft)for(const p of r.players)if(active(p)&&p.online)collect(r,p)
  const decided=r.duel&&!r.players.some(p=>p.dnf)&&r.players.some(p=>p.finish!=null)
  if(decided)finishContact(r)
  else contacts(r)
  for(const p of r.players)if(p.online&&!p.dnf&&p.finish==null)wheels(p,r.tick)
  if(decided)return decideMatch(r)
  if(r.starMusic?.active&&!r.players.some(p=>active(p)&&p.online&&p.star)){
    r.starMusic={tick:r.tick,delay:6,active:false}
  }
  updateItemHud(r)
  let rank=0
  const gp=r.settings.mode==='cup'&&r.players.length===8&&r.road.art?.navigation&&r.road.updateZone
  const compare=r.road.arena?(a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||b.hits-a.hits:gp||r.duel?cupOrder(r):order
  const sorted=r.players.slice().sort(compare)
  sorted.forEach((p,i)=>{
    if(gp||r.duel||!i||compare(p,sorted[i-1]))rank=i+1
    p.rank=p.dnf?null:rank
  })
  // $80:A353 selects one rival per tick, after sector promotions.
  if(gp){
    const spec=opponents[Math.min(2,r.settings.cc)]
    const pace=r.settings.cc>2?null:r.road.art.navigation.pace
    for(const bot of r.players){
      if(bot.cpuStart&&active(bot)&&(r.queue.mask&1<<(bot.n-1)))bot.force=cpuForce(bot,spec,pace)
    }
    rivalAttacks(r)
    const p=r.players[(337+r.tick)&7]
    if(p.cpuStart&&active(p)&&r.queue.style)p.cpuStyle=cpuStyle(p,r,sorted)
  }
  r.done=r.tick>=r.end||!sorted.some(active)
}
export function results(players){
  const humans=players.filter(p=>p.bot==null)
  const places=Array.from({length:players.length},()=>[])
  for(const p of players)if(!p.dnf)places[p.rank-1].push(p.id)
  return {participants:humans.map(p=>p.id),places,dnfIds:humans.filter(p=>p.dnf).map(p=>p.id)}
}
export {resetKart}
