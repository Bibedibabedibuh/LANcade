import {main,bypass,position,bridge,tunnel,branches,snowLine,cableway,fork,radius} from './alpine.js'
import {groundSampler,grassReach} from './alpine-land.js'

// All distances are in course units. Build straight into the sector mesh so
// the same objects appear in the race, shadows, mirrors and the garage.
export function alpineScenery(land,{tri,quad,box,post,classic}){
  const ground=groundSampler(land)
  const stacks=new Map([[91,-295],[150,279],[388,279],[493,-295],[565,303],[567,414],[570,303]])
  const clearings=[...stacks,[cableway.node,-cableway.halfSpan],[cableway.node,cableway.halfSpan],[290,305],[219,-281]]
    .map(([i,side])=>position(main[i],side))
  const reserved=(x,z)=>clearings.some(([u,,v])=>(u-x)**2+(v-z)**2<154**2)
  let seed=81281
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
  function site(i,side,along=0){
    const p=main[i], [x,,z]=position(p,side,0,along),y=ground(x,z)
    if(y===null)return null
    const anchor={...p,x,y,z}
    return (u,h,v)=>position(anchor,u,h,v)
  }
  // Irregular crowns with a brighter sunlit rim. Bushes share their shape
  // with the small deciduous trees along the lower reaches of the pass.
  function crown([x,y,z],r,h,m){
    const rim=[],top=[x+r*(roll()-.5),y+h,z+r*(roll()-.5)],base=[x,y-h*.72,z]
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3+.21,d=r*(.78+roll()*.35)
      rim.push([x+d*Math.cos(a),y+(roll()-.5)*h*.52,z+d*Math.sin(a)])
    }
    for(let k=0;k<6;k++){
      const a=rim[k],b=rim[(k+1)%6]
      tri(a,b,base,m,.48+roll()*.24)
      tri(b,a,top,m,.77+roll()*.33)
    }
  }
  function copse(x,y,z,h){
    const f=(u,v,w)=>[x+u,y+v,z+w]
    const leaf=roll()<.26?26:roll()<.52?11:10
    box(f,0,-12,0,h*.049,h*.78,h*.042,4)
    crown(f(0,h*.77,0),h*.39,h*.42,leaf)
    for(const s of [-1,1])crown(f(s*h*.26,h*(.56+.22*roll()),s*h*.18),h*.28,h*.25,leaf)
  }
  function verge(i,side){
    const p=main[i]
    if(p.y>snowLine-155||bridge(i)||tunnel(i)||i>=509&&i<=522)return
    if(side<0&&branches.some(b=>i>=b.from-1&&i<=b.from+13||i>=b.to-13&&i<=b.to+1))return
    if(roll()>.34)return
    const [x,,z]=position(p,side*(209+roll()*26),0,roll()*p.len*.6)
    if(reserved(x,z)||bypass.some(q=>(x-q.x)**2+(z-q.z)**2<154**2))return
    const flowers=roll()<.38,petal=roll()<.5?0:2
    if(!flowers&&grassReach(i,side)>0)return
    for(let j=0;j<(flowers?7:3);j++){
      const u=x+roll()*38-19,v=z+roll()*38-19,y=ground(u,v)
      if(y===null||Math.abs(y-p.y)>60)continue
      if(flowers){
        const h=7+roll()*9
        tri([u-5,y-3,v-3],[u+6,y-3,v+4],[u,y+h,v],10)
        tri([u-4,y+h,v-3],[u+4,y+h,v-2],[u,y+h+3,v+4],petal)
      }else crown([u,y+3,v],11+roll()*13,10+roll()*18,roll()<.7?9:11)
    }
  }
  // Two free-standing bridge posts lead into the timber shortcut. Keep the
  // opening clear and repeat the ramp's rising stripes on the approach face.
  function rampPost(i){
    const f=site(i,-radius-36)
    if(!f)return
    box(f,0,-12,0,9,83,9,5)
    box(f,0,71,0,11,9,11,2)
    for(const y of [26,44]){
      quad(f(-9,y,-9.5),f(9,y+8,-9.5),f(9,y+17,-9.5),f(-9,y+9,-9.5),2)
    }
  }
  function pasture(from,to,e){
    let last
    for(let i=from;i<=to;i++){
      const f=site(i,e*222)
      if(!f)continue
      box(f,0,-12,0,4,62,4,5)
      if(last)for(const h of [13,34])post(last(0,h,0),f(0,h,0),8,3,6)
      last=f
    }
  }
  // Horizontally stacked logs and straw rolls, with cut ends and bindings.
  function rollStack(i,side,hay=false){
    const origin=site(i,side)
    if(!origin)return
    const r=hay?34:14,rows=hay?1:3
    const grade=(u,v)=>{
      const [x,y,z]=origin(u,0,v)
      return (ground(x,z)??y)-y
    }
    const tilt=(grade(0,65)-grade(0,-65))/130
    const f=(u,h,v)=>origin(u,h+tilt*v,v)
    for(let row=0;row<rows;row++)for(let j=0;j<rows-row;j++){
      const x=(j*2-rows+row+1)*r,h=r*(.68+row*1.71),d=hay?38:64+roll()*17
      const edge=(k,z,scale=1)=>f(x+Math.sin(k*Math.PI/4)*r*scale,h+Math.cos(k*Math.PI/4)*r*scale,z)
      for(let k=0;k<8;k++){
        quad(edge(k,-d),edge(k+1,-d),edge(k+1,d),edge(k,d),hay?27:4,.81+.18*Math.cos(k*.785))
        for(const e of [-1,1]){
          tri(edge(k,e*d),edge(k+1,e*d),f(x,h,e*d),hay?28:6,.88+.17*roll())
          if(hay)quad(edge(k,e*18,1.03),edge(k+1,e*18,1.03),edge(k+1,e*22,1.03),edge(k,e*22,1.03),5)
        }
      }
    }
  }
  function lift(){
    const {node,halfSpan,rise,sag}=cableway
    const p=main[node],f=(x,y,z)=>position(p,x,y,z)
    const height=x=>364+rise*x+sag*(x/halfSpan)**2
    for(const x of [-halfSpan,halfSpan]){
      const [a,,b]=f(x,0,0),foot=(ground(a,b)??p.y)-p.y,top=height(x)
      box(f,x,foot-64,0,33,96,39,14)
      box(f,x,foot+24,0,11,top-foot-24,12,13)
      box(f,x,top-12,0,14,13,91,3)
      for(const s of [-1,1]){
        post(f(x,top-82,0),f(x,top-12,s*71),8,6,14)
        box(f,x,top-3,s*74,23,11,7,2)
      }
    }
    for(const s of [-1,1]){
      const z=74*s
      for(let k=-6;k<6;k++){
        const a=k*halfSpan/6,b=(k+1)*halfSpan/6
        post(f(a,height(a),z),f(b,height(b),z),3,2,3)
      }
      // Tag the whole cabin with one centre, including its hanger.
      // The vertex shader moves it on the same parabola as the cables.
      const center=f(0,height(0)-67,z)
      const cabin=(x,y,d)=>{
        const point=f(x,height(0)+y,z+d)
        point.travel=s
        point.center=center
        return point
      }
      box(cabin,0,-38,0,4,40,4,3)
      box(cabin,0,-114,0,46,34,35,1)
      box(cabin,0,-80,0,43,43,33,21)
      box(cabin,0,-39,0,49,8,38,17)
      for(const d of [-1,1]){
        box(cabin,0,-93,d*35,46,6,1,17)
        for(const j of [-1,0,1])box(cabin,j*42,-80,d*33,3,42,2,3)
      }
    }
  }
  function windsock(i,side){
    const f=site(i,side)
    if(!f)return
    box(f,0,-25,0,3,171,3,13)
    const edge=(k,j)=>f(k*21,139-k*k+Math.sin(j*Math.PI/3)*(18-k*2),Math.cos(j*Math.PI/3)*(18-k*2))
    for(let k=0;k<5;k++)for(let j=0;j<6;j++)
      quad(edge(k,j),edge(k+1,j),edge(k+1,j+1),edge(k,j+1),k%2?17:1,.82+.18*Math.sin(j*Math.PI/3))
  }
  function span(i){
    if(i===cableway.node)lift()
    if(i===290)windsock(i,305)
    if(i===219)windsock(i,-281)
    if(i===590)pasture(590,591,1)
    if(i===7)pasture(7,9,-1)
    if(i===fork-2||i===fork-1)rampPost(i)
    if(i===563)pasture(563,570,1)
    if(stacks.has(i))rollStack(i,stacks.get(i),i>=565)
    if(!classic && i>8 && i<590){verge(i,1);verge(i,-1)}
  }
  return {span,copse,reserved,ground}
}
