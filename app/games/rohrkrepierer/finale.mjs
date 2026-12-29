import {HZ,W,ranked,surface,ROULETTE,LIVES,drops} from '../../public/rohrkrepierer/rules.js'
import {mark} from './terrain.mjs'

export function spin(g){
  const pool=[0,1,2,...drops].filter(w=>w!==g.roulette)
  g.roulette=g.nextRoll??pool[Math.floor(g.random()*pool.length)]
  g.nextRoll=null;g.spinAt=g.tick+15*HZ
  for(const p of g.players)p.weapon=g.roulette
}

export function beforeStep(g){
  if(g.sudden)return
  if(g.tick>=g.end){
    if(!g.last){
      g.last=true;g.lastFlight=g.tick
      for(const p of g.players){p.since=null;p.dir=0}
    }
    if(g.shots.length)g.lastFlight=g.tick
  }else if(g.mode===ROULETTE&&g.tick>=g.spinAt)spin(g)
}

function enterDuel(g,finalists){
  g.sudden=true;g.last=false;g.end=g.tick+30*HZ
  g.shots=[];g.events=[];g.packs=[];g.foam=[];g.zones=[];g.squads=[]
  g.roulette=null;g.nextRoll=null;g.bounty=0
  g.unstable.clear()
  for(const [i,y] of g.original.entries())mark(g,i,[y])
  const width=Math.min(W-240,1040+150*(finalists.length-2))
  for(const p of g.players){
    const i=finalists.findIndex(q=>q.slot===p.slot)
    p.comparison=p.salvo=p.block=null
    p.out=i<0;p.dead=p.out?g.end+1:0;p.since=null;p.dir=0;p.weapon=0
    p.special=null;p.reserve=[];p.shield=p.absorb=0
    if(p.out)continue
    const x=(W-width)/2+i*width/(finalists.length-1)
    const angle=x<W/2?52:128
    Object.assign(p,{tie:1,hp:40,x,y:surface(g,x),angle,goal:angle,vx:0,vy:0,air:false,tilt:0,
      lock:g.tick+HZ,safe:0,hit:null,fall:null,think:g.tick+30,observe:0,moveUntil:0})
    p.damage.clear()
  }
}

export function afterStep(g){
  const living=g.players.filter(p=>!p.out&&!p.dnf)
  if(g.sudden){
    if(new Set(living.map(p=>p.team??p.slot)).size<=1||g.tick>=g.end)g.done=true
    return
  }
  if(!g.last){
    if(g.mode!==LIVES||living.length>1)return
    g.end=g.tick
    beforeStep(g)
  }
  // Shells finish their flight. Cap lingering fire, falls and troops after the last shell.
  if(g.shots.length)return
  const active=g.zones.length||g.squads.length||living.some(p=>!p.dead&&p.air)||g.unstable.size
  if(active&&g.tick-g.lastFlight<4*HZ)return
  if(g.tick-g.lastFlight<36&&g.events.some(e=>e.t>=g.end&&['impact','ko','hit'].includes(e.type)))return
  const finalists=ranked(g.players).filter(p=>p.rank===1)
  if(g.tiebreak&&new Set(finalists.map(p=>p.team??p.slot)).size>1)enterDuel(g,finalists)
  else g.done=true
}
