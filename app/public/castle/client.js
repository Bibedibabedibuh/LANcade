import {settings,botLevels,heroes,heroColor,mana,cooldown,attributes,aimed,buildings,tech,limit,unlocked,upgrade,goods,curses,nextXP,mobs,distance,blocked,equipment,gearSlots,mastery,counters,waveFor,bossPath,roles,crossroad} from './rules.js'
import {Field,preview,ready} from './field.js'
import {builderAudio} from './construction.js'
import {heroAudio} from './voices.js'
import {pick,resolve,context,cursors,same} from './selection.js'
import {spriteRow} from './motion.js'
import {buildSite,range,mapFor} from './rules.js'
import {report,stopReport} from './report.js'
const $=s=>document.getElementById(s)
const bindings=parent.PARTY?.keys
const keyName=code=>(bindings?.label('castle',code)||code.replace(/^Key|^Digit/,'')).split(' / ')[0].replaceAll('&','&amp;').replaceAll('<','&lt;')
let ws,room,state,h,t,field,tab=0,mode,selected,panel='',toastTimer,drag=false
let sound,output,construction,voices,muted=false,beat=0
function acknowledge(action){
 if(!muted&&!room.watch&&!state.winners&&t.hp&&!h.dead&&ownSelected())voices?.say(h.k,action)
}
const send=(type,data={})=>{
 if(room?.watch||ws.readyState!==1)return
 ws.send(JSON.stringify({type,...data}))
 if(type==='move'||type==='attack'){
  field.markOrder(type,data)
  acknowledge(type==='attack'||data.attack?'attack':'move')
 }
}
function toast(msg){
 clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=msg
 toastTimer=setTimeout(()=>$('toast').hidden=true,2800)
}
function note(freq,dur=.1,vol=.035,wave='triangle'){
 if(!sound||muted)return
 const o=sound.createOscillator(),g=sound.createGain()
 o.type=wave;o.frequency.value=freq;g.gain.value=vol
 g.gain.exponentialRampToValueAtTime(.0001,sound.currentTime+dur)
 o.connect(g);g.connect(output);o.start();o.stop(sound.currentTime+dur)
}
function unlock(){
 if(!sound){
  sound=new AudioContext()
  output=sound.createGain()
  output.connect(sound.destination)
  construction=builderAudio(sound,output)
  voices=heroAudio(sound,output)
 }
 if(sound.state==='suspended')sound.resume()
}
document.addEventListener('pointerdown',unlock)
document.addEventListener('keydown',unlock)
setInterval(()=>{
 if(!state||state.winners||muted)return
 const tune=[0,7,12,15,14,7,12,7,-2,5,10,14,12,5,10,5,-4,3,8,12,10,3,8,3,-5,2,7,10,14,10,7,2]
 const f=146.83*2**(tune[beat++%32]/12)
 note(f,.72,.034)
 if(beat%4===1)note(f/2,1.4,.046,'sine')
},345)
const portrait=(k,cls='face',n=cls==='face'?3:4)=>cls==='face'&&k>=6?
 '<i class="face legend" style="background-position:100% '+(k-6)*20+'%"></i>':
 '<i class="'+cls+'" style="background-position:'+k%n*100/(n-1)+'% '+Math.floor(k/n)*100/(cls==='face'?1:3)+'%"></i>'
const opts=(list,value,numeric=false)=>list.map((v,i)=>'<option value="'+(numeric?v:i)+'" '+((numeric?v:i)===value?'selected':'')+'>'+v+'</option>').join('')
const button=(key,text,tip='',off=false,cls='')=>'<button data-cmd="'+key+'" class="'+cls+'" data-tip="'+tip+'" '+(off?'disabled':'')+'>'+text+'</button>'
// Five abilities per hero row. The last column holds the shared commands.
const icon=(row,col=5)=>`<i class="ability${row>=6?' legend':''}" aria-hidden="true" style="background-position:${col*20}% ${row%6*20}%"></i>`
const extraIcon=i=>icon(9+Math.floor(i/6),i%6)
const actionLabel=(row,text,col)=>icon(row,col)+'<span>'+text+'</span>'
function html(id,value){
 const el=$(id)
 if(el.last!==value){
  const scroll=el.scrollTop
  let markup=value
  if(['identity','actions','bag','panel','status','guide'].includes(id)){
   markup=markup.replace(/(<em>|>)(F1|Tab|[QWREBAHS1-6])(?=<\/em>| · )/g,(_,prefix,key)=>
     prefix+keyName(key.length>1?key:(/\d/.test(key)?'Digit':'Key')+key))
    .replace('Leertaste zentriert',keyName('Space')+' zentriert')
    .replace('Pfeile, mittlere',['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].map(keyName).join(' / ')+', mittlere')
    .replace('>Q W R<','>'+['KeyQ','KeyW','KeyR'].map(keyName).join(' ')+'<')
    .replace('>1–6<','>'+[1,2,3,4,5,6].map(i=>keyName('Digit'+i)).join(' ')+'<')
  }
  el.innerHTML=markup;el.last=value;el.scrollTop=scroll
 }
}
function battlefieldSetting([key,[label,list,,tip]]){
 const {host,config}=room
 return `<label data-tip="${tip}" ${host?'':'tabindex="0"'}>
  ${label} <span class="helpMark" aria-hidden="true">?</span>
  <select data-key="${key}" ${host?'data-tip="'+tip+'"':'disabled'}>
   ${opts(list,config[key],typeof list[0]==='number')}
  </select>
 </label>`
}
function playerText(name){
 return name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function lineupSlot(a){
 const {id,host,config}=room
 const tip='Leicht reagiert langsamer und baut einfache Türme. Mittel nutzt zusätzlich Spezialtürme und Flüche. Schwer reagiert schneller, forscht und setzt Fähigkeiten gezielt ein.'
 const level=a.bot?`<select aria-label="KI-Stufe für ${playerText(a.name)}" data-bot="${a.id}" data-tip="${tip}" ${host?'':'disabled'}>${opts(botLevels,a.botLevel)}</select>`:''
 const team=config.mode===2?`<select aria-label="Team" data-team="${a.id}" ${host?'':'disabled'}>${opts(Array.from({length:12},(_,i)=>'Team '+(i+1)),a.team-1)}</select>`:''
 return `<div class="slot">${portrait(a.k)}
  <b style="color:${heroColor(a)}">${playerText(a.name)}${a.id===id?' · Du':''}</b>
  <select aria-label="Held" data-hero="${a.id}" ${a.id===id||a.bot&&host?'':'disabled'}>${opts(heroes.map(v=>v[0]),a.k)}</select>
  ${level}${team}${host&&a.bot?button('remove '+a.id,'×','KI entfernen'):''}</div>`
}
function setup(){
 if(!room)return
 const {config:c,seats,host,id}=room, me=seats.find(s=>s.id===id)
 if(!me){$('start').disabled=true;$('add').hidden=true;return}
 $('roster').inert=!!room.watch
 const k=me.k,[name,role,hp,dmg,,skills,tips]=heroes[k]
 html('roster',heroes.map(([n,r],i)=>button('choose '+i,portrait(i)+'<b>'+n+'</b>',r,false,i===k?'on':'')).join(''))
 html('identity','<div class="spread"><h3>'+name+' · '+role+'</h3><span>'+hp+' Leben · '+dmg+' Angriff</span></div><div class="spells">'+skills.slice(0,3).map((s,i)=>'<span data-tip="'+tips[i]+'">'+icon(k,i)+'<em>'+'QWR'[i]+'</em> '+s+'</span>').join('')+'</div><div style="margin-top:.55em"><small>Passiv · '+skills.slice(3).map((s,i)=>'<span data-tip="'+tips[i+3]+'">'+icon(k,i+3)+s+'</span>').join(' &nbsp; / &nbsp; ')+'</small></div>')
 html('guide','<h3>Dein Auftrag</h3><p>'+['Schützt eure gemeinsame Burg vor allen Wellen.','Verteidige deine Burg länger als deine Rivalen.','Verteidigt eure Burg und schwächt andere Teams mit Flüchen.'][c.mode]+'</p><small>Wähle deinen Helden per Linksklick oder F1. Rechtsklick bewegt ihn oder startet einen Angriff.</small>')
 $('players').textContent='Aufstellung · '+seats.length+'/12'
 $('players').classList.toggle('on',!!tab);$('rules').classList.toggle('on',!tab)
 $('add').hidden=!host;$('add').disabled=seats.length>=12
 $('start').disabled=!host;$('start').textContent=host?'Schlacht beginnen':'Warte auf den Spielleiter …'
 if(!tab){
  const preset=host?button('pass','Zwillingspass · Durchbruch','Wählt die große Karte und die Torregel Durchbruch. Alle anderen Einstellungen bleiben erhalten.',false,c.layout===3&&c.gate===1?'on':''):''
  html('settings','<div class="grid"><button id="enlarge" aria-label="Karte vergrößern" data-tip="Karte vergrößern"><canvas id="preview" width="480" height="288"></canvas></button>'+Object.entries(settings).map(battlefieldSetting).join('')+preset+'</div>')
  preview($('preview'),c)
  $('enlarge').onclick=()=>{
   $('tool').hidden=true
   showMap(c)
   $('mapPreview').showModal()
  }
  if($('mapPreview').open)showMap(c)
 }else{
  html('settings','<div class="slots">'+seats.map(lineupSlot).join('')+'</div><p style="margin-top:.8em"><small>'+['Alle Helden verteidigen dieselbe Burg.','Jeder verteidigt eine eigene Burg.','Der Spielleiter teilt die Teams ein. Jedes Team hat eine Burg.'][c.mode]+'</small></p>')
  $('settings').querySelectorAll('.slot > b').forEach((el,i)=>parent.PARTY.portrait(el,seats[i].id))
 }
}
function showMap(c){
 const map=mapFor(c.layout),large=$('largeMap'),scale=Math.min(1100/map.W,920/map.H)
 $('mapName').textContent=settings.layout[1][c.layout]
 large.width=Math.round(map.W*scale);large.height=Math.round(map.H*scale)
 preview(large,c)
}
$('closeMap').onclick=()=>$('mapPreview').close()
$('rules').onclick=()=>{tab=0;setup()}
$('players').onclick=()=>{tab=1;setup()}
$('add').onclick=()=>{tab=1;send('bot')}
$('start').onclick=()=>send('start')
$('settings').onchange=e=>{
 const {key,hero,team,bot}=e.target.dataset,v=+e.target.value
 if(bot)send('botLevel',{id:bot,level:v})
 if(key)send('set',{key,value:v})
 if(hero)send('choose',{id:hero,k:v})
 if(team)send('team',{id:team,team:v+1})
}
function connect(){
 if(!parent.PARTY)return location.replace('/?spiel=castle')
 ws=parent.PARTY.gameSocket(window)
 ws.onclose=e=>{
  voices?.stop()
  if([4001,4002,4003,4004].includes(e.code)){toast(e.reason);return}
  toast('Verbindung unterbrochen …');setTimeout(connect,1100)
 }
 ws.onmessage=e=>{
  const m=JSON.parse(e.data)
  if(m.type==='error')return toast(m.message)
  if(m.type==='report'){
   voices?.stop()
   close()
   return report(m,room,h.slot,send,note)
  }
  if(m.type==='room'){
   room=m
   const waiting=m.phase==='setup'
   if(!waiting)$('mapPreview').close()
   $('setup').hidden=!waiting;$('match').hidden=waiting
   if(waiting){
    voices?.stop()
    stopReport()
    if(field){
     for(const id of ['top','actions','status','bag'])html(id,'')
     $('hint').textContent=$('notice').textContent=''
     $('world').getContext('2d').reset()
     $('mini').getContext('2d').reset()
    }
    field=state=h=t=selected=mode=null;panel='';$('result').hidden=$('panel').hidden=true
    setup()
   }else if(!field)field=new Field($('world'),$('mini'),m.config)
  }
  if(m.type==='state'){
   if(!state||state.wave!==m.wave)note(147,.8,.08,'sawtooth')
   if(!muted&&!m.winners)construction?.(t?.buildings,m.team.buildings,room.id)
   state=m;t=m.team;h=t.heroes.find(a=>a.id===room.id)
   if(!h)return
   if(h.dead||!t.hp||m.winners||room.watch)voices?.stop()
   $('hud').inert=!!room.watch
   if(t.fx.some(f=>f.type==='level'))note(880,.7,.08)
   else if(t.fx.some(f=>f.type==='blood'))note(64,.27,.12,'sawtooth')
   else if(t.fx.length)note(245,.08,.04,'triangle')
   field.update(m);hud()
  }
 }
}
const bar=(n,max,color,text)=>'<div class="bar" style="background:linear-gradient(to right,'+color+' '+Math.round(n/max*100)+'%,#0b0c12 0)">'+text+'</div>'
const ownSelected=()=>same(selected,'heroes',h?.id)
const selectedBuilding=()=>selected?.kind==='buildings'?resolve(selected,t,field.map):null
const heroButton=()=>button('hero',portrait(h.k)+'<span>F1 · Held</span>','Held auswählen · erneut drücken zum Zentrieren',false,'recall')
function inspect(c,a){
 const kind=selected?.kind
 let image='',name='',description='',stats='',detail='',actions=''
 if(kind==='castle'){
  image='<i class="tower keep"></i>';name='Schloss · Team '+t.id
  stats=bar(t.hp,c.base,'#63be55',t.hp+' / '+c.base)
  description=settings.gate[1][c.gate]+' · '+t.breaches+' Durchbrüche'
  detail=t.kills+' Abschüsse · '+t.crystals+' Lebenskristalle'
  actions=button('open score','Schlachtbilanz')+(c.mode?button('open curse','Flüche & Schutz'):'')
 }else if(kind==='portal'){
  const wave=state.wave+(state.pause?1:0),boss=wave%c.boss===0&&bossPath(wave,c,field.map.paths.length)===selected.id
  image='<i class="tower rift"></i>';name='Gegnerportal '+(selected.id+1)
  description='Welle '+wave+' · '+waveFor(wave)[0]+(boss?' · Boss':'')
  stats='<p>'+t.mobs.filter(m=>m.path===selected.id&&!m.hidden).length+' sichtbare Gegner auf diesem Weg</p>'
  detail=waveFor(wave)[1]
 }else if(kind==='mobs'||kind==='pets'){
  const enemy=kind==='mobs',row=spriteRow(a,enemy?1:2)
  image='<i class="tower unit" style="background-position:'+((Math.floor(row/8)*4+1)*100/15)+'% '+(row%8*100/7)+'%"></i>'
  name=enemy?(a.boss?'Boss · ':a.elite?'Elite · ':'')+mobs[a.skin]:'Begleiter'
  description=enemy?[roles[a.role][0],a.trait,a.resist?'Resistenz gegen '+a.resist:''].filter(Boolean).join(' · '):'Beschworen von '+playerText(t.heroes.find(o=>o.id===a.owner).name)
  stats=enemy?bar(a.hp,a.max,'#ba4033',a.hp+' / '+a.max):'<p>Noch '+Math.ceil(a.life)+' s</p>'
  detail=enemy?'Angriff '+a.dmg+' · '+roles[a.role][1]:'Folgt seinem Helden und kämpft selbstständig.'
 }else if(kind==='heroes'){
  image=portrait(a.k);name=playerText(a.name)
  description=heroes[a.k][0]+' · Stufe '+a.level
  stats=bar(a.hp,a.max,'#408333',a.hp+' / '+a.max)+bar(a.mp,a.cap,'#225cb2',a.mp+' / '+a.cap)
  detail=a.dead?'Gefallen · Hero Respawn in '+Math.ceil(a.dead)+' s':'Verbündeter · Angriff '+a.damage+' · Reichweite '+a.range
 }else if(kind==='buildings'){
  image=portrait(a.k,'tower');name=buildings[a.k][0]
  description=playerText(t.heroes.find(o=>o.id===a.owner).name)+' · Stufe '+a.level
  stats='<p>'+buildings[a.k][2]+'</p>'
  const busy=a.time||a.study
  detail=busy?'Noch '+Math.ceil(a.time||a.study.time)+' s':range(a,t)?'Reichweite '+Math.round(range(a,t)):'Einsatzbereit'
  if(a.k>=13)actions=button('open service',a.k===15?'Einkaufen':'Forschung','',!!busy)
  if(a.owner===h.id){
   if(a.k<13)actions+=button('upgrade','Ausbau · '+upgrade(a),'Bis Stufe '+limit(t),!!busy||a.level>=limit(t)||h.gold<upgrade(a))
   actions+=button('sell','Verkauf · '+Math.floor(a.paid/2),'50 % zurück',!!busy)
  }
 }
 html('status',a?'<div class="row">'+image+'<div><h3>'+name+'</h3><small>'+description+'</small>'+stats+'</div></div>':heroButton())
 html('actions',a?'<div class="row">'+heroButton()+actions+'</div>':'<h3>Einheit auswählen</h3><p>Linksklick auf deinen Helden oder '+keyName('F1')+' drücken.</p>')
 html('bag','<h3>'+(a?'Informationen':'Schlachtfeld')+'</h3><p>'+(detail||'Wähle die Burg, ein Portal oder eine Einheit für Details.')+'</p>')
}
function hud(){
 const c=room.config,skills=heroes[h.k][5],tips=heroes[h.k][6]
 const focus=resolve(selected,t,field.map)
 if(selected&&!focus){selected=null;close()}
 $('hud').dataset.selection=ownSelected()?'hero':selected?.kind??'none'
 const pending=h.points||h.picks.length||h.level>=3&&h.mastery===null
 const boss=state.wave%c.boss===0&&!state.pause
 html('top','<span>♜ Burg <b>'+t.hp+'</b></span><span>'+(state.pause?'Baupause · '+Math.ceil(state.pause)+' s':(boss?'Boss':'Welle')+' '+state.wave+' / '+c.waves)+'</span><span>Horde <b>'+(state.remaining+t.mobs.length)+'</b></span><span>Gold <b>'+h.gold+'</b></span><span data-tip="Lebenskristalle im Team">◆ '+t.crystals+'</span>'+
 (c.mode?button('open curse','Flüche'+(h.sabotage?' · '+Math.ceil(h.sabotage):'')):'')+button('open score','Tab · Bilanz')+button('open help','?','Steuerung & Hilfe')+button('sound',muted?'Ton aus':'Ton an')+(room.host?button('open reset','Ende'):''))
 if(!ownSelected())inspect(c,focus)
 else{
  html('status','<div class="row">'+portrait(h.k)+'<div>'+
  '<h3 style="color:'+heroColor(h)+'">'+heroes[h.k][0]+' · '+h.level+'</h3>'+bar(h.hp,h.max,'#408333',h.hp+' / '+h.max)+bar(h.mp,h.cap,'#225cb2',h.mp+' / '+h.cap)+bar(h.xp,nextXP(h),'#87571b',h.xp+' / '+nextXP(h)+' EP')+'</div></div>')
  const action='<div class="row">'+skills.slice(0,3).map((s,i)=>button('cast '+i,actionLabel(h.k,'<em>'+'QWR'[i]+'</em> '+(h.cd[i]?Math.ceil(h.cd[i])+' s':s),i),tips[i]+' · '+mana[i]+' Mana · '+(cooldown[i]*(h.gear[2]===7?.8:1)).toLocaleString('de-DE')+' s · Stufe '+h.skills[i],!!h.dead||!!h.cd[i]||h.mp<mana[i])).join('')+'</div>'
 html('actions',action+'<div class="row">'+button('open build',actionLabel(0,'B · Bauen'),'Dein Held läuft die Bauplätze der Reihe nach an.',!!h.dead)+button('open hero',actionLabel(1,'E · Aufstieg'+(pending?' ↑':'')),'Attribute und Talente',false,pending?'primary':'')+button('open orders',actionLabel(2,'Befehle'))+'</div>')
 html('bag','<div class="spread"><h3>Inventar</h3>'+button('open gear','Ausrüstung · '+h.gear.filter(i=>i!==null).length+'/3','Waffen, Rüstungen und Artefakte')+'</div><div class="items">'+h.bag.map((k,i)=>button('item '+i,'<em>'+(i+1)+'</em> '+(k===null?'–':goods[k][0]),k===null?'Beim Händler einkaufen':goods[k][2],k===null)).join('')+'</div>')
 }
 if(mode&&(h.dead||!t.hp||mode.type==='build'&&h.gold<buildings[mode.i][1]))close()
 if(mode?.type==='build'){
  const [name,price]=buildings[mode.i]
  const action=mode.repeat?'Mehrfachbau · '+Math.floor(h.gold/price)+' bezahlbar':'Bauplatz mit Linksklick wählen'
  $('hint').textContent=name+' · '+action+' · Esc oder Rechtsklick beendet'
 }else{
  $('hint').textContent=h.constructing&&!mode&&t.hp?'Bau läuft · '+Math.ceil(t.buildings.find(b=>b.id===h.constructing).time)+' s · '+h.buildQueue.length+' weitere Aufträge':h.buildQueue.length&&!mode&&t.hp?'Unterwegs · '+buildings[h.buildQueue[0].k][0]+' · '+h.buildQueue.length+' geplant · '+keyName('KeyS')+' bricht ab':mode?(mode.type==='cast'?skills[mode.i]+' · Ziel':'Angriffsziel')+' mit Linksklick wählen · Esc bricht ab':h.channel?'Wiederbelebung · '+Math.ceil(h.channel.time)+' s':h.dead?'Gefallen · Rückkehr in '+Math.ceil(h.dead)+' s · kein Gold und keine EP':!t.hp?'Burg gefallen · Tab für die Bilanz':state.tick<95?'Linksklick oder F1 zum Auswählen · ? für Hilfe':''
 }
 const w=state.wave+(state.pause?1:0),[name,tip]=waveFor(w)
 const lane=bossPath(w,c,field.map.paths.length)
 const direction=(field.map.directions??[['West'],['Nord','Mitte','Süd'],['West','Nord','Ost','Süd'],['Nord','Süd']][c.layout])[lane]
 const intro='Welle '+w+' · '+name+(w%c.boss===0?' · Boss aus '+direction:'')
 const effects=curses.filter(a=>t[a[3]]).map(a=>a[0]+' '+Math.ceil(t[a[3]])+' s')
 if(t.ward)effects.push('Runenschutz '+Math.ceil(t.ward)+' s')
 if(h.beat)effects.push('Kriegstrommel '+Math.ceil(h.beat)+' s')
 if(crossroad(field.map,h))effects.push('Querweg +80 % Tempo')
 $('notice').textContent=state.pause?intro+' · '+tip+(w>10?' + Spezialisten':''):effects.join(' · ')||intro
 if(panel)showPanel()
}
function score(){
 return state.scores.map(s=>'<p><em>Burg '+s.id+' · '+s.hp+' LP · '+s.kills+' Abschüsse · '+s.breaches+' Durchbrüche</em><br>'+s.players.map(([name,level,deaths,slot])=>'<span style="color:'+heroColor(room.seats.find(p=>p.slot===slot)??{slot})+'">'+playerText(name)+'</span> · St. '+level+' · '+deaths+' Tode').join(' / ')+'</p>').join('')
}
function showPanel(){
 const b=selectedBuilding()
 const skills=heroes[h.k][5],tips=heroes[h.k][6]
 let title,body
 if(panel==='build'){
  title='Bauplan · '+h.gold+' Gold'
  body='<div class="catalog">'+buildings.map(([name,price,tip],i)=>button('build '+i,portrait(i,'tower')+name+'<em>'+(!unlocked(t,i)?'Gesperrt':price)+'</em>',tip+(i>=7&&i<=12?' · Abstand 170':''),h.gold<price||!unlocked(t,i))).join('')+'</div><small><em>Shift + Klick</em> für mehrere Türme. Der Held bleibt bis zur Fertigstellung. Grüne Felder sind frei, rote gesperrt.</small>'
 }else if(panel==='hero'){
  title=heroes[h.k][0]+' · Stufe '+h.level
  body='<p>Attributpunkte · '+h.points+'</p><div class="row">'+attributes.map((a,i)=>button('attr '+i,a+' '+(h.attr[i]+(t.tech[i+6]?4:0))+' +',['+4 Angriff','+30 Leben','+12 Mana und 6 % Zauberkraft'][i],!h.points)).join('')+'</div>'
  if(h.picks.length)body+='<p>Eine Verbesserung wählen</p><div class="row">'+h.picks[0].map(i=>button('talent '+i,actionLabel(h.k,skills[i]+' ↑',i),tips[i])).join('')+'</div>'
  body+='<p>Angriff '+h.damage+' · Reichweite '+Math.round(h.range*(t.night?.5:1))+' · Zauberkraft '+Math.round(h.spell*100)+' %</p>'
  if(h.mastery===null){
   body+='<p><em>Spezialisierung ab Stufe 3</em> · Eine Wahl pro Partie</p><div class="choices">'+mastery.map(([name,tip],i)=>button('mastery '+i,extraIcon(15+i)+'<span>'+name+'<small>'+tip+'</small></span>',tip,h.level<3||!!h.dead)).join('')+'</div>'
  }else body+='<p>'+extraIcon(15+h.mastery)+mastery[h.mastery].join(' · ')+'</p>'
  body+=skills.map((s,i)=>'<p class="skillInfo">'+icon(h.k,i)+'<em>'+(i<3?'QWR'[i]:'Passiv')+' · '+s+' '+h.skills[i]+'</em><small>'+tips[i]+'</small></p>').join('')
 }else if(panel==='gear'){
  const shop=t.buildings.find(o=>o.k===15),planned=t.heroes.some(a=>a.buildQueue.some(b=>b.k===15))
  title='Ausrüstung · '+h.gold+' Gold'
  body=shop?shop.time?'<p>Händler bereit in '+Math.ceil(shop.time)+' s</p>':'<small>Bis zum Partieende angelegt. Beim Tausch sind 50 % des alten Kaufpreises schon abgezogen.</small>':planned?'<p>Der Händler ist geplant. Der Held ist unterwegs.</p>':'<p>Ein Händler versorgt dein Team mit Ausrüstung für die ganze Partie.</p>'+button('build 15','Händler bauen · 115 Gold','',!!h.dead||h.gold<115)
  body+=gearSlots.map((slot,j)=>{
   const old=h.gear[j]
   return '<p><em>'+slot+' · '+(old===null?'Leer':equipment[old][0])+'</em></p><div class="choices">'+equipment.slice(j*3,j*3+3).map(([name,price,tip],n)=>{
    const i=j*3+n,cost=price-(old===null?0:Math.floor(equipment[old][1]/2))
    return button('equip '+i,extraIcon(i)+'<span>'+name+'<em> · '+(old===i?'Angelegt':cost)+'</em><small>'+tip+'</small></span>',tip,!shop||!!shop.time||!!h.dead||old===i||h.gold<cost,old===i?'on':'')
   }).join('')+'</div>'
  }).join('')
 }else if(panel==='service'&&b&&b.k>=13){
  title=buildings[b.k][0]
  if(b.time||b.study)body='<p>Noch '+Math.ceil(b.time||b.study.time)+' Sekunden</p>'
  else body='<div class="grid">'+(b.k===15?goods:tech).map(([name,price,tip,pre],i)=>{
   const shop=b.k===15
   if(!shop&&b.k!==(i<6?13:14))return ''
   const need=!shop&&pre!==undefined&&!t.tech[pre],done=!shop&&t.tech[i]
   return button((shop?'buy ':'research ')+i,name+' · <em>'+(done?'Fertig':price)+'</em><small>'+tip+(need?' · Benötigt '+tech[pre][0]:'')+'</small>','',done||need||h.gold<price)
  }).join('')+'</div>'
  if(b.k===15&&!b.time)body=button('open gear','Waffen, Rüstungen & Artefakte')+'<p>Verbrauchsgüter</p>'+body
 }else if(panel==='curse'){
  title='Flüche & Gegenzauber'
  const locked=!!state.pause||!!h.dead
  body='<p>Eigene Burg · Gegenzauber '+(h.counter?Math.ceil(h.counter)+' s':'bereit')+'</p><div class="grid">'+counters.map(([s,c,tip],i)=>button('counter '+i,extraIcon(13+i)+'<span>'+s+' · '+c+'<small>'+tip+'</small></span>',tip,locked||!!h.counter||h.gold<c||(i?!!t.ward:!curses.some(a=>t[a[3]])))).join('')+'</div>'
  body+='<p>Flüche wirken 12 s, das Portal öffnet nach 4 s. Nur im Gefecht. Abklingzeit 30 s für Flüche, 25 s für Gegenzauber.</p>'
  body+=state.scores.filter(a=>a.id!==t.id&&a.hp).map(a=>'<p><em>Burg '+a.id+'</em> · '+a.players.map(p=>playerText(p[0])).join(', ')+(a.ward?' · Geschützt '+Math.ceil(a.ward)+' s':'')+'</p><div class="grid">'+curses.map(([s,c,tip,key],i)=>button('curse '+i+' '+a.id,extraIcon(9+i)+'<span>'+s+' · '+(a[key]?Math.ceil(a[key])+' s':c)+'<small>'+tip+'</small></span>',tip,locked||!!a.ward||!!a[key]||!!h.sabotage||h.gold<c)).join('')+'</div>').join('')
 }else if(panel==='orders'){
  title='Befehle'
  body='<div class="grid">'+button('attack',actionLabel(3,'A · Angriffsmarsch'))+button('stop',actionLabel(4,'S · Stopp'))+button('hold',actionLabel(5,'H · Halten'))+button('home',portrait(h.k)+' Leertaste · Zentrieren')+'</div><p>Rechtsklick auf einen gefallenen Verbündeten zum Wiederbeleben. Bleib 10 s am Leichnam. Kostet einen Lebenskristall.</p>'
 }else if(panel==='score'){title='Schlachtbilanz';body=score()}
 else if(panel==='reset'){title='Schlacht beenden?';body='<p>Den bisherigen Stand mit Auszeichnungen auswerten oder ohne Wertung zur Heldenwahl zurückkehren?</p><div class="row">'+button('finish','Jetzt auswerten','',false,'primary')+button('reset','Partie verwerfen')+'</div>'}
 else if(panel==='help'){
  title='Verteidige die Burg'
  body='<p>Überlebe alle Wellen oder verteidige die letzte Burg. Bei mehreren stehenden Burgen entscheiden Burgleben plus Auszeichnungen. Im Koop erhält jeder Held eine eigene Platzierung. Bei Gleichstand teilen sich die Teams den Sieg.</p><p><em>Linksklick</em> wählt Helden, Gegner, Gebäude und Portale. F1 wählt deinen Helden, erneut F1 zentriert ihn. Rechtsklick mit ausgewähltem Helden bewegt, greift an und belebt am Leichnam in 10 s mit einem Bosskristall wieder. Helden greifen automatisch an.</p><p><em>B</em> bauen · <em>E</em> Attribute und Fähigkeiten · <em>Q W R</em> zaubern · <em>1–6</em> Gegenstand · <em>F1</em> Held wählen</p><p><em>A</em> vorrücken und angreifen · <em>S</em> stoppen · <em>H</em> halten · <em>Esc</em> abbrechen · <em>Tab</em> Bilanz</p><p>Leertaste zentriert den Helden. Pfeile, mittlere Maustaste oder Minikarte verschieben die Sicht. Das Mausrad zoomt. Bewege die Maus an den Fensterrand, um zu scrollen. F2 → Maus ändert Tempo und Mausbindung.</p><p>Dein Held arbeitet bis zur Fertigstellung an jedem Bauplatz. Stopp oder ein neuer Lauf- oder Angriffsbefehl bricht den Bau ab und erstattet offene Aufträge. Umschalt + Rechtsklick reiht Laufziele ein. Schmiede, Akademie und Händler dienen dem Team. Schatten werden durch Wachaugen oder Helden sichtbar. Untote widerstehen Eis, Dämonen Feuer.</p>'
 }else return close()
 if(panel==='help'){
  body+='<p><em>'+settings.layout[1][room.config.layout]+' · '+settings.gate[1][room.config.gate]+'</em><br>'+settings.gate[3]+'</p>'
  if(field.map.link)body+='<p>Am Zwillingspass beschleunigt der helle Querweg zwischen Nord und Süd deinen Helden um 80 %.</p>'
  if(field.map.guide)body+='<p>'+field.map.guide+' Klicke auf die Minikarte, um den Blick zu versetzen.</p>'
  body+='<p>Verlasse rote Feuerkreise oder unterbrich den Magier. Besiege Heiler und Beschwörer zuerst. Die Bossroute wechselt bei jedem Boss.</p><p>Unter Aufstieg wählst du ab Stufe 3 einmalig deine Spezialisierung. Im Inventar öffnest du die Ausrüstung. Ein Händler genügt für das ganze Team.</p>'
  if(room.config.mode)body+='<p>Unter Flüche schützt du deine Burg mit Runenschutz. Läuterung entfernt aktive Flüche und schließt offene Höllenpforten.</p>'
 }
 $('panel').hidden=false
 html('panel','<div class="spread"><h2>'+title+'</h2>'+button('close','×')+'</div>'+body)
}
function close(){mode=null;panel='';$('panel').hidden=true;$('tool').hidden=true;if(field)field.tip=null}
function open(name){const was=panel;close();if(name!==was){panel=name;showPanel()}}
function act(cmd,shift=false){
 const [key,arg,extra]=cmd.split(' '),i=+arg
 if(key==='choose')return send(key,{id:room.id,k:i})
 if(key==='pass'){
  send('set',{key:'layout',value:3});send('set',{key:'gate',value:1});return
 }
 if(key==='remove')return send(key,{id:arg})
 if(!h)return
 if(!ownSelected()&&(['item','cast','hold','stop','attack','build','attr','talent','mastery'].includes(key)||key==='open'&&['hero','build','orders'].includes(arg)))return
 if(key==='open')return open(arg)
 if(key==='sound'){
  muted=!muted
  if(muted)voices?.stop()
  if(output)output.gain.setTargetAtTime(muted?0:1,sound.currentTime,.005)
 }
 if(key==='close'||key==='hero'||key==='reset'||key==='home')close()
 if(key==='reset'||key==='finish')send(key)
 if(key==='hero'){
  if(ownSelected())field.center(h)
  selected={kind:'heroes',id:h.id}
  acknowledge('select')
 }
 if(key==='home')field.center(h)
 if(key==='equip')send(key,{i,b:t.buildings.find(o=>o.k===15)?.id})
 if(['attr','talent','mastery','counter','item','buy','research','curse','sell','upgrade'].includes(key))send(key,{i,b:selectedBuilding()?.id,team:+extra})
 if(key==='sell'){selected=null;close()}
 if(['hold','stop','attack','build','cast'].includes(key)){
  close()
  if(key==='hold'||key==='stop')send('stop',{hold:key==='hold'})
  else if(key==='cast'&&!aimed(h.k,i))send('cast',{i})
  else mode={type:key,i,repeat:key==='build'&&i<13&&shift}
 }
 hud()
}
document.onclick=e=>{
 const b=e.target.closest('button[data-cmd]')
 if(b){note(370);$('tool').hidden=true;act(b.dataset.cmd,e.shiftKey)}
}
function tooltip(e,msg){
 const el=$('tool')
 el.hidden=!msg
 if(!msg)return
 el.textContent=msg
 el.style.left=Math.max(2,Math.min(innerWidth-el.offsetWidth-5,e.clientX+13))+'px'
 el.style.top=Math.max(3,Math.min(innerHeight-el.offsetHeight-6,e.clientY-el.offsetHeight-14))+'px'
}
function hover(){
 const e=field.cursor
 if(!e)return
 const p=field.position(e)
 field.pointer=p
 const target=pick(t,field.map,p,field.poses)
 let action=context(target,ownSelected()&&!h.dead,t,field.map),msg=''
 if(mode?.type==='build'){
  msg=blocked(field.map,t,p,mode.i)
  action=msg?'blocked':'build'
 }else if(mode)action=mode.type
 else if(target?.kind==='mobs'){
  const a=resolve(target,t,field.map)
  msg=[mobs[a.skin],a.hp+' / '+a.max,roles[a.role][0],action==='attack'?'Rechtsklick zum Angriff':'Linksklick für Details'].join(' · ')
 }else if(action==='revive'){
  msg=!t.crystals?'Ein Lebenskristall wird benötigt':distance(h,resolve(target,t,field.map))>85?'Gehe näher zum Leichnam':'Rechtsklick zum Wiederbeleben · 1 Lebenskristall'
 }
 else if(action==='service')msg='Rechtsklick zum Öffnen'
 if(field.canvas.dataset.cursor!==action){
  field.canvas.dataset.cursor=action
  field.canvas.style.cursor=cursors[action]
 }
 if(field.tip!==msg||field.tipX!==e.clientX||field.tipY!==e.clientY){
  tooltip(e,msg)
  field.tip=msg;field.tipX=e.clientX;field.tipY=e.clientY
 }
}
$('world').onmousemove=e=>{
 if(!field||!h)return
 if(drag){field.x-=e.movementX/field.scale;field.y-=e.movementY/field.scale}
 field.cursor={clientX:e.clientX,clientY:e.clientY}
 hover()
}
$('world').onmouseleave=()=>{
 if(field)field.cursor=field.pointer=field.tip=null
 $('tool').hidden=true
}
$('world').oncontextmenu=e=>e.preventDefault()
$('world').onmousedown=e=>{
 if(!h)return
 if(e.button===1){drag=true;return}
 const p=field.position(e),target=pick(t,field.map,p,field.poses)
 if(e.button===2){
  if(mode){close();hud();return}
  if(!ownSelected()||h.dead)return
  const command=context(target,true,t,field.map)
  close()
  if(command==='attack'||command==='revive')send(command,{i:target.id})
  else if(command==='service'){selected=target;open('service')}
  else send('move',{...p,append:e.shiftKey})
 }else if(mode){
  if(mode.type==='build'&&!blocked(field.map,t,p,mode.i))$('toast').hidden=true
  if(mode.type==='attack'){
   if(target?.kind==='mobs')send('attack',{i:target.id})
   else send('move',{...p,attack:true,append:e.shiftKey})
  }else send(mode.type,{i:mode.i,...(mode.type==='build'?buildSite(p):p)})
  if(mode.type!=='build'||mode.i>=13||!(mode.repeat||e.shiftKey))close()
 }else{
  close();selected=target
  if(e.detail!==2)acknowledge('select')
  if(e.detail===2&&target)field.center(resolve(target,t,field.map))
 }
 hud()
}
window.onmouseup=()=>drag=false
$('world').onwheel=e=>{
 e.preventDefault()
 if(!field)return
 field.camera()
 const p=field.position(e)
 const delta=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?field.canvas.clientHeight:1)
 field.zoom=Math.min(1.65,Math.max(1,field.zoom*Math.exp(-delta*.0011)))
 field.camera()
 const q=field.position(e);field.x+=p.x-q.x;field.y+=p.y-q.y
 field.camera()
 field.pointer=field.position(e)
}
$('mini').oncontextmenu=e=>e.preventDefault()
$('mini').onmousedown=e=>{
 const box=$('mini').getBoundingClientRect()
 const p={x:(e.clientX-box.left)*field.map.W/box.width,y:(e.clientY-box.top)*field.map.H/box.height}
 if(e.button===2&&mode){close();hud();return}
 if(e.button===2||mode?.type==='attack'){
  if(ownSelected()&&!h.dead)send('move',{...p,attack:mode?.type==='attack',append:e.shiftKey})
  close();hud()
 }else field.center(p)
}
const keys={KeyB:'open build',KeyE:'open hero',KeyQ:'cast 0',KeyW:'cast 1',KeyR:'cast 2',KeyA:'attack',KeyH:'hold',KeyS:'stop',Space:'home',Escape:'close',F1:'hero',Tab:'open score'}
window.onkeydown=e=>{
 if(!h||state.winners||(e.ctrlKey&&!e.code.startsWith('Control'))||e.altKey||e.metaKey)return
 const code=bindings&&e.code!=='Escape'?bindings.action('castle',e.code):e.code
 if(code?.startsWith('Arrow')){field.keys.add(code);e.preventDefault();return}
 const cmd=keys[code]||(/^Digit[1-6]$/.test(code)?'item '+(+code.at(-1)-1):'')
 if(cmd){e.preventDefault();if(!e.repeat)act(cmd)}
}
window.onkeyup=e=>field?.keys.delete(bindings?.action('castle',e.code)??e.code)
window.onblur=()=>{field?.keys.clear();drag=false}
window.addEventListener('lancade-keys',()=>{
 field?.keys.clear()
 for(const id of ['identity','actions','bag','panel','status','guide'])$(id).last=null
 if(room&&!h)setup()
})
function frame(now){
 if(field&&h&&$('result').hidden){
  const pan=!drag&&!panel&&!state.winners&&parent.PARTY?.mouse?.velocity()
  if(field.cursor)hover()
  if(pan)$('tool').hidden=true
  field.draw(h,mode,selected,now,pan)
 }
 requestAnimationFrame(frame)
}
await ready
connect();requestAnimationFrame(frame)
