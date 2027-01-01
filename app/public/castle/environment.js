import {clouds,weather} from './weather.js'
import {illuminate} from './daylight.js'
import {groundLight} from './lighting.js'

// World lighting precedes projection. Precipitation is drawn over upright actors.
export function lightGround(c,view,now){
 if(!view.reduced.matches)clouds(c,view,now)
 illuminate(c,view.state.tick)
 groundLight(c,view)
}
export function atmosphere(c,view,now){
 if(view.reduced.matches)return
 c.save()
 if(view.conditions?.flash&&!view.state.team.vision){
  c.resetTransform();c.globalCompositeOperation='screen';c.globalAlpha=view.conditions.flash
  c.fillStyle='#b9daff';c.fillRect(0,0,c.canvas.width,c.canvas.height)
  c.globalAlpha=1;c.globalCompositeOperation='source-over'
 }
 c.setTransform(view.scale,0,0,view.scale,-view.left*view.scale,-view.top*view.scale)
 weather(c,view,now)
 c.restore()
}
