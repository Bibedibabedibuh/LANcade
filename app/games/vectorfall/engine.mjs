import {FORK_MERGE,updateFork,IMPACT_LOSS,sideGate,courseTime,flight,lanes,snap,padAt,BLOCK,course,travel,move,step,height,crossed,fall,lateral,action,pilot,costs,mix,clamp} from '../../public/vectorfall/rules.js'
import {recordContact} from '../../public/vectorfall/contact.js'
import {honors} from '../../presentation.mjs'

export function match(users,r,seed){
  const track=course(seed,r)
  track(0);track(1)
  return {r,seed,track,t:-180,players:users.map((u,i)=>pilot(u,i,r)),cursor:0,done:false,origins:new Map()}
}
const powers=g=>!g.sudden&&['solo','standard'].includes(g.r.mode)
const gain=(p,n)=>{p.total+=n;p.energy=Math.min(100,p.energy+n)}
const alive=p=>p.exit==null
// Resolve feedback at the authoritative event. A threat may also disappear
// because the duel started, the pilot crashed or Sudden Death was reached.
function resolveAttack(g,target,outcome,amount){
  const sender=g.origins.get(target)
  g.origins.delete(target)
  if(outcome){
    const event={at:g.t,kind:target.threat.a,outcome,amount}
    target.defence=event
    if(sender)sender.strike=event
  }
  target.threat=null
}
function attack(g,p){
  const a=p.ability
  if(!powers(g)||p.energy<costs[a]||g.duel&&(a===0||a>2))return
  if(a===0){
    if(p.shield)return
    if(p.scar)p.repairAt=g.t
    p.shield=1
  }else if(a===1){
    if(p.scan>g.t)return
    p.scan=g.t+240
  }else if(a===2){
    if(!p.threat)return
    resolveAttack(g,p,'blocked');p.blocks++;p.safe=g.t+480
  }else{
    const local=courseTime(p,g.t),b=g.track(Math.floor(local/BLOCK))
    if(g.r.mode==='solo'||g.t<g.r.protect*60||b.fork||b.event>=0||local-b.base<25||local-b.base>555||g.t>=21480)return
    const at=g.t+96
    const order=q=>(q.slot-g.cursor+12)%12
    const q=g.players.filter(q=>q!==p&&alive(q)&&!q.threat&&q.safe<=g.t&&
      (a===3?q.energy>0:!q.air&&q.to===q.x&&q.queue<g.t))
      .sort((x,y)=>y.energy-x.energy||order(x)-order(y))[0]
    if(!q)return
    if(a===4){
      const ahead=courseTime(q,g.t),road=g.track(Math.floor(ahead/BLOCK))
      if(road.event>=0||road.fork||ahead-road.base>555||ahead-road.base<25||
        road.gates.some(h=>Math.abs(h.tick-courseTime(q,at))<(h.tick>courseTime(q,at)?65:52)))return
      // Prove the escape from this driver's actual posture. Later gates
      // start at least 58 ticks after the drone and accept every lane.
      const probe={...q},cmd=q.x>0?'left':'right'
      for(let t=g.t+1;t<=at;t++){
        const gate=road.gates.find(h=>h.tick===courseTime(probe,t))
        if(t===at-30)move(probe,cmd,road.n,t)
        const x=probe.x,y=height(probe)
        step(probe,t,road.n,flight(probe,t,g.r).v,road)
        if(gate&&crossed(gate,probe,x,y).collision)return
      }
      if(Math.abs(probe.x-q.to)<.68)return
    }
    g.cursor=(q.slot+1)%12;q.threat={a,at,x:q.to};g.origins.set(q,p);p.attacks++
  }
  p.energy-=costs[a]
}
function command(g,p,cmd){
  if(cmd==='use')attack(g,p)
  else if(cmd==='cycle'&&powers(g))p.ability=(p.ability+1)%(g.r.mode==='solo'?2:5)
  else move(p,cmd,p.n,g.t)
}
export function input(g,p,m){
  if(!p||p.bot!=null||g.done||!alive(p)||g.t<0||!Number.isSafeInteger(m.seq)||m.seq<=p.seq||m.seq>p.seq+128||
    !Number.isInteger(m.tick)||m.tick<g.t-60||m.tick>g.t+9||!['left','right','jump','up','down','cycle','use'].includes(m.cmd))return
  if(p.lastInput!==g.t){p.lastInput=g.t;p.burst=0}
  if(++p.burst>5)return
  p.seq=m.seq
  // A delayed route packet must never turn into an unintended lane change.
  if(m.fork!=null&&(!p.choice||Math.floor(courseTime(p,g.t)/BLOCK)!==m.fork))return
  command(g,p,m.cmd)
}
function bot(g,p,next){
  if(p.threat&&p.energy>=40&&p.threat.at-g.t===48){p.ability=2;command(g,p,'use')}
  if(!next)return
  const gap=next.tick-g.t-(p.shift||0)
  if(gap<=49&&p.plan!==next.tick){
    p.plan=next.tick
    const roll=mix(g.seed^0xb147^Math.imul(p.slot+1,17401),next.tick)
    const crowd=clamp(0.42+g.players.length*.1,.6,1.55)
    p.miss=(roll%10000)<([540,225,95][p.bot]+g.t*.012)*crowd
    // Less experienced pilots sometimes take the nearest open lane
    // instead of crossing the road to reach a green pad.
    p.line=next.pick
    if(lateral(next.k)&&((roll>>>16)%100)<[39,21,6][p.bot]){
      const open=lanes(next.n).filter(x=>!next.closed.includes(x))
      p.line=open.sort((a,b)=>Math.abs(a-p.x)-Math.abs(b-p.x)||a-b)[0]??next.pick
    }
    if(p.energy>=70&&!p.shield){p.ability=0;command(g,p,'use')}
    else if(p.energy>=50&&roll%3===0){p.ability=3;command(g,p,'use')}
  }
  if(gap>49||gap<0){if(p.low)command(g,p,'up');return}
  const a=action(next.k)
  const target=p.miss&&next.closed.length?next.closed[0]:p.line??next.pick
  if(p.x===p.to&&p.x!==target)command(g,p,target>p.x?'right':'left')
  if(gap===(fall(next.k)?25:18)&&!p.miss&&(a==='J'||(next.highCell&&p.line===next.pick&&powers(g)&&p.bot>0)))command(g,p,'jump')
  if(gap===14&&!p.miss&&a==='C')command(g,p,'down')
}
function damage(g,p,k,when,reason,hazard){
  p.impact=k
  p.streak=0;p.dirty=true;p.flash=g.t+20
  if(when<g.r.protect*60||(!fall(k)&&g.t<p.immune))return
  p.hits++
  if(p.shield&&!fall(k)){p.shield=0;p.immune=g.t+75;return}
  p.exit=when;p.cause=k;p.hazard=hazard;p.reason=reason;p.metres=flight(p,when,g.r).d
  resolveAttack(g,p)
}
function cross(g,p,h,x0,y0){
  const {x,y,collision}=crossed(h,p,x0,y0)
  if(collision){
    let reason='lane'
    if(action(h.k)==='C')reason=y>.08?'airborne':'compress'
    if(action(h.k)==='J'){
      // Compare both sides of the actual crossing tick. No timing advice
      // when the pilot was already grounded or forced a compressed landing.
      const dy=height(p)-y0
      reason=p.low?'release':dy>0?'late':dy<0?'early':'height'
    }
    const protectedHit=g.t-1+h.phase<g.r.protect*60||g.t<p.immune
    const shield=p.shield
    damage(g,p,h.k,g.t-1+h.phase,reason,h.hazard)
    if(fall(h.k)){
      if(!alive(p))p.pitEnd=h.end
      return
    }
    // A gate collision is distinct from a remote attack. Keep the actual
    // gate id even after the pilot's private course clock changes.
    recordContact(p,h,x,y,g.t,g.track(h.i??Math.floor(h.tick/BLOCK)).sector,!!(shield&&!p.shield),protectedHit)
    p.brokenGate=h.tick
    const contact=h.closed.find(lane=>Math.abs(lane-x)<.68)
    const side=Math.sign((contact??x)-x)||Math.sign(p.to-x)||((h.j+p.slot)%2?1:-1)
    if(alive(p)){
      p.crash={at:g.t,side}
      p.shift=(p.shift||0)-IMPACT_LOSS
    }
    return
  }
  if(lateral(h.k)&&y<.45&&Math.abs(x-snap(x,h.n))<.47){
    p.pad=padAt(h,x);p.padAt=g.t;p.shift=(p.shift||0)+p.pad*6
  }
  const edge=lateral(h.k)?Math.min(...h.closed.map(a=>Math.abs(a-x)))-.68:
    action(h.k)==='J'?y-1.13:1
  if(edge<.12){p.streak=0;p.dirty=true;return}
  p.clean++;p.streak++;p.lastSafe=g.t;p.recovery={tick:g.t,x,y,low:p.low}
  if(edge<.38){
    p.near++;p.nearAt=g.t
    if(!fall(h.k))recordContact(p,h,x,y,g.t,g.track(h.i??Math.floor(h.tick/BLOCK)).sector,false,false,true)
    if(powers(g))gain(p,2)
  }
  if(powers(g)&&Math.abs(x-h.pick)<.43){
    if(!h.highCell||p.air&&!p.low&&y>=1.94)gain(p,h.cell)
  }
}
// Compare at the same race tick as the live standings. Count ties equally
// and take both snapshots after every pilot has completed this tick.
function forkPlace(g,t,p){
  const time=courseTime(p,t)
  let place=1
  for(const q of g.players)if(alive(q)&&courseTime(q,t)>time)place++
  return place
}
export function tick(g){
  if(g.done||++g.t<0)return
  const t=g.t
  if(t===21600&&g.r.mode!=='solo'){
    g.sudden=true
    for(const p of g.players){p.shield=0;p.immune=p.scan=0;resolveAttack(g,p)}
  }
  let forkChanges
  for(const p of g.players)if(alive(p)){
    if(p.contact&&t-p.contact.at>54)delete p.contact
    if(p.scar&&p.repairAt>=p.scar.at&&t-p.repairAt>24){delete p.scar;delete p.repairAt}
    const {time,v,d}=flight(p,t,g.r),i=Math.floor(time/BLOCK),b=g.track(i),local=time-b.base
    if(b.fork){
      if(g.players.length>1&&(local===0||local===FORK_MERGE)){
        forkChanges??=[]
        forkChanges.push(p)
      }
      updateFork(p,b,time)
      if(p.choice&&p.bot!=null&&local===36)
        p.choice=mix(g.seed^p.slot,i)%100<[20,48,74][p.bot]?1:-1
    }
    const next=sideGate(b.gates.find(h=>h.tick>=time),p.branch||p.choice)
    if(p.bot!=null)bot(g,p,next)
    const x0=p.x,y0=height(p)
    step(p,t,b.n,v,b)
    if(!local)p.dirty=false
    const prev=courseTime(p,t-1)-b.base
    if(prev<680&&local>=680&&!p.dirty){p.perfect++;if(powers(g))gain(p,5)}
    // Unlike a bar, a broken deck must be cleared from lip to lip.
    // Pads always finish before the next gate, including its leading edge.
    const hole=b.gates.find(h=>fall(h.k)&&Math.abs(time-h.tick)<=14&&d>=h.start&&d<h.end)
    if(hole&&!p.air&&p.fell!==hole.tick){
      p.fell=hole.tick
      damage(g,p,hole.k,t,p.low?'release':time<hole.tick?'height':'early')
      if(!alive(p))p.pitEnd=hole.end
    }
    if(next?.tick===time&&p.fell!==next.tick&&alive(p))cross(g,p,next,x0,y0)
    if(!alive(p))continue
    if(p.threat?.at===t){
      const {x,a}=p.threat
      p.safe=t+480
      if(a===3){
        const loss=Math.min(p.energy,20)
        p.energy-=loss
        resolveAttack(g,p,'pulse',loss)
      }else if(Math.abs(x-p.x)>=.68)resolveAttack(g,p,'dodged')
      else{
        resolveAttack(g,p,t<p.immune?'protected':'hit')
        const shield=p.shield,protectedHit=t<p.immune||t<g.r.protect*60
        damage(g,p,4,t,'drone')
        recordContact(p,{k:4,hazard:'drone',tick:t,v,closed:[x],i,j:0},p.x,height(p),t,b.sector,
          !!(shield&&!p.shield),protectedHit)
      }
    }
  }
  if(forkChanges)for(const p of forkChanges)if(alive(p)){
    const place=forkPlace(g,t,p)
    if(p.choice)p.forkStart=place
    else if(p.forkStart){
      p.forkResult={at:t,change:p.forkStart-place,place}
      p.forkStart=0
    }
  }
  const live=g.players.filter(alive)
  for(const p of g.players)if(!alive(p)&&!p.rank)p.rank=1+g.players.filter(q=>alive(q)||compare(q,p)<0).length
  if(live.length===2&&!g.duel&&t>=g.r.protect*60){
    g.duel=true
    for(const p of live)resolveAttack(g,p)
  }
  if(live.length<=(g.r.mode==='solo'?0:1)){
    g.done=true
    for(const p of live)p.metres=flight(p,t,g.r).d
    rank(g.players)
  }
}
function compare(a,b){
  if(alive(a)!==alive(b))return alive(a)?-1:1
  return b.exit-a.exit||b.clean-a.clean||b.perfect-a.perfect||b.total-a.total
}
export function rank(players){
  const list=players.slice().sort(compare)
  for(const [i,p] of list.entries())p.rank=i&&!compare(p,list[i-1])?list[i-1].rank:i+1
  return list
}
export function result(players){
  const places=[],participants=[]
  for(const p of rank(players)){
    while(places.length<p.rank)places.push([])
    if(p.bot==null){participants.push(p.id);places[p.rank-1].push(p.id)}
  }
  return {places,participants,dnfIds:[]}
}
export function awards(players){
  const a=honors(players,[['near','Nerven aus Stahl','Meiste knappe Manöver'],['blocks','Schutzengel','Meiste abgewehrte Angriffe']])
  for(const p of players)if(p.rank===1&&!p.hits&&p.clean&&alive(p))a.unshift({id:p.id,name:'Unzerstörbar',goal:'Sieg ohne schweren Treffer',result:String(p.clean),points:0,honor:true})
  return a
}

