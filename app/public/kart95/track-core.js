import {installCircuitActors} from './gba-actors.js'
import {circuitDriver,circuitSlip} from './gba-surfaces.js'
import {themes} from './gba-materials.js'
import {engineFor,integrate,vector,reflectWall,rebound,recover,recoilSpeed,clearMotion,turnUnit,unit,scale,enterWater,waterMotion,rampMotion} from './physics.js'
import {navigation,planRecovery,recoveryLanding,moveRecovery,carryCrushed,flatRise,cloudAnchor,approachLift,rescueSprites} from './rescue.js'
import {installDeluxe} from './deluxe.js'
import {ticks,coinGround,losses,trialGroups} from './rules.js'
import {bufferCamera} from './camera.js'
import {updateGuide} from './guide.js'

// $80:A06C adds BCD $0166 in 1/10000 s and caps at 9:59.9999.
// Callers use milliseconds. The upper HUD latches every second field.
export const clockLimit=599999.9
export const raceTime=steps=>Math.min(clockLimit,166*Math.max(0,steps)/10)
// Match Race sends the second port's clock on alternating fields.
export const displayTime=(tick,finish,port=0)=>Math.min(finish??Infinity,raceTime(Math.floor((tick-port)/2)*2+port-1))
export function clockText(ms){
  const cs=Math.floor(ms/10)
  const two=n=>String(n).padStart(2,'0')
  return Math.floor(cs/6000)+':'+two(Math.floor(cs/100)%60)+'.'+two(cs%100)
}

export const tracks=[],packs=[],cups=[]
export const packNames=new Map([['classic','Classic'],['horizons','Horizons'],['super-circuit','Super Circuit'],['deluxe','Deluxe']])
// Host and guests use the same ordered manifest. Records use stable keys, never install order.
export function setExpansions(extra){
  packs.length=0
  for(const [id,name] of packNames){
    const pack=extra.find(p=>p.id===id)
    if(pack)packs.push({...pack,name})
  }
  tracks.length=cups.length=0
  for(const pack of packs)for(const cup of pack.cups){
    cup.first=tracks.length
    cup.pack=pack.id
    cups.push(cup)
    for(const track of cup.tracks){
      track.cup=cups.length-1
      track.key=[pack.id,pack.version,track.id].join('/')
      tracks.push(track)
    }
  }
}
export const cupFor=i=>cups[tracks[i].cup]
// Keep the original manifest indices for saved settings, weather and records.
// Super Circuit slots 32–51 are copies of Classic. 24–27 are its arenas.
export const selectableCourse=i=>!!tracks[i]&&!(cupFor(i).pack==='super-circuit'&&/^gba-(3[2-9]|4\d|5[01])$/.test(tracks[i].id))
export const selectableCup=cup=>selectableCourse(cup.first)
export function courseInCup(first,heat){
  const cup=cupFor(first)
  return cup.first+(first-cup.first+heat)%cup.tracks.length
}
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const wrap=(v,n)=>((v%n)+n)%n
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const classicOrder=[1,18,19,2,3,17,22,20,21]
export const classicItems=classicOrder.reduce((bits,k)=>bits|1<<(k-1),0)
// The SNES alternates the kart on consecutive fields. In the middle
// 896 fields only its own driver can see it. Use a constant half opacity
// for the alternating image, independently of display and network rate.
export const booHidden=p=>p.ghost>126&&p.ghost<=ticks.ghost-130
export const stolenIcon=-1
export const explosion=99
export const behind=p=>({x:p.x-2.25*Math.cos(p.dir),y:p.y-2.25*Math.sin(p.dir)})
export const BACK=64,REVERSE=128
export function orbit(p,tick,i){
  const a=tick*.077+(p.orbitSlots?.[i]??i)*2*Math.PI/3
  return {x:p.x+Math.cos(a)*2.1,y:p.y+Math.sin(a)*2.1}
}
// LAN clients see the same schools as the host, even across a zone cut.
// The standalone cartridge replay retains its single four-sprite group.
export function courseFish(state,driver){
  if(!state.swimmers)return
  return state.settings?.preset?Object.values(state.swimmers).flat():state.swimmers[driver.sector]
}

export function pickups(road,enabled=classicItems){
  if(road.art?.drops)return road.art.drops.filter(d=>enabled||!d[2]).map(([x,y,box])=>({
    ...road.world(x,y),box:!!box,wait:0,
    cell:!road.art.panelArt?null:road.art.grid?
      (box?(y*road.art.resolution-1)*128*road.art.resolution+x*road.art.resolution-1:null):
      (y-(box?1:.5))*128+x-(box?1:.5)
  }))
  return []
}
export function course(index=0,mirror=false,mode='race'){
  const track=tracks[index]
  const cfg=mode==='trial'&&track.trialTerrain?
    {...track,terrain:track.trialTerrain,ground:track.trialGround,drops:[]}:track
  // Pack positions are normalized to 128 tiles across. Super Circuit's
  // original cups cover 256 tiles, with the same 8 px / 3.2 units per tile.
  const resolution=cfg.resolution??1,width=128*resolution
  const pts=resolution===1?cfg.points:cfg.points.map(([x,y])=>[x*resolution,y*resolution])
  const samples=[]
  let length=0
  for(let k=0;k<pts.length;k++){
    const [a,b,c,d]=[-1,0,1,2].map(n=>pts[wrap(k+n,pts.length)])
    for(let i=0;i<80;i++){
      const t=i/80
      const f=j=>b[j]+.5*t*(c[j]-a[j]+t*(2*a[j]-5*b[j]+4*c[j]-d[j]+t*(3*(b[j]-c[j])+d[j]-a[j])))
      const x=f(0),y=f(1)*(mirror?-1:1),prev=samples.at(-1)
      if(prev)length+=Math.hypot(x-prev.x,y-prev.y)
      samples.push({x,y,s:length})
    }
  }
  length+=Math.hypot(samples.at(-1).x-samples[0].x,samples.at(-1).y-samples[0].y)
  samples.push({...samples[0],s:length})
  const count=Math.ceil(length/1.5),step=length/count, nodes=[]
  for(let i=0,j=0;i<count;i++){
    const s=i*step
    while(samples[j+1].s<s)j++
    const a=samples[j],b=samples[j+1],u=(s-a.s)/(b.s-a.s)
    nodes.push({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u})
  }
  for(let i=0;i<count;i++){
    const a=nodes[i],b=nodes[(i+1)%count]
    a.dx=(b.x-a.x)/step
    a.dy=(b.y-a.y)/step
    a.dir=Math.atan2(a.dy,a.dx)
  }
  function at(s,side=0){
    const t=wrap(s,length)/step,n=nodes[Math.floor(t)%count],r=(t%1)*step
    return {x:n.x+n.dx*r-n.dy*side,y:n.y+n.dy*r+n.dx*side,dir:n.dir}
  }
  // Restrict projection to the current stretch. No jumping to an adjacent lane.
  function locate(p){
    let dist=Infinity,side=0,s=0,dir=0
    // Mario Circuit 5 crosses its own lower road. After a short jump
    // the western exit is unambiguously back on the earlier stretch.
    const rejoin=road.dx===24&&!p.air&&!p.rampZ&&p.x< -112&&p.x> -124&&
      p.y*flip> -17&&p.y*flip<0&&wrap(p.s,length)>865&&wrap(p.s,length)<930
    // On Wario Rally 2 a short jump lands between the two solid walls.
    // The lower road runs west (s + x ~= 248). Project the bot back onto
    // that road on touchdown, keeping the lap and the physical kart intact.
    let exit=rejoin?500:null
    if(road.rallySection&&p.padBot&&!p.air&&!p.rampZ&&!p.hopZ){
      const along=wrap(p.s,length),y=p.y*flip
      const section=road.rallySection(p.x,p.y-.4*flip)
      // Use actual connectivity: an oblique jump can land well beyond
      // either side of the ramp, or just across the far wall.
      const pastRamp=y>=-99.2||p.x<6.4&&y>=-105.6||p.x>=57.6
      if(section===1&&along>800&&along<910&&pastRamp)exit=248-p.x
      // At the second crossing the lower road runs south (s - y ~= 958).
      if(section===2&&along>1490&&along<1550&&p.x>=19.2)exit=958+y
    }
    const base=Math.floor((exit==null?p.s:Math.floor(p.s/length)*length+exit)/step)
    const radius=Math.abs(p.side)>22?Math.min(96,Math.floor(count*.1)):4
    for(let i=base-radius;i<=base+radius;i++){
      const a=nodes[wrap(i,count)],x=p.x-a.x,y=p.y-a.y
      const along=clamp(x*a.dx+y*a.dy,0,step)
      const d=(x-along*a.dx)**2+(y-along*a.dy)**2
      if(d<dist){
        dist=d;s=i*step+along;side=y*a.dx-x*a.dy;dir=a.dir
      }
    }
    return {s,side,dir}
  }
  const road={index,mirror,length,nodes,step,at,locate,art:cfg,name:cfg.name,sky:cfg.sky}
  navigation(road,cfg.navigation)
  const inside=(ranges,s)=>ranges.some(([a,b])=>{const f=wrap(s,length)/length;return f>=a&&f<b})
  road.paint=s=>inside(cfg.slip,s)
  road.gap=s=>inside(cfg.gaps,s)
  const cells=new Uint8Array(width*width),runs=atob(cfg.terrain)
  for(let i=0,k=0;i<runs.length;i+=2){
    const n=runs.charCodeAt(i)
    cells.fill(runs.charCodeAt(i+1),k,k+n);k+=n
  }
  const flip=mirror?-1:1
  road.gba=themes[cfg.id]!=null
  road.oil=!cfg.grid&&cells.includes(24)
  road.arena=cfg.arena
  if(cfg.arena)road.arenaLayout=cells.slice()
  road.mapUnit=3.2*resolution
  road.world=(x,y)=>({x:(x-64)*road.mapUnit,y:(y-64)*road.mapUnit*flip})
  // An exact tile edge may drift a few ulps below the integer after many
  // additions of .4/256. Keep a margin far below one DSP coordinate step.
  const cell=v=>Math.floor(v/3.2+width/2+1e-10)
  road.surface=(x,y)=>{
    const a=cell(x),b=cell(y*flip)
    // The void continues beyond the outer row of a suspended track.
    if(a<0||b<0||a>=width||b>=width){
      // Evening Isles 2 continues into deep water beyond the map.
      if(cfg.fish&&cfg.id==='map-6'&&cfg.key.startsWith('horizons/'))return 34
      if(cfg.fish&&b===-1&&a>=0&&a<128&&cells[127*128+a]===34)return 34
      const edge=cells[cfg.edgeTile??0]
      return edge===32||edge===40?edge:38
    }
    return cells[b*width+a]
  }
  // $80:FBF3 queues a break in one of eight slots. $80:FC2C visits
  // one slot per frame, changing the visual tile and grip together.
  road.broken=[]
  road.blockStages=[]
  road.blockTimes=[]
  road.tileIndex=(x,y)=>cell(y*flip)*width+cell(x)
  const blocks=new Map(),slots=Array(8).fill(null)
  let write=0
  road.breakBlock=(index,stage=4,tick)=>{
    let n=blocks.get(index)
    if(n===undefined){
      if(cells[index]!==130&&cells[index]!==132)return
      n=road.broken.length
      blocks.set(index,n)
      road.broken.push(index)
      road.blockTimes.push(tick)
    }else if(road.blockStages[n]>=stage)return
    cells[index]=cfg.blockTypes?.[stage-1]??(cells[index]===130?32:78)
    road.blockStages[n]=stage
  }
  road.hitBlock=(index,star=false,tick)=>{
    if(!cfg.blockTypes||star&&cells[index]===132)return road.breakBlock(index,4,tick)
    if(slots[write])return
    slots[write]={index,stage:0}
    write=(write+1)&7
  }
  road.advanceBlocks=(clock,tick)=>{
    const j=clock&7,block=slots[j]
    if(!block)return
    road.breakBlock(block.index,++block.stage,tick)
    if(block.stage===4)slots[j]=null
  }
  if(cfg.panelArt&&!cfg.grid&&cfg.drops.length){
    const panels=cfg.drops.filter(d=>d[2]).map(([x,y])=>(y-1)*128+x-1)
    // The used pattern at $D0..$DF has material $40. All four cells
    // change together, including on a reconnect or a rolling field refresh.
    road.setPanel=(cell,available)=>{
      const t=available?20:64
      cells[cell]=cells[cell+1]=cells[cell+128]=cells[cell+129]=t
    }
    // Coin overlays and the base tile can have different grip. Rendering
    // already uses the clean floor. Only the live collision map changes.
    const coins=cfg.drops.filter(d=>!d[2]).map(([x,y])=>(y-.5)*128+x-.5)
    const material=coinGround[cfg.key.startsWith('horizons/')?'horizons':'classic'][cfg.theme]
    const underCoin=cfg.coinMaterials&&new Map(coins.map((cell,i)=>[cell,cfg.coinMaterials[i]]))
    road.setCoin=(cell,available)=>{cells[cell]=available?26:underCoin?.get(cell)??material}
    let previous='1'.repeat(panels.length+coins.length)
    road.syncPanels=(available,enabled)=>{
      // Disabling items removes the boxes from the wire bit string.
      const current=enabled?available:'0'.repeat(panels.length)+available.padEnd(coins.length,'1')
      if(previous===current)return
      road.panelState=current.slice(0,panels.length)
      for(let i=0;i<panels.length;i++){
        if(previous[i]!==current[i])road.setPanel(panels[i],current[i]==='1')
      }
      for(const [i,cell] of coins.entries()){
        const j=i+panels.length
        if(previous[j]!==current[j])road.setCoin(cell,current[j]==='1')
      }
      previous=current
    }
  }
  // In Time Trial the castle blocks stay suspended at Z=16. Their
  // anchors use tile centres rather than the far corner of each cell.
  const suspended=mode==='trial'&&(cfg.objectType===2||cfg.objectType===6)
  // All race formats use the same anchored plants and timed moles.
  // Otherwise the contact pass falls back to a generic weapon hit.
  const raceGrid=mode==='cup'||mode==='race'||mode==='series'
  road.moleGrid=raceGrid&&cfg.objectType===3
  const plantGrid=raceGrid&&cfg.objectType===4
  road.castle=mode==='cup'&&cfg.objectType===2&&cfg.obstacles.length===16
  const centered=cfg.pipeCuts||mode==='trial'||plantGrid||road.moleGrid||road.castle
  const offset=cfg.id.startsWith('dx-')?.5:(mode==='trial'||mode==='cup')&&cfg.theme===2 ? 1.25 : centered ? .5 : 1
  road.obstacles=cfg.obstacles.map(([x,y])=>{
    const pos=road.world(x+offset,y+offset)
    return suspended?{...pos,lift:16*.4}:pos
  })
  if(cfg.props)installCircuitActors(road,cfg.props)
  const groups=(mode==='trial'||mode==='cup'&&cfg.objectType===1||plantGrid||road.moleGrid||road.castle)&&trialGroups[cfg.key.startsWith('horizons/')?'horizons':'classic'][Number(cfg.id.slice(4))]
  if(groups?.zones&&cfg.objectType===1&&!cfg.id.startsWith('dx-')){
    const {zones,points}=groups
    road.obstacles=Array.from({length:points.length/2},(_,i)=>road.world(points[2*i]+.5,points[2*i+1]+.5))
    road.groupAt=zone=>zones[zone]??zones.at(-1)
  }else if(groups?.cuts&&!cfg.id.startsWith('dx-')&&(road.castle||[3,4].includes(cfg.objectType))){
    const {cuts}=groups
    road.groupAt=zone=>4*(cuts.filter(c=>c<=zone).length%cuts.length)
    if(road.castle)road.rearGroupAt=zone=>4*groups.rearCuts.filter(c=>c<=zone).length
  }
  if(road.groupAt)road.groupObjects=i=>road.obstacles.slice(i,i+4)
  if(cfg.pipeCuts){
    road.pipes=cfg.pipeCuts.map((_,i)=>road.obstacles.slice(4*i,4*i+4))
    road.pipeSector=zone=>cfg.pipeCuts.filter(v=>v<=zone).length%road.pipes.length
  }
  // Some bridges and jumps cross a second section of the course on the same tile map.
  // Only grant clearance to karts approaching along the crossing, never from the side.
  const clearance=new Uint8Array(nodes.length)
  if(!cfg.arena)for(let i=0;i<nodes.length;i++){
    const n=nodes[i],t=road.surface(n.x,n.y)
    // A racing line over lava provides no lift. The kart must actually
    // hit the ramp or be airborne as it reaches the edge.
    if(t===36||t<128&&(t<32||t>=64))continue
    for(let j=0;j<=5;j++)clearance[wrap(i-j,count)]=1
  }
  road.crossing=s=>clearance[Math.floor(wrap(s,length)/step)%count]
  road.safe=(s,side=0,arenaGrid=false)=>{
    // Search the same fraction of a lap across both map sizes.
    for(let i=0;i<60*resolution;i++){
      const point=at(s-i,i?0:side)
      const t=road.surface(point.x,point.y)
      if(arenaGrid){
        // The probe samples one map pixel ahead. A grid slot right
        // behind a ramp can launch a stationary kart at the green light.
        const probe=road.surface(point.x,point.y-flip*.4)
        if(probe===16||probe===22||probe===28||t===28||probe>=128||probe>=32&&probe<64)continue
      }
      if(t<128&&(t<32||t>=64))return {...point,s:s-i,side:i?0:side}
    }
    return {...at(s),s,side:0}
  }
  if(cfg.id.startsWith('dx-'))installDeluxe(road,cells)
  return road
}

export const LEFT=1,RIGHT=2,GAS=4,BRAKE=8,DRIFT=16,FIRE=32
export const profiles=['Allround','Leicht','Schwer','Wendig']
// $1030 bits 6–7 select two sizes in eight-step intervals at both
// ends of the timer. The visible kart trails the sprite command.
export function lightningSize(timer){
  if(timer<=0||timer>=ticks.lightning)return 1
  return (timer>=1024||timer<64)&&(timer&8) ? .75 : .625
}
// Car.asm AN_5 and kart-apu.asm Slip_sound use wheel slip even
// without the optional turbo. Keep both effects off during a jump.
// kart-apu.asm Resist_area_sound and Car.asm AN_1 / AN_4.
// Surface ids are byte offsets (two per material).
export function tyreSurface(p){
  if(p.air||p.rescue||p.crush||p.rocket||p.water||p.rampZ||p.finish!=null)return
  const speed=p.v/scale
  if(p.material===90&&speed>=16)return 'grass'
  if(speed>=128||p.spin||p.drift){
    if(p.material===88)return 'snow'
    if([72,74,76,82,84,86,94].includes(p.material))return 'gravel'
  }
}
export function tyreSlip(p){
  return p.v>7&&!p.air&&!p.rescue&&!p.water&&!p.crush&&!p.rocket&&
    !!(p.drift||p.skid&&Math.abs(p.slide||0)>160||p.skidSpin||p.banana)
}
export function cancelDrift(p){
  delete p.driftInput
  delete p.driftBend
  p.drift=false
  p.driftDir=p.charge=p.spark=p.turbo=p.turboLevel=0
}
function landing(p,road){
  // Leave a run-up after rescue so the kart can accelerate before the next gap.
  let pos=road.safe?road.safe(p.s):road.at(p.s)
  if(road.safe&&p.rescue){
    const ahead=road.at(pos.s+1)
    const tile=road.surface(ahead.x,ahead.y)
    if(tile>=32&&tile<64||tile>=128||road.crossing(pos.s))pos=road.safe(pos.s-14)
  }
  return pos
}
export function resetKart(p,road,extensions){
  const target=p.fall?.target||landing(p,road)
  // Deluxe can flood a landing tile while the kart is in transit.
  const pos=extensions&&(!p.fall||road.dxChanges?.length)?recoveryLanding(p,road,target):target
  cancelDrift(p);clearMotion(p)
  p.featherTurn=p.featherSpin=p.hopZ=p.hopV=p.hopping=0
  p.skipWall=false;p.rescueShield=0
  p.water=p.waterZ=p.waterV=p.waterExit=p.waterBump=0
  Object.assign(p,{...pos,heading:pos.dir,v:0,turn:0,rack:0,feather:0,side:pos.side??0,shield:100,air:0,launch:0,drift:false,spin:0,boost:0,fall:null,rescue:0,rescueZ:0})
  road.updateZone?.(p)
}
// Fallback for older packs without navigation data.
export const recoveryTicks=270
export function rescuePose(remaining){
  const tick=recoveryTicks-remaining
  const phase=(start,end)=>clamp((tick-start)/(end-start),0,1)
  const carry=phase(99,178)
  return {
    sink:phase(0,23)**2*(1-phase(62,99)),
    lift:phase(62,99)*(1-phase(178,252)),
    carry:carry*carry*(3-2*carry),
    arrive:phase(20,59),depart:phase(249,270)
  }
}
function beginRescue(p,road,tile,extensions,returnPoint){
  const plan=returnPoint?null:planRecovery(p,road,tile,!!extensions)
  const {dx,dy}=p
  cancelDrift(p);clearMotion(p)
  // $1022/$1024 retain this tick's vector on entry into the void.
  if(plan){p.dx=dx;p.dy=dy}
  p.v=p.boost=p.spin=p.shield=p.rack=p.turn=0
  p.lakituExit=0
  p.rescue=65
  if(plan){
    p.rescueZ=plan.abyss?1/256:0
    p.rescue=plan.duration+1
    p.fall=plan
    p.water=p.waterZ=p.waterV=p.waterExit=0
  }else if(returnPoint||tile===32||tile===40||tile===34||tile===36){
    p.rescue=recoveryTicks
    const target=returnPoint??landing(p,road)
    p.fall={x:p.x,y:p.y,dir:p.dir,target:extensions?recoveryLanding(p,road,target):target,water:tile===34,lava:tile===36}
    p.water=p.waterZ=p.waterV=p.waterExit=0
  }
}
function recoverKart(p,road,keys,cc,extensions){
  p.dx=p.dy=0
  if(p.rescue===1){
    const hoisted=!!p.fall
    const top=p.fall?.abyss?cloudAnchor(p.driver):40
    // Keep the last buffered OBJ pose across resetKart for one frame.
    if(p.fall?.abyss)p.exitLift=rescueSprites(p,1).shift
    const abyssHit=p.fall?.abyss&&!!p.fall.rebound
    const reflected=!!p.fall?.rebound||!!p.waterRebound
    p.waterRebound=false
    resetKart(p,road,extensions)
    p.rescueShield=p.shield
    p.releaseRebound=reflected
    if(abyssHit)p.shoreRebound=true
    if(hoisted){p.lakituExit=top+34;p.exitTop=top}
    // The release step already samples a new hop, before the next
    // movement step applies the upward impulse and turning input.
    if(hoisted&&(keys&~p.held&DRIFT))advanceHop(p,true)
    const engine=engineFor(p.profile,cc)
    const direction=Number(!!(keys&RIGHT))-Number(!!(keys&LEFT))
    p.rack=direction*engine.steering[keys&(DRIFT|BRAKE)?2:0][2]
    p.lastSteer=direction
    p.force=keys&BRAKE?-losses.combined[0]:keys&GAS?engine.acceleration[0]/16:-losses.coast[0]
    p.rescueCost=2
    return
  }
  if(!p.fall)return
  if(p.fall.duration){moveRecovery(p);return}
  const {x,y,dir,target}=p.fall
  const {carry}=rescuePose(p.rescue)
  p.x=x+(target.x-x)*carry
  p.y=y+(target.y-y)*carry
  p.heading=p.dir=dir+angle(target.dir-dir)*carry
}
// WRAM $101E/$1026. Height and vertical velocity use 1/256 map pixels here.
// The button initializes the jump, the following tick loads the impulse.
function advanceHop(p,pressed){
  // $80:B586. The feather loads its vertical impulse on the button tick.
  if(p.feather){
    if(p.balloonFlight){
      const age=175-p.feather
      p.hopV=age<=160?[64,32,24,16,8,6,4,2,1,0][(age-1)>>4]:-26*(age-160)
      p.hopZ+=p.hopV
      return false
    }
    if(p.feather===36){p.hopV=480;p.hopZ=1}
    else {p.hopV-=26;p.hopZ+=p.hopV}
    return false
  }
  if(p.featherTurn){
    p.featherTurn=p.featherSpin=p.hopV=p.hopZ=0
    return true
  }
  const landed=!!p.hopping&&!p.air
  if(landed)p.hopping=p.hopZ=p.hopV=0
  // A new button edge can latch on the last tick of a small bump.
  const touchingDown=p.skipV!=null&&p.hopZ+p.skipV-26<0
  if(pressed&&(p.skipV==null||touchingDown)&&!(p.impact&&p.impact<=8)&&!p.air&&!p.spin&&!p.shellWait&&!p.bananaWait&&!p.launch){
    p.hopping=1;p.air=18;p.hopZ=p.hopV=0
  }else if(p.hopping){
    if(p.air===17)p.hopV=224
    else {p.hopV-=26;p.hopZ+=p.hopV}
  }
  return landed
}
// $85:E4AF / $85:E6B3. 8.8 coordinates in the 256 x 112 driver viewport.
// Animate only losses already confirmed by the server. The coin balance
// and the start phase of a new loss remain authoritative.
export function advanceCoinPose(p,steps=1){
  if(p.scatterAge!=null&&(p.scatterAge+=steps)>128)delete p.scatterAge
  if(p.coinLoss!=null&&(p.coinLoss-=steps)<0)delete p.coinLoss
}

// $80:D840 and $85:E4AF. A confirmed collision schedules the debit
// for the next field, before driving. A shell scatters up to four coins
// using the incoming count, even if a kart contact also costs a coin.
export function beginCoinStep(p,panelPhase,coinPhase){
  advanceCoinPose(p)
  if(p.shellLoss&&p.coins){
    p.scatterCount=Math.min(4,p.coins)
    p.scatterAge=0;p.scatterLeft=panelPhase;p.scatterStart=coinPhase
  }
  if(p.lostCoin){
    p.coins=Math.max(0,p.coins-1)
    // The lower Match Race viewport latches the contact debit in this
    // field. The upper viewport has already sampled the incoming count.
    if(p.hudPort===1)p.hudCoins=p.coins
    p.lostCoin=false;p.coinLoss=48
    p.coinLeft=panelPhase;p.coinStart=coinPhase
  }
}
export function applyShellLoss(p){
  if(p.shellLoss){p.coins=Math.max(0,p.coins-4);p.shellLoss=false}
}

// The first four ticks delay the launch. At y >= 112 the DSP reverses
// the vertical velocity with a negative half-gain and one rounding unit.
export function lostCoinPose(p,delay=1){
  if(p.coinLoss==null)return null
  const age=48-p.coinLoss-delay
  if(age<4||age>=48)return null
  const t=age-3
  const x=30720+t*(p.coinLeft?-513:512)
  let y=72*256,vy=-1088
  for(let i=0;i<t;i++){
    y+=vy;vy+=96
    if(y>=112*256)vy=vy*-16385>>15
  }
  return [x>>8,y>>8,Math.floor(((p.coinStart+age)%12)/4)]
}

// $7F:FC00. The four coins use separate 8.8 velocities and launch delays.
// Reconstruct from the start phase so a spectator can join mid-flight.
const spray=[[18,256,-1472],[20,-544,-1280],[28,-384,-1536],[14,512,-1088]]
export function scatteredCoins(p,delay=1){
  const age=p.scatterAge-delay
  if(!(age>=0&&age<128))return []
  const result=[]
  let visible=0
  for(let i=0;i<Math.min(p.scatterCount,4);i++){
    const [wait,speed,vy0]=spray[i]
    const vx=p.scatterLeft?~speed:speed
    let x=120*256,y=72*256,vy=vy0
    for(let n=wait;n<=age;n++){
      x=(x+vx)&65535
      y+=vy;vy+=96
      if(y>=112*256)vy=vy*-16385>>15
    }
    const tile=age<wait?-1:Math.floor((p.scatterStart+age+4*visible++)%12/4)
    result.push([x,y,vx,vy,Math.max(0,wait-age),tile])
  }
  return result
}

// Same integration on host and for short local prediction. Only the host awards hits and laps.
export function advanceDriver(p,keys,road,cc,onCoin,extensions){
  if(p.shyTicks){
    if(p.star||p.rocket||p.ghost||p.mega||p.rescue)p.shyTicks=0
    else if(--p.shyTicks<=360){
      if((keys&GAS)&&!(p.held&GAS))p.shyTicks=Math.max(0,p.shyTicks-60)
      p.v=Math.min(p.v,512*scale)
    }
  }
  if(p.hauntTicks){
    if(p.star||p.ghost||p.rocket||p.rescue)p.hauntTicks=0
    else if(--p.hauntTicks<32)keys&=~(LEFT|RIGHT|DRIFT|GAS)
  }
  // On the four fish courses in Time Trial $0020 retains the last
  // controller sample when the new $0038 is divisible by eight.
  // Use the simulation clock, including through spins and rescues.
  if(p.trialPad!=null){
    if((p.guideClock&7)===7)keys=p.trialPad
    else p.trialPad=keys
  }
  const {x,y,dir}=p
  // The driver OBJ reads the preceding height. The video displays that
  // list one frame later. Buffer the pose separately from the collision.
  if(p.feather||p.featherBuffer||p.featherView){
    p.featherView=p.featherBuffer
    p.featherBuffer=p.feather?[Math.floor((p.hopZ||0)*33/2048),p.faceOffset||0]:null
  }
  const rotating=p.shellSpin
  const incomingFace=p.faceOffset||0
  if(p.star||p.starPalette!=null||p.starView!=null){
    p.starView=p.starPalette
    p.starClock=((p.starClock||0)+1)&7
  }
  // The OBJ list presents the banana spin two frames after the $2A angle.
  p.bananaPose=p.bananaBuffer
  p.bananaBuffer=p.banana?p.faceOffset:undefined
  const carried=p.crush?.hoist&&!p.crush.hoist.landed||p.fall?.duration&&p.rescue<=p.fall.duration
  const lift=road.art?.finish&&!p.rescue?approachLift(p,road.art.theme):0
  p.shellTurn=p.shellView!=null&&p.shellYaw!=null?p.shellView-p.shellYaw:0
  p.shellView=p.shellYaw
  const charging=(keys&GAS)&&(keys&DRIFT)&&(keys&(LEFT|RIGHT))
  const airborne=p.hopping&&p.air<18
  const inFlight=p.air||p.skipV!=null||p.water<0
  advanceKart(p,keys,road,cc,onCoin,extensions)
  // Randing_grand reads the ground under the wheels, although the
  // engine still uses the takeoff grip on this tick.
  if(inFlight&&!p.air&&p.skipV==null&&!p.water&&!p.rescue){
    const ground=road.surface?.(p.x,p.y-(road.gba?0:road.mirror?-.4:.4))
    p.landingCount=(p.landingCount||0)+1
    p.wetLanding=ground===92||ground===94||!!p.puddle
  }
  if(p.fall?.abyss&&p.rescue===p.fall.duration+1)p.fall.entryLift=lift
  // $80:B0EE drains the false-start revs after applying this tick's
  // acceleration. The driver recovers on the following tick.
  if(p.overrev){
    if(p.revs>=0x2000)p.revs-=112
    else{p.overrev=false;delete p.revs}
  }
  if(p.starClock!=null)p.starPalette=p.star?p.starClock^1:null
  // $80:B3CA and $80:A6B1 both increment $CA. Jump initialization,
  // flight and locked recoil only reach one of the two increments.
  if(charging&&!p.water&&!p.rescue&&!p.rocket){
    const single=airborne||p.feather||p.hopping&&p.air===18||p.impact||p.rampZ
    p.snesCharge=((p.snesCharge||0)+(single?1:2))&65535
    if(!single&&p.snesCharge>=128)p.snesReady=true
  }else if(p.snesCharge)p.snesCharge=0
  // $94 / $96 follow the incoming heading plus the spin angle. The
  // screen displays the preceding set of Mode 7 coefficients.
  p.shellYaw=rotating?dir-(p.faceOffset||0)*turnUnit:null
  bufferCamera(p,x,y,dir,carried)
  if(p.lightning||p.lightningTurn!=null||p.lightningBuffer||p.lightningPose||p.lightningNext){
    // $1030 compares the preceding body angle with the new camera
    // yaw. Using the yaw change alone hides most of a complete spin.
    const flip=p.mirror?-1:1
    const bearing=Math.round((dir*flip+Math.PI/2)/turnUnit)+incomingFace*flip
    const delta=(bearing-p.camera[3])<<16>>16
    p.lightningTurn=p.lightningBuffer?.[1]
    p.lightningView=p.lightningBuffer?.[0]||0
    p.lightningBuffer=p.lightningPose
    p.lightningPose=p.lightningNext
    p.lightningNext=p.lightning?[p.mini,delta*flip]:null
  }
  updateGuide(p,road)
}
// $80:DA08/$DA25 animate the two 16-pixel halves separately. The
// height register travels from $6600 to $5900 and back, in steps of $40.
const flutter=[[43,6],[47,4],[51,2],[57,0],[81,2],[87,4],[91,6],[95,8],
  [97,10],[101,12],[105,14],[111,16],[135,14],[141,12],[145,18],
  [149,8],[153,18],[157,8],[161,18],[165,8],[169,22]]
export function crushPose(p,delay=1){
  if(!p.crush)return null
  const t=p.crush.age-p.crush.delay-delay
  if(t<0||t>=173)return null
  let frame=8
  for(const [start,next] of flutter){
    if(t<start)break
    frame=next
  }
  const bank=frame>=18?0:frame/2-4
  const rise=flatRise(t)
  const lift=rise+(frame===18?1:[0,1,2,3,4][Math.abs(bank)])
  return {frame,rise,x:Math.sign(bank)*[0,6,10,13,16][Math.abs(bank)],
    left:lift+Number(bank<=-3),right:lift+Number(bank>=3)}
}

// $80:D8E8 waits for the flattened pose to enter the sprite list.
// $D930, $D976 and $D9A1 then run for 40, 104 and 54 fields.
// $1020 = $1000 suppresses normal collisions during the return. It is
// a sentinel, not a jump of 4096 map pixels.
function advanceCrush(p){
  const age=p.crush.age+1,delay=p.crush.delay
  const t=age-delay
  if(t===198){
    // The coin debit waits for the first field after control returns,
    // even if Lakitu already released the flattened kart.
    if(p.crush.hoist?.landed)p.rescueCost=1
    delete p.crush
    return false
  }
  p.crush={...p.crush,age,phase:t<0?0:t<40?2:t<144?4:6}
  if(!t){
    // After a crush, the two shrinking effects share the same
    // return to full size, starting after the first free drive step.
    p.rivalMini=false;p.lightning=true
    p.mini=30
  }
  if(t===40){
    const heading=p.heading
    p.heading=p.dir+(p.faceOffset||0)*turnUnit+Math.PI
    vector(p,64)
    p.heading=heading
  }
  if(t===144)p.dx=p.dy=0
  return true
}

// Count actual contacts. The LAN client can miss an entire takeoff or
// the first locked frame between two successive snapshots.
function wallContact(p,tile){
  p.wallHit=(p.wallHit||0)+1
  p.wallMaterial=tile
}
// BGcheck-p.asm ice_block: queue the final tile and skip BG_mirror
// while invincible. Never mutate the shared map during client prediction.
export function starIce(p,road,tile,probe){
  if(tile!==132||!p.star)return tile
  const index=road.tileIndex(p.x,probe)
  if(p.breakIndex!==index)wallContact(p,tile)
  p.breakIndex=index
  return road.art?.blockTypes?.[3]??78
}
function takeoffSound(p,sound){
  p.takeoffCount=(p.takeoffCount||0)+1
  p.takeoffSound=sound
}
// Stormy Jungle. WRAM $101F/$1026, $10EA. The barrel preserves the
// incoming direction and holds for 30 fields before applying its impulse.
const barrelLaunch={34:[1955,503],37:[1617,437],43:[1565,521]}
function barrelFlight(p,road,keys){
  const [speed,rise]=barrelLaunch[road.dx]
  const age=++p.barrel-1
  p.held=keys
  if(age<30){
    p.rampZ=486;p.air=1
    return
  }
  if(age===30){
    p.barrelOut=(p.barrelOut||0)+1
    p.rampZ=1152;p.rampV=rise
    p.v=speed*scale
    vector(p,speed)
  }else{
    p.x+=p.dx*unit;p.y+=p.dy*unit
    road.updateZone?.(p)
    const point=road.locate(p)
    p.s=point.s;p.side=point.side
    p.rampV-=26
  }
  p.rampZ+=p.rampV
  if(p.rampZ<=0){
    p.air=p.rampZ=p.rampV=0
    delete p.barrel
  }
}
function advanceKart(p,keys,road,cc,onCoin,extensions){
  const gba=road.gba
  const probeOffset=gba?0:road.mirror?-.4:.4
  if(gba){
    p.gbaDriver=circuitDriver(p)
    if(p.floorSpin&&!p.skidSpin)p.floorSpin=false
  }
  else if(p.gbaDriver!=null)delete p.gbaDriver
  if(p.exitLift!=null)delete p.exitLift
  if(!p.lakituExit&&p.liftCoins)delete p.liftCoins
  if(p.rescueCost&&!--p.rescueCost){
    // Jugem.asm set_coin_flag -> Coin.asm init_lift. Never spawn loose coins.
    p.liftCoins=Math.min(p.coins,2)
    p.coins-=p.liftCoins
  }
  if(p.balloonFlight){
    if(p.feather<=2||p.rescue||p.spin){delete p.balloonFlight;p.feather=p.air=0}
    else keys&=~(DRIFT|BRAKE)
  }
  if(p.itemSteering&&(!p.boost||!p.mushroom))delete p.itemSteering
  if(!p.boost)p.mushroom=false
  else if(p.mushroom&&p.bump)p.boost++
  if(p.rescueShield!==p.shield)p.rescueShield=0
  for(const key of ['air','spin','boost','coinPulse','shield','rescueShield','rescue','ink','mini','rocket','horn','ghost','feather','contactLock','lakituExit'])if(p[key]>0)p[key]--
  if(p.grabTicks){
    if(--p.grabTicks){
      if(p.grabTicks>=59){
        p.x+=(p.grabX-p.x)/32;p.y+=(p.grabY-p.y)/32
      }
      return
    }
    // 8040C3C. The pit ejects along the course heading. Height starts
    // at 1/256 px with a 0x2f0 impulse, giving 57 ticks of flight.
    p.heading=p.dir=road.at(p.s).dir
    p.air=p.launch=57;p.v=496*scale
    p.rampV=752;p.rampZ=1;p.rampForce=p.force=p.faceOffset=0
    p.pitFlip=true
    vector(p,496)
    return
  }
  if(p.rivalMini&&!p.mini)p.rivalMini=false
  if(p.star&&!p.rivalStar)p.star--
  // $80:C546 only starts the growth pose in the rear-view slot.
  // A spin interrupted by a crush can cross that slot before it ends.
  const rear=Math.abs(((p.faceOffset||0)-(p.lean||0))<<16>>16)<2048
  if(p.growthPose&&rear)p.growthPose--
  else if(p.lightning&&!p.mini&&!p.crush&&rear){
    p.lightning=false
    // $1010 bit 14. Growth uses the same 28-step movement lock
    // as recovery from a shell. The current displacement still applies.
    p.shellWait=28
    p.growthPose=27
  }
  if(p.shockPending&&(!p.hopping&&!p.air||p.hopping&&p.air===17)&&!p.rampZ){
    p.shockPending=false
    if(p.hopping)p.hopping=p.hopZ=p.hopV=p.air=0
    p.shellSpin=p.mirror?-1:1
    p.lightningSpin=true
    p.shellRate=4096
    p.slide??=0;p.lean??=0
  }
  if(p.shellSpin||p.banana)p.spin=1
  applyShellLoss(p)
  if(p.mushroom&&p.impact){p.mushroom=false;p.boost=0}
  if(p.barrel){
    if(p.rescue||p.spin||p.crush||!barrelLaunch[road.dx]){
      delete p.barrel
      p.air=p.rampZ=p.rampV=0
    }else return barrelFlight(p,road,keys)
  }
  if(p.rocket&&extensions)return extensions.autopilot(p,road,keys)
  if(p.rescue){
    road.updateZone?.(p)
    recoverKart(p,road,keys,cc,extensions)
    p.held=keys
    return
  }
  const steer=Number(!!(keys&RIGHT))-Number(!!(keys&LEFT))
  const edge=keys&~p.held
  const previous=p.held
  if(!p.impact||p.impact>8){
    const turn=(p.mirror?-1:1)*(Number(!!(previous&RIGHT))-Number(!!(previous&LEFT)))
    const pad=(previous&GAS?128:0)|(previous&BRAKE?64:0)|(turn>0?1:turn<0?2:0)
    p.wallPad=pad<<8|pad&3&~(p.wallPad>>8)
  }
  p.held=keys
  if(p.water||p.waterExit){
    const x=p.x,y=p.y,swimming=p.water,facing=p.dir
    p.x+=p.dx*unit;p.y+=p.dy*unit
    const probe=p.y-probeOffset
    const raw=road.surface(p.x,probe)
    const t=p.waterZ>=1024?raw:starIce(p,road,raw,probe)
    if(gba)p.floorTile=t
    const shore=t<32||t>=64&&t<128
    const landing=p.water<0&&!p.waterBump&&p.waterZ+p.waterV-26<0
    if(t>=128&&landing){
      // Landing on the bank's wall starts a grounded recoil. A water
      // lock here would survive the landing and suppress the next hit.
      p.water=p.waterV=p.waterZ=0
      const vertical=road.surface(p.x,y-probeOffset)>=128
      const horizontal=road.surface(x,probe)>=128
      wallContact(p,t)
      rebound(p,vertical,vertical===horizontal)
    }else if(shore&&landing){
      // A dry landing keeps the accumulated steering rack.
      p.water=p.waterV=p.waterZ=0
      integrate(p,cc,steer,!!(keys&GAS),!!(keys&BRAKE),!!(keys&DRIFT),t,false,road.art?.theme,false,p.material)
    }else if(t>=128&&p.water>0&&!p.waterBump){
      const rack=p.rack
      wallContact(p,t)
      rebound(p,road.surface(p.x,y-probeOffset)>=128)
      p.swimSteer=Number(!!(previous&RIGHT))-Number(!!(previous&LEFT))
      p.heading=p.dir=facing+p.swimSteer*128*turnUnit
      p.rack=rack;p.impact=0;p.waterBump=9;p.waterRebound=true;p.water++
    }else{
      const lastSteer=Number(!!(previous&RIGHT))-Number(!!(previous&LEFT))
      if(t>=128&&p.water<0&&p.waterZ<1024&&!p.waterBump){
        wallContact(p,t)
        // A low skip can reach a projecting corner from open water.
        // As on land, test both axes before choosing the rebound.
        const vertical=road.surface(p.x,y-probeOffset)>=128
        const horizontal=road.surface(x,probe)>=128
        reflectWall(p,vertical,vertical===horizontal)
        p.waterBump=10;p.skipWall=true;p.swimSteer=lastSteer
      }
      // A low skip can submerge before the wall lock expires. The
      // release step still turns with the latched swimming command.
      const release=p.waterBump===1&&(!p.skipWall||p.water>0)
      waterMotion(p,steer,!!(keys&GAS),shore,release?(p.swimSteer||0):lastSteer,!!(keys&(BRAKE|DRIFT)),cc,!!(keys&DRIFT))
    }
    road.updateZone?.(p)
    if(swimming>0&&p.waterExit){
      p.exitTop=Math.min(32,swimming-(gba?104:183))
      p.lakituExit=Math.max(0,p.exitTop+34)
    }
    if(!p.waterBump)p.swimSteer=0
    if(p.water>=(gba?145:260)){p.heading=p.dir=facing;beginRescue(p,road,34,extensions)}
    else if(!p.water&&!p.waterExit)p.waterRebound=false
    if(!p.water&&!p.waterExit&&!p.rescue){
      const pt=road.locate(p)
      p.s=pt.s;p.side=pt.side
    }
    return
  }
  const featherLanding=!!p.featherTurn&&!p.feather
  const pose=p.featherSpin||0
  const overWall=p.feather&&p.hopZ>=1024
  const landed=advanceHop(p,!p.crush&&(edge&DRIFT))
  extensions?.updateDrift(p,keys,steer,landed)
  const x=p.x,y=p.y,dir=p.dir
  const routed=p.bot!=null&&!p.padBot
  if(!routed||p.crush){
    p.x+=(p.dx||0)*unit
    p.y+=(p.dy||0)*unit
    road.updateZone?.(p)
  }
  if(p.crush&&advanceCrush(p)){
    cancelDrift(p)
    // Flattening stops the motor but does not suspend vertical motion.
    if(p.rampZ||p.lowRamp){
      rampMotion(p,road.art?.theme)
    }else if(p.crush.hoist){
      // Prediction and fractional poses share the incoming nested
      // state. Advance only this step's copy of Lakitu's lift.
      p.crush.hoist={...p.crush.hoist}
      carryCrushed(p,p.crush.hoist)
    }else if(!routed&&road.surface?.(p.x,p.y-probeOffset)===36){
      const fall=planRecovery(p,road,36,!!extensions)
      if(fall){
        const {tx,ty,rotation,flip,wait,height,travel}=fall
        p.crush.hoist={tx,ty,rotation,flip,wait,height,travel,elapsed:0}
        p.v=0
        p.material=36
      }
    }
    const pt=road.locate(p)
    p.s=pt.s;p.side=pt.side
    return
  }
  let tile=overWall?64:road.surface?.(p.x,p.y-probeOffset)
  if(gba){
    p.floorTile=tile
    // A198 dispatches by low nibble below 0x20, including Sunset Wilds' 0.
    if(tile===0)tile=16
    if(tile===18&&p.v/scale+(p.force||0)<384-1e-8)tile=p.material??64
    p.puddle=tile===28&&!p.air&&!p.rampZ
    if(tile===28||tile===24){
      if(!p.floorDelay&&!p.air&&!p.rampZ&&!p.spin&&!p.skidSpin&&!p.star&&!p.mega&&!p.rocket&&!p.ghost&&p.v>=768*scale){
        const flip=p.mirror?-1:1
        p.floorLean=(p.lean||0)*flip
        p.floorDirection=p.floorLean<0?-flip:flip
        p.floorDelay=60
        cancelDrift(p)
        p.slide=p.skid=p.slideTime=p.rack=0
      }
      tile=p.material??64
    }
  }
  if(!(p.hopZ>=1024||p.rampZ>=1024))tile=starIce(p,road,tile,p.y-probeOffset)
  // A class-8A plant owns the sand pit. The host resolves its capture
  // against the authored tile, with no second Lakitu rescue on the client.
  if(tile===42&&road.art?.id==='gba-10')tile=82
  // $80:B69E. A shallow-water skip retains the entry material through
  // landing. The motor still runs, unlike a launch from a ramp.
  p.skipLanding=false
  if(p.skipV!=null){
    if(p.feather||p.hopping)delete p.skipV
    else{
      p.skipV-=26
      p.hopZ+=p.skipV
      if(tile<128||p.impact)tile=p.material??64
      if(p.hopZ<0){p.hopZ=0;p.skipLanding=true;delete p.skipV}
    }
  }else if(tile===30&&!routed&&!landed&&(!p.air||p.hopping&&p.air>=17)&&!p.rampZ&&!p.lowRamp){
    // $80:B69D overrides a requested hop until it has gained height.
    // Test the speed word after acceleration or the pending wall recoil.
    const speed=p.rampImpact&&p.impact&&p.impact<=8?recoilSpeed(p.dx,p.dy):
      p.v/scale+(p.impact&&p.impact<=8?0:p.force||0)
    if(speed>=256-1e-8){
      if(p.hopping)p.air=p.hopping=p.hopV=0
      p.hopZ=1;p.skipV=128
      takeoffSound(p,'seam')
    }
  }
  // $81:B7C1 updates the GP coin count before the engine reads its cap.
  if(tile===26)onCoin?.()
  // $80:EA10 consumes an extra unit on material $52 and above.
  if(p.star&&!p.rivalStar&&p.star<ticks.star&&tile>=82)p.star--
  if(road.surface){
    if(p.launch>0)p.launch--
    if(routed&&tile===16&&!p.air&&!p.launch&&p.v>7){p.launch=p.boost?96:52;p.air=35}
    if(routed&&!p.feather&&!featherLanding&&!p.rampZ&&tile!==16&&!road.arena&&p.v>3&&Math.abs(p.side)<12&&road.crossing(p.s)&&Math.abs(angle(p.dir-road.at(p.s).dir))<.8){
      p.launch=Math.max(p.launch,12)
      if(!p.air)p.air=15
    }
    // Rolling backwards over a Rally jump must not repeatedly relaunch
    // the kart or trigger a forward boost before it can take a run-up.
    if(road.dx===35&&p.reverseSpeed&&(tile===22||tile===28))tile=76
    if(tile===22&&!p.air&&!p.star&&!p.spin){
      if(gba&&!p.onFloorBoost)p.floorBoost=(p.floorBoost||0)+1
      p.ink=0
      // $80:B47B reloads the boost on each occupied tile.
      p.mushroom=true
      p.boost=Math.max(gba?34:31,p.boost)
    }
    if(gba)p.onFloorBoost=tile===22&&!p.air&&!p.star&&!p.spin
    // Start_slip_mark ($80:B425): $0300 incoming speed and no star.
    // Post-hit protection guards against weapons, not slippery ground.
    let oil=tile===24
    // On live SNES courses also sample the two visible tyre tracks.
    // GBA uses the same material number for ice patches on Snow Land.
    if(!oil&&road.oil&&extensions&&tile>=64&&tile<80&&p.v>=768*scale){
      const ox=.86*Math.sin(dir),oy=.86*Math.cos(dir)
      const y0=p.y-(road.mirror?-.4:.4)
      oil=road.surface(p.x-ox,y0+oy)===24||road.surface(p.x+ox,y0-oy)===24
    }
    if(oil&&p.v>=768*scale&&!p.star&&!p.ghost&&!p.mega&&!p.rocket&&
       !p.air&&!p.rampZ&&p.skipV==null&&!p.spin&&!p.skidSpin){
      cancelDrift(p)
      if(routed)p.spin=30
      else{
        const flip=p.mirror?-1:1
        p.lean??=0
        p.skidSpin=p.lean*flip<0?-flip:flip
        p.spin=1
        p.slide=p.skid=p.slideTime=0
      }
    }
  }
  // The landing frame still uses the airborne surface. Low flights can
  // hit a wall before touching the ground, just like a feather jump.
  const rampLanding=p.rampZ>0&&!p.air
  const perimeter=!p.air&&Math.max(Math.abs(p.x),Math.abs(p.y))>=192*(road.art?.resolution??1)
  // BGcheck_back holds the last address sampled below four pixels.
  // BG_mirror decodes a signed address delta on 128-tile maps.
  const firstLow=p.rampZ>0&&p.rampZ<1024&&p.rampZ-p.rampV>=1024
  let rampDelta
  if(p.rampZ>0&&p.rampZ<1024&&road.tileIndex&&road.art?.resolution!==2){
    const address=road.tileIndex(p.x,p.y-probeOffset)
    if(firstLow&&p.rampProbe!=null)rampDelta=address-p.rampProbe
    p.rampProbe=address
  }else if(!p.rampZ&&p.rampProbe!=null)delete p.rampProbe
  // $80:FA5A skips the wall probe above four pixels. When the first
  // low probe is already in a wall there is no entry face. BG_mirror
  // still locks steering and the first clear tile applies restitution.
  if(p.embeddedLanding&&tile<128){
    p.embeddedLanding=false
    if(tile===36&&p.rampZ){
      // Leaving the wall over lava during descent starts the recoil
      // lock in flight. The kart already points out of the wall, so
      // cancel the X reversal before applying the face's restitution.
      const vertical=road.tileIndex(x,p.y)!==road.tileIndex(p.x,p.y)
      if(vertical)p.dx=-p.dx
      rebound(p,vertical,false,true)
    }
    if((tile===36||tile===32||tile===40)&&!p.air&&!p.rampZ){
      // The first field outside the wall consumes the first lock
      // step. Recovery carries the reflected vector for eight more.
      p.impact=2
      beginRescue(p,road,tile,extensions)
      return
    }
  }
  if(!routed&&tile>=128&&(!p.launch||perimeter||p.rampZ>0&&p.rampZ<1024)){
    // BGcheck-p.asm select_1. A jump across several rows can leave
    // the table entirely (mirror_error), so there is no entry normal.
    const face=rampDelta<0?Math.max(0,-rampDelta-122):rampDelta===1?0:rampDelta-126
    const xFace=face===0||face===4,yFace=face===2||face===6
    // A low landing inside a thick Rally wall can reflect between two
    // solid cells forever. Use the existing embedded-landing escape.
    const trapped=road.dx===35&&p.impact===1&&road.surface(x,y-probeOffset)>=128
    const buried=p.embeddedLanding||trapped||firstLow&&!(face>=0&&face<8)
    if(buried){
      const flip=road.mirror?-1:1
      const cell=v=>Math.floor((v/.4+512+1e-8)/8)
      if(p.embeddedLanding){
        p.verticalRecoil=cell(x)!==cell(p.x)
        if(p.verticalRecoil)p.dx=-p.dx
        if(cell(y*flip-.4)!==cell(p.y*flip-.4))p.dy=-p.dy
      }
      p.embeddedLanding=(p.embeddedLanding||0)+1
      // $80:F95F switches to a one-pixel diagonal escape after
      // eight consecutive probes inside the wall.
      if(p.embeddedLanding>8){
        const quadrant=(Math.round(p.dir*flip/turnUnit)+16384)>>14&3
        p.dx=quadrant<2?256:-256
        p.dy=(quadrant===1||quadrant===2?256:-256)*flip
      }
      if(p.rampZ)rampMotion(p,road.art?.theme)
      if(p.embeddedLanding===1){
        wallContact(p,tile)
        cancelDrift(p)
        rebound(p,false,false,true)
      }
      return
    }
    if(p.rampZ)rampMotion(p,road.art?.theme)
    else p.launch=0
    cancelDrift(p)
    if(p.mushroom)p.boost++
    else p.boost=0
    const probe=y-probeOffset
    // A diagonal can strike two inside faces on consecutive ticks.
    // Only reflect axes crossed this tick. At a protruding corner both
    // projected axis probes remain clear, so both components reverse.
    const inside=!firstLow&&!p.feather&&!featherLanding&&road.surface(x,probe)>=128&&p.impact!==1
    if(inside&&!p.rampZ){resetKart(p,road,extensions);return}
    const vertical=xFace||!yFace&&road.surface(p.x,probe)>=128
    const horizontal=yFace||!xFace&&road.surface(x,p.y-probeOffset)>=128
    wallContact(p,tile)
    rebound(p,inside?false:vertical,!inside&&vertical===horizontal&&!p.feather&&!featherLanding,inside)
    if(tile===130||tile===132)p.breakIndex=road.tileIndex(p.x,p.y-probeOffset)
  }else if(!p.impact||recover(p,steer,!!(keys&(DRIFT|BRAKE)),!!(keys&GAS),featherLanding,!!(keys&BRAKE),cc,landed)===false){
    const pending=p.force
    // The landing tick still uses the takeoff material for acceleration.
    const kartLocked=p.bump>0
    const bump=tile===18||tile===28
    // A skip unwinds body lean by $E0 even if skid has already ended.
    if(tile===34&&!landed&&(!p.air||p.hopping&&p.air>=17)&&!p.rampZ&&
       (p.skid||(p.lean||p.slide)&&p.v/scale+(p.force||0)>=512)){
      p.skid=0;p.push=1
    }
    const surface=p.lowRamp||p.rampZ||bump||landed||gba&&p.skipV!=null?p.material??64:tile??64
    integrate(p,cc,steer,!!(keys&GAS),!!(keys&BRAKE),!!(keys&DRIFT),surface,bump,road.art?.theme,rampLanding&&tile===34,undefined,landed&&tile===34)
    if(landed&&p.rampImpact){p.rampImpact=false;p.releaseRebound=2}
    // A glancing impact during a previous spin clears the spin control
    // word after the movement update, leaving one last deceleration.
    if(p.keepImpulse){p.force=pending;p.keepImpulse=false}
    if(!routed&&(p.lowRamp||p.rampZ||(tile===16||bump)&&!p.air&&!p.launch)){
      if(!p.rampZ&&!p.lowRamp)takeoffSound(p,bump?'dirtjump':p.mushroom?'dashjump':'jump')
      if(p.mushroom){p.mushroom=false;p.boost=0}
      rampMotion(p,road.art?.theme,bump)
      // A kart lock delays consumption of the full pending thrust.
      if(kartLocked)p.force=pending
    }
  }else if(!routed&&(p.rampZ||tile===16&&!p.air&&!p.launch)){
    // The ramp still advances while a wall impact locks the steering.
    const pending=p.force
    rampMotion(p,road.art?.theme)
    if(p.impact<=9)p.force=pending
  }
  if(p.feather||featherLanding)p.faceOffset=pose
  if(p.pitFlip){
    if(!p.rampZ||p.rampV<0&&p.air<=25)p.pitFlip=false
    else p.faceOffset=(57-p.air)*(p.mirror?2048:-2048)
  }
  if(road.sandPull&&!p.air&&!p.rampZ&&!p.star&&!p.boost&&!p.rocket)road.sandPull(p)
  if(gba)circuitSlip(p,(keys&BRAKE)&&!steer,p.v/scale)
  if(routed)return
  if(tile===34&&(!p.air||p.hopping&&p.air>=17)&&!p.launch&&!featherLanding){
    p.ink=0
    // Both takeoff steps are still at water level. Apply the dirt
    // takeoff penalty before selecting a skip or a submerged kart.
    if(p.hopping)p.hopping=p.hopZ=p.hopV=p.air=0
    // A landing straight into water keeps the ramp force fraction and skid.
    const rampSkid=(rampLanding||landed)&&p.skid
    if(rampLanding&&p.rampForce!=null)p.force=p.rampForce
    cancelDrift(p);enterWater(p,!!(keys&GAS),dir,Number(!!(previous&RIGHT))-Number(!!(previous&LEFT)),steer,!!(keys&(BRAKE|DRIFT)))
    if(rampSkid&&p.water<0)p.skid=rampSkid
    return
  }
  // On the last hop step over a gap the kart still steers. Sample
  // the void on the next step, using the new movement vector.
  // The two takeoff steps still have zero height, even after the
  // upward impulse has been set. A gap can interrupt that hop.
  // No driving route out of this island. Lakitu returns any stranded
  // driver to a safe run-up behind them, with the usual recovery cost.
  if(road.rallySection&&!p.air&&!p.rampZ&&!p.hopZ&&!p.launch&&road.rallySection(p.x,p.y-probeOffset)===0){
    beginRescue(p,road,tile,extensions,road.safe(p.s-24,0,true))
    return
  }
  const gap=tile===32||tile===40
  const grounded=gap?!landed&&(!p.air||p.hopping&&p.air>=17):!p.air
  if(tile>=32&&tile<64&&grounded&&!p.launch&&!featherLanding&&!rampLanding){
    // Falling cancels this tick's steering, but keeps its displacement.
    p.heading=p.dir=dir
    beginRescue(p,road,tile,extensions)
    return
  }
  const pt=road.locate(p)
  p.s=pt.s;p.side=pt.side
}
