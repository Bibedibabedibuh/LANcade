import {engineFor,integrate,vector,reflectWall,rebound,recover,recoilSpeed,clearMotion,turnUnit,unit,scale,enterWater,waterMotion,rampMotion} from './physics.js'
import {navigation,planRecovery,moveRecovery,carryCrushed,flatRise,cloudAnchor,approachLift,rescueSprites} from './rescue.js'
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
export const packNames=new Map([['classic','Classic'],['horizons','Horizons']])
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
export function courseInCup(first,heat){
  const cup=cupFor(first)
  return cup.first+(first-cup.first+heat)%cup.tracks.length
}
// Shared by the LAN intermission and final podium. The solo GP keeps
// the ROM's separate ordering of equally scoring championship rows.
export function lanCupOrder(cup){
  const rows=new Map(cup.map(row=>[row.id,row]))
  return (a,b)=>{
    const left=rows.get(a.id),right=rows.get(b.id)
    return Number(!!a.dnf)-Number(!!b.dnf)||right.points-left.points||
      right.wins-left.wins||left.last-right.last
  }
}
// Stable lobby IDs. The two optional driver sheets may be installed independently.
export const guestStart=16, kirby=17, ryu=21, catalogStart=22
// Name, driving class, sound family, source in the local catalog.
const additions=[
  ['Aqua-Koopa',3,3,'01A'],['Bob-omb',1,7,'06A'],['Mega Man',0,4,'11B'],
  ['Samus',0,0,'12A'],['Tails',1,5,'14A'],['Sonic',3,3,'15A'],['Link',0,4,'16A'],
  ['Dry Bones',3,3,'22A'],['Röhren-Kart',2,2,'25A'],['Rosalina',0,1,'27A'],
  ['Diddy Kong',1,5,'28A'],['Donkey Kong',2,6,'29A'],['Goomba',1,7,'30A'],
  ['Toadsworth',3,7,'34A'],['Raphael Raven',2,6,'46A'],['Shy Guy',3,3,'47A'],
  ['Wart',2,2,'49A'],['Dry Bowser',2,2,'50A'],['König Buu Huu',2,2,'51A'],
  ['Baby Luigi',1,4,'53A'],['Baby Mario',1,0,'baby-red']
]
export const drivers=['Mario','Peach','Bowser','Koopa','Luigi','Yoshi','DK Jr.','Toad','Wario','Daisy','Bowser Jr.','Kamek','Waluigi','Birdo',null,'Toadette',
  'Bomberman','Kirby','M. Bison','Blanka','Chun-Li','Ryu',...additions.map((d,i)=>i?d[0]:null)]
const samus=catalogStart+additions.findIndex(d=>d[3]==='12A')
// Only the art changes with a variant. The lobby seat, stats and sound family stay put.
export const catalogRows=[
  ...additions.map((d,i)=>i?[catalogStart+i,undefined,d[3]]:[3,'aqua',d[3],'Aqua',d[0]]),
  [0,'fire','19A','Feuer','Feuer-Mario'],[0,'hammer','20A','Hammer','Hammer-Mario'],
  [0,'metal','52E','Metall','Metallmario'],[4,'fire','19B','Feuer','Feuer-Luigi'],
  [3,'wings','52A','Parakoopa','Parakoopa'],
  [5,undefined,'green'],[5,'red','red','Rot','Yoshi · Rot'],[5,'blue','blue','Blau','Yoshi · Blau'],
  [5,'yellow','yellow','Gelb','Yoshi · Gelb'],
  [samus,'red','12B','Rot','Samus · Rot'],[samus,'helmet','12C','Helm','Samus · Helm'],
  ...[[8,'17A'],[9,'10A'],[10,'33A'],[11,'08B'],[12,'54A'],[13,'05A'],[15,'35A']]
    .map(([id,code])=>[id,undefined,code])
]
// IDs 8–15 only exist when their selected sheet is installed. Slot 14 has no racing sheet.
export function availableDriver(id,catalog,guests){
  return !!drivers[id]&&(id<8||(id>=guestStart&&id<catalogStart?!!guests:!!catalog))
}
export const catalogCell=40
const rows=drivers.map(()=>new Map())
catalogRows.forEach(([id,skin],i)=>rows[id].set(skin,i))
export const catalogRow=(id,skin)=>rows[id]?.get(skin)
export function variants(id,hasCatalog,hasGuests){
  if(id===ryu&&hasGuests)return [['','Ryu'],['ken','Ken']]
  if(!hasCatalog||!rows[id])return []
  const options=[]
  for(const [skin,row] of rows[id])if(skin)options.push([skin,catalogRows[row][3]])
  if(options.length)options.unshift(['',id===samus?'Blau':id===5?'Grün':'Original'])
  return options
}
export const driverName=(id,skin)=>id===ryu&&skin==='ken'?'Ken':
  catalogRows[catalogRow(id,skin)]?.[4]||(id===samus?'Samus · Blau':drivers[id])
export const guestRow=(id,skin)=>id-guestStart+Number(id===ryu&&skin==='ken')
export const soundDriver=id=>id<guestStart?id%8:id<catalogStart?[0,7,2,6,3,4][id-guestStart]:additions[id-catalogStart][2]
export const ranks=[[3,3,3],[2,5,3],[5,2,2],[3,3,5]]
export const driverClass=[0,1,2,3,0,1,2,3,2,0,1,3,2,0,1,3,0,1,2,2,3,0,...additions.map(d=>d[1])]
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const wrap=(v,n)=>((v%n)+n)%n
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const colors=['#ff613d','#31e4d8','#ffca26','#b182ff','#6dda36','#ff548c','#38afff','#ff8942','#a8f4ff','#fdf7e4','#bac1ff','#eb80ef']
export const items=['','Turbo-Pilz','Banane','Grünpanzer','3× Banane','3× Grünpanzer','3× Rotpanzer','3× Turbo-Pilz','Blooper','Feuerblume','Bob-omb','Goldener Turbo-Pilz','Stachi-Panzer','Kugelwilli','Bumerangblume','Super-Hupe','Mini-Pilz','Rotpanzer','Feder','Stern','Münze','Blitz','Buu Huu']
export const allItems=(1<<(items.length-1))-1
const battleAttacks=[2,3,4,5,6,9,10,12,13,14,15,16,17,19,21].reduce((mask,k)=>mask|1<<(k-1),0)
export function battleRequirement(settings,count){
  if(settings.mode!=='arena'||!settings.balloons)return ''
  if(count<2)return 'Für den Ballonkampf fehlt ein zweites Kart. Du kannst einen Bot hinzufügen.'
  return settings.enabled&battleAttacks?'':'Aktiviere für den Ballonkampf mindestens ein Angriffsitem.'
}
export const classicOrder=[1,18,19,2,3,17,22,20,21]
export const classicItems=classicOrder.reduce((bits,k)=>bits|1<<(k-1),0)
// The SNES alternates the kart on consecutive fields. In the middle
// 896 fields only its own driver can see it. Use a constant half opacity
// for the alternating image, independently of display and network rate.
export const booHidden=p=>p.ghost>126&&p.ghost<=ticks.ghost-130
export const stolenIcon=-1
export const explosion=99
export const behind=p=>({x:p.x-2.25*Math.cos(p.dir),y:p.y-2.25*Math.sin(p.dir)})
export const BACK=64
export function orbit(p,tick,i){
  const a=tick*.077+(p.orbitSlots?.[i]??i)*2*Math.PI/3
  return {x:p.x+Math.cos(a)*2.1,y:p.y+Math.sin(a)*2.1}
}
export function pickups(road,enabled=classicItems){
  if(road.art?.drops)return road.art.drops.filter(d=>enabled||!d[2]).map(([x,y,box])=>({
    ...road.world(x,y),box:!!box,wait:0,
    cell:road.art.panelArt?(y-(box?1:.5))*128+x-(box?1:.5):null
  }))
  return []
}
export function course(index=0,mirror=false,mode='race'){
  const track=tracks[index]
  const cfg=mode==='trial'&&track.trialTerrain?
    {...track,terrain:track.trialTerrain,ground:track.trialGround,drops:[]}:track
  const pts=cfg.points, samples=[]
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
    const base=Math.floor(p.s/step)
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
  const cells=new Uint8Array(16384),runs=atob(cfg.terrain)
  for(let i=0,k=0;i<runs.length;i+=2){
    const n=runs.charCodeAt(i)
    cells.fill(runs.charCodeAt(i+1),k,k+n);k+=n
  }
  const flip=mirror?-1:1
  road.arena=cfg.arena
  road.world=(x,y)=>({x:(x-64)*3.2,y:(y-64)*3.2*flip})
  // An exact tile edge may drift a few ulps below the integer after many
  // additions of .4/256. Keep a margin far below one DSP coordinate step.
  const cell=v=>Math.floor(v/3.2+64+1e-10)
  road.surface=(x,y)=>{
    const a=cell(x),b=cell(y*flip)
    // The void continues beyond the outer row of a suspended track.
    if(a<0||b<0||a>=128||b>=128){
      // Evening Isles 2 continues into deep water beyond the map.
      if(cfg.fish&&cfg.id==='map-6'&&cfg.key.startsWith('horizons/'))return 34
      if(cfg.fish&&b===-1&&a>=0&&a<128&&cells[127*128+a]===34)return 34
      const edge=cells[cfg.edgeTile??0]
      return edge===32||edge===40?edge:38
    }
    return cells[b*128+a]
  }
  // $80:FBF3 queues a break in one of eight slots. $80:FC2C visits
  // one slot per frame, changing the visual tile and grip together.
  road.broken=[]
  road.blockStages=[]
  road.tileIndex=(x,y)=>cell(y*flip)*128+cell(x)
  const blocks=new Map(),slots=Array(8).fill(null)
  let write=0
  road.breakBlock=(index,stage=4)=>{
    let n=blocks.get(index)
    if(n===undefined){
      if(cells[index]!==130&&cells[index]!==132)return
      n=road.broken.length
      blocks.set(index,n)
      road.broken.push(index)
    }else if(road.blockStages[n]>=stage)return
    cells[index]=cfg.blockTypes?.[stage-1]??(cells[index]===130?32:78)
    road.blockStages[n]=stage
  }
  road.hitBlock=index=>{
    if(!cfg.blockTypes)return road.breakBlock(index)
    if(slots[write])return
    slots[write]={index,stage:0}
    write=(write+1)&7
  }
  road.advanceBlocks=clock=>{
    const j=clock&7,block=slots[j]
    if(!block)return
    road.breakBlock(block.index,++block.stage)
    if(block.stage===4)slots[j]=null
  }
  if(cfg.panelArt&&cfg.drops.length){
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
    road.setCoin=(cell,available)=>{cells[cell]=available?26:material}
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
  // GP plants share the trial's four active slots at tile centres.
  road.moleGrid=mode==='cup'&&cfg.objectType===3
  const plantGrid=mode==='cup'&&cfg.objectType===4
  road.castle=mode==='cup'&&cfg.objectType===2&&cfg.obstacles.length===16
  const centered=cfg.pipeCuts||mode==='trial'||plantGrid||road.moleGrid||road.castle
  const offset=(mode==='trial'||mode==='cup')&&cfg.theme===2 ? 1.25 : centered ? .5 : 1
  road.obstacles=cfg.obstacles.map(([x,y])=>{
    const pos=road.world(x+offset,y+offset)
    return suspended?{...pos,lift:16*.4}:pos
  })
  const groups=(mode==='trial'||mode==='cup'&&cfg.objectType===1||plantGrid||road.moleGrid||road.castle)&&trialGroups[cfg.key.startsWith('horizons/')?'horizons':'classic'][Number(cfg.id.slice(4))]
  if(groups?.zones&&cfg.objectType===1){
    const {zones,points}=groups
    road.obstacles=Array.from({length:points.length/2},(_,i)=>road.world(points[2*i]+.5,points[2*i+1]+.5))
    road.groupAt=zone=>zones[zone]??zones.at(-1)
  }else if(groups?.cuts&&(road.castle||[3,4].includes(cfg.objectType))){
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
    for(let i=0;i<60;i++){
      const point=at(s-i,i?0:side)
      const t=road.surface(point.x,point.y)
      if(arenaGrid){
        // The probe samples one map pixel ahead. A grid slot right
        // behind a ramp can launch a stationary kart at the green light.
        const probe=road.surface(point.x,point.y-flip*.4)
        if(probe===16||probe===22||probe>=128||probe>=32&&probe<64)continue
      }
      if(t<128&&(t<32||t>=64))return {...point,s:s-i,side:i?0:side}
    }
    return {...at(s),s,side:0}
  }
  return road
}

export const LEFT=1,RIGHT=2,GAS=4,BRAKE=8,DRIFT=16,FIRE=32
export const profiles=['Allround','Leicht','Schwer','Wendig']
// MK8 Deluxe's middle Mini-Turbo stat at 60 Hz. Keep mushroom and drift timers separate.
export const turboColors=['#bbbcd0','#19beff','#ff8a15','#ff4dc2']
// $1030 bits 6–7 select two sizes in eight-step intervals at both
// ends of the timer. The visible kart trails the sprite command.
export function lightningSize(timer){
  if(timer<=0||timer>=ticks.lightning)return 1
  return (timer>=1024||timer<64)&&(timer&8) ? .75 : .625
}
export const turboLabels=['Drift','Mini-Turbo','Super-Mini-Turbo','Ultra-Mini-Turbo']
export function cancelDrift(p){
  p.drift=false
  p.driftDir=p.charge=p.spark=p.turbo=p.turboLevel=0
}
export function updateDrift(p,keys,steer,landed=false){
  if(p.driftTurbo===false){cancelDrift(p);return}
  if(p.turbo>0){
    p.turbo--
    if(!p.turbo)p.turboLevel=0
  }
  if(p.spin||p.rocket||p.rescue||p.v<=7||p.impact&&p.impact<=8||p.shellWait||p.bananaWait||p.trapLock){
    cancelDrift(p)
    return
  }
  // The air counter reaches zero before rampMotion resolves touchdown.
  // A shallow-water skip uses its own vertical velocity, not that counter.
  const grounded=!p.air&&!p.rampZ&&!p.lowRamp&&p.skipV==null
  if(!(keys&DRIFT)){
    if(p.spark&&grounded){
      const duration=[0,30,90,150][p.spark]
      if(duration>=p.turbo||!p.turbo){p.turbo=duration;p.turboLevel=p.spark}
    }
    p.drift=false;p.driftDir=p.charge=p.spark=0
    return
  }
  if(!p.driftDir&&steer)p.driftDir=steer
  p.drift=!!p.driftDir
  if(!p.drift||!grounded||landed||!steer&&Math.abs(p.turn)<.08)return
  p.charge=Math.min(828,(p.charge||0)+(steer===p.driftDir?5:2))
  p.spark=p.charge>=828?3:p.charge>=542?2:p.charge>=256?1:0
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
export function resetKart(p,road){
  const pos=p.fall?.target||landing(p,road)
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
function beginRescue(p,road,tile){
  const plan=planRecovery(p,road,tile)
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
  }else if(tile===32||tile===40||tile===34||tile===36){
    p.rescue=recoveryTicks
    p.fall={x:p.x,y:p.y,dir:p.dir,target:landing(p,road),water:tile===34,lava:tile===36}
    p.water=p.waterZ=p.waterV=p.waterExit=0
  }
}
function recoverKart(p,road,keys,cc){
  p.dx=p.dy=0
  if(p.rescue===1){
    const hoisted=p.fall?.duration
    const top=p.fall?.abyss?cloudAnchor(p.driver):40
    // Keep the last buffered OBJ pose across resetKart for one frame.
    if(p.fall?.abyss)p.exitLift=rescueSprites(p,1).shift
    const abyssHit=p.fall?.abyss&&!!p.fall.rebound
    const reflected=!!p.fall?.rebound||!!p.waterRebound
    p.waterRebound=false
    resetKart(p,road)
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
// Leave room for steering after the autopilot releases. The route itself
// crosses jumps, water and walls, so probe the outgoing tangent as well.
function rocketLanding(p,road){
  const dx=Math.cos(p.dir),dy=Math.sin(p.dir)
  const y=p.y+(road.mirror?.4:-.4)
  for(let i=0;i<=16;i++){
    const tile=road.surface(p.x+i*dx,y+i*dy)
    if(tile>=128||tile>=32&&tile<64)return false
  }
  return true
}

export function drive(p,keys,road,cc,onCoin){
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
  advanceKart(p,keys,road,cc,onCoin)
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

function advanceKart(p,keys,road,cc,onCoin){
  if(p.exitLift!=null)delete p.exitLift
  if(p.rescueCost&&!--p.rescueCost)p.coins=Math.max(0,p.coins-2)
  if(!p.boost)p.mushroom=false
  else if(p.mushroom&&p.bump)p.boost++
  if(p.rescueShield!==p.shield)p.rescueShield=0
  for(const key of ['air','spin','boost','shield','rescueShield','rescue','ink','mini','rocket','horn','ghost','feather','contactLock','lakituExit'])if(p[key]>0)p[key]--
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
  if(p.rocket){
    cancelDrift(p);clearMotion(p)
    // Spend part of the flight speed closing the lateral gap. Advancing
    // by the full speed while still off course can keep the target ahead
    // indefinitely on a straight, or skip a nearby finish stripe.
    const here=road.at(p.s)
    const joining=Math.hypot(p.x-here.x,p.y-here.y)>1e-8
    p.s+=joining?1.7:2.45
    const target=road.at(p.s)
    const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)
    if(joining&&d>2.45){
      p.x+=dx*2.45/d;p.y+=dy*2.45/d
      p.dir=Math.atan2(dy,dx)
      p.side=(p.y-target.y)*Math.cos(target.dir)-(p.x-target.x)*Math.sin(target.dir)
    }else{
      Object.assign(p,target)
      p.side=0
    }
    road.updateZone?.(p)
    p.heading=p.dir;p.turn=p.rack=0;p.v=44
    p.held=keys
    if(p.rocket===1){
      if(rocketLanding(p,road))vector(p,Math.round(p.v/scale))
      else {p.rocket++;p.shield=Math.max(p.shield,62)}
    }
    return
  }
  if(p.rescue){
    road.updateZone?.(p)
    recoverKart(p,road,keys,cc)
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
    const probe=p.y-(road.mirror?-.4:.4)
    const t=road.surface(p.x,probe)
    const shore=t<32||t>=64&&t<128
    const landing=p.water<0&&!p.waterBump&&p.waterZ+p.waterV-26<0
    if(t>=128&&landing){
      // Landing on the bank's wall starts a grounded recoil. A water
      // lock here would survive the landing and suppress the next hit.
      p.water=p.waterV=p.waterZ=0
      const vertical=road.surface(p.x,y-(road.mirror?-.4:.4))>=128
      const horizontal=road.surface(x,probe)>=128
      rebound(p,vertical,vertical===horizontal)
    }else if(shore&&landing){
      // A dry landing keeps the accumulated steering rack.
      p.water=p.waterV=p.waterZ=0
      integrate(p,cc,steer,!!(keys&GAS),!!(keys&BRAKE),!!(keys&DRIFT),t,false,road.art?.theme,false,p.material)
    }else if(t>=128&&p.water>0&&!p.waterBump){
      const rack=p.rack
      rebound(p,road.surface(p.x,y-(road.mirror?-.4:.4))>=128)
      p.swimSteer=Number(!!(previous&RIGHT))-Number(!!(previous&LEFT))
      p.heading=p.dir=facing+p.swimSteer*128*turnUnit
      p.rack=rack;p.impact=0;p.waterBump=9;p.waterRebound=true;p.water++
    }else{
      const lastSteer=Number(!!(previous&RIGHT))-Number(!!(previous&LEFT))
      if(t>=128&&p.water<0&&p.waterZ<1024&&!p.waterBump){
        // A low skip can reach a projecting corner from open water.
        // As on land, test both axes before choosing the rebound.
        const vertical=road.surface(p.x,y-(road.mirror?-.4:.4))>=128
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
      p.exitTop=Math.min(32,swimming-183)
      p.lakituExit=Math.max(0,p.exitTop+34)
    }
    if(!p.waterBump)p.swimSteer=0
    if(p.water>=260){p.heading=p.dir=facing;beginRescue(p,road,34)}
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
  updateDrift(p,keys,steer,landed)
  const x=p.x,y=p.y,dir=p.dir
  if(p.bot==null||p.crush){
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
    }else if(p.bot==null&&road.surface?.(p.x,p.y-(road.mirror?-.4:.4))===36){
      const fall=planRecovery(p,road,36)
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
  let tile=overWall?64:road.surface?.(p.x,p.y-(road.mirror?-.4:.4))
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
  }else if(tile===30&&p.bot==null&&!landed&&(!p.air||p.hopping&&p.air>=17)&&!p.rampZ&&!p.lowRamp){
    // $80:B69D overrides a requested hop until it has gained height.
    // Test the speed word after acceleration or the pending wall recoil.
    const speed=p.rampImpact&&p.impact&&p.impact<=8?recoilSpeed(p.dx,p.dy):
      p.v/scale+(p.impact&&p.impact<=8?0:p.force||0)
    if(speed>=256-1e-8){
      if(p.hopping)p.air=p.hopping=p.hopV=0
      p.hopZ=1;p.skipV=128
    }
  }
  // $81:B7C1 updates the GP coin count before the engine reads its cap.
  if(tile===26)onCoin?.()
  // $80:EA10 consumes an extra unit on material $52 and above.
  if(p.star&&!p.rivalStar&&p.star<ticks.star&&tile>=82)p.star--
  if(road.surface){
    if(p.launch>0)p.launch--
    if(p.bot!=null&&tile===16&&!p.air&&!p.launch&&p.v>7){p.launch=p.boost?96:52;p.air=35}
    if(p.bot!=null&&!p.feather&&!featherLanding&&!p.rampZ&&tile!==16&&!road.arena&&p.v>3&&Math.abs(p.side)<12&&road.crossing(p.s)&&Math.abs(angle(p.dir-road.at(p.s).dir))<.8){
      p.launch=Math.max(p.launch,12)
      if(!p.air)p.air=15
    }
    if(tile===22&&!p.air&&!p.star&&!p.spin){
      p.ink=0
      // $80:B47B reloads the boost on each occupied tile.
      p.mushroom=true
      p.boost=Math.max(31,p.boost)
    }
    // $80:B425 checks the incoming speed word before oil starts a spin.
    if(tile===24&&p.v>=768*scale&&!p.star&&!p.ghost&&!p.shield&&!p.air&&!p.skidSpin){
      cancelDrift(p)
      if(p.bot!=null){p.spin=30;p.shield=75}
      else{
        const flip=p.mirror?-1:1
        p.skidSpin=p.lean*flip<0?-flip:flip
        p.spin=1
        p.slide=p.skid=p.slideTime=0
      }
    }
  }
  // The landing frame still uses the airborne surface. Low flights can
  // hit a wall before touching the ground, just like a feather jump.
  const rampLanding=p.rampZ>0&&!p.air
  const perimeter=!p.air&&Math.max(Math.abs(p.x),Math.abs(p.y))>=192
  // $80:FA5A skips the wall probe above four pixels. When the first
  // low probe is already in a wall there is no entry face. $FAEA
  // reflects only subsequent changes of tile until the kart escapes.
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
      beginRescue(p,road,tile)
      return
    }
  }
  if(p.bot==null&&tile>=128&&(!p.launch||perimeter||p.rampZ>0&&p.rampZ<1024)){
    const buried=p.embeddedLanding||p.rampZ>0&&p.rampZ<1024&&p.rampZ-p.rampV>=1024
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
      return
    }
    if(p.rampZ)rampMotion(p,road.art?.theme)
    else p.launch=0
    cancelDrift(p)
    if(p.mushroom)p.boost++
    else p.boost=0
    const probe=y-(road.mirror?-.4:.4)
    // A diagonal can strike two inside faces on consecutive ticks.
    // Only reflect axes crossed this tick. At a protruding corner both
    // projected axis probes remain clear, so both components reverse.
    const inside=!p.feather&&!featherLanding&&road.surface(x,probe)>=128&&p.impact!==1
    if(inside&&!p.rampZ){resetKart(p,road);return}
    const vertical=road.surface(p.x,probe)>=128
    const horizontal=road.surface(x,p.y-(road.mirror?-.4:.4))>=128
    rebound(p,inside?false:vertical,!inside&&vertical===horizontal&&!p.feather&&!featherLanding,inside)
    if(tile===130||tile===132)p.breakIndex=road.tileIndex(p.x,p.y-(road.mirror?-.4:.4))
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
    const surface=p.lowRamp||p.rampZ||bump||landed?p.material??64:tile??64
    integrate(p,cc,steer,!!(keys&GAS),!!(keys&BRAKE),!!(keys&DRIFT),surface,bump,road.art?.theme,rampLanding&&tile===34,undefined,landed&&tile===34)
    if(landed&&p.rampImpact){p.rampImpact=false;p.releaseRebound=2}
    // A glancing impact during a previous spin clears the spin control
    // word after the movement update, leaving one last deceleration.
    if(p.keepImpulse){p.force=pending;p.keepImpulse=false}
    if(p.bot==null&&(p.lowRamp||p.rampZ||(tile===16||bump)&&!p.air&&!p.launch)){
      if(p.mushroom){p.mushroom=false;p.boost=0}
      rampMotion(p,road.art?.theme,bump)
      // A kart lock delays consumption of the full pending thrust.
      if(kartLocked)p.force=pending
    }
  }else if(p.bot==null&&(p.rampZ||tile===16&&!p.air&&!p.launch)){
    // The ramp still advances while a wall impact locks the steering.
    const pending=p.force
    rampMotion(p,road.art?.theme)
    if(p.impact<=9)p.force=pending
  }
  if(p.feather||featherLanding)p.faceOffset=pose
  if(p.bot!=null)return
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
  const gap=tile===32||tile===40
  const grounded=gap?!landed&&(!p.air||p.hopping&&p.air>=17):!p.air
  if(tile>=32&&tile<64&&grounded&&!p.launch&&!featherLanding&&!rampLanding){
    // Falling cancels this tick's steering, but keeps its displacement.
    p.heading=p.dir=dir
    beginRescue(p,road,tile)
    return
  }
  const pt=road.locate(p)
  p.s=pt.s;p.side=pt.side
}
