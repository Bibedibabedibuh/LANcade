// The race runs in metres with +Y up. Scenery is cached in looping layers,
// while the ground, ramps and wheels use exactly the simulation coordinates.
import {ground, RADIUS, WHEELBASE, LENGTH, checkpoints, obstacles, ramps} from './physics.js'

const mint='#54ffce', ink='#101d34'
const colours=['#ff5272','#ffd543','#88c8ff','#da8cff','#ff9943','#b7f04e','#ff7cc2','#6e92ff']
const tau=2*Math.PI
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const noise=i=>{const n=Math.sin(i*139.87+51.27)*7639.89;return n-Math.floor(n)}
export function riderColor(id,focusId){
  if(id===focusId)return mint
  let h=0
  for(const ch of String(id))h=(h*31+ch.charCodeAt(0))|0
  return colours[h&7]
}
function path(g,p){
  g.beginPath()
  g.moveTo(p[0],p[1])
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
}
function shape(g,colour,p,outline,width=1){
  path(g,p);g.closePath();g.fillStyle=colour;g.fill()
  if(outline){g.strokeStyle=outline;g.lineWidth=width;g.stroke()}
}
function line(g,colour,width,p){
  path(g,p);g.strokeStyle=colour;g.lineWidth=width;g.stroke()
}
function circle(g,x,y,r,colour,border,width=1){
  g.beginPath();g.arc(x,y,r,0,tau)
  if(colour){g.fillStyle=colour;g.fill()}
  if(border){g.strokeStyle=border;g.lineWidth=width;g.stroke()}
}
function fade(g,y1,y2,...stops){
  const grad=g.createLinearGradient(0,y1,0,y2)
  stops.forEach((s,i)=>grad.addColorStop(i/(stops.length-1),s))
  return grad
}

// Build the alpine panorama once. Tall trees cross the tile edges so that
// the repeating forest has no seams, even at phone aspect ratios.
const tile=2200
function pine(g,x,y,h,seed,distant){
  const dark=distant?'#426486':'#163b54',light=distant?'#638aa3':'#275970'
  g.save();g.translate(x,y);g.scale(h/100,h/100)
  g.fillStyle=dark;g.fillRect(-1.6,-95,3.2,95)
  for(let j=6;j>=0;j--){
    const top=-100+j*10.4,r=4+j*2.7+noise(seed+j)*2
    const a=20+j*1.6,b=a+noise(seed-j)*4
    shape(g,dark,[0,top,r*.5,top+a*.5,r,top+a,r*.28,top+a-3,0,top+a+2,-r*.42,top+b-3,-r,top+b])
    shape(g,light,[0,top,0,top+a-2,-r*.48,top+b-6,-r,top+b-1,-r*.58,top+a*.56])
    shape(g,distant?'#a2c6db':'#85b9d1',[0,top,r*.7,top+a*.65,r,top+a-3,r*.48,top+a-6,r*.57,top+a-3,-r*.08,top+a-7,-r*.7,top+b-3,-r,top+b-3])
    shape(g,distant?'#d1e6f4':'#e5f7ff',[0,top-2,r*.33,top+a*.48,r*.82,top+a-7,0,top+a-11,-r*.74,top+b-5,-r,top+b-4,-r*.5,top+a*.4])
  }
  g.restore()
}
function panorama(index){
  const el=document.createElement('canvas')
  el.width=tile;el.height=950
  const g=el.getContext('2d')
  if(index===0){
    // Faceted granite, dark east faces and branching snow gullies.
    for(let i=-1;i<=5;i++){
      const n=(i+5)%5,x=i*440+110,y=110+noise(n+9)*155
      const peak=[x-490,585,x-249,y+186,x-179,y+120,x-151,y+135,x-90,y+72,x-72,y+78,x-16,y+11,x,y,x+46,y+47,x+68,y+39,x+126,y+110,x+154,y+88,x+202,y+146,x+431,585]
      shape(g,fade(g,y,555,'#99b6d6','#598ab1','#d9f6ff'),peak)
      shape(g,'#577ea4',[x,y,x+46,y+47,x+68,y+39,x+127,y+110,x+154,y+88,x+203,y+146,x+306,526,x+73,y+186,x+30,y+170])
      shape(g,'#e1f4ff',[x,y,x+46,y+47,x+68,y+39,x+87,y+63,x+63,y+55,x+43,y+99,x+10,y+32,x+31,y+150,x-7,y+112,x-47,y+173,x-28,y+95,x-97,y+133,x-187,y+225,x-159,y+158,x-209,y+184,x-163,y+132,x-151,y+135,x-90,y+72,x-72,y+78,x-16,y+11])
      for(let j=0;j<20;j++){
        const side=j%2?1:-1
        const u=x+side*(15+noise(n*40+j)*172),v=y+Math.abs(x-u)*.78+noise(j+n)*84
        const s=(11+noise(j+12)*29)*side
        shape(g,j%3?'#bedcf0':'#6d93b6',[u,v,u+2*s,v+89,u+s,v+77,u+1.6*s,v+123,u-s*.37,v+56])
      }
      shape(g,'#fff9e7',[x,y,x-5,y+29,x-72,y+78,x-16,y+11])
    }
    g.fillStyle=fade(g,255,515,'#cbf3ff00','#d4e9f9')
    g.fillRect(0,255,tile,530)
    for(let i=0;i<32;i++){
      const x=noise(i)*tile,y=170+noise(i-13)*250
      shape(g,'#f2fcff66',[x-140,y,x,y-7,x+220,y-2,x+10,y+2])
    }
  }else{
    const far=index===1
    const density=far?93:37,base=far?540:715
    const floor=far?'#6b97b1':'#21425c'
    g.fillStyle=floor;g.fillRect(0,base-40,tile,990-base)
    for(let i=-3;i<density+4;i++){
      const k=(i+density)%density,x=(i+noise(k)*.6)*tile/density
      const h=(far?170:270)+(far?82:176)*noise(k-86)+(far?36:78)*Math.cos(k/density*tau*3)
      pine(g,x,base+noise(k+8)*28,h,k,far)
    }
    g.fillStyle=far?fade(g,310,575,'#cae7ff00','#8cb2d0'):fade(g,440,745,'#2d739300','#173552')
    g.fillRect(0,far?310:440,tile,460)
  }
  return el
}

function backdrop(g,layers,w,h,pan,lift,t){
  g.fillStyle=fade(g,0,h*.59,'#21436a','#6395ba','#b1d5e8','#ffe6c4')
  g.fillRect(0,0,w,h)
  const scale=h/740,x=w*.76,y=h*.23
  const sun=g.createRadialGradient(x,y,0,x,y,145*scale)
  sun.addColorStop(0,'#fff5cdcc');sun.addColorStop(1,'#ffdea000')
  g.fillStyle=sun;g.fillRect(0,0,w,h)
  circle(g,x,y,34*scale,'#fff8df')
  for(let i=0;i<layers.length;i++){
    const s=scale*(i===2?1.06:1)
    const phase=pan*[1.8,5.9,14][i]+(i===0?102:0)
    const top=clamp(lift*(i+1)*1.8,-42,90)
    for(let u=-(phase%tile)-tile;u*s<w;u+=tile){
      const x0=Math.floor(u*s),x1=Math.ceil((u+tile)*s)
      if(x1>0)g.drawImage(layers[i],x0,top*s,x1-x0,950*s)
    }
    if(i===1){
      // A moving chairlift, behind the tall firs.
      g.save();g.scale(s,s)
      const width=w/s
      line(g,'#37506b',2,[0,292,width,292-width*.105])
      for(let u=-((pan*8-t*8)%350);u<width;u+=350){
        if(u<0)continue
        const v=292-u*.105
        line(g,'#395168',3,[u-5,v,u,v+3,u,v+16])
        shape(g,'#bd4251',[u-19,v+15,u+19,v+15,u+22,v+36,u+16,v+42,u-17,v+42,u-22,v+36],'#34465b',2)
        g.fillStyle='#283e5b'
        for(let k=-1;k<=1;k++)g.fillRect(u-5+k*12,v+19,10,12)
        line(g,'#fff1d2',3,[u-18,v+14,u+18,v+14])
      }
      g.restore()
    }
  }
}

// In track space, metres along the course are positive X, altitude is -Y.
function barrier(g,x,y,w,rotation){
  g.save();g.translate(x,y);g.rotate(rotation)
  g.fillStyle='#182234';g.fillRect(0,0,w,.29)
  g.fillStyle='#ffcb25'
  g.beginPath();g.rect(0,.035,w,.215);g.clip()
  for(let u=-.45;u<w;u+=.47)shape(g,'#ffcb25',[u,.26,u+.22,.26,u+.41,.02,u+.19,.02])
  g.restore()
}
function ramp(g,{x,end}){
  const n=Math.ceil((end-x)/1.4)
  g.save()
  const top=[]
  for(let i=0;i<=n*4;i++){
    const u=x+(end-x)*i/(n*4)
    top.push(u,-ground(u))
  }
  shape(g,'#303f55',[...top,end,-ground(x)+.4,x,-ground(x)+.4])
  for(let i=0;i<n;i++){
    const u=x+(end-x)*i/n,v=x+(end-x)*(i+1)/n
    const a=-ground(u)+.28,b=-ground(v)+.28,c=-ground(x)+.3
    if(b<c){
      line(g,'#64798b',.12,[u,a,v,c,v,b,u,c])
      line(g,'#99a9b5',.045,[u,a-.02,v,c-.03,v,b,u,c])
      circle(g,v,c-.08,.055,'#b3c5cd')
    }
    const angle=Math.atan2(b-a,v-u)
    barrier(g,u,a-.28,Math.hypot(v-u,b-a)+.018,angle)
  }
  line(g,'#c7e4f7',.055,top)
  line(g,'#16263d',.045,top)
  g.restore()
}
function track(g,left,right,bottom){
  if(left<9){
    // The snow-covered grid recedes into the background under the ghosts.
    shape(g,'#cae9f8',[-6,.07,-3.8,-.81,5.1,-.81,9,.07])
    for(let i=0;i<8;i++){
      const x=i*.25,y=-i*.1
      shape(g,'#ffffffaa',[-4+x,y,7-x*1.35,y,6.85-x*1.35,y-.05,-3.9+x,y-.05])
      shape(g,'#557593',[x-.3,y,x+.05,y,x+.3,y-.1,x-.05,y-.1])
    }
  }
  const ridge=[]
  for(let i=Math.floor(left*8)-2;i<right*8+3;i++){
    const u=i/8
    ridge.push(u,-ground(u))
  }
  const cap=depth=>ridge.map((v,i)=>i%2?v+depth*(.83+noise(Math.round(ridge[i-1]*8))*.28):v)
  shape(g,'#1b2b45',[...ridge,right+1,bottom+1,left-1,bottom+1])
  g.save();g.clip()
  for(let i=Math.floor(left)-3;i<right+3;i++){
    const a=-ground(i),v=1+noise(i)*1.8
    shape(g,'#263d5a',[i-1,a+.5,i+1.6,a+.5,i+.8,a+v+.3,i-.3,a+v+1])
    shape(g,'#345273',[i-1,a+.5,i+1,a+.43,i+.55,a+v,i-.1,a+v+.5])
    shape(g,'#4e7592',[i+.8,a+.38,i,a+v+.05,i-.4,a+.68])
    for(let k=0;k<6;k++){
      const u=i+noise(i*k+101),y=a+.44+noise(i+k+.7)*2.8
      circle(g,u,y,.019+noise(i*k)*.043,k%2?'#4c6986':'#14273e')
    }
  }
  // Vary thickness and icicles independently of the visible collision line.
  for(let i=Math.floor(left*3);i<right*3;i++){
    const u=i/3,y=-ground(u),d=.43+noise(i+40)*.82
    shape(g,'#629dc4',[u-.16,y+.28,u+.13,y+.28,u+.01,y+d])
    shape(g,'#bdeeff',[u-.12,y+.29,u-.02,y+.27,u,y+d-.08])
  }
  line(g,'#5686ae',.45,cap(.39))
  line(g,'#94d4f4',.38,cap(.26))
  line(g,'#d3f4ff',.29,cap(.15))
  line(g,'#fffdfa',.21,ridge)
  g.restore()
  line(g,'#d8fbff',.035,ridge)
  for(const r of ramps){
    if(r.end<left||r.x>right)continue
    ramp(g,r)
  }
  for(const o of obstacles){
    if(o.x<left-o.width||o.x>right+o.width)continue
    const {x,width,height}=o
    g.save();g.translate(x,-ground(x));g.scale(width,height)
    if(o.type==='log'){
      shape(g,'#86442c',[-.46,-.79,.1,-.97,.45,-.75,.39,0,-.36,0],ink,.05)
      line(g,'#cd7741',.06,[-.39,-.25,.04,-.33,.24,-.25])
      circle(g,.09,-.46,.425,'#f89845','#482a28',.085)
      circle(g,.09,-.46,.265,'#f8cb6d','#a05d34',.055)
      circle(g,.09,-.46,.14,'#de733b')
      line(g,ink,.04,[.11,-.39,.24,-.28,.38,-.16])
      shape(g,'#f1ffff',[-.52,-.72,-.34,-.95,.07,-1,.4,-.79,.16,-.81,-.15,-.72])
    }else{
      shape(g,'#45506b',[-.5,0,-.4,-.68,-.08,-1,.32,-.78,.5,0],ink,.045)
      shape(g,'#69839c',[-.46,-.05,-.36,-.57,.05,-.9,.2,-.44,-.16,-.27])
      shape(g,'#e6f5fa',[-.44,-.54,-.22,-.92,.1,-1,.33,-.74,.23,-.5,-.05,-.68,-.21,-.51])
      line(g,'#ffc251',.09,[-.13,-.11,.03,-.33,.16,-.11])
    }
    g.restore()
  }
}
function banner(g,x,finish,passed,t){
  // The flag frames the rider at rest, including after a respawn.
  const pole=finish?x:x-1.6
  g.save();g.translate(pole,-ground(pole))
  const h=finish?4.7:3.1,c=passed?mint:'#ff3b48'
  line(g,'#17243b',.1,[0,0,0,-h])
  for(let k=0;k<5;k++)line(g,'#e0f0f9',.058,[0,-.22-k*.48,0,-.43-k*.48])
  if(finish){
    for(let i=0;i<8;i++)for(let j=0;j<4;j++){
      g.fillStyle=(i+j)%2?ink:'#f7ffff'
      g.fillRect(i*.3,-h+j*.3,.305,.305)
    }
    barrier(g,-.18,-h+1.25,2.77,0)
    line(g,ink,.1,[2.4,-h,2.4,-ground(x+2.4)+ground(x)])
  }else{
    const wav=Math.sin(t*5+x)*.1
    shape(g,c,[0,-h,1.43,-h+.09+wav,1.03,-h+.41+wav,1.34,-h+.79+wav,0,-h+.7],ink,.025)
    line(g,passed?ink:'#fff',.085,[.3,-h+.14,.54,-h+.35,.3,-h+.56])
    line(g,passed?ink:'#fff',.085,[.68,-h+.14,.91,-h+.35,.68,-h+.56])
  }
  g.restore()
}
function direction(g,x){
  g.save();g.translate(x,-ground(x))
  line(g,'#475572',.077,[0,0,0,-1.17])
  shape(g,'#ffbe28',[-.62,-1.5,.62,-1.5,.62,-.82,-.62,-.82],ink,.05)
  for(let i=-1;i<=1;i++)line(g,ink,.11,[i*.34-.1,-1.38,i*.34+.09,-1.16,i*.34-.1,-.94])
  g.restore()
}

// Bike-local units are centimetres, with the origin between the axles.
const wheel=RADIUS*100,half=WHEELBASE*50
function tyre(g,x,turn,paint){
  g.save();g.translate(x,0);g.rotate(turn)
  circle(g,0,0,wheel-1,'#0e1626')
  g.setLineDash([6,3])
  circle(g,0,0,wheel-1,null,'#050e1a',4)
  g.setLineDash([])
  circle(g,0,0,wheel-5,null,'#4c5566',1.8)
  circle(g,0,0,wheel-9,'#35455a',paint,3)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/8,c=Math.cos(a)*(wheel-10),s=Math.sin(a)*(wheel-10)
    line(g,'#bdceda',1.6,[-c,-s,c,s])
  }
  circle(g,0,0,12,'#bacce0','#455065',2)
  circle(g,0,0,7,'#25364a',paint,2)
  g.restore()
}
function limbs(g,p,thick,c,edge=ink){
  line(g,edge,thick+5,p);line(g,c,thick,p)
}
function rider(g,p,colour,focus,delta,time,fall){
  const orange=focus?'#ff6027':colour,blue=focus?'#0678ed':'#263756'
  const speed=clamp(Math.abs(p.vx)/18)
  const turn=clamp(p.spin/6,-1,1)
  const spring=p.grounded?speed*(Math.sin(time*28)+Math.cos(time*18))*1.65:-5
  const crouch=p.grounded?0:clamp(-p.vy/13,-.65,1)
  const lean=-turn*16+crouch*6
  const axle=34+delta*.22
  const hipX=-33+lean*.48,hipY=-62+spring*1.35+crouch*4
  const shoulderX=-7+lean,shoulderY=hipY-42+speed*8
  const elbowX=shoulderX+6+lean*.13,elbowY=shoulderY+26
  const kneeX=11+lean*.16,kneeY=-48+spring*.7
  const gripY=-74+spring
  g.save()
  if(fall){
    g.translate(125*fall,-65+66*fall-94*Math.sin(fall*Math.PI))
    g.rotate(fall*7.7)
    g.translate(0,65)
  }
  // Far arm, jersey, shoulder guard and pack.
  limbs(g,[shoulderX+6,shoulderY,elbowX+15,elbowY-8,axle+8,gripY-2],13,'#102d61')
  limbs(g,[hipX,hipY,shoulderX,shoulderY],32,orange)
  shape(g,'#992642',[hipX-13,hipY-4,hipX+4,hipY-33,hipX+17,hipY-3,hipX+1,hipY+7])
  line(g,'#ffeac4',5,[hipX-10,hipY-9,hipX+3,hipY-12,hipX+14,hipY-16])
  limbs(g,[hipX-12,hipY-17,shoulderX-16,shoulderY-3],11,'#1d3345')
  line(g,colour,4,[hipX-14,hipY-21,shoulderX-18,shoulderY])
  // Bent knee, shin armour, and foot on the pedal.
  limbs(g,[hipX-4,hipY,kneeX,kneeY],23,'#193974')
  line(g,blue,11,[hipX-4,hipY-3,kneeX-4,kneeY-6])
  line(g,colour,5,[hipX+2,hipY+4,kneeX-8,kneeY+2])
  limbs(g,[kneeX,kneeY,-10,-14],17,'#e1eaf2')
  circle(g,kneeX,kneeY,9,'#163859',ink,3)
  line(g,colour,5,[kneeX-3,kneeY-4,kneeX+5,kneeY])
  line(g,'#324863',5,[-8,-31,5,-25])
  limbs(g,[-10,-19,-10,-11,6,-9],13,'#202e45')
  line(g,'#ffc844',3,[-17,-4,11,-3])
  // Helmet, peak, goggles and chin bar. Its angle follows the rider.
  g.save();g.translate(shoulderX+12,shoulderY-21);g.rotate(.15+turn*.28)
  shape(g,orange,[-23,-7,-15,-19,0,-23,18,-16,24,-6,20,7,26,17,14,24,1,16,-14,18,-23,8],ink,4)
  shape(g,'#fff2dd',[-21,-8,-14,-17,0,-21,16,-15,8,-11,-4,-16,-15,-6])
  shape(g,'#13283e',[-21,-1,0,-8,24,-8,20,7,10,7,9,13,1,17,-4,6,-20,8])
  shape(g,focus?'#ffcd37':'#0ef4ff',[4,-6,23,-7,19,3,7,4])
  line(g,'#ffffff',3,[7,-3,16,-4])
  line(g,'#fff',3,[-20,1,-7,-1])
  shape(g,orange,[0,-11,30,-15,34,-9,24,-9,4,-6],ink,2.4)
  line(g,'#ffecdb',4,[12,15,22,12])
  g.restore()
  limbs(g,[shoulderX,shoulderY,elbowX,elbowY],16,orange)
  line(g,'#ffdeb4',4,[shoulderX-7,shoulderY-4,shoulderX+5,shoulderY-8])
  limbs(g,[elbowX,elbowY,axle,gripY],12,'#142d4b')
  line(g,colour,5,[elbowX,elbowY-2,axle-9,gripY-2])
  circle(g,axle,gripY,7,'#121d37')
  g.restore()
}
function motorcycle(g,p,time,colour,focus){
  const blue=focus?'#0780f5':colour
  const turn=p.x/RADIUS
  const delta=p.grounded?Math.sin(p.x*3.2)*2:-3
  const fall=p.crash?clamp((1.15-p.crash)/.72):0
  g.save()
  if(fall){g.translate(-20*fall,-60*Math.sin(fall*Math.PI)-36*fall);g.rotate(-fall*2.85)}
  tyre(g,-half,turn,colour);tyre(g,half,turn,colour)
  limbs(g,[-half,0,3,-7],7,'#b3c9de')
  line(g,'#ffc345',2.4,[-half,-11,-6,-19,-3,-5,-half,10])
  circle(g,-half,0,6,'#728ba3',ink,2)
  limbs(g,[-64,0,-37,-41],8,'#fe6c20')
  line(g,'#ffe86d',3,[-66,-5,-50,-2,-60,-14,-46,-10,-55,-22,-40,-18,-47,-30,-33,-25])
  g.save();g.translate(0,delta)
  // Tubular chassis, engine block, exhaust and radiator fins.
  limbs(g,[-76,-49,-8,-10,21,-10,39,-60,-29,-42,-12,-12],6,'#b0c1db')
  limbs(g,[23,-28,31,-16,19,-3,-5,-3,-52,-44,-85,-47],6,'#cd752e')
  limbs(g,[-57,-44,-94,-51],11,'#a9b5c8')
  line(g,'#f8f8ff',3,[-61,-49,-93,-55])
  shape(g,'#384969',[-11,-42,15,-42,24,-20,11,-11,-12,-11],ink,3)
  for(let j=0;j<4;j++)line(g,'#8e9eb6',2,[1,-40+5*j,15+j,-41+5*j])
  circle(g,7,-14,12,'#385479',ink,4)
  circle(g,7,-14,5,'#182940')
  // Anodised fork and both mudguards.
  limbs(g,[half,-delta,40,-66,32,-78],9,'#f3bf36')
  line(g,'#d9edfc',7,[half,0,61,-26])
  circle(g,half,-delta,5,ink)
  shape(g,blue,[40,-45,72,-52,105,-47,113,-40,77,-44,50,-39],ink,3)
  shape(g,blue,[-107,-62,-64,-58,-39,-53,7,-51,32,-60,46,-46,27,-26,14,-37,-28,-42,-56,-34,-72,-47],ink,3)
  shape(g,'#f0fcff',[-75,-54,-20,-47,-44,-33,-58,-34])
  line(g,ink,8,[-66,-58,-18,-52,11,-53])
  line(g,colour,4,[11,-49,36,-55,23,-36])
  shape(g,'#f7faff',[41,-72,54,-75,64,-51,53,-50],ink,2)
  line(g,ink,5,[31,-76,45,-74,59,-80])
  g.restore();g.restore()
  rider(g,p,colour,focus,delta,time,fall)
}

function ribbon(g,points,colour){
  if(points.length<3)return
  const p=[]
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],v=i/points.length
    p.push(x,y-v*.095)
  }
  for(let i=points.length-1;i>=0;i--){
    const [x,y]=points[i]
    p.push(x,y+i/points.length*.09)
  }
  shape(g,colour,p)
  const [x,y]=points.at(-1)
  g.save();g.translate(0,-.045);g.scale(1,.4)
  circle(g,x,y/.4,.21,'#fff6bb')
  g.restore()
}
function burst(g,age,x,y,colour){
  for(let i=0;i<23;i++){
    const u=x+(noise(i)-.44)*age*8,v=-y-age*(noise(i+9)*9-age*9.5)
    line(g,i%3?colour:'#fff',.055,[u,v,u+noise(i)*.15,v-.08])
  }
}
function spray(g,p,t){
  const u=p.x-Math.cos(p.angle)*WHEELBASE*.5
  const y=-ground(u)
  for(let i=0;i<32;i++){
    const age=(noise(i)+t*(1.9+noise(i+2)))%1
    const a=age*(noise(i-13)+.6)
    const x=u-a*p.vx*.12,v=y-a*(1.4+noise(i)*.95)+2.4*a*a
    if(v>-ground(x))continue
    line(g,i%2?'#ffffffde':'#a7edffca',.05+noise(i-7)*.07,[x,v,x-.18*age,v+.033])
  }
}
function nameTag(g,name,x,y,colour,focus){
  g.font='800 13px "Segoe UI",sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  const w=Math.min(116,g.measureText(name).width+18)
  shape(g,focus?mint:ink,[x-w/2,y-11,x+w/2,y-11,x+w/2,y+10,x+5,y+10,x,y+16,x-5,y+10,x-w/2,y+10],ink,1.1)
  g.fillStyle=focus?ink:colour;g.fillText(name,x,y,w-12)
}

export function createScene(canvas){
  const g=canvas.getContext('2d',{alpha:false})
  const layers=[0,1,2].map(panorama)
  const traces=new Map()
  let previous=0,z=0,vertical=0,current=null
  function reset(){
    traces.clear();previous=z=vertical=0;current=null
  }
  function draw(riders,focusId,timeMs){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const dpr=Math.min(window.devicePixelRatio||1,2,Math.max(1,1920/w))
    const pw=Math.round(w*dpr),ph=Math.round(h*dpr)
    if(canvas.width!==pw||canvas.height!==ph){
      canvas.width=pw;canvas.height=ph;z=0
    }
    const p=riders.find(a=>a.id===focusId)||riders[0]
    const t=timeMs/1000
    g.setTransform(pw/w,0,0,ph/h,0,0)
    g.lineJoin=g.lineCap='round'
    if(!p){backdrop(g,layers,w,h,0,0,t);return}
    const dt=clamp(t-previous,0,.2)
    const restart=!previous||!z||current!==p.id||p.feedback==='respawn'&&traces.get(p.id)?.event!==p.event
    previous=t;current=p.id
    const air=Math.max(0,p.y-ground(p.x)-RADIUS)
    const speed=clamp(Math.abs(p.vx)/22)
    const scale=Math.min(w/((w<h?7.4:14)+speed*(w<h?2:6)+air*.5),h/(7.3+speed*1.35+air*.73))
    const target=clamp((ground(p.x+5)-p.y+RADIUS)*.034,h<430?-.15:-.24,h<430?.04:.15)
    // Keep the horizon stable over bumps and pull out on bigger jumps.
    const blend=restart?1:1-Math.exp(-dt*8)
    z+=(scale-z)*blend;vertical+=(target-vertical)*blend
    const px=w*(w<h?.32:.284),py=h*(.62+vertical),offset=py+p.y*z
    const left=p.x-px/z,right=p.x+(w-px)/z,bottom=(h-offset)/z
    backdrop(g,layers,w,h,p.x,p.y,t)
    g.save();g.translate(px-p.x*z,offset);g.scale(z,z)
    for(const x of checkpoints)if(x>left-2&&x<right+2)banner(g,x,false,p.checkpoint>=x,t)
    if(right>LENGTH-1)banner(g,LENGTH,true,true,t)
    for(const r of ramps){
      if(r.x-5<right&&r.x-5>left-1)direction(g,r.x-5)
    }
    track(g,left,right,bottom)
    // At a shared start, show a short staggered grid behind the active
    // rider. Fade the offset out as soon as the riders separate.
    const visible=[],pack=[]
    for(const r of riders){
      if(r===p||r.x<left-2||r.x>right+2)continue
      const gap=Math.hypot(p.x-r.x,p.y-r.y)
      if(gap<.88&&Math.abs(r.angle-p.angle)<.22&&!p.crash&&!r.crash){
        pack.push(r)
        if(pack.length<=3)visible.unshift({r,offset:pack.length*clamp(1-gap/.88)})
      }else if(!visible.some(o=>Math.abs(o.r.x-r.x)<.09&&Math.abs(o.r.y-r.y)<.09&&Math.abs(o.r.angle-r.angle)<.2)){
        visible.push({r})
      }
    }
    const labels=[]
    visible.push({r:p})
    for(const {r,offset=0} of visible){
      const focus=r===p,colour=riderColor(r.id,p.id)
      let trace=traces.get(r.id)
      if(!trace||r.x<trace.x-1||t-trace.t>.4)traces.set(r.id,trace={points:[],event:r.event,born:-2})
      trace.x=r.x;trace.t=t
      if(trace.event!==r.event){trace.event=r.event;trace.born=t}
      const angle=r.angle
      g.save()
      if(!focus)g.globalAlpha=offset?.55:clamp(Math.abs(p.x-r.x)*.18,.15,.46)
      if(offset)g.translate(.6*offset,-.24*offset)
      const floor=-ground(r.x)
      g.beginPath()
      g.ellipse(r.x,floor+.015,.96,.092,-(r.grounded?angle:0),0,tau)
      g.fillStyle='#12284460';g.fill()
      if(Math.abs(r.vx)>6&&!r.crash){
        const x=r.x-Math.cos(angle)*.92-Math.sin(angle)*.48
        const y=-r.y+Math.sin(angle)*.92-Math.cos(angle)*.48
        if(trace.points.at(-1)?.[2]!==t)trace.points.push([x,y,t])
        while(trace.points.length&&trace.points[0][2]<t-(r.grounded?.19:.42))trace.points.shift()
        if(focus){
          g.save();g.translate(0,.15)
          ribbon(g,trace.points,r.grounded?'#1695ff':'#ff661b')
          g.restore()
        }
        ribbon(g,trace.points,colour)
        if(focus&&r.grounded)spray(g,r,t)
      }else trace.points.length=0
      if(focus&&t-trace.born<.66&&['trick','crash','finish'].includes(r.feedback)){
        burst(g,t-trace.born,r.x,r.y,r.feedback==='crash'?'#ff8b1e':mint)
      }
      g.translate(r.x,-r.y)
      const settle=r.crash?clamp((1.15-r.crash)/.4):0
      g.rotate(-Math.atan2(Math.sin(angle),Math.cos(angle))*(1-settle));g.scale(.01,.01)
      motorcycle(g,r,t,colour,focus)
      g.restore()
      const x=px+(r.x-p.x)*z,y=offset-(r.y+1.66)*z-21
      if(!r.crash&&r.name&&(focus||Math.abs(x-px)>98)&&(!focus||riders.length>1)){
        if(focus||!labels.some(o=>Math.abs(o.x-x)<112&&Math.abs(o.y-y)<35))labels.push({name:r.name,x,y,colour,focus})
      }
    }
    g.restore()
    if(pack.length){
      const lead=pack[Math.min(pack.length,3)-1]
      const name=pack.length===1?lead.name:'+'+pack.length
      labels.push({name,x:px+Math.max(84,z*.6*Math.min(3,pack.length)),y:py-2.22*z-21,
        colour:riderColor(lead.id,p.id),focus:false})
    }
    for(const label of labels){
      if(label.y<82||label.y>h-44||label.x<43||label.x>w-43)continue
      nameTag(g,label.name,label.x,label.y,label.colour,label.focus)
    }
    // A few foreground flakes are enough to show speed without hiding a lip.
    for(let i=0;i<54;i++){
      const layer=.3+noise(i+89)*.7
      const x=((noise(i)*w-p.x*layer*24-t*11)%w+w)%w
      const y=(noise(i-4)*h+t*27*layer+p.y*8+h)%h
      line(g,'#f5fcffa6',1.1+layer,[x,y,x+speed*8*layer,y-1])
    }
  }
  return {draw,reset}
}
