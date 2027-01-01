// Draw inside the well, in 36 px cells. Positions and lifetimes come from the
// simulation. The same geometry scales down to the small spectator boards.
export const W=360,H=720,S=36,TAU=Math.PI*2
export const ice='#73efff',mint='#48ffc7',gold='#ffcc4b',fire='#ff6733',violet='#b68aff',rose='#ff5389'
export const hash=i=>(Math.sin(i*133.17+2.7)*43758.54%1+1)%1
export const clamp=x=>Math.min(1,Math.max(0,x))

export function line(g,color,width,...xy){
  g.strokeStyle=color;g.lineWidth=width
  g.beginPath()
  for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1])
  g.stroke()
}
export function shape(g,color,...xy){
  g.fillStyle=color;g.beginPath()
  for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1])
  g.closePath();g.fill()
}
export function ring(g,x,y,r,color,width=2,start=0,end=TAU){
  g.strokeStyle=color;g.lineWidth=width
  g.beginPath();g.arc(x,y,r,start,end);g.stroke()
}
export function glow(g,x,y,r,color){
  const light=g.createRadialGradient(x,y,0,x,y,r)
  light.addColorStop(0,color+'cb')
  light.addColorStop(.4,color+'52')
  light.addColorStop(1,color+'00')
  g.fillStyle=light
  g.fillRect(x-r,y-r,2*r,2*r)
}
export function star(g,x,y,r,color){
  shape(g,color,x,y-r,x+r*.2,y-r*.2,x+r*.75,y,x+r*.2,y+r*.2,x,y+r,x-r*.2,y+r*.2,x-r*.75,y,x-r*.2,y-r*.2)
}
export function sides(g,draw){
  g.save()
  draw()
  g.translate(W,0);g.scale(-1,1)
  draw()
  g.restore()
}
export function fringe(g,color,size=34){
  const fade=g.createLinearGradient(0,0,size,0)
  fade.addColorStop(0,color+'ae');fade.addColorStop(.24,color+'48');fade.addColorStop(1,color+'00')
  g.fillStyle=fade;g.fillRect(0,0,size,H)
}
export function shards(g,x,y,t,color,n=18,span=95){
  for(let i=0;i<n;i++){
    const a=TAU*hash(i+3),d=span*(.3+.8*hash(i))*t
    const u=Math.cos(a),v=Math.sin(a)
    const px=x+d*u,py=y+d*v+span*.43*t*t,r=(2+hash(i+4)*5)*(1-t*.55)
    shape(g,i%3?color:'#fffde8',px+u*r*2,py+v*r*2,px-v*r*.5,py+u*r*.5,px-u*r,py-v*r,px+v*r*.55,py-u*r*.55)
  }
}
export function chevron(g,x,y,size,color,dir=1){
  const h=size*.58*dir
  shape(g,color,x-size,y-h,x,y,x+size,y-h,x+size,y,x,y+h,x-size,y)
  line(g,'#ffffffcd',1,x-size,y-h,x,y,x+size,y-h)
}
