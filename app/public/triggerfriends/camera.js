import {clamp} from './rules.js'

// The camera and the rendered player use the very same interpolated position.
// At an arena edge the viewport can extend into the dark space beyond it.
export function follow(map,p){
  if(!p)return {x:0,y:0,w:map.W,h:map.H}
  const w=map.W/2,h=map.H/2
  return {x:p.x-w/2,y:p.y-h/2,w,h}
}

// Store fractions of the playfield, independent of scrolling and pixel density.
function bounded(x,y){
  return {x:clamp(x,0,1),y:clamp(y,0,1)}
}
export function pointerTarget(rect,x,y){
  return bounded((x-rect.left)/rect.width,(y-rect.top)/rect.height)
}
export function moveTarget(point,rect,dx,dy,gain){
  return bounded(point.x+gain*dx/rect.width,point.y+gain*dy/rect.height)
}
export function aim(point,previous){
  // The playfield is always 2:1, including portrait and letterboxed windows.
  const x=2*(point.x-.5),y=point.y-.5
  return x||y?Math.atan2(y,x):previous
}
export function defaultTarget(map,angle){
  const distance=4.5
  return {x:.5+distance*Math.cos(angle)/(map.W/2),y:.5+distance*Math.sin(angle)/(map.H/2)}
}
