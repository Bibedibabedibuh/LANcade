import {W,H,levels,finaleDuration} from './rules.js'
import {fighter,aircraft,hazard} from './hulls.js'
import {mapTop,docks} from './sites.js'
import {drawBoss,bossFrames} from './bosses.js'
const cache=new Map()
export {rect,bevel,ellipse,panel,tint,hash}
export function bitmap(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const ctx=c.getContext('2d')
  ctx.imageSmoothingEnabled=false
  return ctx
}
// One blade pitch loops seamlessly. Keep the hub and outer housing on
// the map, and sample the moving blades only once per pixel and frame.
let rotorStrip
function ventilator(c,x,y,phase){
  if(!rotorStrip){
    const strip=bitmap(52*16,52)
    const pixels=strip.createImageData(52*16,52)
    const shades=[[22,24,32,255],[52,53,57,255],[81,83,91,255],[113,116,122,255],[150,150,149,255]]
    for(let b=-26;b<26;b++)for(let a=-26;a<26;a++){
      const d=Math.hypot(a,b)
      if(d<10.5||d>26)continue
      const turn=Math.atan2(b,a)*6/Math.PI+d*.052
      const light=(a-b)/d
      for(let j=0;j<16;j++){
        const f=turn-j/16-Math.floor(turn-j/16)
        const blade=f<.37?0:f<.48?1:f<.84?2:3
        const index=blade+Number(blade>0&&light>.36)-Number(blade>0&&(d<12||d>24))
        pixels.data.set(shades[index],4*((26+b)*pixels.width+26+a+j*52))
      }
    }
    strip.putImageData(pixels,0,0)
    rotorStrip=strip.canvas
  }
  c.drawImage(rotorStrip,phase*52,0,52,52,x-26,r(y)-26,52,52)
}
function details(c,s,top,time,offset){
  if(s===2){
    for(const [x,y] of docks){
      if(y<top-110||y>top+H+40)continue
      for(let i=0;i<17;i++){
        const a=x-106+Math.sin(i*12+time)*12,b=y-top-20+(i*19+time*11)%130
        const crest=Math.sin(time*2.7+i*19)*.5+.5
        rect(c,a,b,3+i%5,1,'#aedce746')
        if(crest>.36)rect(c,a+2,b-2,crest*5,1,'#d1f6fc87')
      }
    }
  }else if(s===3){
    for(let i=0;i<9;i++){
      const y=360+i*360-top
      if(y<-34||y>H+34)continue
      for(const x of [38,411]){
        ventilator(c,x,y,Math.floor(time*24*(x===38?1:-1)+i*5)&15)
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6
          rect(c,x+29*Math.cos(a)-1,y+29*Math.sin(a)-1,3,2,j%3?'#ae6232':'#f2a351')
        }
      }
    }
  }else if(s===9&&top<470){
    for(let i=0;i<154;i++){
      const a=i*1.3+time*(.45+hash(i,6)*.3),radius=82+hash(i,33)*34
      rect(c,232+radius*Math.cos(a),177-top+radius*Math.sin(a),2,1,'#be89ec88')
    }
  }
  if(s<4||s>7)return
  const color=['#ddf5ff9c','#bee45977','#ff984779','#f2789280'][s-4]
  for(let j=0;j<(s===4?110:48);j++){
    const speed=s===4?27:s===6?-44:-14
    const x=(hash(j,s)*W+Math.sin(time+j)*6+W)%W
    const y=(hash(j,33)*H+offset*(.34+j%3*.38)+time*speed*(.7+hash(j,18))%H+2*H)%H
    rect(c,x,y,j%4?1:2,j%3?1:2,color)
  }
}
const r=Math.round
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(r(x),r(y),r(w),r(h))}
export function glow(c,x,y,radius,color){
  const g=c.createRadialGradient(x,y,0,x,y,radius)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  rect(c,x-radius,y-radius,2*radius,2*radius,g)
}
function tint(col,n){
  const v=parseInt(col.slice(1),16)
  return 'rgb('+[16,8,0].map(k=>r(((v>>k)&255)*n)).join(',')+')'
}
function ellipse(c,x,y,w,h,color){
  for(let i=-h;i<=h;i++){
    const dx=r(w*Math.sqrt(1-i*i/(h*h)))
    rect(c,x-dx,y+i,dx*2+1,1,color)
  }
}
// Draw scanline facets on the native pixel grid.
function panel(c,pts,color){
  const ys=pts.map(p=>p[1])
  for(let y=Math.min(...ys);y<Math.max(...ys);y++){
    const xs=[]
    pts.forEach(([x1,y1],i)=>{
      const [x2,y2]=pts[(i+1)%pts.length]
      if((y1<=y)!==(y2<=y))xs.push(r(x1+(x2-x1)*(y-y1)/(y2-y1)))
    })
    xs.sort((a,b)=>a-b)
    for(let i=0;i<xs.length;i+=2)rect(c,xs[i],y,xs[i+1]-xs[i]+1,1,color)
  }
}
function bevel(c,x,y,w,h,col){
  rect(c,x-1,y-1,w+2,h+2,'#0a111d')
  rect(c,x,y,w,h,tint(col,.53))
  rect(c,x,y,w-1,h-1,col)
  rect(c,x,y,w-1,1,tint(col,1.42))
  rect(c,x,y,1,h-1,tint(col,1.21))
}
function engine(c,x,y,w,h,col){
  for(let i=-w;i<=w;i++)rect(c,x+i,y,1,h,tint(col,[.42,.84,1.37,1,.65][r((i/w+1)*2)]))
  rect(c,x-w,y+2,w*2+1,1,'#243348')
  rect(c,x-w,y+h-3,w*2+1,2,'#172334')
  rect(c,x-w+1,y+h-1,w*2-1,1,'#d0fcff')
}
const skull=[
  '    XXXXXXX    ',
  '  XXXXXXXXXXX  ',
  ' XXXXXXXXXXXXX ',
  ' XXXXXXXXXXXXX ',
  'XXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXX',
  'XX   XXXXX   XX',
  'XX    XXX    XX',
  'XX    XXX    XX',
  ' XX  XX XX  XX ',
  ' XXXXX   XXXXX ',
  '   XXXXXXXXX   ',
  '    X X X X    ',
  '    X X X X    '
]
function barricade(c,pose){
  const pulse=[0,1,2,3,4,3,2,1][pose]
  const hot=['#ef2924','#ff4031','#ff5736','#ff793f','#ffbe65'][pulse]
  rect(c,-19,-14,39,29,'#180d19')
  rect(c,-19,-10,39,21,'#641222')
  for(const y of [-7,0,7]){
    rect(c,-19,y-2,39,5,'#be1027')
    rect(c,-19,y-1,39,3,hot)
    rect(c,-19,y,39,1,'#fffada')
  }
  for(const d of [-1,1]){
    const x=d*15
    const y=d*13
    bevel(c,-18,y-2,37,5,'#553545')
    rect(c,-18,y-1,37,3,'#18111f')
    for(let j=-17;j<=14;j+=6)for(let k=0;k<3;k++)rect(c,j+2-k,y-1+k,3,1,'#ffb32a')
    rect(c,-17,d*17,35,1,hot)
    for(const end of [-1,1]){
      bevel(c,x-3,end*12-3,7,7,'#83303b')
      rect(c,x-2,end*12-1,5,3,hot)
      rect(c,x-1,end*12,3,1,'#fffee3')
    }
  }
  for(let i=0;i<3;i++){
    const r=12-i
    panel(c,[[-r,-6],[-6,-r],[6,-r],[r,-6],[r,7],[6,r+1],[-6,r+1],[-r,7]],['#1b0c1e',hot,'#290d18'][i])
  }
  skull.forEach((row,j)=>{
    for(let i=0;i<row.length;i++)if(row[i]==='X')rect(c,i-7,j-7,1,1,j<9?'#fffbdc':'#ffc99a')
  })
}
function villain(c,type,s,pose){
  if(type==='wall')return barricade(c,pose)
  if(['mine','rock','turret'].includes(type))return hazard(c,type,s,pose)
  if(type==='core'||type==='pod'||type==='guard')return drawBoss(c,s,type,{ellipse,rect,bevel,engine,panel,tint},pose)
  aircraft(c,type,s,pose)
}
// Light the assembled sprite in screen space. A panel rotating through the
// key light should catch a reflection on its upper right, even when mirrored.
function plateLighting(c){
  const n=c.canvas.width,img=c.getImageData(0,0,n,n),px=img.data
  const tone=new Int16Array(n*n)
  // Snap the coverage of rotated armour plates back onto the pixel grid.
  for(let i=0;i<tone.length;i++){
    const j=i*4
    if(px[j+3]<112){px[j+3]=0;tone[i]=-1;continue}
    px[j+3]=255
    tone[i]=(px[j]*3+px[j+1]*5+px[j+2]*2)/10
  }
  function edge(i,step){
    for(let d=1;d<=4;d++){
      const other=tone[i+d*step]
      if(other<0||other===undefined||tone[i]-other>36)return (5-d)*.25
      if(other-tone[i]>36)return 0
    }
    return 0
  }
  for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
    const i=y*n+x,j=i*4,l=tone[i]
    if(l<0){
      if(tone[i+1]>=0||tone[i-n]>=0||tone[i-n+1]>=0){
        px[j]=12;px[j+1]=12;px[j+2]=21;px[j+3]=213
      }
      continue
    }
    const nx=edge(i,1)-edge(i,-1),ny=edge(i,-n)-edge(i,n)
    const bevel=(nx+ny)*.5
    const metal=Math.max(0,1-(Math.max(px[j],px[j+1],px[j+2])-Math.min(px[j],px[j+1],px[j+2]))/105)
    const occluded=tone[i-n+1]>l+60||tone[i-2*n+2]>l+96
    const grain=(hash(x,y)-.5)*.068
    const surface=(.98+bevel*.34+(x-y)*.00165+grain)*(occluded?.74:1)
    const glint=Math.max(0,1-2.8*Math.abs(bevel-.55))**2
    const shine=occluded?0:glint*Math.min(1,l/125)*(28+metal*49)
    // Narrow cool reflection along the shadow side of machined plates.
    const reflected=occluded?0:Math.max(0,-bevel-.18)*Math.min(1,l/95)*metal
    for(let k=0;k<3;k++){
      const v=px[j+k]*surface+shine*(.92+.06*k)+reflected*(9+14*k)
      px[j+k]=Math.round(v/5)*5
    }
  }
  c.putImageData(img,0,0)
}
// Colourise the lit relief once per bank angle, keeping the panel shadows
// and highlights. A one-pixel rim separates distant pilots from the terrain.
function ghostPaint(c,color){
  const n=c.canvas.width,img=c.getImageData(0,0,n,n),px=img.data
  const rgb=color.slice(1).match(/../g).map(v=>parseInt(v,16))
  for(let i=0;i<px.length;i+=4){
    if(!px[i+3])continue
    const edge=!px[i-1]||!px[i+7]||!px[i-4*n+3]||!px[i+4*n+3]
    const light=edge?1.2:.26+(px[i]+px[i+1]+px[i+2])/525
    for(let k=0;k<3;k++)px[i+k]=rgb[k]*light
  }
  c.putImageData(img,0,0)
}
// Reflected sky or terrain light. Apply once per pose, before drawing
// the untinted navigation lamps, projectiles and warning graphics.
const bounce=[
  [-7,6,18],[22,3,-12],[-12,14,15],[9,6,2],[-8,10,24],
  [-4,16,-7],[28,-2,-17],[19,-7,4],[5,0,16],[13,-6,20]
]
function illuminate(c,stage,ghost){
  const n=c.canvas.width,img=c.getImageData(0,0,n,n),px=img.data
  for(let i=0;i<px.length;i+=4){
    if(!px[i+3])continue
    const l=(px[i]+px[i+1]+px[i+2])/765
    const strength=(ghost?.38:1)*Math.min(1,l*4,(1-l)*2.5)
    for(let k=0;k<3;k++)px[i+k]+=strength*bounce[stage][k]
  }
  c.putImageData(img,0,0)
}
// Build one pose per idle callback, starting in the hangar or countdown.
// Only retain the 96 boss images (plus shadow masks) of the current level.
const bossCache=new Map()
let preparing
export function prepareBoss(stage){
  if(preparing?.stage===stage)return
  const task=preparing={stage}
  bossCache.clear()
  if(typeof requestIdleCallback!=='function')return
  const parts=['core','pod','guard']
  let index=0
  function next(deadline){
    if(preparing!==task)return
    if(deadline.timeRemaining()>3){
      atlas(parts[index%3],stage,Math.floor(index/3))
      index++
    }
    if(index<parts.length*bossFrames)requestIdleCallback(next)
  }
  requestIdleCallback(next)
}
function atlas(type,s,pose=0,color='',stage){
  const light=type==='player'||type==='ghost'?stage:s
  const key=type+':'+s+':'+pose+color+':'+light
  const boss=type==='core'||type==='pod'||type==='guard'
  const tiles=boss?bossCache:cache
  if(!tiles.has(key)){
    const size=type==='core'?144:type==='guard'||type==='carrier'?70:type==='pod'?56:48
    const a=bitmap(size,size)
    a.translate(size/2,size/2)
    if(type==='ghost'){
      fighter(a,s,pose)
      a.resetTransform()
      ghostPaint(a,color)
    }else if(type==='player')fighter(a,s,pose,color||undefined)
    else villain(a,type,s,pose)
    if(boss){
      a.resetTransform()
      plateLighting(a)
    }
    if(bounce[light]&&!['wall','mine','rock'].includes(type)){
      a.resetTransform()
      illuminate(a,light,type==='ghost')
    }
    const b=bitmap(size,size)
    b.drawImage(a.canvas,0,0)
    b.globalCompositeOperation='source-in'
    rect(b,0,0,size,size,'#050411')
    tiles.set(key,{img:a.canvas,mask:b.canvas})
  }
  return tiles.get(key)
}
export function sprite(c,type,x,y,s=0,scale=1,pose=0,color,stage){
  const {img}=atlas(type,s,pose,color,stage),w=r(img.width*scale)
  c.drawImage(img,r(x-w/2),r(y-w/2),w,w)
}
// Reuse the silhouette already made for shadows. One scratch tile for
// all paint schemes and poses, no canvas readback during flight.
let reflection
export function blastLight(c,p,stage,color,source,strength){
  const {mask}=atlas('player',p.ship,p.bank??0,color,stage)
  const n=mask.width,h=n/2
  const tile=reflection??=bitmap(n,n)
  tile.globalCompositeOperation='copy'
  tile.drawImage(mask,0,0)
  tile.globalCompositeOperation='source-in'
  const angle=Math.atan2(source.y-p.y,source.x-p.x)
  const dx=h*Math.cos(angle),dy=h*Math.sin(angle)
  const g=tile.createLinearGradient(h-dx,h-dy,h+dx,h+dy)
  g.addColorStop(0,'#ff592000')
  g.addColorStop(.45,'#ff6d2226')
  g.addColorStop(1,'#ffcf6eec')
  rect(tile,0,0,n,n,g)
  c.save()
  c.globalAlpha*=strength
  c.globalCompositeOperation='lighter'
  c.drawImage(tile.canvas,r(p.x-h),r(p.y-h))
  c.restore()
}
// Cut the final pose into panels and let the blast throw them outwards.
// The same event ID keeps trajectories stable on all clients and replays.
export function breakup(c,f,stage,pose){
  const {img}=atlas(f.hull,stage,pose)
  const core=f.hull==='core',n=img.width,step=core?12:10
  // Hold the hull together through the ignition sequence, then throw
  // individual pieces of its final animation frame radially outwards.
  const t=core?Math.max(0,(f.t-.39)/(finaleDuration-.39)):f.t/.55
  if(core&&t===0){c.drawImage(img,r(f.x-n/2),r(f.y-n/2));return}
  const drag=1-Math.exp(-t*2.7)
  for(let y=0;y<n;y+=step)for(let x=0;x<n;x+=step){
    const dx=x+(step-n)*.5,dy=y+(step-n)*.5
    const seed=hash(x+f.id,y),twist=hash(y+f.id,x+71)-.5
    const life=.45+seed*.55
    if(t>=life)continue
    const speed=(.38+seed*.83)*drag*(core?2.45:1)
    const u=f.x+dx*(1+speed)+twist*drag*26
    const v=f.y+dy*(1+speed)+t*t*(core?145:36)-drag*9
    const width=Math.max(2,r(step*(1-.64*t*t)))
    c.save()
    c.translate(r(u),r(v));c.rotate(t*twist*(core?15:6))
    c.globalAlpha=Math.min(1,(life-t)*3)
    c.drawImage(img,x,y,step,step,-r(width/2),-r(width/2),width,width)
    c.restore()
  }
}
export function hullDamage(c,x,y,stage,pose,hp,time){
  const tile=atlas('core',stage,pose)
  // Cut scars into actual hull plates, avoiding open space between wings.
  if(!tile.scars){
    const n=tile.img.width,m=n/2,px=tile.img.getContext('2d').getImageData(0,0,n,n).data
    tile.scars=[]
    for(const [u,v] of [[-25,5],[19,-10],[10,17],[-12,-14]]){
      for(let d=0;d<14;d++){
        const a=r(u*(1-d*.05)),b=r(v*(1-d*.05)),i=(b+m)*n+a+m
        if(![0,4,-4,4*n,-4*n].every(k=>px[(i+k)*4+3]>180))continue
        tile.scars.push([a,b])
        break
      }
    }
  }
  for(const [i,[u,v]] of tile.scars.entries()){
    if(hp>.8-i*.19)break
    const a=x+u,b=y+v
    ellipse(c,a,b,6,5,'#200f15c7')
    ellipse(c,a+1,b-1,4,4,'#100e19')
    for(let j=0;j<9;j++){
      const direction=j*2.4+i,reach=4+hash(i,10+j)*4
      const dx=Math.cos(direction),dy=Math.sin(direction)
      for(let d=3;d<reach;d++)rect(c,a+dx*d,b+dy*d,1,1,d>reach-1?'#ba8973':'#160f19')
    }
    for(let j=0;j<7;j++){
      const dx=r(hash(i,j)*8-4),dy=r(hash(j,i)*6-3)
      rect(c,a+dx,b+dy,2,1,j%2?'#6a392a':'#a06339')
    }
    const pulse=Math.sin(time*17+i*3)
    glow(c,a,b,7+2*pulse,'#ff4014cf')
    rect(c,a-1,b-1,3,2,pulse>.4?'#fff092':'#f76b21')
    for(let j=0;j<4;j++){
      const k=(time*2+j*.25+i*.61)%1
      rect(c,a+Math.cos(i+j*9)*6*k,b+11*k,1,2,k<.5?'#ffce61':'#a54b27aa')
    }
  }
}
export function shadow(c,type,x,y,s,pose=0){
  const {mask}=atlas(type,s,pose),m=mask.width/2
  const h=type==='turret'||type==='wall'?5:type==='rock'?8:type==='player'?23:17
  const opacity=c.globalAlpha
  c.globalAlpha=opacity*(type==='player'?.46:.39)
  // The projected silhouette converges on the view centre. Ground-mounted
  // objects keep their short, directional cast shadow.
  const airborne=!['turret','wall','rock','mine'].includes(type)
  const dx=airborne?(W/2-x)*h*2/H:-h*.81
  const dy=airborne?(H/2-y)*h*2/H:h
  c.drawImage(mask,r(x+dx-m),r(y+dy-m))
  c.globalAlpha=opacity
}
function hash(x,y){
  let n=Math.imul(x,13193)^Math.imul(y,135977)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
const maps=new Map()
export function terrain(stage){
  if(!maps.has(stage)){
    const tile=new Image()
    tile.src='/galaxy/sector'+stage+'.webp'
    maps.set(stage,tile)
  }
  return maps.get(stage)
}
// A hot pressure front overtakes the core, then separates into cooling arcs.
// Cache native pixels so a chain of explosions shares the same 24 frames.
export function explosion(c,x,y,age,radius){
  const frame=Math.max(0,Math.min(23,Math.floor(age*24))),key='fire'+frame
  if(!cache.has(key)){
    const a=bitmap(64,64),t=(frame+.5)/24
    const ramp=[0x26171b,0x54211b,0x85280c,0xb63807,0xe45305,0xfe7907,
      0xff9f0c,0xffc41a,0xffe055,0xfff29c,0xffffda,0xffffff]
    const img=a.createImageData(64,64),px=img.data
    const front=.12+.76*Math.sqrt(t),thick=.34-.235*t
    for(let j=-31;j<=31;j++)for(let i=-31;i<=31;i++){
      const d=Math.hypot(i,j)/32,angle=Math.atan2(j,i)
      const wave=Math.sin(angle*3+t*4)+.4*Math.cos(angle*7-t*2)
      const curl=Math.cos(angle*5+5*d-3*t)+.48*Math.sin(angle*11+d*12+t*7)
      const grit=(hash(i>>1,j>>1)-.5)*.064+(hash(i,j)-.5)*.041
      const ring=1-Math.abs(d-front-.031*wave-.021*curl+grit)/thick
      const core=1-d/(.2+.46*Math.sin(Math.PI*t))+.12*curl*d+grit
      const fire=Math.max(core+1.04-3.15*t,ring+.11*wave+.16*curl+.27-1.23*t)
      if(fire<=0)continue
      const k=((j+32)*64+i+32)*4
      const color=ramp[Math.min(11,Math.floor(fire*9))]
      px[k]=color>>16;px[k+1]=(color>>8)&255;px[k+2]=color&255
      px[k+3]=255*Math.min(1,fire*6,(1-t)*5)
    }
    a.putImageData(img,0,0)
    cache.set(key,a.canvas)
  }
  const size=Math.max(16,Math.round(radius*2.34))
  c.drawImage(cache.get(key),r(x-size/2),r(y-size/2),size,size)
}
// A low-contrast communications bus and solar wings sit below the
// destructible relays. Bake the trusses, cell glints and foil only once.
function satellite(c,x,y){
  if(!cache.has('orbiter')){
    const a=bitmap(112,76)
    a.translate(56,38)
    bevel(a,-47,-3,95,6,'#535362')
    for(const d of [-1,1]){
      const u=d*34
      for(const row of [-1,1]){
        const v=row*9
        bevel(a,u-18,v-7,37,15,'#142234')
        for(let i=0;i<7;i++)for(let j=0;j<3;j++){
          const dx=u-17+i*5,dy=v-6+j*4
          const shine=Math.exp(-(((dx+dy*.72-d*33)/8)**2))
          rect(a,dx,dy,4,3,tint('#294365',.63+.59*shine+.22*hash(dx,dy)))
          rect(a,dx,dy,4,1,'#7896cd47')
          rect(a,dx+3,dy+2,1,1,'#17263d')
        }
        rect(a,u-18,v-7,37,1,'#8e8d96')
        rect(a,u-18,v+7,37,1,'#161822')
      }
      bevel(a,u-1,-18,3,37,'#6c6862')
      bevel(a,d*13-3,-6,7,13,'#6c6358')
      for(let j=-4;j<=4;j+=3)rect(a,d*13-2,j,5,1,'#191621')
    }
    engine(a,0,-28,8,56,'#51535d')
    for(let i=-8;i<=8;i++){
      const z=Math.sqrt(1-i*i/68)
      rect(a,i,-28-r(4*z),1,56+r(8*z),tint('#85818a',.26+.54*z+i*.024+.46*Math.exp(-(((i-3)/2)**2))))
    }
    for(const j of [-27,-20,-14,13,20,26]){
      rect(a,-9,j,19,3,'#181924')
      rect(a,-8,j,17,1,'#98938a')
      for(let i=-6;i<8;i+=4)rect(a,i,j+1,2,1,'#65503b')
    }
    bevel(a,-12,-11,25,22,'#61616a')
    bevel(a,-9,-9,19,18,'#252537')
    for(let j=0;j<4;j++)rect(a,-8,-7+j*4,17,2,'#484854')
    for(let i=0;i<9;i++)ellipse(a,r(i*.31),-r(i*.36),8-i,Math.max(1,7-i),tint('#99a2ae',.21+i*.113))
    rect(a,1,-6,2,4,'#151820')
    rect(a,2,-13,1,9,'#b0a399')
    rect(a,1,-14,3,2,'#b96139')
    cache.set('orbiter',a.canvas)
  }
  c.drawImage(cache.get('orbiter'),x-56,y-38)
}
export function background(c,s,offset,time){
  const img=terrain(s)
  if(img.naturalWidth){
    const top=mapTop(s,offset)
    c.drawImage(img,0,top,W,H,0,0,W,H)
    details(c,s,top,time,offset)
  }else rect(c,0,0,W,H,levels[s][3])
  if(s!==0&&s!==8&&s!==9)return
  for(let j=0;j<185;j++){
    const x=hash(j,35)*W,sy=(hash(j,73)*H+offset*(.25+j%3*.24))%H
    if(s===0&&Math.hypot(x+470,sy+30-offset*.29)<819)continue
    if(s===9&&Math.hypot(x-232,sy+img.naturalHeight-H-177-offset*.8)<81)continue
    rect(c,x,sy,1,1,j%5===0?'#b8e4ff':'#8cb0ca77')
    if(j%23===0){
      const lit=Math.sin(time*1.7+j)>.4?'#97c6ff8c':'#97c6ff41'
      rect(c,x-1,sy,3,1,lit)
      rect(c,x,sy-1,1,3,lit)
    }
  }
  if(s===0||s===8){
    for(let i=0;i<4;i++){
      const y=(offset*.61+142+i*227)%908-50
      if(s===0&&y>-40&&y<H+40){
        const a=[371,78,287,145][i]
        satellite(c,a,r(y))
        if(Math.sin(time*5+i)>.3)rect(c,a+9,y-9,3,2,'#ffc075')
      }
      const x=((time+4)*39+106*i)%670-60,b=37+47*i+Math.sin(time*.6+i)*14
      for(let j=-1;j<=1;j++){
        const u=x-Math.abs(j)*13,v=b+j*8
        rect(c,u-4,v-1,10,3,'#484e61')
        rect(c,u-3,v-4,2,9,'#575d6b')
        rect(c,u-1,v-2,2,5,'#707786')
        rect(c,u,v-1,4,1,'#9396a3')
        rect(c,u-7,v,3,1,'#bb6943')
      }
    }
  }
}
