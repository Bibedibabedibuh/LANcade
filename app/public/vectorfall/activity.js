import * as T from '../triggerfriends/three.module.min.js'
import {vessels} from './orbital.js'
import {thresholds} from './stream.js'
import {areaAt} from './districts.js'
import {tile as tex} from './art.js'
import {cx,cy} from './route.js'
import {seam,inside} from './scenery.js'

const {sin,cos,PI}=Math
const alloy='#aeb5bd',dark='#343647',white='#eaf4ff',amber='#ffa13d',ion='#c3a6ff'
const sides=[-1,1]
// Independent orbits. Signed relative velocity separates approaching
// shuttles from satellites overtaken on the right. Recycle behind the
// camera and ramp the distant silhouette in beyond the racing corridor.
export function flybys(part,lights,path,d,t,lite,room){
  const count=lite?2:3
  for(let i=0;i<count;i++){
    const satellite=i===0,period=214
    const velocity=satellite?.081:i===1?-.61:.39
    const offset=satellite?147:i===1?202:62
    const u=((d-t*velocity-offset)%period+period)%period
    const z=d+period-u-24,b=path.band(z)
    if(b.sector!==6||b.fork||inside(z)||!room(1))continue
    const phase=t*.009+i,dist=z-d
    const f=Math.min(1,(190-dist)/26)
    if(f<.02||dist<-16)continue
    const x=path.width(z)+8.7+i*2.9+3.1*cos(phase*.55)
    const y=(satellite?10.4:i===1?6.6:15)+sin(phase)*2.1
    const bank=satellite?.48*sin(phase):.18*cos(phase)
    const c=cos(bank),s=sin(bank),dir=velocity<0?-1:1
    if(!satellite){
      // On handhelds alternate the two designs at the wrap point while
      // retaining just one shuttle in addition to the satellite.
      const design=lite?(Math.floor((d-t*velocity-offset)/period)&1):i-1
      part(z,x,y,f,f,f,white,0,bank,true,dir<0?PI:0,vessels[design])
      for(const sign of sides){
        const engineX=x+sign*3.48*c*f,engineY=y+sign*3.48*s*f
        if(dir>0)lights.spread(z-5.22*f,engineX,engineY,4,3,'#68daff',.88*f)
        else lights.spread(z-.68*f,engineX,engineY,2.1,1.04,'#b7fdff',.44*f)
      }
    }else{
      const radio=Math.floor((d-t*velocity-offset)/period)&1
      const sweep=.25*sin(phase),nose=(radio?3.77:2.08)*f
      part(z,x,y,f,f,f,white,0,bank,true,sweep,radio?'RelayDish':'RelayScope')
      lights.spread(z-nose*cos(sweep),x+nose*sin(sweep)*c,y+nose*sin(sweep)*s,2,2,'#9bfcff',.4*f)
    }
  }
}
// Secondary movement shares the dynamic instance pool. Reserve the full
// gameplay budget first and omit whole decorative assemblies on overflow.
function landmarks(part,lights,path,d,t,lite,room,lookBack){
  if(path.band(d).sector===6)flybys(part,lights,path,d,t,lite,room)
  const limit=d+(lite?132:166)
  // Match the static 64 m chunk handoff, including broadcast rear shots.
  const far=thresholds(path,d,lite)[1],stop=(Math.floor((d+far)/64)+1)*64
  for(let j=Math.max(0,Math.floor((d-lookBack)/8));j*8+4<Math.max(limit,stop);j++){
    const z=j*8+4,b=path.band(z)
    if(b.sector<3||(b.fork?b.sector!==6:inside(z)))continue
    if((z>=limit||z<d-20)&&b.sector!==6)continue
    const edge=path.width(z-4)+(b.sector===6?path.gap(z-4):0)
    if(b.sector===3&&(j%24===12||j%48===21)&&room(6)){
      const x=(j%48===12?1:-1)*(edge+8),a=t*.014+j
      part(z,x,15.14,.28,2.7,.28,alloy,tex.metal,0,true)
      part(z,x,16.21,3.8,.93,.21,white,tex.grate,0,true,a)
      for(const s of sides)part(z-s*1.79*sin(a),x+s*1.79*cos(a),16.21,.19,1.3,.42,amber,0,0,true,a)
    }
    if(b.sector===5&&j%3===0){
      const x=(Math.floor((j+12)/36)%2?-1:1)*(edge+6)
      const glint=Math.max(0,sin(j*2.7+t*.036))
      lights.spread(z-1.6,x,1.75,4.4,.94,'#ffe7a4',.52*glint*glint)
    }
    if(b.sector!==6)continue
    if(z<stop){
      if(j%16===7&&room(2)){
        const x=edge+17,a=sin(t*.005+j)*.68
        part(z,x,10,1,1,1,white,0,0,true,0,'RelayPower')
        part(z,x,20,1,1,1,white,0,0,true,a,'RelayRotor')
      }
      if(!b.fork&&j%12===4&&room(1)){
        const r=(edge+7.6)/14
        part(z-.41,0,2.45,r,r,1,white,0,-t*.0029,true,0,'RelayGate')
      }
      if(j%8===1&&room(1))part(z,-edge-2.95,6.6,1,1,1,white,0,0,false,PI/2,'RelayDock')
      if(j%8===3&&room(1))part(z,-edge-5.8,18,1,1,1,white,0,0,false,0,'RelayControl')
    }
    if(!b.fork&&z<limit&&j%20===13&&room(1)){
      const x=edge+18+sin(t*.007+j)*11,y=11+4*cos(j+t*.004),at=z+18*sin(t*.004+j)
      part(at,x,y,1,1,1,white,0,0,true,0,vessels[2])
      for(const s of sides){
        lights.spread(at-7.64,x+s*3.1,y,5,4,'#86cdff',.82)
      }
    }
  }
}
// Use the same anchors and animation clock as the static bays. The shared
// dynamic buffer already contains the gameplay objects when this runs.
export function districtMotion(part,lights,gpu){
  const sphere=new T.Sphere()
  return function animate(path,d,t,compact,mobile,frustum,end=Infinity,lookBack=16){
    if(gpu?.room)landmarks(part,lights,path,d,t,compact||mobile,gpu.room,lookBack)
    gpu?.begin(t)
    const limit=compact?50:mobile?78:118,lite=compact||mobile
    for(let j=Math.max(1,Math.floor((d-16)/32)*4+1);j*8+4<Math.min(end,d+limit);j+=4){
      const z=j*8+4,b=path.band(z)
      if(b.fork||b.sector>=3||z<d-16)continue
      const edge=path.width(z),base=edge+5.4,id=areaAt(j),sec=b.sector
      sphere.center.set(cx(z),cy(z)+5,-z)
      sphere.radius=base+19
      if(frustum&&!frustum.intersectsSphere(sphere))continue
      const side=j&4?-1:1,phase=t*.026+j,pulse=.72+.22*sin(phase)
      const glow=(x,y,w,h,tone,a=.27,offset=0)=>lights.spread(z+offset,x,y,w,h,tone,a*pulse)
      const fresh=!gpu||gpu.capture(j,b,edge,lite)
      if(fresh){
        // The CPU path doubles as the reference for headless tests and
        // the offline model viewer. The game caches the bind poses.
        const add=gpu?gpu.add:(k,a,v,x,y,w,h,depth,c,mat=0,dz=0)=>{
          let angle=0
          switch(k){
            case 1:y+=9*sin(phase*.37);break
            case 2:x+=(t*.23+j)%60-30;break
            case 3:{
              const u=t*.044*a+v
              x+=cos(u)*1.46;y+=sin(u)*1.46;angle=u+.28;break
            }
            case 4:{
              x+=sin(phase*.46)*a
              const lift=2.21+.89*sin(phase)
              if(v===1){h*=lift;y-=lift*.5}
              if(v===2)y-=lift
              break
            }
            case 5:y+=1.1*sin(phase);break
            case 6:{
              const n=Math.floor(v/32)
              angle=((a+t*.009)%n)*PI/n
              x+=cos(angle)*(v%32);y+=sin(angle)*(v%32);break
            }
            case 7:y+=sin(phase+a);angle=phase*.43+a;break
            case 8:dz=Math.sign(a)*((t*.24+Math.floor(v/16)*14)%28-14);break
            case 9:dz=t*.086%24-12;break
            case 10:{
              const u=phase*.62+v*PI/2
              x+=cos(u)*3.2;y+=.66*sin(phase+v);dz=sin(u)*3.2;break
            }
            case 11:mat+=(Math.floor(t/264+j)+a)%4;break
          }
          part(z+dz,x,y,w,h,depth,c,mat,angle,true)
        }
        if(sec===0){
          if(id===1&&b.event!==2){
            const x=base*side
            for(let i=0;i<2;i++){
              add(8,x,3.16+i*16,x,3.16,3.44,2.95,12.76,white,tex.window)
              add(8,x,2.03+i*16,x,2.03,3.56,.36,12.84,dark)
              add(8,x,4.62+i*16,x,4.62,3.47,.18,12.71,seam[0])
            }
          }else if(id===6){
            for(const s of sides)add(11,s>0?1:0,0,(base+4)*s,7.2,7.66,5.86,.13,white,tex.kest,-7.45)
          }else if(id===0){
            add(1,0,0,-side*(base-.98),7,1.5,3.34,2.4,white,tex.window)
            add(1,0,0,-side*(base-.98),8.67,1.58,.22,2.54,seam[0])
          }else if(id===5||id===7||id===4){
            const h=id===5?12.96:16.5
            add(2,0,0,0,h,7.82,1.23,1.94,alloy,tex.window,6)
            add(2,0,0,0,h-.63,7.91,.14,1.93,seam[0],0,6)
          }
        }else if(sec===1){
          if(id===6){
            for(const s of sides)if(!lite||s===side){
              const x=s*(base+1)
              for(let k=0;k<6;k++)add(3,s,k*PI/3,x,6,1.97,.59,.32,alloy,tex.metal,-6.63)
              add(0,0,0,x,6,1.16,1.16,.47,amber,tex.tube,-6.68)
            }
          }else if(id===5){
            add(4,edge,0,0,12.51,3.24,.86,2.25,amber,tex.jacket)
            for(const s of sides)add(4,edge,1,s*.73,12.32,.087,1,.11,dark)
            add(4,edge,2,0,12.34,2.55,.91,1.24,amber,tex.grate)
          }else if(id===4){
            const x=(base+4)*side
            add(5,0,0,x,5,.95,3.6,.95,alloy,tex.tube)
            add(5,0,0,x,6.65,1.78,.44,1.78,amber)
          }else if(id===1){
            const x=side*(base-2)
            add(9,x,8.48,x,8.48,1.92,1.27,5,amber,tex.jacket)
          }
        }else if(id===0||id===6){
          const n=lite?4:7
          for(let i=0;i<n;i++)add(6,i,n*32+edge+4.18,0,1.87,.38,1.38,.26,ion,0,-1.62)
        }else if(id===4){
          const x=side*(base+3)
          for(let k=0;k<4;k++)add(10,x,k,x,2,1.24,.54,1.4,ion,tex.ventLight)
        }else if(id===7||id===2){
          for(let k=0;k<(lite?2:5);k++)add(7,k,0,side*(base+sin(k*3.1)*2),3.1+k*1.94,1.92,1,1.35,alloy,tex.jacket,k*5-11)
        }
        gpu?.commit()
      }
      if(id===3){
        for(const s of sides)glow(s*(edge-.71),6.23,3.8,1.42,seam[sec],.34)
      }else if(sec===0){
        if(id===1&&b.event!==2){
          for(let i=0;i<2;i++)glow(base*side,2.8,3,1.3,white,.26,side*((t*.24+i*14)%28-14)-6.46)
        }else if(id===2||id===1)glow(side*(edge+3.1),16.9,4,3,seam[0])
      }else if(sec===1){
        if(id===6){
          for(const s of sides)if(!lite||s===side)glow(s*(base+1),6,4,4,amber,.31,-7)
        }else if(id!==5&&id!==4){
          const x=side*(base+(id===0?4:id===1?-2:1))
          glow(x,3.5,9,7,'#ff7326',.4,-5)
          for(let i=0;i<(lite?2:5);i++){
            const u=(t*.011+i*.39+j*.7)%1
            lights.spark(z-5+i,x+sin(phase+i)*.76,1+u*7,.13,.62,.24*sin(phase),amber,.59*sin(PI*u))
          }
        }
      }else if(id===0||id===6){
        const n=lite?4:7
        for(let i=0;i<n;i++){
          const a=((i+t*.009)%n)*PI/n,r=edge+4.18
          glow(cos(a)*r,1.87+sin(a)*r,2,2,ion,.36,-1.95)
        }
      }else if(id===4)glow(side*(base+3),2,10,8,ion,.44)
      else if(id!==7&&id!==2){
        const x=side*base
        glow(x,7,5,3,ion,.43,-8)
        if(id===1)for(let k=0;k<5;k++)lights.spark(z-9+k*1.83,x,7+.34*sin(phase*3+k),.22,2.6,.42,ion,.61*pulse)
      }
    }
    gpu?.finish()
  }
}
