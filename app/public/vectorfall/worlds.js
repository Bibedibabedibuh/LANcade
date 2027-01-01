import {inside} from './scenery.js'
import {mix} from './rules.js'
import {tile as tex,natural} from './art.js'

const {sin,cos,PI}=Math,tau=2*PI,sides=[-1,1]
const navy='#152334',silver='#a6bfce',white='#dde8ed',gold='#ffae30',cyan='#75faff',violet='#a48cff'
// Tapered polygonal shells share the existing double-sided atlas pass.
function drum(q,z,x,y,r,profile,n,color,tile=0){
  for(let i=0;i<n;i++){
    const a=tau*i/n,b=tau*(i+1)/n
    const point=(u,[k,h])=>[x+cos(u)*k*r,y+h,sin(u)*k*r]
    for(let j=1;j<profile.length;j++){
      const lo=profile[j-1],hi=profile[j]
      q(z,point(a,lo),point(b,lo),point(b,hi),point(a,hi),color,tile,.76+.24*cos(a+1.9),.67)
    }
  }
}
function dome(q,z,x,y,r,near,color){
  const n=near?10:6,m=near?4:2
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const pt=(a,b)=>{const u=tau*a/n,v=PI*b/(2*m);return [x+r*cos(u)*cos(v),y+r*sin(v),r*sin(u)*cos(v)]}
    q(z,pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),color,0,.68+.23*cos(i*tau/n+2)+.18*j/m,.75)
  }
}
function rib(put,z,edge,tone,near,space=false){
  const n=space?14:12,r=edge+(space?4.7:2.35),foot=space?2.45:1.55
  const w=r*2*Math.tan(PI/(2*n))+.08
  for(let k=0;k<n;k++){
    const a=(k+.5)*PI/n-PI/2,x=sin(a)*r,y=foot+cos(a)*r
    put(z,x,y,w,space?1.26:.54,space?1.65:.53,space&&k%3===0?navy:white,space?tex.bulkhead:tex.metal,-a)
    if(near||space)put(z-(space?.86:.29),x,y,w,.29,.12,navy,0,-a)
    if(space||k%3===1)put(z-(space?.96:.39),x,y,w*.76,space?.18:.12,.12,tone,0,-a)
    if(space&&near&&k%2===0)put(z,x*1.061,foot+(y-foot)*1.061,.61,.41,2.4,silver,tex.grate,-a)
  }
  for(const s of sides){
    put(z,s*r,foot/2,1.08,foot+.55,1.54,navy,tex.vents)
    put(z-.85,s*r,foot*.5,.53,1.3,.24,tone)
  }
}
// Smooth, seeded value noise. Evaluate the same boundary for both cells,
// including across worker packets and LODs, even at a widening fork.
function noise(x,seed){
  const i=Math.floor(x),u=x-i
  const a=mix(seed,i)/2147483648-1,b=mix(seed,i+1)/2147483648-1
  return a+(b-a)*u*u*(3-2*u)
}
function cliffs(q,wall,j,s,edge,next,ice,near,fork){
  function outline(i,w){
    const t=i+2.6*noise(i*.14,824+s)
    const hill=noise(t*.103,99+s)+.47*noise(t*.31,33+s)+.23*noise(i*.81,322+s)
    const face=w+12+4.4*noise(t*.24,771+s)+1.2*noise(i*.76,28+s)
    const h=(ice?12:10)+7*hill
    const point=(k,r,y)=>[s*(face+r+noise(t*.49+k*.24,43+s)*1.5),y]
    return [point(0,1.2,-11),point(1,-.38,-1.2),point(2,0,h*.32),
      point(3,ice?-.48:.84,h*.58),point(4,ice?-.63:0,h*.65),
      point(5,.32,h*.89),point(6,1.28,h),point(7,3.8,h+.59),point(8,16,h+1.6)]
  }
  const a=outline(j,edge),b=outline(j+1,next),mat=ice?natural.ice:natural.rock
  const heights=[0,.18,.4,.61,.66,.82,.92,.97,1]
  const u=j&1?1:0
  for(let i=0;i<8;i++){
    const shade=(.86+.13*noise(j*.64+i*.36,57+s))*(i===3?.62:1)
    wall(a[i],b[i],b[i+1],a[i+1],ice?(i>4?'#ffffff':'#abedff'):'#fff6e2',mat,
      shade,i===0?.37:i===4?.65:.94,u,1-u,heights[i],heights[i+1])
  }
  // Close the exposed cross section at canyon turns and tunnel mouths.
  // Match the exact bank-free boundary frame used by wall().
  const continuous=i=>(fork||!inside(i*8+4))&&(ice?(i+12*s+96)%48<44:(Math.floor((i+12)/36)%2?1:-1)===s)
  function endcap(at,points){
    const far=points[8][0]
    for(let i=0;i<8;i++){
      const lo=points[i],hi=points[i+1]
      q(at,[lo[0],lo[1],0],[far,lo[1],0],[far,hi[1],0],[hi[0],hi[1],0],
        ice?'#c5ecff':'#ffd2aa',mat,.75,.91,heights[i],heights[i+1])
    }
  }
  if(!continuous(j-1))endcap(8*j,a)
  if(!continuous(j+1))endcap(8*j+8,b)
  if(!near)return
  // Fractured ledges and splintering plates, tapered into the strata.
  const shift=([x,h],r,y)=>[x+s*r,h+y]
  const k=ice?5:3
  wall(shift(a[k],-.9,-.47),shift(b[k],-.18,-.21),b[k+1],a[k+1],
    ice?'#c5ffff':'#ffd6a2',mat,1,.45,u,1-u,.52,.73)
}
// Broken rock pinnacles and wind-carved snow ridges. Each ring has
// a shared irregular outline so adjacent strata meet at the same vertices.
function outcrop(q,z,x,y,r,h,seed,ice,close){
  const n=close?7:5,levels=ice?[0,.69,.89,1]:[0,.43,.49,.82,.87,1]
  const scale=ice?[1,.77,.56,.05]:[1,.74,.87,.61,.68,.49]
  const skew=noise(seed*.73,361)*r*.61
  function vertex(i,k){
    const a=tau*i/n,f=levels[k]
    const w=scale[k]*r*(.8+.17*sin(a*3+seed)+.14*cos(a*2-seed))
    return [x+cos(a)*w+skew*f,y+h*f*(1+.06*sin(a+seed)),sin(a)*w]
  }
  for(let i=0;i<n;i++){
    for(let k=1;k<levels.length;k++){
      const l=(i+1)%n
      const color=ice?(k===3?'#fbfeff':'#ace9ff'):(k%2?'#ffcb94':'#b77758')
      q(z,vertex(i,k-1),vertex(l,k-1),vertex(l,k),vertex(i,k),color,
        ice?natural.ice:natural.rock,.88+.12*cos(tau*i/n),.64,levels[k-1],levels[k])
    }
    const last=levels.length-1,centre=[x+skew,y+h,0]
    q(z,vertex(i,last),vertex((i+1)%n,last),centre,centre,ice?white:'#ffdfa7',ice?0:natural.rock)
  }
}
function grotto(wall,j,w,next){
  function pt(i,k,width){
    const x=k/4,r=width+12
    return [x*r,10.8+3*cos(x*1.67)+noise(i*.63+k*.44,158)*2]
  }
  for(const s of sides){
    const a=pt(j,4*s,w),b=pt(j+1,4*s,next)
    wall([a[0]+s*4,-6],[b[0]+s*4,-6],b,a,'#9bdbff',natural.ice,.77,.53)
  }
  for(let i=-4;i<4;i++){
    wall(pt(j,i,w),pt(j+1,i,next),pt(j+1,i+1,next),pt(j,i+1,w),
      '#9cfaff',natural.ice,.69,.79,j&1,1-(j&1),i&1,1-(i&1))
  }
}
function polar(put,q,wall,z,j,w,next,near,lite,fork){
  if(!fork&&j%48>=26&&j%48<30)grotto(wall,j,w,next)
  for(const s of sides){
    if((j+12*s+96)%48<44)cliffs(q,wall,j,s,w,next,true,near,fork)
    if(near){
      const a=s*(w+1.23),b=s*(next+1.23)
      wall([a,.64],[b,.64],[b+s*.61,.84],[a+s*.59,.89+sin(j)*.11],'#efffff',natural.ice,1,.75)
    }
    if(!fork&&(j+2*s+40)%5===0){
      const size=noise(j*.51,74+s)
      outcrop(q,z,s*(w+10),-4,3.8,11+4*size,j+s,true,near&&!lite)
      if(near)outcrop(q,z-2,s*(w+7.6),-3,2.7,7-2*size,j+9,true,false)
    }
    if(!fork&&near&&j%3===0){
      // Narrow icicles hanging from the snow lip outside the guard rail.
      for(let k=-2;k<=2;k++){
        const a=s*(w+9.2),b=k*1.21,h=6.9+cos(j+k)*1.3,tip=[a-s*.38,h-1.6-sin(k+j),b]
        q(z,[a,h,b-.32],[a,h,b+.32],tip,tip,'#bcf6ff',natural.ice)
      }
    }
    const x=s*(w+6.6)
    if((j+8*s+48)%36<23){
      if(near){
        put(z,x,4.96,.29,.12,8.52,gold)
        for(const k of [-3,0,3])put(z+k,x,4.8,.1,.51,.11,navy)
      }
      put(z,x,4.42,.64,.71,8.48,'#eb6620',tex.metal)
      put(z,x-s*.33,4.68,.083,.101,8.55,'#ffb062')
      if(j%3===0){
        put(z,x,.38,.48,10,.5,navy,tex.jacket)
        put(z,x-s*.51,3.54,.34,2.11,.47,silver,tex.metal,s*.52)
      }
    }
  }
  if(j%24!==12&&j%48!==21)return
  const s=j%48===12?1:-1,x=s*(w+8)
  drum(q,z,x,0,5.4,[[.54,-8],[.66,6],[1,8],[1,9]],8,silver,tex.bulkhead)
  drum(q,z,x,9,5.5,[[1,0],[1,1.6],[.81,2.1]],10,'#88bdde',tex.office)
  dome(q,z,x,11,3.72,near,white)
  put(z,x,8.96,11.42,.23,5.95,'#ff9132')
  put(z,x-s*4,11.89,.16,6.6,.19,navy)
  put(z,x-s*4,15.2,.25,.26,.25,'#ff6149')
  if(near&&!lite)for(let i=-3;i<=3;i++)put(z-4.9,x+i*1.12,8.2,.31,.85,.55,white,tex.grate)
}
// Joined wing seams use the same deformation on both adjoining faces.
function manta(q,z,x,y,r){
  const pt=(u,v,h)=>[x+r*u,y+r*(h+.16*u),v*r]
  for(const s of sides){
    q(z,pt(0,-.52,0),pt(s,-.15,.12),pt(s,-.15,.12),pt(0,.61,0),'#1c4961',natural.manta,1,.45)
    q(z,pt(0,-.54,-.03),pt(s*.19,-.37,-.08),pt(s*.13,.37,-.07),pt(0,.63,0),'#649699',natural.manta,1,.55)
  }
  q(z,pt(0,.31,0),pt(.03,.31,0),pt(.08,1.53,.1),pt(.08,1.53,.1),'#244662',natural.manta)
}
function reef(q,card,z,j,w,near,lite,far){
  for(const s of sides){
    const phase=noise(j*.46,205+s)
    const x=s*(w+11+phase*3.1)
    if((j+s+32)%4===0){
      const h=7.6+phase*3.2
      card(z+1,x+s*10,-3,h+4,17,14,'#5ed2e1',natural.reef,.74,.45,s)
      if(!far)drum(q,z,x+s*10,0,6.6,[[1,-7],[.99,1],[.51,h*.52]],6,'#4485a0',natural.moss)
    }
    if(far)continue
    if((j+3*s+21)%5!==0){
      const r=6+phase*2
      card(z,x,-1,r,8.6+phase*2,8+phase*2,j%2?'#e1fbff':'#afffff',natural.reef,.86,.54,-s*.64)
      if(near&&!lite)q(z,[x,-2,-4],[x,-2,4],[x+s,r-1,4],[x-s,r,-4],'#97e6ff',natural.reef,.83,.5)
    }
    if(near&&j%2===1){
      for(let k=0;k<(lite?2:4);k++){
        const a=s*(w+6.9+k*.47),b=k*1.33-2.2,h=2.9+sin(j*3.2+k)*1.5
        const tip=[a-s*.36,1.8+h,b+.84]
        q(z,[a,.57,b-.34],[a,.61,b+.31],tip,tip,'#36c1a6',0,1,.28)
      }
    }
  }
}
function tidal(put,q,z,j,w,near,lite,fork){
  if(j%9===3){
    const s=j%18===3?1:-1
    manta(q,z,s*(w+3.9),w+5.9,4.2)
    if(!lite||near)for(let k=1;k<4;k++)manta(q,z+k*3,s*(w+7+k*1.6),w+4.4+sin(k*3.6),2.3-k*.22)
  }
  if(!fork&&j%3===1){
    rib(put,z,w,cyan,near)
    put(z-.29,0,w+3.68,2.18,.44,.55,navy)
    put(z-.61,0,w+3.56,1.51,.19,.25,'#fff3ca')
  }
  for(const s of sides){
    const x=s*(w+3.06)
    put(z,x+s*1.2,-2.16,4.72,5.51,8.56,'#346582',tex.bulkhead)
    if(near)put(z,x+s*1.58,.85,1.53,.28,8.5,'#76a3b8',tex.tube)
    if(!fork){
      // Longitudinal glazing seals. The open panels reveal the water
      // directly, without sorting or rendering a translucent second shell.
      if(near){
        // Narrow reflections along the curved pane, leaving the view clear.
        const r=w+2.35
        for(const k of [.31,.96]){
          const u=s*r*cos(k),h=1.55+r*sin(k)
          put(z,u,h,.072,.063,8.52,'#83c8d3')
          put(z-2,u-s*.09,h+.14,.035,.035,3.8,'#b3eef5')
        }
      }
      put(z,s*.71*(w+2.35),1.55+.71*(w+2.35),.115,.11,8.48,'#7dc1cc')
      put(z,s*(w+2.28),2.82,.17,.22,8.53,'#92d0d5')
    }
    put(z,x,1.2,.63,.54,8.45,navy,tex.jacket)
    put(z,x,1.56,.31,.09,8.48,cyan)
    put(z,x+s*4.3,1.7,1.12,.83,8.72,'#467885',tex.tube)
    if((j+4*s+24)%12===0){
      const base=x+s*2.95
      put(z,base,1.45,5.06,9.23,5.4,'#567992',tex.bulkhead)
      put(z-.4,base,5.62,5.4,.51,5.44,silver,tex.grate)
      put(z-2.74,base,2.52,3.5,5.31,.38,navy)
      put(z-2.99,base,2.44,2.8,4.47,.36,gold,tex.metal)
      put(z-3.23,base,2.13,.14,4.02,.15,navy)
      put(z-3.25,base,4.4,1.6,.16,.14,cyan)
      if(near)for(const d of sides){
        put(z-3.17,base+d*1.37,4.18,.38,1.6,.22,navy,0,d*.63)
        put(z-3.17,base+d*1.8,1.71,.16,2.55,.18,white)
      }
      dome(q,z,base,5.9,2.38,near&&!lite,'#49bad2')
    }
    if((j+s*6+36)%12===0){
      const h=7+(j%5),a=s*(w+18)
      drum(q,z,a,h,6,[[.76,-18],[.78,-3],[1,-1],[1,.1]],8,'#6094b6',tex.factory)
      dome(q,z,a,h,5.9,near,'#2087a9')
      put(z,a,h-.24,12.7,.4,4.72,cyan)
      if(near){
        put(z,a,h+.22,12.62,.35,4.8,navy)
        put(z,a,h+6.6,.24,3.8,.24,silver)
        put(z,a,h+8.51,.57,.53,.57,cyan)
      }
      put(z,a-s*3,2,9,1.62,1.57,'#305983',tex.conduit)
    }
  }
}
function desert(q,put,z,j,w,side,near,lite,far){
  // Separate silhouettes beyond the mirrors, terraced hoodoos on the
  // canyon side and loose talus near the service road.
  const roll=noise(j*.84,661)
  if(j%7===2){
    const x=side*(w+36+roll*4)
    outcrop(q,z,x,-6,9,23+roll*8,j,false,false)
    if(!far)outcrop(q,z+3.3,x+side*7,-6,6,16+roll*5,j+1,false,false)
  }
  if(j%5===1)outcrop(q,z,-side*(w+9.6),-6,5.4,16+roll*6,j+10,false,near&&!lite)
  if(near){
    if(j%2===0)outcrop(q,z-2.3,-side*(w+5.9),-3.1,3.3,5.8+roll*2,j+4,false,false)
    for(let k=0;k<(lite?2:4);k++){
      const x=-side*(w+3.2+1.4*cos(j+k)+1.2),y=1.5+sin(k*3+j)*1.16
      const a=k*2-3
      q(z,[x,-1.7,a-1.54],[x+side*1.38,-1.7,a+1.4],[x+side*.6,y,a+.61],[x-side*.43,y+.36,a-.94],
        '#ffcc9b',natural.rock,.91,.47)
    }
  }
  if(!far&&j%8===3){
    const x=-side*(w+3.77)
    put(z,x,4.4,.21,11.1,.28,navy,tex.metal,0,true)
    put(z,x,8,2.6,.41,.38,silver,tex.grate,0,true)
    for(const k of sides)put(z,x+k*1.11,8.48,.21,.76,.23,gold,tex.tube,0,true)
    put(z,x,10.06,.22,.21,.24,cyan)
  }
}
function solar(put,q,wall,z,j,w,next,near,lite,fork){
  const side=Math.floor((j+12)/36)%2?-1:1
  cliffs(q,wall,j,-side,w,next,false,near,fork)
  const x=side*(w+18)
  put(z,x,-5.7,34,2,9.4,'#bc6748',0,0,true)
  for(let i=0;i<(near&&!lite?4:3);i++){
    const u=side*(w+5.9+i*7.9),h=i===0?1.15:1.3+i*.88
    put(z,u,h-4,.58,8,1,navy,tex.metal,0,true)
    put(z,u,h,6.71,.42,5.14,navy,tex.metal,side*.36,false,0,undefined,.62)
    put(z-.29,u,h+.24,6.56,.18,5.08,'#758ed9',tex.glass,side*.36,false,0,undefined,.62)
    if(near){
      for(const k of [-1,0,1])put(z-.39,u+k*1.59,h+.37+side*k*.54,.066,.09,5.03,'#eff0ff',0,side*.36,false,0,undefined,.62)
      put(z-1.72,u,h-1.06,6.84,.22,.21,'#fdac68',0,side*.36)
      put(z,u,h-2.75,.9,.18,1.15,cyan)
    }
  }
  if(j%36===7||j%36===20){
    const a=side*(w+25)
    drum(q,z,a,0,4.2,[[1,-5],[.45,9],[.36,20],[.81,24]],8,'#cfb097',tex.jacket)
    drum(q,z,a,24,3.4,[[1,0],[1,4],[.66,5]],10,'#ffdfa5',tex.heat)
    put(z,a,26,7.2,3.86,5.8,'#fffada')
    put(z,a,30,.32,6,.29,navy)
  }
}
function orbital(put,z,j,w,near,fork,far){
  if(!fork&&(j%6===4||j%30===0))rib(put,z,w,violet,near,true)
  const x=-w-5.8
  put(z,x,4,5.6,18,8.75,'#9bacca',tex.bulkhead)
  put(z,x+2.9,2.58,.48,1.39,8.48,navy,tex.vents)
  put(z,x+3.16,2.6,.1,.18,7.67,violet)
  put(z,x+2,11.6,4.1,2.35,8.74,silver,tex.jacket)
  put(z,x+4.05,10.65,.42,.33,7.6,white)
  if(j%2===0){
    put(z,x+2.86,6.38,1.29,11.8,1.2,'#8e98b5',tex.metal)
    put(z-.32,x+3.34,8.26,1.24,2.4,1.15,white,tex.stripe)
  }
  if(j%4===2){
    put(z,x+3.2,5.77,.84,.55,7.63,navy,tex.grate)
    for(const s of sides){
      put(z+s*2.43,x+3.44,6.9,.52,3.17,.77,white,tex.jacket)
      put(z+s*2.43,x+3.78,7.9,.16,.29,.46,cyan)
    }
    if(near)for(let k=-2;k<=2;k++)put(z+k*1.07,x+3.55,4.63,.19,.4,.7,k===0?gold:violet)
  }
  // Only the distant collector silhouette lives in the static skyline.
  if(far&&j%16===7){
    const a=w+17
    put(z,a,8.5,4.7,21,4.7,white,tex.jacket,0,true)
    put(z,a,20,23,3.8,.28,'#456ad6',tex.glass,0,true)
    put(z,a,10,23,.75,1,navy,tex.metal,0,true)
    for(const s of sides)for(const h of [-1,1]){
      put(z,a+s*7.66,10+h*2.8,10.6,4.7,.3,'#456ad6',tex.glass,0,true)
    }
  }
  if(!fork&&j%16===10){
    put(z,0,17,2*w+27,1.14,1.42,silver,tex.grate)
    for(let k=-3;k<=3;k++)put(z,k*4,18.55,.35,5.11,.62,white,tex.metal,k%2?.91:-.91)
    put(z,0,20.18,2*w+27,.65,1.32,silver,tex.metal)
  }
}

// The same palm silhouettes survive the transition to distant cards.
// Close to the player a second oblique plane gives the fronds volume.
function crown(q,card,z,x,h,r,tile,near,shade){
  card(z,x,h-r*.78,h+r*.8,r*2,r*2,z%3<1?'#c5edcd':'#fffad4',tile,shade,.71,sin(z)*.64)
  if(near)q(z,[x-.64*r,h-.56*r,-.89*r],[x+.67*r,h-.51*r,.86*r],
    [x+.58*r,h+.74*r,.97*r],[x-.59*r,h+.67*r,-r],'#f6ffe9',tile,1,.64)
}
function canopy(put,q,card,z,j,w,near,lite,fork,far){
  const wet=(j+1)%11<4
  for(const s of sides){
    const x=s*(w+10),h=10+4*cos(j*.23+s),v=noise(j*.87,39+s)
    const dam=(j+s*5+36)%29<24||wet
    if(dam){
      put(z,x,0,5.25,22,8.85,'#617160',tex.bulkhead,0,true)
      put(z,x,11.06,5.7,.67,8.87,'#849065',tex.metal,0,true)
      const u=x-s*2.99
      if(wet){
        // Bend the crest forward, then flare the base. The water material
        // samples world coordinates continuously across the three sections.
        const sheet=(lo,hi,a,b,v0,v1,light)=>q(z,
          [u-s*a,lo,-4.29],[u-s*a,lo,4.29],[u-s*b,hi,4.29],[u-s*b,hi,-4.29],
          '#dcfbff',natural.water,light,.95,v0,v1)
        sheet(-1.7,1.56,1.86,.94,0,.26,.88)
        sheet(1.56,10.16,.94,.46,.26,.93,.87)
        sheet(10.16,11.31,.46,0,.93,1,1)
        if(near)q(z,[u-s*1.64,-.84,-4.3],[u-s*1.64,-.84,4.3],[u-s*.91,.38+v*.29,4.3],[u-s*.91,.44-v*.22,-4.3],'#ffffff',natural.water,1,.93)
      }else{
        q(z,[u,-2,-4.4],[u,-2,4.4],[u,11,4.4],[u,11,-4.4],'#f2ffdc',j%3?natural.moss:natural.roots,1,.44)
        if(!far)q(z,[u-s*1.1,2+v*3,-4.3],[u-s*.9,2,4.3],[u,11.6,4.3],[u,11.6,-4.3],'#ffffda',natural.vine,1,.78)
        if(j%4===1){
          put(z,u,2,3.54,24,3.11,'#898973',tex.jacket,0,true)
          put(z,u,11.37,4.14,1.33,4.1,navy,tex.vents,0,true)
          put(z,u,10.36,3.99,.48,4.03,gold)
        }
      }
    }
    const y=13+h*.24+v*4
    crown(q,card,z,x,y,7+2*v,j%3?natural.leaf:natural.palm,near&&!lite,.72+.2*v)
    if(!far){
      put(z,x,y-6,.48,12,.51,'#745543',0,s*v*.12,true)
      crown(q,card,z+4,x+s*7,y+3,10, natural.leaf,false,.69)
    }
    if(!far){
      // Overhanging branches and staggered trunks break the dam's profile.
      if(j%3===1){
        const u=x-s*4.4
        put(z,u,y*.55,.76,y*1.18,.79,'#503b2b',tex.jacket,-s*.17,true)
        crown(q,card,z,u,y-.54,5.51+v,natural.palm,near,1.09)
        card(z-.8,u,6.3+v,y-1.4,6,7,'#e3ffba',natural.vine,1,.73)
      }
      if(wet&&near){
        card(z-2.2,x-s*4.3,7.2+v,11.75,4.25,4.5,'#cbe6bb',natural.vine,.84,.72)
        crown(q,card,z+3,x-s*5,.57,2.36,natural.palm,false,.85)
      }
    }
    if(!wet){
      crown(q,card,z+v,x-s*4,2+h*.26,4.5+v,natural.palm,near,.73+.23*v)
      if(near){
        crown(q,card,z-3,x-s*5.7,.61,2.7,natural.leaf,false,.85)
        card(z+2,x-s*4,5+v,12,4,5,'#ffffcf',natural.vine,1,.66)
      }
    }
  }
  if(j%9===5&&!fork){
    rib(put,z,w,gold,near,true)
    for(const s of sides){
      put(z,s*(w+5.51),5.87,2.4,12,3.2,'#848474',tex.bulkhead)
      put(z-1.68,s*(w+5.51),5.87,1.24,2.35,.17,white,tex.stripe)
      crown(q,card,z,s*(w+5.51),12.12,3.8,natural.palm,near,1)
    }
  }
}
export function landscape(put,q,wall,z,j,w,next,sector,detail,lite,fork,tunnel,card){
  const near=detail>0
  if(tunnel)return
  if(sector===4)reef(q,card,z,j,w,near&&!fork,lite,detail<0||fork)
  if(sector===5&&!fork)desert(q,put,z,j,w,Math.floor((j+12)/36)%2?-1:1,near,lite,detail<0)
  if(detail<0){
    // Outer skyline: retain the dominant shells and arch silhouettes.
    const side=Math.floor((j+12)/36)%2?-1:1
    if(sector===3&&(j%24===12||j%48===21)){
      const s=j%48===12?1:-1
      card(z,s*(w+8),-5,11,8,11,silver,tex.office)
      dome(q,z,s*(w+8),11,3.72,false,white)
      for(const k of sides)cliffs(q,wall,j,k,w,next,true,false,fork)
      return
    }
    if(sector===4){
      if(!fork&&j%3===1)rib(put,z,w,cyan,false)
      for(const s of sides){
        put(z,s*(w+3),.4,1.9,2,8.6,'#467885',tex.tube)
        if((j+6)%12===0){
          card(z,s*(w+18),-8,8,8,12,silver,tex.factory)
          dome(q,z,s*(w+18),8,5.9,false,'#2087a9')
        }
      }
      return
    }
    if(sector===5&&j%36!==7&&j%36!==20){
      cliffs(q,wall,j,-side,w,next,false,false,fork)
      put(z,side*(w+18),-5.7,34,2,9.4,'#bc6748',0,0,true)
      for(let i=0;i<3;i++)card(z,side*(w+6+i*7.9),i*.88-1,i*.88+3.1,7,7,'#758ed9',tex.glass)
      return
    }
    if(sector===6&&j%16!==7){
      if(!fork&&(j%6===4||j%30===0))rib(put,z,w,violet,false,true)
      put(z,-w-5.8,4,5.6,18,8.75,'#9bacca',tex.bulkhead)
      if(j%8===3)card(z,-w-5,12,21,6,6,silver,tex.factory)
      return
    }
  }
  switch(sector){
    case 3:polar(put,q,wall,z,j,w,next,near,lite,fork);break
    case 4:tidal(put,q,z,j,w,near,lite,fork);break
    case 5:solar(put,q,wall,z,j,w,next,near,lite,fork);break
    case 6:orbital(put,z,j,w,near,fork,detail<0);break
    case 7:canopy(put,q,card,z,j,w,near,lite||fork,fork,detail<0);break
  }
}
