// Only terrain blends between frames. Enemy data already reflects server sight.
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
   this.target=this.canvas.cloneNode()
  }
  const c=this.target.getContext('2d')
  c.globalCompositeOperation='copy'
  c.fillStyle=dark?'#000':'#080d1a'
  c.fillRect(0,0,this.canvas.width,this.canvas.height)
  c.globalCompositeOperation='destination-out'
  for(const [x,y,r] of circles){
   const u=(x+this.margin)/4,v=y/4,w=r/4
   const edge=c.createRadialGradient(u,v,Math.max(0,w-17),u,v,w)
   edge.addColorStop(0,'black')
   edge.addColorStop(.28,'#000d')
   edge.addColorStop(.72,'#0003')
   edge.addColorStop(1,'transparent')
   c.fillStyle=edge
   c.fillRect(u-w,v-w,w*2,w*2)
  }
  c.globalCompositeOperation='source-over'
  this.elapsed=0
 }
 clear(){
  if(!this.key)return
  this.key=''
  this.target.getContext('2d').clearRect(0,0,this.canvas.width,this.canvas.height)
  this.elapsed=0
 }
 draw(c,w,h,now=performance.now(),reduced=false){
  if(this.elapsed<360){
   const dt=this.last==null||reduced?360:Math.max(0,now-this.last)
   this.elapsed+=dt
   const mask=this.canvas.getContext('2d')
   mask.save()
   if(this.elapsed>=360)mask.globalCompositeOperation='copy'
   else{
    // Interpolate premultiplied colors, including transparent pixels.
    mask.globalAlpha=1-Math.exp(-dt/90)
    mask.globalCompositeOperation='destination-out'
    mask.fillRect(0,0,this.canvas.width,this.canvas.height)
    mask.globalCompositeOperation='lighter'
   }
   mask.drawImage(this.target,0,0)
   mask.restore()
  }
  this.last=now
  c.save()
  c.imageSmoothingEnabled=true
  c.drawImage(this.canvas,-this.margin,0,w+2*this.margin,h)
  c.restore()
  return !this.key&&this.elapsed>=360
 }
}
