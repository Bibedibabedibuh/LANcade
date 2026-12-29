import {secondsRemaining} from './rules.js'
import {playStep} from './score.js'
import {localPlayer,trackFor} from './local-audio.js'
let local,localTrack
function syncLocal(){
  if(!ctx)return
  if(localTrack==null){
    local?.cue(null)
    return
  }
  if(!enabled)return
  local??=localPlayer(ctx,musicBus,effectsBus)
  local.cue(localTrack)
}
const jingles=['047b7c47059c9754','047c47cbcc77cccc']
let combat=false,lastFlight=0,previousSecond=Infinity,lastLeader
const musicLevel=.60,effectsLevel=1.20
let musicBus,effectsBus,lastAlert=0
let ctx,master,enabled=true,track=null,step=0,next=0,lastShot=0,fx=0,phase='',lastBoss=0
const hangarNotes=new Set()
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
  return osc
}
function jingleTone(...args){
  const osc=musicTone(...args)
  if(track===11){
    hangarNotes.add(osc)
    osc.onended=()=>hangarNotes.delete(osc)
  }
}
function music(){
  if(track==null||!enabled||ctx?.state!=='running'||localTrack!=null&&local&&!local.fallback||track===12&&step>=16)return
  next=Math.max(ctx.currentTime,next)
  while(next<ctx.currentTime+.12){
    if(track<10)next+=playStep(musicTone,track,step,next,combat)
    else{
      if(track===12&&step>=16)return
      const pitch=parseInt(jingles[track-11][step%16],16)
      const t=30/(track===11?124:157)
      jingleTone(440*2**((pitch+3)/12),t*1.6,.062,'square',next)
      if(step%4===0)jingleTone(131,t*3,.11,'triangle',next)
      next+=t
    }
    step++
  }
}
function say(text,priority=false){
  if(globalThis.LANcadeAudio?.effects===false||!enabled||!ctx||!window.speechSynthesis)return
  const local=speechSynthesis.getVoices().filter(v=>v.localService)
  const voice=local.find(v=>v.lang.startsWith('en'))||local.find(v=>v.lang.startsWith('de'))
  if(!voice)return
  if(priority)speechSynthesis.cancel()
  const german={'Final thirty seconds!':'Noch dreißig Sekunden!',Five:'Fünf',Four:'Vier',Three:'Drei',Two:'Zwei',One:'Eins',
    'Mission complete':'Mission abgeschlossen','Warning!':'Warnung!','Stage clear':'Sektor abgeschlossen'}
  const u=new SpeechSynthesisUtterance(voice.lang.startsWith('de')?german[text]??text:text)
  u.voice=voice;u.rate=1.1;u.pitch=.74;u.volume=.54
  speechSynthesis.speak(u)
}
export const sound={
  blocked(){
    if(enabled&&ctx?.state==='running'&&globalThis.LANcadeAudio?.effects!==false)
      tone(330,.07,.019,'triangle',ctx.currentTime,125)
  },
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
      musicBus=ctx.createGain();musicBus.gain.value=window.lancadeRoomMusic===false?0:musicLevel;if(globalThis.LANcadeAudio?.music!==false)musicBus.connect(master)
      effectsBus=ctx.createGain();effectsBus.gain.value=effectsLevel;if(globalThis.LANcadeAudio?.effects!==false)effectsBus.connect(master)
      syncLocal()
      setInterval(music,50)
    }
    if(ctx.state==='suspended')ctx.resume()
  },
  toggle(on){
    enabled=on
    if(ctx)master.gain.value=on?.46:0
    if(on)syncLocal()
    if(!on)window.speechSynthesis?.cancel()
  },
  update({phase:mode,world:w,time,settings,rows=[],localAudio}){
    // Missing world data during a transition is not a lobby invitation.
    const id=mode==='lobby'?11:mode==='finished'?12:
      mode==='running'&&w?.stage>=0&&w.stage<10?w.stage:null
    if(phase==='lobby'&&mode!=='lobby'){
      local?.cue(null)
      for(const osc of hangarNotes)osc.stop(ctx.currentTime)
      hangarNotes.clear()
    }
    const remaining=w&&settings?Math.ceil(secondsRemaining(settings,time)):Infinity
    combat=!!w?.boss||remaining<=30
    localTrack=localAudio?trackFor(mode,w?.stage,w?.boss,remaining<=30):null
    syncLocal()
    if(remaining!==previousSecond){
      if(remaining===30){
        say('Final thirty seconds!',true)
        if(enabled&&ctx?.state==='running')tone(392,.45,.12,'triangle',ctx.currentTime,784)
      }
      if(remaining>0&&remaining<=5){
        say(['','One','Two','Three','Four','Five'][remaining],true)
        if(enabled&&ctx?.state==='running')tone(remaining===1?988:659,.18,.1,'triangle')
      }
      previousSecond=remaining
    }
    const first=rows[0]
    const leader=first&&settings?.mode==='team'?first.team:first?.slot
    const tied=rows.some(a=>a.rank===1&&(settings?.mode==='team'?a.team:a.slot)!==leader)
    if(!w)lastLeader=undefined
    else if(!tied){
      if(remaining<=15&&lastLeader!==undefined&&lastLeader!==leader&&enabled&&ctx?.state==='running')
        for(const [i,hz] of [587,880,1175].entries())tone(hz,.2,.1,'triangle',ctx.currentTime+i*.065)
      lastLeader=leader
    }
    const flight=w?.pending?.id??0
    if(flight&&flight!==lastFlight&&enabled&&ctx?.state==='running'){
      tone(260,.83,.11,'sawtooth',ctx.currentTime,960)
      tone(480,.48,.12,'triangle',ctx.currentTime+.47,1200)
    }
    lastFlight=flight
    if(id!==track){track=id;next=step=0}
    if(phase!==mode){fx=0;lastShot=0;lastBoss=0;phase=mode;if(mode==='finished')say('Mission complete')}
    const incoming=w?.alert?.id??0
    if(incoming&&incoming!==lastAlert&&enabled&&ctx?.state==='running')alarm()
    lastAlert=incoming
    if(!w)return
    if(!ctx||!enabled){
      fx=w.fx.at(-1)?.id??fx
      lastShot=w.shots.at(-1)?.[0]??lastShot
      return
    }
    if(remaining>5&&w.boss!==lastBoss)say(w.boss?'Warning!':'Stage clear')
    lastBoss=w.boss
    const newest=w.shots.at(-1)?.[0]
    if(newest>lastShot){
      const powered=w.shots.some(s=>s[0]>lastShot&&s.length===6&&s[5]===4)
      lastShot=newest
      const now=ctx.currentTime
      if(!local?.shot(w.weapon,powered))tone(920,.074,.047,'triangle',now,186)
      if(powered){
        const [start,end,type]=[[350,72,'triangle'],[1340,330,'sine'],[175,42,'sawtooth']][w.weapon]
        tone(start,.15,.077,type,now,end)
        tone(148,.12,.08,'sine',now,48)
      }
    }
    for(const f of w.fx)if(f.id>fx){
      fx=f.id
      if(local?.event(f)){
        if(f.type==='up'&&f.size===12&&!window.speechSynthesis?.speaking)say('Power up')
        continue
      }
      if(f.type==='installed'){
        if(!w.fx.some(a=>a.type==='maximum'&&a.t===f.t))tone(660,.25,.085,'triangle',ctx.currentTime,1568)
      }else if(f.type==='maximum'){
        for(const [i,hz] of [523,784,1047,1568,2093].entries())tone(hz,.29,.085,'triangle',ctx.currentTime+i*.07)
      }else if(f.type==='arcade'){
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

window.addEventListener('lancaderoommusic',({detail})=>{
  if(detail)sound.unlock()
  if(!musicBus)return
  musicBus.gain.cancelScheduledValues(ctx.currentTime)
  musicBus.gain.setTargetAtTime(detail===false?0:musicLevel,ctx.currentTime,.01)
})
