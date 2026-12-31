import * as T from '../triggerfriends/three.module.min.js'
import {debrisOffset} from './inertia.js'
import {inventory} from './inventory.js'
import {fitting} from './hardware.js'

const gun='#424e5b',pale='#bfc9ce',silver='#8594a1',oxide='#c95732'
const cold='#4ba6ba',amber='#e05212'

function assembly(kit,name){
  const root=new T.Group(),trim=new T.Group()
  root.name=name;trim.name='Fittings';root.add(trim)
  const plate=(name,role,tint,...pose)=>fitting(kit,trim,name,'plate',role,tint,...pose)
  const base=(tint,...pose)=>fitting(kit,root,'Chassis','plate','frame',tint,...pose)
  const armor=(...args)=>plate('Armor','hull',...args)
  const joint=(...args)=>plate('Recess','frame',...args)
  const light=(...args)=>plate('Strip','glow',...args)
  const piston=(...args)=>fitting(kit,trim,'Ram','strut','frame',...args)
  const lens=(...args)=>fitting(kit,trim,'Beacon','lens','glow',...args)
  return {root,trim,base,armor,joint,light,piston,lens}
}

function createPylon(kit,kind){
  const {root,base,armor,joint,light,piston,lens}=assembly(kit,kind)
  const warm=kind==='Furnace',tower=kind==='Reactor'||warm
  base(gun,0,0,0,.93,.95,.94)
  for(const s of [-1,1]){
    armor(warm?oxide:silver,s*.369,0,0,.21,.97,1)
    piston(gun,s*.236,-.038,.468,.096,.68,.13)
    joint(gun,0,s*.347,0,1,.095,1.04)
    armor(pale,s*.395,.34,.49,.158,.17,.12)
  }
  for(const y of [-.23,-.14])armor(silver,0,y,.5,.37,.025,.11,-.26)
  joint(gun,0,.12,0,1.03,.102,1.03)
  armor(tower?oxide:silver,0,.143,0,1.056,.026,1.056)
  light(tower?amber:cold,0,.41,.526,.58,.033,.052)
  if(tower)lens(amber,0,.482,0,.43,.045,.58)
  return root
}
function createHousing(kit,kind){
  const {root,base,armor,joint,light,piston}=assembly(kit,kind)
  const vehicle=kind==='Railcar',lamp=kind==='Lamp'
  base(gun,0,0,0,1,.97,.97)
  for(const s of [-1,1]){
    armor(vehicle?oxide:silver,s*.469,0,0,.058,1.01,1.014)
    piston(gun,s*.392,0,.354,.032,.88,.22)
    joint(gun,0,s*.428,0,1.01,.118,1.025)
    light(lamp?'#c4e7ef':cold,s*.334,.41,.525,.16,.04,.036)
  }
  if(lamp)light('#95cad2',0,-.424,0,.75,.22,.88)
  if(vehicle)for(const s of [-1,1]){
    armor(pale,0,.46,s*.31,.93,.13,.22)
    light(amber,s*.35,-.32,.498,.14,.08,.04)
  }
  return root
}

export function machinery(kit,world){
  const actors=inventory(world,kit)
  const joint=new T.InstancedBufferAttribute(new Float32Array(1024),1).setUsage(T.DynamicDrawUsage)
  kit.geometry.plate.setAttribute('joint',joint)
  const stock=new Map(),batches=new Set(),lookup=new WeakMap()
  const transform=new T.Matrix4(),local=new T.Matrix4(),result=new T.Matrix4(),color=new T.Color()
  const debrisPose=new T.Object3D()
  const shift=new T.Matrix4()
  let reach=0,distance=0
  function template(id){
    if(stock.has(id))return stock.get(id)
    const group=['Pylon','Furnace','Reactor'].includes(id)?createPylon(kit,id):createHousing(kit,id)
    group.updateMatrixWorld(true)
    const parts=[]
    group.traverse(o=>{if(o.isMesh)parts.push(o)})
    const asset={group,parts}
    stock.set(id,asset)
    return asset
  }
  // One instanced stream per shared shape/material pair across the entire
  // scene. None of the per-lane or per-pylon transforms allocate a mesh.
  function batch(o){
    let types=lookup.get(o.geometry)
    if(!types){types=new Map();lookup.set(o.geometry,types)}
    const mat=o.geometry===kit.geometry.plate&&o.material!==kit.parts.glow?kit.parts.plates:o.material
    let mesh=types.get(mat)
    if(!mesh){
      mesh=new T.InstancedMesh(o.geometry,mat,1024)
      mesh.count=0;mesh.frustumCulled=false;mesh.name=o.name+' instances'
      mesh.setColorAt(0,color)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      types.set(mat,mesh);batches.add(mesh);world.add(mesh)
    }
    return mesh
  }
  function push(mesh,matrix,tint,material){
    const i=mesh.count++
    if(i>=mesh.instanceMatrix.count)throw Error('VECTOR FALL fitting budget')
    if(mesh.material===kit.parts.plates)joint.setX(i,material===kit.parts.frame?1:0)
    mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint)
  }
  function begin(z,x,y,t,compact,mobile){
    actors.begin(compact,mobile)
    distance=z;reach=compact?48:mobile?66:95;kit.clock.value=t/60
    shift.makeTranslation(-x,-y,z)
    for(const mesh of batches.values())mesh.count=0
  }
  function place(id,matrix,z){
    if(actors.place(id,matrix,z-distance))return true
    if(z-distance>reach||z-distance< -12)return false
    // Static shells stay in the section buffer. Their sub-pixel fittings
    // can drop away sooner than a gate or a moving vehicle.
    if(typeof id==='string'&&id!=='Railcar'&&z-distance>reach*.68)return false
    const {parts}=template(id)
    transform.multiplyMatrices(shift,matrix)
    for(const o of parts)push(batch(o),result.multiplyMatrices(transform,o.matrixWorld),o.userData.tint,o.material)
    return id!=='Railcar'
  }
  const localThrow=new T.Vector3()
  function ship(model,loss,lite){
    if(!model.visible)return
    model.updateMatrixWorld(true)
    for(const set of model.userData.fittings){
      if(set.userData.fracture&&(!model.userData.cracked||loss))continue
      const mesh=batch(set)
      for(let i=0;i<set.count;i++){
        set.getMatrixAt(i,local)
        if(loss){
          const a=loss.age
          if(a>=2.4){
            // Reuse plates, braces and vents from the actual pilot's assembly.
            if(!set.userData.loose||set.material===kit.parts.glow||i>=(lite?1:4))continue
            const u=Math.min(1,(a-2.4)/36),s=i%2?1:-1
            const transform=debrisPose
            local.decompose(transform.position,transform.quaternion,transform.scale)
            if(loss.fatal&&loss.travel){
              const off=debrisOffset(localThrow,loss,s*(3.3+i*.93),1.2+i*.71,.061+i*.029,.11)
              transform.position.add(off)
              transform.scale.multiplyScalar(Math.min(1,(59-a)/12))
            }else{
              transform.position.x+=s*u*(2.2+i*.55+set.count*.1)
              transform.position.y+=u*(3.7+i*.89-9*u)
              transform.position.z+=u*(1.9+i*.42)
            }
            transform.rotation.set(u*(3+i),s*7*u,-s*6*u)
            transform.updateMatrix()
            local.copy(transform.matrix)
          }else if(set.material===kit.parts.glow&&loss.u>(set===model.userData.shoes ? .69 : set.userData.loose ? .4 : .79))continue
        }
        if(!loss&&!set.userData.fracture&&i<set.userData.loose&&model.userData.damage?.fitting(local,i))continue
        set.getColorAt(i,color)
        push(mesh,result.multiplyMatrices(set.matrixWorld,local),color,set.material)
      }
    }
  }
  function finish(frustum){
    actors.finish(shift,frustum)
    for(const mesh of batches.values()){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      if(mesh.material===kit.parts.plates){
        joint.clearUpdateRanges();joint.addUpdateRange(0,mesh.count);joint.needsUpdate=true
      }
      for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
        a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true
      }
    }
  }
  return {begin,place,ship,finish,district:actors.district,dispose:actors.dispose}
}

