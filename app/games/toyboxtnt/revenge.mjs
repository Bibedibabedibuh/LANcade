import {aim,cell,DX,DY,finale,FLIGHT,GHOST_COOLDOWN,RATE,canLand} from '../../public/toyboxtnt/rules.js'
import {resetGear,safeSpot} from './items.mjs'

// Project a player onto the nearest side of the arena.
function nearest(s,p){
  const {w,h}=s,x=Math.round(p.x),y=Math.round(p.y)
  const side=[y,w-1-x,h-1-y,x],depth=Math.min(...side)
  const rail=[x,w+y,2*w+h-1-x,2*(w+h)-1-y][side.indexOf(depth)]
  return {rail:rail+.5,depth:depth+1}
}
export function haunt(s,p){
  p.dir=-1;p.action=false;p.use=false
  p.ghost={...nearest(s,p),ready:s.t+RATE}
}

function steerBot(s,p){
  const g=p.ghost,loop=2*(s.w+s.h)
  const targets=s.players.filter(q=>q.alive&&!q.dnf&&q.curse!=='ghost')
  if(!targets.length)return
  const target=targets[(p.slot+Math.floor(s.t/GHOST_COOLDOWN))%targets.length]
  const goal=nearest(s,target)
  const delta=(goal.rail-g.rail+loop*1.5)%loop-loop/2
  const dx=Math.abs(delta)>.15?Math.sign(delta):0
  const dy=Math.abs(goal.depth-g.depth)>.15?Math.sign(g.depth-goal.depth):0
  p.dir=DX.findIndex((x,i)=>x===dx&&DY[i]===dy)
  p.action=s.t>=g.ready&&!dx&&!dy
}

export function ghosts(s){
  const loop=2*(s.w+s.h)
  for(const p of s.players){
    if(!p.ghost)continue
    if(p.dnf){p.ghost=null;continue}
    if(p.online===false)continue
    const g=p.ghost
    if(p.level!=null)steerBot(s,p)
    if(p.dir>=0){
      g.rail=(g.rail+DX[p.dir]*9/RATE+loop)%loop
      g.depth=Math.min(aim(s,g).n,Math.max(1,g.depth-DY[p.dir]*7/RATE))
    }
    if(!p.action)continue
    p.action=false
    if(s.t<g.ready||!canLand(s,s.t))continue
    const {x,y,k}=aim(s,g)
    if(k<0)continue
    g.ready=s.t+GHOST_COOLDOWN
    s.throws.push({x,y,k,owner:p.slot,at:s.t+FLIGHT,range:1,ghost:true})
    s.events.push({kind:'throw',slot:p.slot,t:s.t,k})
  }
  s.throws=s.throws.filter(b=>!s.players[b.owner].dnf)
}

export function comeback(s,p){
  if(!p.ghost||p.returned||p.dnf||s.t>=finale(s))return
  const pos=safeSpot(s,p)
  if(!pos)return
  resetGear(p)
  Object.assign(p,{x:pos.x,y:pos.y,alive:true,ghost:null,returned:true,outAt:null,
    place:null,shield:s.t+90,dir:-1,heading:-1,facing:4,action:false,push:0,locked:false,
    recent:[],onGate:null,brain:{next:s.t+10}})
  s.events.push({kind:'comeback',slot:p.slot,t:s.t,k:cell(s,p)})
}

export function endGhosts(s){
  for(const p of s.players)p.ghost=null
  s.throws=[]
  // Only remove the ghost contribution when ordinary fire shares a cell.
  for(const [k,f] of s.fire){
    f.sources=f.sources.filter(a=>!a.ghost&&a.until>s.t)
    if(!f.sources.length)s.fire.delete(k)
    else f.until=Math.max(...f.sources.map(a=>a.until))
  }
}
