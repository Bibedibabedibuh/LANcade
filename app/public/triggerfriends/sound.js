let ctx,master,noise,foley
const bank=fetch(new URL('./foley.wav',import.meta.url)).then(r=>r.arrayBuffer()).catch(()=>null)
export function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    bank.then(data=>data&&ctx.decodeAudioData(data)).then(b=>{foley=b}).catch(()=>{})
    const limiter=ctx.createDynamicsCompressor()
    master=ctx.createGain();master.connect(limiter);limiter.connect(ctx.destination)
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  if(ctx.state==='suspended')ctx.resume()
}
export function sound(kind,k,settings,pan=0,band=0,muffled=0){
  if(!ctx)return
  master.gain.value=settings.sound/240
  if(!settings.sound||ctx.state!=='running')return
  const level=ctx.createGain(),stereo=ctx.createStereoPanner()
  stereo.pan.value=pan*.73
  level.gain.value=[1,.64,.34][band]*(muffled?.54:1)
  level.connect(stereo)
  if(muffled){
    const wall=ctx.createBiquadFilter()
    wall.type='lowpass';wall.frequency.value=890
    stereo.connect(wall);wall.connect(master)
  }else stereo.connect(master)
  // Six edited one-shots from the Sound recording, at 600 ms intervals.
  function sample(index,rate,volume){
    if(!foley)return
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    gain.gain.value=volume;src.buffer=foley;src.playbackRate.value=rate
    src.connect(gain);gain.connect(level);src.start(ctx.currentTime,index*.6,.59)
  }
  if(kind==='step')return sample(0,1.26,.24)
  if(kind==='door'){sample(2,.74,.72);return sample(0,.82,.39)}
  if(kind==='snap')return sample(5,1.2,.95)
  if(kind==='load')return sample(1,1.1,.7)
  if(kind==='break')sample(4,.66,.9)
  if(kind==='slide')sample(2,1.28,.6)
  if(kind==='burst')sample(3,.52,1)
  if(kind==='shot'&&(k==null||k>=6)){
    const [clip,rate,volume]=({6:[5,.76,.55],7:[1,.8,.7],8:[3,.83,1.3],9:[4,1.48,.9]})[k]||[3,1.24,.8]
    return sample(clip,rate,volume)
  }
  function note(f,to,d,v,delay=0,wave='sine'){
    const t=ctx.currentTime+delay,g=ctx.createGain()
    const src=wave==='noise'?ctx.createBufferSource():ctx.createOscillator()
    if(wave==='noise'){
      src.buffer=noise
      const filter=ctx.createBiquadFilter()
      filter.frequency.value=f;filter.frequency.exponentialRampToValueAtTime(to,t+d)
      src.connect(filter);filter.connect(g)
    }else{
      src.type=wave;src.frequency.setValueAtTime(f,t);src.frequency.exponentialRampToValueAtTime(to,t+d);src.connect(g)
    }
    g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d)
    g.connect(level);src.start(t);src.stop(t+d)
  }
  if(kind==='shot'){
    const [f,to,d]=[[690,130,.13],[170,43,.24],[1100,310,.08],[320,930,.21],[490,75,.25],[1750,280,.82]][k]
    note(f,to,d,.65,0,k===2?'square':'triangle')
    note(k===1?2600:4100,220,k===1?.26:.07,k===1?1:.32,0,'noise')
    if(k===4)for(let i=0;i<4;i++)note(800+i*120,290,.06,.22,.21+i*.19)
    if(k===5)for(let i=0;i<5;i++)note(798+i*107,430,.18,.18,i*.16)
  }else if(kind==='out'||kind==='hit'){
    note(1350,400,.07,.45)
    if(settings.gore){
      note(1800,80,.23,.7,.04,'noise')
      for(let i=0;i<(kind==='out'?8:2);i++)note(125+i*57,52,.16,.47,.045+i*.021)
    }
    if(kind==='out')for(const [i,f] of [784,579,392].entries())note(f,f*.97,.32,.27,.25+i*.12)
  }else if(kind==='burst'||kind==='break'){
    note(2700,65,.58,.95,0,'noise');note(195,37,.46,.74)
  }else if(kind==='bounce')note(340,1320,.22,.52)
  else if(kind==='slide')note(3000,350,.25,.3,0,'noise')
  else if(kind==='pick'||kind==='spawn'){note(525,524,.25,.38);note(785,782,.29,.29,.09)}
  else if(kind==='load'||kind==='impact')note(760,230,.055,.26,0,'triangle')
}
