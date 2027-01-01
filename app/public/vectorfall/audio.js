import {intensity} from './contact.js'
import {crashLevels,detonations,lengths,sampleRate,synthesize,warningLevels,warningTicks,signature} from './sfx.js'
import {roomScore} from '../room-score.js'
import {lobby,soundtrack} from './music.js'
import {propulsion,recordings,profiles} from './engine-audio.js'
import {fall} from './rules.js'
const track={
  name:'Pressure lock',gain:.76,bpm:166,root:50,scale:'minor',voices:['pulse','synth','chip'],
  harmony:'1163114211631452',bass:'r.or.f.r',comp:'.2.1..3.',drums:['036ab','47ce','02689bef'],
  line:'15..31.2 1..5.23. 6.35..21 3.21.7.. 13.5.7.3 1..2.31. 4.65..13 2-.3.2.. '+
       '1.53a.71 3..56.35 6.57.21. 3.27..35 1-.2.5.7 4.3.15.. 56.75.32 2--.3.2.'
}
const levels={...crashLevels,...warningLevels,freefall:.5,scrape:.32,cityCrash:.54,forgeCrash:.54,plasmaCrash:.54,pickup:.51,hit:.57,blast:.55,warp:.46,overdrive:.46,boost:.46,brake:.46,
  steer:.34,lock:.048,rail:.11,tunnel:.22,fly:.22,shieldIdle:.075,scanner:.46,scanPing:.17,transit:.21,off:.24,attack:.36,pit:.52,gap:.31,tick:.34,go:.43,record:.44,
  jump:.43,jumpGap:.56,land:.47,landGap:.61,landHard:.5,low:.41,up:.36,shield:.49,activate:.45,perfect:.45}

// Energy is also granted for close passes and flawless sectors. Keep the
// pickup timbre and pitch exclusive to the 2 / 5 / 10 point cells.
export function pickupValue(p,prev){
  if(!p||!prev)return 0
  return Math.max(0,p.total-prev.total-2*(p.near-prev.near)-5*(p.perfect-prev.perfect))
}

export function audio(){
  let music,sector=0,inRoom=false,awards=false,bed,fx,closed=false,muted,fxMuted,worker,wind,air,bass,fan,wet,jet,pan,pass,flyby,side
  const samples=new Map(),voices=new Set()
  const files=recordings()
  let bank,propulsionBus,variation=0,fieldPilot,scanning=false,charged=false,warping=false,nextScan=0,nextShield=0
  const directions=[]
  let duckUntil=0,duckLevel=1,channel=0
  function approach(g,remaining,x){
    const kind=signature(g)||(fall(g.k)?'gap':null)
    if(!kind||!directions.length||!active||!wantsFX())return
    const direction=directions[channel++%directions.length]
    let distance=Infinity,pan=0
    for(const lane of g.closed)if(Math.abs(lane-x)<distance){
      distance=Math.abs(lane-x);pan=Math.max(-.8,Math.min(.8,(lane-x)*.55))
    }
    direction.pan.setValueAtTime(pan,ctx.currentTime)
    effect(kind,5,direction,Math.max(0,(warningTicks-remaining)/60))
  }
  function cache(kind,pcm){
    if(closed||samples.has(kind))return
    const buffer=new AudioBuffer({numberOfChannels:2,length:pcm[0].length,sampleRate})
    buffer.copyToChannel(pcm[0],0);buffer.copyToChannel(pcm[1],1)
    samples.set(kind,buffer)
  }
  // Only render the synthetic backup if the packaged recording cannot be loaded.
  const ready=files.cues().then(data=>{
    if(!closed){bank=data;samples.clear()}
    return true
  }).catch(()=>{
    if(!closed)try{
      worker=new Worker(new URL('./sfx-worker.js',import.meta.url),{type:'module'})
      worker.onmessage=e=>cache(e.data.kind,e.data.pcm)
      worker.onerror=e=>{e.preventDefault();worker.terminate()}
    }catch{ /* no workers on this host */ }
    return false
  })
  let ctx,engine,vol,active=false,enabled=true
  const allowed=()=>enabled&&!document.hidden
  const wantsMusic=()=>allowed()&&window.LANcadeAudio?.music!==false&&
    (active||awards||(inRoom&&window.lancadeRoomMusic===true))
  const wantsFX=()=>allowed()&&window.LANcadeAudio?.effects!==false
  function sync(){
    if(!ctx||closed)return
    muted=!wantsMusic();fxMuted=!wantsFX()
    const leaving=!active&&!inRoom&&!awards&&allowed()&&window.LANcadeAudio?.music!==false
    music.select(muted?null:active?sector:lobby,leaving?.6:.08)
    fx.gain.setTargetAtTime(fxMuted?0:.44,ctx.currentTime,.01)
    if(!active||fxMuted){
      propulsionBus.stop()
      vol.gain.setTargetAtTime(0,ctx.currentTime,.025)
      air.gain.setTargetAtTime(0,ctx.currentTime,.025)
      for(const node of [jet,pass,wet])node.gain.setTargetAtTime(0,ctx.currentTime,.018)
      duckUntil=0
      bed.gain.cancelScheduledValues(ctx.currentTime)
      bed.gain.setTargetAtTime(1,ctx.currentTime,.025)
      if(fxMuted)for(const source of voices)source.stop()
    }
  }
  function effect(kind,value=kind.startsWith('land')?1:5,destination=fx,offset=0,spatial=null){
    if(!ctx||closed||(!active&&kind!=='record')||!wantsFX()||!Object.hasOwn(levels,kind))return
    const cue=bank?.index[kind]
    if(!cue){
      if(!Object.hasOwn(lengths,kind))return
      if(!samples.has(kind))cache(kind,synthesize(kind))
    }
    const warning=kind==='gap'||Object.hasOwn(warningLevels,kind)
    const priority=warning||kind==='pit'||detonations.includes(kind)?3:
      kind==='rail'||kind==='shieldIdle'||kind==='lock'||kind==='scanPing'?0:1
    // Reserve four engine and two sector voices, even during a crossfade.
    if(voices.size>=10){
      let oldest
      for(const voice of voices)if(!oldest||voice.priority<oldest.priority)oldest=voice
      if(priority<oldest.priority)return
      oldest.stop();voices.delete(oldest)
    }
    const now=ctx.currentTime,src=ctx.createBufferSource(),amp=ctx.createGain()
    src.priority=priority
    src.buffer=cue?bank.buffer:samples.get(kind)
    if(cue&&(kind==='steer'||kind==='lock'||kind==='rail'||kind==='brush'||kind==='jump'))
      src.playbackRate.value=1+((variation++%5)-2)*.018
    if(kind==='pickup')src.playbackRate.value=value>=10?1.19:value>=5?1:.86
    const hit=kind.startsWith('land')?value:1
    amp.gain.value=levels[kind]*Math.min(1.2,hit)
    if(hit!==1)src.playbackRate.value=1-.11*(hit-1)
    const start=now+(spatial?.delay||0)
    if(spatial){
      amp.gain.value*=spatial.gain
      src.playbackRate.value=spatial.rate
      if(spatial.fly)src.playbackRate.exponentialRampToValueAtTime(spatial.rate*.65,start+.31)
    }
    const gainTarget=amp.gain.value
    src.connect(amp);amp.connect(destination)
    voices.add(src)
    src.onended=()=>{voices.delete(src);src.disconnect();amp.disconnect()}
    // A late preview joins at the current phase instead of delaying the pass.
    if(offset){amp.gain.setValueAtTime(0,now);amp.gain.linearRampToValueAtTime(gainTarget,now+.008)}
    if(cue){
      const duration=cue[1]/sampleRate
      if(offset>=duration){voices.delete(src);src.disconnect();amp.disconnect();return}
      src.start(start,cue[0]/sampleRate+offset,duration-offset)
    }else src.start(start,offset)
    // Let the transient and the sustained midrange clear the soundtrack.
    // Always return to unity, including with overlapping pad and item cues.
    const shaft=detonations.includes(kind)||kind==='pit'||spatial?.strong
    const strong=shaft||kind==='blast'||kind==='hit'||kind==='boost'||kind==='warp'||kind==='overdrive'||kind==='brake'
    if(strong||warning||kind==='pickup'||kind==='shield'||kind==='perfect'||kind==='activate'||kind==='scanner'||kind==='jumpGap'){
      const depth=shaft?.72:warning?.79:strong?.85:.91
      duckLevel=now>=duckUntil?depth:Math.min(depth,duckLevel)
      const duration=cue?cue[1]/sampleRate:lengths[kind]
      duckUntil=Math.max(duckUntil,now+(warning?.42:duration*.22))
      const gain=bed.gain
      gain.cancelScheduledValues(now)
      gain.setTargetAtTime(duckLevel,now,warning?.045:.013)
      gain.setTargetAtTime(1,duckUntil,.129)
    }
    return amp.gain
  }
  let impact,fragments,echoUntil=0,echo=0
  const heard=new Map()
  function collision(p,t,tunnel=0,reduced=false){
    const c=p?.contact
    if(!c||!ctx||closed||!active||!wantsFX()||heard.get(p.id)===c.at)return
    const age=t-c.at
    if(age<0||age>14)return
    heard.set(p.id,c.at)
    const now=ctx.currentTime,late=age/60
    const pan=.62*c.pan+.104*c.side,k=intensity(c)
    const rate=(1+((c.seed&15)-7)*.006)*(c.sector===1?.93:c.sector===2?1.06:1)
    impact.pan.setValueAtTime(pan,now)
    fragments.pan.cancelScheduledValues(now)
    fragments.pan.setValueAtTime(.32*pan,now)
    fragments.pan.linearRampToValueAtTime(c.side*.87,now+.36)
    if(c.level==='near'){
      effect('passing',5,fragments,late,{gain:1,rate,fly:true})
      return
    }
    echoUntil=now+.57;echo=.24*tunnel
    const fatal=c.level==='fatal',graze=c.level==='graze'
    const material=c.high&&c.material==='alloy'?'glass':c.material
    effect(graze?'brush':'strike'+material,5,impact,Math.max(0,late-.05)*rate,
      {rate,gain:.45+.5*k,strong:!graze})
    if(c.guard)effect('hexBreak',5,fx,late,{gain:.91,rate:1})
    if(fatal){
      const delay=(c.type==='collapse'?(reduced?17:20.9):(reduced?5:7.8))/60
      // The sector sample has its own pressure front at +140 ms.
      const offset=delay-.14-late
      effect(detonations[c.sector],5,fx,Math.max(0,-offset),{delay:Math.max(0,offset),gain:.9,rate:1})
    }
    if(!graze)effect(c.high&&material!=='glass'?'strikeglass':'debrisFly',5,fragments,
      Math.max(0,late-.091),{gain:.52*k,delay:Math.max(0,.091-late),rate:rate*1.21,fly:true})
  }
  let dropId,dropExit,falling,scraped,detonated
  function descent(f,p){
    if(!f&&dropId==null)return
    if(!f||dropId!==p.id||dropExit!==p.exit){
      if(falling&&ctx&&!closed)falling.setTargetAtTime(0,ctx.currentTime,.009)
      falling=null;dropId=f?p.id:null;dropExit=f?p.exit:null;scraped=detonated=false
    }
    if(!f||closed||!ctx||!active||!wantsFX())return
    if(f.age<0&&!falling&&f.t<30){
      falling=effect('freefall',5,fx,f.t/60)
    }
    if(falling&&f.age>=-6)falling.setTargetAtTime(.006,ctx.currentTime,.008)
    if(!scraped&&f.scrape>=0&&f.scrape<6&&f.age<0){
      scraped=true
      effect('scrape')
    }
    if(f.age>=0&&!detonated&&f.age<26){
      detonated=true
      effect(bank?'pit':detonations[f.sector],5,fx,f.age/60)
    }
  }
  function unlock(){
    if(closed||!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      // A soft output knee leaves headroom for simultaneous pickup, pad
      // and impact sounds without raising the system or music volume.
      const sum=ctx.createGain(),limit=ctx.createWaveShaper()
      // Leave the music and normal transients linear. Round only overlapping peaks.
      sum.gain.value=.25
      limit.curve=Float32Array.from({length:4097},(_,i)=>{
        const x=(i/2048-1)*4
        return Math.abs(x)<=.60?x:Math.sign(x)*(.60+.19*Math.tanh((Math.abs(x)-.60)/.19))
      })
      sum.connect(limit);limit.connect(ctx.destination)
      bed=ctx.createGain();bed.connect(sum)
      music=soundtrack(ctx,bed,roomScore(ctx,track,bed))
      fx=ctx.createGain();fx.gain.value=.44;fx.connect(sum)
      // Two pooled stereo paths cover the overlap of consecutive warnings.
      for(let i=0;i<2;i++){
        const p=ctx.createStereoPanner()
        p.connect(fx);directions.push(p)
      }
      const noise=ctx.createBuffer(1,24000,24000)
      const pcm=noise.getChannelData(0)
      for(let i=0;i<pcm.length;i++)pcm[i]=Math.random()*2-1
      const rush=ctx.createBufferSource()
      rush.buffer=noise;rush.loop=true
      wind=ctx.createBiquadFilter();wind.type='bandpass';wind.Q.value=.74
      air=ctx.createGain();air.gain.value=0
      rush.connect(wind);wind.connect(air);air.connect(fx);rush.start()
      // A shaft fundamental and two mechanically coupled harmonics keep
      // the rumble audible on speakers that roll off below 100 Hz.
      const shaft=ctx.createOscillator()
      shaft.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(5),Float32Array.of(0,1,.46,.32,.09)))
      const body=ctx.createGain();body.gain.value=.82
      bass=shaft.frequency
      vol=ctx.createGain();vol.gain.value=0;vol.connect(fx)
      shaft.connect(body);body.connect(vol);shaft.start()
      const turbine=ctx.createOscillator(),tone=ctx.createGain()
      fan=turbine.frequency;tone.gain.value=.081
      turbine.connect(tone);tone.connect(vol);turbine.start()
      engine=ctx.createOscillator();engine.type='triangle'
      const whine=ctx.createGain();whine.gain.value=.17
      engine.connect(whine);whine.connect(vol);engine.start()
      const slip=ctx.createBiquadFilter();slip.type='bandpass';slip.frequency.value=2280
      jet=ctx.createGain();jet.gain.value=0;pan=ctx.createStereoPanner()
      rush.connect(slip);slip.connect(jet);jet.connect(pan);pan.connect(fx)
      // Two early reflections without a feedback loop or convolution.
      wet=ctx.createGain();wet.gain.value=0;wet.connect(fx)
      const sides=[-1,0,1].map(side=>{
        const node=ctx.createStereoPanner()
        node.pan.value=side*.73;node.connect(fx)
        return node
      })
      propulsionBus=propulsion(ctx,fx,wet,files,(kind,side)=>effect(kind,5,sides[side+1]))
      impact=ctx.createStereoPanner();fragments=ctx.createStereoPanner()
      impact.connect(fx);fragments.connect(fx)
      const reflection=ctx.createGain();reflection.gain.value=.43
      impact.connect(reflection);fragments.connect(reflection)
      for(const s of [-1,1]){
        const delay=ctx.createDelay(.1),wall=ctx.createStereoPanner()
        delay.delayTime.value=s<0?.039:.067;wall.pan.value=.78*s
        vol.connect(delay);air.connect(delay);jet.connect(delay)
        reflection.connect(delay);delay.connect(wall);wall.connect(wet)
      }
      flyby=ctx.createOscillator();flyby.type='triangle'
      pass=ctx.createGain();pass.gain.value=0;side=ctx.createStereoPanner()
      flyby.connect(pass);pass.connect(side);side.connect(fx);flyby.start()
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    if(muted==null||muted===wantsMusic()||fxMuted===wantsFX())sync()
  }
  function beep(freq,duration=.13,end=freq*1.35,direction=0,wave='triangle'){
    if(!ctx||!allowed()||window.LANcadeAudio?.effects===false)return
    const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
    osc.type=wave;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration)
    gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.146,t+.004)
    gain.gain.exponentialRampToValueAtTime(.002,t+duration)
    osc.connect(gain)
    if(direction){
      const pan=ctx.createStereoPanner()
      pan.pan.value=direction*.78
      gain.connect(pan);pan.connect(fx)
      osc.onended=()=>{gain.disconnect();pan.disconnect()}
    }else gain.connect(fx)
    osc.start();osc.stop(t+duration)
  }
  for(const name of ['keydown','pointerdown'])addEventListener(name,unlock)
  addEventListener('lancaderoommusic',sync)
  parent.addEventListener('lancadeaudiochange',sync)
  document.addEventListener('visibilitychange',sync)
  return {beep,effect,approach,unlock,descent,collision,
    fields(p,t,over){
      if(!active||p.exit!=null||t<0||!wantsFX()){fieldPilot=null;return}
      const scan=p.scan>t,warp=p.warp!=null&&t-p.warp.at<39
      if(fieldPilot!==p.id){
        fieldPilot=p.id;nextScan=t+48;nextShield=t+105
      }else{
        if((scanning&&!scan)||(charged&&!over)||(warping&&!warp))effect('off')
        if(!scanning&&scan)nextScan=t+48
        if(scan&&t>=nextScan){effect('scanPing');nextScan=t+54}
        if(!p.shield)nextShield=t+100
        else if(t>=nextShield){effect('shieldIdle');nextShield=t+175}
      }
      scanning=scan;charged=over;warping=warp
    },
    async ready(){return (await ready)&&await propulsionBus?.ready()},
    // Let the shared award timeline gate the lobby cue, including its final timeout.
    createScore:()=>({
      play(){awards=true;unlock();sync()},
      stop(){awards=false;sync()}
    }),
    sector(id){
      if(sector===id)return
      sector=id
      if(active)propulsionBus?.sector(id)
      if(active&&wantsMusic())music?.select(sector)
    },
    route(side,locked){
      if(side<0)beep(540,locked?.29:.16,locked?1080:810,side,'sine')
      else beep(locked?247:365,locked?.19:.115,locked?1240:915,side)
    },set(on,id=0){
      inRoom=!on&&id===lobby
      sector=id
      if(!on){heard.clear();echoUntil=0;fieldPilot=null}
      active=on
      if(on||inRoom)unlock()
      if(on)propulsionBus?.sector(id)
      sync()
    },toggle(){enabled=!enabled;sync();return enabled},
    speed(v,drive=0,steer=0,tunnel=0,d=0,approach=-90,passingSide=0,branch=0,shot,glide=0,ship=0,lane){
      if(!engine||closed)return
      if(muted===wantsMusic()||fxMuted===wantsFX())sync()
      const now=ctx.currentTime,power=Math.min(1,v/720)
      const boost=Math.max(0,drive),brake=Math.max(0,-drive)
      const running=v>0&&active&&!fxMuted
      const load=Math.max(0,(power-.25)/.75)
      const gallery=branch<0,outer=branch>0
      const sweep=shot?.pass||0,across=shot?.pan||0
      const doppler=sweep?1-.32*Math.sign(shot.direction||1)*across*Math.sqrt(sweep):1
      const pitch=(profiles[ship]||profiles[0])[0]
      const beat=pitch*doppler*(1+.009*Math.sin(now*7.2)+.007*Math.sin(now*14.19))
      bass.setTargetAtTime((44+30*load+drive*8-glide*8-(outer?6:0))*beat,now,.067)
      engine.frequency.setTargetAtTime((154+402*load+drive*75+glide*116)*beat,now,.043)
      fan.setTargetAtTime((gallery?432+186*load:353+763*load+drive*138)*beat,now,.055)
      propulsionBus.update(running,ship,load,boost,brake,steer,tunnel,d,branch,glide,doppler,sweep,shot,lane)
      const base=propulsionBus.loaded?.56:1
      vol.gain.setTargetAtTime(running?base*(.183+.045*power+.042*boost-.049*brake-.079*glide):0,now,.043)
      wet.gain.setTargetAtTime(running?Math.max(.21*glide,gallery?.37:outer?.035:.29*tunnel):active&&!fxMuted&&now<echoUntil?echo:0,now,.048)
      // Keep broadband air for camera fly-bys only. Lane changes use the coil pulse.
      jet.gain.setTargetAtTime(running?.22*sweep:0,now,.024)
      pan.pan.setTargetAtTime(.82*across,now,.021)
      // Reuse the fly-by voice between warnings. A traffic cue always wins.
      const trackside=sweep>0&&Math.abs(approach)>=30
      const plant=!trackside&&outer&&Math.abs(approach)>=30
      const phase=d/32-Math.floor(d/32)-.5
      const proximity=1/(1+(approach/7)**2)
      flyby.frequency.setTargetAtTime(trackside?350*doppler:plant?109-58*phase:357+193*Math.tanh(approach/4),now,.016)
      pass.gain.setTargetAtTime(running?(trackside?.14*sweep:plant?.047/(1+36*phase**2):Math.abs(approach)<30?.143*proximity:0):0,now,.021)
      side.pan.setTargetAtTime(trackside?across:plant?.74*Math.sin(d*.09817):.73*passingSide,now,.036)
      wind.frequency.setTargetAtTime((410+power*1220+drive*376+glide*630)*(gallery?.64:outer?1.14:1),now,.046)
      // Lower the continuous wind floor by 3 dB without losing boost or jump cues.
      const airflow=.71*(.048+.081*power+.027*Math.cos(d*.14))+.12*boost-.03*brake+.092*glide
      air.gain.setTargetAtTime(running?base*Math.max(0,airflow)*(gallery?.51:outer?1.24:1):0,now,.045)
    },
    close(){closed=true
      worker?.terminate();samples.clear();voices.clear()
      for(const name of ['keydown','pointerdown'])removeEventListener(name,unlock)
      removeEventListener('lancaderoommusic',sync)
      parent.removeEventListener('lancadeaudiochange',sync)
      document.removeEventListener('visibilitychange',sync)
      propulsionBus?.close();files.close();bank=null;music?.close();ctx?.close()}}
}

