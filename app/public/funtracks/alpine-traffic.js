import {sectors,hazardNodes,traffic} from './alpine.js'

const bodies=[
  {h:21,nose:40,rear:-39},
  {h:24,nose:42,rear:-42}
]
const rad=Math.PI/1800
// Append after the four nearest racers. Alpine has no animated strip table,
// so its two extra light pairs fit in vec4 slots 67..70 of the same buffer.
export function trafficLights(u,poses,count,slot){
  const lamps=[]
  const base=(5*count+sectors+hazardNodes.length)*8
  for(let i=0;i<traffic.length;i++){
    const n=base+i*8
    if(!(poses[n]>=0))continue
    const {h,nose,rear}=bodies[i]
    const yaw=poses[n+5]*rad,pitch=poses[n+6]*rad
    const dx=Math.cos(yaw),dz=Math.sin(yaw),c=Math.cos(pitch),s=Math.sin(pitch)
    // Rotate the lamp centre with the same pitch as the mesh. The road
    // angle is reversed because both cars drive against the race direction.
    const x=poses[n+1]+dx*s*(h-6),y=poses[n+2]+c*(h-6),z=poses[n+3]+dz*s*(h-6)
    if(Math.hypot(x-poses[slot*40+1],z-poses[slot*40+3])>1650)continue
    const j=u[27]++
    // Negative model field identifies traffic. Store the two projected
    // bumper distances instead of the player model and control flags.
    u.set([x,y,z,-rear*c,dx,dz,-nose*c,-s/c],j<4?32+j*8:268+(j-4)*8)
    for(const side of [-14,14])for(const offset of [nose+2,rear-1]){
      lamps.push({x:x+dx*c*offset-dz*side,y:y-s*offset,z:z+dz*c*offset+dx*side,front:offset>0})
    }
  }
  return lamps
}

// One 256px atlas per car. Work in coarse texels like the race car skins.
// The front of a moving object is local +X. Y is height above the road.
export function trafficCar(index,{page,quad,tri,box}){
  const wagon=index===1
  const paint=wagon?0x2868b8:0xe98a15,trim=wagon?0xffe7af:0x68271d
  const black=0x171820,silver=0xabb1ac
  function fascia(x,y,rear){
    if(y>48)return [black,y<53?35:0]
    if(y>37)return [silver,130-y*3]
    if(y>12&&y<36){
      const d=Math.min(x,63-x)
      if(d<3||d===18)return [black]
      if(d<18)return [y>29?0xff9a18:rear?0xe33019:0xfff8bd,(x%3)*7-y]
      if(!rear)return [black,y%6===0?47:0]
      if(y>19&&x>22&&x<41)return [0xf8df9b,(x%3===0&&y>22&&y<32)?-110:0]
    }
    return [paint,26-y]
  }
  const layer=page((u,v)=>{
    const x=(u&127)>>1,y=(v&127)>>1
    const grain=((x*47+y*31+x*y*3)%13)-6
    if(v>=128){
      const [color,shade=0]=fascia(x,y,u>=128)
      return [color,shade+grain]
    }
    if(u<128){
      if(y>51)return [black,grain+(y===52?51:0)]
      if(y>11&&y<22)return [trim,grain]
      if(x===31||x===13||x===51)return [paint,grain-68]
      if((x>=15&&x<20||x>=33&&x<38)&&y>=5&&y<=9)return [black]
      return [paint,grain+29-y]
    }
    const edge=Math.min(x,63-x)
    if(edge<3)return [paint,-48]
    if(edge<6)return [paint,35]
    if(wagon?edge===11:edge>=19&&edge<25)return [trim,grain]
    return [paint,grain+Math.round(51*Math.exp(-((x-28)**2+(y-18)**2)/335))]
  })
  const tile=(u,v)=>({layer,u,v})
  const side=tile(0,0),top=tile(128,0),front=tile(0,128),back=tile(128,128)
  const glass=page((x,y)=>{
    const edge=Math.min(x,255-x,y,255-y)
    if(edge<10)return [black]
    return [0x192331,Math.floor((250-y)/18)*3+(x+y*.6>170&&x+y*.6<198?13:0)]
  })
  const f=(z,y,x)=>[x,y,z]
  const w=wagon?22:21,roof=wagon?41:35
  const {h,nose,rear}=bodies[index]
  const tail=wagon?-39:-30,rake=wagon?-34:-21,wind=wagon?9:5
  const lower=wagon?21:19
  for(const s of [-1,1]){
    const z=s*w,t=s*(w-4)
    quad([rear,h,z],[nose,h,z],[nose,6,z],[rear,6,z],side,.9)
    quad([rake,roof,t],[wind,roof,t],[lower,h,z],[tail,h,z],-glass,.87)
    const post=(x,b,half)=>quad([x-half,roof,t+s*.2],[x+half,roof,t+s*.2],
      [b+half,h,z+s*.2],[b-half,h,z+s*.2],top,.8)
    post(rake,tail,1.4);post(wind,lower,1.1);post(-7,-6,1)
    if(wagon)post(-23,-24,.9)
    box(f,z+s*2,h+1,lower-3,3,3,2,3)
    if(wagon)box(f,t*.86,roof,rake*.45,1,2,20,3)
  }
  function panel(x,y,a,l,b,c,m){
    quad([x,y,-a],[x,y,a],[l,b,c],[l,b,-c],m)
  }
  panel(rear,h,w,rear,6,w,{...back,tail:true})
  panel(nose,h,w,nose,6,w,front)
  panel(tail,h,w,rear,h,w,top)
  panel(rake,roof,w-4,tail,h,w,-glass)
  panel(wind,roof,w-4,rake,roof,w-4,top)
  panel(wind,roof,w-4,lower,h,w,-glass)
  panel(lower,h,w,nose,h,w,top)
  panel(nose,6,w,rear,6,w,23)
  for(const s of [-1,1]){
    // Recessed bumper and warm running lights.
    box(f,0,6,s>0?nose:rear,w+1,4,1.5,23)
    box(f,s*14,h-8,nose+.3,4,4,.4,24)
    for(const axle of [rear+13,nose-13]){
      const rim=(i,r,z)=>[axle+Math.cos(i*Math.PI/4)*r,9+Math.sin(i*Math.PI/4)*r,s*z]
      for(let j=0;j<8;j++){
        quad(rim(j,9,w-5),rim(j+1,9,w-5),rim(j+1,9,w+4),rim(j,9,w+4),23,.38)
        quad(rim(j,9,w+4),rim(j+1,9,w+4),rim(j+1,5,w+4),rim(j,5,w+4),23,.49)
        tri(rim(j,5,w+4),rim(j+1,5,w+4),rim(0,0,w+4.5),j%2?14:16)
      }
    }
  }
}
