import {W,H,G,ax,clamp,surface,foamY,bed,muzzle,charge,weapons,ground,NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD,TELEPORT,tiers,rarity,allies} from './rules.js'
import {vehicle} from './vehicle.js'
const ink='#041221',ice='#ddffff',mint='#73ffde',gold='#ffd27c'
function shape(c,d,fill,edge,width=1){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
}
function orb(c,x,y,r,color,edge,w=1){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
}
function box(c,x,y,w,h,r,fill,line){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
  if(line){c.lineWidth=.85;c.strokeStyle=line;c.stroke()}
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  orb(c,x,y,r,g)
}
function grad(c,y,end,...cols){
  const g=c.createLinearGradient(0,y,0,end)
  cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v))
  return g
}
function label(c,text,x,y,size,color=ice){
  c.fillStyle=color;c.textAlign='center';c.font='bold '+size+'px Barlow, sans-serif';c.fillText(text,x,y)
}
// Draw in screen pixels so the readout stays small and upright at any zoom.
import {sight} from '../personal-preview.js'
export function muzzleStatus(canvas,view,p,L,power,cooldown){
  if(p.dead||p.dnf)return
  const tip=muzzle(p,L,power)
  const w=canvas.clientWidth,h=canvas.clientHeight
  const x=(tip.x-view.x)*w/view.w,y=(tip.y-view.y)*h/view.h
  if(x<0||x>w||y<0||y>h||!w||!h)return
  const c=canvas.getContext('2d'),size=clamp(w/115,11,15)
  const half=size*1.55,side=tip.vx<0?-1:1
  // Keep the first trajectory dots clear. At steep angles sit beside the barrel.
  const steep=Math.abs(tip.vy)>.66*Math.abs(tip.vx)
  let cx=x+side*(steep?half+size*.7:size*.65)
  if(steep&&(cx<half+2||cx>w-half-2))cx=x-side*(half+size*.7)
  cx=clamp(cx,half+2,w-half-2)
  const cy=clamp(y+(steep?size*.25:-size*1.55),size,h-size)
  const accent=cooldown||power===100?gold:p.since!=null?mint:ice
  c.save()
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
  if(globalThis.lcPersonal){
    c.save();c.translate(x,y);c.scale(.65,.65);sight(c,lcPersonal,4,accent);c.restore()
  }
  box(c,cx-half,cy-size*.72,half*2,size*1.44,4,'#041221ed',accent)
  label(c,cooldown?cooldown+' s':power+'%',cx,cy+size*.35,size,accent)
  c.restore()
}
function hash(n){const k=Math.sin(n*23.63)*42861;return k-Math.floor(k)}

// Rock facets are fixed in world coordinates. Only the cutout and contour
// lines need rebuilding when a shell removes material.
function rock(c,map){
  const palette=[['#172c42','#102137','#0c192b','#0c1726','#21374d'],['#355679','#1e3c60','#204260','#2f5372','#192e49'],['#3a2734','#241e30','#1a1b29','#422b39','#322230']][map]
  const point=(i,j)=>[i*28+hash(i+j*37)*25,j*27+hash(j+i*47)*24]
  c.fillStyle=ink;c.fillRect(0,0,W,H)
  for(let j=5;j<H/27;j++)for(let i=-1;i<W/28;i++){
    const a=point(i,j),b=point(i+1,j),d=point(i,j+1),e=point(i+1,j+1)
    for(const [k,v] of [a,e].entries()){
      const color=palette[Math.floor(hash(i*37+j*521+k)*palette.length)]
      shape(c,'M'+v+'L'+b+' '+d+'Z',color,color,.55)
    }
  }
  for(let i=0;i<155;i++){
    const x=hash(i+8)*W,y=340+hash(100+i)*315
    const light=map===1?'#70cdff':'#ff7935'
    glow(c,x,y,15,light+'47')
    shape(c,'M'+x+' '+y+'l-3 6 -7 3 -6 15m16 -24 7 -5 3 -7',null,light+'ab',.68)
  }
  c.fillStyle=grad(c,330,715,'#03122200','#030c1966','#020913ee');c.fillRect(0,210,W,H)
}
function land(c,g,texture){
  const cols=g.columns,map=g.settings.map,line=['#59f7eb','#afffff','#ff9965'][map]
  c.clearRect(0,0,W,H);c.save();c.beginPath()
  cols.forEach((a,i)=>{for(let k=0;k<a.length;k+=2)c.rect(i*2,a[k],2,(a[k+1]??H)-a[k])})
  c.clip();c.drawImage(texture,0,0,W,H)
  let core='M0 '+H
  for(let i=0;i<cols.length;i+=2)core+='L'+i*2+' '+bed(i,map)
  shape(c,core+'L'+W+' '+H+'Z','#02091680')
  for(const [offset,alpha] of [[1,'ff'],[3,'80'],[13,'68'],[16,'49'],[20,'3a'],[42,'35'],[44,'25']]){
    c.beginPath()
    for(let i=0;i<cols.length;i++){
      const avg=(cols[Math.max(0,i-2)][0]+cols[i][0]+cols[Math.min(i+2,cols.length-1)][0])/3
      c.lineTo(i*2,offset+(offset<4?cols[i][0]:avg+Math.sin(i*.085)*4))
    }
    c.strokeStyle=line+alpha;c.lineWidth=offset===1?2:.72;c.stroke()
  }
  for(let i=0;i<cols.length;i+=2){
    const y=cols[i][0],x=i*2
    shape(c,'M'+x+' '+y+'l10 0 -7 '+(hash(i)*9+2)+'z',hash(i+7)>.49?'#e1ffff75':'#03121e88')
  }
  c.restore()
}
export function tank(c,p,L,t,own=false,reduced=false,size=L){
  const scale=L/40
  c.save();c.translate(p.x,p.y-4*scale);c.scale(scale,scale)
  c.lineJoin='round'
  if(t>=0&&(p.shield>t||p.safe>t)){
    const r=36
    c.save();c.translate(0,-6)
    if(p.safe>t)c.setLineDash([4,3])
    orb(c,0,0,r,'#54caff26',p.safe>t?ice:'#a6eaff',1.45)
    c.clip();c.setLineDash([])
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
      shape(c,'M'+(i*14+j%2*7)+' '+(j*12)+'l7 4 0 8 -7 4 -7 -4 0 -8Z',null,'#88dcff5c',.62)
    }
    glow(c,-13,-23,18,'#b7ffff88');c.restore()
  }
  const pref=own&&globalThis.lcPersonal
  vehicle(c,p,t,own&&pref?.mark!==false,reduced,size)
  if(pref?.tank===1)box(c,-19,-9,38,10,3,p.color,ink)
  if(pref?.tank===2)shape(c,'M-21 -2L-10 -12H10L21 -2Z',p.color,ink)
  if(pref?.paint===1)for(const x of [-9,-3,3,9])box(c,x,-8,2,6,0,'#fff9')
  if(pref?.paint===2)for(const x of [-10,-4,2,9])orb(c,x,-6+(x%3),2.6,'#03152399')
  c.restore()
}
function zone(c,g,z,t,reduced){
  const {name,zone:r,color}=weapons[z.w]
  const left=Math.max(0,z.x-(z.left??r)),right=Math.min(W,z.x+(z.right??r))
  c.save()
  if(z.w===NAPALM){
    c.globalAlpha=clamp((z.end-t)/18,0,1)
    for(let x=left;x<right;x+=7){
      const y=surface(g,x),phase=reduced?0:t*.18
      const h=12+hash(Math.floor(x))*9+Math.sin(phase+x)*5
      glow(c,x,y-6,21,'#ff600091')
      shape(c,'M'+(x-6)+' '+(y+2)+'q-2 -6 8 -'+h+'q-1 6 5 '+h+'Z','#ff551d')
      orb(c,x,y-3,4,'#ffdd61')
    }
  }else{
    const y=surface(g,z.x)
    c.strokeStyle=color;c.lineWidth=2;c.setLineDash([6,4]);c.beginPath()
    for(let x=left;x<=right;x+=4)c.lineTo(x,surface(g,x)-3)
    c.stroke();c.setLineDash([])
    if(z.w===NUKE){
      orb(c,z.x,z.y,r,'#c7ff4212',color,1.3)
      orb(c,z.x,z.y,Math.max(1,r*(z.end-t)/(z.end-z.start)),'#d7ff4415',color,1)
      orb(c,z.x,z.y,8,ink,color,2)
    }else if(z.w===STRIKE){
      for(let i=-2;i<=2;i++){
        const x=z.x+i*44
        if(x<0||x>=W)continue
        shape(c,'M'+(x-7)+' '+(surface(g,x)-28)+'l7 10 7 -10',null,color,3)
      }
    }
    const title=name+(z.w===NUKE?' · '+(Math.max(0,z.end-t)/60).toFixed(1).replace('.',',')+' s':z.approach===-1?' ←':' →')
    box(c,z.x-64,y-91,128,20,5,ink,color)
    label(c,title,z.x,y-77,12,color)
  }
  c.restore()
}
function burst(c,e,age,reduced){
  if(e.w===NUKE){
    const k=clamp(age/54,0,1),h=reduced?80:50+115*k
    c.save();c.translate(e.x,e.y);c.globalAlpha=1-k*k
    orb(c,0,0,146*Math.min(1,k*3),'#ffdf4820','#fff296',3)
    for(let j=0;j<10;j++)orb(c,0,-h*j/10,22+hash(j)*13,j%2?'#ff7339':'#ffb438')
    for(let j=-4;j<=4;j++){
      const x=j*21,y=-h+Math.abs(j)*6
      orb(c,x,y,32+hash(j)*8,'#e96238')
      orb(c,x,y-8,28,'#ffdf79')
    }
    c.restore()
  }
  const k=1-age/34
  if(k<=0)return
  const {x,y}=e,foam=e.w===3,r=(weapons[e.w]?.r||27)*(1-k**4)+4
  c.save();c.globalAlpha=k
  glow(c,x,y,1.85*r,foam?'#fff39e':'#ff6c17')
  if(!reduced)for(let i=0;i<22;i++){
    const a=hash(i+e.id)*Math.PI*2,m=r*(.6+hash(i)*1.55)
    const dx=m*Math.cos(a),dy=m*Math.sin(a)
    orb(c,x+dx,y+dy+age*age*.026,hash(i*7)*2+.6,i%2?gold:'#191c2c')
    if(i%3)shape(c,'M'+(x+dx*.7)+' '+(y+dy*.7)+'l'+dx*.28+' '+dy*.28,null,ice,k*1.2)
  }
  for(let j=0;j<9;j++){
    const a=j*2.4
    orb(c,x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.5,r*(.28+hash(j)*.25)*k,foam?'#fff7b2':j%2?'#ff8b21':'#ffca4e')
  }
  orb(c,x,y,r*k*.7,'#ffffe3')
  c.restore()
}
function infantry(c,g,t,reduced){
  for(const s of g.squads){
    const color=g.players[s.owner].color
    for(const [i,u] of s.units.entries()){
      const step=u.moving&&!reduced?Math.sin(t*.38+i*2):0
      c.save();c.translate(u.x,u.y);c.scale(s.dir,1)
      for(const d of [-1,1]){
        const x=d*(2+step*2.7)
        shape(c,'M0 -6L'+x+' -1h1.7',null,ink,2.7)
        orb(c,x,-2,1,color)
      }
      c.translate(0,-Math.abs(step))
      box(c,-3.6,-11,7,6,1.3,color,ink)
      box(c,-4,-17,8,7.5,2.5,color,ink)
      box(c,-1.8,-14.5,6,3,1,ink)
      box(c,-.7,-14,4.4,1.4,.4,ice)
      box(c,0,-10,9,2.7,.6,'#526884',ink)
      orb(c,2,-8,1.8,color,ink)
      if(u.ready-t>46)glow(c,10,-9,7,'#fff180')
      c.restore()
    }
  }
  for(const e of g.events)if(e.type==='pulse'&&t-e.t<7){
    c.save();c.globalAlpha=clamp(1-(t-e.t)/7,0,1)
    const line='M'+e.x+' '+e.y+'L'+e.tx+' '+e.ty
    shape(c,line,null,g.players[e.i].color,2.5)
    shape(c,line,null,ice,.9)
    orb(c,e.tx,e.ty,2,gold)
    c.restore()
  }
}
function sheep(c,b,t,reduced){
  c.save();c.translate(b.x,b.y);c.scale(b.vx<0?-1:1,1)
  c.rotate(clamp(b.vy*.001,-.28,.28))
  const stride=reduced?0:Math.sin(t*.32)*3
  for(const d of [-1,1]){
    shape(c,'M'+4*d+' 2l'+(stride*d)+' 6h2',null,ink,3)
    orb(c,d*(4+stride),7,1.6,mint)
  }
  orb(c,-10,-1,3,ice,ink)
  for(const [x,y] of [[-5,0],[0,-4],[4,0],[0,2]])orb(c,x,y,5.3,ice,'#b1d3e2',.7)
  shape(c,'M4 -7L9 -8 14 -3 13 3 6 4 3 -2Z','#304565',ink,1.3)
  box(c,7,-4,6,2.6,.6,mint)
  orb(c,-2,0,3.8,ink)
  orb(c,-2,0,2.5,'#ff5532')
  if(b.fuse)label(c,Math.max(1,Math.ceil((b.fuse-t)/60)),-2,2,6)
  c.restore()
}
function shot(c,b,wind,hot,short,t,reduced){
  if(b.w===SHEEP)return sheep(c,b,t,reduced)
  const color=weapons[b.w].color
  if(b.w===TELEPORT||b.guided){
    glow(c,b.x,b.y,18,color+'b0')
    orb(c,b.x,b.y,7,'#08152b',color,2)
    orb(c,b.x,b.y,3,ice)
    return
  }
  if(b.w===BOUNCE&&b.fuse)label(c,Math.max(1,Math.ceil((b.fuse-t)/60)),b.x,b.y-10,12,gold)
  const len=short?.085:hot?.27:.21
  const tail=c.createLinearGradient(b.x,b.y,b.x-b.vx*len,b.y-b.vy*len)
  tail.addColorStop(0,color);tail.addColorStop(.24,'#fee6cba8');tail.addColorStop(1,'#e1ffff00')
  c.beginPath()
  for(let j=0;j<=8;j++){
    const u=j*len/8
    c.lineTo(b.x-b.vx*u+ax(wind)*u*u*.5,b.y-b.vy*u+G*u*u*.5)
  }
  c.strokeStyle=tail;c.lineWidth=hot?3.5:2.5;c.stroke()
  c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx))
  glow(c,-4,0,hot?14:8,color+'ab')
  if(hot)orb(c,0,0,8,'#ff76092e',gold,1)
  if(b.w===BANANA){
    if(b.split)c.scale(.65,.65)
    if(!reduced)c.rotate((t-b.born)*.12)
    shape(c,'M-11 0Q4 6 7 -8L10 -7Q9 12 -7 6Z',color,ink,1.5)
    shape(c,'M-8 2Q5 7 8 -6',null,'#fffbae',1.8)
    shape(c,'M8 -7L7 -10',null,'#a1f546',3)
    c.restore();return
  }
  if(b.w===SQUAD){
    box(c,-7,-5,14,10,3,color,ink)
    box(c,-3,-5,5,10,1,ink)
  }else if(b.w===BOUNCE)orb(c,0,0,5,color,ink,1.5)
  else{
    if(b.bomb||b.w===NUKE){
      c.scale(1.7,1.7)
      shape(c,'M-3 -1L-8 -4V4L-3 1Z',color,ink)
    }
    box(c,-5,-2.5,10,5,2,color,ink)
  }
  box(c,-2,-2.5,3,5,.3,'#334664');orb(c,3,-.6,1,ice)
  c.restore()
}
export function hazards(g,p){
  if(!p||p.dead)return []
  const warnings=[]
  for(const b of g.shots){
    if(b.w===TELEPORT||allies(p,g.players[b.owner]))continue
    if(b.drill!=null){if(Math.abs(b.x-p.x)<60)warnings.push({x:b.x,y:b.y,b,u:.15});continue}
    for(let u=.04;u<=.8;u+=.04){
      const x=b.x+b.vx*u+ax(g.wind)*u*u/2,y=b.y+b.vy*u+G*u*u/2
      if(x<0||x>=W)break
      const contact=ground(g.columns,g.foam,x,y,g.tick)
      if(Math.hypot(x-p.x-p.vx*u,y-p.y+g.L*.22)<(weapons[b.w].r+9)&&b.w!==3&&(b.owner!==p.slot||g.tick-b.born+60*u>10)){
        warnings.push({x,y,b,u});break
      }
      if(contact)break
    }
  }
  return warnings.sort((a,b)=>a.u-b.u).slice(0,2)
}
function supply(c,a,t,reduced){
  const tier=rarity(a.w),color=tiers[tier].color
  c.save();c.translate(a.x,a.y)
  if(a.air){
    if(!reduced)c.rotate(Math.sin(t*.047+a.id)*.09)
    shape(c,'M-12 -7L-29 -41M-7 -7L-10 -41M7 -7L10 -41M12 -7L29 -41',null,'#f1ffff',1)
    shape(c,'M-30 -40C-27 -77 27 -77 30 -40Q19 -46 10 -40Q0 -46 -10 -40Q-20 -46 -30 -40Z',color,ink,1.4)
    shape(c,'M-20 -43Q-16 -65 0 -67Q-9 -63 -10 -40ZM20 -43Q16 -65 0 -67Q9 -63 10 -40Z','#fffbe1')
    shape(c,'M-28 -49Q0 -58 28 -49',null,'#fff6',1.8)
  }
  glow(c,0,0,26+tier*9+(reduced?0:3*Math.sin(t*.09)),color+'c4')
  box(c,-14,-10,28,20,2,grad(c,-10,10,ice,color,'#14283d'),ink)
  box(c,-15,-9,30,4,1,color,ink)
  for(const x of [-11,8])box(c,x,-10,3,20,1,ink)
  for(let i=0;i<=tier;i++)box(c,(i-tier/2)*4-1.4,-3,2.8,9,.7,ink)
  if(a.contested)shape(c,'M-12 -24L-7 -18 0 -26 7 -18 12 -24 9 -13H-9Z',gold,ink)
  c.restore()
}
function insignia(c,x,y,kind){
  c.save();c.translate(x,y)
  orb(c,0,0,9,ink)
  if(kind==='crown')shape(c,'M-7 -4L-3 -1 0 -7 3 -1 7 -4 5 5H-5Z',gold)
  if(kind==='nemesis'){
    orb(c,0,0,5,null,'#ff746d',1.7)
    shape(c,'M0 -8V-3M0 3V8M-8 0H-3M3 0H8',null,'#ff746d',1.7)
  }
  if(kind==='domination')shape(c,'M-5 -3L0 -6 5 -3M-5 1L0 -2 5 1M-5 5L0 2 5 5',null,mint,1.8)
  if(kind==='revenge')shape(c,'M-7 -1L0 -7V-4Q8 -4 6 6Q4 -1 0 0V4Z','#d799ff')
  if(kind==='denied')shape(c,'M-5 -5L5 5M5 -5L-5 5',null,'#ff9550',2.5)
  c.restore()
}
function windTrails(c,g,t,view){
  if(!g.wind)return
  const speed=Math.abs(g.wind),dir=Math.sign(g.wind)
  c.save()
  c.lineWidth=1.2;c.strokeStyle='#d2faff58';c.lineCap='round'
  for(let i=0;i<12+speed*2;i++){
    const span=W+120
    const x=((hash(i+55)*span+t*dir*(.8+speed*.28)*(1+hash(i)*.45))%span+span)%span-60
    if(x<view.x-55||x>view.x+view.w+55)continue
    const y=95+hash(i+28)*370+6*Math.sin(i+t*.018)
    const len=dir*(9+speed*4)
    c.beginPath();c.moveTo(x,y);c.lineTo(x+len,y);c.moveTo(x+len*.6,y+3);c.lineTo(x+len*1.1,y+3);c.stroke()
  }
  c.restore()
}
function portal(c,x,y,age,reduced){
  c.save()
  c.globalAlpha=clamp(1-age/38,0,1)
  glow(c,x,y-15,44,'#4ad8ffcc')
  for(let i=0;i<3;i++){
    c.beginPath()
    c.ellipse(x,y-4-i*11-(reduced?0:age*.5),26,5,0,0,Math.PI*2)
    c.lineWidth=2;c.strokeStyle=i===1?ice:'#73d5ff';c.stroke()
  }
  c.restore()
}
// Overscan the distant panorama so it moves more slowly than the terrain.
export function backdrop(view,reduced){
  const extra=reduced?0:.24*(1-view.w/W)
  const x=-.24*view.x
  const height=clamp((view.y+view.h/2)/H,0,1)
  return {x:reduced?0:x,y:-H*extra*(.06+.38*height),w:W*(1+extra),h:H*(1+extra)}
}
export function painter(canvas){
  const c=canvas.getContext('2d')
  const layer=()=>{const el=document.createElement('canvas');el.width=W*1.5;el.height=H*1.5;const ctx=el.getContext('2d');ctx.scale(1.5,1.5);return ctx}
  const tex=layer(),rockLayer=layer()
  const bg=[0,1,2].map(n=>{const img=new Image();img.src='/rohrkrepierer/'+n+'.png';return img})
  let lastMap,lastTerrain,lastRound
  return (g,focus,t,options,alerts=[],mark,view)=>{
    const map=g.settings.map
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
    if(map!==lastMap){rock(tex,map);lastMap=map;lastTerrain=null}
    if(lastTerrain!==g.rev||lastRound!==g.round){
      lastRound=g.round
      land(rockLayer,g,tex.canvas);lastTerrain=g.rev
    }
    c.fillStyle=ink;c.fillRect(0,0,W,H)
    if(bg[map].naturalWidth){
      const sky=backdrop(view,options.reduced)
      c.drawImage(bg[map],sky.x,sky.y,sky.w,sky.h)
    }
    const sx=canvas.width/view.w,sy=canvas.height/view.h
    c.setTransform(sx,0,0,sy,-view.x*sx,-view.y*sy)
    if(!options.reduced)windTrails(c,g,t,view)
    c.drawImage(rockLayer.canvas,0,0,W,H)
    c.fillStyle='#030b17';c.fillRect(0,H-.5,W,view.h)
    const {L}=g
    for(const f of g.foam){
      c.save();c.globalAlpha=t<f.ready?.45:t>f.end-120?.62:.96
      for(let j=0;j<f.size;j+=4){
        const x=f.x+j*f.dir
        orb(c,x,foamY(f,x)+5,5+hash(j)*3,j%8?'#ffd966':'#fff5b7','#bc8e3f',.55)
      }
      c.restore()
    }
    for(const z of g.zones)zone(c,g,z,t,options.reduced)
    for(const a of g.packs){
      supply(c,a,t,options.reduced)
      if(a.contested&&a.air){
        const y=surface(g,a.x)
        c.save();c.strokeStyle=gold;c.lineWidth=1.5;c.setLineDash([4,6])
        c.beginPath();c.moveTo(a.x,a.y+12);c.lineTo(a.x,y);c.stroke();c.restore()
        orb(c,a.x,y-3,6,ink,gold,2)
      }
    }
    infantry(c,g,t,options.reduced)
    const hot=new Set(alerts.map(a=>a.b.id))
    for(const b of g.shots){
      shot(c,b,g.wind,hot.has(b.id),options.reduced||g.shots.length>7&&!hot.has(b.id),t,options.reduced)
      if(b.y<view.y&&b.owner===focus?.slot)shape(c,'M'+clamp(b.x,view.x+9,view.x+view.w-9)+' '+(view.y+view.h*.12)+'l-6 7h12Z',gold,ink)
    }
    for(const e of g.events)if(e.type==='impact'||e.type==='ko')burst(c,e,t-e.t,options.reduced)
    for(const {x} of alerts){
      const y=surface(g,x)
      shape(c,'M'+x+' '+(y+4)+'l-9 16h18Z',gold,ink,1.3);label(c,'!',x,y+18,12,ink)
    }
    if(focus&&!focus.dead&&!options.poster){
      const a=muzzle(focus,L,charge(focus,t))
      for(let j=0;j<8;j++){
        const d=(j+.6)*.029
        const x=a.x+a.vx*d+ax(g.wind)*d*d*.5,y=a.y+a.vy*d+G*d*d*.5
        if(ground(g.columns,g.foam,x,y,t))break
        orb(c,x,y,2.3-j*.11,ice,ink,1)
      }
      if(mark&&t-mark.t<600){
        const {x,y}=mark
        shape(c,'M'+(x-4)+' '+(y-4)+'l8 8m-8 0 8 -8',null,gold,1.6)
      }
    }
    const labels=[]
    for(const p of [...g.players.filter(p=>p!==focus),...(focus?[focus]:[])]){
      if(p.dead||p.dnf)continue
      tank(c,p,L,t,p===focus,options.reduced,L*sx)
      if(options.poster)continue
      const own=focus===p
      let y=Math.min(p.y-L*.85-15,muzzle(p,L,0).y-18)
      while(labels.some(a=>Math.abs(p.x-a.x)<35&&Math.abs(y-a.y)<19))y-=20
      labels.push({x:p.x,y})
      const name=(own&&!options.watch?'DU':String(p.slot+1))+(p.team!=null?' T'+(p.team+1):'')
      const w=(own?31:21)+(p.team!=null?18:0)
      box(c,p.x-w/2,y-9,w,16,4,ink,own?ice:p.color)
      label(c,name,p.x,y+3,11)
      if(g.wanted===p.slot)insignia(c,p.x,y-19,'crown')
      if(!own&&focus){
        if(p.streak?.[focus.slot]>=2)insignia(c,p.x+22,y,'nemesis')
        if(focus.streak?.[p.slot]>=3)insignia(c,p.x+22,y,'domination')
      }
      if(own&&globalThis.lcPersonal?.mark!==false)shape(c,'M'+p.x+' '+(y+14)+'l-5 -6h10Z',ice,ink)
      else{c.fillStyle=p.color;c.fillRect(p.x-10,y+8,p.hp*.2,1.9)}
    }
    if(!options.poster){
      const positions=[]
      for(const e of g.events){
        const age=t-e.t
        if(e.type==='rival'&&e.i===focus?.slot&&age<52&&['revenge','king','bounty','denied'].includes(e.kind)){
          const other=g.players[e.other]
          insignia(c,other.x,other.y-L*1.35,e.kind==='king'||e.kind==='bounty'?'crown':e.kind)
        }
        if(e.type==='warp'&&age<38){
          portal(c,e.fromX,e.fromY,age,options.reduced)
          portal(c,e.x,e.y,age,options.reduced)
        }
        if(e.type==='hit'&&age<52){
          const color=e.i===focus?.slot?'#ff8d88':e.direct?gold:mint
          const size=clamp(view.w/70,13,28)*(e.direct?1.18:1)
          const x=e.x+(e.x>view.x+view.w*.86?-1:1)*(L*.42+size)
          let y=e.y-L*.69-(options.reduced?10:age*.74)
          while(positions.some(a=>Math.abs(x-a.x)<size*3&&Math.abs(y-a.y)<size*1.35))y-=size*1.4
          positions.push({x,y})
          c.save();c.globalAlpha=clamp((52-age)/14,0,1)
          box(c,x-size*1.37,y-size,size*2.74,size*1.28,4,'#041323ed',color)
          label(c,'−'+e.n,x,y,size,color)
          c.restore()
        }
      }
    }
  }
}
