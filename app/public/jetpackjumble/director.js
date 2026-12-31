// The same seed schedules the same lanes and rewards on every machine.
// Amplitude, attack density and the occasional dud depend on the ruleset.
const techniques=['swing','telescope','pulse','double','drift','hinge']
const missiles=['straight','target','bounce','chase','fan','bounce','dud','chase']
const formations=['wall','stair','pulse','split','sweep']
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))

export function director(pick,shuffle){
  const cycle=techniques.slice()
  shuffle(cycle)
  const rockets=['straight',...shuffle(missiles.slice(1))]
  let tech=0,shot=0,lasers=0,slalom,up,score
  return (i,x)=>{
    const beat=i%12
    if(!beat){
      up=!!pick(2)
      slalom=i?3+pick(3):3
      // Each phrase has a pickup/rest, a technical run and a laser finale.
      score=['bar','rocket','rotor','gate','bar','bar','bar','salvo','vent','laser','switch','press']
      if(i){
        score[0]=pick(2)?'rocket':'press'
        if(slalom>3||pick(2))[score[1],score[7]]=[score[7],score[1]]
        if(pick(2))[score[9],score[10]]=[score[10],score[9]]
      }
    }
    const weave=beat>=4&&beat<4+slalom
    const kind=weave?'bar':score[beat]
    const high=i===0||i>1&&(weave?up===(beat%2===0):beat===9?up:beat===10?!up:!!pick(2))
    const a={kind,x,high,y:kind==='gate'?11.5:high?5:18,phase:pick(180),slope:pick(3)-1}
    if(weave){
      a.slalom=beat-3
      a.y=high?6.5:16.5
      a.slope=0
    }
    if(kind==='rotor'||weave&&beat!==5){
      a.motion=i<3?'spin':cycle[tech++%cycle.length]
      a.direction=pick(2)?1:-1
      a.period=180+pick(81)
    }
    if(kind==='rocket')a.flight=rockets[shot++%rockets.length]
    if(kind==='salvo')a.flight=i<12?'double':rockets[shot++%rockets.length]
    if(kind==='salvo'&&['target','chase','dud'].includes(a.flight))a.kind='rocket'
    if(beam(a)){
      a.formation=formations[lasers++%formations.length]
      a.high=beat===9?up:!up
    }
    const stage=x<550?0:x<1170?1:x<1910?2:3
    a.notice=[120,96,81,66][stage]
    const drop=beat===2||beat===8
    // At projected speed, reserve reaction time plus the two contact zones.
    const pace=Math.sqrt(18*18+.1*x)+5
    const lead=stage===0?62:Math.ceil(pace*a.notice/60)+16
    const spacing=drop?82:beat===10||beat===11?67:Math.max(52,lead+pick(5))
    return {a,drop,spacing}
  }
}
export const beam=a=>a.kind==='laser'||a.kind==='switch'
export const missile=a=>a.kind==='rocket'||a.kind==='salvo'
export function flight(a,mode){
  if(mode==='classic'){
    if(a.flight==='dud'||a.flight==='bounce'&&a.phase%2)return 'straight'
    if(a.flight==='chase')return a.phase%3?'target':'chase'
  }
  return a.flight||'straight'
}
export function lockDistance(a,mode){
  const chase=flight(a,mode)==='chase'
  return clamp(Math.round((a.notice||75)*.41)-(chase?3:0),30,40)
}
// Only a targeted rocket changes lane. Its final height is frozen before
// the pilot reaches the lock marker, even when boost or wind changes.
export function aimRocket(p,a,mode){
  const type=flight(a,mode),dx=a.x-p.x
  if(dx>48||dx<0||type!=='target'&&type!=='chase')return
  if(p.aim?.x!==a.x)p.aim={x:a.x,y:p.y}
  else if(dx>lockDistance(a,mode)){
    const d=type==='chase' ? .42 : .21
    p.aim={x:a.x,y:p.aim.y+clamp(p.y-p.aim.y,-d,d)}
  }
}
export function rocketShape(a,p,mode){
  const type=flight(a,mode),gap=a.x-p.x,wall=a.high?0:23
  const bounce=type==='bounce',fan=type==='fan'
  const y=bounce?wall+(a.high?1:-1)*Math.abs(gap-12)*.43:p.aim?.x===a.x?p.aim.y:a.y
  const x=a.x+.4*gap
  const part=(h,tilt=0)=>({x1:x-1.6,x2:x+1.6,y1:h-tilt,y2:h+tilt,live:type!=='dud'})
  const tilt=bounce?(a.high?1:-1)*(gap>12 ? .49 : -.49):0
  const s=part(y,tilt)
  if(fan){
    const spread=clamp(4.5-gap*.092,0,4.5)
    s.parts=[part(y-spread),part(y+spread)]
  }
  return s
}

export function electrode(a,t){
  const {motion,x,y,direction,period,phase}=a
  const u=(t+phase)%period/period,w=u*Math.PI*2
  let len=4.5,ang=Math.PI*.5,h=y,live=true
  if(motion==='spin'||motion==='double')ang=w*direction
  if(motion==='swing')ang+=Math.sin(w)*1.12*direction
  if(motion==='telescope')len=3.45+1.6*Math.cos(w)
  if(motion==='drift')h+=1.35*Math.sin(w)*direction
  if(motion==='pulse')live=u>=.47
  const bar=(cx,angle,r)=>({
    x1:cx-r*Math.cos(angle),x2:cx+r*Math.cos(angle),
    y1:h-r*Math.sin(angle),y2:h+r*Math.sin(angle),live,warn:!live
  })
  if(motion==='hinge'){
    const half=2.4,angle=(.5+.5*Math.sin(w))*1.28
    const hinge=bar(x-half*Math.sin(angle),Math.PI/2-angle,half)
    const other=bar(x+half*Math.sin(angle),Math.PI/2+angle,half)
    hinge.y1-=half*Math.cos(angle);hinge.y2-=half*Math.cos(angle)
    other.y1+=half*Math.cos(angle);other.y2+=half*Math.cos(angle)
    return {...hinge,parts:[other]}
  }
  if(motion==='double')return {...bar(x-3.1,ang,3.55),parts:[bar(x+3.1,-ang,3.55)]}
  return bar(x,ang,len)
}

export function lasers(a,t,mode){
  const {formation,x,high,phase}=a
  const notice=a.notice,party=mode==='party'
  const hold=formation==='pulse'?(party?36:28):(party?90:68)
  const cycle=notice+hold,step=Math.floor((t+phase)/cycle)
  const age=t+phase-step*cycle
  const live=age>=notice
  const alt=formation==='sweep'&&step%4===2
  // Sweep from high to centre to low and back. Reset the warning on
  // every change. The centre window also allows a timed ballistic jump.
  const rows=formation==='split'?[8,11.5,15]:formation==='wall'?[1,4,7,10]:
    formation==='sweep'?(step%2?[1,4,19,22]:[1,4,7,9]):[2,5.25,8.5]
  const parts=rows.map((h,i)=>{
    const y=high!==alt?h:23-h
    const on=live&&(formation!=='stair'||age-notice>=i*12)
    return {x1:x-5,x2:x+5,y1:y,y2:y,live:on,warn:!on,charge:Math.min(1,age/(notice+(formation==='stair'?i*12:0)))}
  })
  return {...parts[0],parts:parts.slice(1)}
}
export function segments(s){
  return s.parts?[s,...s.parts]:s.twin?[s,s.twin]:[s]
}
