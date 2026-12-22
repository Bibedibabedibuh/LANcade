// Use the stronger stick, with a circular dead zone and
// fine control near the centre. Output is angular velocity, not pixels/frame.
export const defaultPadSensitivity=2.5
export function aimSpeed(axes,sensitivity=defaultPadSensitivity){
  const [lx=0,ly=0,rx=0,ry=0]=axes
  const left=Math.hypot(lx,ly),right=Math.hypot(rx,ry)
  const length=Math.max(left,right)
  if(!(length>.16))return {x:0,y:0}
  const scale=2.4*(sensitivity/defaultPadSensitivity)*((Math.min(1,length)-.16)/.84)**2/length
  return {x:(right>=left?rx:lx)*scale,y:(right>=left?ry:ly)*scale}
}

export const padDefaults={
  aimgott:{shoot:[7,0],zoom:[6,4],slower:[14],faster:[15],
    left:[32,36],right:[33,37],up:[34,38],down:[35,39]},
  aimgottMenu:{left:[14],right:[15],up:[12],down:[13],slower:[4],faster:[5],
    teams:[10],addBot:[2],removeBot:[3],start:[9],shoot:[0,7],map:[1],mode:[6],rules:[11],
    aimLeft:[32,36],aimRight:[33,37],aimUp:[34,38],aimDown:[35,39]},
  aimgottReport:{nextAward:[0],details:[2],reportBack:[1],again:[9]}
}

// Keep both physical sticks separate until after remapping. Combining the
// strongest component of each would turn two different tilts into a diagonal.
function mappedAim(layout,training,values,sensitivity){
  const axes=[0,0,0,0],buttons=[0,0]
  const names=training?['aimLeft','aimRight','aimUp','aimDown']:['left','right','up','down']
  for(let i=0;i<4;i++){
    for(const code of layout[names[i]]){
      const signed=(i%2?1:-1)*values[code]
      if(code<32)buttons[i>>1]+=signed
      else axes[(code<36?0:2)+(i>>1)]+=signed
    }
  }
  if(buttons[0]||buttons[1])return aimSpeed(buttons,sensitivity)
  return aimSpeed(axes,sensitivity)
}

export function createGamepad(profiles=padDefaults){
  let index,previousMode,previous=new Set(),armed=false,repeatAt=0
  const values=new Float64Array(40),blocked=new Set()
  return (pads,mode,sensitivity,now=performance.now())=>{
    let pad=pads?.[index]
    if(!pad||pad.connected===false)pad=pads?.find(p=>p&&p.connected!==false)
    if(!pad){
      index=undefined
      armed=false
      repeatAt=0
      previous.clear()
      blocked.clear()
      previousMode=mode
      return null
    }
    const changed=index!==pad.index
    if(changed)blocked.clear()
    const held=new Set()
    for(let i=0;i<32;i++){
      const button=pad.buttons[i]
      values[i]=button?.pressed?1:button?.value||0
    }
    for(let i=0;i<4;i++){
      const value=pad.axes?.[i]||0
      values[32+i*2]=Math.max(0,-value)
      values[33+i*2]=Math.max(0,value)
    }
    for(let i=0;i<40;i++){
      if(mode==='blocked'&&values[i]>.16)blocked.add(i)
      if(values[i]<=.16)blocked.delete(i)
      if(blocked.has(i))values[i]=0
      // Separate press and release thresholds for analog triggers and sticks.
      if(values[i]>(previous.has(i) ? .18 : .5))held.add(i)
    }
    // A held trigger must not fire again after focus, device or phase changes.
    // Sample buttons in pauses too, so a new press on the first frame of a
    // leg is valid even though a trigger held through the break stays silent.
    const layout=mode==='lobby'?profiles.aimgottMenu:mode==='report'?profiles.aimgottReport:profiles.aimgott
    const pressed=new Set()
    if(!changed)for(const code of held)if(!previous.has(code))pressed.add(code)
    const hit=action=>layout[action]?.some(code=>pressed.has(code))??false
    const down=action=>layout[action]?.some(code=>held.has(code))??false
    if(changed||previousMode!==mode){armed=false;repeatAt=0}
    previous=held
    previousMode=mode
    index=pad.index
    if(mode!=='play'||!down('shoot'))armed=false
    else if(hit('shoot'))armed=true
    const direction=Number(down('faster'))-Number(down('slower'))
    let adjust=0
    if(!direction||!(mode==='lobby'||mode==='play'))repeatAt=0
    else if(hit('slower')||hit('faster')||repeatAt&&now>=repeatAt){
      adjust=direction
      repeatAt=now+(hit('slower')||hit('faster')?400:80)
    }
    const aim=mode==='report'||mode==='blocked'?{x:0,y:0}:mappedAim(layout,mode==='lobby',values,sensitivity)
    return {...aim,hit,adjust,fire:armed&&hit('shoot'),automatic:armed,zoom:hit('zoom')}
  }
}
