// Course coordinates are quantized separately in each sector. Reconcile
// bordering vertices in world space before building either graphics set.
export function joinTerrain(sectors){
  const grid=new Map(),edges=new Map()
  let merged=0,stitched=0,serial=0
  function vertex(x,y,z){
    const a=x>>3,b=y>>3,c=z>>3
    for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(let k=c-1;k<=c+1;k++){
      const list=grid.get(i*1e8+j*1e4+k)
      if(!list)continue
      for(const p of list){
        const d=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2
        if(d>10)continue
        if(d)merged++
        return p
      }
    }
    const p={x,y,z,id:serial++,near:new Set()}
    const key=a*1e8+b*1e4+c
    if(!grid.has(key))grid.set(key,[])
    grid.get(key).push(p)
    return p
  }
  for(const s of sectors){
    const {x,y,z,data}=s,points=[]
    for(let j=0;j<data[0];j++){
      const k=2+3*j
      const p=vertex(x+data[k],y-data[k+1],z+data[k+2])
      data.set([p.x-x,y-p.y,p.z-z],k)
      points.push(p)
    }
    for(const f of s.faces){
      if(![17,21].includes(f[0]&255)||f[10]<0)continue
      for(let j=0;j<3;j++){
        const a=points[f[1+j]],b=points[f[1+(j+1)%3]]
        if(a===b)continue
        const key=Math.min(a.id,b.id)*1e6+Math.max(a.id,b.id)
        if(edges.has(key))edges.set(key,null)
        else edges.set(key,{a,b,f,s,j})
      }
    }
  }
  const open=[...edges.values()].filter(Boolean)
  for(const {a,b} of open){a.near.add(b);b.near.add(a)}
  // A wall and the slope below it can share only part of an edge. At
  // bridge ends the remaining side of the triangle lies inside the deck.
  // Limit open wedges to long, nearly collinear edges with a common end.
  for(const {a,b,s,j,f} of open){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,len=dx*dx+dy*dy+dz*dz
    if(len<400)continue
    for(const c of new Set([...a.near,...b.near])){
      const closed=a.near.has(c)&&b.near.has(c)
      if(!closed&&len<6400)continue
      const t=((c.x-a.x)*dx+(c.y-a.y)*dy+(c.z-a.z)*dz)/len
      if(t<=0||t>=1)continue
      const gap=Math.hypot(c.x-a.x-t*dx,c.y-a.y-t*dy,c.z-a.z-t*dz)
      const share=Math.max(a.near.has(c)?t:0,b.near.has(c)?1-t:0)
      if(!closed&&share<.34)continue
      if(gap>Math.min(closed?32:22,(closed?.12:.07*share)*Math.sqrt(len))||gap<.01)continue
      const u=f[4+2*j],v=f[5+2*j],U=f[4+2*((j+1)%3)],V=f[5+2*((j+1)%3)]
      for(const [p,q] of [[a,0],[b,1],[c,t]])s.fill.push(p.x-s.x,s.y-p.y,p.z-s.z,
        (u+q*(U-u))/65536,(v+q*(V-v))/65536,f[10]+s.offset,0,0,f[0]>>>16,17,0,0)
      stitched++
    }
  }
  // Pair near-parallel open edges across sectors. Keep the same texture
  // coordinates on each side so the infill borrows the border texels.
  const ends=new Map()
  for(const {a,b} of open){
    for(const [p,q] of [[a,b],[b,a]]){
      const key=(p.x>>4)*1e8+(p.y>>4)*1e4+(p.z>>4)
      if(!ends.has(key))ends.set(key,[])
      ends.get(key).push([p,q])
    }
  }
  const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2
  for(const {a,b,s,j,f} of open){
    const limit=Math.min(225,.0064*sq(a,b))
    if(limit<10)continue
    for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++)for(let l=-1;l<=1;l++){
      const group=ends.get(((a.x>>4)+i)*1e8+((a.y>>4)+k)*1e4+(a.z>>4)+l)
      if(!group)continue
      for(const [c,d] of group){
        if(a.id+b.id>=c.id+d.id||a===c||b===d||sq(a,c)>limit||sq(b,d)>limit)continue
        for(const p of [a,b,c,c,b,d]){
          const q=(p===a||p===c)?j:(j+1)%3
          s.fill.push(p.x-s.x,s.y-p.y,p.z-s.z,f[4+2*q]/65536,f[5+2*q]/65536,f[10]+s.offset,0,0,f[0]>>>16,17,0,0)
        }
        stitched++
      }
    }
  }
  return {merged,stitched}
}

const tile=f=>(f[4]>>14)+4*(f[5]>>14)
export const goldRushPoster=(track,key,f)=>track===1&&key===153712328&&tile(f)<3
// Placement 250 is an animation strip. The host clock advances these strips
// at the native per-course interval. Only the atlas addresses change.
export function waterFrames(strips,offset){
  const slots=new Map(),frames=[]
  for(const {faces} of strips){
    const sequence=faces.map(f=>16*(f[10]+offset)+tile(f))
    sequence.forEach((key,i)=>{
      if(slots.has(key))return
      slots.set(key,frames.length)
      frames.push({sequence,i})
    })
  }
  return {
    slot(f){
      const k=tile(f)
      for(let i=6;i<=8;i+=2)if((f[i]>>14)+4*(f[i+1]>>14)!==k)return 0
      return -1-(slots.get(16*(f[10]+offset)+k)??-1)
    },
    set(u,phase){
      frames.forEach(({sequence,i},j)=>{u[228+j]=sequence[(i+phase)%sequence.length]})
    },size:frames.length
  }
}

export function prepareTerrain(world,base,chunks,lengths){
  const offset=world.pack?.offset??0,items=new Map(),strips=[],sectors=[]
  const n=world.players.length
  for(let i=n*40;i<base.length-n*8;i+=8){
    const id=base[i],kind=base[i+7]&1023,data=chunks[id]
    if(!data||items.has(id))continue
    const s={data,kind,x:base[i+1],y:base[i+2],z:base[i+3],offset,faces:[],fill:[]}
    items.set(id,s)
    for(let j=2+data[0]*3;j<data.length;){
      const size=lengths[data[j]&255]
      if(!size)break
      if(size===11)s.faces.push(data.subarray(j,j+size))
      j+=size
    }
    // Iceland's geyser contacts and crater emitters contain the editor's
    // lava placeholder. Their visual surface is already in the road mesh.
    if(world.track===5&&[305,351,359].includes(kind)&&s.faces.every(f=>world.keys[f[10]]===2323519582&&tile(f)===4))
      s.omit=new Set(s.faces.map(f=>f.byteOffset))
    // The spray placements in the forest and ruins include one horizontal
    // helper triangle. Keep the host placement and its particles alive.
    if(kind===358&&(world.track===0||world.track===3)&&data[0]===3&&data[1]===1&&
       s.faces.length===1&&data[3]===data[6]&&data[6]===data[9]&&
       s.faces[0][0]===((world.track===0?80:79)<<16|17)){
      s.omit=new Set([s.faces[0].byteOffset])
    }
    if(kind===250){
      strips.push(s)
      world.phaseIndex=i+7
      world.phaseBase=base[i+7]>>>10
    }else if((kind<100||kind===200)&&!base[i+4]&&!base[i+5]&&!base[i+6]){
      sectors.push(s)
    }
    if(world.track===2){
      const feet=new Set()
      for(const f of s.faces){
        const key=world.keys[f[10]],t=tile(f)
        // Timber columns end at the old water line. Continue them through
        // the transparent water to the seabed, leaving the deck unchanged.
        if(key===3980329266&&t===8||key===1914634731&&t===0){
          for(let j=1;j<=3;j++){
            const h=3+3*f[j]
            if(Math.abs(s.y-data[h]+1878)<9)feet.add(h)
          }
        }
      }
      for(const h of feet)data[h]=s.y+2180
    }
  }
  world.mist=[]
  for(const s of sectors){
    const {faces,data}=s,panels=new Set(),fog=[]
    s.omit=new Set()
    // Back faces are already drawn by both renderers. Opposite diagonals
    // over the same four vertices can otherwise fight for the depth buffer.
    for(let j=0;j<faces.length;j++){
      const f=faces[j],g=faces[j+1]
      if(goldRushPoster(world.track,world.keys[f[10]],f))continue
      if(world.track===4&&s.kind<100&&(f[0]&255)===19&&(f[0]>>>16)===78){
        fog.push(...f.subarray(1,4))
        s.omit.add(f.byteOffset)
        continue
      }
      if(!g||f[0]!==g[0]||f[10]!==g[10]||f[0]>>>16<78)continue
      const ids=[...new Set([...f.subarray(1,4),...g.subarray(1,4)])].sort((a,b)=>a-b)
      if(ids.length!==4)continue
      const key=f[10]+':'+ids.join(',')
      if(panels.has(key)){s.omit.add(f.byteOffset);s.omit.add(g.byteOffset)}
      panels.add(key)
      j++
    }
    if(fog.length){
      const center=[s.x,s.y,s.z,1],scale=[]
      for(let k=0;k<3;k++){
        const values=fog.map(id=>data[2+3*id+k]),lo=Math.min(...values),hi=Math.max(...values)
        center[k]+=(lo+hi)*.5*(k===1?-1:1)
        scale.push(1/Math.max(145,(hi-lo)*.77))
      }
      world.mist.push([...center,...scale,0])
    }
  }
  world.strips=waterFrames(strips,offset)
  world.seams=joinTerrain(sectors)
  world.items=items
}

// Blend the dirt around the puddle into the adjoining trail tile, retaining
// the blue/grey water and a soft rim of darker wet earth.
export function puddle(page,dirt){
  const water=[0,0,0]
  let samples=0
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const i=4*((y+64)*256+x),j=4*(y*256+x)
    const edge=Math.min(x,y,63-x,63-y)
    const wet=Math.max(0,Math.min(1,(page[i+1]-page[i]+10)/20))
    // Sample the water itself once, excluding earth and the blended rim.
    if(wet===1&&page[i+2]>page[i]+5&&edge>3&&page[i+3]){
      for(let c=0;c<3;c++)water[c]+=page[i+c]
      samples++
    }
    const t=Math.min(1,edge/13),blend=(1-wet)*(.97-.19*t*t*(3-2*t))
    for(let c=0;c<3;c++)page[i+c]=Math.round(page[i+c]*(1-blend)+dirt[j+c]*blend)
  }
  if(samples)return water.map(sum=>sum/(255*samples))
}

// Moosebit's opaque and cutout pages share this index plane. Follow the
// droop of the centre patch, leaving the checks and the alpha mask intact.
export function finishFlag(page){
  const bands=[[25,26,32],[215,28,30],[255,201,27]]
  for(let x=43;x<=84;x++){
    const u=(x-63.5)/20.5
    const top=149+Math.round(3*(1-u*u))
    for(let y=top;y<=176;y++){
      const shade=.91+.08*Math.cos(x*.46)+.04*Math.sin(y*.57)
      const band=bands[Math.floor(3*(y-top)/(177-top))]
      const k=4*(y*256+x)
      for(let c=0;c<3;c++)page[k+c]=Math.min(255,Math.round(shade*band[c]))
    }
  }
}

export function flagCloth(page,logo){
  const canvas=document.createElement('canvas')
  canvas.width=64;canvas.height=64
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#111f38';ctx.fillRect(0,0,64,64)
  ctx.fillStyle='#50f5c6';ctx.fillRect(0,2,64,3);ctx.fillRect(0,59,64,3)
  if(logo?.naturalWidth)ctx.drawImage(logo,2,26,60,11)
  else{
    ctx.font='900 13px Arial';ctx.textAlign='center'
    ctx.fillText('LANcade',32,37)
  }
  const bytes=ctx.getImageData(0,0,64,64).data
  for(let j=0;j<64;j++)page.set(bytes.subarray(j*256,j*256+256),4*(j*256+64))
}
