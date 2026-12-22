import {playStep} from './score.js'
const jingles=['047b7c47059c9754','047c47cbcc77cccc']
let combat=false
const musicLevel=.60,effectsLevel=1.20
let musicBus,effectsBus,lastAlert=0
let ctx,master,enabled=true,track=11,step=0,next=0,lastShot=0,fx=0,phase='',lastBoss=0
const tone=(...args)=>synth(effectsBus,...args)
const musicTone=(...args)=>synth(musicBus,...args)
function alarm(){
  const now=ctx.currentTime
  const gain=musicBus.gain
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(gain.value,now)
  gain.linearRampToValueAtTime(musicLevel*.32,now+.03)
  gain.setValueAtTime(musicLevel*.32,now+.54)
  gain.linearRampToValueAtTime(musicLevel,now+.86)
  for(const t of [now,now+.21]){
    tone(1175,.18,.13,'square',t,660)
    tone(587,.21,.18,'triangle',t,330)
  }
  tone(392,.28,.105,'square',now+.42,196)
}
export function synth(output,freq,duration,volume,type='square',at=output.context.currentTime,end=0){
  const audio=output.context
  const osc=audio.createOscillator(),v=audio.createGain()
  osc.type=type
  osc.frequency.setValueAtTime(freq,at)
  if(end)osc.frequency.exponentialRampToValueAtTime(end,at+duration)
  v.gain.setValueAtTime(.0001,at)
  v.gain.linearRampToValueAtTime(volume,at+.004)
  v.gain.exponentialRampToValueAtTime(.0001,at+duration)
  osc.connect(v).connect(output)
  osc.start(at);osc.stop(at+duration+.01)
}
function music(){
  if(!enabled||ctx?.state!=='running'||track===12&&step>=16)return
  next=Math.max(ctx.currentTime,next)
  while(next<ctx.currentTime+.12){
    if(track<10)next+=playStep(musicTone,track,step,next,combat)
    else{
      if(track===12&&step>=16)return
      const pitch=parseInt(jingles[track-11][step%16],16)
      const t=30/(track===11?124:157)
      musicTone(440*2**((pitch+3)/12),t*1.6,.062,'square',next)
      if(step%4===0)musicTone(131,t*3,.11,'triangle',next)
      next+=t
    }
    step++
  }
}
function say(text){
  if(!enabled||!ctx||!window.speechSynthesis)return
  const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('en'))
  if(!voice)return
  const u=new SpeechSynthesisUtterance(text)
  u.voice=voice;u.rate=1.1;u.pitch=.74;u.volume=.54
  speechSynthesis.speak(u)
}
export const sound={
  reveal(done,bonus,index){
    if(!enabled||ctx?.state!=='running')return
    const notes=done?[0,4,7,12]:bonus?[7,12,16]:[index]
    notes.forEach((note,i)=>tone(392*2**(note/12),.22,.065,'triangle',ctx.currentTime+i*.09))
  },
  unlock(){
    if(!enabled||!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      master=ctx.createGain();master.gain.value=.46;master.connect(ctx.destination)
      musicBus=ctx.createGain();musicBus.gain.value=musicLevel;musicBus.connect(master)
      effectsBus=ctx.createGain();effectsBus.gain.value=effectsLevel;effectsBus.connect(master)
      setInterval(music,50)
    }
    if(ctx.state==='suspended')ctx.resume()
  },
  toggle(on){
    enabled=on
    if(ctx)master.gain.value=on?.46:0
    if(!on)window.speechSynthesis?.cancel()
  },
  update({phase:mode,world:w}){
    const id=w?w.stage:mode==='finished'?12:11
    combat=!!w?.boss
    if(id!==track){track=id;next=step=0}
    if(phase!==mode){fx=0;lastShot=0;lastBoss=0;phase=mode;if(mode==='finished')say('Mission complete')}
    const incoming=w?.alert?.id??0
    if(incoming&&incoming!==lastAlert&&enabled&&ctx?.state==='running')alarm()
    lastAlert=incoming
    if(!w||!ctx||!enabled)return
    if(w.boss!==lastBoss)say(w.boss?'Warning!':'Stage clear')
    lastBoss=w.boss
    const newest=w.shots.at(-1)?.[0]
    if(newest>lastShot){lastShot=newest;tone(920,.074,.047,'triangle',ctx.currentTime,186)}
    for(const f of w.fx)if(f.id>fx){
      fx=f.id
      if(f.type==='arcade'){
        for(const [i,hz] of [784,988,1175,1568].entries())tone(hz,.24,.085,'triangle',ctx.currentTime+.18+i*.075)
      }else if(f.hull==='core'){
        for(const [delay,hz] of [[0,165],[.29,100],[.57,195],[.83,75]]){
          tone(hz,.62,.18,'sawtooth',ctx.currentTime+delay,28)
          tone(hz/2,.72,.24,'sine',ctx.currentTime+delay,22)
        }
      }else if(f.type==='formation'){
        for(const [i,hz] of [659,988,1319].entries())tone(hz,.2,.08,'triangle',ctx.currentTime+.06+i*.07)
      }else if(f.type==='seekers'){
        tone(1480,.09,.045,'triangle',ctx.currentTime,2180)
        tone(340,.32,.068,'sawtooth',ctx.currentTime+.035,56)
      }else if(f.type==='special'){
        tone(f.ship===1?450:182,.26,.12,f.ship===1?'square':'sawtooth',ctx.currentTime,f.ship===1?1520:36)
      }else if(f.type==='impact'){
        tone(970,.034,.023,'triangle',ctx.currentTime,240)
      }else if(f.type==='up'){
        tone(450,.26,.12,'square',ctx.currentTime,1520)
        if(f.size===12&&!window.speechSynthesis?.speaking)say('Power up')
      }
      else tone(128,.12+Math.min(.4,f.size*.006),.14,'sawtooth',ctx.currentTime,25)
    }
  }
}
