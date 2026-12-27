import {roadProfile} from './pack-rules.mjs'
import {fishImpact} from '../../public/kart95/physics.js'
import {cancelDrift,courseFish} from '../../public/kart95/track-core.js'

import {draw} from './random.mjs'

function drift(s,distance){
  const v=draw(s)&127
  // Keep the measured Time Trial boundary. In the shared GP stream
  // an offset of exactly -32 still uses the half-speed draw.
  if(distance< -32||distance===-32&&!s.shared)return v
  if(distance>=32)return -v
  return (v&1?1:-1)*(v>>1)
}

// Time Trial $0038 = 337, first controllable field. Coordinates relative
// to the sector's four anchors, in 1/256 map pixels. Both courses of
// each pack share this phase. Older menu captures start 41-55 ticks later.
const green=[
  {seed:29844,offsets:[[5134,-3556,-16,40,10,141],[-7262,-3319,-63,-49,0,-240],[-515,-4820,2764,62,-1,-30],[-3352,-2713,2489,0,-1,-103]]},
  {seed:5653,offsets:[[4645,-2997,363,54,-30,-107],[-4226,-3035,2586,4,-38,-82],[3728,3655,170,-38,-12,-81],[1225,-8666,1887,0,-35,-106]]}
]
// Fresh Classic Star Cup grid. The seed precedes the ordinary draw
// at green, positions are the first controllable field relative to anchors.
const gpGreen=[
  {seed:46451,offsets:[[-4607,-1653,419,13,36,156],[345,-6562,842,-15,-56,-49],[54,-5598,1452,10,-5,-37],[-5182,-5239,1676,-11,-12,-169]]},
  {seed:18665,offsets:[[-1210,1992,1349,-37,-28,-28],[5014,-1891,483,-9,-59,11],[-120,7964,732,17,9,96],[1400,-1469,1749,21,24,97]]},
  {seed:12539,offsets:[[-3908,-1748,1126,32,-27,116],[-5240,-6287,408,-11,55,29],[204,-3215,2123,62,-34,-105],[7615,-2596,460,40,-43,22]]}
]
export function makeSchool(road,trial=false,gpClass,transitionSeed,retry=false){
  const data=road.art.fish
  if(!data)return
  const groups=[]
  for(let i=0;i<road.art.obstacles.length;i+=4){
    const anchors=road.art.obstacles.slice(i,i+4).map(([x,y])=>[x*8+4,y*8+4])
    if(anchors.length===4)groups.push(anchors)
  }
  const start=road.art.id==='map-13'&&!roadProfile(road).extra?gpGreen[gpClass]:null
  if(gpClass===0&&['map-6','map-13'].includes(road.art.id)&&roadProfile(road).extra){
    // The 50 cc Cup transition starts the shared random stream before
    // the camera pan. Advance the four fish through the pan and countdown.
    const s={seed:transitionSeed??63933,sector:data.sector,groups,cuts:data.cuts,shared:true,
      objects:groups[0].map(([x,y])=>({x:x*256,y:y*256,z:0,dx:0,dy:0,dz:0}))}
    const isles=road.art.id==='map-6',restart=isles&&retry
    // On retry only the visible viewport resets to its anchors after
    // two ticks. Retain the whole-pixel displacement for the other one.
    let offsets
    for(let i=0;i<(restart?337:505);i++){
      if(restart&&i===2){
        offsets=s.objects.map((o,i)=>[(o.x>>8)-groups[0][i][0],(o.y>>8)-groups[0][i][1]])
        moveSector(s,s.sector)
      }
      advanceSchool(s)
    }
    const seed=s.seed
    advanceSchool(s)
    // The GP reads jump offsets from the second viewport ($1840),
    // which keeps its displacement when the visible one resets.
    for(const [i,o] of s.objects.entries()){
      o.jumpX=o.x+((offsets?.[i][0]??0)-groups[0][i][0])*256
      o.jumpY=o.y+((offsets?.[i][1]??0)-groups[0][i][1])*256
    }
    return isles?{...s,seed,greenSeed:s.seed,jumpGroup:4,jumpCuts:[7,15,27,36]}:{...s,seed,jumpGroup:1}
  }
  if(trial||start){
    const {seed,offsets}=start??green[roadProfile(road).extra?1:0]
    const objects=offsets.map(([x,y,z,dx,dy,dz],i)=>({
      x:groups[0][i][0]*256+x,y:groups[0][i][1]*256+y,z,dx,dy,dz
    }))
    return {seed,sector:data.sector,groups,cuts:data.cuts,objects,shared:!!start}
  }
  return {seed:data.seed,sector:data.sector,groups,cuts:data.cuts,
    objects:data.initial.map(([x,y,z,dx,dy,dz])=>({x,y,z,dx,dy,dz}))}
}

export function advanceSchool(s){
  const anchors=s.groups[s.sector]||s.groups[0]
  for(const i of s.order??[0,3,2,1]){
    const o=s.objects[i]
    o.dz-=18
    if(o.z<0){
      const [x,y]=anchors[i]
      o.dz=draw(s)+64
      o.dx=drift(s,o.jumpX==null?(o.x>>8)-x:o.jumpX>>8)
      o.dy=drift(s,o.jumpY==null?(o.y>>8)-y:o.jumpY>>8)
    }
    o.x+=o.dx;o.y+=o.dy;o.z+=o.dz
    if(o.jumpX!=null){o.jumpX+=o.dx;o.jumpY+=o.dy}
  }
  draw(s)
}

function moveSector(s,sector){
  const anchors=s.groups[sector]||s.groups[0]
  for(const [i,o] of s.objects.entries()){
    const [x,y]=anchors[i]
    o.x=x*256+(o.x&255)
    o.y=y*256+(o.y&255)
  }
  s.sector=sector
}

// In LAN races each group keeps its own position and velocity for the
// whole race. The final sector aliases group zero at the lap boundary.
export function updateSchools(r){
  const s=r.fish,flip=r.road.mirror?-1:1
  const persistent=!!r.settings?.preset
  const sectors=new Set(persistent?s.groups.keys():[])
  if(persistent&&!s.groups[s.sector])s.sector=0
  for(const p of r.players){
    if(p.sector==null)p.sector=s.sector
    if((s.shared?r.tick&1:!(r.tick&1))&&p.zone!=null)p.sector=s.cuts.filter(c=>c<=p.zone).length
    if(persistent&&!s.groups[p.sector])p.sector=0
    sectors.add(p.sector)
  }
  // Keep occupied sectors running when a different driver arrives or
  // leaves. A new sector inherits the phase, but starts at its own anchors.
  const schools=new Map()
  r.swimmers={}
  for(const k of sectors){
    let active=r.schools?.get(k)
    // The original GP only follows the human. An opponent entering
    // the next sector early must not substitute a different jump phase.
    if(!persistent&&s.shared&&k===r.players[0].sector&&s.sector!==k){
      active={...s,objects:s.objects.map(o=>({...o}))}
      moveSector(active,k)
    }
    if(!active){
      active={...s,objects:s.objects.map(o=>({...o}))}
      if(k!==s.sector)moveSector(active,k)
    }
    schools.set(k,active)
  }
  r.schools=schools
  r.fish=schools.get(r.players[0].sector)
  for(const [k,active] of schools){
    if(r.tick>0){
      // Only the leading viewport's school consumes the race stream.
      // Other LAN sectors keep their own animation state.
      if(active.shared&&active===r.fish)active.seed=r.itemRandom.seed
      // The second viewport changes anchors on even ticks at course-specific
      // zones and the lap boundary. Keep subpixels across both transitions.
      if(active.jumpGroup!=null&&active===r.fish&&!(r.tick&1)){
        const zone=r.players[0].zone
        const group=active.jumpCuts?active.jumpCuts.filter(c=>c<=zone).length:Number(zone>active.cuts[0])
        if(group!==active.jumpGroup){
          active.jumpGroup=group
          for(const o of active.objects){o.jumpX&=255;o.jumpY&=255}
        }
      }
      advanceSchool(active)
      if(active.shared&&active===r.fish)r.itemRandom.seed=active.seed
    }
    r.swimmers[k]=active.objects.map((o,slot)=>({
      poleIndex:k*4+slot,
      x:(o.x/256-512)*.4,
      y:(o.y/256-512)*.4*flip,
      lift:o.z*.4/256
    }))
  }
}

const pixel=n=>Math.round((n/.4+512)*256)>>8
export function fishContact(r,p){
  if(p.spin||p.rocket||p.water||p.waterExit||p.impact||p.air&&!p.hopping||p.hopZ>=1024)return
  const flip=r.road.mirror?-1:1
  for(const o of courseFish(r,p)){
    if(r.road.actorEvents?.[o.poleIndex])continue
    const dx=pixel(o.x)-pixel(p.x),dy=pixel(o.y*flip)-pixel(p.y*flip)
    if(dx< -4||dx>=4||dy< -4||dy>=4||o.lift<0||o.lift>=6.4)continue
    // The full-screen trial uses the same leftward deflection even when
    // the kart passes on the right. Mirror reverses the angular sign.
    cancelDrift(p)
    fishImpact(p,-flip)
    p.propHit=r.tick
    break
  }
}
