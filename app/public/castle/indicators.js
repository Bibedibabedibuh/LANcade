// Fire seals and light sprites are cached. Range boundaries use screen pixels.
import {fireRadius,fireDelay,aura,distance} from './rules.js'
const tau=2*Math.PI
const tiles=new Map()
function tile(key,size,paint,height=size){
 if(!tiles.has(key)){
  const image=document.createElement('canvas')
  image.width=size;image.height=height
  const g=image.getContext('2d')
  g.translate(size>>1,height>>1)
  paint(g)
  if(tiles.size>=48)tiles.delete(tiles.keys().next().value)
  tiles.set(key,image)
 }
 return tiles.get(key)
}
const inks={
 gold:['#291807','#b87b2e','#ffe291','#fff7cc'],
 ice:['#0b223e','#226da4','#72e9ff','#ebffff'],
 amber:['#411a0b','#de671c','#ffc050','#fff3ad'],
 rage:['#4b0805','#bc2719','#ff5331','#ffdc99'],
 mana:['#102042','#1e60af','#56baff','#e9faff'],
 jade:['#102b21','#138068','#6af6b0','#ddffe7'],
 fire:['#320e0a','#a52512','#ff6321','#ffdc6b']
}
function gem(g,x,y,[edge,shade,base,light],r){
 for(let i=-r;i<=r;i++){
  const n=r-Math.abs(i)
  g.fillStyle=edge;g.fillRect(x-n,y+i,n*2+1,1)
  if(n){g.fillStyle=i>0?shade:base;g.fillRect(x-n+1,y+i,n*2-1,1)}
 }
 g.fillStyle=light;g.fillRect(x,y-1,1,2)
}
// Draw at the projected pixel size so the facets stay sharp even on a tilted map.
const bronze=['#1b1110','#84532b','#edbe68','#fff1bb']
const emptySocket=['#0e0b0c','#292526','#514942','#83796b']
export function gemBar(c,x,y,level,tint,slots=5){
 if(level<1)return
 const {a,d,e,f}=c.getTransform()
 const r=Math.max(3,Math.min(10,Math.floor(5*a))),half=(slots+1)*r
 const bar=tile(['ranks',slots,r,level,tint].join('/'),half*2+1,g=>{
  const end=slots*r,cap=Math.ceil(r/2)
  g.fillStyle=bronze[0];g.fillRect(-end-1,-r+1,2*end+3,2*r-1)
  g.fillStyle=bronze[2];g.fillRect(-end,-r+2,2*end+1,1)
  g.fillStyle=bronze[1];g.fillRect(-end,r-2,2*end+1,1)
  for(const side of [-1,1])gem(g,side*(half-cap),0,bronze,cap)
  for(let i=0;i<slots;i++){
   const u=(2*i+1-slots)*r
   gem(g,u,0,i<level?bronze:emptySocket,r)
   if(i>=level)continue
   const cut=r>=5?r-2:r-1
   gem(g,u,0,['#160f13',tint,tint,tint],cut)
   for(let j=1-cut;j<cut;j++){
    const w=cut-Math.abs(j)
    g.fillStyle=j<0?'#ffffff66':'#10091c38';g.fillRect(u-w+1,j,w,1)
    g.fillStyle=j<0?'#120c2422':'#10091c80';g.fillRect(u+1,j,w-1,1)
   }
   const glint=Math.max(1,Math.floor(cut/2))
   g.fillStyle='#fffae3';g.fillRect(u-glint,-glint,glint,glint)
  }
 },2*r+1)
 c.save();c.resetTransform()
 c.drawImage(bar,Math.round(x*a+e)-half,Math.round(y*d+f))
 c.restore()
}
function border(g,r,ink){
 const R=r/2,steps=Math.ceil(R*tau*2)
 for(const layer of [0,1,2]){
  g.fillStyle=ink[layer]
  for(let i=0;i<steps;i++){
   const u=i/steps,a=tau*u
   const d=R-layer
   const x=Math.round(Math.cos(a)*d),y=Math.round(Math.sin(a)*d)
   if(layer===0)g.fillRect(x-1,y-1,3,3)
   else g.fillRect(x,y,1,1)
  }
 }
 for(let i=0;i<8;i++){
  const a=i*tau/8
  gem(g,Math.round(Math.cos(a)*R),Math.round(Math.sin(a)*R),ink,i%2?2:3)
 }
}
export function rangeMark(c,x,y,r,key){
 if(r<=0)return
 const [dark,shade,color,light]=inks[key]
 // Preserve the exact game radius even at fractional zoom. Only stroke widths
 // and accents are specified in device pixels.
 const {a,d,e,f}=c.getTransform(),radius=r*a
 c.save()
 c.resetTransform()
 c.translate(x*a+e,y*d+f)
 const rim=c.createRadialGradient(0,0,radius*.68,0,0,radius)
 rim.addColorStop(0,color+'00')
 rim.addColorStop(1,color+'24')
 c.beginPath();c.arc(0,0,radius,0,tau)
 c.fillStyle=rim;c.fill()
 c.lineWidth=3.5;c.strokeStyle=dark+'b0';c.stroke()
 c.lineWidth=1.6;c.strokeStyle=color+'e8';c.stroke()
 for(let i=0;i<4;i++){
  c.rotate(Math.PI/2)
  c.beginPath();c.arc(0,0,radius,-.09,.09)
  c.lineWidth=2;c.strokeStyle=light;c.stroke()
  c.beginPath();c.moveTo(radius-4,0);c.lineTo(radius,-5);c.lineTo(radius+4,0);c.lineTo(radius,5);c.closePath()
  c.lineWidth=1.4;c.strokeStyle=dark;c.fillStyle=shade;c.fill();c.stroke()
  c.beginPath();c.arc(radius,0,1.9,0,tau);c.fillStyle=light;c.fill()
 }
 c.restore()
}

const flame=[
 '.....k.....','....krk....','....krkk...','..k.koork..','..kkroork..',
 '.krrooyork.','.krooyyorkk','krooywyyork','kroyywwyork',
 'kroywwwyyok','.koywwwyok.','..koyyyok..','...kkkkk...'
]
function fireSeal(g){
 const R=fireRadius/2
 for(let y=-Math.floor(R);y<=R;y++)for(let x=-Math.floor(R);x<=R;x++){
  const d=Math.hypot(x,y)
  if(d>R)continue
  g.fillStyle=d>R-7?'#6a1009a8':d>R-12?'#ed4a124c':(x+y)&1?'#ac170d42':'#dc340f30'
  g.fillRect(x,y,1,1)
 }
 border(g,fireRadius,inks.fire)
 // Inward-facing barbs at the four compass points.
 for(let j=0;j<4;j++){
  for(let i=0;i<8;i++){
   const y=-Math.floor(R)+5+i
   const w=4-Math.floor(i/2)
   g.fillStyle='#481209';g.fillRect(-w,y,2*w+1,1)
   g.fillStyle=i<3?'#ed4613':'#ff9222';g.fillRect(1-w,y,2*w-1,1)
   if(i<6){g.fillStyle='#ffe27e';g.fillRect(0,y,1,1)}
  }
  g.rotate(Math.PI/2)
 }
 const colors={k:'#41120c',r:'#bd2110',o:'#ff7017',y:'#ffcc32',w:'#fff5af'}
 flame.forEach((row,j)=>[...row].forEach((p,i)=>{
  if(colors[p]){g.fillStyle=colors[p];g.fillRect(i-5,j-16,1,1)}
 }))
}
export function fireMark(c,x,y,time,now,reduced){
 const size=2*Math.ceil(fireRadius/2)+11
 c.save()
 c.translate(Math.round(x),Math.round(y))
 c.drawImage(tile('fire',size,fireSeal),-size,-size,size*2,size*2)
 // Each lit segment is one elapsed tenth of a second. The damage edge stays fixed.
 const count=Math.round(fireDelay*10),lit=Math.round((fireDelay-time)*10),d=fireRadius/2-3.5
 for(let i=0;i<count;i++){
  const angle=(i+.5)*tau/count-Math.PI/2
  c.fillStyle=i<lit?'#fff39d':'#7a2814'
  for(let j=-5;j<=5;j++){
   const a=angle+j*.024
   c.fillRect(Math.round(Math.cos(a)*d)*2-1,Math.round(Math.sin(a)*d)*2-1,3,3)
  }
  if(!reduced){
   const f=(Math.floor(now/75)+i*7)%13
   const r=fireRadius-10-(i%3)*7
   c.fillStyle=f<4?'#fff29a':f<9?'#ff9b26':'#f54417'
   c.fillRect(Math.round(Math.cos(angle)*r),Math.round(Math.sin(angle)*r)-f*2,2,f<7?4:2)
  }
 }
 c.restore()
}

export function fallenGlow(c,x,y,alpha){
 const light=tile('fallen',96,g=>{
  const red=g.createRadialGradient(0,0,0,0,0,48)
  red.addColorStop(0,'#ff4538a0')
  red.addColorStop(.24,'#ff1020e0')
  red.addColorStop(.55,'#ee001372')
  red.addColorStop(1,'#ba000000')
  g.fillStyle=red
  g.fillRect(-48,-48,96,96)
 })
 c.save()
 c.globalAlpha*=alpha
 c.drawImage(light,x-48,y-48)
 c.restore()
}
export function halo(c,x,y,r,color,alpha=.72){
 const light=tile('light'+color,64,g=>{
  const glow=g.createRadialGradient(0,0,0,0,0,32)
  glow.addColorStop(0,'#fff9e0')
  glow.addColorStop(.24,color+'d0')
  glow.addColorStop(.57,color+'53')
  glow.addColorStop(1,color+'00')
  g.fillStyle=glow;g.fillRect(-32,-32,64,64)
 })
 c.save()
 c.globalCompositeOperation='lighter'
 c.globalAlpha*=alpha
 c.drawImage(light,x-r,y-r,2*r,2*r)
 c.restore()
}
function glow(g){
 const light=g.createRadialGradient(0,0,0,0,0,48)
 light.addColorStop(0,'#fff6b8')
 light.addColorStop(.24,'#ffb235d0')
 light.addColorStop(.53,'#ff621867')
 light.addColorStop(1,'#ff390000')
 g.fillStyle=light;g.fillRect(-48,-48,96,96)
}
export function burst(c,x,y,r,u,color){
 const count=Math.max(12,Math.min(96,Math.round(r*.55)))
 c.fillStyle=color
 for(let i=0;i<count;i++){
  const a=tau*i/count,d=r*u*(1-.04*(i%3))
  c.fillRect(Math.round(x+d*Math.cos(a))-2,Math.round(y+d*Math.sin(a))-2,4,4)
 }
}
export function explosionLight(c,x,y,diameter,u,reduced){
 if(reduced||u>=1)return
 const r=diameter*(.85+.22*Math.min(1,u*5))
 c.save()
 c.globalCompositeOperation='lighter'
 c.globalAlpha=.46*(1-u)**2
 c.drawImage(tile('light',96,glow),x-r,y-r,2*r,2*r)
 c.restore()
}

const healingLight='#39ff71',manaLight='#389aff'

// Use the same team, range, construction and mana-lock rules as regeneration.
export function regenerationSources(team,hero,shrine){
 if(hero.dead||!team.hp)return null
 const life=!!(shrine&&distance(hero,shrine)<=shrine.radius||aura(team,hero,9))
 const mana=!team.night&&aura(team,hero,12)>0
 return life||mana?{life,mana}:null
}

// Keep the centre clear for the hero and the space above for the health bar.
export function regenerationLight(c,x,y,size,source,slot,now,reduced){
 const split=source.life&&source.mana
 const time=reduced?0:now/1550+slot*.37
 c.save()
 c.translate(Math.round(x),Math.round(y))
 for(const life of [true,false]){
  if(!(life?source.life:source.mana))continue
  const color=life?healingLight:manaLight,side=life?-1:1
  const phase=time+(life?0:.47)
  halo(c,split?side*size*.38:0,-size*.22,size*(split?1.05:1.28),color,.64+.1*Math.sin(phase*tau))
  const count=split?5:8
  for(let i=0;i<count;i++){
   const u=(phase+i/count)%1
   const dir=split?side:i%2?1:-1
   const px=Math.round(dir*size*(.52+.19*Math.sin(i*2.4+u*4)))
   const py=Math.round(size*(.23-u*1.14))
   c.globalAlpha=Math.sin(u*Math.PI)
   halo(c,px,py,7,color,.92)
   c.fillStyle=life?'#b9ffcf':'#bdeaff'
   if(i%3===0){
    c.fillRect(px-2,py,5,1)
    c.fillRect(px,py-2,1,5)
   }else c.fillRect(px-1,py-1,2,3)
  }
  c.globalAlpha=1
 }
 c.restore()
}

// A soft pool of light beneath the active building, independent of player tint.
export function supportAura(c,b,now,reduced){
 if(b.time||b.k!==9&&b.k!==12)return
 const heal=b.k===9,time=reduced?0:now*.001+b.id
 const color=heal?healingLight:manaLight
 c.save()
 c.translate(b.x,b.y-3)
 c.scale(1,.54)
 const r=41+b.level
 halo(c,0,0,r*1.72,color,.76+.12*Math.sin(time*2.7))
 c.globalCompositeOperation='lighter'
 c.lineWidth=1.5
 for(let j=0;j<3;j++){
  const a=time*.63+j*tau/3
  c.beginPath();c.arc(0,0,r,a,a+1.23)
  c.strokeStyle=color+'a0';c.stroke()
 }
 c.scale(1,1/.54)
 for(let i=0;i<12;i++){
  const a=i*2.4+time*.34,u=(i*.382+time*.63)%1
  const x=Math.round(Math.cos(a)*r),y=Math.round(Math.sin(a)*r*.54-24*u)
  c.globalAlpha=Math.sin(u*Math.PI)
  halo(c,x,y,8,color)
  c.fillStyle=heal?'#b0ffd1':'#a2e8ff'
  c.fillRect(x-1,y-2,2,heal?5:4)
  if(heal)c.fillRect(x-2,y,5,1)
 }
 c.restore()
}
