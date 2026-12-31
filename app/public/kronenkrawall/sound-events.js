import {samples} from './audio-data.js'
import {flightTime,SIZE,releaseDelay} from './rules.js'
import {center} from './defense.js'

export function material(k,place=false){
 const key=(place?'place':'pick')+k
 if(samples[key])return {key}
 if(place)return {key:'build',pitch:(k===16?.92:k===0?.72:.8)/.75}
 return {key:'pick',pitch:k===0||k===7||k===13?.86:k===16?.96:k===12?1.14:1.03}
}
const present=(u,t)=>u&&!u.back&&u.eta<=t
const shellKey=h=>[h.to,h.fromX,h.fromY,h.start].join()
const plot=b=>b.x+b.y*SIZE
export function musicScene(s,opt){
 if(s.phase!=='running'||s.countdown)return null
 if(opt.world)return 'map'
 const i=opt.focus
 const owner=s.players[s.sites[i-s.players.length]?.owner]
 const fighting=s.fx.some(([to,,,,,kind])=>to===i&&kind<10)||
  s.groups.some(u=>u.to===i&&present(u,s.t)&&(!owner||owner.team!==s.players[u.i]?.team))
 return fighting?'combat':'home'
}

// Only snapshots drive gameplay sounds. A rejected or cancelled order must
// never sound like a completed building, and revisiting a base cannot replay it.
export function soundEvents(){
 let lastId=0
 return function events(old,s,opt){
  const fresh=!old||old.phase!=='running'||s.round!==old.round||s.t<old.t
  if(fresh)lastId=0
  const result=[],focus=opt.world?null:opt.focus,heard=new Set()
  const add=(key,point,delay=0,level=1,priority=1,pitch=1)=>{
   const cue=key==='attack7'||key==='hit7'?key+':'+delay:key
   if(!samples[key]||heard.has(cue))return
   heard.add(cue)
   result.push({key,point,delay,level,priority,pitch})
  }
  for(const [to,x,y,a,b,k,id,,source,,,,at] of s.fx){
   if(id<=lastId)continue
   lastId=id
   if(fresh||to!==focus)continue
   const from={x,y},target={x:a,y:b},flight=flightTime(x,y,a,b),delay=releaseDelay(s.t,at)
   if(k>=10){
    add('spell'+(k-10),target,0,.92,3)
    if(k===10)add('blast',target,150,.75)
    continue
   }
   if(k===4){
    // Splash is a second event for the same attack. Its projectile carries
    // the impact sound. Mortars and sappers instead emit one blast event.
    if(source===5){add('attack5',from,delay);add('hit5',target,delay+65,.95,2)}
    else if(source==null)add('impact23',target,0,.94,2)
    continue
   }
   if(source===-19){add('trap',from,0,1,2);continue}
   if(source<0||source==null){
    const tower=source==null?0:-source-1
    add(tower===8?'attack2':'fire'+tower,from,delay,.85,2)
    add(tower===8||!tower?'hit2':tower===21?'air':tower===15?'hit8':'impact9',target,delay+flight,.72)
    continue
   }
   add('attack'+source,from,delay,.94,2)
   const hit='hit'+source
   if(samples[hit])add(hit,target,delay+(k===0?62:flight),.83)
   else if(source===11)add('blast',target,delay+flight,.65)
   else if(k===0)add('impact9',target,delay+74,.86)
  }
  if(fresh)return []
  if(old.countdown&&s.countdown!==old.countdown)add(s.countdown?'click':'chime',null,0,1,3)
  const me=s.players[opt.me],before=old.players[opt.me]
  if(me&&before){
   if(me.queue.some(q=>!before.queue.some(v=>v.job===q.job)))add('train',null,0,.75)
   for(const q of before.queue)if(q.end<=s.t&&q.end>old.t){
    add('trained',null,0,.75,2)
    add('deploy'+q.k,null,220,.74,2)
   }
   if(me.tech.some((n,k)=>n>before.tech[k]))add('trained',null,0,1,2)
   if(me.skill>before.skill)add('boost',null,0,1,2)
   if(me.conquests>before.conquests)add('chime',null,0,1,3)
   if(me.loot>before.loot||me.gold-before.gold>=75&&before.wood-me.wood>=90)add('gold',null,0,.68)
   if(me.losses>before.losses&&focus!==me.i)add('destroy',null,0,.8,3)
  }
  const oldGroups=new Map(old.groups.map(u=>[u.id,u]))
  for(const u of s.groups){
   const prior=oldGroups.get(u.id)
   if(me&&u.i===me.i&&!prior&&u.eta>s.t)add('reload',null,0,.85,2)
   if(u.to===focus&&present(u,s.t)&&!present(prior,old.t))add('deploy'+u.k,u,0,.88,2)
   if(u.to===focus&&u.pose&&!prior?.pose&&(u.k===2||u.k===7))add('reload',u,0,.5,0)
   oldGroups.delete(u.id)
  }
  if(focus==null)return result
  for(const u of oldGroups.values()){
   const owner=s.players[u.i]
   if(u.to===focus&&present(u,old.t)&&!owner?.dnf&&!owner?.out)add('die'+u.k,u,65,.78)
  }
  const shells=new Set(old.shells.map(shellKey))
  for(const h of s.shells)if(h.to===focus&&!shells.has(shellKey(h)))
   add('fire23',{x:h.fromX,y:h.fromY},0,1,2)
  const base=s.players[focus]?.base
  if(!base)return result
  const previous=new Map(old.players[focus].base.map(b=>[plot(b),b]))
  for(const b of base){
   const v=previous.get(plot(b)),point=center(b)
   if(!v||v.k!==b.k){
    const {key,pitch}=material(b.k,true)
    add(key,point,0,.95,2,pitch)
   }else if(!v.repair&&b.repair){
    if(b.k===18)continue // The fuse ends in a separate blast event.
    const shot=s.fx.find(([to,,,x,y,k])=>to===focus&&k===2&&x===point.x&&y===point.y)
    add('destroy',point,shot?releaseDelay(s.t,shot[12])+flightTime(...shot.slice(1,5)):0,.95,3)
   }else if(v.until&&!b.until){
    if(!v.job||b.l>v.l)add(!b.k&&b.l>v.l?'age':'ready',point,0,v.repair?.5:.85,2)
    else add('pick',point)
   }else if(!v.until&&b.until)add('build',point,0,.95,2)
   else if(b.l>v.l)add('ready',point)
   else if(b.until&&!b.repair&&Math.floor((old.t+plot(b))/2)<Math.floor((s.t+plot(b))/2))
    add('work',point,0,.76,0)
  }
  return result
 }
}
