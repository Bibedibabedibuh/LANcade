import {doubleBuffer} from './buffers.js'
import * as T from '../triggerfriends/three.module.min.js'
import {blastAtlas,spriteLimits} from './sprites.js'
import {charges} from './cells.js'
export {charges}
import {paint,Panels} from './art.js'
import {bank,cx,cy,yaw} from './route.js'
import {clamp} from './rules.js'

// The road, parapets and static fixtures use unlit atlas materials. Project
// the same local light volumes onto those receivers in rebased world space.
// Dynamic warning decals deliberately have zero receive weight.
function illuminate(material,lights,instances,bounds,mobile){
  const compile=material.onBeforeCompile
  material.customProgramCacheKey=()=>instances?'vf-lit-architecture':'vf-lit-deck'
  material.onBeforeCompile=shader=>{
    compile.call(material,shader)
    shader.uniforms.cellRange=bounds
    shader.uniforms.cellPos={value:lights.map(l=>l.position)}
    shader.uniforms.cellFlux={value:lights.map(l=>l.userData.flux)}
    shader.uniforms.cellShadow={value:lights.map(l=>l.userData.shadow)}
    const vary='varying vec4 vfReceiver;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vfReceiver=vec4((modelMatrix*${instances?'instanceMatrix*':''}vec4(transformed,1.)).xyz,
        ${instances?'1.0-moving':'1.0'});
      // Reserve weight 2 for static signs. They still receive pickup light,
      // but never the environmental grade. Classify once per vertex.
      vec2 slot=floor(vec2(vMapUv.x,1.-vMapUv.y)*8.);
      float tile=slot.x+8.*slot.y;
      if(vfReceiver.w>.5 && ((tile>=16. && tile<24.)||(tile>=32. && tile<44.)||
                            (tile>=48. && tile<51.)))vfReceiver.w=2.;
      ${mobile?`
      // The inset UVs of these window panels stay inside one atlas slot.
      if(tile==15. || tile==10. || tile==44.)vfReceiver.w=1.25;`:''}
    `)
    shader.fragmentShader=vary+`
      uniform vec4 cellRange;
      uniform vec3 cellPos[2],cellFlux[2];
      uniform vec3 cellShadow[2];
      float vfCellShadow(vec2 point,vec3 centre){
        vec2 delta=(point-centre.xy)*vec2(1.42,1.);
        float r=max(0.,1.-dot(delta,delta));
        return r*r*centre.z;
      }
      vec3 cellLight(vec3 p,vec3 flux,float cutoff){
        float falloff=max(0.,1.-dot(p,p)*cutoff);
        return flux*falloff*falloff*falloff;
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float z=vfReceiver.z;
      bool nearA=z>=cellRange.x && z<=cellRange.y;
      bool nearB=z>=cellRange.z && z<=cellRange.w;
      ${instances?'':`
      if(roadCoord.w>0. && (cellShadow[0].z!=0. || cellShadow[1].z!=0.)){
        float shadow=vfCellShadow(roadCoord.xy,cellShadow[0])+vfCellShadow(roadCoord.xy,cellShadow[1]);
        diffuseColor.rgb*=1.-min(shadow,.54);
      }`}
      if(vfReceiver.w>.5 && (nearA || nearB)){
        // Keep the pool on the deck local to the pickup. Preserve the
        // wider light throw onto guardrails, walls and overhead fixtures.
        float cutoff=${instances?'.025':'(roadCoord.w > 0. ? .082 : .025)'};
        vec3 light=vec3(0.);
        if(nearA)light=cellLight(vfReceiver.xyz-cellPos[0],cellFlux[0],cutoff);
        if(nearB)light+=cellLight(vfReceiver.xyz-cellPos[1],cellFlux[1],cutoff);
        diffuseColor.rgb+=light*(.21+diffuseColor.rgb*.85);
      }
    `)
  }
}

// Convolve only the luminous strips and cores with a two-scale Gaussian
// kernel. No full-screen threshold, so white markings, HUD and sky stay crisp.
// The additive stream also carries the existing nozzle decals in UV range 0..1.
export function beacons(world,panels,boxMat,flame,mobile=false){
  const lamps=Array.from({length:2},()=>{
    const lamp=new T.PointLight(0xffffff,0,6.32,2)
    lamp.name='Cell light'
    lamp.userData.flux=new T.Color(0)
    lamp.userData.shadow=new T.Vector3()
    world.add(lamp)
    return lamp
  })
  const bounds={value:new T.Vector4()}
  illuminate(panels,lamps,false,bounds,mobile)
  illuminate(boxMat,lamps,true,bounds,mobile)
  const opacity={value:0},drive={value:0},over={value:0},atlas=blastAtlas()
  // Three signed values share one small atlas. Black edging stays legible
  // even against a lit panel; its alpha is independent of additive sparks.
  const uptake={value:new T.Vector4()}
  const numbers=paint(c=>{
    c.font='italic 900 61px Arial';c.textAlign='center';c.textBaseline='middle'
    c.lineJoin='round';c.lineWidth=12;c.strokeStyle='#090f23'
    for(const [i,n] of [2,5,10].entries()){
      c.fillStyle=charges[n].tint
      c.strokeText('+'+n,72+i*144,46);c.fillText('+'+n,72+i*144,46)
    }
  },432,88)
  numbers.magFilter=T.LinearFilter
  const shieldHit=new T.Vector4()
  const blend=new T.ShaderMaterial({
    uniforms:{shieldHit:{value:shieldHit},uptake,numbers:{value:numbers},debris:{value:atlas},exhaust:{value:flame.map},jetOpacity:opacity,drivePulse:drive,overdrive:over},
    vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,
    // Premultiplied stream: emissive quads add light, smoke also absorbs it.
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,forceSinglePass:true,
    vertexShader:`
      attribute vec2 corner;
      varying vec2 coord;
      varying vec3 power;
      void main(){
        coord=uv;
        power=color;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        if(uv.x>4.5 && (uv.x<9.5 || uv.x>13.5))eye.xy+=corner;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform sampler2D exhaust,debris,numbers;
      uniform float jetOpacity,drivePulse,overdrive;
      uniform vec4 shieldHit;
      uniform vec4 uptake;
      varying vec2 coord;
      varying vec3 power;
      void main(){
        float absorption=0.;
        if(coord.x<1.5){
          vec4 texel=texture2D(exhaust,coord);
          float boost=max(drivePulse,0.),brake=max(-drivePulse,0.);
          vec3 cool=vec3(.025+.44*texel.b,1.,.34+.61*texel.g);
          cool=mix(cool,vec3(.21+.79*texel.b,.65+.35*texel.g,1.45),overdrive);
          vec3 hot=vec3(1.,.011+.055*texel.b,.019+.025*texel.b);
          vec3 colour=mix(mix(texel.rgb,cool*texel.r,boost),hot*texel.r,brake);
          // Preserve the green / red drive cue over the collection pulse.
          float transfer=uptake.a*(1.-abs(drivePulse)*.74);
          colour=mix(colour,uptake.rgb*colour.r+vec3(.11)*texel.b,transfer);
          float weight=power.r;
          float strength=coord.x<.5 ? (.66+.23*boost-.36*brake)*(1.12-.46*coord.y)
            : 1.08+.22*boost+.24*brake;
          gl_FragColor=vec4(colour,texel.a*jetOpacity*strength*weight);
        }else if(coord.x>29.5){
          // Project a hex lattice onto a convex shell. The impact travels
          // from the actual contact point and the cells fail independently.
          vec2 q=coord-vec2(31.,0.);
          float t=shieldHit.z;
          float d=distance(q,shieldHit.xy);
          q+=.14*(q-shieldHit.xy)*exp2(-7.*d*d)*(1.-t);
          float r=dot(q,q);
          vec2 p=q*vec2(6.6,4.0)*(1.+.32*r);
          vec2 size=vec2(1.,1.732);
          vec2 a=mod(p,size)-.5*size,b=mod(p+.5*size,size)-.5*size;
          vec2 h=dot(a,a)<dot(b,b)?a:b;
          float line=max(abs(h.x),dot(abs(h),vec2(.5,.866)));
          float crack=smoothstep(.435,.49,line);
          float seed=fract(dot(p-h,vec2(.73,.391)));
          float front=exp2(-48.*pow(abs(d-2.2*t),2.));
          float edge=smoothstep(.58,.98,r);
          float mask=(1.-smoothstep(.95,1.,r))*(1.-smoothstep(.42+seed*.38,.62+seed*.38,t));
          vec3 hue=mix(power,vec3(1.),min(1.,front+t*.46));
          gl_FragColor=vec4(hue,mask*shieldHit.w*(.035+.31*crack+.39*edge+.41*front));
        }else if(coord.x>25.5){
          vec2 q=coord-vec2(27.,0.);
          float r=dot(q,q);
          float rim=smoothstep(.48,.91,r)*(1.-smoothstep(.91,1.,r));
          float glint=exp2(-22.*dot(q-vec2(-.33,.58),q-vec2(-.33,.58)));
          gl_FragColor=vec4(power,.62*rim+.52*glint);
        }else if(coord.x>21.5){
          vec4 label=texture2D(numbers,vec2((coord.x-22.)*.5,coord.y*.49+.5));
          gl_FragColor=vec4(label.rgb,label.a*power.r);
          absorption=gl_FragColor.a;
        }else if(coord.x>17.5){
          vec2 q=coord-vec2(19.,0.);
          float r=dot(q,q);
          gl_FragColor=vec4(power,.65*exp2(-3.*r)+.35*(1.-smoothstep(.15,.55,r)));
        }else if(coord.x>13.5){
          // Backlit steam and dust reuse the explosion atlas's smoke mask.
          vec2 pos=coord-vec2(15.,0.);
          float density=texture2D(debris,(vec2(2.5,.5)+pos*.478)*vec2(.25,.5)).a;
          gl_FragColor=vec4(power,density);
        }else if(coord.x>9.5){
          // Tapered, depth-tested shaft with soft, striated edges.
          float x=coord.x-11.,h=coord.y;
          float beam=exp2(-6.5*x*x)*(1.-smoothstep(.62,1.,abs(x)));
          float ribs=.74+.26*exp2(-110.*(x-.19)*(x-.19));
          float density=smoothstep(.0,.13,h)*(.17+.83*h*h);
          gl_FragColor=vec4(power,beam*ribs*density);
        }else if(coord.x>4.5){
          vec4 sprite=texture2D(debris,vec2(coord.x-5.,coord.y)*vec2(.25,.5));
          gl_FragColor=vec4(sprite.rgb,sprite.a*power.r);
          // The top row holds additive sparks and pressure waves.
          if(coord.y<1.)absorption=gl_FragColor.a;
        }else{
          vec2 q=vec2(coord.x-3.,coord.y);
          float d=dot(q,q);
          float bloom=.68*exp2(-9.*d)+.32*exp2(-4.2*d);
          gl_FragColor=vec4(power,bloom*(1.-smoothstep(.72,1.,d)));
        }
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*gl_FragColor.a,absorption);
      }`
  })
  // A regular octagon just outside the unit disc skips transparent corners
  // without clipping the two Gaussian lobes. Retain all 320 logical slots.
  const limit=320,stream=new Panels(blend,limit*2),mesh=stream.mesh
  const k=.416,us=[-k,k,1,1,k,-k,-1,-1],vs=[-1,-1,-k,k,1,1,k,-k]
  const wide=new Uint8Array(stream.max)
  const limits=mobile?spriteLimits(atlas):null
  const screen=new T.Frustum(),clip=new T.Matrix4(),sphere=new T.Sphere()
  // Trim only large camera-facing sprites. At smaller sizes keep the entire
  // mip footprint, including any bleed from neighbouring atlas cells.
  function visibleSprite(base,cam,pixels){
    const u=stream.uv[2*base],v=stream.uv[2*base+1]
    if(u<=4.5||u>=9.5&&u<=13.5)return true
    const xy=corners.array,i=2*base,x=xy[i],y=xy[i+1]
    if(!x&&!y)return true
    sphere.center.fromArray(stream.pos,base*3)
    sphere.radius=Math.sqrt(x*x+y*y)+.03
    if(!screen.intersectsSphere(sphere))return false
    if(u>9.5)return true
    if(!stream.shade[base*3])return false
    const [sx,sy]=limits[Math.floor(u-5)+Math.floor(v)*4]
    if(sx===1&&sy===1)return true
    const ax=(xy[i+2]-x)*.5,ay=(xy[i+3]-y)*.5
    const bx=(xy[i+6]-x)*.5,by=(xy[i+7]-y)*.5
    const depth=-p.copy(sphere.center).applyMatrix4(cam.matrixWorldInverse).z
    if(depth<=0||Math.min(ax*ax+ay*ay,bx*bx+by*by)*pixels*pixels<70*70*depth*depth)return true
    for(let k=0;k<4;k++){
      const a=(k===1||k===2?1:-1)*sx,b=(k>1?1:-1)*sy
      corners.setXY(base+k,ax*a+bx*b,ay*a+by*b)
      stream.uv[i+k*2]=Math.floor(u)+.5+.482*a
      stream.uv[i+k*2+1]=Math.floor(v)+.5+.482*b
    }
    return true
  }
  const indices=new T.BufferAttribute(new Uint16Array(limit*18),1).setUsage(T.DynamicDrawUsage)
  mesh.geometry.setIndex(indices)
  let halos=0
  const corners=new T.BufferAttribute(new Float32Array(stream.max*8),2)
  mesh.geometry.setAttribute('corner',corners)
  mesh.name='Selective bloom and exhaust';mesh.renderOrder=3;world.add(mesh)
  for(const a of Object.values(mesh.geometry.attributes))a.setUsage(T.DynamicDrawUsage)
  const source=mesh.geometry,buffers=mobile?doubleBuffer(source):null
  const centre=new T.Vector3(),p=new T.Vector3(),color=new T.Color()
  let d=0,ox=0,oy=0,used=0,range=0
  function begin(distance,x,y,compact){
    d=distance;ox=x;oy=y;range=compact?62:112
    wide.fill(0,0,stream.count)
    stream.count=halos=used=0;uptake.value.w=0
    for(const light of lamps){
      light.intensity=0;light.userData.flux.setRGB(0,0,0);light.userData.shadow.z=0
    }
  }
  function position(z,x,y){
    const roll=bank(z),a=yaw(z),side=Math.cos(roll)*x-Math.sin(roll)*y
    return centre.set(cx(z)-ox+side*Math.cos(a),cy(z)-oy+Math.sin(roll)*x+Math.cos(roll)*y,
      d-z-side*Math.sin(a))
  }
  function spread(z,x,y,width,height,tint,gain){
    if(z-d>range||z<d-5||stream.count-halos>=limit-16)return
    const weight=clamp((range-z+d)*.035,0,1)*gain
    const v=position(z,x,y),a=yaw(z),b=bank(z)
    const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
    const offset=stream.count*4
    wide[stream.count]=1;stream.count+=2;halos++
    color.set(tint)
    for(let i=0;i<8;i++){
      const u=us[i],t=vs[i],j=offset+i
      const dx=(width*u*cb-height*t*sb)*.5
      const dy=(width*u*sb+height*t*cb)*.5
      stream.pos[3*j]=v.x+dx*ca
      stream.pos[3*j+1]=v.y+dy
      stream.pos[3*j+2]=v.z-dx*sa
      stream.uv[2*j]=3+u;stream.uv[2*j+1]=t
      stream.shade[3*j]=255*color.r*weight
      stream.shade[3*j+1]=255*color.g*weight
      stream.shade[3*j+2]=255*color.b*weight
    }
  }
  // A pair of cross sections on the banked deck. Tight ribbons use the
  // centre of the bloom kernel, wider pools use its full longitudinal fade.
  function deck(z0,x0,z1,x1,w0,w1,tint,gain,fade=.95,y0=.075,y1=.075){
    if(z0>d+range||z1<d-5||gain<=0||stream.count-halos>=limit-16)return
    const first=stream.count++*4
    color.set(tint).multiplyScalar(Math.min(1,gain)*clamp((range-z0+d)/18,0,1))
    for(let i=0;i<4;i++){
      const j=first+i,side=i===1||i===2?1:-1,far=i>1
      position(far?z1:z0,(far?x1:x0)+side*(far?w1:w0)*.5,far?y1:y0).toArray(stream.pos,j*3)
      stream.uv[2*j]=3+side;stream.uv[2*j+1]=far?fade:-fade
      stream.shade[j*3]=255*color.r;stream.shade[j*3+1]=255*color.g;stream.shade[j*3+2]=255*color.b
    }
  }
  // Beam vertices follow the banked deck. Steam faces the viewer.
  // Both share the premultiplied effect draw and its depth buffer.
  function beam(z,x,top,dx,bottom,width,source,tint,gain){
    if(gain<=0||stream.count-halos>=limit-16)return
    const first=stream.count++*4
    color.set(tint).multiplyScalar(gain)
    for(let i=0;i<4;i++){
      const j=first+i,side=i===1||i===2?1:-1,high=i>1
      position(z,high?x+side*source:x+dx+side*width,high?top:bottom).toArray(stream.pos,j*3)
      stream.uv[2*j]=11+side;stream.uv[2*j+1]=high?1:0
      stream.shade[j*3]=255*color.r;stream.shade[j*3+1]=255*color.g;stream.shade[j*3+2]=255*color.b
    }
  }
  function mist(z,x,y,w,h,angle,tint,gain,slot=15,span=1){
    if(gain<=0||stream.count-halos>=limit-16)return
    const first=stream.count++*4,c=Math.cos(angle),s=Math.sin(angle)
    color.set(tint).multiplyScalar(gain)
    const centre=position(z,x,y)
    for(let i=0;i<4;i++){
      const j=first+i,u=i===1||i===2?1:-1,v=i>1?1:-1
      centre.toArray(stream.pos,j*3)
      corners.setXY(j,(w*u*c-h*v*s)*.5,(w*u*s+h*v*c)*.5)
      stream.uv[2*j]=slot+span*u;stream.uv[2*j+1]=v
      stream.shade[j*3]=255*color.r;stream.shade[j*3+1]=255*color.g;stream.shade[j*3+2]=255*color.b
    }
  }
  function shell(z,x,y,side,top,phase,weight,tint){
    shieldHit.set(side*.76,top*.68,phase,weight)
    mist(z,x,y,4.77,3.04,0,tint,1,31)
  }
  function spark(z,x,y,w,h,angle,tint,gain){
    mist(z,x,y,w,h,angle,tint,gain,19)
  }
  function amount(z,x,y,bars,alpha){
    mist(z,x,y,1.34,.82,0,0xffffff,alpha,22+(2*bars-1)/3,.32)
  }
  function sprite(tile,z,x,y,w,h,angle,alpha){
    if(alpha<=0||z<d-5.2||stream.count-halos>=limit-16)return
    const first=stream.count++*4,c=Math.cos(angle),s=Math.sin(angle)
    for(let i=0;i<4;i++){
      const j=first+i,u=i===1||i===2?1:-1,v=i>1?1:-1
      const dx=(w*u*c-h*v*s)*.5,dy=(w*u*s+h*v*c)*.5
      // The shockwave follows the road. Other quads rotate in view space.
      const ring=tile>=6
      position(ring?z+dy:z,ring?x+dx:x,y).toArray(stream.pos,j*3)
      corners.setXY(j,ring?0:dx,ring?0:dy)
      stream.uv[2*j]=5.5+tile%4+.482*u
      stream.uv[2*j+1]=(tile>>2)+.5+.482*v
      stream.shade[3*j]=Math.round(255*clamp(alpha,0,1))
    }
  }
  function cell(z,x,y,charge,pulse,scale=charge.size){
    const {size,tint}=charge
    if(z-d>range)return
    if(used<lamps.length){
      const lamp=lamps[used++],power=clamp((range-z+d)*.035,0,1)*pulse
      lamp.position.copy(position(z,x,y))
      lamp.userData.shadow.set(x,z,power*(.54-y*.09))
      lamp.color.set(tint);lamp.intensity=power*9
      lamp.userData.flux.copy(lamp.color).multiplyScalar(power*1.17)
    }
    // Place the main halo behind the opaque emblem. Keep the bolt readable.
    // Keep the vertical falloff inside the clear gap next to an arrow.
    const capped=y<1||y>2
    spread(z,x,y,(capped?2.83:4.9)*size,(capped?1.64:4.9)*size,tint,.88*pulse)
    spread(z-.31,x,y,(capped?2.9:5.4)*size,.52,tint,.37*pulse)
    spread(z,x,.13,3.8,.51,tint,(y>2?.24:.68)*pulse)
    if(z-d<48){
      // A thin transparent glass envelope around the opaque, recessed face.
      mist(z-.57*scale,x,y,1.1*scale,1.15*scale,0,tint,.58*pulse,27)
      deck(z-1.54,x,z+1.54,x,2.38,2.38,tint,(y>2?.17:.32)*pulse)
    }
  }
  function flash(z,x,y,tint,power){
    const lamp=lamps[Math.min(used,lamps.length-1)]
    lamp.position.copy(position(z,x,y))
    lamp.userData.shadow.z=0
    lamp.color.set(tint);lamp.intensity=power*8
    lamp.userData.flux.copy(lamp.color).multiplyScalar(power)
  }
  function transfer(tint,gain){
    color.set(tint)
    uptake.value.set(color.r,color.g,color.b,gain)
  }
  function exhaust(jet,pulse,loss,scar,flicker=0,active=false){
    if(!jet.visible)return
    jet.updateWorldMatrix(true,false)
    const geo=jet.geometry,n=geo.drawRange.count/6*4,first=stream.count*4
    opacity.value=flame.opacity;drive.value=pulse;over.value=active?1:0
    for(let i=0;i<n;i++){
      p.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(jet.matrixWorld)
      p.toArray(stream.pos,3*(first+i))
      let strength=1
      if(loss){
        const engines=jet.userData.engines
        const nozzle=i<8*engines?Math.floor(i/8):Math.floor(i/4)%engines
        const cut=engines===1 ? .79 : nozzle===Number(loss.dir>0) ? .48 : .82
        strength=clamp((cut-loss.u)*9,0,1)*(.72+.28*Math.cos(loss.t*1.78+nozzle*2))
      }
      if(scar&&flicker){
        const engines=jet.userData.engines
        const nozzle=i<8*engines?Math.floor(i/8):Math.floor(i/4)%engines
        if(engines===1||nozzle===Number(scar.side>0))strength*=1-flicker
      }
      stream.shade[(first+i)*3]=geo.attributes.color.array[i*3]*strength
      stream.uv[2*(first+i)]=geo.attributes.uv.getX(i)
      stream.uv[2*(first+i)+1]=geo.attributes.uv.getY(i)
    }
    stream.count+=n/4
    jet.visible=false
  }
  function finish(cam,height){
    // The widest kernel vanishes beyond sqrt(1/.025). The shadow uses
    // independent track coordinates and is evaluated separately below.
    for(let i=0;i<2;i++){
      const lamp=lamps[i],z=lamp.position.z
      bounds.value.setComponent(i*2,lamp.intensity?z-6.34:1)
      bounds.value.setComponent(i*2+1,lamp.intensity?z+6.34:-1)
    }
    mesh.visible=stream.count>0
    if(!mesh.visible)return
    mesh.geometry=source
    stream.finish()
    // Preserve the original compositing order and a single draw. The other
    // effects (including projected light pools) retain both original triangles.
    const trim=mobile&&cam&&height
    if(trim)screen.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    const pixels=trim?height*cam.projectionMatrix.elements[5]:0
    const idx=indices.array
    let n=0
    for(let i=0;i<stream.count;){
      const base=i*4,slots=1+wide[i]
      if(trim&&slots===1&&!visibleSprite(base,cam,pixels)){i++;continue}
      for(let j=1;j<slots*4-1;j++){
        idx[n++]=base;idx[n++]=base+j;idx[n++]=base+j+1
      }
      i+=slots
    }
    indices.clearUpdateRanges();indices.addUpdateRange(0,n);indices.needsUpdate=true
    source.setDrawRange(0,n)
    mesh.visible=n>0
    buffers?.publish(mesh,stream.count*4)
  }
  return {begin,spread,deck,sprite,beam,mist,spark,shell,amount,cell,flash,transfer,exhaust,finish,dispose(){buffers?.close();numbers.dispose();atlas.dispose();blend.dispose()}}
}

