import {sectors,slideStart,springStart,mobileCount,hazardNodes,traffic} from './alpine.js'
import {trapOffset,trapMesh,boards,crossings,deck} from './alpine-traps.js'
// Event emission uses simulation time. The number of puffs, track segments
// and sparks is independent of the display refresh rate.
const rad=Math.PI/1800
const haze=[.69,.67,.65],dust=[.78,.57,.34],snow=[.91,.96,1],spray=[.70,.92,1]
const flame=[1,.52,.11],ice=[.26,.84,1],spark=[1,.84,.33]
const MAX=512,MARKS=1800
const order=[0,1,2,2,1,3]
export const fxCapacity=(MAX+MARKS+12*12+320+200+80+48*25)*6*12
const snowTrack=[.34,.47,.61],dirtTrack=[.24,.12,.05],rubber=[.052,.042,.049]

// Keep emission order for alpha blending. The render loop compacts the live
// prefix in place and returns expired entries to the pool in the same pass.
export function effectPool(limit){
  const live=[],free=[]
  function take(){
    const item=live.length===limit?live.shift():free.pop()??{}
    live.push(item)
    return item
  }
  return {live,take,release:item=>free.push(item)}
}

export function raceEffects(track,weather=0,offset=0,palette,course=track){
  const puffs=effectPool(MAX),trails=effectPool(MARKS),lightsPool=effectPool(48)
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const particles=puffs.live,marks=trails.live,last=[],flashes=lightsPool.live,vans=[]
  function flash(x,y,z,time,life,radius,power,type='',owner=0){
    const f=lightsPool.take()
    f.x=x;f.y=y;f.z=z;f.time=time;f.life=life;f.radius=radius;f.power=power;f.owner=owner
    f.restore=type==='restore';f.pickup=type==='pickup';f.burst=type==='burst';f.bolt=type==='bolt'
  }
  let droplets
  function setPuddleColor(water){
    // A small palette of body, crest and reflected sky tones, shared by
    // the wheel mist and the simulation's individual ballistic drops.
    droplets=[.23,.38,.54].map(light=>water.map((c,i)=>c+([.79,.96,1][i]-c)*light))
  }
  setPuddleColor(course===0?[.19,.33,.34]:[.30,.56,.63])
  const batch=new Float32Array(fxCapacity)
  let cursor=0,seed=143,strike=-Infinity
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function tick(p,count,time,slot=0,players){
    let blast=0
    // Reserve room for the followed car regardless of grid order and draw rate.
    const budget={local:24,field:72,crash:70,ownCrash:26}
    for(const puff of particles)if(puff.group&&time-puff.time<puff.life)budget[puff.group]--
    function spawn(X,Y,Z,tint,size,life,vx,vy,vz,g,alpha,hot=false,group=null){
      if(group){
        if(budget[group]<=0)return
        budget[group]--
      }
      const p=puffs.take()
      p.group=group
      p.x=X;p.y=Y;p.z=Z;p.time=time;p.tint=tint;p.size=size;p.life=life
      p.vx=vx;p.vy=vy;p.vz=vz;p.g=g;p.alpha=alpha;p.hot=hot
    }
    function explode(x,y,z,native=false,own=false){
      const k=slot*40
      blast=Math.max(blast,1-Math.hypot(p[k+1]-x,p[k+3]-z)/950)
      flash(x,y+39,z,time,.88,420,2.6,'burst')
      const amount=reduced?.matches?8:native?26:36
      for(let j=0;j<amount;j++){
        const a=random()*Math.PI*2,v=random()*208
        const smoke=j%4===0,fire=!smoke&&j%3!==0
        spawn(x+Math.cos(a)*15,y+18,z+Math.sin(a)*15,
          smoke?[.19,.15,.17]:fire?(j%3===1?[1,.28,.015]:[1,.74,.06]):spark,
          smoke?17+random()*12:fire?17+random()*20:3,
          smoke?.88+random()*.46:.32+random()*.32,
          Math.sin(a)*v,random()*124+48,Math.cos(a)*v,smoke?45:310,smoke?(native?.22:.48):1,!smoke,own?'ownCrash':'crash')
      }
    }
    function restore(owner){
      flash(0,0,0,time,.56,258,1.75,'restore',owner)
    }
    if(course===7)for(let i=0;i<traffic.length;i++){
      const n=(5*count+sectors+hazardNodes.length+i)*8
      const prev=vans[i],visible=p[n]>=0,crashes=p[n+7]
      vans[i]={visible,crashes}
      if(!prev)continue
      if(prev.crashes!==crashes)explode(p[n+1],p[n+2],p[n+3])
      if(visible&&!prev.visible)restore(n)
    }
    // Native lightning lives for only a few simulation frames.
    if(course===0)for(let i=count*40;i<p.length-count*8;i+=8){
      if(p[i]<0||p[i+7]!==301)continue
      // One five-frame strike, not a stack of five superimposed lights.
      if(time-strike<.16)continue
      strike=time
      flash(p[i+1],p[i+2]+96,p[i+3],time,.14,530,1.75,'bolt')
    }
    for(let i=0;i<count;i++){
      if(players?.[i]?.outAt||players?.[i]?.withdrawn||players?.[i]?.dnf){last[i]=null;continue}
      const n=i*40,flags=p[n+7],speed=(flags>>16)&1023
      const x=p[n+1],y=p[n+2],z=p[n+3],a=rad*p[n+5],dx=Math.cos(a),dz=Math.sin(a)
      const crash=p[n+15]>>>8
      const nitro=players?.[i]?.nitro??0
      const prev=last[i],local=i===slot
      const recovering=!!(p[n+31]&1||flags&160||prev?.recovering&&(flags&1||p[n+31]&2))
      const now=last[i]={x,z,flags,speed,time,crash,nitro,recovering}
      if(!prev)continue
      // Counters survive skipped packets and never replay on reconnect.
      if(crash!==prev.crash)explode(x,y,z,recovering,local)
      if(prev.recovering&&!recovering)restore(n)
      if(local&&nitro>prev.nitro&&!reduced?.matches){
        flash(x,y+20,z,time,.36,202,1.6,'pickup')
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5,v=82+random()*100
          spawn(x+22*Math.cos(a),y+9,z+22*Math.sin(a),j%3?ice:spark,4+random()*4,.43,
            Math.cos(a)*v,65+random()*124,Math.sin(a)*v,380,1,true,'local')
        }
      }
      if(flags&128||time-prev.time>.17||Math.hypot(x-prev.x,z-prev.z)>280)continue
      const air=flags&1,skid=flags&2,brake=flags&4,boost=flags&8,hit=flags&16
      const landing=!air&&(prev.flags&1),surface=((flags>>8)&255)%10
      const wet=surface===6||course!==4&&!!(flags&32)
      const dirt=surface===1||surface===2||surface===5
      const powder=surface===4||surface===9||course===4&&!!(flags&32)
      const mud=course===7&&(p[n+31]&4)
      const color=mud?dirtTrack:wet?droplets[1]:powder?snow:dirt?dust:haze
      const rear=26,rx=x-rear*dx,rz=z-rear*dz
      const rise=-Math.sin(p[n+6]*rad)*Math.cos(p[n+4]*rad),slope=-Math.sin(p[n+4]*rad)
      const ry=y-rear*rise
      if(hit||(!air&&speed+35<prev.speed&&!(course===7&&(p[n+31]&12)))){
        if(!hit||!(prev.flags&16))flash(x+dx*25,y+18,z+dz*25,time,.24,115,.76)
        for(let j=0;j<12;j++){
          const side=(random()-.5)*35
          spawn(x+dx*25+side*dz,y+13,z+dz*25-side*dx,j%3?spark:flame,1.3+random()*2,.18+random()*.33,
            (random()-.5)*240,random()*154+20,(random()-.5)*240,510,1,true)
        }
      }
      if(((flags&32)&&!(prev.flags&32))||landing){
        for(let j=0;j<10;j++)spawn(x+(random()-.5)*48,y+4,z+(random()-.5)*42,color,9,.55,
          (random()-.5)*142,random()*67,(random()-.5)*142,130,.65)
      }
      if(flags&160)continue
      if(boost){
        const nearby=Math.hypot(x-p[slot*40+1],z-p[slot*40+3])<1000
        const amount=reduced?.matches?0:local?2:nearby?1:0
        for(let j=0;j<amount;j++)spawn(rx-6*dx,ry+8,rz-6*dz,j?ice:flame,j?5:9,.13+random()*.09,
          -dx*100+random()*30,random()*25,-dz*100+random()*30,0,.96,true,local?'local':'field')
      }else if(flags&64&&speed<85&&random()<.45){
        spawn(rx,ry+7,rz,haze,5,.42,-dx*27,28,-dz*27,0,.26)
      }
      if(air||speed<14)continue
      const dragging=skid||brake||prev.speed-speed>5
      for(const sign of [-1,1]){
        const side=sign*14,tx=rx-dz*side,tz=rz+dx*side,ty=ry+side*slope+1.3
        if(!wet){
          // Coalesce short segments on straights but retain the extra points in a slide.
          const prior=prev[sign]
          const long=powder||dirt||weather
          if(prior&&!dragging&&Math.hypot(tx-prior[0],tz-prior[2])<24)now[sign]=prior
          else{
            const pt=now[sign]=prior??[]
            if(prior){
              const m=trails.take()
              m.a??=[];m.b??=[]
              for(let j=0;j<5;j++)m.a[j]=prior[j]
              m.time=time;m.life=long?16:8
              m.tint=powder?snowTrack:dirt?dirtTrack:rubber
              m.alpha=dragging?.51:powder?.43:dirt?.36:weather?.23:.12
              pt[0]=tx;pt[1]=ty;pt[2]=tz;pt[3]=dz*2.7;pt[4]=-dx*2.7
              for(let j=0;j<5;j++)m.b[j]=pt[j]
            }else pt.push(tx,ty,tz,dz*2.7,-dx*2.7)
          }
        }
        if(mud){
          const v=side*(2+random()*3)
          spawn(tx,ty+3,tz,color,3+random()*3,.37,-dx*47-dz*v,64+random()*44,-dz*47+dx*v,530,.91)
        }else if((dragging||dirt||wet||powder)&&random()<(dragging?.85:.4)){
          const v=side*(1+random()*2)
          spawn(tx,ty+3,tz,color,wet?6:9,.32+random()*.32,-dx*24-dz*v,wet?70:22+random()*25,-dz*24+dx*v,wet?230:22,dragging?.53:.35)
        }
      }
    }
    for(const f of flashes)if(f.restore&&time-f.time<f.life){
      const n=f.owner
      f.x=p[n+1];f.y=p[n+2]+23;f.z=p[n+3]
    }
    return blast
  }

  function vertex(x,y,z,u,v,type,w,h,color,alpha){
    batch[cursor++]=x;batch[cursor++]=y;batch[cursor++]=z
    batch[cursor++]=u;batch[cursor++]=v;batch[cursor++]=type
    batch[cursor++]=w;batch[cursor++]=h
    batch[cursor++]=color[0];batch[cursor++]=color[1];batch[cursor++]=color[2];batch[cursor++]=alpha
  }
  function sprite(x,y,z,r,color,alpha,type=-3,lean=0){
    for(const k of order){
      const u=(k&1)*2-1,v=(k&2)-1
      vertex(x,y,z,u,v,type,(u+lean*v)*r,v*r,color,alpha)
    }
  }
  // The host updates the 200 native world slots in place. Negative mesh
  // numbers below -1 carry changing sprite bounds, not static mesh IDs.
  function nativeEffects(p,count,offset,palette){
    for(let i=40*count;i<p.length-8*count;i+=8){
      const id=p[i]
      if(course===6&&id>=0&&p[i+7]===354)sprite(p[i+1],p[i+2]+80,p[i+3],20,[1,.85,.47],.62,-4)
      if(id>=-1||id<=-800)continue
      const x=p[i+1],y=p[i+2],z=p[i+3],a=p[i+4],b=p[i+5],c=p[i+6],d=p[i+7]
      if(id===-302){
        // Native type 11. Rotate the animated local X offset just like a
        // vehicle mesh. Each of the ten vertices has its own orbit.
        const sx=Math.sin(a*rad),sy=Math.sin(b*rad),cy=Math.cos(b*rad)
        const sr=Math.sin(c*rad),cr=Math.cos(c*rad)
        sprite(x+d*(cy*cr+sr*sx*sy),y-d*sr*Math.cos(a*rad),z+d*(sy*cr-sx*cy*sr),15,[.13,.56,1],1,-5)
      }else if(id===-301){
        // Surface spray (type 8) and lightning sparks (type 2) share a slot format.
        if(d===8){
          const slot=i/8
          sprite(x,y,z,1.65+(slot%5)*.36,droplets[slot%3],.66+.055*(slot%4),-6,(slot%7-3)*.24)
        }
        else sprite(x,y,z,2,spark,.95,-4)
      }else if(id===-300){
        const j=d*3,tint=palette?[palette[j]/255,palette[j+1]/255,palette[j+2]/255]:haze
        const ca=Math.cos(a*rad),sa=Math.sin(a*rad),cb=Math.cos(b*rad),sb=Math.sin(b*rad)
        const cc=Math.cos(c*rad),sc=Math.sin(c*rad)
        for(const [u,v] of [[11,0],[-7,-6],[-7,6]]){
          const h=u*cc,l=u*sc*sa+v*ca
          vertex(x+h*cb-l*sb,y+u*sc*ca-v*sa,z+h*sb+l*cb,0,0,-2,0,0,tint,1)
        }
      }else{
        const wall=id<=-512,layer=offset-id-(wall?512:2)
        const u=(a&511),v=a>>9,U=b&511,V=b>>9
        const w=Math.abs(U-u)*c/(2*65536*160),h=Math.abs(V-v)*d/(2*65536*100)
        for(const k of order){
          const s=k&1,r=k>>1,tu=(s?U-.5:u+.5)/256,tv=(r?V-.5:v+.5)/256
          if(wall){
            const ax=c<<16>>16,az=c>>16,bx=d<<16>>16,bz=d>>16
            const dx=r?ax:bx,dz=r?az:bz
            vertex(x+(s&&bx?-dx:dx),y+(r?0:300),z+(s&&bz?-dz:dz),tu,tv,layer,0,0,[0,19,0],0)
          }else vertex(x,y,z,tu,tv,layer,s?w:-w,r?-h:h,[0,7,0],0)
        }
      }
    }
  }
  function build(poses,count,time,slot=0,night=+(track===6),players,lamps,view){
    cursor=0
    if(lamps&&night>0)for(const {x,y,z,front} of lamps){
      sprite(x,y,z,front?10:7,front?[1,.92,.72]:[1,.045,.009],night*(front?.92:.82),-4)
    }
    for(const f of flashes){
      if(!f.restore&&!f.burst)continue
      // The shock ring dissipates before the light from the burning debris.
      const t=(time-f.time)/(f.burst ? .495 : f.life)
      if(t<0||t>=1||reduced?.matches)continue
      const radius=f.restore?58-17*t:172*(1-(1-t)**3)
      const alpha=f.restore?Math.sin(t*Math.PI):Math.max(0,1-t*2)
      if(!alpha)continue
      sprite(f.x,f.y,f.z,85*(1-t),f.restore?ice:flame,alpha,-4)
      for(let j=0;j<24;j++){
        const a=j*Math.PI/12+t*3
        const h=f.restore?-20:-22+t*36
        sprite(f.x+radius*Math.cos(a),f.y+h,f.z+radius*Math.sin(a),f.restore?7:13,
          f.restore?(j%3?ice:snow):spark,alpha,f.restore?-5:-4)
      }
    }
    if(course===7&&!reduced?.matches){
      const k=(5*count+trapOffset)*8,age=poses[k+7]
      if(poses[k]===trapMesh&&age>0&&age<360){
        const t=age/360
        for(let i=0;i<13;i++){
          const a=i*2.4,r=22+58*t
          sprite(deck[0]+r*Math.cos(a),deck[1]+t*(103+i*5-166*t),deck[2]+r*Math.sin(a),
            3+i%3,i%2?dust:dirtTrack,1-t,-6,Math.sin(a+t*7))
        }
      }
    }
    if(course===7&&!reduced?.matches)for(const [i,{snow:slide}] of crossings.entries()){
      const n=(5*count+trapOffset+boards+i)*8
      if(poses[n]!==trapMesh+boards+i)continue
      const x=poses[n+1],y=poses[n+2],z=poses[n+3],ms=poses[n+7]
      if(Math.hypot(x-poses[slot*40+1],z-poses[slot*40+3])>1750)continue
      const warning=ms<0
      for(let j=0;j<(warning?5:slide?15:7);j++){
        const f=((ms+1000)*.002+j*.618)%1,a=j*2.4+i
        const d=(slide?67:44)*(.4+f)
        sprite(x+d*Math.cos(a),y-13+f*(slide?86:44),z+d*Math.sin(a),
          (warning?9:slide?24:11)*(1+f),slide?snow:dust,(slide?.82:.55)*(1-f))
      }
    }
    if(course===7)for(let id=slideStart;id<mobileCount;id++){
      const n=(5*count+sectors+id)*8
      if(!(poses[n]>=0))continue
      const x=poses[n+1],y=poses[n+2],z=poses[n+3],ms=poses[n+7]
      if(id<springStart){
        if(ms<0||ms>2110)continue
        for(let j=0;j<7;j++){
          const f=(ms*.002+j*.618)%1
          sprite(x+Math.sin(j)*f*56,y-21+f*62,z+Math.cos(j)*f*56,17+f*35,snow,.73*(1-f))
        }
      }else if(ms>=-950&&ms<1410){
        const power=Math.max(0,Math.min(1,ms/140,(1410-ms)/270))
        for(let j=0;j<24;j++){
          const f=(ms*.0014+2+j*.618)%1,a=j*2.4,r=f*(20+power*37)
          sprite(x+Math.sin(a)*r,y+f*(46+218*power),z+Math.cos(a)*r,
            11+f*17+power*9,j%2?spray:snow,(.26+power*.65)*(1-f))
        }
      }
    }
    if(course===5&&Math.hypot(poses[slot*40+1]-27445,poses[slot*40+3]-23730)<3200){
      // Embers emerge from the original vent inside the raised crater rim.
      for(let j=0;j<56;j++){
        const f=(time*(.34+.041*(j%5))+j*.618)%1,a=j*2.4
        const r=30+f*(120+j*3),h=620+f*(790-j*6)-350*f*f
        sprite(27445+Math.cos(a)*r,h,23730+Math.sin(a)*r,
          j%4?3+j%5:62+f*72,j%4?flame:[.31,.24,.25],(j%4?.94:.26)*(1-f),j%4?-4:-3)
      }
      sprite(27445,774,23730,246,[1,.27,.03],.43+.06*Math.sin(time*4))
    }
    let retained=0
    for(const m of marks){
      if(time-m.time>=m.life){trails.release(m);continue}
      marks[retained++]=m
      if(m.time>time)continue
      // Test both ends against the same clip plane, with room for tyre
      // width. Keep the segment alive for a rear view or a camera cut.
      if(view&&outside(view,m.a,m.b))continue
      const opacity=m.alpha*Math.min(1,(m.life-time+m.time)*.5)
      for(const k of order){
        const p=(k&2)?m.b:m.a,sign=(k&1)?1:-1
        vertex(p[0]+sign*p[3],p[1],p[2]+sign*p[4],sign,k>>1,-2,0,0,m.tint,opacity)
      }
    }
    marks.length=retained
    let keep=0
    for(const p of particles){
      const t=time-p.time
      if(t>=p.life){puffs.release(p);continue}
      particles[keep++]=p
      if(t<0)continue
      const fraction=t/p.life
      sprite(p.x+t*p.vx,p.y+t*(p.vy-t*p.g*.5),p.z+t*p.vz,p.size*(p.hot?1:1+fraction*1.7),
        p.tint,p.alpha*(1-fraction),p.hot?-4:-3)
    }
    particles.length=keep
    for(let i=0;i<count;i++){
      if(players?.[i]?.outAt||players?.[i]?.withdrawn||players?.[i]?.dnf)continue
      const n=i*40,x=poses[n+1],y=poses[n+2],z=poses[n+3],flags=poses[n+7]|0
      const a=poses[n+5]*rad,dx=Math.cos(a),dz=Math.sin(a),s=-Math.sin(poses[n+6]*rad)*Math.cos(poses[n+4]*rad)
      if(flags&160)continue
      for(const side of [-12,12]){
        if(night>0)sprite(x+34*dx-dz*side,y+12+s*34,z+34*dz+dx*side,8,[1,.91,.67],.84*night,-4)
        if(flags&4||night>0)sprite(x-31*dx-dz*side,y+11-s*31,z-31*dz+dx*side,flags&4?9:5,[1,.09,.02],flags&4?.98:.64*night,-4)
      }
      if(flags&8)sprite(x-35*dx,y+9-s*35,z-35*dz,14,ice,.87,-4)
      if((flags>>>26)===3){
        const pulse=Math.sin(time*23)>0
        sprite(x,y+33,z,10,pulse?[.18,.56,1]:[1,.12,.08],.85,-4)
      }
    }
    nativeEffects(poses,count,offset,palette)
    if(weather){
      // A periodic world-space volume follows the selected car. Drops wrap
      // outside the near view, including when a spectator changes cameras.
      const k=slot*40,centerX=poses[k+1],centerZ=poses[k+3],y=poses[k+2]
      const wrap=(v,m)=>v-Math.floor(v/m)*m
      const sand=weather===3,flakes=weather===2
      for(let j=0;j<320;j++){
        const phase=j*139.31
        const x=centerX+wrap(phase+time*(sand?215:38)+Math.sin(time*2+j)*9-centerX+500,1000)-500
        const z=centerZ+wrap(j*j*67.7+time*24-centerZ+500,1000)-500
        const h=wrap(j*79.23-time*(sand?14:flakes?55:445)-y,500)
        if(sand)sprite(x,y+h,z,29,dust,.25)
        else if(flakes)sprite(x,y+h,z,2.4,snow,.78)
        else for(const q of order){
          const u=(q&1)*2-1,v=(q&2)-1
          vertex(x,y+h,z,u,v,-3,u*.73+v*1.1,v*10,spray,.45)
        }
      }
    }
    return batch.subarray(0,cursor)
  }
  // Keep the flash anchored to the impact point even after the car resets.
  function lights(u,time,x,y,z){
    let keep=0
    const phase=Math.floor((time-strike)/.028+.0001)
    u[71]=[.4,.8,.4,0,-.5,-.5][phase]??0
    const visible=[]
    for(const f of flashes){
      const age=(time-f.time)/f.life
      if(age>=1){lightsPool.release(f);continue}
      flashes[keep++]=f
      if(age<0)continue
      const d=(x-f.x)**2+(y-f.y)**2+(z-f.z)**2
      if(d>=1800**2)continue
      let power=f.power*(f.restore?Math.sin(age*Math.PI):(1-age)**2)
      if(f.burst){
        // One slot per explosion. The white-hot core cools into rising amber
        // light, independent of the camera and of the driver's respawn.
        const night=u[19],core=Math.max(0,1-age*6)**2
        const rise=1-(1-age)**3
        const radius=f.radius+night*120+rise*65
        power*=reduced?.matches ? .64 : 1+.68*night+.55*core
        visible.push({...f,y:f.y+rise*42,radius,power,priority:power*radius/(d+10000),
          green:.52-.28*age+.30*core,blue:.085*(1-age)+.37*core,haze:reduced?.matches?0:68+rise*44})
      }else visible.push({...f,power,priority:power*f.radius/(d+10000)})
    }
    flashes.length=keep
    visible.sort((a,b)=>b.priority-a.priority)
    u.fill(0,288,352)
    for(let i=0;i<Math.min(8,visible.length);i++){
      const f=visible[i]
      const cool=f.restore||f.pickup
      const green=f.green??(cool ? .8 : f.bolt ? 1.17 : .74)
      const blue=f.blue??(cool ? 1.3 : f.bolt ? 1.63 : .14)
      u.set([f.x,f.y,f.z,f.radius,f.power*(cool ? .15 : 1),f.power*green,f.power*blue,f.haze??0],288+8*i)
    }
  }
  return {tick,build,lights,setPuddleColor,get markCount(){return marks.length}}
}

function outside(view,a,b){
  const x=a[0]-view.x,y=a[1]-view.y,z=a[2]-view.z
  const u=b[0]-view.x,v=b[1]-view.y,w=b[2]-view.z
  const depth=view.rows[2]
  const da=x*depth[0]+y*depth[1]+z*depth[2]+depth[3]+12
  const db=u*depth[0]+v*depth[1]+w*depth[2]+depth[3]+12
  if(da<8&&db<8)return true
  for(let i=0;i<2;i++){
    const r=view.rows[i]
    const p=x*r[0]+y*r[1]+z*r[2],q=u*r[0]+v*r[1]+w*r[2]
    if((p>da&&q>db)||(p< -da&&q< -db))return true
  }
  return false
}
