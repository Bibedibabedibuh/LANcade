import * as T from '../triggerfriends/three.module.min.js'
import {mix} from './rules.js'

// World-space key, colour of the direct beam and blend from hard structural
// shadows to broken outdoor light. Directions are shared with the ship.
const skies=[
  [-.86,.64,.31,0xffe6bf,.05], [.88,.41,.26,0xffbc75,.13],
  [-.78,.56,-.41,0xe5acff,.05],[-.83,.64,-.32,0xfff3d9,.92],
  [.32,1,-.28,0x68f7ff,.84], [1,.41,-.35,0xffbe73,.83],
  [.83,.36,.48,0xb7daff,0],[-.71,.89,.34,0xffea8c,1]
].map(([x,y,z,tint,organic])=>({dir:new T.Vector3(x,y,z).normalize(),tint:new T.Color(tint),organic}))

const N=256
const smooth=x=>x*x*(3-2*x)
const saturate=x=>Math.max(0,Math.min(x,1))
// A periodic field baked once. R/G store coarse and fine turbulent noise,
// B stores distance to the nearest cell boundary, A a soft gantry silhouette.
function bake(){
  const data=new Uint8Array(N*N*4)
  const grid=new Float32Array(128*128)
  for(let i=0;i<grid.length;i++)grid[i]=mix(932,i)/4294967296
  function noise(x,y,n){
    const u=x*n/N,v=y*n/N,a=u|0,b=v|0,du=smooth(u-a),dv=smooth(v-b)
    const p=a+b*128,q=((a+1)%n)+b*128,s=(((b+1)%n)-b)*128
    return (grid[p]*(1-du)+grid[q]*du)*(1-dv)+(grid[p+s]*(1-du)+grid[q+s]*du)*dv
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=4*(y*N+x),lo=noise(x,y,4),hi=noise(x,y,16),fine=noise(x,y,64)
    const a=lo*.52+noise(x,y,8)*.26+hi*.15+fine*.07
    const b=hi*.39+noise(x,y,32)*.32+fine*.19+noise(x,y,128)*.10
    data[i]=255*a;data[i+1]=255*b
    const u=x/32+.74*lo,v=y/32+.58*hi
    let best=9,second=9
    for(let k=(u|0)-1;k<=(u|0)+1;k++)for(let l=(v|0)-1;l<=(v|0)+1;l++){
      const index=(k&7)+8*(l&7)
      const dx=k+.14+.72*grid[index]-u,dy=l+.14+.72*grid[index+72]-v
      const r=dx*dx+dy*dy
      if(r<best){second=best;best=r}else if(r<second)second=r
    }
    const edge=Math.sqrt(second)-Math.sqrt(best)
    data[i+2]=255*(1-smooth(saturate(edge*8)))
    const line=y%64,slot=x%128
    const beam=Math.min(Math.abs(line-10)-2,Math.abs(line-21)-.7,Math.abs(y-139)-12)
    const block=Math.max(Math.abs(slot-43)-27,Math.abs(y-68)-22)
    const brace=Math.abs((y+x)%64-29)-1
    data[i+3]=255*smooth(saturate(.5+Math.min(beam,block,brace)*.33))
  }
  return data
}
let pixels
export function daylight(){
  const map=new T.DataTexture(pixels??=bake(),N,N)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  const origin=new T.Vector3(),dir=new T.Vector3(),tint=new T.Color(),params=new T.Vector4()
  const uniforms={vfField:{value:map},vfOrigin:{value:origin},vfKey:{value:dir},
    vfTint:{value:tint},vfDay:{value:params}}
  const sample=(x,y,k)=>pixels[4*((x&255)+256*(y&255))+k]/255
  function update(a,b,t,x,y,d,tunnel){
    const l=skies[a],r=skies[b]
    origin.set(x,y,-d)
    dir.copy(l.dir).lerp(r.dir,t).normalize()
    tint.copy(l.tint).lerp(r.tint,t)
    const organic=l.organic+(r.organic-l.organic)*t
    params.set(1-tunnel,organic,(a===7?1-t:0)+(b===7?t:0),0)
    // Sample the projected light under the pilot, averaging the cockpit
    // footprint so the existing key light responds without strobing.
    const u=(x-.86*dir.x*y)*2,v=(-d-.86*dir.z*y)*2
    let key=0
    for(let i=-2;i<=2;i++){
      const row=Math.floor(v)+i*2,col=Math.floor(u)+i
      const soft=smooth(saturate((sample(col,row,0)-.33)*2.9))
      key+=sample(col,row,3)*(1-organic)+soft*organic
    }
    params.w=.18+key*.13
  }
  return {map,uniforms,dir,params,update,close:()=>map.dispose()}
}

export const outsideGLSL=`
  uniform sampler2D vfField;
  uniform vec3 vfKey,vfOrigin,vfTint;
  uniform vec4 vfDay;
  // Project against absolute coordinates. Recentring the track never
  // drags shadows with the camera, including on banked bends.
  vec3 outdoorLight(vec3 rgb,vec3 p,vec3 n,float depth,float detail){
    float mask=vfDay.x*(1.-smoothstep(122.,255.,depth));
    if(mask<=.001)return rgb;
    vec2 projected=(p.xz-.86*vfKey.xz*p.y)/128.;
    vec4 field=texture2D(vfField,projected);
    float open=mix(field.a,smoothstep(.33,.675,field.r),vfDay.y);
    float dapple=smoothstep(.39,.63,field.g+.47*(field.r-.5));
    open=mix(open,dapple,.73*vfDay.z);
    float incidence=dot(n,vfKey);
    float sun=open*(.34+.87*max(0.,incidence));
    vec3 fill=vec3(.39,.46,.61)+.14*n.y;
    vec3 lit=rgb*(fill+vfTint*(1.19*sun+.11*open));
    lit+=vfTint*sun*.033*detail;
    if(vfWater.x>.001){
      // Two drifting, warped caustic networks wrap walls, reefs and ribs.
      vec2 uv=projected*6.2+n.xz*.019;
      vec2 advection=vec2(.011,-.016)*vfWater.y;
      vec4 flow=texture2D(vfField,uv+advection);
      vec4 ray=texture2D(vfField,uv.yx*1.32-advection+(flow.rg-.5)*.084);
      float focus=ray.b*(.33+flow.g)+flow.b*(.18+ray.r);
      lit+=vec3(.045,.38,.48)*focus*(.32+rgb)*vfWater.x*(.48+.52*detail);
    }
    return mix(rgb,lit,mask);
  }
`
