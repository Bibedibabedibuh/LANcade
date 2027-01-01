import {brush,stream,palette} from './wild-art.js'
import {terrainFor} from './terrain.js'
import {margin} from './landscape.js'

const needles=[
 '09171b 0b2525 12362b 154832 206039 37783e 569045 80a94c b6c864 d5db7a',
 '101c2f 182a3a 203a4d 275261 477481 5a8b99 80afbf a1c5d5 d4e4ef fafbff',
 '191923 222224 37352a 49512a 656533 818044 989546 b9a751 cdc071 e4d88b',
 '180f1e 291524 3a1c24 53272b 793128 9a4026 b45024 da722c f99b39 ffc760',
 '2b1923 42252a 654031 895b31 937332 b69142 cfad55 e0c369 f4d687 ffe5aa',
 '200d20 361427 511731 721e31 982632 b93638 dc5343 ee7650 f99d60 f3c37e'
].map(s=>s.split(' ').map(k=>'#'+k))
const TAU=Math.PI*2
const clamp=(s,n)=>Math.max(0,Math.min(n,Math.floor(s)))
// The whorls are small radial branch models. Project them back to front,
// shading ridges, drooping tips and the undersides of each bough separately.
function pine(c,i,land){
 const {dot,oval,line,rnd}=brush(c,48,121,i*7199+8103)
 const {wood}=palette(land),p=needles[land],snag=i>=30,bent=i>=24
 const lean=(rnd()-.5)*(bent?26:9),size=i<8?1:i<18?.83:i<24?.6:.85
 const h=Math.round(size*(99+rnd()*17)),wide=(.91+rnd()*.23)*size
 const trunk=y=>lean*(y/h)**2
 oval(-1,1,11,3,'#0e1117a6')
 for(let j=0;j<7;j++){
  const a=TAU*j/7,x=Math.cos(a)*11,y=Math.sin(a)*4
  line(0,-7,x,y,wood[0],3);line(1,-6,x,y,wood[3])
 }
 for(let y=0;y<h;y++){
  const r=Math.ceil(4*(1-y/h)*size),x=trunk(y)
  dot(x-r,-y,wood[0],r*2+1);dot(x-r+1,-y,wood[2],r)
  dot(x+1,-y,wood[y%11<3?3:4],r)
 }
 const levels=snag?6:9
 for(let j=0;j<levels;j++){
  const u=j/levels,base=h*(.25+u*.71),radius=(1-u*.79)*wide*(32+rnd()*7)
  const count=snag?3:10,start=rnd()*TAU
  const branches=Array.from({length:count},(_,n)=>{
   const a=start+n*TAU/count+(rnd()-.5)*.24
   return {dx:Math.cos(a),dy:Math.sin(a),l:radius*(.68+rnd()*.38)}
  }).sort((a,b)=>a.dy-b.dy)
  for(const {dx,dy,l} of branches){
   if(bent&&rnd()<.17)continue
   const x0=trunk(base),y0=-base,bend=snag?-7:4+rnd()*7
   const ex=x0+l*dx,ey=y0+l*dy*.38+bend
   line(x0,y0,ex,ey,wood[1],2)
   if(snag){
    line(ex,ey,ex+dx*4,ey-6,wood[2],2);line(ex,ey,ex+dx*4,ey-6,wood[4])
    line(ex-dx*5,ey+2,ex+dx*3,ey+4,wood[3])
    continue
   }
   const key=2.9+dx*1.36-dy*.54+u*1.53+rnd()*.9+(i%3-1)*.52
   for(let k=0;k<l;k+=1.35){
    const t=k/l,x=x0+dx*k,y=y0+dy*k*.38+bend*t*t
    const a=wide*(1-u*.54)*(1-t*.77)*(6+rnd()*6)
    const col=key+t*1.16+rnd()*.8
    for(const s of [-1,1]){
     const X=x+(dx*.68-s*dy)*a*.65,Y=y+(2+s*dx)*a*.43
     line(x,y+2,X,Y+2,p[clamp(col-3,7)],2)
     line(x,y,X,Y,p[clamp(col-1,8)],2)
     line(x,y-1,X,Y-1,p[clamp(col+.33*s,9)])
     if(rnd()<.48)dot(X,Y-1,p[clamp(col+1.6,9)],2)
     if(land===1&&col>4.1&&rnd()<.8)line(x,y-2,X,Y-2,p[col>6?9:7],2)
    }
   }
  }
 }
 if(!snag)for(let y=0;y<18*size;y++){
  const x=trunk(h-y),r=Math.ceil(y*.32*rnd())
  dot(x-r,y-h,p[2],r+2,2);dot(x,y-h,p[i%2?7:6],r+1)
 }
}
// Layered, chipped faces with a broken crown, veins, cracks and a dark foot.
function outcrop(c,i,land){
 const {rnd,dot,oval,line}=brush(c,48,112,i*2331+1)
 const {rock,grass}=palette(land)
 for(let j=0;j<4;j++){
  const r=j===0?21+rnd()*9:4+rnd()*8,h=r*(.69+rnd()*.6)
  const x=j?(rnd()<.5?-1:1)*r*1.95:0,y=j?rnd()*9:0
  oval(x-2,y,Math.round(r)+2,Math.round(r*.33),'#1513237c')
  const cut=rnd()*.5+.28
  for(let a=-Math.ceil(h);a<6;a++){
   const t=(a+h)/(h+5),s=t<.18?.64+t*2:t>.84?1-(t-.84)*2:1
   const left=Math.round(-r*s+r*.26*(1-t)+rnd()*2)
   const right=Math.round(r*s-rnd()*1.7)
   for(let b=left;b<=right;b++){
    const u=(b-left)/(right-left+1)
    const face=t<.28-u*.14?5.7:u<cut-t*.11?1.8:u<.87-t*.23?3.7:4.7
    const seam=(a+100+Math.floor(b*.15)+Math.floor(Math.sin(b*.5)))%11
    const k=face+(seam===0?-.95:seam===1?.49:0)+rnd()*.85-t*.9-(t>.88?1:0)
    dot(x+b,y+a,land===1&&t<.22?grass[7]:rock[clamp(k,7)])
   }
  }
  line(x-r*.32,y-h*.8,x+1,y-h*.47,rock[1])
  line(x+1,y-h*.47,x-r*.11,y-h*.28,rock[2])
  for(let k=0;k<r;k++){
   const a=x+r*(rnd()*2-1)
   dot(a,y+rnd()*7-1,grass[2+Math.floor(rnd()*3)],2,2)
  }
 }
}
export function forestAtlas(land){
 const cv=document.createElement('canvas');cv.width=8*96;cv.height=6*136
 const c=cv.getContext('2d')
 for(let i=0;i<48;i++){
  c.save();c.translate(i%8*96,(i>>3)*136)
  c.beginPath();c.rect(0,0,96,136);c.clip()
  if(i<35)pine(c,i,land)
  else outcrop(c,i,land)
  c.restore()
 }
 return cv
}
function shade(){
 const cv=document.createElement('canvas');cv.width=80;cv.height=56
 const c=cv.getContext('2d');c.scale(1,.7)
 const g=c.createRadialGradient(40,40,0,40,40,40)
 g.addColorStop(0,'#090d18b3');g.addColorStop(.58,'#12111a7c');g.addColorStop(1,'#11101c00')
 c.fillStyle=g;c.fillRect(0,0,80,80)
 return cv
}
export function woodland(map,land,sheet){
 const {codes,stride}=terrainFor(map),rnd=stream(137+map.roads[0].length)
 const atlas=sheet??forestAtlas(land),ao=shade(),rows=Array.from({length:map.H/128+1},()=>[])
 const plant=(x,y,n,s)=>{
  if(y<0||y>=map.H)return
  rows[y>>7].push({x:x-margin,y,n,s,phase:rnd()*TAU})
 }
 for(let k=0;k<codes.length;k++){
  const x=k%stride*32,y=Math.floor(k/stride)*32
  if(codes[k]===7){
   const edge=[1,-1,stride,-stride].some(d=>codes[k+d]!==7)
   const h=rnd(),small=edge&&h<.31
   const n=h>.96||land===2&&h>.73?30+Math.floor(rnd()*5):
    h>.82?24+Math.floor(rnd()*6):small?18+Math.floor(rnd()*6):Math.floor(rnd()*18)
   plant(x+rnd()*12-6,y+9+rnd()*11,n,.54+rnd()*.14)
   if(edge&&rnd()<.42)plant(x-13,y+20,18+Math.floor(rnd()*6),.42+rnd()*.15)
  }else if(codes[k]===8)plant(x-3+rnd()*8,y+7,35+Math.floor(rnd()*13),.61+rnd()*.29)
  else if(codes[k]>4&&(map.relief[k]&7)>(map.relief[k+stride]&7)&&rnd()<.46)
   plant(x+rnd()*23-11,y+17,35+Math.floor(rnd()*13),.26+rnd()*.32)
 }
 for(const row of rows)row.sort((a,b)=>a.y-b.y)
 function each(left,top,w,h,fn){
  for(let i=Math.max(0,top-50)>>7;i<=Math.min(rows.length-1,(top+h+94)>>7);i++)
   for(const p of rows[i])if(p.x>left-48&&p.x<left+w+48)fn(p)
 }
 return {
  shadows(c,left,top,w,h){
   c.save();c.imageSmoothingEnabled=true
   each(left-margin,top,w,h,({x,y,s})=>c.drawImage(ao,x+margin-72*s,y-64*s,124*s,86*s))
   c.restore()
  },
  draw(c,v,time,weather){
   const breeze=time&&!v.reduced.matches&&v.graphics.level>0
   const angle=v.depth?.sin||0,t=time*.001
   c.save();c.imageSmoothingEnabled=false
   each(v.left,v.top,v.w,v.h,({n,x,y,s,phase})=>{
    const rock=n>=35,base=rock?112:121
    const gust=breeze&&!rock?(Math.sin(t*1.8-x*.009+y*.005)+.45*Math.sin(phase+t*3.1))*(.92+weather.wind):0
    const u=Math.round(x),b=Math.round(y),scale=s*(1+angle*(rock?.15:.34))
    const dx=Math.round(48*s),dy=Math.round(base*scale)
    const X=n%8*96,Y=(n>>3)*136
    const w=2*dx,h=Math.round(136*scale)
    if(!gust)c.drawImage(atlas,X,Y,96,136,u-dx,b-dy,w,h)
    else{
     c.save();c.translate(u,b);c.transform(1,0,Math.round(gust*v.scale)/(v.scale*dy),1,0,0)
     c.drawImage(atlas,X,Y,96,136,-dx,-dy,w,h);c.restore()
    }
    if(land===1&&weather.snow>.01){
     c.globalAlpha=weather.snow*.81;c.fillStyle='#fcfeff'
     const peak=rock?17:n<8?52:n<18?43:n<24?32:42
     for(let i=0;i<5;i++){
      const d=(i*17+n*3)%11-5
      c.fillRect(u+d,b-Math.round(scale*(peak-i*1.6)),4,1)
     }
     c.globalAlpha=1
    }
   })
   c.restore()
  }}
}

