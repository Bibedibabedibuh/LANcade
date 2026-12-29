// Additional geometry is anchored to original, non-drivable triangles. It uses
// the parent mesh's transforms and atlas, so it needs no network placements.
export function dressMesh(vertices,first,end,pages,track,seed){
  let state=(seed*2654435761+track*3011)>>>0
  function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  let clusters=0
  for(let i=first;i<end&&clusters<24;i+=36){
    const surface=vertices[i+8],layer=vertices[i+5]
    if(layer<0||vertices[i+9]>=50||![79,80,90,110].includes(surface))continue
    const a=vertices.slice(i,i+3),b=vertices.slice(i+12,i+15),c=vertices.slice(i+24,i+27)
    const ab=b.map((x,j)=>x-a[j]),ac=c.map((x,j)=>x-a[j])
    const area=Math.abs(ab[0]*ac[2]-ab[2]*ac[0])*.5
    if(area<380||area>160000||Math.max(Math.abs(ab[1]),Math.abs(ac[1]))>Math.sqrt(area)*1.6)continue
    const count=Math.min(5,Math.floor(area/3400+random()))
    for(let n=0;n<count&&clusters<24;n++){
      const s=.14+random()*.56,t=.12+random()*(.76-s)
      const at=k=>vertices[i+k]*(1-s-t)+vertices[i+12+k]*s+vertices[i+24+k]*t
      const x=at(0),y=at(1),z=at(2),u=at(3),v=at(4),tex=pages[layer]
      const k=4*((Math.floor(u*256)&255)+256*(Math.floor(v*256)&255))
      const [red,green,blue,alpha]=tex.subarray(k,k+4)
      if(alpha<234||red+green+blue<65||blue>red*1.25)continue
      const leaf=green>red*1.04&&green>blue*1.15
      const stone=(track===1||track===4||track===0||track===5)&&red>=green*.93
      if(!leaf&&!stone&&track!==6)continue
      const size=3+random()*5,angle=random()*Math.PI*2
      function point(dx,up,dz,shade,wind=0){
        vertices.push(x+dx,y-up,z+dz,u,v,layer,0,0,surface,leaf?50:51,wind,shade)
      }
      if(leaf){
        // Folded blades with individually tilted tips, rooted below the soil.
        for(let j=0;j<5;j++){
          const q=angle+j*2.4,dx=Math.cos(q)*size,dz=Math.sin(q)*size
          const h=size*(1+random()*1.7),w=.19+random()*.15
          for(const side of [-1,1]){
            point(dz*w*side,-2,-dx*w*side,side<0?.85:1.26)
            point(dx*.42,h*.58,dz*.42,side<0?.85:1.26,.19)
            point(dx*1.32,h,dz*1.32,side<0?.85:1.26,.63)
          }
        }
      }else{
        // Irregular five-sided stones, snow clumps or low rooftop vents.
        const sides=track===6?4:5,h=size*(.35+random()*.7)
        const ring=Array.from({length:sides},(_,j)=>{
          const q=angle+j*Math.PI*2/sides,r=size*(track===6?1:.8+random()*.6)
          return [Math.sin(q)*r,Math.cos(q)*r]
        })
        for(let j=0;j<sides;j++){
          const [ax,az]=ring[j],[bx,bz]=ring[(j+1)%sides],shade=.72+random()*.43
          point(ax,-2,az,shade);point(bx,-2,bz,shade);point(size*.18,h,0,shade)
        }
      }
      clusters++
    }
  }
  return clusters
}

// Ring packets use camera-independent world coordinates. A moving wheel pair
// leaves two expanding damped wave fronts. Keep only the nearest live events.
export function wakes(){
  const rings=[],last=[]
  function tick(p,count,time,players){
    for(let seat=0;seat<count;seat++){
      const i=seat*40,flags=p[i+7]|0,surface=(flags>>>8)&255
      const wet=surface===6||surface===16||surface===26||!!(flags&32)
      if(players?.[seat]?.outAt||players?.[seat]?.dnf||!wet||flags&1){last[seat]=null;continue}
      const x=p[i+1],y=p[i+2],z=p[i+3],prev=last[seat]
      if(prev&&(time-prev.time<.14||Math.hypot(x-prev.x,z-prev.z)<15))continue
      const a=p[i+5]*Math.PI/1800
      for(const side of [-13,13])rings.push([x-side*Math.sin(a),y,z+side*Math.cos(a),time])
      last[seat]={x,z,time}
    }
    while(rings.length&&(rings.length>144||time-rings[0][3]>1.65))rings.shift()
  }
  function fill(u,time,x,z){
    const near=rings.filter(r=>r[3]<=time&&time-r[3]<1.6&&Math.hypot(x-r[0],z-r[2])<1550)
    const cost=r=>Math.hypot(x-r[0],z-r[2])+(time-r[3])*210
    near.sort((a,b)=>cost(a)-cost(b))
    u[66]=Math.min(24,near.length)
    for(let i=0;i<u[66];i++)u.set(near[i],80+4*i)
  }
  return {tick,fill}
}

// Atlas layout shared between WebGPU and WebGL: four 90° scene captures
// oriented along +X, +Z, -X, -Z. Alpha zero means procedural sky.
export const directions=[[1,0],[0,1],[-1,0],[0,-1]]
export function capturePlanes(rows,commands,meshes,poses,slot){
  const planes=directions.map(()=>[])
  for(const cmd of commands){
    const i=cmd.instance*16
    if(rows[i+12]===3||Math.floor(cmd.instance/5)===slot)continue
    const {box}=cmd
    const radius=box?Math.hypot(box.w,box.d):cmd.radius??meshes[poses[cmd.instance*8]].radius
    const x=rows[i+3]+(box?.x??0)-poses[slot*40+1],z=rows[i+11]+(box?.z??0)-poses[slot*40+3]
    if(x*x+z*z>(radius+1200)**2)continue
    const y=Math.abs(rows[i+7]+(box?.y??0)-poses[slot*40+2]-32)
    for(let j=0;j<4;j++){
      const [a,b]=directions[j]
      const depth=x*a+z*b
      const front=depth+(box?(a?box.w:box.d):radius)
      if(front<3||front+(box?box.h:radius)<y)continue
      if(depth+(box?box.w+box.d:1.42*radius)>=Math.abs(z*a-x*b))planes[j].push(cmd)
    }
  }
  return planes
}
