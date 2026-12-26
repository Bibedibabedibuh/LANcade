import {navigation} from './bots.mjs'
import {dist,clear,sees,fits,trace,RATE} from '../../public/triggerfriends/rules.js'

export function waveAt(t,waveSeconds){
  return 1+Math.floor(Math.max(0,t)/(waveSeconds*RATE))
}
export function waveSize({firstWave,growHorde},wave){
  return growHorde?Math.min(120,Math.round(firstWave*(1+(wave-1)*.2))):firstWave
}
export function pressure(t,settings){
  const wave=waveAt(t,settings.waveSeconds),level=wave-1,factor=settings.zombiePower/100
  return {wave,count:waveSize(settings,wave),
    hp:Math.round((40+10*level)*factor),speed:Math.min(6.3,(1.9+.36*level)*Math.sqrt(factor)),
    damage:Math.round((12+3*level)*factor)}
}

// Look for a reachable approach outside every player's light. In a crowded
// room prefer distant entrances over materialising next to a survivor.
function spawn(s,living,nav,stats){
  const anchor=living[s.serial%living.length],cost=nav.route(anchor)
  let best,score=Infinity
  function candidate(x,y){
    if(x<=0||x>=s.map.W||y<=0||y>=s.map.H||!fits(s.blocks,x,y,.42))return
    const pos={x,y},distance=cost[nav.cell(pos)]/2
    if(distance>=15000||s.zombies.some(z=>dist(z,pos)<.85))return
    if(living.some(p=>dist(p,pos)<5||sees(s.blocks,p,pos)))return
    const weight=Math.abs(distance-8)+s.random()
    if(weight<score){score=weight;best=pos}
  }
  for(let i=0;i<18;i++){
    const a=s.random()*Math.PI*2,r=6+6*s.random()
    candidate(anchor.x+r*Math.cos(a),anchor.y+r*Math.sin(a))
  }
  if(!best)for(const [x,y] of s.map.starts)candidate(x,y)
  if(!best)return false
  const id=++s.serial
  s.zombies.push({...best,avatar:s.players[s.spawned++%s.players.length].avatar,zombie:true,id:'z'+id,slot:-id,tie:id,
    hp:stats.hp,maxHP:stats.hp,alive:true,a:0,vx:0,vy:0,shield:0,hit:-100,next:0,bite:0,damage:0})
  return true
}

export function horde(s,move){
  const living=s.players.filter(p=>p.alive)
  if(!living.length)return
  const nav=navigation(s,true),stats=pressure(s.t,s)
  const length=s.waveSeconds*RATE,age=s.t%length
  if(age===0)s.waveSpawned=0
  // Count successful arrivals, not survivors. Spread the wave over its duration
  // with a small opening group and room to retry temporarily blocked spawns.
  const opening=stats.wave===1?Math.min(12,s.players.length+1,Math.ceil(stats.count/3)):1
  const due=opening+Math.floor(age*(stats.count-opening+1)/length)
  while(s.waveSpawned<due&&s.zombies.length<54){
    if(!spawn(s,living,nav,stats))break
    s.waveSpawned++
  }
  for(const z of s.zombies){
    if(s.t>=z.next||!z.prey?.alive){
      const cell=nav.cell(z)
      let best=Infinity
      for(const p of living){
        const d=nav.route(p)[cell]
        if(d<best){best=d;z.prey=p}
      }
      z.next=s.t+10
      z.goal=nav.follow(z,z.prey)
    }
    const p=z.prey,d=dist(p,z)
    const close=d<1.6&&clear(s.blocks,z,p)
    const goal=close?p:z.goal
    z.a=Math.atan2(goal.y-z.y,goal.x-z.x)
    const pace=close&&d<.62?0:Math.min(stats.speed/RATE,dist(z,goal))
    let dx=pace*Math.cos(z.a),dy=pace*Math.sin(z.a)
    for(const other of s.zombies){
      if(z===other||Math.abs(other.x-z.x)>.78||Math.abs(other.y-z.y)>.78)continue
      const gap=dist(z,other)
      if(gap<.78&&gap>0){
        const push=(.78-gap)*.13/gap
        dx+=(z.x-other.x)*push;dy+=(z.y-other.y)*push
      }
    }
    const x=z.x,y=z.y
    move(s,z,dx,dy)
    z.vx=(z.x-x)*RATE;z.vy=(z.y-y)*RATE
  }
}

export function bites(s,harm){
  const damage=pressure(s.t,s).damage
  for(const z of s.zombies){
    if(z.bite>s.t)continue
    const p=s.players.find(p=>p.alive&&dist(z,p)<.91&&clear(s.blocks,z,p))
    if(!p){
      // A crate can seal a narrow aisle. Only the first obstacle in reach
      // takes the bite, with indestructible walls and doors blocking it.
      const hit={}
      trace(s.blocks,z.x,z.y,Math.cos(z.a),Math.sin(z.a),.85,hit)
      if(hit.o?.crate!=null){
        s.boxes[hit.o.crate]-=damage
        z.bite=s.t+46
      }
      continue
    }
    z.bite=s.t+46
    harm(s,p,{owner:z,k:5,id:++s.serial},damage,Math.atan2(p.y-z.y,p.x-z.x))
  }
}
