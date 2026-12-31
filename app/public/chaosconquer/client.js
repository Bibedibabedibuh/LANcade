import {chart,districtAt} from './districts.js'
import {gameReport,statistics} from '../ceremony.js'
import {botSeat,rosterBots} from '../bot-controls.js'
import {scene} from './scene.js'
import {palettes} from './environment.js'
import {mixer} from './audio.js'
import {production} from './production.js'
import {battle} from './battle.js'
import {startingOrder,fieldFor,capacity,endingMs,neutral,teamName,badge,types,builds,colors,clamp,dist,targetPoint} from './rules.js'
let layout=fieldFor(),{map,rx,ry}=layout
const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const text=(id,val)=>{if($(id).textContent!==String(val))$(id).textContent=val}
const button=(label,fn)=>{const e=document.createElement('button');e.textContent=label;e.onclick=fn;return e}
const ui={ids:[],site:null,team:-1},keys=new Set(),podium=gameReport('Chaos & Conquer')
let ws,s,prev,received,seq=0,visitor,closed,view,alertTimer,signature,mode,drag,retry,overview
const host=()=>s?.hostId===ui.id&&!visitor
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify({round:s?.round,...m}))}
const act=(action,data={})=>{if(ui.team>=0&&!s.countdown)send({type:'action',seq:++seq,action,ids:ui.ids,...data})}
const notify=msg=>{text('notice',msg);clearTimeout(alertTimer);alertTimer=setTimeout(()=>text('notice',''),2500)}
const time=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')
const own=()=>visitor?null:s.players.find(p=>p.id===ui.id&&!p.dnf)
const squad=()=>s.units.filter(u=>u.owner===ui.seat)
const selected=()=>s.sites[ui.site]
const pref=()=>window.lcPersonal??{}
const sound=mixer(),events=battle(sound,notify)
for(const name of ['pointerdown','keydown','touchend'])addEventListener(name,sound.unlock,{capture:true})
document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.silence()})
$('soundFx').onclick=()=>{
 const enabled=sound.toggle()
 $('soundFx').ariaPressed=String(enabled);text('soundFx',enabled?'Ton an':'Ton aus')
 if(enabled)sound.play('order')
}
function goTo(point){
 overview=null;view?.focus(point.x,point.y,Math.min(view.cam.span,68))
}
$('front').onclick=()=>{if(ui.contacts?.length)goTo(ui.contacts[0])}
$('overview').onclick=()=>{
 if(!view)return
 if(overview){view.focus(overview.x,overview.y,overview.span);overview=null}
 else{overview={...view.cam};view.focus(0,0,view.overviewSpan(),true)}
}
const english=document.documentElement.lang==='en'
const bot=(action,id,level)=>send({type:'bot',action,id,level})
function preview(area,players){
 const el=$('preview'),c=el.getContext('2d')
 const order=startingOrder(players,s.mode,s.rotate?s.round:0)
 const scale=Math.min(466/area.map.width,266/area.map.height)
 c.fillStyle='#132b35';c.fillRect(0,0,520,300)
 c.save();c.translate(260,150);c.scale(scale,scale)
 const disc=(x,y,r,color)=>{
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
 }
 const palette=palettes[s.landscape]
 chart(c,area,palette.map,palette.water)
 c.fillStyle=palette.block
 for(const a of area.yards)c.fillRect(a.x-a.w,a.y-a.h,a.w*2,a.h*2)
 for(const [x,y,a,b,w,walk] of area.lanes){
  c.strokeStyle=walk?'#ffcd61':palette.road
  c.lineWidth=Math.max(2/scale,w*.72);c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
 }
 for(const v of area.sites)if(v.kind!=='hq')disc(v.x,v.y,4/scale,v.kind==='crane'?'#86deff':'#ffce7a')
 c.restore()
 c.textAlign='center';c.font='bold 15px system-ui'
 for(const [i,p] of order.entries()){
  const a=area.sites[i],x=260+a.x*scale,y=150+a.y*scale
  const label=badge(p,i)
  c.fillStyle='#112633';c.fillRect(x-32,y-12,64,24)
  c.fillStyle=colors[s.mode==='teams'?p.team:i];c.fillText(label,x,y+5,60)
 }
}
function lobby(){
 const boss=host(),all=s.players
 $('minutes').value=s.minutes;$('minutes').disabled=!boss
 const area=fieldFor(all.length),team=s.mode==='teams'&&all.length>=3
 preview(area,all)
 $('battleMode').dataset.duel=String(all.length<3);$('battleMode').value=s.mode;$('battleMode').disabled=!boss||all.length<3
 $('rotate').checked=s.rotate;$('rotate').disabled=!boss
 $('landscape').value=s.landscape;$('landscape').disabled=!boss
 for(const key of ['dayNight','weather']){
  $(key).checked=s[key];$(key).disabled=!boss
 }
 text('forecast','· '+palettes[s.landscape].forecast[english?1:0])
 $('alliance').hidden=!team;$('balance').hidden=!boss
 $('teamCount').replaceChildren(...Array.from({length:Math.max(1,all.length-2)},(_,i)=>new Option(i+2,i+2)))
 $('teamCount').value=s.teams;$('teamCount').disabled=!boss||all.length<=3
 const groups=Array.from({length:s.teams},(_,i)=>all.filter(p=>p.team===i))
 text('distribution',groups.map((a,i)=>'T'+(i+1)+' · '+a.length+(a.length===1?' HQ (':' HQs (')+a.filter(p=>p.bot==null).length+' Spieler, '+a.filter(p=>p.bot!=null).length+(a.filter(p=>p.bot!=null).length===1?' Bot)':' Bots)')).join('  /  '))
 text('teams','Stahlhafen · '+(all.length<3?'Duell':team?groups.map(a=>a.length).join(' vs '):all.length+' Einzelspieler'))
 text('size',area.map.width+' × '+area.map.height+' m · '+area.sectors+(english?' sectors':' Sektoren'))
 text('count',all.length+' / '+capacity)
 $('bots').hidden=$('start').hidden=!boss
 $('start').disabled=!boss||all.length<2||all.some(p=>!p.online)||!view
 // Removing the last bot follows creation order, even after a team swap.
 rosterBots($('add'),{host:boss,players:all,capacity,isBot:p=>p.bot!=null,
  remove:id=>bot('remove',id),fill:$('fill'),clearButton:$('clear')})
 text('waiting',!view?'WebGL 2 erforderlich · Hardwarebeschleunigung aktivieren':!boss?'Warte auf den Host':all.length<2?'Mindestens zwei Plätze · Freunde einladen oder Bot hinzufügen.':team&&groups.some(a=>a.length!==groups[0].length)?'Ungleiche Teams · Ein Hauptquartier pro Platz. Bot hinzufügen oder Teams neu verteilen.':'')
 $('roster').replaceChildren(...all.slice().sort((a,b)=>a.team-b.team).map(p=>{
  const row=document.createElement('div'),n=document.createElement('span')
  n.textContent=p.name+(p.online?'':' · offline')
  if(p.bot!=null)n.className='room-bot-name'
  row.className='seat';row.dataset.roomPlayer=p.id;row.append(n)
  party.portrait(n,p.id);party.tintName(n,p.id)
  const label=document.createElement('small')
  const side=team?'T'+(p.team+1):'#'+(p.seat+1)
  label.className='room-team-side'
  label.title=label.ariaLabel=team?teamName(p.team):p.name
  label.textContent=side;label.style.color=colors[p.team]
  row.append(label)
  if(boss&&team){
   const swap=document.createElement('select')
   swap.dataset.team='assign';swap.add(new Option('Team '+(p.team+1),''));swap.ariaLabel='Team für '+p.name
   if(groups[p.team].length>1)groups.forEach((_,i)=>{if(i!==p.team)swap.add(new Option('→ Team '+(i+1),'t'+i))})
   for(const q of all)if(q.team!==p.team)swap.add(new Option('⇄ '+q.name,'s'+q.id))
   swap.onchange=()=>{if(swap.value)send(swap.value[0]==='t'?{type:'team',id:p.id,value:+swap.value.slice(1)}:{type:'swap',id:p.id,other:swap.value.slice(1)})}
   row.append(swap)
  }
  if(p.bot!=null)botSeat(row,{host:boss,name:p.name,level:p.bot,
   change:value=>bot('level',p.id,value),remove:()=>bot('remove',p.id)})
  return row
 }))
}
for(const action of ['add','fill','clear'])$(action).onclick=()=>bot(action)
$('battleMode').onchange=e=>send({type:'mode',value:e.target.value})
$('teamCount').onchange=e=>send({type:'teams',value:+e.target.value})
$('balance').onclick=()=>send({type:'balance'})
$('rotate').onchange=e=>send({type:'rotate',value:e.target.checked})
for(const type of ['landscape','dayNight','weather']){
 $(type).onchange=e=>send({type,value:type==='landscape'?e.target.value:e.target.checked})
}
$('minutes').onchange=e=>send({type:'minutes',value:+e.target.value})
$('start').onclick=()=>send({type:'start'})
function report(){
 const rows=s.players.slice().sort((a,b)=>(a.rank??99)-(b.rank??99)).map(p=>({...p,rank:p.dnf?null:p.rank,own:p.id===ui.id,
  detail:p.dnf?'Aufgabe':s.mode==='teams'?teamName(p.team):'HQ '+(p.seat+1),values:[p.dnf?'DNF':s.score[p.team],p.caps,p.kills]}))
 const setup=()=>send({type:'lobby'})
 podium.present({host:host(),session:false,report:s.report,rows,send,canAdvance:!visitor,meta:'Stahlhafen · '+s.reason,
  columns:['Sektoren','Erobert','Abschüsse'],again:host()&&setup,againLabel:'Zur Aufstellung',back:()=>party.back(),backLabel:'Zur Lobby',
  summary:()=>({label:s.reason,name:s.winner==null?'Unentschieden':s.standings[0].label,info:(s.standings[0]?.score??0)+' Sektoren'}),
  stats:box=>box.append(statistics(['Spieler','HQ','Sektoren','Sektorsekunden'],s.players.map(p=>({values:[p.name,Math.ceil(s.sites[p.seat].hp/15)+'%',p.sectors,Math.floor(p.seconds/20)]}))))})
}
function panel(){
 const a=selected(),all=s.units.filter(u=>ui.ids.includes(u.id))
 const mine=a&&a.owner===ui.seat
 const key=[a?.id,a?.owner,a?.version,ui.ids.join(','),ui.team].join('|')
 if(key!==signature){
  signature=key
  const actions=$('actions');actions.replaceChildren()
  if(mine||a?.kind==='crane'&&a.team===ui.team){
   for(const k of builds[a.kind]){
    const b=button(types[k].name,e=>act('build',{site:a.id,version:selected().version,k,append:e.shiftKey}))
    b.title=types[k].role+' · Umschalt zum Vormerken';actions.append(b)
   }
   if(a.kind==='crane')actions.append(button(mine?'Übersetzen':'Überfahrt anfragen',()=>{
    const u=squad().find(u=>u.k<2&&dist(u,a)<=3&&!u.lift)
    if(u)act('lift',{site:a.id,unit:u.id});else notify('Infanterie zum Transportkran schicken')
   }))
   else actions.append(button('Sammelpunkt',()=>targetMode('rally')))
  }
 }
 $('progress').hidden=!a
 if(a){
  text('title',a.name+' · '+(s.players[a.owner]?.name??'Neutral'))
  $('title').style.color=colors[a.owner]
  const {pct,wait}=production(a)
  const status=a.owner===neutral?'Erobern':wait?'Fertig · Einheitenlimit erreicht':Math.floor(pct*100)+'%'
  text('current',!a.hp?'Stillgelegt':(a.contested?'Umkämpft · ':'')+(a.k==null?(a.cool?Math.ceil(a.cool/20)+' s':'Infanterie im Kreis nötig'):
   types[a.k].name+' · '+status+(a.queue?.length?' → '+a.queue.map(k=>types[k].name).join(' → '):'')))
  $('progress').value=pct
 }else{
  $('title').style.color=colors[ui.seat]??'#fff'
  text('title',all.length===1?types[all[0].k].name:all.length?all.length+' Verbände':'Stahlhafen')
  const type=all.length===1?types[all[0].k]:null
  text('current',type?Math.ceil(all[0].hp)+' / '+type.hp+' LP · Reichweite '+type.range+'\n'+type.role:all.length?'Rechtsklick für Auftrag · ⇧ anhängen':ui.team<0?'Zuschauer':'Ziehen zum Auswählen · ? für Hilfe')
 }
 $('zone').hidden=$('assist').hidden=s.mode!=='teams'
 $('stop').disabled=!all.length
 $('bar').hidden=ui.team<0
}
// Let the final impact finish before the shared awards animation takes over.
let finale
function receive(next){
 if(finale&&next.phase==='finished'&&next.round===s?.round&&next.report?.elapsed<0){s=next;return}
 clearTimeout(finale);finale=null
 $('play').classList.remove('closing')
 if(next.phase==='finished'&&next.report?.elapsed<0&&view&&s?.phase==='running'){
  s=next
  const age=Math.max(0,endingMs+s.report.elapsed)
  received=performance.now()-age
  $('play').classList.add('closing')
  ui.ids=[];ui.site=null;ui.contacts=[];ui.drag=drag=null
  sound.silence()
  if(s.fallen?.length){
   for(const [ms,key,pan] of [[180,'cannon',0],[390,'collapse',-.27],[680,'blast',.32],[950,'collapse',.15]]){
    if(ms>=age-100)sound.play(key,.88,pan,Math.max(0,(ms-age)/1000),true)
   }
  }
  if(age<1750)sound.play(s.winner===ui.team?'claim':'loss',.72,0,(1750-age)/1000)
  finale=setTimeout(()=>{
   finale=null;$('play').hidden=true;sound.silence()
   if(!closed&&s?.phase==='finished'){
    s.report.elapsed=0;report()
   }
  },Math.max(0,endingMs-age))
  return
 }
 const changed=s?.phase!==next.phase||s?.round!==next.round
 prev=changed?null:s;s=next;received=performance.now()
 ui.seat=visitor||own()?.out!=null?-1:own()?.seat??-1
 ui.team=ui.seat<0?-1:own().team
 if(changed){
  $('setup').hidden=document.querySelector('header').hidden=s.phase!=='lobby'
  $('play').hidden=s.phase!=='running'
  if(s.phase!=='finished')podium.stop()
  if(s.phase==='running'){
   const nextLayout=fieldFor(s.players.length)
   if(layout!==nextLayout||view?.landscape!==s.landscape){
    view?.close()
    layout=nextLayout;({map,rx,ry}=layout)
    view=scene($('harbor'),field,$('mini'),layout,s.landscape)
   }
   pointer=null;ui.cursor=null;$('padCursor').hidden=true
   ui.ids=[];ui.site=null;mode=signature=drag=ui.drag=null;keys.clear()
   $('manual').hidden=true;$('ping').classList.remove('on')
   overview=null;events.reset(s);ui.contacts=[]
   const start=s.sites[ui.seat]
   view?.focus((start?.x??0)*.95,(start?.y??0)*.95,94)
   $('orders').focus()
  }
 }
 if(s.phase==='lobby'){if(changed)sound.silence();return lobby()}
 if(s.phase==='finished'){sound.silence();return report()}
 ui.ids=ui.ids.filter(id=>s.units.some(u=>u.id===id))
 const me=own(),table=s.standings??[],rank=table.find(a=>a.team===me?.team)
 text('west','⚑ '+(rank?.score??0));text('east',rank?'#'+rank.rank:'–');text('clock',time(Math.ceil((s.max-s.tick)/20)))
 text('countdown',s.countdown||'')
 const loc=view?.cam
 const district=loc?districtAt(layout,loc.x,loc.y)[0]:'Stahlhafen'
 const caption=$('sector').querySelector('small')
 if(caption.textContent!==district.toUpperCase())caption.textContent=district.toUpperCase()
 text('team',ui.team<0?me?'Ausgeschieden':'Zuschauer':badge(me)+' · '+squad().length+'/'+layout.limit)
 $('team').style.color=colors[ui.seat]??'#fff'
 text('partner',ui.team<0?'Freie Kamera':s.mode==='teams'?'T'+(ui.team+1)+' · '+teamName(ui.team)+' · '+(rank?.active??s.players.filter(p=>p.team===ui.team).length)+' HQs':'Einzelkommando')
 const key=table.map(r=>[r.team,r.rank,r.active,r.score,r.label].join()).join('|')
 if($('ranks').dataset.key!==key){
  $('ranks').dataset.key=key
  $('ranks').replaceChildren(...table.map(r=>{
   const row=document.createElement('div')
   const group=s.players.filter(p=>p.team===r.team)
   row.textContent='#'+r.rank+' '+r.label+' · '+(r.active?'⚑ '+r.score:'aus')
   row.style.color=colors[r.team]
   if(s.mode==='teams')row.append(document.createElement('br'),group.map(p=>(p.out!=null?'× ':'')+badge(p)).join('  '))
   return row
  }))
 }
 const ask=s.pings.find(a=>a.operator===ui.seat)
 $('confirm').hidden=!ask
 if(ask){
  text('confirm',s.players[ask.owner].name+' · Überfahrt bestätigen')
  $('confirm').onclick=()=>act('confirm',{site:ask.site,request:ask.id})
 }
 if(view){
  ui.contacts=events.receive(s,ui.team,view.cam,ui.seat)
  const alert=ui.contacts[0]
  $('front').hidden=!alert
  if(alert){
   text('front','⌖  '+alert.label+'  ›')
   $('front').classList.toggle('urgent',alert.priority>=4)
  }
  if(prev&&prev.tick<s.max-1200&&s.tick>=s.max-1200){notify('Letzte Minute · Sektoren halten');sound.play('ping')}
 }
 panel()
}
$('crew').append(Object.assign(document.createElement('b'),{id:'team'}),Object.assign(document.createElement('small'),{id:'partner'}))
function targetMode(m){
 mode=m;$('ping').classList.toggle('on',m==='ping')
 if(mode)notify(m==='zone'?'Klick auf deinen Einsatzbereich':m==='ping'?'Klick Angriff · ⇧ Gefahr · Rechts Hilfe · Karte Halten':'Sammelpunkt setzen')
}
function command(x,y,append=false,force=false,touch=false){
 const v=view.ground(x,y),at={x:clamp(v.x,-rx,rx),y:clamp(v.y,-ry,ry)}
 const screen=(p,h=0)=>dist({x,y},view.project(p,h))
 const radius=clamp($('orders').width/view.cam.span*1.65,14,46)
 const nearest=s.units.filter(u=>!u.lift).sort((a,b)=>screen(a,1)-screen(b,1))[0]
 const u=nearest&&screen(nearest,1)<radius?nearest:null
 const wreck=s.wrecks.find(w=>screen(w,1)<radius*1.35)
 const a=s.sites.find(b=>dist(v,b)<=3.2||screen(b,2)<15||screen(targetPoint(b),2)<radius*1.65||b.kind==='crane'&&screen(b,6)<radius*1.7)
 if(mode){
  if(mode==='rally'&&selected())act('rally',{...at,site:ui.site,version:selected().version})
  else act('ping',{...at,label:mode==='zone'?'Ich sichere':append?'Gefahr':force?'Hilfe':'Angriff'})
  targetMode(null);return
 }
 if(force||touch&&ui.ids.length&&u?.team!==ui.team){
  if(ui.ids.length){
   if(wreck&&!u){
    if(!squad().some(u=>ui.ids.includes(u.id)&&u.k===0))return notify('Schützentrupp zum Einsteigen wählen')
    act('board',{target:wreck.id,append})
    return
   }
   const target=u&&u.team!==ui.team?u:a&&a.team!==neutral&&a.team!==ui.team&&dist(v,a)>3?a:null
   const {x:tx,y:ty}=target?targetPoint(target):a&&!u?a:at
   const dest={x:tx,y:ty}
   act(target?'attack':'move',{...dest,target:target?.id,append})
   ui.marker={...dest,end:performance.now()+400}
  }else if(selected()?.owner===ui.seat)act('rally',{...at,site:ui.site,version:selected().version})
 }else{
  if(u?.owner===ui.seat&&!(a?.kind==='crane'&&dist(a,v)<1)){
   ui.ids=append?[...new Set([...ui.ids,u.id])]:[u.id];ui.site=null
  }else{ui.ids=[];ui.site=a?.id??null
   if(u&&u.owner!==ui.seat)notify(s.players[u.owner].name+' · '+types[u.k].name+' · '+u.hp+' LP · '+(u.team===ui.team?'Verbündet':'Gegner'))
   if(wreck)notify('Mit einem Schützentrupp besetzen')}
 }
 panel()
}
const field=$('orders')
field.oncontextmenu=e=>e.preventDefault()
field.onpointerdown=e=>{
 if(!view||drag)return
 field.focus();field.setPointerCapture(e.pointerId)
 drag=ui.drag={x:e.offsetX,y:e.offsetY,px:e.offsetX,py:e.offsetY,id:e.pointerId,button:e.button,touch:e.pointerType==='touch'}
}
field.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const x=e.offsetX,y=e.offsetY
 if(Math.hypot(x-drag.x,y-drag.y)>6)drag.dragging=true
 if(drag.dragging&&(drag.touch||drag.button===1))view.dragPixels(drag.px-x,drag.py-y)
 else if(drag.dragging&&drag.button===0)Object.assign(drag,{box:true,x2:x,y2:y})
 drag.px=x;drag.py=y
}
field.onpointercancel=()=>{drag=ui.drag=null}
field.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const a=drag;drag=ui.drag=null
 if(a.box){
  const found=squad().filter(u=>{
   const p=view.project(u,1)
   return (p.x-a.x)*(p.x-a.x2)<=0&&(p.y-a.y)*(p.y-a.y2)<=0
  })
  ui.ids=[...new Set([...(e.shiftKey?ui.ids:[]),...found.map(u=>u.id)])];ui.site=null;panel()
 }else if(!a.dragging&&a.button!==1)command(e.offsetX,e.offsetY,e.shiftKey,a.button===2,a.touch)
}
function zoom(f){overview=null;view.focus(view.cam.x,view.cam.y,view.cam.span*f)}
field.addEventListener('wheel',e=>{
 e.preventDefault()
 if(!view||s?.phase!=='running')return
 if(e.ctrlKey){
  if(!e.deltaY&&!e.deltaX)return
  const angle=view.tilt(e)
  notify(angle?'Kameraneigung · '+angle+'°':'Draufsicht')
 }else if(e.deltaY)zoom(e.deltaY>0?1.13:.885)
},{passive:false})
$('plus').onclick=()=>zoom(.8);$('minus').onclick=()=>zoom(1.25)
$('home').onclick=()=>goTo(s.sites[own()?.seat]??s.sites.find(a=>a.kind==='mill'))
$('help').onclick=()=>{$('manual').hidden=!$('manual').hidden}
$('resume').onclick=()=>{$('manual').hidden=true}
$('zone').onclick=()=>targetMode(mode?null:'zone')
$('ping').onclick=()=>targetMode(mode?null:'ping')
$('all').onclick=()=>{
 ui.ids=squad().map(u=>u.id)
 if(!ui.ids.length)notify('Keine eigenen Verbände verfügbar')
 ui.site=null;panel()
}
$('stop').onclick=()=>act('stop')
$('assist').onclick=()=>{const h=s.sites[ui.seat];if(h)act('ping',{x:h.x,y:h.y,label:'Hilfe'})}
$('mini').oncontextmenu=e=>e.preventDefault()
$('mini').onpointerdown=e=>{
 const x=(e.offsetX/$('mini').clientWidth-.5)*map.width,y=(e.offsetY/$('mini').clientHeight-.5)*map.height
 if(e.button===2)act('move',{x,y,append:e.shiftKey})
 else if(mode==='ping'||mode==='zone'){act('ping',{x,y,label:mode==='zone'?'Ich sichere':'Halten'});targetMode(null)}
 else goTo({x,y})
}
addEventListener('keydown',e=>{
 if(!s||e.repeat||e.target.matches('input,select')||parent.document.querySelector('dialog[open]'))return
 if(s.phase==='lobby'&&host()){
  const k=party.keys.action('chaosconquerMenu',e.code)
  if(k==='start'||k==='add')$(k).click()
 }else if(s.phase==='running'){
  const k=party.keys.action('chaosconquer',e.code)
  if(['assist','all','home','stop','ping'].includes(k))$(k).click()
  if(k){keys.add(k);e.preventDefault()}
  if(e.code==='Space'&&!k&&!$('front').hidden&&e.target.tagName!=='BUTTON'){e.preventDefault();$('front').click()}
  if(e.code==='KeyM'&&!k)$('overview').click()
  if(e.code==='Escape'){ui.ids=[];ui.site=null;targetMode(null);$('manual').hidden=true}
 }
})
addEventListener('keyup',e=>keys.delete(party.keys.action('chaosconquer',e.code)))
addEventListener('blur',()=>keys.clear())
let last=0,held=new Set()
function gamepad(dt){
 const gp=Array.from(navigator.getGamepads?.()??[]).find(Boolean)
 if(!gp||parent.document.querySelector('dialog[open]')){held.clear();ui.cursor=null;$('padCursor').hidden=true;return}
 const next=new Set(),axis=n=>Math.abs(gp.axes[n]??0)>.19?gp.axes[n]:0
 for(const [k,codes] of Object.entries(party.keys.padLayout('chaosconquer'))){
  if(codes.some(n=>n<32?gp.buttons[n]?.pressed:axis((n-32)>>1)*(n%2?1:-1)>.38))next.add(k)
 }
 if(!next.size&&!axis(0)&&!axis(1)&&!ui.cursor){held=next;return}
 const cur=ui.cursor??={x:field.width/2,y:field.height/2}
 cur.x=clamp(cur.x+dt*620*(axis(0)||(next.has('right')-next.has('left'))),0,field.width)
 cur.y=clamp(cur.y+dt*620*(axis(1)||(next.has('down')-next.has('up'))),0,field.height)
 view.pan(axis(2)*dt*45,axis(3)*dt*45)
 $('padCursor').hidden=false
 $('padCursor').style.transform='translate('+cur.x+'px,'+cur.y+'px)'
 for(const k of next)if(!held.has(k)){
  if(k==='select'||k==='order'){
   const pointed=document.elementFromPoint(cur.x,cur.y)
   if(pointed?.tagName==='BUTTON')pointed.click()
   else if(pointed===$('mini')){
    const b=pointed.getBoundingClientRect()
    goTo({x:(cur.x-b.left)/b.width*map.width-rx,y:(cur.y-b.top)/b.height*map.height-ry})
   }else if(pointed===field)command(cur.x,cur.y,false,k==='order')
  }else if(k==='zoomIn'||k==='zoomOut')zoom(k==='zoomIn' ? .8 : 1.25)
  else if(['home','all','ping','assist','stop'].includes(k))$(k).click()
 }
 held=next
}
let pointer=null
field.addEventListener('pointermove',e=>{ui.cursor=null;$('padCursor').hidden=true;pointer=e.pointerType==='mouse'?{x:e.offsetX,y:e.offsetY}:null})
field.addEventListener('pointerleave',()=>pointer=null)
function draw(now){
 if(closed)return
 requestAnimationFrame(draw)
 if(!view||document.hidden)return
 if(finale&&s){
  const elapsed=Math.max(0,now-received)
  return view.draw({...s,tick:s.tick+elapsed/50},ui,now,null,1,elapsed/1000)
 }
 if(s?.phase!=='running')return
 const dt=Math.min(.07,(now-last)/1000);last=now
 if(field.width===field.clientWidth)gamepad(dt)
 const speed=dt*view.cam.span*.65*(pref().pan??100)/100
 if(pointer&&!drag&&!ui.cursor&&$('manual').hidden){
  const edge=(x,max)=>x<5?-1:x>max-5?1:0
  view.pan(edge(pointer.x,field.width)*speed,edge(pointer.y,field.height)*speed)
 }
 view.pan((keys.has('right')-keys.has('left'))*speed,(keys.has('down')-keys.has('up'))*speed)
 const env=view.draw(s,ui,now,prev,clamp((now-received)/100,0,1))
 sound.environment(s.landscape,ws?.readyState===1?env:null,s.tick,view,s.sites)
}
function connect(){
 if(!party||closed)return
 const socket=ws=party.gameSocket(window)
 if(!socket)return
 socket.onmessage=({data})=>{
  if(ws!==socket||closed)return
  const m=JSON.parse(data)
  if(m.type==='welcome'){ui.id=m.id;visitor=!!m.watch;seq=m.seq||0;s=null}
  if(m.type==='state')receive(m.state)
  if(m.type==='ack'){
   sound.play(m.reason?'deny':'order',.55)
   if(m.reason)notify(m.reason)
  }
 }
 socket.onclose=({code})=>{
  if(ws===socket)sound.silence()
  if(closed||ws!==socket||code>=4001&&code<=4004)return
  notify('Verbindung wird wiederhergestellt …');retry=setTimeout(connect,650)
 }
}
addEventListener('pagehide',()=>{closed=true;clearTimeout(finale);clearTimeout(retry);ws?.close();podium.stop();sound.close();view?.close()})
try{view=scene($('harbor'),field,$('mini'))}catch(error){console.error(error)}
requestAnimationFrame(draw);connect()

parent.PARTY?.tv?.(window,()=>s,(p,cut)=>{
  const unit=s.units?.find(q=>q.team===p.team&&q.target!=null)??s.sites?.[s.players.indexOf(p)]
  if(unit&&cut)goTo(unit)
})
