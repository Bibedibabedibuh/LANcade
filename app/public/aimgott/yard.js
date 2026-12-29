// The camera looks down -Z. World units are metres, Y points down.
// Place the 3-D scenery in the browser compositor; keep the HUD screen-aligned.
import { DISTANCES, RADIUS, weapon } from './geometry.js'
import { neighbor } from './neighbors.js'
import { ITEMS, sizeOf } from './perks.js'
import { kasbah } from './kasbah.js'
import { buildLocation } from './locations.js'
import { skyFor, airlight, castBlock, castGunner } from './daylight.js'
import { ramp, oval } from './paint.js'

const U=72
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
// Generate grain once instead of reading every full-sized canvas back from the GPU.
let noiseTile
function makeNoise(){
  const tile=document.createElement('canvas')
  tile.width=383;tile.height=389
  const c=tile.getContext('2d'),image=c.createImageData(tile.width,tile.height)
  const pixels=image.data
  let seed=712
  for(let i=0;i<pixels.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0
    pixels[i]=pixels[i+1]=pixels[i+2]=seed>>>24
    pixels[i+3]=255
  }
  c.putImageData(image,0,0)
  return tile
}

function material(w,h,paint,grain=18) {
  const tile=document.createElement('canvas')
  tile.width=w;tile.height=h
  const c=tile.getContext('2d')
  c.save()
  paint(c,w,h)
  c.restore()
  noiseTile??=makeNoise()
  // Keep the transparent parts of foliage and roof silhouettes clear.
  c.save()
  c.globalCompositeOperation='source-atop'
  c.globalAlpha=grain/230
  c.fillStyle=c.createPattern(noiseTile,'repeat')
  c.fillRect(0,0,w,h)
  c.restore()
  return tile
}

function lightSurface(tile,horizontal,z,map){
  const c=tile.getContext('2d'),g=c.createLinearGradient(0,0,0,tile.height)
  g.addColorStop(0,horizontal?'#3e2e5229':'#ffe6b829')
  g.addColorStop(.52,'#909da900')
  g.addColorStop(.91,horizontal?'#13204127':'#14213821')
  g.addColorStop(1,horizontal?'#07172742':'#121b32a1')
  c.save()
  c.globalCompositeOperation='source-atop'
  rect(c,0,0,tile.width,tile.height,g)
  if(!horizontal)airlight(c,z,map)
  c.restore()
}

// A 3 cm offset keeps the soft contact patch clear of the paving.
function floorPosition(x,z){
  return 'translate3d('+x*U+'px,'+2.77*U+'px,'+(-z*U)+'px) rotateX(90deg) translate(-50%,-50%)'
}
function groundShadow(width=1.58,depth=.95){
  const node=document.createElement('div')
  node.className='groundShadow'
  node.style.width=width*U+'px'
  node.style.height=depth*U+'px'
  return node
}
function placeShadow(node,target){
  node.hidden=!target
  if(!target)return
  node.style.transform=floorPosition((target.x-.5)*2*target.depth,target.depth)
  const height=2.8-(target.y-.5)*1.125*target.depth
  node.style.setProperty('--cast',Math.max(0,Math.min(5,height))*U+'px')
}

function rect(c,x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h)
}
function bar(c,x,y,u,v,size,color){
  c.strokeStyle=color;c.lineWidth=size
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function shadow(c,x,y,w,h,top,bottom){
  const g=c.createLinearGradient(0,y,0,y+h)
  g.addColorStop(0,top);g.addColorStop(1,bottom)
  rect(c,x,y,w,h,g)
}
function print(c,x,y,size,txt,color){
  c.fillStyle=color;c.font='900 '+size+'px "Barlow Condensed",sans-serif'
  c.textAlign='center';c.fillText(txt,x,y)
}

function concrete(c,w,h){
  shadow(c,0,0,w,h,'#efd4ab','#ae967b')
  for(let x=0;x<w;x+=192){
    for(let y=0;y<h;y+=120){
      rect(c,x,y,191,119,'rgba(70,49,43,'+(Math.sin(x+y)+1)*.063+')')
      rect(c,x,y,192,1,'#563c2959'); rect(c,x,y,2,120,'#58483866')
      rect(c,x+2,y,1,120,'#fff6')
      for(const i of [14,177])for(const j of [16,104]){
        rect(c,x+i,y+j,3,4,'#291c1566')
        rect(c,x+i,y+j+4,3,2,'#fff7')
      }
    }
  }
  for(let i=0;i<1300;i++){
    const length=(1+Math.sin(73*i))*52
    rect(c,(i*403.73)%w,Math.floor(i*i%5)*120,2+(i%6),length,'#633b1908')
  }
  rect(c,0,h-128,w,128,'#314651e6')
  rect(c,0,h-146,w,11,'#eb9029')
  rect(c,0,0,w,10,'#614f41')
  rect(c,0,9,w,3,'#ffecb3')
  for(let i=0;i<=w;i+=576){
    rect(c,i-14,0,28,h,'#715842')
    rect(c,i-12,0,9,h,'#584134')
    rect(c,i-5,0,16,h,'#d3b48e')
    rect(c,i-5,0,3,h,'#ffdfa9')
    rect(c,i+14,0,32,h,'#312d343d')
  }
  for(let x=288;x<w;x+=576){
    print(c,x,296,194,String(1+Math.floor(x/576)).padStart(2,'0'),'#63493975')
    for(let i=-1;i<=1;i++)rect(c,x+34*i-12,325,24,7,'#78563ec7')
  }
  shadow(c,0,h*.74,w,h*.26,'#34251c00','#201b1aab')
  c.beginPath();c.moveTo(0,h);c.lineTo(w*.27,h);c.lineTo(0,0);c.fillStyle='#19273c65';c.fill()
}
function floor(c,w,h){
  rect(c,0,0,w,h,'#a9937a')
  for(let i=0;i<w;i+=128){
    rect(c,i,0,2,h,'#54423788')
    rect(c,i+2,0,1,h,'#fff6')
    rect(c,0,i,w,2,'#463c3366')
  }
  for(let i=0;i<600;i++){
    const x=(i*327.37)%w,y=(i*53.18)%h
    rect(c,x,y,2+i%13,2,'#4e33171c')
  }
  for(let i=-3;i<=3;i++){
    const x=w/2+96+i*192
    rect(c,x,0,5,h,'#ffde8a99')
    for(let y=80;y<h;y+=140)rect(c,x-4,y,13,5,'#fff3ca87')
  }
  for(let y=128;y<h;y+=256)rect(c,0,y,w,6,'#edd5a788')
  // Recessed drainage along the lane boundaries. Only use the near slab,
  // where these details remain large enough to resolve at a shallow angle.
  if(h===w)for(const x of [w/2-158,w/2+131]){
    rect(c,x,0,27,h,'#524537')
    for(let y=0;y<h;y+=65){
      rect(c,x+1,y,25,63,'#7c7970')
      rect(c,x+2,y,1,63,'#ded2ab')
      for(let j=7;j<58;j+=7){
        rect(c,x+5,y+j,17,4,'#212931')
        rect(c,x+5,y+j+4,17,1,'#c7b89c')
      }
    }
  }
  shadow(c,0,0,w,190,'#132338ac','#211e1400')
  c.beginPath();c.moveTo(0,h*.32);c.lineTo(w,h*.60);c.lineTo(w,h);c.lineTo(0,h)
  c.fillStyle='#16243586';c.fill()
}
function crate(c,w,h){
  rect(c,0,0,w,h,'#805028')
  for(let j=7;j<w;j+=24){
    rect(c,j,6,22,h-10,ramp(c,j,0,j+22,0,'#74401d',j%48<24?'#c08c4b':'#aa6436','#a26a36'))
    rect(c,j,6,3,h-10,'#d5a467')
    for(let k=0;k<7;k++)rect(c,j+2*k,13+(k*37+j)%80,1,77,'#57361536')
    const cy=34+(j*13)%86
    oval(c,j+12,cy,4,10,'#4e280c48')
    oval(c,j+12,cy,2,6,'#481c0b70')
  }
  bar(c,8,7,w-7,h-8,20,'#724727')
  bar(c,8,4,w-7,h-12,15,'#cb9057')
  bar(c,12,0,w-7,h-18,2,'#ffe1a0')
  bar(c,15,12,w-12,h-14,1,'#80482f')
  for(const z of [0,w-17]){
    rect(c,0,z,w,17,'#d69d64');rect(c,z,0,17,h,'#bb8048')
    rect(c,z,0,2,h,'#ffcb8b')
    for(const k of [0,h-17]){
      rect(c,z,k,17,17,ramp(c,z,k,z+15,k+16,'#bbb69d','#59616a','#25242b'))
      oval(c,z+8,k+8,4,4,'#282820')
      oval(c,z+8,k+7,2,2,'#c9b8a2')
    }
  }
  rect(c,w-64,26,38,19,'#372e23cb')
  print(c,w-45,40,12,'↑  ↑','#f4e3cb')
}
function cargo(c,w,h){
  rect(c,0,0,w,h,'#23575f')
  for(let x=14;x<w-20;x+=26){
    rect(c,x,12,21,h-25,ramp(c,x,0,x+21,0,'#142d39','#274855','#274855','#6c9fa0','#23575f'))
    rect(c,x,12,2,h-25,'#101f2a88')
  }
  for(const x of [0,w-11])rect(c,x,0,11,h,'#152e38')
  for(const y of [0,h-14])rect(c,0,y,w,5,'#609398')
  for(const x of [3,w-15]){
    for(let y=5;y<h;y+=32)oval(c,x+4,y,2,2,'#b3b8a9')
  }
  for(let i=0;i<64;i++){
    const x=(i*117.3)%w
    rect(c,x,6,2,i*i%26,'#d0814744')
    rect(c,x,h-15-i%5,i%9,3,'#da9a676e')
  }
  rect(c,w-103,23,76,45,'#0e242be0')
  print(c,w-65,41,12,'LNCU  42','#c9dad2')
  for(let i=0;i<24;i++)rect(c,w-96+i*2.6,48,1+i%2,11,'#bfb899')
  for(let x=14;x<w-32;x+=98)rect(c,x,h-22,27,6,'#ffb644')
  rect(c,25,30,75,28,'#d58c35')
  print(c,62,52,21,'AG 07','#192331')
  shadow(c,0,h*.5,w,h*.5,'#0e142000','#0c192894')
}
function skyline(c,w,h){
  for(let i=0;i<17;i++){
    const x=i*149,t=180+Math.sin(i*3.92)*56
    rect(c,x,t,184,h-t,ramp(c,x,t,x,h,i%2?'#b9aa92':'#8c938f','#7c8798'))
    rect(c,x,t,18,h-t,'#25385166')
    rect(c,x,t-5,183,6,'#59564f')
    for(let y=t+14;y<h;y+=36)for(let k=0;k<6;k++){
      rect(c,x+8+k*22,y,15,24,'#544f4a')
      rect(c,x+8+k*22,y,15,19,Math.sin(i+y+k*5)>.74?'#dac398':'#4a6276')
      rect(c,x+8+k*22,y,15,4,'#3446589a')
    }
    rect(c,x+22,t-24,31,20,'#7c8079')
    rect(c,x+92,t-72,2,72,'#3e4343')
  }
  // Trussed crane and its suspended inspection cabin.
  for(const x of [560,1810]){
    rect(c,x,25,30,h,'#99541c')
    rect(c,x,25,8,h,'#fdaf37')
    rect(c,x+41,25,16,h,'#d0801d')
    for(let y=40;y<h;y+=45)bar(c,x+21,y,x+51,y+45,8,'#a5611e')
  }
  for(const y of [23,73]){
    rect(c,320,y,1850,15,'#99471a');rect(c,320,y,1850,8,'#ffb32e')
  }
  for(let x=326;x<2130;x+=60){
    bar(c,x,32,x+46,76,8,'#bc6c1a')
    bar(c,x+2,32,x+47,74,3,'#ffb94b')
    rect(c,x,5,3,20,'#72431b')
  }
  rect(c,324,5,1806,3,'#be8425')
  bar(c,580,80,725,224,6,'#7c5125')
  bar(c,1840,80,1695,224,6,'#7c5125')
  rect(c,1450,86,120,40,'#b97112');rect(c,1484,90,80,24,'#393c3e')
  for(const x of [1462,1478])rect(c,x,105,3,95,'#463b32')
  rect(c,1457,195,27,17,'#cc771a')
  for(let x=0;x<w;x+=52)rect(c,x,h-81,4,81,'#545450')
  for(const y of [h-81,h-62])rect(c,0,y,w,3,'#484749')
}

// The long lanes share the foreground with the pistol lane. Draw a loading dock
// and a more distant row of roofs for the two different sight lines.
function depot(c,w,h,far){
  const count=far?10:5, width=w/count
  for(let i=0;i<count;i++){
    c.save()
    c.translate(i*width,0)
    const roof=far?[171,82,140,126,60,106,182,89,130,160][i]:60
    const base=far?['#afa99f','#ccb998','#798891','#b3bab9'][i%4]:'#ddbe8f'
    // Rooftop ventilation, antennas and painted metal coping.
    rect(c,30,roof-25,58,25,'#4c575c')
    rect(c,31,roof-25,43,22,'#acaca4')
    for(let n=0;n<4;n++)rect(c,36,roof-20+4*n,33,2,'#374f5d')
    for(let j=0;j<2;j++){
      const x=width-45-j*14
      rect(c,x,roof-39+j*11,7,48,'#46545a')
      rect(c,x-1,roof-40+j*11,9,3,'#ccc7ae')
    }
    rect(c,0,roof,width+1,h-roof,base)
    rect(c,0,roof,width*.085,h-roof,'#30405552')
    rect(c,-1,roof,width+2,9,'#35424a')
    rect(c,0,roof+9,width,8,'#2d374057')
    for(let y=roof+32;y<h-128;y+=76){
      const windows=far?4:6,gap=(width-64)/windows
      for(let j=0;j<windows;j++){
        const x=34+j*gap
        rect(c,x,y,gap-8,43,'#30424b')
        rect(c,x+2,y+5,gap-12,32,(i+j+y)%5?'#527485':'#ad977a')
        rect(c,x+4,y+6,gap-14,6,'#a2bdc7a6')
        rect(c,x+gap*.5-5,y,3,41,'#263947')
        rect(c,x-2,y+43,gap-4,2,'#ece2c3')
        rect(c,x,y+45,gap-8,4,'#42352044')
      }
      rect(c,0,y+60,width,2,'#5951475c')
    }
    rect(c,width-17,roof,5,h-roof,'#59656a')
    rect(c,width-16,roof,2,h-roof,'#ebc495')
    const door=far?116:150
    rect(c,0,h-door,width,door,'#3a545f')
    rect(c,0,h-door,width,5,'#ffb341')
    rect(c,width*.22,h-door+16,width*.56,door,'#1c3440')
    shadow(c,width*.24,h-door+21,width*.52,door,'#365465','#78868e')
    for(let y=h-door+28;y<h;y+=8)rect(c,width*.24,y,width*.52,2,'#16304072')
    print(c,width*.5,h-door+78,50,(far?'C':'B')+(i+1),'#c4c6b7')
    for(const x of [.15,.85]){
      rect(c,width*x,h-48,9,48,'#ffbb39')
      for(let j=0;j<3;j++)rect(c,width*x,h-12-j*14,9,5,'#192e33')
    }
    c.restore()
  }
  shadow(c,0,h-80,w,80,'#12243000','#12243088')
}

function markerBoard(c,w,h,metres){
  rect(c,0,0,w,h,'#23313a')
  rect(c,0,0,12,h,'#ffb12b')
  rect(c,15,0,3,h,'#ffb12b')
  print(c,w*.54,h*.78,h*.78,metres+' m','#fff2c9')
}

export class Yard {
  constructor(camera){
    this.camera=camera
    this.disc=document.createElement('div')
    this.extra=document.createElement('div')
    this.discShadow=groundShadow()
    this.extraShadow=groundShadow()
    this.extra.id='extra'
    this.extra.hidden=true
    this.disc.id='disc'
    this.disc.hidden=true
    this.disc.style.width=this.disc.style.height=2*RADIUS*U+'px'
    const lit=new WeakSet()
    const face=(plane,w,h,x,y,z,rotate='',shade=1)=>{
      // Reused yard panels must not darken on each weapon change.
      if(!plane.className&&!lit.has(plane)){
        lightSurface(plane,rotate.startsWith('rotateX'),z,this.map)
        lit.add(plane)
      }
      plane.style.width=w*U+'px';plane.style.height=h*U+'px'
      plane.style.transform='translate3d('+x*U+'px,'+y*U+'px,'+(-z*U)+'px) '+rotate+' translate(-50%,-50%)'
      if(shade!==1)plane.style.filter='brightness('+shade+')'
      camera.append(plane)
      return plane
    }
    const surface=(width,height,fn)=>material(width,height,fn,24)
    const box=(dir,x,y,z,w,h,d,paint)=>{
      const turn='rotateY('+(-90*dir)+'deg)'
      const image=()=>paint===crate?surface(160,160,paint):surface(392,184,paint)
      face(image(),w,h,dir*x,y,z-d/2,'',.95)
      face(image(),d,h,dir*(x-w/2),y,z,turn,dir<0?.65:1.04)
      face(image(),w,d,dir*x,y-h/2,z,'rotateX(90deg)',1.17)
    }
    const crateBox=(...args)=>box(...args,crate)
    // Both lanes share the scenery's projection, including pitch and recoil.
    // Narrow views place the lanes below the targets instead of beside them.
    const lanes=[]
    this.placePlayers=(players,id,aspect)=>{
      const layout=aspect>=1.74?'wide':aspect<.76?'portrait':'compact'
      let i=0
      for(const player of players){
        if(player.id===id||player.dnf)continue
        const lane=i++,dir=lane===0?-1:1
        const gun=weapon(this.stage,player.side)
        const prev=lanes[lane]
        if(!prev||prev.side!==player.side||prev.gun!==gun||prev.layout!==layout){
          prev?.sprite.remove()
          prev?.shadow.remove()
          const sprite=neighbor(player.side,gun,lane)
          sprite.className='neighbor'
          const [x,z,height]=layout==='wide'?[5.52,6.6,3.25]:
            layout==='portrait'?[1.98,3.8,2.18]:[3.65,6.6,1.8]
          const turn='rotateY('+(-dir*Math.atan2(x,z))+'rad) scaleX('+(-dir)+')'
          const shadow=groundShadow(height*.75,height*.45)
          shadow.classList.add('laneShadow')
          if(sky)shadow.append(castGunner(sprite,dir,Math.atan2(x,z)))
          shadow.style.transform=floorPosition(dir*(x+.13),z)
          camera.append(shadow)
          face(sprite,height*sprite.width/sprite.height,height,dir*x,2.8-height/2,z,turn)
          lanes[lane]={sprite,shadow,side:player.side,gun,layout}
        }
        if(i===2)break
      }
      while(lanes.length>i){
        const {sprite,shadow}=lanes.pop()
        sprite.remove()
        shadow.remove()
      }
    }
    let scene,sky
    this.open=(stage,map)=>{
      camera.replaceChildren()
      lanes.length=0
      if(map!==this.map||map!=='yard'&&stage!==this.stage){
        if(map!==this.map)sky=skyFor(map)
        this.map=map
        if(map==='yard')scene=industrial()
        else if(map==='kasbah')scene=kasbah(face,material,crateBox,stage)
        else scene=buildLocation(map,face,material,stage)
      }
      scene(stage)
      // Keep the layout box small enough for compositor texture limits.
      if(sky)face(sky,25,225/32,0,-97.5,200,'scale(32)')
      // Keep the near distance board outside the entire target envelope.
      if(stage>1)for(const dir of [-1,1]){
        const d=DISTANCES[stage].at(dir===-1?0:-1)
        const size=d*.037
        const board=material(180,80,(c,w,h)=>markerBoard(c,w,h,d),9)
        board.className='distanceBoard'
        // The end board can sit inside the lane just behind the last plate.
        face(board,2.25*size,size,dir*d*(dir<0?.701:.61),2.8-size/2,dir<0?d:d+.8)
      }
      camera.append(this.discShadow,this.extraShadow,this.disc,this.extra)
      this.stage=stage
    }
    function industrial(){
      const paving=surface(1536,1536,floor)
      face(paving,36,36,0,2.8,9,'rotateX(90deg)')
      for(const dir of [-1,1]){
        castBlock(paving,36,9,dir*11.9,10,3,7,7.6)
        castBlock(paving,36,9,dir*8.9,9,2.45,2.45,dir===1?4.9:2.45)
        castBlock(paving,36,9,dir*7.7,6.8,1.7,1.7,1.7)
        box(dir,11.9,.85,10,3,3.8,7,cargo)
        box(dir,11.9,-2.96,10,3,3.8,7,cargo)
        box(dir,8.9,1.56,9,2.45,2.45,2.45,crate)
        box(dir,7.7,1.95,6.8,1.7,1.7,1.7,crate)
        if(dir===1)box(dir,8.9,-.9,9,2.45,2.45,2.45,crate)
      }
      // Cache the existing heavy textures across rounds. The near wall and
      // foreground containers never sit between the player and a distant plate.
      const wall=surface(2304,600,concrete),sky=surface(2400,384,skyline)
      const sides=[surface(2304,600,concrete),surface(2304,600,concrete)]
      const fixed=[...camera.children]
      const depots=new Map()
      let extension
      return stage=>{
        camera.replaceChildren(...fixed)
        const far=stage===3
        if(stage===1){
          face(wall,27,8.5,0,-1.45,22)
          face(sky,48,7.68,0,-9.2,25)
        }else{
          const end=DISTANCES[stage].at(-1)+6
          const rise=far?40:15
          extension??=surface(1536,1024,floor)
          face(extension,end*2,end-23,0,2.82,(end+23)/2,'rotateX(90deg)')
          if(!depots.has(stage))depots.set(stage,
            material(far?3072:2048,far?720:480,(c,w,h)=>depot(c,w,h,far),13))
          face(depots.get(stage),end*1.72,rise,0,2.8-rise/2,end)
          face(sky,end*2.7,end*.47,0,-end*.26,end*1.2)
        }
        for(const [i,dir] of [-1,1].entries()){
          const turn='rotateY('+(-90*dir)+'deg)'
          face(sides[i],stage===1?34:29,8.5,dir*13.5,-1.45,stage===1?5:1.5,turn,dir===-1?.8:1)
          if(stage===1){
            box(dir,5.3,1.5,19.5,5.9,2.6,2.8,cargo)
            box(dir,2.1,1.9,20.2,1.8,1.8,1.8,crate)
          }
        }
      }
    }
  }
  show(t,stage,map='yard',extra=null,scale=1,preview=null){
    if(this.stage!==stage||map!==this.map)this.open(stage,map)
    if(extra!==this.item){
      this.extra.hidden=!extra
      placeShadow(this.extraShadow,extra)
      if(extra){
        if(extra.id!==this.item?.id){
          const item=ITEMS[extra.kind]
          this.extra.dataset.kind=extra.kind
          this.extra.style.setProperty('--item',item.color)
          this.extra.textContent=extra.kind==='skull'?'':item.symbol
          this.extra.style.setProperty('--stand',(2.8-(extra.y-.5)*1.125*extra.depth)*U+'px')
          this.extra.style.width=this.extra.style.height=2*RADIUS*U*sizeOf(extra)+'px'
        }
        this.extra.style.transform=placement(extra)
      }
      this.item=extra
    }
    if(!t&&preview)t=preview
    const ghost=!!t&&t===preview
    if(this.scale===scale&&this.ghost===ghost&&t?.id===this.target?.id&&t?.x===this.target?.x&&
       t?.y===this.target?.y&&t?.depth===this.target?.depth)return
    this.ghost=ghost
    this.disc.classList.toggle('preview',ghost)
    if(this.scale!==scale){
      this.scale=scale
      this.disc.style.width=this.disc.style.height=2*RADIUS*U*scale+'px'
    }
    this.target=t
    this.disc.hidden=!t
    placeShadow(this.discShadow,ghost?null:t)
    if(!t)return
    const y=(t.y-.5)*1.125*t.depth
    this.disc.style.transform=placement(t)
    if(y!==this.standY){
      this.disc.style.setProperty('--stand',(2.8-y)*U+'px')
      this.standY=y
    }
  }
}

function placement(t){
  const d=t.depth*U
  return 'translate3d('+(t.x-.5)*2*d+'px,'+(t.y-.5)*1.125*d+'px,'+(-d)+'px) translate(-50%,-50%)'
}

// The inverse camera rotation yields a ray independent of DPI, zoom and aspect ratio.
export function ray(yaw,pitch,x=0,y=0){
  const down=Math.sin(pitch)+y*Math.cos(pitch)
  const front=Math.cos(pitch)-y*Math.sin(pitch)
  const right=x*Math.cos(yaw)+front*Math.sin(yaw)
  const depth=front*Math.cos(yaw)-x*Math.sin(yaw)
  if(depth<=0)return {x:0,y:0}
  return {x:clamp(.5+right/(2*depth),0,1),y:clamp(.5+down/(1.125*depth),0,1)}
}
