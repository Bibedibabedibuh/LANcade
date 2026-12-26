import {BUG,COLOR} from './rules.js'
// Original sixteen-bar score, synthesized locally. UI, game and score use
// separate buses so the shared report never has to wait for a music tail.
let ctx,master,score,actions,voices,duck,mutant,bed
let enabled=localStorage.bugAudio!=='off',playing=false,beat=0,next=0
let state={},bar={},helpers=new Map(),voiceAt=-1,index=0
const level=k=>Math.min(100,Math.max(0,Number(localStorage['bugbusters.'+k]??80)||0))
const mix={music:level('music'),effects:level('effects'),lan:localStorage['bugbusters.lan']==='1'}
const hz=midi=>440*2**((midi-69)/12)
const gain=(parent,level=1)=>{
 const bus=ctx.createGain()
 bus.gain.value=level;bus.connect(parent)
 return bus
}
export function mixer(){
 for(const key of Object.keys(mix)){
  const el=document.getElementById('mix-'+key)
  if(key==='lan')el.checked=mix.lan
  else el.value=mix[key]
  el.oninput=()=>{
   mix[key]=key==='lan'?el.checked:Number(el.value)
   localStorage['bugbusters.'+key]=Number(mix[key])
   if(ctx&&key!=='lan')(key==='music'?score:actions).gain.setTargetAtTime(mix[key]/100,ctx.currentTime,.01)
  }
  el.onchange=()=>{unlock();if(key==='effects')fx('drop')}
 }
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
  actions=gain(master,mix.effects/100);voices=gain(actions)
  score=gain(master,mix.music/100);duck=gain(score);bed=gain(duck,Number(playing));mutant=gain(bed)
 }
 if(ctx.state==='suspended')ctx.resume()
}
export function toggle(){
 enabled=!enabled;localStorage.bugAudio=enabled?'on':'off';unlock()
 if(master)master.gain.setTargetAtTime(enabled?.68:0,ctx.currentTime,.006)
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
 voiceAt=t+(mix.lan?3.5:1.75)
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
 const t=ctx.currentTime+.006,quiet=mix.lan?.28:1
 const play=(f,len,v,dt=0,type,end)=>note(f,len,v*(data.remote?quiet*.55:1),t+dt,type,end)
 const chime=(keys,dt=0)=>keys.forEach((k,i)=>play(hz(k),.31,.109,dt+i*.074,'sine'))
 switch(kind){
  case 'left':case 'right':case 'move':play(703,.056,.059*quiet,0,'triangle',252);break
  case 'cw':case 'ccw':
   play(412,.084,.085);play(kind==='cw'?701:301,.115,.09,.04);break
  case 'split':
   for(const [i,f] of [1621,2338,3088,1933].entries())play(f,.16,.054,i*.023,'sine',f*.85)
   break
  case 'land':case 'drop':
   play(174,.23,kind==='drop'?.32:.19,0,'sine',53);play(1030,.064,.061,0,'triangle',310);break
  case 'clear':{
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
    dip(mutant,t,0,.92);dip(voices,t,0,.5)
    play(94,.18,.27,.055,'triangle',31);play(311,.11,.08,.105,'triangle',70)
   }
   break
  case 'attack':case 'fuse':case 'out':case 'infect':case 'royale':case 'mutation':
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
export function music(active,options={}){
 state=options
 if(playing!==active){
  playing=active;next=beat=0;helpers.clear()
  if(ctx){
   bed.gain.setTargetAtTime(active?1:0,ctx.currentTime,.012)
   if(!active)voiceAt=-1
  }
 }
}
// A and B alternate every eight bars. Changes to instrumentation are
// quantised to a downbeat. Warnings bypass this clock.
const roots=[38,34,41,36,38,43,34,36,43,41,36,38,34,36,45,38]
const thirds=[3,4,4,4,3,3,4,4,3,4,4,3,4,4,3,3]
function pulse(at){
 const i=beat%16,j=Math.floor(beat/16),b=j>=8,r=roots[j],third=thirds[j]
 if(i===0){
  for(const [id,until] of helpers)if(until<at)helpers.delete(id)
  bar={...state,team:helpers.size>1}
  for(const d of [12,12+third,19,26]){
   const f=hz(r+d)
   note(f,2.52,.045,at,b?'triangle':'sine',f,bed,.32)
   note(f*1.004,2.1,.022,at,'sine',f,bed,.21)
  }
 }
 const tone=(d,len,vol,type='triangle',delay=0)=>note(hz(r+d),len,vol,at+delay,type,hz(r+d),bed)
 if((b?[0,2,5,7,10,12,15]:[0,3,6,8,11,14]).includes(i))tone(i===6||i===10?7:i===14||i===7?12:0,.34,.19)
 if(i%4===0)note(148,.23,.22,at,'sine',38,bed)
 if(i%8===4)note(1610,.105,.044,at,'triangle',170,bed)
 const melody=b?{1:31,4:36+third,6:38,11:26,14:31}:{2:24+third,7:31,10:38,12:36}
 if(i in melody){
  const k=melody[i]-(j%2?12:0)
  tone(k,.48,.078,b?'triangle':'sine')
  tone(k+12,.23,.027,'sine');tone(k,.35,.024,'sine',.188)
 }
 if(bar.ratio>.55&&i%4===2)tone(31,.29,.046,'sine')
 if(bar.team&&i%4===3)tone(i%8===3?19:24+third,.39,.062)
 if(bar.danger||bar.last){
  if(i%2)note(3950,.062,.032,at,'triangle',1100,bed)
  if(i%4===2)tone(12,.15,.058,'square')
 }
 if(bar.boss&&i%[0,8,4,2][bar.boss]===0){
  const f=hz(r+12)
  note(f,.37,.017*bar.boss,at,'sawtooth',f*.97,mutant)
  note(f*1.016,.26,.024,at,'square',f,mutant)
 }
 beat=(beat+1)%256
}
setInterval(()=>{
 if(!playing||!enabled||ctx?.state!=='running'||document.hidden)return
 next=Math.max(next,ctx.currentTime+.012)
 while(next<ctx.currentTime+.125){pulse(next);next+=.125}
},40)
