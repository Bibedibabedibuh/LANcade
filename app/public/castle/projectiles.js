// Speed in world units per 100 ms simulation step. A launch and its
// landing are separate events; only the server resolves a hit.
export const projectiles={
 axe:{speed:76,sprite:'axe',arc:14,impact:'thunk'},
 arrow:{speed:90,sprite:0,arc:17,impact:'bowhit'},
 siegeBolt:{speed:90,sprite:6,impact:'bowhit'},
 flamingBolt:{speed:90,sprite:6,impact:'firehit'},
 bolt:{speed:110,sprite:6,impact:'bowhit'},
 shell:{speed:56,sprite:1,arc:42,impact:'explode'},
 rocket:{speed:72,sprite:1,arc:28,impact:'explode'},
 ice:{speed:74,sprite:2,impact:'thunk'},
 lightning:{speed:140,sprite:3,impact:'thunk'},
 venom:{speed:78,sprite:4,impact:'thunk'},
 fire:{speed:74,sprite:5,impact:'firehit'},
 death:{speed:80,sprite:20,impact:'thunk'},
 magic:{speed:80,sprite:10,impact:'thunk'},
 heal:{speed:80,sprite:7,impact:'heal'},
 meteor:{speed:65,sprite:5,arc:110,impact:'explode'},
 volley:{speed:84,sprite:0,arc:72,impact:'bowhit'},
 star:{speed:84,sprite:10,arc:95,impact:'firehit'}
}
export const heroMissiles=[null,'fire','death',null,'arrow','magic','lightning','magic','rocket']
export const towerMissiles=['arrow','shell','ice','lightning','venom','fire','bolt']
export const skillMissiles={
 1:['fire',null,'meteor',null,null,'magic'],2:[null,null,null,null,null,'death'],
 4:['volley',null,'star',null,null,'volley'],6:['lightning',null,null,null,null,'lightning'],
 8:['rocket',null,'rocket',null,null,'shell']
}
export function flightPosition(f,alpha,lag=0){
 const u=Math.min(1,(f.age+alpha-f.windup)/f.steps)-lag
 if(u<0)return null
 const {arc=0,sprite}=projectiles[f.projectile]
 const start=f.previous??f.to
 const dx=start.x+(f.to.x-start.x)*alpha-f.x,dy=start.y+(f.to.y-start.y)*alpha-f.y
 const peak=arc*Math.min(1,Math.hypot(dx,dy)/175)
 const height=f.height*(1-u)+f.endHeight*u+4*peak*u*(1-u),groundY=f.y+dy*u
 return {x:f.x+dx*u,y:groundY-height,groundY,height,
  angle:Math.atan2(dy+f.height-f.endHeight-4*peak*(1-2*u),dx),sprite,u}
}
