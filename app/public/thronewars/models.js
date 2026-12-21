import {typeOf,facingIndex} from './pose.js'
import {facingSprite} from './art.js'
import {part} from './regalia.js'

// Articulated figures in local (forward, right, height) coordinates.
// Cache the projected poses, not the battlefield or a particular camera zoom.
const cache=new Map()
const tau=2*Math.PI
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const ink='#170f1c'

export function figure(p){
  const k=typeOf(p),side=p.side??p.hero?.side??p.cart?.[1]
  const angle=(Math.round(p.angle/tau*32)%32+32)%32
  const frames=p.mode==='idle'?1:p.mode==='walk'?12:20
  const phase=p.mode==='walk'?Math.round(p.phase*frames)%frames:Math.round(p.phase*(frames-1))
  const direction=facingIndex(p.angle,p.facingIndex)
  const key=[k,side,angle,direction,p.mode,phase].join('/')
  if(cache.has(key)){
    const c=cache.get(key)
    cache.delete(key);cache.set(key,c)
    return c
  }
  const c=document.createElement('canvas')
  c.width=256;c.height=240
  const g=c.getContext('2d')
  g.imageSmoothingQuality='high'
  g.scale(4/3,4/3)
  g.translate(96,126)
  g.lineJoin=g.lineCap='round'
  render(g,k,side,angle*tau/32,direction,p.mode,phase/(p.mode==='walk'?frames:frames-1||1))
  if(cache.size>=360)cache.delete(cache.keys().next().value)
  cache.set(key,c)
  return c
}

export function paintFigure(g,p,x,y){
  const u=p.size/78
  g.drawImage(figure(p),x-96*u,y-126*u,192*u,180*u)
}

function render(g,k,side,yaw,direction,mode,t){
  const co=Math.cos(yaw),si=Math.sin(yaw)
  const walk=mode==='walk',swing=mode==='attack',dead=mode==='fall'
  const cycle=t*tau,step=walk?Math.sin(cycle):0
  const fall=dead?smooth((t-.12)/.58):0
  const impact=swing?smooth(t/.27)-smooth((t-.32)/.64):0
  const wind=swing?Math.sin(Math.PI*clamp(t/.26)):0
  const near=co>=0?1:-1
  const project=([x,y,z])=>[x*co-y*si,(x*si+y*co)*.48-z*.88]
  // Bind the original painted details to projected joints. Rotation is in
  // screen space only after the two end points have been projected.
  function facing(row,point,w,h,angle=0){
    const [x,y]=project(point)
    g.save()
    g.translate(x,y)
    g.rotate(angle)
    g.drawImage(facingSprite(row,direction,side),-w/2,-h/2,w,h)
    g.restore()
  }
  function stamp(name,point,w,h,angle=0){
    const [x,y]=project(point)
    g.save()
    g.translate(x,y)
    g.rotate(angle)
    if(w<0)g.scale(-1,1)
    g.drawImage(part(name,side),-Math.abs(w)/2,-h/2,Math.abs(w),h)
    g.restore()
  }
  function link(name,a,b,width,horizontal=false,extra=0){
    const [x,y]=project(a),[u,v]=project(b)
    const length=Math.hypot(u-x,v-y)+extra
    const centre=a.map((n,i)=>(n+b[i])/2)
    const rot=Math.atan2(v-y,u-x)-(horizontal?0:Math.PI/2)
    stamp(name,centre,horizontal?length:width,horizontal?Math.abs(width):length,rot)
  }
  function line(a,b,width,c,outline=true){
    const [x,y]=project(a),[u,v]=project(b)
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
    if(outline){g.strokeStyle=ink;g.lineWidth=width+1;g.stroke()}
    g.strokeStyle=c;g.lineWidth=width;g.stroke()
  }
  const along=Math.abs(co)
  function wheel(x,y,r,h,rotation){
    const [u,v]=project([x,y,h])
    g.save()
    g.translate(u,v)
    g.transform(near*(.34+.66*along),.32*si,0,.91,0,0)
    g.rotate(rotation)
    g.drawImage(part('wheel',side),-r,-r,2*r,2*r)
    g.restore()
  }
  function engine(cart=false){
    const cat=k===7,ram=k===5,off=cart?-15:0
    const l=cart?15:23,b=cart?10:13,r=cart?7:10
    const roll=walk?-cycle:0
    const deck=14-10*fall
    for(const x of [-l*.64,l*.64])wheel(off+x,-near*b,r,r,roll)
    if(cart){
      link('beam',[off,near*6,12],[23,near*6,18],2.7,true)
      facing(18,[off,0,21],31+11*along,35)
    }else if(cat){
      facing(17,[0,0,deck+11-8*fall],42+22*along,44-27*fall,fall*.29)
    }
    if(cat){
      const theta=.25+impact*1.95-fall*.55
      const ax=-Math.cos(theta)*30,az=deck+20-14*fall+Math.sin(theta)*30
      const pivot=[0,0,deck+20-14*fall]
      link('beam',pivot,[ax,0,az],7,true,8)
      stamp('sling',[ax,0,az],near*18,16,near*(theta-.28))
      if(swing&&t>.2&&t<.8)line([ax-2,0,az],[ax+3,0,az],5,'#48291a')
      stamp('pivot',[0,near*b,deck+19-15*fall],near*15,9)
    }else if(ram){
      const shift=15*impact-7*wind
      // Seen from behind, the roof masks the striking head.
      const housing=()=>facing(16,[0,0,deck+13-10*fall],43+23*along,45-30*fall,-fall*.23)
      link('beam',[-19+shift,0,deck+9],[23+shift,0,deck+9],10,true)
      if(si>=-.35)housing()
      stamp('ram',[26+shift,0,deck+10],near*(14+17*along),12)
      if(si<-.35)housing()
    }
    for(const x of [-l*.64,l*.64])wheel(off+x+fall*x*.61,near*(b+1)+fall*x*.35,r,r,roll+fall*2)
    if(dead)for(let i=0;i<6;i++){
      const a=i*4.4
      const x=Math.cos(a)*fall*32,y=Math.sin(a)*fall*24,z=5+Math.sin(fall*Math.PI)*(13+i)
      stamp(i%2?'beam':'pivot',[x,y,z],11,5,a*fall)
    }
  }
  function horse(ox,scale){
    const lean=impact*3-5*fall,bob=walk?Math.abs(step)*2:0
    const pt=(x,y,z)=>[ox+scale*(x+lean),scale*y,scale*(z*(1-.66*fall)+bob)]
    const cart=k===17
    for(const j of [-near,near])for(const i of [-1,1]){
      const phase=cycle+(i+j===0?Math.PI:0)+(i<0?.65:0)
      const reach=walk?Math.cos(phase)*10:0
      const lift=walk?Math.max(0,Math.sin(phase))*8:0
      const ankle=[ox+scale*(i*(13+10*fall)+reach),j*scale*6,scale*(lift+3)]
      const knee=pt(i*(14+5*fall)+reach*.55+i*3,j*5,14+lift)
      link('leather',pt(i*12,j*5,28),knee,scale*9,false,4)
      link(cart?'hind':'hoof',knee,ankle,near*scale*9,false,5*scale)
    }
    // The saddle and rump come from the matching mounted view. The legs
    // are articulated below the caparison and the neck bobs with each stride.
    const [x,y]=project(pt(0,0,35))
    const w=scale*(29+35*along),h=scale*(1-.5*fall)*(54-5*along)
    const hide=facingSprite(19,direction,side)
    const neck=direction>0&&direction<4?39:0
    g.drawImage(hide,0,neck,128,92-neck,x-w/2,y-h*.39+h*neck/128,w,h*(92-neck)/128)
    if(cart&&neck)facing(15,pt(18,0,40+step),(21+7*along)*scale,30*scale,near*step*.07)
  }
  if(k===5||k===7)return engine()
  if(k===17){
    if(si<0)horse(21,.72)
    engine(true)
    if(si>=0)horse(21,.72)
    return
  }
  if(k===2)horse(0,1)
  // Infantry and riders share a skeleton. The hips drop first on a fall,
  // then the spine pivots forward, back or over the shield depending on kit.
  const rider=k===2,heavy=k===4||k===11,shield=k===0||heavy
  const caster=[10,14,15].includes(k)
  const spin=[-1,.72,-1,1,-.65,0,-.83,0,-.9,.85,-.7,-1,1,.62,-.52,.9,1][k]
  const tilt=fall*1.48*spin+(impact*(rider ? .42 : k===3 ? .5 : .23)-wind*.16)
  const lean=fall*(1-Math.abs(spin))*2.8
  const crouch=dead?smooth(t/.45):0
  const hip=(rider?40:26)+(walk?Math.abs(step)*2:0)-(rider?30:19)*crouch
  const root=rider?-13*fall:-5*crouch
  const f=rider ? .77 : 1
  const body=(x,y,z)=>[root+f*(x*Math.cos(tilt)+z*Math.sin(tilt)),y*f+z*Math.sin(lean),
    hip+f*(z*Math.cos(tilt)*Math.cos(lean)-x*Math.sin(tilt))]
  const [baseX,baseY]=project(body(0,0,0)),[topX,topY]=project(body(0,0,1))
  const rotation=Math.atan2(topX-baseX,baseY-topY)
  const flat=Math.max(.56,Math.hypot(topX-baseX,topY-baseY)/(.88*f))
  const rear=si<-.35
  const dress=({3:'jerkin',4:'plate',8:'standardDress',10:'medic',11:'plate',12:'scout',13:'apron',14:'violet',15:'scarlet'})[k]??'tabard'
  const hat=(rider||k===4||k===9)
  const piece=(name,x,y,z,w,h,angle=0)=>stamp(name,body(x,y,z),near*w*f,h*f*flat,rotation+angle)
  if(k===16){
    const stone=facingSprite(14,6,side)
    const joint=(point,w,h)=>{
      const [x,y]=project(point)
      g.save()
      g.translate(x,y)
      g.scale(w,h)
      g.beginPath()
      g.moveTo(-.5,-.14);g.lineTo(-.29,-.45);g.lineTo(.2,-.5)
      g.lineTo(.49,-.15);g.lineTo(.38,.34);g.lineTo(.03,.5);g.lineTo(-.46,.34)
      g.closePath()
      g.clip()
      g.drawImage(stone,48,14,32,28,-.5,-.5,1,1)
      g.restore()
    }
    const fist=j=>joint(body(6+impact*19,j*19,4+wind*22),19,21)
    for(const j of [-near,near]){
      joint([j*step*8,j*9,8],19,15)
      joint(body(j*step*4,j*9,-10),20,22)
    }
    fist(-near)
    facing(14,body(0,0,13),45,46*flat,rotation)
    fist(near)
    return
  }
  function leg(j){
    const shift=walk?step*j*10:-j*co*(7+impact*4)*(1-fall)
    const lift=walk?Math.max(0,Math.cos(cycle)*j)*7:0
    const ankle=[(rider?3:shift)+(j*6-spin*5)*fall,j*(rider?11:6+6*fall),rider?hip-14:4+lift]
    const knee=[rider?6:3+shift*.55+crouch*8,j*(rider?10:6+3*fall),rider?hip-6:hip*.52+lift*.7]
    link(heavy?'mail':'leather',body(0,j*5,1),knee,near*12,false,7)
    link(heavy||rider?'armourBoot':'greave',knee,ankle,near*(rider?10:13),false,7)
  }
  function equipment(j){
    const guard=j===1&&shield,bow=k===1,crossbow=k===6
    const reach=impact*10-wind*4
    let x=12+reach-step*j*4,y=j*11,z=10+wind*17
    if(guard){x=6+impact*4;z=13}
    if(bow||crossbow){x=j<0?19:8+impact*7-wind*5;z=17+impact*2;y=j*5}
    if(caster){z=10+impact*19;x=10+impact*4}
    if(k===9){z=16+wind*10-impact*4;x=13}
    if(k===12&&j<0){x=17;z=15+impact*9}
    if(j<0&&(k===0||k===8||caster)){
      // Hold long equipment clear of the face in the diagonal views.
      x+=Math.max(0,1-Math.abs(x*co-y*si)/12)*9
      if(direction===3)y=-4
    }
    const shoulder=body(0,j*9,19),hand=body(x,y,z)
    const elbow=body((bow||crossbow)&&j>0?-6:x*.4-1,j*13,(bow||crossbow)?16:11+wind*6)
    const rod=(name,a,b,w,horizontal=false)=>link(name,body(...a),body(...b),w*f,horizontal,2*f)
    link(heavy||rider||k===6?'mail':'sleeve',shoulder,elbow,near*10*f,false,7*f)
    link(heavy||rider?'bracer':'cuff',elbow,hand,near*7.5*f,true,6*f)
    if(guard){
      const size=k===11?32:heavy?26:23
      piece(k===11?'tower':heavy?'shield':'buckler',x+2,y+2,z-3,size*(.25+.75*Math.abs(.8*co+.6*si)),size*1.35,-near*(.09+impact*.2))
      return
    }
    if(bow||crossbow){
      if(j===(si>0?near:-near)){
        const a=crossbow?[19,-15,z]:[13,1,z-22],b=crossbow?[19,15,z]:[13,1,z+22]
        const pull=[5-wind*7+impact*12,1,z]
        if(crossbow){
          rod('beam',[0,0,z],[29,0,z],5,true)
          piece('crossbow',19,0,z,31,23,si*.3*near)
        }else piece('bow',19,0,z,6+7*along,44)
        line(body(...a),body(...pull),.9,'#ebd2a0',false)
        line(body(...pull),body(...b),.9,'#ebd2a0',false)
        if(impact<.3)rod('lance',pull,[32,1,z],4,true)
      }
    }else if(k===9){
      rod('shaft',[x,y,z],[16,j*5,z+4],2.2)
      piece('glove',16,j*5,z+4,5,5)
    }else if(j<0){
      if(k===0||rider||k===8){
        const a=(rider?1.26:.08)+impact*(rider ? .25 : 1.28)-wind*.25+fall*.8
        const q=d=>[x+Math.sin(a)*d,y,z+Math.cos(a)*d]
        if(rider)rod('lance',q(-6),q(53),7,true)
        else{
          rod('shaft',q(k===8?47:40),q(-25),3.7)
          if(k===8){
            const [u,v,w]=q(46)
            stamp('flag',body(u+16*Math.cos(a)-6*Math.sin(a),v+step*4,w-16*Math.sin(a)-6*Math.cos(a)),near*(14+23*along),28*flat,rotation+near*(step*.08+a-.08))
          }else rod('spear',q(51),q(36),10)
        }
      }else if(caster){
        if(k!==14)rod('shaft',[x+4,y,z+26],[x-3,y,z-23],3.7)
        const size=(k===14?11:17)+impact*4
        piece(k===15?'flame':k===14?'orb':'staff',x+4,y,k===14?z+8:z+27,size,size*1.1)
      }else if(k===12){
        piece('hawk',x,y,z+10,20,23,-wind*.4)
      }else{
        const a=.43+impact*1.28-wind*1.09
        const q=d=>[x+Math.sin(a)*d,y,z+Math.cos(a)*d]
        if(k===3||k===13){
          rod('shaft',q(12),q(-4),3.7)
          rod('club',q(28),q(0),near*13)
        }
        else{
          rod('blade',q(-2),q(32),8,true)
          rod('shaft',[x-4,y,z+4],[x+6,y,z+1],3)
        }
      }
    }
    piece(heavy?'bracer':'glove',x,y,z,7,8)
  }
  leg(-near)
  if(!rider)leg(near)
  const robe=k===10||k===14||k===15
  const backArm=si<-.8
  const frontArm=si>.8
  if(!frontArm)equipment(-near)
  if(backArm)equipment(near)
  // The hem overlaps the leg joints. Its top edge is behind the painted belt.
  const skirt=part(dress,side)
  const [hipX,hipY]=project(body(0,0,1))
  const length=robe?21:10,width=robe?35:25
  const crop=robe ? .55 : .67
  g.save()
  g.translate(hipX,hipY)
  g.rotate(rotation)
  g.scale(near*f,f*flat)
  g.drawImage(skirt,0,skirt.height*crop,skirt.width,skirt.height*(1-crop),-width/2,-5,width,length+5)
  g.restore()
  const row=k<5?k:k===6?5:k-2
  const h=hat?47:41
  const w=(k===11||k===13?37:33)-along*(hat?2:5)
  facing(row,body(0,0,h*.54),w*f,h*f*flat,rotation)
  if(rider)leg(near)
  if(k===9&&!rear)piece('drum',14,0,6,26,22)
  if(frontArm)equipment(-near)
  if(!backArm)equipment(near)
  if(rider&&direction>0&&direction<4){
    facing(15,[19,0,40*(1-.66*fall)+step],23+8*along,34*(1-.47*fall),near*(step*.07+fall*.72))
  }
}
