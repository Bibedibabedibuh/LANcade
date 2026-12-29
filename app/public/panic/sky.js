import {random,sparkle} from './art.js'

function gradient(fill,colors){
  colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v))
  return fill
}

function halo(g,x,y,r,color){
  const rgb=color.slice(0,7)
  g.fillStyle=gradient(g.createRadialGradient(x,y,0,x,y,r),[color,rgb+'36',rgb+'00'])
  g.fillRect(x-r,y-r,2*r,2*r)
}

function orbit(g,x,y,r){
  g.save()
  g.translate(x,y)
  g.scale(r,r)
  g.rotate(-.43)
  halo(g,0,0,1.65,'#9b69ffbd')
  const ice=gradient(g.createLinearGradient(-1.6,0,1.6,0),
    ['#8bbaff','#fff5dc','#ffaad6','#ba8afc','#8c8aff'])
  function rings(start){
    for(const [size,width] of [[1.33,.024],[1.49,.12],[1.62,.02]]){
      g.beginPath()
      g.ellipse(0,0,size,size*.24,0,start,start+Math.PI)
      g.lineWidth=width;g.strokeStyle=ice;g.stroke()
    }
  }
  rings(Math.PI)
  g.save()
  g.beginPath();g.arc(0,0,1,0,2*Math.PI);g.clip()
  g.fillStyle=gradient(g.createRadialGradient(-.52,-.9,.04,-.31,-.5,1.58),
    ['#fff3cf','#ffabce','#be7ded','#7045d8','#36228b','#7043d4'])
  g.fillRect(-1,-1,2,2)
  // Curved belts on the gas giant and the shadow from the near ring.
  for(const [dy,width] of [[-.78,.04],[-.65,.1],[-.55,.025],[-.23,.14],[.46,.08],[.57,.02],[.71,.12]]){
    g.beginPath();g.moveTo(-1.1,dy)
    g.quadraticCurveTo(0,dy+.28,1.1,dy)
    g.strokeStyle='#ffddfa23';g.lineWidth=width;g.stroke()
  }
  g.beginPath();g.ellipse(.03,.13,1.49,.35,0,0,Math.PI)
  g.strokeStyle='#30104a55';g.lineWidth=.14;g.stroke()
  g.restore()
  rings(0)
  halo(g,-1.23,.18,.31,'#fff3dbbd')
  sparkle(g,-1.23,.18,.15,'#fffae7')
  g.restore()
}

function mountains(g,w,h,rand){
  // Three silhouettes with progressively darker, larger facets.
  for(let i=0;i<3;i++){
    const base=h*(.754+i*.056),step=h*(.075+i*.022)
    const rock=gradient(g.createLinearGradient(0,base-.12*h,0,base+.04*h),
      [['#9a4caa','#e785bd'],['#472c87','#8047b6'],['#19164b','#332068']][i])
    let left=-step,foot=base
    while(left<w){
      const top=base-h*(.03+.086*rand()),peak=left+step*(.4+rand())
      const right=peak+step*(.5+rand()),end=base-h*.03*rand()
      g.fillStyle=rock
      g.beginPath();g.moveTo(left,h);g.lineTo(left,foot);g.lineTo(peak,top)
      g.lineTo(right,end);g.lineTo(right,h);g.fill()
      const span=right-peak
      g.beginPath();g.moveTo(peak,top);g.lineTo(right,end);g.lineTo(peak+span*.79,base+.025*h)
      g.lineTo(peak+span*.28,top+(end-top)*.75)
      g.lineTo(peak+span*.24,top+(end-top)*.45)
      g.fillStyle='#160f502e';g.fill()
      left=right-.6;foot=end
    }
  }
}

// Draw once per viewport change. Cap the backing store on high-DPI screens.
export function scenery(canvas){
  const w=innerWidth,h=innerHeight
  if(!w||!h)return
  const scale=Math.max(1,Math.min(devicePixelRatio,2,Math.sqrt(2304000/(w*h))))
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
  const g=canvas.getContext('2d'),rand=random(2012)
  g.scale(canvas.width/w,canvas.height/h)
  g.fillStyle=gradient(g.createLinearGradient(0,0,0,h*.79),
    ['#060c2c','#191955','#3c3194','#8951c0','#f476b2'])
  g.fillRect(0,0,w,h)
  halo(g,w*.02,h*.44,h*.57,'#4685ff7a')
  halo(g,w*.77,h*.71,h*.46,'#ff9b8380')
  for(let i=0;i<w*h/1850;i++){
    const x=rand()*w,y=rand()*h*.72
    if(i%18===0){
      const r=2+rand()*5
      halo(g,x,y,r*3,'#9ccbff80')
      sparkle(g,x,y,r,'#fff7dd')
    }else{
      const r=.55+rand()*1.45
      g.fillStyle=i%3?'#acb8ffbd':'#fff'
      g.fillRect(x,y,r,r)
    }
  }
  for(const [u,v,size] of [[.06,.22,.21],[.16,.25,.1],[.75,.13,.12],[.9,.49,.15]]){
    const x=u*w,y=v*h,len=h*size
    g.fillStyle=gradient(g.createLinearGradient(x,y,x+len,y-len*.5),['#d2faff','#a773ff00'])
    g.beginPath();g.moveTo(x,y-1);g.lineTo(x+len,y-len*.5);g.lineTo(x,y+1);g.fill()
    sparkle(g,x,y,3,'#defaff')
  }
  orbit(g,w*.87,h*.265,Math.min(w*.079,h*.133))
  mountains(g,w,h,rand)
  g.fillStyle=gradient(g.createLinearGradient(0,h*.85,0,h),['#45227d','#1b134c','#0c0a2b'])
  g.fillRect(0,h*.85,w,h*.15)
  g.strokeStyle=gradient(g.createLinearGradient(0,h*.85,0,h),['#f588ffab','#9461ffad','#6455d99c'])
  g.lineWidth=1.3;g.beginPath()
  for(let i=-16;i<=16;i++){g.moveTo(w/2+i*w*.036,.85*h);g.lineTo(w/2+i*w*.09,h)}
  for(const y of [.85,.857,.87,.893,.932,.995]){g.moveTo(0,h*y);g.lineTo(w,h*y)}
  g.stroke()
}
