// Native 256x224 pixels, little-endian RGBA. The remaster writes only to
// this client-owned copy. Windows, HUD and sprite silhouettes stay intact.
export const clamp=(n,max=1)=>n<0?0:n>max?max:n
export const wrap=(v,n)=>((v%n)+n)%n
export const rgb=(r,g,b)=>(0xff000000|r|g<<8|b<<16)>>>0
export const mix=(a,b,f)=>rgb(
  (a&255)+((b&255)-(a&255))*f,
  (a>>8&255)+((b>>8&255)-(a>>8&255))*f,
  (a>>16&255)+((b>>16&255)-(a>>16&255))*f)
export function noise(i){
  let n=Math.imul(i+137,0x45d9f3b)
  n=Math.imul(n^(n>>>16),0x45d9f3b)
  return ((n^(n>>>16))>>>0)/4294967296
}
export const white=rgb(255,255,239),gold=rgb(255,214,65),fire=rgb(255,98,24),blue=rgb(124,231,255)
export const sky=1,land=2,actor=3,water=4,lava=5
export class Surface{
  pixels=new Uint32Array(256*224)
  rgba=new Uint8ClampedArray(this.pixels.buffer)
  kind=new Uint8Array(256*224)
  // Blit a single hard pixel or short span. Transparent fragments use
  // palette steps rather than a filtered high-resolution canvas.
  dot(x,y,c,a=1,back=false){
    x=Math.round(x);y=Math.round(y)
    if(x<0||x>=256||y<0||y>=224||a<=0)return
    const i=y*256+x,k=this.kind[i]
    if(!k||k===actor||back&&k!==sky)return
    this.pixels[i]=a>=1?c:mix(this.pixels[i],c,a)
  }
  star(x,y,c,a=1,size=2){
    this.dot(x,y,white,a)
    for(let i=1;i<=size;i++){
      const v=a*(1-i/(size+1))
      this.dot(x+i,y,c,v);this.dot(x-i,y,c,v)
      this.dot(x,y+i,c,v);this.dot(x,y-i,c,v)
    }
  }
  glow(x,y,r,c,a){
    const {kind,pixels}=this
    x=Math.round(x);y=Math.round(y)
    const rr=r*r
    for(let v=Math.max(0,y-r);v<=Math.min(223,y+r);v++){
      const dy=(v-y)**2
      for(let u=Math.max(0,x-r);u<=Math.min(255,x+r);u++){
        const i=v*256+u,k=kind[i],d=dy+(u-x)**2
        if(!k||d>=rr)continue
        const f=1-d/rr,p=pixels[i]
        if((p&0xffffff)===0&&k===actor)continue
        const gain=(Math.ceil(10*f*f)/10)*a*(k===actor?.32:1)
        pixels[i]=rgb(clamp((p&255)+(c&255)*gain,255),clamp((p>>8&255)+(c>>8&255)*gain,255),clamp((p>>16&255)+(c>>16&255)*gain,255))
      }
    }
  }
}
export function tileIndex(r,x,y){
  if(x<0||y<0)return -1
  const vertical=r[0x5b]&1
  if(vertical?x>=512||y>=0x2000:x>=0x2000||y>=432)return -1
  return vertical?(y>>8)*512+(x>>8)*256+((y>>4)&15)*16+((x>>4)&15):
    (x>>8)*432+(y>>4)*16+((x>>4)&15)
}
export function tileAt(r,x,y){
  const index=tileIndex(r,x,y)
  if(index<0)return -1
  return r[0xc800+index]|r[0x1c800+index]<<8
}
export function materials(s,vis,r,map,cx,cy){
  const {pixels,kind}=s
  kind.fill(0)
  const left=map?17:0,right=map?239:256,bottom=map?206:224
  for(let y=map?40:0;y<bottom;y++){
    let tile=-1
    for(let x=left;x<right;x++){
      const i=y*256+x,v=vis[i],l=v&7
      if(!map&&(x===0||((x+cx)&15)===0))tile=tileAt(r,cx+x,cy+y)
      if(v&8||v<16||y<40&&(l===2||l===4||l===6))continue
      if(l===4||l===6){kind[i]=actor;continue}
      const p=pixels[i],b=p>>16&255,g=p>>8&255,red=p&255
      if(map){
        kind[i]=b>g+28&&b>red+60?water:land
      }else if(l===2){
        // The tide is drawn on the third layer along with the status bar.
        if(r[0x5b]&128&&b>g&&b>red+32)kind[i]=water
      }else if(l===0){
        kind[i]=tile===4||tile===5?lava:tile>=0&&tile<=3&&b>red+24?water:land
      }else kind[i]=l===1&&r[0x1925]===2?land:sky
    }
  }
}
