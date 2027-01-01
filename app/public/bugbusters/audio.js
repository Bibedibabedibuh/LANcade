import {BUG,COLOR} from './rules.js'
import {remixes} from './remixes.js'
import {chipScore} from './soundtrack.js'

// The room, match and podium share the local choice. Only the match
// responds to play events. Room mute never touches the effects bus.
let ctx,master,actions,voices,duck,mutant,bed,score,player,preview
let enabled=localStorage.bugAudio!=='off',playing=false
let state={},helpers=new Map(),voiceAt=-1,index=0,chain=0,chainUntil=0
let selected,track,nowPlaying,lastRound,lastSong
function choose(exclude){
 const pool=remixes.length>1?remixes.filter(song=>song!==exclude):remixes
 selected=remixes.find(s=>s.id===track.value)??pool[Math.floor(Math.random()*pool.length)]
 nowPlaying.textContent=selected.name
}
export function soundtrack(select,label,t){
 track=select;nowPlaying=label
 track.replaceChildren(new Option(t('Zufällig','Random'),'random'),...remixes.map(s=>new Option(s.name,s.id)))
 track.onchange=()=>{
  choose()
  preview?.stop();preview=null
  syncRoom()
 }
 choose()
 window.addEventListener('lancaderoommusic',syncRoom)
 syncRoom()
}
export function reportScore(context,bus){
 return chipScore(context,selected,bus)
}
function syncRoom(){
 const audible=enabled&&window.lancadeRoomMusic===true&&!playing&&window.LANcadeAudio?.music!==false
 if(!audible){preview?.stop();return}
 unlock()
 if(!ctx)return
 preview??=chipScore(ctx,selected,score)
 preview.play()
}
const hz=midi=>440*2**((midi-69)/12)
const gain=(parent,level=1)=>{
 const bus=ctx.createGain()
 bus.gain.value=level;bus.connect(parent)
 return bus
}
export const sound=()=>enabled
export function unlock(){
 if(!enabled||!window.AudioContext)return
 if(!ctx){
  ctx=new AudioContext()
  const limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-16;limiter.ratio.value=7;limiter.attack.value=.004
  limiter.connect(ctx.destination)
  master=gain(limiter,.68)
  actions=gain(master,globalThis.LANcadeAudio?.effects===false?0:.8);voices=gain(actions)
  score=gain(master,globalThis.LANcadeAudio?.music===false?0:.8)
  duck=gain(score);bed=gain(duck,Number(playing))
 }
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function toggle(){
 enabled=!enabled;localStorage.bugAudio=enabled?'on':'off';unlock()
 if(master)master.gain.setTargetAtTime(enabled?.68:0,ctx.currentTime,.006)
 syncAudio()
 return enabled
}
function note(freq,len,vol,at,type='triangle',end=freq,bus=actions,rise=.005){
 const osc=ctx.createOscillator(),amp=ctx.createGain()
 osc.type=type;osc.frequency.setValueAtTime(freq,at)
 osc.frequency.exponentialRampToValueAtTime(end,at+len)
 amp.gain.setValueAtTime(.00001,at);amp.gain.linearRampToValueAtTime(vol,at+rise)
 amp.gain.exponentialRampToValueAtTime(.00001,at+len)
 osc.connect(amp);amp.connect(bus);osc.start(at);osc.stop(at+len+.01)
}
function dip(bus,t,low,hold){
 const level=bus.gain
 level.cancelScheduledValues(t);level.setTargetAtTime(low,t,.009)
 level.setTargetAtTime(1,t+hold,.038)
}
function voice(t,c){
 if(t<voiceAt)return
 voiceAt=t+1.75
 const f=({1:344,2:491,3:202,64:276}[c]||125)*[1.07,.91,1][index++%3]
 const count=c===3?4:c?2:3
 for(let i=0;i<count;i++){
  const a=t+i*(c===3?.052:.118),v=f*(1-.09*i)
  note(v,.135,.056,a,c===2?'sine':'triangle',v*(c===64?1.75:.6),voices)
  note(v*2.03,.095,.013,a,'sawtooth',v*(c===1?3:1.2),voices)
 }
}
export function fx(kind,n=0,data={}){
 if(!enabled||ctx?.state!=='running')return
 const t=ctx.currentTime+.006
 const play=(f,len,v,dt=0,type,end)=>note(f,len,v*(data.remote?.55:1),t+dt,type,end)
 const chime=(keys,dt=0)=>keys.forEach((k,i)=>play(hz(k),.31,.109,dt+i*.074,'sine'))
 switch(kind){
  case 'left':case 'right':case 'move':play(703,.056,.059,0,'triangle',252);break
  case 'cw':case 'ccw':
   play(412,.084,.085);play(kind==='cw'?701:301,.115,.09,.04);break
  case 'land':case 'drop':
   play(174,.23,kind==='drop'?.32:.19,0,'sine',53);play(1030,.064,.061,0,'triangle',310);break
  case 'clear':{
   if(!data.remote){chain=n;chainUntil=t+2}
   const root=hz([0,72,76,79,83,86,88][Math.min(n,6)])
   play(root,.36,.19,0,'sine')
   play(root*2.01,.22,.044,.014,'sine')
   if(n>=2)play(root*1.5,.38,.085,.064)
   if(n>=3)play(147,.42,.27,0,'sine',44)
   if(data.bugs&&!data.remote)voice(t+.045,data.cells.find(([,v])=>v&BUG)[1]&COLOR)
   break
  }
  case 'block':
   play(1392,.1,.132);play(2141,.083,.086)
   if(data.full){
    if(mutant)dip(mutant,t,0,.92)
    dip(voices,t,0,.5)
    play(94,.18,.27,.055,'triangle',31);play(311,.11,.08,.105,'triangle',70)
   }
   break
  case 'fuse':
   dip(duck,t,.38,.35)
   play(236,.42,.13,0,'triangle',60);play(530,.2,.08,.13,'square',230);break
  case 'tick':play(480+90*(3-n),.14,.085);break
  case 'reset':play(96,.33,.2,0,'sine',390);play(990,.21,.08,.15);break
  case 'victory':
   play(212,.65,.14,0,'triangle',1150);play(196,.42,.26,.62,'sine',38)
   chime([72,76,79,86],.94);chime([79,84,88],1.53);break
  case 'defeat':
   play(230,1.14,.1,0,'sawtooth',41);play(145,1.3,.24,.14,'sine',31)
   for(let i=0;i<4;i++){
    play(193-i*16,.22,.11,.93+i*.18,'triangle',71)
    play(365-i*27,.15,.046,.95+i*.18,'sawtooth',166)
   }
   break
  case 'attack':case 'out':case 'infect':case 'royale':case 'mutation':
   dip(duck,t,.42,.25)
   play(214,.27,.068,0,'sawtooth',96)
   play(kind==='royale'?217+n*40:161,.31,.11,.084,'triangle',kind==='mutation'?490:80)
   if(kind==='attack')voice(t+.08,0)
   break
  case 'warn':dip(duck,t,.5,.25);play(hz(79-2*n),.19,.155);break
  case 'swap':chime([72,79,84]);play(344,.26,.09,0,'triangle',1100);break
  case 'repair':chime([72+n*2,79+n*2]);break
  case 'sent':play(355,.29,.12,0,'triangle',1210);break
  case 'finish':
   play(870,.14,.08,0,'triangle',72);chime([72,76,83,91],.295);break
  case 'final':chime([72,76,79,84]);break
  default:play(({last:658,award:800,place:470,start:920}[kind]||330),.17,.142)
 }
}
export function contribute(id){
 if(ctx)helpers.set(id,ctx.currentTime+6)
}
function intensity(at){
 for(const [id,until] of helpers)if(until<at)helpers.delete(id)
 return {...state,team:helpers.size>1,chain:at<chainUntil?chain:0}
}
function syncAudio(){
 if(!ctx)return
 const on=enabled&&playing&&window.LANcadeAudio?.music!==false
 actions.gain.setTargetAtTime(window.LANcadeAudio?.effects===false?0:.8,ctx.currentTime,.01)
 score.gain.setTargetAtTime(window.LANcadeAudio?.music===false?0:.8,ctx.currentTime,.01)
 if(!on)player?.stop()
 else{
  player??=chipScore(ctx,selected,bed)
  mutant=player.mutant
  player.play(intensity)
 }
 syncRoom()
}
parent.addEventListener('lancadeaudiochange',syncAudio)
window.addEventListener('pagehide',()=>{
 parent.removeEventListener('lancadeaudiochange',syncAudio)
 preview?.stop();player?.stop()
})
export function music(active,options={}){
 state=options
 if(playing===active)return
 playing=active;helpers.clear();chainUntil=0
 if(active){
  preview?.stop();preview=null
  // Keep the lobby preview for round one. A reconnect can restart audio
  // within the same round and must not consume the next track.
  if(options.round!==lastRound){
   if(track.value==='random'&&selected===lastSong)choose(lastSong)
   lastRound=options.round
   lastSong=selected
  }
  unlock()
 }
 if(ctx)bed.gain.setTargetAtTime(active?1:0,ctx.currentTime,.012)
 syncAudio()
 if(!active){player=mutant=null;voiceAt=-1}
}
