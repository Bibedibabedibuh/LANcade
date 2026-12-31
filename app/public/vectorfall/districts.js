import {tile as tex} from './art.js'
import {inside,bridgeAt,seam} from './scenery.js'
import {mix} from './rules.js'

export const areas=[
  ['Häuserschlucht','Magnetbahnhof','Hochbrücke','Glasgalerie','Dachterrassen','Verkehrsknoten','Werbeviertel','Offene Skyline'],
  ['Hochofenhalle','Gießereistraße','Raffineriebrücke','Versorgungstunnel','Kühlwasserkanal','Verladestation','Maschinenhalle','Schlackeschlucht'],
  ['Reaktorkammer','Energiekorridor','Gebrochene Hochtrasse','Beschädigte Schleuse','Reaktorschacht','Evakuierungszone','Magnetfeld','Trümmerfeld']
]
const streets=[0,1,4,5,6,7]
export function areaAt(j){
  if(inside(j*8+4))return 3
  if(bridgeAt(j))return 2
  return streets[(Math.floor(j/16)%6+6)%6]
}
const {sin,cos,PI}=Math,tau=2*PI
const white='#e6e9e6',silver='#a7b3bd',dark='#202938',black='#0c1522',steel='#5b697e'
const amber='#efa447',hot='#ff7726',cold='#81cbeb',ion='#b19bff'
const paint=['#d6e5ec','#ba6442','#655588']
const body=[tex.office,tex.factory,tex.reactor]

// One 32 m bay, built only when a section enters the pool. Repeating
// shorter façade panels keeps a constant texel density on high walls.
// Cache local forms only. The caller still applies the current track frame,
// exposure, receiver coordinates and fixture culling to each occurrence.
const forms=new Map()
export function architecture(put,quad,z,j,edge,sec,id,detail,lightweight=false){
  if(j<0||j%4!==1)return
  // Fractional transition widths have few reuses. Never fill the cache with them.
  if(!Number.isInteger(edge))return model(put,quad,z,j,edge,sec,id,detail,lightweight)
  const variant=sec===0&&id===6?mix(703,j)%4:0
  const key=((((((sec*8+id)*16+edge)*2+((j>>2)&1))*4+variant)*3+detail+1)*2)+Number(lightweight)
  let form=forms.get(key)
  if(!form){
    const boxes=[],faces=[]
    model((...p)=>boxes.push(p),(...p)=>faces.push(p),0,j,edge,sec,id,detail,lightweight)
    if(forms.size>=128)forms.delete(forms.keys().next().value)
    forms.set(key,form={boxes,faces})
  }
  for(const a of form.boxes)put(z+a[0],a[1],a[2],a[3],a[4],a[5],a[6],a[7],a[8],a[9])
  for(const a of form.faces)quad(z,a[1],a[2],a[3],a[4],a[5],a[6],a[7],a[8])
}
function model(put,quad,z,j,edge,sec,id,detail,lightweight){
  if(j<0||j%4!==1)return
  const side=(j>>2)&1?-1:1,near=detail>0,far=detail<0,rich=near&&!lightweight
  const base=edge+5.4,accent=seam[sec],shell=paint[sec],seed=mix(703,j)
  const pair=[-1,1]
  function block(x,y,w,h,d,c,mat=0,dz=0,a=0){
    put(z+dz,x,y,w,h,d,c,mat,a,true)
  }
  function face(p,q,r,s,col,mat=0,gain=1,fade=.86){
    quad(z,p,q,r,s,col,mat,gain,fade)
  }
  function wall(x,y,h,depth,c,mat,gain=.94){
    const d=depth*.5
    face([x,y,-d],[x,y,d],[x,y+h,d],[x,y+h,-d],c,mat,gain,.71)
  }
  // Loft in horizontal slices. Radial lighting and contact darkening are
  // baked per facet. The rear skyline keeps a low-poly silhouette.
  function vessel(x,profile,mat,segments=rich?14:near?10:7){
    const point=(k,[h,r])=>[x+r*cos(tau*k/segments),h,r*sin(tau*k/segments)]
    for(let k=0;k<segments;k++){
      const light=.78+.21*cos(tau*(k+.5)/segments+1.23)
      for(let i=1;i<profile.length;i++){
        const a=profile[i-1],b=profile[i]
        face(point(k,a),point(k+1,a),point(k+1,b),point(k,b),b[2]||white,b[3]??mat,light,b[4]??.69)
      }
    }
  }
  // Plane of the opening is perpendicular to the circuit. Each segment
  // carries a chamfer, recessed lining and a narrow luminous conductor.
  function arch(x,y,r,wide,c,half=false,broken=false,offset=0){
    const n=half?12:18,step=(half?PI:tau)/n
    const p=(a,rad,v)=>[x+cos(a)*rad,y+sin(a)*rad,v+offset]
    for(let i=0;i<n;i++){
      if(broken&&(i===2||i===3||i===n-3))continue
      const a=i*step,b=a+step*.975
      const band=(l,u,h,k,tint,mat=0)=>face(p(a,l,u),p(b,l,u),p(b,h,k),p(a,h,k),tint,mat,.98,.79)
      band(r,-1.23,r+wide,-1.23,i%4?c:steel,tex.metal)
      band(r,-1.23,r,1.34,dark,tex.vents)
      if(!far){
        band(r+wide,-1.23,r+wide,1.34,steel,tex.jacket)
        band(r,-1.23,r+.22,-1.47,silver)
        band(r+.29,-1.49,r+.46,-1.49,accent)
        if(rich)band(r+wide-.21,-1.46,r+wide,-1.23,dark)
      }
    }
  }
  function conduit(x,y,r,c,dy=0){
    const n=rich?8:5
    const p=(i,d)=>[x+r*cos(tau*i/n),y+r*sin(tau*i/n)+dy*d/16,d]
    for(let k=0;k<n;k++)face(p(k,-16),p(k+1,-16),p(k+1,16),p(k,16),c,0,.69+.28*sin((k+.5)*tau/n))
    if(!far)for(const d of [-11,9]){
      block(x,y+dy*d/16,2.28*r,2.28*r,.61,dark,tex.vents,d)
      block(x,y+dy*d/16,2.32*r,2.32*r,.16,silver,0,d-.25)
    }
  }
  function cable(x,y,endX,endY,sag,d,tint=dark){
    const n=rich?8:4
    const pt=(i,h)=>{const u=i/n;return [x+(endX-x)*u,y+(endY-y)*u-4*sag*u*(1-u)+h,d]}
    for(let i=0;i<n;i++)face(pt(i,0),pt(i+1,0),pt(i+1,.12),pt(i,.12),tint)
  }
  function gallery(x,h,w,length,c){
    block(x,h,w,.97,length,c,tex.metal)
    block(x,h-.63,w+.24,.38,length,dark,tex.grate)
    block(x,h-.21,w+.32,.106,length,accent)
    if(!near)return
    const sx=x-Math.sign(x)*w*.45
    block(sx,h+1.42,.09,.11,length,silver)
    for(let k=-1;k<=1;k++)block(sx,h+.91,.11,1.1,.12,steel,0,k*length*.46)
  }
  function truss(h,span,c){
    for(const dy of [-1,1])block(0,h+dy,span*2,.41,1.95,c,tex.metal)
    for(let i=-4;i<4;i++)block(span*(i+.5)/4,h,.31,Math.hypot(2,span/4),1.12,c,0,0,(i%2?1:-1)*Math.atan(span/8))
    block(0,h-1.28,span*1.72,.12,.43,accent)
  }
  if(id===3){
    // Interior services fit the existing shell, leaving the full road open.
    for(const s of pair){
      const x=s*(edge+.98)
      if(sec===0){
        block(x,4.14,.42,4.35,1.34,steel,tex.bulkhead)
        block(x-s*.22,4.07,.1,2.84,.84,cold,tex.glass)
        if(near)for(const d of [-10,-5,5,10])block(x,4.05,.14,3.8,.14,silver,0,d,s*.35)
      }else if(sec===1){
        conduit(x,4.76,.31,amber)
        conduit(x,3.98,.22,silver)
        block(x,3.06,.53,1.04,2.46,dark,tex.conduit)
      }else{
        block(x,4.06,.65,3.81,1.81,dark,tex.vents,0,-s*.13)
        block(x-s*.31,4.44,.14,1.64,.72,ion,tex.ventLight)
        if(near)cable(x,5.94,x-s*2.9,6.93,1.36,-.9)
      }
      block(s*(edge-.63),6.39,.53,2.86,1.05,shell,tex.metal,0,s*.81)
      block(s*(edge-1.25),7.04,2.62,.24,.63,accent)
    }
    block(0,7.02,edge*1.46,.48,1.59,steel,tex.vents)
    return
  }
  if(far){
    // Mark the structures visible on the skyline. The district behind
    // them is drawn by the existing axial cards.
    if(sec===2&&(id===0||id===6)){
      arch(0,1.87,edge+3,1.82,id===6?ion:silver,true)
      return
    }
    if(id===7||id===4||id===2)return
    block(side*(base+6),3,9,24,12,shell,body[sec])
    block(side*(base+6),15.1,9.3,.52,12.4,accent)
    if(id===5||id===1&&sec!==1)block(0,12,2*base+8,1.64,4,steel,tex.grate)
    if(sec===1&&id===6)block(-side*(base+1),5.81,5.44,19,11,steel,tex.vents)
    return
  }
  if(id===2){
    for(const s of pair){
      const x=s*(edge+3.1)
      if(sec===0){
        block(x,4,1.4,25,2.1,white,tex.jacket,0,s*.09)
        block(x,15.9,1.83,1.8,2.34,dark,tex.vents)
        block(x,16.9,1.87,.22,2.45,cold)
        if(near)for(const d of [-15,15])face([x,1,d],[x,1,d+.21],[x,15,.21],[x,15,0],silver)
      }else if(sec===1){
        conduit(x,1.85,.86,'#bd6635')
        conduit(x+s*1.36,2.85,.47,steel)
        block(x,-4,2.8,15,2,dark,tex.grate)
        gallery(x,-.64,4,32,amber)
      }else{
        block(x,1.8,1.7,14,2.52,steel,tex.jacket,0,s*.25)
        block(x+s,8.35,2.3,.62,3,ion)
        for(let i=0;i<3;i++)cable(x,7+i*.23,x+s*(4+i),-5+i,2+i*.34,-.6)
        block(x+s*6,-8,4,12,4,dark,tex.reactor,0,s*.38)
      }
    }
    if(sec===0&&j%8===1)truss(14.4,edge+3,white)
    return
  }
  const x=side*base
  if(sec===0){
    if(id===0){
      const tx=side*(base+6)
      vessel(tx,[[-16,6],[1,6,silver,tex.bulkhead],[2,6.8,white,0],[9,6.8],[10,6,steel,0],
        [18,6],[19,5.8,white,0],[27,5.8],[28,4.8,steel,0],[34,4.8],[34,0,steel,tex.roof]],tex.glass)
      for(const h of [2,10,19,28])gallery(tx,h,14,12,white)
      block(-x-side*5,7,9,42,18,white,tex.spire)
      for(const h of [2,9,16,23])wall(-x,h,6.8,17,white,tex.office)
      for(const d of [-8,8])block(-x,8,1.1,39,1.24,white,tex.metal,d)
      block(tx,36,.26,6,.26,steel)
    }else if(id===1){
      for(const s of pair){
        const p=base*s
        gallery(p,1.04,5,32,white)
        block(p+s*2.65,4.62,.64,9,1.35,white,tex.jacket)
        block(p+s*1.46,7.91,1.1,6.7,2.15,silver,tex.metal,0,-s*.6)
        block(p,10.26,9,.64,32,silver,tex.roof)
        block(p,9.89,8,.21,30,cold)
        block(p-s*1.9,6.57,.48,1.61,4.78,dark,tex.station)
      }
      truss(11.45,base+2,white)
    }else if(id===4){
      for(let i=0;i<3;i++){
        const p=side*(base+5+i*4),h=i*4+.54
        block(p,h-12,9,24,14,white,tex.office,6*i-6)
        gallery(p,h,9.8,17,i===1?silver:white)
        block(p,h+1.54,4,2.26,5,white,tex.vents)
      }
      const pad=-side*(base+3)
      vessel(pad,[[-14,2],[.4,2,steel],[1.24,5.4,silver,0],[1.56,5.4,cold,0],[1.57,0,steel,tex.roof]],tex.bulkhead)
      for(const d of [-3,3])block(pad,1.89,5,.25,.3,white,0,d)
    }else if(id===5){
      for(const s of pair){
        block(s*base,1,2.44,25,4,white,tex.jacket)
        block(s*base,10.81,3.52,1.22,5,dark,tex.grate)
        gallery(s*(base+1),6.43,5.71,32,steel)
      }
      for(const n of [-1,1]){
        block(0,14+n*2.78,62,1.7,6,white,tex.window,n*6)
        block(0,13+n*2.78,62,.27,6.35,cold,0,n*6)
      }
    }else if(id===6){
      for(const s of pair){
        const p=s*(base+4)
        block(p,6.32,7.85,33,13,white,tex.spire)
        gallery(p,12.22,9,14,steel)
        block(p,7.22,8.42,6.8,14,black,tex.vents)
        block(p,7.2,7.64,5.85,.27,white,tex.kest+(seed+(s===1?0:1))%4,-7.21)
        wall(s*(base-.26),4.4,5.6,12,white,tex.vf)
        for(const y of [3.8,10.63])block(p,y,8.59,.18,14.61,cold)
      }
    }else{
      const p=side*(base+16)
      vessel(p,[[-18,4],[12,4],[13,5.36,white,0],[16,5.36,cold,tex.glass],[17,3.41,steel,0],[28,3.41],[32,.19,white,0]],tex.office)
      block(p,34,.21,6,.21,white)
      gallery(-p,-4.73,12,30,steel)
    }
  }else if(sec===1){
    if(id===0){
      const p=x+side*4
      vessel(p,[[-14,3],[0,3,steel],[1.3,4,silver,0],[7,4,white,tex.furnace],
        [7.6,4.15,amber,0],[11,4.15,shell],[14,2.7,steel],[20,2.7],[21,3.22,hot,0],[21.5,2.12,dark,0],[21.5,0,hot,tex.heat]],tex.jacket)
      for(const h of [1,8,14])gallery(p,h,9.5,8,steel)
      for(const d of [-3,3])block(p-side*3,9,1.15,18,1.15,amber,tex.tube,d)
      truss(16,base+8,amber)
    }else if(id===1){
      for(const s of pair){
        const p=s*base
        block(p,3,3.74,16,25,steel,tex.jacket)
        wall(p-s*1.92,.17,7.1,21,white,tex.furnace)
        gallery(p,7.55,5,30,amber)
        for(const d of [-10,0,10])block(p-s*2,4,1,9,1,steel,tex.bulkhead,d)
        conduit(p,9.25,.78,shell)
      }
    }else if(id===4){
      for(const s of pair){
        const p=s*(base+2)
        block(p,-2.7,11,.3,32,'#26788e',tex.glass)
        block(p+s*5.7,-1.69,1.51,7.17,32,steel,tex.bulkhead)
        conduit(p+s*5,2.46,1.02,silver)
        block(p+s*2,.62,1.57,6,1.57,steel,tex.tube)
        gallery(p+s*2,3.21,6.83,5.81,amber)
      }
    }else if(id===5){
      truss(14,base+3,amber)
      for(const s of pair){
        block(s*base,3.65,2.43,24,3.21,amber,tex.vents)
        block(s*base,14,2.88,2.74,32,amber,tex.grate)
        gallery(s*(base+5),.09,12,27,steel)
        for(let k=0;k<4;k++)block(s*(base+4+k%2*4.4),2+k%3*.45,4.1,2.8,5.5,k%2?amber:shell,tex.jacket,k*6-9)
      }
    }else if(id===6){
      for(const s of pair){
        const p=s*(base+1)
        block(p,5.81,5.44,19,11,steel,tex.vents)
        arch(p,6,2.55,.91,amber,false,false,-5.5)
        gallery(p,10.05,9,22,shell)
        conduit(p,12,.77,silver)
      }
      truss(15.83,base+3,steel)
    }else{
      for(const s of pair){
        const p=s*(base+3)
        block(p,-5.17,14,.45,32,hot,tex.heat)
        block(p+s*6,1,2.8,19,20,dark,tex.jacket)
        wall(p+s*4.49,-4,9,18,white,tex.furnace)
        for(const d of [-9,9])block(p,.12,1.2,16,2,steel,tex.metal,d,-s*.39)
      }
    }
  }else{
    if(id===0||id===6){
      arch(0,1.87,edge+3,1.82,id===6?ion:silver,true)
      for(const s of pair){
        block(s*(edge+3.7),.52,2.55,6,3.1,dark,tex.grate)
        if(id===0){
          const p=s*(base+4)
          vessel(p,[[-12,3],[1,3],[2,3.6,steel,0],[7,3.6,ion,tex.ventLight],[8,3.6,dark,0],[14,2],[22,3.77,silver],[22,0,dark,tex.vents]],tex.reactor,rich?9:6)
          gallery(p,8.4,8.1,8,steel)
        }else for(const d of [-11,10]){
          block(s*(edge+3.4),5,2.43,13.4,2.71,steel,tex.jacket,d,-s*.14)
          block(s*(edge+3.4),7.4,2.8,.65,3.16,ion,0,d)
        }
      }
    }else if(id===1){
      for(const s of pair){
        const p=s*base
        for(const d of [-9,0,9]){
          block(p,3,2.17,14,2.41,steel,tex.jacket,d,s*.19)
          block(p,7,2.79,1,3.1,ion,tex.ventLight,d)
        }
        conduit(p,8.5,.51,ion)
        conduit(p+s*2,5,.77,steel)
      }
      truss(12,base+2,steel)
    }else if(id===4){
      const p=side*(base+3)
      vessel(p,[[-32,6],[-8,6,white,tex.grate],[-5,5.86,ion,tex.ventLight],[.3,5.86,steel],[.6,6.31,ion,0],[.64,4,dark,0],[.64,0,ion,tex.ventLight]],tex.reactor)
      arch(-p,6,4.25,1.11,steel,false,true)
      cable(-p+4,9,-p-4,9,3.41,-2)
    }else if(id===5){
      for(const s of pair){
        block(s*base,3,4.2,21,14,steel,tex.reactor)
        block(s*base,7,4.7,2.54,15.3,silver,tex.vents)
        block(s*base,7,3.4,1.95,.28,white,tex.station+2,-7.91)
        gallery(s*base,3.5,6,31,steel)
      }
      block(0,10.61,edge*2+12,2.33,4.41,white,tex.window)
    }else{
      for(const s of pair){
        const p=s*(base+3)
        block(p,2,6.3,23,10,steel,tex.reactor,0,s*.32)
        for(let k=0;k<5;k++)block(p,1+k*2,7.7,.32,11-(k%2)*2.1,silver,tex.grate,0,s*.16)
        for(let k=0;k<3;k++)cable(p-s*4,10,p-s*(2+k),4-k,3,-4.6+k*.17)
        block(p-s*2,10.33,5.31,1.12,8,dark,tex.vents,0,-s*.21)
      }
    }
  }
}
