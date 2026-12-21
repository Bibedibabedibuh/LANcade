// Metres, positive Y up. Both branches share physical X and the same gates.
// Geometry (including moving surfaces) is shared by simulation, prediction and drawing.
export const LENGTH=780, GATES=[150,300,450,630], HZ=60, DT=1/HZ
export const ITEMS=['','Turbo-Kaffee','Kabelrolle','Ping-Schild','Weichensteller']
export const stages=[[0,'LAN-Halle'],[80,'Getränkelager'],[210,'Serverfarm'],[360,'Kippwerk'],[480,'Kabelkreuzung'],[630,'Dachfirst'],[750,'Zielspurt']]
const plan=['intro','training','fan','rail','boxes','zip','rail','lift','antenna','servers','rail','cascade','rail','lift','clock','spring','cross','subway','cross','pistons','servers','spring','storm','lift','rail','finish']
export const blocks=[], surfaces=[], holes=[], chips=[], packs=[], enemies=[]
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export const blockAt=x=>blocks[clamp(Math.floor(x/30),0,25)]
export const active=(s,b)=>s.switches[b.i]?.end>s.t && s.switches[b.i].open<=s.t
export function height(s,p,x){
  if(p.kind==='rail'){
    const k=s.switches[p.b.i]
    return 1.62+clamp((x-p.a)/(p.z-p.a),0,1)*1.48*(k?clamp((s.t-k.open)/21,0,1)*clamp((k.end+21-s.t)/21,0,1):0)
  }
  if(p.kind==='lift')return 1.6+1.25*Math.sin(s.t/48+p.b.i)
  if(p.kind==='piston')return 1.4+1.08*Math.sin(s.t/31+p.y)
  if(p.kind==='secret'){
    const u=clamp((x-p.a)/(p.z-p.a),0,1)
    if(p.b.kind==='antenna')return p.y+.58*Math.sin(Math.PI*u)
    if(p.b.kind==='clock')return p.y-4*u
    return p.y+.5*Math.sin(2*Math.PI*u)
  }
  return p.y
}
export const foeX=(e,t)=>e.x+Math.sin(t/(e.vac?50:34)+e.id)*(e.vac?2:1.2)
export const fanOn=t=>t%180<135
for(const [i,kind] of plan.entries()){
  const x=i*30,b={x,i,kind,parts:[],gaps:[],foes:[],high:false}
  blocks.push(b)
  function add(a,z,y=0,type='floor',speed=0){
    const p={id:surfaces.length,a:x+a,z:x+z,y,kind:type,speed,b}
    b.parts.push(p);surfaces.push(p)
  }
  function base(...gaps){
    let a=i?0:-6
    for(const [l,r] of gaps){
      add(a,l)
      const gap={a:x+l,z:x+r}
      holes.push(gap);b.gaps.push(gap)
      a=r
    }
    add(a,i===25?38:30)
  }
  function foe(at,vac=false){
    const e={id:enemies.length,x:x+at,vac}
    enemies.push(e);b.foes.push(e)
  }
  function arc(at,w=6,y=0){
    for(let n=1;n<4;n++)chips.push({id:chips.length,x:x+at+n*w/4,y:y+.65+Math.sin(n*Math.PI/4)*(w===6?2:.55)})
  }
  // D = air jump, R/L = kick off the right/left plate. The trail is a clue,
  // not a set of mandatory pickups. Each runner opens their own folded path.
  function secret(name,order,launch,right,left,y,trail){
    b.high=true
    b.secret={name,order,launch,trail}
    b.walls=[right,left].map(([at,low,high],j)=>({x:x+at,low,high,side:j?-1:1}))
    add(right[0],24.9,y,'secret',18)
  }
  function drag(a,z){
    add(a,z,0,'drag',-3)
  }
  switch(kind){
    case 'intro':base();add(14,15.2,.43,'crate');arc(13,3);break
    case 'training':
      base();add(6,11,1.3,'roof');add(14,21,1.3,'roof',2)
      b.high=true;add(8,22,3.85,'express',4);arc(2);arc(5,6,2.1);break
    case 'rail':case 'cross':
      b.high=true
      base([8,10.4],[11,22])
      add(11,22,-1.45,'trench',-2)
      add(11,22,0,'bridge',2.4)
      add(5,12,1.62,'rail')
      add(16.8,25,3.1,'roof',1.8)
      arc(1);arc(11,6,3.1)
      if(kind==='cross'){add(7,22,4.7,'zip',4);foe(25,true)}
      break
    case 'fan':case 'spring':
      base([17,20.4]);b.high=true
      add(kind==='fan'?8:6,kind==='fan'?10:9,0,kind)
      add(12,24,3.8,'roof',2.5);foe(12);arc(15,6);break
    case 'lift':
      base([15,18.3]);add(6,12,1,'lift');add(15,24,2.38,'roof',3)
      b.high=true;arc(13,6);break
    case 'zip':
      base([11,14.4],[21,23.5]);add(6,21,1.9,'zip',2.5)
      b.high=true;arc(10,6);break
    case 'servers':
      base([9,12.5],[21,24.5]);add(3,8,1.4,'roof');add(12,18,2.2,'roof',3)
      add(9,22.5,4.95,'express',6)
      b.high=true;arc(7.6,6);arc(20,6);arc(6,6,3.45);break
    case 'boxes':
      base();add(12,14,1,'crate');add(17,19,.7,'crate');foe(24,true)
      // One-sided kick plates. X is the contact point of the runner's centre.
      b.walls=[{x:x+7.7,low:1.45,high:4.15,side:1},{x:x+4.7,low:2.9,high:5.7,side:-1}]
      b.high=true;add(7.7,24,4.85,'express',14)
      arc(3.2);arc(5,6,4.4);break
    case 'antenna':
      base();drag(10,16);add(11,14,1.35,'roof');add(18,20,.85,'crate');foe(23)
      secret('Funkloch','DRL',2.55,[9,3.15,5.25],[6,5.35,7.85],7.35,
        [[4,2.25],[5.55,2.95,'D'],[7,4.42],[8.65,4.98],[7.5,6.45],[6.36,7.4],[8.25,9.45],[10,10.1]])
      break
    case 'clock':
      base();drag(10,19);add(12,13.8,.85,'crate');add(16.7,18.3,1.45,'crate');foe(22,true)
      add(10.5,15,3.1,'roof',1.6)
      secret('Zeitsprung','RLD',4.15,[7.7,1.45,4.15],[4.7,2.9,5.7],9.6,
        [[5.6,2.35],[7.1,2.94],[6.35,4.42],[5.1,5.52],[6.4,7.4],[8.15,8.48,'D'],[10,10.28],[11.5,10.72]])
      break
    case 'storm':
      base();drag(9,14);add(10.5,15,1.25,'roof');add(16,19,2.55,'roof',2);drag(18,23);foe(21,true)
      add(1.7,5.25,3.15,'catch',7)
      secret('Blitzableiter','RDL',4.65,[8.35,1.5,3.85],[4.05,5.72,7.95],7.75,
        [[6,2.22],[7.7,2.87],[7.1,4.38],[5.8,5.45,'D'],[4.42,6.85],[5.95,9.12],[8.1,10.02]])
      break
    case 'cascade':
      base([17,20.4]);b.high=true
      add(4,6.5,0,'spring');add(9,12,3.15,'spring')
      add(15,23,6.35,'roof',5);foe(13);arc(14.5);arc(8,6,4.6)
      break
    case 'subway':
      base([8,24]);b.high=true
      add(8,24,-1.45,'trench',-1.6);add(5.5,10,1.55,'roof')
      add(12,16,2.9,'roof');add(18.5,24,4.2,'zip',6)
      arc(7,6,1.55);arc(13,6,2.9);break
    case 'pistons':
      base();b.high=true
      for(let j=0;j<3;j++)add(5+j*5.2,8.5+j*5.2,j*Math.PI,'piston',2)
      add(20,25,3.15,'roof',5);drag(8.5,19);foe(22)
      arc(1.5);arc(16,6,1.65);break
    case 'finish':
      base([10,13.8],[21,25.25]);arc(8.8);arc(20);break
  }
  if(i>=3&&i<25){
    // Keep the launch cue clear and leave an item for the low route.
    packs.push({x:x+(b.secret?8:2),y:.72,item:[1,4,3,2,1,3,2][(i-3)%7],id:packs.length})
    if(i%2===0)packs.push({x:x+27,y:.72,item:i%4?2:3,id:packs.length})
  }
}
export const idle=()=>({dir:0,jump:false,use:false})
export function controls(p,input,t){
  if(input.dir&&t>=0)p.tap=input.dir
  if(input.jump&&!p.input.jump)p.buffer=t+7
  if(input.use&&!p.input.use)p.use=true
  p.input=input
}
export function move(s,p){
  const t=s.t
  if(p.dnf||p.finish!=null||p.reset>t)return
  const old=surfaces[p.floor],dir=p.input.dir||p.tap||0
  p.tap=0
  const b=blockAt(p.x),walls=b.walls
  const kick=p.wallUntil>=t&&p.wall&&p.wall!==p.lastWall
  const nearWall=walls?.some(w=>w.side!==p.lastWall&&p.v*w.side>0&&Math.abs(w.x-p.x)<.65&&p.y>=w.low&&p.y<=w.high)
  const jumping=p.buffer>=t && (p.edge>=t||kick||p.air&&!nearWall)
  if(jumping){
    p.spring=old?.kind==='spring'
    if(kick){
      p.v=-p.wall*9.6;p.vy=13.6;p.lastWall=p.wall
      p.wallAt=t;p.lock=t+20;p.wall=0;p.wallUntil=-1
    }else if(p.edge>=t){
      p.vy=p.spring?17:12;p.air=true
    }else{
      p.vy=11.6;p.air=false;p.doubleAt=t
    }
    if(b.secret&&(kick||p.doubleAt===t)){
      const step=kick?(p.lastWall===1?'R':'L'):'D'
      p.chain=((p.chain||'')+step).slice(-3)
      if(b.secret.order===p.chain){p.openPath=b.i;p.unfold=t}
    }
    p.jumpAt=t;p.edge=p.buffer=-100;p.floor=-1
  }
  if(!p.input.jump&&!p.spring&&p.vy>6&&!(p.lock>t))p.vy=6
  const rate=dir===0||dir*p.v<0?36:24, accel=rate*DT*(old?1:.65)
  const speed=(p.boost>t?10.4:8)*(p.slow>t?p.factor:1)
  if(!(p.lock>t)&&!(p.wall&&p.grip>t)){
    p.v+=clamp(speed*dir-p.v,-accel,accel)
    if(p.slow>t)p.v=clamp(p.v,-speed,speed)
  }
  const ox=p.x,oy=p.y
  let carry=old?.speed||0
  if(old?.kind==='trench'&&p.x>=old.z-.25)carry=0
  p.x=clamp(p.x+(p.v+carry)*DT,0,LENGTH+1)
  if(old?.kind==='trench'&&p.x>=old.z&&!jumping){p.y=0;p.floor=-1}
  if(old?.kind==='trench'&&p.x<old.a&&!jumping){p.y=0;p.floor=-1}
  if(old?.kind==='fan'&&fanOn(t)&&!jumping){p.vy=16;p.spring=true;p.air=true;p.floor=-1;p.edge=-100}
  if(old&&p.floor===old.id&&(p.x<old.a||p.x>old.z))p.floor=-1
  if(p.floor>=0)p.y=height(s,old,p.x)
  else{
    p.y+=p.vy*DT-16*DT*DT
    p.vy-=32*DT
    if(walls)for(const w of walls){
      if(p.y<w.low||p.y>w.high||(w.x-ox)*w.side<0||(p.x-w.x)*w.side<0)continue
      p.x=w.x;p.v=0;p.lock=0
      if(w.side!==p.lastWall){
        if(p.wall!==w.side)p.grip=t+14
        p.wall=w.side;p.wallUntil=t+6;p.vy=Math.max(-2.2,p.vy)
      }
    }
  }
  // One-way ledges. An occupied hinged bridge stays solid until the rider leaves.
  const next=blockAt(p.x)
  if(next!==b){p.chain='';p.openPath=null}
  for(const a of next.parts){
    if(p.x<a.a||p.x>a.z||a.kind==='bridge'&&!active(s,next)&&old!==a)continue
    if(a.kind==='secret'&&p.openPath!==next.i)continue
    const h=height(s,a,p.x)
    if(p.vy>0||p.y>h+.001||oy<h-.045&&a.kind!=='floor')continue
    if(a.kind==='floor'&&oy<-.05&&old?.kind!=='trench')continue
    if(a.kind==='crate'&&oy<a.y-.05)continue
    if(p.floor<0||h>=p.y){p.y=h;p.floor=a.id}
  }
  // Low training crates can be climbed even after a missed jump.
  for(const a of next.parts)if(a.kind==='crate'&&p.y<a.y&&p.x>=a.a&&ox<a.a){
    p.y=a.y;p.floor=a.id;p.vy=0;p.v*=.42;p.bump=t
  }
  if(p.floor>=0){
    p.chain=''
    if(surfaces[p.floor].kind!=='secret')p.openPath=null
    if(p.vy<-2)p.land=t
    p.vy=0;p.edge=t+6;p.spring=p.air=false
    p.wall=p.lastWall=p.lock=0;p.wallUntil=-1
  }
}
