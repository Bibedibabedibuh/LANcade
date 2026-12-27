import {actor,water,land,blue,white,gold,rgb,mix,wrap} from './pixels.js'
import {houses,castles,forts,points} from './territories.js'

const sea=rgb(72,185,253),shade=rgb(45,41,98)
const wisp=['..ooo..','.owwwo.','owowowo','owowowo','owwwwwo','owopowo','oo.o.oo']
const buildings=[...houses,...castles,...forts]
const sin=Math.sin
function plume(s,x,y,t,wind){
  for(let n=0;n<4;n++){
    const d=(t*.16+n*5)%20,u=x+sin(d*.39)*1.5+d*(.18+wind*.15)
    for(let i=0;i<3+(d>>3);i++)s.dot(u+i,y-d,white,.6*(1-d/20))
    s.dot(u+1,y-d-1,white,.42*(1-d/20))
  }
}

export function diorama(s,f){
  const {pose,cx,cy,time:t,base,weather:w}=f,{kind,pixels}=s
  const m=pose.map,wind=w.wind,open=m===0||m===1||m===3
  const speed=t*.21+w.drift*.15
  const front=wrap(speed,512)-128
  for(let y=41;y<205;y++){
    const v=y+cy,edge=Math.round(front+sin(v*.096)*7+sin(v*.025)*12-y*.19)
    for(let x=18;x<238;x++){
      const i=y*256+x,k=kind[i],u=x+cx
      if(!k||k===actor)continue
      if(k===water&&m<5){
        if((u*7+v*19+Math.floor(t*.65))%91===0)pixels[i]=mix(pixels[i],sea,.5)
        // The narrow twin falls on the main world descend into Soda Lake.
        if(!m&&((u>=240&&u<248&&v<31)||(u>=248&&u<256&&v>=80&&v<=112)||(u>=232&&u<240&&v>=128&&v<=176))){
          const phase=(v-Math.floor(t*.85)+u*11)&15
          if(phase<5)pixels[i]=mix(pixels[i],phase===0?white:blue,.71-phase*.08)
        }
      }
      if(!open)continue
      const c=base[i],g=c>>8&255
      if(k===land&&g>(c>>16)+32&&g>(c&255)+32){
        const bend=sin(t*.064+u*.13+v*.079+wind)
        if(bend>.32&&kind[i-1]===land&&kind[i+1]===land){
          const j=i+(bend>.72?1:-1),q=base[j]
          if((q>>8&255)>(q&255)+22&&Math.abs((q>>8&255)-g)>28)
            pixels[i]=mix(pixels[i],pixels[j],.55)
        }
      }
      // A stepped shadow moves under the buildings and ownership sprites.
      const distance=x-edge
      if(distance>0&&distance<64&&(c&0xffffff))
        pixels[i]=mix(pixels[i],shade,(distance<4||distance>59?.065:.14)+(w.rain?.11:0))
    }
  }
  if(m===1)plume(s,107-cx,98-cy,t,wind)
  if(m===0){
    // Foam at each river outlet and steam from the open caldera.
    for(const [u,v] of [[244,30],[252,111],[236,175],[125,189]])
      for(let j=0;j<9;j++){
        const d=(t*.25+j*3)%11
        s.dot(u+j-4-cx,v-cy-d*(1-d/11),white,1-d/11)
      }
    plume(s,232-cx,308-cy,t,wind)
  }
  if(m===5||m===6){
    for(let j=0;j<24;j++){
      const x=22+wrap(37*j,211),y=45+wrap(j*79,151)
      if(kind[y*256+x]!==land)continue
      const a=sin(j*3+t*.06)
      if(a>.72)s.star(x,y,j%2?white:gold,(a-.72)*3,1)
    }
    // Trace the unlocked star paths by their actual pale ground colour.
    for(let y=41;y<205;y++)for(let x=18;x<238;x++){
      const i=y*256+x,c=base[i]
      if(kind[i]===land&&c===(m===5?0xceffff:0xf7f7a5)&&
        ((x+cx+2*(y+cy)-Math.floor(t*.63))&63)===0&&((x+y)&3)===0)s.star(x,y,gold,.88)
    }
  }
  for(const id of buildings){
    const [map,tx,ty]=points[id]
    if(m!==map)continue
    const x=tx*16+8-cx,y=ty*16+8-cy
    if(x<17||x>=239||y<40||y>=206)continue
    const haunted=houses.includes(id)
    if(haunted){
      const a=t*.036+id,u=x+Math.cos(a)*13,v=y-10+sin(a)*6
      for(let j=0;j<wisp.length;j++)for(let i=0;i<7;i++){
        const k=wisp[j][i]
        if(k!=='.')s.dot(u+(sin(a)>0?i-3:3-i),v+j-3,k==='o'?shade:k==='p'?rgb(255,132,165):white,.86)
      }
    }else if(id!==49&&id!==50)plume(s,x+5,y-14,t+id,wind)
    if(w.night>.24){
      for(const dx of [-3,3])for(let dy=0;dy<2;dy++){
        const h=y-(haunted?5:10)+dy
        s.dot(x+dx,h,dy?gold:white,w.night)
        s.dot(x+dx+1,h,gold,w.night*.83)
      }
    }
  }
}

export function contested(s,f,x,y,radius,owner,attacker,defense,age,old){
  const {time}=f
  const reach=radius+1
  for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){
    const i=(y+dy)*256+x+dx
    if(s.kind[i]!==actor||s.pixels[i]!==owner)continue
    const angle=Math.atan2(dy,dx)
    if(age>=0&&age<28&&dx*dx+dy*dy>(age*reach/25)**2){
      s.pixels[i]=old||white
      continue
    }
    if(attacker){
      const a=Math.cos(angle-time*.104),b=Math.cos(angle+time*.141)
      if(a>.44||b>.48){
        s.pixels[i]=mix(a>b?owner:attacker,white,Math.max(a,b)>.98?.65:.12)
        continue
      }
    }
    const glint=Math.cos(angle-time*.048)
    if(glint>.77)s.pixels[i]=mix(owner,white,glint>.95?.65:.34)
  }
  if(defense!=null){
    const d=defense/44
    for(let j=0;j<64;j++){
      const a=j*Math.PI/32,r=reach+5*d
      s.dot(x+r*Math.cos(a),y+r*Math.sin(a),j%3?blue:white,1-d)
    }
    for(let j=0;j<6;j++)for(const side of [-1,1]){
      s.dot(x+side*4,y-reach-6+j,white,1-d)
      s.dot(x+side*(4-j*.8),y-reach-1+j*.72,blue,1-d)
      s.dot(x+side*j*.8,y-reach-6,white,1-d)
    }
  }
}
