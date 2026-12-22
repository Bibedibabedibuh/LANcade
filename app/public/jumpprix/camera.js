import {PX,PY,courseFor,clamp} from './course.js'

// SuperMarioWorldRecomp calls the US ROM's UpdateScreenPosition ($00F6DB).
// Work in integer layer pixels. Jump Prix reports centre X and feet Y, while
// the guest camera tests the upper left of a 16 x 32 player in a 256 x 224 view.
function horizontal(c,x,facing,width){
  const offset=x-8-c.scroll-Math.floor((width-256)/2)-c.trigger
  const excess=offset-clamp(offset,-12,12)
  if(!excess)return
  // $00F8AB and $00CE4C. Only pan when actually pushing the corresponding
  // edge. Braking and looking back without moving must not swing the view.
  const pan=Math.sign(excess)===facing&&(facing>0?c.trigger>96:c.trigger<144)?facing:0
  c.trigger-=2*pan
  c.scroll=clamp(c.scroll+excess+pan,c.left,c.right)
}

function vertical(c,y,grounded,climbing){
  // $00F7F4: first scroll on landing, retain permission until the player
  // enters the band again. Downward tracking is independent of takeoff.
  const above=y-c.rise-24
  if(above<=0){
    c.followUp=false
    c.rise-=clamp(c.rise-y,0,5)
    return
  }
  if(grounded)c.followUp=true
  // Like Remastered Plus's vertical_camera, open the top margin on climbs.
  // Wall kicks, double jumps and launch pads can clear a whole race viewport.
  const step=climbing?6:c.followUp?3:0
  const clearance=clamp(y-c.rise-c.headroom,0,6)
  c.rise+=Math.min(above,Math.max(step,clearance))
}

// One state per live view. A thumbnail never advances the player's camera.
export function followCamera(c,s,p,width,height){
  const x=Math.round(p.x*PX),feet=Math.round(p.y*PY),grounded=p.floor>=0
  const facing=p.lock>s.t&&p.lastWall?-p.lastWall:p.facing||Math.sign(p.v)||1
  const dt=s.t-c.tick
  const cut=c.id!==p.id||c.round!==s.round||c.track!==s.track||c.falls!==p.falls||
    c.width!==width||c.height!==height||dt>15||dt< -6
  if(cut){
    // Leave room for the start line and finish marker, within the end tiles.
    const course=courseFor(s)
    c.left=course.classic!=null?-32:-Math.min(120,Math.round(width/4))
    c.right=Math.max(c.left,Math.round(course.length*PX)+112-width)
    c.trigger=x===0?128:facing>0?96:144
    c.scroll=clamp(x-Math.floor((width-256)/2)-8-c.trigger-12*facing,c.left,c.right)
    c.base=Math.round(Math.max(height*.69,height/2+44))
    c.headroom=Math.max(24,c.base-Math.round(height*.14)-34)
    c.ground=grounded?feet:0
    c.rise=grounded?feet:Math.max(0,feet-(p.spin||p.spring||p.lastWall?24:c.headroom))
    c.followUp=false
    Object.assign(c,{width,height,id:p.id,round:s.round,track:s.track,falls:p.falls})
  }else if(dt<=0)return c
  // Track negative terrain and trenches, never chase a fall into a pit.
  if(grounded)c.ground=feet
  const y=Math.max(feet,Math.min(0,c.ground))
  const climbing=p.climbing||p.flight>0||p.spring||p.spin||p.lastWall||p.wall&&p.wallUntil>=s.t
  // The prediction clock is 60 Hz. Fill missed ticks at low display rates,
  // and do not advance twice when the same tick is rendered at 120 Hz.
  if(!cut)for(let i=1;i<=dt;i++){
    horizontal(c,Math.round(c.x+(x-c.x)*i/dt),facing,width)
    vertical(c,Math.round(c.y+(y-c.y)*i/dt),grounded,climbing)
  }
  c.x=x;c.y=y;c.tick=s.t
  c.baseline=c.base+c.rise
  return c
}
