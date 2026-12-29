import {packs,cupFor,tracks,BRAKE} from './track-core.js'
import {scale} from './physics.js'
import {terrainSounds} from './terrain-sounds.js'
import {engineFamily,passSound,traffic} from './rival-audio.js'
import {soundDriver} from './drivers.js'
import {circuitContact,circuitDriver,circuitTire,circuitWall} from './gba-surfaces.js'
import {fallVoices,panelVoices,themes,repeats} from './gba-materials.js'

// Transport only room state. Every guest mixes the selected pack and the followed kart locally.
// kart-apu.asm Resist_area_sound, indexed by ($40 + resist_status).
// The dust sprite table has more entries than the sound table.
const resistSounds={80:'bridge',84:'gravel',86:'gravel',88:'snow',90:'grass',92:'wetroad',94:'wetroad'}
export function tyreSound(p,theme){
  if(p.rocket||p.crush||p.finish!=null)return
  if(p.moleTicks&&!p.rescue)return 'mole'
  if(p.rescue){
    if(p.fall&&p.fall.duration+1-p.rescue>=p.fall.wait)return 'lift'
    if(p.fall?.water)return 'submerge'
    return
  }
  if(p.water>0)return 'submerge'
  if(p.water||p.waterExit||p.air||p.rampZ)return
  if(p.skidSpin||p.fishSpin||p.banana||p.impact&&p.wallSpin||p.bump&&p.kartSpin)return 'groundspin'
  // The short bumps at the seams of the planks should not restart the loop.
  if(p.skipV!=null&&theme!==0||!(p.v>=256*scale))return
  if(p.puddle)return 'wetroad'
  if(resistSounds[p.material])return resistSounds[p.material]
  // Keep the requested audible dirt on Choco Island even on its firm lane.
  if(theme===3&&p.material===76)return 'gravel'
  // Check_smoke_slip sets bit 2 at $0c00 of drift_pose, not drift_angle.
  const slip=p.drift||p.skid&&Math.abs(p.lean||0)>=0xc00||p.pipePush||p.impact>8
  // The modern steering rack turns on grippy planks before the physics
  // model reports a skid. Ignore tiny corrections and steering at rest.
  if(theme===0&&(slip||Math.abs(p.rack)>=256&&p.lastSteer))return 'woodskid'
  if(slip)return theme===6?'castleskid':'roadskid'
  if(p.held&BRAKE)return 'brake'
}

// Car.asm bound_sounds ($3f,$40,$41,$41) and Hit.asm sound_my_dokan
// ($43). Two commands are already in every pack under other names.
const wallSounds=['wall','woodwall','item','item']
export function kartAudio({lobby=true,terrainAssets}={}){
  const terrain=Object.fromEntries(Object.entries(terrainSounds).map(([key,{file,command,loopStart=0,loopEnd=command>255?1.2:0}])=>
    [key,{url:terrainAssets?.get(file)??'./'+file+'.ogg',loopStart,loopEnd}]))
  let ctx,bus,bank,state,focus,listener,last,preview,muted=false,marker='',resultTimer,finalTimer,lastFinalTick=-1
  // Camera changes reset the mixer, but a finish cue belongs to the whole heat.
  const localCore=!lobby
  let stompVoice=0,lastPass=-Infinity,lastStrike=-Infinity
  let flagRound=null,whistleRound=null,contact=null
  const files=new Map(),voices=new Map()
  const $=id=>document.getElementById(id)
  const isMenu=()=>['garage','courses','inventory'].some(id=>$(id)?.open)
  function load(clip){
    if(!files.has(clip.url)){
      const buffer=fetch(clip.url).then(res=>{
        if(!res.ok)throw Error('Kart95 audio '+res.status)
        return res.arrayBuffer()
      }).then(data=>ctx.decodeAudioData(data)).catch(err=>{
        files.delete(clip.url)
        console.warn(err)
      })
      files.set(clip.url,buffer)
      if(files.size>40)files.delete(files.keys().next().value)
    }
    return files.get(clip.url)
  }
  function stop(slot){
    const v=voices.get(slot)
    if(!v)return
    voices.delete(slot)
    if(v.node){
      const t=ctx.currentTime
      v.level.gain.setTargetAtTime(0,t,.009)
      v.node.stop(t+.04)
    }
  }
  function breeze(amount){
    if(globalThis.LANcadeAudio?.effects===false)return
    if(!amount||!ctx.createBuffer||!ctx.createBiquadFilter){stop('wind');return}
    if(!voices.has('wind')){
      const node=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain()
      node.buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
      const samples=node.buffer.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
      filter.type='lowpass';node.loop=true;level.gain.value=0
      node.connect(filter).connect(level).connect(bus)
      node.onended=()=>{node.disconnect();filter.disconnect();level.disconnect()}
      voices.set('wind',{node,level,filter});node.start()
    }
    const {filter,level}=voices.get('wind')
    filter.frequency.setTargetAtTime(460+amount*1150,ctx.currentTime,.12)
    level.gain.setTargetAtTime(.105*amount,ctx.currentTime,.1)
  }
  function reset(){
    clearTimeout(resultTimer);clearTimeout(finalTimer);finalTimer=null
    for(const slot of voices.keys())stop(slot)
    marker='';last=null;lastFinalTick=-1;contact=null;lastPass=lastStrike=-Infinity
  }
  function play(slot,key,gain=1,rate=1,repeat=false,event,elapsed=0,pan){
    if(globalThis.LANcadeAudio?.[slot==='music'?'music':'effects']===false)return
    const clip=key==='horn'?{url:'./super-horn.wav'}:key==='fireball'?{url:'./fire-flower.ogg'}:terrain[key]??bank?.[key]??(key?.startsWith('dx')?packs.find(p=>p.id==='deluxe')?.audio?.[key]:null)
    if(!ctx||muted||!clip)return
    const old=voices.get(slot)
    if(repeat&&old?.url===clip.url&&(event==null||old.event===event)){
      Object.assign(old,{rate,gain,pan})
      if(old.node){
        old.stereo?.pan.setTargetAtTime(pan,ctx.currentTime,.035)
        old.node.playbackRate.setTargetAtTime(rate,ctx.currentTime,.045)
        old.level.gain.setTargetAtTime(gain,ctx.currentTime,.02)
      }
      return
    }
    stop(slot)
    const voice={url:clip.url,event,rate,gain,pan,requested:ctx.currentTime}
    voices.set(slot,voice)
    load(clip).then(buffer=>{
      if(voices.get(slot)!==voice)return
      if(!buffer){voices.delete(slot);return}
      const node=voice.node=ctx.createBufferSource(),level=voice.level=ctx.createGain()
      node.buffer=buffer
      if(clip.loopEnd){
        node.loop=true;node.loopStart=clip.loopStart;node.loopEnd=Math.min(buffer.duration,clip.loopEnd)
      }
      node.playbackRate.value=voice.rate;level.gain.value=voice.gain
      node.connect(level)
      if(voice.pan!=null&&ctx.createStereoPanner){
        voice.stereo=ctx.createStereoPanner()
        voice.stereo.pan.value=voice.pan
        level.connect(voice.stereo)
        voice.stereo.connect(bus)
      }else level.connect(bus)
      node.onended=()=>{
        node.disconnect();level.disconnect();voice.stereo?.disconnect()
        if(voices.get(slot)===voice)voices.delete(slot)
      }
      // Joining or unmuting mid-star should not replay its opening.
      const time=ctx.currentTime
      const age=event==null?0:elapsed+Math.max(0,time-voice.requested)
      let offset=Math.max(0,age)*rate
      if(node.loop&&offset>=node.loopEnd&&node.loopEnd>node.loopStart){
        offset=node.loopStart+(offset-node.loopStart)%(node.loopEnd-node.loopStart)
      }
      node.start(time+Math.max(0,-age),offset)
    })
  }
  const cue=(key,gain=.7,rate=1)=>play('fx-'+key,key,gain,rate)
  const song=(name,rate=1)=>play('music',name,.68,rate,true)
  function update(s,p,local=p){
    listener=local
    mix(s,p)
    if(!s||s.phase==='lobby'){whistleRound=null;return}
    // Play $68 after a possible mixer reset, even on the first frame of
    // the victory camera. A spectator change is never a new crossing.
    if(!ctx||muted||!bank||!local||local.bot!=null||local.dnf||local.eliminated||
      s.cutAt||s.settings.mode==='arena'||local.finish==null||local.finishTick==null||
      s.tick<local.finishTick||s.tick-local.finishTick>10||whistleRound===s.round)return
    whistleRound=s.round
    cue('finish',.85)
  }
  function mix(s,p){
    const before=state,stateTick=state?.tick??-1
    // The local core passes live references. Preserve the previous
    // positions and event counters just like two separate LAN snapshots.
    state=localCore&&s?.players?{...s,players:s.players.map(q=>({...q}))}:s
    focus=p
    if(!s){reset();bank=null;flagRound=null;return}
    if(s.phase==='lobby')flagRound=null
    const lobby=s.phase==='lobby'||s.ballot?.raceNumber===1,track=tracks[s.settings.track]
    const id=lobby&&preview&&$('courses').open?preview:cupFor(s.settings.track).pack
    const audio=packs.find(pack=>pack.id===id)?.audio
    if(bank!==audio){reset();bank=audio}
    if(!ctx||!bank||muted)return
    if(lobby){
      if(marker!=='lobby'){reset();marker='lobby'}
      if(window.lancadeRoomMusic===false)stop('music')
      else song(isMenu()?'menu':'title')
      return
    }
    if(!p)return
    if(p.duelAge!=null){
      // $0E18 selects the winner's theme on both consoles. Do not
      // restart it when the room switches to the results presentation.
      const key='duel'+s.round
      if(marker!==key){
        reset();marker=key
        const winner=soundDriver(p.winnerDriver)
        const onset=id==='horizons'&&winner===4?6:4
        play('music','rank'+winner,.72,1,false,s.tick-p.duelAge,(p.duelAge-onset)/60)
        resultTimer=setTimeout(()=>song('podium'),Math.max(0,10800-p.duelAge*1000/60))
      }
      return
    }
    if(s.phase==='finished'&&s.report?.elapsed<0){
      // A late packet must not restart the reel music over the podium.
      if(marker==='result'+s.round)return
      const key='reel'+s.round
      if(marker!==key){
        if(flagRound!==s.round){
          reset()
          cue('checkered',.65)
          flagRound=s.round
        }else if(marker==='run'+s.round)reset()
        marker=key
      }
      return
    }
    if((p.gpAge!=null||p.winAge!=null)&&s.phase==='running'&&!s.next&&bank.checkered){
      const age=p.gpAge??p.winAge
      // $0E18 changes on the line. In the 32 GP recordings the trimmed
      // song matches the console mix best 67–69 steps after that.
      const key='cupFinish'+s.round+'-'+p.id
      if(marker!==key){
        if(!p.gpOut&&flagRound===s.round){
          if(marker==='run'+s.round)reset()
        }else{
          reset()
          play('music',p.gpOut?'defeat':'checkered',.72,1,false,s.tick-age,(age-68)/60)
          flagRound=s.round
        }
        marker=key
      }
      return
    }
    if(p.finishAge!=null&&s.phase==='running'&&bank.checkered){
      const markerId='flag'+s.round
      if(marker!==markerId){
        reset();marker=markerId
        const onset=id==='classic'?70:69
        if(flagRound!==s.round)play('music','checkered',.72,1,false,s.tick-p.finishAge,(p.finishAge-onset)/60)
        flagRound=s.round
      }
      return
    }
    if(s.phase==='finished'||s.next){
      const result='result'+s.round
      if(marker===result)return
      if(s.next&&p.gpOut&&marker==='cupFinish'+s.round+'-'+p.id){
        marker=result
        return
      }
      reset();marker=result
      const rank=p.rank||12
      const tune=s.settings.mode==='trial'?'trial':(p.gpOut??(rank>4))?'defeat':'rank'+soundDriver(p.driver)
      play('music',tune,.72)
      if(!s.next)resultTimer=setTimeout(()=>song(rank<=3?'podium':'loss'),10000)
      return
    }
    const signal=track.lightArt&&bank.startcup
    const gba=id==='super-circuit'&&track.music.startsWith('gba-')
    const singleLap=s.settings.laps===1&&!s.cutAt&&s.settings.mode!=='arena'
    if(marker!=='run'+s.round){
      reset();marker='run'+s.round
      for(const [key,clip] of Object.entries(terrain)){
        if((key==='woodskid'||key==='woodwall')&&track.theme!==0)continue
        if(key==='mole'&&track.objectType!==3)continue
        if(key.startsWith('stomp')&&![2,6].includes(track.objectType)&&!track.props?.some(o=>o[3]===129))continue
        load(clip)
      }
      for(const key of ['finish','feather','dirtjump','gravel','wetroad','submerge','splash','bridge','castleskid'])if(bank[key])load(bank[key])
      if(bank.star)load(bank.star)
      if(gba&&bank.final)load(bank.final)
      const opening=gba&&singleLap?bank[track.music+'-final']:bank[track.music]
      if(s.tick<0&&opening)load(opening)
      if(signal&&s.tick<60){
        // $0E18: GP uses command 3, the other modes command 2.
        // Onsets from the trimmed APU recordings relative to the first drive tick.
        const cup=s.settings.mode==='cup',extra=id==='horizons'
        const at=cup?(extra?-329:-330):s.settings.mode==='trial'?(extra?-142:-143):
          s.settings.mode==='arena'&&!extra?-143:extra?-138:-139
        play('fx-start',cup?'startcup':'start',.85,1,false,at,(s.tick-at)/60)
      }else if(s.tick< -100)cue('start',.85)
    }
    const previous=last?.id===p.id?last:null
    // One signal per crossing, including snapshots that skip the exact tick.
    if(s.cutAt&&before?.cutAt===s.cutAt&&stateTick<s.cutAt-300&&s.tick>=s.cutAt-300)cue('select',.73,1.35)
    if(!previous)lastPass=lastStrike=-Infinity
    last=p
    const modern=s.settings.preset&&s.settings.preset!=='snes'
    const finalRate=modern?1.18:1.14
    const final=!s.cutAt&&s.settings.laps>1&&p.lap===s.settings.laps-1
    if(s.tick>=0){
      // The reference console shares one music bus. In a LAN room the
      // soundtrack belongs to this driver, independently of camera focus.
      const personal=listener?.starAt==null?null:listener.starEnd!=null?
        {tick:listener.starEnd,active:false,delay:6}:{tick:listener.starAt,active:true,delay:5}
      const change=bank.star&&(localCore||!s.players?s.starMusic:personal)
      if(!signal||s.tick>=85||change?.active)stop('fx-start')
      const elapsed=change?(s.tick-change.tick-change.delay)/60:0
      if(gba){
        // MP2K raises sequencer tempo without pitching up the instruments.
        const lastLap=singleLap||final&&s.settings.mode!=='arena'
        const fast=track.music+'-final'
        if(previous&&p.lap>previous.lap&&p.lap<s.settings.laps&&!s.cutAt&&s.settings.mode!=='arena'){
          if(lastLap){
            lastFinalTick=s.tick
            if(bank[fast])load(bank[fast])
          }else if(bank.lap)cue('lap',.65)
        }
        // EU race timeline switches back to the course after 172 frames.
        const end=lastFinalTick+172
        if(lastLap&&lastFinalTick>=0&&s.tick<end){
          play('music','final',.8,1,true,lastFinalTick,(s.tick-lastFinalTick)/60)
        }else if(change?.active){
          play('music','star',.68,1,true,change.tick,elapsed)
        }else{
          const returning=change&&change.tick>lastFinalTick
          const resume=track.music+'-resume'
          const key=lastLap&&bank[fast]?fast:returning&&bank[resume]?resume:track.music
          const onset=returning?change.tick+(change.delay??0):lastLap&&lastFinalTick>=0?end:signal?85:0
          play('music',key,.68,1,true,onset,(s.tick-onset)/60)
        }
      }else if(change?.active){
        if(finalTimer){
          clearTimeout(finalTimer);finalTimer=null
          stop('fx-final')
        }
        play('music','star',.68,1,true,change.tick,elapsed)
      }else{
        if(previous&&p.lap>previous.lap&&final){
          lastFinalTick=s.tick
          stop('music');cue('final',.8)
          finalTimer=setTimeout(()=>{finalTimer=null;song(track.music,finalRate)},2050)
        }
        if(!finalTimer){
          // Subsequent updates keep this voice, even after its scheduled
          // start. A later final-lap jingle must still restart at zero.
          const returning=change&&change.tick>lastFinalTick
          // $0E18 switches to command 4 at +79, first audible at +85/86.
          const intro=signal&&!change&&!final&&lastFinalTick<0
          play('music',track.music,.68,final||singleLap?finalRate:1,true,returning?change.tick:intro?85:undefined,
            returning?elapsed:intro?(s.tick-85)/60:0)
        }
      }
    }
    const family=engineFamily(p)
    // Countdown and a bogged start can rev while road speed is still zero.
    const revs=Math.min(1,Math.max(0,((p.revs??256)-256)/(0x3000-256)))
    const speed=s.settings.speedFx&&!p.rescue?Math.max(0,Math.min(1,(p.v-14)/20)):0
    const pitch=.45+Math.max(p.v*.031,revs*.8)+speed*.09
    play('engine','motor'+family,p.rescue||gba&&p.water>0?0:.095+speed*.052,pitch,true)
    if(modern&&s.tick<0&&s.players?.length>1){
      play('grid','motor'+((family+1)%4),.054,.63+.12*Math.sin(s.tick*.11)+.16*Math.max(0,1+s.tick/100),true)
    }else stop('grid')
    breeze(speed)
    if(p.wrong&&s.tick>=0&&!p.rescue&&p.finish==null)play('warning','wrongway',.64,1,true)
    else stop('warning')
    const circuit=gba&&themes[track.id]!=null&&bank['floor-70']
    const floor=(song,gain=.65)=>cue('floor-'+song,gain)
    const wallKey=q=>circuit?'floor-'+(q.wallMaterial===132?124:circuitWall(track.id)):wallSounds[(q.wallMaterial&6)>>1]
    const {engine,events,pass,star}=traffic(s,p,before,previous,wallKey)
    if(star&&(!localCore||!s.starMusic?.active))play('rival-star','rivalStar',star.gain,1,true,star.seat,0,star.pan)
    else stop('rival-star')
    if(engine)play('rival','motor'+engine.family,engine.gain,engine.rate,true,undefined,0,engine.pan)
    else stop('rival')
    for(const [slot,fx] of events)play('near-'+slot,fx.key,fx.gain,1,false,undefined,0,fx.pan)
    const ground=tyreSound(p,track.theme)
    const tire=circuit&&!p.rescue&&!p.rocket&&!p.crush&&!p.moleTicks&&p.finish==null&&
      circuitTire(p,track.id,p.held&BRAKE,p.v/scale)
    if(!tire||!previous)contact=null
    if(tire){
      const current=circuitContact(contact,p,tire,s.tick)
      if(current!==contact)play('tyres','floor-'+tire,repeats[tire] ? .59 : .49)
      contact=current
    }else if(ground&&(!circuit||ground==='mole'||ground==='lift'||ground==='groundspin'&&!p.floorSpin)&&
             (terrain[ground]||bank[ground])){
      const gain=({grass:.68,gravel:p.material===76?.34:.75,wetroad:.58,submerge:.53,roadskid:.55,brake:.52,
        bridge:.48,woodskid:.56,castleskid:.42,groundspin:.68,lift:.64,mole:.66})[ground]??.33
      const fixed=ground==='submerge'||ground==='lift'||ground==='groundspin'||ground==='mole'
      play('tyres',ground,gain,fixed?1:.84+Math.min(p.v,36)*.012,true)
    }else stop('tyres')
    if(!previous||s.tick<0)return
    if(p.rescue&&!previous.rescue){
      if(p.fall?.lava)circuit?floor(139):cue('lava')
      else if(p.fall?.abyss)circuit?floor(fallVoices[circuitDriver(p)][p.mini?1:0]):cue('abyss')
    }
    const fired=key=>p[key]!=null&&p[key]!==previous[key]
    if(fired('coinPrize')||fired('coinPickup')||p.coins>previous.coins)cue('coin')
    if(p.coinPrize!=null&&s.tick>=p.coinPrize+8&&(stateTick<p.coinPrize+8))play('coin-2','coin',.7)
    if(fired('groundPickup'))cue('slotend',.48)
    if(fired('panelHit')||p.pending&&!previous.pending)cue('item')
    const reserveDone=fired('reserveRouletteAt')&&!p.moleTicks
    if(reserveDone)cue('slotend')
    if(p.roll>0&&!p.moleTicks)play('roulette','roulette',.48,1,true)
    else{
      stop('roulette')
      if((previous.roll>0||fired('rouletteAt'))&&!p.moleTicks){if(!reserveDone)cue('slotend')}
      else if(p.item!==previous.item&&p.item)cue('select')
    }
    if(fired('hornShot'))cue('horn',.84)
    else if(s.players){
      let gain=0
      for(const q of s.players)if(q!==p&&q.hornShot>stateTick&&q.hornShot<=s.tick)
        gain=Math.max(gain,.7*(1-Math.hypot(p.x-q.x,p.y-q.y)/40))
      if(gain>0)cue('horn',gain)
    }
    // The cartridge queues the projectile sound three ticks after launch.
    // Test the interval, because a LAN snapshot can skip the exact frame.
    for(const key of ['yellowShot','dxThrow']){
      const when=p[key]+3
      if(stateTick<when&&s.tick>=when)cue('dxshell',.79)
    }
    if(fired('barrelIn'))cue('land',.68)
    if(fired('barrelOut'))cue('dxbarrel',.8)
    if(fired('dxBoom'))cue('dxboom',.84)
    if(fired('dxClash'))cue('dxclash',.74)
    if(fired('dxSwat'))cue('dxswat',.74)
    if(fired('dxFlame'))cue('dxflame',.8)
    if(fired('powShot'))cue('dxpow',.75)
    if(p.deluxeItems){
      for(const [threshold,key] of [[121,'dxpow2'],[61,'dxpow1'],[1,'spin']]){
        const when=p.powShot+180-threshold
        if(stateTick<when&&s.tick>=when||previous.pow>=threshold&&!(p.pow>=threshold))cue(key,.72)
      }
    }
    if(fired('tailShot'))cue('dxtail',.73)
    else if(fired('balloonShot'))cue('dxballoon',.69)
    else if(fired('fireShot')&&!fired('dxThrow'))cue('fireball',.72)
    else if(!p.feather&&p.ammo<previous.ammo&&![15,19,20,27,29,30,31].includes(previous.item)&&
      !(p.deluxeItems&&[9,10,12,14,25].includes(previous.item)))cue('throw',.48)
    if(fired('wallHit'))play('wall-hit',wallKey(p),.78)
    if(circuit&&fired('floorCue'))floor(p.floorSound)
    if(circuit&&themes[track.id]===8&&p.water>=137&&previous.water<137)floor(182)
    // Crash_pole itself has no dedicated command. Use the existing
    // hard impact or enemy hit from the current pack, once per snapshot.
    if(p.poleTick>stateTick&&p.poleTick<=s.tick)cue(p.poleSound,.83)
    else for(const q of s.players||[]){
      if(q.n===p.n||!(q.poleTick>stateTick&&q.poleTick<=s.tick))continue
      const gain=.6*(1-Math.hypot(q.x-p.x,q.y-p.y)/45)
      if(gain>0)cue(q.poleSound,gain)
    }
    // The three samples already encode distance. Keep their transients
    // above the engine and allow consecutive landings to overlap.
    if(p.stompTick>stateTick&&p.stompTick<=s.tick&&p.stompSound){
      play('stomp-'+(stompVoice++%3),p.stompSound,2.1)
    }
    if(fired('propHit'))play('enemy-hit','kartcpu',.77)
    if(fired('blockHit'))play('defense','shellhit',.78)
    if(fired('pipeHit'))play('prop-hit','shell',.78)
    if(fired('kartHit')&&p.kartHit!==p.propContact)play('kart-hit',p.kartSound,.84)
    if(circuit&&p.grabTicks&&!previous.grabTicks)floor(162)
    if(fired('itemHit')){
      stop('strike')
      play('item-hit',p.hitSound,.88)
    }
    else if(p.spin>previous.spin&&ground!=='groundspin'&&!p.floorSpin)cue('spin')
    const lifted=q=>q.fall?.water&&q.fall.duration&&q.fall.duration+1-q.rescue>=q.fall.wait-27
    const emerging=lifted(p)&&!lifted(previous)||p.waterExit&&!previous.waterExit||previous.water>0&&!p.water&&!p.rescue
    const plunging=p.water>0&&!(previous.water>0)||p.water<0&&!previous.water
    const landing=fired('landingCount')||!p.air&&!p.rescue&&(previous.air||previous.skipV!=null&&p.skipV==null)
    const wet=fired('landingCount')?p.wetLanding:p.material===92||p.material===94||p.puddle
    if(circuit){
      if(p.water>0&&!(previous.water>0))floor(138)
      else if(landing&&!p.water&&!(p.floorTile&32))floor(159,.45)
    }else if(emerging||plunging||landing&&wet)cue('splash',emerging?.58:.76,emerging?1.18:1)
    else if(landing)cue('land',.45)
    if(circuit&&previous.grabTicks&&!p.grabTicks&&p.pitFlip)floor(381)
    else if(p.feather&&!p.balloonFlight&&!previous.feather)cue('feather',.75)
    else if(circuit&&fired('takeoffCount')){
      const song={dirtjump:155,jump:157,dashjump:158}[p.takeoffSound]
      if(song)floor(song)
      else if(p.takeoffSound!=='seam')cue(p.takeoffSound,.65)
    }
    else if(fired('takeoffCount'))cue(p.takeoffSound,.65)
    else if(p.lowRamp&&!previous.lowRamp)cue('dirtjump',.65)
    else if(p.air>previous.air&&!p.lowRamp&&!p.feather&&!p.barrel)cue(p.launch&&p.boost?'dashjump':'jump',.48)
    if(p.spark>previous.spark&&s.settings.driftSounds!==false){
      if(s.settings.driftSounds){
        cue(['','move','select','slotend'][p.spark],.68,[1,1.18,1.38,1.62][p.spark])
        if(p.spark===3)cue('coin',.3,1.5)
      }else cue('move',.85,1+p.spark*.26)
    }
    if(s.tick>=0&&previous&&stateTick<0&&p.startLevel)cue('select',.75,.72+p.startLevel*.26)
    if(circuit&&fired('floorBoost')){
      floor(125,.8)
      floor(panelVoices[circuitDriver(p)][p.mini?1:0],.52)
    }else if(p.turbo>previous.turbo||p.boost>previous.boost+5)cue('boost',.85)
    if(fired('strike')){
      // Prioritise personal damage. Bundle successive hits within 120 ms.
      if(!fired('itemHit')&&p.strike-lastStrike>=8&&(p.itemHit==null||p.strike-p.itemHit>=6)){
        play('strike',p.strikeSound,.42,1.35)
        lastStrike=p.strike
      }
    }
    else if(p.hits>previous.hits&&!fired('kartHit'))cue('shell')
    const gained=modern?fired('passAt'):p.rank<previous.rank
    if((gained||pass)&&s.tick-lastPass>24){
      play('rank-change',gained?passSound(p):pass,.73)
      lastPass=s.tick
    }
    if(!p.mini&&previous.mini)cue('grow',.45)
  }
  function unlock(context){
    if(!ctx){
      ctx=context;bus=ctx.createGain();bus.gain.value=.85;bus.connect(ctx.destination)
      update(state,focus,listener)
    }
  }
  function mute(value){
    muted=value
    if(muted)reset()
    else update(state,focus,listener)
  }
  if(lobby)window.addEventListener('lancaderoommusic',()=>update(state,focus,listener))
  if(!lobby)return {update,unlock,mute,reset,get active(){return !!bank}}
  $('pack').addEventListener('change',()=>{
    preview=$('pack').value;update(state,focus,listener);cue('select')
  })
  for(const name of ['courses','inventory','garage']){
    $(name).addEventListener('close',()=>{preview=null;update(state,focus,listener)})
  }
  document.addEventListener('click',e=>{
    if(state?.phase!=='lobby'||!e.target.closest('button'))return
    update(state,focus,listener)
    cue(e.target.closest('[data-cmd=close]')?'back':'select',.6)
  })
  document.addEventListener('focusin',e=>{
    if(e.target.matches('dialog button'))cue('move',.43)
  })
  return {update,unlock,mute,reset,get active(){return !!bank}}
}
