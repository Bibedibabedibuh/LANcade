import {rosterBots,botSeat} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
import {descent,crashHold} from './descent.js'
import {span,glide,impact} from './magnetic.js'
import {frameGate} from './pacing.js'
import {scene} from './scene.js'
import {shelter} from './atmosphere.js'
import {untilGate,JUMP,FORK_LOCK,updateFork,courseTime,fall,indicatedSpeed,sideGate,course,move,step,flight,clamp,action as obstacleAction,VERSION,BLOCK,driving} from './rules.js'
import {director,cameraFade,tip} from './broadcast.js'
import {recordRun,progressView} from './progress.js'
import {warningTicks} from './sfx.js'
import {audio,pickupValue} from './audio.js'
import {lobby} from './music.js'
import {drivePulse} from './drive.js'
import {powerHelp} from './power-ui.js'
import {hasAbilities} from './abilities.js'
import {$,tr,text,hud,cause,duration,readout} from './ui.js'

const party=parent.PARTY
if(!party)location.replace('/')
const podium=gameReport('VECTOR FALL'),sound=audio(),fields=['mode','sector','tempo','protect','events','repeat']
let view,lastShot,lastCue,renderTick,warned,pass
try{view=scene($('race'))}catch(error){console.warn(error)}
let ws,id,visitor=false,s,track,received=0,stopped=false,retry,seq=0,pending=[],skipCrash=false,personalResult
const descend=descent(),camera=director(),fade=cameraFade($('race')),drawDue=frameGate()
const extra=document.querySelector('#results .lc-extra')
view?.ready.then(()=>{if(s?.phase==='lobby')garage()})
let previewTrack,previewKey
let pad=new Set(),pressed=new Map(),sample=-1,trace=[],ghost,preview,previewFrame,padUsed=false
const prefs=()=>window.lcPersonal??{}
const own=()=>s?.players.find(p=>p.id===id)
const host=()=>s?.hostId===id&&!visitor
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const key=k=>party.keys[padUsed?'padLabel':'label']('vectorfall',k)
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')||document.querySelector('dialog[open]')
const unsupported=()=>tr('VECTOR FALL benötigt WebGL 2. Aktiviere die Hardwarebeschleunigung.','VECTOR FALL needs WebGL 2. Enable hardware acceleration.')
const nowTick=()=>s.tick+clamp((performance.now()-received)*.06,0,6)
const el=(tag,val='')=>{const e=document.createElement(tag);e.textContent=val;return e}
function notice(v){text('notice',v);$('notice').hidden=!v}
function start(){if(view&&host())send({type:'start',round:s.round})}
$('start').onclick=start
$('audio').onclick=()=>{$('audio').ariaPressed=String(sound.toggle())}
const bot=(action,id,level)=>send({type:'bot',action,id,level})
for(const action of ['add','fill','clear'])$(action).onclick=()=>bot(action)
for(const field of fields)$(field).onchange=()=>{
  const e=$(field)
  send({type:'settings',[field]:e.type==='checkbox'?e.checked:field==='mode'?e.value:Number(e.value)})
}
function profile(){
  const {tempo,protect,sector,events}=s.settings
  return 'lancade.vectorfall.'+[VERSION,party.preferenceProfile||party.name,tempo,protect,sector,+events].join('.')
}
function best(){
  try{return JSON.parse(localStorage.getItem(profile()))}catch{return null}
}
function saveRun(){
  const p=own()
  if(!p||visitor||s.settings.mode!=='solo')return
  const old=best()
  try{
    if(!(old?.d>=p.metres))localStorage.setItem(profile(),JSON.stringify({d:p.metres,seed:s.seed}))
    if(trace.length)localStorage.setItem(profile()+'.ghost',JSON.stringify({seed:s.seed,trace,forks:1}))
  }catch{}
}
function garage(){
  if(!view||!preview||s?.phase!=='lobby')return
  cancelAnimationFrame(previewFrame)
  previewFrame=requestAnimationFrame(()=>{
    if(stopped||s.phase!=='lobby')return
    const p=own(),ship=prefs().ship??0
    if(p&&ship!==p.ship&&!visitor)send({type:'ship',ship})
    const r=s.settings
    const race=$('race')
    // Render once to the same context and copy the frame before presentation.
    const dest=preview.getContext('2d')
    preview.width=640;preview.height=320
    const options=JSON.stringify(r)
    if(options!==previewKey){previewKey=options;previewTrack=course(13,r)}
    view.render({r,track:previewTrack,t:211,prefs:prefs(),preview:true,
      me:{slot:Math.max(0,s.players.indexOf(p)),x:0,to:0,ship,profileColor:p?.profileColor}})
    dest.drawImage(race,0,0,preview.width,preview.height)
  })
}
addEventListener('vectorpreview',e=>{preview=e.detail;garage()})
addEventListener('lancadepersonalchange',garage)
function menu(){
  const boss=host(),all=s.players,n=all.filter(p=>p.online).length,r=s.settings,solo=r.mode==='solo'
  text('count',all.length+' / 12')
  $('mode').querySelector('[value=solo]').disabled=s.session||all.length>1
  $('mode').querySelector('[value=solo]').hidden=s.session
  for(const field of fields){
    const e=$(field)
    if(e.type==='checkbox')e.checked=r[field]
    else e.value=r[field]
    e.disabled=!boss||field==='repeat'&&(!solo||s.previous==null)
  }
  $('repeat').closest('label').hidden=!solo||s.previous==null
  $('sectorPreview').src=Math.max(0,r.sector)+'.webp'
  const personal=best()
  text('pilot',solo&&personal?tr('Rekord  ','Record  ')+Math.floor(personal.d)+' m · #'+personal.seed:'')
  $('bots').hidden=$('start').hidden=!boss
  rosterBots($('add'),{host:boss,players:all,isBot:p=>p.bot!=null,clearButton:$('clear'),remove:id=>bot('remove',id),fill:$('fill')})
  $('clear').disabled=!all.some(p=>p.bot!=null)
  $('start').disabled=!view||!boss||(solo?n!==1:n<2)
  text('waiting',!view?unsupported():!boss?tr('Warte auf den Host','Waiting for host'):!solo&&n<2?tr('Lade jemanden ein oder füge einen Bot hinzu.','Invite a player or add a bot.'):'')
  $('roster').replaceChildren(...all.map(p=>{
    const row=el('div'),name=el('span',p.name+(p.online?'':' · offline'))
    row.className='seat';row.dataset.roomPlayer=p.id;row.append(name)
    party.portrait(name,p.id);party.tintName(name,p.id)
    if(p.bot!=null){
      name.classList.add('room-bot-name')
      botSeat(row,{host:boss,name:p.name,level:p.bot,
        change:level=>bot('level',p.id,level),remove:()=>bot('remove',p.id)})
    }
    return row
  }))
  menuControls()
  text('vfMode',solo?tr('Deine letzte Fahrt erscheint bei gleichem Seed als Ghost.','Repeat a seed to see your previous run.'):
    tr('Im Finale gibt es keine neuen Schilde oder Angriffe. Nach sechs Minuten fallen alle Schilde.','No new shields or attacks in the duel. All shields expire at six minutes.'))
  garage()
}
function menuControls(){
  const controls=[key('left')+' / '+key('right'),key('jump'),key('down')]
  if(hasAbilities(s.settings.mode,false))controls.push(key('cycle'),key('use'))
  text('vfControls',controls.map((v,i)=>v+' '+tr(['Spur','Sprung','Absenken','Fähigkeit wählen','Einsetzen'][i],['lane','jump','duck','select ability','use'][i])).join(' · '))
  powerHelp($('vfPowers'),s.settings.mode,tr)
}
addEventListener('lancade-keys',()=>{if(s?.phase==='lobby')menuControls()})
function finishRun(){
  const p=own()
  if(!p||visitor)return
  let durable,tab
  try{durable=localStorage}catch{}
  try{tab=sessionStorage}catch{}
  const solo=s.settings.mode==='solo'
  personalResult=recordRun(s,id,party.preferenceProfile||party.name,durable,tab,solo?best()?.d:0)
  saveRun()
}
function report(){
  const rows=s.players.slice().sort((a,b)=>a.rank-b.rank).map(p=>({...p,own:p.id===id,detail:[cause(p),tip(p,tr)].filter(Boolean).join(' · '),
    values:[duration(p.exit??s.tick),Math.floor(p.metres)+' m',p.clean]}))
  const solo=s.settings.mode==='solo'
  const progress=progressView(personalResult,s.players,tr)
  podium.present({host:host(),session:s.session,report:s.report,rows,send,canAdvance:!visitor,
    meta:(solo?'Endless Solo · '+tr('Rekord ','Record ')+Math.floor(best()?.d||0)+' m · ':'')+'Seed '+s.seed,
    columns:[tr('Flugzeit','Time'),tr('Distanz','Distance'),tr('Fehlerfrei','Clean')],
    again:host()&&start,againLabel:tr('Revanche','Rematch'),back:host()?()=>send({type:'lobby'}):()=>party.back(),
    summary:leaders=>({label:solo?tr('Distanz','Distance'):leaders.length>1?tr('Geteilter Sieg','Shared win'):tr('Sieg','Win'),name:leaders.map(p=>p.name).join(' & '),info:leaders[0]?.values[1]}),
    createScore:sound.createScore,onCue:({done})=>{
      if(done&&personalResult?.record)sound.effect('record')
      else sound.beep(580)
    },
    onStep:({done})=>{
      extra.replaceChildren()
      if(done)progress?.(extra,false)
    },
    stats:box=>{
      progress?.(box,true)
      box.append(el('p','Seed '+s.seed),statistics(['#','Pilot',tr('Ursache','Cause'),tr('Manöver','Moves'),tr('Energie','Energy'),
        tr('Angriffe','Attacks'),tr('Abwehr','Defence'),tr('Perfekt','Perfect')],rows.map(p=>({values:[p.rank,p.name,cause(p),p.moves,p.total,p.attacks,p.blocks,p.perfect]}))))
    }})
}
function skipBots(){
  if(host()&&s.phase==='running'&&s.botFinish==='available'&&!$('skipBots').disabled){
    send({type:'skipBots',round:s.round})
  }
}
$('skipBots').onclick=skipBots
function watchControl(k){
  if(s?.phase!=='running'||s.closing!=null)return
  const p=own()
  if(!visitor&&p&&p.exit==null)return
  if(k==='use')return skipBots()
  const entering=!visitor&&p&&!skipCrash&&nowTick()-p.exit<=crashHold(p)
  skipCrash=true
  if(k==='angleNext'||k==='anglePrev')camera.angle(nowTick(),k==='angleNext'?1:-1)
  if(!entering&&(k==='jump'||k==='lift'||k==='highlight'))camera.highlight()
  if(k==='left'||k==='right')camera.choose(s.players.filter(q=>q.exit==null),nowTick(),k==='left'?-1:1)
  if(k==='cycle')camera.toggle(nowTick())
}
$('prev').onclick=()=>watchControl('left')
$('next').onclick=()=>watchControl('right')
$('auto').onclick=()=>watchControl('cycle')
$('followNow').onclick=()=>watchControl('jump')
for(const k of ['anglePrev','angleNext','highlight'])$(k).onclick=()=>watchControl(k)
function raceCues(p,prev){
  if(!p||!prev||prev.exit!=null)return
  if(p.exit!=null){if(!fall(p.cause)&&p.contact?.level!=='fatal')sound.effect('blast');return}
  if(p.flash>0&&prev.flash!==p.flash&&p.contact?.at!==p.flash-20)sound.effect('hit')
  if(p.overAt!=null&&p.overAt!==prev.overAt)sound.effect('overdrive')
  if(p.warp&&p.warp.at!==prev.warp?.at){
    sound.effect('warp')
    sound.effect('transit',5,undefined,0,{delay:.09,gain:1,rate:1})
  }
  if(p.pad&&prev.padAt!==p.padAt)sound.effect(p.pad>0?'boost':'brake')
  const value=pickupValue(p,prev)
  if(value)sound.effect('pickup',value)
  else if(p.perfect>prev.perfect)sound.effect('perfect')
  if(p.shield>prev.shield)sound.effect('shield')
  else if(p.blocks>prev.blocks)sound.effect('activate')
  else if(p.scan>prev.scan)sound.effect('scanner')
  else if(p.attacks>prev.attacks)sound.effect('attack')
  else if(p.near>prev.near&&!value&&p.contact?.level!=='near')sound.beep(630,.085,750)
}
function receive(next){
  const old=s,changed=old?.round!==next.round||old?.phase!==next.phase,prev=own()
  s=next;received=performance.now()
  const p=own()
  const skip=$('skipBots')
  skip.hidden=!host()||!s.botFinish||s.phase!=='running'
  if(!skip.hidden){
    skip.disabled=s.botFinish==='pending'
    text('skipBots',skip.disabled?tr('Rennen wird gewertet …','Finishing race…'):
      tr('Bot-Finale überspringen','Skip bot finale')+'  ·  '+key('use'))
  }
  if(changed){
    fade.reset();lastShot=null
    personalResult=null;extra.replaceChildren()
    pending=[];pressed.clear();pad.clear();seq=p?.seq||0
    $('setup').hidden=s.phase!=='lobby'
    $('flight').hidden=s.phase!=='running'
    document.querySelector('header').hidden=s.phase!=='lobby'
    if(s.phase!=='finished')podium.stop()
    if(s.phase==='running'){
      track=course(s.seed,s.settings);lastCue=null;renderTick=null;warned=pass=null;camera.reset();skipCrash=false;sample=-1;trace=[];ghost=null
      const time=p?courseTime(p,p.exit??s.tick):s.tick
      sound.set(true,track(Math.floor(time/BLOCK)).sector)
      if(s.settings.mode==='solo')try{
        const saved=JSON.parse(localStorage.getItem(profile()+'.ghost'))
        if(saved?.seed===s.seed&&saved.forks===1)ghost=saved.trace
      }catch{}
      if(!view)notice(unsupported())
    }else sound.set(false,s.phase==='lobby'?lobby:undefined)
    if(s.phase==='finished'){finishRun();sound.beep(480,.37,820)}
  }
  if(s.phase==='lobby')return menu()
  if(s.phase==='finished')return report()
  readout.update(s,p,changed?null:prev,track,tr)
  pending=pending.filter(m=>m.seq>(p?.seq??0))
  if(p&&s.settings.mode==='solo'&&s.tick>=0&&Math.floor(s.tick/6)>sample){
    sample=Math.floor(s.tick/6);trace[sample]=[Math.round(p.x*100),p.air,+p.low,p.branch,Math.round((flight(p,s.tick,s.settings).time-s.tick)*100),p.jumpTicks||0]
  }
  if(!changed){
    raceCues(p,prev)
    if(p?.threat&&!prev?.threat)sound.beep(900,.6,250)
    if(!s.duel&&s.tick>=0&&old.tick>=0&&Math.floor((s.tick+120)/BLOCK)!==Math.floor((old.tick+120)/BLOCK))sound.beep(340,.17,500)
    if(s.duel&&!old.duel&&s.closing==null)sound.beep(335,.32,790)
    if(old.tick<0&&s.tick>=0)sound.effect('go')
    else if(s.tick<0&&Math.ceil(s.tick/60)!==Math.ceil(old.tick/60))sound.effect('tick')
  }
}
function action(k,down){
  if(!s||!k)return
  if(s.phase==='lobby'&&down&&host()){
    if(k==='add')$('add').click()
    if(k==='start'&&!$('start').disabled)$('start').click()
    return
  }
  if(s.phase!=='running'||s.tick<0||s.closing!=null)return
  if(visitor||!own()||own().exit!=null){
    if(down)watchControl(k==='down'?'anglePrev':k)
    return
  }
  if(!down&&k!=='down')return
  const cmd=k==='lift'?'jump':!down?'up':k
  const m={type:'input',round:s.round,seq:++seq,tick:Math.floor(nowTick()),cmd}
  if(cmd==='left'||cmd==='right'){
    const time=courseTime(own(),m.tick),b=track(Math.floor(time/BLOCK))
    if(b.fork&&time-b.base<FORK_LOCK)m.fork=b.i
  }
  pending.push(m);send(m)
}
for(const [button,cmd] of [['gallery','left'],['outer','right']]){
  $(button).onclick=()=>{
    if($('routes').hidden||visitor||!own()||own().exit!=null)return
    const time=courseTime(own(),nowTick()),b=track(Math.floor(time/BLOCK))
    if(!b.fork||time-b.base>=FORK_LOCK)return
    sound.unlock();action(cmd,true)
    $(button).blur()
  }
}
const context=()=>s?.phase==='lobby'?'vectorfallMenu':'vectorfall'
addEventListener('keydown',e=>{
  if(blocked()||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('select,input,textarea')||s?.phase==='finished')return
  let k=party.keys.action(context(),e.code)
  if(s?.phase==='running'&&(visitor||own()?.exit!=null)&&k==='jump'&&
    (e.code==='ArrowUp'||e.code==='KeyW')&&!$('camera').hidden)k='angleNext'
  if(!k)return
  e.preventDefault();padUsed=false
  if(!e.repeat&&!pressed.has(e.code)){pressed.set(e.code,k);action(k,true)}
})
addEventListener('keyup',e=>{
  const k=pressed.get(e.code)
  pressed.delete(e.code)
  if(!pad.has(k)&&![...pressed.values()].includes(k))action(k,false)
})
function reset(){
  if(pad.has('down')||[...pressed.values()].includes('down'))action('down',false)
  pad.clear();pressed.clear()
}
for(const name of ['blur','lancade-keys'])addEventListener(name,reset)
function controls(){
  if(blocked()){reset();return}
  const gp=Array.from(navigator.getGamepads?.()??[]).find(Boolean)
  if(!gp&&!pad.size)return
  const next=new Set()
  for(const [k,codes] of Object.entries(party.keys.padLayout(context()))){
    const value=Math.max(0,...codes.map(n=>n<32?Number(!!gp?.buttons[n]?.pressed):(gp?.axes[(n-32)>>1]||0)*(n%2?1:-1)))
    if(value>(pad.has(k)?.28:.58))next.add(k)
  }
  if(s.phase==='running'&&(visitor||own()?.exit!=null)){
    const vertical=gp?.axes[1]||0
    if(gp?.buttons[12]?.pressed||vertical<-(pad.has('angleNext')?.28:.58))next.add('angleNext')
    if(gp?.buttons[13]?.pressed||vertical>(pad.has('anglePrev')?.28:.58))next.add('anglePrev')
  }
  for(const k of next)if(!pad.has(k)&&(s.phase==='running'||k==='add')){padUsed=true;sound.unlock();action(k,true)}
  for(const k of pad)if(!next.has(k)&&![...pressed.values()].includes(k))action(k,false)
  pad=next
}
function draw(now){
  if(stopped)return
  requestAnimationFrame(draw)
  if(!s||s.phase==='finished')return
  controls()
  if(s.phase!=='running'||document.hidden||!view)return
  const interval=1000/(prefs().quality===1?30:60)
  if(!drawDue(now,interval))return
  // Absorb small arrival-time corrections instead of rolling the chase
  // camera back with each 20 Hz snapshot.
  const goal=nowTick()+(s.closing??0)
  const t=renderTick=renderTick==null||Math.abs(goal-renderTick)>8?goal:
    Math.max(renderTick,Math.min(goal,renderTick+interval*.078))
  const self=own()
  const live=s.players.filter(q=>q.exit==null)
  const victory=s.closing>=64&&live.length===1
  const following=visitor||!self||victory||self.exit!=null&&(skipCrash||t-self.exit>crashHold(self))
  const next=following?camera.program(s,track,live,t,tvTarget):null
  const target=(following?s.players.find(p=>p.id===next?.id):self)||s.players.find(q=>q.rank===1)||s.players[0]
  const reduced=!!window.LANcadeMotion?.matches
  const newAngle=next&&next!==lastShot&&lastCue?.id===target.id&&next.kind!=='crash'&&
    (next.mode!==(lastShot?.mode??0)||next.mode===4||next.kind==='hero')
  const active=following?fade.select(s.players,lastCue,target,now,reduced,newAngle):target
  if(active.id===target.id&&(!newAngle||fade.covered))lastShot=next
  const shot=lastShot
  const watch=following&&(visitor||active.id!==id||shot?.kind==='hero')
  const p={...active}
  const run=flight(p,p.exit??t,s.settings)
  const {v,d,time}=run
  const block=track(Math.floor(Math.max(0,time)/BLOCK))
  sound.sector(block.sector)
  sound.fields(p,t,driving(p,t))
  if(s.closing==null&&p.exit==null){
    // Predict the selection immediately, but never replay a pending route
    // input as steering once the authoritative branch has been received.
    if(block.fork&&time-block.base<FORK_LOCK)updateFork(p,block,time)
    if(!watch)for(const m of pending){
      if(m.fork!=null&&(!p.choice||m.fork!==block.i))continue
      if(m.fork==null&&p.choice&&(m.cmd==='left'||m.cmd==='right')){
        if(time-block.base<FORK_LOCK)continue
        updateFork(p,block,time)
      }
      move(p,m.cmd,p.n,s.tick)
    }
    if(block.fork)updateFork(p,block,time)
    for(let j=s.tick+1;j<=t;j++)step(p,j,p.n,v,block)
  }
  const loss=descend(p,t,block,run)
  sound.descent(loss,p)
  if(!loss)sound.collision(p,t,shelter(d),reduced)
  if(lastCue?.id!==p.id){
    warned=pass=null
    if(shot?.kind==='crash'&&!fall(p.cause)&&p.contact?.level!=='fatal'&&t-p.exit<25)sound.effect('blast')
  }
  if(lastCue?.id===p.id){
    if(p.exit==null){
      if(p.choice&&p.choice!==lastCue.choice)sound.route(p.choice,false)
      if(p.branch&&p.branch!==lastCue.branch)sound.route(p.branch,true)
      if(p.air&&!lastCue.air)sound.effect(span(p,t,block)>JUMP?'jumpGap':'jump')
      if(!p.air&&lastCue.air){
        const n=lastCue.jumpTicks||JUMP,hard=!!(p.low||lastCue.low)
        sound.effect(hard?'landHard':n>JUMP?'landGap':'land',impact(n,hard))
      }
      if(p.low!==lastCue.low)sound.effect(p.low?'low':'up')
    }
    if(watch&&p.id!==id)raceCues(p,lastCue)
  }
  lastCue=p
  const options=prefs(),max=shot?1:[1,3,0][options.ghosts??0]
  const others=max?live.filter(q=>q.id!==p.id).map(q=>{
    const f=flight(q,t,s.settings),echo={...q,ahead:f.d-d}
    if(s.closing==null)for(let j=s.tick+1;j<=t;j++)step(echo,j,q.n,f.v,echo.air===1?track(Math.floor(f.time/BLOCK)):null)
    return echo
  }).sort((a,b)=>Math.abs(a.ahead)-Math.abs(b.ahead)||a.slot-b.slot):[]
  const sample=ghost?.[Math.floor(t/6)]
  if(sample&&max){
    const shift=(sample[4]||0)/100
    others.push({id:'replay',slot:p.slot,ship:p.ship,x:sample[0]/100,to:sample[0]/100,
      air:sample[1],jumpTicks:sample[5],low:sample[2],branch:sample[3],profileColor:'#6dd2f1',
      ahead:flight({shift},t,s.settings).d-d})
  }
  const laneFraction=s.closing==null&&t>=s.tick&&t>=0?t-Math.floor(t):0
  view.render({t,r:s.settings,track,me:p,others,prefs:options,reduced,shot,loss,laneFraction,finishTick:s.closing!=null?s.tick:null})
  $('instruments').classList.toggle('still',reduced)
  $('instruments').classList.toggle('vf-falling',!!loss&&!watch)
  hud(s,t,p,track,watch,key,camera.manual,visitor?null:self,shot,loss)
  const gate=sideGate(block.gates.find(g=>g.tick>time),p.branch||p.choice)
  if(gate&&p.exit==null&&t>=0&&s.closing==null){
    const dt=untilGate(p,t,gate.tick)
    if(dt<=warningTicks&&warned!==gate.tick){
      warned=gate.tick
      sound.approach(gate,dt,p.x)
      const a=obstacleAction(gate.k)
      if(a==='J')sound.beep(460,.17,1020)
      else if(a==='C')sound.beep(1010,.17,410)
      else sound.beep(310,.15,310)
    }
    if(dt<30&&gate.hazard==='traffic')pass=gate
  }
  const steer=p.x===p.to||p.merge?0:Math.sign(p.to-p.from)*Math.sin(Math.PI*(p.sweep||0))
  const dt=pass?pass.tick-time:-90
  sound.speed(t<0?1:loss?loss.speed*(1-loss.quiet):indicatedSpeed(p,t,v),drivePulse(p,t),steer,shelter(d),d,dt,
    pass?Math.sign(pass.closed[0]-p.x):0,p.branch,shot,glide(p,t,block),p.ship,p.to)
}
function connect(){
  if(stopped||!party)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(ws!==socket||stopped)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;visitor=!!m.watch;notice('');s=null}
    if(m.type==='state')receive(m.state)
    if(m.type==='error')notice(m.message)
  }
  socket.onclose=({code})=>{
    if(stopped||ws!==socket)return
    reset();sound.set(false)
    if(code>=4001&&code<=4004)return
    notice(tr('Verbindung wird wiederhergestellt …','Reconnecting …'))
    retry=setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{
  stopped=true;clearTimeout(retry);cancelAnimationFrame(previewFrame)
  ws?.close();sound.close();podium.stop();view?.close()
})
requestAnimationFrame(draw)
connect()


let tvTarget
parent.PARTY?.tv?.(window,()=>s,p=>{tvTarget=p.id})
