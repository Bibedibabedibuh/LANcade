import {themes,songs,brake,repeats} from './gba-materials.js'

// AMKP source classes, in LANcade seat order. Koopa takes the light
// handling class. Guest drivers inherit their existing handling family.
const drivers=[0,3,2,6,1,7,4,6,5]
export function circuitDriver(p){
  return drivers[p.driver]??drivers[p.profile]??0
}

// sub_8038BF4. The wobble belongs to the terrain, not to an item hit.
// Apply it after steering so the ordinary rack cannot unwind it mid-step.
export function circuitSlip(p,braking,speed){
  if(!p.floorDelay)return
  if(p.air||p.water||p.impact||p.spin||p.star||p.crush||p.rocket||p.mega||p.skidSpin){
    p.floorDelay=0
    return
  }
  const flip=p.mirror?-1:1
  const t=--p.floorDelay
  if(braking||!t||speed<=640||t===59&&Math.abs(p.floorLean)>0x12ff){
    p.floorDelay=0
    p.floorCue=(p.floorCue||0)+1
    p.floorSound=braking?165:162
    p.faceOffset=p.lean=p.slide=p.skid=0
    if(!braking){
      p.floorSpin=true
      p.skidSpin=p.floorDirection
      p.spin=1
    }
    return
  }
  if(t>15){
    const step=t>55||t<=47&&t>39||t<=31&&t>23?1:-1
    p.floorLean=t<=23&&p.floorLean<=0?0:p.floorLean+step*0x600
  }
  p.faceOffset=-p.floorLean*flip
}

// C12C and the tire player's material selector. Only selectors 8..15
// sound on straight runs. Braking takes ownership of that same channel.
export function circuitTire(p,id,braking,speed){
  if(p.water>0)return 161
  const deck=themes[id]===0
  if(p.air||p.rampZ||p.water||p.waterExit||p.skipV!=null&&!deck||p.spin||p.skidSpin||p.floorDelay||!speed)return
  if(braking&&speed>0)return brake[Math.min(3,speed>>8)]
  const tile=deck&&p.floorTile===30?p.material??66:p.floorTile??p.material
  if(!(tile>=64&&tile<128))return
  // Keep the LANcade wooden deck cue on ordinary steering as well.
  const wood=deck&&Math.abs(p.rack)>=256&&p.lastSteer
  const slip=wood||p.drift||p.skid&&Math.abs(p.lean||0)>=0xc00||p.pipePush||speed<0&&p.rack
  if(!slip&&(tile<80||tile>95))return
  return songs[themes[id]]?.[(tile>>1)&15]
}

// Short contacts restart on crossing a four-pixel cell. Snapshots can
// skip several ticks, so compare against the last actual start.
export function circuitContact(last,p,song,tick){
  const delay=repeats[song]
  const cell=delay?(Math.floor(p.x/1.6)&63)*64+(Math.floor((p.mirror?-p.y:p.y)/1.6)&63):0
  if(last?.song===song&&tick>=last.tick&&(!delay||last.cell===cell||tick-last.tick<delay))return last
  return {song,cell,tick}
}
export const circuitWall=id=>themes[id]===0?170:themes[id]===12?169:168
