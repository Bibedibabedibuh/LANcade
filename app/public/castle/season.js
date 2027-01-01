import {bank} from './weather.js'
import {palette} from './wild-art.js'

// All effects in this pass are drawn below the gameplay overlays and fog.
// Positions are anchored to the map, never to the browser viewport.
export function season(c,v,now,night){
 const {rain,snow,mist,wind}=v.conditions
 const {left,top,w,h,flora}=v,land=v.config.land,detail=v.graphics.level
 const moving=!v.reduced.matches,t=moving?now*.001:0
 const visible=(p,r)=>p.x>left-r&&p.x<left+w+r&&p.y>top-r&&p.y<top+h+r
 c.save()
 if(rain>.01){
  c.globalAlpha=rain*.15;c.fillStyle='#06102b'
  c.fillRect(left,top,w,h)
  for(const p of flora.pools)if(visible(p,24)){
   const size=(.78+.22*Math.sin(p.t*12))*rain
   const x=p.x,y=p.y
   c.globalAlpha=.42*rain;c.fillStyle='#28242a'
   for(let j=-3;j<=3;j++){
    const u=Math.round(Math.sqrt(10-j*j)*size*4)
    c.fillRect(x-u+Math.round(Math.sin(j+p.t)*2),y+j,2*u+1,1)
   }
   c.globalAlpha=rain*.32;c.fillStyle='#a5c1c5'
   c.fillRect(x-5,y-2,8,1)
   if(detail>0)c.fillRect(x-4+Math.round(Math.sin(t*3+p.t)*4),y,6,1)
  }
  for(const b of v.map.bridges)if(visible(b,240)){
   const {x,y,halfWidth:r,halfLength:l}=b
   c.fillStyle='#10152c';c.globalAlpha=.19*rain;c.fillRect(x-r,y-l,2*r,2*l)
   c.fillStyle='#b8d5f7'
   for(let j=20;j<l*2-12;j+=10){
    const u=Math.sin(j*24.18+t*.91)
    c.globalAlpha=rain*(.16+.115*u)
    c.fillRect(x+Math.round(u*(r-23))-10,y-l+j-6,19,1)
   }
  }
 }
 if(snow>.01){
  c.globalAlpha=snow*.15;c.fillStyle='#e2f5ff';c.fillRect(left,top,w,h)
  c.globalAlpha=snow*.62
  for(const p of flora.pools)if(visible(p,20)){
   const size=Math.floor(3+2*Math.cos(p.t*17))
   for(let j=-size;j<size;j++){
    const width=Math.round((size-Math.abs(j))*(1.9+.3*Math.sin(p.x+j*3)))
    c.fillRect(p.x-width+j,p.y+j,2*width+1,1)
   }
  }
  for(const b of v.map.bridges)for(const d of [-1,1]){
   c.fillRect(b.x+d*(b.halfWidth-5),b.y-b.halfLength,3,b.halfLength*2)
  }
 }
 if(detail>0){
  const veil=bank(night>.45?'night':'mist',1)
  for(const p of v.banks.mist)if(visible(p,158)){
   c.globalAlpha=(.065+mist*.36+rain*.048)*(.79+.17*Math.sin(t*.84+p.t))
   c.drawImage(veil,p.x-117+Math.sin(t*.21+p.t)*42,p.y-42,234,79)
  }
  if(mist>.02)for(const p of flora.pools)if(visible(p,112)){
   c.globalAlpha=mist*.19;c.drawImage(veil,p.x-105+Math.sin(t*.5+p.t)*33,p.y-29,201,57)
  }
  if(moving){
   const {grass}=palette(land)
   c.fillStyle=grass[5];c.globalAlpha=.8
   for(const p of flora.sprigs)if(visible(p,6)){
    const dx=Math.round(Math.sin(t*2.7+p.t+p.x*.018)*wind*2.2)
    c.fillRect(p.x,p.y-2,1,3);c.fillRect(p.x+dx,p.y-4,1,2)
   }
   if(detail===2&&!snow)for(const p of flora.glades)if(visible(p,42)){
    const u=((t+p.t)/6)%1,s=Math.sin(u*Math.PI)
    c.globalAlpha=s*(rain?.62:.87);c.fillStyle=p.woods?'#c1984e':grass[7]
    const x=Math.floor(p.x+u*38+5*Math.sin(t+p.t)),y=Math.floor(p.y+(p.woods?u*35-35:u*10)+Math.cos(t*2+p.t)*4)
    c.fillRect(x,y,p.woods?3:1,1)
    if(p.woods)c.fillRect(x+Math.round(Math.sin(u*19)),y+1,2,1)
   }
  }
 }

 c.restore()
}

