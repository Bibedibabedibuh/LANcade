// The same world-space noise crosses tile boundaries. The height and ramp
// flags come from the map, only the exposed soil and vegetation vary.
const palettes=[
 ['25180e 422912 593919 775029 976c39 b28a53 d7ac6c','102506 1a3908 285312 3e6c19 608723 88a839'],
 ['111d32 26384c 3e5366 566e83 7993a9 98b8ca c0dce5','345268 526d88 7392ae 9bbace c2deec f1fcff'],
 ['2a100a 481f14 663023 804835 a56849 c28659 e6b676','26200e 3d3315 5b5022 7a7134 a29148 cfc267'],
 ['201524 37252c 533538 72483f 905d47 af7955 db9b60','291626 461f27 642b29 863925 ab592e dc8242'],
 ['432614 603b1d 84582b a47539 c99a56 e4bb74 f4d892','623c12 876028 aa7f39 c5984a e1b965 ffe298'],
 ['240c0c 421614 612521 804030 a55536 c5724b ea9260','310d12 51181c 751d1b 9e2920 be4227 dc6638']
].map(pair=>pair.map(s=>s.split(' ').map(color=>'#'+color)))
const mix=(a,b,t)=>a+(b-a)*t
const clamp=(v,n)=>Math.max(0,Math.min(n,Math.floor(v)))
function speck(x,y){
 let h=Math.imul(x,73856093)^Math.imul(y,19349663)
 h=Math.imul(h^h>>>16,0x45d9f3b)
 return ((h^h>>>16)>>>0)/4294967296
}
function noise(x,y,size){
 const i=Math.floor(x/size),j=Math.floor(y/size),u=x/size-i,v=y/size-j
 return mix(mix(speck(i,j),speck(i+1,j),u),mix(speck(i,j+1),speck(i+1,j+1),u),v)
}
const fade=t=>{
 const f=Math.max(0,Math.min(1,t))
 return f*f*(3-2*f)
}
function face(c,x0,y0,heights,ramp,[earth,turf],woods){
 const [a,b,d,e]=heights,lo=Math.min(...heights),hi=Math.max(...heights)
 const slope=a+b-d-e,side=a+d-b-e
 const light=slope>0?.55:slope<0?-.48:side<0?.18:-.18
 // One sample per terrain texel, at its centre, at every zoom level.
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const X=x0+x,Y=y0+y,u=(x+.5)/32,v=(y+.5)/32
  const grain=speck(X,Y),patch=noise(X,Y,9),band=noise(X,Y,22)
  const chip=noise(X,Y,4),fleck=(chip-.5)*2+(grain-.5)*.88
  if(ramp){
   // Broad worn treads, with exposed earth between broken rock lips.
   const run=Y+band*12+patch*5+grain*.95
   const lip=run%24
   const stone=noise(X,Math.floor(run/24)*30,12)
   const worn=noise(X,Y*2,15)
   const width=6+stone*10
   if(lip<width&&stone>.19&&worn>.17){
    const value=lip<width*.34?4.7:lip<width*.64?2.45:lip<width*.84?1.15:2.45
    c.fillStyle=earth[clamp(value+fleck+stone-.17,6)]
   }else if(chip>.74&&grain>.42)c.fillStyle=earth[grain>.72?4:2]
   else continue
  }else{
   const z=mix(mix(a,b,u),mix(d,e,u),v)
   const depth=(hi-z)/(hi-lo)
   const edge=depth+(band-.5)*.24+(patch-.5)*.21+fleck*.037
   // Approximately four native texels between bare stone and the ground.
   const trees=mix(mix(woods[0],woods[1],u),mix(woods[2],woods[3],u),v)
   const fringe=trees*(.12+chip*.24+grain*.08)
   const margin=Math.min(depth,1-depth,edge-fringe,1.01-edge)
   if(margin<=0)continue
   c.globalAlpha=fade(margin*8)
   const root=noise(X*2,Y,12)
   const cap=.23+fringe*.7+(root-.5)*.28+(chip-.5)*.15
   const foot=.89-(patch-.5)*.22
   if(edge<cap||edge>foot&&root>.4){
    const shade=edge<cap?4.3-3*edge/cap-trees*1.6:1.8
    c.fillStyle=turf[clamp(shade+fleck+light,5)]
   }else{
    const seam=noise(X,Y*1.7,12)
    const strata=seam>.58?1.1:seam<.32?-.85:0
    const shade=edge<cap+.065?1.45:edge>.8?1.2:3.6-(edge-.42)*2.5
    c.fillStyle=earth[clamp(shade+strata+light+fleck,6)]
   }
  }
  c.fillRect(x,y,1,1)
  if((x*23+y*19)%7===0){c.fillStyle='#ffdf9622';c.fillRect(x,y,1,.5)}
 }
 c.globalAlpha=1
}
function shallows(c,x0,y0,neighbors){
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const X=x0+x,Y=y0+y
  let d=32
  for(const [dx,dy] of neighbors){
   const u=dx===0?0:dx<0?x+.5:31.5-x
   const v=dy===0?0:dy<0?y+.5:31.5-y
   d=Math.min(d,Math.hypot(u,v))
  }
  const depth=fade(d/26),ripple=noise(X,Y*4,11),patch=noise(X,Y,18)
  if(depth===0)continue
  c.fillStyle=ripple>.79&&patch>.44?'#bcebe0':'#54c5c6'
  c.globalAlpha=depth*(.09+patch*.16+ripple*.13)
  c.fillRect(x,y,1,1)
  if((x*23+y*19)%7===0){c.fillStyle='#ffdf9622';c.fillRect(x,y,1,.5)}
 }
 c.globalAlpha=1
}
export function reliefTiles(map,land){
 const cols=map.W/32,stride=cols+1,source=map.relief,cache=new Map()
 const offsets=Array(map.W*map.H/1024)
 const fordAt=(x,y)=>{
  const k=y*stride+x
  return x>=0&&y>=0&&x<cols&&y<map.H/32&&!map.blocked(x*2+1,y*2+1)&&
   [k,k+1,k+stride,k+stride+1].every(j=>source[j]&16)
 }
 // Pack unique slopes and shallows into atlas pages, sharing flat tints.
 let page,c,n=256
 for(let i=0;i<offsets.length;i++){
  const x=i%cols,y=Math.floor(i/cols),k=y*stride+x
  const cells=[source[k],source[k+1],source[k+stride],source[k+stride+1]]
  const heights=cells.map(v=>v&7),level=heights[0]
  const blocked=map.blocked(x*2+1,y*2+1)
  const ramp=cells.filter(v=>v&8).length>=2&&!blocked
  const ford=!ramp&&fordAt(x,y)
  const unique=ramp||heights.some(h=>h!==level)
  if(!unique&&!ford&&level>=2)continue
  const key=level
  if(!unique&&!ford&&cache.has(key)){offsets[i]=cache.get(key);continue}
  if(n===256){
   page=document.createElement('canvas')
   page.width=page.height=1024
   c=page.getContext('2d')
   n=0
  }
  const left=n%16*64,top=Math.floor(n/16)*64
  offsets[i]=[page,left,top]
  n++
  c.setTransform(2,0,0,2,left,top)
  if(unique)face(c,x*32,y*32,heights,ramp,palettes[land],[k,k+1,k+stride,k+stride+1].map(j=>Number(map.canopy.has(j))))
  else{
   if(!ford)cache.set(key,offsets[i])
   if(level<2){
    c.fillStyle='#06132d30'
    c.fillRect(0,0,32,32)
   }
  }
  if(ford){
   const neighbors=[]
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(!fordAt(x+i,y+j))neighbors.push([i,j])
   shallows(c,x*32,y*32,neighbors)
  }
 }
 return offsets
}
