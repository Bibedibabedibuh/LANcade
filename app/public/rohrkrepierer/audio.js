import {weapons,NUKE,NAPALM,rarity} from './rules.js'
export function audio(prefs){
  let ctx,bus,noise,beat=0,next=0
  function unlock(){
    if(!ctx){
      ctx=new AudioContext()
      bus=ctx.createDynamicsCompressor()
      bus.connect(ctx.destination)
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
      const a=noise.getChannelData(0)
      for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function note(f,end,duration,vol,type='sine',pan=0,delay=0){
    const t=ctx.currentTime+delay,g=ctx.createGain(),p=ctx.createStereoPanner()
    p.pan.value=pan
    let o
    if(type==='noise'){
      o=ctx.createBufferSource();o.buffer=noise
      const filter=ctx.createBiquadFilter();filter.frequency.value=f;filter.type='lowpass'
      o.connect(filter).connect(g)
    }else{
      o=ctx.createOscillator();o.type=type;o.frequency.value=f
      o.frequency.exponentialRampToValueAtTime(end,t+duration);o.connect(g)
    }
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.006)
    g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    g.connect(p).connect(bus);o.start(t);o.stop(t+duration+.01)
  }
  function chime(notes){
    if(!ctx||globalThis.LANcadeAudio?.effects===false||!prefs.sound||document.hidden)return
    notes.forEach((f,i)=>note(f,f,.21,.115,'triangle',0,.055+i*.076))
  }
  function cue(key,pan=0,w=0){
    if(!ctx||globalThis.LANcadeAudio?.effects===false||!prefs.sound||document.hidden)return
    const v=.12-.065*Math.abs(pan)
    if(key==='fire'){
      note(175,36,.25,v,'triangle',pan);note(weapons[w].pitch,190,.32,v*.3,'sine',pan)
    }else if(key==='land'){
      const tier=rarity(w)
      note(155,38,.22,v,'triangle',pan)
      for(let i=0;i<=tier;i++)note(440*1.5**i,440*1.5**i,.22,v*.65,'sine',pan,.04+i*.08)
    }else if(key==='warp'||key==='guide'){
      note(240,1750,.36,v,'sine',pan)
      note(1220,390,.26,v*.6,'triangle',pan,.14)
    }else if(key==='block'){
      note(1420,860,.16,.042,'triangle')
      note(2180,1750,.075,.016,'sine')
    }else if(key==='pulse'){
      note(1400,320,.1,v*.42,'triangle',pan)
    }else if(key==='deploy'){
      note(230,68,.22,v,'triangle',pan)
    }else if(key==='bleat'){
      for(let i=0;i<3;i++)note(380-i*28,285,.12,v*.42,'sawtooth',pan,i*.07)
    }else if(key==='bounce'){
      note(280,980,.18,v,'triangle',pan)
    }else if(key==='signal'){
      if(w===NUKE)for(let i=0;i<5;i++)note(450,830,.36,v,'triangle',pan,i*.6)
      else note(1390,275,.95,v,'sine',pan)
    }else if(key==='loot'){note(490,1250,.4,v,'sine',pan)}else if(key==='impact'||key==='ko'){
      if(w===3)return note(4300,1,.29,v,'noise',pan)
      if(w===NAPALM)note(3800,1,.95,v,'noise',pan)
      if(w===NUKE)note(125,20,1.55,v*1.6,'triangle',pan)
      note(1750,1,.42,v*1.6,'noise',pan);note(99,28,.48,v,'sine',pan)
    }else if(key==='drill'||key==='split'){
      for(let i=0;i<3;i++)note(key==='split'?950:140,80,.11,v*.55,'triangle',pan,i*.072)
    }else if(key==='end'){
      for(const [i,n] of [330,392,494,660].entries())note(n,n,.56,.11,'triangle',0,i*.16)
    }else{
      const a=({shield:[270,990],ready:[950,1200],hit:[330,95],danger:[1200,520],load:[190,700],go:[440,880]})[key]
      if(a)note(...a,key==='load'?.85:.22,v*.65,'sine',pan)
    }
  }
  function play(map,finale){
    if(!ctx||globalThis.LANcadeAudio?.music===false||!prefs.music||document.hidden||ctx.currentTime<next)return
    const n=[110,98,123.47][map],i=beat++%32
    next=ctx.currentTime+[.16,.19,.14][map]*(finale?.77:1)
    if(finale&&i%2===0)note(155,41,.16,.08,'triangle')
    const base=n*[1,.75,.891,1.19][i>>3]
    if(i%4===0){
      note(base,base,.52,.065,'triangle')
      note(120,37,.28,.09)
    }
    if(i%4===2)note(4500,1,.1,.036,'noise')
    if(i%3!==2){
      const f=base*[2,3,4,4.76,3,2,6,3][i%8]
      note(f,f,.45,.024,'sine',Math.sin(i)*.45)
    }
  }
  return {unlock,cue,chime,play,close:()=>ctx?.close()}
}
