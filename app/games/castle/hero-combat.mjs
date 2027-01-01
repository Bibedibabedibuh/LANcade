import {combatXpTicks,attacks,aimed,radius,spellStrength,mana,recovery,activeSkills,skillLevels,castRange,inside,distance,heroAttack,attackInterval,attackRange,equipped} from '../../public/castle/rules.js'

const point=({x,y})=>({x,y})
const near=(a,b,r)=>distance(a,b)<=r
const live=a=>a.hp>0&&!a.dead
export function engage(h){
 if(live(h))h.combatTicks=combatXpTicks
}
const second=v=>Math.max(0,Math.round((v-.1)*100)/100)
const tickDown=(o,keys)=>{for(const key of keys)if(o[key])o[key]=second(o[key])}
const dir=(a,b)=>{
 const d=distance(a,b)
 if(!d)return a.facing||{x:0,y:-1}
 return {x:(b.x-a.x)/d,y:(b.y-a.y)/d}
}
const along=(a,d,r)=>({x:a.x+d.x*r,y:a.y+d.y*r})
const forward=(a,d,p)=>d.x*(p.x-a.x)+d.y*(p.y-a.y)
const width=(a,d,p)=>Math.abs(d.y*(p.x-a.x)-d.x*(p.y-a.y))
const specialist=m=>['summoner','mage','healer','raiser'].includes(m.role)
const channel=m=>m.aim||m.rite||m.incantation
const guard=(h,n)=>h.guard=Math.max(h.guard,n)
const stop=(t,m)=>{
 t.swings.delete(m)
 m.aim=m.rite=m.incantation=null
}
function push(t,m,d,n){
 if(m.k===4||m.boss)return
 for(let j=0;j<n;j+=7)if(!t.nav.advance(m,along(m,d,7),7))break
}
function weakest(t,p,r){
 return t.heroes.filter(a=>live(a)&&near(a,p,r)).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
}
export function spellError(h,i){
 if(!activeSkills.includes(i))return 'Unbekannte Fähigkeit'
 if(!h.skills[i])return 'Erst ab Heldenstufe '+skillLevels[i]
 if(h.cd[i])return 'Noch nicht bereit'
 if(h.mp<mana[i])return 'Zu wenig Mana'
}
export function heroCombat({nearest,visible,hurt,fx,launch,windup,heal,restore}){
 const targets=(t,p,r)=>t.mobs.filter(m=>near(p,m,r)&&visible(t,m))
 function effect(t,h,shape,from,to,r=0,artSkill){
  fx(t,'class',from,r,attacks[h.k][3],to,h,{shape,artSkill})
 }
 function blossom(t,h,p){
  if(!h.skills[3]||!live(h))return
  const a=weakest(t,p,155)
  if(a){heal(a,(6+h.level*2)*h.skills[3],h);effect(t,h,'growth',p,a)}
 }
 function basic(t,h,m){
  const k=h.k,color=attacks[k][3],start=point(h),d=dir(h,m)
  const amount=heroAttack(h,t),aimedShot=h.braced,reach=attackRange(h,t,m)
  // Carry fractional ticks forward so 0.65 s averages 6.5 simulation ticks.
  const interval=attackInterval(h)+(h.fraction||0)
  h.shot=Math.floor(interval*10+1e-6)/10
  h.fraction=interval-h.shot
  h.shots++;h.facing=d
  if(k===0&&h.parryTarget!==m.id){h.parryTarget=m.id;h.parryReady=true}
  const steal=(equipped(h,6)?.15:0)+(h.artifact===4?.15:0)
  const hit=(a,mult=1,element)=>{
   if(!visible(t,a))return
   if(k===4&&h.skills[4]&&a.hp<a.max*.4&&!(a.hunted??=[]).includes(h.id)){
    a.hunted.push(h.id);mult*=1.6+h.skills[4]*.22
   }
   const dealt=hurt(a,amount*mult,h,'hero',element)
   if(live(h)&&dealt&&steal)heal(h,dealt*steal)
  }
  if(k===0||k===3){
   windup(t,h,0,m,reach,color,()=>{
    const facing=dir(h,m)
    const group=targets(t,h,reach+14).filter(a=>a!==m&&a.k!==4&&forward(h,facing,a)>0&&t.nav.strikeClear(h,a))
    hit(m);restore(h,3)
    if(k===0){
     for(const a of group.slice(0,2))hit(a,.6)
     effect(t,h,'arc',h,m,reach)
    }else{
     if(m.lure&&m.taunt===h.id)for(const a of targets(t,m,65)){
      if(a!==m&&a.k!==4&&forward(m,facing,a)>0&&t.nav.clear(m,a))hit(a,.75)
     }
     effect(t,h,'crack',h,m,58)
    }
   })
   return
  }
  if(k===8){
   // A predicted ground point is fixed when firing. It never follows a dodging target.
   const last=m.lastStep??m,steps=1+Math.ceil(distance(h,m)/56)
   const p={x:m.x+(m.x-last.x)*steps,y:m.y+(m.y-last.y)*steps}
   launch(t,h,inside(p,t.nav.map)?p:m,'shell',{ground:true,color,r:58},at=>{
    const victims=targets(t,at,58)
    if(h.skills[4]&&victims.some(a=>a.slow||a.root))h.cd[0]=Math.max(0,h.cd[0]-.8-.2*h.skills[4])
    for(const a of victims)hit(a,(a===m?1:.6)*(a.k===4?.45:1))
   })
   return
  }
  if(k===6){
   const struck=new Set()
   const jump=(from,a,n)=>{
    struck.add(a)
    launch(t,from,a,'lightning',{color,chain:n>0},()=>{
     if(!visible(t,a))return
     hit(a,.7**n);effect(t,h,'chain',from,a)
     if(n===2)return
     const pool=targets(t,a,116).filter(b=>!struck.has(b))
     const priority=b=>channel(b)?2:specialist(b)?1:0
     pool.sort((b,c)=>(h.skills[3]?priority(c)-priority(b):0)||distance(b,a)-distance(c,a))
     if(pool.length)jump(point(a),pool[0],n+1)
    })
   }
   jump(h,m,0);return
  }
  if(k===1||k===4&&aimedShot){
   const line=lineTargets(t,start,d,reach+35,15)
   if(line.length)m=line[0]
  }
  launch(t,h,m,[null,'fire','death',null,'arrow','magic',null,'magic'][k],{color,disc:k===7||undefined,r:k===1?41:0},at=>{
   if(!visible(t,m))return
   hit(m,1,k===1?'Feuer':undefined)
   if(k===1)for(const a of targets(t,at,41))if(a!==m)hit(a,.47,'Feuer')
   if(k===2){
    if(live(h))h.mark=m.id
    effect(t,h,'thread',start,at)
   }
   if(k===4&&aimedShot){
    const target=lineTargets(t,at,d,Math.max(0,reach-distance(start,at)),18).find(a=>a!==m)
    if(target)launch(t,at,target,'arrow',{chain:true,color},()=>hit(target,.74))
   }
   if(k===5&&live(h)){
    h.flower={...at,time:4};blossom(t,h,at);effect(t,h,'vine',start,at)
   }
   if(k===7&&live(h)){
    const recipient=lineFriends(t,at,dir(at,h),distance(h,at),25).find(a=>a!==h)??h
    launch(t,at,recipient,'heal',{chain:true,color,disc:true},()=>{
     restore(recipient,3+h.level*.22)
     if(h.skills[3]&&recipient!==h&&live(h))restore(h,1+h.skills[3])
     if(h.afterSong&&live(h)){
      const amount=(12+3*h.level)*h.skills[4]
      heal(recipient,amount,h)
      if(recipient!==h)heal(h,amount*.35,h)
      h.afterSong=false
     }
     effect(t,h,'note',recipient)
    })
   }
  })
 }
 function inLine(a,d,length,w){
  return p=>forward(a,d,p)>=0&&forward(a,d,p)<=length&&width(a,d,p)<=w
 }
 function lineTargets(t,a,d,length,w){
  return t.mobs.filter(p=>visible(t,p)&&inLine(a,d,length,w)(p)).sort((p,q)=>distance(p,a)-distance(q,a))
 }
 function lineFriends(t,a,d,length,w){
  return t.heroes.filter(live).filter(inLine(a,d,length,w)).sort((p,q)=>distance(p,a)-distance(q,a))
 }
 function skeleton(t,h,p,army,q,scale){
  const post=army&&h.paths[1]===0?point(p):null
  const hp=Math.round((120+38*h.level)*(q===0?2:1)*scale*(post&&h.level>=25?1.5:1))
  const s={id:++t.serial,k:7,owner:h.id,army,post,archer:q===1,defender:q===0,hp,max:hp,shot:0,life:army?36:20+2*h.skills[0],scale}
  Object.assign(s,t.nav.place(s,post||h))
  t.pets.push(s)
 }
 function field(t,h,p,kind,r,time,power,extra){
  t.fields.push({...point(p),owner:h.id,kind,r,time,power,age:0,...extra})
 }
 function interrupt(t,h,m){
  if(!m)return
  const running=channel(m)||t.swings.has(m)
  stop(t,m)
  if(running){
   effect(t,h,'break',m)
   if(h.skills[4])h.cd[0]=Math.max(0,h.cd[0]-1-.15*h.skills[4])
  }
  return !!running
 }
 function pulse(t,h,p,r,damage,element){
  for(const a of targets(t,p,r))magic(a,damage,h,element)
 }
 function magic(a,damage,h,element){
  if(a.boss){
   if(a.ward)damage*=.55
   a.ward=2
  }
  hurt(a,damage,h,'hero',element)
 }
 function detonate(t,h,p,r,power,refund={}){
  let shattered=false
  for(const a of targets(t,p,r)){
   const frozen=a.frost&&a.stun&&h.skills[3]
   if(frozen){
    a.stun=a.frost=0;shattered=true;effect(t,h,'shatter',a)
   }
   magic(a,power*(frozen?1.35+.09*h.skills[3]:1),h,'Feuer')
  }
  if(shattered&&h.skills[4]&&live(h)&&!refund.used){restore(h,5+2*h.skills[4]);refund.used=true}
 }
 function cast(t,h,i,target,map,pending=false,echo=1){
  if(!live(h))return 'Held ist gefallen'
  const k=h.k,q=h.paths[0],ult=h.paths[1],master=h.level>=20,legend=h.level>=25
  const p=aimed(k,i)?point(target):point(h),r=radius(k,i),d=dir(h,p)
  if(echo===1){
   const error=spellError(h,i)
   if(error)return error
  }
  if(!inside(p,map)||!near(h,p,castRange(h)))return 'Ziel außerhalb der Reichweite'
  const friend=k===0&&!i&&q===1&&nearest(p,t.heroes,32,a=>a!==h&&live(a))
  const victim=(!i&&[0,4,6].includes(k))?nearest(p,t.mobs,60,m=>visible(t,m)&&(k!==0||m.k!==4)):null
  const charge=friend&&(!victim||distance(p,friend)<distance(p,victim))?friend:victim
  if(!i&&[0,4,6].includes(k)&&!charge)return 'Sichtbares Ziel wählen'
  if(k===0&&!i){
   if(h.constructing||h.site)return 'Bau läuft noch'
   if(!t.nav.clear(h,charge))return 'Kein freier Weg'
  }
  if(k===8&&i===2&&(!t.nav.free(p)||t.fog&&!t.fog.sees(p)))return 'Freien, sichtbaren Boden wählen'
  if(k===2&&!i&&t.pets.filter(a=>a.owner===h.id&&a.k===7&&!a.army&&live(a)).length>=4)return 'Vier Skelette im Einsatz'
  if(echo===1){
   h.mp-=mana[i];h.cd[i]=recovery(h,i);h.record.casts++
   h.channel=null
   if(h.skills[4]&&k===7)h.afterSong=true
   if(i!==0||k!==1&&k!==4)fx(t,'cast',h,0,attacks[k][3],p,h,{skill:i})
  }
  const level=h.skills[i],power=spellStrength(h,level)*echo
  const color=attacks[k][3],before=h.record.kills
  const record=()=>{h.record.burst=Math.max(h.record.burst,h.record.kills-before)}
  const zone=(kind,time,value,extra)=>field(t,h,p,kind,r,time,value,extra)
  const friends=t.heroes.filter(a=>live(a)&&near(h,a,r))
  const event=(shape,from=h,to=p)=>effect(t,h,shape,from,to,r,i)
  const group=targets(t,p,r)
  const boost=master&&q!=null?1.25:1
  const far=along(h,d,castRange(h)*1.5)
  const area=(center=p,size=r)=>fx(t,'ring',center,size,color,null,null,{artSkill:i,school:h.k})
  if(k===0){
   if(!i){
    const start=point(h),heading=dir(h,charge)
    while(distance(h,charge)>37&&t.nav.advance(h,along(h,heading,6),6)){}
    t.nav.routes.delete(h);event('dash',start,h)
    if(near(h,charge,51)){
     if(charge===friend)guard(friend,2*boost)
     else if(t.nav.strikeClear(h,charge)){
      stop(t,charge);charge.stun=charge.boss?.35:1
      magic(charge,108*power,h)
      if(q===0)push(t,charge,heading,65*boost)
     }
    }
   }else if(i===1){
    const a=weakest({heroes:friends.filter(a=>a!==h)},h,r)
    guard(h,(a?1.5:2.6)+.18*level)
    if(a)guard(a,1.5+.18*level)
    area()
   }else zoneLine('sun',390*power,ult)
  }
  function zoneLine(kind,damage,variant){
   field(t,h,h,kind,r,.6,damage,{d,variant,legend,hit:[],length:distance(h,far)})
  }
  if(k===1){
   if(!i){
    const first=q!==1&&lineTargets(t,h,d,distance(h,p),20)[0]
    launch(t,h,first||p,'fire',{color,skill:i,pending,ground:!first,r},at=>{
     detonate(t,h,at,r,105*power*(q===1?boost:1))
     if(q===0)t.zones.push({...point(at),owner:h.id,time:4,r,damage:16*power*boost})
    })
   }else if(i===1){
    for(const a of group)if(a.resist!=='Eis'){
     a.frost=(2+.14*level)*(a.boss?.35:1)
     a.stun=Math.max(a.stun,a.frost);stop(t,a);engage(h)
    }
    event('ice',p)
   }else{
    const refund={}
    for(let n=0;n<(ult===1?3:1);n++){
     const at=ult===1?along(p,d,(n-1)*90):p
     field(t,h,at,'meteor',ult===0?92:ult===1?101:r,(ult===0?.6:1.2)+n*.45,power*(ult===1?225:ult===0?575:410)*(legend?1.22:1),{refund})
    }
   }
  }
  if(k===2){
   const pile=echo===1&&nearest(p,h.bones,r)
   if(i!==2&&pile)h.bones.splice(h.bones.indexOf(pile),1)
   if(!i){
    const room=4-t.pets.filter(a=>a.owner===h.id&&a.k===7&&!a.army&&live(a)).length
    skeleton(t,h,p,false,null,echo)
    if(room>1&&pile)skeleton(t,h,p,false,q,boost*echo)
    area(h,66)
   }else if(i===1){
    pulse(t,h,pile||p,r,pile?135*power+Math.min(pile.max/3,120*power):65*power,'arcane')
    area(pile||p)
   }else{
    for(let n=0;n<4;n++)skeleton(t,h,p,true,null,ult===1&&legend?1.4:1)
    area(ult===0?p:h)
   }
  }
  if(k===3){
   if(!i){
    for(const a of targets(t,h,q===0?110:q===1?221:r)){
     if(a.k===4)continue
     a.lure=Math.max(a.lure||0,((q===0?5:q===1?2:3)+.2*level)*boost*echo*(a.boss?.35:1))
     a.taunt=h.id;a.weaken=true;stop(t,a);engage(h)
    }
    area(h,q===0?110:q===1?221:r)
   }else if(i===1){
    for(const a of group)if(a.k!==4){
     stop(t,a);a.stun=(1.8+.15*level)*(a.boss?.35:1)
     magic(a,86*power,h)
    }
    event('quake')
   }else{h.bulwark=4;h.absorbed=0;area()}
  }
  if(k===4){
   if(!i)launch(t,h,victim,'arrow',{color,skill:i,pending},at=>{
    victim.root=Math.max(victim.root||0,(2+.2*level)*echo*(victim.boss?.35:1))
    if(q===0)victim.exposed=Math.max(victim.exposed||0,4*boost*echo)
    if(q===1){
     const other=nearest(at,t.mobs,84*boost,a=>a!==victim&&visible(t,a))
     if(other)other.root=victim.root*.6
    }
    magic(victim,110*power,h)
   })
   else if(i===1){
    t.fields=t.fields.filter(f=>f.owner!==h.id||f.kind!=='trap')
    zone('trap',25,52*power)
   }else zoneLine('pierce',490*power,ult)
  }
  if(k===5){
   if(!i){
    for(const a of group)if(a.k!==4){
     a.root=Math.max(a.root||0,(3+.2*level)*echo*(a.boss?.35:1));a.rootBy=h.id;engage(h)
     a.thorns=q===0?36*power*boost:0
    }
    h.cycle=true
    if(q===1){h.flower={...p,time:master?8:5};blossom(t,h,p)}
    event('roots',p)
   }else if(i===1){
    const center=h.flower||h
    for(const a of [...t.heroes,...t.pets])if(live(a)&&near(a,center,r))heal(a,98*power,h)
    area(center);h.flower=null
   }else zone('tree',17,39*power,{ult,legend,saved:[]})
  }
  if(k===6){
   if(!i){
    const cut=interrupt(t,h,victim)
    if(cut&&q===0){
     const other=nearest(victim,t.mobs,165*boost,a=>a!==victim&&channel(a)&&visible(t,a))
     if(other){stop(t,other);magic(other,65*power,h);event('chain',victim,other)}
    }
    if(!cut&&q===1)victim.stun=1.5*boost*echo*(victim.boss?.35:1)
    magic(victim,120*power,h,'arcane');event('chain',h,victim)
   }else if(i===1)zone('silence',3+.35*level,0)
   else field(t,h,ult===0?p:h,'gust',r,ult===0?(legend?9:6):2,260*power,{d,ult,legend,hit:[]})
  }
  if(k===7){
   if(!i){
    for(const a of targets(t,h,r))if(forward(h,d,a)>=distance(h,a)*.5){
     a.slow=Math.max(a.slow||0,3*echo)
     if(q===0)a.quiet=Math.max(a.quiet||0,4*boost*echo)
     magic(a,104*power,h)
    }
    if(q===1)for(const a of friends)if(forward(h,d,a)>=distance(h,a)*.5)a.haste=Math.max(a.haste||0,3*boost*echo)
    event('cone')
   }else if(i===1){
    for(const a of friends){
     restore(a,15+level*4)
     for(const j of [0,1])if(!(j&&a.k===7))a.cd[j]=Math.max(0,a.cd[j]-2)
    }
    area()
   }else{
    const time=(ult===1?8:13)+level
    for(const a of t.heroes.filter(live)){
     a.beat=Math.max(a.beat,time)
     if(ult===0)a.encore=legend?.7:.5
    }
    if(ult===1)for(const b of t.buildings)if(b.k<7&&near(h,b,legend?420:300))b.boost=time
    area(h,215)
   }
  }
  if(k===8){
   if(!i)zone('fuse',.8,152*power,{q,boost})
   else if(i===1){
    const b=nearest(p,t.buildings,r,b=>b.k<7&&!b.time)
    if(b){b.boost=5+level*.5;area(b,48)}
    else{h.overdrive=5+level*.5;area(h,55)}
   }else zone('gun',16,115*power,{d,ult,legend})
  }
  record()
  if(!i&&echo===1&&h.encore&&!h.beat){
   h.repeat={time:.4,target:point(target),strength:h.encore}
   h.encore=0
  }
 }
 function updateHero(t,h){
  if(h.repeat&&!(h.repeat.time=second(h.repeat.time))){
   const {target,strength}=h.repeat
   h.repeat=null
   cast(t,h,0,target,t.nav.map,false,strength)
  }
  tickDown(h,['parry','overdrive','pact'])
  if(h.flower&&!(h.flower.time=second(h.flower.time)))h.flower=null
  if(h.bones.length)h.bones=h.bones.filter(p=>(p.time=second(p.time))>0)
  if(h.k===3||h.k===4){
   h.still=h.lastSpot&&near(h,h.lastSpot,.01)?h.still+1:0;h.lastSpot=point(h)
   h.braced=!!h.skills[3]&&h.still>=(h.k===3?5:8)
  }
  if(h.k===8&&h.skills[3])h.tuned=nearest(h,t.buildings,245,b=>!b.time&&b.owner===h.id&&b.k<7)?.id
  if(h.bulwark&&!(h.bulwark=second(h.bulwark))){
   const power=spellStrength(h,h.skills[2])
   const u=h.paths[1],legend=h.level>=25
   const damage=power*(224+Math.min(12,h.absorbed)*24)
   if(u===0)heal(h,h.max*Math.min(12,h.absorbed)*(legend?.045:.03))
   const facing=h.facing||{x:0,y:-1}
   for(const a of targets(t,h,u===1?330:173))if(a.k!==4){
    const extra=u===1&&width(h,facing,a)<=64&&forward(h,facing,a)>0
    if(extra||near(h,a,173)){
     magic(a,damage*(extra?(legend?1.7:1.35):1),h)
     push(t,a,dir(h,a),35)
    }
   }
   effect(t,h,'quake',h,h,173)
   if(u===1)effect(t,h,'crack',h,along(h,facing,320),320)
  }
 }
 function onHit(t,h,m,dmg){
  if(h.k===0&&h.skills[3]&&!h.parry&&h.parryReady&&m.hp!=null&&h.facing&&forward(h,h.facing,m)>0){
   h.parryReady=false;h.parry=4
   effect(t,h,'arc',h,m,36)
   if(h.skills[4])heal(weakest(t,h,195),h.max*.025*h.skills[4],h)
   return dmg*.25
  }
  if(h.bulwark)h.absorbed++
  if(h.k===3&&(h.braced||h.bulwark)&&h.skills[4]&&m.hp>0&&m.k!==4&&near(h,m,61)&&!['archer','mage'].includes(m.role))hurt(m,dmg*.41*h.skills[4],h)
  return dmg
 }
 function corpse(t,m){
  if(m.k===4||m.raised||m.summoned||m.copy)return
  for(const a of t.heroes)if(live(a)){
   if(a.k===2&&a.skills[3]&&near(a,m,270)){
    a.bones.push({...point(m),time:8,max:m.max})
    if(a.bones.length>3)a.bones.shift()
   }
   if(a.k===5&&a.skills[4]&&a.cycle&&a.flower&&m.root&&m.rootBy===a.id){
    a.cycle=false;blossom(t,a,a.flower)
   }
  }
 }
 function fields(t){
  if(!t.fields.length)return
  for(const f of t.fields.slice()){
   const h=t.heroes.find(a=>a.id===f.owner),{kind,r,d,power,age,legend,ult,variant}=f
   f.age++;f.time=second(f.time)
   if(kind==='sun'||kind==='pierce'){
    const from=point(f),step=f.length/6
    f.x+=step*d.x;f.y+=step*d.y
    effect(t,h,kind,from,f,r)
    for(const a of lineTargets(t,from,d,step+8,r)){
     if(f.hit.includes(a.id))continue
     f.hit.push(a.id)
     const multiplier=variant===0?(legend?2.45:2):Math.max(.15,1-(f.hit.length-1)*(variant===1?(legend?.025:.05):.15))
     magic(a,kind==='sun'?power:power*multiplier,h)
     if(kind==='pierce'&&variant===0){f.time=0;break}
    }
    if(kind==='sun'){
     for(const a of lineFriends(t,from,d,step+8,r)){
      if((f.blessed??=[]).includes(a.id))continue
      f.blessed.push(a.id);guard(a,2)
      if(variant===0)heal(a,power*(legend?.6:.4),h)
     }
     if(!f.time&&variant===1&&!f.back)field(t,h,f,kind,r,.6,power*(legend?.8:.55),{d:{x:-d.x,y:-d.y},hit:[],length:f.length,back:true})
    }
    continue
   }
   if(kind==='meteor'&&!f.time){
    detonate(t,h,f,r,power,f.refund);fx(t,'impact',f,r,'#ff912a',null,h,{projectile:'meteor',action:'blast'})
   }
   if(kind==='shards')for(const a of targets(t,f,r))if(a.k!==4){
    a.slow=Math.max(a.slow||0,.6);engage(h)
   }
   if(kind==='fuse'&&!f.time){
    if(f.q===0)field(t,h,f,'shards',r,4*f.boost,0)
    for(const m of targets(t,f,f.q===1?72:r)){
     if(f.q===0)m.slow=4*f.boost
     magic(m,power*((m.trait==='Panzer'||m.crown===2)?(f.q===1?2.3*f.boost:1.6):1),h,'arcane')
    }
    fx(t,'impact',f,r,'#ffac34',null,h,{projectile:'shell',action:'blast'})
   }
   if(kind==='trap'&&targets(t,f,40).some(m=>m.k!==4)){
    f.time=0;field(t,h,f,'poison',r,5,power)
   }
   if(kind==='poison')for(const a of targets(t,f,r))if(a.k!==4){
    a.slow=1;hurt(a,power*.1,h)
   }
   if(kind==='silence')for(const a of targets(t,f,r)){
    a.muted=.2;engage(h)
   }
   if(kind==='tree'){
    for(const a of [...t.heroes,...t.pets])if(live(a)&&near(f,a,r)){
     if(age%10===0)heal(a,power,h)
     if(ult===0&&a.hp<a.max*.35&&!f.saved.includes(a.id)){
      f.saved.push(a.id);a.guard=legend?4:2
     }
    }
    if(age%10===0){
     const m=nearest(t.nav.map.end,targets(t,f,r),Infinity,a=>a.k!==4)
     if(m){
      if(ult===1&&age%(legend?20:30)===0)m.root=m.boss?.5:1.5
      hurt(m,power*2.7,h);effect(t,h,'vine',f,m)
     }
    }
   }
   if(kind==='gust'){
    if(ult!==0){f.x+=d.x*17;f.y+=d.y*17}
    for(const a of targets(t,f,r)){
     if(ult===0||a.k===4){a.slow=1;engage(h)}
     if(f.hit.includes(a.id))continue
     f.hit.push(a.id);magic(a,power,h)
     push(t,a,d,70)
    }
    if(ult===1)for(const a of t.heroes.filter(live))if(near(a,f,r))a.beat=legend?6:4
   }
   if(kind==='gun'&&age%(ult===1?20:12)===0){
    const pool=targets(t,f,285).filter(a=>forward(f,d,a)>0&&a.k!==4)
    if(ult===1)pool.sort((a,b)=>b.max-a.max)
    for(const a of pool.slice(0,ult===0?3:1)){
     launch(t,f,a,'shell',{tower:true,r:45,color:'#ffbf78'},at=>pulse(t,h,at,45,power*(ult===0?.68:ult===1?2.65:1)*(legend?1.22:1)))
    }
   }
  }
  t.fields=t.fields.filter(f=>f.time>0)
 }
 return {basic,cast,updateHero,onHit,corpse,fields}
}
