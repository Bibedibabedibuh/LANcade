import {fishImpact} from '../../public/kart95/physics.js'
import {cancelDrift} from '../../public/kart95/track.js'

import {draw} from './random.mjs'

function drift(s,distance){
  const v=draw(s)&127
  if(distance<= -32)return v
  if(distance>=32)return -v
  return (v&1?1:-1)*(v>>1)
}

export function makeSchool(road){
  const data=road.art.fish
  if(!data)return
  const groups=[]
  for(let i=0;i<road.art.obstacles.length;i+=4){
    const anchors=road.art.obstacles.slice(i,i+4).map(([x,y])=>[x*8+4,y*8+4])
    if(anchors.length===4)groups.push(anchors)
  }
  return {seed:data.seed,sector:data.sector,groups,cuts:data.cuts,
    objects:data.initial.map(([x,y,z,dx,dy,dz])=>({x,y,z,dx,dy,dz}))}
}

function advance(s){
  const anchors=s.groups[s.sector]||s.groups[0]
  for(const i of [0,3,2,1]){
    const o=s.objects[i]
    o.dz-=18
    if(o.z<0){
      const [x,y]=anchors[i]
      o.dz=draw(s)+64
      o.dx=drift(s,(o.x>>8)-x)
      o.dy=drift(s,(o.y>>8)-y)
    }
    o.x+=o.dx;o.y+=o.dy;o.z+=o.dz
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

// A split-screen game can put each player in a different sector. In LAN
// play, share a school between all drivers occupying the same sector.
export function updateSchools(r){
  const s=r.fish,flip=r.road.mirror?-1:1
  const sectors=new Set()
  for(const p of r.players){
    if(p.sector==null)p.sector=s.sector
    if(!(r.tick&1)&&p.zone!=null)p.sector=s.cuts.filter(c=>c<=p.zone).length
    sectors.add(p.sector)
  }
  // Keep occupied sectors running when a different driver arrives or
  // leaves. A new sector inherits the phase, but starts at its own anchors.
  const schools=new Map()
  r.swimmers={}
  for(const k of sectors){
    let active=r.schools?.get(k)
    if(!active){
      active={...s,objects:s.objects.map(o=>({...o}))}
      if(k!==s.sector)moveSector(active,k)
    }
    schools.set(k,active)
  }
  r.schools=schools
  r.fish=schools.get(r.players[0].sector)
  for(const [k,active] of schools){
    if(r.tick>0)advance(active)
    r.swimmers[k]=active.objects.map(o=>({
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
  for(const o of r.swimmers[p.sector]){
    const dx=pixel(o.x)-pixel(p.x),dy=pixel(o.y*flip)-pixel(p.y*flip)
    if(dx< -4||dx>=4||dy< -4||dy>=4||o.lift<0||o.lift>=6.4)continue
    // The full-screen trial uses the same leftward deflection even when
    // the kart passes on the right. Mirror reverses the angular sign.
    cancelDrift(p)
    fishImpact(p,-flip)
    break
  }
}
