import {direction,actorFrame} from './motion.js'
import {effect,art} from './art.js'
// Composite War2 corpse frames on a stain at native pixel density.
const inks={d:'#340400',r:'#800000',f:'#ac0800',h:'#e03810',p:'#fa9182',m:'#be4144',s:'#71212d',w:'#fff3cb',b:'#d8ba91',o:'#90604b'}
function canvas(w,h){
 const img=document.createElement('canvas')
 img.width=w;img.height=h
 return img
}
function puddle(seed){
 const img=canvas(90,64),c=img.getContext('2d')
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const blobs=[[45,32,12]]
 for(let i=0;i<38;i++){
  const a=rand()*Math.PI*2,l=rand()**1.5
  blobs.push([45+Math.cos(a)*(9+l*28),32+Math.sin(a)*(5+l*18),1+rand()*(1-l)*5])
 }
 // Build a single silhouette before shading, so overlapping lobes merge.
 const mask=new Uint8Array(img.width*img.height)
 for(const [x,y,r] of blobs){
  for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++){
   if((i-x)**2+((j-y)*1.5)**2<r*r)mask[j*90+i]=1
  }
 }
 for(let k=0;k<mask.length;k++){
  const x=k%90,y=Math.floor(k/90)
  if(!mask[k]){
   if(!mask[k-91])continue
   c.fillStyle='#280e2399'
  }else if(!mask[k+90]||!mask[k+1])c.fillStyle=inks.d
  else if(!mask[k-90]||!mask[k-1])c.fillStyle=inks.r
  else if(!mask[k-180]&&rand()<.52)c.fillStyle=inks.h
  else c.fillStyle=rand()<.12||Math.sin(x*.65+y*1.2)>.72?inks.f:inks.r
  c.fillRect(x,y,1,1)
 }
 return img
}
const pools=new Map()
function variant(f){
 const id=Math.abs(Math.round(f.x+f.y*7))%24
 if(!pools.has(id)){
  pools.set(id,puddle(1313+id*2731))
 }
 return pools.get(id)
}
// Frame numbers in the actor atlas, not a contiguous range in every sheet.
// Some units disintegrate, others leave bones without a flesh stage.
const deaths=new Map()
function death(rows,poses,step,remains,settle){
 for(const row of rows)deaths.set(row,{poses,step,remains,settle})
}
death([0],[9,10,11],205,'human',2250)
death([3,4,29],[9,10,11],160,'human',2050)
death([1,5,12,13,21,28,31],[9,10,11],145,'ash',900)
death([2,8,15,19,24,26,27],[9,10,11],115,'ash',620)
death([6,10,11],[9,10,11],180,'orc',2050)
death([7],[1,4,7,11],85,'bones',700)
death([9],[10,11],225,'orc',2450)
death([14],[9],140,'bones',1050)
death([16,17,22],[9,10,11],140,'bones',2250)
death([23],[9,10,11],220,'bones',2750)
death([25],[9,10,11],125,'ash',1600)
death([18],[9,10,11],165,'bones',1100)
death([20,30],[10,11],180,'human',1450)
export function deathPhase(row,ms){
 const d=deaths.get(row)
 if(!d)return
 const {poses,step,remains,settle}=d
 const pose=poses[Math.min(poses.length-1,Math.floor(ms/step))]
 const bones=remains==='bones'?settle:4500
 const body=ms<settle||remains==='ash'?null:ms<bones?(remains==='human'?0:5):
  10+5*Math.min(3,Math.floor((ms-bones)/2300))
 return {pose,opacity:Math.min(1,Math.max(0,(settle+200-ms)/400)),body}
}
export function splatter(c,f,ms){
 const size=f.r*(.5+.5*Math.min(1,Math.max(0,ms/180)))
 const pool=size*[1,1.35,1.85][f.gore||0]
 if(f.type!=='bones')c.drawImage(variant(f),f.x-45*pool,f.y-32*pool,90*pool,64*pool)
 const row=f.fallen?.row,angle=f.fallen?.angle??0
 const phase=deathPhase(row,ms)
 if(!phase)return
 if(phase.body!==null){
  const {dir,flip}=direction(angle)
  effect(c,16,phase.body+dir,f.x,f.y,72*size,flip)
 }
 if(phase.opacity){
  c.save();c.globalAlpha*=phase.opacity
  // The axe fighter replaces a hound with a single death pose. Use all three orc frames.
  const pose=f.fallen.pack==='axeman'?9+Math.min(2,Math.floor(ms/160)):phase.pose
  actorFrame(c,art.actors,row,pose,angle,f.x,f.y,46*f.r,f.tint,f.fallen.appearance,f.fallen.pack)
  c.restore()
 }
}
// Draw fragments once at native resolution. Reuse the same landing positions
// for the moving pieces and the flattened ground layer after impact.
import {airborne,bounce} from './air.js'
const shapes=[
 ['..ddd...ddd..','.dpppmddmpmd.','dpmssmpmsdmmd','dmsd.dmmd.dsd','dsmpmddsd..d.','.dssmppmd....','..dddssd.....','.....dd......'],
 ['.dd.....dd.','dwwd...dwwd','dbbwwwwwbbd','.dobbbbboo.','dbbdddddord','dod.....dd.','.d.........'],
 ['..ddd...','.dhphdd.','dhffrfhd','dfrfffrd','.drrsrd.','..dddd..'],
 ['..ddd.','.dwbbd','dwodod','dbd.d.','dbd...','.od...','..d...'],
 ['.h.','hff','frd','.d.'],['ff','rd']
]
const bursts=new Map()
function burst(id,gore){
 id+=gore*24
 if(bursts.has(id))return bursts.get(id)
 const pieces=[],landed=canvas(144,96),g=landed.getContext('2d')
 let seed=5437+id*17371
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<[31,55,96][gore];i++){
  const kind=i<[6,12,24][gore]?[0,1,2,3,0,2][i%6]:i%3?5:4
  const angle=id*1.7+i*2.4+rand()*.45,dist=i<6?22+rand()*22:19+rand()*44
  const x=Math.round(Math.cos(angle)*dist),y=Math.round(Math.sin(angle)*dist*.64)
  const piece={x,y,kind,height:15+rand()*(37+gore*12),time:.54+rand()*.46,spin:(rand()>.5?1:-1)*(1+i%3)}
  pieces.push(piece)
  paint(g,piece,1)
 }
 const result={pieces,landed}
 bursts.set(id,result)
 return result
}
function paint(c,p,t){
 const {x,y,height,kind,spin}=p,rows=shapes[kind]
 const dx=Math.round(72+x*t),dy=Math.round(48+y*t)
 if(t===1){
  c.fillStyle=inks.d;c.fillRect(dx-2,dy,5,2)
  c.fillStyle=inks.r;c.fillRect(dx-1,dy-1,4,2)
  if(kind>=4)return
 }
 c.save()
 c.translate(dx,dy-Math.round((1-t)*(10+4*t*height)))
 c.rotate(Math.round(t*spin*2)*Math.PI/4)
 c.drawImage(sprites[kind],-Math.floor(rows[0].length/2),-Math.floor(rows.length/2))
 c.restore()
}
let sprites
function prepareFragments(){
 sprites??=shapes.map(rows=>{
  const img=canvas(rows[0].length,rows.length),g=img.getContext('2d')
  rows.forEach((line,y)=>[...line].forEach((p,x)=>{
   if(inks[p]){g.fillStyle=inks[p];g.fillRect(x,y,1,1)}
  }))
  return img
 })
}
export function boneRain(c,view,f,u){
 prepareFragments()
 c.save()
 c.resetTransform()
 for(let j=0;j<7;j++){
  const t=(u-j*.045)/.73
  if(t<0||t>=1)continue
  const a=f.actor+j*2.4,r=12+j*3
  const pos=airborne(view,f.x+Math.cos(a)*r,f.y+Math.sin(a)*r*.58,(1-t*t)*(94+j*7))
  const img=sprites[j%3?1:3]
  c.globalAlpha=Math.min(1,t*6,(1-t)*6)
  c.setTransform(pos.k,0,0,pos.k,pos.x,pos.y)
  c.rotate(a+t*(j%2?5:-5))
  c.drawImage(img,-Math.floor(img.width/2),-Math.floor(img.height/2))
 }
 c.restore()
}
export function debris(c,f,u,view={scale:1,left:0,top:0}){
 if(f.fallen?.hero)return
 prepareFragments()
 const {pieces,landed}=burst(Math.abs(Math.round(f.x*3+f.y))%24,f.gore||0)
 c.save()
 const scale=f.r*(1+(f.gore||0)*.24)
 if(u>=1){
  c.translate(Math.round(f.x),Math.round(f.y))
  c.scale(scale,scale);c.translate(-72,-48)
  if(f.type!=='bones')c.drawImage(landed,0,0)
  else for(const p of pieces.slice(0,6))paint(c,{...p,kind:p.kind%2?1:3},1)
 }else{
  c.resetTransform()
  for(const p of f.type==='bones'?pieces.slice(0,6):pieces){
   const kind=f.type==='bones'?p.kind%2?1:3:p.kind
   const t=Math.min(1,u/p.time),img=sprites[kind]
   if(t===1&&kind>=4)continue
   const b=bounce(view.depth?.mesh,f.x,f.y,p.x*scale,p.y*scale,p.height*scale,t)
   const pos=airborne(view,b.x,b.y,b.lift)
   c.setTransform(pos.k*scale,0,0,pos.k*scale,pos.x,pos.y)
   c.rotate(Math.round(t*p.spin*2)*Math.PI/4)
   c.drawImage(img,-Math.floor(img.width/2),-Math.floor(img.height/2))
  }
 }
 c.restore()
}
