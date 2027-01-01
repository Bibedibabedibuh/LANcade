import {tile,silkColor,stridePhase} from './sprites.js'
import {arcadeKit} from './portraits.js'

export async function picture(name){
  const image=new Image()
  image.src=new URL('./neon/'+name+'.png',import.meta.url)
  await image.decode()
  return image
}

// Registration points on the two 3 × 2 sheets: spine x, helmet y, body
// scale. The feet leave the ground in the suspension phase of the gallop.
const frames=[
  [232,15,1],[210,16,1],[190,16,1],[232,16,1],[211,17,1],[190,18,1],
  [237,41,1.05],[212,57,1],[185,49,1.07],[227,30,1.05],[188,41,1],[183,33,1.04]
]
const hair={
  black:[.22,.19,.28],espresso:[.38,.26,.27],chestnut:[.69,.44,.32],
  auburn:[.84,.39,.29],copper:[1.1,.54,.32],honey:[1,.88,.72]
}
const palettes=new Map()
const masks=[null,[1.57,1.52,1.72],[.64,.45,.38],[.32,.29,.49]]
const edge=418, height=627
let sheets
export async function loadRiders(){
  sheets=await Promise.all([picture('gallop'),picture('actions')])
}

// Tint the racing silks, ponytail and coat once per pose. Full-size art for
// the followed lane, half-size textures for the rest of the field.
function texture(p,index,main){
  const kit=arcadeKit(p.portrait)
  const color=main?'':silkColor(p)
  const coat=main?0:(p.lane%3)+1
  const shade=hair[kit?.hair]||(!main&&kit?.hair!=='platinum'&&[.4,.28,.33])
  const source=sheets[index>=6?1:0]
  const sx=(index%3)*edge,sy=Math.floor(index%6/3)*height
  if(main&&!shade)return [source,sx,sy,edge,height]
  const key=[color,coat,kit?.hair].join('/')
  let poses=palettes.get(key)
  if(!poses){
    if(palettes.size>=20)palettes.delete(palettes.keys().next().value)
    palettes.set(key,poses=[])
  }
  if(poses[index])return poses[index]
  const w=main?edge:edge/2,h=main?height:314
  const ctx=tile(w,h)
  ctx.drawImage(source,sx,sy,edge,height,0,0,w,h)
  const frame=ctx.getImageData(0,0,w,h),a=frame.data
  const rgb=color&&color.slice(1).match(/../g).map(s=>parseInt(s,16)/255)
  const fur=masks[coat]
  const [spine,head]=frames[index]
  for(let y=0;y<h;y++){
    const row=y*height/h-head
    for(let x=0,i=y*w*4;x<w;x++,i+=4){
      if(a[i+3]<8)continue
      const r=a[i],g=a[i+1],b=a[i+2]
      if(rgb&&row<230&&g>r*1.14&&b>r*1.14&&g>23){
        const light=g*1.23+b*.45,gloss=Math.max(0,light-247)*.47
        a[i]=rgb[0]*light+gloss;a[i+1]=rgb[1]*light+gloss;a[i+2]=rgb[2]*light+gloss
      }else if(shade&&row<145&&x*edge/w<spine-9&&r>g&&g>b*1.12){
        a[i]*=shade[0];a[i+1]*=shade[1];a[i+2]*=shade[2]
      }else if(fur&&row>164&&r>g*1.3&&r>b*1.1){
        const v=.51*r+.47*g,hi=Math.max(0,g-81)*.43
        a[i]=v*fur[0]+hi;a[i+1]=v*fur[1]+hi;a[i+2]=v*fur[2]+hi
      }
    }
  }
  ctx.putImageData(frame,0,0)
  return poses[index]=[ctx.canvas,0,0,w,h]
}

// Project a small cached silhouette of each pose from the hoof contact point.
const shadows=new Map()
function shadow(index){
  if(shadows.has(index))return shadows.get(index)
  const ctx=tile(140,210)
  ctx.drawImage(sheets[index>=6?1:0],index%3*edge,Math.floor(index%6/3)*height,edge,height,0,0,140,210)
  ctx.globalCompositeOperation='source-in'
  ctx.fillStyle='#050524'
  ctx.fillRect(0,0,140,210)
  shadows.set(index,ctx.canvas)
  return ctx.canvas
}

function pose(p,now,moving,jump,age){
  if(p.kickAt!=null&&now>=p.kickAt&&now-p.kickAt<440)return 10
  if(jump>0&&jump<1)return jump<.18?6:jump<.78?7:8
  if(!moving)return 9
  if(age>=0&&age<110||p.attackAt!=null&&now-p.attackAt<230)return 11
  return Math.floor(stridePhase(p,now)*6)%6
}

export function paintRider(c,p,focus,now,moving,x,y,size,jump,motion){
  const age=p.swingAge??(now-Math.max(p.lastHitAt??-Infinity,p.missAt??-Infinity))
  const index=pose(p,now,moving,jump,age)
  const [spine,head,scale]=frames[index]
  const [image,sx,sy,w,h]=texture(p,index,p===focus)
  const stride=stridePhase(p,now)
  const bob=moving&&index<6?Math.cos((stride-.37)*Math.PI*2)*.021:0
  const lift=jump>0&&jump<1?4*jump*(1-jump):0
  const k=size/590*scale
  const left=-spine*k,top=-size*(1-bob+lift*.28)-head*k
  const attack=p.attackAt!=null&&now-p.attackAt<300
  const hit=p.stunAt!=null&&now-p.stunAt<800
  c.save()
  c.translate(x,y)
  c.save()
  c.globalAlpha=.66-lift*.35
  c.transform(.83,0,-.39,.33,0,0)
  c.drawImage(shadow(index),left,top+size*lift*.28,edge*k,height*k)
  c.restore()
  c.globalAlpha=p.online===false?.6:1
  if(attack&&p.attackSide==='left')c.scale(-1,1)
  if(hit&&motion)c.rotate(Math.sin(now*.033)*.05)
  c.drawImage(image,sx,sy,w,h,left,top,edge*k,height*k)
  if(hit||index===10){
    c.fillStyle='#ffcb45'
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3+(motion?now/135:0)
      c.beginPath();c.arc(Math.cos(a)*size*.12,top+size*(.015+.03*Math.sin(a)),size*.012,0,Math.PI*2);c.fill()
    }
  }
  if(motion&&moving&&!lift&&size>60){
    const boost=p.turboUntil>now
    const sparks=age>=0&&age<190
    for(let i=0;i<76;i++){
      const t=(stride*2+i*.137)%1
      const side=i%2?1:-1
      const dx=side*size*(.042+t*(.09+i%7*.079))
      const dy=size*(t*.18-Math.sin(Math.PI*t)*(.039+(i%5)*.031))
      c.globalAlpha=(1-t)*.9
      c.fillStyle=boost?'#52faff':sparks?'#ffde51':i%3?'#fb9971':'#fff4c0'
      const r=size*(1-t)*(.004+.0016*(i%4))
      c.fillRect(dx,dy,r,r*1.4)
    }
  }
  c.restore()
}
