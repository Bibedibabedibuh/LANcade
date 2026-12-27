import {courseFor} from './course.js'
// The race uses locally rendered SPC recordings. Cache effects and at most
// one upcoming music buffer in addition to the track currently playing.
const files=name=>new URL('./audio/'+name,import.meta.url)
const standard=[[0,'overworld'],[150,'athletic'],[240,'underground'],[300,'castle'],
  [390,'ghost'],[450,'underwater'],[630,'athletic'],[750,'overworld']]
const effects=['beep','whistle','jump','spin','kick','life','spring','coin','block',
  'mushroom','shatter','stomp','bonk','cape','midway','switch','fireball','gulp','feather','flyhit','spit',
  'pound','hatch','reserve','yoshiHurt','flames','mount','tongue']
let ctx,master,loops,enabled=true,round,focus,last={},current,pending,wanted,finished
const clips=new Map()
let riding=false,powActive=false
function mix(){
  if(!current?.drums)return
  const t=ctx.currentTime
  for(const [gain,on] of [[current.base,!riding&&!powActive],[current.drums,riding&&!powActive],[current.pow,powActive]]){
    gain.gain.cancelAndHoldAtTime(t)
    gain.gain.linearRampToValueAtTime(on?1:0,t+.055)
  }
}
async function load(name){
  const res=await fetch(files(name+'.ogg'))
  if(!res.ok)throw Error('Missing audio: '+name)
  return ctx.decodeAudioData(await res.arrayBuffer())
}
function preload(name){
  if(pending?.name!==name&&current?.name!==name)
    pending={name,ready:load(name).catch(err=>{console.warn(err);return null})}
}
export function unlock(){
  if(!enabled||!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext({sampleRate:32000})
    master=ctx.createGain();master.gain.value=.72;master.connect(ctx.destination)
    loops=fetch(files('loops.txt')).then(r=>r.json()).catch(()=>({}))
    for(const name of effects)load(name).then(buf=>clips.set(name,buf)).catch(console.warn)
    preload('overworld')
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
function fadeOut(){
  if(!current)return
  const {src,volume}=current,t=ctx.currentTime
  volume.gain.cancelAndHoldAtTime(t)
  volume.gain.linearRampToValueAtTime(0,t+.28)
  src.stop(t+.3)
  current.layer?.stop(t+.3)
  current.jingle?.stop(t+.3)
  current=null
}
export function stop(){
  wanted=pending=null
  powActive=riding=false
  fadeOut()
}
export function audio(on){
  enabled=on
  if(master)master.gain.value=on?.72:0
  if(on)unlock()
  else stop()
}
function sound(name){
  const buf=clips.get(name)
  if(!enabled||ctx?.state!=='running'||!buf)return
  const src=ctx.createBufferSource()
  src.buffer=buf;if(globalThis.LANcadeAudio?.effects!==false)src.connect(master);src.start()
}
let backing
function classicMusic(s,p){
  if(!backing)backing=Promise.all(['riding','pow'].map(load)).catch(err=>{console.warn(err);return null})
  const active=s.pStart<=s.t&&s.pUntil>s.t
  if(current?.drums&&active&&current.switchAt!==s.pStart){
    const src=ctx.createBufferSource()
    src.buffer=current.switchMusic;src.connect(current.pow)
    src.start(0,(s.t-s.pStart)/60)
    current.jingle=src;current.switchAt=s.pStart
  }
  if(riding!==!!p.riding||powActive!==active){
    riding=!!p.riding;powActive=active;mix()
  }
}
async function music(name,classic=false){
  if(!enabled||!ctx||name===wanted)return
  wanted=name
  if(current?.name===name)return
  preload(name)
  const job=pending
  const [buf,points,pair]=await Promise.all([job.ready,loops,classic?backing:null])
  if(!buf||wanted!==name||job!==pending)return
  pending=null
  fadeOut()
  const src=ctx.createBufferSource(),volume=ctx.createGain(),t=ctx.currentTime
  src.buffer=buf;src.loop=name!=='clear';src.loopStart=points[name]||0
  volume.gain.value=0
  volume.gain.linearRampToValueAtTime(src.loop ? .56 : .78,t+(src.loop ? .3 : .04))
  if(globalThis.LANcadeAudio?.music!==false)volume.connect(master)
  current={src,volume,name}
  if(pair){
    // Both SPC renders start at sample zero on the same audio clock.
    // Switching mounts only changes the mix, including across loop seams.
    const layer=ctx.createBufferSource(),base=ctx.createGain(),drums=ctx.createGain(),pow=ctx.createGain()
    layer.buffer=pair[0];layer.loop=true;layer.loopStart=src.loopStart
    drums.gain.value=pow.gain.value=0
    src.connect(base);layer.connect(drums)
    for(const gain of [base,drums,pow])gain.connect(volume)
    Object.assign(current,{layer,base,drums,pow,switchMusic:pair[1]})
    mix();layer.start(t)
  }else src.connect(volume)
  src.start(t)
}
export function finish(){
  if(!finished){finished=true;music('clear')}
}
export function sounds(s,p,own){
  if(round!==s.round){
    round=s.round;focus=null;finished=false;last={}
    if(current)stop()
  }
  if(own?.finish!=null)finish()
  if(!enabled||!ctx||finished)return
  if(focus!==p.id){focus=p.id;last={split:p.split.length}}
  const classic=courseFor(s).classic!=null
  if(classic)classicMusic(s,p)
  const themes=courseFor(s).music||standard
  if(s.t<0){
    preload(themes[0][1])
    const count=Math.ceil(-s.t/60)
    if(last.count!==count){last.count=count;sound('beep')}
    return
  }
  if(last.count){last.count=0;sound('whistle')}
  const index=themes.findLastIndex(([m])=>m<=p.x)
  const name=themes[Math.max(0,index)][1],next=themes[index+1]||[courseFor(s).length,'clear']
  music(name,classic)
  if(current?.name===name&&next[0]-p.x<14)preload(next[1])
  // A new spectator focus or reconnect must not replay old pickups.
  function event(id,clip,t=p[id]){
    if(t==null||s.t<t||s.t-t>10||last[id]===t)return
    last[id]=t;sound(clip)
  }
  event('jumpAt',p.wallAt===p.jumpAt?'kick':p.doubleAt===p.jumpAt?'spin':p.spring?'spring':'jump')
  event('discovery','life')
  event('bounce',p.stomp===p.bounce?'stomp':'spring')
  event('bonk','block')
  event('turnAt','block')
  event('grab','block')
  if(p.grow!==p.feather&&p.grow!==p.midway&&p.grow!==p.ignite)event('grow','mushroom')
  event('feather','feather')
  event('ignite','mushroom')
  event('shot','fireball')
  event('fireImpact','bonk')
  event('swipe','cape')
  event('flap','cape')
  event('pound','pound')
  event('flyhit','flyhit')
  event('mounted','mount')
  event('lost','yoshiHurt')
  event('tongue','tongue')
  event('gulp','gulp')
  event('spit','spit')
  event('flames','flames')
  event('stored','reserve')
  if(classic)for(const r of s.mounts)if(Math.abs(r.x-p.x)<12)event('hatch'+r.x,'hatch',r.hatch)
  event('life','life')
  event('midway','midway')
  event('keyAt','switch')
  event('released','block')
  event('smashed','kick')
  event('swap','switch',s.pStart)
  if(p.touch)event('touch','stomp')
  event('chip','coin')
  event('pick','block')
  if(p.saved!==p.lost)event('saved','shatter')
  event('hit','bonk')
  event('bump','bonk')
  if(p.boost>s.t&&p.boost!==last.boost){last.boost=p.boost;sound('cape')}
  if(p.usedItem===3)event('used','mushroom')
  if(last.split!==p.split.length){last.split=p.split.length;if(!classic)sound('midway')}
  for(const [i,k] of Object.entries(s.switches))
    if(k.open!==s.pStart&&Math.abs(i*30+6-p.x)<14)event('rail'+i,'switch',k.open)
  for(const r of s.rolls)if(Math.abs(r.x-p.x)<9)event('roll'+r.owner,'kick',r.at)
}
