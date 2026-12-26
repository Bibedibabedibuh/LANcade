import {rotor,blocked} from './flight.js'

const ink='#442e2a',paper='#fff1cb',gold='#ffd164'
const trim=['#bb4227','#245978','#94602e']

function paint(g,shape,color,border=ink,width=2){
  g.fillStyle=color;g.fill(shape)
  if(border){g.strokeStyle=border;g.lineWidth=width;g.stroke(shape)}
}
function slab(g,x,y,w,h,r,...colors){
  const p=new Path2D()
  p.roundRect(x,y,w,h,r)
  paint(g,p,...colors)
}
function face(g,coords,...colors){
  const p=new Path2D()
  for(let i=0;i<coords.length;i+=2)p.lineTo(coords[i],coords[i+1])
  p.closePath()
  paint(g,p,...colors)
}
function circle(g,x,y,r,...colors){
  const p=new Path2D()
  p.arc(x,y,r,0,Math.PI*2)
  paint(g,p,...colors)
}
function wash(g,x,y,...colors){
  const fill=g.createLinearGradient(-x,-y,x,y)
  colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v))
  return fill
}
function chevron(g,x,y,size,color){
  g.save();g.translate(x,y);g.scale(size,size)
  face(g,[-14,-24,-1,-24,17,0,-1,24,-14,24,3,0],color,'#623b23',2.5)
  g.restore()
}
function ramp(g,r,theme){
  const h=r.width/2
  g.save();g.translate(r.x,r.y)
  face(g,[-149,h,1,h,13,h+15,-113,h+10],'#142d315c',null)
  face(g,[-145,h,0,h,0,h+12],ink)
  slab(g,-146,-h,146,2*h,5,trim[theme])
  for(let i=0;i<11;i++){
    const x=-144+i*13
    slab(g,x,-h+4,12,2*h-8,1,i%2?'#b56836':'#c77d43','#763e25',1)
    slab(g,x+1,-h+5,1.5,2*h-10,0,'#ffd57b',null)
  }
  for(const side of [-1,1]){
    slab(g,-146,side*(h-5)-5,146,10,3,paper)
    for(let i=-144;i<0;i+=24)slab(g,i,side*(h-5)-4,12,8,1,'#c74322',null)
  }
  for(let i=0;i<3;i++)chevron(g,-111+i*39,0,.8+i*.23,gold)
  slab(g,-5,-h-2,8,2*h+4,2,gold)
  g.restore()
}
function tube(g,t,theme){
  const h=t.width+18,L=t.len
  g.save()
  g.translate(t.x,t.y);g.rotate(Math.atan2(t.uy,t.ux))
  const roof=[
    ['#50342c','#ca5937','#ffb573','#ae4227','#512429'],
    ['#354860','#91abb7','#e8fafa','#7296ae','#2f465b'],
    ['#71361e','#d29649','#fff1ac','#bf813a','#674125']
  ][theme]
  slab(g,4,-h+8,L,2*h,8,'#14303c55',null)
  slab(g,0,-h,L,2*h,6,wash(g,0,h,...roof))
  const n=Math.round(L/43)
  for(let i=1;i<n;i++){
    const x=i*L/n
    slab(g,x,-h+2,2,h*2-4,0,'#281f3052',null)
    slab(g,x+3,-h+2,2,h*2-4,0,'#fff6d555',null)
  }
  for(let i=1;i<5;i++){
    const x=L*i/5
    slab(g,x-6,-h,12,h*2,4,trim[theme])
    slab(g,x-3,-h+2,4,h*2-4,2,theme===1?paper:gold,null)
    for(const y of [-h+10,h-10])circle(g,x,y,3,paper,ink,1)
  }
  // Twin stone arches. The dark recess on either side is the real entrance.
  for(const side of [1,-1]){
    g.save()
    if(side<0){g.translate(L,0);g.scale(-1,1)}
    slab(g,-1,-h,25,h*2,6,trim[theme])
    const arch=new Path2D()
    arch.ellipse(0,0,29,h,-0,0,Math.PI*2)
    paint(g,arch,paper)
    g.lineWidth=1.5;g.strokeStyle=trim[theme]
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*29,Math.sin(a)*h);g.stroke()
    }
    const mouth=new Path2D()
    mouth.ellipse(0,0,20,t.width,0,0,Math.PI*2)
    paint(g,mouth,wash(g,19,0,'#6a5747','#1b242c','#0c1826'))
    chevron(g,-6,0,.48,gold)
    g.restore()
  }
  circle(g,L/2,0,29,trim[theme])
  circle(g,L/2,0,24,'#163752',gold,3)
  if(theme===2){
    for(let i=0;i<8;i++){
      g.save();g.translate(L/2,0);g.rotate(i*Math.PI/4)
      face(g,[11,-2,20,0,11,2],gold,null);g.restore()
    }
    circle(g,L/2,0,8,gold,null)
  }else if(theme===1){
    face(g,[L/2-19,9,L/2-4,-14,L/2+3,-4,L/2+9,-10,L/2+19,9],paper,null)
  }else{
    slab(g,L/2-2,-15,4,30,1,paper,null)
    slab(g,L/2-11,-9,22,4,1,paper,null)
    face(g,[L/2-16,3,L/2,12,L/2+16,3,L/2+11,13,L/2,17,L/2-11,13],paper,null)
  }
  g.restore()
}
function tower(g,m,theme){
  g.save();g.translate(m.x,m.y)
  const red=trim[theme]
  slab(g,-55,-42,110,84,0,'#1b303833',null)
  for(const y of [-91,42]){
    slab(g,-59,y,118,y<0?49:33,4,red)
    for(let x=-54;x<50;x+=23)slab(g,x,y+5,20,18,1,paper,'#79422a',1)
  }
  face(g,[-56,-43,-35,-158,35,-158,56,-43],wash(g,55,0,'#c99258',paper,'#ffdea2','#a8653d'))
  for(let i=0;i<6;i++)slab(g,-41-i*2,-139+i*16,82+i*4,2,0,'#83453042',null)
  for(const x of [-22,22]){
    slab(g,x-8,-85,16,24,6,'#18394a',red,3)
    slab(g,x-6,-78,12,3,1,gold,null)
  }
  face(g,[-56,-148,-35,-177,0,-200,35,-177,56,-148],red)
  face(g,[-50,-152,0,-196,-14,-152],'#fff4c668',null)
  face(g,[0,-196,50,-152,22,-152],'#3617284a',null)
  circle(g,0,-200,6,gold)
  slab(g,-61,-152,122,10,3,paper)
  slab(g,-63,-54,126,12,4,red)
  slab(g,-62,43,124,10,3,red)
  for(const x of [-53,53])for(const y of [-48,48])circle(g,x,y,4,gold,ink,1)
  g.restore()
}
// The mooring lines and fenders sit behind the playable edges.
export function moorings(g){
  g.save()
  for(const [x,y,a,b,u,v] of [[271,296,380,259,469,188],[530,296,612,290,651,185],
    [1345,250,1340,227,1290,178],[1495,250,1451,252,1439,182],
    [315,768,327,818,353,841],[1230,773,1330,845,1362,814]]){
    const rope=new Path2D()
    rope.moveTo(x,y);rope.quadraticCurveTo(a,b,u,v)
    for(const [color,w,dash,dy] of [['#03222c77',10,[],11],['#452d21',8,[],0],['#e3a15a',5,[],0],['#ffebaf',4,[1,6],-1]]){
      g.save();g.translate(0,dy);g.lineWidth=w;g.setLineDash(dash);g.strokeStyle=color;g.stroke(rope);g.restore()
    }
  }
  for(const [x,y,angle] of [[616,388,0],[594,659,0],[1124,545,0],[1124,621,0],[1576,406,0],
    [158,559,0],[158,621,0],[408,801,1.57],[1350,806,1.57]]){
    g.save();g.translate(x,y);g.rotate(angle)
    for(const [color,w,dx,dy] of [['#00233377',17,5,9],['#111f28',16,0,0],['#33404a',10,-2,-2],['#222d33',6,-2,-2]]){
      g.beginPath();g.ellipse(dx,dy,13,22,0,0,2*Math.PI)
      g.lineWidth=w;g.strokeStyle=color;g.stroke()
    }
    g.restore()
  }
  g.restore()
}

// Static fittings share the playing surface's cached layer.
export function quay(g,c,outline){
  g.save()
  g.lineCap='butt'
  for(const [color,w,dash] of [['#fff4c9',10,[78,170]],['#bc4027',10,[26,26,26,170]],['#ffecb9',2,[1,7]]]){
    g.strokeStyle=color;g.lineWidth=w;g.setLineDash(dash);g.stroke(outline)
  }
  g.setLineDash([])
  for(const [x,y] of [[169,398],[530,296],[589,427],[315,768],[568,714],[1150,660],[1280,380],[1495,250],[1550,528],[1460,773]]){
    circle(g,x,y+5,16,'#412c20')
    circle(g,x,y,15,'#e1af66')
    circle(g,x,y,11,'#66412c')
    circle(g,x,y-4,9,'#354346')
    circle(g,x-2,y-7,4,'#a1a48e',null)
  }
  const {x,y,w,h}=c.mat
  slab(g,x-16,y-16,w+32,h+32,15,'#234e3d88','#ffedb9',3)
  slab(g,x-12,y-12,w+24,h+24,11,'#faf1cbba',null)
  for(let j=0;j<=10;j++){
    const u=x+w*j/10
    for(const v of [y-10,y+h+10])slab(g,u-1,v-4,2,8,1,'#75563899',null)
  }
  for(const ch of c.channels){
    for(const exit of [false,true]){
      const {x,y}=exit?ch.out:ch,r=exit?30:ch.r
      g.save();g.translate(x,y)
      circle(g,4,6,r+13,'#15342869',null)
      circle(g,0,0,r+13,paper)
      circle(g,0,0,r+9,ch.color,'#193d4a',2)
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4
        circle(g,Math.cos(a)*(r+5),Math.sin(a)*(r+5),2,'#183746',null)
      }
      const hole=g.createLinearGradient(0,-r,0,r)
      hole.addColorStop(0,'#030e16');hole.addColorStop(.65,'#14303b');hole.addColorStop(1,'#355361')
      circle(g,0,0,r,hole,'#092635',2)
      g.rotate(exit?ch.angle*Math.PI/180:-Math.PI/2)
      for(const u of exit?[r+19,r+37]:[-r-20,-r-38]){
        face(g,[u-6,-15,u+6,0,u-6,15,u+2,15,u+14,0,u+2,-15],ch.color,'#173b44',2)
      }
      g.restore()
    }
  }
  g.restore()
}

export function structures(g,c){
  if(c.ramp)ramp(g,c.ramp,c.theme)
  if(c.tunnel)tube(g,c.tunnel,c.theme)
  if(c.scene==null)for(const m of c.mills??[])tower(g,m,c.theme)
}

export function sails(g,c,tick){
  for(const m of c.mills??[]){
    const closed=blocked(m,tick)
    g.save();g.translate(m.x,m.y)
    if(closed)slab(g,-6,-42,12,84,2,'#de4226',paper,2)
    // The semaphore is beside the passage so the active blade never hides it.
    for(const side of [-1,1]){
      const x=side*81
      circle(g,x,57,17,closed?'#bd3520':'#006951',paper,3)
      g.strokeStyle=paper;g.lineWidth=4
      g.beginPath()
      if(closed){
        g.moveTo(x-6,51);g.lineTo(x+6,63)
        g.moveTo(x-6,63);g.lineTo(x+6,51)
      }else{
        g.moveTo(x-8,57);g.lineTo(x-2,63);g.lineTo(x+8,51)
      }
      g.stroke()
    }
    g.translate(0,-110);g.rotate(rotor(m,tick))
    for(let i=0;i<4;i++){
      g.rotate(Math.PI/2)
      slab(g,-4,0,8,160,2,'#915128')
      face(g,[-9,52,10,52,23,155,-14,155],paper,ink,3)
      for(let j=1;j<=6;j++){
        const y=52+j*15
        slab(g,-9-j*.7,y,19+j*2.35,2,0,'#a26233',null)
      }
      face(g,[-13,130,19,130,22,150,-13,150],trim[c.theme],null)
      slab(g,-3,49,6,110,1,'#965225','#60311c',1)
    }
    circle(g,0,0,19,trim[c.theme],ink,3)
    circle(g,0,0,12,gold)
    circle(g,0,0,5,ink)
    g.restore()
  }
}
