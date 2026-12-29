import { DISTANCES } from './geometry.js'
import { castBlock } from './daylight.js'

// Original sandstone courtyard. Bake the stonework, worn plaster and shadows
// once. Distance changes only reposition the planes beyond the firing lanes.
function rect(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function polygon(c,color,...points){
  c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.fillStyle=color
  c.fill()
}
function fade(c,w,h,start,end){
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,start)
  g.addColorStop(1,end)
  rect(c,0,0,w,h,g)
}
function stone(c,w,h,size=36){
  let seed=831
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  rect(c,0,0,w,h,'#cc985d')
  for(let y=0;y<h;y+=size){
    for(let x=-rand()*size*2;x<w;){
      const length=(1.35+rand()*1.7)*size
      rect(c,x,y,length-1,size-1,'hsl('+(32+rand()*6)+' 64% '+(66+rand()*13)+'%)')
      rect(c,x,y,length-1,2,'#ffffcb55')
      rect(c,x+1,y+size-3,length-2,2,'#95502b35')
      x+=length
    }
  }
  // Layer noise at several scales so masonry remains textured under the scope.
  for(const scale of [68,17,5]){
    const tile=document.createElement('canvas')
    tile.width=Math.ceil(w/scale);tile.height=Math.ceil(h/scale)
    const brush=tile.getContext('2d')
    // Keep the original column-first seed order, but submit each layer in one pass.
    const image=brush.createImageData(tile.width,tile.height)
    const pixels=image.data
    for(let i=0;i<tile.width;i++)for(let j=0;j<tile.height;j++){
      const offset=4*(j*tile.width+i),dark=rand()<.5
      pixels[offset]=dark?121:255
      pixels[offset+1]=dark?65:238
      pixels[offset+2]=dark?34:177
      pixels[offset+3]=255
    }
    brush.putImageData(image,0,0)
    c.globalAlpha=scale===68?.24:.12
    c.drawImage(tile,0,0,w,h)
  }
  c.globalAlpha=1
  fade(c,w,h,'#fff5b822','#702d1259')
}
function cornice(c,w,y){
  rect(c,0,y,w,42,'#79472e')
  rect(c,0,y+3,w,31,'#255457')
  for(let x=0;x<w;x+=32){
    polygon(c,'#f3ca7e',x,18+y,x+16,y+4,x+32,y+18,x+16,y+33)
    polygon(c,'#277e7c',x+6,18+y,x+16,y+9,x+26,y+18,x+16,y+28)
  }
  rect(c,0,y+37,w,6,'#ffe8ae')
  rect(c,0,y+43,w,8,'#592d1c66')
}
function facade(c,w,h){
  stone(c,w,h)
  rect(c,0,0,w,8,'#ffe0a2')
  rect(c,0,12,w,16,'#75401e66')
  cornice(c,w,62)
  for(let x=55;x<w-32;x+=98){
    rect(c,x-4,164,50,100,'#f7d097')
    rect(c,x,166,43,92,'#8e562e')
    rect(c,x+6,166,37,85,'#322322')
    for(let i=1;i<4;i++)rect(c,x+10*i,170,3,86,'#131517')
    rect(c,x-9,261,64,5,'#ffdea4')
    polygon(c,'#64382377',x-9,266,x+55,266,x+42,284,x-24,284)
  }
  rect(c,0,h-82,w,82,'#683e2944')
  rect(c,0,h-87,w,5,'#f5c27b')
  polygon(c,'#43283b47',0,h*.53,w*.26,h*.71,w*.36,h*.67,w,h*.88,w,h,0,h)
}
function arch(c,x,y,r,h){
  c.beginPath()
  c.arc(x,y,r,Math.PI,2*Math.PI)
  c.lineTo(x+r,h);c.lineTo(x-r,h)
  c.closePath()
}
function gate(c,w,h){
  stone(c,w,h,32)
  cornice(c,w,26)
  const x=w/2,y=411,r=208
  for(let i=0;i<21;i++){
    const a=Math.PI*(1+i/21),b=a+Math.PI/21-.005
    c.beginPath()
    c.arc(x,y,r+(i===10?74:58),a,b)
    c.arc(x,y,r,b,a,true)
    c.fillStyle=i%2?'#ab683c':'#f9d597'
    c.fill()
  }
  for(const dx of [x-r-58,x+r]){
    for(let j=0;j<10;j++)rect(c,dx,y+j*44,58,43,j%2?'#ca925f':'#ebbf7e')
    rect(c,dx-8,y-7,74,24,'#784326')
    rect(c,dx-8,y-7,74,12,'#ffe1a3')
  }
  for(let i=0;i<w;i+=80){
    polygon(c,'#6e371f80',i+19,106,i+50,106,i+30,135,i,135)
    rect(c,i+19,88,31,24,'#523722')
    rect(c,i+19,88,31,5,'#916949')
  }
  c.globalCompositeOperation='destination-out'
  arch(c,x,y,r,h);c.fill()
}
function doors(c,w,h){
  rect(c,0,0,w,h,'#241919')
  for(let x=0;x<w;x+=32){
    rect(c,x,0,30,h,'hsl(24 45% '+(32+Math.sin(x)*4)+'%)')
    for(let i=0;i<8;i++)rect(c,x+4*i,0,1,h,'#411e1766')
  }
  for(let y=128;y<h;y+=146){
    rect(c,0,y,w,26,'#362825')
    rect(c,0,y,w,3,'#997451')
    for(let x=15;x<w;x+=32)rect(c,x,y+9,6,6,'#cb9a63')
  }
  rect(c,w/2-5,0,10,h,'#1b1114')
  for(const x of [w/2-45,w/2+45]){
    rect(c,x-10,h*.62,20,22,'#1c181b')
    c.beginPath();c.arc(x,h*.62+25,17,0,2*Math.PI)
    c.lineWidth=7;c.strokeStyle='#c59757';c.stroke()
  }
  fade(c,w,h,'#160d1afa','#24162811')
  polygon(c,'#160f20a8',0,0,w,0,w,h*.42,0,h*.85)
}
function skyline(c,w,h){
  for(let i=0;i<19;i++){
    const x=i*112,y=255+Math.sin(i*17)*65
    rect(c,x,y,120,h,'#dca362')
    rect(c,x,y,120,7,'#ffdfa1')
    rect(c,x,y+7,27,h,'#b67a46')
    for(let j=0;j<3;j++)rect(c,x+39+23*j,y+26,10,26,'#794831')
  }
  for(const x of [556,1380]){
    const y=x===556?132:197
    c.save();c.translate(x,y)
    rect(c,-76,0,152,290,'#e8b673')
    rect(c,-76,0,46,290,'#b27747')
    rect(c,-85,0,170,13,'#fff0af')
    rect(c,-85,13,170,7,'#7b4928')
    for(let i=-2;i<=2;i++)rect(c,i*27-6,32,12,48,'#65412c')
    rect(c,-2,-124,4,50,'#745027')
    rect(c,-6,-107,12,12,'#efaa34')
    const g=c.createLinearGradient(-84,0,84,0)
    g.addColorStop(0,'#1a3943');g.addColorStop(.7,'#36a49b');g.addColorStop(1,'#b5dfb2')
    c.fillStyle=g
    c.beginPath();c.moveTo(-81,0);c.bezierCurveTo(-88,-61,-23,-72,0,-94)
    c.bezierCurveTo(23,-72,88,-61,81,0);c.fill()
    for(let i=-5;i<=5;i++){
      c.beginPath();c.moveTo(0,-94);c.quadraticCurveTo(i*17,-51,i*15,0)
      c.lineWidth=2;c.strokeStyle='#ffd97888';c.stroke()
    }
    rect(c,-81,-12,162,9,'#ffca57')
    c.restore()
  }
}
function palm(c,w,h){
  polygon(c,'#623e28',178,h,215,132,236,132,220,h)
  for(let i=0;i<(h-134)/19;i++)rect(c,215-i,134+i*19,21+i*.42,8,'#a07142')
  c.translate(226,148)
  for(let i=0;i<17;i++){
    c.save()
    c.scale(i%2?-1:1,1)
    c.rotate(-1.18+(i*7%17)*.128)
    const length=150+61*Math.sin(i*5)
    const color=['#474923','#66712b','#293e22','#879035'][i%4]
    for(let x=0;x<length;x+=3){
      const u=x/length,y=length*(u*u*.79-u*.55)
      const r=Math.sin(u*Math.PI)*(26+9*Math.sin(x*11))
      polygon(c,color,x,y-5,x+6,y-2,x+17,y+r+8)
    }
    c.restore()
  }
}
function paving(c,w,h){
  stone(c,w,h,62)
  rect(c,0,0,w,h,'#ffe0a966')
  // Glazed inlays on the near paving echo the upper cornices.
  if(w===1536)for(const x of [w/2-154,w/2+126]){
    rect(c,x,0,28,h,'#98582a94')
    rect(c,x+3,0,22,h,'#41645dbe')
    for(let y=0;y<h;y+=40){
      polygon(c,'#f7d698b0',x+5,y+20,x+14,y+3,x+23,y+20,x+14,y+37)
      rect(c,x,y,28,2,'#633b2675')
    }
  }
  polygon(c,'#48324377',0,0,w,0,w,262,1030,294,810,207,535,319,272,264,0,352)
  polygon(c,'#4734498f',w,0,w,h,920,h,966,1098,825,1043,877,929,1044,980,1100,714,911,656,1112,425)
  polygon(c,'#50354255',0,420,360,600,490,889,0,1008)
}

export function kasbah(face,material,crateBox,stage){
  const planes=[]
  function wall(paint,x,z,w,h,base=0,turn='',shade=1){
    const tile=material(Math.round(w*64),Math.round(h*64),paint,19)
    planes.push(s=>face(tile,w*s,h*s,x*s,2.8-(base+h/2)*s,z*s,turn,shade))
  }
  const floor=material(1536,1536,paving,16)
  for(const dir of [-1,1]){
    castBlock(floor,42,7,dir*11.6,12,2.6,2.6,dir===1?5.2:2.6)
    castBlock(floor,42,7,dir*8.6,9,2,2,2)
    castBlock(floor,42,7,dir*7.2,6.8,1.8,1.8,1.8)
  }
  let extension
  if(stage===3){
    wall(skyline,0,36,47,12,3)
    wall(stone,0,27,40,4)
    for(const x of [-14,-7,0,7,14]){
      wall(facade,x,23+Math.abs(x)*.2,7,5.6+Math.abs(x)*.12)
      wall(palm,x+2,21,4,6+Math.abs(x)*.18)
    }
  }else if(stage===2){
    wall(skyline,0,35,42,13,5)
    wall(facade,0,29,39,8)
    wall(doors,-5,24,9,8.4)
    wall(gate,-5,22,12,10)
    wall(facade,9,21,14,7)
    wall(palm,5,20,6,12)
  }else{
    wall(skyline,0,33,32,12,6)
    wall(facade,0,26,34,8)
    wall(doors,0,24,9,8.4)
    wall(gate,0,22,12,10)
  }
  for(const dir of [-1,1]){
    const turn='rotateY('+(-90*dir)+'deg)'
    if(stage===3){
      wall(stone,dir*14.5,9,24,5,0,turn)
      continue
    }
    const height=dir===1?9.5:8.5
    if(stage===2){
      wall(facade,dir*14.5,8,25,9,0,turn)
      wall(palm,dir*13,20,6,10)
      continue
    }
    wall(facade,dir*11.5,20,6,height)
    wall(stone,dir*8.5,23,6,height,0,turn,dir===1?.68:1.04)
    wall(palm,dir*7.7,21,7,dir===1?12.4:10.4)
    // Keep side streets and boxes outside the entire target envelope.
    wall(facade,dir*12.5,7.5,19,10.5,0,turn,dir===1?.65:1.05)
    wall(facade,dir*21.6,17,19,12)
  }
  if(stage===1)wall((c,w)=>{
    for(let i=0;i<3;i++){
      c.beginPath();c.moveTo(0,12+i*24);c.quadraticCurveTo(w*.44,256+i*45,w,15)
      c.lineWidth=3;c.strokeStyle='#3e3430';c.stroke()
    }
  },0,16,26,4,7.3)
  return stage=>{
    // The nearest tower is 20 units away. Even the 94 m plate must
    // remain in front of it. Keep foreground paving at player scale.
    const s=(DISTANCES[stage].at(-1)+3)/20
    face(floor,42,42,0,2.8,7,'rotateX(90deg)')
    if(stage>1){
      const end=28*s
      extension??=material(1024,1024,paving,16)
      face(extension,end*2,end-28,0,2.8,(end+28)/2,'rotateX(90deg)')
    }
    for(const place of planes)place(s)
    for(const dir of [-1,1]){
      if(stage===3)for(const z of [19,35,58])crateBox(dir,z*.78+3.4,1.1,z,3.4,3.4,3.4)
      crateBox(dir,11.6,1.5,12,2.6,2.6,2.6)
      crateBox(dir,8.6,1.8,9,2,2,2)
      crateBox(dir,7.2,1.9,6.8,1.8,1.8,1.8)
      if(dir===1)crateBox(dir,11.6,-1.1,12,2.6,2.6,2.6)
    }
  }
}
