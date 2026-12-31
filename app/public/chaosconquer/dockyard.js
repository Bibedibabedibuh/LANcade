const iron=0x465063,coal=0x222836,ochre=0xe49e29,bone=0xe3c49a,rust=0x984331,red=0xbc4325,
 glass=0x214559,light=0xffea92,steel=0x818582,signs=[-1,1]
const cargo=[0x94432b,0x34616b,0xc17a36,0x754136,0x666451]
export function dockyard(b,drum,stone,tip,rand,patches,lights,{map,rx,ry,road,sites,yards}){
 const cyl=(x,y,z,r,h,c)=>b(x,y,z,r,h,r,c,0,0,0,drum)
 function lamp(x,z,h=4,d=1){
  cyl(x,.5,z,.56,1,iron)
  b(x,h/2,z,.17,h,.17,coal)
  b(x+d*.34,h-.34,z,1.15,.18,.17,iron,d*.7)
  b(x+d*.88,h,z,.98,.28,.59,coal)
  b(x+d*.88,h-.18,z,.76,.14,.5,light)
  lights.push([x+d*.88,h-.2,z,1])
 }
 function barrel(x,z,h=0){
  cyl(x,h+.56,z,.9,1.12,rust)
  for(const y of [.21,.93])cyl(x,h+y,z,.94,.13,coal)
  cyl(x,h+1.12,z,.81,.04,ochre)
 }
 function tyre(x,y,z,r=1.1){
  cyl(x,y,z,r,.42,coal);cyl(x,y+.21,z,r*.55,.05,iron)
 }
 function load(x,y,z,c){
  b(x,y+1,z,2.52,2,6,c)
  for(let i=-3;i<=3;i++)b(x,y+2,z+i*.79,2.27,.09,.13,iron)
  for(const s of signs){
   b(x+1.21*s,y+2,z,.1,.11,6,coal)
   b(x,y+1,z+s*3,2.3,1.84,.12,coal)
   for(const d of signs){
    b(x+d*.55,y+1,z+s*3.07,1.01,1.68,.09,c)
    b(x+d*.45,y+1,z+s*3.14,.075,1.71,.08,steel)
   }
   b(x+.72,y+1.49,z+s*3.17,.54,.32,.07,bone)
  }
 }
 function gantry(x,z){
  for(const s of signs){
   const px=x+s*7.28
   b(px,3,z,.44,6,.49,ochre)
   b(px,1,z,.66,2,.61,iron)
   b(px,6.21,z,.39,1.65,.42,ochre)
   b(px-s*.88,5.25,z,.28,2.66,.35,ochre,-s*.75)
   for(const d of signs)b(px,.5,z+d*.68,.48,1.18,1.18,coal,0,0,Math.PI/2,drum)
  }
  for(const h of [6.15,7.15])b(x,h,z,15.7,.32,.8,ochre)
  for(let i=-7;i<=7;i++)b(x+i,6.65,z,.16,1.39,.31,iron,i%2?.78:-.78)
  b(x-4,6.65,z,2.4,1.7,1.5,rust)
  b(x-4,6.89,z,2.5,.72,1.54,glass)
  for(const s of signs)b(x+3+s*.44,4.7,z,.08,3,.08,coal)
  b(x+3,3.38,z,1.8,.43,1,ochre)
 }
 function tug(x,z,s){
  // Deep, rust-red hull and a staggered wheelhouse
  for(const d of signs){
   b(x,-1.34,z+d*5,4.8,1.55,3.25,rust,0,.785)
   b(x,-.57,z+d*5,4.69,.13,3.16,coal,0,.785)
   b(x+d*2.83,-.61,z,.12,.43,9.43,coal)
   for(let i=-2;i<=2;i++){
    b(x+d*2.97,-.94,z+i*2,.48,1.32,1.32,coal,0,0,Math.PI/2,drum)
    b(x+d*3.2,-.94,z+i*2,.09,.7,.7,rust,0,0,Math.PI/2,drum)
   }
  }
  b(x,-1.23,z,5.8,1.55,10,red)
  b(x,-.48,z,5.52,.23,9.87,iron)
  b(x,.38,z-s,4.1,1.5,4.4,bone)
  b(x,1.6,z-s*1.24,3.8,1.18,3,glass)
  b(x,2.32,z-s*1.24,4.23,.29,3.38,bone)
  for(const d of signs){
   b(x+d*1.24,1.56,z-s*1.24,.15,1.14,3.11,bone)
   cyl(x+d*1.57,1.6,z+s*1.62,.76,4,rust)
   cyl(x+d*1.57,3.3,z+s*1.62,.82,.69,coal)
  }
  b(x,3.85,z-s,.17,3.1,.17,coal)
  for(let j=0;j<2;j++)b(x,4.1+j*.82,z-s,2-j,.14,.16,ochre)
  b(x,5.44,z-s,.27,.25,.27,light)
  lights.push([x,5.44,z-s,.75])
  for(const d of signs)barrel(x+d*.68,z+s*3,-.36)
 }
 function barge(x,z){
  b(x,-1,z,7,2,18,rust)
  b(x,0,z,7.2,.46,18.3,coal)
  b(x,.24,z,6.76,.14,17.73,iron)
  for(const d of signs){
   for(const s of signs)load(x+d*1.4,.32,z+s*3.3,cargo[(d+1)+(s+1)/2])
   load(x+d*1.4,2.32,z+3.3,cargo[d+2])
   for(const s of signs)cyl(x+d*2.8,.58,z+s*8,.56,.81,ochre)
  }
 }
 function agave(x,z,r){
  for(let i=0;i<6;i++){
   const yaw=i*2.4
   b(x+Math.cos(yaw)*r*.35,r*.44,z-Math.sin(yaw)*r*.35,
    r*.47,r*1.44,r*.3,[0x747034,0x8c893d,0x545e36][i%3],-.6-i*.1,yaw,0,tip)
  }
 }
 function scrap(x,z,large){
  for(let i=0;i<(large?12:5);i++){
   const px=x+(rand()-.5)*3,pz=z+(rand()-.5)*2
   b(px,.13+rand()*(large?1:.25),pz,.5+rand()*1.8,.15+rand()*.41,.41+rand(),
    [coal,iron,rust,0x794133,0xa56c45][i%5],rand()*.6,rand()*3,.23)
  }
  if(!large){
   tyre(x-.64,.13,z-.13,.85)
   b(x+.41,.26,z+.14,1.31,.27,.39,0x775341,.18,0,.29,drum)
  }
  if(large){
   tyre(x+1,.25,z+1);tyre(x+1,.67,z+1);barrel(x-1,z+.8)
   b(x,1.67,z,3.6,.18,.6,rust,.73,.47)
  }
 }
 function wreck(x,z,sign){
  b(x,.78,z,2.77,1.22,5.6,rust,0,0,.09)
  b(x,1.55,z+.41,2.46,1.23,2.52,coal,0,0,.08)
  b(x,2.24,z+.4,2.67,.24,2.75,0x985e3a,0,0,.07)
  b(x,1.61,z-1.89,2.62,.24,1.62,0x764832,0,0,-.47)
  for(const d of signs){
   b(x+1.24*d,1.81,z+.52,.16,.91,2.1,rust)
   b(x+1.36*d,1.34,z+1,.22,1.78,.22,rust)
   for(const n of signs)b(x+d*1.39,.51,z+n*1.77,.34,1.6,1.6,coal,0,0,Math.PI/2,drum)
  }
  b(x+sign*1.73,.63,z-.76,.18,1.28,1.93,0x9d5338,.87*sign)
 }
 // The taller structures occupy the non-traversable margins and yards.
 for(const s of signs){
  const az=s*(ry+6)
  for(let j=0;j<15;j++){
   const x=(j%2?1:-1)*(51+rand()*53),z=az+s*rand()*3
   scrap(x,z,true)
  }
  for(const d of signs){
   const x=d*39,z=s*22
   if(s===d)gantry(x,z-3.38)
   for(let j=0;j<5;j++){
    const px=x-5.62+j*2.8
    load(px,.05,z+.42,cargo[(j+(s<0?2:0))%5])
    if((j+2*d+s)%3===0||j===1)load(px,2.05,z+.42,cargo[(j+3)%5])
   }
   if(s!==d)lamp(x+7.5,z-3.6,5,-1)
   const tx=d*84,tz=s*34
   for(const r of signs){
    b(tx+r*2.35,4.62,tz,.49,.5,5.2,rust)
    for(const n of signs)cyl(tx+r*2.35,4.43,tz+n*2.35,.49,1,steel)
    b(tx+r*4.5,2,tz,.35,4,.37,ochre)
   }
   b(tx,4.65,tz,4.98,.49,.49,iron)
   // Refinery stacks and manifold beyond the tank farms.
   const ax=d*83
   for(let i=-2;i<=2;i++){
    const px=ax+i*4.4,h=5+rand()*6
    cyl(px,h/2,az,3.9,h,i%2?iron:rust)
    cyl(px,h-.4,az,4.05,.48,bone)
    cyl(px,h+.4,az,2.9,.8,coal)
    if(i%2){
     cyl(px,h+2.6,az,1.37,5.2,rust)
     for(const j of [3.4,4.6])cyl(px,h+j,az,1.41,.63,bone)
     cyl(px,h+5.25,az,1.56,.36,coal)
    }
   }
   for(const y of [2.4,3.7])b(ax,y,az-2.46,25,.77,.77,rust)
   // Lattice flare tower over the fuel yard.
   const fx=tx+4.16*d,fz=tz-4
   for(const n of signs){
    b(fx+n*.51,4.6,fz,.22,9,.24,iron,n*.074)
    b(fx,4.6,fz+n*.51,.22,9,.24,iron,0,0,-n*.074)
   }
   for(let j=0;j<7;j++){
    const width=1.8-j*.17
    b(fx,j+1.5,fz,width,.12,width,iron)
    b(fx,j+2,fz+width*.43,.14,Math.hypot(width,1),.18,rust,(j%2?1:-1)*Math.atan(width))
   }
   cyl(fx,8.87,fz,.6,1.84,rust)
   cyl(fx,9.79,fz,.86,.27,coal)
   b(fx,10.43,fz,.88,1.41,.84,0xff8423,-.17,0,0,tip)
   lights.push([fx,10.4,fz,1.78])
  }
  // Canal quays, ladders, rubber fenders and moored craft.
  for(const d of signs){
   const z=d*23,x=s*19
   b(x,-1,z,4.3,2.15,23,iron)
   for(let i=-5;i<=5;i++){
    b(x,.06,z+i*2,4.36,.18,1.96,i%2?0x918372:0xa4917a)
    b(x-2.1*s,-.69,z+i*2,.36,1.67,.43,coal)
    b(x-s*1.83,.19,z+i*2,.36,.1,1.88,i%2?ochre:coal)
    if(i%3===0){
     cyl(x-s,.47,z+i*2,.58,.67,coal)
     cyl(x-s,.85,z+i*2,.82,.18,ochre)
    }
   }
   lamp(x,z-9,4.6,-s)
   for(let i=0;i<3;i++)barrel(x+.5*s,z+7+i*1.11,.16)
   if(d===s)barge(s*13,z)
   else tug(s*13.4,z,s)
   const px=s*6,pz=d*34
   cyl(px,-1.51,pz,1.6,.91,red)
   cyl(px,-.93,pz,.97,.45,bone)
   cyl(px,-.24,pz,.25,1.22,coal)
   cyl(px,.49,pz,.52,.36,light)
   lights.push([px,.5,pz,.67])
  }
  for(const d of signs){
   const z=d*2.95
   for(let j=0;j<5;j++){
    b(s*(12+j*2),.59,z,.19,2.34,.19,iron,j%2?.99:-.99)
    b(s*(12+j*2),.99,z,1.94,.18,.28,j%2?coal:ochre)
   }
   lamp(s*11.25,z,3.52,-s)
   for(const j of [11,21]){
    b(s*j,.34,z,.81,.86,.84,iron)
    b(s*j,.82,z,.86,.19,.88,ochre)
   }
   lamp(s*9,d*8,3.68,-s)
   for(let i=0;i<3;i++)tyre(s*10.36,.28,d*(5.2+i*1.42),.92)
   // Footbridge brackets
   for(const i of [6,14,20]){
    b(s*i,.65,d*map.flank+1.97,.25,1.5,.25,coal)
    b(s*i,1.47,d*map.flank+1.97,.36,.26,.36,ochre)
   }
  }
  b(s*16,-.28,0,10,.64,5.74,0x5d5c62)
  for(let i=0;i<10;i++){
   b(s*(11.46+i),.06,0,.081,.036,5.48,coal)
   if(i%3===0)b(s*(11.9+i),.09,0,1.45,.04,.14,bone)
  }
  // Salvage yards against the quarry walls and service poles on the rim.
  const poles=Math.floor(ry/12)
  for(let j=-poles;j<=poles;j++){
   const x=s*(rx+1),z=j*12
   if(j%2)wreck(x+.85*s,z,s)
   else scrap(x,z,true)
   b(x,3.4,z,.39,7,.38,coal)
   b(x,6.7,z,2.9,.28,.27,iron)
   if(j===poles)continue
   for(const d of signs){
    cyl(x+d,7,z,.34,.52,bone)
    for(const n of signs)b(x+d,6.62,z+6+n*3,.095,.095,6.15,coal,0,0,-n*.17)
   }
  }
  for(const i of [-49,-27,22,44]){
   const x=s*(rx+3)
   for(let j=0;j<3;j++)b(x,1+j*1.76,i,7,1.75,2.58,cargo[j],0,j*.07)
  }
 }
 // Low, scattered clumps keep the driveable desert open.
 for(let i=0;i<ry*7.25;i++){
  const x=(i%2?1:-1)*(22+rand()*(rx-22)),z=(rand()-.5)*ry*2
  if(road(x,z)||yards.some(v=>Math.abs(x-v.x)<v.w+2&&Math.abs(z-v.y)<v.h+2)
    ||sites.some(v=>Math.hypot(x-v.x,z-v.y)<9)||Math.abs(Math.abs(x)-28)<2)continue
  const r=.8+rand()*2.2
  patches.push({x,z,r})
  if(i%6===0&&signs.every(d=>!road(x+d*2,z)&&!road(x,z+d*2)))scrap(x,z,false)
  else{
   agave(x,z,.45+rand()*.85)
   for(let j=0;j<4;j++){
    const a=rand()*6.28,k=.18+rand()*.64
    b(x+Math.cos(a)*r*.65,k*.17,z+Math.sin(a)*r*.65,k*1.36,k*.76,k,
     [0x964832,0xad6d40,0xc7844c,0x65533b][j],.25,a,0,stone)
   }
  }
 }
}
