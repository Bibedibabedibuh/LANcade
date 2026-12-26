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
 c.setTransform(view.scale,0,0,view.scale,-view.left*view.scale,-view.top*view.scale)
 weather(c,view,now)
 c.restore()
}
