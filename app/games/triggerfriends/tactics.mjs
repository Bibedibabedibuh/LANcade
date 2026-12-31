import {cameraScale,cameraPitch,inFrame} from '../../public/triggerfriends/camera.js'
import {hitTicks,interruptionTicks} from '../../public/triggerfriends/hud-events.js'
import {starterOffers,repeatOrder} from '../../public/triggerfriends/first-order.js'
import {shopOpen} from '../../public/triggerfriends/operations.js'
import {initComms,updateComms,contact,report,teamCall} from './bot-radio.mjs'
import {navigation,mayEngage,aimError,burstReady,firedAtHuman} from './bots.mjs'
import {RATE,solids,trace,throwTarget,dist,fits,clear,clamp} from '../../public/triggerfriends/rules.js'
import {defaults,operation,point,equipment,available,roles,cone,reach,prompt,viewWidth,shotPattern,shotCount,blastRadius,rangeMultiplier,rifle,utilities,settleTicks} from '../../public/triggerfriends/operations.js'

const gun=k=>({k,ammo:equipment[k].mag,stock:equipment[k].mag*3})
const dir=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
const along=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)})
const nearest=(p,list)=>list.reduce((q,v)=>!q||dist(p,v)<dist(p,q)?v:q,null)
const credit=(p,n)=>p.cash=Math.min(16000,p.cash+n)
const rnd=s=>((s.rng=Math.imul(s.rng,1664525)+1013904223>>>0)/4294967296)
function event(s,type,p,k=0,end){
  s.events.push({id:++s.serial,t:s.t,type,...point(p),k,end})
}
function radio(s,text){s.radio={t:s.t,text}}
function equip(p,k){
  const item=equipment[k]
  if(item.mag){p.guns[item.slot]=gun(k);p.slot=item.slot;p.loading=0;p.heat=0}
  else if(k===6){p.armor=100;p.helmet=true}
  else if(k===7)p.kit=true
  else p.utility=[k]
}
function buy(s,p,k,replace=false){
  if(!available(s,p,k,replace))return
  p.cash-=equipment[k].price
  equip(p,k)
  const slot=itemSlot(k)
  if(slot)p.order=p.order.filter(v=>itemSlot(v)!==slot)
  p.order.push(k)
}
const itemSlot=k=>equipment[k].mag?'weapon':utilities.includes(k)?'grenade':null
function botShop(s,p,i,firstBot){
  // Rotate assignments across rounds and seeds so the same spawn is not
  // always tied to one range or one grenade. No enemy information needed.
  const turn=(i+s.round+Math.abs(s.seed))%6
  const weapons=[rifle(p.role),2,3,5,19,rifle(p.role)]
  const grenade=[9,10,21,10,9,10][turn]
  if(!p.guns[1]){
    for(const k of [weapons[turn],rifle(p.role),3,2]){
      if(available(s,p,k)){buy(s,p,k);break}
    }
  }
  if(firstBot)buy(s,p,7)
  if(!p.guns[1]&&grenade===21)buy(s,p,grenade)
  buy(s,p,6)
  if(p.kit)buy(s,p,9)
  buy(s,p,grenade)
  if(!p.utility.length)buy(s,p,turn%2?10:9)
  p.slot=p.guns[1]?1:0
}
function round(s){
  s.round++
  const swap=s.round===s.switchAt+1&&s.switchAt>0
  Object.assign(s,{stage:'buy',buyAt:s.t,until:s.t+s.buyTime*RATE,planted:null,loose:null,carrier:null,
    civilians:s.mode===4?s.targets.map((q,model)=>({...point(q),model})):[],rescued:0,grenades:[],zones:[],drops:[],
    broken:0,open:0,blocks:solids(s.map),events:[],feed:[],marks:[new Map(),new Map()],reason:''})
  const counts=[0,0],botCounts=[0,0]
  const ctTeam=Number(s.switchAt>0&&s.round>s.switchAt)
  const ctSize=s.players.filter(p=>!p.dnf&&p.team===ctTeam).length
  for(const p of s.players){
    const role=p.team^ctTeam
    const left=role===Number(s.mode===3),i=counts[role]++
    if(!p.alive||swap){
      Object.assign(p,{armor:0,kit:false,helmet:false,guns:[gun(role?11:0),null,gun(20)],utility:[]})
    }
    if(swap){p.cash=800;p.loss=0}
    p.guns=p.guns.map(g=>g&&gun(g.k))
    if(swap)p.rebuy=[]
    else if(p.order?.length)p.rebuy=p.order
    Object.assign(p,{role,model:i%6,x:left?2+i%3:s.map.W-2-i%3,y:s.map.H/2+Math.floor(i/3)*1.3-.65,
      a:left?0:Math.PI,hp:p.dnf?0:100,alive:!p.dnf,outAt:null,order:[],slot:p.guns[1]?1:0,previous:0,
      control:{},tap:false,stride:left?0:Math.PI,ready:0,loading:0,heat:0,work:0,task:'',flash:0,quiet:false,crouch:false,zoom:false,fired:-100,thrown:null,
      heard:null,target:null,exposure:null,next:0,still:settleTicks,moving:false,throws:0,lastUse:false,roundKills:0,clutch:false,
      entry:null,starter:false,interruption:null,confirmed:null})
    if(s.mode===4&&!role&&p.level!=null&&p.alive){
      // Keep at least one direct approach for smaller teams.
      const flankers=ctSize>=5?4:ctSize>=3?2:0
      if(i<flankers)p.entry=s.map.entries[i%2]
    }
    if(p.level!=null&&p.alive)botShop(s,p,i,botCounts[role]++===0)
  }
  if(s.mode===3){
    const ts=s.players.filter(p=>p.alive&&p.role)
    s.carrier=ts[(s.round-1)%ts.length]?.id
  }
  initComms(s)
  radio(s,swap?'Switch sides':'Buy equipment')
}
export function tacticalMatch(players,seed,arena,settings){
  const map=operation(settings.mode,arena,players.length)
  const s={...defaults,...settings,seed,rng:seed,arena,map,targets:map.targets,teamPlay:true,friendlyFire:settings.friendlyFire===1?1:0,phase:'play',
    round:0,score:[0,0],serial:0,t:0,recap:[],
    players:players.map(p=>({...p,seq:-1,cash:800,loss:0,kills:0,deaths:0,damage:0,missions:0,clutches:0,score:0,rebuy:[]}))}
  round(s)
  return s
}
function end(s,role,reason,announcement){
  const team=s.players.find(p=>p.role===role).team
  s.score[team]++
  s.stage='result';s.until=s.t+3*RATE
  s.reason=roles[role]+' · '+reason
  s.recap.unshift('R'+s.round+' · '+s.reason)
  radio(s,announcement??(role?'Terrorists win':'Counter terrorists win'))
  for(const p of s.players){
    p.score=s.score[p.team]
    if(p.team===team){p.loss=0;credit(p,3250);if(p.clutch&&p.alive)p.clutches++}
    else {credit(p,1400+500*Math.min(4,p.loss));p.loss++}
  }
  if(s.score[team]>=s.winTarget||[0,1].some(t=>!s.players.some(p=>!p.dnf&&p.team===t))){
    s.verdict=(team?'Orange':'Blau')+' gewinnt · '+s.score[team]+' : '+s.score[1-team]
    s.winner=team
    // Reserve the winning places at the verdict. Quitting during the announcement
    // forfeits the quitter's points without moving the other team up.
    s.winningPlaces=Math.max(1,s.players.filter(p=>!p.dnf&&p.team===team).length)
  }
}
function finish(s){
  s.phase='finished'
  const runnersUp=s.players.filter(p=>!p.dnf&&p.team!==s.winner)
  s.places=Array.from({length:s.winningPlaces+runnersUp.length},()=>[])
  for(const p of s.players)if(!p.dnf){
    p.rank=p.team===s.winner?1:1+s.winningPlaces
    s.places[p.rank-1].push(p.id)
  }
}
export function tacticalInput(s,p,m){
  if(!p?.alive||p.level!=null||s.phase!=='play'||m.seed!==s.seed||!Number.isSafeInteger(m.seq)||m.seq<=p.seq||
    !Number.isInteger(m.tick)||m.tick>s.t+2||m.tick<s.t-60||![m.x,m.y,m.a].every(Number.isFinite))return
  p.seq=m.seq
  // The match seed spans several rounds. An in-flight command belongs to
  // the phase the sender actually saw, even within the 60-tick input window.
  if(s.stage==='result'||m.tick<(s.stage==='buy'?s.buyAt:s.liveAt))return
  p.cameraScale=cameraScale(m.cameraScale)
  p.pitch=cameraPitch(m.pitch)
  const action=typeof m.action==='string'?m.action:''
  if(s.stage==='buy'||/^(buy|starter:|replace:|rebuy$|quick$)/.test(action)){
    if(!shopOpen(s,p))return
    if(action.startsWith('starter:')){
      // Rebuild the quoted basket before mutating anything. Each slot is unique
      // and the combined price was checked, so all items can commit together.
      const offer=starterOffers(s,p).find(v=>v.action===action)
      if(!offer)return
      for(const k of offer.items)buy(s,p,k)
      p.starter=true
      return
    }
    if(action==='rebuy'||action==='quick'){
      const offer=action==='rebuy'?repeatOrder(s,p):starterOffers(s,p)[0]
      if(!offer)return
      for(const k of offer.items)buy(s,p,k)
      if(action==='quick')p.starter=true
      return
    }
    const change=/^replace:(\d+):(\d+):(\d+)$/.exec(action)
    if(change&&+change[1]===s.round&&+change[2]===p.utility[0]&&utilities.includes(+change[3]))buy(s,p,+change[3],true)
    if(/^buy\d{1,2}$/.test(action))buy(s,p,+action.slice(3))
    return
  }
  const released=p.control.released||p.work>0&&m.use!==true
  p.control={x:clamp(m.x,-1,1),y:clamp(m.y,-1,1),a:m.a%(2*Math.PI),fire:m.fire===true,
    quiet:m.quiet===true,crouch:m.crouch===true,zoom:m.zoom===true,throwRange:action==='throw'?m.throwRange:p.control.throwRange,use:m.use===true,released,action:action||p.control.action}
  p.tap||=m.fire===true
  p.last=s.t
}
function drop(s,p,slot){
  if(slot!==1||!p.guns[slot])return
  s.drops.push({...point(p),gun:p.guns[slot]})
  p.guns[slot]=null;p.slot=0;p.loading=0;p.heat=0;p.still=0
}
// Capture visibility at impact and account for cover broken by this shot.
// Keep the audience entirely outside the serialized event.
const witnesses=new WeakMap()
function canSeeImpact(s,viewer,target){
  const scoped=viewer.zoom||viewer.control.zoom
  const width=viewWidth(s.map)*(scoped ? .71 : 1)
  return viewer.alive&&inFrame(viewer,target,width)&&exposed(s,viewer,target)
}
function harm(s,p,q,amount,weapon,{head=false,throughCover=false,zone}={}){
  if(!q.alive||!s.friendlyFire&&p!==q&&p.team===q.team)return
  const absorbed=head&&!q.helmet?0:Math.min(q.armor,Math.ceil(amount*.45))
  q.armor-=absorbed
  if(!q.armor)q.helmet=false
  const n=Math.min(q.hp,Math.max(1,Math.round(amount-absorbed)))
  q.hp-=n
  if(p.team!==q.team)p.damage+=n
  event(s,q.hp?'hit':'out',q,weapon)
  const audience=new Set([q])
  for(const viewer of s.players){
    if(viewer===q||viewer===p&&throughCover)continue
    if(canSeeImpact(s,viewer,q))audience.add(viewer)
  }
  witnesses.set(s.events.at(-1),audience)
  // A single private timestamp coalesces pellets and simultaneous hits.
  // Persistent fire may confirm only one visible hit per thrown grenade.
  if(p.level==null&&p.team!==q.team&&audience.has(p)&&!zone?.confirmed){
    p.confirmed=s.t
    if(zone)zone.confirmed=true
  }
  if(q.hp&&absorbed)s.events.at(-1).protection=head?'helmet':'armor'
  if(q.hp){
    if(q.hp<=35&&q.hp+n>35)report(s,q,'help')
    return
  }
  q.alive=false;q.outAt=s.t;q.deaths++
  drop(s,q,1)
  if(p.team!==q.team){
    p.kills++;p.roundKills++;credit(p,300)
    report(s,p,s.players.filter(v=>v.alive&&v.team!==p.team).length===1?'last':'down')
  }
  s.feed.unshift({t:s.t,from:p.name,to:q.name,weapon,head})
  s.feed.length=Math.min(4,s.feed.length)
}
function move(s,p,a,speed){
  const q=along(p,a,speed/RATE)
  if(fits(s.blocks,q.x,p.y))p.x=q.x
  if(fits(s.blocks,p.x,q.y))p.y=q.y
}
function sight(s,p,q){
  const d=dist(p,q)
  return p.flash<=s.t&&d<=reach(p)&&(d<2.2||Math.cos(dir(p,q)-p.a)>=Math.cos(cone))&&
    clear(s.blocks,p,q)&&!s.zones.some(z=>z.k===9&&(dist(z,p)<z.radius||dist(z,q)<z.radius||!clear([z],p,q)))
}
function exposed(s,viewer,bot){
  if(!sight(s,viewer,bot))return false
  // The orthographic camera looks from +Y. A facade just south of a bot
  // can hide the torso even with a clear ground-plane line to the viewer.
  const slope=Math.tan(cameraPitch(viewer.pitch)*Math.PI/180)
  if(!slope)return true
  const height=s.map.name==='Sandstorm'?4.7:s.map.name==='Headquarters'?2.4:3.85
  const span=slope*(height-(bot.crouch?.94:1.28))
  return !s.blocks.some(b=>b.clearance&&bot.x>b.l-.15&&bot.x<b.r+.15&&b.t>bot.y&&b.t-bot.y<span)
}
function shoot(s,p,g,w){
  p.fired=s.t
  if(w.id!==20)g.ammo--
  p.ready=s.t+w.gap
  const {angle,spread,range}=shotPattern(p,w)
  const paths=[]
  p.heat=Math.min(8,p.heat+1)
  for(let n=0;n<shotCount(w.id);n++){
    // Stratify the pellet fan. A single pull can contribute at most
    // eight 12 HP pellets to one target, even on the centre line.
    const a=angle+((n+rnd(s))*2/shotCount(w.id)-1)*spread,dx=Math.cos(a),dy=Math.sin(a)
    const hit={}
    let d=trace(s.blocks,p.x,p.y,dx,dy,range,hit),damage=w.damage
    const box=hit.o?.crate
    const obstacle=d
    if(box!=null&&(box>=s.map.windows||w.damage>=18)){
      if(box<s.map.windows)damage*=.48
      d=trace(s.blocks.filter(b=>b!==hit.o),p.x,p.y,dx,dy,range)
    }
    let enemy,head
    for(const q of s.players)if(q.alive&&q!==p&&(s.friendlyFire||p.team!==q.team)){
      const x=q.x-p.x,y=q.y-p.y,r=x*dx+y*dy,offset=Math.abs(x*dy-y*dx)
      if(r>=0&&r<d&&offset<(q.crouch?.32:.4)){enemy=q;d=r;head=offset<.105&&w.id!==20}
    }
    if(d<obstacle)damage=w.damage
    else if(box>=s.map.windows){
      s.broken|=1<<box;s.blocks=solids(s.map,s.broken,s.open);event(s,'break',hit.o)
    }
    if(enemy)harm(s,p,enemy,Math.min(99,damage*rangeMultiplier(w.id,d)*(head?1.15:1)),g.k,{head,throughCover:d>=obstacle})
    paths.push(along(p,a,d))
  }
  // One audio event per trigger pull. The remaining pellets share its origin.
  event(s,'shot',p,g.k,paths[0])
  if(paths.length>1)s.events.at(-1).pellets=paths.slice(1)
}
function grenades(s){
  s.zones=s.zones.filter(z=>z.until>s.t)
  for(const z of s.zones)if(z.k===21&&s.t%12===0){
    for(const q of s.players)if(dist(z,q)<z.radius&&clear(s.blocks,z,q))harm(s,z.owner,q,8,z.k,{zone:z})
  }
  s.grenades=s.grenades.filter(g=>{
    if(s.t<g.until){
      if(g.remaining>0){
        const step=Math.min(.21,g.remaining)
        const d=Math.min(step,Math.max(0,trace(s.blocks,g.x,g.y,Math.cos(g.a),Math.sin(g.a),step+.08)-.08))
        Object.assign(g,along(g,g.a,d))
        g.remaining=d<step-1e-6?0:g.remaining-d
      }
      return true
    }
    event(s,'burst',g,g.k)
    if([9,21].includes(g.k))s.zones.push({...g,radius:blastRadius[g.k],until:s.t+(g.k===9?480:180)})
    else for(const q of s.players)if(q.alive&&clear(s.blocks,g,q)){
      const d=dist(q,g)
      if(g.k===8&&d<blastRadius[8])harm(s,g.owner,q,72-d*16,8)
      if(g.k===10&&d<blastRadius[10]){
        q.flash=Math.max(q.flash,s.t+Math.round((8-d)*(Math.cos(dir(q,g)-q.a)>.2?10:3)))
        if(q.flash-s.t>35)report(s,q,'blind')
      }
    }
    return false
  })
}
function interact(s,p,c){
  const task=prompt(s,p)
  // Release and trigger pulses can both start and end between two ticks.
  const firing=c.fire||p.tap,released=c.released
  c.released=false
  if(!c.use||released||!task||p.moving||firing||p.task!==task){
    if(p.work&&p.level==null){
      p.interruption={t:s.t,reason:p.moving?'Bewegung':firing?'Schuss':!c.use||released?'Losgelassen':'Ziel verloren'}
    }
    p.work=0
  }
  p.task=task
  if(!task||!c.use||p.moving||firing)return
  p.loading=0
  if(task==='Waffe aufnehmen'){
    if(c.use&&!p.lastUse){
      const item=nearest(p,s.drops)
      if(!clear(s.blocks,p,item))return
      s.drops.splice(s.drops.indexOf(item),1);drop(s,p,1);p.guns[1]=item.gun;p.slot=1;p.heat=0;p.still=0;p.loading=0
    }
    return
  }
  const plant=task==='Platzieren',civil=task==='Geisel begleiten'
  const obj=plant?p:civil?nearest(p,s.civilians.filter(q=>!q.leader)):s.planted
  if(!clear(s.blocks,p,obj)){
    if(p.work&&p.level==null)p.interruption={t:s.t,reason:'Weg versperrt'}
    p.work=0;return
  }
  // Keep the previous reason across an immediate restart, even if the
  // one snapshot with work === 0 never reached the client.
  p.total=civil?24:RATE*(plant?s.plantTime:s.defuseTime/(p.kit?2:1))
  if(!civil&&!p.work&&s.t>=(p.nextToolSound??0)){
    report(s,p,plant?(nearest(p,s.targets)===s.targets[0]?'plantA':'plantB'):'disarm')
    event(s,plant?'plant':'disarm',p)
    p.nextToolSound=s.t+60
  }
  if(++p.work<p.total)return
  p.interruption=null
  p.missions++;credit(p,300);p.work=0;p.task=''
  if(plant){
    s.planted=point(p);s.carrier=null;s.until=s.t+RATE*s.fuse
    radio(s,'Bomb planted')
  }else if(civil){obj.leader=p.id;radio(s,'Hostage secured');report(s,p,'escort')}
  else end(s,0,'Bombe entschärft','Bomb defused')
}

// Only perception, shared objective information and last known positions inform bots.
function bot(s,p){
  if(p.next>s.t)return
  const delay=[16,10,6][p.level]
  p.next=s.t+delay
  const foes=s.players.filter(q=>q.alive&&q.team!==p.team&&sight(s,p,q))
  const foe=nearest(p,foes)
  if(foe&&p.target!==foe.id)contact(s,p,foes,foe)
  const bomb=s.mode===3,escort=s.civilians.find(q=>q.leader===p.id)
  const site=s.targets[(s.round+s.seed)%s.targets.length]
  let goal
  if(bomb){
    if(s.planted)goal=s.planted
    else if(p.role)goal=s.loose||site
    else goal=s.targets[(p.model+Math.floor(s.round/2))%s.targets.length]
  }else if(!p.role){
    const free=s.civilians.filter(q=>!q.leader)
    goal=escort?s.map.exit:free[p.model%free.length]||s.map.exit
  }else goal=s.targets[p.model%2]
  const task=prompt(s,p)
  if(p.entry){
    // Retire the waypoint before combat or interaction can cause an early return.
    if(escort||task==='Geisel begleiten'||dist(p,p.entry)<1.25||s.t-s.liveAt>12*RATE)p.entry=null
    else goal=p.entry
  }
  const use=task&&task!=='Waffe aufnehmen'&&!escort&&(!bomb||!s.planted||clear(s.blocks,p,s.planted))
  const g=p.guns[p.slot],w=equipment[g.k]
  const c=p.control={x:0,y:0,a:p.a,use:!!use,action:''}
  // A kit carrier can screen the last stretch of a contested defuse.
  // Never interrupt work in progress or spend the last second throwing.
  const approach=bomb&&!p.role&&s.planted&&dist(p,s.planted)
  if(approach&&approach<6&&s.t>=p.ready&&p.kit&&p.utility[0]===9&&!p.work&&
    s.until-s.t>RATE*(s.defuseTime/2+1)&&clear(s.blocks,p,s.planted)&&
    !s.zones.some(z=>z.k===9&&dist(z,s.planted)<z.radius)){
    c.a=dir(p,s.planted);c.action='throw';c.throwRange=approach;c.use=false
    p.target=null
    return
  }
  if(use&&(!foe||p.work||s.until-s.t<600))return
  if(!g.ammo){c.action=g.stock?'reload':'swap'}
  if(foe&&(!escort||dist(p,foe)<6)){
    const d=dist(p,foe)
    const error=foe.level==null?aimError(p.level,d):[.155,.08,.0325][p.level]
    c.use=false;c.a=dir(p,foe)+(rnd(s)*2-1)*error
    c.fire=p.target===foe.id&&!p.loading
    const distance=shotPattern(p,w).range
    c.zoom=d>6;c.crouch=d>4
    if(d>=distance-.4||w.id===3&&d>3.1||w.id===2&&d>5){
      c.x=Math.cos(c.a);c.y=Math.sin(c.a);c.crouch=c.zoom=false
      if(d>=distance-.4||w.id===3&&d>4.5)c.fire=false
    }
    if(w.id===5&&p.still<settleTicks)c.fire=false
    if(foe.level!=null&&(w.id===4||w.id===14)&&p.heat>=3)c.fire=false
    if(p.utility.length&&!(p.kit&&p.utility[0]===9)&&d>5&&d<10&&!p.throws&&(foe.level!=null||p.level&&p.exposure?.id===foe.id&&burstReady(p,s.t))){
      c.action='throw';c.throwRange=p.utility[0]===9?d*.6:d;c.fire=false
    }
    if(p.loading||!c.x&&!c.y&&p.hp<30&&w.price>2000&&w.id!==5&&s.until-s.t>720){
      c.x=-Math.cos(c.a);c.y=-Math.sin(c.a)
    }
    p.target=foe.id;p.heard={...point(foe),t:s.t}
    if(foe.level==null&&d>1.8&&(!p.exposure||p.exposure.id!==foe.id)){
      c.x=Math.cos(c.a);c.y=Math.sin(c.a);c.zoom=c.crouch=false
    }
    return
  }
  p.target=null
  if(!escort&&p.heard&&s.t-p.heard.t<60){
    c.a=dir(p,p.heard)
  }
  const attacking=bomb?!!p.role:!p.role
  if(!attacking&&!s.planted&&s.t-s.liveAt>RATE*(12+p.model*2)){
    // Hold a kit carrier back at one site, alternating posts every
    // two rounds. In rescue, redeploy the last guard after a rescue.
    if(bomb?!p.kit:p.model>0||s.rescued)goal=s.map.exit
  }
  if(bomb&&attacking&&!s.planted&&p.model%2===1&&s.t-s.liveAt<5*RATE)goal={x:s.map.W*.45,y:s.map.H*(p.model===1?.2:.8)}
  if(dist(p,goal)>(escort?1:s.planted&&p.role?3:.65)){
    const q=navigation(s).follow(p,goal)
    const a=dir(p,q)
    c.x=Math.cos(a);c.y=Math.sin(a)
    if(escort||!p.heard||s.t-p.heard.t>=60)c.a=a
  }else c.a=(attacking?0:Math.PI)+Math.sin(s.t/43)*1.3
}
// Match the floor regions used by the terrain renderer.
function surface(m,p){
  const u=p.x/m.W,v=p.y/m.H
  if(m.name==='Headquarters'){
    if(u<.125||u>.92)return 11
    if(u>.74&&v<.36)return 13
    if(u>.36&&u<.73&&v>.43&&v<.57)return 14
  }else if(m.name==='Airlift'){
    if(u>.43&&u<.9&&v>.32&&v<.68)return 12
  }else if(m.name==='Freight'){
    if(Math.abs(v*28/5-Math.round(v*28/5))<.2)return 5
  }else if(m.name==='Lost Temple'){
    if(Math.abs(Math.abs(u-.5)-.17)<.027)return 13
  }else{
    if(m.name==='Homestead'&&u>.6&&u<.91&&v>.15&&v<.88)return 13
    if(u>.38&&u<.62&&v>.28&&v<.72)return m.trim
  }
  return m.floor
}
function botPermission(s,p,target){
  const scoped=target.zoom||target.control.zoom
  return mayEngage(s,p,target,viewWidth(s.map)*(scoped?.71:1),(q,b)=>exposed(s,q,b))
}
function act(s,p,pending){
  if(p.level!=null)bot(s,p)
  else if(s.t-p.last>26)p.control={}
  const c=p.control,action=c.action
  const target=p.level!=null&&p.target!=null?s.players.find(q=>q.id===p.target):null
  const allowed=p.level==null||target&&botPermission(s,p,target)
  const screen=p.level!=null&&p.kit&&s.planted&&p.utility[0]===9&&!target
  if(!target)p.exposure=null
  c.action=''
  p.a=c.a??p.a;p.zoom=!!c.zoom;p.crouch=!!c.crouch;p.quiet=!!c.quiet||p.crouch
  if(action==='drop')drop(s,p,1)
  if(action==='swap'||/^slot[0-2]$/.test(action)){
    const k=action==='swap'?(p.previous!==p.slot&&p.guns[p.previous]?p.previous:p.slot?0:1):+action[4]
    if(p.guns[k]&&k!==p.slot){p.previous=p.slot;p.slot=k;p.heat=0;p.still=0;p.loading=0;p.ready=Math.max(p.ready,s.t+12)}
  }
  if((allowed||screen)&&action==='throw'&&p.utility.length&&s.t>=p.ready){
    if(p.level!=null)p.throws++
    p.thrown={k:p.utility[0],until:s.t+12}
    event(s,'throw',p,p.team)
    const target=throwTarget(s.blocks,p,p.a,c.throwRange)
    s.grenades.push({...point(p),k:p.utility.shift(),owner:p,a:p.a,remaining:target.d,until:s.t+46})
    p.ready=s.t+36
  }
  const g=p.guns[p.slot],w=equipment[g.k]
  const len=Math.hypot(c.x||0,c.y||0)
  p.moving=len>.05
  p.still=p.moving?0:Math.min(settleTicks,p.still+1)
  if(p.moving){
    if(w.id===19)p.heat=0
    p.stride=Math.atan2(c.y,c.x)
    const speed=p.crouch?1.8:p.quiet?2.45:p.zoom?2.7:w.id===2?5.65:5.7-Math.min(1.7,w.mag*.016+w.gap*.012)
    move(s,p,Math.atan2(c.y,c.x),speed*Math.min(len,1))
    if(!p.quiet&&(s.t+p.slot*3)%19===0)event(s,'step',p,surface(s.map,p))
  }
  interact(s,p,c);p.lastUse=c.use
  if(p.work||s.stage!=='live')return
  if(p.loading&&s.t>=p.loading){
    const fill=Math.min(g.stock,w.mag-g.ammo)
    g.ammo+=fill;g.stock-=fill;p.loading=0
  }
  if((action==='reload'||!g.ammo)&&g.stock&&g.ammo<w.mag&&!p.loading){
    p.loading=s.t+w.reload;event(s,'load',p,g.k)
  }
  if(p.ready<s.t)p.heat=Math.max(0,p.heat-(w.id===4||w.id===14?.42:.18))
  if(allowed&&(c.fire||p.tap)&&g.ammo&&s.t>=p.ready&&!p.loading){
    if(target&&target.level==null)pending.push({p,target,g,w})
    else shoot(s,p,g,w)
  }
  p.tap=false
}
function objectives(s){
  const alive=s.players.filter(p=>p.alive)
  if(s.carrier){
    const p=s.players.find(q=>q.id===s.carrier)
    if(!p.alive){s.loose=point(p);s.carrier=null;radio(s,'Bomb dropped')}
  }
  if(s.loose){
    const p=alive.find(p=>p.role&&dist(p,s.loose)<1&&clear(s.blocks,p,s.loose))
    if(p){s.carrier=p.id;s.loose=null;report(s,p,'picked')}
  }
  for(const q of s.civilians)if(q.leader){
    const leader=alive.find(p=>p.id===q.leader)
    if(!leader){q.leader=null;continue}
    if(dist(q,leader)>.8)move(s,q,dir(q,navigation(s).follow(q,leader)),5.7)
    if(dist(q,s.map.exit)<2.4){
      q.saved=true;s.rescued++;credit(leader,600);leader.missions++;radio(s,'Hostage rescued')
    }
  }
  s.civilians=s.civilians.filter(q=>!q.saved)
  if(s.mode===4&&!s.civilians.length)return end(s,0,'Geiseln gerettet','Hostages rescued')
  const ct=alive.filter(p=>!p.role),ts=alive.filter(p=>p.role)
  if(!ct.length)return end(s,1,'CT ausgeschaltet')
  if(!ts.length&&!s.planted)return end(s,0,'T ausgeschaltet')
  if(ct.length===1&&ts.length>1)ct[0].clutch=true
  if(ts.length===1&&ct.length>1)ts[0].clutch=true
}
export function tacticalTick(s){
  if(s.phase==='finished')return
  s.t++
  if(s.stage==='result'){
    if(s.t>=s.until){if(s.winner!=null)finish(s);else round(s)}
    return
  }
  if(s.stage==='buy'){
    const missing=[0,1].find(role=>!s.players.some(p=>p.role===role&&!p.dnf))
    if(missing!=null)return end(s,1-missing,'Gegenseite hat verlassen')
    if(s.t<s.until)return
    s.stage='live';s.liveAt=s.t;s.buyUntil=s.t+10*RATE;s.until=s.t+s.roundTime*RATE;radio(s,'Move out')
  }
  if(s.t>=s.until){
    if(s.planted){event(s,'burst',s.planted,-1);return end(s,1,'Bombe explodiert')}
    return end(s,Number(s.mode===4),'Zeit abgelaufen')
  }
  let open=0
  s.map.doors.forEach(([x,y,w],i)=>{
    if([...s.players,...s.civilians].some(p=>p.alive!==false&&Math.abs(p.y-y)<1.25&&Math.abs(p.x-x)<w/2+.5))open|=1<<i
    if((open^s.open)&1<<i)event(s,'door',{x,y},open&1<<i?1:0)
  })
  if(s.open!==open){s.open=open;s.blocks=solids(s.map,s.broken,open)}
  s.events=s.events.filter(e=>s.t-e.t<16)
  grenades(s)
  const pending=[]
  for(let i=0;i<s.players.length;i++){
    const p=s.players[(i+s.t)%s.players.length]
    if(p.alive)act(s,p,pending)
    if(s.stage==='result')return
  }
  // Ease overlapping teammates apart, keeping doors passable and avoiding
  // displacement during planting, defusing or hostage interactions.
  for(const p of s.players)if(p.alive&&p.level!=null&&p.moving&&!p.work){
    for(const q of s.players)if(q!==p&&q.alive&&q.team===p.team){
      const d=dist(q,p)
      if(d<.93)move(s,p,dir(q,p),(.93-d)*3)
    }
  }
  // A later move in this tick may have carried the human behind cover
  // or out of frame. Validate against the positions in the outgoing view.
  for(const {p,target,g,w} of pending){
    if(p.alive&&botPermission(s,p,target)&&sight(s,p,target)){
      shoot(s,p,g,w)
      firedAtHuman(p,s.t)
    }
  }
  objectives(s)
  updateComms(s)
  for(const p of s.players)if(p.alive){
    for(const q of s.players)if(q.alive&&q.team!==p.team&&sight(s,p,q))s.marks[p.team].set(q.id,{...point(q),t:s.t})
    if(p.level!=null)for(const e of s.events){
      if(e.t===s.t&&['shot','step'].includes(e.type)&&dist(p,e)>.6&&dist(p,e)<(e.type==='shot'?14:6)){
        p.heard={x:Math.round(e.x/2)*2,y:Math.round(e.y/2)*2,t:s.t}
      }
    }
  }
}
export function tacticalView(s,player){
  const focus=player?.alive?player:s.players.find(p=>p.alive&&(!player||player.team===p.team))||player
  const visible=q=>!player||focus?.alive&&sight(s,focus,q)
  const friend=p=>!player||p.team===player.team
  const players=s.players.map(p=>{
    const {id,name,avatar,level,team,role,model,alive,rank,score,kills,deaths,missions,damage,dnf,outAt,online}=p
    const row={id,name,avatar,level,team,role,model,alive,rank,score,kills,deaths,missions,dnf,outAt,online}
    if(s.phase==='finished')row.damage=damage
    if(friend(p)||alive&&visible(p))Object.assign(row,point(p),{a:p.a,stride:p.stride,crouch:p.crouch,moving:p.moving,weapon:p.guns[p.slot].k,
      fired:s.t-p.fired<10?p.fired:undefined,reloading:p.loading>s.t||undefined,loading:p.loading>s.t?p.loading:undefined,
      thrown:p.thrown?.until>s.t?p.thrown:undefined})
    if(p===player||p===focus){
      const {cash,armor,hp,kit,helmet,guns,slot,utility,loading,flash,task,work,total,zoom,heat,quiet}=p
      Object.assign(row,{cash,armor,hp,kit,helmet,guns,slot,utility,loading,flash,task,work,total,zoom,heat,quiet})
      row.still=p.still
      if(p===player&&shopOpen(s,p)){
        if(s.stage==='live')row.buyUntil=s.buyUntil
        if(p.starter)row.starter=true
        row.rebuy=p.rebuy
        if(s.mode===3&&!p.role)row.teamKits=s.players.filter(q=>q.alive&&friend(q)&&q.kit).length
      }
      if(p===player&&p.alive&&s.phase==='play'){
        if(p.confirmed!=null&&s.t-p.confirmed<hitTicks)row.confirmed=p.confirmed
        if(s.stage==='live'&&p.interruption&&s.t-p.interruption.t<interruptionTicks)row.interruption=p.interruption
      }
    }
    return row
  })
  const {mode,teamPlay,phase,seed,t,arena,stage,until,round,score,reason,targets,open,broken,radio,verdict,recap,planted,rescued,feed,winTarget}=s
  const events=[],cues=[]
  for(const e of s.events){
    const audience=witnesses.get(e)
    if(player&&audience&&!audience.has(focus)&&!audience.has(player))continue
    const d=focus?dist(focus,e):0
    if(visible(e)){
      if(e.type==='shot'){
        const safe=end=>{
          if(!end)return null
          const length=dist(e,end)
          // Clip to the first solid. Never send a hidden hit, even when
          // an actual round penetrates a window or travels through smoke.
          if(length<.01)return null
          const a=dir(e,end),limit=trace(s.blocks,e.x,e.y,Math.cos(a),Math.sin(a),length)
          const pointAt=d=>along(e,a,Math.max(0,d-.012))
          const final=pointAt(limit)
          if(visible(final))return final
          if(!focus||dist(focus,e)>.01)return null
          let lo=0,hi=Math.min(limit,reach(focus))
          for(let j=0;j<7;j++){
            const mid=(lo+hi)/2
            if(visible(pointAt(mid)))lo=mid
            else hi=mid
          }
          return lo>.1?pointAt(lo):null
        }
        events.push({...e,end:safe(e.end),pellets:e.pellets?.map(safe).filter(Boolean)})
      }else events.push(e)
    }
    const explosion=e.type==='burst'&&e.k===-1
    if(explosion||d<(e.type==='step'?7:17)){
      const type=e.protection??(explosion?'explosion':e.type==='door'&&!e.k?'close':
        e.type==='break'?'glass':e.type==='hit'&&e.k===20?'stab':e.type)
      const pan=focus&&Math.abs(e.x-focus.x)>.55?Math.sign(e.x-focus.x):0
      cues.push([e.id,e.k,type,pan,d<1?0:d<6?1:2,focus&&!clear(s.blocks,focus,e)])
    }
  }
  return {mode,teamPlay,friendlyFire:s.friendlyFire,phase,seed,t,arena,stage,until,round,score,reason,targets,open,broken,radio,verdict,recap,planted,rescued,feed,winTarget,
    players,watching:focus?.id,events,cues,botCall:teamCall(s,player),carrier:!player||player.role?s.carrier:null,loose:!player||player.role?s.loose:null,
    marks:player?[...s.marks[player.team].values()].filter(q=>t-q.t<95):[],
    civilians:s.civilians.filter(c=>!player||!player.role&&c.leader||visible(c)),
    drops:s.drops.filter(visible),grenades:s.grenades.filter(visible).map(({x,y,k,until})=>({x,y,k,until})),
    zones:s.zones.filter(z=>!player||focus&&(z.k===9
      ?dist(z,focus)<Math.hypot(s.map.view/2,s.map.view/4)+z.radius*1.35
      :dist(z,focus)<reach(focus)+z.radius&&clear(s.blocks,focus,z))).map(({x,y,k,radius,until})=>({x,y,k,radius,until}))}
}
