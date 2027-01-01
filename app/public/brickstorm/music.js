import {remixes} from './remixes.js'
// Preserve the saved IDs 10–12. Earlier IDs belonged to removed tracks.
const FIRST_REMIX=10,TETRIS_RANDOM=-4
const remixIds=remixes.map((_,i)=>FIRST_REMIX+i)
let cursor=0
const cues={
  Schwerkraft:['triangle',79,72,67,60,48],Zeitlupe:['sine',88,83,81,76],
  Lückenbüßer:['square',64,67,71,76],Stromausfall:['sawtooth',67,55,43,31],
  Bombe:['sawtooth',55,40,29],Müll:['square',46,44,40],Tausch:['triangle',58,82,58,82],
  Schild:['triangle',64,71,76,83],Turbo:['sawtooth',55,60,67,74],Frost:['sine',96,95,89,84],
  Spiegel:['square',69,77,69],Nebel:['sine',49,56,52,47],Reinigung:['triangle',67,71,74,79],
  Brocken:['square',43,31],Magnet:['sawtooth',48,55,60],Bumerang:['triangle',64,72,79,72,64],
  Mutation:['square',59,66,61,68],Laser:['sawtooth',92,77,62,47],Dynamit:['square',45,42,38,26],
  Virus:['square',84,73,81,70],Jackpot:['triangle',76,79,83,88,91],Rettungsanker:['sine',60,67,72,79],
  Zeitmaschine:['triangle',89,84,81,77,72,69],Meteoritenschauer:['sawtooth',74,50,67,43,60,36],
  Störreihen:['square',53,48]
}
export function powerSound(item,delay=0){
  const [type,...notes]=cues[item]||cues.Störreihen
  notes.forEach((note,i)=>tone(note,delay+i*.052,.2,type==='sawtooth'?.06:.09,type))
}
export function coreSound(rewarded){
  // Two glassy notes for the release, then a higher bell as the light lands.
  tone(64,0,.36,.065,'triangle')
  tone(83,0,.46,.072,'sine')
  tone(90,.085,.38,.052,'sine')
  if(!rewarded)return
  tone(95,.17,.42,.045,'sine')
  tone(88,.5,.68,.064,'sine')
  tone(100,.5,.33,.018,'sine')
}
const $=id=>document.getElementById(id)
const settings={musicVolume:58,fxVolume:75,track:TETRIS_RANDOM,mute:false}
const storage='brickstorm.audio.v1'
try{
  const saved=JSON.parse(localStorage.getItem(storage))
  for(const key of Object.keys(settings))if(typeof saved?.[key]===typeof settings[key])settings[key]=saved[key]
}catch{}
if(!remixIds.includes(settings.track))settings.track=TETRIS_RANDOM
let selected
function startSelection(){
  selected=settings.track===TETRIS_RANDOM
    ?Math.floor(Math.random()*remixes.length)
    :settings.track-FIRST_REMIX
  $('nowPlaying').textContent=remixes[selected].name
}
let ctx,music,fx,noise,playing=false,beat=0,next=0,current=-1,danger=0
let combo=0,tense=0,quiet=false,fever=false
let inRoom=false
window.addEventListener('lancaderoommusic',({detail})=>{
  inRoom=detail===true
  if(inRoom){
    unlock()
  }
  if(!playing){current=-1;next=beat=0}
  mix()
})
function mix(){
  if(!ctx)return
  for(const [gain,key] of [[music,'musicVolume'],[fx,'fxVolume']]){
    gain.gain.setTargetAtTime(settings.mute||gain===music&&(quiet||window.lancadeRoomMusic===false)?0:settings[key]/100,ctx.currentTime,.015)
  }
}
function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    music=ctx.createGain();if(globalThis.LANcadeAudio?.music!==false)music.connect(ctx.destination)
    fx=ctx.createGain();if(globalThis.LANcadeAudio?.effects!==false)fx.connect(ctx.destination)
    noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.065),ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(1-i/samples.length)**3
    mix()
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
window.addEventListener('keydown',unlock)
window.addEventListener('pointerdown',unlock)
export function tone(n,delay=0,length=.09,volume=.047,type='triangle',bus=fx){
  if(!n||settings.mute||ctx?.state!=='running')return
  const t=ctx.currentTime+delay,osc=ctx.createOscillator(),gain=ctx.createGain()
  osc.type=type
  osc.frequency.value=440*2**((n-69)/12)
  gain.gain.setValueAtTime(.0001,t)
  gain.gain.linearRampToValueAtTime(volume,t+.005)
  gain.gain.exponentialRampToValueAtTime(.0001,t+length)
  osc.connect(gain);gain.connect(bus)
  osc.start(t);osc.stop(t+length)
}
export function countdown(count){
  if(ctx?.state==='suspended'){
    const start=performance.now()
    ctx.resume().then(()=>{
      if(ctx.state==='running'&&playing&&performance.now()-start<300)countdown(count)
    }).catch(()=>{})
    return
  }
  if(count){
    tone(76,0,.18,.1,'square')
    tone(52,0,.24,.14)
  }else{
    for(const [i,n] of [64,71,76,80,83].entries()){
      tone(n,i*.072,.26,.084)
      tone(n+12,i*.072,.22,.038,'square')
    }
  }
}
export function fanfare(won,elapsed=0){
  const notes=won?[67,72,76,79,84,0,79,84,88,91]:[74,73,69,65,0,64,62,57,50]
  notes.forEach((n,i)=>{
    const delay=i*.115-elapsed/1000
    if(delay<-.06)return
    tone(n,Math.max(0,delay),.33,.06,'square',music)
    tone(n&&n-12,Math.max(0,delay),.48,.12,'triangle',music)
  })
}
export function play(on){
  if(on){
    unlock()
    startSelection()
  }
  quiet=fever=false
  combo=tense=danger=0
  playing=on;current=-1;next=beat=0
  mix()
}
export function intensity(height,streak,decisive,hot){
  if(!playing)return
  fever=hot
  combo=streak
  danger=Math.max(0,Math.min(1,(height-9)/10))
  if(quiet!==decisive){quiet=decisive;mix()}
}
// Schedule the supplied MIDI voices in eighth-note windows. The sound palette,
// percussion and dynamics change for each mix. Timing stays relative to the beat.
const colours=[
  ['square','triangle','triangle'],
  ['triangle','square','sawtooth'],
  ['sine','triangle','triangle']
]
function remixStep(song,d,step){
  const mixId=current,tick=beat*48
  const pulse=beat%2===0
  // A changes metre twice per 137-beat section. C stays in triple time.
  const at=beat/2%137
  const phase=mixId===0?(at<116?at%4:at<119?at-116:(at-119)%2):beat/2%(mixId===2?3:4)
  const kick=phase===0||mixId===1&&phase===2
  if(kick){
    const drum=ctx.createOscillator(),gain=ctx.createGain()
    drum.frequency.setValueAtTime(136,next)
    drum.frequency.exponentialRampToValueAtTime(42,next+.095)
    gain.gain.setValueAtTime(mixId===2?.085:.14,next)
    gain.gain.exponentialRampToValueAtTime(.0001,next+.18)
    drum.connect(gain);gain.connect(music);drum.start(next);drum.stop(next+.18)
  }
  if(!kick&&(pulse||mixId===1||fever||tense>.4)){
    const hat=ctx.createBufferSource(),gain=ctx.createGain()
    hat.buffer=noise
    hat.playbackRate.value=pulse&&mixId!==2?.7:2.1
    gain.gain.value=(pulse?.04:.018)*(1+.4*tense)
    hat.connect(gain);gain.connect(music);hat.start(next)
  }
  while(cursor<song.events.length&&song.events[cursor][0]<tick+48){
    const [start,voice,n,length,vel]=song.events[cursor++]
    const when=d+(start-tick)*step/48
    const duration=Math.max(.07,length*step/48)
    const type=colours[mixId][voice]
    const level=[.10,.062,.105][voice]*(vel/64)*(type==='square'||type==='sawtooth'?.54:1)
    tone(n,when,duration*1.65,level,type,music)
    if(voice===2){
      tone(n-12,when,duration*1.35,.105,'sine',music)
    }else if(!voice){
      tone(n,when+.006,duration*.85,.045,'triangle',music)
      if(mixId===2||combo>=2||fever)tone(n,when+step*.75,duration,.025,'sine',music)
      if(combo>=4||fever)tone(n+12,when,duration,.019,'triangle',music)
    }
  }
}
function advance(length,step){
  beat=(beat+1)%length
  next+=step
  if(!beat)cursor=0
}
setInterval(()=>{
  if((!playing&&!inRoom)||settings.mute||ctx?.state!=='running')return
  if(current!==selected){
    current=selected;beat=cursor=0
  }
  const song=remixes[current]
  next=Math.max(next,ctx.currentTime)
  while(next<ctx.currentTime+.12){
    const d=next-ctx.currentTime
    // Ease tempo and harmonies up or down without restarting the bar.
    tense+=(danger-tense)*.18
    const step=30/song.bpm/(1+.14*tense+(fever?.06:0))
    remixStep(song,d,step)
    advance(song.beats*2,step)
  }
},45)
function save(){
  mix()
  try{localStorage.setItem(storage,JSON.stringify(settings))}catch{}
  $('mute').textContent=settings.mute?'Ton einschalten':'Stummschalten'
  for(const b of document.querySelectorAll('.sound'))b.textContent=settings.mute?'♫ Aus':'♫ Audio'
}
for(const key of ['musicVolume','fxVolume']){
  const slider=$(key)
  slider.value=settings[key]
  const refresh=()=>slider.nextElementSibling.textContent=slider.value+' %'
  refresh()
  slider.oninput=()=>{settings[key]=+slider.value;refresh();save()}
  slider.onchange=()=>tone(76,0,.24,.1,'triangle',key==='fxVolume'?fx:music)
}
const soundtrack=$('track')
soundtrack.replaceChildren(new Option('Zufällig',TETRIS_RANDOM),
  ...remixes.map((song,i)=>new Option(song.name,remixIds[i])))
soundtrack.value=settings.track
startSelection()
soundtrack.onchange=()=>{
  settings.track=+soundtrack.value
  startSelection()
  save()
}
$('mute').onclick=()=>{settings.mute=!settings.mute;save();tone(76)}
document.addEventListener('click',e=>{
  if(!e.target.closest('.sound'))return
  $('audio').showModal()
})
save()
