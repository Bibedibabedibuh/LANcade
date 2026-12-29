// The illustrated canyon is painted once per size. Only the actors, weather,
// pennants and rope are animated. All measurements below use virtual pixels.
const scenes=new WeakMap()
const ink='#160f2e', cream='#fff3c8'
const sides=[
  {bright:'#8defff',light:'#37bdff',base:'#1973e2',shade:'#173e98',shadow:'#172752'},
  {bright:'#ffe08c',light:'#ffab3a',base:'#f26519',shade:'#982b28',shadow:'#461c39'}
]
const limit=(v,min=0,max=1)=>Math.max(min,Math.min(v,max))
const mix=(a,b,t)=>a+(b-a)*t
const seedRandom=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const {round:r,floor,sin,cos,PI}=Math
function surface(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
function box(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(r(x),r(y),r(w),r(h))
}
function stroke(c,x,y,u,v,col,size=1){
  const n=Math.max(Math.abs(x-u),Math.abs(y-v),1)
  c.fillStyle=col
  for(let i=0;i<=n;i++)c.fillRect(r(mix(x,u,i/n)),r(mix(y,v,i/n)),size,size)
}
function oval(c,x,y,rx,ry,col){
  for(let i=-floor(ry);i<=ry;i++){
    const w=r(Math.sqrt(1-i*i/(ry*ry))*rx)
    box(c,x-w,y+i,2*w+1,1,col)
  }
}
function gradient(c,y1,y2,colors){
  const g=c.createLinearGradient(0,y1,0,y2)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}

function pine(c,x,y,h,shade,light,random){
  x=r(x);y=r(y);h=r(h)
  box(c,x-1,y-h,2,h,shade)
  const tiers=4+floor(h/18)
  for(let i=0;i<tiers;i++){
    const k=i/tiers,w=h*(.055+.16*k),top=y-h+h*k*.72
    for(let d=0;d<h*(.13+.14*k);d++){
      const q=d/h/(.13+.14*k)
      const b=floor(q*q*w+random()*w*.18)
      box(c,x-b,top+d,2*b+1,1,shade)
      if(q<.73)box(c,x-b,top+d,b,1,light)
      if(q>.65&&h>30)box(c,x+b,top+d,2,2,shade)
    }
  }
}

function clouds(c,w,h,random){
  for(let i=0;i<32;i++){
    const cx=random()*w,cy=(.03+.385*random())*h,scale=.35+random()*.85
    const peaks=Array.from({length:6},()=>[random()*93-48,5+random()*18,3+random()*16])
    for(let x=-70;x<70;x++){
      const k=Math.max(0,...peaks.map(([a,b,d])=>d*(1-((x-a)/b)**2)))
      if(!k)continue
      const y=cy-k*scale
      box(c,cx+x*scale,y,2,cy-y+2,'#ffb07d')
      box(c,cx+x*scale,y+1,2,cy-y,'#e57988')
      if(k>5)box(c,cx+x*scale,y+3,2,cy-y-1,cy<h*.22?'#a65991':'#fa9282')
    }
    for(let j=0;j<4;j++)box(c,cx-65+random()*95,cy+3+random()*6,4+random()*38,1,'#ffd891a0')
  }
}

// Each pair of ridgelines gives a peak a sunlit face, shadow and snowfields.
function alpineRange(c,w,h,peaks,base,colors,random){
  const [stone,ridge,snow,shade,rock]=colors
  for(const [a,b,size] of peaks){
    const x=r(w*a),top=r(b*h),width=r(size*w),height=r(base*h-top)
    const toward=x<w/2?1:-1
    let drift=0
    for(let i=-width;i<=width;i++){
      const q=Math.abs(i/width)
      drift=limit(drift+(random()-.5)*4,-5,5)
      const y=top+r(q*height+drift+3*sin(i*.19)+5*sin(i*.07))
      const lit=i*toward>0
      const span=base*h-y
      box(c,x+i,y,1,span,lit?ridge:stone)
      if(span<1)continue
      const deep=limit(1-q*2.7)
      if(deep>0){
        const n=deep*height*(.18+.08*sin(i*.39)+.06*cos(i*.15))
        box(c,x+i,y,1,Math.max(1,n),lit?snow:shade)
        if(random()>.42)box(c,x+i,y+n+random()*2,1,1+random()*4,lit?snow:shade)
      }
      if(random()<.18){
        const v=span*(.22+random()*.5),len=random()*v
        stroke(c,x+i,y+v,x+i+(lit?.38:-.54)*len*toward,y+v+len,rock)
      }
    }
    // Narrow sawtooth spur descending on the dark side of the summit.
    for(let i=0;i<height*.72;i++){
      const a=i/height,s=r(width*a*(.19+.04*sin(i*.28)))
      box(c,x-(toward>0?s:0),top+4+i,s,1,i<height*.12?shade:stone)
    }
  }
}

function landscape(w,h,ground){
  const image=surface(w,h),c=image.getContext('2d'),random=seedRandom(914)
  box(c,0,0,w,h,gradient(c,0,h*.65,['#393077','#80509c','#e36a8e','#ff996f','#ffd885','#fff4ba']))
  for(let i=0;i<w*.24;i++){
    const x=random()*w,y=random()*h*.21
    box(c,x,y,1,1,'#ffe6c090')
    if(random()<.09){box(c,x-1,y,3,1,cream);box(c,x,y-1,1,3,cream)}
  }
  clouds(c,w,h,random)
  const sx=w/2,sy=h*.328,sr=r(Math.min(h*.108,w*.065))
  for(let i=4;i>0;i--)oval(c,sx,sy,sr*(1+i*.36),sr*(1+i*.36),'#ffe59517')
  oval(c,sx,sy,sr,sr,gradient(c,sy-sr,sy+sr,['#fffde8','#ffffb7','#ffc46f']))
  for(let i=0;i<7;i++)box(c,sx-sr*(i%2?.15:1.55),sy+sr*(.3+i*.12),sr*(1.3+random()),1,'#fcaf74')
  alpineRange(c,w,h,[[.05,.17,.22],[.41,.295,.18],[.59,.298,.14],[.94,.18,.21]],.66,
    ['#bf618f','#fa9788','#fff3ca','#ffc49f','#d87594'],random)
  alpineRange(c,w,h,[[.005,.27,.25],[.16,.145,.28],[.845,.124,.24],[.985,.33,.13]],.70,
    ['#6c4881','#aa6596','#ffe9c3','#d6b7dd','#804d8b'],random)
  alpineRange(c,w,h,[[.33,.273,.26],[.71,.234,.29]],.715,
    ['#694478','#cb7092','#fff2c6','#eda6ac','#91548c'],random)
  const mist=gradient(c,h*.36,h*.67,['#ffbd7800','#ffb17a7a','#ffd997'])
  box(c,0,.36*h,w,.37*h,mist)
  for(let i=0;i<32;i++){
    const x=random()*w,y=h*(.365+random()*.22)
    box(c,x,y,10+random()*80,1,'#ffd49b55')
    box(c,x+9,y-2,10+random()*30,1,'#fff0c247')
  }
  // The river catches a vertical stripe of the sunset down in the gorge.
  box(c,0,h*.65,w,h,gradient(c,h*.65,h,['#ffc797','#8f6394','#3e497c','#162445']))
  for(let i=0;i<h*1.6;i++){
    const f=random(),x=w*(.5+(random()-.5)*(.02+f*.23)+sin(f*9)*.016)
    box(c,x,h*(.65+f*.35),1+random()*8,1,i%3?'#ffc68f66':'#ffeba889')
  }
  for(let layer=0;layer<4;layer++){
    const [shade,light]=[['#97537c','#b66887'],['#594275','#794a7d'],['#34406a','#49497d'],['#183253','#24526e']][layer]
    for(let x=0;x<w;x++){
      const k=Math.abs(x/w-.5)*2
      const edge=.55+layer*.131-Math.pow(k,.55)*(.18+.144*layer)+sin(x*.057+layer)*.019+cos(x*.023)*.027
      const y=r(edge*h)
      const gap=.018+layer*.032
      if(k<gap)continue
      const bank=.657+layer*.075+Math.pow(k-gap,.7)*.98+.01*sin(x*.34+layer)
      box(c,x,y,1,Math.min(h,bank*h)-y,shade)
      if(random()<.31)pine(c,x,y+1,(.013+random()*.038)*(layer+1)*h,shade,light,random)
    }
  }
  // Near trees frame the open valley, leaving its centre clear for the rope.
  for(let side=0;side<2;side++)for(let i=0;i<7;i++){
    const x=(random()*.27-.022)*w,y=ground+h*.054
    const tall=h*(.64-x/w*1.7)*(.57+random()*.43)
    pine(c,side?w-x:x,y,tall,'#11213e','#184258',random)
  }
  return image
}

function cliff(c,w,h,ground,edge,random){
  const depth=h-ground
  // The exposed rock is assembled from staggered basalt blocks, with a
  // stepped overhang. Mirroring this pass keeps the inner edges aligned.
  const colors=['#49334e','#51334c','#3c2a4d','#583954','#4a3652','#67405a']
  let y=ground+3
  while(y<h){
    const row=9+floor(random()*13)
    const end=edge-r(Math.min(25,(y-ground)*.26)+random()*5)
    box(c,0,y,end,row+2,'#271d3f')
    for(let x=end;x>0;){
      const dx=14+floor(random()*32),bottom=row-2-floor(random()*3)
      const a=x-dx,k=colors[floor(random()*colors.length)]
      box(c,a,y+1,dx-2,bottom,k)
      box(c,a+2,y,dx-7,1,'#965663')
      box(c,a+1,y+1,dx-7,2,'#784660')
      box(c,x-6,y+3,4,bottom-3,'#382442')
      box(c,a,y+bottom-1,dx-7,2,'#33213d')
      box(c,a+4,y+2,dx*.32,1,'#ac6571')
      if(x===end)box(c,x-3,y+1,2,bottom-1,'#ad616e')
      for(let i=0;i<8;i++)box(c,a+2+random()*(dx-7),y+3+random()*(bottom-4),random()*4,1,i%2?'#38223e':'#82516a')
      x=a
    }
    y+=row
  }
  box(c,0,ground+3,edge-24,depth,gradient(c,ground+3,h,['#17112c3d','#130e2ddd']))
  for(let i=0;i<16;i++){
    const x=random()*(edge-14),length=12+random()*depth*.43
    for(let y=0;y<length;y++){
      const q=x+sin(y/5)*2
      box(c,q,ground+4+y,1,2,'#194043')
      if(random()<.25)box(c,q+(y%2?1:-3),ground+4+y,3,2,y%3?'#237054':'#45935a')
    }
  }
  box(c,0,ground-6,edge,14,'#291d34')
  box(c,0,ground-6,edge,10,'#4a763e')
  box(c,0,ground-5,edge,7,'#adbc4a')
  box(c,0,ground+1,edge,2,'#efe169')
  for(let i=0;i<edge;i++){
    const l=2+floor(random()*6)
    box(c,i,ground+3,1,l,'#426331')
    box(c,i,ground+3,1,l*.46,'#86a838')
    if(random()<.65)box(c,i,ground-6-random()*3,1,4,random()<.38?'#dce957':'#709737')
    if(random()<.28)box(c,i,ground-4+random()*5,3,1,i%2?'#ffe582':'#819e37')
    if(random()<.08){
      const y=ground-10-random()*4
      box(c,i,y,1,7,'#5d9733');box(c,i-1,y-1,3,3,i%2?'#ef5f6b':'#ffd63c')
      box(c,i,y-1,1,1,'#fff4c2')
    }
  }
}

function createScene(w,h){
  const ground=r(h*.655),edge=r(w*.368)
  const random=seedRandom(127)
  const image=landscape(w,h,ground),c=image.getContext('2d')
  cliff(c,w,h,ground,edge,random)
  c.save();c.translate(w,0);c.scale(-1,1);cliff(c,w,h,ground,edge,random);c.restore()
  return {image,w,h,ground,edge,people:new Map(),pull:0,
    flecks:Array.from({length:68},()=>({x:random()*w,y:random()*h,v:random(),z:random()}))}
}

// Each athlete faces inward. The head palettes and accessories follow the
// twelve lobby avatars, with the eyes turned towards the opposing team.
const heads=[
  ['#ff5e43','#ab2841','#ffbc39'],['#62efff','#188fca','#c4faff'],
  ['#f690cf','#a34495','#ffd3e9'],['#baa4ff','#764fcb','#7858d2'],
  ['#9d88ef','#6755ab','#ff435f'],['#88f164','#2bb779','#f7fc94'],
  ['#ff9e38','#d05328','#fff7bf'],['#f4f4ff','#8d99ce','#6adaff'],
  ['#29ecaf','#0993a0','#fff495'],['#dc9055','#9d4f42','#ffe3ad'],
  ['#9f8ce6','#49418b','#f34385'],['#ffe448','#ff8a43','#f7546d']
]
export function headPreview(canvas,avatar){
  const c=canvas.getContext('2d')
  c.translate(10,12);c.scale(3.2,3.2)
  head(c,{avatar},0,false,false)
}
function head(c,player,effort,fall,win){
  const n=player.balance?1:Math.abs(player.avatar|0)%heads.length
  const [a,b,d]=heads[n]
  const mark=(x,y,w,h,t)=>box(c,x,y,w,h,t)
  const pair=(x,y,w,h,t)=>{mark(x,y,w,h,t);mark(16-x-w,y,w,h,t)}
  const eyes=(t=ink)=>{
    for(const x of [6,12]){
      if(win){
        mark(x-1,8,3,1,t);mark(x,7,1,1,t)
      }else if(fall){
        mark(x-1,7,3,3,cream);mark(x,7,1,2,ink)
      }else{
        mark(x,7,2,3,t);mark(x,7,1,1,'white')
        if(effort>.25)mark(x-1,6,3,1,ink)
      }
    }
  }
  mark(3,2,10,13,ink);mark(1,3,14,11,ink);mark(0,5,16,7,ink)
  mark(3,3,10,11,b);mark(2,4,12,9,b);mark(1,5,14,7,b)
  mark(4,3,9,10,a);mark(2,5,13,6,a);mark(3,4,11,8,a)
  mark(5,3,7,1,'#ffffff70');mark(3,4,2,1,'#ffffff70')
  if([2,6,10].includes(n)){
    pair(1,0,3,6,ink);pair(4,1,1,3,ink);pair(5,2,1,2,ink)
    pair(2,1,1,4,a);pair(3,2,1,3,a);pair(4,3,1,2,a);pair(2,3,1,2,d)
  }
  switch(n){
    case 0:case 9:
      pair(1,1,5,4,ink);pair(2,2,3,3,a);pair(3,3,2,1,b)
      if(n===0){
        mark(-1,6,4,7,ink);mark(0,6,3,5,a);mark(1,11,2,2,b)
        mark(5,5,9,7,d);mark(4,6,11,5,d)
      }
      mark(7,10,7,3,cream);mark(10,10,2,2,ink);eyes();break
    case 1:
      mark(6,-1,2,4,ink);mark(5,-2,4,3,ink);mark(6,-2,2,2,'#ff4968')
      mark(-1,6,4,6,ink);mark(0,7,2,4,d)
      mark(4,5,11,7,ink);mark(5,6,9,5,'#183252');eyes(a)
      mark(6,12,6,1,b);mark(9,12,2,1,d);break
    case 2:case 6:
      mark(6,10,8,3,d);mark(8,9,7,2,d);mark(11,10,2,1,ink)
      mark(4,10,2,1,n===2?'#ee4761':d);eyes();break
    case 3:
      mark(4,3,6,1,cream);mark(9,11,3,2,b);eyes();break
    case 4:
      mark(0,4,16,3,d);mark(-3,2,4,2,d);mark(-3,7,4,2,d)
      mark(4,7,11,4,ink);eyes(cream);break
    case 5:
      for(const x of [3,10]){
        mark(x,0,5,5,ink);mark(x+1,1,3,5,a);mark(x+2,2,2,3,ink);mark(x+2,2,1,1,cream)
      }
      mark(5,10,9,3,d);mark(7,9,6,1,ink);mark(4,8,2,1,'#ff9c6a');break
    case 7:
      mark(-1,7,4,5,ink);mark(0,7,2,4,b);mark(4,5,11,7,ink)
      mark(5,6,9,5,'#24396c');mark(6,6,5,1,d);mark(5,7,3,2,d);mark(11,10,2,1,b);break
    case 8:
      mark(3,0,3,4,ink);mark(4,1,1,2,d);mark(8,1,4,2,d);mark(-1,5,3,3,d)
      mark(6,10,9,3,ink);mark(7,10,2,2,cream);mark(12,10,2,2,cream)
      mark(9,12,3,1,'#fb4281');eyes();break
    case 10:
      mark(-2,6,4,2,b);mark(-1,8,3,2,b);mark(6,11,8,2,ink)
      mark(7,11,1,2,cream);mark(12,11,1,2,cream);eyes(d);break
    case 11:
      mark(1,7,15,2,ink);mark(4,8,5,3,ink);mark(11,8,4,3,ink)
      mark(5,8,2,1,cream);mark(12,8,2,1,cream);mark(9,12,4,1,ink)
      mark(0,6,4,7,ink);mark(1,7,2,5,d);mark(3,2,11,1,d);break
  }
  if(fall)mark(9,11,3,2,ink)
}

function limb(c,x,y,u,v,size,color,highlight){
  stroke(c,x-1,y-1,u-1,v-1,ink,size+2)
  stroke(c,x,y,u,v,color,size)
  stroke(c,x,y,u,v,highlight,1)
}
function glove(c,x,y,palette){
  box(c,x-1,y-1,6,6,ink);box(c,x,y,4,4,palette.shade)
  box(c,x,y,4,3,cream);box(c,x,y+2,4,1,'#ffb179')
  box(c,x+3,y+1,1,2,'#df7758');box(c,x,y,3,1,'white')
}

function athlete(c,actor,front){
  const {p,x,y,dir,scale,palette,lean,effort,fall,win,bob,angle}=actor
  const {bright,light,base,shade,shadow}=palette
  c.save()
  c.translate(x,y)
  c.scale(dir*scale,scale)
  if(fall){c.translate(0,-14);c.rotate(angle);c.translate(0,14)}
  if(p.online===false)c.globalAlpha=.56
  const armLift=win||fall,reach=fall?sin(angle*3):0
  const handY=armLift?-23+3*reach:-12
  const sy=-17+bob
  if(!front){
    // Bent legs planted against the ground, with separate boots and soles.
    for(const k of [1,-1]){
      const step=fall?r(k*3*sin(angle*2)):0
      const foot=k*5-3
      limb(c,-2,-8,foot,-4+step,4,shadow,shade)
      box(c,foot-1,-4+step,8,5,ink);box(c,foot,-3+step,6,2,shade)
      box(c,foot,-1+step,6,1,cream);box(c,foot+3,-3+step,2,1,bright)
    }
    limb(c,lean+2,sy+2,8,handY-1,4,shade,light)
    glove(c,8,handY-1,palette)
    // Jersey, belt and a little scarf streaming behind the athlete.
    limb(c,lean-4,sy,-5,-12,9,shade,bright)
    box(c,lean-3,sy,8,8,base);box(c,lean+1,sy,4,6,light)
    box(c,-4,-7,8,1,ink);box(c,1,-7,2,1,bright)
    box(c,lean-5,sy,10,2,bright);box(c,lean-9,sy+1,5,2,light)
    box(c,lean-11,sy+2+bob,4,2,base)
    c.save()
    c.translate(lean-8,sy-13)
    head(c,p,effort,fall,win)
    c.restore()
    if(effort>.42&&!armLift){
      box(c,lean-11,sy-8,1,3,'#9bffff');box(c,lean-12,sy-6,3,2,'#63cdff')
      box(c,lean-12,sy-6,1,1,'white')
    }
  }else{
    const handX=armLift?-10:2
    // Both hands wrap around the rope, with fingers visible on the near side.
    if(!armLift){
      box(c,7,handY-1,6,4,ink);box(c,8,handY,4,2,'#ffb179')
      box(c,8,handY,3,1,cream);box(c,10,handY+1,1,1,'#da713e')
    }
    limb(c,lean-5,sy+2,handX,handY,4,base,light)
    box(c,lean-4,sy+3,2,2,bright);glove(c,handX,handY,palette)
  }
  c.restore()
}

function atmosphere(c,scene,time,winner){
  const {w,h,ground,edge,flecks}=scene
  for(let i=0;i<5;i++){
    const x=(time*6+i*7+w*.39)%(w+50)-22
    const y=h*.185+Math.abs(i-2)*3+sin(time+i)
    const flapping=sin(time*6+i)*2
    stroke(c,x-3,y-flapping,x,y,ink);stroke(c,x,y,x+3,y-flapping,ink)
  }
  for(const f of flecks){
    const x=(f.x+time*(4+f.v*9)+sin(f.y+time)*2)%w
    const y=(f.y+time*(2+3*f.v)+cos(time+f.x)*6)%h
    const glint=sin(time*2+f.x)>.8
    box(c,x,y,glint?2:1,1,glint?'#fffad4':'#ffce94a8')
  }
  for(let side=0;side<2;side++){
    c.save()
    if(side){c.translate(w,0);c.scale(-1,1)}
    const palette=sides[side],x=r(w*.054),y=r(h*.21)
    box(c,x-1,y,4,ground-y,ink);box(c,x,y,2,ground-y,'#8e464b')
    box(c,x+1,y,1,ground-y,'#f9a35a')
    box(c,x-2,y-2,6,6,ink);box(c,x-1,y-1,4,4,'#ffb03d');box(c,x-1,y-1,3,2,cream)
    // Swallowtail team flags.
    for(let i=0;i<37;i++){
      const top=y+6+sin(i*.18-time*4)*i*.062
      const notch=Math.max(0,i-26)*.82
      const b=floor(notch)
      box(c,x+2+i,top+b,2,19-b*2,ink)
    }
    for(let i=0;i<36;i++){
      const top=y+6+sin(i*.18-time*4)*i*.062
      const b=floor(Math.max(0,i-26)*.82)
      box(c,x+3+i,top+b+1,2,17-b*2,i<5||i>26?palette.shade:palette.base)
      box(c,x+3+i,top+b+1,2,2,palette.light)
    }
    for(let i=8;i<23;i++){
      const top=y+6+sin(i*.18-time*4)*i*.062
      box(c,x+2+i,top+14-Math.abs(i-15),2,3,cream)
      if(i>=13&&i<18)box(c,x+2+i,top+6,2,5,cream)
    }
    // Finish stakes stand exactly where the centre knot must arrive.
    const post=ground-r(h*.16)
    box(c,edge-4,post,6,ground-post+2,ink)
    for(let i=post+1;i<ground;i+=5)box(c,edge-3,i,4,5,(i-post-1)%10?palette.base:cream)
    box(c,edge-5,post-2,8,6,ink);box(c,edge-4,post-1,6,4,palette.light)
    box(c,edge-4,post,5,1,cream)
    if(winner===(side?'right':'left')||sin(time*4)>.1){
      for(let j=0;j<3;j++){
        box(c,edge-1-j,post-6-j,2+2*j,1,cream)
      }
    }
    c.restore()
  }
}

function rope(c,scene,actors,scale,time,release){
  const {w,ground,pull,edge}=scene
  const knot=w*.5+(w*.5-edge)*pull,y=ground-10*scale
  let left=Math.min(...actors.filter(a=>a.dir>0).map(a=>a.x-18*scale))
  let right=Math.max(...actors.filter(a=>a.dir<0).map(a=>a.x+18*scale))
  if(!Number.isFinite(left))left=0
  if(!Number.isFinite(right))right=w
  if(release){
    if(pull<0)right=mix(right,knot+17*scale,release)
    else left=mix(left,knot-17*scale,release)
  }
  c.save()
  c.translate(r(knot),r(y))
  const size=limit(scale*.75,1,1.8)
  c.scale(size,size)
  const a=floor((left-knot)/size),b=r((right-knot)/size)
  box(c,a,-3,b-a,7,ink);box(c,a,-2,b-a,5,'#c36a37')
  box(c,a,-2,b-a,3,'#ffcd64')
  for(let i=Math.ceil(a/6)*6;i<b-3;i+=6){
    stroke(c,i,-2,i+3,2,'#73364a')
    stroke(c,i-1,-2,i+1,1,'#e68c38')
    stroke(c,i+1,-2,i+2,-1,'#fff3aa')
    box(c,i+3,-2,2,1,'#ffe497')
  }
  for(const end of [a,b-5]){
    box(c,end,-4,5,9,ink)
    box(c,end+1,-3,3,7,'#ad5963')
    box(c,end+1,-2,3,2,cream)
  }
  // Double red ribbon with a gold seam. The hanging half wrinkles in the wind.
  for(let i=0;i<18;i++){
    const x=sin(time*4-i*.38)*i*.12
    box(c,x-4,i+2,9,2,ink);box(c,x-3,i+2,7,1,'#ec2343')
    box(c,x-2,i+2,2,1,'#ff7850');box(c,x+2,i+2,2,1,'#a32849')
    if(i===14)box(c,x-3,i+2,7,1,'#ffbe5e')
    if(i>14)box(c,x-(i-15),i+2,1+(i-15)*2,1,ink)
  }
  box(c,-6,-5,13,11,ink);box(c,-4,-7,8,15,ink)
  box(c,-5,-4,11,8,'#ce1c39');box(c,-3,-6,6,12,'#ff4141')
  box(c,-3,-5,4,2,'#ff9b50');box(c,-4,-2,2,4,cream)
  box(c,3,-2,2,4,cream);box(c,-1,-1,3,3,'#ffe783')
  c.restore()
}

function actorLayout(scene,state,time){
  const {w,ground,edge,h}=scene
  const players=state.players||[]
  const teams=['left','right'].map(name=>players.filter(p=>p.team===name))
  if(state.phase==='lobby'&&players.length===1){
    const empty=teams.find(a=>!a.length)
    empty.push({id:null,avatar:1,preview:true})
  }
  const count=Math.max(1,...teams.map(t=>t.length))
  // Leave room for the back player's scarf and the front player's glove.
  const scale=Math.min(h*.0095,w*.0067,w*.297/(count*24),edge/((count-1)*24+42))
  const actors=[]
  const age=time-scene.finishedAt
  for(const [side,team] of teams.entries()){
    const dir=side?-1:1,span=(team.length-1)*24*scale
    const near=Math.min((w*.397+span)/2,edge-20*scale)
    const toward=dir*scene.pull
    const distance=toward>0?edge-near-17*scale:Math.min(near-span-18*scale,w*.073)
    const losing=!!state.winner&&state.winner!==(side?'right':'left')
    for(const [i,seat] of team.entries()){
      const p=seat.replacement??seat
      const prev=scene.people.get(p.id)
      if(!prev||prev.hits!==p.hits){
        scene.people.set(p.id,{hits:p.hits,at:prev&&p.hits>prev.hits?time:-1})
      }
      const effort=state.paused?0:limit(1-(time-scene.people.get(p.id).at)/.19)
      const tug=time*4+i*1.83+side
      const bob=r(sin(tug)*.65+effort)
      const lean=r(-1.6+sin(tug)*.5-effort*3.2)
      let x=near+distance*toward-i*24*scale-effort*scale
      let y=ground-1,fall=0,win=false
      if(state.phase==='finished'&&state.winner){
        if(losing){
          const drag=.25+i*.24
          x=mix(x,edge,limit(age/drag)**1.6)
          fall=limit((age-drag)/.85)
          if(fall){
            x+=w*(.097+.031*(i%3))*(1-(1-fall)**3)
            y+=h*(.58*fall*fall+.1*fall)
          }
        }else if(age>.39){
          win=true
          y-=Math.abs(sin((age-.39)*7+i*.83))*scale*4
        }
      }
      if(fall>=1)continue
      actors.push({p,i,side,dir,scale,palette:sides[side],x:r(side?w-x:x),y:r(y),
        effort,bob,lean,fall,win,angle:fall*(i%2?-1:1)*PI*2.4})
    }
  }
  return {actors,scale}
}

function tag(c,scene,a,myId,time,english){
  if(a.p.preview||a.fall)return
  const {p,scale,palette}=a
  const local=p.id===myId&&globalThis.lcPersonal?.mark!==false
  const size=limit(5.3+scale*1.25,7,10)
  c.font='900 '+size+'px Arial, sans-serif'
  c.textBaseline='middle'
  c.textAlign='center'
  const max=scale*23-7
  let name=p.balance?'AUTO':local?(english?'YOU':'DU'):p.name||''
  if(!p.balance&&c.measureText(name).width>max){
    const letters=Array.from(name)
    const end=max<22?'':'…'
    while(letters.length>1&&c.measureText(letters.join('')+end).width>max)letters.pop()
    name=letters.join('')+end
  }
  const half=Math.ceil(Math.min(max,c.measureText(name).width)/2)+2
  const x=r(limit(a.x,half+1,scene.w-half-1))
  const y=r(scene.ground-34*scale-size-(local?11:5))
  const color=local?'#ffeb52':p.bot?'#aaf3e9':palette.bright
  box(c,x-half-1,y-1,2*half+2,size+6,ink)
  box(c,x-half,y,2*half,size+4,local?color:palette.shadow)
  box(c,x-half,y+size+3,2*half,1,local?'#ff962d':palette.light)
  c.fillStyle=local?ink:color
  c.fillText(name,x,y+size/2+2,max)
  if(local){
    const top=y+size+6+r(sin(6*time))
    for(let i=0;i<5;i++){
      box(c,x-5+i,top+i,11-2*i,2,ink)
      box(c,x-4+i,top+i,9-2*i,1,color)
    }
  }
}

function effects(c,scene,a,time){
  const {x,y,dir,scale,effort,fall,win}=a
  if(!fall&&!win){
    oval(c,x,y,10*scale,2*scale,'#2615367d')
    if(effort>0)for(let i=0;i<3;i++){
      const d=(1-effort)*scale
      const dx=x+dir*(6*scale+d*(i+3)*1.6)
      box(c,dx,y-d*(2+i),scale*(1+effort),scale,i===1?'#e98c45':cream)
    }
  }else if(fall){
    for(let i=0;i<4;i++){
      const dx=dir*(scene.edge+fall*(12+i*7))
      const dy=scene.ground+fall*fall*140-fall*(i*17+10)
      box(c,dir===1?dx:scene.w+dx,dy,3,2,i%2?'#9aac4a':'#cd7b5d')
    }
    for(let i=0;i<3;i++){
      const dx=x+cos(2*PI*i/3+time*8)*scale*12,dy=y-scale*(27+sin(i+time*5)*3)
      box(c,dx-2,dy,5,1,cream);box(c,dx,dy-2,1,5,cream)
      box(c,dx-1,dy-1,3,3,'#ffb636')
    }
  }
}

export function drawScene(canvas,state,myId,timeMs){
  if(!canvas.width||!canvas.height||!state)return
  const ratio=canvas.width/canvas.height
  const w=Math.max(504,r(244*ratio)),h=r(w/ratio)
  let scene=scenes.get(canvas)
  if(!scene||scene.w!==w||scene.h!==h){
    const previous=scene
    scene=createScene(w,h)
    scene.finishedAt=previous?.finishedAt
    scenes.set(canvas,scene)
  }
  const c=canvas.getContext('2d')
  const time=timeMs*.001
  if(scene.round!==state.round||state.phase==='lobby'){
    scene.people.clear()
    scene.finishedAt=null
    scene.round=state.round
  }
  if(state.phase==='finished')scene.finishedAt??=time
  else scene.finishedAt=null
  const target=state.winner?(state.winner==='left'?-1:1):limit(state.pull||0,-1,1)
  const dt=scene.last==null?1:Math.max(0,time-scene.last)
  scene.pull=state.phase==='running'&&!state.paused?mix(scene.pull,target,1-Math.exp(-dt*30)):target
  scene.last=time
  const age=time-scene.finishedAt
  const release=state.winner?limit((age-.33)/.94):0
  const {actors,scale}=actorLayout(scene,state,time)
  const style=globalThis.lcPersonal?.avatar
  if(style)for(const actor of actors)if(actor.p.id===myId)actor.p={...actor.p,avatar:style-1}
  const english=document.documentElement.lang==='en'
  c.save()
  c.imageSmoothingEnabled=false
  c.scale(canvas.width/w,canvas.height/h)
  c.drawImage(scene.image,0,0)
  const reduced=globalThis.LANcadeMotion?.matches
  atmosphere(c,scene,reduced?0:time,state.winner)
  for(const a of actors){
    if(!reduced)effects(c,scene,a,time)
    if(a.fall)continue
    if(a.p.preview){c.save();c.globalAlpha=.6}
    athlete(c,a,false)
    if(a.p.preview)c.restore()
  }
  rope(c,scene,actors,scale,time,release)
  for(const a of actors){
    if(a.p.preview){c.save();c.globalAlpha=.6}
    if(a.fall)athlete(c,a,false)
    athlete(c,a,true)
    if(a.p.preview)c.restore()
  }
  for(const a of actors){
    if(!state.winner||state.winner===a.p.team)tag(c,scene,a,myId,time,english)
  }
  if(!reduced&&state.winner&&age<4){
    for(const f of scene.flecks){
      const y=age*scene.h*(.47+f.v*.58)-f.y
      const x=f.x+sin(5*age+f.y)*12
      const colors=['#ffffac','#2ceaff','#fa3773','#ffaa3a','#9cfa83']
      box(c,x,y,2+1.5*sin(12*age+f.y),3,colors[floor(f.z*5)])
    }
  }
  c.restore()
}
