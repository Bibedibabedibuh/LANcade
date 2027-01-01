import {sectorKit} from './rules.js'
import {tile as tex} from './art.js'
import {trim} from './trim.js'

const sides=[-1,1],ice='#67f5ff',amber='#ff9d23',steel='#bbc7d7',ink='#30394c'
const pipe='#c5aa86',plasma='#bc8eff',white='#fffef5'

// Fixed cross sections live in the ordinary transferable road layer.
// The 3-lane forks keep the centre clear below the roof even during a jump.
export function gallery(strip,put,z,mid,j,sector,lite){
  const skin=sector===0?tex.glass:sector===1?tex.vents:tex.reactor
  const rib=j%3===0,frame=sector===0?'#99cbdf':sector===1?'#ba9c78':'#9588ce'
  for(const s of sides){
    const wall=(x,h,end,k,col,id,light=1)=>strip(s*x,h,s*end,k,col,id,light)
    const post=(x,y,w,h,depth,tone,id,roll=0,dz=0)=>put(z+dz,mid+s*x,y,w,h,depth,tone,id,s*roll)
    wall(6.7,1.05,7.08,1.88,frame,trim.duct)
    wall(7.08,1.88,7.08,2.04,ice,trim.light)
    if(sector===0){
      // Alternating panoramic glazing and recessed control booths.
      if(j%4===0){
        wall(7.2,2,7.2,5.6,white,tex.office)
        post(6.97,3.98,.16,.17,7.9,steel,tex.metal)
      }else{
        wall(7.1,2,7.1,2.46,frame,skin)
        wall(7.1,4.96,7.1,5.6,frame,skin)
        if(s<0&&j%3===1)post(15,1,7,23+(j%7)*3,9,steel,tex.office)
      }
      post(7.05,3.7,.26,3.88,.28,steel,tex.jacket)
      wall(7.1,5.6,5.9,7.1,steel,skin)
      wall(5.9,7.1,3.7,8.05,steel,tex.glass)
      if(rib)post(6.49,6.32,.42,2.25,.5,white,tex.metal,.7)
    }else if(sector===1){
      // A low service passage with overhead supply lines and cable trays.
      wall(7.12,2,7.12,6,frame,j%4?skin:tex.window,.8)
      for(const y of [2.78,4.56]){
        wall(7.1,y-.42,6.6,y-.27,pipe,trim.cap)
        wall(6.6,y-.27,6.6,y+.27,steel,tex.tube)
        wall(6.6,y+.27,7.1,y+.42,pipe,trim.drain)
        if(rib)post(6.82,y,.74,1.01,.36,ink,tex.metal)
      }
      wall(7.12,6,3.7,8.05,pipe,tex.grate)
      if(rib)post(5.4,6.88,.61,4.24,.72,frame,tex.jacket,1.04)
    }else{
      // Interlocking octagonal containment ribs with twin field emitters.
      wall(7.1,2,7.4,4.12,frame,skin)
      wall(7.4,4.12,6.55,5.96,steel,tex.bulkhead)
      wall(6.55,5.96,3.7,8.05,frame,tex.reactor)
      wall(7.31,4.08,7.23,4.38,plasma,trim.light)
      if(j%2===0){
        post(6.72,3.67,.43,3.89,.64,steel,tex.jacket,.14)
        post(5.02,6.7,.54,4.06,.64,plasma,tex.metal,.97)
        post(4.99,6.7,.16,3.94,.09,ice,0,.97,-.38)
      }
    }
    wall(3.7,8.05,3.28,7.84,frame,trim.rail+sector)
    wall(3.28,7.84,2.95,7.84,ice,trim.light)
    if(rib){
      post(6.23,3.39,.51,4.65,.7,frame,tex.jacket)
      post(6.23,3.7,.18,2.82,.11,ice,0,0,-.4)
      if(!lite)post(6.18,2.01,.63,.36,.83,white,tex.vents)
    }
  }
  strip(-2.95,7.86,2.95,7.86,frame,sector===0?tex.glass:sector===1?tex.grate:tex.reactor,.81)
  if(rib){
    put(z,mid,7.68,9.3,.51,.73,ink,tex.bulkhead)
    put(z-.4,mid,7.6,5.6,.15,.08,ice)
  }
}

// The exposed side of the viaduct always faces positive track X.
// Keep the skyline outside the sight line between the two roadways.
export function outerRing(strip,put,z,mid,j,sector,lite){
  const add=(x,y,w,h,depth,col,id,roll=0,dz=0)=>put(z+dz,mid+x,y,w,h,depth,col,id,roll)
  if(j%2===0){
    for(const s of sides){
      add(s*7.84,.85,.66,5.7,.77,steel,tex.jacket,-s*.4)
      add(s*8.46,2.36,.32,1.32,.84,amber,0,-s*.4)
      add(s*8.67,2.96,.79,.51,.89,ink,tex.stripe,-s*.4)
    }
  }
  if(sector===0){
    strip(11,2.38,17,2.38,ink,tex.steelDeck)
    strip(11,2.38,11,2.16,amber,trim.light)
    strip(11,2.16,11,1.58,steel,trim.duct)
    if(j%3===0){
      const x=22+j%5,h=38+j%7*7
      add(x,-12,9,h,13,steel,tex.office)
      add(x-4.1,-13,1.31,h,2,ink,tex.jacket)
      add(x-4.77,-9,.24,h*.7,.32,amber)
      add(x,h*.5-12,9.6,1.36,13.4,steel,tex.roof)
      if(!lite)add(x-3,1,5,4,8,white,tex.window)
    }
  }else if(sector===1){
    strip(5,-6.8,29,-6.8,'#ff9947',tex.heat)
    strip(8,-6.65,11,-6.65,'#ff5a0d',trim.light)
    strip(10,-6.7,10,1.46,'#ff982e',tex.heat)
    strip(10,1.46,10.48,1.71,steel,trim.duct)
    strip(10.48,1.71,10.74,1.78,'#ffba33',trim.light)
    if(j%4===0){
      add(14,1.1,5,19,6,steel,tex.factory)
      add(13,10.4,10,2.4,6.5,pipe,tex.grate)
      add(9,7.14,1.55,5.5,1.7,steel,tex.tube)
      add(9,4.57,2.6,.67,2.44,amber,tex.heat)
      add(16,12,1.44,23,1.44,ink,tex.jacket)
      if(!lite)add(12.1,4.3,.85,10.5,1.55,pipe,tex.jacket,-.55)
    }
  }else{
    strip(10,-6,19,-6,plasma,tex.reactor)
    if(j%3===0){
      add(14.7,.6,6.8,23,7,steel,tex.reactor)
      for(const y of [-2,3,8]){
        add(14.7,y,8.32,1.87,8.32,steel,tex.grate)
        add(14.7,y+.66,8.53,.28,8.53,plasma)
      }
      add(10.3,5.8,1.21,11,1.32,steel,tex.jacket,.42)
      add(6.26,12.25,1.21,6.8,1.32,steel,tex.jacket,1.07)
      add(5.99,11.74,.22,6.79,1.34,plasma,0,1.07)
    }
  }
}

// Both portals are cantilevered. The centre has no support or sign below
// the lintel. Allocate only instances and sprites in the existing pools.
export function portals(b,d,side,part,fx,t,lite,motion,remaining){
  const z=b.split,near=z-d<(lite?86:135),sector=sectorKit(b.sector)
  for(const s of sides){
    const active=s===side,accent=s<0?ice:amber
    const tone=active||!side?accent:s<0?'#387d94':'#b97541'
    const extra=active&&remaining<=30
    const x=s*4.25,foot=s*8
    part(z,x,6.51,7.88,2.88,1.21,ink,tex.bulkhead)
    part(z-.73,x,6.55,7.28,2.46,.28,active||!side?white:'#b6c4d2',tex.fork)
    part(z-.83,x,5.2,7.82,extra?.33:.15,.33,tone)
    part(z,foot,3.54,.9,7.08,1.81,steel,tex.jacket)
    part(z-.94,foot,3.3,.28,5.41,.2,tone)
    if(!near)continue
    part(z,foot,1,1.48,2,2.6,ink,tex.vents)
    part(z-1.36,foot,1.45,1.19,.32,.18,tone)
    if(s<0){
      // Three chamfered sections round off the crown of the gallery.
      for(const q of sides){
        part(z-.55,x+q*3.17,8.17,1.92,.47,.77,steel,tex.metal,-q*.43)
        part(z-1,x+q*3.17,8.17,1.92,.14,.12,tone,0,-q*.43)
      }
      part(z-.57,x,8.55,4.76,.51,.89,steel,tex.jacket)
      part(z-1.06,x,8.57,4.76,.17,.13,tone)
      part(z-.76,-7.42,4.76,1.6,.68,.77,steel,tex.metal,.79)
    }else{
      part(z,8.58,5.1,.94,10.45,1.69,steel,tex.stripe,-.16)
      part(z,5.26,8.92,8.83,.87,1.5,ink,tex.grate,.15)
      part(z-.86,5.26,8.92,8.8,.24,.31,tone,0,.15)
      for(let k=0;k<3;k++)part(z-.95,8.64+k*.59,6.37, .25,2.8,.26,tone,0,-.31)
      if(motion){
        const u=(t%42)/42
        fx.mist(z-.7,9.3+u,2+u*3,1+u*3,2+u*3,u,'#ced4d9',.28*(1-u))
        for(let i=0;i<(lite?3:6);i++){
          const a=((t+7*i)%32)/32
          fx.spark(z-.69,8.76+1.7*a,5-a*a*4,.08,.51,.6-a,amber,.86*(1-a))
        }
      }
    }
    const gain=extra?.88:active?.58:.19
    fx.spread(z-1,x,5.17,8,.95,accent,gain)
    fx.spread(z-1,foot,3,.99,5.6,accent,gain)
    if(active)fx.deck(z-5,s*3,z+2,s*3,5,7,accent,gain*.58)
    part(z-.99,foot,4.6,1.04,.71,.12,white,tex.station+sector)
  }
}

export function branchEffects(b,d,side,gap,part,fx,t,lite,motion){
  if(!side||d<b.split||d>b.merge)return
  const sector=sectorKit(b.sector),reach=lite?64:100
  for(let j=Math.floor(d/8);j*8<d+reach;j++){
    const z=j*8+4,mid=side*gap(z)
    if(Math.abs(mid)<8.88)continue
    if(side<0){
      if(j%3)continue
      const color=sector===2?plasma:ice
      for(const s of sides){
        fx.spread(z-.44,mid+s*7.42,3.72,.88,3.61,color,.57)
        if(!lite||sector===2)fx.beam(z,mid+s*5.48,7.36,-s*1.27,.12,1.82,.38,color,.12)
      }
      if(sector===2){
        const gain=motion?.24+.09*Math.sin(t*.09-j):.21
        fx.spread(z,mid,7.31,8.1,1.31,ice,gain)
      }
    }else if(sector===0){
      // A separate commuter line well outside the playable lanes.
      if(j%6)continue
      const at=z+(motion?(t*.47)%48:10),x=mid+14
      if(at>=b.merge-b.exit)continue
      part(at,x,3.54,2.61,1.26,5.2,steel,tex.window)
      part(at,x,3.02,3.27,.46,6.11,ink,tex.jacket)
      for(const q of sides)fx.spread(at-3.1,x+q*1.13,3.43,2.1,.81,ice,.87)
    }else if(sector===1){
      if(j%4)continue
      fx.spread(z,mid+9,4.18,4,1.8,amber,.77)
      fx.spread(z,mid+10,.9,11,8,'#ff5411',.67)
      if(!motion)continue
      const u=(t+j*11)%56/56
      fx.mist(z,mid+9.1,1.5+u*4,2+u*4,3+u*4,.2,'#ffc595',.25*(1-u))
      for(let i=0;i<(lite?4:9);i++){
        const a=((t+17*i+j)%48)/48
        fx.spark(z-i*.34,mid+8.8+Math.sin(j+i*2)*a*1.82,4.16-6*a*a,.08,.54,.2*Math.sin(i),amber,1-a)
      }
    }else if(j%3===0){
      fx.spread(z,mid+10,3.6,3.5,6.3,plasma,.49)
      if(motion&&(t+j*4)%59<26){
        let x=mid+9.8
        for(let i=0;i<5;i++){
          const dx=mid+9.7+.66*Math.sin(j+i*4+Math.floor(t/3))-x
          fx.beam(z,x,8-i*1.27,dx,6.68-i*1.27,.21,.21,'#dbcaff',.96)
          x+=dx
        }
      }
    }
  }
}
