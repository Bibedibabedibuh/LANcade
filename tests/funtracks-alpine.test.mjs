import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {groundSampler,grassReach,meadows,landscape,valleyRandom} from '../app/public/funtracks/alpine-land.js'
import {fork,jump,landing,radius,guardRail,sample} from '../app/public/funtracks/alpine.js'
import {crash,recover} from '../app/games/funtracks/alpine-recovery.mjs'
import {alpineScenery} from '../app/public/funtracks/alpine-scenery.js'
import {trapOffset,trapMesh,trapCount,boards,bogSlot,rottenSpan,inBog,supportSlot} from '../app/public/funtracks/alpine-traps.js'
import {shortcutTraps} from '../app/games/funtracks/alpine-traps.mjs'
import {angle,main,bypass,branches,hazardNodes,hazard,traffic,snowLine,sectors,trailEdge,slideStart,slideNodes,springs,springStart,passEvent,cableway,position} from '../app/public/funtracks/alpine.js'

// Start the normal simulation at a known point, without adding test controls
// to the game or accepting a position over the network.
const host=new URL('../app/games/funtracks/alpine.mjs',import.meta.url).href
const hook=registerHooks({load(url,context,next){
  const module=next(url,context)
  if(url===host)module.source=module.source.toString()
    .replace('  const dynamic=', `  if(frame.pileup){
      for(const p of drivers){
        p.index=frame.pileup
        const road=sample(p.index)
        p.yaw=road.yaw
        crash(p,road.x,road.y,road.z)
      }
    }else Object.assign(drivers[0],frame.fixture)
    const dynamic=`)
    .replace('let ticks=0,','let ticks=200+frame.tick,')
    .replace('const reply=frame({cars,','const reply=frame({contact:drivers[0].lastContact,driver:drivers[0],cars,')
  return module
}})
const {launch,available}=await import('../app/games/funtracks/engine.mjs')
const {projectMotion}=await import(host)
hook.deregister()

const driveTest=available?test:test.skip
function drive(fixture,tick,obstacles,step){
  return new Promise((resolve,reject)=>{
    let n=0
    const stop=launch({track:7,models:[0],total:1,difficulty:1,lapCount:1,obstacles},Object.assign(frame=>{
      try{
        const key=step(new Int32Array(frame.poses.buffer),n++,frame)
        if(key===undefined){stop();resolve();return}
        assert.ok(n<1200,'did not reach merge')
        return ()=>Buffer.alloc(12,key)
      }catch(e){stop();reject(e);return}
    },{fixture,tick}),reject,0)
  })
}

test('Scenery height follows the rendered slope across cells and sector seams',()=>{
  const a=[-400,0,0],b=[400,80,0],c=[400,120,400],d=[-400,40,400]
  const ground=groundSampler([[[a,b,c]],[[a,c,d]]])
  assert.equal(ground(-400,0),0)
  assert.equal(ground(400,400),120)
  assert.equal(ground(0,200),60)
  assert.equal(ground(-200,300),50)
  assert.equal(ground(401,0),null)
})

test('Alpine cableway has two rigid cabins above the road and sits in a clearing',()=>{
  const {x,y,z}=main[cableway.node]
  const land=[[[[x-900,y,z-900],[x+2700,y,z-900],[x-900,y,z+2700]]]]
  const cabins=new Map()
  function box(f,x,y,z,w,h,d){
    for(const s of [-1,1]){
      const point=f(x+s*w,y+(s>0?h:0),z+s*d)
      if(!point.travel)continue
      assert.ok(point.every(Number.isFinite))
      assert.ok(point[1]>main[cableway.node].y+190)
      if(!cabins.has(point.travel))cabins.set(point.travel,point.center)
      assert.deepEqual(point.center,cabins.get(point.travel))
    }
  }
  const scene=alpineScenery(land,{box,post(){},classic:true})
  scene.span(cableway.node)
  assert.deepEqual([...cabins.keys()],[-1,1])
  for(const side of [-1,1]){
    const [x,,z]=position(main[cableway.node],side*cableway.halfSpan)
    assert.ok(scene.reserved(x,z))
  }
})

test('Paired timber markers are grounded outside the approach to the first fork',()=>{
  const land=landscape(valleyRandom())
  for(const classic of [true,false]){
    const posts=[]
    const scene=alpineScenery(land,{classic,tri(){},quad(){},box(f,x,y,z,w,h,d,m){
      if(m===5)posts.push({base:f(x,y,z),top:f(x,y+h,z),w})
    }})
    for(let i=fork-2;i<=fork;i++)scene.span(i)
    assert.equal(posts.length,2)
    for(const [j,{base:[x,y,z],top,w}] of posts.entries()){
      const road=main[fork-2+j],ground=scene.ground(x,z)
      assert.ok(ground!==null&&y<ground&&top[1]>ground+50)
      const side=(z-road.z)*road.dx-(x-road.x)*road.dz
      assert.ok(side+w < -radius)
    }
  }
})

test('Green valley, snowy peak and four shorter paths meet their approach grades',()=>{
  assert.ok(main[0].y<snowLine&&main.at(-1).y<snowLine)
  assert.ok(Math.max(...main.map(p=>p.y))>3800)
  assert.equal(branches.length,4)
  for(const {from,to} of branches){
    const length=path=>path.slice(from,to).reduce((s,p)=>s+p.len,0)
    assert.ok(length(bypass)<length(main))
    for(const i of [from,to]){
      assert.ok(Math.abs(main[i].y-bypass[i].y)<2)
      assert.ok(Math.abs(angle(main[i].yaw-bypass[i].yaw))<.32)
    }
    for(let i=from;i<=to;i++)for(const side of [-1,1])assert.ok(trailEdge(i,side).every(Number.isFinite))
  }
})

for(const [index,before,after] of [[198,0,4],[363,4,0]])driveTest('Alpine snow boundary at '+index+' changes axle by axle',async()=>{
  const states=[]
  let speed=100
  await drive({index,side:0,speed,yaw:main[index].yaw},0,false,(p,n,frame)=>{
    const {codes}=frame.contact
    states.push(codes.join(''))
    assert.ok(Math.abs(frame.cars[0].speed-speed)<10)
    speed=frame.cars[0].speed
    assert.equal(p[15]>>>8,0)
    assert.equal(p[7]&17,0)
    if(n===23)return
    return 4
  })
  assert.equal(states[0],String(before).repeat(4))
  assert.ok(states.includes([before,before,after,after].join('')),states.join(' '))
  assert.equal(states.at(-1),String(after).repeat(4))
})

driveTest('Alpine gravel on one side affects acceleration without switching the whole car',async()=>{
  const speeds=[]
  for(const side of [0,-123,123]){
    await drive({index:2,side,speed:0,yaw:main[2].yaw},0,false,(p,n,frame)=>{
      assert.deepEqual(frame.contact.codes,side<0?[1,0,0,1]:side>0?[0,1,1,0]:[0,0,0,0])
      if(n===20){speeds.push(frame.cars[0].speed);return}
      return 4
    })
  }
  assert.ok(speeds[1]<speeds[0]&&speeds[2]<speeds[0],speeds.join(' '))
  assert.ok(Math.abs(speeds[1]-speeds[2])<=1)
})

for(const {from,to} of branches)driveTest('Drive the path from '+from+' back onto the pass',async()=>{
  let inside=false,lastYaw=main[from].yaw
  const fixture={index:from-.05,side:-108,speed:155,yaw:main[from].yaw}
  await drive(fixture,0,false,(p,n,frame)=>{
    assert.ok(frame.contact.codes.every(code=>[0,1,4].includes(code)))
    assert.ok(Number.isFinite(frame.contact.pitch)&&Number.isFinite(frame.contact.roll))
    const i=p[23]*main.length/1000
    assert.equal(p[15]>>>8,0,'unexpected reset')
    if(i>to+2){
      assert.ok(inside)
      return
    }
    if(i>from+8&&i<to-5){
      const road=bypass[Math.round(i)]
      if(Math.hypot(p[1]-road.x,p[3]-road.z)<170)inside=true
    }
    // Release the key before the wheels have centred. The native car
    // keeps turning for several frames after a keyboard steering pulse.
    const target=bypass[Math.min(to,Math.round(i)+3)]
    const yaw=p[5]*Math.PI/1800
    const delta=angle(Math.atan2(target.z-p[3],target.x-p[1])-yaw-7*angle(yaw-lastYaw))
    lastYaw=yaw
    return 4|(Math.abs(delta)<.035?0:delta>0?2:1)
  })
})

for(const index of [21,124,315,445])driveTest('Late turn onto shortcut at '+index+' keeps speed and position',async()=>{
  const fixture={index:index+.02,side:-136,speed:150,yaw:main[index].yaw-.35}
  let prev
  await drive(fixture,0,false,(p,n,frame)=>{
    assert.equal(p[15]>>>8,0)
    assert.equal(p[7]&16,0)
    if(n===1)assert.ok(frame.cars[0].speed>140)
    if(prev)assert.ok(Math.hypot(p[1]-prev[1],p[3]-prev[3])<34)
    prev=p
    const i=p[23]*main.length/1000
    if(n===24){
        assert.equal((p[7]>>8)&255,index===315?4:1)
      const target=bypass[Math.round(i)]
      assert.ok(Math.hypot(target.x-p[1],target.z-p[3])<148)
      return
    }
    const target=bypass[Math.round(i)+2]
    const delta=angle(Math.atan2(target.z-p[3],target.x-p[1])-p[5]*Math.PI/1800)
    return 4|(Math.abs(delta)<.035?0:delta>0?2:1)
  })
})

test('Grass cuts are continuous, clear of guard rails and follow the rendered banks',()=>{
  const h=groundSampler(landscape(valleyRandom()))
  for(const [a,b,e] of meadows){
    for(let i=a+.25;i<b;i+=.25){
      assert.equal(guardRail(Math.floor(i),e,false),false)
      const road=sample(i),side=e*Math.max(radius-12,141+grassReach(i,e))
      assert.ok(road.len-road.turn*side>30)
      const [x,y,z]=position(road,side)
      assert.ok(Math.abs(h(x,z)-y)<15)
    }
  }
})

for(const [index,sign,angleOut,ticks] of [[85,1,.35,60],[544,-1,.54,40]])driveTest('Drive onto the grass and back at '+index,async()=>{
  let max=0,ground=false
  await drive({index,side:136*sign,speed:107,yaw:main[index].yaw+sign*angleOut},0,false,(p,n,frame)=>{
    const at=p[23]*main.length/1000
    const r=sample(at),side=sign*((p[3]-r.z)*r.dx-(p[1]-r.x)*r.dz)
    max=Math.max(max,side)
    if(side>204&&frame.contact.codes.every(c=>c===1))ground=true
    assert.equal(p[7]&145,0)
    assert.equal(p[15]>>>8,0)
    assert.ok(frame.cars[0].speed>40)
    if(n===ticks){
      assert.ok(ground,'maximum side '+max)
      assert.ok(side<150,'return to road '+side)
      return
    }
    return 4|(n>=11&&n<17?(sign>0?1:2):0)
  })
})

test('A blocked recovery waits until the lane is free and recharges the turbo',()=>{
  const p={laps:0,index:40,yaw:0,crashes:0,charge:12}
  crash(p,0,0,0)
  const other={...main[42]}
  for(let i=0;i<85;i++)recover(p,[p,other])
  assert.ok(p.recovery)
  other.x+=200
  recover(p,[p,other])
  assert.equal(p.recovery,null)
  assert.equal(p.charge,100)
  assert.equal(p.index,42)
})

driveTest('Twelve simultaneous bridge crashes return all drivers to the native race',async()=>{
  const total=12,landed=new Set()
  await new Promise((resolve,reject)=>{
    let tick=0
    const stop=launch({track:7,models:Array(total).fill(0),total,difficulty:1,lapCount:1,obstacles:false},
      Object.assign(frame=>{
        try{
          const poses=new Int32Array(frame.poses.buffer,frame.poses.byteOffset,frame.poses.length/4)
          for(let i=0;i<total;i++){
            const flags=poses[40*i+7]
            assert.equal(poses[40*i+15]>>>8,1,'repeat crash at tick '+tick+' in slot '+i)
            assert.equal(frame.cars[i].laps,0)
            if(!tick)assert.ok(flags&128)
            if(!(flags&129))landed.add(i)
          }
          if(landed.size===total){stop();resolve();return}
          assert.ok(++tick<=600,'drivers still blocked: '+(total-landed.size))
          // Use the normal course-following input as drivers regain control.
          return ()=>Buffer.alloc(total,32)
        }catch(e){stop();reject(e)}
      },{pileup:43.66,tick:0}),reject,0)
  })
})

for(const speed of [55,105,155])driveTest('Ramp trajectory and recovery at '+speed+' km/h',async()=>{
  const start=jump-.025
  let hit,air=false,positionAtHit,sounds=new Set()
  await drive({index:start,side:0,short:true,branch:branches[0],speed,yaw:bypass[jump].yaw},0,false,(p,n,frame)=>{
    const crashes=p[15]>>>8
    for(let k=40;k<p.length-8;k+=8)if(p[k]===-802)sounds.add(p[k+2])
    if(speed===155){
      assert.equal(crashes,0)
      if(n===70){assert.ok(air&&p[1]>bypass[landing].x&&!(p[7]&1));return}
    }else if(crashes){
      assert.equal(crashes,1)
      if(!hit){
        hit=n
        assert.ok(air&&p[1]>bypass[jump].x&&p[1]<bypass[landing].x)
        assert.ok(p[2]<bypass[landing].y)
        positionAtHit=[...p.slice(1,4)]
        assert.ok(p.includes(-300)&&sounds.has(36))
      }
      if(n-hit<=40)assert.deepEqual([...p.slice(1,4)],positionAtHit)
      if(n-hit===60)assert.ok(p.includes(-302)&&sounds.has(67)&&sounds.has(40))
      if(n-hit<80)assert.ok(p[31]&1)
      if(n-hit===80){
        assert.equal(p[31]&1,0)
        assert.equal(frame.cars[0].charge,100)
        assert.ok(p[23]>=jump*1000/main.length)
      }
      if(n-hit===125){assert.ok(!(p[7]&129)&&!p.includes(-302));return}
    }
    air||=!!(p[7]&1)
    assert.ok(n<220)
    return 4
  })
})

driveTest('Bridge rails reproduce original yaw response and signed exit speed on both sides',async()=>{
  // Model 0, coasting. Medians from two edges on each of tracks 0–6.
  // Yaw rate after two 72 Hz steps, longitudinal speed after four.
  const cases=[
    [90,45,-62.73,38.71],
    [150,30,-119.88,111.35],
    [210,65,-195.96,17.97],
    [150,90,0,-29.06]
  ]
  const rad=Math.PI/180
  for(const side of [-1,1]){
    const [x0,,z0]=position(main[53],side*radius)
    const [x1,,z1]=position(main[54],side*radius)
    const tangent=Math.atan2(z1-z0,x1-x0)
    for(const [speed,degrees,spin,exit] of cases){
      // Place the leading probe a quarter of one step inside the rail.
      const a=degrees*rad,yaw=tangent+side*a
      const reach=(Math.cos(a)*(side<0?20.9:19.8)+Math.sin(a)*39.6)*(1+speed/220)
      const d=reach+Math.sin(a)*speed/3.6*21.76/72/4
      const x=(x0+x1)/2+side*d*Math.sin(tangent),z=(z0+z1)/2-side*d*Math.cos(tangent)
      const point=projectMotion(53.5,false,null,x,z)
      const label=speed+' km/h, '+degrees+'°, side '+side
      await drive({...point,yaw,speed},0,false,(p,n,{driver})=>{
        if(!n)return 0
        if(n===1){
          assert.ok(p[7]&16,label+' missing impact')
          assert.ok(Math.abs(side*driver.yawRate/rad-spin)<9,label+' yaw rate')
          return 0
        }
        assert.ok(Math.abs(driver.speed-exit)<1,label+' exit speed '+driver.speed)
      })
    }
  }
})

driveTest('Grazing the viaduct keeps momentum and heading, a steeper strike gives a larger impulse',async()=>{
  const speeds=[]
  for(const angleIn of [.08,.22,.5,.91]){
    const yaw=main[32].yaw-angleIn
    await drive({index:32,side:-140,speed:150,yaw},0,false,(p,n,frame)=>{
      if(!n)return 4
      speeds.push(frame.cars[0].speed)
      assert.equal(!!(p[7]&16),angleIn>.08)
      assert.ok(Math.abs(angle(p[5]*Math.PI/1800-yaw))<.05)
      assert.equal(p[15]>>>8,0)
    })
  }
  assert.ok(speeds[0]>140&&speeds[3]<100)
  assert.ok(speeds.every((v,i)=>!i||v<speeds[i-1]),speeds.join(' '))
})

driveTest('The climb and descent allow all four wheels onto the inside bank without a wall hit',async()=>{
  for(const [index,sign] of [[16,1],[153,-1],[178,-1],[375,-1],[458,-1],[502,1]]){
    await drive({index,side:140*sign,speed:150,yaw:main[index].yaw+sign*.42},0,false,(p,n,frame)=>{
      assert.equal(p[7]&145,0)
      assert.equal(p[15]>>>8,0)
      if(n<14)return 4
      const road=sample(p[23]*main.length/1000)
      assert.ok(sign*((p[3]-road.z)*road.dx-(p[1]-road.x)*road.dz)>radius+15)
      assert.deepEqual(frame.contact.codes,[1,1,1,1])
    })
  }
})

driveTest('The waterfall edge permits a fall, the opposite rail stops a hard impact',async()=>{
  for(const sign of [-1,1]){
    let low=Infinity
    await drive({index:32,side:sign*140,speed:150,yaw:main[32].yaw+sign*.91},0,false,(p,n)=>{
      if(sign<0&&n===1){
        assert.equal(p[15]>>>8,0)
        assert.ok(p[7]&16)
        assert.ok((p[7]>>>16&1023)<115)
        return
      }
      low=Math.min(low,p[2])
      if(n===135){
        assert.ok(low<main[32].y-380)
        assert.equal(p[15]>>>8,1)
        assert.equal(p[31]&1,0)
        return
      }
      return 4
    })
  }
})

driveTest('Timber ramp launches fast cars on the left and leaves the right lane level',async()=>{
  for(const [speed,side] of [[38,-86],[152,-86],[152,76]]){
    let high=0,air=false
    await drive({index:50,side,speed,yaw:main[50].yaw},0,false,(p,n,frame)=>{
      high=Math.max(high,p[2]-main[51].y)
      air||=!!(p[7]&1)
      if(n===(speed>100?44:60)){
        assert.equal(air,speed>100&&side<0)
        assert.ok(side<0?high>60:high<20)
        assert.equal(p[7]&1,0)
        return
      }
      return speed>100||frame.cars[0].speed<38?4:0
    })
  }
})

const trapStart=(5+trapOffset)*8
const onTrail=(b,index,side,speed)=>({index,side,speed,short:true,branch:branches[b],yaw:sample(index,true).yaw})
function audible(p,id){
  for(let k=trapStart+trapCount*8;k<p.length;k+=8)if(p[k]===-802&&p[k+2]===id&&p[k+4]>0)return true
  return false
}

test('Shortcut planks share one break and reset across drivers',()=>{
  const sounds=[]
  const poses=new Int32Array(trapCount*8)
  const traps=shortcutTraps(poses,0,{sound:(...event)=>sounds.push(event)},true)
  const cross=(tick,side,along=.5)=>{
    const car={side,speed:140,lastContact:{codes:[1,1,1,1]}}
    traps.contact(car,tick,tick*28,rottenSpan+along,0,0)
    return car
  }
  for(let tick=0;tick<=93;tick++){
    traps.frame(tick,tick*28)
    if(tick===0||tick===4)assert.ok(!cross(tick,-60).drop)
    if(tick===32){
      assert.equal(poses[supportSlot*8],trapMesh+supportSlot)
      assert.ok(!cross(tick,-20,.045).drop)
      assert.equal(cross(tick,-20,.5).drop,1)
      assert.equal(cross(tick,-60).drop,1)
      assert.ok(!cross(tick,42).drop)
      assert.equal(sounds.length,2)
    }
  }
  assert.ok(!cross(93,-60).drop)
  assert.equal(sounds.length,3)
})

driveTest('Shortcut planks give way after crossing, reset and leave a safe lane',async()=>{
  for(const [enabled,side,speed] of [[false,-58,0],[true,59,0],[true,-58,146],[true,-58,0]]){
    const triggered=enabled&&side<0
    await drive(onTrail(0,rottenSpan+.2,side,speed),0,enabled,(p,n)=>{
      if(!n){
        assert.equal(p[trapStart],enabled?trapMesh:trapMesh+trapCount)
        assert.equal(audible(p,165),triggered)
      }
      if(n===12)assert.equal(audible(p,165),triggered)
      if(n===30)assert.equal(p[trapStart]===-1,triggered)
      if(n===35&&speed){
        assert.equal(p[15]>>>8,0)
        assert.ok(p[23]>rottenSpan*1000/main.length)
        return
      }
      if(n===95){
        assert.equal(p[trapStart],enabled?trapMesh:trapMesh+trapCount)
        assert.equal(p[15]>>>8,Number(triggered))
        if(!triggered)return
      }
      if(n===149){assert.equal(p[31]&1,0);return}
      return speed?4:0
    })
  }
})

for(const [branch,node,tick,slot,id,dir] of [[1,153,69,0,35,-1],[1,158,98,1,35,-1],[2,330,64,2,69,1]]){
  driveTest('Shortcut crossing '+node+' warns, pushes once and leaves room to dodge',async()=>{
    for(const [enabled,side,start] of [[false,0,tick],[true,0,tick-40],[true,85,tick],[true,0,tick]]){
      const collision=enabled&&!side&&start===tick
      await drive(onTrail(branch,node,side,105),start,enabled,(p,n,frame)=>{
        const k=trapStart+8*(boards+slot)
        if(!n){
          assert.equal(p[k]>=0,enabled)
          if(enabled)assert.equal(p[k+7]<0,start<tick)
          assert.equal(audible(p,id),collision)
          assert.equal(!!(p[31]&8),collision)
          assert.equal(frame.cars[0].speed<90,collision)
          if(!collision)return
        }
        if(n===6){
          const r=bypass[node]
          assert.ok(dir*((p[3]-r.z)*r.dx-(p[1]-r.x)*r.dz)>30)
          assert.equal(audible(p,id),false)
          assert.equal(p[15]>>>8,0)
          return
        }
        return 4
      })
    }
  })
}

test('Shortcut mud runs from verge to verge and stops before both dry joins',()=>{
  for(const [i,wet] of [[462,false],[465,true],[468,false]]){
    const a=trailEdge(i,-1),b=trailEdge(i,1)
    for(let j=0;j<=100;j++){
      const x=a[0]+(b[0]-a[0])*j/100,z=a[2]+(b[2]-a[2])*j/100
      assert.equal(inBog(x,z),wet)
    }
  }
})

driveTest('Shortcut bog slows both lanes on tyre contact and releases them on dry ground',async()=>{
  for(const [enabled,side,index,wheels] of [
    [false,-32,465,0],[true,85,465,4],[true,-85,465,4],
    [true,0,462.5,1],[true,0,463,2],[true,0,464,3],[true,0,465,4]
  ]){
    await drive(onTrail(3,index,side,112),0,enabled,(p,n,frame)=>{
      if(!n){
        assert.equal(p[trapStart+8*bogSlot],trapMesh+(enabled?bogSlot:trapCount+1))
        assert.equal(audible(p,18),enabled)
        assert.equal(frame.contact.codes.filter(c=>c===2).length,wheels)
        assert.equal(frame.cars[0].speed,[112,99,86,73,60][wheels])
        if(!enabled)return
      }
      if(p[31]&4)assert.equal(p[7]&8,0)
      if(n===52){
        assert.equal(p[31]&4,0)
        assert.ok(frame.cars[0].speed>62)
        return
      }
      return 4|64
    })
  }
})

driveTest('Tram destroys a stopped car even during contact cooldown',async()=>{
  const index=hazardNodes[2]
  await drive({index,side:0,speed:0,yaw:main[index].yaw,impact:3},82,true,p=>{
    assert.equal(p[15]>>>8,1)
    assert.equal(p[31]&1,1)
  })
})

for(const [id,index] of [...hazardNodes,...traffic.map(t=>t.start)].entries()){
  driveTest('Alpine hazard '+id+' collides, recovers and respects disabled obstacles',async()=>{
    const tick=id===0?39:id===1?156:id===2?82:0
    const side=id<3?hazard(id,tick*.028).offset:-76
    const fixture={index,side,speed:158,yaw:main[index].yaw}
    for(const enabled of [false,true])await drive(fixture,tick,enabled,(p,n,frame)=>{
      if(!n){
        assert.equal(p[(5+sectors+id)*8]>=0,enabled&&id<hazardNodes.length)
        if(id>=hazardNodes.length)assert.equal(p[(5+sectors+id)*8+7],Number(enabled))
        assert.equal(!!(p[7]&16),enabled)
        assert.equal(p[15]>>>8,Number(enabled&&id>=2))
        assert.equal(p[31]&3,enabled?(id<2?2:1):0)
        assert.equal(frame.cars[0].speed,enabled?(id<2?55:0):158)
        const camera=new Float32Array(frame.cameras.buffer)
        assert.deepEqual([...camera.slice(5,7)],[200,164])
        assert.ok(camera[1]-p[2]>=399&&camera[1]-p[2]<446)
        if(!enabled)return
      }
      if(n===80)assert.equal(p[31]&1,0)
      if(n===110){
        assert.ok(frame.cars[0].speed>0)
        if(id<hazardNodes.length)return
      }
      if(id>=hazardNodes.length){
        assert.equal(p[(5+sectors+id)*8]>=0,n>=143)
        if(n===144)return
      }
      return 4
    })
  })
}

for(const [id,index,side,tick] of [
  ...slideNodes.map((i,j)=>[slideStart+j,i,0,Math.round((6605+j*295)/28)]),
  ...springs.map(({node,side},j)=>[springStart+j,node,side,Math.round((1520+j*1140)/28)])
])driveTest('Pass event '+id+' warns, hits and clears only in the active lane',async()=>{
  const spring=id>=springStart
  const flag=p=>spring?p[7]&1:p[31]&2
  for(const [enabled,lane,start] of [[false,side,tick],[true,side,tick-50],[true,spring?-side:125,tick],[true,side,tick]]){
    const fixture={index,side:lane,speed:70,yaw:main[index].yaw}
    let peak=0
    await drive(fixture,start,enabled,(p,n)=>{
      const k=(5+sectors+id)*8
      assert.equal(p[k]>=0,enabled)
      assert.equal(p[k+7],passEvent(id,(start+n)*28).phase)
      if(!n){
        const hit=enabled&&lane===side&&start===tick
        assert.equal(!!flag(p),hit)
        if(!hit)return
      }
      if(spring)peak=Math.max(peak,p[2]-main[Math.round(p[23]*main.length/1000)].y)
      else if(n===65)assert.ok((p[7]>>>16&1023)<=62)
      if(n===(spring?47:99)){
        assert.equal(flag(p),0)
        if(spring)assert.ok(peak>125)
        assert.equal(p[15]>>>8,0)
        return
      }
      return 4
    })
  }
})

