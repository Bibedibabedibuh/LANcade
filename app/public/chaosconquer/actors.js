import * as T from '../triggerfriends/three.module.min.js'
import {vehicle} from './vehicles.js'
import {kit,paint} from './models.js'
import {clamp,dist} from './rules.js'

const iron=0x465269,rubber=0x20202a,black=0x141b27,brass=0xe9952b,
 silver=0xaca898,bone=0xf6e2b9,leather=0x693e29,rust=0xa84324,lit=0xffef99
const can=new T.CylinderGeometry(.5,.5,1,8),cap=new T.DodecahedronGeometry(.57)
const sides=[-1,1]
const shape=draw=>{const [b,mesh]=kit();draw(b);return mesh()}

// Each rigid component is shared by the whole squad. Local +X is forward.
function crew(k,c){
 const legs=shape(b=>{
  b(0,-.17,0,.32,.38,.32,leather)
  b(.12,-.32,0,.18,.23,.33,iron,-.16)
 })
 const boots=shape(b=>{
  b(0,-.16,0,.29,.31,.3,iron)
  b(.065,-.33,0,.49,.22,.38,rubber)
  b(.24,-.31,0,.18,.17,.4,silver)
 })
 const torso=shape(b=>{
  b(0,.35,0,.55,.72,.75,iron)
  b(.2,.48,0,.32,.45,.75,c,-.17)
  b(0,.14,0,.68,.18,.79,leather)
  for(const d of sides){
   b(.19,.13,d*.34,.26,.23,.21,brass)
   b(-.02,.58,d*.45,k?.65:.45,k?.44:.32,k?.39:.29,c,.14*d)
   b(-.14,.99,d*.39,.3,.38,.16,rubber)
   b(.33,.86,d*.18,.24,.25,.23,iron,0,0,Math.PI/2,can)
   b(.34,.86,d*.28,.14,.14,.06,silver,0,0,Math.PI/2,can)
   if(k){
    // Paired pressure bottles extend above the armoured shoulders.
    b(-.71,.78,d*.32,.56,1.46,.56,0xe64613,0,0,0,can)
    for(const y of [.23,1.09])b(-.71,y,d*.32,.59,.15,.59,black,0,0,0,can)
    b(-.71,1.42,d*.32,.58,.21,.58,0xffac20,0,0,0,can)
    b(-.71,1.59,d*.32,.3,.2,.3,rust,0,0,0,can)
    b(-.71,1.72,d*.32,.35,.1,.11,silver)
    b(-.48,.45,d*.57,.17,.59,.19,rubber,-.65)
   }else{
    b(-.36,.42,d*.22,.31,.68,.37,0x656044)
    b(-.49,.45,d*.22,.11,.69,.1,leather)
   }
  }
  b(-.4,.42,0,.36,.19,.86,k?iron:brass)
  b(0,.75,0,.75,.19,.82,k?brass:leather)
  b(0,1.02,0,.81,.76,.83,rubber,0,0,0,cap)
  b(.33,1.09,0,.25,.28,.7,black)
  b(.46,1.11,0,.055,.13,.56,k?0xffba39:0x9fe5f4)
  if(k){
   b(.05,1.31,0,.88,.51,.95,c)
   b(.23,1.36,0,.74,.27,1.03,brass,-.21)
   b(.54,1.11,0,.19,.39,.86,black)
   b(.65,1.15,0,.06,.22,.64,0xff7c12)
   for(const d of sides)b(.36,.88,d*.34,.41,.28,.25,iron,-.29)
  }else{
   b(0,1.32,0,1,.42,.99,c,0,0,0,can)
   b(.12,1.23,0,1.04,.12,.95,c)
   b(0,1.55,0,.79,.06,.18,bone)
   b(-.48,1.08,-.29,.054,1.31,.054,black,.11)
   b(-.47,.74,0,.43,.33,.92,0x928866,0,0,Math.PI/2,can)
  }
 })
 const arms=shape(b=>{
  b(.18,-.15,.42,.55,.26,.24,iron,.35)
  b(.48,-.17,-.22,.81,.22,.24,leather,0,-.53)
  for(const d of [.39,.87])b(d,-.08,.24,.26,.29,.29,rubber)
  b(.62,0,.25,1.02,.31,.31,black)
  b(.62,.13,.25,.56,.11,.32,c)
  b(1.31,0,.25,.71,.13,.13,silver)
  b(1.64,0,.25,.29,k?.38:.23,k?.38:.23,k?brass:rubber)
  if(k){
   b(1.22,0,.25,.97,.45,.44,iron)
   for(let j=0;j<3;j++)b(.95+j*.22,0,.25,.11,.49,.48,rust)
   b(1.66,0,.25,.51,.57,.57,brass)
   b(1.94,0,.25,.13,.43,.43,rubber)
   b(2.07,-.09,.25,.22,.24,.25,0xff5700)
   b(2.23,-.04,.25,.18,.13,.14,lit,.4)
   b(.11,-.31,.54,1.22,.14,.15,black,-.17)
  }else{
   b(.56,.26,.25,.62,.18,.22,rubber)
   b(.92,.26,.25,.12,.24,.24,silver)
   b(1.51,0,.25,1.13,.17,.17,black)
   b(1.97,.13,.25,.11,.26,.14,iron)
   b(2.14,0,.25,.27,.25,.25,iron)
   b(.64,-.24,.25,.23,.33,.15,iron,.16)
  }
 })
 return {legs,boots,torso,arms}
}
// Batch all copies of a part per type and paint. Pose with parent matrices
// rather than allocating individual scene graphs for dozens of soldiers.
export function actors(world,limit,lighting){
 const kits=new Map(),poses=new Map(),muzzles=new Map()
 const paintwork=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.88})
 lighting.shade(paintwork,true)
 const tmp=new T.Matrix4(),rotation=new T.Euler()
 const root=new T.Matrix4(),base=new T.Matrix4(),joint=new T.Matrix4(),aim=new T.Matrix4()
 function matrix(parent,out,x,y,z,yaw=0,tilt=0,roll=0){
  tmp.makeRotationFromEuler(rotation.set(roll,yaw,tilt,'YZX')).setPosition(x,y,z)
  return parent?out.multiplyMatrices(parent,tmp):out.copy(tmp)
 }
 function part(m,parent,x,y,z,yaw,tilt,roll){
  matrix(parent,joint,x,y,z,yaw,tilt,roll)
  m.setMatrixAt(m.count++,joint)
 }
 function batch(k,t){
  const key=k*16+t
  if(kits.has(key))return kits.get(key)
  const parts=k<2?crew(k,paint[t]):vehicle(k,paint[t],shape)
  for(const [name,src] of Object.entries(parts)){
   const size=limit
   const count=name==='link'?26:name==='axle'?(k===4?5:2):k>=2?1:name==='legs'||name==='boots'?6:3
   const m=parts[name]=new T.InstancedMesh(src.geometry,paintwork,size*count)
   m.count=0;m.frustumCulled=false;m.castShadow=m.receiveShadow=true
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(m)
  }
  kits.set(key,parts)
  return parts
 }
 function begin(s){
  muzzles.clear()
  for(const parts of kits.values())for(const m of Object.values(parts))m.count=0
  for(const id of poses.keys())if(id>=0&&!s.units.some(u=>u.id===id))poses.delete(id)
 }
 function draw(u,p,h,shot,now,time,quiet,cheer=0,lamps=false){
  const k=u.k,m=batch(k,u.owner)
  const state=poses.get(u.id)??{x:p.x,y:p.y,dir:u.dir,travel:0,time,aim:u.dir+(k===3?Math.PI:0)}
  poses.set(u.id,state)
  const delta=Math.min(.1,(time-state.time)/1000),step=u.lift?0:Math.min(.95,dist(state,p))
  const angle=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*Math.min(1,delta*16)
  state.travel+=step;state.dir=angle(state.dir,u.dir)
  const moving=step>.002&&!quiet
  Object.assign(state,{x:p.x,y:p.y,time})
  const age=shot?Math.max(0,now-shot.at):100
  const fire=quiet?0:Math.max(0,1-age/6)
  const impact=quiet?0:Math.max(0,1-(now-(u.hit??-99))/5)
  state.aim=shot?Math.atan2(shot.y-shot.fromY,shot.x-shot.fromX):angle(state.aim,state.dir+(k===3?Math.PI:0))
  const yaw=state.dir-state.aim
  matrix(null,root,p.x,h,p.y,-state.dir)
  if(k<2){
   let i=0
   for(const [x,z] of [[.91,0],[-.65,1.01],[-.65,-1.01]]){
    const cycle=state.travel*3.2+i++*1.88+u.id
    const bob=moving?Math.abs(Math.cos(cycle))*.1:quiet?0:Math.sin(time*.004+i+u.id)*.025
    matrix(root,base,x,.72+bob,z)
    for(const d of sides){
     const stride=moving?Math.sin(cycle)*d:0,knee=moving?Math.max(0,Math.cos(cycle)*d):0
     const a=stride*.67+knee*.32+.08
     part(m.legs,base,0,0,d*.185,0,a)
     part(m.boots,base,.33*Math.sin(a),-.33*Math.cos(a),d*.185,0,a-.16-knee*.96)
    }
    // Keep the muzzle at shoulder height while firing on the move.
    const carry=moving?(shot?clamp((age-5)/6,0,1):1):0
    matrix(base,aim,-impact*.11,0,0,yaw,-.13*carry+fire*.045+impact*.17)
    part(m.torso,aim,0,0,0)
    if(lamps)lighting.headlight(aim,.59,1.27,0,6.5)
    part(m.arms,aim,-fire*.17,.51,0,0,cheer*1.08+fire*.08+carry*(Math.cos(cycle)*.16-.24))
    if(shot&&i===1)muzzles.set(shot.id,new T.Vector3(2.28,0,.25).applyMatrix4(joint))
   }
  }else{
   const roll=moving?Math.sin(state.travel*3.6)*.036:0
   if(k===4){
    for(let i=-2;i<=2;i++)part(m.axle,root,i*1.075,.61,0,0,quiet?0:-state.travel/.52)
    // Paired track shoes circulate over the road wheels and around both sprockets.
    const r=.57,run=4.36,half=run+Math.PI*r
    for(let i=0;i<26;i++){
     const along=(i*half/13+(quiet?0:state.travel))%(2*half)
     const t=along%half,side=along<half?1:-1
     const a=Math.max(0,t-run)/r
     const x=Math.min(t,run)-run/2+r*Math.sin(a)
     part(m.link,root,x*side,.65+side*r*Math.cos(a),0,0,-a)
    }
   }else for(const x of [-1.16,1.16])part(m.axle,root,x,.68,0,0,quiet?0:-state.travel/.69)
   matrix(root,base,0,1.22+roll,0,0,roll+fire*(k===4?.082:.024),impact*.09)
   part(m.body,base,0,0,0)
   if(lamps)for(const d of sides){
    const front=(k===4?2.35:1.82)+(k===2?.19:.45)
    lighting.headlight(base,front,k===2?.12:.41,d*.87,k===4?16:12)
   }
   matrix(base,aim,k===3?-1:-.16,k===4?.76:k===3?.66:1.18,0,yaw)
   part(m.turret,aim,0,0,0)
   if(k===3)part(m.barrel,aim,0,.79,0,0,.55-fire*.32+cheer*.3)
   else if(k===4)part(m.barrel,aim,1.28-fire*.54,.57,0,0,.105+fire*.14+cheer*.4)
   else part(m.barrel,aim,.48-fire*.16,.55,0,0,fire*.06+cheer*.4)
   if(shot)muzzles.set(shot.id,new T.Vector3(k===4?3.56:k===3?3.09:2.2,0,0).applyMatrix4(joint))
  }
 }
 function end(){
  for(const parts of kits.values())for(const m of Object.values(parts)){
   m.visible=m.count>0
   if(m.visible)m.instanceMatrix.needsUpdate=true
  }
 }
 return {draw,begin,end,muzzles,close(){paintwork.dispose();for(const parts of kits.values())for(const m of Object.values(parts))m.dispose()}}
}
