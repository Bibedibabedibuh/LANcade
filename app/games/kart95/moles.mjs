import {roadProfile} from './pack-rules.mjs'
import {draw} from './random.mjs'

// Four slots cycle independently. Moving to a new group replaces the
// map anchors, while the jump clock and the generator keep running.
export function makeMoles(road,cc,restartSeed){
  if(!road.groupAt&&!road.dx||road.art.objectType!==3)return
  const extra=roadProfile(road).extra
  // GP state at $0038 = 336, before the first active field.
  if(road.moleGrid&&extra)return {shared:true,seed:62281,slots:[
    [1,26],[2,25],[4,160,1656,16],[4,160,720,-128]
  ].map(([state,timer,z=0,v=0])=>({state,timer,z,v}))}
  if(road.moleGrid){
    // Donut Plains 3 starts updating objects during the 169-field pan.
    // The race clock then resets, but the object clock continues.
    const seed=restartSeed??(road.art.id==='map-11'&&cc===1?48795:6691)
    const s={shared:true,seed,slots:Array.from({length:4},()=>({state:0,z:0,v:0,timer:0}))}
    const pan=restartSeed==null?169:1
    for(let i=0;i<pan+336;i++)advanceMoles(s)
    return s
  }
  // Time Trial at $0038 = 337. States, timers and vertical motion
  // are shared between the two courses of the same pack.
  const start=extra?
    [[4,160,1656,16],[4,160,840,-120],[4,160,1656,-24],[4,160,1680,0]]:
    [[1,30],[1,58],[4,160,952,-112],[1,7]]
  return {seed:extra?6102:55141,slots:start.map(([state,timer,z=0,v=0])=>({state,timer,z,v}))}
}

export function advanceMoles(s){
  for(const i of [0,3,2,1]){
    const o=s.slots[i]
    switch(o.state){
      case 0:
        o.state=1;o.timer=16+(draw(s)&63);o.v=0
        break
      case 1:
        if(!--o.timer){o.state=2;o.timer=30}
        break
      case 2:
        if(!--o.timer){o.state=3;o.timer=4}
        break
      case 3:
        o.state=4;o.v=o.timer=160
        break
      case 4:
        o.z+=o.v;o.v-=8
        if(o.z<0){o.z=0;o.state=0}
        break
    }
  }
  draw(s)
}
