// The playfield and minimap use the same opaque mask, rebuilt from current sight only.
export class Fog{
 constructor(margin=0){this.margin=margin}
 update({width,height,circles},dark=false){
  const key=dark+JSON.stringify(circles)
  if(this.key===key)return
  this.key=key
  if(!this.canvas){
   this.canvas=document.createElement('canvas')
   this.canvas.width=Math.ceil((width+2*this.margin)/4)
   this.canvas.height=Math.ceil(height/4)
  }
  const c=this.canvas.getContext('2d')
  c.globalCompositeOperation='copy'
  c.fillStyle=dark?'#000':'#080d1a'
  c.fillRect(0,0,this.canvas.width,this.canvas.height)
  c.globalCompositeOperation='destination-out'
  for(const [x,y,r] of circles){
   const u=(x+this.margin)/4,v=y/4,w=r/4
   const edge=c.createRadialGradient(u,v,w-4,u,v,w)
   edge.addColorStop(0,'black')
   edge.addColorStop(1,'transparent')
   c.fillStyle=edge
   c.fillRect(u-w,v-w,w*2,w*2)
  }
  c.globalCompositeOperation='source-over'
 }
 draw(c,w,h){
  c.save()
  c.imageSmoothingEnabled=true
  c.drawImage(this.canvas,-this.margin,0,w+2*this.margin,h)
  c.restore()
 }
}
