import {R,HZ,courses,tours,distance,narrow,onMat} from '../../public/rtminigolf/courses.js'
import {launch,fly,cup,speed} from '../../public/rtminigolf/flight.js'
import {remaining} from './routes.mjs'
import {botPlan} from './bots.mjs'
import {wakeOnSurface,boardTilt} from '../../public/rtminigolf/blue-motion.js'

const time=t=>Math.round(t*HZ)
function begin(m){
  m.phase='countdown'
  m.speed=1
  m.tick=-time(3)
  m.gate=0
  m.waters=0
  m.tilt=courses[m.hole].plan===19?-1:undefined
  m.events=[]
  const [x,y]=courses[m.hole].tee
  m.overlaps=new Set()
  for(const p of m.players){
    Object.assign(p,{x,y,vx:0,vy:0,rolling:false,shots:0,launched:null,done:!!p.dnf,holed:false,
      readyAt:0,gate:0,ghost:0,reset:0,shield:0,hits:[],helper:null,contact:false,banks:0,rim:false,z:0,vz:0,inside:false,
      safe:{x,y},version:p.version+1,botAt:null,landedAt:null,clap:null,transit:null,ride:null,convey:null,tilt:m.tilt,wait:0,lit:false,key:null,broken:false})
  }
}
export function match(roster,round,seconds=80,random=Math.random,{tour=0,contacts=true,scoring='strokes'}={}){
  const players=roster.map((p,index)=>({...p,slot:index,version:0,holes:0,total:0,rest:0,elapsed:0,
    cards:[],assists:0,banked:0,ice:0,splashes:0,online:true}))
  const m={players,round,seconds,limit:time(seconds),random,tour,contacts,scoring,index:0,hole:tours[tour].holes[0],serial:0}
  begin(m)
  return m
}
function event(m,p,type,other){
  m.events.push({n:++m.serial,type,slot:p.slot,x:p.x,y:p.y,t:m.tick,other})
}
export function ready(p){return !p.done&&!p.dnf&&!p.reset&&!p.rolling}
export function place(m,p,cmd){
  if(!['countdown','playing'].includes(m.phase)||!ready(p)||p.shots||cmd.version!==p.version||
    cmd.round!==m.round||cmd.hole!==m.hole||!onMat(courses[m.hole],cmd.tee))return false
  p.x=cmd.tee.x;p.y=cmd.tee.y
  return true
}
export function shoot(m,p,cmd){
  if(m.phase!=='playing'||!ready(p)||cmd.version!==p.version||cmd.round!==m.round||cmd.hole!==m.hole||
    !Number.isFinite(cmd.angle)||Math.abs(cmd.angle)>360||!Number.isInteger(cmd.power)||cmd.power<3||cmd.power>100)return false
  if(cmd.tee!==undefined&&!place(m,p,cmd))return false
  p.version++
  p.shots++
  p.launched??=m.tick
  p.shield=0
  p.contact=false
  p.helper=null
  p.botAt=null
  if(!courses[m.hole].shores&&!narrow(m.hole,p)&&
    !(courses[m.hole].plan===25&&Math.abs(p.x-826)<215))p.safe={x:p.x,y:p.y}
  launch(p,cmd.angle,cmd.power)
  event(m,p,'shot')
  return true
}
function finish(m,p,holed){
  p.done=true
  p.holed=holed
  p.rolling=false
  p.vx=p.vy=0
  const rest=holed?0:remaining(m.hole,p.reset||p.z>0?p.safe:p)
  const shots=holed?p.shots:11
  const ticks=holed?m.tick:m.limit
  p.cards.push({shots,rest,ticks,holed})
  p.total+=shots;p.rest+=rest;p.elapsed+=ticks
  if(holed){
    p.holes++
    if(!p.contact&&p.banks)p.banked++
    if(m.limit-m.tick<=time(5))p.ice++
    const help=p.helper&&m.tick-p.helper.tick<=time(2)?p.helper.slot:null
    if(help!=null)m.players[help].assists++
    event(m,p,'cup',help)
  }else event(m,p,'miss')
}
export function giveUp(m,p,cmd){
  if(m.phase!=='playing'||p.done||p.dnf||cmd.hole!==m.hole||cmd.round!==m.round||cmd.version!==p.version)return false
  finish(m,p,false)
  return true
}
export function botsOnly(m){
  return m.phase==='playing'&&m.players.some(p=>!p.done&&!p.dnf&&p.level!=null)&&
    !m.players.some(p=>!p.done&&!p.dnf&&p.level==null)
}
export function order(a,b,scoring='strokes'){
  const timeFirst=scoring==='time'
  return Number(!!a.dnf)-Number(!!b.dnf)||(timeFirst?a.elapsed-b.elapsed:a.total-b.total)||
    b.holes-a.holes||a.rest-b.rest||(timeFirst?a.total-b.total:a.elapsed-b.elapsed)
}
export function standings(players,scoring='strokes',tick=0){
  // Completed cards are already included in the running sums.
  const sorted=players.map(p=>p.done||p.dnf?p:{...p,total:p.total+(p.shots??0),elapsed:p.elapsed+Math.max(0,tick)})
    .sort((a,b)=>order(a,b,scoring))
  let rank
  return sorted.map((p,i)=>{
    if(!i||order(p,sorted[i-1],scoring))rank=i+1
    return {id:p.id,rank:p.dnf?null:rank}
  })
}
export function result(players,scoring='strokes'){
  const places=[]
  for(const {id,rank} of standings(players,scoring)){
    if(rank==null)continue
    while(places.length<rank)places.push([])
    places[rank-1].push(id)
  }
  const humans=players.filter(p=>p.level==null)
  return {places,participants:humans.map(p=>p.id),dnfIds:humans.filter(p=>p.dnf).map(p=>p.id)}
}
function solid(m,p){
  // A pair already overlapping at touchdown must first separate before
  // it can exchange an impulse. collide() records the pair even on this tick.
  if(p.z>0||p.landedAt===m.tick||p.inside)return false
  if(p.done||p.dnf||p.reset||p.ghost>m.tick||p.shield>m.tick||p.launched==null)return false
  const c=courses[m.hole]
  if(m.tick-p.launched<time(.8)||onMat(c,p)||Math.hypot(p.x-c.tee[0],p.y-c.tee[1])<65)return false
  if(!p.rolling&&m.tick-p.readyAt>=time(.8)&&narrow(m.hole,p))return false
  return true
}
function impulse(m,p,q,x,y){
  if(!p.rolling){
    p.hits=p.hits.filter(t=>m.tick-t<time(4))
    p.hits.push(m.tick)
    event(m,p,'bump',q.slot)
  }
  p.version++
  p.contact=true
  p.botAt=null
  p.ghost=m.tick+time(.45)
  p.helper={slot:q.slot,tick:m.tick}
  p.vx+=x;p.vy+=y
  const scale=Math.min(1,900/(speed(p)||1))
  p.vx*=scale;p.vy*=scale
  p.rolling=true;p.slow=0
}
function collide(m){
  const next=new Set(),hits=[]
  for(const a of m.players){
    if(a.done||a.reset||a.dnf)continue
    for(let i=a.slot+1;i<m.players.length;i++){
      const b=m.players[i]
      if(b.done||b.reset||b.dnf)continue
      const d=distance(a,b)
      if(d>2*R)continue
      const pair=a.slot*12+i
      next.add(pair)
      if(d<.001||m.overlaps.has(pair)||!solid(m,a)||!solid(m,b))continue
      const nx=(b.x-a.x)/d,ny=(b.y-a.y)/d
      const strength=((a.vx-b.vx)*nx+(a.vy-b.vy)*ny)*.925
      if(strength>1)hits.push({a,b,x:nx*strength,y:ny*strength})
    }
  }
  // Compute all impulses from the same velocities, independently of socket order.
  for(const {a,b,x,y} of hits){
    event(m,a,'click',b.slot)
    impulse(m,a,b,-x,-y)
    impulse(m,b,a,x,y)
  }
  m.overlaps=next
}
function settle(m,p){
  p.readyAt=m.tick
  if(p.shots>=10)return finish(m,p,false)
  if(p.hits.length>=2&&m.tick-p.hits.at(-1)<time(4)){p.shield=m.tick+time(1.5);p.hits=[]}
  event(m,p,'ready')
}
function move(m,p,active){
  if(p.reset){
    if(m.tick>=p.reset){
      p.reset=0
      Object.assign(p,p.safe)
      p.ghost=m.tick+time(.45)
      settle(m,p)
    }
    return
  }
  if(!p.rolling)return
  const airborne=p.z>0
  const type=fly(p,m.hole,active,m.tick,m.contacts?m.tilt:undefined)
  if(airborne&&p.z===0)p.landedAt=m.tick
  if(type)event(m,p,type)
  if(type==='water'||type==='fall'){
    p.reset=m.tick+time(1.2)
    p.z=p.vz=0
    p.rolling=false;p.vx=p.vy=0
    if(type==='fall'){
      const [x,y]=courses[m.hole].tee
      p.safe={x,y}
    }else{
      p.splashes++
      m.waters++
    }
    return
  }
  if(type==='gate'&&!active&&!courses[m.hole].feature)(m.contacts?m:p).gate=m.tick+time(4)
  // Never reset to the exposed edge or halfway across a bridge.
  if(!courses[m.hole].shores&&!courses[m.hole].parts&&!p.z&&!p.inside&&!narrow(m.hole,p)&&m.tick%8===0)p.safe={x:p.x,y:p.y}
  if(type==='land'&&courses[m.hole].plan===44&&p.x>665&&p.x<976)p.safe={x:780,y:477}
  if(type==='land'&&courses[m.hole].plan===50&&p.x>845)p.safe={x:940,y:685}
}
export function nextHole(m){
  if(m.phase!=='break')return false
  m.hole=tours[m.tour].holes[++m.index]
  begin(m)
  return true
}
export function step(m){
  if(m.phase==='finished'||m.phase==='break')return
  m.tick++
  if(m.tick<0)return
  m.phase='playing'
  while(m.events.length&&m.events[0].t<m.tick-48)m.events.shift()
  const gateOpen=m.tick<m.gate
  const board=courses[m.hole].plan===19?courses[m.hole].parts[0]:null
  if(board&&m.contacts)m.tilt=boardTilt(board,m.players,m.tilt)
  const moving=[]
  for(const p of m.players){
    if(board&&(m.contacts||!p.rolling))p.tilt=m.contacts?m.tilt:boardTilt(board,[p],p.tilt)
    if(p.done||p.dnf)continue
    if(!p.rolling&&wakeOnSurface(courses[m.hole],p,m.tick)){
      p.rolling=true;p.slow=0;p.version++;p.botAt=null
    }
    if(p.rolling)moving.push(p)
    move(m,p,m.contacts?gateOpen:m.tick<p.gate)
  }
  if(m.contacts)collide(m)
  for(const p of m.players){
    if(p.done||p.reset||p.dnf||!p.rolling&&!moving.includes(p))continue
    const action=cup(p,m.hole)
    if(action==='cup')finish(m,p,true)
    else if(action==='rim')event(m,p,'rim')
    else if(!p.rolling)settle(m,p)
  }
  if(m.tick>=m.limit)for(const p of m.players)if(!p.done&&!p.dnf)finish(m,p,false)
  if(m.players.every(p=>p.done||p.dnf)){
    m.speed=1
    m.phase=m.index===tours[m.tour].holes.length-1||m.players.every(p=>p.dnf)?'finished':'break'
    return
  }
  for(const p of m.players){
    if(p.level==null||!ready(p))continue
    p.botAt??=m.tick+time([1.8,1,.7][p.level]+m.random()*[1.7,1.2,.8][p.level])
    if(m.tick<p.botAt)continue
    const cmd=botPlan(m,p)
    if(cmd.wait){p.botAt=m.tick+cmd.wait;break}
    shoot(m,p,{...cmd,round:m.round,hole:m.hole,version:p.version})
    break // stagger simultaneous planning work
  }
}
