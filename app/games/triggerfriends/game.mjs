import {RATE,LIMIT,GOAL,RADIUS,workshop,widthFor,solids,dist,trace,clear,sees,fits,weapons,clamp} from '../../public/triggerfriends/rules.js'
import {navigation,think} from './bots.mjs'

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
    shield:first?0:s.t+54,born:s.t,bag:[gun(0)],slotGun:0,loading:0,ready:0,spin:null,
    sliding:0,recover:0,collect:null,brain:{next:0},hit:-100,lastShot:-100})
  reset(p)
}
export function match(roster,seed,arena=0){
  let bits=seed
  const random=()=>((bits=Math.imul(bits,1664525)+1013904223>>>0)/4294967296)
  const map=workshop(widthFor(roster.length),arena)
  const s={map,arena,seed,random,t:-180,phase:'play',shots:[],events:[],serial:0,
    doors:map.doors.map(()=>0),open:0,broken:0,boxes:map.crates.map(()=>40),blocks:solids(map),
    pads:map.plates.map(([x,y,k])=>({x,y,k,at:0})),used:map.starts.map(()=>0)}
  const order=(!arena&&map.starts.length===12?[0,1,2,3,4,5,6,10,11,7,8,9]:map.starts.map((_,i)=>i)).slice(0,roster.length)
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[order[i],order[j]]=[order[j],order[i]]
  }
  s.players=roster.map((v,slot)=>{
    const p={...v,slot,seq:-1,kills:0,deaths:0,self:0,score:0,ricochets:0,slides:0,damage:0,tie:order[slot]}
    spawn(s,p,order[slot],true)
    return p
  })
  return s
}
export function input(s,p,m){
  if(!p?.alive||p.dnf||s.phase!=='play'||m.seed!==s.seed||!Number.isSafeInteger(m.seq)||m.seq<=p.seq||
    !Number.isInteger(m.tick)||m.tick>s.t+4||m.tick<s.t-30||![m.x,m.y,m.a].every(Number.isFinite)||
    Math.abs(m.x)>1||Math.abs(m.y)>1||Math.abs(m.a)>7||m.tick<p.born)return false
  p.seq=m.seq;p.last=s.t
  if(m.fire===true&&!p.control.fire&&s.t>=0)p.tap=true
  const action=['slide','swap','reload'].includes(m.action)?m.action:p.control.action
  p.control={x:m.x,y:m.y,a:m.a,fire:m.fire===true,action}
  return true
}
function emit(s,kind,p,k=0,a=0){
  const audience=kind==='out'?p.slot:null
  s.events.push({id:++s.serial,t:s.t,kind,x:p.x,y:p.y,k,a,audience})
}
function move(s,p,dx,dy){
  if(fits(s.blocks,p.x+dx,p.y))p.x+=dx
  if(fits(s.blocks,p.x,p.y+dy))p.y+=dy
}
function doors(s){
  let open=0
  s.map.doors.forEach(([x,y,w],i)=>{
    if(s.players.some(p=>p.alive&&Math.abs(p.y-y)<.93&&Math.abs(p.x-x)<w/2+.18))s.doors[i]=s.t+36
    if(s.doors[i]>s.t)open|=1<<i
  })
  if(s.open!==open){s.open=open;s.blocks=solids(s.map,s.broken,open)}
}
function equip(s,p,i){
  p.slotGun=i;p.loading=0;p.ready=Math.max(p.ready,s.t+steps(.14))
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
    const i=p.bag.length<3?p.bag.length:p.slotGun||p.recent||1
    p.bag[i]=gun(k)
    equip(s,p,i)
  }
  emit(s,'pick',pad,k)
  const center=pad===s.pads[0]
  pad.at=s.t+(center?840:540)
  pad.k=center?(k===4?3:4):({1:2,2:5,5:3,3:1})[k]
  p.collect=null
}
function reload(s,p,g){
  const w=weapons[g.k]
  if(!p.loading&&g.ammo<w.mag&&g.stock!==0)p.loading=s.t+steps(w.reload)
}
function shoot(s,p,g){
  const {k}=g,w=weapons[k],a=p.a
  p.shield=0;p.lastShot=s.t
  if(s.t-g.ready>17)g.heat=0
  g.heat=Math.min(12,g.heat+1)
  g.ready=s.t+steps(w.delay)
  g.ammo--
  emit(s,'shot',p,k,a)
  if(k===5)p.spin={end:s.t+54,next:new Map(),id:++s.serial}
  else for(let i=0;i<(k===1?7:1);i++){
    const angle=a+(k===1?(i-3)*16/3:k===2?(s.random()*2-1)*(g.heat+1):0)*Math.PI/180
    s.shots.push({id:++s.serial,x:p.x,y:p.y,dx:Math.cos(angle),dy:Math.sin(angle),k,owner:p,
      travel:0,bounce:false,end:s.t+54})
  }
  const kick=[.03,.12,.04,.07,.09,0][k]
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
  }else move(s,p,dx*5.2/RATE,dy*5.2/RATE)
  p.vx=(p.x-x)*RATE;p.vy=(p.y-y)*RATE
  if(p.spin&&p.spin.end<=s.t){
    p.spin=null
    if(!p.bag[p.slotGun].ammo&&!p.bag[p.slotGun].stock)empty(s,p)
  }
  if(!p.spin){
    pickup(s,p)
    if(c.action==='swap'&&s.t>=p.ready&&p.bag.length>1){
      if(p.slotGun)p.recent=p.slotGun
      equip(s,p,(p.slotGun+1)%p.bag.length)
    }
    const g=p.bag[p.slotGun]
    if(p.loading&&s.t>=p.loading){
      const n=Math.min(weapons[g.k].mag-g.ammo,g.k?g.stock:Infinity)
      g.ammo+=n;if(g.k)g.stock-=n
      p.loading=0;emit(s,'load',p,g.k)
    }
    if(!g.ammo||c.action==='reload')reload(s,p,g)
    if((p.tap||c.fire)&&g.ammo&&!p.loading&&s.t>=g.ready&&s.t>=p.ready)shoot(s,p,g)
  }
  p.tap=false;c.action=''
}
function harm(s,target,q,amount,angle){
  if(s.t<target.shield)return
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
    for(const p of s.players){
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
  if(!capsule)for(const p of s.players){
    if(!p.alive||p===q.owner&&!q.bounce)continue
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
    const damage=q.k===1?Math.round(15-10*clamp((q.travel-2)/3,0,1)):q.bounce?45:w.damage
    harm(s,victim,q,damage,angle)
    return false
  }
  if(hit.o){
    q.x+=hit.nx*.002;q.y+=hit.ny*.002
    if(!capsule)damageBox(s,hit.o,w.damage)
    if(q.k===3&&!q.bounce&&hit.o.crate==null&&hit.o.door==null){
      const dot=2*(hit.nx*q.dx+hit.ny*q.dy)
      q.dx-=dot*hit.nx;q.dy-=dot*hit.ny;q.bounce=true
      emit(s,'bounce',q,3,angle)
      return true
    }
    if(!capsule)emit(s,'impact',q,q.k,angle)
  }
  if(hit.o||q.travel>=w.range-1e-6){q.stopped=true;return capsule}
  return true
}
// Resolve the complete tick before checking the limit, including mutual kills.
function combat(s){
  s.hits=new Map()
  s.shots=s.shots.filter(q=>resolveShot(s,q))
  for(const p of s.players)if(p.alive&&p.spin){
    for(const v of s.players)if(v.alive&&v!==p&&dist(v,p)<=1.25&&clear(s.blocks,p,v)&&!(p.spin.next.get(v)>s.t)){
      p.spin.next.set(v,s.t+11)
      harm(s,v,{owner:p,k:5,id:p.spin.id},24,Math.atan2(v.y-p.y,v.x-p.x))
    }
  }
  for(const [p,entries] of s.hits){
    const hits=[...entries.values()].sort((a,b)=>b.amount-a.amount||a.q.id-b.q.id||a.q.owner.tie-b.q.owner.tie)
    const {q,angle}=hits[0],killer=q.owner
    for(const h of hits){
      p.hp-=h.amount
      if(h.q.owner!==p)h.q.owner.damage+=h.amount
    }
    p.hit=s.t
    if(p.hp>0){emit(s,'hit',p,q.k,angle);continue}
    p.hp=0;p.alive=false;p.deaths++;p.revive=s.t+90;p.spin=null
    if(killer===p){p.self++;p.score--}
    else {killer.kills++;killer.score++;if(q.bounce)killer.ricochets++}
    emit(s,'out',p,q.k,angle)
  }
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
    const danger=s.shots.some(q=>{
      if(!clear(s.blocks,q,point))return false
      if(q.k===4)return dist(q,point)<2.6
      const u=x-q.x,v=y-q.y
      return u*q.dx+v*q.dy>=0&&Math.abs(u*q.dy-v*q.dx)<.55&&dist(q,point)<weapons[q.k].range-q.travel
    })
    const value=nearest-100*exposed-2000*danger-s.used[i]*.001
    if(value>best){best=value;choice=i}
  })
  return choice
}
export function finish(s){
  const players=s.players.filter(p=>!p.dnf).sort((a,b)=>b.score-a.score||a.deaths-b.deaths)
  s.places=[];s.phase='finished'
  let prev
  players.forEach((p,i)=>{
    p.rank=prev&&prev.score===p.score&&prev.deaths===p.deaths?prev.rank:i+1
    while(s.places.length<=i)s.places.push([])
    s.places[p.rank-1].push(p.id)
    prev=p
  })
}
export function tick(s){
  if(s.phase!=='play')return
  s.t++
  if(s.t<0)return
  s.events=s.events.filter(e=>s.t-e.t<10)
  for(const p of s.players){
    if(p.dnf){p.alive=false;continue}
    if(!p.alive&&p.revive<=s.t){
      const i=safest(s)
      if(i>=0){spawn(s,p,i);emit(s,'spawn',p)}
    }
  }
  doors(s)
  for(const p of s.players)if(p.alive)act(s,p)
  combat(s)
  if(s.t+1>=LIMIT||s.players.some(p=>p.kills>=GOAL)||s.players.filter(p=>!p.dnf).length<2)finish(s)
}

const round=n=>Math.round(n*1000)/1000
// Never send occluded coordinates, aim, inventory, sound cues or a shot's owner.
export function view(s,viewer){
  const {t,phase,seed,broken,open,arena}=s,done=phase==='finished'
  const visible=q=>!viewer||viewer.alive&&sees(s.blocks,viewer,q)
  const players=s.players.map(p=>{
    const {id,name,avatar,level,score,kills,deaths,dnf}=p
    const row={id,name,avatar,level,score,kills,deaths,dnf}
    if(done)return {...row,rank:p.rank,self:p.self,damage:p.damage,slides:p.slides,ricochets:p.ricochets}
    if(p===viewer){
      row.revive=p.revive;row.recover=p.recover;row.alive=p.alive
      row.bag=p.bag.map(g=>[g.k,g.ammo,g.stock]);row.index=p.slotGun
      row.collect=p.collect?.since
    }
    if(!p.alive||p!==viewer&&!visible(p))return row
    return {...row,x:round(p.x),y:round(p.y),a:round(p.a),hp:p.hp,k:p.bag[p.slotGun].k,
      shield:p.shield,hit:p.hit,shot:p.lastShot,loading:p.loading,spin:!!p.spin,slide:p.sliding,walk:!!(p.vx||p.vy)}
  })
  if(done)return {phase,seed,t,arena,players}
  const shots=s.shots.filter(visible).map(q=>[round(q.x),round(q.y),q.k,round(Math.atan2(q.dy,q.dx)),q.end,q.id])
  const events=s.events.filter(e=>e.end
    ?visible(e)&&visible(e.end)&&clear(s.blocks,e,e.end)
    :visible(e)||viewer&&e.audience===viewer.slot)
    .map(e=>[e.id,e.t,e.kind,round(e.x),round(e.y),e.k,round(e.a),...e.end?[round(e.len)]:[]])
  const pads=s.pads.map(q=>visible(q)?[q.at-t<=60?q.k:-1,q.at]:null)
  return {phase,seed,t,arena,broken,open,players,shots,events,pads}
}
