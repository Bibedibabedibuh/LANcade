import {boostColor} from './boost-effects.js'

// The upper Mode 7 window uses 84 HDMA rows from 24 through 107.
// Recreate the two signed coefficient banks from the zero-angle scales.
// build/kart95-snes.py --camera dumps the independent WRAM reference.
const horizontal=[1536,1151,921,768,658,658,575,512,460,418,384,354,329,307,287,271,256,242,230,219,209,200,192,184,177,170,164,158,158,153,148,143,139,135,131,128,124,121,118,115,112,109,107,104,102,100,98,96,94,92,90,90,88,86,85,83,82,80,79,78,76,75,74,73,71,70,69,68,67,66,65,64,64,63,62,62,61,60,59,59,58,57,56,56,55,54,54,53,52,52,51,51,50,50,49,49]
const vertical=[5291,3968,3174,2645,2267,2267,1984,1763,1587,1443,1322,1220,1133,1058,992,933,881,835,793,755,721,690,661,634,610,587,566,547,547,529,512,496,481,466,453,440,429,417,407,396,387,377,369,360,352,345,337,330,323,317,311,311,305,299,293,288,283,278,273,269,264,260,256,251,248,244,240,236,233,230,226,223,220,217,214,214,211,208,206,203,200,198,195,193,191,188,186,184,182,180,178,176,174,172,170,168]
export const coefficients=new Int16Array(256*96)
for(let i=0;i<256;i++){
  const factor=Math.min(32767,Math.trunc(Math.cos((i&127)*Math.PI/128)*32768))
  const table=i<128?horizontal:vertical
  for(let j=0;j<96;j++)coefficients[96*i+j]=factor*table[j]>>15
}

// Local speed effect, independent of the buffered Mode 7 pose and manual
// zoom. Integrate a critically damped spring in 60 Hz units so the zoom
// velocity stays continuous when a boost starts, ends or overlaps another.
export function speedCamera(){
  let offset=0,velocity=0
  function reset(){offset=velocity=0}
  function sample(p,profile,enabled,dt){
    if(!enabled||profile==='classic'){reset();return 0}
    const deluxe=profile==='deluxe'||profile==='ultra'
    const speed=Math.max(0,Math.min(1,(p.v-14)/20))
    // At boost speed the ordinary zoom contributes ~.07. Reach the
    // preview's .28 pullback in about 17 ticks and settle over 35 ticks.
    const boost=boostColor(p)||p.rocket
    const target=speed*(deluxe?.095:.085)+(boost?.21:0)
    const rate=target>offset?(boost?.28:.24):.15
    const decay=Math.exp(-rate*dt),gap=offset-target
    const slope=velocity+rate*gap
    offset=target+(gap+slope*dt)*decay
    velocity=(velocity-rate*slope*dt)*decay
    return offset
  }
  return {sample,reset}
}

const unit=Math.PI/32768
const angle=(dir,flip)=>Math.round((dir*flip+Math.PI/2)/unit)
const mapPixel=x=>Math.round(x*256/.4)/256+512

// Positions latch after the movement step, rotations before it. During
// Lakitu's transport the centre latches before the hoist moves the kart.
// Keep history in the player snapshot so spectators and prediction agree.
export function bufferCamera(p,x,y,dir,carried){
  const flip=p.mirror?-1:1,prev=p.camera
  // $94/$96 stop carrying the initial +$C0 after following a shell spin.
  if(p.shellYaw!=null)p.cameraBias=0
  const next=p.shellYaw==null?angle(dir,flip)+(p.cameraBias??192):angle(p.shellYaw,flip)
  const camera=[prev?.[4]??x,prev?.[5]??y,prev?.[3]??next,next]
  if(carried)camera.push(x,y)
  p.camera=camera
}

// Only blend the displayed pose. Never advance the simulation from it.
export function interpolateCamera(a,b,f){
  if(!a||!b||f>=1)return b
  if(f<=0)return a
  const pose=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+((b[2]-a[2])<<16>>16)*f]
  // Client-only. Interpolate the actual two fixed-point projections at
  // high refresh rates to avoid re-quantising the intermediate pose.
  pose.blend={a,b,f}
  return pose
}

export function cameraPose(p,mirror){
  const flip=mirror?-1:1
  const [x,y,dir]=p.camera??[p.x,p.y,angle(p.dir,flip)+192]
  const u=mapPixel(x),v=mapPixel(y*flip)
  const cx=Math.floor(u),cy=Math.floor(v)-(Math.floor(v)===0?0:1)
  const h=Math.round(u)-128,vScroll=Math.round(v)-102
  // $0644, $0651, $065e and $066b select the four matrices. The
  // quarter-turn boundaries are asymmetric, including at zero degrees.
  const q=(Math.round(dir)&65535)>>8
  const a=Math.min(q,255-q),b=q<64?192+q:q<192?319-q:q-64
  const tween=p.camera?.blend
  const blend=tween&&Math.abs((tween.b[2]-tween.a[2])<<16>>16)<8192?
    {a:cameraPose({camera:tween.a},mirror),b:cameraPose({camera:tween.b},mirror),f:tween.f,tmp:[]}:null
  return {x,y,flip,cx,cy,h,vScroll,blend,yaw:((dir-(p.cameraBias??192))*unit-Math.PI/2)*flip,
    a:a*96,b:b*96,c:(255-b)*96,d:(128+a)*96}
}

// Texture position at the centre of one scanline, plus the step per
// horizontal SNES pixel. The PPU discards six bits on each term.
export function scanline(p,y,out){
  if(p.blend){
    const {a,b,f,tmp}=p.blend
    scanline(a,y,out)
    scanline(b,y,tmp)
    for(let k=0;k<4;k++)out[k]+=(tmp[k]-out[k])*f
    return out
  }
  const i=y-24
  const a=coefficients[p.a+i],b=coefficients[p.b+i],c=coefficients[p.c+i],d=coefficients[p.d+i]
  const h=p.h-p.cx,v=p.vScroll-p.cy
  out[0]=p.cx+((a*h&~63)+(b*v&~63)+(b*(y+1)&~63)+128*a)/256
  out[1]=p.cy+((c*h&~63)+(d*v&~63)+(d*(y+1)&~63)+128*c)/256
  out[2]=a/256
  out[3]=c/256
  return out
}

// Invert the rendered rows instead of using a second perspective for
// opponents, coins and obstacles. Each row is [centre X,Y, step X,Y]
// in 2048-square texture coordinates. Positive cross product is below.
function distanceToLine(rows,i,x,y){
  return rows[i+2]*(y-rows[i+1])-rows[i+3]*(x-rows[i])
}
export function floorPoint(rows,x,y){
  x=1024+x*5;y=1024+y*5
  let lo=0,hi=rows.length-4
  let above=distanceToLine(rows,lo,x,y),below=distanceToLine(rows,hi,x,y)
  if(above<0||below>0)return null
  while(hi-lo>4){
    const i=((lo+hi)>>3)*4,d=distanceToLine(rows,i,x,y)
    if(d>0){lo=i;above=d}
    else{hi=i;below=d}
  }
  const f=above===below?0:above/(above-below)
  const dx=rows[lo+2]*(1-f)+rows[hi+2]*f,dy=rows[lo+3]*(1-f)+rows[hi+3]*f
  const u=x-rows[lo]*(1-f)-rows[hi]*f,v=y-rows[lo+1]*(1-f)-rows[hi+1]*f
  return [(dx*u+dy*v)/(dx*dx+dy*dy),lo/4+f]
}

