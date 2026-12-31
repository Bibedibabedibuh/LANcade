import * as T from '../triggerfriends/three.module.min.js'
import {Surface} from './aero.js'
import {clamp,smooth} from './rules.js'

export const charges={
  2:{tint:'#19ffac',bars:1,size:.86,parts:['Ion','IonA']},
  5:{tint:'#b067ff',bars:2,size:.94,parts:['Plasma','PlasmaA','PlasmaB']},
  10:{tint:'#ffba24',bars:3,size:1.04,parts:['Fusion','FusionA','FusionB','FusionC']}
}
const tau=2*Math.PI,{sin,cos}=Math
const alloy='#b2c2d0',ink='#101928',steel='#3e516b',brass='#ba7727'

// Use UV1 outside the panel atlas only for self-lit surfaces. Ranges
// 2 and 4..6 mark the conductors and the curved plasma window respectively.
export function cellSurface(charge,layer,lod){
  const {bars,tint}=charge,a=new Surface(),hi=lod===3,n=[10,16,20,24][lod]
  const shell=bars===3?brass:bars===2?'#a1a1d2':alloy
  function arc(radius,depth,profile,steps,start,span,col,lit=false,swell=0){
    const base=a.detail.length
    a.grid(steps,profile.length-1,(u,t,i)=>{
      const phi=start+span*u,r=radius+profile[i][0]+swell*sin(Math.PI*u)
      return [cos(phi)*r,sin(phi)*r,depth+profile[i][1]]
    },col,0,1,span===tau,true)
    if(lit)for(let k=base;k<a.detail.length;k+=2)a.detail[k]=2
  }
  function strip(x,y,z,w,h,color,lit){
    const base=a.detail.length
    a.grid(1,1,(u,t)=>[x+w*(u-.5),y+h*(t-.5),z],color,0,0,false,true)
    if(lit)for(let k=base;k<a.detail.length;k+=2)a.detail[k]=2
  }
  function bezel(x,h,w){
    const hw=w*.5,hh=h*.5,b=.043
    const cut=[[-hw+b,-hh],[hw-b,-hh],[hw,-hh+b],[hw,hh-b],[hw-b,hh],[-hw+b,hh],[-hw,hh-b],[-hw,-hh+b]]
    const band=(k,z,d,c)=>a.grid(8,1,(u,t,i,j)=>{
      const [dx,dy]=cut[j%8]
      return [x+dx*(1+k*t),dy*(1+k*t),z+d*t]
    },c)
    band(-1,.234,0,ink)
    band(.082,.235,-.029,shell)
    band(-.066,.235,.011,steel)
    for(const s of [-1,1]){
      strip(x+s*.134,0,.248,.01,h*.62,rimColor,false)
      for(const q of [-1,1])strip(x+s*.104,q*(hh-.034),.248,.021,.014,alloy,false)
    }
  }
  const rimColor=bars===3?brass:alloy
  if(!layer){
    // A convex dark lens protects the static white cross from side glare.
    const rows=[1,2,4,6][lod],r=lod===0?.55:.405
    const base=a.detail.length
    a.grid(n,rows,(u,t)=>[r*t*cos(tau*u),r*t*sin(tau*u),.155+.138*(1-t*t)],tint)
    for(let i=base;i<a.detail.length;i+=2){
      const k=i/2*3
      a.detail[i]=5+a.pos[k]/r;a.detail[i+1]=a.pos[k+1]/r
    }
    for(const s of [-1,1]){
      const x=s*(bars===1?.731:bars===2?.79:.844)
      const h=.114+bars*.171,w=.298
      if(lod>=2){
        // Closed, tapered battery housings flanking the fixed face.
        a.loft([[x,0,.224,w*.43,h*.48],[x,0,.166,w*.56,h*.55],
          [x,0,-.091,w*.53,h*.49],[x*.87,0,-.173,w*.4,h*.3]],hi?8:6,hi?4:2,.48,steel)
        if(hi){
          for(const j of [-1,1]){
            a.loft([[x,j*h*.49,.19,.132,.029],[x,j*h*.51,.02,.152,.041],
              [x*.92,j*h*.41,-.154,.1,.02]],6,2,.63,shell)
          }
          a.loft([[x*.89,0,-.052,.137,.075],[x*.73,0,-.185,.14,.08],[x*.48,0,-.245,.11,.08]],6,2,.62,ink)
        }
      }
      if(hi)bezel(x,h,w)
      else strip(x,0,.235,w,h,ink,false)
      if(bars===2&&lod>=2){
        // Fixed swept stabilisers break the silhouette behind the moving bands.
        for(const t of [-1,1]){
          a.loft([[x*.96,t*.12,.02,.114,.139],[x*1.04,t*.36,-.086,.092,.183],
            [x*1.14,t*.66,-.32,.022,.049]],hi?6:4,2,.61,shell)
          strip(x*1.037,t*.345,.015,.061,.174,tint,true)
        }
      }
      for(let i=0;i<bars;i++)strip(x,(i-(bars-1)*.5)*.171,.245,.224,.111,tint,true)
    }
    if(!lod)return a
    arc(.422,0,hi?[[0,.127],[.018,.12],[.024,.06],[.024,-.12],[0,-.154],[-.2,-.25],[-.422,-.233]]:
      [[0,.127],[0,-.17],[-.422,-.18]],n,0,tau,ink)
    if(lod>=2){
      arc(.4,0,[[-.016,.156],[0,.189],[.032,.178],[.046,.14]],n,0,tau,alloy)
      arc(.302,-.203,[[.064,0],[.041,-.044],[-.055,-.052]],n,0,tau,shell)
      arc(.211,-.25,[[.03,0],[-.027,-.012]],n,0,tau,tint,true)
      if(hi){
        for(let i=0;i<12;i++)
          arc(.325,-.239,[[-.037,0],[0,-.035],[.047,.023]],3,i*tau/12,.23,steel)
        arc(.125,-.256,[[.056,0],[.035,-.028],[0,-.053],[-.125,-.066]],20,0,tau,steel)
      }
    }
    return a
  }
  // Ring segments keep an open gap. The outer fairings form a four-lobed
  // cage, two opposed stabilisers or a six-part reactor crown.
  if(!lod)return a
  const radius=.49+.082*(layer-1),depth=.072-.086*(layer-1)
  const count=bars===1?4:bars===2?2:6
  const steps=hi?Math.ceil((bars===1?28:bars===2?24:18)/count):Math.ceil(14/count)
  if(lod===1){
    arc(radius,0,[[-.04,.04],[.039,.028]],12,0,tau,tint,true)
    return a
  }
  const ridge=layer===bars?(bars===1?.155:bars===2?.121:.061):.005
  for(let i=0;i<count;i++){
    const start=(i+.045)*tau/count,span=.91*tau/count
    const lip=hi?[[-.045,-.094],[-.045,.065],[-.029,.089],[.034,.089],[.052,.057],[.052,-.066],[.03,-.094],[-.045,-.094]]:
      [[-.047,-.074],[-.043,.08],[.048,.08],[.052,-.074],[-.047,-.074]]
    arc(radius,depth,lip,steps,start,span,layer===bars?shell:steel,false,ridge)
    arc(radius,depth,[[-.017,.095],[.017,.095]],steps,start,span,tint,true,ridge)
    if(hi){
      for(const f of [0,1]){
        const mid=start+span*f,cap=radius
        a.grid(1,1,(u,t)=>[(cap+(u-.5)*.09)*cos(mid),(cap+(u-.5)*.09)*sin(mid),depth+(t-.5)*.166],ink,0,0,false,!!f)
      }
      arc(radius,depth,[[.054,-.032],[.055,.022]],steps,start,span,tint,true,ridge)
      if(layer===bars){
        for(let j=0;j<3;j++)
          arc(radius+ridge,depth,[[.048,-.073],[.073,-.044],[.074,.039],[.047,.076]],1,start+span*(.38+j*.09),span*.042,ink)
      }
    }
  }
  if(hi&&layer===1){
    arc(.451,-.095,[[-.012,.025],[.012,.025],[.012,-.025]],36,0,tau,tint,true)
    if(bars===1)for(let i=0;i<8;i++){
      const phi=i*tau/8
      arc(.402,-.1,[[-.047,0],[.01,-.086],[.058,-.068],[.073,.022]],4,phi,.52,alloy)
    }
  }
  return a
}

// Integrated in the existing opaque machinery pass. The plus uses the
// lens's own UVs, not its moving normal or the field's rotation.
export function reactorMaterial(base,clock,mobile=false){
  const mat=base.clone()
  mat.customProgramCacheKey=()=>mobile?'vf-reactor-mobile':'vf-reactor'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cellTime=clock
    shader.vertexShader='varying vec2 vCell;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vCell=uv1;')
    shader.fragmentShader='varying vec2 vCell;uniform float cellTime;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        if(vCell.x>3.){
          vec2 q=vCell-vec2(5.,0.);
          float r=length(q);
          float t=cellTime;
          float phase=sin(9.*q.x+t*1.7)+sin(11.*q.y-t*1.2);
          float filaments=pow(.5+.5*cos(r*24.-t*3.+phase),5.);
          float glass=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),2.);
          float edge=smoothstep(.70,.83,r)*(1.-smoothstep(.97,1.,r));
          float halo=.075+.055*sin(t*3.)+.42*filaments;
          vec3 plasma=vColor.rgb*(edge*1.65+halo*smoothstep(.31,.77,r)+.26*glass);
          vec2 p=abs(q);
          float d=max(min(p.x,p.y)-.185,max(p.x,p.y)-.63);
          float aa=clamp(fwidth(d),.012,.18);
          float crossMask=1.-smoothstep(-aa,aa,d);
          outgoingLight=mix(vec3(.006,.011,.029)+plasma,vec3(1.7),crossMask);
        }else if(vCell.x>1.5){
          outgoingLight=vColor.rgb*(1.17+.14*sin(cellTime*3.));
        }
        #include <opaque_fragment>`)
    // The luminous inserts replace outgoingLight completely. Bypass the
    // physical lighting for those fragments only, retaining the shared fog,
    // tone mapping and colour conversion at the end of the r160 shader.
    if(mobile){
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <map_fragment>', 'vec3 vfLit=vec3(0.); if(vCell.x<=1.5){\n#include <map_fragment>')
        .replace('if(vCell.x>3.){','vfLit=outgoingLight; } vec3 outgoingLight=vfLit; if(vCell.x>3.){')
    }
  }
  return mat
}

export function powerCell(part,lights,value,z,x,height,d,t,motion,lean=false){
  const charge=charges[value],{parts,bars,tint}=charge
  const distance=z-d,low=height<1,phase=motion?t:0
  // The largest moving ring must clear the 1.29 m shutter lip.
  const scale=low?Math.min(.66,charge.size*.75):charge.size*(1+.35*clamp((distance-32)/73,0,1))
  const y=height+(motion&&!low?.048*sin(t*.074):0)
  const pulse=motion?.88+.12*sin(phase*.103):.91
  part(z,x,y,scale,scale,scale,tint,0,0,false,0,parts[0])
  if(distance<=150)for(let i=1;i<=bars;i++){
    const spin=phase*(i%2?.018:-.024)*(1+.11*bars)+i*.79
    const breathing=scale*(1+.014*sin(phase*.054+i))
    part(z,x,y,breathing,breathing,scale,tint,0,spin,false,.13*sin(i*2+phase*.032),parts[i])
  }
  lights.cell(z,x,y,charge,pulse,scale)
  if(distance>55||!motion)return
  const count=lean?2:3+bars
  for(let i=0;i<count;i++){
    const u=((phase*.019+i/count)%1+1)%1,theta=i*2.4+u*1.56,r=scale*(.95-u*.49)
    lights.spark(z-.18,x+cos(theta)*r,y+sin(theta)*r*(low?.56:.91),.104,.092,theta,tint,.8*sin(u*Math.PI))
  }
  if(bars>1&&!lean&&distance<31&&sin(phase*.49)>-.24){
    const theta=phase*.019,delta=.59
    let ax=scale*delta*cos(theta),ay=scale*delta*sin(theta)
    for(let i=1;i<=5;i++){
      const a=theta+i*.098,r=scale*(delta+.069*sin(i*4+phase))
      const bx=r*cos(a),by=r*sin(a)
      lights.spark(z-.25,x+(ax+bx)/2,y+(ay+by)/2,1.48*Math.hypot(bx-ax,by-ay),.041,
        Math.atan2(by-ay,bx-ax),tint,.94*pulse)
      ax=bx;ay=by
    }
  }
}

// Track awarded energy, not proximity. Deduct near misses and perfect
// sectors even at full charge, when the energy meter itself cannot move.
export function receipts(){
  let previous,at
  const event={age:30,value:0}
  return (p,t,reset)=>{
    const score=p.total-2*p.near-5*p.perfect
    if(reset||p.exit!=null){at=-Infinity;event.value=0}
    else if(score>previous&&charges[score-previous]){
      event.value=score-previous;at=t
    }
    previous=score
    event.age=t-at
    return event.age>=0&&event.age<30?event:null
  }
}

// Flight-relative coordinates keep the pulse attached even at 720 km/h.
// No live particle objects: each particle follows a deterministic trajectory
// evaluated directly into the bloom buffer from its age in simulation ticks.
export function absorb(event,lights,d,x,y,lean,motion){
  const {age,value}=event,{bars,tint}=charges[value]
  const fade=1-smooth(clamp((age-20)/10,0,1))
  lights.amount(d-1.42,x+1.24,y+1.02+(motion?.52*age/30:0),bars,fade)
  if(!motion)return
  const strength=.54+.14*bars
  if(age<4.2){
    const r=1-age/4.2
    lights.spread(d-.07,x,y+1.02,1.08+1.6*r,.62+r,tint,.76)
    lights.spark(d-.1,x,y+1.02,r+.24,r+.24,0,0xffffff,.91)
    lights.flash(d,x,y+1.26,tint,strength)
    return
  }
  if(age<18){
    const spread=smooth(clamp((age-4.2)/4.8,0,1)),pull=smooth(clamp((age-9)/9,0,1))
    const n=(lean?4:8)+bars*(lean?2:4)
    for(let i=0;i<n;i++){
      const a=i*tau/n+age*.042,r=(.36+(.66+.19*bars)*spread)*(1-pull)
      const dx=r*cos(a),dy=r*sin(a)*.56
      lights.spark(d-.13-pull*.61,x+dx,y+1.04+dy-.71*pull,
        .38-.14*pull,.11,a+(pull?.19:1.57),tint,.94-.58*pull)
    }
    lights.spread(d-.21,x,y+1.02,3.8,.29,tint,(1-spread)*.72)
  }
  if(age>=15){
    const u=smooth((age-15)/15),gain=sin(u*Math.PI)*strength
    lights.flash(d+1.3-u*3.94,x,y+.94,tint,gain*1.52)
    lights.transfer(tint,gain)
    for(const s of [-1,1]){
      lights.spread(d+1.34-u*4.04,x+s*(.41+u*.76),y+.32,1.64,.52,tint,gain)
      lights.spark(d-2.36,x+s*.83,y,1.63,.69,.1*s,tint,fade*u)
    }
  }
}
