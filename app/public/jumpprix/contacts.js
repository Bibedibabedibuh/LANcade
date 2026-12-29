import {lighting} from './lighting.js'
import {actor,land,sky,water,clamp,tileAt,mix,noise,rgb,white,gold,blue,fire} from './pixels.js'

const soil=rgb(221,177,106),grass=rgb(136,218,49),stone=rgb(196,188,198)
const signed=v=>v<<24>>24
const solid=n=>n>=0x100&&n<0x200
const ember=rgb(255,154,57)

// A small contact core falls on the first supporting tile. Projecting
// against the tile plane keeps the shadow out of pits and behind actors.
function shadow(s,f,x,y,size,light){
  const {cx,cy,r}=f
  const u=x-cx
  if(u<0||u>255||y-cy>223||y-cy<0)return
  let floor=(y+4)&~15
  // On a slope the feet can already be inside the first solid cell.
  if(floor<y-4&&(!f.ultra||!solid(tileAt(r,x,floor))))floor+=16
  for(;floor<y+91;floor+=16)if(solid(tileAt(r,x,floor)))break
  if(floor>=y+91||floor-cy>=224)return
  const v=floor-cy,gap=Math.max(0,floor-y)
  const radius=Math.round(size*(1-gap/175))
  if(f.ultra)light=light(u,y-cy-9)
  const offset=light?Math.round(clamp(Math.abs(u-light.x)/44)*Math.sign(u-light.x)*(gap+(f.ultra?48:0))*.11):0
  for(let dx=-radius;dx<=radius;dx++){
    const sx=u+dx+offset
    if(sx<0||sx>=256)continue
    let surface=v
    if(f.ultra){
      // Follow each visible column of the supporting tile. Do not project
      // a horizontal strip through a ledge or onto a neighbouring bush.
      if(!solid(tileAt(r,sx+cx,floor)))continue
      while(surface<v+16&&s.kind[surface*256+sx]!==land)surface++
      if(surface>=v+16||surface+cy<y-4)continue
    }
    for(let dy=0;dy<3;dy++){
      const i=(surface+dy)*256+sx
      if(s.kind[i]!==land)continue
      const d=(dx/radius)**2+dy*.29
      if(f.ultra){
        const height=Math.max(0,surface+cy-y)
        if(d<1&&(s.pixels[i]&0xffffff)&&height<91)
          s.pixels[i]=mix(s.pixels[i],rgb(13,9,39),(.12+.46*(1-d))*(1-height/102))
      }else if(d<1.1)s.pixels[i]=mix(s.pixels[i],rgb(13,9,39),(d<.48?.47:.24)*(1-gap/110))
    }
  }
}

function illumination(s,f){
  const {cx,cy,r,time,env}=f
  let closest,dist=100
  function source(x,y,radius,hue,power){
    if(x< -radius||x>256+radius||y<40-radius||y>224+radius)return
    const d=Math.hypot(x-f.x,y-f.y)
    if(d<dist){dist=d;closest={x,y}}
    s.glow(x,y,radius,hue,power)
  }
  for(let j=0;j<10;j++){
    const type=r[0x170b+j]
    if(type!==5&&type!==1&&type!==0xb)continue
    const x=(r[0x171f+j]|r[0x1733+j]<<8)-cx+4
    const y=(r[0x1715+j]|r[0x1729+j]<<8)-cy+4
    source(x,y,23,ember,.62)
    s.dot(x-1,y+1,white,.84)
  }
  if(r[0x1490]){
    const c=[gold,blue,rgb(255,96,180),grass][(time>>3)&3]
    source(f.x,f.y-14,32,c,.5)
    s.star(f.x+12*Math.sin(time*.15),f.y-15+14*Math.cos(time*.15),c)
  }
  // Sample visible flame and jewel pixels, not guessed torch locations.
  const hot=env==='castle'||env==='ghost'||env==='valley'
  const crystal=env==='vanilla'||env==='cave'
  if(hot||crystal){
    // The brass centre of a message block shares the flame palette.
    const blocks=[]
    for(let j=0;j<12;j++)if(r[0x14c8+j]&&r[0x9e+j]===0xb9)
      blocks.push({x:(r[0xe4+j]|r[0x14e0+j]<<8)-cx,y:(r[0xd8+j]|r[0x14d4+j]<<8)-cy})
    const lights=[]
    for(let y=42;y<220&&lights.length<8;y+=2)for(let x=2;x<254&&lights.length<8;x+=2){
      const i=y*256+x,p=f.base[i],k=s.kind[i]
      const torch=hot&&k===actor&&p===0xff8c00
      const pane=env==='ghost'&&k===sky&&p===0xffffff&&f.base[i+256]===p
      const gem=crystal&&k===sky&&(p&255)>200&&(p>>8&255)>150&&(p>>16)<134
      if(!torch&&!pane&&!gem)continue
      if(torch&&blocks.some(b=>x>=b.x&&x<b.x+16&&y>=b.y&&y<b.y+16))continue
      if(lights.some(a=>(a.x-x)**2+(a.y-y)**2<24**2))continue
      lights.push({x,y})
      const beat=Math.sin(time*.28+x)+Math.cos(time*.15-y)
      source(x,y,hot?29:18,pane?blue:hot?ember:blue,(torch?.51:.16)+.035*beat)
      if(crystal&&beat>1.82)s.star(x,y,white)
      x+=20
    }
  }
  return closest
}

function scenery(s,f){
  const {cx,cy,r,time}=f
  for(let y=32-(cy&15);y<224;y+=16)for(let x=-(cx&15);x<256;x+=16){
    const u=x+cx,v=y+cy,t=tileAt(r,u,v)
    if(t===0x2b||t===0x2d||t===0x2e){
      if(((time+u*3+v*5)%126)<7)s.star(x+11,y+4,gold,.92)
    }
    if(!solid(t))continue
    // A few bent blades follow the grass lip, never the walkable outline.
    if(t===0x100&&['island','forest','donut'].includes(f.env)){
      const step=f.weather.kind==='wind'?.16:.054
      const bend=Math.round(Math.sin((f.ultra?time*.05+f.weather.drift*.06:time*step)+u*.16))
      for(const dx of [3,11]){
        const seed=f.ultra?noise(u+dx+v*113):0
        const px=x+dx+Math.floor(seed*4),i=y*256+px
        if(px<0||px>255||s.kind[i]!==land)continue
        const lip=f.ultra&&s.kind[i-256]===land&&f.base[i-256]===0?1:0
        s.dot(px,y-1-lip,grass,.79,true)
        if(seed<.73)s.dot(px+bend,y-2-lip,grass,.66,true)
      }
    }
    if(solid(tileAt(r,u,v+16)))continue
    // Floating platforms cast a short occlusion shadow onto the next surface.
    for(let d=16;d<=64;d+=16)if(solid(tileAt(r,u,v+16+d))){
      for(let dx=1;dx<=16;dx++)for(let j=0;j<3;j++){
        const px=x+dx+2,py=y+d+16+j
        if(px<256&&px>=0&&s.kind[py*256+px]===land)s.dot(px,py,rgb(21,8,36),.19-d/512)
      }
      break
    }
  }
}

export function contacts(){
  let last
  const parts=[]
  function burst(x,y,n,color,t,mode='dust',vx=0){
    for(let i=0;i<n&&parts.length<112;i++){
      const a=noise(t*17+i),b=noise(i*97+t),life=mode==='trail'?8:mode==='spark'?14:18
      parts.push({x,y,vx:vx+(a-.5)*(mode==='splash'?3:2.4),vy:-.3-b*(mode==='splash'?2.4:1.55),
        life,color:i%3===0?white:color,t,mode})
    }
  }
  function draw(s,f){
    const {r,time,cx,cy,env,calm,seq}=f
    const wx=f.x+cx,wy=f.y+cy
    const wet=!!r[0x75],air=!!r[0x72],vx=signed(r[0x7b]),vy=signed(r[0x7d])
    const trail=env==='forest'||env==='island'?grass:env==='cave'||env==='vanilla'||env==='castle'?stone:soil
    const lamp=f.ultra?lighting(s,f):illumination(s,f)
    scenery(s,f)
    if(!wet&&!r[0x74])shadow(s,f,wx,wy,r[0x187a]?10:7,lamp)
    const head=wy-(r[0x187a]?48:32)+(r[0x19]?0:12)
    const tile=tileAt(r,wx,head-3)
    const now={vx,vy,wx,wy,air,wet,power:r[0x19],coins:r[0xdbf],tile,head,seq,slots:[]}
    if(last&&(seq<=last.seq||seq-last.seq>10||Math.abs(last.wx-wx)+Math.abs(last.wy-wy)>64))reset()
    for(let j=0;j<12;j++){
      const state=r[0x14c8+j],id=r[0x9e+j]
      const x=(r[0xe4+j]|r[0x14e0+j]<<8)+8,y=(r[0xd8+j]|r[0x14d4+j]<<8)+16
      const prev=last?.slots[j]
      now.slots.push({state,x,y})
      if(!calm&&prev?.state===8&&state>=1&&state<=5)
        burst(prev.x,prev.y-8,6,id<4?[grass,fire,blue,gold][id]:gold,seq,'spark')
      if(state!==8||x-cx< -12||x-cx>268||y-cy<32||y-cy>245)continue
      if(!r[0x85]&&id!==0x35&&id!==0x7b&&id!==0x80)shadow(s,f,x,y,id<0x74?6:5,lamp)
      if(id===0x76||id===0x21)s.star(x-cx+5,y-cy-12,gold,.65)
    }
    if(last&&!calm){
      if(wet!==last.wet)burst(wx,wy-8,10,blue,seq,'splash')
      if(!wet&&!air&&last.air&&last.vy>0)
        burst(wx,wy-1,Math.min(11,2+(last.vy>>3)+(r[0x187a]?3:0)),trail,seq)
      if(air&&!last.air&&vy<0&&!wet)burst(last.wx,last.wy-1,4,trail,seq)
      if(!wet&&!air&&Math.abs(vx)>18&&seq%5<seq-last.seq){
        const skid=r[0x13dd]||Math.abs(vx)<Math.abs(last.vx)-2
        burst(wx-Math.sign(vx)*5,wy-1,skid?5:1,trail,seq,'dust',-vx/55)
        if(skid&&!f.ultra)burst(wx,wy+1,2,rgb(83,49,39),seq,'skid')
      }
      if(air&&r[0x140d]){
        for(let i=0;i<8;i++){
          const a=time*.42-i*.25
          s.dot(f.x+13*Math.cos(a),f.y-11+4*Math.sin(a),white,(8-i)/10)
        }
      }
      if(air&&r[0x19]===2&&(r[0x1407]||Math.abs(vx)>30))
        burst(wx-Math.sign(vx)*12,wy-17,1,white,seq,'trail',-vx/39)
      if(r[0xdbf]!==last.coins)burst(wx,wy-17,6,gold,seq,'spark')
      if(!f.ultra&&r[0x19]&&last.power!==r[0x19])burst(wx,wy-17,11,blue,seq,'spark')
      if(last.vy<0&&last.tile>=0x11e&&last.tile<=0x12f&&!solid(tileAt(r,last.wx,last.head-3)))
        burst(last.wx,last.head-8,9,soil,seq,'chip')
      if(wet&&seq%30<seq-last.seq)burst(wx,head,1,blue,seq,'bubble')
    }
    last=now
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i],t=seq-p.t
      if(t>=p.life){parts.splice(i,1);continue}
      const a=1-t/p.life,x=p.x-cx+p.vx*t,y=p.y-cy+p.vy*t
      if(p.mode==='skid')for(let j=0;j<6;j++)s.dot(x-j,p.y-cy,p.color,a*.63)
      else if(p.mode==='spark')s.star(x,y,p.color,a,1)
      else if(p.mode==='trail')for(let j=0;j<4;j++)s.dot(x+j,p.y-cy,p.color,a*.5)
      else if(p.mode==='bubble'){s.dot(x,y,white,a);s.dot(x+1,y+1,p.color,a)}
      else{
        const h=y+t*t*(p.mode==='dust'?.04:.088)
        s.dot(x,h,p.color,a);s.dot(x+1,h,p.color,a*.8)
        if(p.mode==='chip'||t<5)s.dot(x,h-1,p.color,a*.75)
      }
    }
    if(!calm&&wet&&Math.abs(vy)>6){
      for(let j=-9;j<=9;j++)if(s.kind[(f.y-12)*256+f.x+j]===water)
        s.dot(f.x+j,f.y-12+Math.sin(j*.7+time),white,.48)
    }
  }
  function reset(){parts.length=0;last=null}
  return {draw,reset}
}
