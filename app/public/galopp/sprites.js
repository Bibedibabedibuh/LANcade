// All art is painted on a low-resolution grid. The riders are made in layers so
// knees, hooves, reins, saddle and the jockey can move independently.
export const silks = [
  ['#ff4a39','#a21b46','#ffae52'], ['#27e3ef','#255bba','#affffa'],
  ['#fe78cc','#9a2778','#ffcaeb'], ['#b589ff','#6035af','#f1dbff'],
  ['#6967ea','#402577','#ff6d98'], ['#85f25e','#1c9171','#dfef59'],
  ['#ff8b23','#bb383f','#ffe05c'], ['#e1eaff','#7374af','#fff'],
  ['#08dcb4','#176f8b','#93ffe2'], ['#dc7732','#963a39','#ffd989'],
  ['#ac51db','#462b80','#ffa9eb'], ['#ffe336','#e45f26','#fff99c']
]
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

function paint(id,frame,pose,arm){
  const ctx=tile(112,122)
  ctx.translate(56,7)
  const phase=frame*tau/12
  const run=pose==='run'
  const kick=pose==='kick'?Math.sin(frame*Math.PI/8):0
  const rear=Math.round(12*kick)
  const sway=run?Math.round(Math.sin(phase)*2):0
  const bounce=run?Math.round(2*Math.cos(phase)):0
  const body=bounce-rear
  const rider=bounce*2-Math.round(4*kick)+(run?1:Math.round(Math.sin(phase)))
  const [chestnut,dark,fur,gloss,shine,black,mane]=coats[id%4]
  const [base,shade,rim]=silks[id]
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
  // The far legs are seen through the gap between the hocks.
  halves(sign=>{
    const toe=run?Math.round(5*Math.sin(phase+sign*1.35)):0
    r(ink,3,68,6,26+toe)
    r(chestnut,4,72,3,17+toe)
    r(dark,4,78,2,7+toe)
    r(black,2,90+toe,7,4)
  })
  halves(sign=>{
    // Gallop with a brief flight phase. A kick thrusts both hooves towards camera.
    const cycle=run?phase+sign*1.06:0
    const lift=run?Math.round(17*(1+Math.sin(cycle))*.5):0
    const knee=12+(run?Math.round(3*Math.cos(cycle)):0)
    const ky=88-Math.round(.55*lift)-rear
    const toe=knee+(run?Math.round(4*Math.sin(cycle+.8)):1)+Math.round(14*kick)
    const ty=102-lift-Math.round(47*kick)
    p(ink,7,65+body,20,61+body,knee+5,ky,knee+2,ky+4,knee-4,ky+3,6,75+body)
    p(chestnut,10,67+body,18,64+body,knee+3,ky,knee-3,ky,8,74+body)
    p(fur,13,78+body,17,69+body,knee+3,ky-2,knee,ky)
    p(ink,knee-4,ky,knee+4,ky,toe+4,ty+1,toe-3,ty+2)
    p(chestnut,knee-2,ky,knee+2,ky,toe+2,ty,toe-1,ty)
    if(kick<.4) {
      r(ink,toe-4,ty-1,9,6)
      r('#53435b',toe-3,ty,6,2)
      r(silver,toe-2,ty-4,4,3)
      r(paper,toe+1,ty-4,1,3)
    }
  })
  ctx.save()
  ctx.translate(sway,body)
  // Ears, bridle and the raised front of the saddle.
  halves(()=>{
    p(ink,0,45,7,27,17,21,17,32,14,39,20,50,24,66,2,74)
    p(fur,8,39,15,25,15,33,12,39,17,45,18,58,8,56)
    p(chestnut,11,35,14,28,13,34)
    r(black,15,39,3,11)
    r(gold,16,42,2,3)
    p(ink,10,41,20,43,23,53,24,62,20,72,10,67)
    p(shade,11,43,19,45,22,55,22,63,18,69,12,67)
    r(gold,21,57,1,7)
    r(base,19,50,2,8)
  })
  // Chestnut haunches with warm rim lighting.
  halves(sign=>{
    p(ink,-1,50,13,47,19,51,23,59,23,71,20,77,15,82,9,82,2,77,-1,78)
    p(chestnut,-1,51,12,49,18,52,21,59,21,71,17,78,11,80,5,76,0,73)
    p(dark,0,53,14,50,18,53,21,60,21,69,17,74,9,75,3,69)
    p(fur,0,54,10,50,17,53,20,59,20,66,16,70,10,71,4,67)
    p(gloss,5,55,13,52,18,56,19,61,17,64,10,64,6,61)
    p(shine,9,55,15,54,17,56,12,56,10,59,8,58)
    if(sign>0)r(shine,20,60,1,8)
    p(dark,2,58,6,62,7,67,4,64)
    r(gloss,17,69,2,1)
    r(fur,16,71,2,1)
  })
  p(ink,-18,47,18,47,15,54,8,57,-8,57,-15,54)
  p('#702b33',-15,47,15,47,11,53,6,55,-6,55,-11,53)
  r('#c86c43',-9,52,18,1)
  // Tail is a chain with increasing lateral lag towards the tip.
  const trail=[]
  for(let i=0;i<15;i++){
    const t=i/14
    const wave=Math.sin(phase-t*3)*(run?10:4)
    const x=Math.round(t*(wave-3)-kick*24*t)
    const y=59+Math.round(t*(39-15*kick-(run?4:0)))
    trail.push([x,y,i===14?1:i<3?4:i<8?6:5])
  }
  for(const [x,y,w] of trail)r(ink,x-w-1,y-1,w*2+2,6)
  for(const [x,y,w] of trail){r(black,x-w,y,w*2,4);r(mane,x-w+1,y,2,4)}
  r(dark,-3,60,5,2)
  ctx.restore()
  if(kick>.35) halves(()=>{
    ctx.translate(13+Math.round(14*kick),102-Math.round(47*kick))
    r(ink,-7,-6,14,13);r(ink,-5,-8,10,17)
    r('#927b8b',-5,-5,10,11);r('#dab99e',-4,-6,8,2)
    r('#493445',-3,-3,6,7);r(ink,-1,0,2,6)
    r(paper,-5,-4,2,4);r(ink,-5,2,2,2);r(ink,3,2,2,2)
  })
  ctx.save()
  ctx.translate(-sway,rider)
  // Jockey seen from behind. Folded knees, dark boots and brass stirrups.
  halves(()=>{
    p(ink,-1,35,12,35,20,40,22,47,19,54,17,48,14,47,11,51,-1,51)
    p('#9485ac',0,37,11,37,18,41,20,46,19,49,15,45,11,49,0,49)
    p(silver,1,37,10,37,17,41,14,44,12,46,2,47)
    p(paper,2,37,10,36,14,39,13,42,10,44,3,44)
    r(ink,18,46,5,12);r('#46324a',20,48,2,8)
    r(ink,18,55,8,5);r(gold,22,51,2,8);r(gold,19,58,6,1)
  })
  ctx.translate(-sway,0)
  // The crop swings across the saddle on a hit and sideways in an attack.
  ctx.save()
  if(arm==='left')ctx.scale(-1,1)
  ctx.translate(22,33)
  ctx.rotate(arm==='left'||arm==='right'?1.42:arm==='hit'?1.03:arm==='wind'?.09:.47)
  r(ink,-1,-25,2,28);r(ink,-2,-27,4,8);r('#a06860',0,-25,1,10)
  r(gold,-1,-8,2,2)
  ctx.restore()
  halves(sign=>{
    const up=sign>0&&arm==='wind'?5:0
    p(ink,0,12,9,13,15,17,21,28-up,25,30-up,25,36-up,19,37-up,13,31,13,39,0,40)
    p(shade,0,14,8,14,14,18,20,29-up,22,30-up,20,34-up,13,27,11,37,0,37)
    p(base,11,17,15,20,19,28-up,17,29-up,13,24)
    p(paper,14,20,16,22,13,25,12,22)
    r(black,20,31-up,5,5);r('#776385',21,31-up,3,2)
    p(base,0,16,9,15,12,19,10,31,6,34,0,35)
    p(rim,2,17,8,15,13,18,12,20,8,18)
    r(gold,0,36,11,1)
  })
  p(ink,1,20,8,20,3,25,7,25,-4,35,-1,29,-7,29)
  p(paper,0,19,6,19,2,24,6,24,-4,33,-1,27,-6,27)
  // Helmet, centre stripe, rear fastening and hair.
  ctx.translate(-sway,0)
  r(ink,-8,12,16,6);r('#64383e',-6,13,12,3)
  r(ink,-11,4,22,11);r(ink,-9,1,18,15);r(ink,-5,-1,10,2)
  r(shade,-9,5,18,9);r(shade,-7,3,14,11);r(base,-7,2,14,8)
  r(base,-9,5,18,5);r(base,-4,1,8,2);r(rim,-7,4,3,3);r(paper,-6,4,2,1)
  r(silver,-2,2,4,12);r(paper,-2,1,4,9)
  r(ink,-10,10,20,3);r('#585166',-9,10,18,1);r(gold,-2,10,4,3);r(ink,-1,11,2,1)
  ctx.restore()
  return ctx.canvas
}

export function horse(player,now,racing) {
  const ago=stamp=>stamp==null?Infinity:now-stamp
  const buck=ago(player.kickAt)
  const pose=buck<600?'kick':racing?'run':'idle'
  const frame=pose==='kick'?Math.min(8,Math.max(0,Math.floor(buck/67)))
    :pose==='run'?Math.floor(player.distance*2.15+player.lane*5)%12
    :Math.floor((now/190)+player.lane*3)%12
  const stroke=Math.min(ago(player.lastHitAt),buck)
  const arm=ago(player.attackAt)<400?player.attackSide:stroke<80?'wind':stroke<260?'hit':'idle'
  const id=player.avatar%silks.length
  const key=id+':'+frame+':'+pose+':'+arm
  if(!atlas.has(key)){
    if(atlas.size>320)atlas.delete(atlas.keys().next().value)
    atlas.set(key,paint(id,frame,pose,arm))
  }
  return atlas.get(key)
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
  const draw=(p,x)=>c.drawImage(horse(p,age,true),x-38,1,76,83)
  draw({...attacker,kickAt:null,lastHitAt:null,attackAt:pulse>0?age:null},a)
  draw({...target,distance:0,lastHitAt:null,kickAt:recoil<0?null:contact,attackAt:null},t)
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
