import * as T from '../triggerfriends/three.module.min.js'

// One indexed stream per finish. A UV seam has two vertices but one normal.
// A crease instead uses separate patches, e.g. where a flange meets a duct.
const tau=2*Math.PI
const signed=(a,p)=>Math.sign(a)*Math.pow(Math.abs(a)<1e-10?0:Math.abs(a),p)
function cubic(a,b,c,d,t){
  const u=1-t
  return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d
}

export class Surface{
  constructor(){
    this.pos=[];this.index=[];this.uv=[];this.detail=[];this.tint=[];this.seams=[]
    this.color=new T.Color()
  }
  vertex(x,y,z,color,u,v,tile,zone){
    this.pos.push(x,y,z)
    this.color.set(color)
    this.tint.push(this.color.r,this.color.g,this.color.b)
    this.uv.push((tile%8*128+4.5+119*u)/1024,(896-(tile>>3)*128+4.5+119*v)/1024)
    this.detail.push((zone%2+.025+u*.95)*.5,((zone>>1)+.025+v*.95)*.5)
  }
  // t runs from the rear to the bow, u around the section.
  grid(sides,rows,point,color,tile=0,zone=0,loop=true,reverse=false){
    const base=this.pos.length/3,step=sides+1
    for(let i=0;i<=rows;i++){
      const t=i/rows,start=base+i*step
      for(let j=0;j<=sides;j++){
        const u=j/sides,[x,y,z]=point(u,t,i,j)
        this.vertex(x,y,z,typeof color==='function'?color(u,t):color,u,t,tile,zone)
        if(!i||!j)continue
        const d=start+j,a=d-step-1,b=d-1,c=a+1
        if(reverse)this.index.push(a,c,b,c,d,b)
        else this.index.push(a,b,c,c,b,d)
      }
      if(loop)this.seams.push(start,start+sides)
    }
  }
  // A capped, tapered loft. Interpolate the section centres separately
  // from the radii so narrow tips cannot pinch or turn inside out.
  loft(stations,sides,rows,power,color,tile=0,zone=0){
    const axis=new T.CatmullRomCurve3(stations.map(([x,y,z])=>new T.Vector3(x,y,z)),false,'catmullrom',.42)
    const radius=new T.CatmullRomCurve3(stations.map(q=>new T.Vector3(q[3],q[4],0)),false,'catmullrom',.45)
    const p=new T.Vector3(),r=new T.Vector3()
    const section=(u,t,i,j)=>{
      if(!j){axis.getPoint(t,p);radius.getPoint(t,r)}
      const angle=(u-.25)*tau
      return [p.x+signed(Math.cos(angle),power)*Math.max(.006,r.x),
        p.y+signed(Math.sin(angle),power)*Math.max(.006,r.y),p.z]
    }
    this.grid(sides,rows,section,color,tile,zone)
    for(const t of [0,1]){
      const [x,y,z]=stations[t?stations.length-1:0],base=this.pos.length/3
      this.vertex(x,y,z,color,.5,.5,0,zone)
      for(let j=0;j<sides;j++){
        const u=j/sides,a=(u-.25)*tau
        this.vertex(...section(u,t,0,j),color,.5+.49*Math.cos(a),.5+.49*Math.sin(a),0,zone)
        const b=base+j+1,c=base+(j+1)%sides+1
        if(t)this.index.push(base,c,b)
        else this.index.push(base,b,c)
      }
    }
  }
  lathe(x,y,z,r,profile,steps,color){
    const geo=new T.LatheGeometry(profile.map(([radius,h])=>new T.Vector2(radius*r,h)),steps)
    geo.rotateX(Math.PI/2)
    const p=geo.attributes.position,uv=geo.attributes.uv,base=this.pos.length/3
    for(let i=0;i<p.count;i++)this.vertex(x+p.getX(i),y+p.getY(i),z+p.getZ(i),color,uv.getX(i),uv.getY(i),0,3)
    for(const i of geo.index.array)this.index.push(base+i)
    for(let i=0;i<profile.length;i++)this.seams.push(base+i,base+i+profile.length*steps)
    geo.dispose()
  }
  append(geo,matrix,tint){
    const base=this.pos.length/3,p=geo.attributes.position,uv=geo.attributes.uv,v=new T.Vector3()
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(matrix)
      this.vertex(v.x,v.y,v.z,tint,uv.getX(i),uv.getY(i),0,0)
    }
    if(geo.index)for(const i of geo.index.array)this.index.push(base+i)
    else for(let i=0;i<p.count;i++)this.index.push(base+i)
  }
  finish(parent,name,material){
    const g=new T.BufferGeometry()
    for(const [key,data,n] of [['position',this.pos,3],['uv',this.uv,2],['uv1',this.detail,2],['color',this.tint,3]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,n))
    g.setIndex(this.index)
    // Each face contributes its unnormalised cross product, hence its
    // area. Join seam sums before normalising, even with asymmetric UVs.
    const normals=new T.BufferAttribute(new Float32Array(this.pos.length),3)
    const pos=g.attributes.position,a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
    for(let i=0;i<this.index.length;i+=3){
      const x=this.index[i],y=this.index[i+1],z=this.index[i+2]
      a.fromBufferAttribute(pos,x)
      b.fromBufferAttribute(pos,y).sub(a)
      c.fromBufferAttribute(pos,z).sub(a)
      b.cross(c)
      for(let k=i;k<i+3;k++){
        const j=this.index[k]
        normals.setXYZ(j,normals.getX(j)+b.x,normals.getY(j)+b.y,normals.getZ(j)+b.z)
      }
    }
    for(let i=0;i<this.seams.length;i+=2){
      const u=this.seams[i],v=this.seams[i+1]
      a.fromBufferAttribute(normals,u).add(b.fromBufferAttribute(normals,v))
      normals.setXYZ(u,a.x,a.y,a.z);normals.setXYZ(v,a.x,a.y,a.z)
    }
    g.setAttribute('normal',normals);g.normalizeNormals()
    const mesh=new T.Mesh(g,material)
    mesh.name=name;mesh.frustumCulled=false;parent.add(mesh)
    return mesh
  }
}

// Boundary-preserving Catmull-Clark subdivision of a rectangular quad net.
// Interior vertices have valence four. The open rim uses the 1:6:1 rule.
function subdivide(net){
  const maxY=net.length-1,maxX=net[0].length-1
  const p=(x,y)=>net[y][x]
  const smooth=(a,b,c)=>b.clone().multiplyScalar(6).add(a).add(c).multiplyScalar(.125)
  const average=(a,b)=>a.clone().lerp(b,.5)
  const faces=Array.from({length:maxY},(_,y)=>Array.from({length:maxX},(_,x)=>
    average(average(p(x,y),p(x+1,y)),average(p(x,y+1),p(x+1,y+1)))))
  return Array.from({length:maxY*2+1},(_,j)=>Array.from({length:maxX*2+1},(_,i)=>{
    const x=i>>1,y=j>>1,v=p(x,y)
    if(i%2&&j%2)return faces[y][x]
    if(i%2){
      const e=average(v,p(x+1,y))
      return y===0||y===maxY?e:average(e,average(faces[y-1][x],faces[y][x]))
    }
    if(j%2){
      const e=average(v,p(x,y+1))
      return x===0||x===maxX?e:average(e,average(faces[y][x-1],faces[y][x]))
    }
    if(!x||x===maxX)return !y||y===maxY?v:smooth(p(x,y-1),v,p(x,y+1))
    if(!y||y===maxY)return smooth(p(x-1,y),v,p(x+1,y))
    const row=iy=>smooth(p(x-1,iy),p(x,iy),p(x+1,iy))
    return smooth(row(y-1),row(y),row(y+1))
  }))
}

// Curved canopy and painted shoulder fairings share the same Bézier
// construction. Broad roof, inset sill, independently variable nose rake.
export function fairing(surface,sections,cols,rows,iterations,color,zone=0,tile=0){
  let net=Array.from({length:rows+1},(_,i)=>{
    const t=i/rows
    const [x,y,z,w,h]=sections[0].map((_,k)=>cubic(sections[0][k],sections[1][k],sections[2][k],sections[3][k],t))
    return Array.from({length:cols+1},(_,j)=>{
      const u=j/cols
      return new T.Vector3(x+w*cubic(-1,-.95,.95,1,u),y+4*h*u*(1-u),z)
    })
  })
  for(let n=0;n<iterations;n++)net=subdivide(net)
  surface.grid(net[0].length-1,net.length-1,(_,__,i,j)=>net[i][j].toArray(),color,tile,zone,false,true)
}

// A folded delta is ruled between the spine and a swept, dropped edge.
// Keep the creases at station joins. The airfoil camber and the rolled
// leading edge are local, so low and high detail share the same outline.
// Stations run aft to forward: z, inner x/y, outer x/y, tip setback.
export function foil(surface,side,stations,cols,lip,paint,edge,underside,onTail){
  const mix=(a,b,t)=>a+(b-a)*t
  for(let i=0;i<stations.length-1;i++){
    const a=stations[i],b=stations[i+1]
    const section=(u,t,under=false)=>{
      const [z,x,y,w,h,d]=a.map((v,k)=>mix(v,b[k],t))
      const camber=(w-x)*u*(1-u)*.083
      return [side*mix(x,w,u),mix(y,h,u)+(under?-mix(.09,.042,u)-camber:camber),z+u*d]
    }
    const [color,tile]=paint[i]
    const slope=(u,t)=>section(side>0?u:1-u,t)
    const rows=Math.min(3,cols)
    surface.grid(cols,rows,slope,color,tile,2,false,true)
    surface.grid(cols,rows,(u,t)=>section(u,t,true),underside,0,1,false,side<0)
    surface.grid(lip,rows,(u,t)=>{
      const [x,y,z]=section(1,t)
      return [x+side*.019*Math.sin(u*Math.PI),y+.021*(Math.cos(u*Math.PI)-1),z]
    },edge,0,2,false,side>0)
    // Only the two exposed cuts need caps. Keep the span sampling identical.
    for(const end of [0,1]){
      if(end?i!==stations.length-2:i!==0)continue
      surface.grid(cols,1,(u,t)=>{
        const p=section(u,end),q=section(u,end,true)
        return [p[0],mix(q[1],p[1],t),p[2]]
      },edge,0,1,false,end?side<0:side>0)
    }
    if(i===0)onTail?.()
  }
}
