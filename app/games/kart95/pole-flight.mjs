import {courseFish} from '../../public/kart95/track-core.js'

// Hit.asm polehit_check / Crash_pole. A driver has one Sprite_poo slot.
// The signed half applies to the movement vector, not the engine word.
export function strikePole(r,p){
  const {road,tick}=r,type=road.art.objectType
  if(type===1||p.water||p.waterExit||p.feather||p.hopZ>=1024||p.rampZ>=1024||
     p.embeddedLanding||p.moleTicks||p.poleUntil>tick)return
  const flip=road.mirror?-1:1
  const pixel=x=>Math.floor(x/.4+1e-8)
  const objects=courseFish(r,p)??(r.settings.preset?road.obstacles:
    road.pipes?.[p.pipeSector]??road.groupObjects?.(p.objectGroup)??road.obstacles)
  for(const [slot,o] of objects.entries()){
    if(o.hidden||o.dxRow===7||o.dxRow===11)continue
    const dx=pixel(o.x)-pixel(p.x),dy=pixel(o.y*flip)-pixel(p.y*flip)
    if(dx< -4||dx>=4||dy< -4||dy>=4)continue
    const id=o.poleIndex??road.obstacles.indexOf(o)
    if(id<0||road.actorEvents?.[id])continue
    const mole=r.moles?.slots[slot&3],stone=(r.castle||r.stones)?.[slot&3]
    // Scene.asm polehit_data1/2. Height is measured in 1/256 pixels.
    const z=mole?.z??stone?.z??Math.round((o.lift||0)*256/.4)
    const floor=mole?1:0,range=mole||type===5?4096:type===2?1024:256
    if(z<floor||z>=floor+range)continue
    const duration=type===0||type===2||type===6?32:48
    const event={kind:'launch',...(road.dx?{dxRow:o.dxRow}:{}),driver:p.n,tick,duration,side:(tick&1?-1:1)*flip,x:o.x,y:o.y}
    road.actorEvents={...road.actorEvents,[id]:event}
    p.poleUntil=tick+duration
    p.poleTick=tick
    p.poleSound=duration===32?'shell':'shellhit'
    p.dx=(p.dx||0)>>1
    p.dy=(((p.dy||0)*flip)>>1)*flip
    return
  }
}

// Net.asm restores a knocked-out anchor on reloading its group. LAN
// keeps all groups resident, so wait until everyone has left the area.
export function restorePoles(r){
  const {road,tick}=r
  if(!road.actorEvents||road.propsAt)return
  for(const [id,e] of Object.entries(road.actorEvents)){
    if(tick-e.tick<e.duration||r.players.some(p=>p.online&&!p.dnf&&p.finish==null&&Math.hypot(p.x-e.x,p.y-e.y)<96))continue
    const {[id]:removed,...remaining}=road.actorEvents
    road.actorEvents=remaining
  }
}
