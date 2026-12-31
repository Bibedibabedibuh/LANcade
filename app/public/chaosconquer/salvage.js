import * as T from '../triggerfriends/three.module.min.js'
const rust=0xad462b,iron=0x465269,gold=0xf5a816,ivory=0xffe6b9,dark=0x262633,glass=0x193e4b,teal=0x26767b
const box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,8)
const chunk=new T.IcosahedronGeometry(.63),cone=new T.CylinderGeometry(.26,.55,1,7)
const dish=new T.SphereGeometry(.5,10,5,0,Math.PI*2,0,1.08)
const colors=[rust,teal,gold,iron,ivory,0x762e24,0x567451]

// Local batches keep offscreen yards out of the color pass. Split out
// fittings so the map overview only submits silhouettes and large props.
export function batches(snow=false){
 const tiles=new Map(),tmp=new T.Object3D(),color=new T.Color()
 const land=new T.Group(),material=new T.MeshStandardMaterial({roughness:.89,flatShading:true,side:T.DoubleSide})
 // Snow settles only on upward faces of roofs, scrap heaps and cliffs.
 if(snow)material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float snowSlope = inverseTransformDirection(normal, viewMatrix).y;
   diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.76,.88,.98),.87*smoothstep(.64,.99,snowSlope));
  `)
 }
 function part(x,y,z,w,h,d,col,rz=0,ry=0,rx=0,geo=box){
  const small=Math.max(w,d,h)<2.2
  const key=(Math.floor(x/130)+32*Math.floor(z/130))*1024+geo.id*2+Number(small)
  if(!tiles.has(key))tiles.set(key,{geo,small,items:[]})
  tiles.get(key).items.push([x,y,z,w,h,d,col,rz,ry,rx])
 }
 function bake(){
  for(const {geo,small,items} of tiles.values()){
   const mesh=new T.InstancedMesh(geo,material,items.length)
   mesh.receiveShadow=true;mesh.castShadow=!small
   mesh.userData.fittings=small
   items.forEach(([x,y,z,w,h,d,col,rz,ry,rx],i)=>{
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d)
    tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);mesh.setColorAt(i,color.set(col))
   })
   land.add(mesh)
  }
  tiles.clear()
  return land
 }
 return [part,bake]
}

const fir=new T.ConeGeometry(.5,1,7)
export function trees(b,{x,y,w,h,variant},snow){
 for(let i=0;i<5;i++){
  const u=x+(i?i%2?-.51:.51:0)*w+.13*w*Math.sin(variant+i*34)
  const v=y+(i?i>2?-.51:.51:0)*h+.12*h*Math.cos(variant-i*7)
  const r=Math.min(w,h)*(.34+.055*((variant+i*7)%3)),height=r*(i?2.45:3.1)
  b(u,height*.27,v,r*.24,height*.54,r*.24,0x563f30,0,0,0,cylinder)
  if(snow||variant%3===0){
   for(let j=0;j<3;j++){
    const d=r*(2-j*.38),z=height*(.45+.19*j)
    b(u,z,v,d,height*.51,d,j===0?0x1d483c:0x326750,0,i+j,0,fir)
    if(snow)b(u,z+height*.09,v,d*.92,height*.48,d*.92,j===2?0xf9fcff:0xc2daea,0,i+j,0,fir)
   }
  }else{
   const col=[0x488539,0x7eaa39,0x348055,0x589747,0x9eb437][(variant+i)%5]
   b(u,height*.65,v,1.56*r,height*.53,1.65*r,col,.2,i,.1,chunk)
   b(u+.24*r,height*.86,v-.18*r,r*1.27,height*.37,r*1.26,0x94bb4c,.1,i,0,chunk)
  }
 }
}

function local(b,x,z,a,scale=1){
 const cs=Math.cos(a),sn=Math.sin(a)
 return (u,h,v,w,t,d,c,rz=0,ry=0,rx=0,geo=box)=>
  b(x+(cs*u-sn*v)*scale,h*scale,z+(sn*u+cs*v)*scale,w*scale,t*scale,d*scale,c,rz,ry-a,rx,geo)
}
function tank(p,x,z,r,h,c){
 p(x,h*.5,z,r,h,r,c,0,0,0,cylinder)
 for(const y of [.35,h*.72,h])p(x,y,z,r+.23,.32,r+.23,y===h?iron:dark,0,0,0,cylinder)
 p(x,h+.22,z,r*.88,.42,r*.88,ivory,0,0,0,cone)
 p(x,h+.6,z,r*.29,.54,r*.29,dark,0,0,0,cylinder)
}
function crate(p,x,y,z,w,h,d,c){
 p(x,y,z,w,h,d,c)
 p(x,y+h*.49,z,w+.07,.11,d+.1,iron)
 for(let i=1;i<6;i++)p(x+w*(i/6-.5),y,z,.12,h,d+.11,0x533e38)
 for(const s of [-1,1])p(x+w*s*.5,y,z,.16,h+.18,d+.18,dark)
}
function derrick(p,h,accent){
 for(const s of [-1,1])for(const d of [-1,1]){
  p(s*1.52,h/2,d*1.52,.47,h*1.03,.47,accent,s*.16,0,-d*.16)
 }
 for(let j=0;j<=4;j++){
  const w=5.8-j*.99
  p(0,h*j/4,0,w,.37,w,j===3?gold:dark)
  if(j<4)for(const d of [-1,1])p(0,h*(j+.5)/4,d*(w/2-.54),.24,Math.hypot(w*.82,h*.25),.26,iron,(j%2?1:-1)*Math.atan2(w*.82,h*.25))
 }
 p(0,h+.66,0,.49,1.3,.49,ivory)
}
function ship(p,w,d,sea,c){
 const deck=sea?.25:2.2
 p(0,deck-1.23,0,2*w,2.55,1.55*d,dark)
 p(0,deck-.43,0,w*1.98,1.15,d*1.7,rust)
 p(0,deck+.11,0,w*1.88,.18,d*1.55,iron)
 for(const side of [-1,1]){
  p(side*w*.96,deck-.44,0,d*.64,1.12,d*1.21,c,0,.77)
  for(let i=0;i<8;i++)p((i-3.5)*w*.22,deck+.45,side*d*.8,.18,1,.19,gold)
  p(0,deck+.76,side*d*.8,w*1.86,.13,.13,ivory)
 }
 const x=-w*.62
 p(x,deck+1.6,0,w*.37,3.2,d*1.4,ivory)
 p(x,deck+3.46,0,w*.35,.88,d*1.36,glass)
 p(x,deck+4,0,w*.42,.23,d*1.55,c)
 p(x,deck+5.25,0,.21,2.6,.21,iron)
 p(x,deck+6.6,0,2,.19,.3,ivory)
 for(let i=0;i<3;i++){
  const u=w*(i*.38-.16)
  p(u,deck+.31,0,w*.335,.54,d*1.37,dark)
  if(i===2&&!sea){
   for(let j=0;j<4;j++)p(u,deck+.46,(j-1.5)*d*.32,w*.3,1+Math.sin(j)*.41,d*.3,0x90412d,.36,j,0,chunk)
  }else crate(p,u,deck+1.19,0,w*.31,1.46,d*1.17,i===0?c:i===1?rust:teal)
 }
}
export function gantry(b,x,z,angle,size){
 const p=local(b,x,z,angle,size)
 for(const s of [-1,1]){
  for(const d of [-1,1]){
   p(s*3,4,d*2,.68,8.7,.74,gold,s*.17)
   p(s*3.75,.41,d*2,2.35,.86,1.42,dark)
  }
  p(0,8.15,s*2,12,.84,.68,iron)
 }
 p(0,8.8,0,6,.86,5.7,gold)
 p(-1,10.15,0,3.8,2.43,3.6,rust)
 p(.46,10.79,1.76,2,1.13,.77,glass)
 p(-1,11.6,0,4,.37,4,ivory)
 p(-1,14,0,.64,5.15,.85,gold)
 p(4,13.43,0,18,.76,1.48,gold,.31)
 p(4.5,16.56,0,11.35,.1,.12,dark,.034)
 p(-3,13.47,0,7.63,.13,.17,dark,.99)
 p(-4.3,11.16,0,2.47,2.14,2.6,iron)
 p(12.32,12.42,0,.1,7,.1,dark)
 p(12.32,9,0,1.4,.7,.86,gold)
}
export function vessel(b,x,z,angle,size,variant){
 ship(local(b,x,z,angle,size),12,3.5,true,colors[variant%colors.length])
}
export function yard(b,lot,lights){
 const {x,y:z,w,h,kind,variant:v}=lot
 const a=(v%2?Math.PI:0)+(v%5-2)*.041,col=colors[v%colors.length],r=Math.min(w,h)
 const p=local(b,x,z,a),q=local(b,x,z,a,r/5)
 if(kind==='hull'){ship(p,w*.89,h,0,col);return}
 if(['rock','mesa','slag','salt'].includes(kind)){
  const palette=kind==='salt'?[0xcb9b79,0xffddb5,0xffeed2]:kind==='slag'?[0x342f3b,0x503b3c,0x65504a]:[0x8c3d2c,0xbe5c34,0xe68c47]
  const height=r*(kind==='mesa'?1.32:kind==='rock'?.73:.51)
  for(let i=0;i<7;i++){
   const k=i===0?.85:.43+Math.sin(i)*.16
   const u=i?Math.sin(i*3+v)*w*.64:0,l=i?Math.cos(i+v)*h*.64:0
   p(u,height*k*.27,l,w*1.74*k,height*k,h*1.68*k,palette[i%2],.11,v+i*.66,.23,chunk)
   if(kind==='mesa'||kind==='salt'){
    p(u,height*k*.65,l,w*k*1.46,height*k*.3,h*k*1.32,palette[2],.05,v,0,cylinder)
    p(u,height*k*.89,l,w*k*1.22,height*k*.27,h*k*1.2,palette[1],.06,v,0,cylinder)
   }
  }
  if(kind==='rock')for(let j=0;j<4;j++)q(Math.cos(j+v)*3,.45,Math.sin(j+v)*3,.18,1.56,.23,0x899346,j*.94,v)
  if(kind==='slag')for(let j=0;j<4;j++)q(Math.sin(j*3)*2.6,1.67,Math.cos(j*2)*2.8,1,.88,1,j%2?0xdf4b18:0xff9f0e,.2,v,0,chunk)
  return
 }
 p(0,.04,0,2*w,.22,2*h,0x53443e)
 if(kind==='tenement'){
  // Patched brick terraces with exposed party walls and rooftop cisterns.
  const row=w>6.5?3:2,span=w*1.86/row
  for(let j=0;j<row;j++){
   const k=v+17*j,u=(j-(row-1)/2)*span
   const floors=2+k%3,height=2.1*floors,d=h*(1.55-(k%4)*.085)
   const brick=[0xbf6d49,0x855045,0xd49767,0x94786a,0xac5b3e][k%5]
   const roof=[0x724034,0x546162,0x834333,0x45535d][k%4]
   p(u,height/2,0,span-.1,height,d,brick)
   for(let f=0;f<floors;f++)for(const side of [-1,1]){
    p(u,1.3+2.1*f,side*d*.5,span*.7,.86,.14,(f+k)%5?glass:0xf9b451)
    p(u,1.3+2.1*f,side*d*.5,.33,.92,.19,brick)
   }
   for(const side of [-1,1]){
    p(u+side*span*.26,height+.28,0,span*.57,.34,d+.45,roof,-side*.27)
    p(u+side*span*.48,height+.1,0,.19,.18,d+.61,dark)
   }
   p(u,height+.7,0,.21,.23,d+.5,iron)
   p(u+span*.23,height+.77,-d*.22,.67,1.84,.77,brick)
   p(u+span*.23,height+1.73,-d*.22,.86,.2,.91,dark)
   p(u,2,d*.5+.32,span*.86,.16,1.31,[gold,teal,ivory][k%3],0,0,.22)
  }
  if(v%3===0)tank(p,-w*.58,h*.77,1.77,3.8,iron)
 }else if(kind==='sheds'){
  // Sawtooth factory roofs, northlights and corrugated roller shutters.
  const count=w>7?3:2,span=w*1.88/count
  p(0,1.86,0,1.86*w,3.72,h*1.7,0x8c4c34)
  for(let j=0;j<count;j++){
   const u=span*(j-(count-1)/2)
   p(u,4,0,span,.8,h*1.76,glass)
   p(u,4.52,0,span*1.055,.33,h*1.87,v%3?iron:teal,.23)
   p(u,1.64,.86*h,span*.74,3.14,.28,dark)
   for(let k=1;k<5;k++)p(u,3-k*.53,.86*h+.17,span*.71,.39,.13,iron)
   p(u,3.41,.86*h+.23,span*.82,.23,.7,gold)
   for(const side of [-1,1])p(u+span*.36*side,4.55+span*.085*side,0,.15,.17,h*1.87,ivory)
  }
  if(v%2)p(-w*.71,3.57,-h*.54,.76,7.14,.72,rust,0,0,0,cylinder)
 }else if(kind==='scrap'){
  for(let j=0;j<11;j++){
   const u=(j%3-1)*2.65,l=(Math.floor(j/3)%3-1)*2.5
   q(u,j>8?1.86:.89,l,3.1,1.45,1.9,[dark,rust,col,iron][j%4],Math.sin(j)*.31,j*.36,0,j%3?box:chunk)
   if(j%3)q(u+.47,j>8?2.88:1.75,l,1.56,.74,1.76,glass,0,j*.36)
  }
 }else if(kind==='cargo'){
  const cols=w>6?2:1,rows=h>5?3:2
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
   const levels=1+(v+i*11+j*7)%3
   const x=(j-(cols-1)/2)*w*1.77/cols,z=(i-(rows-1)/2)*h*1.78/rows
   for(let k=0;k<levels;k++){
    crate(p,x,1.23+k*2.35,z,w*1.66/cols,2.17,h*1.58/rows,colors[(v+i+j*5+2*k)%7])
    for(const d of [-1,1])p(x+w*.6/cols,2.37+k*2.35,z+d*h*.43/rows,w*.25/cols,.12,.17,ivory)
   }
  }
  // Keep the decorative boom over its own cargo lot, clear of playable sites.
  if(w>7&&v%2)gantry(b,x-Math.cos(a)*w*.58,z-Math.sin(a)*w*.58,a,.76)
 }else if(kind==='rig'){
  derrick(q,13,gold);tank(q,-3,3,3,3.5,iron)
  q(0,1,-3.6,8,.95,1,rust)
 }else if(kind==='dish'){
  derrick(q,9,iron)
  q(0,10,0,8,4,8,ivory,2.5,v,0,dish)
  q(0,11,0,.29,5,.3,dark,.64,v)
 }else if(kind==='kiln'||kind==='tanks'){
  for(const d of [-1,1])for(const j of [-1,1])tank(q,d*2.32,j*2.25,4,3.6+(v+j+d)%3,kind==='kiln'?rust:ivory)
  if(kind==='kiln'){
   for(let i=0;i<6;i++)q(0,1.2+i*2.36,0,2.42-i*.16,2.4,2.42,i>2&&i%2?ivory:rust,0,0,0,cylinder)
   q(0,14.4,0,2,.6,2,dark,0,0,0,cylinder)
   lights.push([x,14.8*r/5,z,1.6])
  }else{
   q(0,2.4,0,10,.74,.74,teal)
   for(const d of [-1,1]){
    q(0,3.8,d*2.25,4.9,.45,.54,rust)
    q(d*4.49,2.8,0,.37,5.6,.33,iron)
    q(d*4.49,5.67,0,.66,.42,.53,gold)
   }
  }
 }else{
  const roof=kind==='depot'?teal:col
  for(const d of [-1,1]){
   const y=d===1?3.5:2.7
   p(0,y*.5,h*d*.43,w*1.8,y,h*.8,d===1?rust:ivory)
   p(0,y,h*d*.43,w*1.92,.38,h*.88,roof,.055*d)
   p(0,y*.5,h*d*.84,w*.63,y*.91,.15,glass)
   for(const s of [-1,1])p(w*.62*s,y*.57,h*d*.84,w*.3,.67,.15,gold)
  }
  for(let i=0;i<3;i++)p((i-1)*w*.48,3.87,h*.52,w*.36,.2,.79,glass,.054)
  p(-w*.79,4,-h*.35,.14,4,.14,dark)
  p(-w*.79,5.92,-h*.35,1.66,.08,.23,ivory)
  if(kind==='shacks')tank(p,w*.44,-h*.4,2.4,5.1,teal)
 }
 for(const s of [-1,1]){
  p(s*(w-.2),.46,h-.15,.42,1.08,.44,gold)
  p(s*(w-.2),.86,h-.15,.45,.28,.45,dark)
 }
}
// Short suspended conveyors join nearby piles with a furnace. Long spans
// are avoided so the road network stays visible from the tactical camera.
export function utilities(b,yards){
 const used=new Set()
 for(const a of yards){
  const pipe=a.kind==='rig'||a.kind==='tanks'
  if(!pipe&&!['kiln','cargo','depot','shacks'].includes(a.kind))continue
  const allowed=pipe?['rig','tanks']:a.kind==='kiln'?['slag','scrap']:['depot','shacks','cargo']
  let best=pipe?46:37,target
  for(const other of yards){
   if(other===a||used.has(other)||!allowed.includes(other.kind))continue
   const len=Math.hypot(other.x-a.x,other.y-a.y)
   if(len<best){best=len;target=other}
  }
  if(!target||used.has(a))continue
  used.add(a);used.add(target)
  const p=local(b,a.x,a.y,Math.atan2(target.y-a.y,target.x-a.x))
  const height=a.kind==='kiln'?6.1:7
  for(const u of [0,best]){
   p(u,height/2,0,.36,height,.36,dark)
   p(u,height,0,.6,.36,2.4,gold)
  }
  if(pipe){
   for(const d of [-1,1]){
    p(best/2,height+.42,d*.5,best+.52,.57,.6,d===1?rust:iron)
    for(let i=2;i<best;i+=5)p(i,height+.43,d*.5,.34,.64,.68,ivory)
   }
  }else if(a.kind==='kiln'){
   p(best/2,height,0,best,.56,1.8,dark)
   for(const d of [-1,1])p(best/2,height+.39,d*.86,best,.33,.15,gold)
   for(let i=1;i<best;i+=1.75)p(i,height+.24,0,.52,.33,1.51,iron)
  }else for(const d of [-1,1]){
   const y=t=>height+Math.sin(t*Math.PI)*-1.6
   for(let i=0;i<6;i++){
    const u=y(i/6),v=y((i+1)/6)
    p((i+.5)*best/6,(u+v)/2,d*.83,Math.hypot(best/6,v-u)+.06,.085,.085,dark,Math.atan2(v-u,best/6))
   }
  }
 }
}
