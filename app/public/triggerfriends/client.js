import {rosterBots} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
import {aim,pointerTarget,moveTarget} from './camera.js'
import {mouseDirection} from './aim.js'
import {modes,teams,colors,elapsed,startProblem,standings,modeRules,livesOptions,waveDurations,zombieStrengths,zombieCounts,survivalRules} from './modes.js'
import {compare,arenas,levels,animals,weapons,widthFor,RATE,durations,goals,clamp} from './rules.js'
import {icon} from './wood.js'
import {preview,renderer,face,ready,rack} from './board.js'
import {sound,unlock} from './sound.js'

const $=id=>document.getElementById(id),game='triggerfriends',party=parent.PARTY
if(!party)location.replace('/')
const show=gameReport('Trigger Tails'),board=renderer($('board'))
let state,ws,id,seq=0,stopped=false,noticeTimer,retry,layout
const own=()=>state?.players.find(p=>p.id===id)
const host=()=>state?.hostId===id
const active=()=>state?.phase==='play'&&!party.watching&&own()?.alive
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const motion=mouseDirection()
const prefs={mouseAim:1,sensitivity:100,gore:matchMedia('(prefers-reduced-motion: reduce)').matches?1:2,sound:55}
for(const k of Object.keys(prefs)){
  try{
    const v=localStorage.getItem('htf.'+k)
    if(v!==null&&Number.isInteger(+v))prefs[k]=k==='sensitivity'?clamp(+v,25,200):clamp(+v,0,k==='mouseAim'?1:k==='gore'?2:100)
  }catch{}
  $(k).value=prefs[k]
  $(k).oninput=()=>{
    prefs[k]=+$(k).value
    if(k==='mouseAim'){releaseMouse();controls()}
    if(k==='sensitivity')$('gain').textContent=prefs.sensitivity+' %'
    try{localStorage.setItem('htf.'+k,$(k).value)}catch{}
  }
}
function note(text,delay=0){
  clearTimeout(noticeTimer)
  $('notice').textContent=text;$('notice').hidden=!text
  if(delay)noticeTimer=setTimeout(()=>note(''),delay)
}
function addLevels(el){
  levels.forEach((v,i)=>el.add(new Option(v,String(i))))
  el.value='1'
}
addLevels($('difficulty'))
$('add').onclick=() => send({type:'add',level:+$('difficulty').value})
$('fill').onclick=() => send({type:'fill',level:+$('difficulty').value})

$('start').onclick=()=>send({type:'start'})
$('help').onclick=()=>{$('rules').showModal()}
$('options').onclick=()=>{reset();$('inside').append($('toggles'));$('preferences').showModal()}
$('preferences').onclose=()=>$('prefs').append($('toggles'))
arenas.forEach(([name],i)=>$('arenaChoice').add(new Option(name,String(i))))
$('layout').onchange=()=>send({type:'layout',layout:+$('layout').value})
$('arenaChoice').onchange=()=>send({type:'arena',arena:+$('arenaChoice').value})
const clockText=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
$('balance').onclick=()=>send({type:'balance'})
$('teams').onchange=()=>send({type:'teams',value:+$('teams').value})
for(const [field,values,format] of [['mode',modes.keys(),n=>modes[n]],['lives',livesOptions,String],['duration',durations,clockText],['goal',goals,String],
  ['waveDuration',waveDurations,n=>n+' s'],['strength',zombieStrengths,n=>n+' %'],['zombieCount',zombieCounts,String]]){
  const el=$(field)
  for(const n of values)el.add(new Option(format(n),String(n)))
  el.onchange=()=>send({type:field,value:+el.value})
}
function limits(){
  const n=state.players.filter(p=>p.online).length
  const auto=modeRules(n)
  const target=modeRules(n,{teams:state.teams,duration:state.duration}).target
  const survival=survivalRules(n)
  $('waveDuration').options[0].text='Auto · '+survival.waveSeconds+' s'
  $('strength').options[0].text='Auto · '+survival.zombiePower+' %'
  $('zombieCount').options[0].text='Auto · '+survival.firstWave+' in Welle 1'
  $('survivalOptions').hidden=state.mode!==2
  $('roundOptions').hidden=state.mode!==0
  $('lives').parentElement.hidden=state.mode!==1
  $('teams').parentElement.hidden=state.mode===2
  $('balance').hidden=!host()||!state.teamPlay
  $('duration').options[0].text='Auto · '+clockText(auto.seconds)
  $('goal').options[0].text='Auto · '+target
  for(const k of ['duration','goal','mode','teams','lives','waveDuration','strength','zombieCount']){
    $(k).value=String(state[k])
    $(k).disabled=!host()
  }
  const grouping=state.teamPlay?'Team Blau gegen Team Orange. Kein Schaden an Verbündeten. ':'Jeder gegen jeden. '
  const objective=state.mode===2?'Ihr habt je ein Leben. '+(state.growHorde?
    'Jede Welle bringt mehr und stärkere Zombies.':'Alle '+state.waveSeconds+' Sekunden kommt eine neue Welle mit '+state.firstWave+(state.firstWave===1?' Zombie.':' Zombies.')):
    grouping+(state.mode===1?'Wer zuletzt übrig bleibt, gewinnt. Kein Zeitlimit.':
    'Die meisten Punkte gewinnen. '+(state.target?'Rundenende nach '+state.target+' Abschüssen pro '+(state.teamPlay?'Team.':'Spieler.'):'Es zählt nur die Zeit.'))
  $('objective').textContent=objective
  $('limitsText').textContent=objective+' '+(state.mode===0?
    'Spielzeit '+clockText(state.seconds)+' Min. Ein Abschuss bringt einen Punkt, ein tödlicher Selbsttreffer kostet einen. Bei Gleichstand zählen weniger Tode.':
    state.mode===1?'Jeder startet mit '+state.lives+' Leben. Nach dem letzten Leben schaust du zu.':
    'Die Zombie-Stärke bestimmt Lebenspunkte, Bissschaden und Tempo. Überlebende Zombies bleiben. Eine feste Anzahl gilt für jede Welle. Auto zählt Spieler und Bots beim Start und erhöht die Anzahl je Welle um 20 % des Startwerts, gerundet auf ganze Zombies. Die Obergrenze liegt bei 120 neuen Zombies pro Welle und 54 gleichzeitig aktiven Gegnern.')
}
function guide(){
  for(const [k,w] of weapons.entries()){
    const line=document.createElement('p'),title=document.createElement('b')
    title.textContent=w.name+' · '+w.type+' · '+w.damage+' Schaden · '+w.mag+' + '+(isFinite(w.stock)?w.stock:'∞')
    line.append(icon(k),title,document.createElement('br'),w.hint)
    $('arsenal').append(line)
  }
}
function controls(){
  const key=k=>party.keys.label(game,k)
  $('speedLabel').hidden=!prefs.mouseAim
  $('gain').textContent=prefs.sensitivity+' %'
  $('controls').textContent='Laufen mit '+['up','left','down','right'].map(key).join(' · ')+'. Zielen per '+(prefs.mouseAim?'freiem Fadenkreuz':'Mausbewegung')+', Pfeiltasten oder rechtem Stick. Feuer mit '+key('fire')+'.'
  $('bindings').textContent='Kombi '+key('combo')+' kurz zum Wechseln, mit Laufrichtung zum Rutschen. Wechsel '+key('swap')+', Rutschen '+key('slide')+', Nachladen '+key('reload')+', Ziel fixieren '+key('lock')+'. Schleichen '+key('quiet')+', Knallbonbon werfen '+key('bomb')+', Direktwahl '+['slot0','slot1','slot2'].map(key).join(' / ')+'. F2 ändert die Belegung.'
}
function lobby(){
  const n=state.players.length
  limits()
  $('count').textContent=n+' / 12'
  $('botSetup').hidden=!host()
  rosterBots($('add'),{host:host(),players:state.players,isBot:p=>p.level!=null,
    remove:id=>send({type:'remove',id}),fill:$('fill')})
  const w=widthFor(n)
  const [name,hint]=arenas[state.arena]
  $('arenaChoice').value=String(state.arena)
  $('arenaChoice').disabled=!host()
  $('layout').value=String(state.layout||0);$('layout').disabled=!host()
  $('route').textContent=hint
  $('district').textContent=name.toUpperCase()+'   /   '+(state.mode===2?'1':'2')+'–12 SPIELER'
  $('arena').textContent=w+' × '+w/2+' Felder'
  const canvas=$('preview'),key=w+'-'+state.arena+'-'+state.layout
  if(canvas.dataset.map!==key){
    preview(canvas,n,state.arena,state.layout);canvas.dataset.map=key
  }
  $('start').hidden=!host()
  const problem=startProblem(state)
  $('start').disabled=!!problem
  $('wait').textContent=host()?problem:party.watching?'Du schaust zu.':'Warte auf den Host'
  const scroll=$('players').scrollTop
  $('players').replaceChildren()
  for(const p of state.players){
    const row=document.createElement('div'),b=document.createElement('b')
    row.className='line'+(id===p.id?' mine':'')
    const name=p.name+(id===p.id?' (du)':'')+(p.online?'':' · offline')
    b.textContent=name;b.title=animals[p.avatar]
    if(p.level==null)party.portrait(b,p.id)
    row.append(face(p.avatar),b)
    if(state.teamPlay){
      const team=document.createElement('select')
      team.className='team';team.setAttribute('aria-label','Team '+name)
      teams.forEach((v,i)=>team.add(new Option(v,String(i))))
      team.value=p.team;team.style.color=colors[p.team];team.disabled=!host()
      team.onchange=()=>send({type:'team',id:p.id,value:+team.value})
      row.append(team)
    }
    if(p.level!=null&&host()){
      const sel=document.createElement('select'),del=document.createElement('button')
      addLevels(sel);sel.value=String(p.level);sel.setAttribute('aria-label','Stärke '+name)
      sel.onchange=()=>send({type:'level',id:p.id,level:+sel.value})
      del.textContent='×';del.setAttribute('aria-label',name+' entfernen')
      del.onclick=()=>send({type:'remove',id:p.id})
      row.append(sel,del)
    }else if(p.level!=null)row.append(levels[p.level])
    $('players').append(row)
  }
  $('players').scrollTop=scroll
  controls()
}

function results(){
  const coop=state.mode===2,last=state.mode===1,team=state.teamPlay
  const sides=standings(state)
  const unit=coop?'Sekunden':last?'Leben':'Punkte'
  const total=p=>sides.find(side=>side.team===p.team)
  const rows=state.players.map(p=>({...p,own:p.id===id,hint:p.dnf?'Aufgegeben':team?'Team '+teams[p.team]:levels[p.level],
    values:coop?[Math.floor((p.outAt??state.t)/RATE),p.kills,p.damage]:[last?p.lives:p.score,p.kills,p.deaths],
    amount:coop?Math.floor(state.t/RATE):last?(team?total(p)?.lives:p.lives):(team?total(p)?.score:p.score),
    detail:coop?elapsed(p.outAt??state.t)+' überlebt · '+p.kills+' Zombies':p.kills+' Abschüsse · '+p.deaths+' Tode',
    icon:()=>face(p.avatar)})).sort((a,b)=>(a.rank??99)-(b.rank??99))
  const series=state.wins?'Seriensiege · '+state.players
    .map((p,i)=>({name:p.name,wins:state.wins[i],own:p.id===id}))
    .filter(p=>p.wins||p.own).sort((a,b)=>b.wins-a.wins)
    .map(p=>p.name+' '+p.wins).join('  /  '):''
  show.present({rows,report:state.report,host:host(),session:state.session,canAdvance:!party.watching,send,
    columns:coop?['Sekunden','Zombies','Schaden']:[unit,'Abschüsse','Tode'],unit,meta:modes[state.mode]+' · '+arenas[state.arena][0]+(coop?' · '+state.waveSeconds+' s · '+state.zombiePower+' % · '+(state.growHorde?'ab ':'')+state.firstWave+(state.firstWave===1?' Zombie':' Zombies'):''),
    again:host()&&(()=>send({type:'start',seed:state.seed})),againLabel:'Revanche',
    back:host()?()=>send({type:'lobby'}):()=>party.back(),backLabel:host()?'Werkbank':'Zur Lobby',
    summary:()=>coop?{name:'Welle '+state.wave,label:'Gemeinsam überlebt',info:state.verdict}:
      team?{label:'Teamwertung',name:state.verdict.split(' · ')[0],info:sides.map(v=>teams[v.team]+' '+(last?v.lives:v.score)).join(' · ')}:{info:state.verdict},
    description:coop?'Die Zeit des letzten Überlebenden zählt für alle.':last?'Wer zuletzt ausscheidet, steht weiter oben.':(team?'Es zählt die Summe im Team. ':'')+'Abschüsse minus tödliche Selbsttreffer. Bei Gleichstand gewinnen weniger Tode.',
    onStep:({done})=>{
      const extra=show.extra
      extra.hidden=!done||!series
      if(!extra.hidden){
        const lines=[...(state.recap||[]),series]
        extra.replaceChildren(...lines.map(line=>{
          const el=document.createElement('div')
          el.textContent=line
          return el
        }))
      }
    },
    stats:box=>{
      for(const line of [state.verdict,...(state.recap||[]),series].filter(Boolean)){
        const p=document.createElement('p');p.textContent=line;box.append(p)
      }
      box.append(statistics(['Platz','Name','Punkte','Abschüsse','Tode','Selbst','Abpraller','Schaden','Rutschen'],
      rows.map(p=>({values:[p.rank,p.name,p.score,p.kills,p.deaths,p.self,p.ricochets,p.damage,p.slides]}))))}})
}
function rankings(){
  $('rankings').replaceChildren(state.mode===2?'Zombies · Zeit':state.mode===1?'Leben · Abschüsse':'Punkte · Tode')
  const active=standings(state).flatMap(side=>side.members.sort(compare))
  for(const p of [...active,...state.players.filter(p=>p.dnf)]){
    const row=document.createElement('div'),name=document.createElement('span')
    name.textContent=(state.teamPlay?teams[p.team]+' · ':'')+p.name
    if(state.teamPlay)name.style.color=colors[p.team]
    row.append(face(p.avatar),name,p.dnf?'Aufgegeben':state.mode===2?p.kills+' · '+elapsed(p.outAt??state.t):
      state.mode===1?p.lives+' · '+p.kills:p.score+' · '+p.deaths)
    $('rankings').append(row)
  }
}
function toggle(){if(!$('play').hidden){$('rankings').hidden=!$('rankings').hidden;if(!$('rankings').hidden)rankings()}}
$('list').onclick=$('rankings').onclick=toggle
let rackKey,lastTop,lastNoise=0,lastPickup=0
let soundTimer
function signals(s,p){
  for(const [key,,type,pan,band,wall] of s.cues||[]){
    if(key<=lastNoise)continue
    lastNoise=key
    if(prefs.sound||!band)continue
    const name=({step:'Schritte',shot:'Schuss',door:'Tür',slide:'Rutschen',burst:'Explosion',break:'Splitter',load:'Nachladen',snap:'Falle'})[type]
    const el=$('signal')
    el.textContent=(pan<0?'◀ ':pan>0?'▶ ':'◆ ')+name+(wall?' · gedämpft':band===1?' · nah':' · fern')
    el.hidden=false;clearTimeout(soundTimer);soundTimer=setTimeout(()=>el.hidden=true,620)
  }
  const k=p?.bag?.[p.newGun]?.[0]
  if(k!==lastPickup){lastPickup=k
    $('pickup').hidden=!k
    if(k)$('pickup').textContent=weapons[k].name+' ziehen · '+party.keys.label(game,'swap')
  }
  if(!p?.alive||prefs.sound)$('signal').hidden=true
}
function setText(id,value){
  const el=$(id)
  if(el.textContent!==value)el.textContent=value
}
function hud(){
  const s=state,p=own(),left=Math.ceil(s.seconds-Math.max(s.t,0)/RATE)
  setText('clock',s.mode?elapsed(s.t):clockText(left))
  $('clock').classList.toggle('final',!s.mode&&left<=20)
  const life=s.mode===1?p?.lives+' Leben':s.mode===2?p?.kills+' Zombies':p?.score+' P.'
  const watching=s.players.find(v=>v.id===s.watching)
  setText('health',p?.outAt!=null?'Ausgeschieden':p?(s.teamPlay?teams[p.team]+' · ':'')+'♥ '+(p.hp||0)+' · '+life:'Zuschauen')
  $('health').style.color=s.teamPlay&&p?colors[p.team]:''
  if(s.mode===2){
    const alive=s.players.filter(v=>v.lives&&!v.dnf).length
    const remaining=s.waveSeconds-Math.floor(Math.max(0,s.t)/RATE)%s.waveSeconds
    setText('leader','Welle '+s.wave+' · noch '+remaining+' s\n'+alive+'/'+s.players.length+' aktiv · '+s.players.reduce((n,v)=>n+v.kills,0)+' Zombies')
    if(s.wave!==lastTop&&s.wave>1)note('Welle '+s.wave+' · '+s.waveSize+(s.waveSize===1?' neuer Zombie':' neue Zombies'),1400)
    lastTop=s.wave
  }else if(s.teamPlay){
    const sides=standings(s).sort((a,b)=>a.team-b.team)
    const line=sides.map(side=>teams[side.team]+' '+(s.mode?side.lives:side.score)).join('  ·  ')
    setText('leader',line+'\n'+(s.mode?'Verbleibende Leben':s.target?'Abschüsse '+sides.map(v=>v.kills).join(' : ')+' / '+s.target:'Teampunkte'))
  }else if(s.mode===1){
    setText('leader','Last Tail Standing\n'+s.players.filter(v=>v.lives&&!v.dnf).length+' im Spiel')
  }else deathmatchHud(s,p,left)
  signals(s,p)
  const [k,n,r]=p?.bag?.[p.index]||[]
  $('rack').hidden=!p?.alive
  if(p?.alive){
    const key=p.index+':'+p.bag.map(g=>g[0]).join()
    if(key!==rackKey){rack($('rack'),p);rackKey=key}
  }
  setText('load',p?.alive?weapons[k].name+' · '+weapons[k].type+'  '+(p.loading>s.t?'↻ '+((p.loading-s.t)/60).toFixed(1)+' s':n+' / '+(r<0?'∞':r)):watching?'Du folgst '+watching.name:arenas[s.arena][0])
  const msg=$('message')
  msg.hidden=s.t>=0&&(!p||p.alive||p.outAt!=null)
  if(!msg.hidden)msg.textContent=s.t<0?(p?animals[p.avatar]+' · ':'')+Math.ceil(-s.t/60):'Zurück in '+Math.max(0,(p.revive-s.t)/60).toFixed(1)+' s'
  if(!msg.hidden&&!p?.alive&&p?.cause){
    const w=weapons[p.cause.k]
    msg.textContent=(p.cause.self?'Selbsttreffer · ':'')+w.name+(p.cause.bounce?' · Abpraller':'')+'\n'+w.hint+'\n'+msg.textContent
  }
  if(!$('rankings').hidden&&s.t%10===0)rankings()
}
function deathmatchHud(s,p,left){
  const ranked=s.players.filter(v=>!v.dnf).sort(compare),leader=ranked[0]
  const top=ranked.filter(v=>compare(v,leader)===0)
  const title=top.length>1?'Gleichstand':leader?.name.slice(0,14)
  const topKey=top.map(v=>v.id).join(',')
  if(lastTop&&topKey!==lastTop&&s.t>0)note(top.length>1?'Gleichstand an der Spitze':title+' führt',1100)
  lastTop=topKey
  const gap=left<=20&&p&&leader?(top.includes(p)?' · Platz 1':leader.score===p.score?' · Punktgleich':' · '+(leader.score-p.score)+' P. zurück'):''
  const kills=Math.max(0,...ranked.map(v=>v.kills))
  setText('leader',leader?title+' · '+leader.score+' P.'+gap+'\n'+(s.target?'Abschusslimit '+kills+'/'+s.target:'Ohne Abschusslimit'):'')
}
function size(){
  if(!state||$('play').hidden)return
  board.resize()
}
new ResizeObserver(size).observe($('field'))
let firstPlay=true
function snapshot(s){
  const was=state
  state=s
  const changed=was?.phase!==s.phase||was?.seed!==s.seed
  if(changed){
    if(s.phase!=='play')releaseMouse()
    $('menu').hidden=s.phase!=='lobby'
    $('play').hidden=s.phase!=='play'
    for(const d of [$('rules'),$('preferences')])d.close()
    $('rankings').hidden=true
    if(s.phase!=='finished')show.stop()
    size()
    if(s.phase==='play'){
      $('board').style.cursor=own()?'none':'auto'
      $('board').setAttribute('aria-label',arenas[s.arena][0])
      lastTop=null;lastNoise=0;lastPickup=0;$('pickup').hidden=$('signal').hidden=true;note('')
      angle=own()?.a||0;locked=false;reset()
      if(firstPlay&&party.watching&&was?.phase!=='lobby'){
        $('board').style.visibility='hidden'
        $('preferences').addEventListener('close',()=>{$('board').style.visibility=''},{once:true})
        $('options').click()
      }
      firstPlay=false
    }
  }
  if(s.phase==='lobby')lobby()
  else if(s.phase==='finished')results()
  else{
    if(own()?.outAt!=null){
      canvas.style.cursor='auto'
    }
    if(own()?.outAt!=null&&was?.players.find(v=>v.id===id)?.alive){
      releaseMouse();reset()
      note(own().cause?.bite?'Von Zombies erwischt':'Ausgeschieden',1500)
    }
    hud()
    if(!was?.players.find(v=>v.id===id)?.alive&&active()){angle=own().a;motion.reset()}
    board.accept(s,id,prefs,sound)
  }
}

const keys=new Map()
let angle=0,locked=false,cursor=null,held=new Set(),axes={},combo=false,last='',sent=0
function modal(){return document.querySelector('dialog[open]')||parent.document.querySelector('dialog[open]')}
function value(key){return Math.max(axes[key]||0,[...keys.values()].includes(key)?1:0)}
function command(action='',force=false){
  if(!active()||!ws)return
  let x=value('right')-value('left'),y=value('down')-value('up')
  const ax=value('aimR')-value('aimL'),ay=value('aimD')-value('aimU')
  if(!locked){
    if(ax||ay){angle=Math.atan2(ay,ax);cursor=null}
    else if(cursor)angle=aim(cursor,angle)
  }
  if(combo&&(x||y)){action='slide';combo=false}
  const fire=!!value('fire'),quiet=!!value('quiet')
  const a=Math.round(angle*1000)/1000,now=performance.now(),next=[x,y,a,fire,quiet].join()
  if(!force&&!action&&(now-sent<12||next===last&&now-sent<135))return
  last=next;sent=now
  send({type:'input',tick:state.t,seed:state.seed,seq:++seq,x,y,a,fire,quiet,action})
}
function reset(){
  keys.clear();held.clear();axes={};combo=false;cursor=null;motion.reset()
  command('',true)
}
function press(key){
  unlock()
  if(key==='ranks')return toggle()
  if(key==='lock'){locked=!locked;motion.reset()}
  if(key==='combo')combo=true
  command(['swap','slide','reload','bomb','slot0','slot1','slot2'].includes(key)?key:'',true)
}
function release(key){
  if(key==='combo'&&combo){combo=false;command('swap')}
  else command('',true)
}
function down(code,e){
  if(modal()||$('play').hidden)return
  const key=party.keys.action(game,code)
  if(!key)return
  e.preventDefault()
  if(keys.has(code)||e.repeat)return
  keys.set(code,key);press(key)
}
function up(code){
  const key=keys.get(code)
  if(keys.delete(code))release(key)
}
addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey)down(e.code,e)})
addEventListener('keyup',e=>up(e.code))
addEventListener('blur',()=>{releaseMouse();reset()})
addEventListener('lancade-keys',()=>{reset();controls();layout=null})
addEventListener('pointerdown',unlock)
function releaseMouse(){
  motion.reset();cursor=null
  if(document.pointerLockElement===$('board'))document.exitPointerLock()
}
document.addEventListener('pointerlockchange',()=>{
  motion.reset()
  if(!document.pointerLockElement){
    for(const code of [...keys.keys()])if(code.startsWith('Mouse'))up(code)
  }else if(state?.phase!=='play'||modal())releaseMouse()
})
function mouse(e){
  if(e.pointerType==='touch'||modal()||!active()||locked)return
  if(prefs.mouseAim){
    const rect=canvas.getBoundingClientRect()
    if(!rect.width||!rect.height)return
    if(document.pointerLockElement===canvas){
      if(!e.movementX&&!e.movementY)return
      cursor=moveTarget(cursor||board.fallback(angle),rect,e.movementX,e.movementY,prefs.sensitivity/100)
    }else cursor=pointerTarget(rect,e.clientX,e.clientY)
    return
  }
  const a=motion.move(e.movementX,e.movementY,e.timeStamp)
  if(a!=null){angle=a;cursor=null}
}
const canvas=$('board')
// Pointer Lock delivers mousemove even in browsers that suppress pointermove.
canvas.onpointermove=e=>{if(!document.pointerLockElement)mouse(e)}
canvas.onmousemove=e=>{if(document.pointerLockElement===canvas)mouse(e)}
canvas.onpointerdown=e=>{
  if(e.pointerType==='touch'||modal())return
  if(prefs.mouseAim)mouse(e)
  if(!document.pointerLockElement){
    canvas.setPointerCapture(e.pointerId)
    if(active()&&e.button===0&&canvas.requestPointerLock){
      try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
    }
  }
  down('Mouse'+e.button,e)
}
addEventListener('keydown',e=>{if(e.key==='Escape')releaseMouse()})
addEventListener('pointerup',e=>{if(e.pointerType!=='touch')up('Mouse'+e.button)})
$('board').onpointercancel=reset
$('board').oncontextmenu=e=>e.preventDefault()
$('ammo').onpointerdown=e=>{e.preventDefault();command('reload')}
function menuAction(key){
  const dialog=document.querySelector('dialog[open]')
  if(dialog){if(['back','confirm','stats'].includes(key))dialog.close();return}
  if(state.phase==='finished'){
    const map={start:['again'],back:['reportBack'],confirm:['skipReport','nextAward'],stats:['details'],next:['finishReport']}
    map[key]?.map($).find(b=>!b.hidden&&!b.disabled)?.click()
    return
  }
  if(key==='add')$('add').click()
  else if(key==='start')$('start').click()
  else if(key==='back')party.back()
  else{
    const list=[...$('menu').querySelectorAll('button,select,input')].filter(v=>v.offsetWidth&&!v.disabled)
    const el=document.activeElement,idx=list.indexOf(el)
    if(key==='confirm'&&idx>=0)el.click()
    else if(el.tagName==='SELECT'&&['left','right'].includes(key)){
      el.selectedIndex=(el.selectedIndex+(key==='right'?1:-1)+el.length)%el.length
      el.dispatchEvent(new Event('change'))
    }else list[(idx+(['up','previous','left'].includes(key)?-1:1)+list.length)%list.length]?.focus()
  }
}

function poll(){
  let pad
  try{pad=navigator.getGamepads?.().find(v=>v?.connected!==false&&v)}catch{}
  const profile=$('play').hidden?game+'Menu':game
  if(layout?.profile!==profile){layout={profile,bind:party.keys.padLayout(profile)};held.clear()}
  const now=new Set()
  axes={}
  if(pad&&document.hasFocus()&&!parent.document.querySelector('dialog[open]')){
    for(const [key,codes] of Object.entries(layout.bind)){
      const v=Math.max(0,...codes.map(i=>i<32?Number(!!pad.buttons[i]?.pressed):(pad.axes[Math.floor((i-32)/2)]||0)*(i%2?1:-1)))
      if(v<.18)continue
      if(profile===game&&!modal())axes[key]=Math.min(1,v)
      if(v>.55)now.add(key)
    }
    for(const key of now)if(!held.has(key)){
      if(profile!==game||modal())menuAction(key)
      else press(key)
    }
  }
  if(profile===game)for(const key of held)if(!now.has(key))release(key)
  held=now
}
let paused=false
function frame(now){
  if(state){
    poll()
    if(!$('play').hidden){
      const next=board.prepare(state,id,now)
      if(modal()){if(!paused){releaseMouse();reset()}paused=true}
      else {paused=false;command()}
      board.draw(state,id,next,prefs,angle,locked,cursor)
    }
  }
  requestAnimationFrame(frame)
}
function connect(){
  if(!party||stopped)return
  const socket=ws=party.gameSocket(window)
  if(!socket)return
  socket.onmessage=({data})=>{
    if(socket!==ws)return
    const m=JSON.parse(data)
    if(m.type==='welcome'){id=m.id;note('');state=null}
    if(m.type==='state')snapshot(m.state)
    if(m.type==='error')note(m.message,2500)
  }
  socket.onclose=({code})=>{
    if(stopped||socket!==ws)return
    releaseMouse();reset();$('start').disabled=true
    if(code>=4001&&code<=4004){note(code===4002?'In einem anderen Tab aktiv.':'Spiel geschlossen.');return}
    note('Verbindung unterbrochen · Verbinde erneut …')
    retry=setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{releaseMouse();stopped=true;clearTimeout(retry);ws?.close()})
await ready
guide()
controls()
connect()
requestAnimationFrame(frame)
