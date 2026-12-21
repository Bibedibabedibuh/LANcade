export function rect(c,x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h)
}
export function line(c,x,y,u,v,size,color){
  c.lineWidth=size;c.strokeStyle=color
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
export function shape(c,color,...points){
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.fill()
}
export function oval(c,x,y,rx,ry,color,angle=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill()
}
export function ramp(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v)
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
  return g
}
export function wash(c,w,h,...colors){
  rect(c,0,0,w,h,ramp(c,0,0,0,h,...colors))
}
export function label(c,text,x,y,size,color,face='Arial'){
  c.font='bold '+size+'px '+face
  c.textAlign='center';c.fillStyle=color;c.fillText(text,x,y)
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  rect(c,x-r,y-r,2*r,2*r,g)
}
export function blocks(c,w,h,width,height){
  for(let y=0;y<h;y+=height){
    for(let x=y/height%2?-width/2:0;x<w;x+=width){
      rect(c,x,y,width-1,height-1,'rgba(49,25,30,'+(.11+.1*Math.sin(x*7+y*41))+')')
      rect(c,x,y,width-1,1,'#fffada40')
      rect(c,x,y+height-2,width,2,'#24162540')
      rect(c,x,y,1,height,'#29151f40')
    }
  }
}
