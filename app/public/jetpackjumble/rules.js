import {director,electrode,rocketShape,lasers,segments,missile} from './director.js'
// Coordinates in metres above the runway. All clocks are integer simulation ticks.
export const HZ=60, END=120*HZ, TOP=23, BONUS_LIMIT=8
// 124 logical pixels behind the pilot at 7.5 px/m, including glow and padding.
export const rearView=20
export const worlds=['Rohrpost 77','Spielzeuggießerei','Tiefenpost','Automatenwerk']
export const rides=['Jetpack','Blitzkarren','Federbox','Luftrochen','Taktbrett','Phasenspringer','Tauchgleiter','Dampfdrache']
export const tips=['Halten zum Steigen','Tippen · halten für hohe Sprünge','Halten zum Spannen · loslassen zum Springen','Tippen · halten zum Gleiten','Drücken zum Umdrehen','Tippen zum Zielsprung','Halten zum Tauchen · loslassen für Auftrieb','Halten zum Sinken · loslassen zum Steigen']
export const hallTicks=END/worlds.length
export const level=t=>Math.max(0,Math.min(worlds.length-1,Math.floor(t/hallTicks)))
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
// +1 m/s every 20 seconds, also while stacking boosts. No cruising plateau.
export const speed=t=>18+Math.max(0,t)/(20*HZ)
export const MAX=speed(END)+BONUS_LIMIT
export const modes={party:'Party Chaos',classic:'Classic Race'}
export const powers={homing:'Homing Rocket',super:'Super Magnet',portal:'Portal',drive:'Overdrive',ghost:'Ghost Mode'}
export const events={rush:'Coin Rush',alarm:'Notbeleuchtung',storm:'Rocket Storm',turbo:'Turbo Time'}
export const achievements=[
  ['Goldrausch','100 Münzen','coins',100],
  ['Dauerläufer','500 m unfallfrei','best',500],
  ['Haarscharf','5 knappe Manöver','near',5],
  ['Überflieger','3 Überholmanöver im Windschatten','passes',3],
  ['Bodenlos','Eine Halle ohne Bodenkontakt','airHalls',1],
  ['Kettenreaktion','50 Münzen in Folge','maxCombo',50],
  ['Makellos','Ziel ohne Schaden','clean',1]
]
export const finale=END-20*HZ
export const finishMs=1850
export const lockTicks=62
export const shotPhase=(p,t)=>!p.shot?'':p.shot.at-t>lockTicks?'target':'locked'
export const rocketReportTicks=39
export const coinBoostTicks=121
export const arcLength=13,arcEnergy=10
export const stageOf=n=>n>=72?3:n>=42?2:n>=18?1:0
export const comboTiers=[5,10,20,30,50]
export const eventAt=(track,t)=>track.events?.find(e=>t>=e.start-3*HZ&&t<e.end)
export const activeEvent=(track,t)=>{
  const e=eventAt(track,t)
  return e&&t>=e.start?e.kind:null
}
export const radius=(p,t)=>p.superUntil>t?12:p.magnet>t?5.5:p.catchup?2.6:2
export const powerFor=(p,a)=>p.catchup>=2&&a.roll<.45?'drive':a.power
export const sprintOpen=(p,t)=>t>=finale+300||p.catchup>=3
export const available=(p,a,t)=>a.kind!=='sprint'||sprintOpen(p,t)&&(!a.recovery||p.catchup>=4)
export function course(seed,mode='party'){
  const rnd=random(seed),pick=n=>Math.floor(rnd()*n)
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=pick(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
  // Draw the same base track in both modes. Party pickups never advance the layout RNG.
  const schedule=shuffle(Object.keys(events)).map((kind,i)=>({kind,start:(17+i*24)*HZ,end:(24+i*24)*HZ}))
  const deck=shuffle(Object.keys(powers))
  const items=[],hazards=[],fleet=shuffle([1,2,3,4,5,7]),extras=shuffle(['bag','magnet','shield'])
  const add=(x,y,kind='coin',ride=0)=>items.push({x,y,kind,ride})
  for(let i=0;i<11;i++)add(10+i*2,i<4?0:(i-3)*1.45)
  fleet.splice(3,0,6)
  const plan=director(pick,shuffle)
  let x=68,car=0,extra=0
  for(let i=0;x<MAX*END/HZ+400;i++){
    const {a,drop,spacing}=plan(i,x)
    const {kind,high}=a,fork=kind==='gate',gift=i%4===0
    const offset=a.slalom?2:0
    // Increase the lead-in, never remove a route or change its rewards.
    while(!passage(a,hazards.at(-1))){
      if(x-(hazards.at(-1)?.x||0)>100)throw Error('No safe route for '+kind)
      a.x=x+=2
    }
    hazards.push(a)
    if(kind==='salvo')hazards.push({...a,x:x+12,y:a.y+(high?3:-3),kind:'rocket',flight:'straight'})
    const next=x+spacing+(kind==='salvo'?12:0)
    const form=pick(5)
    // Alternate singles with short dense formations. The outer line is the
    // safer route, the inner row skirts the active end of the obstacle.
    const double=i>2&&form===4&&!a.formation&&!a.slalom
    if(fork){
      // Wide detour or a narrow 8 m gap between two live contacts.
      for(let j=-5;j<=5;j++){
        if(j%2===0)items.push({x:x+j*3,y:high?22:1,kind:'coin',outer:true})
        if(j!==2)items.push({x:x+j*3,y:11.5,kind:'coin',risk:true})
      }
      items.push({x:x+6,y:11.5,kind:'ring',gate:x})
    }
    // Keep the first teaching arc and turn some single rows into one continuous
    // flight line. No extra RNG draws, coins or changes to obstacle spacing.
    const gold=i===0||i>=4&&!fork&&!double&&!a.formation&&!a.slalom&&(form===0||i%4===0)
    for(let j=0;!fork&&j<arcLength;j++){
      const u=j/(arcLength-1),arc=Math.sin(u*Math.PI)
      if(gold){
        const lift=offset*.5+5*arc
        const y=i===0?12+7*arc:high?14+lift:8-lift
        items.push({kind:'coin',x:x-18+3*j,y,arc:j+1})
        continue
      }
      const h=[4,arc*10,8-Math.abs(2*u-1)*7,4+Math.sin(4*Math.PI*u)*3,0][form]
      const cy=a.formation==='split'?2:a.formation==='sweep'?11.5:a.formation||a.slalom?(high?17:6):high?Math.max(12+offset,12+h):Math.min(10-offset,Math.max(0,8-h))
      add(x-18+3*j,cy)
      if(double&&kind!=='switch'&&j>=2&&j<=10){
        const row=high?cy+3:cy-3
        add(x-18+3*j,row)
        if(j>=4&&j<=8)add(x-18+3*j,high?row+3:row-3)
      }
    }
    const start=x+(kind==='salvo'?12:0)
    if(drop){
      const h=high?15:5
      add(start+28,h,'car',fleet[car++%fleet.length])
      for(let j=0;j<8;j++)add(start+32+j*3,h+Math.sin(j*.55)*3)
    }else if(gift)add(start+28,high?10:4,extras[extra++%3])
    // Gates between obstacle groups always leave room to steer after exit.
    const mid=start+26
    if(i%4===1&&mode==='party'){
      const n=(i-1)/4
      items.push({x:mid,y:drop?(high?5:16):high?16:6,kind:'power',power:deck[n%5],roll:rndForBox(seed,i)})
    }
    if(i%4===0){
      items.push({x:mid,y:0,kind:'belt'})
      if(mode==='party')items.push({x:mid,y:high?20:14,kind:'sprint',recovery:true})
    }
    if(i%4===2)items.push({x:mid,y:high?7:17,kind:i%8===2?'tube':'warp'})
    if(i%4===3)items.push({x:mid,y:high?5:18,kind:'sprint'})
    x=next
  }
  items.sort((a,b)=>a.x-b.x)
  return {mode,events:mode==='party'?schedule:[],items,hazards}
}
const rndForBox=(seed,i)=>random(seed^Math.imul(i,0x9e3779b1))()
// The renderer and simulation use the same moving endpoints and warning phase.
export function shape(a,t,p=a,mode='party'){
  if(a.slalom){
    // Close the runway/ceiling shortcut. The fixed feed and moving arm
    // share one pulse, hit test and reward, including on double rotors.
    const arm=a.motion?electrode(a,t):{x1:a.x,x2:a.x,y1:a.y-4.5,y2:a.y+4.5,live:true}
    const feed={x1:a.x,x2:a.x,y1:a.high?0:TOP,y2:a.high?4:TOP-4,live:arm.live}
    return {...arm,parts:[...(arm.parts||[]),feed]}
  }
  if(a.motion)return electrode(a,t)
  if(a.formation)return lasers(a,t,mode)
  if(missile(a))return rocketShape(a,p,mode)
  const {kind,x,y,high}=a,angle=(t+a.phase)*Math.PI/120
  let dx=0,dy=4.5,cy=y,live=true,warn=false
  if(kind==='gate')return {x1:x,y1:3.5,x2:x,y2:7.5,live:true,
    twin:{x1:x,y1:15.5,x2:x,y2:19.5,live:true}}
  if(kind==='switch'){
    const cycle=(t+a.phase)%240,side=cycle<120?5:18
    return {x1:x-5,y1:side,x2:x+5,y2:side,live:cycle%120>=65,warn:cycle%120<65}
  }
  if(kind==='bar')dx=3*a.slope
  if(kind==='rotor'){dx=4.5*Math.cos(angle);dy=4.5*Math.sin(angle)}
  if(kind==='press'||kind==='laser'){
    const cycle=(t+a.phase)%180
    live=cycle>=90
    warn=cycle>=18&&!live
    if(kind==='laser'){dx=6;dy=0}
    else{
      const length=live?10*Math.min(1,(cycle-90)/15,(180-cycle)/15):0
      dy=length/2;cy=high?dy:TOP-dy
    }
  }
  return {x1:x-dx,x2:x+dx,y1:cy-dy,y2:cy+dy,live,warn}
}
export function separation(p,s){
  const dx=s.x2-s.x1,dy=s.y2-s.y1
  const u=clamp(((p.x-s.x1)*dx+(p.y-s.y1)*dy)/(dx*dx+dy*dy||1),0,1)
  const x=s.x1+u*dx,y=s.y1+u*dy
  return {x,y,d:Math.hypot(p.x-x,p.y-y)}
}
export const touches=(p,s,r=1.8)=>separation(p,s).d<=r
export const nearRadius=p=>[2.85,3.3,3.05,3.4,3.15,2.95,3.25,3.5][p.ride]
export function contact(p,a,t,mode){
  if(a.kind==='vent'||p.burned===a.x)return
  const radius=missile(a)?1.65:1.75
  let closest
  for(const s of segments(shape(a,t,p,mode))){
    if(!s.live)continue
    const point=separation(p,s)
    if(!closest||point.d<closest.d)closest=point
  }
  if(!closest)return
  const hit=a.kind==='press'?Math.abs(p.x-a.x)<3&&Math.abs(closest.y-p.y)<1:closest.d<=radius
  return {...closest,hit}
}
export function runner(user,slot){
  return {...user,slot,x:0,y:0,vy:0,down:false,held:false,seq:0,inputAt:-180,
    coins:0,coinAt:-300,picked:[],streak:0,nearAt:-300,extraAt:-300,extra:'',
    arc:0,arcs:0,arcAt:-300,
    hits:0,boosts:0,broken:0,rides:0,ground:0,dodges:0,best:0,safe:0,
    ride:0,charge:0,invert:false,until:0,shield:false,magnet:0,guard:0,hit:-300,
    boost:0,queued:0,wind:0,drafts:0,cool:0,lock:0,source:-1,chain:0,trail:[],
    startX:0,startT:0,next:0,passed:0,boom:-300,
    energy:0,near:0,nearChain:0,adrenaline:0,combo:0,missed:0,maxCombo:0,bonusAt:-300,bonus:0,
    airHalls:0,landed:false,clean:1,passes:0,windLevel:0,catchup:0,
    drive:0,ghost:0,superUntil:0,route:0,belt:0,tube:0,turbo:0,rescue:0,deflect:false,
    flashAt:-300,flash:'',shot:null,immune:0,attacks:0,escapes:0}
}
export const waterLine=10,fireCooldown=180
export const phaseY=(p,t)=>11.5-10.5*Math.cos((t-(p.until-900))*Math.PI/60)
export function resetDrive(p){
  p.charge=0;p.invert=false
  for(const key of ['jumpBy','spring','turnAt','flapAt','dive','phaseAt','phaseFrom','fireAt','burned','splashAt','glide'])delete p[key]
}
export function eject(p,t){
  resetDrive(p);p.ride=0;p.guard=Math.max(p.guard,t+90);p.boom=t
  p.vy=Math.min(10,Math.max(-8,p.vy))
}
export function ventAt(p,hazards){
  for(let i=p.passed;hazards[i]?.x<p.x+6;i++){
    const a=hazards[i]
    if(a.kind==='vent'&&Math.abs(a.x-p.x)<6)return a.high?14:-14
  }
  return 0
}
export function fly(p,t,vent=0){
  if(t<=0||p.dnf)return
  const tap=p.tap||p.down&&!p.held
  if(!p.ride&&tap)p.ignite=t+3
  const thrust=tap||p.down||(!p.ride&&p.ignite>t)
  p.tap=false
  const age=t-p.hit
  let vx=speed(t)
  if(age<60)vx*=.4+.6*clamp((age-36)/24,0,1)
  else{
    const thrust=p.wind>t?2+2*p.windLevel:p.boost>t?3:0
    const special=p.drive>t||p.rescue>t?6:p.adrenaline>t?5:p.tube>t?5:p.route>t?4:0
    vx+=Math.min(BONUS_LIMIT,thrust+special+(p.turbo>t?3:0)+(p.belt>t&&p.y===0?4:0))
  }
  p.x+=vx/HZ
  if(p.tube>t){
    const u=(t-p.tube+32)/32
    p.y=p.tubeY+Math.sin(u*Math.PI)*(p.tubeY<11?3:-3)
    p.vy=0;p.held=p.down
    return
  }
  vertical(p,t,tap,thrust,vent)
  p.held=p.down
}

// One vertical integrator for host, input prediction and course validation.
export function vertical(p,t,tap,thrust,vent=0){
  const y=p.y,v=p.vy
  let acc=0,min=-28,max=45
  switch(p.ride){
    case 1:
      if(tap)p.jumpBy=t+8
      if(!y&&p.jumpBy>=t){p.vy=33;delete p.jumpBy}
      acc=thrust&&p.vy>0?-28:-55
      break
    case 2:
      if(thrust)p.charge=Math.min(36,p.charge+1)
      if(!y&&!thrust){
        p.vy=p.charge?20+p.charge*.63+(p.spring||0)*.35:6+(p.spring||0)
        p.charge=0;p.spring=0
      }
      acc=thrust?-85:-46
      break
    case 3:
      if(tap&&!(t-p.flapAt<6)){
        p.vy=16+.38*v;p.flapAt=t
      }
      p.glide=!!(thrust&&p.vy<0&&t-p.flapAt<80)
      acc=p.glide?-6-2.5*v:-40
      min=-17;max=23
      break
    case 4:
      if(tap&&!(t-p.turnAt<6)){
        p.invert=!p.invert;p.turnAt=t;p.vy=p.vy*.22+(p.invert?1:-1)
      }
      acc=t-p.turnAt<4?0:p.invert?98:-88
      max=28
      break
    case 5:
      if(tap&&!(t-p.phaseAt<15)){
        p.phaseAt=t;p.phaseFrom=y;p.y=phaseY(p,t);p.trail=[]
      }
      p.vy=0
      return
    case 6:
      if(y===waterLine&&!thrust&&!v){acc=0}
      else if(y<=waterLine){
        p.dive=Math.max(p.dive||0,waterLine-y)
        acc=thrust?-68-2*v:42+2*(p.dive||0)-.7*v
        max=32;min=-19
      }else acc=thrust?-80:-38
      break
    case 7:
      acc=thrust?-72-v*1.6:59-v*1.35
      min=-23;max=20
      break
    default:
      // No additive tap impulses. Braking a dive and starting on the runway
      // use the same thrust envelope even on rapidly alternating input.
      min=-17;max=18
      if(t-p.hit<11)acc=-42
      else if(thrust)acc=v<0?80-1.1*v:84*(1-(v/18)**2)
      else acc=v>0?-46-.74*v:-55*(1-(v/17)**2)
  }
  p.vy=clamp(p.vy+(acc+vent)/HZ,min,max)
  p.y=clamp(y+p.vy/HZ,0,TOP)
  if(p.ride===6&&(y<=waterLine)!==(p.y<=waterLine)){
    if(Math.abs(p.vy)>5)p.splashAt=t
    else if(!thrust){p.y=waterLine;p.vy=0}
    p.vy*=p.y>waterLine ? .93 : .55
    p.dive=0
  }
  if(p.y===0||p.y===TOP){
    const ceiling=p.y===TOP,impact=Math.abs(p.vy)
    if(y!==p.y){
      p.contactAt=t;p.impact=impact;p.roof=ceiling
      if(!ceiling&&p.ride===2)p.spring=Math.min(5,impact*.17)
    }
    p.vy=0
    if(!p.ride&&impact>10){
      if(t-p.hit<30)p.vy=ceiling?-impact*.36:impact*.42
      else if(ceiling)p.vy=-2.2
    }
  }
}
// Measure a conservative lane change with actual input edges, including
// charging, on every drive. Cache only the heights, never a player's state.
const corridors=new Map()
export function corridor(high,steps,span){
  const key=[high,steps,span].join('/')
  if(corridors.has(key))return corridors.get(key)
  const heights=[]
  for(let ride=0;ride<rides.length;ride++){
    const p={ride,y:high?0:TOP,vy:0,hit:-300,charge:0,invert:!high,until:900}
    let limit=high?TOP:0
    // Time the ballistic jumps so their crest is over the crossing.
    const launch=steps+(span>>1)-(ride===1?61:54)
    for(let n=1;n<=steps+span;n++){
      let down=high
      if(ride===1)down=high&&n>=launch
      if(ride===2)down=!high||n<launch
      if(ride===3)down=high&&n%15===1
      if(ride===4)down=n===1
      if(ride===5)down=n===(high?60:1)
      if(ride===6)down=!high||n<=steps-64
      if(ride===7)down=!high
      vertical(p,n,down&&!p.held,down);p.held=down
      if(n>=steps)limit=high?Math.min(limit,p.y):Math.max(limit,p.y)
    }
    heights.push(limit)
  }
  corridors.set(key,heights)
  return heights
}
export function passage(a,prev){
  const gap=a.x-(prev?.x||0)
  if(gap<52)return false
  if(a.kind==='vent')return true
  // Exclude the last and next contact zones. Use maximum stacked speed.
  const steps=Math.floor((gap-16)*HZ/MAX)
  const span=Math.ceil(16*HZ/MAX)
  const high=a.kind==='gate'||a.formation==='split'?false:a.high
  if(a.formation==='sweep'||a.flight==='target'||a.flight==='chase'){
    // Verify both directions before admitting a changing window.
    return corridor(true,steps,span).every(y=>y>=14)&&corridor(false,steps,span).every(y=>y<=9)
  }
  const edge=a.kind==='gate'?1.6:a.formation==='split'?6:
    a.motion==='drift'?a.y+(high?7.6:-7.6):high?13.5:9.5
  return corridor(high,steps,span).every(y=>high?y>=edge:y<=edge)
}
export const cm=p=>Math.round(p.x*100)
export function ranked(players){
  const rows=[...players].sort((a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||cm(b)-cm(a))
  let rank=1
  return rows.map((p,i)=>{
    if(i&&cm(p)!==cm(rows[i-1]))rank=i+1
    return {...p,rank:p.dnf?null:rank}
  })
}
export function trailAt(other,x){
  const a=other.trail
  if(other.x<=x||other.x-x>22.5||a.length<4||x<a[0])return
  for(let i=a.length-2;i>=2;i-=2){
    if(x>=a[i-2])return a[i-1]+(a[i+1]-a[i-1])*Math.min(1,(x-a[i-2])/(a[i]-a[i-2]||1))
  }
}
