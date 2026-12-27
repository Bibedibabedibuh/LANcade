import {cameraScale} from '../../public/triggerfriends/camera.js'
import {initComms,updateComms,report,teamCall} from './bot-radio.mjs'
import {listen,eliminated,verdict,updateLead} from './rounds.mjs'
import {allied,modeRules,standings,sideOrder} from '../../public/triggerfriends/modes.js'
import {bites,horde,waveAt,waveSize} from './survival.mjs'
import {playerDamage,RATE,RADIUS,workshop,widthFor,solids,dist,trace,clear,sees,fits,weapons,spread,clamp} from '../../public/triggerfriends/rules.js'
import {navigation,think,arcadeAim,firedAtHuman} from './bots.mjs'

const gun=k=>({k,ammo:weapons[k].mag,stock:k?weapons[k].stock:-1,ready:0,heat:0})
const steps=seconds=>Math.round(seconds*RATE)
export function reset(p){
  p.control={x:0,y:0,a:p.a,fire:false,action:''}
  p.tap=false
}
function spawn(s,p,index,first=false){
  const [x,y]=s.map.starts[index]
  s.used[index]++
  Object.assign(p,{x,y,a:Math.atan2(s.map.H/2-y,s.map.W/2-x),vx:0,vy:0,alive:true,hp:100,
    shield:first?0:s.t+54,born:s.t,bag:[gun(0)],slotGun:0,loading:0,ready:0,spin:null,exposure:null,
    sliding:0,recover:0,collect:null,quiet:false,cues:[],newGun:null,recent:0,cause:null,stepAt:0,brain:{next:0},hit:-100,confirmed:-100,lastShot:-100})
  reset(p)
}
export function match(roster,seed,arena=0,layout=0,settings={}){
  let bits=seed
  const random=()=>((bits=Math.imul(bits,1664525)+1013904223>>>0)/4294967296)
  const map=workshop(widthFor(roster.length),arena,layout)
  const s={map,arena,layout,...modeRules(roster.length,settings),zombies:[],spawned:0,waveSpawned:0,traps:[],decisions:[],seed,random,t:-180,phase:'play',shots:[],events:[],serial:0,
    doors:map.doors.map(()=>0),open:0,broken:0,boxes:map.crates.map(()=>40),blocks:solids(map),
    pads:map.plates.map(([x,y,k])=>({x,y,k,at:0})),used:map.starts.map(()=>0)}
  const order=map.starts.map((_,i)=>i).slice(0,roster.length)
  if(roster.length===2&&seed%2)order.splice(0,2,2,3)
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[order[i],order[j]]=[order[j],order[i]]
  }
  if(s.teamPlay){
    const direction=random()<.5?1:-1
    order.sort((i,j)=>direction*(map.starts[i][0]-map.starts[j][0]))
    const sorted=roster.map((v,i)=>({side:v.team??i%2,i})).sort((a,b)=>a.side-b.side)
    const positions=order.slice()
    sorted.forEach(({i},k)=>order[i]=positions[k])
  }
  s.players=roster.map((v,slot)=>{
    const team=s.mode===2?0:s.teamPlay?(v.team??slot%2):null
    const p={...v,team,lives:s.lives,slot,duels:roster.map(()=>0),seq:-1,kills:0,deaths:0,self:0,score:0,ricochets:0,slides:0,damage:0,tie:order[slot]}
    spawn(s,p,order[slot],true)
    return p
  })
  initComms(s)
  if(s.mode===2&&s.players.length>1){
    const origin=s.players[0],placed=[origin]
    for(const p of s.players.slice(1)){
      for(let i=0;i<120;i++){
        const a=i*2.4,r=1.3+.045*i
        const point={x:origin.x+Math.cos(a)*r,y:origin.y+Math.sin(a)*r}
        if(!fits(s.blocks,point.x,point.y,.45)||!clear(s.blocks,origin,point)||
           placed.some(q=>dist(q,point)<1.15)||s.pads.some(q=>dist(q,point)<.75))continue
        Object.assign(p,point,{a})
        reset(p)
        break
      }
      placed.push(p)
    }
  }
  s.actors=s.players
  return s
}
export function input(s,p,m){
  if(!p?.alive||p.dnf||s.phase!=='play'||m.seed!==s.seed||!Number.isSafeInteger(m.seq)||m.seq<=p.seq||
    !Number.isInteger(m.tick)||m.tick>s.t+4||m.tick<s.t-30||![m.x,m.y,m.a].every(Number.isFinite)||
    Math.abs(m.x)>1||Math.abs(m.y)>1||Math.abs(m.a)>7||m.tick<p.born)return false
  p.seq=m.seq;p.last=s.t
  p.cameraScale=cameraScale(m.cameraScale)
  if(m.fire===true&&!p.control.fire&&s.t>=0)p.tap=true
  const action=['slide','swap','reload','bomb','slot0','slot1','slot2'].includes(m.action)?m.action:p.control.action
  p.control={x:m.x,y:m.y,a:m.a,quiet:m.quiet===true,fire:m.fire===true,action}
  return true
}
function emit(s,kind,p,k=0,a=0){
  const audience=kind==='out'?p.slot:null
  const e={id:++s.serial,t:s.t,kind,x:p.x,y:p.y,k,a,audience}
  listen(s,e)
  if(kind!=='step'&&kind!=='door')s.events.push(e)
}
function move(s,p,dx,dy){
  if(fits(s.blocks,p.x+dx,p.y))p.x+=dx
  if(fits(s.blocks,p.x,p.y+dy))p.y+=dy
}
function doors(s){
  let open=0
  s.map.doors.forEach(([x,y,w],i)=>{
    if(s.actors.some(p=>p.alive&&Math.abs(p.y-y)<.93&&Math.abs(p.x-x)<w/2+.18))s.doors[i]=s.t+36
    if(s.doors[i]>s.t)open|=1<<i
  })
  if(s.open!==open)s.map.doors.forEach(([x,y],i)=>{if((open^s.open)>>i&1)emit(s,'door',{x,y})})
  if(s.open!==open){s.open=open;s.blocks=solids(s.map,s.broken,open)}
}
function equip(s,p,i){
  p.newGun=null;p.slotGun=i;p.loading=0;p.ready=Math.max(p.ready,s.t+steps(.14))
}
function pickup(s,p){
  const pad=s.pads.find(q=>q.at<=s.t&&dist(p,q)<.68)
  if(!pad){p.collect=null;return}
  const k=pad.k,held=p.bag.find(g=>g.k===k)
  if(held){
    if(held.stock===weapons[k].stock)return
    held.stock=weapons[k].stock
  }else{
    if(p.bag.length===3){
      if(p.collect?.pad!==pad)p.collect={pad,since:s.t}
      if(s.t-p.collect.since<21)return
    }
    const i=p.bag.length<3?p.bag.length:p.slotGun===1?2:p.slotGun===2?1:p.recent||2
    p.bag[i]=gun(k)
    p.newGun=i;p.recent=i
  }
  emit(s,'pick',pad,k)
  const center=pad===s.pads[0]
  pad.at=s.t+(center?840:540)
  pad.k=center?(k===4?3:4):({1:8,8:5,5:9,9:2,2:3,3:7,7:6,6:1})[k]
  p.collect=null
}
function reload(s,p,g){
  const w=weapons[g.k]
  if(!p.loading&&g.ammo<w.mag&&g.stock!==0){
    p.loading=s.t+steps(w.reload)
    emit(s,'load',p,g.k)
  }
}
function shoot(s,p,g){
  const {k}=g,w=weapons[k],a=p.a
  p.shield=0;p.lastShot=s.t
  if(s.t-g.ready>17)g.heat=0
  const arc=spread(k,g.heat)*Math.PI/180
  g.heat=Math.min(12,g.heat+1)
  g.ready=s.t+steps(w.delay)
  g.ammo--
  emit(s,'shot',p,k,a)
  if(k===7){
    const prior=s.traps.filter(o=>o.owner===p)
    if(prior.length>=2)s.traps.splice(s.traps.indexOf(prior[0]),1)
    s.traps.push({x:p.x,y:p.y,k,owner:p,id:++s.serial,armed:s.t+42,end:s.t+1200})
  }else if(k===5)p.spin={end:s.t+54,next:new Map(),id:++s.serial}
  else for(let i=0;i<(k===1?7:k===9?5:1);i++){
    const angle=a+arc*(k===1?(i-3)/3:k===9?(i-2)/2:arc?s.random()*2-1:0)
    s.shots.push({id:++s.serial,x:p.x,y:p.y,dx:Math.cos(angle),dy:Math.sin(angle),k,owner:p,
      travel:0,bounce:false,end:s.t+54})
  }
  const kick=[.03,.12,.04,.07,.09,0,.01,0,.16,.08][k]
  move(s,p,-Math.cos(a)*kick,-Math.sin(a)*kick)
  if(!g.ammo){
    if(g.stock)reload(s,p,g)
    else if(k&&!p.spin)empty(s,p)
  }
}
function empty(s,p){
  p.bag.splice(p.slotGun,1);p.recent=1;equip(s,p,0)
}
function act(s,p){
  if(p.level!=null)think(s,p)
  if(s.t-p.last>26)reset(p)
  const c=p.control,len=Math.hypot(c.x,c.y),dx=len?c.x/len:0,dy=len?c.y/len:0
  const x=p.x,y=p.y
  p.a=c.a
  if(c.action==='slide'&&len&&s.t>=p.recover){
    p.sliding=s.t+13;p.recover=p.sliding+66;p.sx=dx;p.sy=dy;p.slides++
    emit(s,'slide',p)
  }
  if(s.t<p.sliding){
    move(s,p,p.sx*2.1/13,p.sy*2.1/13)
    if(p.x===x&&p.y===y)p.sliding=s.t
  }else{
    const speed=c.quiet?2.45:5.2
    move(s,p,dx*speed/RATE,dy*speed/RATE)
    if((p.x!==x||p.y!==y)&&!c.quiet&&s.t>=p.stepAt){emit(s,'step',p);p.stepAt=s.t+19}
  }
  p.vx=(p.x-x)*RATE;p.vy=(p.y-y)*RATE
  if(p.spin&&p.spin.end<=s.t){
    p.spin=null
    if(!p.bag[p.slotGun].ammo&&!p.bag[p.slotGun].stock)empty(s,p)
  }
  if(!p.spin){
    pickup(s,p)
    if(s.t>=p.ready){
      if(c.action==='bomb'){
        const bomb=p.bag.find(g=>g.k===4)
        if(bomb&&!bomb.ammo&&bomb.stock&&p.bag[p.slotGun]!==bomb){
          equip(s,p,p.bag.indexOf(bomb));reload(s,p,bomb)
        }else if(bomb&&bomb.ammo&&bomb.ready<=s.t&&!p.loading){
          const current=p.bag[p.slotGun]
          p.slotGun=p.bag.indexOf(bomb)
          shoot(s,p,bomb)
          if(current!==bomb)equip(s,p,p.bag.indexOf(current))
          p.tap=false;c.action='';return
        }
      }
      const slot=c.action==='swap'&&p.bag.length>1?p.newGun??(p.slotGun+1)%p.bag.length:
        c.action.startsWith('slot')?Number(c.action.slice(4)):-1
      if(p.bag[slot]&&slot!==p.slotGun){
        if(p.slotGun)p.recent=p.slotGun
        equip(s,p,slot)
      }
    }
    const g=p.bag[p.slotGun]
    if(p.loading&&s.t>=p.loading){
      const n=Math.min(weapons[g.k].mag-g.ammo,g.k?g.stock:Infinity)
      g.ammo+=n;if(g.k)g.stock-=n
      p.loading=0
    }
    if(!g.ammo||c.action==='reload')reload(s,p,g)
    const allowed=p.level==null||g.k===7||arcadeAim(s,p)
    if(allowed&&(p.tap||c.fire)&&g.ammo&&!p.loading&&s.t>=g.ready&&s.t>=p.ready){
      shoot(s,p,g)
      if(p.level!=null&&g.k!==7)firedAtHuman(p,s.t)
    }
  }
  p.tap=false;c.action=''
}
const protectedAlly=(s,p,q)=>!s.friendlyFire&&allied(p,q)
function harm(s,target,q,amount,angle){
  if(s.t<target.shield||protectedAlly(s,q.owner,target))return
  const source=q.owner
  // PvP balance is independent of zombie health, bite damage and crate strength.
  if(!source.zombie&&!target.zombie)amount=playerDamage(amount)
  // Only confirm damage already observable by this player. In particular a
  // ricochet, trap or blast behind a wall must not provide a scouting signal.
  if(source!==target&&source.alive&&!source.zombie&&source.level==null&&
    Math.abs(source.x-target.x)<=s.map.view/2&&Math.abs(source.y-target.y)<=s.map.view/4&&
    sees(s.blocks,source,target))source.confirmed=s.t
  let entries=s.hits.get(target)
  if(!entries){entries=new Map();s.hits.set(target,entries)}
  const h=entries.get(q.owner)
  if(h)h.amount+=amount
  else entries.set(q.owner,{q,amount,angle})
}
function damageBox(s,o,n){
  if(o.crate!=null)s.boxes[o.crate]-=n
}
function resolveShot(s,q){
  const w=weapons[q.k],capsule=q.k===4
  if(capsule&&q.end<=s.t){
    emit(s,'burst',q,q.k)
    for(const p of s.actors){
      const d=dist(q,p)
      if(!p.alive||d>=2.2||!clear(s.blocks,q,p))continue
      harm(s,p,q,Math.ceil(105*Math.min(1,(2.2-d)/1.75)),Math.atan2(p.y-q.y,p.x-q.x))
    }
    for(const o of s.blocks)if(o.crate!=null&&dist(o,q)<2.7){
      const d=dist(o,q)
      const hit={}
      trace(s.blocks,q.x,q.y,(o.x-q.x)/d,(o.y-q.y)/d,d,hit)
      if(hit.o===o)damageBox(s,o,105)
    }
    return false
  }
  if(q.stopped)return true
  // A hitscan sweeps its entire range in this tick. Moving shots use
  // the same first-hit test over just one step of their flight.
  const step=w.type==='Hitscan'?w.range:Math.min(w.range-q.travel,w.speed/RATE),hit={}
  let length=trace(s.blocks,q.x,q.y,q.dx,q.dy,step,hit),victim
  if(!capsule)for(const trap of s.traps){
    if(trap.end<=s.t||protectedAlly(s,q.owner,trap.owner)||trap.owner===q.owner&&s.t<trap.armed)continue
    const u=trap.x-q.x,v=trap.y-q.y,d=u*q.dx+v*q.dy
    if(d>=0&&d<length&&Math.abs(u*q.dy-v*q.dx)<.28){victim=trap;length=d}
  }
  if(!capsule)for(const p of s.actors){
    if(protectedAlly(s,q.owner,p)||!p.alive||p===q.owner&&!q.bounce)continue
    const x=p.x-q.x,y=p.y-q.y,proj=x*q.dx+y*q.dy
    const d=RADIUS**2-(x*q.dy-y*q.dx)**2
    if(d<0||proj<0&&dist(q,p)>RADIUS)continue
    const at=Math.max(0,proj-Math.sqrt(d))
    if(at<length){length=at;victim=p}
  }
  const angle=Math.atan2(q.dy,q.dx)
  if(w.type==='Hitscan'&&length>.6){
    const len=length-.015
    s.events.push({id:++s.serial,t:s.t,kind:'ray',x:q.x,y:q.y,k:q.k,a:angle,
      end:{x:q.x+q.dx*len,y:q.y+q.dy*len},len})
  }
  q.x+=q.dx*length;q.y+=q.dy*length;q.travel+=length
  if(victim){
    if(victim.k===7&&victim.owner){victim.end=s.t;emit(s,'snap',victim,7);return false}
    const damage=q.k===1?Math.round(15-10*clamp((q.travel-2)/3,0,1)):q.k===3&&q.bounce?45:w.damage
    harm(s,victim,q,damage,angle)
    return false
  }
  if(hit.o){
    q.x+=hit.nx*.002;q.y+=hit.ny*.002
    if(!capsule)damageBox(s,hit.o,w.damage)
    if((q.k===3&&!q.bounce||q.k===9&&!(q.bounces>=2))&&hit.o.crate==null&&hit.o.door==null){
      const dot=2*(hit.nx*q.dx+hit.ny*q.dy)
      q.dx-=dot*hit.nx;q.dy-=dot*hit.ny;q.bounce=true;q.bounces=(q.bounces||0)+1
      emit(s,'bounce',q,q.k,angle)
      return true
    }
    if(!capsule)emit(s,'impact',{x:q.x+hit.nx*.01,y:q.y+hit.ny*.01},q.k,angle)
  }
  if(hit.o||q.travel>=w.range-1e-6){q.stopped=true;return capsule}
  return true
}
// Resolve the complete tick before checking the limit, including mutual kills.
function combat(s){
  s.hits=new Map()
  s.shots=s.shots.filter(q=>resolveShot(s,q))
  s.traps=s.traps.filter(o=>{
    if(o.end<=s.t||o.owner.dnf)return false
    if(o.armed>s.t)return true
    const p=s.actors.find(v=>v.alive&&v!==o.owner&&!protectedAlly(s,o.owner,v)&&dist(v,o)<.65&&clear(s.blocks,o,v))
    if(!p)return true
    harm(s,p,o,65,Math.atan2(p.y-o.y,p.x-o.x));emit(s,'snap',o,7)
    return false
  })
  for(const p of s.players)if(p.alive&&p.spin){
    for(const v of s.actors)if(v.alive&&v!==p&&!protectedAlly(s,p,v)&&dist(v,p)<=1.25&&clear(s.blocks,p,v)&&!(p.spin.next.get(v)>s.t)){
      p.spin.next.set(v,s.t+11)
      harm(s,v,{owner:p,k:5,id:p.spin.id},24,Math.atan2(v.y-p.y,v.x-p.x))
    }
  }
  if(s.mode===2)bites(s,harm)
  for(const [p,entries] of s.hits){
    const hits=[...entries.values()].sort((a,b)=>b.amount-a.amount||a.q.id-b.q.id||a.q.owner.tie-b.q.owner.tie)
    const {q,angle}=hits[0],killer=q.owner
    for(const h of hits){
      p.hp-=h.amount
      if(h.q.owner!==p&&!allied(h.q.owner,p))h.q.owner.damage+=h.amount
    }
    p.hit=s.t;p.hitBy=q.k
    if(p.hp>0){
      if(!p.zombie&&p.hp<=35)report(s,p,'help')
      emit(s,'hit',p,q.k,angle);continue
    }
    p.hp=0;p.alive=false;p.deaths++;p.revive=s.t+90;p.spin=null
    if(killer===p){p.self++;p.score--}
    else if(!killer.zombie&&!allied(killer,p)){killer.kills++;killer.score++;if(q.bounce)killer.ricochets++;report(s,killer,'down')}
    if(!p.zombie){
      if(s.mode&&--p.lives===0){p.outAt=s.t;p.revive=null}
      if(killer.zombie)p.cause={bite:true}
      else if(allied(killer,p))p.cause={k:q.k,bounce:!!q.bounce,self:false,friendly:true}
      else eliminated(s,p,killer,q)
    }
    emit(s,'out',p,q.k,angle)
    s.events.at(-1).drop=p.zombie?null:p.bag[p.slotGun].k
  }
  if(s.mode===2)s.zombies=s.zombies.filter(z=>z.alive)
  else if(s.hits.size&&!s.teamPlay&&!s.mode)updateLead(s)
  const was=s.broken
  s.boxes.forEach((v,i)=>{
    if(v>0||s.broken>>i&1)return
    s.broken|=1<<i
    const [x,y]=s.map.crates[i]
    emit(s,'break',{x,y})
  })
  if(was!==s.broken)s.blocks=solids(s.map,s.broken,s.open)
}
export function safest(s){
  const nav=navigation(s),alive=s.players.filter(v=>v.alive)
  let best=-Infinity,choice=-1
  s.map.starts.forEach(([x,y],i)=>{
    const point={x,y}
    if(alive.some(p=>dist(p,point)<.72))return
    const path=nav.route(point)
    let nearest=100,exposed=0
    for(const v of alive){
      nearest=Math.min(nearest,path[nav.cell(v)]/2)
      if(clear(s.blocks,v,point))exposed++
    }
    const danger=s.traps.some(o=>dist(o,point)<2.5)||s.shots.some(q=>{
      if(!clear(s.blocks,q,point))return false
      if(q.k===4)return dist(q,point)<2.6
      const u=x-q.x,v=y-q.y
      return u*q.dx+v*q.dy>=0&&Math.abs(u*q.dy-v*q.dx)<.55&&dist(q,point)<weapons[q.k].range-q.travel
    })
    // Prefer a covered exit with a short route to supplies once safely separated.
    const supply=Math.min(24,...s.pads.filter(q=>q.at<=s.t+90).map(q=>path[nav.cell(q)]/2))
    const center=s.players.length<=4?Math.min(40,path[nav.cell(s.pads[0])]/2):0
    const value=Math.min(nearest,20)-supply*.14-center*.22-100*exposed-2000*danger-s.used[i]*.001
    if(value>best){best=value;choice=i}
  })
  return choice
}
export function finish(s){
  s.places=[];s.phase='finished'
  let prev,rank
  for(const side of standings(s)){
    if(!prev||sideOrder(s,prev,side))rank=s.places.length+1
    for(const p of side.members){
      p.rank=rank
      s.places.push([])
      s.places[rank-1].push(p.id)
    }
    prev=side
  }
}
export function tick(s){
  if(s.phase!=='play')return
  s.t++
  if(s.t<0)return
  s.events=s.events.filter(e=>s.t-e.t<10)
  for(const p of s.players){
    if(p.cues.length)p.cues=p.cues.filter(e=>s.t-e[1]<10)
    if(p.dnf){p.alive=false;continue}
    if(!p.alive&&p.revive!=null&&p.revive<=s.t){
      const i=safest(s)
      if(i>=0){spawn(s,p,i);emit(s,'spawn',p)}
    }
  }
  if(s.mode===2){
    horde(s,move)
    s.actors=s.players.concat(s.zombies)
  }
  doors(s)
  for(const p of s.players)if(p.alive)act(s,p)
  combat(s)
  updateComms(s)
  if(s.mode===2){
    if(!s.players.some(p=>p.alive))finish(s)
  }else if(s.mode===1){
    const active=s.players.filter(p=>!p.dnf&&p.lives)
    if(new Set(active.map(p=>p.team??p.id)).size<2)finish(s)
  }else{
    const sides=standings(s)
    if(s.t+1>=s.seconds*RATE||sides.length<2||s.target&&sides.some(side=>side.kills>=s.target))finish(s)
  }
}

const round=n=>Math.round(n*1000)/1000
// Hidden sounds use coarse, anonymous cues. Never send hidden actor coordinates or aim.
export function view(s,viewer){
  const {t,phase,seed,broken,open,arena,seconds,target}=s,done=phase==='finished'
  const watching=viewer?.outAt!=null?s.players.find(p=>p.alive&&(viewer.team==null||allied(viewer,p))):null
  const eye=watching||viewer
  const visible=q=>!eye||eye.alive&&sees(s.blocks,eye,q)
  const info={phase,seed,t,arena,seconds,target,mode:s.mode,teamPlay:s.teamPlay,friendlyFire:s.friendlyFire,lives:s.lives}
  if(s.mode===2){
    info.waveSeconds=s.waveSeconds
    info.zombiePower=s.zombiePower
    info.wave=waveAt(t,s.waveSeconds)
    info.waveSize=waveSize(s,info.wave)
    info.firstWave=s.firstWave
    info.growHorde=s.growHorde
  }
  const players=s.players.map(p=>{
    const {id,name,avatar,level,score,kills,deaths,dnf}=p
    const row={id,name,avatar,level,score,kills,deaths,dnf,team:p.team,lives:p.lives,outAt:p.outAt}
    if(done)return {...row,rank:p.rank,self:p.self,damage:p.damage,slides:p.slides,ricochets:p.ricochets}
    if(p===viewer){
      row.cause=p.cause;row.newGun=p.newGun;row.revive=p.revive;row.recover=p.recover;row.alive=p.alive
      row.bag=p.bag.map(g=>[g.k,g.ammo,g.stock]);row.index=p.slotGun
      row.collect=p.collect?.since
      row.confirmed=p.confirmed
      const gun=p.bag[p.slotGun]
      if(gun.k===2&&t-gun.ready<=17)row.heat=gun.heat
    }
    if(!p.alive||p!==viewer&&!visible(p))return row
    return {...row,x:round(p.x),y:round(p.y),a:round(p.a),hp:p.hp,k:p.bag[p.slotGun].k,
      shield:p.shield,hit:p.hit,hitBy:p.hitBy,shot:p.lastShot,loading:p.loading,spin:!!p.spin,slide:p.sliding,stride:p.vx||p.vy?round(Math.atan2(p.vy,p.vx)):p.a,walk:!!(p.vx||p.vy)}
  })
  if(done)return {...info,players,wins:s.wins,recap:viewer?.recap,verdict:verdict(s)}
  const shots=s.shots.filter(visible).map(q=>[round(q.x),round(q.y),q.k,round(Math.atan2(q.dy,q.dx)),q.end,q.id])
  const events=s.events.filter(e=>e.end
    ?visible(e)&&visible(e.end)&&clear(s.blocks,e,e.end)
    :visible(e)||viewer&&e.audience===viewer.slot)
    .map(e=>[e.id,e.t,e.kind,round(e.x),round(e.y),e.k,round(e.a),...e.end?[round(e.len)]:e.kind==='out'?[e.drop]:[]])
  const pads=s.pads.map(q=>visible(q)?[q.at-t<=60?q.k:-1,q.at]:null)
  const traps=s.traps.filter(visible).map(o=>[round(o.x),round(o.y),o.armed,o.owner===viewer])
  if(s.mode===2)info.zombies=s.zombies.filter(visible).map(z=>({
    id:z.id,avatar:z.avatar,x:round(z.x),y:round(z.y),a:round(z.a),hp:z.hp,maxHP:z.maxHP,
    hit:z.hit,bite:z.bite,walk:!!(z.vx||z.vy)
  }))
  return {...info,botCall:teamCall(s,viewer),layout:s.layout,broken,open,players,watching:watching?.id,shots,events,pads,traps,cues:eye?.alive?eye.cues:[]}
}
