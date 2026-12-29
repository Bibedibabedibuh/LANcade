import {actor,sky,lava,blue,gold,fire,white,rgb,mix,tileAt} from './pixels.js'

const amber=rgb(255,154,57),moon=rgb(149,184,255)
const spectrum=[gold,blue,rgb(255,96,180),rgb(119,242,88)]
const warm=rgb(255,203,87)

// A window consists of four 4x12 panes with a four-pixel mullion.
// Either half can locate its centre, even when a Boo hides the other.
function windows(s,{base,cx,cy,r},lamp){
  const {kind,pixels}=s
  // Each visible corner votes for the four possible window centres.
  // An actor covering a pane must never be mistaken for its dark frame.
  const votes=s.windowVotes??=new Map()
  votes.clear()
  for(let y=40;y<224;y++)for(let x=1;x<255;x++){
    const i=y*256+x
    if(base[i]!==0xffffff||kind[i]!==sky)continue
    const a=base[i-1]===0x082939?1:base[i+1]===0x082939?-1:0
    const b=base[i-256]===0x082939?1:base[i+256]===0x082939?-1:0
    if(!a||!b)continue
    const right=x+(a===1?6:3),bottom=y+(b===1?14:3)
    for(let v=bottom;v>=bottom-16;v-=16)for(let u=right;u>=right-8;u-=8){
      if(u<0||u>=256||v<40||v>=224)continue
      const key=v*256+u
      votes.set(key,(votes.get(key)||0)+1)
    }
  }
  for(const [key,count] of votes){
    const u=key&255,v=key>>8
    if(count<3||u<2||u>254||v<42)continue
    if((votes.get(key-8)||0)>count||(votes.get(key+8)||0)>count||
       (votes.get(key-4096)||0)>count||(votes.get(key+4096)||0)>count)continue
    // Reject a shifted copy that accounts for only one row or column.
    let visible=0,miss=0
    for(let dy=-14;dy<=13;dy+=16)for(let dx=-6;dx<=2;dx+=8){
      for(let j=0;j<12;j+=5)for(let k=0;k<4;k+=3){
        if(u+dx+k<0||u+dx+k>=256)continue
        const i=key+(dy+j)*256+dx+k
        if(kind[i]!==sky)continue
        if(base[i]===0xffffff)visible++
        else miss++
      }
    }
    if(visible<3||miss)continue
    lamp(u,v,31,blue,.19)
    // Split the shaft at the mullion and broaden its edges down the wall.
    for(let d=0;d<92&&v+12+d<224;d++){
      const mid=u-1-(d>>2),width=6+(d>>3),gain=.24*(1-d/92)
      if(mid+width<0)break
      if(mid>=0&&kind[(v+12+d)*256+mid]!==sky){
        const t=tileAt(r,cx+mid,cy+v+12+d)
        if(t>=256&&t<512)break
      }
      for(let dx=-width;dx<=width;dx++){
        const px=mid+dx,j=(v+12+d)*256+px
        if(px<0||px>255||kind[j]!==sky||base[j]===0xffffff)continue
        const edge=width-Math.abs(dx)
        const mask=Math.abs(dx)<2?.24:edge<2?.32:edge<4?.67:1
        pixels[j]=mix(pixels[j],moon,gain*mask)
      }
    }
  }
}

export function lighting(s,f){
  const {pixels,kind}=s,{r,time,cx,cy,env,weather:w,base}=f
  const sources=[]
  function lamp(x,y,radius,hue,gain,moving=false){
    if(x< -radius||x>255+radius||y<40-radius||y>223+radius)return
    if(moving)sources.push({x,y,hue})
    const l=Math.max(0,x-radius),h=Math.min(255,x+radius)
    const top=Math.max(40,y-radius),end=Math.min(223,y+radius)
    for(let v=top;v<=end;v++){
      const d=(v-y)**2
      for(let u=l;u<=h;u++){
        const i=v*256+u,k=kind[i],fall=1-((u-x)**2+d)/(radius*radius)
        if(fall<=0||!k||k===lava||!(pixels[i]&0xffffff))continue
        const rim=k===actor&&(kind[i+(u>x?-1:1)]!==actor||kind[i+(v>y?-256:256)]!==actor)
        const a=Math.ceil(fall*fall*10)*.1*gain*(k===actor?rim?.96:.22:1)
        const c=pixels[i]
        pixels[i]=rgb(Math.min(255,(c&255)+(hue&255)*a),Math.min(255,(c>>8&255)+(hue>>8&255)*a),Math.min(255,(c>>16&255)+(hue>>16&255)*a))
      }
    }
  }
  for(let j=0;j<10;j++){
    const type=r[0x170b+j]
    if(type!==5&&type!==1&&type!==11)continue
    const x=(r[0x171f+j]|r[0x1733+j]<<8)-cx+4,y=(r[0x1715+j]|r[0x1729+j]<<8)-cy+4
    lamp(x,y,28,amber,.69,true)
    s.dot(x-1,y+1,white,.84)
  }
  for(let j=0;j<12;j++)if(r[0x14c8+j]===8&&r[0x9e+j]===0x76){
    const x=(r[0xe4+j]|r[0x14e0+j]<<8)+8-cx,y=(r[0xd8+j]|r[0x14d4+j]<<8)+8-cy
    lamp(x,y,22,spectrum[(time>>3)&3],.48,true)
  }
  if(r[0x1490]){
    const x=f.x,y=f.y-14
    lamp(x,y,34,spectrum[(time>>3)&3],.42,true)
    for(let j=0;j<3;j++){
      const a=time*.12+j*2.094
      const u=Math.round(x+14*Math.cos(a)),v=Math.round(y+16*Math.sin(a))
      lamp(u,v,13,spectrum[(j+(time>>3))&3],.52)
      s.star(u,v,white,.85)
    }
  }
  const crystal=env==='vanilla'||env==='cave',haunted=env==='ghost'
  const hot=haunted||env==='castle'||env==='valley'
  if(haunted)windows(s,f,lamp)
  const lights=[]
  const stride=crystal?1:2
  if(hot||crystal)for(let y=42;y<218&&lights.length<9;y+=stride)for(let x=2;x<254&&lights.length<9;x+=stride){
    const i=y*256+x,p=base[i],k=kind[i]
    const torch=hot&&k===actor&&p===0xff8c00
    // The white tip is unique to the hanging crystal. The lighter blue
    // of the surrounding ice covers entire walls in Vanilla Dome.
    const gem=crystal&&k===sky&&p===0xeff7ff
    if(!(torch||gem)||lights.some(a=>(a.x-x)**2+(a.y-y)**2<24**2))continue
    if(torch){
      // A single orange pixel on a passing sprite is not a torch.
      if(base[i-1]!==p&&base[i+1]!==p&&base[i-256]!==p&&base[i+256]!==p)continue
      if(Math.abs(x-f.x)<10&&y>f.y-32&&y<=f.y)continue
      let block=false
      for(let j=0;j<12;j++)if(r[0x9e+j]===0xb9&&r[0x14c8+j]&&
        ((cx+x-(r[0xe4+j]|r[0x14e0+j]<<8))>>>0)<16&&((cy+y-(r[0xd8+j]|r[0x14d4+j]<<8))>>>0)<16)block=true
      if(block)continue
    }
    lights.push({x,y})
    const beat=Math.sin(time*.23+(x+cx)*.11)+Math.cos(time*.13-(y+cy)*.09)
    const reflected=gem&&sources.find(a=>(x-a.x)**2+(y-a.y)**2<64**2)
    lamp(x,y,gem?19:29,reflected?mix(blue,reflected.hue,.58):gem?blue:amber,(torch?.51:reflected?.52:.16)+.035*beat)
    if(gem&&(reflected||beat>1.82))s.star(x,y,white,.88)
    x+=20
  }
  // Heat is emitted by exposed lava only. Sample along its upper edge.
  if(kind.indexOf(lava,44*256)>=0)for(let x=(4-cx%12+12)%12;x<256;x+=12)for(let y=44;y<224;y++){
    const i=y*256+x
    if(kind[i]===lava&&kind[i-256]!==lava)lamp(x,y-2,31,fire,.155+.03*Math.sin(time*.1+(x+cx)*.13))
  }
  const sun=['island','forest','twin','donut','chocolate','special'].includes(env)&&!w.rain&&w.kind!=='snow'
  if(sun){
    const tint=w.night>.5?moon:w.warm>.3?amber:warm
    const strength=(w.night>.5?.14:.24)*(w.kind==='cloud'?.48:1)
    for(let y=41;y<224;y++)for(let x=1;x<255;x++){
      const i=y*256+x
      if(kind[i]!==actor||!(pixels[i]&0xffffff)||kind[i-257]!==sky)continue
      pixels[i]=mix(pixels[i],tint,strength)
    }
  }
  return (x,y)=>{
    let best,d=94*94
    for(const a of sources){
      const q=(a.x-x)**2+(a.y-y)**2
      if(q<d){best=a;d=q}
    }
    return best
  }
}
