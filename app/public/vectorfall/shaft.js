import {sectorKit} from './rules.js'
import {depths} from './descent.js'
import {tile as tex} from './art.js'

const wall=[tex.office,tex.furnace,tex.reactor]
const glow=[0x72beff,0xff721d,0xc17aff]
const fog=[0x5886e3,0xff4810,0x8e40ff]
const white=0xf5fcff
// Built once per eight-metre cell, on the same worker as the road.
export function shaftShell(put,strip,z,mid,w,g,k,metal,carbon,lite){
  const tone=glow[k],exit=z+4===g.end
  const depth=depths[k]
  if(k===1){
    // Hot stream through the cooler crust below the furnace doors.
    put(z,mid,-depth+.28,w*.84,.09,8.02,0xff8829,tex.heat)
  }
  if(k===0){
    put(z,mid,-6.6,w*2,.48,.65,metal,tex.grate)
    put(z,mid,-6.35,w*2,.045,.69,0x6bb2da)
  }
  put(z,mid,-depth,w*2,.4,8.1,k===1?0xff6812:0x151630,k===1?tex.heat:tex.grate)
  for(let s=-1;s<=1;s+=2){
    strip(s*w,0,s*w,-depth,0xffffff,wall[k],.81)
    put(z,mid+s*(w-.24),-3.1,.42,6.2,.72,metal,tex.metal)
    for(const h of [-1,-5]){
      put(z,mid+s*(w-.35),h,.37,k===1?.59:.15,7.99,tone,k===1?tex.conduit:tex.plain)
    }
    if(!lite)put(z-1.6,mid+s*(w-.55),-3,.29,5.92,.28,carbon,tex.metal,s*.18)
    if(k===1)put(z,mid+s*w*.56,-depth+.24,w*.38,.1,8,0xffc448,tex.heat)
    if(k===2){
      put(z,mid+s*w*.37,-8,1.63,9.6,2.52,0xcabaff,tex.reactor)
      put(z,mid+s*w*.37,-3.15,1.68,.22,2.6,tone)
    }
  }
  if(!exit&&z-4!==g.start)return
  const at=z+(exit?4:-4),lip=at+(exit?-.36:.36)
  put(at,mid,-depth*.5,w*2,depth-.08,.36,0xffffff,wall[k])
  put(at,mid,-.37,w*2,.71,.52,0xffffff,tex.stripe)
  put(at,mid,.035,w*2,.07,.63,exit?white:0xffcb14)
  put(lip,mid,-2.61,w*2,.36,.33,tone,tex.conduit)
  for(let s=-1;s<=1;s+=2){
    put(at,mid+s*(w-.37),.29,.43,.58,.63,carbon,tex.metal)
    put(at,mid+s*(w-.37),.64,.33,.2,.48,exit?white:0xffcd38)
    for(let i=0;i<2;i++){
      const x=mid+s*(w*(.23+i*.45))
      put(lip,x,-1.62,.39,3.12,.47,metal,tex.grate,s*.56)
      put(lip,x+s*.84,-1.32,.19,2.24,.32,carbon,tex.conduit)
      if(!lite){
        put(lip,x+s*1.17,-1.03,.095,1.3,.22,tone,tex.plain,-s*.34)
        put(lip,x+s*1.55,-1.93,.095,.85,.22,tone,tex.plain,-s*.41)
      }
    }
  }
}

// Only animate the crossing that can actually be seen. No extra lamps,
// render targets or transparent meshes. Leave the approach lane clear.
export function shaftLights(path,g,d,t,lights,put,lite,motion){
  const clock=motion?t:0,k=sectorKit(path.band(g.d).sector)
  const tone=glow[k],pulse=.78+.21*Math.cos(clock*.37)
  for(const mid of path.roads(g.d)){
    const sign=Math.sign(mid),w=path.width(g.d,sign)
    for(let s=-1;s<=1;s+=2){
      for(const at of [g.start,g.end]){
        if(at<d-4||at>d+115)continue
        const x=sign*path.gap(at)+s*(path.width(at,sign)-.37)
        const exit=at===g.end
        lights.spread(at-.26,x,.64,3.33,2.4,exit?white:0xffb620,pulse)
        if(!exit)continue
        lights.spread(at-.29,x-s*.94,.14,4.75,.65,white,.82)
        for(let i=0;i<4;i++){
          const z=at+1+i*3,x=sign*path.gap(z)+s*(path.width(z,sign)-.84)
          const light=motion?.48+.44*Math.cos(i*1.54-clock*.31):.7
          put(z,x,.069,.28,.086,1.61,white)
          lights.deck(z-1,x,z+1,x,1.82,1.82,white,light)
        }
      }
    }
    if(g.start>d+65||d>g.end)continue
    if(k===1){
      // A continuous pool replaces segment seams. Vary only the thin
      // streaks, leaving the hot centre fixed below the actual opening.
      const y=.38-depths[k]
      lights.deck(g.start,mid,g.end,mid,w*1.63,w*1.63,0xff4c0c,.97,.16,y,y)
      lights.deck(g.start,mid,g.end,mid,w*.94,w*.94,0xffa014,.95,.15,y+.03,y+.03)
      for(let j=0;j<(lite?5:11);j++){
        const v=(j*.382+clock*.006)%1
        const z=g.start+4+v*(g.end-g.start-8)
        const x=mid+Math.sin(j*82.4)*w*.28
        lights.deck(z-3,x,z+3,x+.52*Math.cos(clock*.07+j),1.2,.51,0xffd85d,.9*Math.sin(v*Math.PI),1,y+.06,y+.06)
      }
    }
    for(let i=0;i<3;i++){
      const z=g.start+(g.end-g.start)*(.24+i*.354)
      if(z<d-3)continue
      const dir=i%2?1:-1
      lights.mist(z,mid,-4.2-i*.47,w*2.7,10,0,fog[k],.58)
      if(!k){
        // Multi-level aerial traffic moving crosswise below the lane.
        for(let j=0;j<(lite?1:2);j++){
          const x=mid+dir*((clock*.22+i*5+j*8)%(2*w-3)-w+1.5),y=-2.4-j*3.1-i*.46
          put(z,x,y,2.72,.42,.71,0x627b9a,tex.window)
          lights.spark(z-.46,x-dir*1.06,y,.23,2.7,1.57,0xff8247,.98)
          lights.spread(z-.44,x+dir,y,2.68,.86,white,.98)
        }
      }else if(k===1){
        lights.spread(z,mid,-6.8,w*2.7,12,tone,.9)
        for(let j=0;j<(lite?4:9);j++){
          const u=(clock*.023+j*.382+i*.55)%1
          lights.spark(z+j*.16,mid+Math.sin(j*39+i*8)*w*.82,-7+6.84*u,.14,.8,dir*.28,0xffbc41,1-u*.58)
        }
      }else{
        const x=mid+dir*w*.37,blink=.64+.32*Math.sin(clock*.42+i)
        lights.spread(z,x,-3.14,6,6,tone,blink)
        let dx=0
        for(let j=0;j<5;j++){
          const next=j===4?0:Math.sin(Math.floor(clock*.25)*7+j*19+i)*.78
          lights.beam(z-1.42,x+dx,-.38-j*.55,next-dx,-.93-j*.55,.14,.14,0xeddcff,blink)
          put(z-1.43,x+(dx+next)*.5,-.655-j*.55,.048,Math.hypot(.55,next-dx)+.02,.049,
            0xf2eaff,tex.plain,Math.atan2(next-dx,.55))
          dx=next
        }
      }
    }
    lights.spread(g.end-.51,mid,-2.49,2*w,4.2,tone,.59)
  }
}
