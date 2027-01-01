import {W,H,G,ax,clamp,surface,floor,foamY,bed,muzzle,charge,weapons,ground,NAPALM,NUKE,BOUNCE,STRIKE,SHEEP,BANANA,SQUAD,TELEPORT,tiers,rarity,allies} from './rules.js'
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
export function muzzleLayout(canvas,view,p,L,power){
  if(p.dead||p.dnf)return
  const tip=muzzle(p,L,power)
  const w=canvas.clientWidth,h=canvas.clientHeight
  const x=(tip.x-view.x)*w/view.w,y=(tip.y-view.y)*h/view.h
  if(x<0||x>w||y<0||y>h||!w||!h)return
  const size=clamp(w/115,11,15)
  const text=p.hint==='…'?'…':(p.hint?'↻ ':'')+power+'%'
  const half=size*(p.hint==='↻'?2.15:1.55),side=tip.vx<0?-1:1
  // Keep the first trajectory dots clear. At steep angles sit beside the barrel.
  const steep=Math.abs(tip.vy)>.66*Math.abs(tip.vx)
  let cx=x+side*(steep?half+size*.7:size*.65)
  if(steep&&(cx<half+2||cx>w-half-2))cx=x-side*(half+size*.7)
  cx=clamp(cx,half+2,w-half-2)
  const cy=clamp(y+(steep?size*.25:-size*1.55),size,h-size)
  const accent=power===100?gold:p.since!=null||p.hint?mint:ice
  // Use the very same bounds in world space when placing damage numbers.
  const bounds={x:view.x+cx*view.w/w,y:view.y+cy*view.h/h,
    hw:(half+5)*view.w/w,hh:(size*.72+5)*view.h/h}
  return {x,y,w,h,size,half,cx,cy,accent,text,bounds}
}
export function muzzleStatus(canvas,layout){
  if(!layout)return
  const {x,y,w,h,size,half,cx,cy,accent,text}=layout
  const c=canvas.getContext('2d')
  c.save()
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
  if(globalThis.lcPersonal){
    c.save();c.translate(x,y);c.scale(.65,.65);sight(c,lcPersonal,4,accent);c.restore()
  }
  box(c,cx-half,cy-size*.72,half*2,size*1.44,4,'#041221ed',accent)
  label(c,text,cx,cy+size*.35,size,accent)
  c.restore()
}
function hash(n){const k=Math.sin(n*23.63)*42861;return k-Math.floor(k)}

// Facets, faults and mineral inclusions belong to the map, never to the
// camera or the crater. Bake them once into the existing texture.
const strata=[
  {pitch:35,height:19,shear:-.58,rock:['#193348','#10253c','#183044','#0c1a2c','#244159'],
    edge:'#96ffef',cap:'#439f9c',vein:'#53ecda',shade:'#061629'},
  {pitch:24,height:42,shear:.32,rock:['#486da8','#204c7d','#286292','#467fc0','#193d69'],
    edge:'#f4ffff',cap:'#95e6ff',vein:'#8dfaff',shade:'#112e59'},
  {pitch:31,height:27,shear:-.18,rock:['#4b3141','#291e30','#191a2b','#392634','#281d2c'],
    edge:'#ffe7a9',cap:'#d66540',vein:'#ff6727',shade:'#180f20'}
]
function rock(c,map){
  const {pitch,height,shear,rock:palette,vein,edge,shade}=strata[map]
  function point(i,j){
    const y=j*height+hash(j+i*47)*height*.7
    return [i*pitch+hash(i+j*37)*pitch*.76+(y-460)*shear,y+9*Math.sin(i*.62+j*.44)]
  }
  c.fillStyle=ink;c.fillRect(0,0,W,H)
  const faults=new Path2D()
  c.lineJoin='round'
  for(let j=Math.floor(240/height);j<=H/height;j++)for(let i=-8;i<W/pitch+8;i++){
    const a=point(i,j),b=point(i+1,j),d=point(i,j+1),e=point(i+1,j+1),n=i*37+j*521
    const color=palette[Math.floor(hash(n)*palette.length)]
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...e);c.lineTo(...d);c.closePath()
    c.fillStyle=color;c.fill();c.strokeStyle=shade;c.lineWidth=.85;c.stroke()
    const split=hash(n+1)>.5
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...(split?e:d))
    c.fillStyle=hash(n+2)>.5?'#c4faff14':'#00051c35';c.fill()
    // Chipped bevels pick up skylight on one side of the fracture.
    const w=hash(n+3)*(map===1?4:2.6)
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(b[0]-w,b[1]+w)
    c.fillStyle=edge+'38';c.fill()
    if(hash(n+4)>.948){
      const side=split?1:-1
      faults.moveTo(...a);faults.lineTo(...d);faults.lineTo(...point(i+side,j+2))
      if(w>1.3)faults.lineTo(...point(i+side,j+3))
    }
  }
  if(map===2){
    c.strokeStyle='#ff33001c';c.lineWidth=8;c.stroke(faults)
    c.strokeStyle='#fa45164f';c.lineWidth=3;c.stroke(faults)
  }
  c.strokeStyle=vein+(map===2?'d4':'60');c.lineWidth=map===2?1.1:.7;c.stroke(faults)
  // Batches of small mineral chips break up large uninterrupted planes.
  for(let i=0;i<720;i++){
    const x=hash(i+7)*W,y=298+hash(i+1501)*318
    c.fillStyle=i%3?shade+'85':edge+'5a'
    for(let k=0;k<4;k++){
      const size=.6+hash(i*41+k)*1.6
      c.fillRect(x+hash(i*17+k)*13,y+hash(i*11+k)*7,size,size*.74)
    }
  }
  c.fillStyle=grad(c,315,715,'#03122200','#030c1945','#020913ee');c.fillRect(0,210,W,H)
}
// The client replaces individual columns between full snapshots. Compare with
// the last drawn state, since several network updates can precede one frame.
function terrainRange(cols,previous){
  const n=cols.length
  if(!previous||previous.length!==n)return [0,n]
  function same(i){
    const a=cols[i],b=previous[i]
    return a===b||a.length===b.length&&a.every((v,k)=>v===b[k])
  }
  let lo=0,hi=n
  while(lo<n&&same(lo))lo++
  if(lo===n)return [0,0]
  while(hi>lo&&same(hi-1))hi--
  // Keep the alternating facets on their original grid and cover nearby edges.
  return [Math.max(0,(lo&~1)-10),Math.min(n,((hi+1)&~1)+10)]
}
function land(c,g,texture,lo,hi){
  const cols=g.columns,map=g.settings.map,{edge,cap,shade}=strata[map]
  // Draw past both clip edges so the contour joins survive a partial repaint.
  const from=Math.max(0,lo-16),to=Math.min(cols.length,hi+16)
  c.save()
  c.beginPath();c.rect(lo*2,0,(hi-lo)*2,H);c.clip()
  c.clearRect(lo*2,0,(hi-lo)*2,H);c.beginPath()
  for(let i=from;i<to;i++){
    const a=cols[i]
    for(let k=0;k<a.length;k+=2)c.rect(i*2,a[k],2,(a[k+1]??H)-a[k])
  }
  c.clip();c.drawImage(texture,0,0,W,H)
  let core='M'+from*2+' '+H
  for(let i=from;i<to;i+=2)core+='L'+i*2+' '+bed(i,map)
  shape(c,core+'L'+to*2+' '+H+'Z','#02091680')
  // Nested, irregular bands expose a fresh lip at any height. Use absolute
  // sample indices so partial and full rebuilds have identical grain.
  c.lineJoin='round'
  for(const [depth,width,color] of [[9,16,shade+'c0'],[5,9,cap+'73'],[2,4,cap],[.65,1.55,edge]]){
    c.beginPath()
    for(let i=from;i<to;i++){
      const drift=depth>2?depth*(.19*Math.sin(i*.27)+.25*hash(i)):0
      c.lineTo(i*2+1,cols[i][0]+depth+drift)
    }
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  c.beginPath()
  for(let i=from;i<to;i+=2){
    const y=cols[i][0]+1,x=i*2,h=hash(i+7)
    c.moveTo(x,y);c.lineTo(x+2+h*6,y+1)
    c.lineTo(x+(map===1?5:-2),y+2+h*h*(map===1?18:8))
    c.closePath()
  }
  c.fillStyle=edge+(map===1?'9c':'69');c.fill()
  c.restore()
}
export function tank(c,p,L,t,own=false,reduced=false,size=L,hit=0){
  const scale=L/40
  c.save();c.translate(p.x,p.y-4*scale);c.scale(scale,scale)
  c.lineJoin='round'
  if(!p.dead&&t>=0&&(p.shield>t||p.safe>t)){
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
  vehicle(c,p,t,own&&pref?.mark!==false,reduced,size,hit)
  if(p.dead){c.restore();return}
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
      const lean=clamp(g.wind,-5,5)+Math.sin(phase*.65+x)*3
      c.beginPath();c.moveTo(x-6,y+1)
      c.bezierCurveTo(x-9,y-h*.6,x+lean,y-h*.5,x+lean,y-h)
      c.bezierCurveTo(x+lean+2,y-h*.45,x+8,y-h*.4,x+5,y+1)
      c.fillStyle=grad(c,y-h,y,'#ff4726','#ff791c','#ffe472');c.fill()
      c.beginPath();c.moveTo(x-3,y);c.quadraticCurveTo(x-5,y-3,x+lean*.4,y-h*.56)
      c.lineTo(x+3,y);c.fillStyle='#fffbab';c.fill()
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
function burst(c,e,age,reduced,light,map){
  if(age<0||age>=(e.w===NUKE?54:34))return
  if(light&&!reduced&&age<24&&e.w!==3){
    c.save()
    c.globalCompositeOperation='screen'
    c.globalAlpha=.72*(1-age/24)**2
    glow(c,e.x,e.y,Math.min(190,72+(weapons[e.w]?.r||27)*1.25),'#ff9637')
    c.restore()
  }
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
  // Phase and direction are keyed to the event, independent of frame rate.
  const seed=e.id||0
  if(!reduced&&!foam){
    for(let i=0;i<5;i++){
      const u=hash(i+seed*3)
      orb(c,x+(u-.5)*r*1.55,y-r*(.2+hash(i+seed)*.6)-age*.68,
        r*(.24+u*.16),'#25243888','#ff934d80',1)
    }
    // Batch the bright streaks and ejected fragments by material.
    for(let pass=0;pass<2;pass++){
      c.beginPath()
      for(let i=0;i<10;i++){
        const n=seed*31+2*i+pass,a=hash(n)*Math.PI*2,m=r*(.8+hash(n+41)*1.29)
        const dx=m*Math.cos(a),dy=m*Math.sin(a),fall=age*age*.026
        const px=x+dx,py=y+dy+fall
        c.moveTo(px,py)
        if(pass){
          const w=.85+hash(n+12)*2.1
          c.lineTo(px-w,py+w);c.lineTo(px+w,py+w*1.8);c.closePath()
        }else c.lineTo(px-dx*k*.33,py-dy*k*.33-fall*.2)
      }
      if(pass){c.fillStyle=strata[map].shade;c.fill()}
      else{c.strokeStyle='#ffea9b';c.lineWidth=1.6*k;c.stroke()}
    }
  }
  if(foam){
    for(let j=0;j<9;j++){
      const a=j*2.4
      orb(c,x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.5,r*(.28+hash(j)*.25)*k,'#fff7b2')
    }
  }else{
    const heat=c.createRadialGradient(x,y,0,x,y,r*1.12)
    heat.addColorStop(0,'#ffffea');heat.addColorStop(.55,'#ffcf49')
    heat.addColorStop(.85,'#ff681e');heat.addColorStop(1,'#fb4324')
    c.beginPath()
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12+seed*.83
      const length=r*(i%2 ? .56+.16*k : .76+hash(seed+i)*.57)
      c.lineTo(x+length*Math.cos(a),y+length*Math.sin(a))
    }
    c.closePath();c.fillStyle=heat;c.fill()
  }
  orb(c,x,y,r*k*.55,'#ffffe3')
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
// Six small sprites cover all three rarities, landed and airborne.
const pods=new Map()
function pod(tier,air){
  const key=tier*2+Number(air)
  if(pods.has(key))return pods.get(key)
  const color=tiers[tier].color,top=air?70:12,half=air?32:17
  const tile=document.createElement('canvas')
  tile.width=half*8;tile.height=(top+12)*4
  const c=tile.getContext('2d')
  c.scale(4,4);c.translate(half,top);c.lineJoin='round'
  if(air){
    const cords='M-12 -7L-29 -41M-9 -7L-16 -40M-7 -7L-5 -41M7 -7L5 -41M9 -7L16 -40M12 -7L29 -41'
    shape(c,cords,null,ink,1.35);shape(c,cords,null,'#edffff',.74)
    const dome='M-30 -40C-27 -77 27 -77 30 -40Q23 -45 16 -40Q10 -44 5 -40Q0 -44 -5 -40Q-10 -44 -16 -40Q-23 -45 -30 -40Z'
    shape(c,dome,grad(c,-68,-40,ice,color,color,'#2c2851'),ink,1.4)
    for(let i=0;i<2;i++){
      c.scale(-1,1)
      shape(c,'M5 -40Q6 -58 0 -67Q13 -65 16 -40Q10 -44 5 -40Z',grad(c,-65,-40,ice,'#fff8cd','#9caac5'),ink,.52)
      shape(c,'M16 -40Q15 -56 6 -65Q19 -57 21 -42Z','#09153752')
      shape(c,'M1 -66Q21 -62 27 -46Q22 -61 11 -64Z','#fffb')
    }
    shape(c,'M-27 -51Q-11 -58 0 -55Q14 -57 27 -51',null,'#fffa',1.35)
  }
  box(c,-14,-10,28,20,2,grad(c,-10,10,color,'#344762',ink),ink)
  box(c,-15,-10,30,5,1.4,grad(c,-10,-5,ice,color,'#364159'),ink)
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    shape(c,'M8 -10H12V6H14V10H7V7H8Z',grad(c,-10,9,ice,'#415576','#131d32',color),ink,.9)
    shape(c,'M11 -3H14V5H11Z',color)
    c.restore()
  }
  box(c,-7,-4,14,12,1.6,ink,color)
  for(let i=0;i<=tier;i++)box(c,(i-tier/2)*4-1.3,-1.7,2.6,7.4,.6,color)
  const draw=ctx=>ctx.drawImage(tile,-half,-top,half*2,top+12)
  pods.set(key,draw)
  return draw
}
function supply(c,a,t,reduced){
  const tier=rarity(a.w),color=tiers[tier].color
  c.save();c.translate(a.x,a.y)
  if(a.air&&!reduced)c.rotate(Math.sin(t*.047+a.id)*.09)
  glow(c,0,0,26+tier*9+(reduced?0:3*Math.sin(t*.09)),color+'c4')
  pod(tier,!!a.air)(c)
  if(a.contested)shape(c,'M-12 -24L-7 -18 0 -26 7 -18 12 -24 9 -13H-9Z',gold,ink)
  c.restore()
}
// Trace the top of solid slices under each footprint. Skip gaps at ledges
// and shorten the shadow on the unsupported end of a tilted vehicle.
function contact(c,g,x,y,r,tilt){
  const slope=Math.tan(tilt)
  c.beginPath()
  for(let i=Math.max(0,Math.floor((x-r)/2));i<Math.min(g.columns.length,(x+r)/2);i++){
    const dx=i*2+1-x,h=floor(g.columns,g.foam,i*2,g.tick)
    const depth=1-(dx/r)**2-Math.abs(h-y-dx*slope)/12
    if(depth>0)c.rect(i*2,h,2,depth*5)
  }
  c.fillStyle='#02091caa';c.fill()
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
  let lastMap,lastTerrain,lastRound,previous
  const damageSides=new Map()
  return (g,focus,t,options,alerts=[],mark,view)=>{
    const map=g.settings.map
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
    if(map!==lastMap){rock(tex,map);lastMap=map;previous=null}
    if(lastRound!==g.round||g.rev<lastTerrain){previous=null;damageSides.clear()}
    if(!previous||lastTerrain!==g.rev){
      const [lo,hi]=terrainRange(g.columns,previous)
      if(hi>lo)land(rockLayer,g,tex.canvas,lo,hi)
      previous=g.columns.slice()
      lastRound=g.round;lastTerrain=g.rev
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
    if(g.turn?.water!=null){
      const y=g.turn.water
      c.fillStyle=grad(c,y,y+100,'#ff934d66','#cd2f3577','#631032aa')
      c.fillRect(0,y,W,H-y+view.h)
      c.fillStyle='#ffae57';c.fillRect(0,y,W,2/sx)
    }
    const {L}=g
    // Include the full extent of glows, trails and debris. HUD warnings stay live.
    const outside=(x,pad)=>x<view.x-pad||x>view.x+view.w+pad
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
      if(outside(a.x,80))continue
      if(!a.air)contact(c,g,a.x,a.y+10,18,0)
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
      if(!outside(b.x,240)){
        const danger=hot.has(b.id)
        shot(c,b,g.wind,danger,options.reduced||g.shots.length>7&&!danger,t,options.reduced)
      }
      if(b.y<view.y&&b.owner===focus?.slot)shape(c,'M'+clamp(b.x,view.x+9,view.x+view.w-9)+' '+(view.y+view.h*.12)+'l-6 7h12Z',gold,ink)
    }
    for(const e of g.events)if(e.type==='impact'||e.type==='ko'){
      if(outside(e.x,e.w===NUKE?420:280))continue
      burst(c,e,t-e.t,options.reduced,options.light!==false,map)
    }
    for(const {x} of alerts){
      const y=surface(g,x)
      shape(c,'M'+x+' '+(y+4)+'l-9 16h18Z',gold,ink,1.3);label(c,'!',x,y+18,12,ink)
    }
    const occupied=options.readout?[options.readout]:[]
    if(focus&&!focus.dead&&!options.poster&&!options.targeting){
      const a=muzzle(focus,L,charge(focus,t))
      for(let j=0;j<8;j++){
        const d=(j+.6)*.029
        const x=a.x+a.vx*d+ax(g.wind)*d*d*.5,y=a.y+a.vy*d+G*d*d*.5
        if(ground(g.columns,g.foam,x,y,t))break
        orb(c,x,y,2.3-j*.11,ice,ink,1)
        occupied.push({x,y,hw:3,hh:3})
      }
      if(mark&&t-mark.t<600){
        const {x,y}=mark
        shape(c,'M'+(x-4)+' '+(y-4)+'l8 8m-8 0 8 -8',null,gold,1.6)
      }
    }
    const labels=[]
    const zoom=clamp(view.w/(canvas.clientWidth||canvas.width)*1.03,1,2.4)
    for(const p of [...g.players.filter(p=>p!==focus),...(focus?[focus]:[])]){
      if(p.dnf||outside(p.x,130))continue
      const impact=!options.poster&&g.events.findLast(e=>e.type==='hit'&&e.i===p.slot&&e.n>0)
      const age=impact?t-impact.t:Infinity
      const duration=p.dead?12:24
      const hit=age>=0&&age<duration?(options.reduced ? .8 : Math.min(1,2*(1-age/duration))):0
      if(p.dead&&!hit)continue
      if(!outside(p.x,100)){
        if(g.turn?.slot===p.slot&&!p.dead){
          const r=L*.82
          c.save()
          c.shadowBlur=14;c.shadowColor=mint
          c.beginPath();c.ellipse(p.x,p.y+2,r,r*.18,p.tilt||0,0,Math.PI*2)
          c.fillStyle='#41ffe839';c.fill();c.strokeStyle=mint;c.lineWidth=2/sx;c.stroke()
          c.restore()
        }
        if(!p.dead&&!p.air)contact(c,g,p.x,p.y,L*.54,p.tilt||0)
        tank(c,p,L,t,p===focus,options.reduced,L*sx,hit)
      }
      if(p.dead||options.poster)continue
      const own=focus===p
      const self=own&&!options.watch
      const health=(self?'DU ':'')+'♥ '+p.hp+(p.team!=null?' T'+(p.team+1):'')
      const w=38+(self?18:0)+(p.team!=null?18:0)
      const half=w*zoom/2
      const tip=muzzle(p,L,0)
      // Move the marker away from steep shots, keeping the barrel and
      // ballistic overlay in their original world coordinates.
      const steep=own&&-tip.vy>Math.abs(tip.vx)*.66
      const offset=steep?(tip.vx<0?1:-1)*Math.max(0,half+6*zoom-Math.abs(tip.x-p.x)):0
      const x=p.x>=view.x&&p.x<=view.x+view.w
        ?clamp(p.x+offset,view.x+half+1,view.x+view.w-half-1):p.x+offset
      let y=Math.min(p.y-L*.85-15*zoom,tip.y-18*zoom)
      while(labels.some(a=>Math.abs(x-a.x)<Math.max(35*zoom,half+a.half+2*zoom)&&Math.abs(y-a.y)<19*zoom))y-=20*zoom
      labels.push({x,y,half})
      occupied.push({x,y,hw:half,hh:10*zoom})
      if(zoom>1||x!==p.x){c.save();c.translate(x,y);c.scale(zoom,zoom);c.translate(-p.x,-y)}
      box(c,p.x-w/2,y-9,w,16,4,ink,own?ice:p.color)
      label(c,health,p.x,y+3,11,p.hp<=25?'#ff957e':ice)
      if(g.wanted===p.slot)insignia(c,p.x,y-19,'crown')
      if(!own&&focus){
        if(p.streak?.[focus.slot]>=2)insignia(c,p.x+w/2+10,y,'nemesis')
        if(focus.streak?.[p.slot]>=3)insignia(c,p.x+w/2+10,y,'domination')
      }
      if(own&&globalThis.lcPersonal?.mark!==false){
        const pointer=p.x+(p.x-x)*.6/zoom
        shape(c,'M'+pointer+' '+(y+14)+'L'+(p.x-5)+' '+(y+8)+'h10Z',ice,ink)
      }
      else{c.fillStyle=p.color;c.fillRect(p.x-w/2+2,y+8,(w-4)*p.hp/100,1.9)}
      if(zoom>1||x!==p.x)c.restore()
    }
    if(!options.poster){
      for(const [id,entry] of damageSides)if(t-entry.t>=52)damageSides.delete(id)
      // Move the entire box above any conflicting label, dot or readout.
      function place(x,y,hw,hh){
        let overlap
        do{
          overlap=occupied.find(a=>Math.abs(a.x-x)<a.hw+hw+2&&Math.abs(a.y-y)<a.hh+hh+2)
          if(overlap)y=overlap.y-overlap.hh-hh-3
        }while(overlap)
        occupied.push({x,y,hw,hh})
        return y
      }
      for(const e of g.events){
        const age=t-e.t
        if(e.type==='block'&&age<39){
          const target=g.players[e.i]
          if(target.shield>t&&age<14.4&&!target.dead){
            const k=age/14.4,r=L*.9
            c.save();c.translate(target.x,target.y-L*.25);c.scale(e.side,1)
            c.globalAlpha=options.reduced?1:Math.min(1,(1-k)*1.5)
            c.beginPath();c.arc(0,0,r,-1,1)
            c.strokeStyle='#c8fdff';c.lineWidth=3.5*zoom;c.stroke()
            if(!options.reduced)for(const a of [-.65,0,.65]){
              const d=r+4+12*k
              orb(c,d*Math.cos(a),d*Math.sin(a),2.3*(1-k),'#79eaff')
            }
            c.restore()
          }
          if(!options.watch&&focus&&e.i!==focus.slot&&e.shooters.includes(focus.slot)){
            const x=e.x,y=place(x,e.y-L*1.2-15*zoom,10*zoom,11*zoom)
            c.save();c.translate(x,y);c.scale(zoom,zoom)
            shape(c,'M0 -9L8 -6Q9 5 0 10Q-9 5 -8 -6Z','#0a344e','#a6f6ff',1.8)
            shape(c,'M-4 -1L-1 2L4 -3',null,'#a6f6ff',1.7)
            c.restore()
          }
        }
        if(e.type==='rival'&&e.i===focus?.slot&&age<52&&['revenge','king','bounty','denied'].includes(e.kind)){
          const other=g.players[e.other]
          insignia(c,other.x,other.y-L*1.35,e.kind==='king'||e.kind==='bounty'?'crown':e.kind)
        }
        if(e.type==='warp'&&age<38){
          portal(c,e.fromX,e.fromY,age,options.reduced)
          portal(c,e.x,e.y,age,options.reduced)
        }
        if(e.type==='hit'&&age<52){
          const color=e.i===(options.ownSlot??focus?.slot)?'#ff8d88':e.direct?gold:mint
          const size=clamp(view.w/70,13,28)*(e.direct?1.18:1)
          const dx=L*.42+size
          const own=e.i===focus?.slot&&!focus.dead
          let side=e.x>view.x+view.w*.86?-1:1
          if(own){
            if(!damageSides.has(e.id)){
              side=focus.angle>90?1:-1
              if(e.x+side*dx<view.x+size*1.4||e.x+side*dx>view.x+view.w-size*1.4)side=-side
              damageSides.set(e.id,{t:e.t,side})
            }
            side=damageSides.get(e.id).side
          }
          const x=own&&e.x>=view.x&&e.x<=view.x+view.w?
            clamp(e.x+side*dx,view.x+size*1.4,view.x+view.w-size*1.4):e.x+side*dx
          let y=e.y-L*.69-(options.reduced?10:age*.74)
          if(zoom>1){
            for(const a of labels)if(Math.abs(a.x-x)<size*1.4+Math.max(a.half,24*zoom)&&Math.abs(a.y-y)<100*zoom)
              y=Math.min(y,a.y-15*zoom-size*.5)
          }
          y=place(x,y-size*.36,size*1.37,size*.64)+size*.36
          c.save();c.globalAlpha=clamp((52-age)/14,0,1)
          box(c,x-size*1.37,y-size,size*2.74,size*1.28,4,'#041323ed',color)
          label(c,'−'+e.n,x,y,size,color)
          c.restore()
        }
      }
    }
  }
}
