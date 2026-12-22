import {burn,shoot} from './fire.mjs'
import {PX,PY,FLOWER,height,TILE_H,tongueLength,bodyHeight,courseFor,solid,switched} from '../../public/jumpprix/course.js'
import {driftFeather} from './foes.mjs'

// Shared room actors, in sixteenths of a native pixel per tick. The two
// short courses use SMW sources instead of the long races' item dispensers.
const dx=1/(16*PX),dy=1/(16*PY)
export function itemState(c){
  if(c.classic==null)return {}
  return {props:c.pickups.map(r=>({...r})),mounts:[],fire:[],fruitTaken:{},hits:{},sources:{},spentCoins:{}}
}
const live=(s,p)=>!p.out&&!p.dnf&&p.finish==null&&p.reset<=s.t
const near=(p,r)=>Math.abs(p.x-r.x)*PX<12&&p.y<r.y+TILE_H&&p.y+bodyHeight(p)>r.y
function closest(s,r,test){
  let best,d=Infinity
  for(const p of s.players){
    if(!live(s,p)||!test(p))continue
    const dist=((p.x-r.x)*PX)**2+((p.y-r.y+bodyHeight(p)/2-TILE_H/2)*PY)**2
    if(dist<d||dist===d&&p.slot<best.slot){d=dist;best=p}
  }
  return best
}
function life(p,t){
  p.extra=(p.extra||0)+1;p.life=t
}
export function credit(p,t,dragon=false){
  p.total=(p.total||0)+1
  p.chip=t;p.coins=dragon?5:Math.min(5,p.coins+1)
  if(dragon){p.dragonAt=t;if(++p.dragons===5)life(p,t)}
  if(p.total%100===0)life(p,t)
}
function spawn(s,item,x,y,v=0,vy=0,delay=0){
  s.drops.push({item,x,y,v,vy,at:s.t,ready:s.t+delay,end:s.t+900})
}
export function blockReward(s,a,p){
  const t=s.t
  if(s.hits[a.id]+12>t)return
  s.hits[a.id]=t
  if(a.item===FLOWER)flowerBlock(s,a)
  else if(a.item==='egg'){
    // $0289E1 co-op hook. Each source and the shared mount pool have
    // independent roster-sized limits. Count eggs while hatching, too.
    const n=s.sources[a.id]=(s.sources[a.id]||0)+1
    const used=s.players.filter(q=>q.riding).length+s.mounts.filter(q=>!q.prize).length
    s.mounts.push({x:a.x,y:a.y-TILE_H,vy:48,v:0,at:t,prize:used>=s.players.length?8:0})
    if(n<s.players.length)return
  }else if(a.item==='coin'){
    credit(p,t)
    spawn(s,'coin',a.x,a.y,0,48)
  }
  s.opened[a.id]=t
}

export function flowerBlock(s,a){
  // $02:8A11 sets $3E rising ticks and $2C contact inhibition.
  spawn(s,FLOWER,a.x,a.y-TILE_H,0,0,44)
  s.drops.at(-1).top=a.y
}
function grow(p,t){
  if(!p.big){p.big=true;p.grow=t}
}
// $01:C539, ItemBoxSprite / GivePowerPtrIndex. A mushroom never
// replaces a suit. Switching between fire and cape banks the old suit.
export function collectPower(s,p,item){
  p.power=s.t
  if(item===8){life(p,s.t);return}
  if(p.big){
    p.reserve=item===6?6:p.flower?FLOWER:p.cape?7:6
    p.stored=s.t
  }
  if(item===FLOWER){
    if(!p.flower)p.ignite=s.t
    p.flower=true;p.cape=false;p.takeoff=p.flight=p.float=0
    p.swipe=undefined
  }else if(item===7){
    p.flower=false;p.fireHold=p.fireSpin=undefined;p.cape=true;p.feather=s.t
  }
  grow(p,s.t)
}
export function releaseReserve(s,p){
  if(!p.reserve)return
  spawn(s,p.reserve,p.x+Math.sign(p.v)*.7,p.y+104/PY)
  s.drops.at(-1).reserve=true
  p.reserve=0;p.released=s.t
}
function dismount(s,p,hurt){
  const dir=p.facing||1,air=p.floor<0
  s.mounts.push({x:p.x,y:p.y,v:hurt?24*dir:air?Math.round(p.v*6):0,
    vy:!hurt&&air?Math.round(p.vy*9):0,free:s.t+16,mouth:p.mouth,swallow:p.swallow})
  p.riding=false;p.mouth=null;p.turnYoshi=p.tongue=undefined
  if(hurt){
    p.guard=s.t+48;p.saved=p.lost=s.t;p.defends++;p.v=0
  }else if(!air)p.v=dir*16/6
  p.vy=(!hurt&&air?96:64)/9;p.floor=-1;p.edge=-1;p.air=true
}
export function loseMount(s,p){dismount(s,p,true)}
function spit(s,p){
  const dir=p.facing||1,x=p.x+dir*16/PX,y=p.y+16/PY,kind=p.mouth
  p.mouth=null
  if(kind==='red'){
    // $01:F2D9, $01:F2DC. Fireballs travel straight, without gravity.
    for(const vy of [0,8,-8])s.fire.push({id:p.slot+'-'+s.t+'-'+vy,x,y,v:dir*(vy?36:40),vy,end:s.t+160})
    p.flames=s.t
  }else{
    if(kind==='key')s.props.push({kind,x,y,v:dir*48,vy:0,free:s.t+10})
    else s.rolls.push({kind,owner:p.id,x,y,v:dir*8,vy:0,at:s.t,end:s.t+420,chain:0})
    p.spit=s.t
  }
}
export const cargo=k=>k==='key'||k==='switch'
export function letGo(s,p){
  const dir=p.facing||1
  s.props.push({kind:p.carry,x:p.x+dir*.55,y:p.y+.25,v:dir*32,vy:24,free:s.t+10})
  p.carry=null;p.kick=s.t
}
export function useFire(s,p,alternate){
  if(!p.flower||alternate)return false
  shoot(s,p)
  p.fireHold=s.t+18
  return true
}
export function useClassic(s,p,alternate=false){
  if(!p.riding&&(s.props.some(r=>cargo(r.kind)&&r.pressed==null&&near(p,r))||
    courseFor(s).bonuses.some(a=>a.item==='vine'&&s.opened[a.id]!=null&&p.y>=a.y-.04&&Math.abs(a.x-p.x)<.45)))return true
  if(p.riding){
    if(p.input.walk)dismount(s,p,false)
    else if(p.tongue+35>s.t||p.turnYoshi>s.t)return true
    else if(p.mouth==='food')return true
    else if(p.mouth)spit(s,p)
    else if(p.coins===5&&p.boost<=s.t)return false
    else p.tongue=s.t
    return true
  }
  if(useFire(s,p,alternate))return true
  if(p.reserve){releaseReserve(s,p);return true}
  if(p.coins===5&&p.boost<=s.t)return false
  if(p.cape){if(!(p.swipe+18>s.t))p.swipe=s.t;return true}
  return false
}

function travel(s,r){
  const c=courseFor(s),next=r.x+r.v*dx,side=next+Math.sign(r.v)*6/PX
  const parts=c.blockAt(next).parts
  const wall=parts.some(a=>a.a<=side&&a.z>=side&&a.y>r.y+.001&&solid(s,a,r)&&
    (r.v>0?r.x<a.a:r.x>a.z)&&
    (a.kind==='cliff'||a.kind==='pipe'&&r.y+TILE_H>a.bottom||
      (a.kind==='bonus'||a.kind==='turn')&&r.y+TILE_H>a.y-TILE_H))
  if(wall)r.v=-r.v
  else r.x=next
  const old=r.y
  r.ground=false
  r.y+=r.vy*dy
  r.vy=Math.max(-64,r.vy-3)
  for(const a of parts){
    if(a.a>r.x||a.z<r.x||!solid(s,a,r))continue
    const h=height(s,a,r.x)
    if(h>old+.001||h<r.y)continue
    r.y=h;r.vy=0;r.ground=true
    if(cargo(r.kind))r.v=0
  }
  return r.y>-3.2&&r.x>-1&&r.x<c.length+1
}
export function power(s,r){
  const t=s.t,age=t-r.at
  if(t>=r.end)return false
  if(r.item==='coin'){
    r.y+=r.vy*dy;r.vy-=3
    return r.vy>-32
  }
  if(r.reserve){r.y-=1/PY;if(r.y<-.6)return false}
  else if(r.item===FLOWER&&r.top!=null&&age<62){
    r.y=r.top-(61-age)/(4*PY)
  }else if(r.item===7){
    if(!driftFeather(s,r))return false
    if(age<48)return true
  }else if(!travel(s,r))return false
  if(t<r.ready)return true
  const p=closest(s,r,p=>near(p,r))
  if(!p)return true
  if(r.item==='fireCoin')credit(p,t)
  else collectPower(s,p,r.item)
  return false
}

function mount(s,r,prev){
  if(r.at!=null){
    if(r.hatch==null){
      if(!travel(s,r))return false
      if(r.ground)r.hatch=s.t
      return true
    }
    const age=s.t-r.hatch
    if(age<32)return true
    if(r.prize){
      spawn(s,r.prize,r.x,r.y,16,24)
      return false
    }
    if(age<96)return true
    delete r.at
  }
  if(!travel(s,r))return false
  if(r.mouth&&r.swallow!=null&&s.t>=r.swallow)r.mouth=null
  if(r.free>s.t)return true
  const p=closest(s,r,p=>!p.carry&&!p.riding&&Math.abs(p.x-r.x)*PX<11&&
    p.vy<=0&&prev[p.slot].y>=r.y+10/PY&&p.y<=r.y+18/PY)
  if(!p)return true
  p.mouth=r.mouth;p.swallow=r.swallow;p.turnYoshi=p.tongue=undefined
  p.takeoff=p.flight=0;p.riding=true;p.mounted=s.t;p.x=r.x;p.y=r.y;p.vy=0;p.floor=-1;p.air=true
  return false
}
function prop(s,r,prev){
  if(r.kind==='hole'){
    const p=closest(s,r,p=>(p.carry==='key'||p.mouth==='key')&&Math.abs(r.x-p.x-(p.facing||1)*14/PX)<.55&&Math.abs(r.y-p.y)<.8)
    if(!p)return true
    // Keep racing in the main room when the key touches the keyhole.
    p.carry=p.mouth=null;p.keyAt=s.t;p.coins=5;p.secrets++
    return false
  }
  if(r.kind==='hidden'){
    const p=closest(s,r,p=>near(p,r))
    if(!p)return true
    // $03:C30F: invisible $C7 changes into $74, one row higher.
    spawn(s,6,r.x,r.y+15/PY,p.v<0?-16:16,64,32)
    return false
  }
  if(r.pressed!=null)return s.t-r.pressed<32
  if(r.free!=null&&!travel(s,r))return false
  if(r.free>s.t)return true
  const stomp=p=>r.kind==='switch'&&prev[p.slot].y>=r.y+10/PY&&p.vy<=0
  const p=closest(s,r,p=>near(p,r)&&(stomp(p)||p.input.use&&!p.carry&&!p.riding))
  if(!p)return true
  if(stomp(p)){
    r.pressed=s.pStart=s.t;s.pUntil=s.t+0xb0*4
    return true
  }
  p.carry=r.kind;p.grab=s.t
  return false
}
function contact(s,p,c){
  if(p.midway==null&&near(p,c.midway)){p.midway=s.t;grow(p,s.t)}
  if(c.checks.length&&p.check!==4){
    const i=c.checks.findIndex(r=>Math.abs(p.x-r.x)<8/PX&&Math.abs(p.y+8/PY-r.y-TILE_H/2)<8/PY)
    if(i>=0&&i!==p.check-1){
      p.check=i===(p.check||0)?i+1:0
      if(p.check===4)life(p,s.t)
    }
  }
  if(switched(s))for(const a of c.bonuses){
    if(s.opened[a.id]==null||s.spentCoins[a.id]||!near(p,{x:a.x,y:a.y-TILE_H}))continue
    s.spentCoins[a.id]=true;credit(p,s.t)
  }
  if(!p.riding||p.mouth)return
  const dir=p.facing||1
  for(const [i,r] of c.fruit.entries()){
    if(s.fruitTaken[i]||Math.abs(r.y-p.y-TILE_H)>14/PY||Math.abs(p.x+dir*11/PX-r.x)>13/PX)continue
    s.fruitTaken[i]=true;credit(p,s.t);p.berry=p.gulp=s.t
    if(!r.pink&&(p.redFruit=(p.redFruit||0)+1)%10===0)
      s.mounts.push({x:p.x-dir*.5,y:p.y+TILE_H,at:s.t,v:0,vy:36,prize:6})
  }
}
function bite(s,p,reach){
  const dir=p.facing||1
  const inRange=r=>Math.abs((r.x-p.x)*PX*dir-13-reach)<=10&&
    (r.y-p.y)*PY>=-5&&(r.y-p.y)*PY<=24
  for(const list of [s.loose,s.props]){
    const i=list.findIndex(r=>['green','red','key'].includes(r.kind)&&inRange(r))
    if(i<0)continue
    p.mouth=list.splice(i,1)[0].kind
    break
  }
  if(!p.mouth){
    const a=s.actors.find(a=>a.age&&!a.hidden&&s.dead[a.id]==null&&
      ['koopa','beach','para','mole','super','glider'].includes(a.kind)&&inRange(a))
    if(!a)return
    s.dead[a.id]=s.t;a.hidden=true
    p.mouth=a.kind==='koopa'||a.kind==='para'?(a.red?'red':'green'):'food'
  }
  p.ate=s.t
  // $01:F1A2 decrements the shell timer every fourth frame.
  p.swallow=p.mouth==='key'?null:p.tongue+35+(p.mouth==='food'?0:255*4)
}
export function abilities(s){
  for(const p of s.players){
    if(!live(s,p))continue
    if(p.riding){
      if(p.mouth&&p.swallow!=null&&s.t>=p.swallow){
        p.mouth=null;credit(p,s.t);p.gulp=s.t
      }
      const reach=tongueLength(s.t-p.tongue)
      if(!p.mouth&&reach&&!(p.ate>=p.tongue))bite(s,p,reach)
      continue
    }
    const spin=p.cape&&s.t-p.swipe<16,pound=p.pound===s.t
    if(!pound&&!spin)continue
    for(const a of s.actors){
      if(!a.age||a.hidden||s.dead[a.id]!=null)continue
      const x=Math.abs(a.x-p.x)*PX,y=(a.y-p.y)*PY
      if(pound&&a.ground&&x<=200||spin&&x<=22&&y>=-7&&y<=26){
        s.dead[a.id]=s.t
        if(!pound)p.smashed=s.t
      }
    }
    if(spin)s.shots=s.shots.filter(r=>Math.abs(r.x-p.x)>1||Math.abs(r.y-p.y-.4)>.6)
  }
  s.fire=s.fire.filter(r=>{
    r.x+=r.v*dx;r.y+=r.vy*dy
    if(s.t>=r.end||r.y< -3.2||r.x<0||r.x>courseFor(s).length)return false
    for(const a of s.actors){
      if(!a.age||a.hidden||s.dead[a.id]!=null)continue
      if(Math.abs(a.x-r.x)*PX<13&&Math.abs(a.y-r.y)*PY<18&&!r.hit?.includes(a.id)){
        r.hit??=[]
        r.hit.push(a.id)
        burn(s,a,a.x,a.y)
      }
    }
    return true
  })
}
export function classicItems(s,prev){
  const c=courseFor(s)
  for(const p of s.players)if(live(s,p))contact(s,p,c)
  s.props=s.props.filter(r=>prop(s,r,prev))
  s.mounts=s.mounts.filter(r=>mount(s,r,prev))
  s.drops=s.drops.filter(r=>power(s,r))
}
