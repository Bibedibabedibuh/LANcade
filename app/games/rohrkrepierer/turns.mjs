import {HZ,LIVES,ROULETTE,NAPALM,TELEPORT} from '../../public/rohrkrepierer/rules.js'
import {defaults,changeRules,turnSeconds} from '../../public/rohrkrepierer/turn-settings.js'
import {spin} from './finale.mjs'
import {roundDrops} from './supply.mjs'

const playing=p=>!p.out&&!p.dnf
const live=g=>g.players.filter(playing)
const finished=g=>new Set(live(g).map(p=>p.team??p.slot)).size<2
const active=g=>g.players[g.turn.slot]

export function startTurns(g,settings){
  g.rules=changeRules({...defaults},settings)
  g.strength=settings.wind??5
  if(!g.rules.turnWind)g.wind=0
  // Keep the alternating team lineup intact even if one side has an extra tank.
  const n=g.players.length,teams=new Set(g.players.map(p=>p.team)).size
  const first=n%teams?0:Math.floor(g.random()*n)
  const order=Array.from({length:n},(_,i)=>(i+first)%n)
  g.turn={number:1,order,index:0,id:0,water:null}
  // The countdown is shared with real time. No wall-clock match deadline.
  g.end=Number.MAX_SAFE_INTEGER
  begin(g,0)
}

function phase(g,stage,duration,start=g.tick){
  const u=g.turn,p=active(g)
  Object.assign(u,{stage,since:start,until:start+duration})
  p.dir=0;p.since=null;p.goal=p.angle
  p.think=start;p.moveUntil=0;p.observe=0
}

function begin(g,start){
  const u=g.turn,r=g.rules
  u.id++;u.slot=u.order[u.index]
  const p=active(g)
  u.remaining=turnSeconds(r,live(g).length)*HZ
  u.shots=r.turnShots;u.teleported=false;u.shielded=false
  u.capacity=u.distance=r.turnDrive*g.L
  u.losses=p.losses
  p.shield=0;p.absorb=0
  g.zones=g.zones.filter(z=>z.w!==NAPALM||z.owner!==u.slot)
  phase(g,'intro',Math.round(1.5*HZ),start)
}

function nextRound(g){
  const u=g.turn,r=g.rules
  if(g.mode!==LIVES&&u.number>=r.turnRounds){g.done=true;return}
  u.number++
  if(r.turnWind===2&&g.strength){
    const wind=(g.random()<.5?-1:1)*(1+Math.floor(g.random()*g.strength))
    g.wind=wind===g.wind?-wind:wind
  }
  if(g.mode===ROULETTE)spin(g)
  u.index=0
  u.order=u.order.filter(i=>playing(g.players[i]))
  roundDrops(g)
}

function next(g,flood){
  const u=g.turn,p=active(g)
  p.dir=0;p.since=null;p.goal=p.angle
  if(finished(g)){g.done=true;return}
  do u.index++
  while(u.index<u.order.length&&!playing(g.players[u.order[u.index]]))
  if(u.index===u.order.length){
    if(u.water!=null)flood(g,u.water)
    if(finished(g)){g.done=true;return}
    nextRound(g)
    if(g.done)return
  }
  begin(g,g.tick)
}

export function shotFired(g){
  const u=g.turn
  u.remaining=Math.max(0,u.until-g.tick)
  u.shots--
  phase(g,'resolve',0)
}

export function accepts(g,p,m){
  const u=g.turn
  if(p.slot!==u.slot||m.turn!==u.id||m.tick<u.since||p.dead||p.out)return false
  if(u.stage==='resolve')return m.action==='trigger'&&p.losses===u.losses
  if(u.stage==='escape')return !m.action||['pass','cancel'].includes(m.action)
  return u.stage==='aim'&&g.tick<u.until
}

export function pass(g){
  const u=g.turn
  u.until=g.tick
  active(g).since=null
  active(g).dir=0
}

export function canAct(g,p,key){
  const u=g.turn
  if(u.slot!==p.slot||u.stage!=='aim'||g.tick>=u.until||p.losses!==u.losses)return false
  if(key==='teleport')return !u.teleported
  if(key==='shield')return !u.shielded
  return p.weapon!==TELEPORT||!['down','up'].includes(key)
}

export function beforeTurn(g){
  const u=g.turn,p=active(g)
  if(g.tick===0)roundDrops(g)
  if(g.rules.turnFlood&&u.number>=g.rules.turnFlood){
    const fraction=u.stage==='intro'?Math.min(1,(g.tick-u.since)/(1.5*HZ)):1
    const level=u.number-g.rules.turnFlood+(u.index+fraction)/u.order.length
    u.water=Math.max(0,640-64*level)
  }
  if(u.stage==='intro'&&g.tick>=u.until&&!p.dead&&playing(p)){
    phase(g,'aim',u.remaining)
  }
  if(g.tick>=u.until&&u.stage!=='resolve'){p.since=null;p.dir=0}
}

export function afterTurn(g,flood){
  const u=g.turn,p=active(g),t=g.tick
  const lost=!playing(p)||p.losses!==u.losses
  if(u.stage==='resolve'){
    // A volley owns the stage until every descendant and delayed strike ends.
    if(g.shots.length||g.squads.length||g.zones.some(z=>z.w!==NAPALM))return
    if(!u.landed)u.landed=t
    if(t-u.landed<22||t-u.landed<3*HZ&&(g.unstable.size||g.players.some(q=>!q.dead&&q.air)))return
    delete u.landed
    if(!lost&&!finished(g)){
      if(u.shots&&u.remaining>0)return phase(g,'aim',u.remaining)
      if(g.rules.turnEscape){
        u.capacity=u.distance=g.L
        return phase(g,'escape',g.rules.turnEscape*HZ)
      }
    }
    return next(g,flood)
  }
  if(lost||finished(g)||u.stage!=='intro'&&t>=u.until)next(g,flood)
}
