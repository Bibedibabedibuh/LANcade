import * as T from '../triggerfriends/three.module.min.js'

// Extra attribute on the existing instance stream. Zero is reserved for
// ordinary scenery, every hazard and every piece of player feedback.
export function motionShader(shader,tick){
  shader.uniforms.vfTick=tick
  shader.vertexShader=`
    attribute vec4 vfMotion;
    uniform float vfTick;
    // Axial motion follows the same spline as the CPU track frame.
    vec3 vfAxial(float z,float x,float y,vec3 p){
      float a=z/148.+.45*sin(z/268.),b=z/71.-.52*sin(z/202.);
      float slope=cos(a)*36.*(1./148.+.45*cos(z/268.)/268.)+
        cos(b)*8.3*(1./71.-.52*cos(z/202.)/202.);
      float c=inversesqrt(1.+slope*slope),s=-slope*c;
      float h=sin(z/124.+.38*sin(z/234.))*9.6+cos(z/69.)*3.1;
      return vec3(sin(a)*36.+sin(b)*8.3+c*(x+p.x)+s*p.z,h+y+p.y,-z-s*(x+p.x)+c*p.z);
    }
    vec3 vfPose(vec3 vertex){
      float k=vfMotion.x,j=vfMotion.y,a=vfMotion.z,b=vfMotion.w;
      float phase=vfTick*.026+j;
      vec3 scale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 p=vertex*scale;
      vec2 shift=vec2(0.);
      float angle=0.;
      if(k==1.)shift.y=9.*sin(phase*.37);
      if(k==2.)shift.x=mod(vfTick*.23+j,60.)-30.;
      if(k==3.){
        float turn=vfTick*.044*a+b;
        shift=1.46*vec2(cos(turn),sin(turn));angle=turn+.28;
      }
      if(k==4.){
        shift.x=sin(phase*.46)*a;
        float h=2.21+.89*sin(phase);
        if(b==1.){p.y*=h;shift.y=-h*.5;}
        if(b==2.)shift.y=-h;
      }
      if(k==5.)shift.y=1.1*sin(phase);
      if(k==6.){
        float n=floor(b/32.);
        angle=mod(a+vfTick*.009,n)*3.14159265359/n;
        shift=vec2(cos(angle),sin(angle))*mod(b,32.);
      }
      if(k==7.){shift.y=sin(phase+a);angle=phase*.43+a;}
      if(k>=8.&&k<=10.){
        float dz=0.,x=a,y=b;
        if(k==8.){dz=sign(x)*(mod(vfTick*.24+floor(y/16.)*14.,28.)-14.);y=mod(y,16.);}
        if(k==9.)dz=mod(vfTick*.086,24.)-12.;
        if(k==10.){
          float r=phase*.62+b*1.57079632679;
          dz=sin(r)*3.2;x+=cos(r)*3.2;y=2.+.66*sin(phase+b);
        }
        return vfAxial(j*8.+4.+dz,x,y,p);
      }
      float c=cos(angle),s=sin(angle);
      p.xy=mat2(c,s,-s,c)*p.xy+shift;
      return (instanceMatrix*vec4(p/scale,1.)).xyz;
    }
  `+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    if(vfMotion.x>0.&&vfMotion.x<11.){
      mvPosition=modelViewMatrix*vec4(vfPose(transformed),1.);
      gl_Position=projectionMatrix*mvPosition;
    }
  `).replace('#include <color_vertex>',`
    #include <color_vertex>
    if(vfMotion.x==11.)vMapUv.x+=mod(floor(vfTick/264.+vfMotion.y)+vfMotion.z,4.)*.125;
  `)
}

// Cache pretransformed, upright instances in eight reusable bay slots.
// Dynamic sprites retain the CPU clock for their matching light volumes.
export function kineticBatch(batch){
  const mesh=batch.mesh,geometry=mesh.geometry
  const attr=geometry.attributes.vfMotion
  const sources=[mesh.instanceMatrix,mesh.instanceColor,geometry.attributes.cell,attr]
  const slots=Array.from({length:8},()=>({j:-1,values:sources.map(a=>new Float32Array(24*a.itemSize))}))
  let first=0,previousEnd=0,slot,start,j
  function begin(t){
    mesh.material.userData.tick.value=t
    first=mesh.count
    if(previousEnd>0)attr.array.fill(0,0,previousEnd*4)
  }
  function capture(index,b,width,lite){
    j=index;start=mesh.count;slot=slots[(index>>2)&7]
    if(slot.j===j&&slot.sector===b.sector&&slot.event===b.event&&slot.width===width&&slot.lite===lite){
      if(start+slot.count>attr.count)throw Error('VECTOR FALL motion budget')
      for(let i=0;i<4;i++){
        const a=sources[i]
        a.array.set(slot.values[i].subarray(0,slot.count*a.itemSize),start*a.itemSize)
      }
      mesh.count+=slot.count
      return false
    }
    slot.j=j;slot.sector=b.sector;slot.event=b.event;slot.width=width;slot.lite=lite
    return true
  }
  function add(k,a,b,x,y,w,h,d,c,mat=0,dz=0){
    const i=mesh.count
    batch.put(j*8+4+dz,x,y,w,h,d,c,mat,0,true)
    attr.setXYZW(i,k,j,a,b)
  }
  function commit(){
    slot.count=mesh.count-start
    for(let i=0;i<4;i++){
      const a=sources[i]
      slot.values[i].set(a.array.subarray(start*a.itemSize,mesh.count*a.itemSize))
    }
  }
  function finish(){
    const end=mesh.count
    attr.clearUpdateRanges()
    if(previousEnd||end>first){
      attr.addUpdateRange(0,4*Math.max(end,previousEnd))
      attr.needsUpdate=true
    }
    previousEnd=end>first?end:0
  }
  // Up to five visible district bays can each append 24 more parts.
  const room=n=>mesh.count+n+120<=attr.count
  return {begin,capture,add,commit,finish,room}
}
