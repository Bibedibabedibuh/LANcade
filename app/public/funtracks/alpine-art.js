import {alpineVillage} from './alpine-village.js'
import {tunnelArt,tunnelBake} from './alpine-tunnel.js'
import {landscape,valleyRandom,grassReach,inMeadow} from './alpine-land.js'
import {trafficCar} from './alpine-traffic.js'
import {alpineScenery} from './alpine-scenery.js'
import {rottenSpan,bog} from './alpine-traps.js'
import {trapArt} from './alpine-trap-art.js'
import {main,bypass,trailEdge,position,steps,count,sectorSize,sectors,meshBase,fork,jump,landing,radius,bridge,tunnel,hazardNodes,slideStart,springStart,slideNodes,mobileCount,branches,branchAt,snowLine,guardRail,timber,sample,timberLip,rampRise,rampCenter,rampWidth} from './alpine.js'

// All artwork is built locally from the same road nodes used by the host.
// Each sector has its own bounds for the main, shadow and reflection passes.
export function alpineArt(world){
  const {vertices:out,pages,meshes,classic}=world
  let seed=38172
  let rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
  const colors=[0xfaf0d4,0xe23625,0xffb429,0x263344,0x5c332b,0x99512f,0xe59a50,0x423540,
    0x17493b,0x227155,0x338652,0x80a542,0xb0c849,0x475062,0x687283,0x94897e,
    0xc3b3a5,0xfaf9e6,0xc1dbed,0x258b98,0x4cdade,0x36688b,0x8e291b,0x142032,
    0xfffc8c,0x9b4424,0xc07430,0xed9e32,0xc2a457,0x486553,0x973734,0xe95a26]
  const chips=pages.length
  // Baking and development renders use the procedural sources. In game,
  // consume the matching precomputed layers in their original UV order.
  let cursor=0
  const baked=world.local?()=>{
    const pixels=world.local[cursor++]
    if(!pixels)throw Error('Missing Alpine material')
    return pixels
  }:null
  function page(fn){
    if(baked)return pages.push(baked())-1
    const rgba=new Uint8ClampedArray(256*256*4)
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const [c,v=0,alpha=255]=fn(x,y),k=(x+256*y)*4
      rgba[k]=(c>>16)+v;rgba[k+1]=(c>>8&255)+v;rgba[k+2]=(c&255)+v;rgba[k+3]=alpha
    }
    return pages.push(new Uint8Array(rgba.buffer))-1
  }
  page((x,y)=>[colors[(x>>5)+(y>>6)*8]])
  function grain(c,amount,type){
    if(baked)return page()
    const noise=Array.from({length:4096},()=>rand()-.5)
    return page((x,y)=>{
      const a=classic?0:noise[(x>>2)+64*(y>>2)]*amount
      const b=classic?0:noise[(x>>4)+64*(y>>4)]*amount*.8
      let extra=0
      if(type==='rock'){
        const u=x+10*Math.sin(y*.073)+5*Math.sin(x*.11),v=y+21*Math.sin(x*.044)+4*Math.cos(y*.14)
        const grain=noise[((u>>5)&7)+8*((v>>5)&7)]
        extra=grain*43+noise[((u>>6)&3)+4*((v>>6)&3)]*31+Math.sin(.037*u+.064*v)*15
      }
      if(type==='trail')extra=noise[(x>>1)+128*((y>>1)&31)]> .43?27:0
      if(type==='wood')extra=y%32<3?-58:y%32<5?28:(noise[y]*25+(x%64<4&&y%16<4?-28:0))
      return [c,a+b+(rand()-.5)*amount*.67+extra]
    })
  }
  const road=grain(0x696668,21),grass=grain(0x879a3c,42),rock=grain(0x80776b,43,'rock')
  const wood=grain(0xbc7845,19,'wood'),water=grain(0x239ca4,23),dark=grain(0x433d47,13)
  const snow=grain(0xe4f0f7,18),ice=grain(0x9babbc,24),gravel=grain(0x94734e,44,'trail'),frost=grain(0xcfdadb,28)
  const planks=grain(0xbd8151,24,'wood')
  const check=page((x,y)=>[(x>>4^y>>7)&1?0xfff6d8:0x151f2c])
  const chevron=page((x,y)=>[(x+Math.abs(y-128)*.72)%128<60?0xffbd3b:0x252731])
  // Two complete forward chevrons per tile, with a red margin at both joints.
  const ramp=page((x,y)=>{
    const stripe=127-(y%128)-Math.abs(x-127.5)*.54
    return [stripe>=8&&stripe<51?0xffcc37:0xb53523]
  })
  // Painted route signs share the course atlas and render in both backends.
  function sign(title,text){
    if(baked)return page()
    const c=document.createElement('canvas')
    c.width=c.height=256
    const ctx=c.getContext('2d')
    ctx.fillStyle='#192f39';ctx.fillRect(0,0,256,256)
    ctx.fillStyle='#f9b72a';ctx.fillRect(6,7,244,108)
    ctx.textAlign='center'
    ctx.fillStyle='#172c32';ctx.font='1000 64px system-ui'
    ctx.fillText(title,128,82,230)
    ctx.fillStyle='#fff4d2';ctx.font='900 72px system-ui'
    ctx.fillText(text,128,211,228)
    return pages.push(new Uint8Array(ctx.getImageData(0,0,256,256).data.buffer))-1
  }
  const summit=sign('GIPFEL','ALPINE'),passSign=sign('ALPINE','OVERDRIVE')
  const bake=tunnelBake(pages,out,baked)
  const lamps=tunnelArt({page,quad,box,dark,bake})
  const trees=[],impostors=[]
  let first,lo,hi,roof=false,gate=false
  function start(){
    first=out.length/12
    lo=[Infinity,Infinity,Infinity];hi=lo.map(v=>-v)
  }
  function finish(id,mobile=false,blendFirst=out.length/12){
    // Two overlapping ranges share the entire sector except for its trees.
    // Keep transparent water after both so it is never in the depth pass.
    let lod
    if(trees.length){
      const late=out.splice(blendFirst*12)
      const base=out.splice(first*12)
      const low=first+trees.length/12
      for(const v of trees)out.push(v)
      for(const v of base)out.push(v)
      blendFirst=out.length/12
      for(const v of impostors)out.push(v)
      lod={first:low,count:out.length/12-low}
      for(const v of late)out.push(v)
      trees.length=impostors.length=0
    }
    const [x,y,z]=lo.map((a,i)=>(a+hi[i])/2)
    const [w,h,d]=hi.map((a,i)=>(a-lo[i])/2+4)
    const blendCount=out.length/12-(lod?lod.first+lod.count:blendFirst)
    meshes[meshBase+id]={first,count:blendFirst-first,blendFirst:out.length/12-blendCount,blendCount,lod,radius:Math.hypot(w,h,d),
      bounds:mobile?undefined:{x,y,z,w,h,d}}
  }
  // Alpine faces store their winter atlas page in the unused wind channel.
  // Terrain UVs are shared across sector boundaries, roads keep their markings.
  function vertex(p,m,u,v,shade,winter=0,mask=0){
    for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}
    if(typeof m==='object'){
      out.push(p[0],-p[1],p[2],(m.u+2+124*u)/256,(m.v+2+124*v)/256,m.layer,0,0,90,m.tail?86:84,0,shade)
      return
    }
    const flat=m>=0
    if(flat&&m!==20){u=((m%8)+.5)/8;v=((m>>3)+.5)/4}
    if(p.travel){
      out.push(p[0],-p[1],p[2],u,v,chips,p.center[0],p.center[2],p.center[1],p.travel===1?79:80,0,shade)
      return
    }
    if(winter===snow){
      u=(p[0]+p[1]*.27)/320
      v=(p[2]-p[1]*.39)/320
    }
    const code=m===-lamps.lens?87:gate?83:p.flag?82:roof?73:m===20?76:m===-water?64:m===-rock?71:m===24?68:m===-gravel?77:m===-road?78:
      m===-grass?74:m===-planks?81:m>=8&&m<=10?75:72
    const terrain=code===74
    out.push(p[0],-p[1],p[2],u,v,flat?chips:-m,terrain?exposure[p[3]]:mask,terrain?rock:0,
      m===-road?10:m===-water?78:90,code,winter,shade)
  }
  function tri(a,b,c,m,s=1,winter=0){
    vertex(a,m,0,0,s,winter);vertex(b,m,1,0,s,winter);vertex(c,m,.5,1,s,winter)
  }
  function quad(a,b,c,d,m,s=1,winter=0,v0=0,v1=1){
    vertex(a,m,0,v0,s,winter);vertex(b,m,1,v0,s,winter);vertex(c,m,1,v1,s,winter)
    vertex(a,m,0,v0,s,winter);vertex(c,m,1,v1,s,winter);vertex(d,m,0,v1,s,winter)
  }
  const up=(p,h)=>[p[0],p[1]+h,p[2]]
  function post(p,q,h,w,m){
    const a=up(p,h),b=up(q,h)
    quad(p,q,b,a,m,.83)
    quad(a,b,[b[0]+w,b[1],b[2]+w],[a[0]+w,a[1],a[2]+w],m)
  }
  function box(f,x,y,z,w,h,d,m){
    const a=f(x-w,y,z-d),b=f(x+w,y,z-d),c=f(x+w,y,z+d),e=f(x-w,y,z+d)
    const A=f(x-w,y+h,z-d),B=f(x+w,y+h,z-d),C=f(x+w,y+h,z+d),E=f(x-w,y+h,z+d)
    quad(a,b,B,A,m,.89);quad(b,c,C,B,m,.73);quad(c,e,E,C,m,.84);quad(e,a,A,E,m,.77)
    quad(A,B,C,E,m)
  }
  function cone(p,r,h,n,m,cap=false){
    const top=up(p,h),ring=[]
    if(cap){top[0]+=r*.27*Math.cos(p[2]);top[2]+=r*.24*Math.sin(p[0])}
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=r*(.82+rand()*.28)
      ring.push([p[0]+Math.cos(a)*b,p[1],p[2]+Math.sin(a)*b])
    }
    for(let i=0;i<n;i++){
      const a=ring[i],b=ring[(i+1)%n],s=.7+rand()*.42
      if(cap)tri(a,b,top,-rock,s,snow)
      else tri(a,b,top,m,s)
    }
  }
  function fir(p,h){
    const begin=out.length
    const gold=rand()<.073,white=p[1]>snowLine-200+rand()*380
    cone(p,h*.088,h*.7,4,4)
    const spread=.78+.27*(Math.sin(p[0])+1)
    for(let i=0;i<3;i++){
      const layer=up(p,h*(.12+i*.21))
      cone(layer,h*(.31-i*.062)*spread,h*.51,6,(gold&&!white?25:8)+i)
      if(white)cone(up(layer,h*.068),h*(.29-i*.062)*spread,h*.46,6,i?-snow:18)
    }
    for(let i=begin;i<out.length;i++)trees.push(out[i])
    out.length=begin
    // Five camera-facing triangles retain the trunk, stacked crown and
    // seasonal palette. Signed offsets use world units, not screen pixels.
    function point(dx,y,m){
      impostors.push(p[0],-p[1]-y*h,p[2],((m%8)+.5)/8,((m>>3)+.5)/4,chips,dx*h,0,90,88,0,.94)
    }
    for(const k of [0,1,2,2,1,3])point(k&1?.055:-.055,k&2?.32:0,4)
    for(let i=0;i<3;i++){
      const m=white?18:(gold?25:8)+i,r=(.31-i*.062)*spread*.92,b=.12+i*.21
      point(-r,b,m);point(r,b,m);point(0,b+.51,m)
    }
  }
  // Staggered rows of clay tiles and slate, shared with the rail sheds.
  const roofs=new Map([4,7,13,22].map(m=>[m,-page((x,y)=>{
    const row=y>>4,joint=(x+7*(row%2))%14
    return [colors[m],(y%16<2?-32:joint<2?-21:Math.sin(row*17+(x>>4))*13)+(y%16)*1.3+6*Math.cos(x*.94)]
  })]))
  // Keep the existing valley independent of changes to the texture generator.
  rand=valleyRandom()
  const land=landscape(rand)
  const scenery=alpineScenery(land,{tri,quad,box,post,classic})
  const village=alpineVillage(pages,{tri,quad,box,post,roofs,ground:scenery.ground,fir},baked)
  // Average the exposed rock fraction at shared landscape point IDs before
  // splitting the terrain into draw calls. Thin slivers get less influence.
  const exposure=[],weights=[]
  function gradient(a,b,c){
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2]
    const l=c[0]-a[0],m=c[1]-a[1],n=c[2]-a[2]
    const area=Math.abs(u*n-w*l),incline=Math.hypot(v*n-w*m,u*m-v*l)/Math.max(1,area)
    return {area,incline}
  }
  for(const sector of land)for(const triangle of sector){
    const {area,incline}=gradient(...triangle)
    const weight=Math.sqrt(area),bare=Math.max(0,Math.min(1,(incline-.28)*1.6))
    for(const p of triangle){
      const id=p[3]
      exposure[id]=(exposure[id]??0)+weight*bare
      weights[id]=(weights[id]??0)+weight
    }
  }
  exposure.forEach((v,i)=>exposure[i]=v/weights[i])
  function slope(a,b,c){
    const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3
    const {area,incline}=gradient(a,b,c)
    const grove=Math.sin(x*.006+Math.sin(z*.004))+.71*Math.cos(z*.009+x*.003)
    const steep=incline>.73||incline>.42&&grove<-.67
    const tone=.98-.21*Math.min(1,incline)+.035*grove
    tri(a,b,c,-grass,tone,snow)
    if(area<14500||y< -630||incline>1.3)return
    if((x<1600&&x> -2000&&Math.abs(z)<640)||(x< -795&&z>4030&&z<5550))return
    if(x>2850&&x<7390&&z<1970)return
    const d=main.every(p=>(x-p.x)**2+(z-p.z)**2>247**2)&&bypass.every(p=>(x-p.x)**2+(z-p.z)**2>182**2)
    if(!d||scenery.reserved(x,z)||inMeadow(x,z))return
    if(steep||rand()<.11){
      if(rand()<.48)crag([x,y-24,z],38+rand()*42)
    }else if(y<3370&&rand()<.29+.48*grove){
      const size=88+rand()*157
      const leafy=y<1540&&incline<.55&&Math.sin(.003*x+.002*z)+Math.cos(.006*z)>.16
      if(leafy)scenery.copse(x,y,z,size*.81)
      else{
        fir([x,y-12,z],size)
        if(grove>1.18&&!classic)fir([x+33,y-37,z+36],size*.68)
      }
    }
  }
  function crag(p,r){
    const base=[],cap=[]
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,h=r*(.74+.37*rand())
      const x=Math.cos(a)*h,z=Math.sin(a)*h
      base.push([p[0]+x,p[1]-r*.7,p[2]+z])
      cap.push([p[0]+x*.64+r*.22,p[1]+(.53+rand()*.4)*r,p[2]+z*.61])
    }
    for(let i=0;i<6;i++){
      const k=(i+1)%6
      quad(base[i],base[k],cap[k],cap[i],-rock,.7+rand()*.33,snow)
      tri(cap[i],cap[k],up(p,r),-rock,1,snow)
    }
  }
  // Equal-length paint dashes around the whole loop, including the finish.
  const distance=[0]
  for(const p of main)distance.push(distance.at(-1)+p.len)
  const paintPeriod=distance[count]/Math.round(distance[count]/121)
  const local=p=>(x,y,z)=>position(p,x,y,z)
  function span(i){
    const p=main[i],q=main[(i+1)%count],f=local(p),g=local(q)
    const over=bridge(i),inside=tunnel(i)
    scenery.span(i)
    const deck=[f(-radius,0,0),f(radius,0,0),g(radius,0,0),g(-radius,0,0)]
    if(over)quad(...deck,-planks,1,0,i,i+1)
    else quad(...deck,-road,inside?.54:1,ice,distance[i]/paintPeriod,distance[i+1]/paintPeriod)
    if(inside)bake(i)
    if(i===50){
      const steps=[50,50.5,51,timberLip,51.5,51.75,52]
      const rows=steps.map(index=>{
        const road=sample(index),half=rampWidth-20*rampRise(index,rampCenter)/64
        return [-rampWidth,-half,half,rampWidth].map(dx=>position(road,rampCenter+dx,rampRise(index,rampCenter+dx)+.6))
      })
      for(let j=1;j<rows.length;j++)for(let k=0;k<3;k++){
        const a=rows[j-1],b=rows[j]
        quad(a[k],a[k+1],b[k+1],b[k],-wood,k===1?1.12:.64,0,steps[j-1],steps[j])
        if(k===1)for(const edge of [1,2])post(a[edge],b[edge],3,3,6)
      }
    }
    // The snow chute breaks the uphill bank. Slatted snow fences above
    // the bend leave a clear sightline to the first tumbling blocks.
    if(i>=slideNodes[0]-1&&i<=slideNodes.at(-1)+1){
      quad(f(174,-4,0),g(174,-4,0),g(412,179,0),f(412,179,0),-snow,.92)
      for(const d of [345,399]){
        const h=(d-174)*.72
        box(f,d,h-12,0,5,85,5,4)
        for(const y of [h+22,h+47])post(f(d,y,0),g(d,y,0),11,3,5)
      }
    }
    if(i===slideNodes[0]-4){
      box(f,192,-12,0,5,95,5,3)
      for(const [w,h,m] of [[51,88,1],[39,76,0]]){
        tri(f(192-w,54+(m?0:6),m?0:-1),f(192+w,54+(m?0:6),m?0:-1),f(192,h+49,m?0:-1),m)
        if(m===1)continue
        box(f,192,76,-2,5,30,4,3);box(f,192,62,-2,5,8,4,3)
      }
    }
    if(i===0)quad(f(-175,1,0),f(175,1,0),f(175,2,48),f(-175,2,48),-check)
    village.span(i)
    const branch=branchAt(i)
    if(branch){
      if(i<jump||i>=landing){
        const a=bypass[i]
        const left=trailEdge(i,-1),right=trailEdge(i,1)
        const nextL=trailEdge(i+1,-1),nextR=trailEdge(i+1,1)
        const woodway=branch.from===fork&&timber(i)
        const mat=i>=jump-5&&i<jump?-ramp:woodway?-planks:-gravel
        // The trap meshes supply these complete spans, including the dry
        // and intact variants. No hidden surface under a collapsed board.
        if(i!==rottenSpan&&(i<bog.from||i>=bog.to)){
          if(mat===-planks)quad(left,right,nextR,nextL,mat,1,0,i,i+1)
          else quad(left,right,nextR,nextL,mat,1,mat===-gravel?frost:0)
        }
        for(const [u,v] of [[left,nextL],[right,nextR]]){
          const depth=woodway?-17:-85
          quad(u,v,up(v,depth),up(u,depth),woodway?4:-rock)
          if(woodway){
            post(up(u,5),up(v,5),9,3,4)
            if(i%2===0)box(local(a),u===left?-120:120,-1100,0,7,1123,7,4)
          }
        }
      }
    }
    for(const e of [-1,1]){
      const edge=radius*e
      if(!over&&!inside){
        quad(f(edge,0,0),g(edge,0,0),g(edge,-40,0),f(edge,-40,0),-rock)
      }
      if(over){
        const rail=guardRail(i,e,false)
        if(rail)for(const h of [14,42])post(f(edge,h,0),g(edge,h,0),8,4,4)
        box(f,edge,-1100,0,10,rail?1159:1096,10,5)
        for(const h of [-75,-218,-354,-493]){
          const a=f(edge,h,0),b=g(edge,h-131,0)
          post(a,b,13,5,4)
          post(g(edge,h,0),f(edge,h-131,0),13,5,5)
        }
        if(rail)box(f,edge,52,0,12,10,12,2)
        quad(f(edge,0,0),g(edge,0,0),g(edge,-40,0),f(edge,-40,0),4)
      }else if(inside){
        lamps.wall(i,e,f,g)
        roof=true
        quad(f(edge,160,0),g(edge,160,0),g(0,218,0),f(0,218,0),-rock,.64)
        bake(i)
        roof=false
        quad(f(edge,0,0),g(edge,0,0),g(e*625,-270,0),f(e*625,-270,0),-rock)
      }else{
        const junction=e<0&&branches.some(b=>i>=b.from-1&&i<=b.from+11||i>=b.to-13&&i<=b.to+1)
        if(junction)continue
        const town=i<11||i>586||i>=503&&i<526
        if(!town&&i%5===0&&!grassReach(i,e)){
          box(f,edge*1.07,-13,0,4,43,4,0)
          box(f,edge*1.07,18,0,5,8,5,1)
        }
        const curve=Math.sin(q.yaw-p.yaw)
        if(guardRail(i,e,false)){
          post(f(edge,13,0),g(edge,13,0),10,4,16)
          box(f,edge,-12,0,3,33,3,13)
          box(g,edge,-12,0,3,33,3,13)
        }
        if(curve*e<-.13&&i%3===0){
          const x=e*205
          box(f,x,-14,0,4,66,4,3)
          quad(f(x+e*55,47,19),f(x-e*55,47,-19),f(x-e*55,99,-19),f(x+e*55,99,19),-chevron)
        }
      }
    }
  }
  for(let n=0;n<sectors;n++){
    start()
    for(const [a,b,c] of land[n])slope(a,b,c)
    for(let i=n*sectorSize;i<(n+1)*sectorSize;i++)span(i)
    if(!n){
      const f=local(main[0])
      for(const e of [-1,1]){
        box(f,183*e,0,0,10,148,11,1)
        box(f,183*e,72,0,11,46,12,0)
      }
      gate=true
      quad(f(-193,138,0),f(193,138,0),f(193,183,0),f(-193,183,0),-check)
      box(f,0,182,0,193,7,8,1)
      quad(f(-104,218,-10),f(104,218,-10),f(104,134,-10),f(-104,134,-10),-passSign)
      gate=false
    }
    if(n===sectors-1){
      // A low valley floor behind the switchbacks. Keep this large plane
      // separate from the high-detail pass.
      finish(n);start()
      quad([-10000,-900,-5500],[18000,-900,-5500],[18000,-900,15000],[-10000,-900,15000],-water)
      for(let j=0;j<42;j++){
        const a=j*Math.PI/21
        cone([3900+Math.cos(a)*11400,-980,4200+Math.sin(a)*8500],1950,2400+rand()*2100,8,13+j%3,true)
      }
      finish(2*sectors+mobileCount)
      break
    }
    // Silhouettes of the surrounding ridges, kept outside the road corridor.
    if(n%2===0){
      const p=main[n*sectorSize]
      for(const sign of [-1,1]){
        const v=position(p,sign*1680,-1250)
        if(main.every(r=>Math.hypot(v[0]-r.x,v[2]-r.z)>1220)&&bypass.every(r=>Math.hypot(v[0]-r.x,v[2]-r.z)>1100))
          cone(v,1120,1640+rand()*640,8,13+n%3,true)
      }
    }
    if(n===6){
      // One curved lip with connected columns, drawn after the rock.
      const f=local(main[39])
      const columns=Array.from({length:15},(_,j)=>{
        const z=(j-7)*34,x=625+Math.abs(j-7)*9+7*Math.sin(j*1.73)
        const bank=Math.max(0,Math.abs(j-7)-5)*58
        return {wall:[f(1170,275+bank,z),f(x,259+bank,z),f(x-27,-130,z),f(x-132,-1080,z)],
          flow:[f(1030,272,z),f(x-8,266,z),f(x-43,229,z),f(x-98,12,z),f(x-226,-1080,z)]}
      })
      for(let j=0;j<14;j++)for(let k=0;k<3;k++){
        const a=columns[j].wall,b=columns[j+1].wall
        quad(a[k],b[k],b[k+1],a[k+1],-rock,.84+.08*Math.sin(j),snow)
      }
      const blendFirst=out.length/12
      for(let j=1;j<13;j++)for(let k=0;k<4;k++){
        const a=columns[j].flow,b=columns[j+1].flow
        quad(a[k],a[k+1],b[k+1],b[k],20,1,0,(j-1)/12,j/12)
      }
      finish(n,false,blendFirst)
      continue
    }
    if(n===24*steps/sectorSize){
      const f=local(main[24*steps])
      for(const e of [-1,1])box(f,e*188,0,0,9,175,9,1)
      quad(f(-196,127,0),f(196,127,0),f(196,189,0),f(-196,189,0),-summit)
    }
    if(n===hazardNodes[2]/sectorSize){
      const f=local(main[hazardNodes[2]])
      for(const e of [-1,1]){
        box(f,e*402,-128,0,228,127,68,-rock)
        for(let x=196;x<630;x+=28)box(f,e*x,-2,0,6,5,55,4)
        // The shuttle reverses inside a timber shelter on each bank.
        const end=e*554
        box(f,e*644,-52,0,10,169,86,-wood)
        for(const z of [-78,78]){
          box(f,end,-54,z,99,170,7,-wood)
          box(f,end,38,z,68,43,9,21)
          for(const d of [-58,-18,18,58])box(f,end+d,38,z,3,44,10,4)
          quad(f(end-117,108,z*1.3),f(end+117,108,z*1.3),f(end+117,147,0),f(end-117,147,0),roofs.get(13))
        }
        tri(f(e*455,110,-87),f(e*455,110,87),f(e*455,147,0),4)
        box(f,e*451,117,0,4,10,28,2)
      }
      for(const z of [-38,38])box(f,0,2,z,630,3,4,13)
      for(const e of [-1,1]){
        box(f,e*211,0,-94,4,91,4,3)
        box(f,e*211,77,-94,20,24,5,1)
        box(f,e*211,84,-100,16,8,2,0)
      }
    }
    finish(n)
  }
  const f=(x,y,z)=>[z,y,x]
  for(let i=0;i<mobileCount;i++){
    start()
    if(i>=springStart){
      // A low mineral rim, flush enough to drive over when dormant.
      const pools=Array.from({length:15},(_,j)=>{
        const angle=j*Math.PI*2/15,depth=rand()
        const point=(r,y)=>[Math.cos(angle)*r*1.12,y,Math.sin(angle)*r*.9]
        return [point(21+depth*9,2),point(29+depth*9,3+rand()*3),point(39+rand()*13,.5)]
      })
      for(const [j,[a,b,c]] of pools.entries()){
        const [d,e,g]=pools[(j+1)%pools.length]
        tri(a,d,[0,1.5,0],-water,.8+rand()*.23)
        quad(a,b,e,d,-rock,1.15)
        quad(b,c,g,e,-rock,.8+rand()*.35)
      }
    }else if(i>=slideStart){
      const ring=Array.from({length:8},(_,j)=>{
        const a=j*Math.PI/4,d=36+rand()*12
        return [Math.cos(a)*d,rand()*12-6,Math.sin(a)*d]
      })
      for(let j=0;j<8;j++){
        const a=ring[j],b=ring[(j+1)%8]
        tri(a,b,[4,42,2],-snow,.82+rand()*.23)
        tri(a,b,[-6,-38,3],-frost,.79+rand()*.24)
      }
      // Smaller packed clumps break up the rolling silhouette.
      for(const [x,y,z] of [[19,-21,23],[-16,9,12],[12,-12,-23]]){
        cone([x,y,z],15+rand()*9,24+rand()*12,6,-snow)
      }
    }else if(i>=hazardNodes.length){
      trafficCar(i-hazardNodes.length,{page,quad,tri,box})
    }else if(i!==2){
      const rings=[[-45,21],[-17,47],[18,44],[41,24]].map(([h,r],k)=>
        Array.from({length:8},(_,j)=>{
          const a=j*Math.PI/4+.21*k,d=r*(.84+.28*rand())
          return [Math.cos(a)*d,h+rand()*9-4,Math.sin(a)*d]
        }))
      for(let j=0;j<8;j++){
        const l=(j+1)%8
        for(let k=1;k<rings.length;k++){
          const a=rings[k-1],b=rings[k]
          quad(a[j],a[l],b[l],b[j],-rock,.72+.34*rand())
        }
        tri(rings[0][j],rings[0][l],[2,-49,-3],-rock,.81)
        tri(rings[3][j],rings[3][l],[-5,49,1],-rock,1.08)
      }
    }
    else{
      box(f,0,6,0,89,43,35,1)
      box(f,0,49,0,85,34,34,21)
      for(let x=-84;x<=84;x+=28)box(f,x,46,0,3,40,36,0)
      box(f,0,83,0,94,12,40,1)
      box(f,0,39,0,90,9,36,0)
      for(const e of [-1,1])box(f,e*89,16,0,2,15,12,24)
    }
    finish(sectors+i,true)
  }
  trapArt({start,finish,vertex,tri,quad,page,planks,wood,gravel,snow,frost,rand,baked})
  if(baked&&cursor!==world.local.length)throw Error('Unexpected Alpine material count')
  return {materials:pages.length-chips,faces:out.length/36,clusters:sectors,lamps:village.lamps}
}
