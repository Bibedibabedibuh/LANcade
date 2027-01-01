// The static miniature is painted once per viewport. All distances in CSS pixels.
const {PI,sin,cos}=Math
const TAU=2*PI
export const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v))
export const navy='#122b40',cream='#fff6d8',colors=['#0676cb','#e8540e']
export function round(c,x,y,w,h,r,color){
  c.fillStyle=color
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  c.fill()
}
export function line(c,x,y,x2,y2,width,color){
  c.lineWidth=width
  c.strokeStyle=color
  c.beginPath()
  c.moveTo(x,y)
  c.lineTo(x2,y2)
  c.stroke()
}
function badge(c,side){
  c.fillStyle=c.strokeStyle=cream
  if(side){
    c.beginPath()
    c.arc(0,0,9,0,TAU)
    c.fill()
    for(let i=0;i<8;i++){
      c.rotate(PI/4)
      line(c,0,13,0,19,4,cream)
    }
  }else{
    c.fill(new Path2D('M-21 13L-9 -7 -5 0 4 -16 21 13Z M-2 2L4 -9 11 3 5 0 2 4Z'),'evenodd')
  }
}
function bridge(c,art,w,h,ground){
  const height=Math.max(.19*w,(h-ground)*.74)
  const width=.38*w,top=ground-height*.243
  // Repeat only the cross braces on tall screens.
  c.drawImage(art,-.0075*w,top,width,height)
  for(let y=top+.8*height;y<h;y+=.39*height){
    c.drawImage(art,0,art.height*.41,art.width,art.height*.39,-.0075*w,y-1,width,height*.39+1)
  }
}
function post(c,side){
  c.save()
  const wood=c.createLinearGradient(-7,0,7,0)
  ;['#763416','#f8bf69','#b26530','#692a12'].forEach((col,i)=>wood.addColorStop(i/3,col))
  round(c,-7,-82,14,83,3,wood)
  for(let y=-7;y>-20;y-=4){
    round(c,-9,y,18,4,2,'#733916')
    round(c,-9,y,18,2,1,'#ffcb83')
  }
  round(c,-20,-108,40,40,14,'#754326')
  round(c,-20,-110,40,40,14,cream)
  round(c,-18,-108,36,36,12,colors[side])
  c.translate(0,-90)
  c.scale(.72,.72)
  badge(c,side)
  c.restore()
}
export function scenery(canvas,art,w,h,ground,size){
  const layer=document.createElement('canvas')
  layer.width=canvas.width
  layer.height=canvas.height
  const c=layer.getContext('2d')
  c.scale(canvas.width/w,canvas.height/h)
  const width=Math.max(w,h*1.14)
  c.drawImage(art.alpen,(w-width)/2,0,width,h)
  for(let i=0;i<2;i++){
    c.save()
    if(i){c.translate(w,0);c.scale(-1,1)}
    bridge(c,art.steg,w,h,ground)
    c.translate(.368*w,ground)
    const scale=Math.max(size/100,Math.min(w/1650,h/670))
    c.scale(scale,scale)
    post(c,i)
    c.restore()
  }
  const shade=c.createLinearGradient(0,ground,0,h)
  shade.addColorStop(0,'#07233600')
  shade.addColorStop(1,'#052033c4')
  c.fillStyle=shade
  c.fillRect(0,ground,w,h-ground)
  return layer
}
export function pennants(c,w,h,t){
  for(let side=0;side<2;side++){
    c.save()
    if(side){c.translate(w,0);c.scale(-1,1)}
    const s=Math.min(w/1370,h/725)
    c.scale(s,s)
    c.beginPath()
    c.moveTo(0,28)
    c.quadraticCurveTo(167,95,338,-14)
    c.strokeStyle='#754321'
    c.lineWidth=4
    c.stroke()
    for(let i=0;i<8;i++){
      const u=(i+.13)/8
      c.save()
      c.translate(334*u+4*u*u,28+134*u-176*u*u)
      c.rotate(Math.atan((134-352*u)/338)+.085*sin(t*3+i*.64+side))
      c.beginPath()
      c.moveTo(-18,0);c.lineTo(18,0);c.lineTo(1,43);c.closePath()
      c.fillStyle=[colors[side],cream,'#ffd341'][i%3]
      c.fill()
      c.scale(.76,.78)
      c.translate(0,3)
      c.lineWidth=1.6
      c.strokeStyle='#673e2455'
      c.setLineDash([3,3])
      c.stroke()
      c.restore()
    }
    c.restore()
  }
}
function ribbon(c,x,y,size,wind){
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  for(const [angle,len] of [[-.43,3.8],[.23,5.1]]){
    c.save()
    c.rotate(angle+wind)
    const silk=c.createLinearGradient(-.7,0,.7,0)
    silk.addColorStop(0,'#aa021d')
    silk.addColorStop(.52,'#ff163b')
    silk.addColorStop(1,'#d40a18')
    c.fillStyle=silk
    c.beginPath()
    c.moveTo(-.7,0);c.lineTo(-.84+wind,len);c.lineTo(wind,len-.64)
    c.lineTo(.74+wind,len);c.lineTo(.7,0);c.fill()
    c.restore()
  }
  c.rotate(-.16)
  const red=c.createLinearGradient(-1,-1,1,1)
  red.addColorStop(0,'#ff8b67');red.addColorStop(.43,'#ff1238');red.addColorStop(1,'#ba0216')
  round(c,-1.23,-1.25,2.46,2.52,.62,'#950719')
  round(c,-1.12,-1.16,2.24,2.26,.55,red)
  c.restore()
}
// A twist has a fixed pitch. Its phase moves exactly as far as the knot.
export function rope(c,{w,h,ground,size},pull,release,t){
  const radius=Math.max(1.7,size*.043)
  const x=w*(.5+.132*pull),y=ground-size*.5
  // After release the outer lengths settle on the decks. The loose span
  // drops between the posts under gravity, carrying the ribbon down with it.
  const drop=release**2*(h-ground+size)
  const sag=position=>{
    const u=clamp((position/w-.368)/.264)
    return Math.min(drop,size*.5-radius)+Math.max(0,drop-size*.5)*4*u*(1-u)
  }
  const gap=radius*1.6
  c.save()
  const braid=c.createLinearGradient(0,y-radius,0,y+radius)
  ;['#75411b','#ffe39f','#ffc774','#b7662b','#643213'].forEach((col,i)=>braid.addColorStop(i/4,col))
  if(release){
    c.beginPath()
    for(let i=0;i<=100;i++)c.lineTo(w*i/100,y+sag(w*i/100))
    c.strokeStyle='#773f17';c.lineWidth=2*radius;c.stroke()
    c.strokeStyle='#ffcd75';c.lineWidth=1.38*radius;c.stroke()
  }else{
    c.fillStyle=braid
    c.fillRect(0,y-radius,w,2*radius)
  }
  c.beginPath()
  for(let i=x%gap-gap;i<w+gap;i+=gap){
    const dy=release?sag(i):0
    c.moveTo(i-radius*.6,y+dy+radius)
    c.lineTo(i+radius*.6,y+dy-radius)
  }
  c.strokeStyle='#783509a6';c.lineWidth=radius*.36;c.stroke()
  const flutter=sin(t*6)*.06+sin(t*14)*.21*clamp((Math.abs(pull)-.8)*5)
  const marker=x+(w/2-x)*release
  ribbon(c,marker,y+(release?sag(marker):0),Math.max(radius*2,Math.min(w/110,h/58)),flutter)
  c.restore()
}
export function splash(c,x,y,size,age){
  const f=age/.45
  if(f<0||f>1)return
  c.save()
  c.globalAlpha=1-f*f
  c.strokeStyle='#cfffff'
  c.lineWidth=size*.024
  c.beginPath()
  c.ellipse(x,y,size*(.12+f*.79),size*(.04+f*.1),0,0,TAU)
  c.stroke()
  for(let i=0;i<32;i++){
    const vx=sin(i*17.73)*(.45+.55*cos(i*4.8))
    const speed=1.4+sin(i*39.68)+Math.abs(cos(i*22.2))
    const dx=vx*size*f,dy=size*f*(3.25*f-speed)
    const r=size*(.018+.016*(1+sin(i*5.2)))
    c.fillStyle=i%3?'#efffff':'#58daf4'
    c.beginPath()
    c.ellipse(x+dx,y+dy,r,r*(1+Math.abs(6.5*f-speed)*.48),Math.atan2(vx,speed-6.5*f),0,TAU)
    c.fill()
  }
  c.restore()
}
export function confetti(c,w,h,age){
  for(let i=0;i<66;i++){
    const x=(i*.618%1)*w+sin(i+age*3)*12
    const y=h*(age*(.54+i%7*.05)-i%11*.072)
    if(y<0||y>h)continue
    c.save()
    c.translate(x,y)
    c.rotate(i+age*5)
    c.fillStyle=['#ffd634','#fff5d9','#43aaff','#ff7a28'][i%4]
    c.fillRect(-w*.003,0,w*.006*cos(age*6+i),w*.012)
    c.restore()
  }
}
