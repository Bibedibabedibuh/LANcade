import {neutral,teamName,types,builds,dist,fieldFor,targetPoint} from '../../public/chaosconquer/rules.js'
import {route} from './path.mjs'
const offsets=[[0,0],[-4,0],[4,0],[0,4],[0,-4],[-4,4],[4,-4],[4,4],[-4,-4],
 [-8,0],[8,0],[0,8],[0,-8],[-8,4],[8,-4],[8,4],[-8,-4],[4,8]]
const deployment=[[-5,0],[-3,4],[-4,-4],[-8,3],[-8,-3],[4,0],[0,0],...offsets]
const live=(g,i)=>g.units.filter(u=>u.owner===i)
const body=(g,id)=>g.units.find(u=>u.id===id)??g.sites.find(s=>s.id===id)
const near=(u,s)=>!u.lift&&Math.abs(u.x-s.x)<=3&&Math.abs(u.y-s.y)<=3&&dist(u,s)<=3
const hostile=(u,v)=>v.team!==neutral&&u.team!==v.team
export function spawn(g,s,k){
 const side=s.x>0?1:-1
 const spot=deployment.map(([x,y])=>({x:s.x+x*side,y:s.y+y*side}))
  .find(p=>g.field.isClear(p.x,p.y,k<2)&&g.units.every(u=>dist(u,p)>3.6))??s
 const u={id:++g.id,k,team:s.team,owner:s.owner,by:g.players[s.owner].id,x:spot.x,y:spot.y,hp:types[k].hp,dir:Math.atan2(-s.y,-s.x),
  ready:0,orders:[],path:[],last:g.tick}
 g.units.push(u)
 if(s.rally)move(u,s.rally,false)
 return u
}
export function match(players,minutes=8,rotation=0){
 const n=players.length,field=fieldFor(n)
 const roster=players.map((p,seat)=>({...p,seat,team:p.team??seat,kills:0,caps:0,sectors:0,seconds:0,out:null}))
 const parties=[...new Set(roster.map(p=>p.team))]
 const g={field,tick:0,max:minutes*1200,id:100,players:roster,parties,teams:parties.length<n,units:[],shots:[],fx:[],pings:[],
  wrecks:field.wrecks.map(w=>({...w})),
  seconds:parties.map(()=>0),score:parties.map(()=>0),priority:rotation%n,pending:[],sites:field.sites.map(s=>{
   const home=s.kind==='hq',max=home?1500:500
   return {...s,owner:home?s.id:neutral,team:home?roster[s.id].team:neutral,hp:max,max,cap:0,progress:0,k:builds[s.kind][0],queue:[],version:0,cool:0}
  })}
 g.homes=g.sites.slice(0,n)
 g.mill=g.sites.find(s=>s.kind==='mill')
 for(const s of g.homes){
  const crew=[2,0,0].map(k=>spawn(g,s,k))
  // Center buggy and two infantry squads on the three exit lanes.
  for(const [i,dest] of [s,g.sites[n+s.id],g.sites[2*n+s.id]].entries()){
   const f=i?5/dist(s,dest):0
   Object.assign(crew[i],{x:s.x+f*(dest.x-s.x),y:s.y+f*(dest.y-s.y)})
  }
 }
 return g
}
function move(u,d,append){
 if(!append){u.orders=[];u.path=[]}
 if(d&&u.orders.length<6)u.orders.push(d)
}
function effect(g,type,x,y,extra={}){
 g.fx.push({id:++g.id,type,x,y,at:g.tick,end:g.tick+16,...extra})
}
export function order(g,p,m){
 const t=p.team,ack={seq:m.seq,accepted:[],tick:g.tick}
 const deny=reason=>({...ack,reason})
 if(p.dnf||p.out!=null||g.done||!g.players.includes(p))return deny('Kein Spielplatz')
 const s=Number.isInteger(m.site)?g.sites[m.site]:null,valid=Number.isFinite(m.x)&&Number.isFinite(m.y)&&Math.abs(m.x)<=g.field.rx&&Math.abs(m.y)<=g.field.ry
 const point=valid?{x:m.x,y:m.y}:null
 if(m.action==='ping'&&valid){
  if(g.tick<(p.nextPing??0))return deny('Kurz warten')
  p.nextPing=g.tick+12
  g.pings.push({...point,team:t,by:p.id,end:g.tick+80,label:['Angriff','Halten','Gefahr','Hilfe','Ich sichere'].includes(m.label)?m.label:'Hier'})
  return ack
 }
 if(m.action==='lift'||m.action==='confirm'){
  if(!s||s.kind!=='crane'||s.team!==t||!s.hp||s.cool)return deny('Transportkran nicht verfügbar')
  const ask=g.pings.find(a=>a.id===m.request&&a.site===s.id&&a.operator===p.seat&&a.end>g.tick)
  const confirm=m.action==='confirm'
  const u=g.units.find(v=>v.id===(confirm?ask?.unit:m.unit)&&v.owner===(confirm?ask?.owner:p.seat)&&v.team===t&&v.k<2&&near(v,s))
  if(!u||confirm&&s.owner!==p.seat)return deny('Infanterie am Transportkran wählen')
  if(s.owner!==p.seat){
   if(g.tick<(p.nextPing??0))return deny('Kurz warten')
   p.nextPing=g.tick+12
   g.pings=g.pings.filter(a=>a.unit!==u.id)
   g.pings.push({id:++g.id,team:t,owner:p.seat,operator:s.owner,unit:u.id,site:s.id,x:s.x,y:s.y,label:'Überfahrt',by:p.id,end:g.tick+160})
   return ack
  }
  g.pings=g.pings.filter(a=>a.site!==s.id)
  move(u,null);u.lift=g.tick+60;u.land=s.landing;s.cool=560
  effect(g,'lift',s.x,s.y,{team:t,owner:u.owner})
  return ack
 }
 if(['build','rally'].includes(m.action)){
  if(!s||s.owner!==p.seat||!s.hp)return deny('Keine eigene Anlage')
  if(s.version!==m.version)return deny('Auftrag geändert · erneut wählen')
  if(!builds[s.kind].length)return deny('Keine Fertigung')
  if(m.action==='rally'&&valid)s.rally=point
  else if(m.action==='build'&&builds[s.kind].includes(m.k)){
   if(m.append){
    if(s.queue.length>=2)return deny('Warteschlange voll')
    s.queue.push(m.k)
   }else{
    if(s.k!==m.k)s.progress=0
    s.k=m.k;s.queue=[]
   }
  }else return deny('Ungültiger Auftrag')
  s.version++
  return ack
 }
 if(!['move','attack','stop','board'].includes(m.action)||!Array.isArray(m.ids))return deny('Ungültiger Befehl')
 const wreck=m.action==='board'?g.wrecks.find(w=>w.id===m.target):null
 if(m.action==='board'&&!wreck)return deny('Fahrzeug bereits besetzt')
 const enemy=m.action==='attack'?body(g,m.target):null
 if(enemy&&(!hostile(p,enemy)||!enemy.hp||enemy.lift)||m.action==='attack'&&!enemy||m.action==='move'&&!valid)return deny('Ziel ungültig')
 const goal=point&&g.sites.find(s=>dist(s,point)<.15)
 // Formation orientation follows the home shore, independent of team labels.
 const side=g.homes[p.seat].x>0?-1:1
 const requested=[...new Set(m.ids.slice(0,g.field.limit))]
 if(goal?.kind==='hq'&&m.action==='move'){
  const infantry=id=>g.units.some(u=>u.id===id&&u.owner===p.seat&&u.k<2&&!u.lift)
  requested.sort((a,b)=>Number(infantry(b))-Number(infantry(a)))
 }
 for(const id of requested){
  const u=g.units.find(v=>v.id===id&&v.owner===p.seat)
  if(u&&enemy&&u.k===3){ack.reason='Reparaturwagen reparieren automatisch';continue}
  if(!u||u.lift||wreck&&u.k!==0)continue
  {
   const i=ack.accepted.length
   const [dx,dy]=offsets[i%offsets.length]
   if(goal?.kind==='crane'&&u.k>=2&&m.action==='move'){ack.reason='Steg nur für Fußtrupps';continue}
   const dest=wreck?{x:wreck.x,y:wreck.y,board:wreck.id}:enemy?{target:enemy.id,...targetPoint(enemy)}:point?{x:point.x+dx*side,y:point.y+dy*side}:null
   if(m.append&&u.orders.length>=6){ack.reason='Zu viele Wegpunkte';continue}
   move(u,m.action==='stop'?null:dest,!!m.append&&m.action!=='stop')
   u.last=g.tick
  }
  ack.accepted.push(id)
  if(wreck)break
 }
 ack.rejected=m.ids.filter(id=>!ack.accepted.includes(id))
 if(ack.rejected.length)ack.reason??='Nur eigene verfügbare Trupps'
 return ack.accepted.length?ack:deny(ack.reason||'Kein eigener Trupp')
}
function commands(g){
 for(const {p,m,reply} of g.pending)if(p.online)reply(order(g,p,m))
 g.pending=[]
}
function drive(g,u){
 if(u.lift){
  if(u.lift<=g.tick){Object.assign(u,u.land);delete u.lift;delete u.land}
  return
 }
 const a=types[u.k],d=u.orders[0]
 if(!d)return
 if(d.board){
  const i=g.wrecks.findIndex(w=>w.id===d.board)
  if(i<0){u.path=[];u.orders.shift();return}
  if(dist(u,d)<1){
   effect(g,'board',u.x,u.y,{team:u.team})
   g.wrecks.splice(i,1)
   u.k=2;u.hp=types[2].hp;u.orders.shift();u.path=[]
   return
  }
 }
 const target=d.target!=null?body(g,d.target):null
 if(d.target!=null&&(!target||target.lift||!hostile(u,target)||target.hp<=0||dist(targetPoint(target),d)>24)){
  u.orders.shift();u.path=[];return
 }
 if(target&&dist(targetPoint(target),u)<=a.range&&visible(u,target,g))return
 if(!u.path.length||target&&!target.kind&&(g.tick+u.id)%12===0&&dist(u.path.at(-1),target)>1)u.path=route(u,target?targetPoint(target):d,g.field)
 const v=u.path[0]
 if(!v){u.orders.shift();return}
 const r=dist(u,v),speed=a.speed*(g.field.road(u.x,u.y)?1.22:1)/20
 u.dir=Math.atan2(v.y-u.y,v.x-u.x)
 if(r<=speed){u.x=v.x;u.y=v.y;u.path.shift();if(!u.path.length&&!target&&!d.board)u.orders.shift()}
 else{u.x+=(v.x-u.x)*speed/r;u.y+=(v.y-u.y)*speed/r}
}
function visible(u,v,{sites,field:{yards}}){
 if(u.k===4&&!u.kind)return true
 const a=targetPoint(u),b=targetPoint(v),dx=b.x-a.x,dy=b.y-a.y
 // Segment against the same hard cover that blocks pathfinding.
 function blocks(cx,cy,w,h){
  if(Math.abs(cx-a.x)>w+Math.abs(dx)||Math.abs(cy-a.y)>h+Math.abs(dy))return false
  let lo=0,hi=1
  for(const [delta,c,r] of [[dx,cx-a.x,w],[dy,cy-a.y,h]]){
   if(!delta){if(Math.abs(c)>r)return false;continue}
   const l=c/delta,d=Math.abs(r/delta)
   lo=Math.max(lo,l-d);hi=Math.min(hi,l+d)
   if(hi<lo)return false
  }
  return true
 }
 return !yards.some(o=>blocks(o.x,o.y,o.w,o.h))&&
  !sites.some(s=>s!==u&&s!==v&&s.hp&&s.kind!=='crane'&&blocks(s.x+(s.dx||0),s.y+s.offset,s.kind==='mill'?4:3,2))
}

function combat(g){
 const hits=[],all=[...g.units,...g.sites]
 for(const u of [...g.units,...g.homes]){
  if(!u.hp||u.lift||u.ready>g.tick)continue
  const guard=u.kind==='hq',k=guard?5:u.k,a=guard?{range:12,reload:21,damage:8}:types[k],heal=k===3
  const from=targetPoint(u)
  let best=Infinity,goal
  for(const v of all){
   if(v.lift||v===u||(heal?v.team!==u.team:!hostile(u,v))||guard&&v.kind)continue
   if(heal?(!v.kind&&v.k<2||v.hp>=(v.max??types[v.k].hp)||v.kind==='hq'&&!v.hp):!v.hp)continue
   const point=v.kind?targetPoint(v):v
   if(Math.abs(from.x-point.x)>a.range||Math.abs(from.y-point.y)>a.range)continue
   const r=dist(from,point)
   if(r>a.range)continue
   // Focus orders outrank auto fire, nearby combatants outrank unattended facilities.
   const score=v.id===u.orders?.[0]?.target?-1:r+(!heal&&v.kind?15:0)
   if(score>=best||!visible(u,v,g))continue
   goal=v;best=score
  }
  if(!goal)continue
  u.ready=g.tick+a.reload
  const {x,y}=targetPoint(goal)
  if(!guard&&(!u.orders.length||u.orders[0].target!=null))u.dir=Math.atan2(y-u.y,x-u.x)
  const shot={fromX:from.x,fromY:from.y,source:u.id,k,team:u.team,owner:u.owner}
  if(k===4){
   g.shots.push({x,y,...shot,end:g.tick+16,by:u.by})
   effect(g,'launch',x,y,shot)
  }else{
   const mod=goal.kind?[.55,1.25,.55,1,1,1][k]:k===2&&goal.k<2?1.4:k===1&&goal.k>=2?1.3:1
   hits.push([goal,Math.round(a.damage*mod),guard?null:u.by,shot])
  }
 }
 for(const b of g.shots)if(b.end<=g.tick){
  for(const v of all)if(!v.lift&&v.hp&&hostile(b,v)&&dist(targetPoint(v),b)<3.6)
   hits.push([v,types[4].damage,b.by,{k:4,owner:b.owner,team:b.team,source:b.source}])
  effect(g,'blast',b.x,b.y,{team:b.team})
 }
 g.shots=g.shots.filter(b=>b.end>g.tick)
 for(const [v,damage,id,shot] of hits){
  if(!v.hp&&(!v.kind||v.kind==='hq'))continue
  const old=v.hp,max=v.max??types[v.k].hp,{x,y}=targetPoint(v)
  v.hp=Math.max(0,Math.min(max,v.hp-damage))
  if(old===v.hp)continue
  const detail={target:v.id,side:v.team,material:v.kind?'building':v.k<2?'crew':'steel'}
  effect(g,damage<0?'repair':'hit',x,y,{...shot,...detail,damage:old-v.hp})
  if(damage>0)v.hit=g.tick
  if(old&&!v.hp){
   effect(g,'destroy',x,y,detail)
   const p=g.players.find(p=>p.id===id)
   if(p)p.kills++
  }
 }
 g.units=g.units.filter(u=>u.hp)
}
function separate(g){
 const {clear}=g.field
 // Keep stopped formations apart on crowded flags. Never push a unit into water.
 for(const [i,a] of g.units.entries()){
  if(a.lift||a.orders.length)continue
  for(let j=0;j<i;j++){
   const b=g.units[j]
   if(b.lift||b.orders.length)continue
   const r=dist(a,b),space=(a.k<2?1.35:1.9)+(b.k<2?1.35:1.9)
   if(r>=space)continue
   // At exactly coincident positions, separate across the direction of
   // travel. Swapping the team numbers must leave the collision unchanged.
   const dx=r?(a.x-b.x)/r:-Math.sin(a.dir),dy=r?(a.y-b.y)/r:Math.cos(a.dir)
   for(const u of [a,b]){
    const f=Math.min(.18,(space-r)*.5)*(u===a?1:-1)
    const x=u.x+dx*f,y=u.y+dy*f
    if(clear(x,y,u.k<2)&&clear(Math.round(x),Math.round(y),u.k<2)&&
     (u.k<2||[[1,0],[-1,0],[0,1],[0,-1]].every(([sx,sy])=>clear(Math.round(x)+sx,Math.round(y)+sy,false)))){
     u.x=x;u.y=y
    }
   }
  }
 }
}
function industry(g){
 for(const s of g.sites){
  if(s.cool)s.cool--
  if(s.owner===neutral||s.k==null||s.hp<=0)continue
  const duration=types[s.k].time*20
  s.progress=Math.min(duration,s.progress+(1+.3*g.players[s.owner].sectors/g.field.sectors)*(.5+.5*s.hp/s.max))
  if(s.progress>=duration&&live(g,s.owner).length<g.field.limit){
   const made=spawn(g,s,s.k)
   effect(g,'built',made.x,made.y,{team:s.team,k:s.k,site:s.id})
   s.progress=0
   if(s.queue.length){s.k=s.queue.shift();s.version++}
  }
 }
}
function transfer(s,p){
 s.owner=p?.seat??neutral;s.team=p?.team??neutral
 s.version++;s.queue=[];delete s.rally;delete s.attempt
 s.cap=0;s.contested=false
}
function capture(g){
 for(const s of g.sites){
  const gate=s.kind==='hq'
  if(gate&&!s.hp)continue
  const crowd=g.units.filter(u=>near(u,s))
  const first=crowd.find(u=>u.team!==s.team&&(!gate&&s.kind!=='crane'||u.k<2))
  const contested=!!first&&crowd.some(u=>u.team!==first.team)
  if(contested&&!s.contested)effect(g,'contest',s.x,s.y,{site:s.id,side:s.team})
  s.contested=contested
  if(!first||contested){s.cap=0;delete s.attempt;continue}
  if(gate){
   if(s.by!==first.team){s.cap=0;s.by=first.team}
   if(!s.cap)effect(g,'gate',s.x,s.y,{side:s.team,site:s.id})
   if(++s.cap>=100){s.hp=0;s.breached=true}
   continue
  }
  const attempt={}
  for(const u of crowd)if(s.kind!=='crane'||u.k<2)attempt[u.owner]=(s.attempt?.[u.owner]??0)+1
  s.attempt=attempt
  s.cap=Math.max(...Object.values(attempt))
  const leaders=g.players.filter(p=>attempt[p.seat]===s.cap)
  const p=leaders.find(p=>p.seat>=g.priority)??leaders[0]
  s.by=p.seat
  if(s.cap<30)continue
  if(leaders.length>1)g.priority=(p.seat+1)%g.players.length
  effect(g,'claim',s.x,s.y,{site:s.id,side:s.team,team:p.team,owner:p.seat})
  transfer(s,p);p.caps++
 }
}
function bots(g){
 for(const p of g.players){
  if(p.out!=null||p.dnf||p.bot==null&&(p.online!==false||g.tick-p.offline<100))continue
  const auto=p.bot==null,home=g.homes[p.seat]
  const request=g.pings.find(a=>a.operator===p.seat)
  if(request)order(g,p,{action:'confirm',request:request.id,site:request.site})
  if(p.bot===0&&g.tick%80!==1||p.bot!==2&&g.tick%20!==1)continue
  const allies=g.homes.filter(h=>h.team===p.team&&h.hp)
  const threats=allies.filter(h=>h.cap||g.units.some(v=>hostile(p,v)&&dist(v,h)<12))
  const help=g.pings.find(a=>a.team===p.team&&['Hilfe','Halten','Angriff'].includes(a.label))
  const options=g.sites.filter(s=>s.team!==p.team&&s.kind!=='crane'&&s.kind!=='hq')
  const enemies=g.homes.filter(h=>hostile(p,h)&&h.hp)
  const army=live(g,p.seat)
  for(const [index,u] of army.entries()){
   if(u.lift||u.orders.length)continue
   // A move ends at the flag before its ownership timer finishes.
   if(!auto&&!threats.includes(home)&&g.sites.some(s=>s.team!==p.team&&near(u,s)&&
     (s.kind!=='hq'&&s.kind!=='crane'||u.k<2)))continue
   const closest=list=>list.reduce((a,b)=>!a||dist(b,u)<dist(a,u)?b:a,null)
   const assault=index%3===0
   const siege=u.k===4||!options.length||g.tick>1100&&(assault||p.sectors>=3)
   let goal=auto||threats.includes(home)?home:closest(threats)??help
   if(!goal){
    if(g.tick<400){
     const n=g.players.length
     const local=[g.sites[n+p.seat],g.sites[2*n+p.seat]].filter(s=>s.team!==p.team)
     const free=local.filter(s=>!army.some(v=>v!==u&&(near(v,s)||v.orders.some(d=>d.x===s.x&&d.y===s.y))))
     goal=u.k===2?g.mill:closest(free)??closest(local)
    }
    if(!goal&&p.bot===2&&!siege){
     const cost=s=>dist(u,s)+(g.units.filter(v=>hostile(p,v)&&dist(v,s)<12).length*12)
      -(s.progress>types[s.k].time*15?28:0)-(s===g.mill?12:0)
     goal=options.reduce((a,b)=>cost(b)<cost(a)?b:a)
    }
    if(!goal&&siege){
     // Direct a siege at a strong rival instead of always joining the
     // nearest dogpile. Sector ownership and HQ health are public.
     const value=h=>g.players[h.owner].sectors+h.hp/h.max-dist(u,h)/g.field.rx
     goal=enemies.reduce((a,b)=>!a||value(b)>value(a)?b:a,null)
    }
    goal??=closest(options)
    if(u.k===3)goal=closest(g.units.filter(v=>v.team===p.team&&v.k===4))??goal
   }
   if(goal&&dist(u,goal)>3){
    order(g,p,{action:'move',ids:[u.id],x:goal.x,y:goal.y})
    // Easy issues one order per turn. Troops guarding a flag don't use it.
    if(p.bot===0)break
   }
  }
 }
}
function eliminate(g,withdrawals=false){
 g.fallen=[]
 for(const s of g.homes){
  const p=g.players[s.owner]
  if(p.out!=null||withdrawals&&!p.dnf)continue
  if(!s.hp)p.dnf=false
  if(s.hp&&!p.dnf)continue
  p.out=g.tick;s.hp=0;s.cap=0;s.queue=[];delete s.rally
  if(!p.dnf){
   g.fallen.push(s.id)
   if(s.breached){
    const c=targetPoint(s)
    effect(g,'destroy',c.x,c.y,{target:s.id,side:s.team,material:'building'})
   }
  }
  effect(g,'fall',s.x,s.y,{site:s.id,side:s.team,owner:s.owner,dnf:!!p.dnf,end:g.tick+65})
  g.units=g.units.filter(u=>u.owner!==p.seat)
  g.pings=g.pings.filter(a=>a.by!==p.id&&a.operator!==p.seat)
  for(const v of g.sites)if(v!==s&&v.owner===p.seat)transfer(v)
 }
}
function standings(g){
 const table=g.parties.map(team=>{
  const members=g.players.filter(p=>p.team===team)
  const active=members.filter(p=>p.out==null)
  const health=active.reduce((sum,p)=>sum+g.homes[p.seat].hp,0)/members.length
  return {team,label:g.teams?teamName(team):members[0].name,health,score:g.score[team],seconds:g.seconds[team],
   eligible:members.some(p=>!p.dnf),active:active.length,out:Math.max(...members.map(p=>p.out??-1))}
 }).filter(r=>r.eligible)
 const compare=(a,b)=>a.active&&b.active?b.score-a.score||b.health-a.health||b.seconds-a.seconds:
  a.active?-1:b.active?1:b.out-a.out
 table.sort(compare)
 table.forEach((r,i)=>r.rank=i&&compare(table[i-1],r)===0?table[i-1].rank:i+1)
 return table
}
export function finish(g){
 if(g.done)return
 eliminate(g)
 g.score.fill(0)
 for(const p of g.players)p.sectors=0
 for(const s of g.sites)if(s.owner!==neutral&&s.kind!=='hq'&&s.kind!=='crane'){
  g.players[s.owner].sectors++;g.score[s.team]++
 }
 for(const p of g.players)p.seconds+=p.sectors
 for(const t of g.parties)g.seconds[t]+=g.score[t]
 g.standings=standings(g)
 const [a,b]=g.standings
 if(b?.active&&g.tick<g.max)return
 g.winner=b?.rank===1?null:a?.team??null;g.done=true
 g.reason=g.winner==null?'Gleichstand':!b?.active?g.fallen.some(i=>g.homes[i].breached)?'Tor eingenommen':g.fallen.length?'Hauptquartier zerstört':'Aufgabe':
 a.score!==b.score?'Sektoren':a.health!==b.health?'HQ-Zustand':'Sektorsekunden'
 for(const p of g.players)if(!p.dnf)p.rank=g.standings.find(r=>r.team===p.team)?.rank
}
export function result(g){
 const people=g.players.filter(p=>p.bot==null)
 const places=Array.from({length:Math.max(0,...g.standings.map(a=>a.rank))},(_,i)=>people.filter(p=>p.rank===i+1).map(p=>p.id))
 return {participants:people.map(p=>p.id),places,dnfIds:people.filter(p=>p.dnf).map(p=>p.id)}
}
export function tick(g){
 if(g.done)return
 g.tick++
 g.fx=g.fx.filter(f=>f.end>g.tick);g.pings=g.pings.filter(f=>f.end>g.tick)
 for(const p of g.players)if(p.online===false&&p.out==null&&g.tick-p.offline>=1200)p.dnf=true
 if(g.players.some(p=>p.dnf&&p.out==null))eliminate(g,true)
 commands(g)
 if(g.tick%10===1)bots(g)
 for(const u of g.units)drive(g,u)
 separate(g);combat(g);industry(g);capture(g);finish(g)
}
