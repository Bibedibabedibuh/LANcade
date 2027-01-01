import {tile as tex} from './art.js'

const {sin,cos,PI}=Math
const white='#fffdf4',steel='#888e9e',ink='#1b2032',rust='#c64b31'
export const seam=['#bce3ed','#ffae52','#afade8','#ffab52','#55fcff','#28ffe7','#9e83ff','#ffdb66']
// The first run retains the familiar tunnel entrance. Subsequent spans
// vary in length and openness. All decisions use absolute track metres,
// independent of speed, camera position, LOD and pool eviction.
const spans=[[37,49,61],[19,35,67],[42,54,56],[8,24,64],[29,44,72]]
function zone(j){
  return spans[(Math.floor(j/76)%spans.length+spans.length)%spans.length]
}
export const inside=z=>{
  const j=Math.floor(z/8)
  return j>=0&&j%76>=zone(j)[2]
}
export const bridgeAt=j=>j>=0&&j%76>=zone(j)[0]&&j%76<zone(j)[1]

// Radius and ribs are shared across levels of detail. Only the close-up
// fasteners are conditional. The full opening stays outside the rail.
function hoop(put,z,edge,s,near,portal){
  const n=s===2?14:10,r=edge+(portal?1.8:3.3),step=PI/n
  const shoulder=portal?2:3.3,span=2*Math.tan(step*.5)
  for(let k=0;k<n;k++){
    const a=step*(k+.5)-PI/2,x=sin(a),y=cos(a)
    const bright=s===1?'#de7f35':s===2?'#9f3944':'#c3c6b8'
    put(z,x*r,shoulder+y*r,span*r+.32,1.04,1.69,k%3===0?bright:steel,tex.metal,-a)
    put(z-.92,x*r,shoulder+y*r,span*r+.1,.64,.24,ink,0,-a)
    if((k+1)%4!==0)put(z-1.08,x*r,shoulder+y*r,span*r*.85,.19,.12,seam[s],0,-a)
    if(near&&k%2===0)put(z,x*(r+.76),shoulder+y*(r+.76),.75,.71,2.01,ink,tex.grate,-a)
  }
  for(const sign of [-1,1]){
    put(z,sign*r,shoulder*.5,1.38,shoulder+.5,1.83,ink,tex.grate)
    put(z-1,sign*r,shoulder*.5,.34,shoulder,.16,seam[s])
    if(!portal&&s===2)put(z,sign*(r+2.1),2,1.86,14,2.35,'#535875',tex.reactor,-sign*.32)
  }
}

// A stepped silhouette catches the sky. Long straight members use the
// existing instanced stream. The sign and its inset frame share one face.
function metro(put,quad,z,j,edge,near){
  const side=Math.floor(j/24)%2?-1:1,phase=j%24
  if(phase===15){
    const x=side*(edge+9)
    put(z,x,5,7,52,10,white,tex.spire,0,true)
    put(z,x,31,9,2,11,ink,tex.grate,0,true)
    put(z,x,33,6,2,8,white,tex.window,0,true)
    put(z,x-side*2,36,.26,6,.26,steel,0,0,true)
    put(z,x-side*2,39,.44,.44,.44,rust,0,0,true)
    put(z-5.22,x,18,6.45,6.4,.55,ink,0,0,true)
    put(z-5.58,x,18,5.9,5.9,.25,white,tex.station,0,true)
    // An offset cantilever leaves a wide vista on the opposite side.
    put(z,x-side*7,16.9,18,1.2,9,white,tex.metal)
    put(z,x-side*7,15.95,17.4,.75,8.4,ink,tex.grate)
    put(z-4.6,x-side*7,16.8,18,.36,.25,rust)
    if(near)for(let k=0;k<4;k++)put(z-3+k*2,x-side*6,15.44,14,.14,.29,seam[0])
  }
  if(phase>6&&phase<16&&j%2===0){
    const x=side*(edge+4.4)
    // A ribbed, curved glass canopy. Short sections follow the heading
    // change while the supporting legs remain behind the parapet.
    const rib=u=>[x+side*(1.9-u*8),8.65+2.35*Math.sin(1.38*u)]
    for(let k=0;k<5;k++){
      const lo=rib(k/5),hi=rib((k+1)/5)
      quad(z,[...lo,-8.25],[...hi,-8.25],[...hi,8.25],[...lo,8.25],
        k===4?rust:white,k===4?0:tex.glass,.93,.8)
      const dx=hi[0]-lo[0],dy=hi[1]-lo[1]
      put(z,(hi[0]+lo[0])*.5,(hi[1]+lo[1])*.5,Math.hypot(dx,dy)+.08,.32,1,
        k===4?rust:white,0,-side*Math.atan2(dy,Math.abs(dx)),true)
    }
    put(z,x,3,1.2,14,1.65,steel,tex.metal,side*.19,true)
    put(z,x-side*2.7,9.24,7.1,.63,1.2,white,tex.metal,-side*.24,true)
    put(z,x-side*5.74,10.43,.56,1.27,1.24,rust,0,0,true)
    if(near)put(z,x-side*2.65,8.57,5.33,.16,1.29,seam[0],0,-side*.24,true)
  }
}

function castingFloor(put,z,j,edge,near){
  const side=Math.floor(j/28)%2?1:-1,x=side*(edge+10)
  // Suspended crane, guide rails and a ladle outside the driving envelope.
  if(j%28===15){
    for(const s of [-1,1]){
      const foot=s*(edge+8)
      put(z,foot,1,2.8,37,3.8,'#da893c',tex.jacket)
      put(z,foot,17,5,4,5,ink,tex.grate)
      put(z-2.67,foot,17,4.6,3,.4,white,tex.station+1)
    }
    const width=2*edge+23
    for(const y of [15.8,19.5])put(z,0,y,width,.97,3.6,'#ef9b3b',tex.metal)
    for(let i=0;i<12;i++)
      put(z,(i-5.5)*width/12,17.64,.52,5,2.8,'#ba6130',0,i%2?.62:-.62)
    const carriage=side*(edge+3.4)
    put(z,carriage,14.4,5.7,2.1,3.2,ink,tex.grate)
    for(const s of [-1,1])put(z,carriage+s*1.35,11.3,.16,5.3,.22,steel)
    put(z,carriage,8.36,3.7,2.55,3.4,white,tex.furnace)
    put(z,carriage,7,4.1,.56,3.45,rust,tex.metal)
  }
  if(j%28>=8&&j%28<=19&&j%3===0&&j%28!==15){
    put(z,x,4,5,31,8,'#a98771',tex.jacket)
    put(z,x,20,5.8,1,8.5,ink,tex.grate)
    put(z,x,21,5.4,.43,8,'#ffb35e')
    if(near)put(z,x-side*2.63,3,.54,12,5,white,tex.furnace)
  }
}

// Surface-of-revolution cooling tower. The lathed panels, painted bands
// and occlusion are baked into the same opaque buffer as the static deck.
function tower(quad,z,x,sector,size,card){
  const n=12,hot=sector===1
  const levels=hot?[[-20,1],[9,1],[12,.68],[23,.68],[24,.77],[25,.77]]:
    [[-21,1.32],[2,1.13],[10,.81],[17,.77],[23,.91],[24,.96],[25,.96]]
  const vertex=(k,[h,r])=>{
    const a=k*2*PI/n
    return [x+cos(a)*r*size,h,sin(a)*r*size]
  }
  for(let k=0;k<(card?1:n);k++){
    const a=(k+.5)*2*PI/n
    const light=card?.73:.62+.28*cos(a+2.15)
    for(let l=1;l<levels.length;l++){
      const lo=levels[l-1],hi=levels[l],band=l===levels.length-2
      const color=band?hot?'#ffbc5c':'#f13f3a':l===levels.length-1?ink:hot?'#e4ad85':'#a9b5cf'
      const id=band?0:hot?tex.jacket:tex.bulkhead,gain=band?1:light,fade=l===1?.37:.89
      if(card)card(z,x,lo[0],hi[0],lo[1]*size*2,hi[1]*size*2,color,id,gain,fade)
      else quad(z,vertex(k,lo),vertex(k+1,lo),vertex(k+1,hi),vertex(k,hi),
        color,id,gain,fade)
    }
  }
}

export function landmarks(put,quad,z,j,b,near,tunnel,bridge,card){
  const edge=b.n*2,s=b.sector
  if(j<0)return
  if(b.fork){
    // Wide service masts mark the two outer edges without ever dividing
    // a still-merged deck. Keep the low alternate route fully visible.
    if(!tunnel&&j%8===3)for(const d of [-1,1]){
      const x=d*(edge*2+8)
      put(z,x,-5,2.8,29,3.4,steel,tex.metal)
      put(z,x,9.7,3.5,2.1,4.2,ink,tex.grate)
      put(z,x,10.9,3.53,.39,4.26,seam[s])
      put(z-2.27,x,9.71,3.2,1.87,.22,white,tex.station+s)
    }
    return
  }
  if(tunnel){
    if(!inside(z-8))hoop(put,z-4.1,edge,s,near,true)
    return
  }
  if(bridge){
    // Long cable fans rhythmically frame the open span.
    const u=j%76-zone(j)[0]
    if(u%8===2&&bridgeAt(j+1))for(const d of [-1,1]){
      const x=d*(edge+3.2)
      put(z,x,4,1.41,31,2,white,tex.metal,0,true)
      put(z,x,19.7,1.56,1.28,2.16,seam[s],0,0,true)
      put(z,x,.52,1.1,1.17,25,steel,tex.metal,0,true)
      for(let k=1;k<=3;k++){
        const span=3.9*k
        for(const sign of [-1,1]){
          const end=sign*span
          quad(z,[x,1,end-.21],[x,1,end+.21],[x,18,.21],[x,18,-.21],white,0,.83,.62)
        }
      }
    }
    return
  }
  if(s===0)metro(put,quad,z,j,edge,near)
  if(s===1)castingFloor(put,z,j,edge,near)
  if(s===2&&(j%32===12||j%32===15||j%32===21))hoop(put,z,edge,s,near,false)
  if(s&&j%16===14){
    const side=(j>>4)%2?-1:1
    tower(quad,z,side*(edge+17),s,s===1?6:8,card)
  }
}

