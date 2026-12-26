export const noise=i=>{const n=Math.sin(i*139.87+51.27)*7639.89;return n-Math.floor(n)}
export function path(g,p){
  g.beginPath()
  g.moveTo(p[0],p[1])
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
}
export function shape(g,colour,p,outline,width=1){
  path(g,p);g.closePath();g.fillStyle=colour;g.fill()
  if(outline){g.strokeStyle=outline;g.lineWidth=width;g.stroke()}
}
export function line(g,colour,width,p){
  path(g,p);g.strokeStyle=colour;g.lineWidth=width;g.stroke()
}
export function circle(g,x,y,r,colour,border,width=1){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI)
  if(colour){g.fillStyle=colour;g.fill()}
  if(border){g.strokeStyle=border;g.lineWidth=width;g.stroke()}
}
export function fade(g,y1,y2,...stops){
  const grad=g.createLinearGradient(0,y1,0,y2)
  stops.forEach((s,i)=>grad.addColorStop(i/(stops.length-1),s))
  return grad
}

export const tile=2200
