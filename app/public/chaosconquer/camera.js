import {clamp} from './rules.js'

// Degrees away from the vertical. The original Stahlhafen view is 39°.
const storageKey='chaosconquer.tilt'
const bounded=value=>clamp(Math.round(value),0,58)
export function cameraTilt(){
 let target=39
 try{
  const saved=localStorage.getItem(storageKey)
  if(saved!=null&&Number.isFinite(+saved))target=bounded(+saved)
 }catch{}
 let current=target,velocity=0,last
 function wheel(event){
  const steps=event.deltaY||event.deltaX
  target=bounded(target-Math.sign(steps)*clamp(Math.round(Math.abs(steps)/40),1,5))
  try{localStorage.setItem(storageKey,String(target))}catch{}
  return target
 }
 function update(time,reduced){
  const dt=last==null?0:Math.max(0,(time-last)/1000)
  last=time
  const delta=current-target
  if(reduced||Math.abs(delta)<.04&&Math.abs(velocity)<1){
   current=target;velocity=0
  }else{
   // Castle Carnage's critically damped tilt, including repeated wheel input.
   const w=23,fall=Math.exp(-w*dt),b=velocity+w*delta
   current=target+(delta+b*dt)*fall
   velocity=(velocity-w*b*dt)*fall
  }
  return current*Math.PI/180
 }
 return {wheel,update}
}
