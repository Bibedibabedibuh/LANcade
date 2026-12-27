// GBA placements use 8 px tiles. Race coordinates use .4 units per pixel.
// Consumers sample the same 60 Hz clock, including after a spectator joins.
const limit=(n,max)=>Math.min(max,Math.max(0,n))
const wave=(t,period)=>Math.sin(2*Math.PI*t/period)
const lavaDelay=[0,100,180,140,160,200,120,30,146,122,98,74,50]
const lavaRest=[90,100,90,100,140,100,90,80,180,180,180,180,180]
const paths=['XXxxYy','XxYy','XxYy','XXxxYy','XXxx','XXXxxx']

function stone(o,tick,flip){
  const n=o.variant-6,moving=n>=0
  const delay=moving?[32,56,0,80,0,0][n]:1+32*o.variant
  const time=tick-delay
  if(time<0)return
  const hold=moving?32-Math.max(0,n-3)*8:32
  const period=moving?260+hold:240
  const t=time%period,rise=moving?52:36,fall=moving?216+hold:168
  if(moving){
    const path=paths[n],step=(Math.floor(time/period)+[0,2,0,4,1,4][n])%path.length
    const speed=(n>=4?2/3:.8)*([2,3].includes(n)?1:-1)
    // Subtract the initial path phase so that every block starts on its ROM tile.
    const start=[0,2,0,4,1,4][n]
    const axis=(s,a)=>s===a?1:s===a.toLowerCase()?-1:0
    const delta=a=>{
      let d=0
      for(let j=0;j<path.length;j++)d+=axis(path[j],a)*((j<step?1:0)-(j<start?1:0))
      return d*48+axis(path[step],a)*limit(t-132,48)
    }
    o.x+=speed*delta('X')
    o.y-=flip*speed*delta('Y')
  }
  o.lift=Math.min(limit(t-rise,64)*.2,limit(fall+8-t,8)*1.6)
  o.crushing=t>=fall&&t<=fall+8
  o.landed=t===fall+8
  if(t>=fall+8&&t<fall+22)o.impactAge=t-fall-8
  o.shake=t>=rise-36&&t<rise||t>=fall-36&&t<fall
  o.solid=o.lift<2.1
  o.shadow=true
}

// AMKE class 80/8E/9C and common props use a half sine, while the
// castle blocks, lava bubbles and flying enemies have ballistic motion.
function struck(o,e,t){
  if(t<0)return
  Object.assign(o,{x:e.x+t*e.dx,y:e.y+t*e.dy,frame:e.frame,flip:e.flip,solid:false})
  const rider=o.type===3,stone=o.type===129,lava=o.type===130
  const hopper=o.type===142&&o.variant===0x8001
  if(rider||stone||lava||hopper||[135,138,160,163].includes(o.type)){
    const speed=rider?1.125:stone?2.25:3,gravity=rider?.125:.25
    o.lift=e.lift+.4*t*(speed-gravity*(t-1)/2)
    if(o.lift<0||(stone||hopper)&&t&&o.lift===0)return
    if(hopper)o.frame=o.baseFrame
    if(rider)o.rotation=t*Math.PI/8
    else if(lava)o.frame=o.baseFrame+Number(t>12)
    else o.flipY=!stone
    o.shadow=stone
  }else{
    if(t>32)return
    o.lift=4.8*Math.sin(Math.PI*t/32)
    o.flipY=true
  }
  return o
}

function sample(base,tick,flip,event,players){
  const o={...base,lift:0,solid:true,radius:1.55}
  const v=o.variant,age=event?tick-event.tick:Infinity
  let t,cell=0
  if(event?.kind==='knock'){
    if(event.frame!=null)return struck({...o,baseFrame:base.frame},event,age)
    if(age>=24)return
    o.solid=false
    o.lift=.05*age*(24-age)
    o.x+=age*event.dx
    o.y+=age*event.dy
    o.flip=!!(age&4)
    return o
  }
  switch(o.type){
    case 1:case 11:o.solid=false;break
    case 3:
      if(event){
        o.solid=false
        if(age<30)cell=1+Math.floor(age/10)
        else{
          const driver=players?.find(p=>p.n===event.driver)
          if(!driver?.shyTicks||driver.shyIndex!==o.index)return
          cell=4;o.x=driver.x-.9*Math.cos(driver.dir);o.y=driver.y-.9*Math.sin(driver.dir);o.lift=1.6+wave(age,12)*.2
        }
      }
      break
    case 128:{
      t=tick%380
      const d=.2*(Math.min(t,150)-limit(t-190,150))
      if(v&1)o.y+=d*flip
      else o.x+=d
      cell=(v>>15)*2+(Math.floor(t/(t%190<150?6:10))&1)
      break
    }
    case 129:stone(o,tick,flip);break
    case 130:
      t=tick-lavaDelay[v]
      if(t<0||(t%=64+lavaRest[v])>=64)return
      o.lift=4.8*wave(t,128);cell=Number(t>=32)
      o.solid=o.lift<2.4
      break
    case 132:
      t=tick-32*v
      if(t<0||(t%=147)>=83)return
      o.shadow=true
      o.lift=Math.max(0,16-.00625*t*(t+1))
      o.solid=t>=48&&t<65
      if(t>=51){cell=[51,55,59,63,69,75].filter(i=>t>=i).length;o.radius=5}
      break
    case 134:cell=event?.open?1:0;break
    case 135:
      o.solid=false;o.trigger=!event
      if(event){
        if(age>=40)return
        o.lift=age*.22;o.y+=age*.14*flip;cell=1+((age>>2)&1)
      }
      break
    case 138:
      o.radius=20
      if(age<92){
        cell=age<4?0:age<7?1:age<13?2:age<17?4:3
        o.solid=false
      }else o.hidden=true
      break
    case 141:
      o.lift=3.2+.65*wave(tick+32*v,64);o.solid=false;cell=v&1
      break
    case 142:
      t=tick%621
      if(v&32768){
        const j=limit(tick%77-60,16)
        o.lift=.05*j*(16-j);o.solid=o.lift<1.6
      }else{
        const d=.2*(Math.min(t,151)-limit(t-311,151))
        if(v)o.y+=d*flip
        else o.x+=d
        o.flip=t>=311
      }
      cell=Math.floor(t/10)&1
      break
    case 143:
      t=Math.max(0,tick-34)%242
      o.lift=t>=234?0:4.8
      o.solid=t>=234;o.radius=3.2
      cell=8*(tick<33?0:1+[178,186,194,202,210,218,222].filter(i=>t>=i).length)+(v>=2?4:0)+(o.solid?3:t>=226?2:Number([60,94,158,166].some(i=>t>=i&&t<i+4)))
      break
    case 146:
      if(event?.kind==='break'&&age>=40)return
      if(event){cell=age<34?(age>>2)&1:1;o.solid=age>=34&&event.kind!=='break'}
      if(event?.kind==='break')o.hidden=!(age&4)
      if(event?.kind==='crack'&&age<34)o.hidden=!(age&2)
      break
    case 151:{
      t=tick%(138+16*(v>>1))
      if(t>=106)return
      const j=limit(t-64,40)
      o.x+=(v&1?-1:1)*(16*(1-Math.min(1,t/64)**2)-.25*j)
      o.lift=t<64?25.6*(1-(t/64)**2):Math.max(0,j-.03125*j*(j-1))
      cell=t<86?0:[1,2,3,1,4][Math.floor((t-86)/4)]
      o.shadow=true;o.solid=t<86&&o.lift<2.6
      break
    }
    case 156:
      cell=[6,14,20,28,34].filter(i=>tick%42>=i).length;o.flip=!!v
      break
    case 160:
      o.x+=wave(tick,360)*18;o.lift=4.8+wave(tick,76);o.flip=wave(tick+90,360)<0;o.repel=true
      cell=(tick>>3)&1;o.solid=false
      break
    case 161:
      t=tick%352
      o.x+=(v?-1:1)*.2*(Math.min(t,96)-limit(t-176,96))
      cell=(t>=176?2:0)+(Math.floor(t/10)&1)
      break
    case 162:
      t=tick%(112+16*v+55+23+13+128)-112-16*v
      if(t<0||t>=91)return
      o.shadow=true;o.lift=Math.max(0,19.2-.009375*(t+1)*(t+2));o.solid=t>=41
      o.zoom=Math.max(.75,4-(t+1)*.09375)
      if(t>=55){
        const j=t-54,step=j>23?j-23:j
        o.x+=.1*j;o.y+=.1*j*flip
        o.lift=Math.max(0,step*((j>23?.2125:.4)-.01875*(step-1)))
        o.solid=o.lift<2
      }else if(t>=45){cell=t<47?1:t<50?2:t<53?3:4;o.radius=3}
      break
    case 163:{
      o.lift=3.2+1.2*wave(tick+o.index*17,64)
      if(event){
        o.solid=false
        const driver=players?.find(p=>p.n===event.driver)
        if(!driver?.hauntTicks||age>90)return
        o.x=driver.x+wave(age,30)*2;o.y=driver.y+wave(age+7,30)*2*flip
        o.lift+=age/60
      }
      break
    }
  }
  if(o.animated)o.frame+=cell
  return o
}

export function installCircuitActors(road,records){
  const bases=records.map(([x,y,frame,type,variant=0,animated=true],index)=>
    ({...road.world(x,y),frame,type,variant,index,animated}))
  road.actorEvents={}
  let stamp,cache,previous
  road.propsAt=(clock,events=road.actorEvents,players)=>{
    const tick=Math.max(0,Math.floor(clock))
    if(!players&&stamp===tick&&events===previous)return cache
    const result=[]
    for(const base of bases){
      const o=sample(base,tick,road.mirror?-1:1,events[base.index],players)
      if(o)result.push(o)
    }
    if(!players){cache=result;stamp=tick;previous=events}
    return result
  }
}
