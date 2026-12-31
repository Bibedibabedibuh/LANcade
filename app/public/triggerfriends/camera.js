import {clamp} from './rules.js'

// The camera and the rendered player use the very same interpolated position.
// At an arena edge the viewport can extend into the dark space beyond it.
export function follow(map,p,zoom=1){
  if(!p)return {x:map.W/2-map.H,y:0,w:map.H*2,h:map.H}
  const w=(map.view??map.W/2)/zoom,h=w/2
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
  return {x:.5+distance*Math.cos(angle)/(map.view??map.W/2),y:.5+distance*Math.sin(angle)/(map.view?map.view/2:map.H/2)}
}

// Camera zoom crops the original view. Weapon zoom stays a separate action.
export const cameraScale=value=>Number.isFinite(value)?clamp(value,1,1.98):1
export const cameraPitch=value=>Number.isFinite(value)?clamp(value,0,28):23.55
export function cameraWheel(camera,event,height){
  // On Windows Shift+wheel may arrive as a horizontal scroll.
  if(event.shiftKey){
    const steps=event.deltaY||event.deltaX
    camera.targetPitch=cameraPitch(camera.targetPitch-Math.sign(steps)*clamp(Math.round(Math.abs(steps)/40),1,5))
  }else if(event.ctrlKey){
    const delta=event.deltaY*(event.deltaMode===1?32:event.deltaMode===2?height:1)
    camera.scale=cameraScale(camera.scale*Math.exp(-delta*.0011))
  }
}
export function wheelSlot(p,delta){
  const slots=p?.guns??p?.bag,current=p?.slot??p?.index
  if(!slots||!delta||!Number.isInteger(current))return ''
  for(let i=1;i<slots.length;i++){
    const next=(current+i*Math.sign(delta)+slots.length)%slots.length
    if(slots[next])return 'slot'+next
  }
  return ''
}
export function cameraStep(camera,now,reduced){
  const dt=clamp(now-(camera.last??now),0,100)
  camera.last=now
  const gap=camera.targetPitch-camera.pitch
  camera.pitch+=gap*(reduced||Math.abs(gap)<.01?1:1-Math.exp(-dt/88))
}
export function inFrame(viewer,other,width){
  const half=width/(2*cameraScale(viewer.cameraScale))
  return Math.abs(other.x-viewer.x)<=half-.38&&Math.abs(other.y-viewer.y)<=half/2-.38
}
