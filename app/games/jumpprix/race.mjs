import {LENGTH,GATES,blocks,blockAt,active,surfaces,foeX,chips,packs,move,idle,controls} from '../../public/jumpprix/course.js'

export const live=p=>p.finish==null&&!p.dnf
const switches=blocks.filter(b=>['rail','cross'].includes(b.kind))
const rng=(n,k)=>Math.abs(Math.sin(n*132.4+k*83.92)*17543)%1
export function race(roster,round=1){
  return {round,t:-180,phase:'race',end:9000,rolls:[],switches:{},cool:{},dead:{},start:round,
    players:roster.map((u,i)=>({...u,slot:i,ack:0,x:0,y:0,v:0,vy:0,floor:0,edge:6,buffer:-100,
      input:idle(),item:0,boost:0,shield:0,guard:0,slow:0,reset:0,split:[],falls:0,defends:0,
      shortcuts:0,secrets:0,gain:0,rank:1,coins:0,seen:new Set(),routes:new Set(),touch:0,
      decision:u.level==null?0:Math.round([21,12,7][u.level]+rng(i,round)*[12,7,5][u.level])}))}
}
function switchOn(s,b,remote){
  if(!b||s.switches[b.i]?.end+90>s.t)return false
  const open=s.t+(remote?36:0)
  s.switches[b.i]={open,end:open+(remote?150:132)}
  return true
}
function item(s,p){
  if(!p.use)return
  p.use=false
  if(p.reset>s.t||p.revive>s.t||p.x>=LENGTH-8)return
  const t=s.t
  if(p.coins===5&&p.boost<=t&&(!p.item||p.item===1)){
    p.boost=t+48;p.coins=0;return
  }
  switch(p.item){
    case 1:if(p.boost>t)return;p.boost=t+108;break
    case 2:{
      if(p.x>=LENGTH-25||s.rolls.length>=3||s.rolls.some(r=>r.owner===p.id)||p.floor<0)return
      const x=p.x+(p.input.dir<0?-1:1)*1.6
      if(x<0||blocks.some(b=>Math.abs(x-b.x-1)<1.1))return
      if(s.players.some(q=>Math.abs(q.x-x)<.9&&Math.abs(q.y-p.y)<1.2))return
      s.rolls.push({owner:p.id,x,y:p.y,v:p.input.dir<0?-5:10,at:t+27,end:t+207})
      break
    }
    case 3:if(p.shield>t)return;p.shield=t+72;break
    case 4:if(!switchOn(s,switches.find(b=>b.x+10>p.x&&b.x-p.x<75),true))return;break
    default:return
  }
  p.used=t;p.item=0
}
function hit(p,t,factor=.55,duration=39){
  if(p.guard>t||p.reset>t||p.x>=LENGTH-8)return
  p.guard=t+84
  if(p.shield>t){p.shield=0;p.defends++;p.saved=t;return}
  p.slow=t+duration;p.factor=factor;p.hit=t;p.v*=factor
}
function bot(s,p){
  // Plan the next reachable landing, then commit a normal input, never a velocity.
  const level=p.level,t=s.t,b=blockAt(p.x),local=p.x-b.x
  const retry=p.failed===b.i
  const skill=retry ? .5 : rng(p.slot+s.round,b.i)
  // Scout the next fork before reaching it. A hit invalidates the high jump.
  const look=blockAt(p.x+[1,5,11][level])
  if(p.scouted!==look.i){
    p.scouted=look.i
    const choice=rng(p.slot+s.round,look.i)
    if(look.high&&choice>[.15,.58,1][level]&&look.i>1&&!retry)
      p.brake=t+Math.round((level===0?18:16)+choice*9)
  }
  const brake=p.brake>t&&p.floor>=0&&!retry
  const high=!brake&&!retry&&skill<[.12,.52,.9][level]&&p.slow<=t&&p.v>=6.8
  const margin=[1.55,1.1,.85][level]+(skill-.5)*[2.2,1.05,.45][level]
  const floor=surfaces[p.floor], speed=Math.max(0,p.v)+(floor?.speed||0)
  const reach=speed*.75
  let jump=false
  if(p.floor>=0&&p.reset<=t){
    const gap=b.gaps.find(g=>g.a>p.x&&g.a-p.x<2.6)
    if(gap&&p.y<1&&gap.a-p.x<margin&&gap.z-p.x<reach+.35)jump=true
    if(gap&&p.y<1&&p.slow>t&&gap.z-p.x>reach&&gap.a-p.x<1.6){
      controls(p,{dir:-1,jump:false,use:false},t)
      p.decision=t+6
      return
    }
    if(high&&b.high&&p.y===0){
      if(b.secret)jump=local>=b.secret.launch&&local<b.secret.launch+1
      else if(b.walls)jump=local>4.1&&local<5.4
      else if(b.kind==='training')jump=local>2.65&&local<3.8
      else if(local>=.65+skill&&local<2.45&&!['spring','fan'].includes(b.kind))jump=true
    }
    if(floor?.kind==='rail'&&floor.z-p.x<.56&&active(s,b))jump=true
    if(floor?.kind==='spring'&&(b.kind==='cascade'||local>7))jump=true
    if((b.kind==='subway'&&floor?.kind==='roof'||floor?.kind==='piston')&&floor.z-p.x<1.6)jump=true
    // At the bottom of its travel the lift only gives us a short interval
    // above the upper roof. Delay take-off to put the apex over its edge.
    if(floor?.kind==='lift'&&local>(level===2?11.55:10.45))jump=true
    if(floor?.kind==='roof'&&b.kind==='servers'&&floor.z-p.x<(high?2.45:.85))jump=true
    if(local>18&&local<21&&b.kind==='zip'&&p.y>1)jump=true
    if(b.parts.some(a=>a.kind==='crate'&&a.y>p.y&&a.a-p.x>0&&a.a-p.x<2.4))jump=true
    const danger=s.rolls.some(r=>r.owner!==p.id&&Math.abs(r.x-p.x)<2.4&&r.at<=t+10)
    if((danger||b.foes.some(e=>Math.abs(foeX(e,t)-p.x-1.6)<1&&!s.dead[e.id]))&&p.y<1&&skill<.55+level*.21)jump=true
    if(jump)p.hold=t+(b.walls||b.kind==='training'||b.kind==='servers'?17:30)
  }else if(!p.input.jump&&p.reset<=t){
    const rebound=p.wall&&p.wallUntil>=t&&p.wall!==p.lastWall
    const express=high&&p.vy<=1&&(b.kind==='training'&&local<8||b.kind==='servers'&&local<11&&p.y>3)
    const trick=b.secret&&p.air&&local<10&&p.slow<=t&&
      (b.kind==='antenna'&&!p.chain&&p.vy<=1.5||
       b.kind==='clock'&&p.chain==='RL'&&p.vy<=2||
       b.kind==='storm'&&p.chain==='R'&&t-p.wallAt>=14)
    const rescue=p.y<.35&&p.vy<0&&b.gaps.some(g=>p.x>=g.a&&p.x<g.z)&&(level>0||skill<.45)
    if(rebound||trick||p.air&&(express||rescue))p.hold=t+(rebound?10:trick?(b.kind==='storm'?8:15):26)
  }
  const near=s.players.some(q=>q!==p&&live(q)&&q.x>p.x&&q.x-p.x<6)
  const threat=s.rolls.some(r=>r.owner!==p.id&&Math.abs(r.x-p.x)<5)||b.foes.length>0
  const use=(p.coins===5||p.item===1||p.item===2&&near||p.item===3&&threat||p.item===4&&
    switches.some(k=>k.x-p.x<10&&k.x-p.x>0))&&!p.input.use
  controls(p,{dir:brake?0:1,jump:p.hold>t,use},t)
  p.decision=t+[5,3,2][level]
}
export function order(a,b){
  if(a.finish!=null||b.finish!=null)return (a.finish??Infinity)-(b.finish??Infinity)
  return Number(!!a.out)-Number(!!b.out)||b.split.length-a.split.length||b.x-a.x||(a.split.at(-1)||0)-(b.split.at(-1)||0)
}
export function rankings(s){
  const list=s.players.slice().sort(order)
  let leader
  list.forEach((p,i)=>{
    if(!leader||order(p,leader)>=(p.finish!=null?1:1e-8)){leader=p;p.rank=i+1}
    else p.rank=leader.rank
  })
  return list
}
// Resolve claims together. Compare entry fractions before applying rotating tie priority.
function collect(s,prev){
  for(const a of packs){
    if(s.cool[a.id]>s.t)continue
    let best,when=Infinity,priority=Infinity
    for(const p of s.players){
      if(!live(p)||p.item||p.reset>s.t||p.seen.has('p'+a.id)||Math.abs(p.x-a.x)>.55||Math.abs(p.y+.7-a.y)>.85)continue
      const old=prev[p.slot],dx=p.x-old.x,dy=p.y-old.y
      const entry=Math.max(0,dx?(a.x-Math.sign(dx)*.55-old.x)/dx:0,dy?(a.y-.7-Math.sign(dy)*.85-old.y)/dy:0)
      const pr=(p.slot+a.id+s.round)%s.players.length
      if(entry<when||entry===when&&pr<priority){best=p;when=entry;priority=pr}
    }
    if(best){best.item=a.item;best.pick=s.t;best.seen.add('p'+a.id);s.cool[a.id]=s.t+210}
  }
}
export function tick(s){
  if(s.phase!=='race'||++s.t<0)return
  const t=s.t,prev=s.players.map(p=>({x:p.x,y:p.y}))
  const crossings=[]
  for(const p of s.players){
    if(!live(p)||p.reset>t)continue
    if(p.level!=null&&p.decision<=t)bot(s,p)
    item(s,p)
    move(s,p)
    const b=blockAt(p.x),floor=surfaces[p.floor],ox=prev[p.slot].x
    if(floor?.kind==='rail'&&p.land===t)switchOn(s,b,false)
    if(floor?.kind==='secret'&&p.land===t&&!p.seen.has('secret'+b.i)){
      p.secrets++;p.seen.add('secret'+b.i);p.discovery=t;p.secretName=b.secret.name
    }
    if(floor&&b.high&&['roof','zip','bridge','express','secret'].includes(floor.kind)&&p.x>=floor.z-.85&&!p.routes.has(b.i)){
      p.shortcuts++;p.routes.add(b.i)
    }
    if(p.y< -3.2){
      p.failed=b.i;p.x=b.x+1;p.y=0;p.v=p.vy=0;p.floor=b.parts[0].id;p.reset=t+39;p.falls++
      p.guard=p.revive=p.reset+90;p.edge=p.reset+6;p.buffer=-1;p.use=false;p.boost=p.slow=0
      p.wall=p.lastWall=p.lock=0;p.wallUntil=-1;p.spring=p.air=false
      p.chain='';p.openPath=null
      continue
    }
    for(const a of chips)if(p.coins<5&&!p.seen.has(a.id)&&Math.abs(p.x-a.x)<.49&&Math.abs(p.y+.65-a.y)<.8){
      p.seen.add(a.id);p.coins++;p.chip=t
    }
    for(const e of b.foes){
      if(s.dead[e.id]||Math.abs(p.x-foeX(e,t))>.68||p.y>.8||p.y<-.3)continue
      if(!e.vac&&p.vy<0&&prev[p.slot].y>.57){s.dead[e.id]=1;p.vy=8;p.spring=true;p.y=.8;p.floor=-1}
      else hit(p,t,.64,32)
    }
    const cross=x=>(t+(x-ox)/(p.x-ox))*1000/60
    const gate=GATES[p.split.length]
    if(ox<gate&&p.x>=gate)p.split.push(cross(gate))
    if(p.x>=LENGTH&&p.split.length===GATES.length){
      const time=cross(LENGTH)
      if(time<=s.end*1000/60){
        crossings.push({p,time,x:p.x})
        p.finish=time;p.x=LENGTH;p.v=0
        s.end=Math.min(s.end,time*60/1000+1200)
      }
    }
  }
  if(crossings.length&&s.firstAt==null){
    s.firstAt=Math.min(...crossings.map(c=>c.time))
    const fraction=s.firstAt*.06-t
    for(const p of s.players){
      const start=prev[p.slot].x,end=crossings.find(c=>c.p===p)?.x??p.x
      p.photoX=start+(end-start)*fraction
    }
  }
  collect(s,prev)
  for(const r of s.rolls){
    if(r.at>t)continue
    r.x+=r.v/60
    if(r.x>=LENGTH-8||r.x<0){r.end=t;continue}
    const b=blockAt(r.x)
    if(!b.parts.some(a=>a.a<=r.x&&a.z>=r.x&&Math.abs(a.y-r.y)<.18&&(a.kind!=='bridge'||active(s,b)))){r.end=t;continue}
    for(const p of s.players)if(live(p)&&p.id!==r.owner&&Math.abs(p.x-r.x)<.74&&Math.abs(p.y-r.y)<.95)hit(p,t)
  }
  s.rolls=s.rolls.filter(r=>r.end>t)
  if(t>240)for(const p of s.players){
    if(!live(p)||p.vy>=0||p.guard>t||p.touch>p.jumpAt||p.jumpAt==null||p.x>=LENGTH-8)continue
    for(const q of s.players){
      if(p===q||!live(q)||q.guard>t||q.x>=LENGTH-8||Math.abs(q.x-p.x)>.56||prev[p.slot].y-prev[q.slot].y<1.38||p.y-q.y>1.38)continue
      p.touch=t;p.vy=7;p.spring=true;p.floor=-1;hit(q,t,.9,18);break
    }
  }
  rankings(s)
  for(const p of s.players)if(p.split.length&&p.first==null)p.first=p.rank
  if(t+1>=s.end||!s.players.some(live)){
    s.phase='finished'
    for(const p of s.players){
      if(p.finish==null)p.dnf=true
      else p.gain=Math.max(0,p.first-p.rank)
    }
  }
}
export function result(s){
  const people=s.players.filter(p=>p.level==null),places=s.players.map(()=>[])
  for(const p of s.players)if(!p.dnf)places[p.rank-1].push(p.id)
  return {places,participants:people.map(p=>p.id),dnfIds:people.filter(p=>p.dnf).map(p=>p.id)}
}
