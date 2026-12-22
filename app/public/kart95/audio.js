import {packs,cupFor,tracks,soundDriver} from './track.js'

// Transport only room state. Every guest mixes the selected pack and the followed kart locally.
export function kartAudio(){
  let ctx,bus,bank,state,focus,last,preview,muted=false,marker='',resultTimer,finalTimer,lastFinalTick=-1
  const files=new Map(),voices=new Map()
  const $=id=>document.getElementById(id)
  const isMenu=()=>['garage','courses','inventory'].some(id=>$(id).open)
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
      if(files.size>24)files.delete(files.keys().next().value)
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
  function reset(){
    clearTimeout(resultTimer);clearTimeout(finalTimer);finalTimer=null
    for(const slot of voices.keys())stop(slot)
    marker='';last=null;lastFinalTick=-1
  }
  function play(slot,key,gain=1,rate=1,repeat=false,event,elapsed=0){
    const clip=bank?.[key]
    if(!ctx||muted||!clip)return
    const old=voices.get(slot)
    if(repeat&&old?.url===clip.url&&(event==null||old.event===event)){
      if(old.node){
        old.node.playbackRate.setTargetAtTime(rate,ctx.currentTime,.045)
        old.level.gain.setTargetAtTime(gain,ctx.currentTime,.02)
      }
      return
    }
    stop(slot)
    const voice={url:clip.url,event,requested:ctx.currentTime}
    voices.set(slot,voice)
    load(clip).then(buffer=>{
      if(voices.get(slot)!==voice)return
      if(!buffer){voices.delete(slot);return}
      const node=voice.node=ctx.createBufferSource(),level=voice.level=ctx.createGain()
      node.buffer=buffer
      if(clip.loopEnd){
        node.loop=true;node.loopStart=clip.loopStart;node.loopEnd=Math.min(buffer.duration,clip.loopEnd)
      }
      node.playbackRate.value=rate;level.gain.value=gain
      node.connect(level).connect(bus)
      node.onended=()=>{
        node.disconnect();level.disconnect()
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
  function update(s,p){
    state=s;focus=p
    if(!s){reset();bank=null;return}
    const lobby=s.phase==='lobby',track=tracks[s.settings.track]
    const id=lobby&&preview&&$('courses').open?preview:cupFor(s.settings.track).pack
    const audio=packs.find(pack=>pack.id===id)?.audio
    if(bank!==audio){reset();bank=audio}
    if(!ctx||!bank||muted)return
    if(lobby){
      if(marker!=='lobby'){reset();marker='lobby'}
      song(isMenu()?'menu':'title')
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
    if(p.gpAge!=null&&s.phase==='running'&&!s.next&&bank.checkered){
      // $0E18 changes on the line. In the 32 GP recordings the trimmed
      // song matches the console mix best 67–69 steps after that.
      const key='cupFinish'+s.round+'-'+p.id
      if(marker!==key){
        reset();marker=key
        play('music',p.gpOut?'defeat':'checkered',.72,1,false,s.tick-p.gpAge,(p.gpAge-68)/60)
      }
      return
    }
    if(p.finishAge!=null&&s.phase==='running'&&bank.checkered){
      const markerId='flag'+s.round
      if(marker!==markerId){
        reset();marker=markerId
        const onset=id==='classic'?70:69
        play('music','checkered',.72,1,false,s.tick-p.finishAge,(p.finishAge-onset)/60)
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
    if(marker!=='run'+s.round){
      reset();marker='run'+s.round
      if(bank.star)load(bank.star)
      if(s.tick<0&&bank[track.music])load(bank[track.music])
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
    last=p
    const final=s.settings.laps>1&&p.lap===s.settings.laps-1
    if(s.tick>=0){
      if(!signal||s.tick>=85||s.starMusic?.active)stop('fx-start')
      // SNES $0E18: command 8 is shared by both players. Command 4
      // starts the arena theme from the beginning after the last star.
      const change=bank.star&&s.starMusic
      const elapsed=change?(s.tick-change.tick-change.delay)/60:0
      if(change?.active){
        if(finalTimer){
          clearTimeout(finalTimer);finalTimer=null
          stop('fx-final')
        }
        play('music','star',.68,1,true,change.tick,elapsed)
      }else{
        if(previous&&p.lap>previous.lap&&final){
          lastFinalTick=s.tick
          stop('music');cue('final',.8)
          finalTimer=setTimeout(()=>{finalTimer=null;song(track.music,1.14)},2050)
        }
        if(!finalTimer){
          // Subsequent updates keep this voice, even after its scheduled
          // start. A later final-lap jingle must still restart at zero.
          const returning=change&&change.tick>lastFinalTick
          // $0E18 switches to command 4 at +79, first audible at +85/86.
          const intro=signal&&!change&&!final&&lastFinalTick<0
          play('music',track.music,.68,final?1.14:1,true,returning?change.tick:intro?85:undefined,
            returning?elapsed:intro?(s.tick-85)/60:0)
        }
      }
    }
    const family=[0,2,1,3,0,2,1,3][soundDriver(p.driver)]
    // Countdown and a bogged start can rev while road speed is still zero.
    const revs=Math.min(1,Math.max(0,((p.revs??256)-256)/(0x3000-256)))
    const pitch=.45+Math.max(p.v*.031,revs*.8)
    play('engine','motor'+family,p.rescue?0:.095,pitch,true)
    if(p.drift&&!p.air&&p.v>7)play('tyres','skid',.115,.86+p.v*.009,true)
    else stop('tyres')
    if(!previous||s.tick<0)return
    if(p.rescue&&!previous.rescue){
      if(p.fall?.lava)cue('lava')
      else if(p.fall?.abyss)cue('abyss')
    }
    if(p.coins>previous.coins)cue('coin')
    if(p.pending&&!previous.pending)cue('item')
    if(p.item!==previous.item&&p.item)cue('select')
    if(p.ammo<previous.ammo&&previous.item!==19)cue('throw',.48)
    if(p.spin>previous.spin)cue('spin')
    else if(previous.v-p.v>6&&!p.rescue)cue('wall')
    if(p.air>previous.air)cue('jump',.48)
    if(!p.air&&previous.air)cue('land',.45)
    if(p.spark>previous.spark)cue('move',.85,1+p.spark*.26)
    if(p.turbo>previous.turbo||p.boost>previous.boost+5)cue('boost',.85)
    if(p.hits>previous.hits)cue('shell')
    if(p.rank<previous.rank)cue('pass',.4)
    if(!p.mini&&previous.mini)cue('grow',.45)
    if(p.finish&&!previous.finish)cue('finish')
  }
  function unlock(context){
    if(!ctx){
      ctx=context;bus=ctx.createGain();bus.gain.value=.85;bus.connect(ctx.destination)
      update(state,focus)
    }
  }
  function mute(value){
    muted=value
    if(muted)reset()
    else update(state,focus)
  }
  $('pack').addEventListener('change',()=>{
    preview=$('pack').value;update(state,focus);cue('select')
  })
  for(const name of ['courses','inventory','garage']){
    $(name).addEventListener('close',()=>{preview=null;update(state,focus)})
  }
  document.addEventListener('click',e=>{
    if(state?.phase!=='lobby'||!e.target.closest('button'))return
    update(state,focus)
    cue(e.target.closest('[data-cmd=close]')?'back':'select',.6)
  })
  document.addEventListener('focusin',e=>{
    if(e.target.matches('dialog button'))cue('move',.43)
  })
  return {update,unlock,mute,reset,get active(){return !!bank}}
}
