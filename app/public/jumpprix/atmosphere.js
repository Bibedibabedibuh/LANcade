import {wrap,rgb,mix,noise,white,gold,blue,fire,sky,land,actor,water,lava} from './pixels.js'
import {zones} from './zones.js'
import {houses,castles,forts} from './territories.js'

const regions=new Map()
for(const [key,zone] of Object.entries(zones))
  for(const entry of zone.levels||[])regions.set(entry[1]??entry,key)
const underground=new Set(['vanilla','cave','castle','ghost','deep','star','valley','bonus'])
const submaps=['plains','island','vanilla','forest','valley','special','star']
export function environment(r,p){
  if(p.scene==='map')return submaps[p.map]||'plains'
  const {level}=p,tiles=r[0x1931]
  if(r[0x85])return 'deep'
  // The main course ID survives pipes and doors. Check the active room
  // before inheriting any decoration from the region on the world map.
  if(tiles===4&&level!==40)return 'bonus'
  // Yoshi Wings bonus skies ($0C8 / $1C8) share their parent level ID.
  if(tiles===6&&(p.room&0xffff)===0xddcf)return 'sky'
  if(tiles===12&&(p.room&0xffff)===0xe4ec)return 'sky'
  if(tiles===5||houses.includes(level))return 'ghost'
  if(tiles===1||castles.includes(level)||forts.includes(level))return 'castle'
  const region=regions.get(level)||'plains'
  if(tiles===3&&!['star','vanilla','valley'].includes(region))return 'cave'
  if(region==='vanilla'&&tiles!==3&&tiles!==6)return 'plains'
  return region
}
export const outdoors=env=>!underground.has(env)
const haze=rgb(187,218,255),sun=rgb(255,215,132),violet=rgb(122,99,211)
const sine=Float32Array.from({length:256},(_,i)=>Math.sin(i*Math.PI/128))
const wave=n=>sine[Math.floor(n)&255]
const cloudRows=[4,6,7,9,13,16,17,21,22,22,21,18]
const hudHeight=36
const marine=rgb(15,24,95),lagoon=rgb(71,219,239),pine=rgb(13,57,64)
const amber=rgb(255,178,91),dusk=rgb(110,81,170),twilight=rgb(128,133,204)
const openings=[8,119,204]

// Draw a few shafts as spans in the distant layer. Keep a penumbra
// and a thin satellite ray, with distinct spacing for each opening.
function shafts(s,f,deep,cave){
  const {pixels,kind}=s,{cx,time,weather:w}=f
  const strength=deep?.22:cave?.11:(.16+.07*w.warm)*(1-w.night)*(w.rain?.29:1)
  if(!strength)return
  const tint=deep||cave?blue:mix(white,sun,w.warm)
  const origin=cx*.19+wave(time*.22)*5
  for(let y=0;y<224;y++){
    const z=1-y/240,row=y*256
    const skew=Math.floor(y*(deep?.31:.43)+origin+(deep?wave(y*2+time*.6)*2:0))
    for(let n=0;n<3;n++){
      const start=wrap(openings[n]-skew,326)-40
      const width=(n===1?10:17)+(y>>4)
      const gain=strength*z*(.86+.14*wave(time*.5+81*n))
      for(let d=Math.max(0,-start);d<width+8&&d+start<256;d++){
        const i=row+start+d
        if(kind[i]!==sky)continue
        const k=d<width?Math.min(1,(d+1)/4,(width-d)/8):d>=width+4?.32:0
        if(k)pixels[i]=mix(pixels[i],tint,gain*k)
      }
    }
  }
}
function backdrop(s,{cx,cy,time,env,weather:w}){
  const {kind,pixels}=s
  const inside=!outdoors(env),cave=env==='cave'||env==='vanilla'
  const forest=env==='forest',deep=env==='deep'
  if(!inside&&!['island','forest','twin'].includes(env)){
    for(let n=0;n<6;n++){
      const x=wrap(47+n*141-cx*.23+time*(.052+.013*(n%3)),500)-50
      const y=49+wrap(n*29-cy*.06,65)
      for(let j=0;j<12;j++)for(let dx=-cloudRows[j];dx<=cloudRows[j];dx++)
        s.dot(x+dx,y+j,j<9?white:haze,.13,true)
    }
  }
  if(forest||deep||env==='island'||env==='donut'||cave)shafts(s,{cx,time,weather:w},deep,cave)
}

// Indexed palette ramps preserve hard pixel outlines and the exact HUD.
// Keep actors bright enough to read against night and cloud shadows.
export function atmosphere(s,f){
  const {map,env,time,cx,cy,weather:w,ultra,calm}=f
  const {kind,pixels}=s
  const outside=outdoors(env),night=outside?w.night:env==='star'?.67:0,warm=outside?w.warm:0
  const fog=outside&&w.kind==='fog'?w.power:env==='ghost'?.75:0
  const cloud=outside?(w.shade+.043)*(1-night*.62):0
  if(ultra&&!map&&env!=='bonus')backdrop(s,f)
  const tint=warm?rgb(255,139,71):white
  const flash=outside||env==='ghost'?w.flash:0
  const shadow=s.cloud||(s.cloud=new Float32Array(512))
  if(cloud)for(let x=0;x<512;x++){
    const z=x+cx*.4+time*(w.kind==='wind'?.4:.09)
    shadow[x]=cloud*(.5+.25*wave(z)+.25*wave(z*2.7))
  }
  const swap=env==='special'?mix(blue,violet,(wave(time*.28)+1)/2):0
  const graded=ultra&&!map&&env!=='bonus'
  const grove=env==='forest'||env==='island'
  for(let y=map?40:0;y<224;y++){
    const row=y*256,fogBand=fog*(.035+Math.max(0,y-135)*.0016+.032*wave(y*6+time*.35))
    // One tint per palette band, shared by every pixel on this scanline.
    // The effect only touches the scenery behind the playable plane.
    const z=(y>>3)/27
    let dye=haze,depth=graded?Math.floor((224-y)/28)*.009:0
    if(graded&&env==='deep'){
      dye=z<.3?lagoon:marine
      depth=z<.3?(.3-z)*.85:(z-.3)*.65
    }else if(graded&&outside){
      dye=grove?pine:haze
      depth=grove?.32*z*z:.11*z
      if(warm){
        const setting=mix(dusk,amber,Math.min(1,z*1.6))
        dye=mix(dye,setting,warm*(grove?.65:1))
        depth+=warm*Math.abs(z-.3)*(grove?.20:.39)
      }
    }
    const shade=Math.floor(y/6)*.3
    const midnight=rgb(5+shade*3,11+shade*3,76+shade*5)
    const horizon=graded&&night&&outside?mix(midnight,twilight,.27*z*z):midnight
    let last=-1,dyed
    const stripe=32+Math.round(y*.25+wave(y*2+time*.12)*14+wave(y*3)*7)
    for(let x=0;x<256;x++){
      const i=row+x,k=kind[i]
      if(!k||map&&k===actor)continue
      const distant=k===sky,scale=k===actor?.19:distant?1:.68
      let c=pixels[i]
      if(!(c&0xffffff)&&!distant)continue
      // Reuse the palette transform across runs of identical background
      // pixels. Cloud shadow varies with x and must stay outside the cache.
      if(distant&&c===last)c=dyed
      else{
        const source=c
        if(distant&&depth)c=mix(c,dye,depth)
        if(distant&&swap)c=mix(c,swap,.09)
        if(warm)c=mix(c,tint,warm*scale*.20)
        if(night){
          const weight=distant?1:map?.74:k===actor?.5:.84
          c=mix(c,distant?horizon:rgb(19,24,91),
            night*scale*weight*(distant?.885-shade*.017:.6))
        }
        if(distant){last=source;dyed=c}
      }
      if(cloud)c=mix(c,rgb(47,64,99),shadow[stripe+x]*scale)
      if(fogBand>0)c=mix(c,haze,scale*fogBand)
      if(flash)c=mix(c,white,scale*flash*.25)
      pixels[i]=c
    }
  }
  if(night>.2&&!map){
    for(let i=1;i<=(w.rain?11:53);i++){
      const x=wrap(i*73-cx*.12,256),y=wrap(i*i*13-cy*.1,115)
      if(y>=hudHeight)s.dot(x,y,white,night*(.66+.3*wave(i*87+time*2)),true)
    }
  }
  if(calm)return
  if(!map&&ultra&&(env==='chocolate'||env==='valley'||env==='castle'||env==='deep'||env==='special')){
    // Sample one neighbouring background pixel at most. No sprite warping.
    for(let y=0;y<224;y++){
      if(env==='castle'&&y<160)continue
      const delta=Math.round(wave(y*11+time*3)*(env==='castle'?.7:1))
      if(!delta)continue
      for(let j=1;j<255;j++){
        const x=delta===1?j:255-j,i=y*256+x
        if(kind[i]===sky&&kind[i+delta]===sky&&wave(x*2+time)>.15)pixels[i]=pixels[i+delta]
      }
    }
  }
}

// Cosmetic precipitation has a world-space seed, no use of gameplay RNG.
export function motes(s,f){
  const {map,time,cx,cy,env,weather:w,calm,ultra}=f
  const windy=w.kind==='wind',snow=w.kind==='snow',outside=outdoors(env)
  if(outside&&(snow||windy||w.rain)){
    const count=Math.floor(w.power*(calm?12:snow?68:windy?14:w.kind==='storm'?108:70))
    for(let i=0;i<count;i++){
      const speed=(.8+noise(i)*.45)*(calm?.45:1)
      const x=wrap(i*73+(ultra?w.drift*speed*(windy?1.5:snow?.82:1):time*speed*(windy?2.3:snow?.3:-.7))-cx+(snow?5*wave(i*99+time):0),256)
      const y=wrap(i*47+time*speed*(w.rain?3.5:snow?.74:.1)-cy,224)
      // A streak extends up to three pixels above its anchor.
      if(!map&&y<hudHeight+3)continue
      if(snow){
        s.dot(x,y,white,.84);if(i%3===0)s.dot(x+1,y,white,.55)
      }else if(windy){
        for(let d=0;d<9;d++)s.dot(x-d,y+wave(time*2+i*77-d*6),white,(9-d)*.051)
      }else{
        const k=s.kind[Math.round(y)*256+Math.round(x)]
        if(!map&&k===land&&s.kind[(Math.round(y)-1)*256+Math.round(x)]===land)continue
        if(k===water||!map&&k===land){
          s.dot(x+1,y-1,blue,.58);s.dot(x-1,y-1,white,.55)
        }else for(let d=0;d<4;d++)s.dot(x+(ultra?-Math.round(d*w.wind/3.5):d>>1),y-d,haze,.52-d*.093)
      }
    }
  }
  if(map||env==='bonus')return
  const count=ultra&&env==='chocolate'?0:calm?4:ultra?25:14
  for(let i=0;i<count;i++){
    const seed=noise(i+53),t=time*(.47+seed*.5),drift=wave(i*19+t)*6
    const floating=env==='deep'||env==='valley'||env==='castle'||env==='ghost'
    const x=wrap(i*113-cx*.66+drift+(floating?0:t*(env==='twin'?.95:.23)),256)
    const y=42+wrap(i*79-cy*.38+t*(floating?-.48:.29),181)
    const a=.43+.32*wave(t*3+i*73)
    if(env==='deep'){
      s.dot(x,y,white,.8);s.dot(x+1,y-1,blue,.75);s.dot(x+2,y,blue,.5);s.dot(x+1,y+1,white,.36)
    }else if(env==='vanilla'||env==='cave'){
      if(i%4===0){
        const v=42+wrap(t*2.35+i*83,270)
        s.dot(x,v,blue,.82,true);s.dot(x,v-1,white,.65,true)
      }else if(i%5===0)s.star(x,y,blue,a)
      else s.dot(x,y,haze,a,true)
    }else if(env==='forest'){
      if(i%3===0){
        s.dot(x,y,rgb(129,212,32),.86);s.dot(x+1,y+wave(time*3),gold,.7)
      }else{
        if(ultra)s.glow(x,y,5,gold,a*.27)
        s.dot(x,y,white,a+.21)
      }
    }else if(env==='star'||env==='special'){
      s.star(x,y,i%2?gold:blue,a,1)
    }else if(env==='island'&&i<3){
      const wing=wave(time*13+i*27)>0?1:0,c=i%2?gold:rgb(255,154,179)
      s.dot(x,y,white,.85,true)
      for(const d of [-1,1]){
        s.dot(x+d,y-wing,c,1,true);s.dot(x+d*(1+wing),y-1-wing,c,.85,true)
      }
    }else{
      const dust=env==='chocolate'?sun:env==='valley'||env==='castle'?fire:env==='island'?rgb(255,192,218):white
      s.dot(x,y,dust,a,true)
      if(i%5===0)s.dot(x+1,y,dust,a*.75,true)
    }
  }
  if((env==='star'||w.night>.7&&outside)&&time%300<75){
    const t=time%300
    for(let i=0;i<16;i++)s.dot(t*4-i,46+t*.96-i*.24,white,(16-i)/16,true)
  }
}

export function liquids(s,f){
  const {pixels,kind}=s,{time,ultra,env,map,cx,cy}=f
  const deep=env==='deep'
  // Enhanced also draws caustics on solid tiles in submerged rooms.
  const start=40*256
  if((ultra||!deep)&&kind.indexOf(water,start)<0&&kind.indexOf(lava,start)<0)return
  for(let x=0;x<256;x++){
    let surface=-1
    for(let y=40;y<224;y++){
      const i=y*256+x,k=kind[i]
      if(!k)continue
      if(k===lava){
        if(kind[i-256]!==lava){
          if(!ultra&&!((x+cx)&15))s.glow(x,y-2,33,fire,.28+.06*wave(time*4+x*6))
          if(wave(x*14+time*6)>.25)s.dot(x,y,gold,.78)
        }
        if(wave(x*7+y*13+time*5)>.84&&wave(x*19-y*4-time*3)>.5)
          pixels[i]=mix(pixels[i],gold,.24)
      }else if(k===water){
        if(kind[i-256]!==water&&!(y>41&&kind[i-512]===water)){
          surface=y
          if((!map||kind[i-256])&&wave(x*10+time*4)>.03)pixels[i]=mix(pixels[i],white,.53)
        }
        const dy=y-surface,u=x+cx,v=y+cy
        if(ultra&&surface>40&&dy>=0&&dy<(map?10:29)){
          const sx=x+Math.round(wave(y*9+time*4)*2)
          const src=(surface-dy-1)*256+sx
          if(sx>=0&&sx<256&&kind[src]&&kind[src]!==water)
            pixels[i]=mix(pixels[i],pixels[src],.32*(1-dy/(map?10:29)))
        }
        if(!ultra&&wave(u*5+v*17+time*3)>.91&&wave(u*7-v*11-time)>.65)
          pixels[i]=mix(pixels[i],white,.42)
        if(!map&&dy===0&&wave(u*7+time*3)>.62){
          s.dot(x,y-1,white,.76);s.dot(x+1,y-1,blue,.58)
        }
        if(map&&kind[i-1]===land&&kind[i+1]===water&&wave(y*23-time*6)>.33)
          pixels[i]=mix(pixels[i],white,.6)
      }else if(!ultra&&deep&&k===land&&wave((x+cx)*8+time*2)+wave((y+cy)*11-time*3)>1.52){
        pixels[i]=mix(pixels[i],blue,.19)
      }
    }
  }
}
