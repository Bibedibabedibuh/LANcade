import {CURSOR_DELAY,CURSOR_REPEAT} from './rules.js'

// Standard Gamepad API layout. Hysteresis keeps a stick near the dead zone
// from restarting key repeat. Give the D-pad priority over analog drift.
function digitalDirection(down){
  const dx=Number(!!down('right'))-Number(!!down('left'))
  const dy=Number(!!down('down'))-Number(!!down('up'))
  if(dx||dy)return dx?(dx>0?'right':'left'):(dy>0?'down':'up')
  return null
}
function stickDirection(axes,previous,offset){
  const x=axes[offset]??0,y=axes[offset+1]??0
  const horizontal=previous==='left'||previous==='right'
  const ax=Math.abs(x),ay=Math.abs(y)
  if(Math.max(ax,ay)<(previous ? .34 : .55))return null
  const horizontalBias=previous?(horizontal ? .1 : -.1):0
  return ax+horizontalBias>=ay
    ?(x>0?'right':'left'):(y>0?'down':'up')
}
export function direction(pad,previous){
  return digitalDirection(id=>pad.buttons[menuButtons[id][0]]?.pressed)||stickDirection(pad.axes,previous,0)
}

// Fall back to the standard menu when no custom layout is supplied.
const menuButtons={up:[12,34],down:[13,35],left:[14,32],right:[15,33],a:[0],b:[1],x:[2],y:[3],raise:[4,5],back:[8],start:[9]}
const stickCode={left:32,right:33,up:34,down:35}
const arrows=new Set(['up','down','left','right'])
export function createGamepad({press,release,connected}){
  let index=null,last=new Set(),repeatAt=0,previousMode=''
  const sticks=[null,null]
  const held=new Set(),blocked=new Set()
  function reset(){
    for(const action of last)release(action,true)
    last.clear();held.clear();blocked.clear();sticks.fill(null);repeatAt=0
  }
  return (now,pads,mode,layout=menuButtons)=>{
    const pad=pads?.[index]??Array.from(pads??[]).find(p=>p&&p.connected!==false)
    if(!pad||pad.connected===false){
      if(index!==null){reset();index=null;connected(false)}
      return
    }
    if(index!==pad.index){
      reset();index=pad.index;connected(true)
    }
    const changed=previousMode!==mode
    if(changed)for(const i of held)blocked.add(i)
    held.clear()
    pad.buttons.forEach((b,i)=>{if(i<32&&b.pressed)held.add(i)})
    for(let i=0;i<2;i++){
      sticks[i]=stickDirection(pad.axes,sticks[i],2*i)
      if(sticks[i])held.add(stickCode[sticks[i]]+4*i)
    }
    for(const i of blocked)if(!held.has(i))blocked.delete(i)
    const current=new Set()
    // Spectator controls only need horizontal navigation.
    const pressed=id=>layout[id]?.some(i=>held.has(i)&&!blocked.has(i))
    const next=digitalDirection(id=>layout[id]?.some(i=>i<32&&held.has(i)&&!blocked.has(i)))||
      digitalDirection(pressed)
    if(next)current.add(next)
    for(const id of Object.keys(layout))if(!arrows.has(id)&&pressed(id))current.add(id)
    // Track held buttons across pause, countdown, dialogs and focus changes.
    // They must be released before they can trigger a new action.
    for(const action of last)if(changed||!current.has(action))release(action,changed)
    if(changed)repeatAt=0
    if(mode){
      for(const action of current){
        if(!last.has(action)){
          press(action)
          if(action===next)repeatAt=now+(mode==='play'||mode==='practice'?CURSOR_DELAY:310)
        }else if(action===next&&repeatAt&&now>=repeatAt){
          press(action)
          // Carry the fractional frame at 60/120 Hz, without replaying a stall.
          repeatAt=mode==='play'||mode==='practice'?Math.max(now,repeatAt+CURSOR_REPEAT):now+105
        }
      }
    }
    last=current;previousMode=mode
  }
}
