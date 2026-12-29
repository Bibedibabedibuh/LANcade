// All art is painted on a low-resolution grid. The riders are made in layers so
// knees, hooves, reins, saddle and the jockey can move independently.
import {arcadeKit} from './portraits.js'

const hairColours={
  auburn:   ['#421c2c','#883730','#e97541'],
  chestnut: ['#502330','#a55436','#ffad62'],
  platinum: ['#ae755c','#ffda94','#fffce4'],
  black:    ['#25182e','#46304b','#99608c'],
  copper:   ['#702839','#cc6031','#ffc572'],
  espresso: ['#2c1728','#5c2c30','#bb6747'],
  honey:    ['#955039','#f39e45','#ffe99b']
}
export const silks = [
  ['#ff4a39','#a21b46','#ffae52'], ['#27e3ef','#255bba','#affffa'],
  ['#fe78cc','#9a2778','#ffcaeb'], ['#b589ff','#6035af','#f1dbff'],
  ['#6967ea','#402577','#ff6d98'], ['#85f25e','#1c9171','#dfef59'],
  ['#ff8b23','#bb383f','#ffe05c'], ['#e1eaff','#7374af','#fff'],
  ['#08dcb4','#176f8b','#93ffe2'], ['#dc7732','#963a39','#ffd989'],
  ['#ac51db','#462b80','#ffa9eb'], ['#ffe336','#e45f26','#fff99c']
]
export const silkColor=p=>globalThis.parent?.PARTY?.playerColor?.(p.id)||silks[p.avatar%silks.length][0]
function riderSilks(p){
  const original=silks[p.avatar%silks.length],base=silkColor(p)
  if(base===original[0])return original
  const rgb=base.slice(1).match(/../g).map(hex=>parseInt(hex,16))
  const blend=target=>'rgb('+rgb.map(n=>Math.round((n+target)/2)).join(',')+')'
  return [base,blend(0),blend(255)]
}
const coats = [
  ['#4b2137','#822d2c','#c64a2f','#ee7843','#ffbd6a','#231934','#492036'],
  ['#342335','#553346','#855155','#aa695c','#e49b78','#1c1930','#352239'],
  ['#703b41','#b35e32','#e68e3e','#ffc361','#fff08a','#6a3130','#a85228'],
  ['#4a3656','#8c7698','#c8bcbe','#f5e1c4','#fff8e6','#38263e','#684260']
]
const ink='#170f2b', paper='#fffae8', silver='#ccc9dc', gold='#ffc33d'
const tau=2*Math.PI
const atlas = new Map()

export function tile(width,height) {
  const image=document.createElement('canvas')
  image.width=width
  image.height=height
  return image.getContext('2d')
}

// Hock and hoof positions through one stride, viewed along the track.
// The two hind feet land in sequence, push back together, then fold up
// behind the horse while the forelegs take its weight. Coordinates are
// measured from the track, so the planted hoof stays put as the hip rises.
const stride = [
  // hock x/y, hoof x/y, exposed sole
  [10,78,  6, 86,0], [ 8,81, 6, 95,0], [ 9,85, 8,102,0],
  [10,88, 11,106,0], [12,87,14,104,0], [14,82,17, 94,1],
  [14,78, 17, 81,1], [13,77,14, 75,1], [12,77, 9, 79,0]
]
const hurdle = [
  [ 9,85, 9,103,0], [11,88,13,106,0], [13,85,15,101,0],
  [13,80,16, 92,1], [14,76,15, 82,1], [13,76,10, 78,1],
  [12,78, 7, 85,0], [ 9,81, 6, 96,0], [ 9,85, 9,103,0]
]
const {sin,cos,round}=Math
function sample(keys,t){
  const i=Math.floor(t), f=t-i
  return keys[i].map((n,j)=>round(n+(keys[(i+1)%keys.length][j]-n)*f))
}
function paint(id,frame,pose,arm,suit,kit){
  const ctx=tile(112,122)
  ctx.translate(56,7)
  const run=pose==='run', hop=pose==='jump', buck=pose==='kick'
  const phase=frame*tau/(run?18:hop?16:12)
  const kick=buck?Math.max(0,sin(phase/2)):0
  const lift=hop?Math.max(0,sin(phase/2)):0
  const sway=run?round(sin(phase-.9)):0
  const hip=run?round(3.6*sin(phase-.86)+.9*cos(2*phase))
    :round(2*lift*cos(phase)-10*kick)
  const rider=run?round(2.8*sin(phase-1.42)-.7)
    :round((hop?-5*lift:buck?-4*kick:sin(phase)))
  const [chestnut,dark,fur,gloss,shine,black,mane]=coats[id%4]
  const [base,shade,rim]=suit
  const r=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function p(c,...v){
    ctx.fillStyle=c
    ctx.beginPath()
    ctx.moveTo(v[0],v[1])
    for(let i=2;i<v.length;i+=2)ctx.lineTo(v[i],v[i+1])
    ctx.closePath()
    ctx.fill()
  }
  function halves(fn){
    for (const sign of [-1,1]){
      ctx.save()
      ctx.scale(sign,1)
      fn(sign)
      ctx.restore()
    }
  }
  // Draw a tapered bone between two articulated joints.
  function segment(c,x,y,u,v,a,b){
    const len=Math.hypot(u-x,v-y)||1
    const dx=(v-y)/len, dy=(x-u)/len
    p(c,x-dx*a,y-dy*a,x+dx*a,y+dy*a,u+dx*b,v+dy*b,u-dx*b,v-dy*b)
  }
  // The farther knees fold underneath the chest during the flight phase.
  halves(sign=>{
    const a=phase+sign*.47
    const bend=hop?Math.max(0,sin(Math.min(Math.PI,frame*Math.PI/12)))
      :run?(1+cos(a-2.2))/2:0
    const x=5+(run?round(2*sin(a)):0), y=82-round(10*bend)
    const toe=4+round(3*bend), foot=94-round(18*bend)
    segment(ink,6,63,x,y,4,3)
    segment(chestnut,6,62,x,y,3,1)
    segment(ink,x,y-2,toe,foot,2.7,1.9)
    segment(dark,x,y,toe,foot,1.3,1)
    r('#927a86',toe-1,foot-7,3,4)
    r(ink,toe-3,foot-4,6,5)
    r('#60526a',toe-2,foot-3,4,2)
  })
  const shoes=[]
  halves(sign=>{
    const lead=sign===1?1.35:0
    let [x,y,toe,foot,sole]=run?sample(stride,(frame/2+stride.length-lead)%stride.length)
      :hop?sample(hurdle,Math.max(0,frame/2-lead*.46)):[10,85,10,106,0]
    if(buck){
      x+=round(7*kick)
      y-=round(18*kick)
      toe+=round(15*kick)
      foot-=round(49*kick)
      sole=kick>.35
    }
    const root=10+sign*sway
    // Thigh tapers into the hock, narrower cannon, fetlock and pale sock.
    segment(ink,root,62+hip,x,y,6.7,3.8)
    segment(chestnut,root,62+hip,x,y,5.6,2.6)
    segment(dark,root+1,64+hip,x+1,y-1,4,1.7)
    segment(fur,root+3,64+hip,x+2,y-2,2,1)
    r(ink,x-3,y-3,7,5)
    r(chestnut,x-2,y-3,5,4)
    r(fur,x,y-3,2,2)
    if(!sole||foot>y+3){
      segment(ink,x,y,toe,foot-2,3.2,2.45)
      segment(chestnut,x,y,toe,foot-2,2.1,1.6)
      segment(dark,x+1,y,toe+1,foot-3,1.2,.7)
    }else{
      segment(ink,x,y,toe,foot,3.4,2.8)
      segment(chestnut,x,y,toe,foot,2,2)
    }
    if(!sole){
      r(ink,toe-3,foot-9,6,7)
      r(silver,toe-2,foot-8,4,5)
      r(paper,toe,foot-8,2,4)
      p(ink,toe-3,foot-4,toe+3,foot-4,toe+4,foot+1,toe-4,foot+1)
      r('#6b5264',toe-2,foot-3,5,2)
      r('#d79b72',toe+1,foot-3,2,1)
    }else shoes.push([toe*sign,foot-2])
  })
  // One side of the poll peeks out beyond the rider's shoulder.
  ctx.save()
  ctx.translate(-sway,run?round(2*sin(phase+.6)):round(3*kick+lift))
  p(ink,-7,15,-14,13,-20,5,-20,13,-18,17,-20,20,-17,27,-11,38,8,39,12,24,7,16)
  p(fur,-7,17,-15,14,-19,9,-18,14,-16,17,-18,21,-12,30,-4,30)
  p(chestnut,-19,10,-16,14,-17,15)
  p(gloss,-17,17,-15,15,-11,17,-14,21,-17,23)
  p(black,-15,15,-10,12,-2,19,-1,36,-11,21,-15,23)
  r(chestnut,-19,19,6,2)
  r(gold,-18,19,2,2)
  ctx.restore()
  // Athletic croup and long, converging haunches. The saddle and pelvis
  // follow the hip, with a slight roll between the leading and trailing legs.
  ctx.save()
  ctx.translate(sway,hip)
  halves(sign=>{
    const roll=run?round(sign*1.5*sin(phase)):0
    p(ink,-1,38,12,38,16,45,17,56,17,64,15,70,12,75+roll,7,75+roll,2,70,-1,69)
    p(chestnut,0,45,10,44,15,53,16,62,14,69,11,73+roll,8,73+roll,3,66)
    p(dark,0,50,12,50,15,55,15,64,12,70+roll,8,69+roll,4,64)
    p(fur,0,52,10,50,14,55,15,61,12,67+roll,8,66+roll,4,62)
    p(gloss,3,54,10,52,13,56,12,60,8,63,5,60)
    p(shine,6,55,10,54,12,56,9,56,7,58,5,58)
    p(dark,2,56,6,62,5,66,2,63)
    if(sign>0)r(shine,15,57,1,6)
    p(gloss,14,63,13,68,11,70,12,67)
    p(ink,0,40,13,41,16,47,15,52,8,54,0,54)
    p('#702b33',0,42,12,43,14,49,10,51,0,52)
    r('#df814b',0,50,10,1)
  })
  // A tapered tail streams back, with delayed ripples toward the free end.
  const trail=[]
  for(let i=0;i<20;i++){
    const t=i/19
    const wave=sin(phase-3.6*t)*(run?8:3)
    const x=round(t*(wave-1)-t*t*(kick*23+lift*17))
    const y=55+round(t*(35-kick*15-lift*12-(run?10+4*cos(phase-t*2):0)))
    const width=i>16?1:i<3?2:i<9?4:i<14?3:2
    trail.push([x,y,width])
  }
  for(const [x,y,w] of trail)r(ink,x-w-1,y-1,w*2+2,5)
  for(const [x,y,w] of trail){
    r(black,x-w,y,w*2,3)
    r(mane,x-w+1,y,1,3)
    if(w>2)r(mane,x+1,y,1,2)
  }
  r(dark,-2,56,4,2)
  ctx.restore()
  // Rear-facing soles only appear when the legs fold or kick towards us.
  for(const [x,y] of shoes){
    ctx.save()
    ctx.translate(x,y)
    const scale=buck?.8+.2*kick:.57
    ctx.scale(scale,scale)
    r(ink,-7,-6,14,13);r(ink,-5,-8,10,17)
    r('#927b8b',-5,-5,10,11);r('#dab99e',-4,-6,8,2)
    r('#493445',-3,-3,6,7);r(ink,-1,0,2,6)
    r(paper,-5,-4,2,4);r(ink,-5,2,2,2);r(ink,3,2,2,2)
    ctx.restore()
  }
  ctx.save()
  ctx.translate(sway,rider)
  // Narrow racing saddle, breeches, bent knees and brass stirrups.
  halves(()=>{
    if(kit){
      p(ink,0,33,9,33,15,38,19,43,18,49,15,46,11,49,0,49)
      p('#87769d',0,35,9,35,14,39,17,44,14,44,10,47,0,47)
      p(silver,0,36,10,36,14,41,10,45,0,46)
      p(paper,1,37,9,36,12,40,9,43,1,44)
      p(shade,11,36,14,38,18,44,16,44,12,40)
      r(kit.trim,14,41,2,2)
    }else{
      p(ink,-1,34,10,34,16,39,19,44,17,50,14,46,9,49,-1,49)
      p('#9485ac',0,36,9,36,15,40,17,45,14,44,9,47,0,47)
      p(silver,1,36,9,36,14,40,11,44,2,46)
      p(paper,2,36,9,36,12,39,10,42,3,43)
    }
    r(ink,15,44,5,11);r('#46324a',17,46,2,7)
    r(ink,15,53,7,5);r(gold,19,49,2,8);r(gold,16,56,5,1)
  })
  // The jockey folds forward over the withers as the horse clears a rail.
  const lean=lift*.26+(run?.045*(1+cos(phase)):0)
  ctx.translate(-sway,round(36*lean))
  ctx.scale(1,1-lean)
  // The right arm is a separate moving layer during a rhythm stroke.
  if(arm!=='stroke'){
    ctx.save()
    if(arm==='left')ctx.scale(-1,1)
    ctx.translate(22,33)
    ctx.rotate(arm==='left'||arm==='right'?1.42:.47)
    r(ink,-1,-25,2,28);r(ink,-2,-27,4,8);r('#a06860',0,-25,1,10)
    r(gold,-1,-8,2,2)
    ctx.restore()
  }
  halves(sign=>{
    if(kit){
      // Fitted racing silks. Keep the shoulder and glove anchors aligned
      // with the independent stroke animation and the reins.
      if(sign<0||arm!=='stroke'){
        p(ink,9,14,15,17,21,28,25,30,25,36,19,37,12,29,9,23)
        p(shade,10,16,14,18,20,29,23,31,20,34,14,27)
        p(base,11,17,14,18,19,28,17,29,13,24)
        p(paper,14,20,16,22,13,25,12,22)
        r(ink,20,31,5,5);r('#776385',21,31,3,2)
      }
      p(ink,0,12,8,12,14,16,13,23,10,30,13,37,0,38)
      p(shade,0,14,8,14,12,17,11,23,8,30,11,36,0,36)
      p(base,0,15,7,15,11,18,10,22,7,29,8,34,0,35)
      p(kit.trim,4,14,8,14,14,17,13,19,8,16,4,16)
      p(rim,2,17,8,17,10,19,7,19)
      p(kit.trim,10,24,8,30,10,34,8,34,7,30)
      r(ink,0,34,10,3);r(kit.trim,0,34,9,1)
      return
    }
    if(sign>0&&arm==='stroke'){
      p(ink,0,12,9,13,15,17,13,39,0,40)
      p(shade,0,14,8,14,14,18,11,37,0,37)
    }else{
      p(ink,0,12,9,13,15,17,21,28,25,30,25,36,19,37,13,31,13,39,0,40)
      p(shade,0,14,8,14,14,18,20,29,22,30,20,34,13,27,11,37,0,37)
      p(base,11,17,15,20,19,28,17,29,13,24)
      p(paper,14,20,16,22,13,25,12,22)
      r(black,20,31,5,5);r('#776385',21,31,3,2)
    }
    p(base,0,16,9,15,12,19,10,31,6,34,0,35)
    p(rim,2,17,8,15,13,18,12,20,8,18)
    r(gold,0,36,11,1)
  })
  p(ink,1,20,8,20,3,25,7,25,-4,35,-1,29,-7,29)
  p(paper,0,19,6,19,2,24,6,24,-4,33,-1,27,-6,27)
  // Helmet, centre stripe, rear fastening and hair.
  ctx.translate(-sway,0)
  r(ink,-8,12,16,6);r(kit?hairColours[kit.hair][1]:'#64383e',-6,13,12,3)
  r(ink,-11,4,22,11);r(ink,-9,1,18,15);r(ink,-5,-1,10,2)
  r(shade,-9,5,18,9);r(shade,-7,3,14,11);r(base,-7,2,14,8)
  r(base,-9,5,18,5);r(base,-4,1,8,2);r(rim,-7,4,3,3);r(paper,-6,4,2,1)
  r(silver,-2,2,4,12);r(paper,-2,1,4,9)
  r(ink,-10,10,20,3);r('#585166',-9,10,18,1);r(gold,-2,10,4,3);r(ink,-1,11,2,1)
  if(kit){
    const [shadow,colour,light]=hairColours[kit.hair]
    // Twin stripes continue the jacket piping over the helmet.
    halves(()=>{
      r(kit.trim,3,2,2,4);r(kit.trim,4,6,2,4)
      r(shadow,1,13,8,3);r(colour,4,13,4,2)
    })
    const twin=kit.style==='braids',braid=twin||kit.style==='braid'
    const waves=kit.style==='waves'
    // Locks trail the head, with a delayed swing and lift over a fence.
    // Sweep them to the side to leave the lightning emblem legible.
    for(const side of twin?[-1,1]:[kit.side]){
      const locks=[]
      const length=twin?16:waves?23:20
      for(let i=0;i<=length;i++){
        const t=i/length, lag=phase-3*t
        const swing=t*(sin(lag)*(run?5:1)+lift*6+kick*9)
        const curl=braid?sin(i*1.35):waves?2*sin(12*t+.8*sin(lag)):0
        const x=side*round((twin?7:5)+(twin?5:8)*sin(t*2.35)+swing+curl)
        const y=14+i-round(t*t*(lift*13+kick*16+(run?3+2*cos(lag):0)))
        const w=braid?(i%4===2?3:2):round((waves?5:3)*sin(Math.PI*t**.75))+1
        locks.push([x,y,w])
      }
      for(const [x,y,w] of locks)r(ink,x-w-1,y-1,2*w+3,4)
      for(const [i,[x,y,w]] of locks.entries()){
        r(shadow,x-w,y,2*w+1,2)
        r(colour,x-w+1,y,w+1,2)
        if(w>=4)r(colour,x+w-1,y,1,2)
        if((i+1)%(braid?4:8)<(braid?2:5))r(light,x-w+1,y,w>3?2:1,1)
      }
      const [x,y,w]=braid?locks.at(-4):locks[0]
      r(ink,x-w,y-1,2*w+1,4);r(kit.trim,x-w,y,2*w+1,2);r(paper,x-w+1,y,2,1)
    }
  }
  ctx.restore()
  return {image:ctx.canvas,top:7+rider+round(36*lean),squash:1-lean}
}

// The hoof spray and the cached poses use the same stride clock.
export function stridePhase(player,now){
  return player.stride??(now/900+player.distance/16+player.lane*.37)%1
}
function horse(player,now,racing,stroke=false) {
  const ago=stamp=>stamp==null?Infinity:now-stamp
  const buck=ago(player.kickAt)
  const jump=ago(player.jumpAt)
  const pose=buck>=0&&buck<600?'kick':jump>=0&&jump<760?'jump':racing?'run':'idle'
  // Combining elapsed time and distance lets faster horses lengthen their
  // stride as well as increasing cadence. A boost never skips a whole pose.
  const frame=pose==='kick'?round(buck/600*12)
    :pose==='jump'?round(jump/760*16)
    :pose==='run'?Math.floor(stridePhase(player,now)*18)
    :Math.floor((now/190)+player.lane*3)%12
  const arm=stroke?'stroke':ago(player.attackAt)<400?player.attackSide:'idle'
  const id=player.avatar%silks.length
  const kit=arcadeKit(player.portrait)
  const key=id+':'+frame+':'+pose+':'+arm+':'+silkColor(player)+':'+(kit?.name??'')
  if(!atlas.has(key)){
    if(atlas.size>320)atlas.delete(atlas.keys().next().value)
    atlas.set(key,paint(id,frame,pose,arm,riderSilks(player),kit))
  }
  return atlas.get(key)
}

// Milliseconds, elbow, glove and wrist rotation. The crop follows the wrist
// through the downswing, bends back on contact and folds up before the next beat.
const swing=[
  [  0,17,25,23,29,.38], [ 48,19,17,26,15,.64],
  [ 74,20,19,28,21,1.37], [103,19,23,27,29,2.38],
  [132,15,28,21,35,3.15], [163,15,28,20,35,3.25],
  [198,16,27,22,34,2.97], [263,20,23,28,29,1.88],
  [350,17,27,22,33,.47]
]
function hand(t){
  let i=1
  while(i<swing.length-1&&t>swing[i][0])i++
  const a=swing[i-1], b=swing[i], f=(t-a[0])/(b[0]-a[0])
  const blend=n=>a[n]+(b[n]-a[n])*f
  const x=blend(3), y=blend(4), angle=blend(5)
  return {elbowX:blend(1),elbowY:blend(2),x,y,tipX:x+27*sin(angle),tipY:y-27*cos(angle)}
}
function cropStroke(c,suit,t,miss,perfect,bonus,pending){
  const [base,shade,rim]=suit
  const color=pending?paper:miss?'#ff365e':perfect||bonus?'#ffcf32':'#28ffcd'
  const tip=hand(t)
  const {elbowX:ex,elbowY:ey,x,y,tipX:u,tipY:v}=tip
  c.lineCap=c.lineJoin='round'
  function line(color,width,...points){
    c.beginPath()
    c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke()
  }
  // The illuminated trail follows the same tip positions as the crop. Draw
  // only the recent downswing so the recovery cannot look like a second hit.
  if(t>48&&t<248){
    const trail=[], end=Math.min(t,142)
    for(let a=Math.max(48,t-110);a<end;a+=8){
      const p=hand(a)
      trail.push(p.tipX,p.tipY)
    }
    const p=hand(end)
    trail.push(p.tipX,p.tipY)
    const alpha=c.globalAlpha
    c.globalAlpha=alpha*Math.min(1,(248-t)/100)
    line(ink+'90',bonus?13:10,...trail)
    line(color,bonus?10:perfect?8:6,...trail)
    line(paper,bonus?5:3,...trail)
    c.globalAlpha=alpha
  }
  line(ink,9,12,19,ex,ey,x,y)
  line(shade,6,12,19,ex,ey,x,y)
  line(base,4,12,18,ex,ey-1,x,y-1)
  line(paper,4,12+(ex-12)*.42,19+(ey-19)*.42,12+(ex-12)*.51,19+(ey-19)*.51)
  line(ink,4,x,y,u,v)
  line('#c57946',1.5,x,y,u,v)
  line(ink,6,x+(u-x)*.78,y+(v-y)*.78,u,v)
  line(t<205?color:gold,3,x+(u-x)*.78,y+(v-y)*.78,u,v)
  c.fillStyle=ink
  c.fillRect(round(x)-4,round(y)-4,8,8)
  c.fillStyle=rim
  c.fillRect(round(x)-2,round(y)-3,4,2)
  if(t<112||pending)return
  const f=(t-112)/238, rays=bonus?14:perfect?10:7
  c.translate(22,61)
  c.globalAlpha*=Math.min(1,(1-f)*2)
  if(miss){
    for(const w of [8,4])for(const side of [-1,1])
      line(w===8?ink:color,w,-7,side*7,7,-side*7)
    return
  }
  const radius=(bonus?18:perfect?14:10)*(1-f)**2
  for(let i=0;i<rays;i++){
    const angle=tau*i/rays+.24,d=7+(20+i%3*5)*(bonus?1.35:1)*f
    const dx=cos(angle),dy=sin(angle),length=(i%2?7:13)*(1-f)
    line(i%2?color:paper,3-2*f,d*dx,d*dy,(d+length)*dx,(d+length)*dy)
  }
  if(radius>1){
    for(const size of [radius+2,radius*.7]){
      c.fillStyle=size>radius?color:paper
      c.fillRect(-size,-size*.28,size*2,size*.56)
      c.fillRect(-size*.28,-size,size*.56,size*2)
    }
  }
}

// Keep the gallop atlas independent of the swing time and its scoring colour.
export function drawHorse(c,p,now,moving,k,perfectWindow){
  const hit=p.lastHitAt??-Infinity, miss=p.missAt??-Infinity
  // The local press starts at contact. Confirmation changes the colour
  // of this same swing without starting the animation again.
  const at=Math.max(hit,miss), local=p.swingAge!=null
  const age=local?112+p.swingAge:now-at
  const stroke=moving&&age>=0&&age<350&&(local||at>=(p.kickAt??-Infinity)&&at>(p.attackAt??-Infinity))
  const {image,top,squash}=horse(p,now,moving,stroke)
  c.drawImage(image,round(-56*k),round(-114*k),round(112*k),round(122*k))
  if(!stroke)return
  c.save()
  c.translate(0,round((top-114)*k))
  c.scale(k,k*squash)
  cropStroke(c,riderSilks(p),age,at===miss,Math.abs(p.offset)<=perfectWindow,at===p.bonusAt,p.pending)
  c.restore()
}

// Replay the strike from behind both riders even when the neighbour is no
// longer in camera range. The contact point is on the breeches at y=43,
// directly under the jacket and above the saddle. Only then does the horse kick.
export function replay(canvas,attacker,target,age){
  const c=canvas.getContext('2d')
  const side=attacker.attackSide==='left'?-1:1
  const contact=155
  const recoil=age-contact
  const pulse=Math.max(0,1-Math.abs(recoil)/130)
  const t=78+side*35, a=78-side*35
  const scale=.68
  c.imageSmoothingEnabled=false
  c.fillStyle='#774769'
  c.fillRect(0,0,156,82)
  for(let i=0;i<12;i++){
    c.fillStyle=i%2?'#fb7848':'#ffb543'
    c.fillRect(0,i*7,156,4+(i%3))
    c.fillStyle='#ffde71'
    c.fillRect((i*37+side*Math.floor(age*.27))%190,i*7+1,36,1)
  }
  const draw=(p,x)=>c.drawImage(horse(p,age,true).image,x-38,1,76,83)
  draw({...attacker,jumpAt:null,kickAt:null,lastHitAt:null,attackAt:pulse>0?age:null},a)
  draw({...target,distance:0,jumpAt:null,lastHitAt:null,kickAt:recoil<0?null:contact,attackAt:null},t)
  if(recoil<165){
    const p=Math.min(1,age/contact), arc=Math.sin(p*Math.PI/2)*Math.max(0,1-Math.max(0,recoil-65)/100)
    const hand=a+side*15, x=hand+side*50*arc,y=1+(7+43)*scale-29*(1-arc)
    c.strokeStyle=ink
    c.lineWidth=2
    c.beginPath()
    c.moveTo(hand,24)
    c.quadraticCurveTo(hand+side*22,15+arc*11,x,y)
    c.stroke()
    c.lineWidth=4
    c.beginPath()
    c.moveTo(x-side*7,y-1)
    c.lineTo(x,y)
    c.stroke()
  }
  if(recoil>=0&&recoil<290){
    const f=recoil/290
    for(let i=0;i<11;i++){
      const angle=i*tau/11,d=5+23*f
      c.fillStyle=i%2?paper:gold
      c.fillRect(Math.round(t-side*5+d*Math.cos(angle)),Math.round(34+d*Math.sin(angle)),4*(1-f),4*(1-f))
    }
  }
}
