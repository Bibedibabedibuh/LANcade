import {nitroField,alpineBottles} from './nitro.mjs'
import {main,bypass,sample,position,angle,count,sectors,meshBase,jump,landing,radius,hazard,hazardNodes,branches,branchAt,trailWidth,bridge,traffic,oncoming,slideStart,springStart,passEvent,mobileCount,guardRail,openDeck,rampRise,timberLip} from '../../public/funtracks/alpine.js'
import {trailHeight,grassReach} from '../../public/funtracks/alpine-land.js'
import {wheelContacts,grassHeight,prepareValley,inputStride,motionStride,writeBarriers} from './alpine-contact.mjs'
import {crash,recover,recoveryPose,recoveryEffects,recoverySlots} from './alpine-recovery.mjs'
import {draftStep} from './draft.mjs'
import {trapCount,trapOffset} from '../../public/funtracks/alpine-traps.js'
import {shortcutTraps} from './alpine-traps.mjs'

const dt=.028,deg=1800/Math.PI,empty=Buffer.alloc(0)
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
const tops=[158,179,156,182,174,151,154,166,155,185,194]
const clearance=[7,9,9,8,8,10,16,7,10,9,6]
// The native loader registers the grid before the first track object. Retain
// only its car meshes and the indexed pages referenced by those meshes.
function gridData(s,n){
  const words=new Int32Array(s.meshes.buffer,s.meshes.byteOffset,s.meshes.length/4)
  const base=new Int32Array(s.poses.buffer,s.poses.byteOffset,s.poses.length/4)
  const ids=Array.from({length:n},(_,i)=>[0,8,16,24,32].map(k=>base[i*40+k]).concat(base[base.length-8*n+i*8]))
  const sizes=[0,3,3,0,0,0,0,9,9,0,0,4,4,6,0,5,5,11,11,11,5,11,11,11]
  let end=0,pages=0
  for(let id=0;id<=Math.max(...ids.flat());id++){
    const len=words[end],first=end+1
    if(!len||first+len>words.length)throw Error('Missing Alpine grid mesh')
    let k=first+2+3*words[first]
    for(let i=0;i<words[first+1];i++){
      const code=words[k]&255,size=sizes[code]
      if(size===11||code===7||code===8)pages=Math.max(pages,words[k+(size===11?10:6)]+1)
      k+=size
    }
    end=first+len
  }
  return {ids,meshes:s.meshes.subarray(0,end*4),pages:s.pages.subarray(0,pages*4)}
}

// The two paths cover different distances per node. At an open junction,
// project the car onto the other path before treating the shoulder as a wall.
function laneLimit(index,short,branch,side){
  return short?trailWidth(index,branch)-24:radius-34+grassReach(index,Math.sign(side))
}
function crossing(index,side,short,branch){
  if(!branch||side*branch.side*(short?-1:1)<=0)return
  const [x,y,z]=position(sample(index,short),side)
  const path=short?main:bypass
  const along=r=>(x-r.x)*r.dx+(z-r.z)*r.dz
  const entering=index<(branch.from+branch.to)/2
  const start=entering?branch.from:branch.to-20
  if(index<start||index>start+20)return
  for(let i=start;i<start+20;i++){
    const a=along(path[i]),b=along(path[i+1])
    if(a<0||b>0||a===b)continue
    const next=i+a/(a-b)
    if(bridge(Math.floor(short?next:index)))return
    const road=sample(next,!short)
    const offset=(z-road.z)*road.dx-(x-road.x)*road.dz
    // At the last shared section the car can straddle the join. Include
    // the shoulder under its wheels, then ease it onto the narrower track.
    const limit=short?radius-34:trailWidth(next,branch)+Math.max(0,radius-Math.abs(side))
    if(Math.abs(y-road.y)<32&&Math.abs(offset)<=limit)
      return {index:next,side:offset,road}
  }
}

// Invert position(sample(index), side) locally. The centreline is linear
// between nodes but its normal rotates. Integrating lane coordinates instead
// of the car's world position causes a lateral pull in tight bends.
export function projectMotion(index,short,branch,x,z){
  let at=index
  for(let n=0;n<6;n++){
    const r=sample(at,short)
    const side=(z-r.z)*r.dx-(x-r.x)*r.dz
    const along=(x-r.x)*r.dx+(z-r.z)*r.dz
    if(Math.abs(along)<1e-7)return {index:at,side}
    const path=short?bypass:main,i=(Math.floor(at)%count+count)%count
    const a=path[i],b=path[(i+1)%count]
    const span=(b.x-a.x)*r.dx+(b.z-a.z)*r.dz-side*r.turn
    const next=at+along/Math.max(24,span)
    // Outside a branch the next sample belongs to a different road.
    if(short){
      const local=next-Math.floor(index/count)*count
      if(local>=branch.to||local<branch.from)return {index:next,side}
    }
    at=next
  }
  const r=sample(at,short)
  return {index:at,side:(z-r.z)*r.dx-(x-r.x)*r.dz}
}

function chaseCamera(p,y){
  const c=p.cam
  c.tilt+=p.recovery?(150-c.tilt)/30:-.02*c.tilt
  return [p.x+(c.x??-200*Math.cos(p.yaw)),Math.max(y+200,c.height??y+400),
    p.z+(c.z??-200*Math.sin(p.yaw)),(c.pitch??420)+c.tilt,c.view??900-p.yaw*deg,200,164,25]
}


export function alpineRace(s,{models,total,botLevels,lapCount,obstacles,slipstream,boostMode},frame,fail,interval,advance){
  // Build once before the race clock starts, never on a driver's first grass cut.
  prepareValley()
  const nitro=boostMode==='expanded'?nitroField(alpineBottles()):null
  let previousKeys=Buffer.alloc(12)
  const grid=gridData(s,total),wake=Buffer.alloc(12)
  grid.pages=s.atlas.pack(grid.pages,true)
  const route=Buffer.from(Int32Array.from(main.flatMap(({x,z},i)=>[x,z,bypass[i].x,bypass[i].z])).buffer)
  const drivers=s.cars.map(({model,corners},i)=>({
    model,corners,i,index:-(90+Math.floor(i/2)*113)/main.at(-1).len,side:i%2?54:-54,
    speed:0,yaw:0,cam:{tilt:0},auto:i>=models.length,charge:100,boost:0,
    laps:0,rank:i+1,place:0,crashes:0,impact:0,flat:0,lift:0
  }))
  const dynamic=total*5+sectors
  const vans=traffic.map(()=>({ready:0,crashes:0}))
  const trapBase=total*5+trapOffset,firstEffect=trapBase+trapCount
  const poses=new Int32Array((firstEffect+recoverySlots(total)+total)*8)
  const effects=recoveryEffects(poses,firstEffect,total)
  const traps=shortcutTraps(poses,trapBase,effects,obstacles)
  for(let j=0;j<sectors;j++)poses[(total*5+j)*8]=meshBase+j
  poses[(dynamic+mobileCount)*8]=meshBase+2*sectors+mobileCount
  const cameras=new Float32Array(total*8)
  let ticks=0,elapsed=0,places=0,closed=false,timer,deadline=performance.now()
  function stop(){closed=true;if(interval)clearTimeout(timer);else clearImmediate(timer)}
  const input=new Float64Array(total*inputStride)
  const ground=new Float64Array(total*9)
  function probe(query){
    for(const p of drivers){
      const k=4*p.i
      const hit=wheelContacts(p,query[k],query[k+1],p.ground,obstacles,query[k+2],query[k+3],p.rails)
      ground.set(hit.heights,9*p.i)
      ground.set(hit.codes,9*p.i+4)
      ground[9*p.i+8]=hit.probeMode
    }
    return ground
  }
  function prepare(p,key){
    const road=sample(p.index,p.short)
    const airborne=!!(p.flight||p.lift||p.leap||p.descent)
    const disabled=p.recovery||p.out||p.place||p.drop
    if(p.auto||key&32){
      // Humans on autopilot use the regular middle setting.
      const level=botLevels[p.i-models.length]??1
      const lane=((p.i%4)-1.5)*53+13*Math.sin(p.index*.12+p.i)
      const bend=angle(sample(p.index+2,p.short).yaw-road.yaw)
      const target=(.78+level*.064+(p.i%4)*.005)*(166+(tops[p.model]-166)*.33)-Math.min(49,Math.abs(bend)*(95-15*level))
      const steer=angle(road.yaw+bend*(.72+.07*level)+clamp((lane-p.side)/325,-.46,.46)-p.yaw-(p.yawRate||0)*.20)
      key=(key&48)|(p.speed<target?4:p.speed>target+10?8:0)|(Math.abs(steer)<.06?0:steer>0?2:1)
      if(p.charge>=99&&Math.abs(bend)<.09+.04*level&&p.index>5)key|=64
    }
    if(p.flat||airborne||p.mud)key&=~64
    if(p.mud&&ticks%(p.mud>2?3:2))key&=~3
    // Native step flags: reset, realign, airborne, cancel turbo, flattened.
    // The high byte carries the slipstream strength.
    const offset=p.i*inputStride
    const edges=disabled||airborne?0:writeBarriers(p,input,offset+9)
    p.rails=edges?input.subarray(offset+9,offset+9+4*edges):null
    const flags=(disabled?1:0)|(p.realign?2:0)|(airborne?4:0)|(!p.boost?8:0)|(p.flat?16:0)|(wake[p.i]<<8)|(edges<<16)
    p.realign=false
    input.set([disabled?0:key,p.yaw,p.speed,road.yaw,p.charge,flags,p.x,p.y,p.z],offset)
    p.key=key
  }
  function update(p,motion){
    const key=p.key
    const {i}=p
    const n=i*motionStride
    p.pitch=motion[n+10]
    p.roll=motion[n+11]
    p.cam.x=motion[n+12]
    p.cam.z=motion[n+13]
    p.cam.height=motion[n+14]
    p.cam.pitch=motion[n+15]
    p.cam.view=motion[n+16]
    p.suspension=motion[n+17]
    p.airborne=!!motion[n+18]
    if(key&32)p.auto=true
    p.out=!!(key&16)
    if(p.out||p.place)return
    if(p.recovery){recover(p,drivers);return}
    if(p.drop){
      if(!p.short)p.side+=5
      p.drop++
      return
    }
    if(p.descent&&++p.descent>23)p.descent=0
    if(p.flat>0)p.flat--
    if(p.lift>0)p.lift--
    const local=p.index-p.laps*count
    const auto=p.auto
    const dx=motion[n],dz=motion[n+1]
    p.yaw=motion[n+2]
    p.speed=motion[n+3]
    if(p.flat)p.speed=Math.min(p.speed,tops[p.model]*.39)
    p.charge=motion[n+4]
    p.boost=motion[n+5]
    p.skid=!!motion[n+6]
    p.rpm=motion[n+7]
    p.yawRate=motion[n+8]
    const impact=motion[n+9]
    if(impact>5){
      if(!p.impact)effects.sound(ticks,p.x,p.z,35,Math.min(65536,(impact-5)*2500),22000)
      p.impact=3
    }
    // Project the integrated displacement, including lateral tyre slip,
    // onto the current lane. Only a landing or contact changes momentum.
    const projected=projectMotion(p.index,p.short,p.branch,p.x+dx,p.z+dz)
    p.side=projected.side
    if(p.shove){
      p.side+=p.shove
      p.shove=Math.abs(p.shove)<.5?0:p.shove*.86
    }
    let step=projected.index-p.index
    if(!p.short){
      const branch=branches.find(b=>local<b.from&&local+step>=b.from)
      if(branch&&!auto&&p.side*branch.side>70){
        p.branch=branch
        p.short=true
        p.side-=branch.side*106
      }
    }
    // Measure the exact fraction of the tick spent beyond the lip. Test
    // the trajectory at the far edge, not a nominal minimum launch speed.
    if(p.short&&local<jump&&local+step>=jump)p.flight={time:-dt*(jump-local)/step,speed:p.speed}
    if(p.flight){
      const f=p.flight
      f.time+=dt
      const height=t=>bypass[jump].y+1.31*f.speed*t-222*t*t
      f.y=height(f.time)
      if(local<landing&&local+step>=landing){
        const edgeY=height(f.time-dt*(local+step-landing)/step)
        if(edgeY<bypass[landing].y){
          f.missed=true
          f.y=edgeY
          step=landing-local
        }
      }
      if(local+step<landing&&f.y<bypass[landing].y-110)f.missed=true
      if(!f.missed&&local+step>=landing&&f.y<=sample(local+step,true).y)p.flight=null
    }
    const changing=p.short&&(local+step>=p.branch.to||local+step<p.branch.from)
    if(changing){
      p.side=clamp(p.side+p.branch.side*106,-132,132)
      p.short=false
    }
    const node=Math.floor(local+step)
    const edge=laneLimit(local+step,p.short,p.branch,p.side)
    if(!p.short&&openDeck(node)&&p.side>0){
      if(p.side>radius){p.drop=1;p.speed=p.boost=0}
    }else if(p.joining&&p.short&&p.side>edge){
      p.side=Math.max(edge,p.side-12)
      p.joining--
    }else if(Math.abs(p.side)>edge){
      const branch=branchAt(local+step)
      const lane=!auto&&!p.flight&&!changing&&crossing(local+step,p.side,p.short,branch)
      if(lane){
        p.short=!p.short
        p.branch=branch
        p.side=lane.side
        step=lane.index-local
        p.joining=p.short&&p.side>laneLimit(lane.index,true,branch)?6:0
      }else{
        const sign=Math.sign(p.side)
        if(guardRail(node,sign,p.short)){
          // The native substeps already resolved the contact. Only keep
          // the centre inside at a rail endpoint or after a hard landing.
          const width=p.short?trailWidth(local+step,p.branch):radius
          p.side=sign*Math.min(Math.abs(p.side),width-4)
        }else{
          // Limit the centre to authored terrain without overwriting the
          // native steering angle, yaw rate or lateral velocity.
          const bank=p.short?edge:Math.max(edge,radius-12)
          if(Math.abs(p.side)>bank)p.side=sign*bank
        }
      }
    }else p.joining=0
    if(!p.short&&local<timberLip&&local+step>=timberLip&&p.speed>55){
      const rise=rampRise(timberLip,p.side)
      if(rise>12)p.leap={rise,time:0,speed:p.speed}
    }
    if(p.leap)p.leap.time+=dt
    p.index=Math.max(-4,p.index+step)
    if(local+step>=count){
      p.laps++
      if(p.laps===lapCount){
        p.ms=Math.round(elapsed+28*(count-local)/step)
        p.crossed=true
      }
    }
  }
  function tick(){
    if(closed)return
    try{
      elapsed=Math.max(0,ticks-200)*28
      effects.expire(ticks)
      const start=ticks<200?1:-1
      const cars=[]
      const hazards=hazardNodes.map((node,j)=>{
        const h=hazard(j,elapsed/1000),r=main[node],k=(dynamic+j)*8
        const xyz=position(r,h.offset,h.height)
        poses.set([obstacles&&h.visible?meshBase+sectors+j:-1,...xyz,0,r.yaw*deg,j===2?0:elapsed%3600,0],k)
        return xyz
      })
      for(const [j,van] of vans.entries()){
        const {xyz,yaw,grade}=oncoming(j,elapsed/1000)
        const id=hazardNodes.length+j
        if(van.ready&&elapsed>=van.ready&&!drivers.some(p=>!p.out&&!p.place&&Math.hypot(p.x-xyz[0],p.z-xyz[2])<360))van.ready=0
        const visible=obstacles&&!van.ready
        poses.set([visible?meshBase+sectors+id:-1,...(van.ready?van.xyz:xyz),0,yaw*deg,-Math.atan(grade)*deg,van.crashes],(dynamic+id)*8)
        hazards.push(visible?xyz:null)
      }
      for(let id=slideStart;id<mobileCount;id++){
        const {xyz,phase,active,yaw,roll,grade=0}=passEvent(id,elapsed)
        poses.set([obstacles?meshBase+sectors+id:-1,...xyz,roll,yaw*deg,-Math.atan(grade)*deg,phase],(dynamic+id)*8)
        hazards.push(active?xyz:null)
      }
      traps.frame(ticks,elapsed)
      for(const p of drivers){
        const {i,model}=p,r=sample(p.index,p.short),key=p.key??0
        let [x,base,z]=position(r,p.side)
        const local=p.index-p.laps*count
        const rise=p.short?0:rampRise(local,p.side)
        let y=p.short?trailHeight(p.branch,x,z,base):base+rise
        if(!p.short&&Math.abs(p.side)>radius&&grassReach(local,Math.sign(p.side)))y=grassHeight(x,z)??y
        p.ground=y
        const contact=p.lastContact=wheelContacts(p,x,z,y,obstacles)
        const flight=p.lift/46
        let air=p.flight?p.flight.y-y:flight?600*flight*(1-flight):p.suspension??0
        if(p.descent)air=Math.max(0,250-.5*p.descent**2-clearance[model])
        if(p.flight)r.grade=(1.31*p.flight.speed-444*p.flight.time)/Math.max(100,p.flight.speed*6.05)
        if(p.leap){
          const {time:t,rise:h,speed}=p.leap
          const height=h+speed*1.18*t-375*t*t
          if(height<=rise)p.leap=null
          else{air=height-rise;r.grade=(1.18*speed-750*t)/(speed*6.05)}
        }
        if(p.drop)air=-.78*p.drop*p.drop
        let height=y+air+clearance[model]
        if(p.flight?.missed||p.drop>=28)crash(p,x,height,z)
        if(!p.recovery&&!p.descent&&!p.out&&!p.place&&!p.flight&&!p.lift&&!p.drop&&!p.leap&&!p.airborne){
          if(obstacles&&p.short)traps.contact(p,ticks,elapsed,local,x,z)
          else p.mud=false
          if(obstacles&&!p.short)for(const [j,point] of hazards.entries()){
            if(!point)continue
            const [hx,hy,hz]=point
            const tram=j===2,incoming=j>=hazardNodes.length&&j<slideStart
            if(poses[(dynamic+j)*8]<0||Math.abs(height-hy)>100)continue
            if(tram){
              const {dx,dz}=main[hazardNodes[2]]
              if(Math.abs((x-hx)*dx+(z-hz)*dz)>66||Math.abs((z-hz)*dx-(x-hx)*dz)>112)continue
            }else if(Math.hypot(x-hx,z-hz)>(j<2?66:incoming?69:54))continue
            if(tram||incoming){
              if(incoming){
                const van=vans[j-hazardNodes.length],k=(dynamic+j)*8
                van.xyz=point;van.ready=elapsed+4000
                poses[k]=-1;poses[k+7]=++van.crashes
              }
              p.impact=18
              crash(p,x,height,z)
              break
            }
            if(p.impact>0)continue
            if(p.flat)continue
            p.boost=0
            if(j>=springStart){
              p.lift=46
              p.speed*=.85
            }else{
              // Rolling boulders and avalanche blocks flatten the car.
              p.flat=98
              p.impact=18
              p.speed*=.35
            }
            break
          }
        }
        if(p.recovery)[x,height,z]=recoveryPose(p)
        p.x=x;p.y=height;p.z=z
        effects.draw(p,ticks)
        const speed=Math.floor(Math.abs(p.speed))
        const flags=(p.flight||p.lift||p.drop||p.leap||p.descent||p.recovery||p.airborne?1:0)|(p.skid?2:0)|(key&8?4:0)|(p.boost?8:0)|(p.impact>0?16:0)|
          (key&4?64:0)|(p.recovery?128:0)|(contact.codes[0]<<8)|(speed<<16)|(model<<26)
        if(p.impact>0)p.impact--
        const progress=clamp(Math.floor((p.index/count-p.laps)*1000),0,999)
        const rpm=clamp(p.rpm??1,1,199)
        const status=(p.recovery?1:0)|(p.flat?2:0)|(p.mud?4:0)|(p.shove?8:0)
        for(let j=0;j<6;j++){
          const k=(j<5?5*i+j:poses.length/8-total+i)*8
          const tag=j===0?flags:j===1?(p.crashes<<8)|rpm:j===2?progress:j===3?status:j===4?(ticks<200?ticks:-1):0
          const roll=p.drop?p.drop*44:flight?flight*3600:contact.roll*deg
          const pitch=p.leap||p.flight?-Math.atan(r.grade):contact.pitch
          poses.set([j===5&&(p.drop||p.flight&&local<landing)?-1:grid.ids[i][j],x,j===5?y+2:height,z,j===5?0:roll,p.yaw*deg,pitch*deg,tag],k)
        }
        cameras.set(chaseCamera(p,height),i*8)
        cars.push({model,laps:p.laps,ms:p.ms??elapsed,place:p.place,speed,rank:p.rank,
          charge:Math.floor(p.charge),draft:wake[i],turbo:+!!p.boost})
      }
      const order=drivers.slice().sort((a,b)=>(a.place||99)-(b.place||99)||b.index-a.index||a.i-b.i)
      order.forEach((p,i)=>cars[p.i].rank=i+1)
      const bytes=Buffer.from(poses.buffer)
      const scene=nitro?nitro.tick(cars,bytes,elapsed,start<0,previousKeys):bytes
      const reply=frame({cars,start,elapsed,poses:scene,cameras:Buffer.from(cameras.buffer),palette:s.palette,
        pages:ticks?empty:grid.pages,meshes:ticks?empty:grid.meshes,route:ticks?null:route})
      if(closed||!reply)return
      const keys=reply()
      if(start<0){
        if(nitro){
          previousKeys=keys
          for(const p of drivers)p.charge=Math.min(100,p.charge+nitro.awards[p.i])
        }
        if(slipstream)draftStep(wake,cars,bytes,keys)
        for(const p of drivers)prepare(p,keys[p.i])
        return advance(input,probe,motion=>{
          if(closed)return
          try{
            for(const p of drivers)update(p,motion)
            finishStep()
          }catch(error){fail(error)}
        })
      }
      finishStep()
    }catch(error){fail(error)}
  }
  function finishStep(){
    for(const p of drivers.filter(p=>p.crossed).sort((a,b)=>a.ms-b.ms)){
      p.place=++places
      p.crossed=false
    }
    ticks++
    if(!interval)timer=setImmediate(tick)
    else{
      const now=performance.now()
      deadline=Math.max(now,deadline+interval)
      timer=setTimeout(tick,deadline-now)
    }
  }
  timer=setImmediate(tick)
  return stop
}
