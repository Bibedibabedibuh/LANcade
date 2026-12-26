import {arenas} from './pieces.js'
// Original eight-bar themes. A pulse lead trades phrases with a triangle bass,
// a quieter offbeat voice and short noise bursts from a single reusable buffer.
const tracks=[
  {name:'Volt Express',speed:.159,bass:[40,36,38,35,40,36,33,35],lead:[
    76,0,71,74,76,79,78,74,72,76,79,0,83,81,79,76,
    74,69,74,78,81,0,78,74,71,75,78,83,0,81,78,75,
    76,79,83,86,83,79,78,76,72,0,76,79,84,83,79,76,
    69,72,76,81,79,76,74,72,71,78,75,71,83,0,78,75]},
  {name:'Wolkenhafen',speed:.183,bass:[38,45,43,38,35,40,43,45],lead:[
    78,81,0,81,83,81,78,74,76,0,73,76,81,0,76,73,
    71,74,79,0,78,76,74,0,69,74,78,81,86,0,0,81,
    83,0,78,74,71,74,78,0,79,76,71,0,76,78,79,83,
    86,83,79,78,79,0,74,71,73,76,81,0,85,81,76,0]},
  {name:'Kupferwerk',speed:.142,bass:[33,33,36,38,41,38,36,40],lead:[
    69,72,0,69,76,0,72,69,81,0,79,76,0,72,76,0,
    72,76,79,72,0,79,76,72,74,77,0,81,77,74,0,74,
    77,81,84,0,81,0,79,77,74,77,81,74,0,81,77,74,
    72,0,76,0,79,76,72,0,68,71,76,80,83,80,76,71]},
  {name:'Prismensee',speed:.17,bass:[42,38,45,40,42,38,35,37],lead:[
    73,78,81,85,0,81,78,73,74,78,81,86,0,81,78,74,
    73,76,81,0,85,83,81,76,71,76,80,83,0,80,76,71,
    78,0,73,76,81,85,88,85,86,81,0,78,74,0,73,74,
    71,74,78,83,81,78,74,71,73,77,80,85,0,80,77,73]},
  {name:'Finale · Gewitterfront',speed:.124,bass:[36,35,32,31,36,39,41,31],lead:[
    72,79,72,75,84,79,75,79,71,79,71,74,83,79,74,79,
    68,75,68,72,80,75,72,75,67,74,71,74,79,77,75,74,
    84,0,79,84,87,84,79,75,82,0,79,82,87,82,79,75,
    77,80,84,89,87,84,80,77,79,83,86,89,91,86,83,79]}
]
// Each row is an eight-note phrase relative to the bass of its bar.
function theme(name,speed,bass,phrases){
  tracks.push({name,speed,bass,lead:bass.flatMap((note,i)=>phrases[i%phrases.length].map(n=>n?note+24+n:0))})
}
theme('Rasterflug',.148,[37,37,33,35,37,40,42,35],[
  [12,7,3,7,12,15,19,15],[10,7,3,7,10,7,0,3],[4,7,12,16,19,16,12,7],[7,11,14,19,18,14,11,7]])
theme('Mitternachtswalzer',.196,[38,33,38,34,31,38,33,33],[
  [12,0,15,12,7,3,7,0],[4,7,10,13,16,10,7,4],[12,7,3,0,6,7,12,15],[16,12,7,4,0,7,13,12]])
theme('Lagunenlauf',.171,[41,36,38,34,41,33,34,36],[
  [0,4,7,9,12,0,9,7],[4,0,7,12,14,12,7,0],[0,3,7,10,12,15,0,12],[7,4,0,9,7,4,2,7]])
theme('Münzregen',.135,[36,40,41,43,33,40,41,43],[
  [4,7,12,16,19,0,19,16],[15,12,7,0,7,12,15,0],[4,7,9,12,16,14,12,9],[7,0,11,14,12,11,7,5]])
theme('Sudden Death · Alarmstufe Rot',.111,[38,38,39,33,38,34,31,33],[
  [12,0,12,13,12,7,3,7],[12,15,12,19,18,15,12,7],[16,12,7,12,16,12,7,12],[4,7,10,13,16,14,13,7]])
const arenaTracks=[0,2,1,3,5,6,7,8]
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
const settings={musicVolume:58,fxVolume:75,track:-2,mute:false}
const storage='brickstorm.audio.v1'
try{
  const saved=JSON.parse(localStorage.getItem(storage))
  for(const key of Object.keys(settings))if(typeof saved?.[key]===typeof settings[key])settings[key]=saved[key]
}catch{}
let ctx,music,fx,noise,playing=false,beat=0,next=0,current=-1,duel=false,danger=0,rotation=0
let arena=0,sudden=false,combo=0,tense=0,quiet=false,fever=false
function mix(){
  if(!ctx)return
  for(const [gain,key] of [[music,'musicVolume'],[fx,'fxVolume']]){
    gain.gain.setTargetAtTime(settings.mute||gain===music&&quiet?0:settings[key]/100,ctx.currentTime,.015)
  }
}
function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    music=ctx.createGain();music.connect(ctx.destination)
    fx=ctx.createGain();fx.connect(ctx.destination)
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
export function play(on,scene=0){
  if(on){unlock();rotation=Math.floor(Math.random()*4)}
  arena=scene
  duel=sudden=quiet=false
  combo=tense=danger=0
  mix()
  playing=on;current=-1;next=beat=0
}
export function intensity(height,two,streak,overtime,decisive,hot){
  fever=hot
  duel=two
  sudden=overtime
  combo=streak
  danger=Math.max(0,Math.min(1,(height-9)/10))
  if(quiet!==decisive){quiet=decisive;mix()}
}
function track(){
  if(sudden)return 9
  if(duel)return 4
  if(settings.track===-2)return arenaTracks[arena]
  return settings.track===-1?rotation:settings.track
}
setInterval(()=>{
  if(!playing||settings.mute||ctx?.state!=='running')return
  if(current!==track()){
    current=track();beat=0;next=Math.max(next,ctx.currentTime)
    $('nowPlaying').textContent=tracks[current].name
  }
  const song=tracks[current]
  next=Math.max(next,ctx.currentTime)
  while(next<ctx.currentTime+.12){
    const i=beat%8,d=next-ctx.currentTime,root=song.bass[Math.floor(beat/8)]
    // Ease tempo and harmonies up or down without restarting the bar.
    tense+=(danger-tense)*.18
    const step=song.speed/(1+.38*tense+(fever ? .12 : 0))
    if(fever)tone(root+[24,31,36,31][i%4],d,.13,.035,'triangle',music)
    if(tense>.03){
      tone(root+12+(i%2?7:0),d+step*.5,step*.8,.055*tense,'sawtooth',music)
      if(i===0||i===4)tone(root,d,step*2.7,.1*tense,'sine',music)
    }
    if(combo>=2&&i%2===0)tone(song.lead[beat]&&song.lead[beat]+12,d+step*.5,step,.04,'triangle',music)
    if(combo>=3)tone(root+[12,19,24,19][i%4],d,step*.9,.032,'square',music)
    if(combo>=5&&i%2)tone(root+24,d+step*.5,step*.6,.035,'sawtooth',music)
    tone(song.lead[beat],d,step*1.6,.045,[1,6,7].includes(current)?'triangle':'square',music)
    tone(root+[0,12,7,12][i%4],d,step*1.4,.15,'triangle',music)
    if(i%2)tone(root+24+(current===2?7:0),d+step*.48,step*.53,.019,'square',music)
    if(i%2===0){
      const src=ctx.createBufferSource(),g=ctx.createGain()
      src.buffer=noise;src.playbackRate.value=i%4?1.5:.45
      g.gain.value=i%4?.04:.08
      src.connect(g);g.connect(music);src.start(next)
    }
    beat=(beat+1)%64;next+=step
    if(!beat&&settings.track===-1&&!duel&&!sudden){rotation=arenaTracks[(arenaTracks.indexOf(rotation)+1)%arenaTracks.length];break}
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
$('track').add(new Option('Passend zur Arena',-2))
$('track').add(new Option('Alle im Wechsel',-1))
arenaTracks.forEach((id,i)=>$('track').add(new Option(tracks[id].name+' · '+arenas[i],id)))
$('track').value=settings.track
$('track').onchange=()=>{settings.track=+$('track').value;save();$('nowPlaying').textContent=tracks[track()].name}
$('mute').onclick=()=>{settings.mute=!settings.mute;save();tone(76)}
document.addEventListener('click',e=>{
  if(!e.target.closest('.sound'))return
  if(!playing)arena=Math.max(0,arenas.indexOf($('sky').dataset.arena))
  $('nowPlaying').textContent=playing?tracks[track()].name:'Finale und Sudden Death haben eigene Musik.'
  $('audio').showModal()
})
save()
