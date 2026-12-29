const step=28
const angular=(a,b)=>((b-a)%3600+5400)%3600-1800
const mix=(a,b,t)=>a+(b-a)*t

// Keep full, independent snapshots. Never interpolate geometry IDs, contact
// bits or discontinuities such as looking back, recovery and camera cuts.
export function makeTimeline(base){
  const frames=[],pool=[],poses=new Float64Array(base.length),view=new Float32Array(8)
  let origin,shown=-Infinity
  function push(cameras,updates,frame,now){
    const previous=frames.at(-1)
    if(previous&&frame<=previous.frame)return
    // Only retire samples outside the interpolation window. Every delta is
    // relative to the immutable track base, never to the last occupant.
    const members=pool.pop()??new Int32Array(base.length)
    members.set(base)
    for(let i=0;i<updates.length;i+=9)members.set(updates.subarray(i+1,i+9),updates[i]*8)
    const clock=now-frame*step
    if(!previous||frame-previous.frame>6||Math.abs(clock-origin)>130){
      for(const sample of frames)pool.push(sample.members)
      frames.length=0
      origin=clock
    }else origin+=Math.min(3,Math.max(-3,(clock-origin)*.15))
    const sample={members,cameras,frame,now}
    frames.push(sample)
    if(frames.length>7)pool.push(frames.shift().members)
    return sample
  }
  function at(now,slot){
    if(!frames.length)return
    const latest=frames.at(-1)
    shown=Math.max(shown,Math.min(latest.frame,(now-origin-40)/step))
    while(frames.length>2&&frames[1].frame<=shown)pool.push(frames.shift().members)
    const a=frames[0],b=frames[1]??a
    const t=Math.max(0,Math.min(1,(shown-a.frame)/(b.frame-a.frame||1)))
    const m=a.members,n=b.members
    poses.set(n)
    if(m!==n)for(let i=0;i<m.length;i+=8){
      if(m[i+1]===n[i+1]&&m[i+2]===n[i+2]&&m[i+3]===n[i+3]&&
         m[i+4]===n[i+4]&&m[i+5]===n[i+5]&&m[i+6]===n[i+6])continue
      if(m[i]!==n[i]||m[i]<0||Math.abs(m[i+1]-n[i+1])+Math.abs(m[i+2]-n[i+2])+Math.abs(m[i+3]-n[i+3])>450)continue
      for(let j=i+1;j<=i+3;j++)poses[j]=mix(m[j],n[j],t)
      for(let j=i+4;j<=i+6;j++)poses[j]=m[j]+angular(m[j],n[j])*t
    }
    const start=slot*8,x=a.cameras,y=b.cameras
    const cut=Math.abs(angular(x[start+4],y[start+4]))>700||Math.hypot(x[start]-y[start],x[start+2]-y[start+2])>650
    for(let i=0;i<8;i++){
      const j=start+i
      view[i]=cut?y[j]:i===3||i===4?x[j]+angular(x[j],y[j])*t:mix(x[j],y[j],t)
    }
    return {poses,view,time:Math.max(a.frame,shown)*step/1000,frame:latest.frame,live:now-latest.now<130}
  }
  return {push,at}
}

// In native world units +Y is up. Preserve the chase camera's smoothed
// heading (including its 180° rear-view cut), pitch with the road at close
// range, and keep the car low enough to see the next turn.
export const defaultView=2,driverView=5
export function raceView(native,poses,slot,level){
  const k=slot*40
  if(level===defaultView||poses[k]<0)return native
  if(!Number.isInteger(level)){
    const i=Math.floor(level),t=level-i
    const a=raceView(native,poses,slot,i),b=raceView(native,poses,slot,i+1)
    return Array.from(a,(v,j)=>j===3||j===4?v+angular(v,b[j])*t:mix(v,b[j],t))
  }
  const heading=native[4],angle=heading*Math.PI/1800
  const rear=Math.cos((heading+poses[k+5]-900)*Math.PI/1800)<0
  const tilt=Math.max(-260,Math.min(260,((poses[k+6]%3600+5400)%3600)-1800))*(rear?-1:1)
  const model=poses[k+7]>>>26
  const eye=[32,29,43,33,32,49,47,34,48,33,30][model]??34
  let back,height,pitch,lens
  if(level===0){back=-135;height=790;pitch=900;lens=166}
  else if(level===1){back=108;height=580;pitch=650;lens=175}
  else if(level===3){back=226;height=235;pitch=297;lens=171}
  else if(level===4){back=190;height=96;pitch=112;lens=156}
  else{back=rear?0:-7;height=eye;pitch=62;lens=146}
  if(level>=3){
    const slope=tilt*(level===3 ? .46 : level===4 ? .72 : .90)
    const theta=slope*Math.PI/1800
    const distance=back*Math.cos(theta)-height*Math.sin(theta)
    height=height*Math.cos(theta)+back*Math.sin(theta)
    back=distance
    pitch+=slope
  }
  return [poses[k+1]-Math.sin(angle)*back,poses[k+2]+height,poses[k+3]-Math.cos(angle)*back,pitch,heading,lens,lens,0]
}

// Interpolate camera presets in the moving car's frame, not between stale
// world positions. Reversing the wheel starts at the current fractional level.
export function viewTransition(initial=defaultView){
  let from=initial,target=initial,start=0,duration=0
  function at(now){
    if(!duration||now>=start+duration)return target
    const t=Math.max(0,(now-start)/duration)
    return mix(from,target,t*t*(3-2*t))
  }
  return {at,to(next,now){
    if(next===target)return
    from=at(now)
    target=next
    start=now
    duration=300+90*Math.abs(target-from)
  }}
}
