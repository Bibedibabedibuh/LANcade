// Content keys refer to the index plane, not the current palette or the order
// in which cars, obstacles and track sectors reached this particular browser.
// Keep each list scoped to its course. Unknown faces retain their native UVs.
const courses={
  0:{ // Moosejaw Falls
    road:0xb76c3d,bank:0x609536,
    stone:[0x493643,0x714444,0x99523c,0xbb7245,0xe39c54,0xffcb74,0xffda8d,0xffefd0],
    green:[0x123939,0x145344,0x248648,0x63ae36,0xa5cc41,0xeecf48,0xe95722,0xff9a26],
    pages:{trail:[4238270302,238537056],bridge:[227036841],cliff:[1480225442,3225011461],
      verge:[2461638629,3854196765,3470268622],stream:[2991984871,902053447],fir:[2119731660,3534445299]}
  },
  1:{ // Gold Rush
    road:0xe79542,bank:0xcc672a,
    stone:[0x702d34,0x99382a,0xca4e26,0xe36e2c,0xf3903c,0xffb84a,0xffd675,0xffea9f],
    green:[0x134d4c,0x247361,0x409c58,0x82c74e,0xb6df49,0xffdc4f,0xee365c,0xff7638],
    pages:{trail:[1826499474,1414625252,4083484225,1242053952,1806560485],
      cliff:[1269425445,199731896,1319555743,2119039778],verge:[1054918995,4054444154,153712328]}
  },
  3:{ // Lost Ruins
    road:0xd9a854,bank:0x3c953c,
    stone:[0x233d42,0x36554f,0x537063,0x788669,0xb9ac72,0xe8c479,0xffda6a,0xffe6ba],
    green:[0x073e36,0x00603e,0x11974a,0x60b732,0xaace2d,0xfedb30,0xff532a,0xffba04],
    pages:{trail:[3215156636,3921398793,3966804995],grass:[587930139,2004353800],
      cliff:[267243283,1125503038,921657197,4128825857],verge:[3341041673],
      canopy:[270109739,2551609431,3554291252]}
  },
  4:{ // Yodel Peaks
    road:0xb6d5e9,bank:0xe1f5ff,
    stone:[0x20345a,0x3c5784,0x5979a1,0x81a8cc,0xa6cbea,0xc0e2fd,0xe3f6ff,0xffffff],
    green:[0x092e4c,0x06565e,0x178477,0x7dbcca,0xc6f8ff,0xffd443,0xed3744,0xff7c18],
    pages:{trail:[1995392416,538013721],cliff:[2842059345,3608277189,3743800056,843423211,
      2890466638,799880104,3246429719],verge:[2747282125,3826585725],fir:[2936451834]}
  },
  5:{ // Cape Thor
    road:0x885640,bank:0x7fbb33,
    stone:[0x20243c,0x32304a,0x474568,0x63627b,0x827a89,0xbca7a1,0x89e2fc,0xd7faff],
    green:[0x123e3d,0x215937,0x45872f,0x83b434,0xbfd742,0xffdc52,0xff6725,0xffb620],
    pages:{trail:[2930505840,1478723818,2979434041],grass:[2549971411,2875533101,1803164820],
      cliff:[753796636,231403697],verge:[1885771212,2871601763,1050196116],ice:[134079668]}
  },
  6:{ // Tokyo Bullet
    road:0x283353,bank:0x495278,
    stone:[0x14132b,0x1d1d39,0x262646,0x3c3861,0x524576,0x7e5891,0xf18f7d,0xffecaa],
    green:[0x171f46,0x183a68,0x025491,0x00acd0,0x54faff,0xffdf70,0xff2472,0xff79ad],
    pages:{trail:[4130559248,1587946447],cliff:[2507240328],
      city:[1002134016,1430873114,564849912,1723552801,2181440154,484299159,1080034303,2050563544]}
  }
}
const tau=2*Math.PI
const limit=x=>Math.max(0,Math.min(255,x))|0
function tint(color,d){
  return limit((color>>16)+d)<<16|limit(((color>>8)&255)+d)<<8|limit((color&255)+d)
}
// All patterns tile in both axes. Build them once when the start packet
// arrives. Reflection probes see the same patterns as the main pass.
function patterns(track,def,texture,materials,retro){
  const snow=track===4,city=track===6
  const pages=materials([...def.stone,...def.green,0x49282a,0x744031,0xa5552a,0xf2a544,
    0x182437,0xfff5dc,0xf43736,0xffbd36,0x0d709d,0x00a9bb,0x13d5c7,0x64efdb,0xd8fff5,0xff8844,0x347771,0x16385b],!!retro)
  if(retro)return pages
  let seed=track+851
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5}
  pages[1]=texture((x,y)=>{
    const u=x/256,v=y/256,chip=noise()
    if(city){
      if(Math.abs(x-128)<4&&y>55&&y<201)return 0xc6f6ff
      return tint(def.road,chip*8+5*Math.sin(u*tau*2))
    }
    const rut=Math.abs(Math.abs(u-.5)-.23)
    const wheel=rut<.083?1:0
    const grit=chip>.484?16:chip<-.481?-14:0
    const side=8*Math.cos(u*tau)+4*Math.cos(v*tau*2)
    return tint(def.road,side+grit+chip*13-wheel*(snow?27:16)+(rut<.012?10:0))
  })
  pages.push(texture((x,y)=>{
    const pattern=((x>>4)+(y>>4)*5)%11
    return tint(def.bank,noise()*12+pattern*1.35+(track===5?Math.sin(y*tau/64)*9:0))
  }))
  pages.push(texture((x,y)=>{
    if(city){
      const col=x>>5,row=y>>5,j=x%32,k=y%32
      if(k<4||j<3)return 0x171633
      if(k>26)return (row===0||row===7)?def.green[col%3===0?6:4]:0x292c56
      if(j>27||k<7||(col*17+row*13)%7<2)return 0x23305b
      const light=[0xffb557,0xff647d,0x43f2ff,0x6872ff,0xffedac][(row+Math.floor(col/4))%5]
      return tint(light,16-k*1.7)
    }
    const u=(x+((y>>5)%2)*32)%64,v=y%32
    if(track===0)return tint(0xa85931,(v<3?-54:v<5?37:0)+noise()*12+8*Math.sin(v*.9+Math.sin(x*tau/256)))
    return tint(def.stone[3],u<3||v<3?-49:u<5||v<5?31:noise()*12+((x>>6)+(y>>5))%3*7)
  }))
  return pages
}

export function coursePack(track,{retro,texture,materials,tri,quad,point,move,mix,center,rock,fronds,palm,collect}){
  const def=courses[track]
  if(!def)return null
  const textures=patterns(track,def,texture,materials,retro)
  // Reserve the layers before any native pages arrive. The course may
  // stream additional pages while racing. Their offsets must stay fixed.
  const paths=new Map()
  if(!retro)for(const key of def.pages.grass??[]){
    paths.set(key,textures.length)
    textures.push(textures[3].slice())
  }
  const catalog=new Map(),pages=[]
  for(const [role,keys] of Object.entries(def.pages))for(const key of keys)catalog.set(key,role)
  let replaced=0,props=0
  function register(bytes,rgba){
    let h=0
    if(typeof bytes==='number')h=bytes
    else for(const n of bytes)h=Math.imul(h^n,16777619)>>>0
    const role=catalog.get(h),layer=paths.get(h)
    pages.push({role,layer})
    if(retro)return retro.register(h,role,rgba)
    if(layer!==undefined&&rgba){
      // Follow the real dirt/grass boundary through split paths. A repeating
      // stripe on every grass tile would invent roads on either side.
      const dst=textures[layer]
      for(let j=0;j<rgba.length;j+=4){
        // Smooth speckles inside the current tile without sampling other tiles.
        const x=(j>>2)&63,y=(j>>10)&63
        let r=0,g=0,b=0
        for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){
          const dx=Math.max(-x,Math.min(63-x,u)),dy=Math.max(-y,Math.min(63-y,v))
          const k=j+1024*dy+4*dx
          r+=rgba[k];g+=rgba[k+1];b+=rgba[k+2]
        }
        if(r>g*1.12&&r>b*1.12){
          const l=(r+g)/300
          dst[j]=track===3?202+l:153+l
          dst[j+1]=track===3?147+l:84+l
          dst[j+2]=track===3?65+l:39+l
        }
      }
    }
  }
  function pillar(out,p,height,r,taper,index,angle,sides=6){
    const peak=move(p,0,height,0)
    for(let i=0;i<sides;i++){
      const a=angle+i*tau/sides,b=a+tau/sides
      const u=point(peak,a,r*taper,0),v=point(peak,b,r*taper,0)
      quad(out,point(p,a,r,-3),point(p,b,r,-3),v,u,index,.76+.12*(i%3))
      if(taper)tri(out,peak,u,v,index+1)
    }
    return peak
  }
  function plant(out,p,size,angle,rand){
    props++
    const h=size*(2.5+rand()*1.7)
    if(track===0||track===4){
      const spruce=track===4
      pillar(out,p,h*.42,size*.14,.8,16,angle,5)
      for(let j=0;j<3;j++){
        const base=move(p,0,h*(.18+j*.21),0),r=size*(1-j*.2)
        pillar(out,base,.46*h,r,0,9+j,angle+j*.51)
        if(spruce)pillar(out,move(base,0,h*.09,0),h*.39,r*.82,0,5+j,angle+j*.51)
      }
    }else if(track===1){
      // Saguaro with unequal arms and a small red blossom.
      const r=size*.21
      pillar(out,p,h,r,.76,10,angle)
      for(let i=0;i<2;i++){
        const a=angle+i*Math.PI,elbow=move(p,0,h*(.31+.12*i),0)
        const end=point(elbow,a,size*.66,0)
        const bud=pillar(out,end,h*(.26+.08*i),r*.75,.87,10,a,5)
        for(let j=0;j<4;j++){
          const q=k=>point(elbow,a+1.57,Math.cos(k*1.57)*r,Math.sin(k*1.57)*r)
          const b=q(j),c=q(j+1)
          quad(out,b,c,point(c,a,size*.66,0),point(b,a,size*.66,0),9+j%2)
        }
        if(i)pillar(out,bud,6,r*.63,.8,14,a,5)
      }
    }else if(track===3){
      if(rand()<.4){
        const plinth=pillar(out,p,size*.33,size,.9,2,angle,4)
        const column=pillar(out,plinth,h*.57,size*.55,.95,3,angle,4)
        const cap=pillar(out,column,9,size*.8,1,1,angle,4)
        pillar(out,cap,4,size*.86,.92,6,angle,4)
        fronds(out,move(cap,0,6,0),size*.74,angle)
      }else if(rand()<.36)palm(out,p,h,angle)
      else{
        fronds(out,p,size*1.5,angle)
        for(let j=0;j<4;j++)pillar(out,point(p,angle+j*1.57,size*.35,0),size*(.35+rand()*.36),4,0,j%2?14:15,angle,4)
      }
    }else if(track===5){
      for(let j=0;j<3;j++){
        const base=point(p,angle+j*tau/3,size*.49,-2)
        const top=pillar(out,base,size*(.85+1.65*rand()),size*.58,.97,1+j%2,angle)
        pillar(out,top,4,size*.56,.98,10,angle)
      }
    }
  }
  function replace(data,f,out){
    const {role,layer}=pages[f[10]]??{},s=f[0]>>>16
    if(retro&&!retro.terrain(f,role))return false
    if(!role||s>=300||s===78&&role!=='canopy')return false
    const uv=[0,1,2].map(j=>[f[4+j*2]/256,f[5+j*2]/256])
    const [u,v]=center(uv),tile=(u>>6)+4*(v>>6)
    const pts=[1,2,3].map(j=>{
      const i=2+3*f[j]
      return [data[i],data[i+1],data[i+2]]
    })
    const [a,b,c]=pts,p=center(pts)
    const rise=Math.max(a[1],b[1],c[1])-Math.min(a[1],b[1],c[1])
    const area=Math.abs((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]))*.5
    let seed=(Math.imul(Math.floor(p[0]),28661)^Math.imul(Math.floor(p[2]),9721)^Math.imul(Math.floor(p[1]),3767))>>>0
    const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    rand()
    function paint(layer,kind,coords=uv){
      for(let i=0;i<3;i++){
        const [x,y]=coords[i]
        out.push(...pts[i],x,y,layer,0,0,s,kind,0,1)
      }
    }
    // Preserve the UV derivative across each source quad but give the entire
    // 256x256 page to one new pattern. No additional GPU resolution scale.
    const local=()=>uv.map(([x,y])=>[(x-(u>>6)*64-2)/60,(y-(v>>6)*64-2)/60])
    if(role==='trail'&&s<30){
      let coords=local()
      if(track===0&&tile===8&&u<12)coords=coords.map(([x,y])=>[(x*60+2)/9,y])
      if(track===4&&tile===14)coords=coords.map(([x,y])=>[y,x])
      if(track===5&&s%10===0)paint(1,65,coords)
      else if(track===6)paint(1,66,coords)
      else paint(1,61,coords)
    }else if(role==='bridge'&&s<30){
      paint(4,61,local())
    }else if(role==='grass'&&(s<30||track===5&&s===79&&(tile===2||tile===15))){
      // The meadow shortcuts and connecting dirt paths remain distinguishable.
      paint(layer,61,uv.map(([x,y])=>[x/256,y/256]))
    }else if(role==='stream'&&[6,26,131].includes(s)){
      paint(2,64,uv.map(()=>[.65,1]))
    }else if(role==='city'){
      if(s!==79&&s!==80)return false
      if(rise>92&&area<rise*rise*.33){
        if(tile===4||tile===3||tile>=8){
          // Leave direction markings and small shop signs on the original pages.
          if(Math.max(...pts.map(q=>Math.hypot(q[0]-p[0],q[2]-p[2])))<26)return false
          paint(4,68,local())
        }else return false
      }else if(rise<32&&area>1600){
        paint(3,69,local())
      }else return false
    }else if(track===0&&role==='fir'&&s===79&&tile===15&&(f[0]&255)===18){
      tri(out,a,b,c,8+Math.floor(rand()*3),1,50,.18)
    }else if(role==='fir'&&s===79&&(track===0?[3,12,13]:[0,1,2,3,4,5,6,7]).includes(tile)){
      const snow=track===4
      const shade=(snow&&tile<4?5:8)+Math.floor(rand()*3)
      tri(out,a,b,c,shade,1,50,.36)
    }else if(role==='canopy'&&s===78&&tile>=4&&tile<=7){
      // Keep a continuous textured canopy under the raised leaves.
      if(retro)retro.facets(out,pts,p,f,textures.length,rand)
      else tri(out,a,b,c,8)
      const crown=move(p,0,12,0)
      for(let j=0;j<3;j++){
        const tip=mix(crown,pts[j],.78)
        const ridge=move(mix(tip,crown,.49),0,17,0)
        for(const side of [1,2]){
          const edge=mix(ridge,pts[(j+side)%3],.34)
          const tone=side===1?10:8
          tri(out,crown,ridge,edge,tone,1,50,.32)
          tri(out,edge,ridge,tip,tone+1,1,50,.42)
        }
      }
    }else if(role==='canopy'&&s===79&&[9,10,11,14,15].includes(tile)){
      tri(out,a,b,c,8+Math.floor(rand()*4),1,50,.36)
      if(area>7000&&rise<55&&rand()<.25)fronds(out,move(p,0,4,0),43,rand()*tau)
    }else if((role==='cliff'||role==='verge'||role==='ice'||track===4&&role==='trail')&&[80,90,110,79].includes(s)){
      if(role==='verge'&&s===79&&(track!==4||tile!==14))return false
      if(role==='cliff'&&s===79)return false
      if(role==='ice'&&tile<2)return false
      const flat=area>rise*rise*.83
      const green=track===0&&flat||track===3&&(flat||tile===2||tile===3)||track===5&&flat&&role!=='ice'
      let base=green?9:flat?2:0
      if(track===0&&!flat&&rise<120)base=8
      if(track===1)base=flat?3:1
      if(track===4)base=flat?5:2
      if(role==='ice')base=5
      if(track===6)base=1
      const bulge=track===6?0:Math.min(14,Math.sqrt(area)*.13)
      const peak=move(p,0,retro?bulge*.55:bulge,0)
      if(track===6){
        if(retro)paint(textures.length+f[10],72,uv.map(([x,y])=>[x/256,y/256]))
        else tri(out,a,b,c,base+Math.floor(rand()*2),.9)
      }else{
        if(retro)retro.facets(out,pts,peak,f,textures.length,rand)
        else for(let j=0;j<3;j++){
          const shade=.91+rand()*.14,chip=base+Math.floor(rand()*3)
          tri(out,pts[j],pts[(j+1)%3],peak,chip,shade,track===1&&!flat?71:60)
        }
        if(flat&&area>3100&&s!==110&&role!=='ice'){
          const angle=rand()*tau,r=Math.min(36,Math.sqrt(area)*.21)
          if(area>5400&&rand()<.34)plant(out,peak,r,angle,rand)
          else if(rand()<.48)rock(out,peak,r,r*.75,angle,green)
        }
      }
    }else return false
    replaced++
    return true
  }
  function finish(){
    const n=props+collect()
    props=0
    return n
  }
  return {textures,offset:textures.length,register,replace,finish,get replaced(){return replaced}}
}
