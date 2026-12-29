// Height comes only from the unpainted material. Stencils, lighting and
// contact shadows must not turn into bumps when a muzzle flash goes off.
export function relief(c,strength,finish){
  const {width:w,height:h}=c
  const src=c.getContext('2d').getImageData(0,0,w,h).data
  const out=new Uint8Array(src.length)
  for(let y=0;y<h;y++){
    const row=y*w*4,up=((y+h-1)%h)*w*4,down=((y+1)%h)*w*4
    for(let x=0;x<w;x++){
      const u=x*4,i=row+u
      const dx=(src[row+(x?u-4:w*4-4)]-src[row+(x<w-1?u+4:0)])*strength
      const dy=(src[down+u]-src[up+u])*strength
      const f=127/Math.sqrt(1+dx*dx+dy*dy)
      out[i]=128+dx*f;out[i+1]=128+dy*f;out[i+2]=128+f
      out[i+3]=finish?finish[y*w+x]:255
    }
  }
  return out
}

// Alpha of the floor normal map carries specular response. The upper
// band is reserved for the canals. Decks overwrite it just like the albedo.
const finishes=[34,58,14,30,87,159,138,27,19,6,43,32,5,65,112,21]
export function floorFinish(w,h,scale){
  const data=new Uint8Array(w*h)
  return {data,paint(id,x,y,width,height,water=false){
    const left=Math.max(0,Math.round(x*scale)),right=Math.min(w,Math.round((x+width)*scale))
    const end=Math.min(h,Math.round((y+height)*scale))
    if(right<=left)return
    for(let j=Math.max(0,Math.round(y*scale));j<end;j++)
      data.fill(water?255:finishes[id],j*w+left,j*w+right)
  }}
}

// Bake a penumbra in ground units. A single path per band keeps joining
// walls from stacking dark patches. Doors and breakable props stay dynamic.
export function contactShade(m,p){
  const solids=m.beams.filter((_,i)=>i<m.wallCount||i>=m.beams.length-m.features.length)
  p.save()
  p.fillStyle='#100f1c'
  for(const [spread,weight] of [[1.24,.043],[.88,.054],[.61,.067],[.4,.079],[.24,.105],[.125,.19],[.058,.29]]){
    p.globalAlpha=weight
    p.beginPath()
    for(const [x,y,w,d] of solids)
      p.roundRect(x-w/2-spread,y-d/2-spread,w+2*spread,d+2*spread,spread)
    p.fill()
  }
  p.restore()
}

// Overlay several scales of mineral mottling and wear, fixed to the map.
// Low frequencies break the repeating atlas pattern on long sight lines.
export function weathering(m,p){
  let seed=533*m.name.length+m.name.charCodeAt(0)
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  const interior=['Headquarters','Airlift'].includes(m.name)
  const metal=['Reactor','Warehouse','Freight'].includes(m.name)
  const sand=m.name==='Sandstorm'
  const c=document.createElement('canvas')
  c.width=c.height=256
  const ctx=c.getContext('2d'),img=ctx.createImageData(256,256)
  for(let j=0;j<img.data.length;j+=4){
    const value=24+random()*207
    img.data[j]=value;img.data[j+1]=value;img.data[j+2]=value;img.data[j+3]=255
  }
  ctx.putImageData(img,0,0)
  p.save()
  p.globalCompositeOperation='soft-light'
  for(const [size,weight] of [[256,.26],[112,.22],[25,.2],[9,.36]]){
    p.globalAlpha=weight*(interior?.37:metal?.8:.88)
    for(let y=-7;y<m.H+6;y+=size)for(let x=-7;x<m.W+6;x+=size)p.drawImage(c,x,y,size,size)
  }
  p.globalAlpha=1
  p.globalCompositeOperation='source-over'
  for(const [x,y,w,d] of m.beams){
    for(let i=0;i<Math.ceil((w+d)*1.6);i++){
      const side=random()<.5?1:-1,across=random()<.5
      const r=random()**2*.95
      const u=x+(across?(random()-.5)*w:side*(w/2+r))
      const v=y+(across?side*(d/2+r):(random()-.5)*d)
      p.fillStyle=interior?'#181c2519':metal?'#53291233':sand?'#ffc47547':'#191a0f35'
      p.beginPath()
      p.ellipse(u,v,.07+random()*.35,.016+random()*.077,across?.13:1.55,0,Math.PI*2);p.fill()
    }
  }
  p.restore()
}

// Each aperture describes a bank of windows or roof lights in design units.
// The same baked field lights the ground and supplies a local tint for rigs.
const windows={
  Sandstorm:[[6,8,7,3,.44,4],[32,6,6,5,.6,5],[41,3,7,5,.52,3],[40,18,6,5,.41,4]],
  Bellavista:[[12,9,7,6,-.41,4],[33,3,9,6,-.41,5],[41,17,7,6,-.41,3]],
  Reactor:[[9,6,9,5,.35,5],[23,7,8,5,.35,5],[35,5,11,7,.35,6],[32,16,12,6,.35,6]],
  'Lost Temple':[[7,11,5,6,.56,4],[21,12,7,4,.56,4],[36,5,7,6,.56,4],[38,17,7,6,.56,4]],
  Freight:[[7,6,12,4,.62,6],[25,11,10,3,.62,5],[35,6,12,4,.62,6],[31,16,12,3,.62,6]],
  Warehouse:[[9,8,9,7,-.48,4],[23,4,11,7,-.48,5],[32,8,12,9,-.48,5],[36,17,12,7,-.48,5]],
  Headquarters:[[8,3,10,6,.49,5],[22,3,10,5,.49,5],[42,3,9,6,.49,5],[42,18,9,6,.49,5],[22,20,10,5,.49,5]],
  Mercato:[[5,9,9,5,-.4,5],[21,5,8,6,-.4,4],[31,7,9,6,-.4,5],[39,16,8,6,-.4,4]],
  Airlift:[[3,6,10,4,.5,4],[23.6,9,25.5,4,.24,16],[24,15,25.5,4,.24,16],[32,20,12,5,.5,6]],
  Homestead:[[6,9,9,6,.46,4],[26,8,7,6,.46,4],[35,5,9,8,.46,4],[39,16,9,7,.46,4]]
}
const palettes={
  Sandstorm:['#ffda88','#583a22',.31],Bellavista:['#fff1c6','#663724',.24],
  Reactor:['#9cdbfc','#153854',.4],'Lost Temple':['#e6faaa','#2d4221',.33],
  Freight:['#ffd485','#592f18',.29],Warehouse:['#ffe0a6','#20273c',.48],
  Headquarters:['#add9ff','#183353',.46],Mercato:['#ffe9b0','#592d1d',.29],
  Airlift:['#c9eeff','#192740',.43],Homestead:['#ffd28a','#412a21',.37]
}
export function partitionLights(x,y,w,d,a,visit){
  if(w<=1.65)return
  const count=Math.ceil(w/6)
  for(let j=0;j<count;j++){
    const u=x+w*((j+.5)/count-.5)
    visit(u,y+d/2,u>42*a,w/count)
  }
}
export function localLight(m){
  const c=document.createElement('canvas'),k=12
  c.width=m.W*k;c.height=m.H*k
  const p=c.getContext('2d'),a=m.W/56,b=m.H/28
  const [ink,shade,power]=palettes[m.name]
  p.scale(k*a,k*b)
  p.fillStyle='#808080';p.fillRect(0,0,56,28)
  function pool(x,y,r,tint,weight){
    const g=p.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,tint);g.addColorStop(1,tint+'00')
    p.globalAlpha=weight;p.fillStyle=g;p.fillRect(x-r,y-r,2*r,2*r)
  }
  for(const [x,y,w,d] of m.beams.slice(0,m.wallCount)){
    pool(x/a,y/b,Math.min(5,1.8+w/a*.28+d/b*.28),shade,.57)
  }
  // Match the wall fixtures modelled by partition(), including the warmer
  // meeting wing. Their spill also tints uniforms passing underneath.
  if(m.name==='Headquarters')m.beams.slice(0,28).forEach(([x,y,w,d],i)=>{
    if(i===14)return // reception desk
    partitionLights(x,y,w,d,a,(u,v,warm)=>{
      p.save();p.translate(u/a,v/b);p.scale(1.46,1)
      pool(0,.35,1.05,warm?'#ffc269':'#99deff',.62)
      p.restore()
    })
  })
  for(const [x,y,w,d,slant,n] of windows[m.name]){
    const cell=w/n
    pool(x+w/2,y+d*.42,w*.59,ink,.33)
    p.save()
    p.transform(1,0,slant,1,x,y)
    const g=p.createLinearGradient(0,0,0,d)
    g.addColorStop(0,ink+'68');g.addColorStop(.24,ink);g.addColorStop(.69,ink+'a0');g.addColorStop(1,ink+'00')
    p.fillStyle=g;p.globalAlpha=power*1.35
    for(let i=0;i<n;i++){
      p.fillRect(i*cell+.05,0,cell-.14,d*.31)
      p.fillRect(i*cell+.05,d*.31+.09,cell-.14,d*.69-.09)
    }
    p.restore()
  }
  // Irregular canopy shadows fall over the courts and the orchard.
  const foliage={
    Sandstorm:[[13,13],[25,15],[37,10],[40,23]],
    Mercato:[[18,8],[24,17],[34,11],[43,22]],
    Bellavista:[[18,6],[27,14],[38,6],[45,22]],
    Homestead:[[7,10],[17,15],[25,8],[31,21]],
    'Lost Temple':[[13,9],[18,21],[33,7],[37,17],[42,8],[43,23]]
  }
  for(const [x,y] of foliage[m.name]??[]){
    pool(x,y,3.8,'#202940',.32)
    p.fillStyle='#19273c';p.globalAlpha=.22
    for(let i=0;i<64;i++){
      const theta=i*2.399,r=Math.sqrt(i)*.314,angle=theta+.8*Math.sin(i*9.4)
      p.beginPath()
      p.ellipse(x+Math.cos(theta)*r,y+Math.sin(theta)*r*.72,.46+.24*Math.cos(i),.134,angle,0,Math.PI*2)
      p.fill()
    }
  }
  for(const [x,y] of m.doors)pool(x/a,y/b+.42,1.92,ink,.37)
  if(m.name==='Headquarters')for(const y of [5,8,19,23])for(const x of [44,49])pool(x,y,2.95,'#ffb268',.53)
  if(m.name==='Warehouse'||m.name==='Reactor')for(const y of [6,21])for(const x of [30,45])pool(x,y,4.4,m.name==='Reactor'?'#6acbfa':'#ffb673',.57)
  const data=p.getImageData(0,0,c.width,c.height).data
  return {
    bake(ctx){
      ctx.save();ctx.globalCompositeOperation='overlay';ctx.globalAlpha=.94
      ctx.drawImage(c,0,0,m.W,m.H);ctx.restore()
    },
    sample(x,y,color){
      // Bilinear sampling prevents visible jumps when crossing light bars.
      const u=Math.min(c.width-2,Math.max(0,x*k-.5)),v=Math.min(c.height-2,Math.max(0,y*k-.5))
      const ix=u|0,iy=v|0,t=u-ix,s=v-iy,i=(iy*c.width+ix)*4
      function channel(offset){
        const j=i+offset,l=j+c.width*4
        const n=(data[j]*(1-t)+data[j+4]*t)*(1-s)+(data[l]*(1-t)+data[l+4]*t)*s
        return 1+(n-128)*.0042
      }
      color.setRGB(channel(0),channel(1),channel(2))
    }
  }
}
