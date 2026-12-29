import {botLines} from './bot-lines.js'
import {arcade,backgrounds,calls,effects,guns,step} from './sound-bank.js'

let ctx,master,channel,botVoice=false,scene=0,transmission=0,nextWarning=0,foot=0
const buffers=new Map(),active=new Set(),recent=new Map()
const silent=()=>!ctx||ctx.state!=='running'||!master.gain.value
export function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    const limiter=ctx.createDynamicsCompressor()
    master=ctx.createGain();master.connect(limiter);if(globalThis.LANcadeAudio?.effects!==false)limiter.connect(ctx.destination)
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function volume(value){
  if(master)master.gain.value=value/200
}
function buffer(name){
  if(!buffers.has(name)){
    const path=name==='foley'?'./foley.wav':'./audio/'+name+'.wav'
    const load=fetch(new URL(path,import.meta.url)).then(r=>{
      if(!r.ok)throw Error('HTTP '+r.status)
      return r.arrayBuffer()
    }).then(data=>ctx.decodeAudioData(data)).catch(error=>{
      console.warn('Trigger Squad audio',name,error)
      buffers.delete(name)
      return null
    })
    buffers.set(name,load)
  }
  return buffers.get(name)
}
// Cancel delayed magazine sounds and in-flight loads at the match boundary.
export function stopSounds(){
  scene++;transmission++;nextWarning=0
  for(const src of active)src.stop()
  active.clear();recent.clear();channel=null;botVoice=false
}
export function startSounds(name,settings){
  stopSounds()
  unlock()
  if(!ctx)return
  volume(settings.sound)
  const ambient=backgrounds[name]
  const level={Bellavista:.52,Reactor:.17,'Lost Temple':.038,Warehouse:.15,Headquarters:.043,Mercato:.22,Homestead:.6}
  if(ambient)play('ambient/'+ambient,{gain:level[name]??.11,loop:true})
  // Fetch only the shared start cues and pistols. Larger clips load on demand.
  if(settings.sound){
    for(const file of [calls['Buy equipment'],calls['Move out'],'weapons/'+guns[0][0],'weapons/'+guns[11][0]])buffer(file)
  }
}
async function play(file,{gain=1,pan=0,band=0,wall=false,loop=false,delay=0,part,voice=0,rate=1,indoors=false}={}){
  const token=scene,requested=ctx.currentTime
  const clip=await buffer(file)
  if(!clip||token!==scene||voice&&voice!==transmission)return
  if(!loop&&(silent()||!voice&&ctx.currentTime-requested>1))return
  const src=ctx.createBufferSource(),level=ctx.createGain(),stereo=ctx.createStereoPanner()
  src.buffer=clip;src.loop=loop;src.playbackRate.value=rate
  stereo.pan.value=pan*.73
  level.gain.value=gain*[1,.64,.34][band]*(wall?.54:1)
  src.connect(level);level.connect(stereo)
  if(wall){
    const low=ctx.createBiquadFilter()
    low.type='lowpass';low.frequency.value=890
    stereo.connect(low);low.connect(master)
  }else stereo.connect(master)
  if(indoors&&!wall){
    const echo=ctx.createDelay(),wet=ctx.createGain()
    echo.delayTime.value=.082;wet.gain.value=.14
    stereo.connect(echo);echo.connect(wet);wet.connect(master)
  }
  if(voice){
    channel?.stop()
    channel=src
  }
  active.add(src)
  src.onended=()=>{
    active.delete(src)
    if(src===channel)channel=null
  }
  const time=Math.max(ctx.currentTime,requested+delay)
  if(part!=null)src.start(time,part*.6,.59)
  else src.start(time)
}
const levels={step:.46,door:.48,close:.44,beep:.6,hit:.48,out:.58,throw:.52,armor:.52,
  helmet:.32,stab:.55,confirm:.63,thunder:.16,train:.21,burst:.82,burn:.31,smoke:.56,flash:.45,
  glass:.6,plant:.38,disarm:.65,zoom:.42,swap:.42,pick:.5,knife:.54,equip:.64,explosion:.44}
export function sound(kind,k,settings,pan=0,band=0,wall=false,indoors=false){
  volume(settings.sound)
  if(silent())return
  const mix={pan,band,wall},now=ctx.currentTime
  if(kind==='interrupted'){
    if(now-(recent.get(kind)??-1)<.125)return
    recent.set(kind,now)
    return play(effects.confirm,{gain:.082,rate:.72})
  }
  if(kind==='bot'){
    const line=botLines[k]
    if(!line||channel&&!botVoice||now<nextWarning)return
    botVoice=true
    const gain=({takingFire:.23,blind2:.23,swarm:.23,help:.28,help2:.28,plantB:.5,watch:.5})[k]??.36
    return play('bot/'+line[0],{gain,voice:++transmission,rate:1+((settings.voiceIndex??2)%5-2)*.027})
  }
  if(kind==='radio'||kind==='warning'){
    const warning=kind==='warning'
    if(warning&&(channel&&!botVoice||now<nextWarning))return
    const file=warning?effects.warning:calls[k]
    if(!file)return
    botVoice=false
    nextWarning=now+(warning?2:2.2)
    const gain=warning?.85:({'Bomb dropped':.4,'Bomb planted':1.73,'Bomb defused':1.62,'Hostage secured':1.95})[k]??1.04
    return play(file,{gain,voice:++transmission})
  }
  if(kind==='shot'||kind==='rifle'){
    const weapon=kind==='shot'?arcade[k]??0:k
    const file=guns[weapon]?.[0]
    if(file)return play('weapons/'+file,{...mix,gain:({3:.36,18:.36,17:.54,14:.43,1:.43})[weapon]??.52,indoors})
    return
  }
  if(kind==='load'||kind==='reload'){
    const gun=guns[kind==='load'?arcade[k]??0:k]
    if(!gun?.[1])return
    return Promise.all([play('weapons/'+gun[1],{...mix,gain:.62}),
      play('weapons/'+gun[2],{...mix,gain:.62,delay:.57})])
  }
  // Arcade-only actions keep their earlier foley cues.
  if(kind==='slide'||kind==='snap')return play('foley',{...mix,part:kind==='slide'?2:5,gain:.75})
  if(kind==='burst')kind=({9:'smoke',10:'flash',21:'burn'})[k]||kind
  const file=kind==='step'?step(k,foot++):effects[kind]
  if(!file)return
  // Bound overlapping team footsteps and automatic fire impacts, independently
  // for left and right so two opponents can still be located by sound.
  const key=kind+':'+pan+':'+band
  if(now-(recent.get(key)??-1)<(kind==='step'?.085:.035))return
  recent.set(key,now)
  return play(file,{...mix,gain:levels[kind]??.72})
}
