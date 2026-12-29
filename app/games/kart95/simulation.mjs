import {roadProfile} from './pack-rules.mjs'
import {openingGrid,gridLoad,gridBudget} from './grid-budget.mjs'
import {beachOverrun} from './display-load.mjs'
import {planRecovery,moveRecovery} from '../../public/kart95/rescue.js'
import {unit,rivalRamp,scale,turnUnit,integrate,vector,recoilSpeed,reflectWall,rebound,recover,collide,flatten,pipeContact,moleContact,plantContact,kartOverlap} from '../../public/kart95/physics.js'
import {course,angle,raceTime,clockLimit,pickups,advanceDriver,starIce,beginCoinStep,resetKart,cancelDrift,LEFT,RIGHT,GAS,BRAKE,FIRE,BACK,classicItems} from '../../public/kart95/track-core.js'
import {opponents,avoidance,gapLimits,rivals} from '../../public/kart95/rules.js'
import {draw} from './random.mjs'
import {circuitContact} from './circuit-actors.mjs'
import {rivalAttacks,starStep} from './rivals.mjs'
import {project,projection} from './projection.mjs'
import {distance,hit,scoreHit,interact,collect,updateItemHud,weapons} from './items.mjs'
import {matchItems,contactOrder} from './match.mjs'
import {makeBlocks,advanceBlocks} from './castle.mjs'
import {makeMoles,advanceMoles} from './moles.mjs'
import {makeSchool,updateSchools,fishContact} from './fish.mjs'
import {restorePoles,strikePole} from './pole-flight.mjs'

export const countdownTicks=art=>art.lightArt?336:180
export const active=p=>!p.eliminated&&p.finish==null&&p.duelAge==null&&!p.dnf
const coasting=p=>p.online&&!p.dnf&&p.gpAge!=null&&(p.gpDecision||p.gpAge<(p.gpCoastTicks??240))

// Solo GP rank-out. The console waits for a new press, even if gas
// was held across the line. The final attempt is spent before the prompt.
export function advanceRankOut(decision,age,pressed){
  if(decision.freezeAt!=null)return
  const last=decision.start===1
  if(last&&age>=264)decision.remaining=0
  const first=last?565:492
  // Snapshots expose whether an edge on the next step is accepted.
  decision.ready=age+1>=first
  if(age<first||!pressed)return
  decision.ready=false
  decision.remaining=decision.start-1
  decision.freezeAt=age+(last?42:72)
}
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
export function createRace(roster,settings,transitionSeed,retry=false,options={}){
  const road=course(settings.track,settings.mirror,settings.mode)
  const grid=road.art?.start
  const {rules,arenaRev}=roadProfile(road)
  const pair=road.arena&&roster.length===2&&roster.every(p=>p.bot==null)&&rules.battleGrid[Number(road.art.id.slice(4))-20]
  const timeTrial=settings.mode==='trial'&&roster.length===1
  const grandPrix=grid&&!road.arena&&settings.mode==='cup'&&roster.length===8
  const match=settings.mode==='race'&&roster.length===2&&!settings.format
  // Scene.asm grid_GP. The pack stores the two narrower VS positions.
  // Recover the alternating GP lanes and preserve the original pitch
  // unless the last rows would start beyond the paved straight.
  const staggered=grid&&!road.arena&&!match&&!timeTrial&&(grandPrix||settings.preset)
  const gridPoint=(slot,gap)=>road.world((grid[0]+(slot%2?1.5:-.5)*(grid[2]-grid[0]))/8,
    (grid[1]+16+slot*gap)/8)
  let pitch=24
  if(staggered&&roster.length>8){
    const first=gridPoint(0,pitch),base=road.surface(first.x,first.y)
    const valid=(_,slot)=>{
      const {x,y}=gridPoint(slot,pitch),tile=road.surface(x,y)
      if(tile!==base&&(tile<64||tile>78))return false
      // An adjacent piece of road can also have normal asphalt (e.g.
      // Jungle Ruins 2). Both lanes must lead to the stripe without
      // crossing a wall or a gap between the staggered grid positions.
      const flip=road.mirror?-1:1
      for(let d=0;d<Math.min(slot,2)*pitch;d+=4){
        const surface=road.surface(x,y-d*.4*flip)
        if(surface>=128||surface>=32&&surface<64)return false
      }
      return true
    }
    while(pitch>10&&!roster.every(valid))pitch--
  }
  const setback=staggered||match||timeTrial?5:options.gridOffset?.(road,roster)??5
  const players=roster.map((person,i)=>{
    // Keep network seats stable while moving karts to the previous finishing order.
    const rank=settings.mode==='cup'||settings.mode==='series'?(person.gridRank??(grandPrix?8-i:i+1)):i+1
    const slot=rank-1
    const s=road.arena?i*road.length/roster.length:-setback-Math.floor(slot/3)*5,side=road.arena?0:(slot%3-1)*4.5*(road.mirror?-1:1)
    let pos=road.safe(s,side,road.arena&&!pair)
    if(road.art.grid){
      const seats=road.art.grid
      let [x,y]=seats[slot%seats.length]
      if(road.arena){
        pos={...road.world(x,y),dir:Math.atan2((64-y)*(road.mirror?-1:1),64-x)}
      }else{
        // Fit all twelve karts between the first and eighth native grid rows.
        if(roster.length>8)y=seats[0][1]+slot*(seats[7][1]-seats[0][1])/(roster.length-1)
        const xy=road.world(x,y)
        const where=road.locate({...xy,s:0,side:23})
        pos={...xy,s:Math.min(-.001,where.s),side:where.side,dir:(road.mirror?1:-1)*Math.PI/2}
      }
    }
    if(pair){
      const xy=road.world(pair[i*2]/8,pair[i*2+1]/8)
      pos={...xy,dir:(road.mirror?-1:1)*(i?1:-1)*Math.PI/2}
    }
    // $81:903C places eight GP entries in alternating lanes 24 map
    // pixels apart. The first human starts last in the opening heat.

    if(staggered){
      const xy=gridPoint(slot,pitch)
      const {s:along,side:offsetSide}=road.locate({...xy,s:0,side:23})
      pos={...xy,s:Math.min(-.001,along),side:offsetSide,dir:(road.mirror?1:-1)*Math.PI/2}
    }
    if(grid&&!road.arena&&(timeTrial||match)){
      const xy=road.world(grid[i*2]/8,grid[1]/8)
      const {s:along,side:offset}=road.locate({...xy,s:0,side:23})
      pos={...xy,s:Math.min(-.001,along),side:offset,dir:(road.mirror?1:-1)*Math.PI/2}
    }
    // Live LAN bots submit pad input even with the SNES rule preset.
    // Only the standalone reference core uses the recorded CPU movement.
    const cpu=options.modern&&person.bot!=null?{padBot:true}:!options.modern&&grandPrix&&i>0&&person.bot!=null&&road.bearing?{cpuStart:true,cpuTarget:0,cpuStyle:0}:null
    return {...person,...cpu,n:i+1,s,side,...pos,heading:pos.dir,v:0,turn:0,coins:road.arena||settings.mode==='trial'?0:settings.mode==='race'&&roster.length===2?3:Math.min(5,2+Math.floor(slot/2)),item:0,held:0,
      mirror:!!settings.mirror,driftTurbo:settings.driftTurbo!==false,drift:false,driftDir:0,charge:0,spark:0,turbo:0,turboLevel:0,
      boost:0,spin:0,air:0,shield:0,rescue:0,rank:person.dnf?null:rank,gridRank:rank,finish:null,gate:0,linePass:-1,lap:0,last:0,splits:[],best:0,hits:0,seq:0}
  })
  // The trial clock saturates, but the driver can still complete the run.
  const balloons=road.arena&&settings.balloons===true
  if(balloons)for(const p of players)p.balloons=3
  const end=options.deadline?.(road,balloons,timeTrial,settings)??null
  if(road.gba&&timeTrial)players[0].gbaTrial=true
  const schoolClass=grandPrix&&players[1].bot!=null&&settings.enabled===classicItems?settings.cc:undefined
  const r={road,settings,players,fish:makeSchool(road,settings.mode==='trial',schoolClass,transitionSeed,retry),pickups:settings.mode==='trial'?[]:pickups(road,settings.enabled),objects:[],tick:-countdownTicks(road.art),end,done:false}
  // $10C2 first changes on an odd frame after the grid is set up.
  r.firstRev=road.arena?arenaRev:settings.mode==='cup'?-335:timeTrial?-323:-317
  // GP starts on field 337. The time trial phase would delay ice changes.
  r.blockPhase=settings.mode==='cup'?337&7:match&&road.art.matchClock?road.art.matchClock&7:road.art.blockPhase||0
  if(pair&&balloons)r.matchOrder=3
  if(match&&!road.arena){
    r.matchOrder=3
    r.duel=!!(road.art.finish&&road.bearing&&roster.every(p=>p.bot==null))
    if(r.duel)players[1].hudPort=1
    r.objects=matchItems(road,settings.enabled)
  }
  // A fresh start chooses one game seed. Only the server advances it.
  r.itemRandom={seed:r.fish?.shared?r.fish.seed:options.seed??Math.floor(Math.random()*65536)}
  if(!options.modern&&grandPrix&&settings.enabled===classicItems&&road.bearing&&players[0].bot==null&&
     players.some(p=>p.bot!=null&&p.driver<8)){
    r.rivals={wait:0,action:0,cool:0,id:0,roll:0,angles:[0,0]}
  }
  // Match and Battle share six slots ($80:F15C). Larger LAN grids
  // and custom inventories keep their own projectile lifetime rules.
  if((match||pair)&&settings.enabled===classicItems){
    r.itemSlots={capacity:6,positions:[]}
    for(const o of r.objects)r.itemSlots.positions[o.slot]=[o.px,o.py]
  }
  // By the end of the countdown the solo viewport is already sorted
  // from back to front, including the neighbour behind the driver.
  if(grandPrix&&players.slice(1).every(p=>p.cpuStart)){
    const order=players.slice().sort((a,b)=>b.gridRank-a.gridRank).map(p=>p.n)
    const q=players[order[order.indexOf(1)-1]-1]
    const distance=q?recoilSpeed(Math.round((q.x-players[0].x)/.4),Math.round((q.y-players[0].y)/.4)):65535
    r.views=[{order,list:order,distance}]
  }else if(grandPrix&&players[0].bot==null&&players[1].bot==null&&players.slice(2).every(p=>p.cpuStart)){
    // Port two still sees the previous kart from the countdown until
    // its first neighbour scan. Each camera owns its own mutable list.
    const gridOrder=players.slice().sort((a,b)=>b.gridRank-a.gridRank)
    r.views=players.slice(0,2).map(p=>{
      const order=gridOrder.map(q=>q.n)
      const q=gridOrder[order.indexOf(p.n)-1]
      const distance=q?recoilSpeed(Math.round((q.x-p.x)/.4),Math.round((q.y-p.y)/.4)):65535
      return {order,list:order,q,distance}
    })
  }
  r.panelPhase=0;r.coinPhase=match&&road.art.matchClock===336?1:0
  if(settings.enabled===0)road.syncPanels?.('',false)
  if(road.pipes)for(const p of players){road.updateZone?.(p);p.pipeSector=road.pipeSector(p.zone)}
  r.moles=makeMoles(road,settings.cc,retry?transitionSeed:undefined)
  if(r.moles?.shared)r.itemRandom.seed=r.moles.seed
  if(road.castle)r.castle=makeBlocks()
  else if(settings.mode!=='trial'&&[2,6].includes(road.art.objectType)){
    // Four clocks recur along the course. Keep them independent of the
    // item sequence when the GP's projection groups are not present.
    r.stones=makeBlocks()
    r.stoneRandom={seed:0x4975^settings.track}
  }
  if(road.groupAt)for(const p of players){road.updateZone?.(p);p.objectGroup=road.groupAt(p.zone)}
  if(r.fish){
    if(settings.mode==='trial')for(const p of players)if(p.bot==null)p.trialPad=0
    // Classic Koopa Beach 1, solo GP. Alternating inputs at $0020 show
    // the same 8-field cadence as trials, except Peach's 50 cc grid.
    if(r.fish.shared&&!roadProfile(road).extra&&players.slice(1).every(p=>p.cpuStart)
      &&!(settings.cc===0&&players[0].driver===1))players[0].trialPad=0
    updateSchools(r)
  }
  return r
}
// Pole.asm down_dossun and Sub_sound.asm sound_zusin. Choose the closest
// audible impact for each listener, using the original projected size.
function recordStomps(r,objects){
  if(r.tick<0)return
  for(const p of r.players){
    const flip=p.mirror?-1:1,axes=projection(Math.round(p.dir*flip/turnUnit)+16384)
    let size=0
    for(const o of objects){
      const dx=o.x-p.x,dy=(o.y-p.y)*flip
      // Repeated animation slots can also land across the course.
      const d2=dx*dx+dy*dy
      if(d2>90*90)continue
      const s=project(axes,Math.round(dx*10),Math.round(dy*10))[0]
      // The projection alone rejects close impacts just behind the kart.
      // Keep those audible and use the distant sample at the edge of earshot.
      if(s>=64&&s<320)size=Math.max(size,s)
      else if(d2<=16*16)size=Math.max(size,160)
      else if(s<64)size=Math.max(size,64)
    }
    if(!size)continue
    p.stompTick=r.tick
    p.stompSound=size>=160?'stompNear':size>=96?'stompMid':'stompFar'
  }
}
// $81:82E8 / $81:8328 swap just the first inverted pair per list.
// $81:9751 / $81:9777 then test consecutive sprites in either view.
// Use the last projected positions even when rendering runs at 120 Hz.
// The sprite list for the winner uses the pre-orbit angle on the
// transition field, then follows the preceding camera register.
function spriteYaw(human,index){
  if(human.gpAge>=2&&human.rank===1){
    if(human.gpAge===2)return human.camera[3]+(human.cameraBias??192)
    return human.camera[2]
  }
  return (human.camera?.[3]??192)-(index?192:0)
}
const gridClip=new Map([
  [0,{2:[-404,-74],4:[-918,-60],6:[-1598,-25]}],
  [-32,{3:[-729,-67],5:[-1309,-38],7:[-1523,-71]}],
  [-36,{3:[-824,-40],5:[-1195,-60],7:[-2413,36]}],
  [32,{3:[-784,-46],5:[-1466,-9],7:[-2495,47]}],
  [36,{3:[-753,-64],5:[-1170,-64]}]
])
// Fixed lower-screen DSP setup ($7E..$92), in quarter pixels.
const mapDepth=y=>8704-Math.sin(0x2a00*turnUnit)*(y+2048-3936)
function sortProjected(order,sizes){
  for(let i=1;i<order.length;i++){
    const a=order[i-1],b=order[i]
    if(sizes[a]<sizes[b]){order[i-1]=b;order[i]=a;break}
  }
}
function projectGrid(r,view,index,x,y,flip,quarter){
  const human=r.players[index]
  const axes=projection(spriteYaw(human,index))
  const scales=view.scales??=new Uint16Array(11)
  const rows=view.rows??=new Int16Array(9),cols=view.cols??=new Int16Array(9)
  // Weapons occupy entries in the same list. A swap with a weapon can
  // delay a kart swap. $81:B20C skips weapons only when choosing a rival.
  const list=view.order??=r.players.map(q=>q.n)
  const previous=view.list?.[view.list.indexOf(human.n)-1]
  const slots=view.slots??=[]
  let weaponTail
  if(r.rivals)for(let slot=0;slot<2;slot++){
    const id=9+slot,o=r.objects.find(obj=>obj.slot===slot&&obj.life)
    if(slots[slot]!==o){
      if(slots[slot])list.splice(list.indexOf(id),1)
      // $80:F1DC passes the owner to $C279 / $C267. Both sprite
      // lists link the new weapon immediately after its thrower.
      if(o)list.splice(list.indexOf(o.owner)+1,0,id)
      slots[slot]=o
    }
    if(!o)continue
    // $80:C7F2 projects the position before the object's own movement.
    const px=o.previousX??o.x,py=o.previousY??o.y
    // Only the active viewport clears the slot's scale at spawn.
    if(o.age){
      const projection=project(axes,quarter(px)-x,quarter(py*flip)-y,(o.viewLift||0)>>6)
      scales[id]=projection[0]
      if(r.castle)weaponTail=projection
    }
    else if(index)scales[id]=0
  }
  for(const q of r.players){
    // The compressed kart enters the list at $EC instead of $108.
    // The last compressed projection survives until the first free step.
    if(q===human&&!human.gpFixed){scales[q.n]=q.crush?.phase?236:264;continue}
    // $80:C70D updates clipped karts once per eight race ticks at
    // integer positions and retains the last on-screen coordinates.
    const clipped=scales[q.n]>=512
    if(clipped&&((r.tick+336)&7)!==q.n-1)continue
    const mask=clipped?-4:-1
    const [size,col,row]=project(axes,(quarter(q.x)&mask)-x,(quarter(q.y*flip)&mask)-y)
    scales[q.n]=size
    if(!clipped){
      // A kart already clipped at the start keeps the last coordinates
      // from the countdown pan. These are relative grid slots measured
      // before the first movement.
      if(!r.tick&&!index&&size>=512&&q.gridRank>human.gridRank){
        const gap=q.gridRank-human.gridRank
        const dx=Math.round((q.x-human.x)/.4)
        const pan=gridClip.get(dx)?.[gap]
        if(pan){[cols[q.n],rows[q.n]]=pan;continue}
      }
      // $80:C91C / $C947. DSP-1 command 00 subtracts the prior lift
      // from the screen row only. Depth sorting keeps the ground scale.
      // $C87D rejects off-screen entries before applying height.
      const drawn=size<768&&row>=-288&&row< -96&&col>=-272&&col<16
      const lift=drawn?(q.inLift||0)*size>>14:0
      rows[q.n]=row+index*112-lift
      cols[q.n]=col
    }
  }
  for(let j=1;j<list.length;j++){
    const a=list[j-1],b=list[j]
    if(scales[a]<scales[b]){list[j-1]=b;list[j]=a;break}
  }
  view.list=list.length===8?list:list.filter(n=>n<9)
  const links=view.links??=new Uint8Array(9*9)
  links.fill(0)
  for(let j=1;j<list.length;j++){
    const a=list[j-1],b=list[j]
    if(a<9&&b<9)links[Math.min(a,b)*9+Math.max(a,b)]=a<b?1:2
  }
  // $80:AECF calls $AF5F with Y=0 when the sprite list has no
  // preceding kart. $18/$1C then hold scale and column from the
  // tail of the merged kart and track-object projection lists.
  if(r.fish?.shared&&index===0){
    // Approximate the fish update order separately from the live display
    // order. Simultaneous jumps share the random stream. The first rival
    // slot latches the preceding projection, traversed far to near.
    const trap=r.objects.find(o=>o.rival&&o.slot===0&&o.throwing)
    if(trap!==view.trap){
      view.trap=trap
      r.fish.order=trap?view.priorSchool?.slice().reverse():undefined
    }
    if(view.school)(view.priorSchool??=new Uint8Array(4)).set(view.school)
    const sizes=r.fish.objects.map(o=>project(axes,(o.x>>6)-2048-x,(o.y>>6)-2048-y)[0])
    sortProjected(view.school??=[0,3,2,1],sizes)
  }
  // The lower list ($C4) decides the draw order for simultaneous
  // block starts. After switching back to the map the last projected
  // scales at slot + $0E still drive one adjacent swap per field.
  if(r.castle&&index===0&&r.views.length===1&&human.camera){
    const age=r.tick-r.rivals?.tick
    if(r.rivals?.fired===10&&age>=4&&age<=183){
      const group=view.rearGroup??r.road.rearGroupAt(human.zone)
      const rear=age===183?null:projection(human.camera[2]+32768)
      view.blockSizes=r.road.groupObjects(group).map(o=>rear
        ?project(rear,quarter(o.x)-x,quarter(o.y*flip)-y)[0]
        :Math.floor(512*256/mapDepth(quarter(o.y*flip))))
    }
    if(view.blockSizes)sortProjected(view.blockOrder??=[0,3,2,1],view.blockSizes)
  }
  if((r.road.pipes||r.castle||r.road.art.objectType===4&&r.road.groupObjects)&&index===0){
    view.tailObject=null
    const last=view.list.at(-1)
    let size=scales[last],col=last===human.n?-128:cols[last]
    const obstacles=r.castle||r.road.art.objectType===4?r.road.groupObjects(human.objectGroup):r.road.pipes[human.pipeSector]
    for(const o of obstacles){
      const [s,c]=project(axes,quarter(o.x)-x,quarter(o.y*flip)-y)
      if(s<size){size=s;col=c;view.tailObject=o}
    }
    // On castle tracks the last projected weapon can still occupy
    // DSP scratch words $18/$1C even after the list sorts a kart behind it.
    if(weaponTail)[size,col]=weaponTail
    view.tail={x:(size-512)*.4,y:(col-512)*.4*flip,mirror:human.mirror}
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
    const x=human.gpFixed?human.camera[0]:human.x,y=human.gpFixed?human.camera[1]:human.y
    const behind=projectGrid(r,view,index,quarter(human.camera?.[4]??x),quarter((human.camera?.[5]??y)*flip),flip,quarter)
    if(phase===0){
      view.x=pixel(human.camera?.[4]??human.x);view.y=pixel((human.camera?.[5]??human.y)*flip)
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
export const lanes=[[2,4,6],[6,4],[3,5,7],[7,5,3]]
const recovering=p=>p.coinLoss&&p.v>=512*scale&&!p.bump
// A forward throw switches the map to a second DSP viewport. Estimate
// the peak on its first populated field from the two sprite lists. This
// is a workload approximation, independent of host timing and race time.
function rearViewOverrun(r,human){
  if(!r.castle||r.rivals?.fired!==10||r.tick-r.rivals.tick!==3||
     !human.camera||r.objects.filter(o=>o.rival&&o.life).length<2)return false
  const front=r.views[0].scales
  if(r.players.some(q=>q!==human&&front[q.n]<512))return false
  const axes=projection(human.camera[2]+32768),flip=human.mirror?-1:1
  const quarter=v=>Math.floor(10*v+1e-8),x=quarter(human.x),y=quarter(human.y*flip)
  let visible=0,largest=0
  for(const q of r.players){
    if(q===human)continue
    const [size,col,row]=project(axes,quarter(q.x)-x,quarter(q.y*flip)-y)
    if(size>=512)return false
    if(row>=-288&&row< -96&&col>=-272&&col<16){
      largest=Math.max(largest,size)
      visible++
    }
  }
  // Only model the measured dense, mid-distance group. A foreground
  // kart or a large scale outside the viewport is not evidence of a stall.
  return visible>=5&&largest>=96&&largest<128
}
// Estimate the workload of both projection lists before moving the
// karts, independently of display or network speed.
function dualViewLoad(r,p,phase){
  const wasFull=r.queue.rearFull
  const previousBlocks=r.queue.rearBlocks
  const swapping=r.queue.swapping
  r.queue.swapping=false
  r.queue.rearFull=false
  r.queue.rearBlocks=0
  if(phase===1)r.queue.bothInside=false
  if(!p.camera||r.rivals?.fired!==10||
     !(r.objects.length===2||swapping&&r.objects.length===1))return
  const age=r.tick-r.rivals.tick
  const mapSwap=!r.castle&&age===182&&phase===2
  if(!r.objects.every(o=>o.life&&(o.rival||mapSwap&&o.projectile)))return
  const schoolStart=r.fish&&age===3&&phase===2
  const pipes=r.road.pipes?.[p.pipeSector]
  const switching=pipes&&age===3&&phase===2
  const smoke=pipes&&age>=4&&!(phase&1)&&p.skid&&!p.air&&p.lastSteer*p.faceOffset>=6144&&
    r.objects.some(o=>o.carry&&o.throwing)&&r.objects.every(o=>o.kind===9)
  if(!switching&&!smoke&&!schoolStart&&!mapSwap&&(age<4||age>184||!r.castle&&phase!==3))return
  const flip=p.mirror?-1:1,quarter=v=>Math.floor(10*v+1e-8)
  const x=quarter(p.x),y=quarter(p.y*flip)
  const rivals=r.players.slice(1)
  const nearest=Math.min(...rivals.map(q=>Math.hypot(q.x-p.x,q.y-p.y)))/.4
  function view(back){
    const axes=projection(p.camera[2]+(back?32768:0))
    const group=back?r.views[0].rearGroup:p.objectGroup
    let visible=0,inner=0,medium=0,large=0,weapons=0,blocks=0,inside=0,fullBlocks=0,projected=0
    let nearProjection=false
    const anchors=r.castle?r.road.groupObjects(group):(switching||smoke)?pipes:r.swimmers?.[p.sector]??[]
    for(const o of [...rivals,...r.objects,...anchors]){
      const [size,col,line]=project(axes,quarter(o.x)-x,quarter(o.y*flip)-y)
      // The projection pass visits off-screen columns before clipping.
      if(size<512)projected++
      // Include near sprites at least a tile inside the vertical range,
      // even when a later horizontal clip will drop them.
      if(size>=320&&size<512&&line>=-288&&line<=-104)nearProjection=true
      if(size>=768||col< -272||col>=16||line< -288||line>=-96)continue
      visible++
      if(col>=-264&&col<8)inner++
      if(size>=128)medium++
      if(size>=256)large++
      if(o.rival||o.projectile){
        weapons++
        if(col>=-256&&col<0)inside++
      }
      if(anchors.includes(o)){
        blocks++
        if(col>=-256&&col<0)fullBlocks++
      }
    }
    return {visible,inner,medium,large,weapons,blocks,inside,fullBlocks,projected,nearProjection}
  }
  const front=view(false)
  const rear=view(true)
  if(switching||smoke){
    // kart-obj.asm Check_backmirror changes the lower viewport on a
    // forward throw. IRQ_5 sets time_checker before Enemy_drive_control
    // on an overloaded switch. The next NMI changes the scan direction,
    // without advancing the simulation or reading the pad again.
    if(switching){
      if(front.blocks>=3&&rear.medium>=2&&rear.weapons&&
         (rear.visible>=6&&rivals.some(q=>q.rampZ>0)||p.spin&&rear.weapons===2))return {delay:true}
      return
    }
    // Estimate the shorter interruptions during a sustained skid. With
    // both fireballs on screen the forward scan can miss its last two
    // steering jobs, or only the following driving-style update.
    if(front.weapons&&rear.weapons&&rear.blocks>=2){
      if(phase===0&&front.visible>=3&&rear.visible>=6&&rear.medium)return {slots:1}
      if(phase===2&&rear.visible>=7&&Math.abs(p.faceOffset)>=8192)return {style:false}
    }
    return
  }
  if(!r.castle){
    // Rear-to-map IRQ estimate. With weapons on both screens and a
    // crowded rear list, use sprite sizes to distinguish the measured
    // cutoffs at $80:B05A (last speed job) and $80:B085 (preceding job).
    if(mapSwap&&front.medium>=2&&rear.visible>=6&&front.weapons&&rear.weapons){
      if(rear.medium)return {style:false}
      // Estimate extra edge work only for a partially clipped kart.
      // Use the latched column, excluding slivers narrower than a
      // quarter of the scaled sprite. This is a timing approximation.
      const {cols,scales}=r.views[0]
      const clipped=rivals.some(q=>{
        const size=scales[q.n],edge=Math.min(cols[q.n]+256,-cols[q.n])
        return size>=128&&size<512&&edge>=size>>5&&edge<=size>>3
      })
      if(clipped)return {slots:2}
    }
    // Estimate a lost final steering job when the second viewport
    // first projects a crowded school, or both lists are busy during
    // a rival's evasive jump. The scan direction selects the last job.
    if(schoolStart&&!front.visible&&rear.blocks&&rear.weapons&&rear.visible>=5)return {slots:2}
    if(phase===3&&front.medium&&rear.large&&rear.visible>=6&&front.weapons&&rear.weapons)
      return {jumpCheck:true}
    return
  }
  r.queue.rearBlocks=rear.blocks
  // Both screens are still busy as a central block enters the foreground.
  // Estimate the scale transition from the pending displacement, before
  // dispatching the next lane. No simulation step or input is repeated.
  // The short lane and the airborne path have a different budget.
  if(phase!==1&&!p.inLift&&!p.rampZ&&!p.shellSpin&&front.blocks>=3&&rear.visible>=4){
    const axes=projection(p.camera[2])
    for(const o of r.road.groupObjects(p.objectGroup)){
      const bx=quarter(o.x),by=quarter(o.y*flip)
      const [size,col]=project(axes,bx-x,by-y)
      if(size<256||size>=320||Math.abs(col+128)>=32)continue
      const [next]=project(axes,bx-quarter(p.x+p.dx*unit),by-quarter((p.y+p.dy*unit)*flip))
      if(next>=320)return {delay:true,early:true}
    }
  }
  // During a close spin the block group can cross the blind spot
  // between the two views. Keep the pending redraw when one fireball
  // expires before the group has finished entering the forward view.
  if(p.shellSpin&&nearest<32&&rear.large){
    if(swapping){
      if(phase===0&&front.blocks>=3&&rear.visible>=4||
         phase===3&&front.blocks===4&&Math.round(nearest)<=16)return {delay:true}
      r.queue.swapping=true
      if(phase===2&&front.blocks===3&&front.medium>=4)return {slots:2}
      if(phase===3&&front.blocks===3&&nearest<8)return {slots:2}
      return
    }
    // The short reverse lane can be completely preempted while both
    // foreground objects and the rear block row are still projected.
    if(phase===1&&front.visible===2&&front.medium===2&&front.weapons&&
       rear.blocks===3&&rear.medium>=4&&!rear.weapons)return {slots:0}
    if(phase===3&&!front.weapons&&!rear.weapons&&rear.blocks&&rear.blocks<previousBlocks){
      r.queue.swapping=true
      return {delay:true}
    }
  }
  if(r.objects.length!==2)return
  // Sample the unclipped weapon centres on the short reverse scan.
  // The margin for a partially visible sprite does not count here.
  if(phase===1)r.queue.bothInside=front.inside===2
  if(!p.shellSpin){
    // On a banked ascent the lower screen can still be projecting the
    // preceding block row. Upright jumps retain the ordinary lane.
    const bankedRise=p.lean&&p.rampZ>p.inLift&&p.rampZ<5*256
    if(phase===0&&bankedRise&&front.weapons&&rear.projected>10&&rear.weapons&&front.blocks===4&&
       (front.nearProjection&&!rear.blocks||rear.blocks>=2&&!rear.fullBlocks))return {slots:1}
    if(phase===3&&p.inLift&&!p.rampZ&&rear.visible>=10&&front.blocks===4&&rear.blocks===4)
      return {style:false}
    // Estimate congestion when both the simulation and display are on
    // the long forward scan. The lane without a style job can finish,
    // but filling the foreground can push the next scan back a field.
    const styleSeat=(337+r.tick)&7
    if(!(styleSeat&1)&&!(phase&1)&&front.medium>=5&&rear.medium>=5&&
       rear.weapons&&front.visible>=7&&nearest<32){
      if(phase===2)return {slots:rear.visible>=8?1:2}
      if(styleSeat)return {slots:1}
      if(front.large>=5)return {delay:true}
    }
    // Clipping the forward block row with both weapons in a full rear
    // view can repeat a field. On release from contact even off-screen
    // projections can consume the time for the final style dispatch.
    if(phase===3&&rear.visible>=10&&rear.weapons===2&&front.medium>=4&&
       front.blocks-front.fullBlocks>=2)return {delay:true}
    if(phase===2&&p.contactLock===1&&rear.projected>=12&&rear.weapons)return {style:false}
    // The map swap starts on the last rear field and finishes after
    // the lower list has been re-sorted. A simultaneous ramp landing
    // also consumes time normally available for the final lane job.
    const flying=rivals.filter(q=>q.rampZ>0&&q.cpuRamp!=null)
    const landing=flying.length>=2&&flying.some(q=>q.rampZ+q.cpuRamp-26<0)
    const switching=age>=182&&r.objects.every(o=>!o.rolling)
    // On a simultaneous landing a kart within one tile of the viewport
    // edge costs more than one visible only in the outer clipping margin.
    if(landing&&phase===0&&rear.visible>10&&rear.weapons===2)return {slots:rear.inner>10?1:2}
    if(front.blocks===4&&rear.blocks===4&&rear.weapons===2){
      if(phase===0&&rear.fullBlocks===4&&rear.large===4&&rear.medium===4)return {slots:2}
      if(phase===3&&rear.medium>4&&rear.large>=2)return {style:false}
    }
    if(phase===0&&switching&&front.medium>=4&&front.blocks===4)return {slots:1}
    if(landing&&(phase===0&&rear.visible>=8&&front.large||
                 phase===3&&switching&&front.blocks===4))return {slots:2}
    if(phase===3&&rear.visible>=8&&front.medium>=4&&flying.length>=2&&
       rivals.some(q=>q.inLift&&!q.rampZ))return {style:false}
    // Both groups become fully visible on the same display scan.
    if(phase===0&&front.blocks===4&&rear.blocks===4&&previousBlocks<4&&
       rear.visible>=8&&front.weapons&&rear.weapons)return {slots:2}
    return
  }
  // During a shell turn the dense block group switches viewports.
  // A full front list leaves one job pending. The rear scan can
  // instead run into the next display interval as the blocks leave.
  if(phase===3&&rear.weapons===2&&front.blocks===4&&!rear.blocks&&front.large)return {slots:2}
  // The clipped rear row enters first. The front row can then reach
  // the opposite screen edge while the rear row is entirely visible.
  if(rear.blocks===4&&front.weapons&&rear.weapons&&rear.large){
    if(phase===1&&previousBlocks<4&&front.blocks&&rear.fullBlocks<4)return {delay:true}
    if(phase===0&&front.blocks===4&&front.fullBlocks<4&&rear.fullBlocks===4)return {delay:true}
  }
  if(phase===0&&front.visible>=10&&rear.large>=2&&rear.weapons===2)return {slots:2}
  if(phase===2&&rear.visible>=9&&rear.medium>=2&&rear.weapons===2&&front.large&&rear.blocks<previousBlocks)return {delay:true}
  if(age>=183||nearest>=64||!front.weapons)return
  // Two overlapping foreground sprites and a full row of blocks can
  // exhaust the field before the even lane. The display then advances
  // one additional field while the simulation counter stays put.
  if(nearest<32&&front.weapons===1&&rear.weapons===1&&front.large&&rear.large){
    if(phase===1&&front.medium>=4&&front.visible>=6&&rear.visible>=7)return {delay:true}
    if(phase===0&&rear.visible>=8&&front.medium>=2&&rear.blocks>previousBlocks)return {delay:true}
    if(phase===0&&rear.visible>=8&&front.medium>=3&&front.visible>=4)return {delay:true}
  }
  // Two weapons reserve two of the ten projection slots. When the
  // remaining list overflows on the forward odd lane, estimate the
  // lost jobs once on entry, not again while the screen stays full.
  if(front.weapons===1&&rear.weapons===1&&front.visible>=6&&rear.visible>8&&rear.large){
    // A sprite only touching the outer margin does not overflow the
    // budget. Fully visible rows after separation need no extra redraw.
    if(rear.visible>10&&rear.inner<=10||
       front.fullBlocks===4&&rear.fullBlocks===4&&rear.visible>=10&&nearest>=32)return
    r.queue.rearFull=wasFull||phase===2
    if(!wasFull&&phase===2){
      // Exceeding even the full ten-entry budget can carry the work
      // into the next display field after both odd scans finish.
      if(rear.visible>10)return {slots:1,defer:2}
      return {slots:2}
    }
  }
  if(front.weapons!==2||nearest>=32||((337+r.tick)&3)<2)return
  if(rear.large<2)return
  if(rear.visible>=8&&rear.weapons===2)return {slots:front.visible>=4?1:2}
  if(rear.visible>=4&&rear.weapons===1&&((337+r.tick)&3)===3){
    // A repeat before dispatch changes the scan direction immediately.
    // With fewer rear projections the next scan loses only its tail.
    if(phase===3&&r.queue.bothInside)return {delay:true,early:true}
    if(phase===0&&rear.projected<=5)return {slots:1}
    return {delay:true}
  }
}
// Meter.asm DMA_meter transfers the upper clock on odd NMIs. Its
// source is filled every other simulation step. A missed transfer
// leaves the old digits intact, even across several physics steps.
// Estimate video repeats separately from the earlier CPU job cutoff.
function updateGridMeter(r){
  const [a,b,c]=r.players
  if(a.bot!=null||b.bot!=null||c?.bot==null){
    delete a.hudClockTick
    return
  }
  const {queue:q,tick}=r
  const extra=roadProfile(r.road).extra
  const meter=q.meter??={delay:0,carry:0,fields:0}
  const elapsed=Math.floor(q.delay+1e-8)
  const repeat=elapsed>meter.delay
  meter.delay=elapsed
  let skipped=meter.carry
  meter.carry=0
  // On the straight Classic grid and on the leading edge of the
  // Horizons coin spray, the overrun takes effect one transfer later.
  // A fading coin does not incur the projection cost of the burst.
  if(repeat&&(!q.load||Math.max(a.coinLoss||0,b.coinLoss||0)>24)){
    if(extra&&q.load&&b.bump===7&&!a.bump){
      // Staggered second impact interrupts the spray. The extra
      // turning work may still spill into the following field.
      meter.carry=Number(q.steered)
      meter.recoil=true
    }else if(q.load&&(extra?q.load<=3:!q.steered))meter.carry=1
    else skipped++
  }
  if(meter.recoil&&!a.bump&&!b.bump){
    // After both racks unlock, two nearly parallel karts keep the
    // projections busy longer than a pair separating at speed.
    meter.recoil=false
    meter.tail=Math.abs(a.v-b.v)<128*scale?6:2
  }else if(meter.tail&&!(--meter.tail&1))skipped++
  // Two overlapping estimates describe the same missed VBlank.
  if(skipped)meter.fields++
  if(!((tick+meter.fields)&1))a.hudClockTick=tick
}

// kart-drive.asm:345-410. The lane depends on the display counter,
// the style slot on the simulation counter. Evaluate the budget after
// movement so both views and all collisions belong to the same step.
function dispatchGrid(r){
  const q=r.queue,nmi=337+r.tick+q.delay
  const load=gridLoad(r,nmi,roadProfile(r.road).extra)
  const {repeat,late,jobs}=(r.policy?.gridBudget??gridBudget)(load)
  const lane=lanes[(nmi+Number(late))&3]
  q.style=jobs>lane.length
  for(const id of lane.slice(0,jobs)){
    const p=r.players[id]
    q.mask|=1<<id
    p.cpuTarget=((r.road.bearing(p)||0)&0xff00)<<16>>16
  }
  q.meter??={}
  q.meter.fields=q.delay
  if(nmi&1)r.players[0].hudClockTick=r.tick
  q.delay+=repeat
}

function planOpponents(r){
  const [a,b,c]=r.players
  const queue=r.queue??={delay:0,load:0}
  queue.pendingJob=null
  if(b.bot==null&&openingGrid(r)&&!queue.gridClosed){
    queue.grid=true
    queue.mask=0
    return
  }
  if(queue.grid){
    queue.grid=false
    queue.gridClosed=true
    queue.meter={delay:queue.delay,fields:queue.delay,carry:0}
    delete queue.padAge
    delete a.hudClockTick
  }
  const phase=(337+r.tick+Math.floor(queue.delay+1e-8))&3
  if(queue.defer&&!--queue.defer)queue.delay++
  let lane=lanes[phase]
  let slots=lane.length,style=true
  // The style job for seat zero has no CPU driver to process.
  if(b.bot!=null&&lane.length===3&&((337+r.tick)&7)&&rearViewOverrun(r,a))queue.delay++
  if(b.bot!=null){
    if(beachOverrun(r,phase))slots--
    const load=dualViewLoad(r,a,phase)
    if(load?.jumpCheck){
      const id=lane.at(-1)
      queue.pendingJob={id,target:r.players[id].cpuTarget}
    }
    if(load?.style===false)style=false
    if(load?.defer)queue.defer=load.defer
    if(load?.early)lane=lanes[(phase+1)&3]
    if(load?.delay)queue.delay++
    if(load?.slots!=null)slots=Math.min(slots,load.slots)
  }
  if(a.bot==null&&b.bot==null&&c.bot!=null){
    // Estimate the dual-view workload from the simulation, never from
    // wall time, a client's frame rate, or replay data. These are rates
    // measured on the opening grids, not a cycle-accurate SNES CPU.
    const extended=roadProfile(r.road).extra
    const first=recovering(a),second=recovering(b)
    const axis=angle(a.dir*(a.mirror?-1:1)+Math.PI/2)
    const inward=axis<0&&angle(b.dir*(b.mirror?-1:1)+Math.PI/2)>0
    const braking=(a.held|b.held)&BRAKE
    // The rack stays centred during recoil. Keep the steering input
    // entering its last locked frame separately from the visible angle.
    if(a.bump===1||b.bump===1)queue.steered=a.bump===b.bump&&!!(a.held&b.held&(LEFT|RIGHT))
    queue.load=first||second?queue.load+1:0
    if(r.settings.cc===2&&first&&second&&!(a.rack||b.rack)){
      // Two overlapping bursts of coin sprites. At 150 cc the two
      // starts leave recoil one step apart, still under launch power.
      // In the Classic starts with two balanced rivals in the odd
      // lane and a slower accelerating P2, the display repeat falls
      // one lane cycle later. This is a grid workload estimate.
      if(a.boost&&b.boost){
        if(r.tick<60&&!extended&&b.profile!==2&&r.players[3]?.profile===0&&r.players[5]?.profile===0)queue.defer=2
        else queue.delay++
      }
      else if(extended)queue.delay+=queue.load<=6?1:.5
      else if(r.tick<60&&phase===2&&queue.load>8&&queue.load<=12){
        // While both coin sprays are visible, the long forward scan
        // loses its last job, and another when P2 has pulled ahead.
        slots=b.v>=768*scale&&a.v<768*scale?1:2
      }
      if(r.tick<60&&!extended&&queue.load>12&&queue.load<=16&&a.v<768*scale&&b.v<768*scale)style=false
    }else if(first&&second){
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
    if(extended&&r.settings.cc===2){
      if(a.bump&&b.bump&&phase===0)slots=1
      if(phase===2&&a.v>512*scale&&b.v>512*scale&&!a.coinLoss&&!b.coinLoss&&r.players.filter(p=>p.linePass>=0).length===1)slots=2
      if(first&&second&&phase===1)slots=1
      if(queue.load&&(a.bump===7||b.bump===7))queue.delay+=.5
    }
  }
  queue.mask=2
  for(let n=0;n<slots;n++)queue.mask|=1<<lane[n]
  queue.style=style&&slots===lane.length
}

// $80:C730 and $80:C89A stop writing the projection scratch words
// for karts at the sprite budget. Weapons still project. With no rear neighbour,
// $80:AF5F reads these words as coordinates through a null pointer.
function projectionTail(r,view,human){
  const flip=human.mirror?-1:1,quarter=x=>Math.floor(x*10+1e-8)
  const axes=projection(spriteYaw(human,0)),x=quarter(human.x),y=quarter(human.y*flip)
  // Fish use 8.8 map coordinates relative to the map origin. Moles
  // and blocks use world anchors. Vertical sprite lift follows the DSP.
  const objects=r.fish
    ?r.fish.objects.map(o=>project(axes,(o.x>>6)-2048-x,(o.y>>6)-2048-y))
    :r.road.groupObjects(human.objectGroup).map(o=>project(axes,quarter(o.x)-x,quarter(o.y*flip)-y))
  // The fish list advances by just one adjacent swap per field. Reuse
  // its latched order even when two fish have already crossed in depth.
  const pending=view.school?Array.from(view.school,i=>objects[i]).reverse():objects.sort((a,b)=>a[0]-b[0])
  // Merge nearby blocks with the kart list in projection order.
  // $1EFC reserves one entry per weapon from the preceding field.
  const limit=10-view.slots.filter(Boolean).length
  let tail,count=0
  function visit(row,weapon=false){
    if(count>=limit&&!weapon)return
    tail=row
    const [size,col,line]=row
    if(count<limit&&size<768&&line>=-288&&line< -96&&col>=-272&&col<16)count++
  }
  for(const id of view.order){
    if(id===human.n||id<=8&&view.scales[id]>=512)continue
    const o=id<=8?r.players[id-1]:view.slots[id-9]
    if(!o)continue
    while(pending.length&&pending.at(-1)[0]>view.scales[id])visit(pending.pop())
    const weapon=id>8
    visit(project(axes,quarter(weapon?o.previousX??o.x:o.x)-x,
      quarter((weapon?o.previousY??o.y:o.y)*flip)-y,weapon?(o.viewLift||0)>>6:0),weapon)
  }
  while(pending.length)visit(pending.pop())
  if(!tail)return view.tail
  return {x:(tail[0]-512)*.4,y:(tail[1]-512)*.4*flip,mirror:human.mirror}
}

// $80:AD96..AF5F. $DA groups the front rivals, then separates the
// four slower grid entries. Gap limits at $80:AF0F use whole map pixels.
export const priority=p=>p.cpuPriority??Math.max(0,p.n-4)
function cpuStyle(p,r,sorted){
  if(p.rivalMini&&p.mini||p.finish!=null)return 24
  const rank=p.rank-1,front=sorted[rank-1],rear=sorted[rank+1],n=priority(p)
  // $80:AE38 leaves X at the kart ahead, including for last place.
  const threshold=gapLimits[(front??p).linePass&7][rank]
  const gap=(a,b)=>{
    const x=q=>Math.floor(512+q.x/.4+1e-8),y=q=>Math.floor(512+q.y*(q.mirror?-1:1)/.4+1e-8)
    return recoilSpeed(x(a)-x(b),y(a)-y(b))
  }
  // $80:AECF uses the latched distance of the preceding screen entry.
  const behindHuman=()=>{
    const view=r.views?.[front.n-1]
    if(view&&!view.back){
      // Ghost Valley projects its markers in order 0,3,2,1. With no
      // rear neighbour $80:AF5F reads the last projection at $18/$1C.
      // On plant tracks the previous sort selects the object, but the
      // scratch coordinates already reflect the current camera.
      const type=r.road.art.objectType
      const o=type===4?view.tailObject:type===1&&!view.q?r.road.groupObjects?.(front.objectGroup)?.[1]:null
      if(o){
        const flip=front.mirror?-1:1,quarter=x=>Math.floor(x*10+1e-8)
        const [size,col]=project(projection(spriteYaw(front,0)),quarter(o.x)-quarter(front.x),quarter(o.y*flip)-quarter(front.y*flip))
        // The projected column is already in console coordinates.
        return gap(front,{x:(size-512)*.4,y:(col-512)*.4})>=128?8:0
      }
    }
    if(view&&(!view.q||r.road.art.objectType===4)&&!view.back){
      const merged=r.views.length===1&&(r.castle||r.moles||r.fish)
      const tail=merged?projectionTail(r,view,front):view.tail
      if(tail)return gap(front,tail)>=128?8:0
    }
    if(view?.back)return (view.back===p?view.rear:gap(front,view.back))>=128?8:0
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
    // $80:ADFC masks the lap counter before testing zero. On the
    // starting grid $7F selects row seven, so a nearby human in
    // third already changes the leader's style before the line.
    if((p.linePass&7)===0)return 8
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
export function cpuForce(p,spec,pace){
  // As on a human kart, the ramp clears the whole acceleration
  // word only. A 150 cc launch can leave a fraction in the engine.
  if(p.cpuRamp!=null&&!p.cpuSkip)return p.force-Math.floor(p.force)
  if(p.rescue||p.cpuJump)return 0
  if(p.cpuWater)return p.v<124*scale?1:-1
  if(p.cpuPanel)return (p.v>=2017*scale?0:50)+p.force-Math.floor(p.force)
  // A second lock suspends rotation but keeps the active spin brake.
  // The initial lock still uses the engine until the first angular step.
  // Landing restores ordinary throttle for this dispatch even while
  // the kart keeps rotating. The next steering job sees the spin again.
  const landed=p.inCpuRamp!=null&&p.cpuRamp==null
  if(!landed&&p.cpuSpin&&(p.cpuLock==null||p.cpuYaw!==0))return -56
  const speed=Math.floor(p.v/scale+1e-8)
  const bias=priority(p)?[0,4,8,16,0][priority(p)]:[0,-2,-4,-8,-12,-16,-20,-24][p.rank-1]
  if(!pace)return spec.acceleration[Math.min(15,speed>>6)]
  const target=spec.limits[(p.cpuStyle>>1)+(pace[p.zone]??3)]+bias
  if(speed<=target)return spec.acceleration[Math.min(15,speed>>6)]
  // $80:B061 replaces only the integer word. At 150 cc the two
  // $FF acceleration entries leave 15/16 in the fractional byte.
  const prior=p.force||0
  return prior-Math.floor(prior)+[-4,-8,-16,-24][Math.min(3,(speed-target)>>7)]
}
// $80:B70A. The initial spin rate is $2000, but the angle step
// saturates at $1000. CMP leaves carry set on those saturated steps.
function turnHitOpponent(p,flip,heading){
  const rate=p.cpuRate
  let yaw=(p.cpuYaw+p.cpuSpin*Math.min(4096,rate)+Number(rate>=4096))<<16>>16
  if(rate>=256)p.cpuRate-=64
  else if(yaw>=-384&&yaw<384){
    yaw=0
    p.cpuRate=p.cpuSpin=0
  }else yaw-=Math.sign(yaw)*384
  p.cpuYaw=yaw
  p.faceOffset=flip*((heading+yaw)<<16>>16)
  p.heading=p.dir+flip*heading*turnUnit
}

function advanceRivalStar(p,tick){
  if(!p.rivalStar)return
  p.star=starStep(p.star,p.n,tick+337)
  if(!p.star){p.rivalStar=false;p.starView=null}
  else if(p.cpuStart)p.starView=(tick+337)&7
}

// $80:A2E3, AD48, AFBE. GP opponents integrate the previous vector
// every step but take turns sampling the navigation grid and engine table.
function steerOpponent(p,r){
  const {road}=r,i=p.n-1
  const spec=opponents[Math.min(2,r.settings.cc)],flip=p.mirror?-1:1
  const priorLock=p.contactLock
  if(p.contactLock)p.contactLock--
  if(p.rivalMini&&p.mini){
    p.mini=starStep(p.mini,p.n,r.tick+337)
    if(!p.mini)p.rivalMini=false
  }
  const x=p.x,y=p.y,probe=flip*.4
  if(p.rescue){
    const dir=p.dir,heading=p.heading
    if(!--p.rescue){
      // $80:B346 turns $A4 toward the anchor. Ordinary CPU steering
      // uses a separate angle, so the next lift resumes at this one.
      p.cpuLiftDir=p.fall.target.dir
      p.fall=null;p.rescueZ=0
    }else{
      moveRecovery(p,p.rescue+1)
      // During transport Lakitu writes the anchor rotation before
      // the zone steering step. Keep the CPU's separate base angle.
      const frame=p.fall.duration-p.rescue-p.fall.wait
      if(frame<=0||frame>p.fall.turning)p.heading=heading
      p.dir=dir
    }
    road.updateZone(p)
    const pos=road.locate(p)
    p.s=pos.s;p.side=pos.side
    const yaw=Math.round((p.heading*flip+Math.PI/2)/turnUnit)
    const delta=(p.cpuTarget-yaw)<<16>>16
    const change=delta>=-512&&delta<512?delta:Math.sign(delta)*spec.steering[p.cpuStyle+7]
    p.faceOffset=flip*((yaw+change)<<16>>16)
    p.heading=p.dir+p.faceOffset*turnUnit
    if(r.queue.mask&1<<i)p.cpuTarget=((road.bearing(p)||0)&0xff00)<<16>>16
    return
  }
  if(p.cpuWall==null&&!p.cpuJump&&p.cpuRamp==null)passOpponent(r,p)
  else if(!p.cpuWall)delete p.cpuWall
  if(p.cpuJumpPending&&!p.cpuJump){
    p.cpuJumpPending=false
    p.rampZ=1;p.cpuJump=454
  }else if(p.cpuJump&&!p.cpuLock){
    p.rampZ+=p.cpuJump
    p.cpuJump-=26
    if(p.rampZ<=0)p.cpuJump=p.rampZ=0
  }
  p.x+=(p.dx||0)*unit;p.y+=(p.dy||0)*unit
  const previousZone=p.zone
  road.updateZone(p)
  // A rival stopped by an item can spend five seconds in one zone.
  // Count stalled navigation only while steering is actually available.
  p.zoneTicks=p.zone===previousZone&&!p.cpuSpin&&!p.cpuLock&&!p.cpuWall&&p.v<128*scale?(p.zoneTicks||0)+1:0
  const {s,side}=road.locate(p)
  p.s=s;p.side=side
  // A wall first reflects the incoming vector, then applies the same
  // restitution as a human kart. The CPU retains its engine and steering
  // angle for eight further ticks and continues sampling the route.
  let tile=road.surface(p.x,p.y-probe)
  const legacy=r.settings.cc>2||!road.art.navigation.pace
  // A low jumper first tests the wall at its incoming height.
  // A rival high enough to clear the wall keeps its airborne vector.
  // BGcheck skips both the wall test and the saved map address above
  // height 3. After a jump the last tested cell may be many tiles away.
  const above=p.cpuRamp!=null&&p.rampZ>=1024
  if(!above)tile=starIce(p,road,tile,p.y-probe)
  const wall=tile>=128&&!legacy&&!above
  const cell=road.tileIndex(p.x,p.y-probe)
  const jumpDelta=cell-(p.cpuGroundCell??road.tileIndex(x,y-probe))
  if(!above)p.cpuGroundCell=cell
  const recoiling=!!p.cpuWall
  if(!wall&&!legacy&&!p.inCpuJump&&!p.cpuJump&&!p.cpuWall&&!p.cpuLock){
    if(p.cpuWater){
      if(tile!==34&&p.cpuWater>=20){
        delete p.cpuWater
        p.cpuRamp=255;p.v=12*scale
      }else p.cpuWater++
    }else rivalRamp(p,tile,road.art.theme)
  }
  p.cpuWallTicks=wall?(p.cpuWallTicks||0)+1:0
  if(wall){
    if(p.cpuWallTicks===1){p.wallHit=(p.wallHit||0)+1;p.wallMaterial=tile}
    // On the impact tick $5A preempts the decrement of $5E.
    if(priorLock>1)p.contactLock=priorLock
    const vertical=road.surface(p.x,y-probe)>=128
    const horizontal=road.surface(x,p.y-probe)>=128
    p.dx=p.inX;p.dy=p.inY
    // BG_mirror only dispatches a reflection for neighbouring cells.
    // Repeated samples inside this wall have a delta of zero.
    const delta=Math.abs(jumpDelta)
    if(p.cpuWallTicks>8){
      // BGcheck_special replaces the reflection with a one-pixel
      // diagonal until the kart escapes. The exit skips speed_chenge.
      const quadrant=((p.faceOffset||0)*flip>>14)&3
      p.dx=quadrant<2?256:-256
      p.dy=flip*(quadrant===1||quadrant===2?256:-256)
    }else if(p.cpuRamp!=null&&delta!==1&&(delta<127||delta>129)){
      p.recoilX=Math.floor(p.dx/2)
      p.recoilY=flip*Math.floor(p.dy*flip*15/16)
    }else if(p.cpuRamp!=null&&(delta===1||delta===128))reflectWall(p,delta===1)
    else reflectWall(p,vertical,vertical===horizontal)
    if(tile===130||tile===132)p.breakIndex=road.tileIndex(p.x,p.y-probe)
    p.cpuWall=8
    p.cpuReflect=p.cpuWallTicks<=8
    // Apply the reflected vector once. Kart contacts, including a
    // renewed lock, count down before the eight wall steps ($5C).
    if(!p.cpuLock)delete p.cpuLock
  }else if(p.cpuWall){
    if(p.cpuReflect){p.dx=p.recoilX;p.dy=p.recoilY;p.cpuReflect=false}
    if(p.cpuLock)p.cpuLock--
    else p.cpuWall--
  }else if(p.cpuLock)p.cpuLock--
  else{
    const stopped=p.cpuLock===0&&!p.dx&&!p.dy
    delete p.cpuLock
    let speed=Math.max(0,Math.round(p.v/scale*65536)/65536+(p.force||0))
    // $80:B47B. A panel replaces the rival's throttle, but steering
    // stays on the GP navigation grid through the following ramp.
    if(!legacy&&tile===22&&!p.cpuJump&&p.cpuRamp==null)p.cpuPanel=32
    if(p.cpuPanel){
      if(p.cpuRamp!=null)p.cpuPanel=0
      else if(--p.cpuPanel&&speed>=2017)speed=2016+speed%1
    }
    p.v=speed*scale
    // $80:A0AF only writes $A2 when the bearing routine returns
    // carry set (both components zero). The face keeps its own angle.
    // $80:AF8F takes steps of $600 until within $800 of that angle.
    const heading=stopped?0:Math.round((p.heading*flip+Math.PI/2)/turnUnit)
    const face=(p.faceOffset||0)*flip
    const gap=(face-heading)<<16>>16
    if(p.cpuSpin)turnHitOpponent(p,flip,heading)
    else if(gap){
      const yaw=gap>=-2048&&gap<2048?face:(heading+Math.sign(gap)*1536)<<16>>16
      p.heading=p.dir+flip*yaw*turnUnit
    }else{
      const delta=(p.cpuTarget-face)<<16>>16
      const change=delta>=-512&&delta<512?delta:Math.sign(delta)*spec.steering[p.cpuStyle+7]
      p.faceOffset=flip*((face+change)<<16>>16)
      p.heading=p.dir+p.faceOffset*turnUnit
    }
    vector(p,Math.floor(speed))
  }
  if(r.queue.mask&1<<i)p.cpuTarget=((road.bearing(p)||0)&0xff00)<<16>>16
  // The final wall recoil displacement, like a hop or ramp landing,
  // still runs with the hazard check suspended.
  // Check for a void on the next displacement, before hoisting the rival.
  if(!legacy&&!recoiling&&(tile===32||tile===36)&&p.inCpuRamp==null&&p.cpuRamp==null&&!p.inCpuJump&&!p.cpuJump){
    const fall=planRecovery({...p,dir:p.cpuLiftDir??p.dir,dx:0,dy:0},road,tile)
    if(fall){
      p.fall=fall;p.rescue=fall.duration;p.rescueZ=fall.lava?48:1/256
      p.dx=p.dy=p.v=p.force=0
      return
    }
  }
  // The LAN route follower handles ramps, gaps, items and recovery.
  // Packs without zone speeds and 200 cc keep the old cruising handover.
  const cruising=p.v>=spec.limits[(p.cpuStyle>>1)+3]*scale
  const hazard=tile>=128&&legacy||tile<64&&(legacy||tile!==32&&tile!==22&&tile!==36)&&tile!==20&&tile!==26&&tile!==16&&tile!==18&&tile!==28&&tile!==30&&tile!==34&&p.cpuRamp==null
  if(hazard||legacy&&(cruising||tile<64)||p.zoneTicks>300||
     p.item||p.spin||p.rocket||p.mini&&!p.rivalMini||p.crush||p.star&&!p.rivalStar||p.air||p.boost||p.lightning){
    if(p.cpuRamp!=null){
      // A LAN item can transfer control to the general driver mid-jump.
      let z=p.rampZ,v=p.cpuRamp
      p.air=0
      do{p.air++;v-=26;z+=v}while(z>=0)
      p.launch=p.air
    }
    p.cpuStart=false
    p.dir=p.heading;p.faceOffset=0
  }
}
// On imported courses the recorded route also carries the AI over jump gaps.
function followRoute(p,r,keys){
  const {road}=r,before=p.s,side=p.side
  if(p.cpuRamp!=null)rivalRamp(p)
  const drive=r.policy?.drive??advanceDriver
  const recoil=r.settings.preset&&p.bump
  drive(p,keys,road,r.settings.cc)
  // Let the same locked displacement run on route-following rivals.
  if(p.rocket||p.crush||recoil)return
  if(!p.spin&&p.s>0)p.v=Math.max(p.v,5)
  p.rescue=0
  const next=before+p.v*unit/scale
  const lane=p.lineTarget??(((p.n-1)%3-1)*3.1+Math.sin(next/23+p.n)*1.3)*(p.mirror?-1:1)
  const offset=side+(lane-side)*(p.lineTarget==null?.035:.065)
  const pos=road.at(next,offset)
  const t=road.surface(pos.x,pos.y)
  p.side=t>=128||t>=32&&t<64?0:offset
  const target=road.at(next,p.side)
  // A wide grid can meet a tight bend on another tangent. Close the
  // difference gradually so changing to the route never teleports a kart.
  if(p.cpuStart===false||r.settings.preset&&before<0){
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
// Estimate the remaining rotation as the steering rack unwinds. Both
// controllers use this to countersteer without writing to the kart pose.
export function steeringError(p,target){
  const rack=p.rack||0
  const predicted=p.dir+turnUnit*rack*(1+Math.abs(rack)/112)/16
  return angle(Math.atan2(target.y-p.y,target.x-p.x)-predicted)
}
export function approachBend(p,road){
  let bend=0
  for(let i=0;i<42;i+=10){
    bend=Math.max(bend,Math.abs(angle(road.at(p.s+i+18).dir-road.at(p.s+i).dir)))
  }
  return bend
}
export function botKeys(p,r){
  if(r.policy?.planBot)return r.policy.planBot(p,r)
  const {road,tick}=r,level=p.bot
  const limit=17+level*4+r.settings.cc*2
  // When displaced far from the line, approach at a shallow angle instead of
  // repeatedly aiming at a waypoint directly across the same barrier.
  const ahead=Math.max(10+p.v*.5,Math.abs(p.side)*2)
  let target=road.at(p.s+ahead)
  // Leave clearance before a pipe on the ideal line, including on the
  // approach immediately after a rebound. Mirror chooses the same lane.
  if(road.pipes)for(const o of road.pipes[p.pipeSector]){
    if(road.actorEvents?.[road.obstacles.indexOf(o)])continue
    const distance=Math.hypot(o.x-p.x,o.y-p.y)
    if(distance>ahead+8)continue
    const path=road.locate({...o,s:p.s+distance,side:0})
    if(path.s<p.s-1||Math.abs(path.side)>3.2)continue
    const sign=Math.abs(path.side)<.1?(road.mirror?-1:1):-Math.sign(path.side)
    target=road.at(p.s+ahead,sign*4.5)
    break
  }
  const da=steeringError(p,target)
  const bend=approachBend(p,road)
  const speed=Math.max(9,Math.min(limit,8/Math.max(.1,bend),24-Math.abs(da)*10))
  return (Math.abs(da)>.025?(da>0?RIGHT:LEFT):0)|(p.v<speed?GAS:p.v>speed+1?BRAKE:0)|
    (p.item&&(tick+p.n*41)%73===0?FIRE:0)
}
// $81:9820 compares the integer height with four. A normal hop
// never reaches five pixels. Feather flight uses its separate timer.
const clearsKart=p=>p.inCpuJump&&p.inLift>=5*256||p.cpuRamp!=null&&p.rampZ>=5*256||p.air&&!p.hopping&&!(p.rampZ>0&&p.rampZ<5*256)
// $81:9751 and $81:9777 use the list order from the last swap,
// but test the signed scale after movement. Reproject only close pairs.
function contactView(r,view,index,a,b){
  const pair=a.n*9+b.n
  const direction=view.links[pair]
  if(!direction)return 0
  const q=direction===1?b:a,human=r.players[index]
  if(q===human&&!human.gpFixed)return direction
  const clipped=view.scales[q.n]>=512
  let size=view.scales[q.n]
  if(!clipped||((r.tick+337)&7)===q.n-1){
    const axes=projection(spriteYaw(human,index))
    const quarter=x=>Math.floor(x*10+1e-8),mask=clipped?-4:-1,flip=q.mirror?-1:1
    const x=human.gpFixed?human.camera[0]:human.x,y=human.gpFixed?human.camera[1]:human.y
    size=project(axes,(quarter(q.x)&mask)-quarter(x),(quarter(q.y*flip)&mask)-quarter(y*flip))[0]
  }
  return size>=224&&size<32768?direction:0
}
// The solo GP lower screen is the map. $80:CA64 adds -112 to
// command 06's column. $81:9C1D compares the result with -128.
// Camera words $7E..$96 are independent of the player's zoom.
function contactLeft(p,human,yaw,rear=false){
  const flip=p.mirror?-1:1,quarter=x=>Math.floor(x*10+1e-8)
  const dx=quarter(p.x)-quarter(human.x),dy=quarter(p.y*flip)-quarter(human.y*flip)
  const col=project(projection(yaw),dx,dy)[1]
  return rear?col> -128:col< -128
}
function mapLeft(p,r){
  const lower=r.views?.[1],human=r.players[0]
  if(lower)return lower.cols[p.n]<-128
  // A forward throw from behind switches the map to a rear view.
  // The lower screen uses the preceding camera angle for the column.
  const age=r.tick-r.rivals?.tick
  // The final rear column is still used for contact on field 182.
  if(r.rivals?.fired===10&&age>=2&&age<=182&&human.camera)
    return contactLeft(p,human,human.camera[2]+32768,true)
  const x=Math.floor(p.x*10+1e-8),y=Math.floor(p.y*10*(p.mirror?-1:1)+1e-8)
  const depth=mapDepth(y)
  return 512*x< -16*depth
}
function contacts(r,schoolPanels){
  function feedback(a,b){
    r.policy?.items?.passCloud(r,a,b)
    for(const [p,q] of [[a,b],[b,a]]){
      p.kartHit=r.tick
      p.kartSound=q.bot==null?'kartvs':'kartcpu'
      p.hitSide=Math.sign((q.y-p.y)*Math.cos(p.dir)-(q.x-p.x)*Math.sin(p.dir))
    }
  }
  function collideHere(a,b,coins,clock,small,phase){
    if(!collide(a,b,coins,clock,small,phase,r.road.art.theme,!!r.settings.preset))return false
    feedback(a,b)
    return true
  }
  const order=r.matchOrder
  if(order!=null&&(!r.road.arena||!order||(r.tick&1)))r.matchOrder=contactOrder(r)
  weapons(r)
  if(r.looseItems?.length)r.policy.updateDrops(r)
  if(r.fish)updateSchools(r)
  if(schoolPanels)for(const p of schoolPanels)collect(r,p)
  if(r.moles&&!r.moles.shared&&r.tick>0)advanceMoles(r.moles)
  restorePoles(r)
  const gba=r.road.propsAt?.(r.tick)
  const blocks=r.castle||r.stones
  if(blocks?.some(b=>b.phase===3&&b.timer===14))
    recordStomps(r,r.road.obstacles.filter((_,slot)=>{
      const b=blocks[slot&3]
      return b.phase===3&&b.timer===14&&!r.road.obstacles[slot].hidden&&!r.road.actorEvents?.[slot]
    }))
  else if(gba?.some(o=>o.landed))recordStomps(r,gba.filter(o=>o.landed))
  if(r.road.obstacles)for(const p of r.players){
    if(r.road.groupAt&&(r.tick&1))p.objectGroup=r.road.groupAt(p.zone)
    if(r.road.pipes&&(r.tick&1))p.pipeSector=r.road.pipeSector(p.zone)
    if(!active(p)||!p.online||p.bot!=null&&!p.padBot||p.rescue||p.ghost||p.barrel)continue
    if(gba){circuitContact(r,p,gba);continue}
    if(p.star){strikePole(r,p);continue}
    if(p.shield||p.poleUntil>r.tick)continue
    const removed=r.road.actorEvents
    if(r.road.pipes){
      const group=r.settings.preset?r.road.obstacles:r.road.pipes[p.pipeSector]
      pipeContact(p,removed?group.filter(o=>!removed[r.road.obstacles.indexOf(o)]):group)
      continue
    }
    if(r.fish){fishContact(r,p);continue}
    // The four Ghost Valley objects mark the edge without hitting karts.
    if(r.road.art.objectType===1)continue
    const objects=r.settings.preset?r.road.obstacles:r.road.groupObjects?.(p.objectGroup)||r.road.obstacles
    for(const [slot,obj] of objects.entries()){
      if(removed?.[r.road.obstacles.indexOf(obj)])continue
      if(r.moles){
        const mole=r.moles.slots[slot&3]
        if(mole.state!==4||r.moles.shared&&!mole.z&&mole.v>0)continue
      }
      const block=(r.castle||r.stones)?.[slot&3]
      if(obj.hidden||obj.dxRow===7||obj.lift>(r.road.dx?2:0)||block&&(p.crush||p.contactLock||block.z>=1024||p.rocket||p.mega||p.water||p.waterExit||p.feather))continue
      const contact=block||r.settings.mode==='trial'||r.road.groupAt?kartOverlap(p,obj,1):distance(p,obj)<5
      if(contact){
        if(block){
          // Hit.asm ch_dosun / exit_dosun. A falling block crushes.
          // A stationary castle block only pushes back. Map 5 also spins.
          p.lastBlock=slot&3
          if(r.road.art.objectType===6){
            const beforeCoins=p.coins
            if(hit(p,null,r)){
              // hit already deducted up to four coins. Emit exactly this
              // loss, without applying a second debit.
              if(r.looseCoins)r.policy.dropCoins(r,p,Math.min(4,beforeCoins))
              else if(beforeCoins){
                p.scatterAge=0;p.scatterCount=Math.min(4,beforeCoins)
                p.scatterLeft=r.panelPhase;p.scatterStart=r.coinPhase
              }
              p.itemHit=r.tick;p.hitSound='itemspin'
            }
          }else if(block.v<0){
            p.pipeHit=(p.pipeHit||0)+1
            cancelDrift(p);flatten(p,r.tick&1)
          }else pipeContact(p,[obj],true)
        }
        else if(r.moles)moleContact(p,r.moles.shared)
        else if((r.road.groupAt||r.road.dx)&&r.road.art.objectType===4){
          const bump=p.bump
          plantContact(p)
          if(!bump&&p.bump)p.propHit=r.tick
        }
        else if(obj.dxRow===11){
          if(p.air||p.rampZ||p.water||p.spin||p.rocket||p.crush)continue
          cancelDrift(p)
          p.x=obj.x;p.y=obj.y;p.heading=p.dir
          p.dx=p.dy=p.force=p.v=p.slide=p.lean=p.rack=p.turn=p.faceOffset=p.skid=p.boost=0
          p.barrelIn=(p.barrelIn||0)+1
          p.barrel=p.air=1;p.rampZ=486
        }
        else if([2,3,4,5,8,13,14].includes(obj.dxRow))pipeContact(p,[obj],true)
        else if(r.road.dx){
          if(p.air||p.rampZ||p.feather)continue
          if(hit(p,null,r)&&[6,12].includes(obj.dxRow))p.dxFlame=r.tick
        }
        else hit(p)
        break
      }
    }
  }
  const {players}=r
  // A single GP viewport tests adjacent links in projection order. When
  // three karts overlap, the first pair locks out the second contact.
  // Keep the seat order within each pair for the signed overlap test.
  const list=r.views?.length===1&&players.slice(1).every(p=>p.cpuStart)?r.views[0].order:null
  // Boo conceals the kart. It still exchanges momentum and loses coins.
  for(let k=0;k<(list?list.length-1:players.length);k++){
    if(list&&(list[k]>8||list[k+1]>8))continue
    const a=players[list?Math.min(list[k],list[k+1])-1:k]
    const afterLine=coasting(a)&&(!a.gpOut||!a.gpFixed)
    if(!active(a)&&!afterLine&&(!a.cpuStart||a.dnf))continue
    if(!a.online||a.rescue||a.water||a.waterExit&&a.waterZ>=5*256||clearsKart(a))continue
    const first=list?Math.max(list[k],list[k+1])-1:a.n
    for(let i=first;i<(list?first+1:players.length);i++){
      const b=players[i]
      // Only a GP rival can still ram a coasting driver. A finished
      // human cannot impede another LAN player on their final lap.
      // Finished CPU karts still move under zone control and can
      // exchange impulses with each other and the trailing player.
      if(b.dnf||!b.cpuStart&&(afterLine||!active(b)))continue
      if(!b.online||b.rescue||b.water||b.waterExit&&b.waterZ>=5*256||clearsKart(b))continue
      if(a.team&&a.team===b.team&&(a.star||b.star||a.mini||b.mini))continue
      if(a.rocket||b.rocket||a.crush||b.crush)continue
      if((a.mega||b.mega)&&r.policy?.items?.megaContact(r,a,b))continue
      let direction=r.settings.preset&&!b.cpuStart?3:order
      if(b.cpuStart&&r.views?.[0]?.links){
        // $81:9820 checks height before the vertical engine update.
        // A descending kart crossing below five pixels can hit a GP
        // rival on the next step, even when their footprints overlap now.
        if(a.inLift>=5*256||b.inLift>=5*256)continue
        if(!kartOverlap(a,b))continue
        direction=contactView(r,r.views[0],0,a,b)
        if(r.views[1])direction|=contactView(r,r.views[1],1,a,b)
        if(!direction)continue
      }
      if(b.cpuStart&&a.bot==null&&a.n<=2)
        b.screenLeft=contactLeft(b,a,spriteYaw(a,a.n-1))
      if((a.rivalMini||b.rivalMini)&&Math.max(a.contactLock||0,b.contactLock||0)>1)continue
      // A rival's mushroom uses the same signed contact bounds and
      // flattening as lightning, including the projected list order.
      const smallA=a.lightning||a.rivalMini&&a.mini&&a.bot==null
      const smallB=b.lightning||b.rivalMini&&b.mini&&b.bot==null
      if(!!smallA!==!!smallB&&!a.star&&!b.star&&(!a.mini||!b.mini)){
        const small=smallA?a:b,large=small===a?b:a
        if(!small.shield&&kartOverlap(a,b,direction)&&collideHere(a,b,false,null,small,(r.tick+small.n-1)&1))scoreHit(small,large)
        continue
      }
      if((a.star||b.star)&&!a.mini&&!b.mini&&(a.cpuStart&&b.cpuStart||(a.bot==null||a.padBot)&&(b.bot==null||b.padBot||b.cpuStart))){
        if(!kartOverlap(a,b,direction)||a.star&&b.star)continue
        const winner=a.star?a:b,other=a.star?b:a
        // In Balloon Battle the kart contact lock, not the full spin,
        // gates a repeat star ram. The eighth field can hit again.
        if(other.shield||other.balloons==null&&(other.shellSpin||other.shellWait))continue
        if(a.cpuStart)a.mapLeft=mapLeft(a,r)
        if(b.cpuStart)b.mapLeft=mapLeft(b,r)
        if(collideHere(a,b,!r.road.arena,b.cpuStart?337+r.tick:(r.starPhase??r.matchClock??r.road.art.matchClock??0)+r.tick))scoreHit(other,winner)
        continue
      }
      // $81:9B2A distinguishes a small CPU from a small player.
      // The former is deflected and spins without the flattened pose.
      const cpuMini=b.cpuStart&&(b.rivalMini||a.cpuStart&&a.rivalMini)&&!a.star&&!b.star
      if(r.settings.preset){
        // Hit.asm uses the same signed footprint before checking power
        // states. LAN races have no shared sprite visibility list.
        if(!kartOverlap(a,b,direction||3))continue
      }else if(!cpuMini&&(a.mini||b.mini||a.star||b.star)){
        if(a.air||b.air)continue
        if(distance(a,b)>=(a.mini||b.mini?1.6:2.2)**2)continue
      }else if(!kartOverlap(a,b,direction))continue
      if(!cpuMini&&(a.star||b.star||!!a.mini!==!!b.mini)){
        const winner=a.star||!b.star&&b.mini?a:b
        if(hit(winner===a?b:a,winner,r))feedback(a,b)
        continue
      }
      if(a.cpuStart)a.mapLeft=mapLeft(a,r)
      if(b.cpuStart)b.mapLeft=mapLeft(b,r)
      // Equal-mass contacts exchange vectors in projection list order.
      const reverse=direction===2&&b.cpuStart
      if(collideHere(reverse?b:a,reverse?a:b,!r.road.arena)){
        if(cpuMini&&!!a.mini!==!!b.mini){
          const small=a.mini?a:b
          if(!small.cpuSpin){
            small.cpuSpin=(337+r.tick)&1?1:-1
            small.cpuYaw=0
          }
          small.cpuRate=8192
        }
        // A GP kart impact still costs a coin after Lakitu returns
        // the kart. Item immunity is a separate effect.
        for(const p of [a,b])if(!r.road.arena&&!p.cpuStart&&p.coins&&!p.coinLoss){
          const rival=a.cpuStart||b.cpuStart
          if(!p.shield||rival&&p.rescueShield===p.shield)p.lostCoin=true
        }
      }
    }
  }
}
// $80:A01F promotes a kart on entering a higher navigation sector.
// Two karts within the same sector keep their previous order. Unwrap
// the sector number at the line using the existing lap/gate progress.
// p.sector selects the visible fish school and can change before
// ranking. Keep the unwrapped lap progress independent of that index.
export function cupOrder(r){
  const count=r.road.art.navigation.anchors.length
  // Lakitu moves the carried kart after the rivals cross their zones.
  const scan=!r.duel&&r.players[0].rescue?[...r.players.slice(1),r.players[0]]:r.players
  for(const p of scan){
    const stripeCell=r.road.updateZone(p)
    const zone=p.zone??count-1
    // At crossings the nearest point on the driving line can switch
    // branches for any kart. Keep GP standings on the continuous zone
    // sequence. Finish-line crossings are counted separately by advanceLap.
    const lap=!r.duel&&p.raceSector!=null?Math.round((p.raceSector-zone)/count):
      Math.round(p.s/r.road.length-zone/count)
    const sector=zone+lap*count
    // Outside the marked stripe area only a zone change triggers a pass.
    const changed=stripeCell||p.raceSector!==sector
    p.raceSector=sector
    if(r.duel){
      const other=r.players[2-p.n]
      if(changed&&p.rank===2&&sector>other.raceSector&&!other.dnf){
        p.rank=1
        other.rank=2
      }
    }else{
      if(changed)while(p.rank>1){
        const ahead=r.players.find(q=>q.rank===p.rank-1)
        if(!ahead||ahead.finish!=null||ahead.raceSector==null||ahead.raceSector>=sector)break
        ahead.rank++;p.rank--
      }
    }
  }
  if(r.duel)return (a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||a.rank-b.rank
  // kart-bg.asm calls Rank_subroutin in kart order. A kart that
  // drops back into the previous zone cannot retroactively promote
  // an earlier caller. Preserve the resulting order for the SNES grid.
  const lanSort=r.players[1].bot==null&&r.players.slice(2).some(p=>!p.cpuStart)
  return (a,b)=>finishOrder(a,b)||
    (lanSort?b.raceSector-a.raceSector:0)||(a.rank??Infinity)-(b.rank??Infinity)
}
function finishOrder(a,b){
  // Once the clock is full, later crossings share the same displayed
  // time. Only karts crossing on the same step use the distance tie-break.
  return Number(!!a.dnf)-Number(!!b.dnf)||(a.finish??Infinity)-(b.finish??Infinity)||
    (a.finish!=null&&b.finish!=null?a.finishTick-b.finishTick:0)
}
export function order(a,b){
  // Three karts can occupy the same progress coordinate on the grid.
  // Keep the preceding order until a pass, including exact photo ties.
  return finishOrder(a,b)||b.s-a.s||a.rank-b.rank||a.gridRank-b.gridRank||a.n-b.n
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
  const gp=r.settings.mode==='cup'
  const ageKey=gp?'gpAge':'finishAge'
  const age=p[ageKey]=(p[ageKey]??-1)+1
  if(gp){p.inSlip=p.slide||0;p.inFinishPad=p.finishPad??p.pipePad}
  if(!age){
    p.finishTick=r.tick
    cancelDrift(p)
    p.boost=p.snesBoost=p.spin=p.bump=p.impact=p.air=0
    if(!gp)p.slide=p.lean=0
    p.mushroom=p.snesReady=p.kartSpin=p.skidSpin=p.hopping=p.pendingRecoil=false
    delete p.crush
    p.warning=null;p.wrong=false
  }
  const {dir,x,y}=p
  const slip=p.heading-dir
  if(!gp&&age>=185){p.finishX=x;p.finishY=y}
  p.x+=p.dx*unit;p.y+=p.dy*unit
  road.updateZone(p)
  // Finishers outside the advancing places coast with both displacement
  // components damped for 80 fields. Their camera then stops following.
  if(gp&&age>=2&&p.gpOut){
    p.coastingIn=!(p.finishPad&32768)
    p.pipePad=p.finishPad
    if(age<=81){
      const damp=v=>Math.sign(v)*Math.max(0,Math.abs(v)-8)
      p.dx=damp(p.dx);p.dy=damp(p.dy)
    }
    p.v=(Math.round(p.v/scale*65536)/65536%1)*scale
    p.rack=0;p.faceOffset=-p.lean;p.heading=p.dir+p.slide*turnUnit
    if(age===84)p.gpFixed=true
    if(age<=84){
      const yaw=Math.round((dir*flip+Math.PI/2)/turnUnit)+(p.cameraBias??192)
      p.camera=[x,y,p.camera[3],yaw]
    }
    wheels(p,r.tick)
    return
  }
  if(gp&&age===2&&p.rank!==1)p.gpFixed=true
  if(gp&&p.gpLock){
    p.gpLock--
    p.dir+=(flip*(p.rack*flip>>3))*turnUnit
    p.faceOffset=(p.faceOffset-flip*(p.rack*flip>>3))<<16>>16
  }else{
    autoSteer(p,r,flip,dir)
  }
  if(!r.duel)wheels(p,r.tick)
  if(r.duel)p.coastHeading=p.dir+slip
  if(road.pipes&&(r.tick&1))p.pipeSector=road.pipeSector(p.zone)
  // $94 turns on the winner. The other qualified karts drive on
  // while the camera remains at the line.
  if(gp?age<=2||p.rank===1:age<=184){
    const prev=p.camera
    const orbit=age-(gp?2:3)
    const yaw=!gp&&age>=183?prev[3]:Math.round((dir*flip+Math.PI/2)/turnUnit)+
      (orbit<0?p.cameraBias??192:Math.min(32768,orbit*512))
    p.camera=[x,y,prev?.[3]??yaw,yaw]
  }
}

function autoSteer(p,r,flip,dir){
  const target=r.road.bearing(p)>>8<<8
  const heading=Math.round((p.heading*flip+Math.PI/2)/turnUnit)
  const delta=target-heading<<16>>16
  const change=delta>=-512&&delta<512?delta:Math.sign(delta)*opponents[Math.min(2,r.settings.cc)].steering[7]
  const steer=target-Math.round((dir*flip+Math.PI/2)/turnUnit)-(p.rack*flip>>3)<<16>>16
  const turn=steer>=256?1:steer< -256?-1:0
  const gas=Math.round(p.v/scale*65536)/65536+p.force<512
  p.finishPad=(gas?32768:16384)|(turn===1?256:turn===-1?512:0)
  if(p.gpAge!=null)p.lastSteer=0
  integrate(p,r.settings.cc,turn*flip,gas,!gas,true,64)
  p.heading=((heading+change<<16>>16)-16384)*turnUnit*flip
  p.faceOffset=Math.round((p.heading-p.dir)/turnUnit)<<16>>16
}

function rememberMotion(p){
  if(p.cpuStart){
    p.inCpuWall=p.cpuWall
    p.inCpuRamp=p.cpuRamp;p.inCpuSkip=p.cpuSkip;p.inCpuJump=p.cpuJump
    p.inCpuSpin=p.cpuSpin
    if(p.cpuSpin){p.inCpuRate=p.cpuRate;p.inCpuYaw=p.cpuYaw}
  }
  p.inDir=p.dir;p.inFace=p.faceOffset;p.inX=p.dx||0;p.inY=p.dy||0;p.inRack=p.rack||0
  p.inForce=p.force;p.inSpeed=p.v;p.inHeading=p.heading
  // A renewed contact during a coinless spin precedes the new steering input.
  p.inCoinSpin=p.coinSpin;p.inSteer=p.lastSteer
  p.inSkid=p.skid;p.inSlide=p.slide||0;p.inLean=p.lean||0
  // A renewed hit cancels this tick's engine update. Carry the held
  // impulse through the second lock until the first truly free step.
  p.inRecoil=p.holdRecoil||p.pipeSpin||p.impact>1&&p.wallSpin
  p.inShellWait=p.shellWait;p.inBananaWait=p.bananaWait
  p.inLift=p.rampZ||p.hopZ||0
  if(p.shellSpin)p.inShellRate=p.shellRate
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
  // Match Race stops the shared HUD clock after port 1 has advanced it.
  // The actual finish stamps and photo-finish adjustment remain separate.
  const duelClock=raceTime(r.tick+Number(a.finish!=null))
  let winner=a.finish!=null?a:b
  const firstPort=winner // Latched before the photo correction.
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
    if(winner.timedLaps==null)winner.best=Math.min(...winner.splits)
  }
  // Match Race has already selected the camera and music before
  // Goalin_control. LANcade displays the official winner on both clients.
  const presented=r.policy?.correctPhoto?winner:firstPort
  for(const p of r.players){
    p.rank=p===winner?1:2
    p.duelAge=0
    p.duelLead=p===presented
    p.duelWindow=p===firstPort
    p.duelTime=winner.finish
    p.duelClock=duelClock
    p.winnerDriver=presented.driver
    p.wrong=false;p.warning=null
    // Match Race freezes the last visible slot through the result sequence.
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
    if(p.finish==null){
      p.coins=Math.max(0,p.coins-1);p.coinLoss=48
      if(p.hudPort===1)p.hudCoins=p.coins
    }
    p.lostCoin=false
  }
  collect(r,p,true)
  const angle=Math.round((dir*flip+Math.PI/2)/turnUnit)
  const yaw=p.duelLead&&age>=2?angle+Math.min(32768,(age-2)*512):angle+(p.cameraBias??192)
  p.camera=[x,y,p.camera?.[3]??yaw,yaw]
  wheels(p,r.tick)
}

function stripe(road,x,y,previousY){
  const line=road.art.finish,flip=road.mirror?-1:1
  const pixel=v=>Math.round((512+v/.4/(road.art.resolution??1))*256)>>8
  const old=pixel(previousY*flip),now=pixel(y*flip)
  if((old<line[1])===(now<line[1]))return 0
  const column=pixel(x)
  if(column<line[0]||column>=line[0]+line[2])return 0
  return now<line[1]?1:-1
}

// $80:8994 tests the previous and current integer Y against $014A
// within the marked stripe. A reverse pass cancels forward progress
// but never erases a recorded split. $C1 and $F9 start at $7F.
export function advanceLap(r,p,previousY,previousS){
  const {road,tick}=r
  const line=road.art.finish
  const gate=road.length*p.gate/4
  const passed=previousS<gate&&p.s>=gate
  if(line){
    // Transport and the release snap are not driving. Keep reverse
    // crossings and repayment of a backwards pass, but never award a
    // lap or a checkpoint for a LAN rescue, including a crushed kart.
    const carried=r.settings.preset&&(p.rescue||p.rescueCost===2||p.crush?.hoist&&!p.crush.hoist.landed)
    // Keep the quarter gates for rescue placement, independent of lap credit.
    if(!carried&&p.gate%4&&passed)p.gate++
    const pass=stripe(road,p.x,p.y,previousY)
    if(!pass||carried&&pass>0&&p.gate&&p.linePass>=p.lap)return
    // An outside fall on the final approach can already be beyond the
    // stripe's Y without having crossed it. Returning to the grid here
    // must not force another whole lap to pay for a fictitious reverse.
    if(carried&&pass<0&&p.gate&&p.gate%4===0&&p.linePass===p.lap)return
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
  // Preserve the console's raw split totals. A frozen clock only measures
  // part of the crossing lap and none of the laps that follow.
  if(stamp>=clockLimit)p.timedLaps??=p.lap
  else p.best=p.lap?Math.min(p.best,split):split
  p.last=stamp
  if(++p.lap===r.settings.laps&&!r.cutAt){
    p.finish=stamp
    p.finishTick=tick
    r.policy?.afterFinish?.(r,p,tick)
  }
}

// $84:EF00 holds an enlarged digit for eleven fields on a rank
// change. The two window tables are submitted one field before display.
// Keep the clocks on the host so a late spectator sees the same phase.
function rankWindow(p,laps,cup,duel,qualifiers){
  if(!p.rank||p.dnf)return
  p.hudCoins=p.coins
  const age=p.gpAge??p.duelAge
  p.hudRank=p.windowRank??p.rank
  p.rankLarge=p.windowLarge??false
  p.rankInk=p.windowInk??0x0e0e0e
  p.windowRank=p.rank
  if(p.lastPlace==null)p.lastPlace=p.gridRank??p.rank
  if(!p.rankHold&&p.lastPlace!==p.rank){
    p.lastPlace=p.rank
    p.rankHold=11
  }
  p.windowLarge=age!=null||!!p.rankHold
  // Match Race exposes an overtake in the next field, one field before
  // the buffered GP window. A finish without a pass keeps its own delay.
  if(duel&&(age==null||age===0&&p.rankHold)){
    p.hudRank=p.rank
    p.rankLarge=!!p.rankHold
  }
  if(p.rankHold)p.rankHold--
  // $84:F017..F146. The last lap starts the two-step colour ramps.
  const ink=p.windowInk??0x0e0e0e
  // $84:EEFB calls the last-lap jump table at $F027. Rank two
  // branches via $F092 to the red ramp in Match Race only. The lower
  // viewport samples the new RGB registers at the split IRQ, while
  // the top viewport is still displaying the preceding field.
  const finalLap=p.lap+1>=laps
  const lapInk=p.rank<=(duel?1:qualifiers)?(((ink>>8)+2&31)<<8)|31:(((ink>>16)+2&31)<<16)
  if(duel&&p.hudPort===1&&finalLap&&(age==null||age===0))p.rankInk=lapInk
  if(p.gpOut){
    const value=Math.min(18,Math.floor(((age??0)+1)/4))
    p.windowInk=value*0x010101
  }else if(age!=null&&(!cup||p.rank===1)){
    const i=Math.floor((age%24)/4)
    p.windowInk=[0x120000,0x121200,0x001200,0x001212,0x000012,0x120012][i]
  // The result overlay still uses the four scoring places in both
  // packs. Horizons expands the qualification table only during play.
  }else if((finalLap&&age==null)||(age!=null&&p.rank<=4)){
    p.windowInk=lapInk
  }else p.windowInk=0x0e0e0e
}

function battleOrder(a,b){
  return Number(!!a.dnf)-Number(!!b.dnf)||(a.balloons==null?b.hits-a.hits:
    b.balloons-a.balloons||(b.finishTick??0)-(a.finishTick??0))
}
// $81:BE77 clears a balloon on the field after contact. Apply all
// pending hits before checking for a winner, including simultaneous KOs.
function advanceBalloons(r){
  let alive=0
  for(const p of r.players){
    if(p.dnf||!p.balloons)continue
    if(p.popPending){
      p.popPending=false
      if(!--p.balloons){
        p.finishTick=r.tick
        p.finish=raceTime(r.tick)
        p.star=p.rocket=p.item=p.ghost=0
        continue
      }
    }
    alive++
  }
  if(alive>1)return false
  // The final loss is registered after the pending displacement.
  if(r.players.some(p=>p.finishTick===r.tick&&!p.dnf)){
    for(const p of r.players)if(!p.dnf&&(p.balloons||p.finishTick===r.tick)){
      p.x+=(p.dx||0)*unit
      p.y+=(p.dy||0)*unit
    }
  }
  for(const p of r.players)p.rank=p.dnf?null:1+r.players.filter(q=>battleOrder(q,p)<0).length
  r.done=true
  return true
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
  if(r.road.arena&&r.settings.balloons&&advanceBalloons(r))return
  if(!r.road.arena&&r.settings.mode!=='trial'){
    const cup=r.settings.mode==='cup'
    const qualifiers=cup?roadProfile(r.road).rules.gpQualifiers:4
    for(const p of r.players)rankWindow(p,r.settings.laps,cup,r.duel,qualifiers)
  }
  if(r.tick>0)r.road.advanceBlocks?.(r.blockPhase+r.tick-1,r.tick)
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
  if(r.moles?.shared){
    r.moles.seed=r.itemRandom.seed
    advanceMoles(r.moles)
    r.itemRandom.seed=r.moles.seed
  }else if(r.tick===0&&r.fish?.greenSeed!=null)r.itemRandom.seed=r.fish.greenSeed
  else if(!r.castle&&(!r.fish?.shared||r.tick===0))draw(r.itemRandom)
  r.panelPhase^=1
  r.coinPhase=(r.coinPhase+1)%12
  for(const item of r.pickups){
    if(item.wait>0&&!--item.wait){
      if(item.box)r.road.setPanel?.(item.cell,true)
      else r.road.setCoin?.(item.cell,true)
    }
  }
  // Match Race processes the second pad first. In particular a theft
  // on one port and use of that item on the other can share a field.
  // A new draw under a stationary kart comes after both pads. It
  // cannot be stolen in the field that freed the slot.
  const theft=r.duel&&r.settings.enabled===classicItems&&r.players.some(p=>p.item===22)
  // Castle blocks and GP fish share the roulette random stream. Sample
  // it after the current field's object draws, before kart contacts.
  const latePanels=(r.castle||r.fish?.shared)&&!theft&&r.settings.enabled===classicItems?[]:null
  const lightning=r.players.some(p=>p.item===21)
  const padOrder=(theft||lightning&&r.duel)?[r.players[1],r.players[0]]:r.players
  // Resolve global item commands before the first movement update.
  // Never run the roulette, tap edge or bot decision twice in one tick.
  // In Match Race the second port has already advanced when port one
  // fires. A bolt from port one reaches its first decrement one tick later.
  // Sample the whole field at one position. Same-tick defences and other
  // horns must be armed before a hit can interrupt a later controller.
  const horns=r.policy?.items?.soundHorn&&r.players.some(p=>{
    if(!active(p)||!p.online||!(p.item===15||!p.item&&p.reserve===15&&!p.reserveRoll))return false
    const input=inputs.get(p.id)
    return p.bot!=null||((input?.keys&~p.held)|input?.tap)&(FIRE|BACK)
  })?[]:null
  const early=horns||lightning&&!(r.duel&&r.settings.enabled===classicItems)?new Map():null
  if(early)for(const p of padOrder){
    if(!active(p)||!p.online)continue
    const input=inputs.get(p.id)
    const keys=p.bot!=null?botKeys(p,r):(input?.keys|input?.tap)
    if(input)p.held&=~input.tap
    early.set(p,keys)
    interact(r,p,keys,false,horns)
  }
  if(horns)for(const source of horns)r.policy.items.soundHorn(r,source)
  for(const p of padOrder){
    if(!active(p)){
      // A finished rival keeps rolling under zone control. Its recorded
      // rank and split stay locked and it takes no further pickups.
      if(coasting(p)){
        rememberMotion(p)
        if(p.contactLock)p.contactLock--
        finishStep(p,r)
      }else if(p.cpuStart&&p.finish!=null&&!p.dnf&&p.online){
        rememberMotion(p)
        advanceRivalStar(p,r.tick)
        steerOpponent(p,r)
        wheels(p,r.tick)
      }
      continue
    }
    if(!p.online){
      p.v=p.dx=p.dy=p.force=0
      // The shared star theme follows race time even while its owner
      // reconnects. A lost connection must not extend invincibility.
      if(p.star&&!p.rivalStar)p.star--
      continue
    }
    const input=inputs.get(p.id)
    const keys=early?early.get(p):p.bot!=null?botKeys(p,r):(input?.keys|input?.tap)
    if(input){p.seq=input.seq;p.held&=~input.tap;input.tap=0}
    if(!r.tick){
      // $80:B4F0 shares the mushroom acceleration path, with 24 ticks.
      if(p.startReady){p.mushroom=true;p.boost=p.startLevel?8*p.startLevel:24}
      delete p.startReady
      if(!p.overrev)delete p.revs
    }
    const before=p.s,previousY=p.y
    const gpFinish=r.settings.mode==='cup'&&p.bot==null
    if((r.settings.mode==='trial'||r.duel||gpFinish)&&r.road.art.finish&&r.road.bearing&&p.gate&&p.linePass===p.lap&&
       p.lap+1===r.settings.laps&&!p.rescue&&!p.water&&!p.waterExit&&
       stripe(r.road,p.x+p.dx*unit,p.y+p.dy*unit,p.y)>0){
      if(r.duel||gpFinish)rememberMotion(p)
      if(r.duel){
        p.finishBump=p.bump;p.finishAir=clearsKart(p)
        if(p.contactLock)p.contactLock--
      }
      finishStep(p,r)
      advanceLap(r,p,previousY,before)
      if(r.duel||gpFinish){
        // Other GP karts still have their own race to finish.
        delete p.finishAge
        continue
      }
      p.rank=1
      r.end=r.tick+390
      return
    }
    beginCoinStep(p,r.panelPhase,r.coinPhase)
    // Pickup sampling precedes the vertical landing update.
    p.rampIn=!!(p.rampZ||p.lowRamp||p.hopping&&p.hopZ>0)
    rememberMotion(p)
    if((r.road.pipes||r.rivals||r.stones)&&!p.bump){
      const turn=(p.mirror?-1:1)*(Number(!!(p.held&RIGHT))-Number(!!(p.held&LEFT)))
      // $10C4 holds the buttons in the high byte and new edges below.
      const pad=(p.held&GAS?128:0)|(p.held&BRAKE?64:0)|(turn>0?1:turn<0?2:0)
      p.pipePad=pad<<8|pad&~(p.pipePad>>8)
    }
    const priorLock=p.contactLock
    if(!early)interact(r,p,keys,false)
    if(p.shellLoss&&r.looseCoins)r.policy.spillCoins(r,p)
    if(p.rocket===1)p.rocketChanged=r.tick
    p.lastBoost=!!p.mushroom&&p.boost===1
    // $10C4 stays latched through the recoil lock. A second hit can
    // arrive on the final locked tick, after the physical pad changed.
    p.coastingIn=r.rivals&&p.pipePad!=null?!(p.pipePad&32768):!(p.held&GAS)
    if(p.bot!=null&&!p.padBot){
      advanceRivalStar(p,r.tick)
      if(p.cpuStart)steerOpponent(p,r)
      else followRoute(p,r,keys)
      if(r.fish||r.road.pipes)r.road.updateZone?.(p)
    }
    else{
      const drive=r.policy?.drive??advanceDriver
      drive(p,keys,r.road,r.settings.cc,r.rivals?()=>collect(r,p,true):undefined)
      if(r.rivals&&p.impact===1&&priorLock>1)p.contactLock=priorLock
    }
    // The original GP rivals do not roll a player's item panel.
    // Custom pools keep their LAN roulette even during zone steering.
    if(!theft&&!(r.rivals&&p.bot!=null&&p.driver<8)){
      if(latePanels)latePanels.push(p)
      else collect(r,p)
    }
    if(p.breakIndex!=null){
      r.road.hitBlock(p.breakIndex,p.star,r.tick)
      p.breakIndex=null
    }
    // The stripe test still runs on water and while Lakitu carries a kart.
    // Avoid advancing the separate rescue gates from a route relocation.
    if(r.road.arena)continue
    if(p.rescue||p.water||p.waterExit){
      if(r.road.art.finish)advanceLap(r,p,previousY,p.s)
      continue
    }
    advanceLap(r,p,previousY,before)
  }
  if(r.stones)advanceBlocks(r.stones,r.tick>0,r.stoneRandom)
  if(r.castle){
    // Sample the new zone after movement on even fields. The next
    // projection uses this group until the following refresh.
    if(r.views?.length===1&&!(r.tick&1))r.views[0].rearGroup=r.road.rearGroupAt(r.players[0].zone)
    const started=r.players.some(p=>p.bot==null&&!p.dnf&&(p.linePass>1||p.linePass===1&&p.zone>0))
    // $80:E242 / E268. The contact timer also runs after a wall
    // impact while the last object pointer still refers to this slot.
    for(const p of r.players){
      const b=r.castle[p.lastBlock]
      if(!b||!(p.contactLock||p.impact>1&&p.impact<=9))continue
      if(b.phase===3)b.touched=true
      if(b.phase===4)b.timer=Math.min(20,b.timer)
    }
    advanceBlocks(r.castle,started,r.itemRandom,r.views?.[0]?.blockOrder)
    if(latePanels)for(const p of latePanels)collect(r,p)
  }
  if(theft)for(const p of r.players)if(active(p)&&p.online)collect(r,p)
  const decided=r.duel&&!r.players.some(p=>p.dnf)&&r.players.some(p=>p.finish!=null)
  if(decided)finishContact(r)
  else contacts(r,r.fish?latePanels:null)
  if(r.rivals&&r.queue&&!r.queue.grid)updateGridMeter(r)
  const pending=r.queue?.pendingJob
  if(pending&&r.players.some(q=>q.cpuJump===454&&q.rampZ===1)){
    r.players[pending.id].cpuTarget=pending.target
    r.queue.mask&=~(1<<pending.id)
    r.queue.style=false
  }
  for(const p of r.players)if(p.gpAge!=null&&p.contactLock===8){
    // After crossing, a collision still exchanges displacement but
    // stalls the automatic steering and the scalar engine update.
    // A non-qualifier still takes a full impulse before the next
    // damping step. Its automatic brake input supplies the slip.
    if(p.gpOut&&p.gpAge>=2){
      p.bump=0
      p.lostCoin=p.shellLoss=false
      continue
    }
    p.gpLock=7
    p.bump=p.shellLock=0
    p.v=p.inSpeed;p.force=p.inForce;p.rack=p.inRack
    p.lean=p.inLean;p.slide=p.inSlip;p.heading=p.inHeading
    p.finishPad=p.inFinishPad
    p.faceOffset=(p.inFace-Math.round((p.dir-p.inDir)/turnUnit))<<16>>16
    p.kartSpin=p.pipeSpin=p.pipePush=false;p.push=0
    p.lostCoin=p.shellLoss=false
  }
  for(const p of r.players)if(p.online&&!p.dnf&&p.finish==null)wheels(p,r.tick)
  if(decided)return decideMatch(r)
  if(r.starMusic?.active)for(const p of r.players){
    if(p.starAt!=null&&p.starEnd==null&&(!active(p)||!p.star))p.starEnd=r.tick
  }
  if(r.starMusic?.active&&!r.players.some(p=>active(p)&&p.star)){
    r.starMusic={tick:r.tick,delay:6,active:false}
  }
  updateItemHud(r)
  let rank=0
  const gp=r.settings.mode==='cup'&&r.players.length===8&&r.road.art?.navigation&&r.road.updateZone
  const compare=r.road.arena?battleOrder:gp||r.duel?cupOrder(r):order
  // The spline can already turn behind the grid. Before crossing the
  // stripe, measure actual distance to the line instead of that tangent.
  const sorted=r.players.slice().sort((a,b)=>{
    if(r.cutAt){
      if(a.dnf||b.dnf)return Number(!!a.dnf)-Number(!!b.dnf)
      if(a.eliminated||b.eliminated)return (b.eliminated??Infinity)-(a.eliminated??Infinity)||a.rank-b.rank
      // A disconnected kart retains its seat during the reconnect grace
      // period but cannot knock the last connected driver out of the race.
      if(a.online!==b.online)return Number(!!b.online)-Number(!!a.online)
    }
    if(r.settings.preset&&!r.road.arena&&!r.duel&&r.road.art.finish&&!a.dnf&&!b.dnf&&
        a.finish==null&&b.finish==null&&(a.linePass<0||b.linePass<0)){
      if(a.linePass!==b.linePass)return b.linePass-a.linePass
      return (a.y-b.y)*(r.road.mirror?-1:1)||a.gridRank-b.gridRank
    }
    return compare(a,b)
  })
  sorted.forEach((p,i)=>{
    if(!r.road.arena||!i||compare(p,sorted[i-1]))rank=i+1
    p.rank=p.dnf?null:rank
  })
  // $80:A353 selects one rival per tick, after sector promotions.
  if(gp){
    const spec=opponents[Math.min(2,r.settings.cc)]
    if(r.queue?.grid)dispatchGrid(r)
    const pace=r.settings.cc>2?null:r.road.art.navigation.pace
    for(const bot of r.players){
      if(bot.cpuStart&&!bot.dnf&&(r.queue.mask&1<<(bot.n-1)))bot.force=cpuForce(bot,spec,pace)
    }
    rivalAttacks(r)
    const p=r.players[(337+r.tick)&7]
    if(p.cpuStart&&!p.dnf&&r.queue.style)p.cpuStyle=cpuStyle(p,r,sorted)
  }
  for(const p of sorted)if(p.gpAge===0){
    p.gpOut=!r.settings.preset&&p.rank>roadProfile(r.road).rules.gpQualifiers
    if(gp&&p.gpOut&&p.bot==null&&r.gpAttempts>0){
      p.gpDecision={start:r.gpAttempts,remaining:r.gpAttempts,ready:false}
    }
    // In a solo GP the field keeps racing until the results transition.
    // The winner's tracking shot lasts 240 steps longer than the fixed
    // camera. Unfinished rivals keep their places at that instant.
    if(gp&&!p.gpOut&&p.bot==null&&sorted.every(q=>q===p||q.bot!=null)){
      p.gpCoastTicks=p.rank===1?764:524
      r.end=r.tick+p.gpCoastTicks
    }
  }
  const winner=sorted.find(p=>!p.dnf)
  if(r.settings.preset&&['race','series'].includes(r.settings.mode)&&!r.duel&&winner?.finish!=null&&winner.finishTick!=null){
    winner.winAge=r.tick-winner.finishTick
    winner.wrong=false
  }
  const out=sorted.find(p=>p.gpDecision)
  if(out){
    const decision=out.gpDecision
    advanceRankOut(decision,out.gpAge,r.confirmRankOut)
    r.confirmRankOut=false
    // The first frozen display field repeats the previous race step.
    r.done=out.retired===true||decision.freezeAt!=null&&out.gpAge>=decision.freezeAt-1
  }else r.done=(r.end!=null&&r.tick>=r.end)||!sorted.some(p=>active(p)||coasting(p)||p.winAge<180)
}
export function results(players){
  const humans=players.filter(p=>p.bot==null)
  const places=Array.from({length:players.length},()=>[])
  for(const p of players)if(!p.dnf)places[p.rank-1].push(p.id)
  return {participants:humans.map(p=>p.id),places,dnfIds:humans.filter(p=>p.dnf).map(p=>p.id)}
}
export {resetKart}
