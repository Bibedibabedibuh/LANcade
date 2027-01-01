// Shared artwork at the main well's resolution. All motion is driven by
// the effect timer, including on spectator and miniature boards.
const W=360,H=720
let frost,mist
function layer(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
function smooth(t){
  t=Math.min(1,Math.max(0,t))
  return t*t*(3-2*t)
}
function polygon(g,color,points){
  g.fillStyle=color
  g.beginPath()
  for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
  g.closePath()
  g.fill()
}

// Triangular faces meet along an off-centre ridge to catch the light.
function crystal(g,x,y,w,h,lean){
  const tip=x+lean*h,mid=x+w*.15+lean*h*.29
  const side=g.createLinearGradient(x,y,tip,y+h)
  side.addColorStop(0,'#e1ffff')
  side.addColorStop(.42,'#69ccfa')
  side.addColorStop(.78,'#398bdbad')
  side.addColorStop(1,'#c6fbff')
  polygon(g,side,[x-w,y,x+w,y,tip,y+h])
  polygon(g,'#1c5cb989',[x+w,y,mid,y+h*.32,tip,y+h])
  polygon(g,'#efffffad',[x-w,y,mid,y+h*.32,tip,y+h])
  polygon(g,'#ffffffde',[x-w,y,x-w*.73,y,tip,y+h])
  polygon(g,'#ffffffb5',[x+w,y,mid,y+h*.32,x+w*.44,y+h*.12])
}
function fern(g,x,y,length,angle){
  g.save()
  g.translate(x,y)
  g.rotate(angle)
  g.scale(length/60,length/60)
  g.beginPath()
  g.moveTo(0,0);g.lineTo(0,60)
  for(const sign of [-1,1]){
    for(let i=1;i<9;i++){
      const y=i*6,len=(60-y)*.34
      g.moveTo(0,y);g.lineTo(sign*len,y+len)
      g.moveTo(sign*len*.55,y+len*.55);g.lineTo(sign*len*.55,y+len)
    }
  }
  g.stroke()
  g.restore()
}
function iceArt(){
  const g=layer(W,H),rand=random(105)
  g.fillStyle='#56bcff26'
  g.fillRect(0,0,W,H)
  for(let edge=0;edge<4;edge++){
    g.save()
    g.translate(edge===1||edge===2?W:0,edge>=2?H:0)
    g.rotate(Math.PI*edge/2)
    const span=edge%2?H:W
    const haze=g.createLinearGradient(0,0,0,edge===0?145:90)
    haze.addColorStop(0,'#e4fffffa')
    haze.addColorStop(.15,'#68e0ffab')
    haze.addColorStop(.42,'#339cff42')
    haze.addColorStop(1,'#308aff00')
    g.fillStyle=haze;g.fillRect(0,0,span,145)
    g.strokeStyle='#d3ffff89'
    g.lineWidth=1.6
    for(let i=0;i<span/24;i++){
      const x=rand()*span
      fern(g,x,0,12+rand()**2*46,rand()*1.7-.85)
    }
    for(const depth of [1,.46]){
      for(let x=0;x<span;){
        const w=4+rand()*14
        const corner=1-smooth(Math.min(x,span-x)/95)
        const height=depth*(9+rand()**2*(edge===0?75:21)+corner*rand()*53)
        crystal(g,x,-3,w,height,edge===0?(rand()-.5)*.24:rand()-.5)
        x+=w*(.8+rand())
      }
    }
    for(let i=0;i<span;i++){
      const x=rand()*span,y=rand()**3*85
      g.fillStyle=rand()<.4?'#bafaff6b':'#ffffffae'
      g.fillRect(x,y,rand()*2,rand()*2)
    }
    g.restore()
  }
  // Crystals bloom in the corners, leaving the active piece visible.
  for(const [x,y,r] of [[48,72,37],[308,102,20],[314,669,34],[32,614,17]]){
    const glow=g.createRadialGradient(x,y,0,x,y,r*1.6)
    glow.addColorStop(0,'#a4faff9f')
    glow.addColorStop(1,'#23bcff00')
    g.fillStyle=glow
    g.fillRect(x-2*r,y-2*r,4*r,4*r)
    g.strokeStyle='#edffffeb'
    g.lineWidth=2.6
    for(let i=0;i<6;i++)fern(g,x,y,r,i*Math.PI/3+x)
  }
  return g.canvas
}
function drawFrost(g,remaining,motion){
  frost??=iceArt()
  const age=1600-remaining
  const strength=motion?smooth((age+50)/225)*smooth(remaining/300):1
  const offset=(1-strength)*29
  g.globalAlpha=strength
  g.drawImage(frost,-offset,-offset,W+offset*2,H+offset*2)
  if(!motion)return
  for(let i=0;i<22;i++){
    const pulse=Math.max(0,Math.sin(age*.009+i*5))**8
    if(pulse<.04)continue
    const x=i%2?W-16-i%6*7:14+i%7*6,y=(i*173+38)%H
    const r=3+8*pulse
    g.globalAlpha=strength*pulse
    polygon(g,'#ffffff',[x,y-r,x+1,y-1,x+r*.7,y,x+1,y+1,x,y+r,x-1,y+1,x-r*.7,y,x-1,y-1])
  }
}

// Smooth value noise. Warp the sampling coordinates at low frequencies,
// then add progressively finer swirls. No pixel processing during playback.
function cloudLayer(seed,front){
  const rand=random(seed),field=Float32Array.from({length:4096},rand)
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y)
    const u=smooth(x-i),v=smooth(y-j)
    const a=(i+j*64)&4095
    return (field[a]*(1-u)+field[(a+1)&4095]*u)*(1-v)
      +(field[(a+64)&4095]*(1-u)+field[(a+65)&4095]*u)*v
  }
  const g=layer(360,216),image=g.createImageData(360,216)
  for(let y=0;y<216;y++)for(let x=0;x<360;x++){
    const u=x/64,v=y/40
    const a=u+noise(u,v)*.56,b=v+noise(u+7,v+1)*.86
    const cloud=.5*noise(a,b)+.26*noise(2*a,2*b)+.14*noise(4*a,4*b)
      +.07*noise(8*a,8*b)+.03*noise(16*a,16*b)
    const depth=Math.abs(y/108-1)+(noise(u,3)-.5)*.29+(cloud-.5)*.32
    const light=smooth((cloud-.23)*1.83)*.84+.16*(1-y/216)
    const at=(y*360+x)*4
    image.data[at]=(front?111:54)+light*123
    image.data[at+1]=(front?130:59)+light*132
    image.data[at+2]=(front?174:111)+light*113
    const edge=smooth(Math.min(y,215-y)/20)
    image.data[at+3]=255*edge*smooth((.94-depth)*2.65)*(front ? .06+.78*light : 1)
  }
  g.putImageData(image,0,0)
  return g.canvas
}
function mistArt(){
  return [cloudLayer(327,false),cloudLayer(713,true)]
}
function drawMist(g,remaining,motion){
  mist??=mistArt()
  const elapsed=6000-remaining,t=motion?elapsed/6000:.5
  g.globalAlpha=motion?smooth((elapsed+80)/430)*smooth(remaining/490):1
  g.drawImage(mist[0],-185+t*175,282,580,366)
  g.drawImage(mist[1],-15-t*220,264+Math.sin(t*7)*12,610,372)
}

// Prepare textures between frames during the countdown, before the first hit.
export function prepareWeather(){
  if(!mist)window.requestIdleCallback?.(()=>{mist??=mistArt()})
  if(!frost)window.requestIdleCallback?.(()=>{frost??=iceArt()})
}

export function drawWeather(g,{Frost,Nebel},motion){
  g.save()
  g.scale(g.canvas.width/W,g.canvas.height/H)
  g.imageSmoothingEnabled=true
  if(Nebel)drawMist(g,Nebel,motion)
  if(Frost)drawFrost(g,Frost,motion)
  g.restore()
}
