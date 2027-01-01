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

// Upright power cartridge. Each shell shares the opaque machinery pass.
// UV1 marks luminous contacts (2) and the curved energy window (4..6).
export function cellSurface(charge,layer,lod){
  const {bars,tint}=charge,a=new Surface(),hi=lod===3,n=[6,8,12,20][lod]
  const shell=bars===3?brass:bars===2?'#bcbce9':alloy
  const radius=.415+.035*bars
  function cylinder(profile,color,lit=0,sides=n){
    const base=a.detail.length
    a.grid(sides,profile.length-1,(u,t,i)=>{
      const [r,y]=profile[i],angle=layer?.83+(tau-1.66)*u:tau*u
      return [r*sin(angle),y,r*cos(angle)]
    },color,0,1,!layer,true)
    if(lit)for(let k=base;k<a.detail.length;k+=2){
      const j=k/2*3
      if(lit===2)a.detail[k]=2
      else{
        a.detail[k]=5+a.pos[j]/radius
        a.detail[k+1]=a.pos[j+1]/.51
      }
    }
  }
  if(layer){
    if(!lod)return a
    const y=(layer-(bars+1)*.5)*.303,r=radius+.032
    cylinder([[r,y-.067],[r,y+.067]],tint,2)
    if(lod>=2){
      for(const s of [-1,1])cylinder([[r-.033,y+s*.109],[r+.008,y+s*.081],[r,y+s*.067]].sort((a,b)=>a[1]-b[1]),ink)
      if(hi)for(let j=0;j<6;j++){
        const angle=.87+j*(tau-1.9)/5
        a.grid(1,1,(u,t)=>[(r+.01)*sin(angle+u*.094),y+.128*(t-.5),(r+.01)*cos(angle+u*.094)],alloy,0,0,false,true)
      }
    }
    return a
  }
  cylinder([[radius,-.52],[radius,.52]],tint,4)
  for(const s of [-1,1]){
    const cap=(profile,c,lit)=>cylinder((s<0?profile.slice().reverse():profile).map(([r,y])=>[r,y*s]),c,lit)
    const r=radius+.09
    cap(lod?[[radius,.5],[r,.55],[r,.674],[r-.075,.754],[.01,.754]]:[[radius,.51],[r,.74],[.01,.74]],shell)
    if(!lod)continue
    cap([[r+.006,.57],[r+.006,.647]],ink)
    cap([[r+.009,.587],[r+.009,.626]],tint,2)
    if(lod>=2){
      cap([[r-.026,.689],[r-.041,.72]],steel)
      cap([[.293,.756],[.276,.785],[.01,.785]],ink)
    }
    if(hi){
      cap([[.296,.759],[.301,.77]],tint,2)
      for(let j=0;j<12;j++){
        const angle=tau*j/12
        a.grid(2,2,(u,t)=>[(r+.013)*sin(angle+.095*u),s*(.55+.118*t),(r+.013)*cos(angle+.095*u)],steel,0,0,false,s>0)
      }
    }
  }
  if(lod)cylinder([[.182,.754],[.182,.868],[.146,.901],[0,.901]],alloy)
  if(lod>=2){
    for(const s of [-1,1]){
      const x=s*(radius+.041)
      for(let j=0;j<bars;j++){
        const y=(j-(bars-1)*.5)*.303
        a.loft([[x,y,.185,.127,.126],[x,y,.244,.114,.116]],6,1,.43,ink)
        const start=a.detail.length
        a.grid(1,1,(u,t)=>[x+(u-.5)*.168,y+(t-.5)*.146,.254],tint,0,0,false,true)
        for(let k=start;k<a.detail.length;k+=2)a.detail[k]=2
      }
      a.loft([[x,0,.212,.059,.488],[x,0,.142,.077,.59],[x,0,-.17,.071,.58],[x,0,-.216,.056,.47]],hi?10:6,hi?5:3,.38,steel)
      if(hi){
        for(const q of [-1,1])a.loft([[x,q*.443,.22,.038,.045],[x,q*.443,.238,.027,.037]],8,2,.8,shell)
      }
    }
  }
  return a
}

// The lightning emblem is fixed to the core while its conductors rotate.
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
          float flow=.5+.5*sin(q.y*13.-cellTime*5.+sin(q.x*8.));
          vec3 plasma=vColor.rgb*(.25+.29*flow+.58*abs(q.x));
          // Signed edges of the two triangular halves of a lightning bolt.
          float x=q.x-.43*q.y;
          float d=min(max(max(-q.y-.08,q.y-.85),abs(x+.115)-.285+.21*q.y),
                      max(max(q.y-.08,-q.y-.85),abs(x-.115)-.285-.21*q.y));
          float aa=clamp(fwidth(d),.01,.12);
          float bolt=1.-smoothstep(-aa,aa,d);
          outgoingLight=mix(plasma*(.36+.64*smoothstep(.48,.6,abs(q.x))),vec3(2.),bolt);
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
  // Keep the terminal below the shutter lip.
  const scale=low?Math.min(.58,charge.size*.66):charge.size*(1+.35*clamp((distance-32)/73,0,1))
  const y=height+(motion&&!low&&height<2?.048*sin(t*.074):0)
  const pulse=motion?.88+.12*sin(phase*.103):.91
  part(z,x,y,scale,scale,scale,tint,0,0,false,0,parts[0])
  if(distance<=150)for(let i=1;i<=bars;i++){
    const spin=motion?.11*sin(phase*.064+i):0
    const breathing=scale*(1+.014*sin(phase*.054+i))
    part(z,x,y,breathing,scale,breathing,tint,0,0,false,spin,parts[i])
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
