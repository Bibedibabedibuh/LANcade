import {fireballs} from './fire.mjs'
import {credit,itemState,abilities,cargo,letGo} from './items.mjs'
import {classicState,advanceFoes} from './foes.mjs'
import {bodyHeight,PY,PACK_COOLDOWN,courseFor,active,switched,foeX,move,idle,controls} from '../../public/jumpprix/course.js'

import {live,item,enemiesAt,objects,rivals,switchOn} from './interactions.mjs'
export {live}
const rng=(n,k)=>Math.abs(Math.sin(n*132.4+k*83.92)*17543)%1
export function race(roster,round=1,track='cloud'){
  return {round,track,t:-180,phase:'race',end:9000,rolls:[],fireballs:[],loose:[],drops:[],opened:{},turns:{},pause:{},switches:{},cool:{},dead:{},start:round,
    ...classicState(courseFor({track})),...itemState(courseFor({track})),
    players:roster.map((u,i)=>({...u,slot:i,ack:0,x:0,y:0,v:0,vy:0,meter:0,floor:0,edge:6,buffer:-100,
      input:idle(),item:0,boost:0,shield:0,guard:0,slow:0,reset:0,split:[],falls:0,defends:0,
      shortcuts:0,secrets:0,gain:0,rank:1,coins:0,dragons:0,seen:new Set(),routes:new Set(),touch:0,
      decision:u.level==null?0:Math.round([21,12,7][u.level]+rng(i,round)*[12,7,5][u.level])}))}
}
// Save the second jump for a real shortfall. Spending it just before a
// reachable bank can put a runner over the *next* pit with no jump left.
function needsRescue(s,p,b){
  if(!(p.air||p.edge>=s.t)||p.vy>=0||p.y>2.2||!b.gaps.length)return false
  const copy={...p,input:{...p.input,jump:false},buffer:-1}
  for(let f=1;f<=24;f++){
    move({...s,t:s.t+f},copy)
    if(copy.floor>=0)return false
    if(copy.y<-.3&&b.gaps.some(g=>copy.x>=g.a&&copy.x<g.z))return true
  }
  return false
}
const groundPipe=a=>a.kind==='pipe'&&(a.bottom??0)<=0
function bot(s,p){
  // Plan the next reachable landing, then commit a normal input, never a velocity.
  const {blockAt,surfaces,rails,classic}=courseFor(s)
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
  const high=!brake&&!retry&&skill<[.12,.52,.9][level]&&p.slow<=t&&p.v>=5.8
  const margin=[1.55,1.1,.85][level]+(skill-.5)*[2.2,1.05,.45][level]
  const floor=surfaces[p.floor], speed=Math.max(0,p.v)+(floor?.speed||0)
  const reach=speed*.9
  let jump=false
  if(p.floor>=0&&p.reset<=t){
    const gap=b.gaps.find(g=>g.a>p.x&&g.a-p.x<2.6)
    if(gap&&(floor?.kind==='floor'||floor?.kind==='pipe'||p.y<1)&&gap.a-p.x<margin&&gap.z-p.x<reach+.35)jump=true
    if(floor?.kind==='coin'&&b.gaps.some(g=>g.a>p.x&&g.a-p.x<4))jump=true
    if(high&&b.kind==='pipes'&&floor?.kind==='pipe'&&local<13)jump=true
    if(gap&&p.y<1&&p.slow>t&&gap.z-p.x>reach&&gap.a-p.x<1.6){
      controls(p,{dir:-1,jump:false,use:false},t)
      p.decision=t+6
      return
    }
    if(classic!=null){
      if(floor?.kind==='spring'||gap&&gap.a-p.x<1.6)jump=true
      if(b.parts.some(a=>a.kind==='cliff'&&a.y>p.y&&a.a>p.x&&a.a-p.x<2.6))jump=true
    }
    if(classic==null&&high&&b.high&&p.y===0){
      if(b.secret)jump=local>=b.secret.launch&&local<b.secret.launch+1
      else if(b.walls)jump=local>4.1&&local<5.4
      else if(b.kind==='training')jump=local>2.65&&local<3.8
      else if(local>=.65+skill&&local<2.45&&!['spring','fan'].includes(b.kind))jump=true
    }
    if(['spring','clouds'].includes(b.kind)&&floor?.y>1&&local<15&&floor.z-p.x<1.25)jump=true
    if(floor?.kind==='rail'&&floor.z-p.x<.56&&active(s,b))jump=true
    if(floor?.kind==='spring'&&(b.kind==='cascade'||local>7))jump=true
    if((b.kind==='subway'&&floor?.kind==='roof'||floor?.kind==='piston')&&floor.z-p.x<1.6)jump=true
    // At the bottom of its travel the lift only gives us a short interval
    // above the upper roof. Delay take-off to put the apex over its edge.
    if(floor?.kind==='lift'&&local>(level===2?11.55:10.45))jump=true
    if((floor?.kind==='roof'&&['cave','summit','fort','islands','pipes'].includes(b.kind)||floor?.kind==='cap')&&floor.z-p.x<(high?1.5:.85))jump=true
    if(local>18&&local<21&&b.kind==='zip'&&p.y>1)jump=true
    if(p.blocked||b.parts.some(a=>(groundPipe(a)||a.kind==='crate'&&!switched(s))&&a.y>p.y&&a.a-p.x>0&&a.a-p.x<2.4))jump=true
    const danger=s.rolls.some(r=>r.owner!==p.id&&Math.abs(r.x-p.x)<2.4&&r.at<=t+10)
    const foe=s.actors?s.actors.some(a=>!a.hidden&&s.dead[a.id]==null&&Math.abs(a.x-p.x-1.7)<1&&Math.abs(a.y-p.y)<1.15):
      b.foes.some(e=>Math.abs(foeX(e,t,s)-p.x-1.6)<1&&!s.dead[e.id])
    const shot=s.shots?.some(r=>Math.abs(r.x-p.x-1.6)<1&&Math.abs(r.y-p.y)<1)
    if((danger||foe||shot)&&(s.actors||p.y<1)&&skill<.55+level*.21)jump=true
    if(jump)p.hold=t+(classic!=null&&p.blocked?21:b.walls&&speed<7?25:b.walls||b.kind==='training'||b.kind==='cave'?17:30)
    else p.hold=t
  }else if(p.wall&&p.input.jump){
    p.hold=t
  }else if(!p.input.jump&&p.reset<=t){
    const rebound=p.wall&&p.wallUntil>=t&&p.wall!==p.lastWall
    const express=classic!=null?p.vy<=1.5&&(p.spring||p.blocked||b.parts.some(a=>
      (groundPipe(a)||a.kind==='cliff')&&a.y>p.y-.4&&a.a-p.x<3&&a.z>p.x)):high&&p.vy<=1&&(b.kind==='training'&&local<8||b.kind==='cave'&&local<11&&p.y>3||
      b.kind==='pipes'&&local>9&&local<15&&p.y>1.8)
    const trick=b.secret&&p.air&&local<10&&p.slow<=t&&
      (b.kind==='antenna'&&!p.chain&&p.vy<=1.5||
       b.kind==='clock'&&p.chain==='RL'&&p.vy<=2||
       b.kind==='storm'&&p.chain==='R'&&t-p.wallAt>=14)
    const rescue=(retry||level>0||skill<.45)&&needsRescue(s,p,b)
    if(rebound||trick||p.air&&express||rescue)p.hold=t+(rebound?10:trick?(b.kind==='storm'?8:speed<7?25:15):26)
  }
  const near=s.players.some(q=>q!==p&&live(q)&&q.x>p.x&&q.x-p.x<6)
  const threat=s.rolls.some(r=>r.owner!==p.id&&Math.abs(r.x-p.x)<5)||b.foes.length>0
  const grab=level>0&&!p.carry&&s.loose.some(r=>r.ready<=t&&r.x-p.x>-.25&&r.x-p.x<.9&&Math.abs(r.y-p.y)<.7)
  const target=p.flower&&!p.riding&&(s.actors||b.foes).some(a=>s.dead[a.id]==null&&!a.hidden&&
    a.x>p.x&&a.x<p.x+6&&Math.abs((a.y??0)-p.y)<1.5)
  const use=grab||!p.carry&&(target||p.coins===5||p.item===1||p.item===2&&near||p.item===3&&threat||p.item===4&&
    (b.gaps.length>0||rails.some(k=>k.x-p.x<10&&k.x-p.x>0)))&&!p.input.use
  controls(p,{dir:brake?0:1,walk:!!(p.flower&&use&&!target&&!grab),jump:p.hold>t&&!(p.floor>=0&&p.input.jump),use},t)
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
  for(const a of courseFor(s).packs){
    if(s.cool[a.id]>s.t)continue
    let best,when=Infinity,priority=Infinity
    for(const p of s.players){
      const mid=bodyHeight(p)/2,radius=mid+10/PY
      if(!live(p)||p.item||p.reset>s.t||p.seen.has('p'+a.id)||Math.abs(p.x-a.x)>.55||Math.abs(p.y+mid-a.y)>radius)continue
      const old=prev[p.slot],dx=p.x-old.x,dy=p.y-old.y
      const entry=Math.max(0,dx?(a.x-Math.sign(dx)*.55-old.x)/dx:0,dy?(a.y-mid-Math.sign(dy)*radius-old.y)/dy:0)
      const pr=(p.slot+a.id+s.round)%s.players.length
      if(entry<when||entry===when&&pr<priority){best=p;when=entry;priority=pr}
    }
    if(best){best.item=a.item;best.pick=s.t;best.seen.add('p'+a.id);s.cool[a.id]=s.t+PACK_COOLDOWN}
  }
}
export function tick(s){
  if(s.phase!=='race'||++s.t<0)return
  const t=s.t,prev=s.players.map(p=>({x:p.x,y:p.y}))
  const {blockAt,surfaces,length:LENGTH,gates:GATES}=courseFor(s)
  const crossings=[],switchesHit=new Set()
  for(const p of s.players){
    if(!live(p)||p.reset>t)continue
    if(p.level!=null&&p.decision<=t)bot(s,p)
    item(s,p)
    move(s,p)
    const b=blockAt(p.x),floor=surfaces[p.floor],ox=prev[p.slot].x
    if(floor?.kind==='rail'&&p.land===t)switchesHit.add(b)
    if(floor?.kind==='secret'&&p.land===t&&!p.seen.has('secret'+b.i)){
      p.secrets++;p.seen.add('secret'+b.i);p.discovery=t;p.secretName=b.secret.name
    }
    if(floor&&b.high&&['roof','cap','zip','bridge','express','secret'].includes(floor.kind)&&p.x>=floor.z-.85&&!p.routes.has(b.i)){
      p.shortcuts++;p.routes.add(b.i)
    }
    if(p.y< -3.2){
      p.failed=b.i;p.x=b.spawn?.x??b.x+1;p.y=0;p.v=p.vy=0;p.floor=b.spawn?.floor??b.parts[0].id;p.reset=t+(p.extra?6:39);p.falls++
      if(p.extra)p.extra--
      if(cargo(p.carry)){p.y=0;letGo(s,p)}
      if(s.actors){
        if(p.mouth==='key'){p.carry='key';letGo(s,p)}
        p.mouth=null;p.tongue=p.turnYoshi=undefined
        p.cape=p.riding=false;p.takeoff=p.flight=p.float=0;p.climbing=false
      }
      p.guard=p.revive=p.reset+90;p.edge=p.reset+6;p.buffer=-1;p.use=false;p.boost=p.slow=0
      p.wall=p.lastWall=p.lock=p.meter=0;p.wallUntil=-1;p.spring=p.air=false
      p.flower=false;p.fireHold=p.fireSpin=undefined
      p.carry=null;p.spin=false;p.star=0;p.big=false;p.chain='';p.openPath=null
      continue
    }
    for(const a of b.chips){
      const mid=bodyHeight(p)/2
      if(Math.abs(p.x-a.x)>=.49||Math.abs(p.y+mid-a.y)>mid+(a.dragon?18:10)/PY||p.seen.has(a.id))continue
      if(s.actors){
        if(!a.dragon&&switched(s))continue
        credit(p,t,a.dragon)
      }else if(a.dragon){p.dragons++;p.dragonAt=t;p.coins=5}
      else if(!!a.brown===switched(s)&&p.coins<5)p.coins++
      else continue
      p.seen.add(a.id);p.chip=t;p.chipId=a.id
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
  // Resolve shared contacts only after every runner has seen the same surfaces and enemies.
  advanceFoes(s)
  if(s.actors)abilities(s)
  fireballs(s)
  enemiesAt(s,prev)
  for(const b of switchesHit)switchOn(s,b,false)
  if(crossings.length&&s.firstAt==null){
    s.firstAt=Math.min(...crossings.map(c=>c.time))
    const fraction=s.firstAt*.06-t
    for(const p of s.players){
      const start=prev[p.slot].x,end=crossings.find(c=>c.p===p)?.x??p.x
      p.photoX=start+(end-start)*fraction
    }
  }
  collect(s,prev)
  objects(s,prev)
  rivals(s,prev)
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
