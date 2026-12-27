import {cover,sandEdge} from './blue-motion.js'
// Painted once into the course cache. Use a fixed seed so previews and live
// play share the same shoreline, grain and tufts, even on different clients.
const tau=2*Math.PI
const unit=x=>Math.min(1,Math.max(0,x))
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
function blade(g,x,y,h,bend,width,color){
  g.fillStyle=color;g.beginPath();g.moveTo(x-width,y)
  g.quadraticCurveTo(x,y-h*.7,x+bend,y-h)
  g.quadraticCurveTo(x+width,y-h*.48,x+width,y)
  g.fill()
}
const greens=['#274821','#3b641e','#608426','#89a835','#aec74d','#dbda71']
export function patch(g,o){
  const {k,w,h,x}=o
  const grass=k==='z',water=k==='w',ice=k==='i',rand=random(Math.floor(x))
  const pad=grass||ice?Math.ceil(Math.max(w,h)*.13)+8:water?20:64
  const tile=document.createElement('canvas')
  tile.width=Math.ceil(w+pad*2);tile.height=Math.ceil(h+pad*2)
  const a=tile.getContext('2d'),img=a.createImageData(tile.width,tile.height)
  function edge(u,v){
    const dx=Math.abs(u)-w/2+17,dy=Math.abs(v)-h/2+17
    return 17-Math.hypot(Math.max(0,dx),Math.max(0,dy))-Math.min(0,Math.max(dx,dy))
  }
  for(let j=0,i=0;j<tile.height;j++)for(let l=0;l<tile.width;l++,i+=4){
    const u=l-tile.width/2,v=j-tile.height/2
    const wave=Math.sin(u*.066+v*.083)+.6*Math.cos(u*.158-v*.14)+Math.sin(u*.031-v*.045)
    const grain=rand()-.5
    let r,b,c,alpha
    if(ice){
      const density=cover(o,u,v)
      if(!density)continue
      const frost=4*density*(1-density)
      const shine=wave*6+grain*(12+60*frost)+14*Math.cos(.035*u+.056*v)
      r=64+shine+133*frost;c=161+shine*.62+72*frost;b=210+shine*.35+33*frost
      alpha=density**.55*(.91+.09*grain)
    }else if(water){
      const d=edge(u,v)
      const shallows=Math.exp(-Math.max(0,d)/24)
      const glint=wave*5+grain*9+13*Math.sin(.06*v+Math.sin(.034*u))
      const swell=Math.sin(u*.084+.7*wave)+Math.cos(v*.093-wave*.45)
      const caustic=Math.pow(Math.abs(Math.cos(swell+wave*.38)),22)*(10+shallows*40)
      r=6+shallows*22+caustic;c=80+shallows*105+glint+caustic;b=107+shallows*76+glint+caustic
      alpha=unit(d)*.97
    }else if(grass){
      const light=wave*7+grain*32
      r=62+light;c=99+light;b=31+light*.84
      alpha=cover(o,u,v)**1.6*.84
    }else{
      const d=sandEdge(o,u,v)
      if(d< -18)continue
      // Low wind ripples soften at the edge. A shallow bank shades the upper rim.
      const ridge=.39*v+.092*u+1.6*Math.sin(.049*u+.021*v)+.55*wave
      const relief=(Math.sin(ridge)+.36*Math.sin(2*ridge))*10*unit(d/19)
      const lip=Math.exp(-((d-5)**2)/125)*Math.max(-1,Math.min(1,2*v/h+.55*u/w))
      const light=relief+wave*5+grain*39+lip*43
      r=224+light;c=163+light;b=80+light*.78
      const fade=unit(.5+(d+grain*9)/24)
      alpha=fade*fade*(3-2*fade)
    }
    img.data[i]=r;img.data[i+1]=c;img.data[i+2]=b;img.data[i+3]=255*alpha
  }
  a.putImageData(img,0,0)
  if(ice){
    a.translate(tile.width/2,tile.height/2)
    a.globalCompositeOperation='source-atop'
    frost(a,w,h,rand)
  }
  g.drawImage(tile,-tile.width/2,-tile.height/2)
  if(water||ice)return
  if(!grass)return looseSand(g,o,rand,pad)
  g.save()
  for(let j=-h/2-pad;j<h/2+pad;j+=2.5){
    for(let i=0;i<(w+2*pad)/5;i++){
      const u=(rand()-.5)*(w+2*pad),v=j+rand()*3
      const fade=cover(o,u,v)
      if(fade<.21&&rand()<.085){
        const height=3+rand()*5
        g.globalAlpha=.35+rand()*.45
        for(let n=0;n<3;n++)blade(g,u,v,height+rand()*3,rand()*8-4,1,greens[1+n])
      }
      if(rand()>fade)continue
      g.globalAlpha=Math.sqrt(fade)*(.45+.53*rand())
      const lean=4*Math.sin(u/24+v/42),height=.42+.58*fade
      for(let n=0;n<4;n++)blade(g,u,v,height*(6+rand()*12),lean+rand()*13-6,1.1+rand(),greens[Math.floor(rand()*6)])
    }
  }
  g.restore()
}
function looseSand(g,o,rand,pad){
  const w=o.w+2*pad,h=o.h+2*pad
  const palette=['#95582a','#bb7234','#e39a42','#f9ca71','#ffebac']
  g.save()
  for(let i=0;i<w*h/7;i++){
    const x=(rand()-.5)*w,y=(rand()-.5)*h,d=sandEdge(o,x,y)
    // Grains tail off in little clusters outside the braking surface.
    if(d<0&&rand()>Math.exp(d/11))continue
    const count=d<8&&rand()<.24?4:1
    for(let n=0;n<count;n++){
      const u=x+(n?rand()*10-5:0),v=y+(n?rand()*7-3.5:0)
      const size=.75+rand()**2*(d<8?1.95:1.28)
      g.globalAlpha=.52+.44*rand()
      if(size>1.55){
        g.fillStyle='#653a257d';g.fillRect(u+.55,v+.88,size,size*.84)
      }
      g.fillStyle=palette[Math.floor(rand()*palette.length)]
      g.fillRect(u,v,size,size*.84)
    }
  }
  g.restore()
}
// A continuous concave profile with a rounded bottom and shoulder.
// The same depth bends the paving joints and shades the surface.
export function bowlDepth(r){
  return unit(1-r*r)**2
}
export function hollow(g,r,theme){
  const tile=document.createElement('canvas'),half=Math.ceil(r*1.14)
  tile.width=tile.height=half*2
  const a=tile.getContext('2d'),img=a.createImageData(tile.width,tile.height)
  const rand=random(71),cool=theme===2
  const shade=cool?[12,28,57]:[61,31,23],sun=cool?[222,255,248]:[255,246,193]
  for(let j=0,i=0;j<tile.height;j++)for(let l=0;l<tile.width;l++,i+=4){
    const x=(l+.5-half)/r,y=(j+.5-half)/r,d=Math.hypot(x,y)
    if(d>1.13)continue
    const depth=bowlDepth(d),slope=4*d*unit(1-d*d)
    const facing=(.52*x+.85*y)/(d||1)
    const grain=(rand()-.5)*.064
    // The upper wall faces away from the light. The opposite bank catches it.
    const wall=facing*slope*.32
    const edge=Math.exp(-((d-.96)**2)/.0025)
    const rim=Math.exp(-((d-1.026)**2)/.0019)
    const light=wall-.63*depth-.07*slope-.26*edge+rim*(.16-.24*facing)+grain*unit((1.1-d)*9)
    const color=light>0?sun:shade
    img.data[i]=color[0];img.data[i+1]=color[1];img.data[i+2]=color[2]
    img.data[i+3]=255*Math.min(.86,Math.abs(light))
  }
  a.putImageData(img,0,0)
  g.drawImage(tile,-half,-half)
}
function frost(g,w,h,rand){
  // source-atop keeps every fracture, trapped bubble and glint inside the ice.
  const reflection=g.createLinearGradient(-w*.4,-h*.4,w*.4,h*.4)
  for(const [t,color] of [[0,'#1c53994d'],[.21,'#d7ffff42'],[.35,'#d7ffff04'],
    [.48,'#ecffff72'],[.56,'#ecffff10'],[.78,'#25639f55'],[1,'#e1ffff59']])
    reflection.addColorStop(t,color)
  g.fillStyle=reflection;g.fillRect(-w,-h,2*w,2*h)
  function crack(x,y,angle,n,width){
    for(let i=0;i<n;i++){
      const a=angle+(rand()-.5)*1.12,len=6+rand()*17
      const u=x+len*Math.cos(a),v=y+len*Math.sin(a)
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
      g.lineWidth=width+1.5;g.strokeStyle='#11518149';g.stroke()
      g.lineWidth=width;g.strokeStyle='#dcffffc2';g.stroke()
      if(width>1&&rand()<.29)crack(u,v,a+(rand()<.5?-1:1),3,.7)
      x=u;y=v;width*=.89
    }
  }
  for(let i=0;i<w/75;i++){
    const side=i%2?1:-1
    crack((rand()-.5)*w,side*h*.46,-side*Math.PI/2+rand()*1.8-.9,4+rand()*5,2)
  }
  for(let i=0;i<w*h/450;i++){
    const x=(rand()-.5)*w,y=(rand()-.5)*h
    for(let j=0;j<4;j++){
      g.beginPath();g.arc(x+rand()*14,y+rand()*10,.4+rand()**3*2.7,0,tau)
      g.fillStyle='#ccffff74';g.fill()
    }
    if(i%11===0){
      g.beginPath();g.moveTo(x-9,y);g.lineTo(x-1,y-1);g.lineTo(x,y-7)
      g.lineTo(x+1,y-1);g.lineTo(x+9,y);g.lineTo(x+1,y+1);g.lineTo(x,y+7);g.lineTo(x-1,y+1)
      g.fillStyle='#ffffffca';g.fill()
    }
  }
}
export function grassFringe(g,r,density){
  // Screen upright even in portrait orientation. Cover about 1/3 of the diameter.
  g.save();g.scale(r/18,r/18)
  g.beginPath();g.arc(0,0,19,0,tau);g.clip()
  g.translate(0,12*(1-density))
  g.globalAlpha*=Math.sqrt(density)
  g.fillStyle='#42651e';g.fillRect(-18,10,36,10)
  const rand=random(18)
  for(let i=0;i<60;i++)
    blade(g,rand()*36-18,15+rand()*5,8+rand()*5,rand()*9-4,1.8,greens[Math.floor(rand()*6)])
  g.restore()
}
export function ripples(g,o,t){
  const {w,h}=o
  g.save();g.translate(o.x,o.y);g.rotate(o.a)
  g.beginPath();g.roundRect(-w/2,-h/2,w,h,17);g.clip()
  g.lineCap='round'
  const rand=random(102)
  for(let i=0;i<w*h/790;i++){
    const f=(t/(190+rand()*150)+rand())%1
    const u=(rand()-.5)*w+22*(f-.5),v=(rand()-.5)*h+15*(f-.5)
    const a=3+rand()*14,b=4*Math.sin(i+f*tau)
    g.globalAlpha=Math.sin(f*Math.PI)*(.16+.48*rand())
    g.strokeStyle=i%4?'#adebe6':'#f1ffff';g.lineWidth=i%3+1
    g.beginPath();g.moveTo(u-a,v);g.bezierCurveTo(u-a*.43,v+b,u,v-b,u+a,v+1);g.stroke()
    if(i%4===0){
      g.beginPath();g.ellipse(u,v+6,a*(.5+f),3+f*3,-.17,.35,2.7);g.stroke()
    }
  }
  g.restore()
}
export function airflow(g,{w,h},t){
  g.lineCap='round'
  for(let i=0;i<w*h/2300;i++){
    const f=(t/(94+7*(i%9))+i*.618)%1,u=(f-.5)*w,v=(i*71.127)%h-h/2+8*Math.sin(f*tau+i)
    const l=14+9*(i%6)
    g.globalAlpha=Math.sin(f*Math.PI)
    g.beginPath();g.moveTo(u-l,v+6);g.quadraticCurveTo(u-l*.4,v-6,u,v)
    g.strokeStyle='#18334e77';g.lineWidth=5;g.stroke()
    g.strokeStyle='#fffef1';g.lineWidth=2.6;g.stroke()
    g.beginPath();g.ellipse(u,v,7,3,.18,0,tau);g.fillStyle=i%6?'#ffffff':'#ab6526';g.fill()
  }
}
export function shaft(g,r){
  // A cut edge, masonry lining and a deep throat below the playing surface.
  const circle=(x,y,r,fill)=>{
    g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=fill;g.fill()
  }
  const bevel=g.createLinearGradient(0,-r,0,r)
  bevel.addColorStop(0,'#243249');bevel.addColorStop(.52,'#51617a');bevel.addColorStop(1,'#e1fff1')
  circle(0,0,r+5,bevel)
  circle(0,0,r,'#0c1020');g.clip()
  const wall=g.createLinearGradient(0,-r,0,r)
  wall.addColorStop(0,'#050818');wall.addColorStop(.5,'#162238');wall.addColorStop(1,'#567381')
  circle(0,0,r,wall)
  for(let i=0;i<18;i++){
    const a=i*tau/18,x=Math.cos(a)*r,y=Math.sin(a)*r
    g.beginPath();g.moveTo(x,y);g.lineTo(x*.62,y*.62-r*.18)
    g.strokeStyle='#0811279c';g.lineWidth=2.5;g.stroke()
  }
  const depth=g.createRadialGradient(0,-r*.15,0,0,-r*.15,r*.91)
  depth.addColorStop(0,'#000109');depth.addColorStop(.79,'#050819');depth.addColorStop(1,'#060c1c22')
  circle(0,-r*.15,r*.91,depth)
}

