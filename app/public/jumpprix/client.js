import {rosterBots} from '../bot-controls.js'
import {move,controls,FLOWER,ITEMS,courseFor,clamp,switched,P_MAX} from './course.js'
import {tracks} from './tracks.js'
import {characters} from './characters.js'
import {draw,map,photo,inventory,preview} from './draw.js'
import {unlock,sounds,audio,stop,finish} from './audio.js'
import {gameReport,statistics} from '../ceremony.js'
const party=parent.PARTY, $=id=>document.getElementById(id),game='jumpprix'
const podium=gameReport('Jump Prix'),keys=party?.keys
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
const levels=['Leicht','Mittel','Schwer'],held=new Map()
let camera={}
let socket,stopped=false,seq=0,pending=[],id,state,old,received,follow,last,mode,layout={},padBefore=new Set()
let fx=!matchMedia('(prefers-reduced-motion: reduce)').matches,music=true
const time=ms=>Math.floor(Math.round(ms)/60000)+':'+(Math.round(ms)%60000/1000).toFixed(3).replace('.',',').padStart(6,'0')
const me=()=>state?.players.find(p=>p.id===id)
const ranked=()=>state.players.slice().sort((a,b)=>a.rank-b.rank||(a.finish??0)-(b.finish??0))
const watching=()=>!me()||me().dnf||me().finish!=null
const send=m=>{if(socket?.readyState===1)socket.send(JSON.stringify(m))}
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
function node(tag,label,cls){
  const n=document.createElement(tag);if(cls)n.className=cls
  if(label!=null)n.textContent=label
  return n
}
function preferences(){
  $('fx').setAttribute('aria-pressed',fx)
  $('audio').setAttribute('aria-pressed',music)
  try{localStorage.setItem(game+'.options',JSON.stringify({fx,music}))}catch{}
}
try{
  const opt=JSON.parse(localStorage.getItem(game+'.options'))
  fx=opt?.fx??fx;music=opt?.music??music
}catch{}
preferences()
if(!music)audio(false)
$('fx').onclick=()=>{fx=!fx;preferences()}
$('audio').onclick=()=>{music=!music;audio(music);preferences()}
for(const ev of ['pointerdown','keydown'])addEventListener(ev,unlock)
const thumbnail=node('canvas')
thumbnail.id='trackPreview'
thumbnail.width=384;thumbnail.height=208
function bindings(){
  if(!keys)return
  const kb=k=>keys.label(game,k),pad=k=>keys.padLabel(game,k)
  $('rules').replaceChildren()
  for(const [a,b] of [['Laufen',kb('left')+' und '+kb('right')],['Springen',kb('jump')+' · halten für weite Sprünge'],
    ['Item',kb('use')+' · '+kb('ranks')+' für die Rangliste'],['Gamepad',pad('jump')+' springt, '+pad('use')+' nutzt das Item.']]){
    const p=node('p');p.append(node('b',a+'  '),b);$('rules').append(p)
  }
  $('rules').append(thumbnail)
  for(const suffix of ['','Menu','Watch','Report'])layout[game+suffix]=keys.padLayout(game+suffix)
}
bindings()
addEventListener('lancade-keys',bindings)
function portrait(index){
  const pic=node('span',null,'head')
  pic.style.backgroundPositionY=(index*100/13)+'%'
  pic.title=characters[index]
  return pic
}
const choose=skin=>send({type:'skin',skin})
$('skin').replaceChildren(...characters.map(name=>node('option',name)))
$('skin').onchange=()=>choose($('skin').selectedIndex)
$('track').replaceChildren(...tracks.map(({id,name})=>new Option(name,id)))
$('track').onchange=()=>send({type:'track',track:$('track').value})
const cast=characters.map((name,i)=>{
  const button=node('button')
  button.append(portrait(i))
  button.onclick=()=>choose(i)
  $('cast').append(button)
  return button
})
function setup(){
  const self=me()
  $('skin').parentNode.hidden=!self
  $('skin').selectedIndex=self?.skin??0
  cast.forEach((button,i)=>{
    const owner=state.reserved.find(p=>p.skin===i&&p.id!==id)
    const label=characters[i]+(owner?' · '+owner.name:'')
    button.disabled=$('skin').options[i].disabled=!!owner
    button.title=label
    button.setAttribute('aria-label',label)
    button.setAttribute('aria-pressed',self?.skin===i)
  })
  const boss=id===state.hostId
  $('track').disabled=!boss
  $('track').value=state.track
  const course=courseFor(state)
  $('trackDetail').textContent=course.detail
  $('distance').textContent=Math.round(course.length)+' m · bis 2:30 min'
  $('sprintTips').hidden=course.classic==null
  for(const tip of document.querySelectorAll('.longRace'))tip.hidden=course.classic!=null
  thumbnail.setAttribute('aria-label',course.name)
  preview(thumbnail,course,self?.skin??0)
  $('seats').textContent=state.players.length+' / 12'
  $('bots').hidden=$('start').hidden=!boss
  rosterBots($('add'),{host:boss,players:state.players,isBot:p=>p.level!=null,
    remove:id=>send({type:'bot',action:'remove',id}),fill:$('fill')})
  $('start').disabled=state.players.length<2
  $('waiting').textContent=!boss?(me()?'Warte auf den Host':'Du schaust zu'):state.players.length<2?'Lade jemanden ein oder füge einen Bot hinzu.':''
  $('players').replaceChildren(...state.players.map(p=>{
    const row=node('div',null,'player'),pic=portrait(p.skin),name=node('b',p.name+(p.id===id?' · Du':''))
    party.portrait(name,p.id);row.append(pic,name)
    if(p.level!=null&&boss){
      const select=$('level').cloneNode(true),remove=node('button','×')
      select.removeAttribute('id');select.selectedIndex=p.level;select.setAttribute('aria-label','Stärke '+p.name)
      remove.setAttribute('aria-label',p.name+' entfernen')
      select.onchange=()=>send({type:'bot',action:'level',id:p.id,level:select.selectedIndex})
      remove.onclick=()=>send({type:'bot',action:'remove',id:p.id})
      row.append(select,remove)
    }else row.append(node('small',p.level!=null?levels[p.level]:p.id===state.hostId?'Host':'Gast'))
    return row
  }))
}
for(const action of ['add','fill'])$(action).onclick=()=>send({type:'bot',action,level:$('level').selectedIndex})
$('start').onclick=()=>{unlock();send({type:'start'})}
function results(){
  const host=state.hostId===id,session=state.session,report=state.report
  const rows=ranked().map(p=>({...p,own:p.id===id,hint:characters[p.skin]+(p.level!=null?' · '+levels[p.level]:''),
    detail:p.out?'Ausgestiegen':p.dnf?'Zeitlimit · '+Math.floor(p.x)+' m':p.shortcuts+' Abkürzungen · '+p.dragons+'/5 Drachenmünzen',
    values:[p.shortcuts,p.falls,p.dnf?'DNF':time(p.finish)]}))
  const finish=rows.filter(p=>!p.dnf)
  const gap=finish.length>=2?finish[1].finish-finish[0].finish:Infinity
  podium.extra.replaceChildren()
  if(gap<150){
    const image=node('canvas',null,'photo')
    image.setAttribute('aria-label','Fotofinish · Abstand beim ersten Zieleinlauf')
    photo(image,finish,courseFor(state).length);podium.extra.append(image)
  }
  podium.present({host,session,rows,report,send,canAdvance:!!me(),columns:['Wege','Stürze','Zeit'],
    meta:gap<150?'Fotofinish · '+gap.toFixed(2).replace('.',',')+' ms':courseFor(state).name+' · '+Math.round(courseFor(state).length)+' m',
    summary:()=>!finish.length?{name:'Zeitlimit',label:'Keine Zielankunft',info:'Reihenfolge nach Streckenfortschritt'}:null,
    again:host&&(()=>send({type:'start'})),againLabel:'Revanche',
    back:host?()=>send({type:'lobby'}):()=>party.back(),backLabel:host?'Startfeld':'Zur Lobby',
    onStep:({from,done,paid})=>{if(podium.extra.firstChild)podium.extra.firstChild.hidden=from>0||(!done&&paid>0)},
    stats:box=>box.append(statistics(['#','Name',...courseFor(state).gates.map(x=>Math.round(x)+' m'),'Wege','Geheim','Drachen','Stürze','Abwehr','Gewinn','Ziel'],rows.map(p=>({
      values:[p.rank,p.name,...Array.from({length:4},(_,i)=>p.split[i]!=null?time(p.split[i]):'–'),p.shortcuts,p.secrets+'/3',p.dragons+'/5',p.falls,p.defends,p.gain,p.dnf?Math.floor(p.x)+' m':time(p.finish)]})))),
    description:'Zielzeit entscheidet. Unter 1 ms gilt ein geteilter Platz. DNF nach Fortschritt, ohne Session-Punkte. Titel ändern den Rang nicht.'})
}
function snapshot(s){
  if(state?.round===s.round&&state?.phase==='race'&&s.t<state.t)return
  const oldPhase=state?.phase
  const changed=oldPhase!==s.phase||state.round!==s.round
  old=changed?null:state;state=s;received=performance.now()
  if(changed){
    camera={}
    follow=null;pending=[];held.clear();last='';$('liveRanks').hidden=true
    $('world').setAttribute('aria-label','Rennstrecke '+courseFor(s).name)
    const race=s.phase==='race'
    document.body.classList.toggle('playing',race)
    $('hud').hidden=!race
    $('watch').hidden=$('touch').hidden=$('hint').hidden=$('center').hidden=true
    if(s.phase!=='finished')podium.stop()
  }
  if(s.phase==='lobby'){if(changed)stop();return setup()}
  if(s.phase==='finished'){
    if(changed&&oldPhase==='race'&&s.players.some(p=>p.finish!=null))finish()
    else if(changed)stop()
    return results()
  }
  const player=me()
  seq=Math.max(seq,player?.ack||0)
  pending=pending.filter(m=>m.seq>player?.ack)
  $('watch').hidden=!watching()
  $('touch').hidden=!touch||watching()
  const focus=focusPlayer()
  if(focus)sounds(s,focus,player)
  if(!$('liveRanks').hidden)showRanks()
}
function focusPlayer(){
  if(!watching())return me()
  return state.players.find(p=>p.id===follow)??ranked().find(p=>!p.dnf&&p.finish==null)??ranked()[0]
}
function changeFocus(dir){
  if(!watching())return
  const list=ranked(),i=list.indexOf(focusPlayer())
  follow=list[(i+dir+list.length)%list.length].id
}
$('prev').onclick=()=>changeFocus(-1)
$('next').onclick=()=>changeFocus(1)
function showRanks(){
  const list=ranked()
  const key=list.map(p=>p.id+'-'+p.rank+'-'+(p.finish??Math.floor(p.x))).join('/')
  if($('liveRanks').dataset.key===key)return
  $('liveRanks').dataset.key=key
  $('liveRanks').replaceChildren(...list.map(p=>{
    const button=node('button',p.rank+'. '+p.name+' · '+(p.finish!=null?time(p.finish):p.dnf?'Aus':Math.floor(p.x)+' m'),p.id===id?'mine':'')
    button.onclick=()=>{if(watching())follow=p.id;$('liveRanks').hidden=true}
    return button
  }))
}
$('rank').onclick=()=>{if(!($('liveRanks').hidden=!$('liveRanks').hidden))showRanks()}
function phase(){
  return game+(state?.phase==='lobby'?'Menu':state?.phase==='finished'?'Report':watching()?'Watch':'')
}
function input(){
  if(state?.phase!=='race'||watching())return
  const set=new Set(held.values()),cmd={dir:+set.has('right')-set.has('left'),walk:set.has('walk'),jump:set.has('jump'),use:set.has('use')}
  const hash=JSON.stringify(cmd)
  if(hash===last)return
  last=hash
  const msg={...cmd,seq:++seq,type:'input',round:state.round}
  pending.push({...msg,at:performance.now()});send(msg)
}
function action(key,a){
  if(!a||!state)return
  if(a==='ranks')return $('rank').click()
  if(phase()===game){held.set(key,a);input();return}
  if(phase()===game+'Watch')return changeFocus(a==='left'?-1:1)
  if(phase()===game+'Menu'){
    if(a==='start'||a==='add')return $(a).click()
    if(a==='back')return party.back()
    const buttons=[...$('panel').querySelectorAll('button:enabled,select:enabled,summary')].filter(e=>e.offsetWidth)
    const i=buttons.indexOf(document.activeElement)
    if(a==='confirm')return buttons[i]?.click()
    if((a==='left'||a==='right')&&buttons[i]?.tagName==='SELECT'){
      const select=buttons[i],n=select.options.length
      let index=select.selectedIndex
      do{index=(index+(a==='left'?n-1:1))%n}while(index!==select.selectedIndex&&select.options[index].disabled)
      if(index===select.selectedIndex)return
      select.selectedIndex=index
      return select.dispatchEvent(new Event('change'))
    }
    const step=['previous','up','left'].includes(a)?-1:1
    buttons[(i+step+buttons.length)%buttons.length]?.focus()
    return
  }
  if($('statistics').open){if(['back','stats','next'].includes(a))$('statistics').close();return}
  const choice={next:'nextAward',stats:'details',back:'reportBack',again:'again',skip:'skipReport',end:'finishReport'}[a]
  if(choice&&!$(choice).hidden)$(choice).click()
}
function release(code){if(held.delete(code))input()}
function clear(){held.clear();input();padBefore.clear()}
addEventListener('blur',clear)
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!state||e.defaultPrevented)return
  const a=keys.action(phase(),e.code)||(phase()===game&&['ShiftLeft','ShiftRight'].includes(e.code)?'walk':null)
  if(a){e.preventDefault();if(!e.repeat)action(e.code,a)}
})
addEventListener('keyup',e=>release(e.code))
for(const el of [...$('touch').children,$('item'),$('world')]){
  el.oncontextmenu=e=>e.preventDefault()
  el.onpointerdown=e=>{
    if(el===$('world')&&e.pointerType!=='mouse'||e.button===1)return
    e.preventDefault();el.setPointerCapture(e.pointerId)
    action(e.pointerId,el.dataset.act||(el===$('item')||e.button===2?'use':'jump'))
  }
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>release(e.pointerId)
}
function pad(){
  if(!state||!document.hasFocus()||parent.document.querySelector('dialog[open]'))return
  let device
  try{device=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{return}
  const group=phase(),down=new Set()
  const pressed=n=>n<32?device.buttons[n]?.pressed:(device.axes[Math.floor((n-32)/2)]||0)*(n%2?1:-1)>.45
  if(device)for(const [a,codes] of Object.entries(layout[group]||{}))if(codes.some(pressed)){
    down.add(a)
    if(mode===group&&!padBefore.has(a)){unlock();action('pad'+a,a)}
  }
  for(const k of padBefore)if(!down.has(k))release('pad'+k)
  padBefore=down;mode=group
}
function display(now){
  // A fresh snapshot can trail the previous prediction by a tick. Keep
  // runners and camera on the same monotonic clock across packet boundaries.
  const ticks=clamp(Math.max(Math.round((now-received)*.06),(camera.tick??state.t)-state.t),0,6)
  const s={...state,t:state.t+ticks}
  const ratio=old?clamp(ticks/Math.max(1,state.t-old.t),0,1):1
  if(old?.fireballs&&state.fireballs){
    const previous=new Map(old.fireballs.map(r=>[r.id,r]))
    s.fireballs=state.fireballs.map(r=>{
      const b=previous.get(r.id)
      return b&&r.burst==null?{...r,x:b.x+(r.x-b.x)*ratio,y:b.y+(r.y-b.y)*ratio}:r
    })
  }
  if(state.actors&&old?.actors){
    const blend=(a,b)=>b&&a.kind===b.kind&&!b.hidden?
      {...a,x:b.x+(a.x-b.x)*ratio,y:b.y+(a.y-b.y)*ratio}:a
    s.actors=state.actors.map(a=>a&&blend(a,old.actors[a.id]))
    for(const key of ['shots','fire'])s[key]=state[key].map(r=>blend(r,old[key].find(b=>b.id===r.id)))
    for(const key of ['drops','mounts','props'])s[key]=state[key].map(r=>blend(r,old[key].find(b=>
      b.at===r.at&&b.item===r.item&&b.kind===r.kind&&Math.abs(b.x-r.x)<.6&&Math.abs(b.y-r.y)<.6)))
  }
  s.players=state.players.map((p,i)=>{
    const prior=old?.players[i]
    if(p.id!==id||watching()){
      if(!prior||p.reset>s.t||Math.abs(prior.x-p.x)>2)return p
      return {...p,x:prior.x+(p.x-prior.x)*ratio,y:prior.y+(p.y-prior.y)*ratio}
    }
    const copy={...p}
    let j=0
    for(let n=1;n<=Math.max(ticks,pending.length?1:0);n++){
      const t=state.t+n
      while(j<pending.length&&pending[j].at<=received+n*1000/60)controls(copy,pending[j++],t)
      if(t>=0)move({...state,t},copy)
    }
    return copy
  })
  const focus=focusPlayer(),p=s.players[focus.slot],watch=watching()
  const feet=draw($('world'),s,p,!watch,fx,touch&&!watch,camera)
  // Keep the landing cue clear of the runner during high jumps.
  const hintBox=$('hint')
  if(feet<.28+51/camera.height)hintBox.classList.add('below')
  else if(feet>.34+51/camera.height)hintBox.classList.remove('below')
  map($('map'),s,p)
  const t=s.t,elapsed=Math.max(0,t)
  text($('rank').firstChild,p.rank+' / '+s.players.length)
  text($('rank').lastChild,time(elapsed*1000/60).slice(0,-1))
  $('rank').style.setProperty('--charge',p.meter/P_MAX*100+'%')
  const charged=p.coins===5&&(!p.item||p.item===1)
  const reserve=!p.riding&&p.reserve
  const mouth=p.riding&&p.mouth!=='food'&&p.mouth
  const shooting=p.flower&&!p.riding&&!p.carry
  const icon=shooting?FLOWER:p.carry||mouth||reserve||(p.shield>elapsed?3:p.star>elapsed?1:p.boost>elapsed||charged?5:p.riding?'mount':p.cape?7:p.item||p.big&&6)
  const effect=shooting?'Feuerblume':mouth==='key'?'Schlüssel':mouth?'Ausspucken':p.carry==='key'?'Schlüssel':p.carry==='switch'?'P-Schalter':p.carry?'Werfen':reserve?'Reserve':
    p.shield>elapsed?'Schild':p.star>elapsed?'Superstern':
    p.boost>elapsed||charged?'Münzschub':p.riding?'Yoshi':p.cape?'Cape-Feder':ITEMS[p.item]||(p.big?'Superpilz':'Kein Item')
  inventory($('itemIcon'),icon,elapsed,fx,!!s.actors)
  text($('itemName'),effect)
  const timer=p.shield>elapsed?p.shield:p.boost
  const shots=shooting?s.fireballs.filter(r=>r.owner===p.slot&&r.burst==null).length:0
  const alternate=reserve?'Reserve':charged?'Münzschub':ITEMS[p.item]
  const sub=shooting?(2-shots)+'/2'+(alternate?' · '+alternate:''):p.carry?'Loslassen':timer>elapsed?((timer-t)/60).toFixed(1).replace('.',',')+' s':
    switched(s)?'P '+Math.ceil((s.pUntil-t)/60)+' s':p.coins+'/5'
  const {stages,blockAt,bonuses,name,length,classic,triangle}=courseFor(s)
  text($('item').lastChild,sub+'  ·  '+Math.max(0,Math.round(length-p.x))+' m')
  if(watch)text($('watcher'),p.name)
  const center=t<0?String(Math.ceil(-t/60)):t<36?'LOS!':p.reset>t?'Neuer Anlauf!':''
  $('center').hidden=!center;text($('center'),center)
  let hint=''
  if(me()?.finish!=null&&state.t-me().finish*.06<120)hint='Im Ziel · '+time(me().finish)
  else if(state.end-t<=1200)hint='Noch '+Math.max(0,Math.ceil((state.end-t)/60))+' s'
  else if(t<0)hint=name+' · '+stages[0][1]
  else if(p.blocked)hint='Spring über das Hindernis'
  else if(p.boost>elapsed&&t-p.bump<48)hint='Ausgebremst!'
  else if(t-p.saved<38)hint='Geblockt!'
  else if(t-p.hit<30)hint='Autsch!'
  else if(t-p.dragonAt<78&&(!s.actors||p.dragons<5))hint='Drachenmünze '+p.dragons+'/5 · Schub geladen'
  else if(p.carry)hint='Itemtaste loslassen zum Werfen'
  else if(t-p.life<84)hint='1-Up · schneller zurück nach einem Sturz'
  else if(t-p.keyAt<84)hint='Schlüsselloch · Schub geladen'
  else if(mouth)hint='Yoshi · Itemtaste zum Ausspucken'
  else if(t-p.mounted<120&&p.riding)hint='Yoshi · Itemtaste für die Zunge'
  else if(shooting&&t-p.ignite<150)hint='Feuerblume · Itemtaste zum Schießen'
  else if(shooting&&alternate&&(t-p.ignite<280||t-p.stored<100||t-p.pick<100))hint='Gehen + Item für Reserve, Schub oder Item'
  else if(reserve&&t-p.power<110)hint='Itemtaste · Reserve fallen lassen'
  else if(p.cape&&t-p.feather<130)hint='Cape · Sprung halten zum Gleiten'
  else if(p.climbing)hint='Von der Ranke abspringen'
  else if(s.actors&&bonuses.some(a=>a.item==='vine'&&s.opened[a.id]!=null&&Math.abs(a.x-p.x)<1.5))hint='Itemtaste halten zum Klettern'
  else if(t-p.grow<70&&p.big)hint='Superpilz · ein Treffer frei'
  else if(t-p.smashed<40&&p.star>t)hint='Superstern · '+p.starChain+' Treffer'
  else if(!p.riding&&s.loose.some(r=>r.x-p.x>-.6&&r.x-p.x<5&&Math.abs(r.y-p.y)<2))hint='Itemtaste halten zum Aufheben'
  else if(s.pStart>t||t-s.pStart<70)hint='P-Schalter · Münzen und Blöcke tauschen'
  else if(t-p.discovery<84)hint=p.secretName+' · Geheimweg '+p.secrets+'/3'
  else if(blockAt(p.x+5).secret&&p.x%30>24)hint='Folge den Rauten!'
  else if(blockAt(p.x).secret&&p.x%30<10&&p.openPath==null){
    if(p.wall&&p.wallUntil>=t)hint='Jetzt abspringen!'
    else if(p.air&&blockAt(p.x).secret.order[p.chain?.length||0]==='D')hint='Bei 2× erneut springen'
    else if(p.floor>=0&&p.x%30<blockAt(p.x).secret.launch+.6)hint='An der ersten Raute abspringen'
  }
  else if(blockAt(p.x).kind==='clock'&&p.x%30<17&&p.y<3)hint='Relaisbrücke · oben kippen, unten überholen'
  else if(bonuses.some(a=>!a.turn&&a.x-p.x<5&&a.x>p.x&&s.opened[a.id]==null))hint='Von unten ans Fragezeichen springen'
  else if(t-p.pick<50)hint=ITEMS[p.item]||''
  else if(p.split.length&&t-p.split.at(-1)*.06<108){
    const times=state.players.map(q=>q.split[p.split.length-1]).filter(Number.isFinite).sort((a,b)=>a-b)
    const split=p.split.at(-1),diff=split-times[0],prev=times[times.indexOf(split)-1]
    const sec=v=>'+'+(v/1000).toFixed(2).replace('.',',')+' s'
    hint='Tor '+p.split.length+' · '+(diff?sec(diff):'Bestzeit!')
    if(prev>times[0]&&innerWidth>640)hint+=' · Zum nächsten Platz '+sec(split-prev)
  }else if(!watch&&p.wall&&p.wallUntil>=t)hint='Jetzt abspringen!'
  else if(blockAt(p.x).walls&&p.x%30<8&&!p.lastWall)hint='Wandsprung · an jeder Wand erneut drücken'
  else if(triangle!=null&&triangle>p.x&&triangle-p.x<5)hint='Im Laufschritt aufs Dreieck für den oberen Weg'
  else if(classic!=null&&blockAt(p.x).parts.some(a=>a.kind==='spring'&&a.a-p.x<4&&a.z>p.x))hint='Notenblock · springen und oben erneut drücken'
  else if(classic==null&&p.x>24&&p.x<39)hint='Doppelsprung · in der Luft erneut drücken'
  else if(!watch&&t<550)hint=t<100?(touch?'▶ halten':'Loslaufen · '+keys.label(game,'right')):t<210?'Kurz tippen · kleiner Sprung':'Halten · weiter Sprung'
  else if(p.item===4&&t-p.pick<135)hint='P-Schalter · Münzen werden zu Blöcken'
  else if(blockAt(p.x+5).kind==='rail'&&p.x%30<6)hint='Oben landen · unten klappt die Brücke auf'
  else if(blockAt(p.x).kind==='pipes'&&p.x%30<8)hint='Über die Rohre auf die Pilzkappen springen'
  else if(p.x>length-20)hint='Endspurt!'
  else {const stage=stages.filter(([x])=>p.x>=x).at(-1);if(p.x-stage[0]<10&&p.x>50)hint=stage[1]}
  $('hint').hidden=!hint;text($('hint'),hint)
}
$('rank').append(node('span'),node('small'))
function frame(now){
  pad()
  if(state?.phase==='race')display(now)
  requestAnimationFrame(frame)
}
function connect(){
  if(stopped)return
  const ws=socket=party.gameSocket(window)
  ws.onmessage=e=>{
    if(socket!==ws)return
    const m=JSON.parse(e.data)
    if(m.type==='welcome'){id=m.id;$('notice').hidden=true;last='';pending=[]}
    if(m.type==='state')snapshot(m.state)
  }
  ws.onclose=e=>{
    if(stopped||socket!==ws)return
    stop();clear();$('notice').hidden=false
    if(e.code>=4001&&e.code<=4004){text($('notice'),'Rennen geschlossen oder in anderem Tab aktiv.');return}
    text($('notice'),'Verbindung unterbrochen · Neuer Versuch …')
    setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{stopped=true;stop();socket?.close()})
if(party){connect();requestAnimationFrame(frame)}else location.replace('/')
