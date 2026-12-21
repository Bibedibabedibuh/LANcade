import {LENGTH,GATES,blocks,height,active,foeX,enemies,fanOn,chips,packs,clamp} from './course.js'
const [sky,heads,farm,werk,card]=['dach','team','farm','werk','pappe'].map(file=>{
  const image=new Image();image.src=file+'.webp';return image
})
const ink='#26372e',white='#ffefd0',red='#cb3826',turq='#117c72',gold='#ffd164',brass='#a86520'
export const colors=['#dd4030','#137c98','#d84377','#7457a5','#933455','#699326','#ec7527','#4c7fb5','#209571','#995641','#61337f','#e99b1c']
const tint=p=>p.profileColor||colors[p.avatar%12]
function fit(canvas){
  const d=Math.min(devicePixelRatio,2),w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  }
  const c=canvas.getContext('2d')
  c.setTransform(d,0,0,d,0,0)
  c.lineCap=c.lineJoin='round'
  return {c,w,h}
}
function line(c,x,y,u,v,col,size){
  c.strokeStyle=col;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function dot(c,x,y,r,col){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
function box(c,x,y,w,h,col){
  c.fillStyle=col;c.fillRect(x,y,w,h)
}
function words(c,str,x,y,size,color=ink){
  c.font='900 '+size+'px Barlow, sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=color;c.fillText(str,x,y)
}
function rivet(c,x,y,r){
  const g=c.createRadialGradient(x-.32*r,y-.38*r,.08*r,x,y,r)
  g.addColorStop(0,'#fff6bb');g.addColorStop(.31,'#ffcb64');g.addColorStop(.72,'#b66a15');g.addColorStop(1,'#633613')
  dot(c,x,y+r*.11,r,'#49210e80');dot(c,x,y,r,g)
}
function gear(c,x,y,r,angle){
  c.save();c.translate(x,y);c.rotate(angle)
  for(let i=0;i<12;i++){
    c.rotate(Math.PI/6);box(c,-r*.11,-r,r*.22,r*.33,brass)
  }
  dot(c,0,0,r*.82,brass);dot(c,0,0,r*.62,'#774122')
  for(let i=0;i<6;i++){c.rotate(Math.PI/3);line(c,0,0,0,-r*.65,brass,.16*r)}
  rivet(c,0,0,r*.19);c.restore()
}
function limb(c,x,y,a,b,len,col,shoe){
  const kx=x+Math.sin(a)*len,ky=y+Math.cos(a)*len
  const hx=kx+Math.sin(b)*len,hy=ky+Math.cos(b)*len
  for(const [color,width] of [[white,13],[col,10]]){
    line(c,x,y,kx,ky,color,width);line(c,kx,ky,hx,hy,color,width)
  }
  line(c,x-1,y,kx-1,ky,'#fff3c788',2)
  rivet(c,kx,ky,3.8)
  if(shoe){
    c.save();c.translate(hx,hy);c.rotate(-b*.45)
    line(c,-3,1,11,1,white,11);line(c,-3,-1,10,-1,red,8)
    line(c,0,-4,4,-3,white,2);line(c,-6,5,14,5,white,3);c.restore()
  }else{dot(c,hx,hy,7,white);dot(c,hx,hy,5.6,'#efa458')}
}
function runner(c,p,t,x,y,size,own,fx,crowd){
  const id=p.avatar%12,color=tint(p),air=p.floor<0
  const run=Math.min(1,Math.abs(p.v)/6),wave=Math.sin(p.x*3.1)*run
  const end=p.finish!=null,bounce=end?Math.abs(Math.sin((t-p.finish*.06)/11))*12:0
  const step=air?.91:wave,hit=t-p.hit<22,land=fx?Math.max(0,1-(t-(p.land??-99))/9):0
  const cling=p.wall&&p.wallUntil>=t
  const turned=cling?p.wall:p.v<-.2?-1:1
  c.save();c.translate(x,y);c.scale(size/100,size/100)
  if(crowd&&!own)c.globalAlpha=.64
  if(p.reset>t)c.globalAlpha=.28
  if(p.floor>=0){c.save();c.scale(1,.17);dot(c,0,0,30,'#36160764');c.restore()}
  if(p.shield>t||p.guard>t){
    const shield=p.shield>t
    dot(c,0,-47,64,shield?'#6cffff56':'#fff3c632')
    c.strokeStyle=shield?'#a4ffff':white;c.lineWidth=3
    c.setLineDash(shield?[]:[6,5]);c.stroke();c.setLineDash([])
    if(shield)words(c,'◆',42,-90,26,'#d4ffff')
  }
  if(fx&&p.boost>t)for(let i=0;i<4;i++)line(c,-32,-14-i*12,-68-i*8,-10-i*13,white,3)
  if(air&&own&&p.air&&!cling){
    for(const d of [-1,1]){
      line(c,d*10,12,0,5,ink,8);line(c,d*10,12,0,5,gold,4)
    }
  }
  if(fx&&air&&t-p.doubleAt<16)for(let i=-2;i<=2;i++){
    const r=12+(t-p.doubleAt)*2
    line(c,i*r*.36,r*.62,i*r*.56,r,white,4)
  }
  c.save();c.scale(turned,1)
  if(cling)c.rotate(-.16)
  else if(fx&&air&&t-p.wallAt<18)c.rotate(.23*(1-(t-p.wallAt)/18))
  else if(fx&&air&&t-p.doubleAt<22){
    c.translate(0,-50);c.rotate(Math.PI*2*(t-p.doubleAt)/22);c.translate(0,50)
  }
  c.translate(0,-bounce-2*Math.abs(wave));c.scale(1+land*.13,1-land*.2)
  if(hit)c.rotate(-.25)
  const lean=run*6
  limb(c,0,-29,-step*.9,-.6-step*.82,13,ink,true)
  limb(c,lean,-47,step,step+.92,12,color)
  line(c,-4,-30,lean,-48,white,32);line(c,-4,-30,lean,-48,color,28)
  line(c,5,-36,lean+8,-47,white,3)
  line(c,-14,-27,6,-27,'#27292777',4)
  limb(c,-2,-29,step*.97,step-.54,13,color,true)
  limb(c,lean-8,-46,end?2.6:-step*1.1,end?2.7:1.04-step,11,color)
  rivet(c,lean-8,-47,4.2)
  c.translate(lean+3,-73);c.rotate(hit?-.28:air?-.13:wave*.08)
  if(heads.naturalWidth)c.drawImage(heads,id%4*362+4,Math.floor(id/4)*362+3,354,354,-32,-32,64,64)
  c.restore()
  if(fx&&(hit||land>.2))for(let i=0;i<3;i++)line(c,-31,-10-i*5,-45-i*5,-11-i*10,white,3)
  if(fx&&p.boost>t&&t-p.bump<36){
    for(let i=0;i<4;i++)dot(c,-37-i*12-(t-p.bump),-24-6*Math.sin(i*4),10-i,'#e1f3a5cc')
  }
  if(own||!crowd){
    const w=own?47:30
    box(c,-w/2,-139,w,25,ink)
    if(own){box(c,-w/2+2,-137,w-4,21,'#adfff2');line(c,-6,-113,0,-107,ink,4);line(c,6,-113,0,-107,ink,4)}
    words(c,own?'DU':p.rank,0,-126,17,own?ink:white)
  }
  c.restore()
}
function platform(c,s,a,m,fx){
  const n=a.kind,b=a.b,k=s.switches[b.i],on=active(s,b)
  if(n==='bridge'&&!on&&!s.players.some(p=>p.floor===a.id))return
  const h=height(s,a,a.a),u=(a.z-a.a)*m
  c.save();c.translate(a.a*m,-h*m)
  if(n==='rail'){
    const d=(height(s,a,a.z)-h)*m
    line(c,u/2,-d/2,u/2-.55*m,.85*m,turq,.2*m)
    line(c,u/2,-d/2,u/2+.55*m,.85*m,turq,.2*m)
    c.rotate(-Math.atan2(d,u))
    const len=Math.hypot(u,d)
    const beam=c.createLinearGradient(0,0,0,.4*m)
    beam.addColorStop(0,white);beam.addColorStop(.12,gold);beam.addColorStop(.8,'#eea51e');beam.addColorStop(1,brass)
    box(c,.08*m,.12*m,len,.38*m,'#623a203f');box(c,0,0,len,.37*m,beam)
    rivet(c,u/2,.14*m,.31*m);rivet(c,.18*m,.15*m,.1*m);rivet(c,len-.18*m,.15*m,.1*m)
    if(!on)words(c,k?.open>s.t?'»  »  »':'▼',.58*m,-.3*m,.48*m,ink)
  }else if(n==='floor'||n==='trench'){
    box(c,0,0,u,8*m,'#b86a31')
    if(card.naturalWidth)for(let i=0;i<u;i+=8*m){
      const width=Math.min(8*m,u-i)
      c.drawImage(card,0,0,card.width*width/(8*m),card.height,i,.08*m,width+.35,4*m)
    }
    box(c,0,0,u,.1*m,white)
    if(u>5*m){
      gear(c,3*m,2.4*m,1.52*m,fx?s.t/126:0)
      gear(c,5.4*m,2*m,.95*m,fx?-s.t/80:0)
    }
    if(n==='trench')for(let i=1;i<10;i+=2)words(c,'‹',i*m,.29*m,.56*m,ink)
  }else if(n==='drag'){
    box(c,0,0,u,.52*m,ink)
    for(let i=.55;i<u/m-.28;i+=1.3){
      gear(c,i*m,.37*m,.27*m,fx?-s.t/9:0)
      words(c,'‹',i*m,-.18*m,.6*m,red)
    }
    box(c,0,0,u,.08*m,red)
  }else if(n==='crate'){
    box(c,0,0,u,a.y*m,red);box(c,0,0,u,.1*m,white)
    words(c,'LAN',u/2,a.y*m/2,.31*m,white)
  }else if(n==='fan'||n==='spring'){
    box(c,0,0,u,.38*m,ink);box(c,0,-.08*m,u,.16*m,gold)
    if(n==='fan'&&fanOn(s.t))for(let i=0;i<3;i++)words(c,'↑',(.45+i)*m,-m*(.4+(fx?s.t%48/48:0)),m*.67,white)
    if(n==='spring')words(c,'ENTER ↵',u/2,.23*m,m*.29,white)
  }else{
    if(n==='lift'||n==='piston')for(const i of [m,u-m]){
      line(c,i,0,i,h*m,brass,.18*m)
      if(n==='piston')line(c,i,.4*m,i,h*m,ink,.32*m)
    }
    if(n==='zip')for(const i of [.45*m,u-.45*m])line(c,i,0,i,-6*m,ink,.05*m)
    box(c,.08*m,.1*m,u,.48*m,'#38190555')
    box(c,0,0,u,.48*m,'#204f49');box(c,0,0,u,.38*m,n==='bridge'?red:n==='express'?ink:turq)
    box(c,0,0,u,.08*m,white)
    const belt=n==='express'
    for(let i=.7+(belt&&fx?s.t%16/16:0);i<u/m-.45;i+=belt?1:2)words(c,n==='lift'||n==='piston'?'↕':'»',i*m,.23*m,.46*m,gold)
    if(belt&&!b.walls){
      const sign=2.7*m
      line(c,sign,0,sign,-.76*m,ink,.07*m)
      box(c,sign-.59*m,-1.03*m,1.18*m,.62*m,red);words(c,'2×',sign,-.7*m,m*.45,white)
    }
    rivet(c,.2*m,.25*m,.12*m);rivet(c,u-.2*m,.25*m,.12*m)
  }
  c.restore()
}
// Draw a route from the same curve as the collision surface. Another player's
// open ribbon stays translucent until the local runner earns it too.
function ribbon(c,s,a,m,me,fx){
  const b=a.b,open=me.openPath===b.i
  const rider=open?me:s.players.find(p=>p.openPath===b.i)
  if(!rider)return
  const color={antenna:'#087586',clock:'#b23753',storm:'#6253af'}[b.kind]
  const width=a.z-a.a,n=40
  const visible=fx?clamp((s.t-rider.unfold+2)/18,.06,1):1
  c.save();c.scale(m,m)
  if(!open)c.globalAlpha=.32
  const point=i=>[a.a+width*i/n,-height(s,a,a.a+width*i/n)]
  for(let i=0;i<Math.ceil(n*visible);i++){
    const [x,y]=point(i),[u,v]=point(i+1)
    const h=.56+(i%2?.13:0),k=1.25-h
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineTo(u,v+k);c.lineTo(x,y+h);c.closePath()
    c.fillStyle=i%2?color:ink;c.fill()
    line(c,x,y,u,v,white,.1);line(c,x,y+h,u,v+k,gold,.04)
    if(i%4===1){
      const mid=(x+u)/2,cy=(y+v)/2+.31
      line(c,mid-.08,cy-.12,mid+.06,cy,gold,.07);line(c,mid-.08,cy+.12,mid+.06,cy,gold,.07)
    }
    if(i%10===0){
      if(b.kind==='clock')gear(c,x,y+1.14,.65,fx?s.t/26:0)
      else if(b.kind==='antenna'){
        line(c,x,y+.55,x,y+1.32,ink,.08);rivet(c,x,y+1.34,.16)
        for(let j=1;j<=2;j++){
          c.beginPath();c.arc(x,y+1.35,.2+j*.2,.2*Math.PI,.8*Math.PI)
          c.strokeStyle=white;c.lineWidth=.06;c.stroke()
        }
      }else{
        line(c,x+.17,y+.77,x-.12,y+1.18,gold,.16)
        line(c,x-.12,y+1.18,x+.18,y+1.18,gold,.16)
        line(c,x+.18,y+1.18,x-.1,y+1.7,gold,.16)
      }
    }
  }
  c.restore()
}
function trail(c,b,m,t,fx){
  c.save();c.translate(b.x*m,0)
  const pulse=fx?Math.sin(t*.12):0
  for(const [x,y,key] of [[b.secret.launch,.42],...b.secret.trail]){
    c.save();c.translate(x*m,-y*m);c.rotate(Math.PI/4)
    const r=(key ? .35 : .155)+pulse*.015
    for(const [d,color] of [[r+.065,ink],[r+.033,white],[r,'#693ca0']])box(c,-d*m,-d*m,2*d*m,2*d*m,color)
    c.rotate(-Math.PI/4)
    if(key)words(c,'2×',0,0,.32*m,white)
    else dot(c,0,0,m*.075,gold)
    c.restore()
  }
  c.restore()
}
function flag(c,x,m,label){
  c.save();c.translate(x*m,0)
  line(c,0,0,0,-4.65*m,ink,.08*m)
  for(let i=0;i<6;i++)for(let j=0;j<3;j++)box(c,i*.35*m,-4.6*m+j*.35*m,.36*m,.36*m,(i+j)%2?ink:white)
  box(c,0,-3.56*m,2.11*m,.61*m,red);words(c,label,1.05*m,-3.29*m,m*.39,white)
  rivet(c,0,-4.7*m,.14*m);c.restore()
}
export function draw(canvas,s,me,own,fx,touch){
  const {c,w,h}=fit(canvas)
  if(!w||!h||!me)return
  const m=Math.min(w/17.5,h/10.3),left=me.x-w/m*.32,right=left+w/m
  const bottom=h*(touch?.74:.79)+(Math.max(0,me.y-2.4)*.72+Math.max(0,me.y-5)*.24+clamp(me.y,-1.45,0)*.62)*m
  c.clearRect(0,0,w,h)
  function skyline(bg,alpha=1){
    if(!bg.naturalWidth||alpha<=0)return
    c.save();c.globalAlpha=alpha
    const tile=Math.ceil(h*bg.naturalWidth/bg.naturalHeight)
    const off=Math.round(fx?me.x*m*.15:0)+tile
    for(let i=Math.floor(off/tile);i*tile-off<w;i++){
      c.save();c.translate(i*tile-off,0)
      if(i%2){c.translate(tile,0);c.scale(-1,1)}
      c.drawImage(bg,1,0,bg.width-2,bg.height,0,0,tile+1,h);c.restore()
    }
    c.restore()
  }
  const fade=x=>clamp((me.x-x)/15,0,1)
  skyline(sky)
  skyline(farm,fade(195)-fade(400))
  skyline(werk,fade(345)-fade(630))
  c.save();c.translate(-left*m,bottom)
  const visible=x=>x>left-2&&x<right+2
  for(const b of blocks)if(b.x<=right+2&&b.x+30>=left-2){
    for(const a of b.parts){
      if(a.kind==='secret')ribbon(c,s,a,m,me,fx)
      else platform(c,s,a,m,fx)
    }
    if(b.secret&&me.openPath!==b.i)trail(c,b,m,s.t,fx)
    for(const wall of b.walls||[]){
      c.save();c.translate((wall.x+wall.side*.48)*m,-(wall.high+.6)*m);c.scale(wall.side*m,m)
      const len=wall.high-wall.low+.42
      box(c,-.21,0,.67,len,ink);box(c,-.23,-.04,.59,len,white)
      box(c,-.17,.02,.47,len-.12,red)
      for(let j=.6;j<len-.43;j+=.55){
        line(c,-.07,j,.17,j-.04,gold,.075);line(c,-.07,j,-.03,j+.23,gold,.075)
        line(c,-.07,j,.17,j+.24,gold,.075)
      }
      rivet(c,.06,.22,.11);rivet(c,.06,len-.29,.11);c.restore()
    }
  }
  for(const [i,x] of [0,...GATES,LENGTH].entries())if(visible(x))flag(c,x,m,['START','1 / 4','2 / 4','3 / 4','4 / 4','ZIEL'][i])
  if(visible(LENGTH)){
    c.save();c.translate((LENGTH+3.4)*m,-m*1.1);c.rotate(-.25)
    line(c,0,0,1.3*m,0,brass,.73*m);line(c,0,-.06*m,1.3*m,-.06*m,gold,.64*m)
    for(let i=0;i<3;i++){dot(c,i*.65*m,-.06*m,.24*m,brass);for(let dx of [-.09,.09])dot(c,(i*.65+dx)*m,-.06*m,.047*m,ink)}
    c.restore()
  }
  for(const a of chips)if(visible(a.x)&&!me.taken?.includes(a.id)){
    const x=a.x*m,y=-a.y*m
    dot(c,x,y,.21*m,brass);dot(c,x,y,.17*m,gold)
    box(c,x-.07*m,y-.06*m,m*.14,m*.14,ink)
    for(let i of [-1,1])box(c,x+i*.05*m-.02*m,y-.13*m,.04*m,.1*m,ink)
  }
  for(const a of packs)if(visible(a.x)&&!(s.cool[a.id]>s.t)){
    const x=a.x*m,y=-a.y*m+(fx?Math.sin(s.t*.09)*m*.07:0)
    dot(c,x,y,.52*m,white);dot(c,x,y,.47*m,[ink,red,ink,turq,'#7954a8'][a.item])
    words(c,['','»','◉','◆','⇄'][a.item],x,y,m*.68,white)
  }
  for(const e of enemies)if(visible(e.x)&&!s.dead[e.id]){
    const x=foeX(e,s.t)*m
    for(let j of [-1,1]){
      const z=x+j*.56*m,y=-(fx?.08*(1+Math.sin(s.t*.4*j)):0)*m
      line(c,x,-.36*m,z,-.28*m,ink,.11*m);line(c,z,-.28*m,z,y,ink,.1*m)
    }
    dot(c,x,-.39*m,.46*m,ink);dot(c,x,-.4*m,.4*m,e.vac?'#84427c':red)
    for(const dir of [-1,1]){
      const eye=x+dir*m*.16
      dot(c,eye,-.43*m,.135*m,white);dot(c,eye,-.41*m,.072*m,ink)
      line(c,eye,-.57*m,eye+dir*.15*m,-.66*m,ink,.07*m)
    }
    if(e.vac){
      box(c,x-.55*m,-m*.25,m*1.1,m*.18,ink)
      const reverse=Math.abs(Math.cos(s.t/50+e.id))<.4
      dot(c,x,-.83*m,m*.12,reverse&&(!fx||s.t%12<6)?gold:red)
      if(reverse)words(c,'↔',x,-1.26*m,m*.55,white)
    }
  }
  for(const r of s.rolls)if(visible(r.x)){
    c.save();c.translate(r.x*m,-(r.y+.47)*m)
    if(s.t<r.at)words(c,'!',0,-.85*m,m*.62,red)
    c.rotate(r.x*2);dot(c,0,0,.49*m,ink);dot(c,0,0,.42*m,gold)
    for(let i=0;i<6;i++){c.rotate(Math.PI/3);box(c,0,-.42*m,.13*m,.2*m,ink)}
    dot(c,0,0,.26*m,ink);rivet(c,0,0,.13*m);c.restore()
  }
  const group=s.players.filter(p=>!p.out&&visible(p.x))
  for(const p of [...group.filter(q=>q!==me),me]){
    const crowd=group.some(q=>q!==p&&Math.abs(q.x-p.x)<1.25&&Math.abs(q.y-p.y)<1.45)
    runner(c,p,Math.max(0,s.t),p.x*m,-p.y*m,1.49*m,own&&p===me,fx,crowd)
  }
  c.restore()
}
export function map(canvas,s,me){
  const {c,w,h}=fit(canvas)
  c.clearRect(0,0,w,h)
  const radius=Math.min(14,h*.265,w/(2.4*s.players.length+1)),pad=radius+6
  const list=s.players.slice().sort((a,b)=>b.rank-a.rank)
  // Keep the true metre scale below the magnified pack. Allocate a label
  // width for each runner so a tight finish never hides a second player.
  const point=x=>pad+(w-pad*2)*x/LENGTH
  const start=Math.max(0,Math.min(list[0].x-5,LENGTH-30))
  const span=Math.max(30,list.at(-1).x-start+5),gap=radius*2.15
  line(c,pad,h*.82,w-pad,h*.82,'#a1a794',2)
  line(c,pad,h*.82,point(me.x),h*.82,'#82edd7',3)
  for(const x of GATES)line(c,point(x),h*.76,point(x),h*.89,white,2)
  dot(c,point(me.x),h*.82,3.8,white)
  line(c,pad,h*.4,w-pad,h*.4,'#a1a794',2)
  list.forEach((p,i)=>{
    const x=pad+gap*i+clamp((p.x-start)/span,0,1)*Math.max(0,w-2*pad-(list.length-1)*gap)
    const y=h*(p.y>1.3?.32:.44)
    if(p===me){dot(c,x,y,radius+3,white);dot(c,x,y,radius,'#8effe9')}
    else{dot(c,x,y,radius,white);dot(c,x,y,radius*.92,p.dnf?'#999':tint(p))}
    if(p!==me){c.lineWidth=2.6;c.strokeStyle='#242117';c.font='900 '+radius*1.14+'px Barlow, sans-serif';c.textAlign='center';c.textBaseline='middle';c.strokeText(p.rank,x,y)}
    words(c,p.rank,x,y,radius*1.14,p===me?ink:white)
  })
}

export function photo(canvas,finish){
  const c=canvas.getContext('2d')
  canvas.width=680;canvas.height=155
  c.lineCap=c.lineJoin='round'
  box(c,0,0,680,155,ink)
  for(let i=0;i<2;i++){
    const p=finish[i],y=73+75*i
    words(c,p.name.slice(0,15),108,y-37,20,white)
    words(c,(p.finish-finish[0].finish).toFixed(2).replace('.',',')+' ms',588,y-37,19,gold)
    line(c,224,y,480,y,white,2)
    runner(c,p,0,435-(LENGTH-p.photoX)*130,y,65,false,false,true)
  }
  line(c,435,0,435,155,red,3)
}
