import {clamp} from './rules.js'

// Keep the view still while dodging in the middle. Once the character
// pushes past the margin the camera moves at exactly the character's speed.
export function follow(map,p,previous,touch=false){
  if(!p)return {x:0,y:0,w:map.W,h:map.H}
  const w=Math.min(map.W,touch?22:26),h=w/2
  function axis(value,size,limit,start){
    const origin=start==null?value-size/2:clamp(start,value-.66*size,value-.34*size)
    return clamp(origin,0,limit-size)
  }
  const old=previous?.w===w?previous:null
  return {x:axis(p.x,w,map.W,old?.x),y:axis(p.y,h,map.H,old?.y),w,h}
}

export function aim(view,p,cursor,rect){
  const x=view.x+view.w*(cursor.x-rect.left)/rect.width
  const y=view.y+view.h*(cursor.y-rect.top)/rect.height
  return Math.atan2(y-p.y,x-p.x)
}
