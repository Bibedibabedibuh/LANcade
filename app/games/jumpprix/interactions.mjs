import {collectPower,flowerBlock,power,useFire,blockReward,classicItems,cargo,loseMount,letGo,releaseReserve,useClassic} from './items.mjs'
import {classicContacts} from './foes.mjs'
import {FLOWER,TILE_H,PY,bodyHeight,courseFor,foeX,foeY,height,solid,stompSpeed} from '../../public/jumpprix/course.js'

export const live=p=>p.finish==null&&!p.dnf
export function switchOn(s,b,remote){
  if(!b||s.switches[b.i]?.end+90>s.t)return false
  const open=s.t+(remote?36:0)
  s.switches[b.i]={open,end:open+132}
  return true
}

function star(p,t){
  p.star=p.boost=t+300
  p.slow=t;p.starChain=0
}
function hit(s,p,factor=.55,duration=39){
  const t=s.t
  if(p.star>t||p.guard>t||p.reset>t||p.x>=courseFor(s).length-8)return
  if(p.riding)return loseMount(s,p)
  if(p.flight){
    p.flight=p.takeoff=p.float=0;p.guard=t+48;p.flyhit=t
    p.spin=true;p.doubleAt=t;p.defends++
    return
  }
  p.guard=t+84
  if(p.shield>t||p.big){
    if(p.shield>t)p.shield=0
    else{
      p.big=false;p.shrink=t
      p.cape=p.flower=false;p.takeoff=p.flight=p.float=0
      p.fireHold=p.fireSpin=undefined
      releaseReserve(s,p)
    }
    p.defends++;p.saved=t;return
  }
  p.slow=t+duration;p.factor=factor;p.hit=t;p.v*=factor
}
function bounce(p,t,y){
  p.vy=stompSpeed(p.input.jump)
  p.y=y;p.air=true;p.spring=p.spin=false;p.floor=-1;p.edge=-1;p.bounce=p.stomp=t
}
function intercept(p,x,t){
  if(!p.carry||cargo(p.carry)||(x-p.x)*(p.facing||1)<0)return false
  p.carry=null;p.saved=t;p.defends++
  return true
}
function fire(s,p,kind,x,y,dir,thrown){
  const t=s.t
  s.rolls.push({kind,owner:p.id,x,y,v:dir*12,vy:thrown?3:0,at:t,end:t+420,chain:0})
  p.kick=t
}
const canGrab=(s,p)=>s.loose.some(r=>Math.abs(r.x-p.x)<.88&&Math.abs(p.y-r.y)<1)
export function item(s,p){
  const t=s.t
  if(p.carry){
    p.use=false
    if(!p.input.use){
      if(cargo(p.carry))return letGo(s,p)
      const dir=p.input.dir||p.facing||1
      fire(s,p,p.carry,p.x+dir*.55,p.y+.5,dir,true)
      p.carry=null
    }
    return
  }
  // A tap shoots immediately. Walk + item or holding the item button
  // lets keyboard, touch and gamepad users reach their other items.
  if(!p.input.use||!p.flower||p.riding)p.fireHold=undefined
  const held=p.fireHold===t
  if(!p.use&&!held)return
  p.fireHold=undefined;p.use=false
  if(p.reset>t||p.revive>t||p.x>=courseFor(s).length-8||!p.riding&&canGrab(s,p))return
  const alternate=held||p.input.walk
  if(s.actors){
    if(useClassic(s,p,alternate))return
  }else{
    if(useFire(s,p,alternate))return
    if(p.reserve){releaseReserve(s,p);return}
  }
  if(p.coins===5&&p.boost<=t&&(!p.item||p.item===1)){
    p.boost=t+48;p.coins=0;return
  }
  switch(p.item){
    case 1:if(p.boost>t)return;star(p,t);break
    case 2:{
      const dir=p.input.dir||p.facing||1
      if(p.x>=courseFor(s).length-25||s.rolls.length>=3||s.rolls.some(r=>r.owner===p.id))return
      fire(s,p,'green',p.x+dir*.55,p.y,dir,p.floor<0)
      break
    }
    case 3:if(p.shield>t)return;p.shield=t+72;break
    case 4:{
      if(s.pUntil>t)return
      const next=courseFor(s).rails.find(b=>b.x+10>p.x&&b.x-p.x<75)
      if(next&&!switchOn(s,next,true))return
      s.pStart=t+36;s.pUntil=s.pStart+480
      break
    }
    default:return
  }
  p.used=t;p.usedItem=p.item;p.item=0
}

// Compare all contacts against the same enemy, then change its state once.
// This follows the recomp's co-op arbitration, even for simultaneous stomps.
export function enemiesAt(s,prev){
  if(s.actors)return classicContacts(s,prev,{hit,bounce,intercept})
  const t=s.t,defeated=new Map()
  for(const p of s.players){
    if(!live(p)||p.reset>t)continue
    for(const e of courseFor(s).blockAt(p.x).foes){
      if(s.dead[e.id]!=null)continue
      const x=foeX(e,t,s),y=foeY(e,x)
      const h=(e.kind==='koopa'?27:16)/PY
      if(Math.abs(p.x-x)>.62||p.y>y+h||p.y+bodyHeight(p)<y)continue
      const top=p.vy<0&&prev[p.slot].y>y+h*.58
      if(p.star>t){
        defeated.set(e,'star')
        p.starChain++;p.smashed=t
      }else if(top&&p.spin){
        bounce(p,t,y+h)
        if(e.kind==='spiny')p.spin=true
        else if(!defeated.has(e))defeated.set(e,'spin')
      }else if(top&&e.kind!=='spiny'){
        bounce(p,t,y+h)
        if(!defeated.has(e))defeated.set(e,'stomp')
      }else if(intercept(p,x,t))defeated.set(e,'shell')
      else hit(s,p,.64,32)
    }
  }
  for(const [e,action] of defeated){
    s.dead[e.id]=t
    if(action!=='stomp'||e.kind==='goomba')continue
    const x=foeX(e,t,s),kind=e.kind==='koopa'?'green':e.kind
    const wake=kind==='galoomba'||kind==='buzzy'
    s.loose.push({x,y:foeY(e,x),kind,enemy:e.id,ready:t+12,wake:wake?t+255:0})
  }
}

function looseContacts(s){
  const t=s.t
  s.loose=s.loose.filter(r=>{
    if(r.enemy==null&&!travel(s,r))return false
    if(r.wake&&t>=r.wake){
      s.pause[r.enemy]=(s.pause[r.enemy]||0)+t-s.dead[r.enemy]
      delete s.dead[r.enemy]
      return false
    }
    if(t<r.ready)return true
    let best,distance
    for(const p of s.players){
      if(!live(p)||p.carry||p.riding||p.reset>t||Math.abs(r.x-p.x)>.74||Math.abs(p.y-r.y)>.85)continue
      const d=(p.x-r.x)**2+(p.y-r.y)**2
      if(!best||+p.input.use>+best.input.use||p.input.use===best.input.use&&(d<distance||d===distance&&p.slot<best.slot)){
        best=p;distance=d
      }
    }
    if(!best)return true
    if(best.input.use){
      best.carry=r.kind;best.grab=t
    }else{
      const dir=Math.sign(r.x-best.x)||best.facing||1
      fire(s,best,r.kind,r.x,r.y,dir,r.kind==='galoomba')
    }
    return false
  })
}

function openBox(s,id,dir,owner){
  if(s.opened[id]!=null)return
  const a=courseFor(s).bonuses[id]
  const p=s.players.find(p=>p.id===owner)
  if(s.actors)return blockReward(s,a,p)
  s.opened[id]=s.t
  if(a.item===FLOWER||a.item===5&&p?.big)return flowerBlock(s,a)
  s.drops.push({x:a.x,y:a.y-TILE_H,v:dir*4.5,vy:0,item:a.item,at:s.t+12,end:s.t+540})
}

// Thrown shells and released power-ups use the same moving floors as racers.
// A missing floor starts a fall. Pipes and block faces reverse horizontal speed.
function travel(s,r){
  const oldX=r.x,oldY=r.y
  let next=oldX+r.v/60
  const b=courseFor(s).blockAt(next)
  const post=r.v!==0&&b.reflect!=null&&(oldX-b.reflect)*(next-b.reflect)<=0&&oldY<1.6
  const wall=b.parts.find(a=>{
    if(!['pipe','cliff','crate','bonus','turn'].includes(a.kind)||!solid(s,a,r)||oldY>=a.y-.04||oldY+TILE_H<=a.bottom)return false
    if((a.kind==='bonus'||a.kind==='turn')&&oldY+TILE_H<a.y-TILE_H)return false
    return r.v>0?oldX<a.a&&next>=a.a:oldX>a.z&&next<=a.z
  })
  if(post||wall){
    if(wall?.kind==='bonus'&&r.owner!=null)openBox(s,wall.bonus,Math.sign(r.v),r.owner)
    if(wall?.kind==='turn'&&r.owner!=null)s.turns[wall.id]=s.t+180
    const edge=post?b.reflect:r.v>0?wall.a:wall.z
    r.v=-r.v;r.reflected=s.t;next=2*edge-next+Math.sign(r.v)*.001
  }
  r.x=next
  r.vy=Math.max(-17,(r.vy||0)-32/60)
  r.y+=r.vy/60
  let landing=-Infinity
  if(r.vy<=0)for(const a of courseFor(s).blockAt(next).parts){
    if(next<a.a||next>a.z||!solid(s,a,r))continue
    const h=height(s,a,next)
    const follow=a.kind==='slope'||a.profile? .2 : .04
    if(oldY>=h-follow&&r.y<=h+follow&&h>landing)landing=h
  }
  if(landing!==-Infinity){
    r.y=landing;r.vy=r.item===1?10:0
  }
  return r.y>-3.2&&next>=0&&next<courseFor(s).length-8
}
function roll(s,r,prev){
  const t=s.t
  if(r.end<=t)return false
  if(t<r.at)return true
  if(!travel(s,r))return false
  for(const e of s.actors??courseFor(s).blockAt(r.x).foes){
    if(s.dead[e.id]!=null||e.hidden||e.age===0)continue
    const x=s.actors?e.x:foeX(e,t,s)
    if(Math.abs(x-r.x)>.72||Math.abs(foeY(e,x)-r.y)>.8)continue
    s.dead[e.id]=t;r.chain=(r.chain||0)+1;r.smash=t
    if(r.kind==='galoomba')return false
  }
  let stopped=false,broken=false
  for(const p of s.players){
    if(!live(p)||p.reset>t||p.id===r.owner&&t-r.at<16||Math.abs(p.x-r.x)>=.74||p.y>=r.y+TILE_H||p.y+bodyHeight(p)<=r.y)continue
    if(p.star>t){broken=true;p.smashed=t;p.starChain++}
    else if(p.vy<r.vy&&prev[p.slot].y>=r.y+TILE_H*.65){
      if(p.spin)broken=true
      bounce(p,t,r.y+TILE_H);stopped=true
    }else if(intercept(p,r.x,t))broken=true
    else{
      hit(s,p)
      if(p.saved===t)broken=true
    }
  }
  if(broken)return false
  if(stopped){
    s.loose.push({x:r.x,y:r.y,v:0,vy:0,kind:r.kind||'green',ready:t+12})
    return false
  }
  return true
}

export function objects(s,prev){
  const t=s.t
  looseContacts(s)
  s.rolls=s.rolls.filter(r=>roll(s,r,prev))
  // Shells meeting head-on cancel each other.
  for(let i=0;i<s.rolls.length;i++)for(let j=i+1;j<s.rolls.length;j++){
    const a=s.rolls[i],b=s.rolls[j]
    if(a.end>t&&b.end>t&&a.v*b.v<0&&Math.abs(a.x-b.x)<.8&&Math.abs(a.y-b.y)<.8)
      a.end=b.end=t
  }
  s.rolls=s.rolls.filter(r=>r.end>t)
  for(const p of s.players){
    if(p.bonk===t)openBox(s,p.box,p.facing||1,p.id)
    if(p.turnAt===t)s.turns[p.turnId]=t+180
  }
  if(s.actors)return classicItems(s,prev)
  s.drops=s.drops.filter(r=>{
    if(r.item===FLOWER||r.item==='fireCoin'||r.reserve)return power(s,r)
    if(t<r.at){r.y+=TILE_H/12;return true}
    if(t>=r.end||!travel(s,r))return false
    const winner=s.players.filter(p=>live(p)&&p.reset<=t&&Math.abs(p.x-r.x)<.66&&
      p.y<r.y+TILE_H&&p.y+bodyHeight(p)>r.y).sort((a,b)=>Math.abs(a.x-r.x)-Math.abs(b.x-r.x)||a.slot-b.slot)[0]
    if(!winner)return true
    if(r.item===1)star(winner,t)
    else if(winner.flower)collectPower(s,winner,6)
    else if(!winner.big){winner.big=true;winner.grow=t}
    winner.power=t
    return false
  })
}

export function rivals(s,prev){
  if(s.t<=240)return
  for(const p of s.players){
    if(!live(p)||p.vy>=0||p.guard>s.t||p.touch>p.jumpAt||p.jumpAt==null||p.x>=courseFor(s).length-8)continue
    for(const q of s.players){
      if(p===q||!live(q)||q.guard>s.t||q.star>s.t||q.x>=courseFor(s).length-8||Math.abs(q.x-p.x)>.56||prev[p.slot].y-prev[q.slot].y<bodyHeight(q)||p.y-q.y>bodyHeight(q))continue
      p.touch=s.t;p.vy=stompSpeed(p.input.jump);p.spring=false;p.floor=-1;hit(s,q,.9,18);break
    }
  }
}
