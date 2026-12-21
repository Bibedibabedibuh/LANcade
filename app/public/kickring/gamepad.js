// One local player per browser. Ignore empty slots and idle controllers.
function direction(value,previous){
 // Separate press and release thresholds prevent repeated menu steps near the edge.
 if(Math.abs(value)>.55)return Math.sign(value)
 return value*previous>.3?previous:0
}
// Pad32..39 are the two directions of each axis in the shared key settings.
function stickValues(axes){
 const values=[]
 for(let i=0;i<4;i+=2){
  const x=axes[i]||0,y=axes[i+1]||0,length=Math.hypot(x,y)
  const scale=length>.22?Math.min(1,(length-.22)/.78)/length:0
  values.push(-x*scale,x*scale,-y*scale,y*scale)
 }
 return values
}
export function readPad(pads,previous,layout){
 let idle=null
 for(const pad of pads){
  if(!pad||pad.connected===false)continue
  const sticks=stickValues(pad.axes)
  const down=i=>i<32&&(pad.buttons[i]?.pressed||((i===6||i===7)&&pad.buttons[i]?.value>.25))
  const active=key=>layout[key].some(i=>i<32?down(i):sticks[i-32]>(previous?.[key] ? .35 : .55))
  const analog=key=>Math.max(0,...layout[key].map(i=>sticks[i-32]||0))
  // As with the default D-pad, digital directions take priority over the stick.
  const state={}
  if(layout.up){
   let x=layout.right.some(down)-layout.left.some(down)
   let y=layout.down.some(down)-layout.up.some(down)
   if(!x&&!y){
    x=analog('right')-analog('left')
    y=analog('down')-analog('up')
   }
   Object.assign(state,{x,y,dx:direction(x,previous?.dx),dy:direction(y,previous?.dy)})
  }
  for(const key of Object.keys(layout)){
   if(!['left','right','up','down'].includes(key))state[key]=active(key)
  }
  if(Object.values(state).some(Boolean))return state
  idle=state
 }
 return idle
}
