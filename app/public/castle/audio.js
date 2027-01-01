import {heroAudio} from './voices.js'
import {constructionCue} from './construction.js'
import {selection,construction} from './samples.js'
import {attackCue,AttackWarnings} from './combat.js'
import {deathPicker,deathProfile} from './deaths.js'

export function castleAudio(ctx){
 const cache=new Map(),active=new Set(),again=new Map()
 const output=ctx.createDynamicsCompressor()
 if(globalThis.LANcadeAudio?.effects!==false)output.connect(ctx.destination)
 let generation=0,muted=false,warnings=new AttackWarnings()
 function load(id){
  if(!cache.has(id)){
   const url=new URL('./audio/'+id+'.wav',import.meta.url)
   cache.set(id,fetch(url).then(r=>{
    if(!r.ok)throw Error(id+' '+r.status)
    return r.arrayBuffer()
   }).then(bytes=>ctx.decodeAudioData(bytes)).catch(err=>{
    cache.delete(id)
    console.warn('Castle Carnage Audio',err)
    throw err
   }))
  }
  return cache.get(id)
 }
 const voices=heroAudio(ctx,output,load)
 const pickDeath=deathPicker()
 function allowed(id,gap){
  if((again.get(id)??0)>ctx.currentTime)return false
  again.set(id,ctx.currentTime+gap)
  return true
 }
 function play(id,volume=.42,pos,field,delay=0,gap=.14,profile,weather){
  if(muted||!id||ctx.state==='closed')return
  let pan=0
  if(pos&&field?.w){
   pan=(pos.x-field.x)/(field.w*.5)
   const d=Math.max(Math.abs(pan),Math.abs(pos.y-field.y)/(field.h*.5))
   if(d>=1.35)return
   volume*=Math.min(1,(1.35-d)*2)
  }
  if(!allowed(weather?'weather':id,gap))return
  // Share the cooldown across alternate clips. Only roll for audible deaths.
  const death=profile&&pickDeath(profile,pos.boss)
  if(death)id=death.id
  const token=generation,at=ctx.currentTime+delay/1000
  if(id==='sword')id+='123'[Math.floor(Math.random()*3)]
  load(id).then(buffer=>{
   if(generation!==token||ctx.currentTime-at>.55||!weather&&active.size>=(pos?9:13))return
   const source=ctx.createBufferSource(),gain=ctx.createGain()
   source.buffer=buffer
   if(death||weather)source.playbackRate.value=(death||weather).rate
   gain.gain.value=volume*.55
   source.connect(gain)
   if(pan&&ctx.createStereoPanner){
    const stereo=ctx.createStereoPanner()
    stereo.pan.value=pan*.55
    gain.connect(stereo);stereo.connect(output)
   }else gain.connect(output)
   active.add(source)
   source.onended=()=>active.delete(source)
   source.start(Math.max(ctx.currentTime,at))
  }).catch(()=>{})
 }
 function stop(){
  generation++
  warnings=new AttackWarnings()
  voices.stop()
  for(const s of active)s.stop()
  active.clear();again.clear()
 }
 function frame(old,state,hero,field,watch,rescued=false){
  if(muted)return
  // Waves are shared across views. Compare local events only within one perspective.
  const prev=old?.view===state.view?old?.team:null
  const t=state.team,tracks=field.motion.tracks
  const last=prev?.heroes.find(a=>a.id===hero.id)
  if(hero.dead&&!last?.dead||!t.hp&&prev?.hp||state.winners&&!old?.winners)voices.stop()
  if(state.winners){
   if(!t.hp&&prev?.hp)play('bldexpl1')
   for(const f of t.fx)if(f.type==='impact')play(attackCue(f).sound,.22,f,field)
   return
  }
  if(prev&&t.signals?.some(p=>p.slot!==hero.slot&&!prev.signals?.some(q=>q.slot===p.slot&&q.tick===p.tick)))play('rank',.3,undefined,undefined,0,.6)
  // Both participants hear one fanfare. Ordinary respawns keep the healing cue.
  if(rescued)play('orescue',.34)
  else if(last?.dead&&!hero.dead)play('heal',.38)
  if(!old||old.wave!==state.wave)play(state.wave?'ocapture':'hcapture',.44)
  if(prev?.hp&&!t.hp)play('bldexpl1')
  else if(!watch){
   const help=warnings.update(prev,t,hero,field.map.end,state.tick)
   if(help)voices.announce(help)
  }
  const cue=constructionCue(prev?.buildings,t.buildings,hero.id)
  if(cue){
   const {site,kind,own}=cue
   if(kind==='done'){
    if(own&&!watch)voices.announce(site.level>1?'hwrkdone':'pswrkdon')
    else play('rank',.23,site,field)
   }else play(construction[kind],own?.43:.22,site,field)
  }
  for(const f of t.fx){
   const actor=tracks.get(f.actor)??field.previousTracks.get(f.actor)
   if(actor?.hidden)continue
   const cue=attackCue(f,actor)
   if(cue){
    play(cue.sound,f.type==='impact'?.22:f.skill!=null?.45:.24,f,field,cue.delay)
   }else if(f.type==='bones'||f.type==='blood'||f.deathSkin!=null){
    const victim=field.previousTracks.get(f.victim)
    if(victim?.hidden)continue
    const profile=deathProfile(f,victim)
    if(profile)play(f.boss?'bossDeath':victim?.hero?'heroDeath':'death',f.boss?.39:.34,f,field,0,.32,profile)
   }else if(f.type==='level'){
    if(f.action==='level')play('hrescue',.34,f,field,0,2)
    else if(allowed('work',2))voices.announce('hwrkdone')
   }else if(f.type==='ring'){
    if(rescued&&f.action==='revive')continue
    const sounds={revive:'heal',item:'spell',counter:'runes',summon:'raise-dead',blast:'explode',breach:'explode'}
    play(sounds[f.action],.36,f,field)
   }
  }
 }
 return {
  play,frame,stop,
  thunder(cue){play('thunder',.53,null,null,cue.delay,.85,null,cue)},
  announce(clip){if(!muted)voices.announce(clip)},
  select(kind,k){play(kind==='castle'?'hchant':selection[k],.38,undefined,undefined,0,.65)},
  say(k,action){if(!muted)voices.say(k,action)},
  mute(value){muted=value;if(value)stop()}
 }
}
