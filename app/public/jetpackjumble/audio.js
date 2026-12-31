import {missile,flight,lockDistance} from './director.js'
import {level,END,stageOf,finale,eventAt,shotPhase} from './rules.js'

// Compare authoritative snapshots. Several pickups in one packet produce one
// chord and the end of a timed vehicle never plays a crash sound.
export function signals(was,p,t,before=t-1){
  const out=[]
  const alarm=shotPhase(p,t)
  // Skip straight to lock-on if a packet spans both warning phases.
  if(alarm&&(was.shot?.at!==p.shot.at||shotPhase(was,before)!==alarm))return [alarm]
  if(was.hit!==p.hit)out.push('hit')
  else if(was.broken<p.broken)out.push('wreck')
  else if(was.boom!==p.boom)out.push(was.ride?'exit':'pop')
  if(alarm)return out
  if(!out.length&&p.ride&&p.until!==was.until)return ['car']
  if(!out.length&&p.wind>was.wind)return ['draft']
  if(!out.length&&stageOf(p.chain)>stageOf(was.chain))return ['charge']
  // The host may queue a boost behind another one. Only the actual start
  // replaces the pickup chord, even if a combo or a bag crossed the threshold.
  if(p.boosts>was.boosts&&p.boost>t)return out.length?out:['boost']
  if(!out.length&&p.arcs>was.arcs&&t-p.arcAt<15)return ['arc']
  if(!out.length&&was.nearAt!==p.nearAt)out.push('near')
  if(was.extraAt!==p.extraAt)out.push(p.extra)
  if(was.coins<p.coins&&p.extraAt!==p.coinAt)out.push('coin')
  if(p.adrenaline>was.adrenaline)out.push('power')
  if(p.bonusAt!==was.bonusAt)out.push('combo')
  if(p.warpAt!==was.warpAt||p.tube>was.tube)out.push('warp')
  else if(p.used!==was.used||p.route>was.route)out.push('power')
  if(was.ride===p.ride&&p.ride){
    if(p.phaseAt>before&&p.phaseAt<=t)out.push('warp')
    if(p.splashAt>before&&p.splashAt<=t)out.push('splash')
    if(p.fireAt>before&&p.fireAt<=t)out.push('flame')
    if(p.ride===4&&p.invert!==was.invert)out.push('flip')
    if(p.ride===3&&p.vy>was.vy+2)out.push('flap')
    if(!was.y&&p.y>0&&p.ride<=2&&p.vy>9)out.push(p.ride===2?'spring':'jump')
    if(p.until-t<=120&&p.until-before>120)out.push('ending')
  }
  if(p.roof&&p.contactAt>before&&p.impact>9&&!out.length)out.push('clang')
  if(was.y>0&&p.y===0&&was.vy< -9&&!out.length)out.push('land')
  return out
}

export function musicBox(){
  let ctx,bus,musicBus,noise,enabled=true,music=true,last=-1,rocket=-1,jet,engine,follow
  function unlock(){
    if(!enabled||!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      bus=ctx.createGain();musicBus=ctx.createGain();musicBus.connect(bus)
      const limiter=ctx.createDynamicsCompressor()
      limiter.threshold.value=-12;limiter.ratio.value=5
      bus.connect(limiter);limiter.connect(ctx.destination)
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
      const samples=noise.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
      const osc=ctx.createOscillator(),air=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
      osc.type='triangle';osc.frequency.value=88
      engine=osc
      air.buffer=noise;air.loop=true
      filter.type='bandpass';filter.frequency.value=960;filter.Q.value=.7
      jet=ctx.createGain();jet.gain.value=0
      osc.connect(jet);air.connect(filter);filter.connect(jet);if(globalThis.LANcadeAudio?.effects!==false)jet.connect(bus)
      osc.start();air.start()
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function note(hz,len=.1,volume=.04,type='triangle',delay=0,to=hz,output=bus,attack=.005){
    if(output===bus&&globalThis.LANcadeAudio?.effects===false)return
    if(!ctx||!enabled||ctx.state!=='running')return
    const gain=ctx.createGain(),t=ctx.currentTime+delay
    const hiss=type==='noise'
    const source=hiss?ctx.createBufferSource():ctx.createOscillator()
    const voice=hiss?ctx.createBiquadFilter():source
    if(hiss){
      source.buffer=noise;voice.type='bandpass';voice.Q.value=.8;source.connect(voice)
    }else source.type=type
    voice.frequency.setValueAtTime(hz,t);voice.frequency.exponentialRampToValueAtTime(to,t+len)
    gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(volume,t+attack)
    gain.gain.exponentialRampToValueAtTime(.0001,t+len)
    voice.connect(gain);gain.connect(output);source.start(t);source.stop(t+len)
  }
  function chime(notes,step=.059,volume=.075){
    notes.forEach((f,i)=>note(f,.23,volume,'triangle',i*step))
  }
  function cue(key,p={}){
    if(!ctx||!enabled)return
    const t=ctx.currentTime
    if(['hit','wreck','boost','car','end','pop','target','locked'].includes(key)){
      musicBus.gain.cancelScheduledValues(t)
      musicBus.gain.setTargetAtTime(.33,t,.012)
      musicBus.gain.setTargetAtTime(1,t+.21,.13)
    }
    switch(key){
      case 'coin':{
        const f=[740,831,932,1109,1245,1480,1661,1865,2217,2489][Math.min(9,p.streak-1)]
        note(f,.13,.09,'sine');note(f*1.5,.1,.036,'sine',.032)
        if(p.streak%5===0)note(f/2,.22,.07,'triangle',.044)
        break
      }
      case 'arc':note(620,.16,.08,'triangle',0,1860);note(2100,.22,.04,'sine',.065);break
      case 'bag':chime([880,1175,1397,1760,2349],.038);break
      case 'magnet':note(220,.33,.09,'triangle',0,1320);chime([660,990,1320]);break
      case 'shield':note(310,.22,.1,'sine',0,1240);chime([1046,1568,2093]);break
      case 'car':note(80,.4,.15,'triangle',0,480);chime([330,494,660,988],.068,.11);break
      case 'charge':note(440+stageOf(p.chain)*220,.17,.07);break
      case 'locked':note(990,.23,.06,'square',0,400);break
      case 'target':note(630,.13,.045,'square');note(720,.13,.045,'square',.18);break
      case 'warp':note(150,.3,.11,'sine',0,1400);note(2100,.45,.16,'noise',0,250);break
      case 'combo':chime(p.bonus===50?[580,870,1160,1740]:[580,870],.06,.06);break
      case 'power':note(165,.28,.09,'triangle',0,1100);note(320,.31,.05,'sine',.04,1560);break
      case 'draft':note(320,.44,.28,'noise',0,4300);chime([523,1046]);break
      case 'boost':note(160,.24,.12,'triangle',0,1280,bus,.02);break
      case 'near':{
        const tight=p.scrape?.d<2.1
        const pan=ctx.createStereoPanner?.()
        if(pan&&globalThis.LANcadeAudio?.effects!==false){
          pan.pan.setValueAtTime(.8,t);pan.pan.linearRampToValueAtTime(-.8,t+.19)
          pan.connect(bus)
          note(3500+p.ride*180,.24,tight ? .23 : .16,'noise',0,450,pan)
          setTimeout(()=>pan.disconnect(),400)
        }else note(3500,.25,.19,'noise',0,450)
        note(tight?2000:1450,.12,.038,'sine',0,750)
        break
      }
      case 'splash':note(250,.3,.2,'noise',0,4800);break
      case 'flame':note(1900,.35,.28,'noise',0,140);note(120,.25,.06,'triangle',0,50);break
      case 'clang':note(1320,.12,.05,'triangle',0,300);break
      case 'pop':note(1560,.19,.16,'sine',0,145);chime([2093,1568,1175],.034,.058);break
      case 'wreck':note(2200,.38,.38,'noise',0,175);chime([335,238,172],.065,.13);break
      case 'hit':
        note(240,.4,.24,'triangle',0,36);note(3000,.28,.48,'noise',0,85)
        note(400,.14,.092,'sawtooth',.015,54);note(185,.22,.064,'square',.12,49)
        break
      case 'land':note(580,.11,.15,'noise',0,85);note(118,.085,.064,'sine',0,46);break
      case 'ending':chime([784,784],.14,.047);break
      case 'exit':chime([880,659,523],.05);break
      case 'flip':note(p.invert?330:990,.17,.1,'triangle',0,p.invert?990:330);break
      case 'spring':note(98,.25,.13,'triangle',0,760);note(440,.12,.07,'sine',.12,260);break
      case 'jump':note(82,.2,.1,'triangle',0,330);break
      case 'flap':note(1300,.16,.17,'noise',0,190);break
      case 'end':jet.gain.cancelScheduledValues(t);jet.gain.setTargetAtTime(0,t,.01);chime([392,494,587,784],.11,.1);break
    }
  }
  function events(was,p,t,before,track){
    if(t<0&&Math.ceil(t/60)!==Math.ceil(before/60))note(440,.18,.06,'square')
    if(t>=0&&before<0)note(880,.38,.07)
    if(before<0||follow!==p.id){rocket=-1;follow=p.id}
    if(t<0)return
    if(t-before>15){
      if(p.shot&&(was.shot?.at!==p.shot.at||shotPhase(was,before)!==shotPhase(p,t)))cue(shotPhase(p,t),p)
      return
    }
    const e=eventAt(track,t)
    if(!p.shot){
      if(e&&before<e.start-180)note(450,.4,.06,'triangle',0,900)
      if((e&&t>=e.start&&before<e.start)||(t>=finale&&before<finale))cue('power')
      if(t>=END-600&&Math.floor(t/60)!==Math.floor(before/60))note(t>=END-180?1300:920,.16,.06)
    }
    for(const key of signals(was,p,t,before))cue(key,p)
    for(let i=p.passed;track.hazards[i]?.x<p.x+48;i++){
      const a=track.hazards[i]
      if(!missile(a)||a.x<p.x||p.shot)continue
      const type=flight(a,track.mode)
      if(type==='dud')continue
      const lock=lockDistance(a,track.mode)
      if(a.x>rocket){
        rocket=a.x;note(760,.1,.036,'square')
      }
      for(const [d,hz] of [[lock+4,920],[lock,1210],[3,0]]){
        if(a.x-was.x<=d||a.x-p.x>d)continue
        if(hz)note(hz,.11,.036,'square')
        else if(ctx&&enabled&&globalThis.LANcadeAudio?.effects!==false&&ctx.createStereoPanner){
          const pan=ctx.createStereoPanner()
          pan.pan.setValueAtTime(.9,ctx.currentTime)
          pan.pan.linearRampToValueAtTime(-.9,ctx.currentTime+.2)
          pan.connect(bus)
          note(4300,.23,.14,'noise',0,300,pan)
          setTimeout(()=>pan.disconnect(),400)
        }else note(4300,.23,.14,'noise',0,300)
      }
    }
  }
  function play(t,p){
    if(t<0||!ctx||!enabled)return
    const thrust=p.down&&!p.ride
    const drive=p.ride===1,charging=p.ride===2&&p.down
    const pitch=drive?72+20*Math.sin(t*.34)+(p.y?45:0):charging?85+p.charge*7:98+p.vy
    engine.frequency.setTargetAtTime(pitch,ctx.currentTime,.045)
    jet.gain.setTargetAtTime(thrust ? .063 : drive||charging ? .038 : 0,ctx.currentTime,.028)
    const beat=t<finale?Math.floor(t/12):finale/12+Math.floor((t-finale)/10)
    if(last===beat)return
    last=beat
    if(!music||globalThis.LANcadeAudio?.music===false)return
    const song=(hz,len,v,type='triangle',delay=0,to=hz)=>note(hz,len,v,type,delay,to,musicBus)
    const l=level(t),i=beat%16
    const root=[110,98,130.81,146.83][l]*[1,.75,.891,1.123][Math.floor(beat/16)%4]
    const melody=[[0,7,9,12,16,12,9,7],[0,3,7,10,7,3,12,10],[0,7,14,16,19,16,14,7],[0,12,7,15,12,19,17,7]][l]
    if(i%2===0||l===3)song(root*2**(melody[(beat+(beat>>4))%8]/12)*2,.17,.025,['square','sawtooth','sine','square'][l])
    if(i%4!==3)song(root*(i%4?1: .5),.18,.09)
    if(i%4===0)song(120,.14,.12,'sine',0,32)
    if(i%4===2||t>END-600)song(2700,.043,.012,'square',0,730)
  }
  function quiet(){
    if(jet)jet.gain.setTargetAtTime(0,ctx.currentTime,.018)
  }
  return {unlock,cue,events,play,quiet,set(on,song){enabled=on;music=song;if(bus)bus.gain.value=on?1:0},close(){ctx?.close()}}
}
