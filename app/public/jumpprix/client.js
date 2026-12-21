import {move,controls,ITEMS,LENGTH,stages,clamp,blockAt} from './course.js'
import {draw,map,photo} from './draw.js'
import {unlock,sounds,audio} from './audio.js'
import {gameReport,statistics} from '../ceremony.js'
const party=parent.PARTY, $=id=>document.getElementById(id),game='jumpprix'
const podium=gameReport('Jump Prix'),keys=party?.keys
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
const levels=['Leicht','Mittel','Schwer'],held=new Map()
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
function bindings(){
  if(!keys)return
  const kb=k=>keys.label(game,k),pad=k=>keys.padLabel(game,k)
  $('rules').replaceChildren()
  for(const [a,b] of [['Laufen',kb('left')+' und '+kb('right')],['Springen',kb('jump')+' · halten für weite Sprünge'],
    ['Item',kb('use')+' · '+kb('ranks')+' für die Rangliste'],['Gamepad',pad('jump')+' springt, '+pad('use')+' nutzt das Item.']]){
    const p=node('p');p.append(node('b',a+'  '),b);$('rules').append(p)
  }
  for(const suffix of ['','Menu','Watch','Report'])layout[game+suffix]=keys.padLayout(game+suffix)
}
bindings()
addEventListener('lancade-keys',bindings)
function setup(){
  const boss=id===state.hostId
  $('seats').textContent=state.players.length+' / 12'
  $('bots').hidden=$('start').hidden=!boss
  $('add').disabled=$('fill').disabled=state.players.length>=12
  $('start').disabled=state.players.length<2
  $('waiting').textContent=!boss?(me()?'Bereit · Warte auf den Start':'Du schaust zu'):state.players.length<2?'Füge eine KI hinzu oder warte auf einen Gast.':''
  $('players').replaceChildren(...state.players.map(p=>{
    const row=node('div',null,'player'),pic=node('span',null,'head'),name=node('b',p.name+(p.id===id?' · Du':''))
    pic.style.backgroundPosition=(p.avatar%4*100/3)+'% '+Math.floor(p.avatar/4)*50+'%'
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
  const rows=ranked().map(p=>({...p,own:p.id===id,hint:p.level!=null?'KI · '+levels[p.level]:'',
    detail:p.out?'Ausgestiegen':p.dnf?'Zeitlimit · '+Math.floor(p.x)+' m':p.shortcuts+' Abkürzungen · '+p.falls+' Stürze',
    values:[p.shortcuts,p.falls,p.dnf?'DNF':time(p.finish)]}))
  const finish=rows.filter(p=>!p.dnf)
  const gap=finish.length>=2?finish[1].finish-finish[0].finish:Infinity
  podium.extra.replaceChildren()
  if(gap<150){
    const image=node('canvas',null,'photo')
    image.setAttribute('aria-label','Fotofinish · Abstand beim ersten Zieleinlauf')
    photo(image,finish);podium.extra.append(image)
  }
  podium.present({host,session,rows,report,send,canAdvance:!!me(),columns:['Wege','Stürze','Zeit'],
    meta:gap<150?'Fotofinish · '+gap.toFixed(2).replace('.',',')+' ms':'Dachschaden · 780 m',
    summary:()=>!finish.length?{name:'Zeitlimit',label:'Keine Zielankunft',info:'Reihenfolge nach Streckenfortschritt'}:null,
    again:host&&(()=>send({type:'start'})),againLabel:'Revanche',
    back:host?()=>send({type:'lobby'}):()=>party.back(),backLabel:host?'Startfeld':'Zur Lobby',
    onStep:({from,done,paid})=>{if(podium.extra.firstChild)podium.extra.firstChild.hidden=from>0||(!done&&paid>0)},
    stats:box=>box.append(statistics(['#','Name','150 m','300 m','450 m','630 m','Wege','Geheim','Stürze','Abwehr','Gewinn','Ziel'],rows.map(p=>({
      values:[p.rank,p.name,...Array.from({length:4},(_,i)=>p.split[i]!=null?time(p.split[i]):'–'),p.shortcuts,p.secrets+'/3',p.falls,p.defends,p.gain,p.dnf?Math.floor(p.x)+' m':time(p.finish)]})))),
    description:'Zielzeit entscheidet. Unter 1 ms gilt ein geteilter Platz. DNF nach Fortschritt, ohne Session-Punkte. Titel ändern den Rang nicht.'})
}
function snapshot(s){
  if(state?.round===s.round&&state?.phase==='race'&&s.t<state.t)return
  const changed=state?.phase!==s.phase||state.round!==s.round
  old=changed?null:state;state=s;received=performance.now()
  if(changed){
    follow=null;pending=[];held.clear();last='';$('liveRanks').hidden=true
    const race=s.phase==='race'
    document.body.classList.toggle('playing',race)
    $('hud').hidden=!race
    $('watch').hidden=$('touch').hidden=$('hint').hidden=$('center').hidden=true
    if(s.phase!=='finished')podium.stop()
  }
  if(s.phase==='lobby')return setup()
  if(s.phase==='finished')return results()
  const player=me()
  seq=Math.max(seq,player?.ack||0)
  pending=pending.filter(m=>m.seq>player?.ack)
  $('watch').hidden=!watching()
  $('touch').hidden=!touch||watching()
  const focus=focusPlayer()
  if(focus)sounds(s,focus)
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
  const set=new Set(held.values()),cmd={dir:+set.has('right')-set.has('left'),jump:set.has('jump'),use:set.has('use')}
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
    const buttons=[...$('panel').querySelectorAll('button:enabled,select,summary')].filter(e=>e.offsetWidth)
    const i=buttons.indexOf(document.activeElement)
    if(a==='confirm')return buttons[i]?.click()
    if((a==='left'||a==='right')&&buttons[i]?.tagName==='SELECT'){
      buttons[i].selectedIndex=(buttons[i].selectedIndex+(a==='left'?2:1))%3
      return buttons[i].dispatchEvent(new Event('change'))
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
  const a=keys.action(phase(),e.code)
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
  const delta=clamp((now-received)*.06,0,6),ticks=Math.round(delta),s={...state,t:state.t+ticks}
  const ratio=old?clamp(delta/Math.max(1,state.t-old.t),0,1):1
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
  draw($('world'),s,p,!watch,fx,touch&&!watch)
  map($('map'),s,p)
  const t=s.t,elapsed=Math.max(0,t)
  text($('rank').firstChild,p.rank+' / '+s.players.length)
  text($('rank').lastChild,time(elapsed*1000/60).slice(0,-1))
  const effect=p.shield>elapsed?'◆ Schild':p.boost>elapsed?'» Turbo':p.coins===5&&(!p.item||p.item===1)?'» Chip-Schub':ITEMS[p.item]||'Kein Item'
  text($('item').firstChild,effect)
  const timer=p.shield>elapsed?p.shield:p.boost
  const sub=timer>elapsed?((timer-t)/60).toFixed(1).replace('.',',')+' s':p.coins+'/5'
  text($('item').lastChild,sub+'  ·  '+Math.max(0,Math.ceil(LENGTH-p.x))+' m')
  if(watch)text($('watcher'),p.name)
  const center=t<0?String(Math.ceil(-t/60)):t<36?'LOS!':p.reset>t?'Neu verkabelt!':''
  $('center').hidden=!center;text($('center'),center)
  let hint=''
  if(me()?.finish!=null&&state.t-me().finish*.06<120)hint='Im Ziel · '+time(me().finish)
  else if(state.end-t<=1200)hint='Noch '+Math.max(0,Math.ceil((state.end-t)/60))+' s'
  else if(p.boost>elapsed&&t-p.bump<48)hint='Paketverlust!'
  else if(t-p.saved<38)hint='Geblockt!'
  else if(t-p.hit<30)hint='Autsch!'
  else if(t-p.discovery<84)hint=p.secretName+' · Geheimweg '+p.secrets+'/3'
  else if(blockAt(p.x+5).secret&&p.x%30>24)hint='Folge den Rauten!'
  else if(blockAt(p.x).secret&&p.x%30<10&&p.openPath==null){
    if(p.wall&&p.wallUntil>=t)hint='Jetzt abspringen!'
    else if(p.air&&blockAt(p.x).secret.order[p.chain?.length||0]==='D')hint='Bei 2× erneut springen'
    else if(p.floor>=0&&p.x%30<blockAt(p.x).secret.launch+.6)hint='An der ersten Raute abspringen'
  }
  else if(t-p.pick<50)hint=ITEMS[p.item]||''
  else if(p.split.length&&t-p.split.at(-1)*.06<108){
    const times=state.players.map(q=>q.split[p.split.length-1]).filter(Number.isFinite).sort((a,b)=>a-b)
    const split=p.split.at(-1),diff=split-times[0],prev=times[times.indexOf(split)-1]
    const sec=v=>'+'+(v/1000).toFixed(2).replace('.',',')+' s'
    hint='Tor '+p.split.length+' · '+(diff?sec(diff):'Bestzeit!')
    if(prev>times[0]&&innerWidth>640)hint+=' · Zum nächsten Platz '+sec(split-prev)
  }else if(!watch&&p.wall&&p.wallUntil>=t)hint='Jetzt abspringen!'
  else if(blockAt(p.x).walls&&p.x%30<8&&!p.lastWall)hint='Wandsprung · an jeder Wand erneut drücken'
  else if(p.x>24&&p.x<39)hint='Doppelsprung · in der Luft erneut drücken'
  else if(!watch&&t<550)hint=t<100?(touch?'▶ halten':'Loslaufen · '+keys.label(game,'right')):t<210?'Kurz tippen · kleiner Sprung':'Halten · weiter Sprung'
  else if(p.item===4&&!state.switches[Math.floor(p.x/30)]&&t-p.pick<135)hint='Weiche vor der nächsten Schiene nutzen'
  else if(p.x>86&&p.x<96)hint='Oben landen · unten klappt die Brücke auf'
  else if(p.x>750)hint='Endspurt!'
  else {const stage=stages.filter(([x])=>p.x>=x).at(-1);if(p.x-stage[0]<10&&p.x>50)hint=stage[1]}
  $('hint').hidden=!hint;text($('hint'),hint)
}
for(const el of [$('rank'),$('item')])el.append(node('span'),node('small'))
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
    clear();$('notice').hidden=false
    if(e.code>=4001&&e.code<=4004){text($('notice'),'Rennen geschlossen oder in anderem Tab aktiv.');return}
    text($('notice'),'Verbindung unterbrochen · Neuer Versuch …')
    setTimeout(connect,650)
  }
}
addEventListener('pagehide',()=>{stopped=true;socket?.close()})
if(party){connect();requestAnimationFrame(frame)}else location.replace('/')
