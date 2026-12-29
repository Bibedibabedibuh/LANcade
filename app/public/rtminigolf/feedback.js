import {clamp,HZ} from './courses.js'

// Coordinates and clearance are in CSS pixels, including in the rotated view.
export function placeTag(anchor,width,height,bounds,circles,boxes,preferred){
  const {left,right,top,bottom}=bounds
  const hw=width/2,hh=height/2
  if(width>right-left||height>bottom-top)return
  const gap=anchor.r+10
  const sides={right:[gap+hw,0],left:[-gap-hw,0],below:[0,gap+hh],above:[0,-gap-hh]}
  for(const side of new Set([preferred,'right','left','above','below'])){
    if(!side)continue
    const [dx,dy]=sides[side]
    const x=dx?anchor.x+dx:clamp(anchor.x,left+hw,right-hw)
    const y=dy?anchor.y+dy:clamp(anchor.y,top+hh,bottom-hh)
    if(x-hw<left||x+hw>right||y-hh<top||y+hh>bottom)continue
    if(boxes.some(b=>Math.abs(x-b.x)<b.hw+hw+3&&Math.abs(y-b.y)<b.hh+hh+3))continue
    if(circles.some(c=>Math.hypot(Math.max(0,Math.abs(x-c.x)-hw),Math.max(0,Math.abs(y-c.y)-hh))<c.r+2))continue
    const box={x,y,hw,hh,side}
    boxes.push(box)
    return box
  }
}

const kinds=new Set(['water','rim','bank','cup','click','blade','land','jump','exit','glass','ring','light','blocked','bumper'])
export function accents(events,tick,slot,less){
  const chosen=[]
  let own=false,others=0,budget=less?0:12
  const active=events.filter(e=>kinds.has(e.type)&&tick>=e.t&&tick-e.t<(e.type==='bumper'?36:e.type==='rim'?24:45))
  // Resolve the player's feedback first, then the two most recent remote accents.
  for(const local of [true,false])for(let i=active.length-1;i>=0;i--){
    const e=active[i]
    if((slot!=null&&slot===e.slot)!==local||(local?own:others>=2))continue
    if(e.type==='rim'&&events.some(f=>f.type==='cup'&&f.slot===e.slot&&f.t>=e.t&&f.t<=tick))continue
    if(chosen.some(f=>Math.abs(f.t-e.t)<=HZ/10&&Math.hypot(f.x-e.x,f.y-e.y)<36))continue
    const count=Math.min(budget,({water:4,glass:4,bumper:4,cup:local?8:0,rim:local?3:0})[e.type]??0)
    budget-=count
    chosen.push({...e,count,local,age:tick-e.t})
    if(local)own=true
    else others++
  }
  return chosen
}
