// Small relief maps for ground installations. Each model and damage state is
// rasterized once. One unit of elevation casts a one-pixel shadow to the SW.
import {bitmap,hash} from './art.js'
const cache=new Map()
const W=128,H=96,round=Math.round
const steel=0x949399,ivory=0xc9c5ba,slate=0x595961,iron=0x37383c
const red=0xa23824,black=0x16151b,glass=0x42566a
export const armor=[0xb09976,0x89909a,0xb6c1ca,0x8e916d,0x9a7661]

export function facility(type,variant,damage,reverse=false){
  const key=type+variant+':'+damage+':'+reverse
  if(cache.has(key))return cache.get(key)
  const c=bitmap(W,H),img=c.createImageData(W,H)
  const roof=new Float32Array(W*H),paint=new Uint32Array(W*H),light=new Float32Array(W*H)
  const hangar=type==='hangar',ship=type==='ship',tracked=type==='tank'
  const salt=variant*83+(hangar?17:37)
  function put(x,y,z,color,value=1){
    const i=(48+y)*W+x+64
    if(z<roof[i])return
    roof[i]=z;paint[i]=color;light[i]=value
  }
  function block(x,y,w,h,z,color,cut=0){
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const a=Math.min(i,w-1-i),b=Math.min(j,h-1-j)
      if(a+b<cut)continue
      const rim=a+b===cut
      const bright=j===0||i===w-1||(rim&&j<h/2&&i>w/2)
      const dark=j===h-1||i===0||rim
      put(x+i,y+j,z,color,bright?1.32:dark?.52:1+.08*(i/w-j/h))
    }
  }
  function ink(x,y,w,h,color,value=1){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
      const k=(j+48)*W+i+64
      paint[k]=color;light[k]=value
    }
  }
  function duct(x,y,w,h,z){
    const vertical=w<h
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const n=(vertical?i:h-j-1)/(Math.min(w,h)-1)
      const rib=(vertical?j:i)%12
      put(x+i,y+j,z,rib===0?iron:steel,.36+.97*Math.sin(n*2.7)+(rib===1?.26:0))
    }
  }
  function vent(x,y,w,h,z){
    block(x,y,w,h,z,steel)
    for(let j=1;j<h-1;j++)ink(x+1,y+j,w-2,1,j%3===0?0x696665:black)
  }
  function panels(x,y,n,z){
    for(let i=0;i<n;i++){
      const u=x+i*7
      block(u,y,7,10,z,ivory)
      for(let j=1;j<9;j++)for(let k=1;k<6;k++)
        put(u+k,y+j,z,glass,.72+((j+k)%2)*.24+j*.025)
    }
  }
  function fan(x,y,r,z){
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      const d=Math.hypot(i,j)
      if(d>r+.35)continue
      const blade=Math.sin(Math.atan2(j,i)*9+d*.7)
      if(d>r-1.6)put(x+i,y+j,z+1,steel,.74+.58*(i-j)/r)
      else put(x+i,y+j,z,iron,blade>0?.96+blade*.68:.31)
    }
    block(x-1,y-1,3,3,z+2,ivory,1)
  }
  function tank(x,y,r,z,frame=false){
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      const d=Math.hypot(i,j)/r
      if(d>1)continue
      const nz=Math.sqrt(1-d*d)
      const h=frame?.94:.33
      const diffuse=Math.max(0,((i-j)*.46*h/r+nz*.78)/Math.hypot(nz,h*d))
      const spec=Math.pow(Math.max(0,nz*.93+(i-j)*.26/r),16)
      let val=.24+.84*diffuse+.19*spec
      let col=frame?0xb5b7b9:ivory
      if(d>1-2/r){
        col=steel;val=.54+.42*(i-j)/r
        if(d>1-1/r)val*=.66
      }else if(frame){
        const u=(i+r)%7,v=(j+r)%7
        const diag=(Math.floor((i+r)/7)+Math.floor((j+r)/7))%2?u+v===7:u===v
        if(!u||!v||diag)val*=.54
        else if(v===6||u===1)val*=1.17
      }else if(r>10&&d>1-4/r){
        col=(Math.floor((Math.atan2(j,i)+Math.PI)*3.82)%2)?0xd99524:0x28272b
      }
      put(x+i,y+j,z+nz*r*h,col,val)
    }
    if(!frame&&r>10){
      // Three inward-pointing transfer vanes, painted directly on the cap.
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
        const d=Math.hypot(i,j),a=Math.atan2(j,i)*3
        if(d<1.6||d<4.7&&d>2&&Math.cos(a+.6*d)>.05)ink(x+i,y+j,1,1,red)
      }
    }
    for(const d of [-1,1])block(x+d*r-1,y-2,3,5,z+2,steel,1)
  }
  function hall(x,y,w,h,z,metal,arch){
    block(x-1,y-1,w+2,h+2,z-2,iron,2)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const u=(2*i+1)/w-1
      const curve=Math.sqrt(1-u*u)
      const slope=Math.min(i,w-i-1,j,h-j-1)
      let tone=arch?.37+.66*curve+.36*u+.22*Math.exp(-32*(u-.42)**2):
        slope===i?.64:slope===w-i-1?1.18:slope===j?1.06:.76
      if(arch&&j%8===0)tone*=.73
      if(arch&&j%8===7)tone*=1.08
      put(x+i,y+j,z+(arch?curve*6:slope*.54),metal,tone)
    }
  }
  function apron(x,y,w,z){
    block(x,y,w,7,z,slate)
    ink(x+2,y+2,w-4,4,black)
    for(let i=3;i<w-3;i+=4)ink(x+i,y+2,1,4,iron)
    for(const i of [x+1,x+w-2])ink(i,y+1,1,2,0xff9834)
  }
  if(tracked){
    const body=armor[variant],dir=reverse?-1:1
    block(-10,-11,21,23,2,iron,3)
    for(const d of [-1,1]){
      const x=d*10
      block(x-2,-12,5,25,3,black,1)
      for(let j=-10;j<=10;j+=3){
        ink(x-1,j,3,2,0x606063)
        ink(x+1,j,1,1,0xaba7a0)
      }
      block(x-2,-7,5,15,4,body,1)
      for(let j=-5;j<7;j+=4){
        ink(x-2,j,5,1,iron)
        ink(x-1,j+1,3,1,ivory,.8)
      }
    }
    block(-8,-11,17,23,4,body,3)
    for(let i=0;i<4;i++)ink(-7+i,dir*(8+i),15-i*2,1,body,reverse?1.31-i*.15:.84-i*.13)
    for(const d of [-1,1]){
      vent(d*4-2,dir>0?-10:6,5,5,5)
      ink(d*6-1,dir*9,2,1,0xffcb74)
    }
    tank(0,0,8,5)
  }else if(ship){
    const dir=reverse?-1:1
    // Narrow bow, armored belt, broad transom and segmented steel deck.
    for(let u=-38;u<=38;u++){
      const x=u*dir
      const span=round(Math.min(11,1+(u+38)*.53,7+(38-u)*.86))
      for(let y=-span;y<=span;y++){
        const rim=span-Math.abs(y)
        let tone=.94-y*.021+.06*(Math.floor((u+38)/9)%2)
        let surface=variant?0xa19788:0x92979e
        if(!rim){surface=y>0?0x622b21:0x283344;tone=1}
        else if(rim===1){surface=steel;tone=y<0?1.54:.5}
        else if(rim===2||u%11===0)tone*=.69
        put(x,y,2+(rim===1?1:0),surface,tone)
      }
      if(u%6===0&&span>6)for(const d of [-1,1])ink(x,d*(span-2),1,1,black)
    }
    for(const d of [-1,1]){
      const stern=dir>0?28:-37
      duct(stern,d*5-2,10,5,4)
      vent(stern+2,d*5-2,6,5,5)
      block(-14,d*8-2,29,5,4,slate,2)
      for(let i=-11;i<14;i+=6)ink(i,d*8,3,1,ivory,.85)
    }
    block(-14,-8,29,17,5,ivory,3)
    block(-11,-7,23,15,6,slate,2)
    block(-dir*7-4,-6,9,13,9,steel,2)
    for(const j of [-3,0,3])ink(-dir*7-3,j,6,2,0x1d303d)
    for(const d of [-1,1]){
      tank(dir*6,d*4,4,8)
      ink(dir*6-1,d*4-1,3,2,red)
    }
    duct(-1,-10,3,20,10)
    block(-2,-2,5,5,11,ivory,1)
    for(const x of [-21,22])tank(x,0,7,4)
  }else if(hangar){
    block(-16,-18,33,37,2,slate,3)
    if(variant===0||variant===3){
      hall(-13,-17,27,28,5,variant?0xa38d76:0xbdb9b2,true)
      for(const d of [-1,1])duct(d*14-1,-14,3,27,6)
      for(let i=-12;i<=12;i++)ink(i,3,1,2,variant?glass:red,.85+i*.025)
      if(variant===3)panels(-10,-10,3,12)
      else vent(-6,-12,12,8,12)
    }else if(variant===1){
      hall(-14,-16,29,27,5,0xb7a58d,false)
      block(-10,-11,21,16,11,slate,3)
      fan(0,-3,7,12)
      for(const x of [-14,11])vent(x,-15,4,10,9)
    }else{
      for(const x of [-14,1])hall(x,-17,14,27,5,steel,true)
      block(-16,-7,33,10,12,0x806454,2)
      for(const x of [-11,3])vent(x,-6,9,7,13)
    }
    apron(-13,10,27,5)
  }else if(variant===0){
    // Transfer station with paired vessels and a protected manifold.
    block(-31,-12,63,25,2,slate,5)
    for(const j of [-19,15])duct(-22,j,45,5,4)
    for(const x of [-16,16])tank(x,0,15,12)
    block(-4,-9,9,19,14,slate,2)
    vent(-3,-7,7,9,15)
    duct(-1,3,3,15,15)
  }else if(variant===1){
    block(-32,-13,64,28,4,steel,4)
    for(const x of [-32,15]){
      hall(x,-18,17,37,5,0xb5a991,true)
      vent(x+4,-13,9,8,12)
      vent(x+4,6,9,8,12)
    }
    block(-15,-21,30,40,9,0x8c7d72,5)
    block(-12,-19,24,29,11,slate,4)
    fan(0,-6,11,13)
    apron(-12,12,24,10)
  }else if(variant===2){
    block(-32,-15,65,30,3,slate,5)
    for(const y of [-12,7])duct(-3,y,35,5,6)
    hall(14,-18,17,37,5,0xb5987a,false)
    panels(15,-9,2,10)
    vent(17,5,10,8,11)
    tank(-10,0,20,5,true)
    for(const y of [-20,16])block(-13,y,7,5,12,steel,1)
  }else if(variant===3){
    block(-33,-17,66,33,4,0x76706a,3)
    hall(-32,-20,20,39,6,ivory,false)
    hall(11,-15,21,35,6,0xc0ad95,false)
    hall(-15,-12,29,23,8,0xb19d83,false)
    panels(-12,-6,4,15)
    for(const x of [-29,15])vent(x,5,13,9,13)
    block(-27,-13,10,14,12,steel,1)
    duct(-24,-11,4,10,14)
  }else if(variant===4){
    block(-33,-19,66,39,3,slate,5)
    for(const x of [-22,21])for(const y of [-10,10])tank(x,y,9,8)
    for(const y of [-14,9])duct(-22,y,43,4,14)
    block(-10,-21,20,43,10,0x806659,3)
    for(const x of [-8,-2,4])duct(x,-18,5,36,13)
    for(const y of [-13,4])vent(-8,y,17,9,16)
  }else{
    block(-33,-10,66,27,5,0x8b8177,4)
    block(-22,-20,44,40,8,0xb5aa94,6)
    for(const x of [-31,22])vent(x,-6,10,16,9)
    block(-16,-17,32,28,12,slate,5)
    block(-12,-15,24,23,14,steel,3)
    for(let i=0;i<5;i++){
      ink(-10,-11+i*3,20,2,glass,.84+i*.13)
      ink(-3,-11+i*3,1,2,iron)
    }
    apron(-13,13,26,10)
    duct(17,-21,3,18,16)
    block(16,-22,5,4,17,red,1)
  }

  // A breach consumes the roof from inside. Keep the actual perimeter,
  // pipes and joists so the wreck still reads as the same installation.
  const projected=new Float32Array(W*H)
  for(let y=-47;y<=46;y++)for(let x=62;x>=-63;x--){
    const i=(y+48)*W+x+64
    const noise=hash(x+salt,y),patch=hash(x>>2,(y+salt)>>2)
    let z=roof[i],color=paint[i],value=light[i]
    if(damage){
      const large=damage===2
      const dx=(x-(large?0:tracked?4:hangar?6:14))/(tracked?12:hangar?16:31)
      const dy=(y-(large?0:3))/(tracked||ship?11:hangar?18:21)
      const d=Math.hypot(dx,dy)+.21*noise+.29*patch
      if(z&&d<(large?1.48:.75)){
        if(d<(large?1.07:.46)){
          const beam=(x+salt)%11===0&&noise>.25
          z=beam?3:1
          color=beam?0x544238:noise>.965?0xd2571d:0x130e11
          value=.58+patch*.65
        }else{
          value*=.17+noise*.65
          if(noise>.78){color=0xcac1b2;z*=.45}
        }
      }
      if(large&&z)z*=.27
    }
    const shade=projected[i-W+1]-1
    projected[i]=Math.max(z,shade)
    const k=i*4
    if(!z){
      if(shade>0){img.data[k]=13;img.data[k+1]=6;img.data[k+2]=13;img.data[k+3]=130}
      continue
    }
    const occlusion=shade>z+.25?.51:1
    const wear=patch<.09?-.12:noise<.03?-.18:0
    const scale=(value+wear+(noise-.5)*.083+(patch-.5)*.058)*occlusion
    for(let j=0;j<3;j++){
      const channel=(color>>(16-8*j))&255
      const rust=patch<.09&&noise<.67?[11,-3,-12][j]:0
      img.data[k+j]=round((channel*scale+rust)/4)*4
    }
    img.data[k+3]=255
  }
  c.putImageData(img,0,0)
  cache.set(key,c.canvas)
  return c.canvas
}
