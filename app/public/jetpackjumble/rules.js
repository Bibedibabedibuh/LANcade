// Coordinates in metres above the runway. All clocks are integer simulation ticks.
export const HZ=60, END=120*HZ, TOP=23, MAX=25
export const worlds=['Rohrpost 77','Spielzeuggießerei','Tiefenpost','Automatenwerk']
export const rides=['Jetpack','Blitzkarren','Federbox','Luftrochen','Taktbrett']
export const tips=['Halten zum Steigen','Halten zum Springen','Halten zum Spannen · loslassen zum Springen','Tippen für Auftrieb','Tippen zum Umdrehen']
export const hallTicks=END/worlds.length
export const level=t=>Math.max(0,Math.min(worlds.length-1,Math.floor(t/hallTicks)))
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
export const speed=t=>18+clamp((t-2280)/120,0,2)+clamp((t-4680)/120,0,2)
export const missions=[
  ['50 Münzen','coins',50],['100 m laufen','ground',100],['3 Fahrzeuge','rides',3],
  ['500 m unfallfrei','best',500],['5 Raketen ausweichen','dodges',5],['2 Windschatten','drafts',2],
  ['20 s unfallfrei','safe',1200],['6 Münzschübe','boosts',6]
]
export function course(seed){
  const rnd=random(seed),pick=n=>Math.floor(rnd()*n)
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=pick(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
  const jobs=shuffle(missions.map((_,i)=>i)).slice(0,3)
  const items=[],hazards=[],fleet=shuffle([1,2,3,4]),extras=shuffle(['bag','magnet','shield'])
  const add=(x,y,kind='coin',ride=0)=>items.push({x,y,kind,ride})
  for(let i=0;i<11;i++)add(10+i*2,i<4?0:(i-3)*1.45)
  // Each hazard group has an open half. The next group is at least 48 m away
  // even after a salvo. Quiet pickup areas have no additional hazards.
  let x=68,car=0,extra=0
  const patterns=['bar','rocket','rotor']
  for(let i=0;x<3100;i++){
    if(!patterns.length)patterns.push(...shuffle(['press','laser','salvo','vent','rotor','rocket','bar']))
    const high=i===0||i>1&&i%3!==1&&rnd()<.6
    const kind=patterns.shift()
    const offset=i>2&&kind!=='press'&&kind!=='salvo'?pick(5):0
    const y=high?4.5+offset:18.5-offset
    const a={x,y,kind,high,phase:pick(180),slope:pick(3)-1}
    hazards.push(a)
    if(kind==='salvo')hazards.push({...a,x:x+12,y:y+(high?3:-3),kind:'rocket'})
    const drop=i%7===2, gift=i%4===0
    const next=x+(i<4?68:drop?84:52+pick(10))+(kind==='salvo'?12:0)
    const form=pick(5)
    // Alternate singles with short dense formations. The outer line is the
    // safer route, the inner row skirts the active end of the obstacle.
    const double=i>2&&form===4
    for(let j=0;j<13;j++){
      const u=j/12,arc=Math.sin(u*Math.PI)
      let h=[4,arc*10,8-Math.abs(2*u-1)*7,4+Math.sin(4*Math.PI*u)*3,0][form]
      if(i===0)h=arc*7
      const cy=high?Math.max(12+offset,12+h):Math.min(10-offset,Math.max(0,8-h))
      add(x-18+3*j,cy)
      if(double&&j>=2&&j<=10){
        const row=high?cy+3:cy-3
        add(x-18+3*j,row)
        if(j>=4&&j<=8)add(x-18+3*j,high?row+3:row-3)
      }
    }
    const start=x+(kind==='salvo'?12:0)
    if(drop){
      const h=high?14:5
      add(start+28,h,'car',fleet[car++%4])
      for(let j=0;j<8;j++)add(start+32+j*3,h+Math.sin(j*.55)*3)
    }else if(gift)add(start+28,high?10:4,extras[extra++%3])
    x=next
  }
  items.sort((a,b)=>a.x-b.x)
  return {jobs,items,hazards}
}
// The renderer and simulation use the same moving endpoints and warning phase.
export function shape(a,t){
  const {kind,x,y,high}=a,angle=(t+a.phase)*Math.PI/120
  let dx=0,dy=4.5,cy=y,live=true,warn=false
  if(kind==='bar')dx=3*a.slope
  if(kind==='rotor'){dx=4.5*Math.cos(angle);dy=4.5*Math.sin(angle)}
  if(kind==='rocket'||kind==='salvo'){dx=1.6;dy=.45}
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
export function touches(p,s,r=1.8){
  const dx=s.x2-s.x1,dy=s.y2-s.y1
  const u=clamp(((p.x-s.x1)*dx+(p.y-s.y1)*dy)/(dx*dx+dy*dy||1),0,1)
  return (p.x-s.x1-u*dx)**2+(p.y-s.y1-u*dy)**2<=r*r
}
export function runner(user,slot){
  return {...user,slot,x:0,y:0,vy:0,down:false,held:false,seq:0,inputAt:-180,
    coins:0,coinAt:-300,streak:0,nearAt:-300,extraAt:-300,extra:'',
    hits:0,boosts:0,broken:0,rides:0,ground:0,dodges:0,best:0,safe:0,
    ride:0,charge:0,invert:false,until:0,shield:false,magnet:0,guard:0,hit:-300,
    boost:0,queued:0,wind:0,drafts:0,cool:0,lock:0,source:-1,chain:0,trail:[],
    startX:0,startT:0,next:0,passed:0,stamp:0,jobAt:-300,job:-1,boom:-300}
}
export function fly(p,t,vent=0){
  if(t<=0||p.dnf)return
  const tap=p.tap||p.down&&!p.held,thrust=tap||p.down
  p.tap=false
  const age=t-p.hit
  let vx=speed(t)
  if(age<60)vx*=.4+.6*clamp((age-36)/24,0,1)
  else if(p.boost>t||p.wind>t)vx+=3
  p.x+=vx/HZ
  let acc=thrust?56:-46
  switch(p.ride){
    case 1:
      if(tap&&p.y===0)p.vy=33
      acc=thrust&&p.vy>0?-28:-55
      break
    case 2:
      if(thrust)p.charge=Math.min(36,p.charge+1)
      if(!thrust&&p.charge&&p.y===0){p.vy=21+p.charge*.65;p.charge=0}
      acc=-46
      break
    case 3:
      if(tap)p.vy=17
      acc=-28
      break
    case 4:
      if(tap)p.invert=!p.invert
      acc=p.invert?92:-92
      break
  }
  p.vy=clamp(p.vy+(acc+vent)/HZ,p.ride===3?-8:p.ride?-28:-17,p.ride?45:18)
  p.y=clamp(p.y+p.vy/HZ,0,TOP)
  if(p.y===0||p.y===TOP)p.vy=0
  p.held=p.down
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
