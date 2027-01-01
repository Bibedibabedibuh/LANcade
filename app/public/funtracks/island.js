// Snake Island. The native renderer numbers pages by first use, which depends
// on the grid. Identify only known CD layouts by their indexed pixel contents.
// Unknown pages and meshes pass through unchanged. All new art is generated
// locally, with no change to the original vertex data used by the simulation.
import {coursePack} from './courses.js'
const layouts=new Map([
  [4183162775,'lagoon'],[1914634731,'ocean'],[885577429,'water'],
  [243492817,'sand'],[3980329266,'palms'],[3257217933,'post'],
  [1778045453,'road'],[203700876,'flag'],[1741005753,'side'],
  [3371426848,'rock'],[2163970213,'reef'],[1251477225,'bank'],[3664689259,'bay']
])
const palette=[
  0x794133,0xaa5432,0xd0773b,0xf79e4a,0xffc477,0xffdc92,0xffe6a3,0xfff0bc,
  0x164941,0x087152,0x209941,0x66b72e,0xb7dc36,0xe3ed40,0xff5852,0xffc321,
  0x532c23,0x904725,0xc67332,0xfaab50,0x182437,0xfff5dc,0xf43736,0xffbd36,
  0x0d709d,0x00a9bb,0x13d5c7,0x64efdb,0xd8fff5,0xff8844,0x347771,0x16385b
]
function texture(color){
  const out=new Uint8Array(256*256*4)
  for(let i=0;i<65536;i++){
    const c=color(i&255,i>>8)
    out[4*i]=c>>16;out[4*i+1]=c>>8;out[4*i+2]=c;out[4*i+3]=255
  }
  return out
}
function materials(colors=palette,chipsOnly=false){
  let seed=127
  const chips=texture((x,y)=>colors[(x>>5)+8*(y>>6)])
  if(chipsOnly)return [chips]
  const asphalt=texture((x,y)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const n=(seed>>>28)-8
    const l=76+n-Math.round(7*Math.sin(x*.025)**4)
    return (l<<16)+((l+6)<<8)+l+16
  })
  const sea=texture((x,y)=>{
    const a=2*Math.PI*x/256,b=2*Math.PI*y/256
    const h=Math.round(12*Math.cos(4*a+Math.sin(3*b))+8*Math.sin(6*b+2*Math.cos(5*a)))
    return (10<<16)+((178+h)<<8)+188+h
  })
  return [chips,asphalt,sea]
}
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
const move=([x,y,z],dx,h,dz)=>[x+dx,y-h,z+dz]
const center=([a,b,c])=>mix(mix(a,b,.5),c,1/3)
const key=([x,y,z])=>x+','+y+','+z
const twoPi=2*Math.PI
const point=(p,angle,r,h)=>move(p,r*Math.cos(angle),h,r*Math.sin(angle))

export function islandPack(track=2,retro=null){
  let clusters=0
  if(track!==2)return coursePack(track,{retro,materials,texture,tri,quad,point,move,mix,center,rock,fronds,palm,collect(){const n=clusters;clusters=0;return n}})
  const textures=materials(palette,!!retro),names=[],roads=[],tips=new Map(),edges=new Set(),sea=[],banner=new Map()
  let replaced=0
  function register(bytes,rgba){
    let h=0
    if(typeof bytes==='number')h=bytes
    else for(const n of bytes)h=Math.imul(h^n,16777619)>>>0
    names.push(layouts.get(h))
    retro?.register(h,layouts.get(h),rgba)
  }
  // Palette coordinates address the centre of a swatch, including in the
  // reflection and shadow passes. Mesh-local Y points down in the source.
  function tri(out,a,b,c,color,shade=1,kind=60,wind=0){
    for(const p of [a,b,c])out.push(...p,((color&7)+.5)/8,((color>>3)+.5)/4,0,0,0,79,kind,wind,shade)
  }
  function quad(out,a,b,c,d,color,shade,kind,wind){
    tri(out,a,b,c,color,shade,kind,wind)
    tri(out,a,c,d,color,shade,kind,wind)
  }
  function rock(out,p,r,h,angle,green){
    const peak=point(p,angle,r*.17,h)
    for(let i=0;i<5;i++){
      const a=angle+i*twoPi/5,b=a+twoPi/5
      const l=point(p,a,r,-r*.45),q=point(p,b,r,-r*.45)
      const u=point(peak,a,r*.63,-h*.23),v=point(peak,b,r*.63,-h*.23)
      quad(out,l,q,v,u,green?8+i%3:1+i%3,.88+i*.045)
      tri(out,peak,u,v,green?10+i%3:3+i%2)
    }
    clusters++
  }
  function fronds(out,p,r,angle){
    for(let j=0;j<9;j++){
      const a=angle+j*2.4,s=r*(.84+.16*Math.cos(j*2.1))
      const top=point(p,a,s*.46,s*.31),end=point(p,a,s,j%2?s*.09:-s*.24)
      for(const side of [-1,1]){
        const edge=point(top,a+side*1.57,s*.19,-s*.09)
        const tint=side>0?11+j%2:9+j%2
        const notch=mix(top,end,.33)
        const tip=mix(edge,end,.51)
        tri(out,p,top,edge,tint,1,50,.34)
        tri(out,edge,top,notch,tint+1,.97,50,.34)
        tri(out,edge,notch,mix(edge,tip,.65),tint,.94,50,.34)
        tri(out,tip,notch,end,tint+1,.97,50,.34)
      }
    }
    clusters++
  }
  function palm(out,p,height,angle){
    const crown=point(p,angle,height*.21,height)
    let prev=p
    for(let band=0;band<6;band++){
      const next=mix(p,crown,(band+1)/6)
      const r=height*(.071-band*.005)
      for(let j=0;j<5;j++){
        const a=j*twoPi/5,b=a+twoPi/5
        quad(out,point(prev,a,r,-4),point(prev,b,r,-4),point(next,b,r*.77,0),point(next,a,r*.77,0),16+(j+band)%3)
      }
      prev=next
    }
    fronds(out,crown,height*.63,angle)
  }
  function replace(data,f,out){
    const page=names[f[10]]
    if(retro&&(!retro.terrain(f,page)||(f[0]>>>16)===80))return false
    if(!page)return false
    const surface=f[0]>>>16
    const uv=[0,1,2].map(j=>[f[4+j*2]/256,f[5+j*2]/256])
    const [u,v]=center(uv),tile=(u>>6)+4*(v>>6)
    const pts=[1,2,3].map(j=>{
      const i=2+3*f[j]
      return [data[i],data[i+1],data[i+2]]
    })
    const [a,b,c]=pts,p=center(pts)
    // Hash geometry rather than mesh indices, so different vehicle choices
    // and late joiners always produce identical decoration.
    let seed=(Math.imul(Math.floor(p[0]),617)+Math.imul(Math.floor(p[2]),3727)+Math.floor(p[1])*103)>>>0
    const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    rand()
    if((page==='road'&&tile!==13||page==='side'&&tile===4)&&(surface===0||surface===10)){
      roads.push({pts,uv:uv.map(([x,y])=>[(x%64-2)/60,(y%64-2)/60])})
    }else if(page==='water'&&[78,131,6,16,26].includes(surface)||page==='bank'&&surface===80||
        ['lagoon','ocean','bay'].includes(page)&&surface===79&&tile!==0&&tile<14){
      sea.push({pts,shallow:surface===6||page==='bank',surface})
    }else if(page==='palms'&&surface===79&&tile>=7&&tile<=11){
      if(tile===7){
        tri(out,a,b,c,16+Math.floor(rand()*3))
        for(const q of pts)tips.set(key(q),q)
      }
      // The old double-sided leaf cards are replaced at the trunk tips.
    }else if(page==='flag'&&[13,14].includes(tile)){
      // Both sides of the cloth are coplanar, with different UV seams.
      for(const q of pts)banner.set(key(q),q)
    }else if(page==='post'&&tile===3){
      tri(out,a,b,c,18)
    }else if(['rock','reef','bank','sand'].includes(page)&&[90,110].includes(surface)){
      const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2]
      const area=Math.abs(dx*ez-ex*dz)*.5
      const rise=Math.max(...pts.map(q=>q[1]))-Math.min(...pts.map(q=>q[1]))
      const beach=page==='sand'
      const lush=page==='bank'||page==='rock'&&tile===0
      const flat=area>rise*rise*.85
      const base=beach?5:flat&&lush?9:flat?2:1
      const relief=beach?0:Math.min(16,Math.sqrt(area)*.13)
      const high=move(p,0,retro?relief*.55:relief,0)
      if(retro)retro.facets(out,pts,high,f,textures.length,rand)
      else for(let j=0;j<3;j++){
        tri(out,pts[j],pts[(j+1)%3],high,base+Math.floor(rand()*(beach?2:3)),.91+rand()*.16)
        if(!beach)edges.add(key(pts[j]))
      }
      if(!beach&&flat&&area>3100){
        const angle=rand()*twoPi
        const size=Math.min(35,Math.sqrt(area)*.21)
        rock(out,high,size,size*.89,angle,lush)
        if(lush&&area>7800&&rand()<.31)palm(out,high,76+rand()*74,angle)
        else if(lush||rand()<.24){
          const root=move(high,0,size*.73,0)
          fronds(out,root,size*.95,angle)
          for(let j=0;j<3;j++){
            const flower=point(root,angle+2*j,size*.42,size*.29)
            for(let k=0;k<5;k++)tri(out,flower,point(flower,k*1.26,6,3),point(flower,(k+1)*1.26,6,3),j===1?15:14)
          }
        }
      }
    }else return false
    replaced++
    return true
  }
  function finish(out){
    if(banner.size){
      const corners=[...banner.values()].sort((a,b)=>a[1]-b[1])
      const top=corners.slice(0,3)
      const width=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
      const [a,b]=top.flatMap(x=>top.map(y=>[x,y])).sort(([l,r],[u,v])=>width(u,v)-width(l,r))[0]
      const h=corners.at(-1)[1]-a[1]
      // One gently draped, double-sided pennant with a continuous pattern.
      for(let j=0;j<12;j++){
        for(const k of [0,1,2,2,1,3]){
          const u=(j+(k&1))/12,v=k>>1
          const sag=17*Math.sin(Math.PI*u)
          const p=move(mix(a,b,u),0,-h*v-sag,0)
          out.push(...p,u,v,1,0,0,79,63,0,1)
        }
      }
      banner.clear()
    }
    // Both halves of the asphalt share the same centre vertices but opposite
    // UVs. Identify the seam before drawing dashes and the outside kerbs.
    const left=new Set(),right=new Set()
    for(const {pts,uv} of roads)pts.forEach((p,i)=>(uv[i][0]<.5?left:right).add(key(p)))
    for(const {pts,uv} of roads){
      const seam=pts.findIndex(p=>left.has(key(p))&&right.has(key(p)))
      for(let i=0;i<3;i++){
        const [u,v]=uv[i]
        out.push(...pts[i],seam>=0&&uv[seam][0]>.5?1-u:u,v,1,0,0,0,seam<0?61:62,0,1)
      }
    }
    for(const {pts,shallow,surface} of sea){
      // Shallow crossing tiles are kept distinct from open water.
      for(const p of pts)out.push(...p,edges.has(key(p))?0:1,shallow?1:0,2,0,0,surface===6?6:78,64,0,1)
    }
    const ends=[...tips.values()].sort((a,b)=>a[1]-b[1]),tops=[]
    for(const p of ends){
      if(ends.some(q=>q[1]<p[1]-8&&Math.hypot(p[0]-q[0],p[2]-q[2])<65))continue
      if(tops.some(q=>Math.hypot(p[0]-q[0],p[2]-q[2])<48))continue
      tops.push(p)
      fronds(out,p,105,p[0])
    }
    roads.length=sea.length=0
    edges.clear();tips.clear()
    const n=clusters
    clusters=0
    return n
  }
  return {textures,offset:textures.length,register,replace,finish,get replaced(){return replaced}}
}
