// The report is shared across games. Keep this overlay local to the kart podium.
const rounds=new WeakMap()
const colors=['#ffe34b','#62e6ff','#ff6ea1','#81ff80','#fff5cd','#ff973e']
export function celebratePodium(root,round){
  if(rounds.get(root)===round)return
  rounds.set(root,round)
  const el=document.createElement('canvas'),c=el.getContext('2d')
  el.id='kartFestivities'
  el.setAttribute('aria-hidden','true')
  el.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated;z-index:-1'
  root.append(el)
  const start=performance.now()
  function frame(now){
    const t=(now-start)/1000
    if(t>=5.6||root.hidden||!root.isConnected||rounds.get(root)!==round){el.remove();return}
    const w=Math.round(300*innerWidth/innerHeight)
    if(el.width!==w||el.height!==300){el.width=w;el.height=300}
    c.clearRect(0,0,w,300)
    for(let i=0;i<7;i++){
      const age=t-i*.59
      if(age<0||age>1.3)continue
      const x=w*(i%2?.94:.06)+10*Math.sin(i*12),y=40+i*29%66
      c.globalAlpha=Math.min(1,(1.3-age)*1.6)
      for(let j=0;j<28;j++){
        const a=j*Math.PI/14,d=(1-Math.exp(-age*3))*(j%2?34:49)
        c.fillStyle=colors[(i+j%2)%6]
        for(let k=0;k<3;k++){
          c.fillRect(Math.round(x+(d-k*3)*Math.cos(a)),Math.round(y+(d-k*3)*Math.sin(a)+age*age*20),2,2)
        }
      }
    }
    for(let i=0;i<105;i++){
      const age=t-(i*41%220)/100
      if(age<0)continue
      const x=w*((i*.618034)%1)+10*Math.sin(age*3+i),y=age*(90+i%47)-10
      c.globalAlpha=(Math.abs(x-w/2)<w*.27?.35:.9)*Math.min(1,5.6-t)
      c.fillStyle=colors[i%6]
      c.fillRect(Math.round(x),Math.round(y),Math.cos(i+age*10)>0?3:1,3)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
