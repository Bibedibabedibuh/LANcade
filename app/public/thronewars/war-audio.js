import {castleAudio} from '../castle/audio.js'
import {score,battleMusic} from '../castle/music.js'
import {attackCue,AttackWarnings} from '../castle/combat.js'
import {constructionCue} from '../castle/construction.js'
import {construction,spells,selection} from '../castle/samples.js'
import {troops,waveTicks} from './kingdoms.js'

// Match the six champions to the available Carnage voice and spell banks.
const voices=[0,1,5,3,2,4]
const powers=[spells[1][2],spells[1][1],spells[5][1],spells[3][1],spells[2][2],spells[3][0]]
const position=u=>({x:u[3],y:u[4]})
const deathGroup={0:'human',2:'warlock',3:'human',4:'guard',6:'orc',9:'ogre',10:'troll',31:'mage',40:'siege',41:'siege'}
const plotSounds={stable:'stables',barr:'hchant',invent:'inventor',black:'smith',lmill:'lumbmill'}
function buildings(p,{tick,forts}){
  const sites=p.plots.flatMap((b,id)=>b?[{id,owner:p.id,level:b.level,time:Math.max(0,b.ready-tick)/10}]:[])
  const home=forts.find(f=>f.id===p.castle),shop=home?.shop
  if(shop?.builder===p.id)sites.push({id:'shop',owner:p.id,level:1,time:Math.max(0,shop.ready-tick)/10})
  if(home?.hp)sites.push({id:'fort',owner:p.id,level:home.level,time:home.expansion?(home.expansion.ready-tick)/10:0})
  return sites
}

export function warSounds(audio){
  let warnings=new AttackWarnings()
  function frame(old,state,room,view){
    const side=room.side,p=state.players[side],prev=old?.players[side]
    const field=view.scene
    if(!old||old.tick>state.tick){
      warnings=new AttackWarnings()
      if(!state.tick)audio.play('hcapture',.44)
      return
    }
    if(old.order||state.tick===old.tick)return
    if(!state.order&&Math.floor(old.tick/waveTicks)!==Math.floor(state.tick/waveTicks))audio.play('ocapture',.44)
    const home=view.byId.get(p.castle)
    for(const f of state.forts){
      const last=old.forts.find(b=>b.id===f.id)
      if(!f.hp&&last?.hp)audio.play('bldexpl1',.46,f.id===p.castle?null:view.byId.get(f.id),field)
      if(f.shield>last?.shield)audio.play('unhlyarm',.4,view.byId.get(f.id),field)
    }
    const units=new Map(state.units.map(u=>[u[0],u])),before=new Map(old.units.map(u=>[u[0],u]))
    for(const [type,id,x,y] of state.cues??[]){
      if(type==='impact'){
        audio.play(attackCue({type:'impact',projectile:id}).sound,.22,{x,y},field)
        continue
      }
      if(type==='defend'){audio.play('bowfire',.24,view.byId.get(id),field);continue}
      const u=units.get(id)??before.get(id)
      if(!u)continue
      const pos=position(u),hero=u[10]===5
      if(type==='fallen'){
        const group=deathGroup[u[2]]??(state.players[u[1]].race?'orc':'human')
        audio.play(hero?'heroDeath':'death',.34,pos,field,0,.32,[group,0])
      }else if(type==='support')audio.play(u[2]===31?'heal':'haste',.33,pos,field)
      else if(type==='strike'){
        const row=u[2],cue=hero?['sword','icestorm','spell','punch','dethcoil','axe'][u[15]]:
          ({0:'sword',3:'sword',4:'bowfire',6:'sword',9:'punch',10:'axe',2:'touchdrk',31:'spell',40:'catapult',41:'catapult'})[row]
        audio.play(cue,.24,pos,field)
      }
    }
    for(const [id,u] of units)if(u[10]===5){
      const last=before.get(id)
      if(u[16]>state.tick&&u[16]>(last?.[16]??0))audio.play(powers[u[15]],.45,position(u),field)
      if(u[11]>last?.[11])audio.play('hrescue',.34,position(u),field,0,2)
    }
    if(room.watch||state.order||!prev?.plots)return
    const health=s=>s.forts.find(f=>f.id===p.castle).hp
    const cue=health(state)&&constructionCue(buildings(prev,old),buildings(p,state),side)
    if(cue?.kind==='done')audio.announce(cue.site.level>1?'hwrkdone':'pswrkdon')
    else if(cue)audio.play(construction[cue.kind],.4)
    if(p.firstTrained&&!prev.firstTrained&&globalThis.lcPersonal?.firstWave!==false)audio.play('hcapture',.32)
    if(p.cooldowns.courier>prev.cooldowns.courier||p.cooldowns.rush>prev.cooldowns.rush)audio.play('haste')
    if(p.cooldowns.exhaust>prev.cooldowns.exhaust)audio.play('slow')
    if(p.treasure&&p.treasure.tick!==prev.treasure?.tick)audio.play('hrescue',.4)
    if(p.hero?.id&&!prev.hero?.id)audio.play('heal')
    if(prev.hero&&p.hero?.inventory.some((v,i)=>v!==prev.hero.inventory[i]))audio.play('spell')
    const h=units.get(p.hero?.id),last=before.get(p.hero?.id)
    const hero=h?{...position(h),id:h[0],hp:h[8]}:{...home,dead:true}
    const help=warnings.update({hp:health(old),heroes:last?[{id:last[0],hp:last[8]}]:[]},{hp:health(state)},hero,home,state.tick)
    if(help)audio.announce(help)
  }
  return {frame}
}

export function gameAudio(){
  let ctx,audio,music,sounds,muted=false,phase='throneSetup'
  function change(next){
    if(phase===next)return
    phase=next
    music?.change(next)
  }
  function unlock(){
    if(!ctx){
      ctx=new AudioContext()
      audio=castleAudio(ctx)
      sounds=warSounds(audio)
      music=score()
      audio.mute(muted);music.mute(muted||window.lancadeRoomMusic===false)
      music.change(phase)
    }else music.resume()
    if(ctx.state==='suspended')ctx.resume()
  }
  function stop(){
    audio?.stop()
    change('')
  }
  const buttons=[document.getElementById('setupSound'),document.getElementById('sound')]
  for(const b of buttons)b.onclick=()=>{
    muted=!muted
    audio?.mute(muted);music?.mute(muted)
    for(const btn of buttons){
      btn.textContent=muted?'Ton aus':'Ton an'
      btn.ariaPressed=String(!muted)
    }
  }
  window.addEventListener('lancaderoommusic',({detail})=>{
    if(detail&&window.AudioContext)unlock()
    music?.mute(muted||detail===false)
  })
  document.addEventListener('pointerdown',unlock)
  document.addEventListener('keydown',unlock)
  document.addEventListener('click',e=>{
    if(e.target.closest('button:not(#sound):not(#setupSound)'))audio?.play('button')
  },true)
  window.addEventListener('pagehide',stop)
  return {
    stop,
    setup(){if(phase!=='throneSetup')audio?.stop();change('throneSetup')},
    frame(old,state,room,view){
      if(!state.order)change(battleMusic(room.options.land))
      else if(!old?.order)stop()
      if(!muted)sounds?.frame(old,state,room,view)
    },
    result({done,award,rows},watch){
      if(!done)return audio?.play(award?'scorefillend':'rank')
      const won=watch||rows.some(r=>r.rank===1&&r.own)
      audio?.play(won?'hrescue':'orescue')
      change(won?'won':'lost')
    },
    command(m,room,state){
      if(['build','upgrade','shop','fortify'].includes(m.type))audio?.play('thunk')
      if(m.type!=='hero')return
      const hero=state?.players[room.side].hero
      if(!hero?.id)return
      const attack=m.action==='attack'||m.action==='castle'&&viewEnemy(room,m.to)
      if(attack||['move','castle','stop'].includes(m.action))audio?.say(voices[hero.kind],attack?'attack':'move')
    },
    selectHero(p){if(p?.hero?.id)audio?.say(voices[p.hero.kind],'select')},
    selectPlot(p,index){
      const b=p.plots[index]
      if(!b)return
      const key=troops[b.kind].building[p.race]
      audio?.play(plotSounds[key]??selection[key],.38,undefined,undefined,0,.65)
    },
    play:id=>audio?.play(id)
  }
}
function viewEnemy(room,id){
  return room.slots.some(s=>s.castle===id&&s.team!==room.slots[room.side].team)
}
