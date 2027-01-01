import {W,H} from './rules.js'

// Restore the 464:176 split for multiplayer. With no rival list or edge
// indicators a solo pilot can use three quarters of a widescreen display.
export function flightLayout(width,height,solo){
  const bar=38
  const maxAspect=1.44
  const dock=width/height>=1.6&&height>=300&&width-Math.min(width*W/640,height*maxAspect)>=268
  const room=Math.max(1,height-(dock?0:bar))
  const wide=Math.min(width,Math.round(room*2.15))
  const scale=wide/640
  const spare=Math.floor((room-H*scale)/2)
  const band=solo?0:Math.min(Math.round(scale*36),Math.max(Math.round(room*.05),spare))
  const fieldHeight=Math.min(scale*H,room-band*2)
  const desired=solo&&dock?Math.min(wide*.75,wide-268):scale*W
  const fieldWidth=Math.min(desired,fieldHeight*maxAspect)
  return {width:wide,height:fieldHeight,band,fieldWidth,dock,bar:dock?bar:0}
}

export function flightPoint(layout,x,y){
  const {width,height,fieldWidth,bar}=layout
  if(x<fieldWidth)return {x:x*W/fieldWidth,y:y*H/height}
  return {x:W+(x-fieldWidth)*(640-W)/(width-fieldWidth),y:y*H/(height-bar)}
}
