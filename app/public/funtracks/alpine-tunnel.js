import {main,position,tunnel,radius} from './alpine.js'

// Place the fittings on the actual wall edges. At the hairpin the inner
// wall is only a third as long as the outer one.
const fixtures=new Map()
const lights=[]
for(const side of [-1,1]){
  let gap=Infinity
  for(const [i,p] of main.entries()){
    if(!tunnel(i))continue
    const a=position(p,side*radius),b=position(main[i+1],side*radius)
    const length=Math.hypot(b[0]-a[0],b[2]-a[2])
    gap+=length*.5
    if(gap>=164&&length>58){
      const dx=(b[0]-a[0])/length,dz=(b[2]-a[2])/length
      const point=(depth,height,along)=>[
        (a[0]+b[0])*.5+dx*along+side*dz*depth,
        (a[1]+b[1])*.5+height+(b[1]-a[1])*along/length,
        (a[2]+b[2])*.5+dz*along-side*dx*depth
      ]
      fixtures.set(i*side,{point,half:Math.min(37,(length-28)*.5)})
      // Move the source slightly off the lens to spread light up the
      // mounting wall. The fourth component is the illumination radius.
      lights.push(...point(34,100,0),260)
      gap=0
    }
    gap+=length*.5
  }
}
export const tunnelLights=new Float32Array(lights)
// After the eight transient lights. Static fittings never compete with FX.
export const tunnelLightOffset=352
export const uniformFloats=tunnelLightOffset+tunnelLights.length

// Bake the fixed tubes into a single 16 x 16 tile atlas. Dynamic objects
// still use the same light positions in the shader. Each chart samples
// the actual two triangles, including the turns and the uphill grade.
export function tunnelBake(pages,vertices,baked){
  const rgba=baked?baked():new Uint8Array(256*256*4)
  const layer=pages.push(rgba)-1
  let tile=0
  return function bake(i){
    const first=vertices.length-72
    const point=k=>[vertices[first+k*12],-vertices[first+k*12+1],vertices[first+k*12+2]]
    const a=point(0),b=point(1),c=point(2),d=point(5)
    const dx=16*(tile%16),dy=16*Math.floor(tile/16)
    if(++tile>256)throw Error('Tunnel lightmap full')
    for(const [j,s,t] of [[0,0,0],[1,1,0],[2,1,1],[3,0,0],[4,1,1],[5,0,1]]){
      vertices[first+j*12+6]=layer+(dx+.5+s*15)/256
      vertices[first+j*12+7]=(dy+.5+t*15)/256
    }
    if(baked)return
    const eye=position(main[i],0,70,main[i].len*.5)
    function normal(p,q){
      const [x,y,z]=p.map((v,j)=>v-a[j]),[u,v,w]=q.map((v,j)=>v-a[j])
      const n=[y*w-z*v,z*u-x*w,x*v-y*u]
      const toward=n.reduce((s,f,j)=>s+f*(eye[j]-a[j]),0)
      const scale=Math.sign(toward)/Math.max(1,Math.hypot(...n))
      return n.map(f=>f*scale)
    }
    const left=normal(b,c),right=normal(c,d)
    for(let row=0;row<16;row++)for(let col=0;col<16;col++){
      const s=col/15,t=row/15,low=s>=t
      const [x,y,z]=a.map((v,j)=>v*(1-Math.max(s,t))+c[j]*Math.min(s,t)+(low?b:d)[j]*Math.abs(s-t))
      const n=low?left:right
      let total=0,warm=0
      for(let j=0;j<lights.length;j+=4){
        const u=lights[j]-x,v=lights[j+1]-y,w=lights[j+2]-z,d2=u*u+v*v+w*w
        const fall=1-d2/lights[j+3]**2
        if(fall<=0)continue
        const cosine=Math.max(0,(n[0]*u+n[1]*v+n[2]*w)/Math.sqrt(Math.max(1,d2)))
        const k=Math.max(0,Math.min(1,v/90))
        const power=fall*fall*(.21+.79*cosine)*(1.82-.36*k*k*(3-2*k))
        total+=power;warm+=fall*power
      }
      const k=4*((dy+row)*256+dx+col)
      rgba[k]=Math.min(255,Math.round(64*total))
      rgba[k+1]=Math.min(255,Math.round(64*(.59*total+.18*warm)))
      rgba[k+2]=Math.min(255,Math.round(64*(.25*total+.22*warm)))
      rgba[k+3]=255
    }
  }
}

export function tunnelArt({page,quad,box,dark,bake}){
  // Ribbed glass, two warm tubes, a steel surround and retaining clips.
  const lens=page((u,v)=>{
    const x=Math.min(u,255-u),y=Math.min(v,255-v)
    if(x<14||y<28){
      const bolt=(x-7)**2+((y-14)*.26)**2<7
      return [bolt?0xbfc4c1:0x38414b,y<6||x<3?-27:y<16?31:-9]
    }
    if(x<19||y<37)return [0x171c22]
    if(x>=49&&x<55)return [0x41404a,x<52?25:-19]
    const tube=Math.max(0,1-Math.abs(y-80)/48)
    return [0xe29d3f,Math.round(98*tube)+(u%8<2?-21:0)]
  })
  let seed=873
  const lining=page((x,y)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=(seed>>>28)-8+3*Math.sin(.53*(x>>2))
    if(x<4||y%64<3)return [0x1d212a,noise]
    if(x<7||y%64<6)return [0x6a6b69,noise]
    if(y>=201&&y<=214)return [0xcc8335,noise]
    return [y>=192?0x292e36:0x404853,noise]
  })
  function wall(i,side,f,g){
    const edge=side*radius
    quad(f(edge,170,0),g(edge,170,0),g(edge,0,0),f(edge,0,0),-lining)
    bake?.(i)
    box(f,edge,0,0,9,175,10,-dark)
    // A continuous cable chase runs behind the steel brackets.
    const rail=edge-side*4
    quad(f(rail,105,0),g(rail,105,0),g(rail,110,0),f(rail,110,0),3)
    quad(f(rail,110,0),g(rail,110,0),g(edge,111,0),f(edge,111,0),16)
    const lamp=fixtures.get(i*side)
    if(!lamp)return
    const {point,half}=lamp
    for(const z of [-half+7,half-7])box(point,4,94,z,5,23,3,13)
    box(point,10,96,0,4,20,half,23)
    box(point,15,114,0,7,3,half+1,14)
    box(point,14,95,0,3,3,half+1,13)
    // Recess the lower edge so the diffuser faces the carriageway.
    for(const end of [-half,half])box(point,17,97,end,4,18,1.5,3)
    quad(point(21,114,-half),point(21,114,half),point(16,98,half),point(16,98,-half),-lens)
  }
  return {wall,lens}
}
