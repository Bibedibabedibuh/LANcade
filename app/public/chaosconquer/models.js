import * as T from '../triggerfriends/three.module.min.js'
import {harborTerrain} from './harbor.js'
import {fieldFor,colors} from './rules.js'
const metal=0x465269,dark=0x212b39,rust=0xa04732,ice=0xeee7c6,gold=0xffb514,glass=0x163d50
export const paint=colors.map(c=>Number.parseInt(c.slice(1),16))
const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(.5,.5,1,10),chip=new T.IcosahedronGeometry(.6),tip=new T.ConeGeometry(.6,1,4,1,true)
const mat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.88})
// Bake rigid, flat-shaded parts in local space.
export function kit(){
 const pos=[],rgb=[],indices=[],matrix=new T.Matrix4(),v=new T.Vector3(),c=new T.Color()
 function part(x,y,z,w,h,d,color,rz=0,ry=0,rx=0,geo=cube){
  c.set(color)
  matrix.makeRotationFromEuler(new T.Euler(rx,ry,rz)).scale(v.set(w,h,d)).setPosition(x,y,z)
  const p=geo.attributes.position,idx=geo.index
  const base=pos.length/3
  for(let i=0;i<(idx?.count??p.count);i++)indices.push(base+(idx?idx.getX(i):i))
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(matrix)
   pos.push(v.x,v.y,v.z);rgb.push(c.r,c.g,c.b)
  }
 }
 function mesh(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const m=new T.Mesh(geo,mat)
  m.receiveShadow=m.castShadow=true
  return m
 }
 return [part,mesh]
}
const signs=[-1,1]
export function terrain(lights=[],field=fieldFor()){
 return harborTerrain(field,lights,drum,chip)
}
// Raised salvage-yard signs are actual plate geometry, visible even from above.
export function wrench(b,x,y,z,s,color=ice){
 const plate=(u,v,w,d,a=0)=>b(x+u*s,y,z+v*s,w*s,.075*s,d*s,color,0,a)
 plate(-.07,0,1.66,.25)
 for(const side of signs){
  plate(.77,side*.18,.62,.22,-side*.71)
  plate(1.11,side*.34,.43,.21)
  plate(-1,side*.24,.44,.17)
  for(const end of signs)plate(-1+end*.235,side*.13,.28,.18,side*end*.93)
 }
}

const blackout=0x131b26,steel=0x949990,canvas=0x737453
const dish=new T.LatheGeometry([[0,-.08],[.57,.04],[1.44,.52],[1.56,.68],[1.54,.8],[.56,.2],[0,.12]].map(([r,y])=>new T.Vector2(r,y)),12)

function command(b,c,joint){
 // Armoured command deck with a continuous strip of smoked observation glass.
 b(0,2,0,7.1,3.8,4.76,0x64524a)
 b(0,3.81,0,7.52,.62,5.15,metal)
 b(0,4.18,-.21,6.6,.47,4.25,c)
 b(0,4.84,-.25,6.21,1.08,4.04,glass)
 b(0,5.41,-.25,6.85,.29,4.5,dark)
 b(0,5.66,-.25,6.62,.26,4.24,c)
 b(0,5.83,-.25,5.6,.14,3.18,metal)
 for(const d of signs){
  for(const end of signs){
   b(d*3.23,1.98,end*1.95,1.42,3.81,1.48,metal,-d*.13)
   b(d*3.26,3.32,end*1.96,1.47,.53,1.54,c)
   b(d*3.23,3.87,end*1.95,1.5,.25,1.56,dark)
   for(let j=0;j<3;j++)b(d*3.25,.84+j*.57,end*2.7,1.12,.27,.11,dark)
  }
  for(let i=-3;i<=3;i++)b(i*.99,4.83,-.25+d*2.02,.105,1.03,.12,blackout)
  for(let i=-1;i<=1;i++)b(3.1*d,4.83,-.25+i*1.61,.12,1,.11,blackout)
  b(3.58*d,2,0,.4,3.65,1.97,rust)
  b(2.32*d,2.38,2.48,1.21,.49,.15,glass)
  for(let j=0;j<4;j++)b(2.39*d,5.92,-.9+j*.44,.65,.16,.28,dark)
 }
 // Dish, feed horn and an asymmetric lattice radio mast.
 b(.53,6.26,0,1.7,.74,1.7,dark,0,0,0,drum)
 b(.53,6.68,0,1,.44,1,c,0,0,0,drum)
 joint('radar',.53,6.93,0,p=>{
  p(0,0,0,1.13,1.13,1.13,ice,-.52,0,.33,dish)
  p(.45,.74,.29,.12,1.82,.12,metal,-.52,0,.33)
  p(.95,1.59,.57,.45,.39,.45,gold,-.52,0,.33)
 })
 for(const d of signs)b(-2.39+d*.26,7.51,-1.69,.13,3.63,.13,dark,d*.115)
 for(let j=0;j<5;j++)b(-2.39,6.29+j*.64,-1.69,1.07-j*.13,.13,.11,steel,j%2?.71:-.71)
 b(-2.39,9.23,-1.69,.14,1.68,.14,steel)
 b(-2.39,10.06,-1.69,.34,.41,.34,0xff532a)
 for(const y of [8.36,9.03])b(-2.39,y,-1.69,1.71,.14,.15,ice)
 for(let j=0;j<3;j++){
  const x=(j-1)*1.42
  b(x,2.14,-2.39,1.29,3.34,.37,metal)
  for(let i=0;i<4;i++)b(x,1.16+i*.47,-2.6,.94,.18,.12,dark)
  b(x,3.19,-2.6,1.16,.22,.11,j===0?rust:gold)
 }
 for(const d of signs){
  b(d*2.08,5.84,1.33,.81,.11,.41,rust,0,d*.12)
  for(const z of [-1.76,1.26])b(d*2.91,5.86,z,.19,.16,.19,ice)
 }
}

function barracks(b,c,joint){
 // Corrugated half-cylinder bunkhouse. Rank stripes follow the curved roof.
 b(0,1.01,0,6.94,1.88,4.72,canvas)
 b(0,1.89,0,4.71,6.94,4.71,canvas,Math.PI/2,0,0,drum)
 for(let i=-3;i<=3;i++)b(i*1.1,1.89,0,4.86,.13,4.86,dark,Math.PI/2,0,0,drum)
 for(const d of signs){
  b(d*2.56,1.89,0,4.94,.83,4.94,c,Math.PI/2,0,0,drum)
  for(const end of signs){
   b(d*2.79,1.48,end*2.38,1.15,.62,.18,dark)
   for(const j of signs)b(d*2.79+j*.26,1.48,end*2.49,.4,.32,.1,0xfccc77)
  }
  for(let i=0;i<2;i++)for(let j=0;j<3-i;j++)
   b(d*(2.33+j*.81+i*.34),.6+i*.39,2.93,.84,.42,.71,i?0xb69864:0x9d7a4c,0,d*.08)
 }
 for(const i of [-1,0,1])b(i*1.75,1.64,-2.36,1.25,.38,.16,glass)
 // Two large ivory chevrons on a dark reinforced patch.
 b(0,4.18,0,3.49,.19,2.63,dark)
 for(const end of signs)for(const d of signs){
  b(d*.73,4.33,end*.49,1.77,.105,.36,ice,0,-d*.45)
  b(d*1.59,4.31,end*1.17,.12,.08,.12,steel)
 }
 // Guard tower and signal pennant.
 for(const d of signs)for(const e of signs)b(-3.17+d*.72,2.42,-1.66+e*.72,.19,4.85,.19,rust)
 b(-3.17,4.61,-1.66,2.26,.32,2.21,dark)
 b(-3.17,5.04,-1.66,2.03,.63,2,c)
 b(-3.17,5.68,-1.66,1.84,.77,1.78,glass)
 for(const d of signs)for(const e of signs)b(-3.17+d*.92,5.68,-1.66+e*.9,.14,.96,.14,metal)
 b(-3.17,6.16,-1.66,2.29,.21,2.34,metal,.09)
 b(-3.17,6.31,-1.66,1.96,.14,2,c,.09)
 b(-3.73,6.96,-2.17,.09,1.88,.09,dark)
 b(-3.14,7.59,-2.17,1.19,.67,.085,c)
 joint('searchlight',-3.16,5.19,-.52,p=>{
  p(0,0,0,.83,.75,.66,dark)
  p(0,0,.35,.64,.58,.14,0xffe6a1)
  p(0,.39,.2,.9,.13,.69,gold)
 })
 // A rack on the roof raises the equipment being issued to the squad.
 b(2.48,4.2,0,1.34,.32,2.52,dark)
 joint('rifles',2.48,4.37,0,p=>{
  for(let i=-1;i<=1;i++){
   p(0,.32,i*.72,.51,.75,.34,rust,-.15)
   p(.11,.88,i*.72,.42,.65,.36,metal)
   p(.16,1.52,i*.72,.16,.99,.16,blackout)
   p(.16,1.93,i*.72,.25,.3,.25,steel)
  }
  p(0,.48,0,.93,.21,2.48,gold)
 })
 joint('bottles',2.48,4.37,0,p=>{
  for(const d of signs){
   p(0,.83,d*.57,.92,1.7,.92,0xe64613,0,0,0,drum)
   for(const h of [.31,1.17])p(0,h,d*.57,.96,.16,.96,blackout,0,0,0,drum)
   p(0,1.61,d*.57,.94,.29,.94,gold,0,0,0,drum)
   p(0,1.86,d*.57,.37,.31,.37,steel,0,0,0,drum)
  }
 })
 for(const d of signs){
  b(-3.17+d*.67,2.41,-.94,.13,4.04,.14,metal)
  b(-3.17,2.47,-.94,.12,3.63,.13,steel,d*.37)
 }
}

function workshop(b,c,joint){
 b(0,1.77,0,6.94,3.35,4.78,0x985434)
 b(0,3.39,0,7.44,.36,5.08,dark)
 b(0,3.68,0,7.29,.36,4.98,c)
 b(0,3.91,0,6.64,.18,4.25,metal)
 for(let i=0;i<9;i++)b(i*.75-3,4.03,0,.1,.13,4.23,steel)
 for(const d of signs){
  b(3.12*d,1.83,0,.75,3.24,5.19,metal)
  b(3.12*d,2.77,0,.8,.42,5.24,c)
  // Large spare tyres and exposed hubs on the side racks.
  for(const z of [-1.12,1.12]){
   b(3.65*d,1.62,z,2.06,.65,2.06,blackout,Math.PI/2,0,0,drum)
   b(4*d,1.62,z,1.07,.15,1.07,steel,Math.PI/2,0,0,drum)
   b(4.09*d,1.62,z,.61,.15,.61,dark,Math.PI/2,0,0,drum)
  }
  b(d*2.52,1.88,2.83,.41,3.68,.64,gold)
  for(let j=0;j<4;j++)b(d*2.52,.68+j*.8,3.16,.47,.29,.12,dark,.31)
  b(d*1.04,.22,3.18,.71,.26,2.39,dark,0,0,.12)
  for(let j=0;j<4;j++)b(d*1.04,.45-j*.059,2.63+j*.49,.67,.06,.17,steel,0,0,.12)
 }
 // Wrench on a sloped black enamel panel facing the vehicle lift.
 b(0,4.52,.16,5.46,.27,2.86,blackout,0,0,.31)
 for(const d of signs)b(d*2.51,4.62,.16,.21,.17,2.79,gold,0,0,.31)
 wrench((x,y,z,w,h,d,color,rz,ry)=>b(x,4.71-z*.306,.18+z*.952,w,h,d,color,rz,ry,.31),0,0,0,1.63)
 b(0,3.37,2.86,5.47,.5,.75,gold)
 for(let j=-4;j<=4;j++)b(j*.55,3.38,3.26,.27,.54,.11,dark,-.41)
 b(0,1.67,2.53,4.49,2.94,.39,blackout)
 // Travelling tool carriage behind the sign, over the assembly rails.
 for(const d of signs)b(d*3.1,4.64,-1.92,.34,1.48,.61,metal)
 b(0,5.38,-1.92,6.62,.31,.46,gold)
 b(0,5.65,-1.92,6.54,.23,.29,dark)
 joint('welder',0,5.54,-1.92,p=>{
  p(0,0,0,1.16,.85,.85,metal)
  for(const d of signs)p(d*.37,0,0,.16,.91,.89,gold)
  p(0,.48,.65,.41,.38,1.54,rust)
  p(0,.23,1.31,.37,.85,.36,steel)
  p(0,-.29,1.31,.26,.33,.28,dark)
 })
 // Test the roof fitting of the current vehicle on a side-mounted jig.
 b(3.54,3.8,.46,1.51,.49,2.1,dark)
 b(3.54,4.14,.46,1.31,.28,1.31,steel,0,0,0,drum)
 joint('gun',3.54,4.26,.46,p=>{
  p(0,.29,0,.62,.68,.67,metal)
  p(.08,.75,0,1.37,.52,.62,blackout)
  p(1.48,.78,0,1.59,.23,.23,metal)
  p(2.22,.78,0,.41,.38,.38,blackout)
  p(-.15,.66,.54,.93,.8,.55,canvas)
  for(let j=0;j<4;j++)p(-.48+j*.21,1.09,.46,.12,.1,.59,gold)
  for(const d of signs)p(.51,.84,d*.69,.21,1.13,.77,c,0,d*.42)
 })
 joint('tool',3.54,4.26,.46,p=>{
  p(0,.17,0,.81,.56,.77,metal)
  p(1.04,.55,0,2.41,.46,.58,gold,.42)
  for(let j=0;j<3;j++)p(1.21+j*.29,.63+j*.13,0,.16,.51,.63,blackout,.17)
  p(2.19,1.06,0,.49,.59,.65,dark)
  for(const d of signs)p(2.54,.99,d*.28,.83,.21,.17,ice,-.46,d*.41)
 })
 for(const d of signs)b(1.11*d,1.02,2.78,.42,1.22,.12,0xef791f)
 for(let i=-3;i<=3;i++)b(i*.85,1.91,-2.46,.68,2.83,.26,i%2?rust:metal)
}

function armorPlant(b,c,joint){
 // An unfinished tracked chassis on the roof assembly jig, between the stacks.
 b(0,4.12,.14,5.08,.67,3.97,dark)
 for(const d of signs){
  b(.12,4.52,.14+d*1.42,4.7,.76,.98,blackout)
  for(let i=-4;i<=4;i++)b(.12+i*.54,4.93,.14+d*1.42,.37,.11,1.01,metal)
  for(let i=-3;i<=3;i++)b(.12+i*.59,4.54,.14+d*1.94,.49,.14,.49,steel,0,0,Math.PI/2,drum)
  b(0,5.04,.14+d*.98,4.11,.22,.35,c)
 }
 b(-.61,4.68,.14,2.13,.53,2.13,metal,0,0,0,drum)
 joint('turret',-.61,5.29,.14,p=>{
  p(0,0,0,2.56,1.01,2.14,c,0,0,0,drum)
  p(0,.59,0,1.36,.21,1.36,metal,0,0,0,drum)
  p(1.15,.1,0,1.32,.83,1.04,metal)
  p(3.05,.44,0,3.39,.54,.54,metal,.19)
  p(3.74,.57,0,.42,.6,.6,ice,.19)
  p(4.82,.79,0,.92,.78,.78,steel,.19)
  p(5.29,.87,0,.09,.48,.48,blackout,.19)
  for(const d of signs)p(4.86,.79,d*.41,.24,.46,.05,dark,.19)
 })
 for(const d of signs){
  const x=d*3.24
  b(x,4.9,-1.45,1.25,5,1.25,rust,0,0,0,drum)
  for(const j of [5.3,6.65])b(x,j,-1.45,1.28,.6,1.28,ice,0,0,0,drum)
  for(const j of [4.1,4.45,7.34])b(x,j,-1.45,1.42,.16,1.42,metal,0,0,0,drum)
  b(x,7.51,-1.45,1.14,.18,1.14,blackout,0,0,0,drum)
  for(let j=0;j<3;j++){
   b(x,3.66,j*.66,1.56,.37,.57,dark)
   b(x,3.89,j*.66,1.27,.12,.24,steel)
  }
 }
}

export function factory(kind,t){
 const [b,mesh]=kit(),col=paint[t]
 // Template clones share geometry and material but have independent joints.
 const parts=[]
 function joint(name,x,y,z,draw){
  const [piece,bake]=kit()
  draw(piece)
  const part=bake()
  part.visible=!['rifles','bottles','tool','gun','furnace'].includes(name)
  part.name=name
  part.position.set(x,y,z)
  parts.push(part)
 }
 function finish(){
  const base=mesh()
  base.add(...parts)
  return base
 }
 if(kind==='crane'){
  b(0,.16,0,6,.45,4,metal)
  b(0,2,0,2,4,2,gold,0,0,0,drum)
  b(0,4,0,3.5,1.4,2.4,dark)
  b(.5,5,0,2,1.6,2,gold)
  b(.6,5.2,0,2.12,.84,2.1,glass)
  for(const d of signs)b(2.4,7.7,d*.56,9,.54,.42,gold,.52)
  for(let i=0;i<8;i++){
   const x=-1.05+i*.97
   b(x,7.7+(x-2.4)*.572,0,.19,.23,1.53,metal,0,0,i%2?.28:-.28)
  }
  for(const d of signs){
   b(-1.32,6.42,d*.63,.18,4.76,.18,metal,-.21)
   b(2.42,9.28,d*.51,7.54,.085,.085,dark,.124)
   b(-1.45,3.33,d*.51,.17,2.77,.16,metal,.61)
   b(d*2.35,.49,0,.46,.54,3.92,gold)
   for(let j=-1;j<2;j++)b(d*2.35,.78,j*1.28,.49,.09,.46,dark,0,.32)
  }
  b(.5,5.91,0,2.36,.22,2.31,metal)
  b(.5,5.22,1.07,.15,1.02,.16,gold)
  b(-2,6,0,2.3,2,2.3,col)
  // Trussed boom with paired hoist cables, striped spreader and open hook.
  for(const d of signs){
   b(2.4,8.48,d*.56,9,.17,.19,gold,.52)
   for(let j=0;j<9;j++){
    const x=-1.05+j*.86
    b(x,8.09+(x-2.4)*.572,d*.56,.13,1.12,.15,gold,j%2?.87:-.54)
   }
   b(6.1,10.15,d*.48,.78,.28,.78,metal,0,0,Math.PI/2,drum)
  }
  joint('cables',6.1,10.15,0,p=>{
   for(const d of signs)p(0,-2.51,d*.48,.11,5.02,.11,dark)
  })
  joint('hook',6.1,5.13,0,p=>{
   for(const d of signs)p(0,-.27,d*1.03,.82,.39,.39,col)
   p(0,0,0,.64,.65,2.52,gold)
   for(let j=-2;j<=2;j++)p(0,.01,j*.5,.68,.67,.22,blackout,0,0,.34)
   p(0,-.78,0,.28,.99,.31,dark)
   p(.33,-1.15,0,.88,.29,.31,metal)
   p(.74,-.9,0,.28,.73,.31,metal,-.41)
  })
  for(const d of signs)b(-2,6,d*1.18,1.97,.34,.1,blackout)
  return finish()
 }
 const mill=kind==='mill',w=mill?9:7
 b(0,.15,0,w+1,.5,5.7,metal)
 if(kind==='hq')command(b,col,joint)
 if(kind==='press')barracks(b,col,joint)
 if(kind==='garage')workshop(b,col,joint)
 if(mill){
  b(0,1.65,0,w,3.3,4.7,0x856353)
  for(let x=-w/2;x<=w/2;x+=w/4)b(x,1.65,0,.34,3.3,4.98,metal)
  b(0,3.3,0,w+.45,.45,5.1,dark)
  b(0,2.7,0,w+.1,.44,5.13,col)
  armorPlant(b,col,joint)
  for(const d of signs){
   b(d*4.75,1,1.5,1.3,2,1.3,metal,0,0,0,drum)
   b(d*4.75,2.6,.5,.5,2,.5,rust)
   b(d*4.1,3.6,.5,1.8,.56,.58,rust)
   for(let j=0;j<3;j++){
    const x=d*(5.2+j)
    b(x,.51,2.5,.97,1,1.1,j%2?0x9b582d:0xbd834f)
    for(const n of signs)b(x+n*.31,.53,2.5,.095,1.08,1.14,metal)
    b(x,1.06,2.5,.42,.04,.26,ice)
   }
   for(let i=0;i<4;i++)b(d*4.75,.65+i*.43,1.5,1.37,.11,1.37,dark,0,0,0,drum)
   b(d*2.97,1.75,2.46,1.46,1.48,.29,dark)
   for(const n of signs)for(const j of [0,1])b(d*2.97+n*.33,1.46+j*.61,2.63,.5,.46,.11,j?0xffba39:0xe35319)
   // Exposed induction coils along the outer walls.
   b(d*4.79,1.95,-.94,.76,3.25,.78,metal,0,0,0,drum)
   for(let j=0;j<4;j++)b(d*4.79,1.14+j*.56,-.94,.86,.27,.87,rust,0,0,0,drum)
   b(d*4.18,3.72,-.94,1.8,.51,.51,metal)
  }
 }
 for(const d of signs){
  const x=d*w*.48
  b(x,1.64,-1.86,.73,3.22,.92,metal)
  for(const j of [.55,1.1,1.65,2.2,2.75])b(x+d*.34,j,-1.84,.14,.12,.87,gold)
  b(d*1.85,3,2.85,.86,.32,.5,dark)
  b(d*1.85,3,3.15,.59,.19,.16,0xffdf7e)
 }
 const garage=kind==='garage',half=garage?2.16:1.39
 for(const d of signs)joint(d<0?'left':'right',d*half/2,1.63,2.94,p=>{
  p(0,0,0,half,2.43,.13,metal)
  for(let i=-2;i<=2;i++)p(0,i*.41,0,half*.91,.13,.072,dark)
  p(-d*(half*.5-.09),0,.085,.16,2.45,.09,blackout)
  p(0,-1.07,.08,half,.22,.11,gold)
  p(0,.62,.084,half*.74,.19,.09,col)
 })
 if(garage)return finish()
 b(0,1.46,2.5,3.2,2.86,.6,dark)
 b(0,1.43,2.83,2.66,2.32,.04,blackout)
 if(mill)joint('furnace',0,0,0,p=>{
  p(0,1.42,2.86,2.51,2.08,.04,0xff5000)
  for(let i=0;i<5;i++)p(i*.44-.9,.7,3.17,.54,1.2+Math.sin(i*2)*.73,.54,i%2?0xff7c00:0xffe54c,.15,0,0,tip)
  for(let i=0;i<5;i++)p(0,.55+i*.33,2.89,2.56,.12,.1,0xffcb28)
 })
 for(const d of signs){
  b(d*2.05,1.7,2.64,.27,3.35,.27,gold)
  for(let i=0;i<3;i++)b(d*2.05,.5+i,2.84,.3,.36,.15,dark)
 }
 return finish()
}
