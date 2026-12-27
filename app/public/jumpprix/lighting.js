import {actor,sky,lava,blue,gold,fire,white,rgb,mix,tileAt} from './pixels.js'

const amber=rgb(255,154,57),moon=rgb(149,184,255)
const spectrum=[gold,blue,rgb(255,96,180),rgb(119,242,88)]
const warm=rgb(255,203,87)

export function lighting(s,f){
  const {pixels,kind}=s,{r,time,cx,cy,env,weather:w,base}=f
  // Only the shafts from ghost house windows stop at masonry.
  function windowBlocked(x,y){
    const u=(x&~3)+2,v=(y&~3)+2
    const t=tileAt(r,cx+u,cy+v)
    return t>=256&&t<512&&kind[v*256+u]!==sky
  }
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
  const lights=[]
  const stride=crystal?1:2
  if(hot||crystal)for(let y=42;y<218&&lights.length<9;y+=stride)for(let x=2;x<254&&lights.length<9;x+=stride){
    const i=y*256+x,p=base[i],k=kind[i]
    const pane=haunted&&k===sky&&p===0xffffff&&base[i+256]===p
    const torch=hot&&k===actor&&p===0xff8c00
    // The white tip is unique to the hanging crystal. The lighter blue
    // of the surrounding ice covers entire walls in Vanilla Dome.
    const gem=crystal&&k===sky&&p===0xeff7ff
    if(!(pane||torch||gem)||lights.some(a=>(a.x-x)**2+(a.y-y)**2<24**2))continue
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
    const beat=Math.sin(time*.28+x)+Math.cos(time*.15-y)
    const reflected=gem&&sources.find(a=>(x-a.x)**2+(y-a.y)**2<64**2)
    lamp(x,y,gem?19:29,reflected?mix(blue,reflected.hue,.58):gem||pane?blue:amber,(torch?.51:reflected?.52:.16)+.035*beat)
    if(gem&&(reflected||beat>1.82))s.star(x,y,white,.88)
    if(pane)for(let j=2;j<79&&y+j<224;j++){
      const u=x-(j>>2)
      if(u<0||windowBlocked(u,y+j))break
      for(let dx=-3-(j>>4);dx<5;dx++)if(u+dx>=0&&kind[(y+j)*256+u+dx]===sky)
        s.dot(u+dx,y+j,moon,(dx===-2?.25:.14)*(1-j/80),true)
    }
    x+=20
  }
  // Heat is emitted by exposed lava only. Sample along its upper edge.
  for(let x=4;x<256;x+=12)for(let y=44;y<224;y++){
    const i=y*256+x
    if(kind[i]===lava&&kind[i-256]!==lava)lamp(x,y-2,31,fire,.155+.03*Math.sin(time*.1+x))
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
