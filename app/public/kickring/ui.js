import {gameReport,statistics} from '../ceremony.js'
import {botControls} from '../bot-controls.js'
const podium=gameReport('Kickring')
import { hypot, clamp, sizes, obstacleTypes, TEAM_SIZE, TACKLE_STUN_MS, MAX_TEAMS, colors, mult } from './game.js'
import { $, scene, me, setFrame, playEvents } from './render.js'
import { readPad } from './gamepad.js'

const party = window.parent.PARTY
if (!party) location.replace('/')

const icons={sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',wide:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.1 2.8Q12 12 12 14m0 3v.2',lan:'M2 8q10-9 20 0M5 12q7-6 14 0m-11 4q4-3 8 0m-4 4v.1',play:'M6 4l13 8-13 8z',pause:'M7 4h3v16H7zM14 4h3v16h-3z',pen:'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',flag:'M5 22V3h14l-3 5 3 5H5',shirt:'M8 3Q12 8 16 3l6 4-3 5-2-1v10H7V11l-2 1-3-5Z'}
const icon=(k,size=20,col='currentColor')=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(['play','pause','shirt'].includes(k)?col:'none')+'" stroke="'+col+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
function portrait(k){
 const face=document.createElement('span')
 face.className='ace'
 face.setAttribute('aria-hidden','true')
 face.style.backgroundPosition=(k%4*100/3)+'% '+(Math.floor(k/4)*50)+'%'
 return face
}
let sound=true,audio,host=!!party?.host,id=host?0:null,socket,prev=''
document.body.classList.toggle('hostMode',host)
function unlock(){if(!audio&&window.AudioContext)audio=new AudioContext();if(audio?.state=='suspended')audio.resume()}
window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock)
function tone(freq,end,dur,volume,type='sine',delay=0){
 if(!audio||!sound||audio.state!='running')return
 let o=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime+delay
 o.type=type;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(end,now+dur)
 gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.0001,now+dur)
 o.connect(gain);gain.connect(audio.destination);o.start(now);o.stop(now+dur+.02)
}
let noiseBuffer
function noise(freq,dur,vol,attack=.006){
 if(!audio||!sound||audio.state!='running')return
 if(!noiseBuffer){
  noiseBuffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate)
  let samples=noiseBuffer.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 }
 let source=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain(),now=audio.currentTime
 source.buffer=noiseBuffer;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=.75
 amp.gain.setValueAtTime(.0001,now);amp.gain.linearRampToValueAtTime(vol,now+attack)
 amp.gain.exponentialRampToValueAtTime(.0001,now+dur)
 source.connect(filter);filter.connect(amp);amp.connect(audio.destination)
 source.start(now);source.stop(now+dur)
}
function audioFX(type){
 if(type=='zap'){tone(300,1520,.17,.13,'triangle');tone(895,390,.15,.07,'sine',.065)}
 if(type=='bump')tone(155,57,.15,.145,'triangle')
 if(type=='goal'){noise(780,1.96,.32,.28);noise(1600,1.6,.18,.2)}
 if(type=='hit'||type=='blast')noise(900,.23,.55)
 if(type=='super')noise(2600,.56,.14,.27)
 if(type=='kick')noise(480,.12,.43)
 if(type=='goal'){for(let i=0;i<6;i++)tone([330,392,523,659,784,1047][i],1175,.43,.105,'triangle',i*.085)}
 if(type=='super')tone(140,1730,.45,.085,'sawtooth')
 if(type=='hit'||type=='blast'){tone(122,28,.32,.28,'square');tone(490,55,.16,.13,'triangle')}
 if(type=='kick')tone(234,53,.13,.2)
 if(type=='post'||type=='save')tone(700,300,.24,.14,'triangle')
 if(type=='dash')tone(310,50,.12,.038,'sawtooth')
}
function modal(title,html){releaseControls();$('title').textContent=title;$('body').innerHTML=html;refreshKeyHints();$('modal').showModal()}
$('close').onclick=$('ok').onclick=()=>$('modal').close()
$('modal').addEventListener('close',()=>{
 // Space and Enter should control the player again after closing the help.
 if(scene?.p&&!scene.end&&!scene.paused&&document.activeElement===$('help'))$('pitch').focus({preventScroll:true})
})
$('help').innerHTML=icon('help');$('sound').innerHTML=icon('sound');$('wide').innerHTML=icon('wide')
$('sound').onclick=()=>{sound=!sound;$('sound').innerHTML=icon(sound?'sound':'mute');tone(540,860,.16,.12)}
$('wide').hidden=!document.fullscreenEnabled
$('wide').onclick=party?.toggleFullscreen||(()=>{
  (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())?.catch(()=>{})
})
const padLayouts={}
function padDirections(phase,keys,compact){
 const arrows={up:'↑',down:'↓',left:'←',right:'→'}
 const defaults={up:'12,34',down:'13,35',left:'14,32',right:'15,33'}
 if(keys.every(key=>padLayouts[phase][key].join()===defaults[key]))return compact
 return keys.map(key=>arrows[key]+' '+party.keys.padLabel(phase,key)).join(' · ')
}
function refreshKeyHints(){
 for(const phase of ['kickring','kickringMenu','kickringReport','kickringWatch'])padLayouts[phase]=party.keys.padLayout(phase)
 for(let el of document.querySelectorAll('[data-key]')){
  el.textContent=party?.keys?.label('kickring',el.dataset.key)||'–'
 }
 for(const el of document.querySelectorAll('[data-pad]')){
  const phase=el.closest('[data-pad-phase]')?.dataset.padPhase||'kickring'
  el.textContent=party.keys.padLabel(phase,el.dataset.pad)
 }
 $('padMove').textContent=padDirections('kickring',['up','down','left','right'],'Stick / ✚')
 $('padVertical').textContent=padDirections('kickringMenu',['up','down'],'↑ ↓')
 $('padHorizontal').textContent=padDirections('kickringMenu',['left','right'],'← →')
 for(const action of Object.keys(padLayouts.kickringReport)){
  $(action).dataset.padHint=party.keys.padLabel('kickringReport',action)
 }
 $('statistics').querySelector('button').dataset.padHint=party.keys.padLabel('kickringReport','reportBack')
 for(const [id,action] of [['resumePlay','start'],['back','back'],['ok','close']]){
  $(id).dataset.padHint=party.keys.padLabel('kickringMenu',action)
 }
 $('back').dataset.padHint+=' halten'
 $('pauseHint').hidden=!host
}
refreshKeyHints()
const stunLabel=ms=>(ms/1000).toLocaleString('de-DE')+' s'
window.addEventListener('lancade-keys',()=>{releaseControls();refreshKeyHints()})
$('help').onclick=()=>modal('So geht’s',`<p><b>Alle gegen alle.</b> Du steuerst den Feldspieler mit dem grünen Pfeil. Dein Tor hat deine Trikotfarbe. Dein Torwart spielt automatisch.</p>
<p><b>Tastatur</b> · Laufe mit <b data-key="up"></b> ↑, <b data-key="left"></b> ←, <b data-key="down"></b> ↓ und <b data-key="right"></b> →. Halte <b data-key="sprint"></b> zum Sprinten.</p>
<p>Mit <b data-key="shoot"></b> schießt du, mit <b data-key="tackle"></b> grätschst du in Laufrichtung. Die Kombitaste <b data-key="play"></b> schießt mit Ball und grätscht ohne Ball. Unter <b>F2 → Tastatur</b> kannst du alle drei Tasten ändern.</p>
<p><b>Am Handy</b> links ziehen, zum Sprinten weiter nach außen. Rechts hast du eigene Tasten für Schuss und Grätsche.</p>
<p><b>Grätsche</b> · Wer getroffen wird, bleibt ${stunLabel(scene?.stunMs??TACKLE_STUN_MS[0])} liegen. Der Gastgeber wählt die Dauer vor dem Anpfiff. Nach dem Aufstehen bist du noch 0,63 s vor weiteren Grätschen geschützt.</p>
<p><b>Gamepad</b> · Unter <b>F2 → Gamepad</b> kannst du Spiel, Menü, Zuschauen und Siegerehrung getrennt belegen. „Standard“ setzt nur den gewählten Bereich zurück. Nach oben läufst du mit <b data-pad="up"></b>, nach links mit <b data-pad="left"></b>, nach unten mit <b data-pad="down"></b> und nach rechts mit <b data-pad="right"></b>.</p>
<p>Mit <b data-pad="sprint"></b> sprintest du. <b data-pad="play"></b> schießt mit Ball und grätscht ohne Ball. Für einen Schuss drückst du <b data-pad="shoot"></b>, für eine Grätsche <b data-pad="tackle"></b>. <b data-pad="ranks"></b> zeigt die Rangliste.</p>
<p data-pad-phase="kickringMenu"><b>Menü</b> · ${host?'Mit <b data-pad="up"></b> und <b data-pad="down"></b> wählst du eine Einstellung, mit <b data-pad="left"></b> und <b data-pad="right"></b> änderst du sie. <b data-pad="start"></b> startet die Runde oder setzt sie fort. ':''}Mit <b data-pad="help"></b> öffnest du die Hilfe, mit <b data-pad="close"></b> schließt du sie. In der Pause zeigt <b data-pad="ranks"></b> die Rangliste.${host&&!party.session?' Halte <b data-pad="back"></b> in der Pause 0,9 Sekunden, um die Runde abzubrechen.':''}</p>
<p data-pad-phase="kickringWatch"><b>Zuschauen</b> · Mit <b data-pad="ranks"></b> öffnest und schließt du die Rangliste.</p>
<p data-pad-phase="kickringReport"><b>Siegerehrung</b> · Mit <b data-pad="nextAward"></b> geht es weiter. <b data-pad="details"></b> zeigt die Statistik, <b data-pad="reportBack"></b> geht zurück.${host&&!party.session?' Mit <b data-pad="skipReport"></b> überspringst du die Plätze, mit <b data-pad="finishReport"></b> die Auszeichnungen. <b data-pad="again"></b> startet die Revanche.':''}</p>
<p><b>Powerschuss</b> · Halte die Schusstaste gut eine halbe Sekunde. Lenke zum gewünschten Tor, um es anzuvisieren. Ohne Richtung geht der Schuss aufs nächste fremde Tor.</p>
<p><b>Rangliste</b> · Mit <b data-key="ranks"></b> siehst du den Spielstand der laufenden Partie. ${host?'Mit <b data-key="pause"></b> pausierst du als Gastgeber.':'Nur der Gastgeber kann pausieren.'}</p>
<p><b>Mehrere Bälle</b> · Bei zwei oder drei Bällen läuft die Partie nach einem Tor weiter. Nur der versenkte Ball startet nach gut einer Sekunde neu. Jeder Treffer zählt. Du kannst einen Ball gleichzeitig führen.</p>
<p><b>Arena</b> · Der Gastgeber wählt vor dem Anpfiff die Größe. Auf Klein sind die Wege 20 % kürzer, auf Groß 30 % länger als auf Mittel. Poller blockieren Laufwege und lassen den Ball abprallen. Flipper verstärken den Abprall und stoßen auch Spieler zurück.</p>
<p><b>2 Grätschtreffer = ×2, 4 Treffer = ×3.</b> Du kannst auch Gegner ohne Ball umhauen. Wirst du umgegrätscht, verlierst du die ganze Serie.</p>
<p><b>Fremdes Tor retten</b> durch Abfangen eines Schusses vor dem Tor zählt wie zwei Grätschen. Verwandle den Abpraller eines anderen Teams nach einer Parade oder einem Pfostentreffer innerhalb von 3,5 Sekunden. Dieser <b>Abstauber</b> erhöht den Torwert sofort um einen Punkt, höchstens auf +3.</p>
<p><b>Tor = +1 bis +3</b>, dann beginnt deine Serie neu. Gegentor immer −1. Bei Eigentoren punktet das letzte gegnerische Team. Gleichstand zählt als geteilter Sieg.</p>`)
function send(m){if(socket?.readyState===1)socket.send(JSON.stringify(m))}
function buttonRow(el,options,field){
 options.forEach(([val,label])=>{
  let b=document.createElement('button');b.innerHTML=label;b.dataset.value=val
  b.onclick=()=>{tone(350,740,.12,.08);send({[field]:val})}
  el.append(b)
 })
}
buttonRow($('minutes'),[60,120,180,300].map(s=>[s,s/60+' Min.']),'sec')
buttonRow($('stunMs'),TACKLE_STUN_MS.map(ms=>[ms,stunLabel(ms)]),'stunMs')
buttonRow($('size'),sizes.map((s,i)=>[i,s]),'size')
buttonRow($('obstacles'),obstacleTypes.map((s,i)=>[i,s]),'obstacles')
;['Freie Laufwege','Feste Hindernisse lenken Schüsse ab','Verstärkte Abpraller für Ball und Spieler'].forEach((v,i)=>$('obstacles').children[i].title=v)
buttonRow($('ballCount'),[1,2,3].map(n=>[n,n]),'ballCount')
$('start').onclick=()=>{if(host)send({type:'start'})}
$('back').onclick=()=>send({type:'lobby'})
$('pause').innerHTML=icon('pause')
$('pause').onclick=()=>{if(host)send({type:'pause'})}
$('touchPause').innerHTML=icon('pause')
$('touchPause').onclick=$('pause').onclick
$('resumePlay').onclick=()=>{if(host)send({type:scene.end?'start':'pause'})}
function setRanks(open){
 $('rankPanel').hidden=!open
 $('rankToggle').setAttribute('aria-expanded',String(open))
}
$('rankToggle').onclick=()=>setRanks($('rankPanel').hidden)
$('rankClose').onclick=()=>setRanks(false)
function rankLine(t,index,all){
 let d=row(t,scene.teams.indexOf(t),true)
 let position=document.createElement('span')
 position.className='rankNo';position.textContent=(all.findIndex(team=>team.pts==t.pts)+1)+'.'
 d.prepend(position)
 let details=document.createElement('span')
 details.className='details';details.textContent=t.goals+(t.goals==1?' Tor':' Tore')
 d.querySelector('.times').before(details)
 return d
}
function row(t,k,live){
 let mine=t.id==id,d=document.createElement('div')
 d.className='who'+(mine?' mine':'')
 d.style.setProperty('--team',colors[k])
 d.append(portrait(k))
 if(mine&&!live&&!party.linked){
  let inp=document.createElement('input');inp.value=t.name;inp.maxLength=14;inp.id='nick';inp.setAttribute('aria-label','Dein Name')
  inp.onfocus=()=>inp.select()
  inp.onblur=()=>{setTimeout(()=>{if(scene&&!scene.p&&document.activeElement?.id!='nick')receive(scene)},0)}
  inp.onchange=()=>send({name:inp.value.trim()})
  inp.onkeydown=e=>{if(e.key=='Enter')inp.blur()}
  d.append(inp)
  let pen=document.createElement('label');pen.htmlFor='nick';pen.innerHTML=icon('pen',15,'#99aac5');d.append(pen)
 }else{
  let n=document.createElement('span');n.className='nick';n.textContent=t.name;party.portrait(n,t.partyId);d.append(n)
 }
 if(live)d.insertAdjacentHTML('beforeend','<span class="times '+(t.c>=2?'hot':'')+'">×'+mult(t)+'</span><span class="score">'+t.pts+'</span>')
 else d.insertAdjacentHTML('beforeend','<span class="tag '+(mine?'me':'')+'">'+(mine?'DU':t.id==-1?'BOT':'LAN')+'</span>')
 return d
}
let tableKey='',infoKey=''
window.addEventListener('partyreadychange',()=>{
 if(host!==party.host){host=party.host;infoKey='';if(scene)receive(scene)}
})
function receive(s){
 if(s.id!=null){id=s.id;return}
 if(!s.teams)return
 let start=s.p&&scene?.round!=s.round
 setFrame(s,id,start||!s.p)
 if(s.end){
  setRanks(false)
  const rows=s.teams.map((t,k)=>({...t,id:k,icon:()=>portrait(k),own:k===me,hint:t.id===-1?'Bot':'',
    rank:1+s.teams.filter(other=>other.pts>t.pts).length,
    values:[t.goals,t.saves,t.pts],detail:t.goals+' Tore · '+t.hits+' Checks · '+t.saves+' Rettungen'
  })).sort((a,b)=>a.rank-b.rank)
  podium.present({rows,report:s.report,host,session:party.session,send,canAdvance:me>=0,
    columns:['Tore','Paraden','Punkte'],again:host&&(()=>send({type:'start'})),back:host&&(()=>send({type:'lobby'})),
    stats:box=>box.append(statistics(['Platz','Team','Tore','Checks','Rettungen','Punkte'],
      rows.map(t=>({values:[t.rank,t.name,t.goals,t.hits,t.saves,t.pts]}))))})
 }else if(!podium.root.hidden)podium.stop()
 if(me<0&&!host){
  $('alert').hidden=false;$('alert').textContent=s.p?'Du schaust zu. Freie Plätze gibt es in der nächsten Lobby.':'Alle Plätze sind belegt. Du rückst automatisch nach.'
 }else $('alert').hidden=true
 let live=!!s.p,mine=s.teams[me],key=[s.round,live,s.num,s.end,s.paused,me].join()
 if(key!=infoKey){
  if(live)highlight(null)
  infoKey=key;prev='';$('hud').classList.toggle('dense',s.num>5)
  $('hud').classList.toggle('compact',s.num>8)
  $('touch').classList.toggle('off',me<0||s.end||s.paused)
  document.body.classList.toggle('playing',live);$('lobby').hidden=live;$('hud').hidden=!live
  document.body.classList.toggle('paused',!!s.paused)
  document.body.classList.toggle('watching',live&&me<0)
  $('overlay').hidden=!s.paused||s.end
  $('mode').innerHTML=icon('flag',17)+'Alle gegen alle'
  for(let button of [$('pause'),$('touchPause')]){
   button.hidden=!host||!live||!!s.end||s.paused;button.disabled=button.hidden
  }
  if(!live||start){setRanks(false);tableKey=''}
  $('rankTitle').textContent=s.end?'Endstand · Punkte':s.paused?'Zwischenstand · Punkte':'Live-Rangliste · Punkte'
  if(!live||s.paused||s.end)releaseControls()
  $('resumePlay').hidden=!host||party.session&&s.end
  $('back').hidden=!host||party.session
  if(start){window.scrollTo(0,0);tone(850,1650,.29,.12)}
  if(s.end){tone(1530,1740,.21,.08);tone(1680,1480,.56,.08,'sine',.25)}
  if(live&&!s.paused)emit()
 }
 if(!live){
  $('lobby').classList.toggle('dense',s.num>5)
  const humans=s.teams.filter(t=>t.id>=0).length,controls=$('botControls')
  botControls(controls,{host,count:s.num-humans,limit:MAX_TEAMS-humans,min:humans===1?1:0,
   onChange:action=>send({type:'bot',action})})
  if(host){
   controls.querySelector('[data-bot-action=add]').id='plus'
   controls.querySelector('[data-bot-action=remove]').id='minus'
  }
  $('amount').textContent=s.num+' Teams'
  $('humans').textContent=humans+' / '+s.num+' besetzt'
  let last=document.activeElement,editing=last?.id=='nick'
  if(!editing)$('roster').replaceChildren(...s.teams.map((t,k)=>row(t,k,false)))
  for(let field of ['size','obstacles','ballCount','minutes','stunMs'])for(let b of $(field).children){
   let active=Number(b.dataset.value)==s[field==='minutes'?'sec':field]
   b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));b.disabled=!host
  }
  $('start').textContent=host?'Runde starten':'Warte auf den Host';$('start').disabled=!host
  return
 }
 playEvents(audioFX)
 let sec=Math.ceil(s.time),clock=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
 $('time').textContent=clock;$('time').style.color=sec<=15?'#ff6461':'white'
 $('mini').textContent=clock+(mine?'  •  '+mine.pts+' Pkt.  ×'+mult(mine):'')
 let sorted=s.teams.slice().sort((a,b)=>b.pts-a.pts)
 let tk=JSON.stringify(sorted.map(t=>[t.name,t.c,t.pts,t.goals,t.id,s.teams.indexOf(t)]))
 if(tk!==tableKey){
  tableKey=tk;$('table').replaceChildren(...sorted.map(t=>row(t,s.teams.indexOf(t),true)))
  $('rankRows').replaceChildren(...sorted.map(rankLine))
 }
 $('touch').classList.toggle('hasBall',!!mine&&s.balls.some(b=>b[2]===me*TEAM_SIZE))
 $('action').classList.toggle('cooling',mine?.cd>0)
 if(mine){
  $('multi').textContent='×'+mult(mine)
  document.querySelectorAll('.bars i').forEach((el,i)=>el.classList.toggle('on',i<mine.c))
  $('ready').style.width=100*(1-mine.cd/1.35)+'%'
  $('stat').textContent=mine.cd?'Grätsche lädt …':'Grätsche bereit'
  $('tip').textContent=mine.c==4?'×3 aktiv! Jetzt ein Tor schießen, bevor dich jemand umhaut.':s.balls.some(b=>b[4])?'Abpraller! Staube den Schuss eines anderen Teams für einen Extrapunkt ab.':'2 Grätschtreffer für ×2, 4 für ×3. Ein fremdes Tor zu retten zählt wie 2 Treffer.'
 }
 if(s.paused){
  $('winner').textContent='Pause'
  $('result').textContent=host?'Bereit für die nächste Attacke?':'Warte auf den Gastgeber'
  $('resumePlay').textContent='Weiter'
 }
}
let joy=[0,0],gp=null,sprinting=false,stickFinger=null,baseX=0,baseY=0
const zone=$('stickZone'),stick=$('stick'),padFingers=new Map(),heldCodes=new Map()
function emit(tackle=false){
 if(!scene?.p||scene.end||scene.paused||me<0)return
 // Keep both aliases alive until both physical keys have been released.
 const held=new Set(heldCodes.values())
 let a=held.has('play')||!!gp?.play
 let x=held.has('right')-held.has('left')+joy[0],y=held.has('down')-held.has('up')+joy[1]
 if(gp?.x||gp?.y){x=gp.x;y=gp.y}
 let run=held.has('sprint')||!!gp?.sprint||sprinting
 const shoot=held.has('shoot')||padFingers.has('shoot')||!!gp?.shoot
 const m={type:'input',a,x:+x.toFixed(2),y:+y.toFixed(2),run,shoot,tackle:false},str=JSON.stringify(m)
 // Tackles are taps. Keep the held shot and movement intact on both packets.
 if(tackle)send({...m,tackle:true})
 if(tackle||str!=prev){send(m);prev=str}
}
window.onkeydown=e=>{
 if(!scene?.p||$('modal').open||e.defaultPrevented||e.isComposing||(e.ctrlKey&&!e.code.startsWith('Control'))||e.altKey||e.metaKey)return
 if(e.target.isContentEditable||e.target.matches?.('input,textarea,select'))return
 if(e.target.matches?.('button')&&(e.code==='Space'||e.code==='Enter'))return
 const action=party.keys?.action('kickring',e.code)
 if(!action){
  if(e.code==='Escape')setRanks(false)
  return
 }
 e.preventDefault()
 if(e.repeat)return
 if(action==='pause'){if(host&&!scene.end)send({type:'pause'});return}
 if(action==='ranks'){setRanks($('rankPanel').hidden);return}
 if(scene.end||scene.paused||me<0)return
 if(action==='tackle'){emit(true);return}
 heldCodes.set(e.code,action);emit()
}
window.onkeyup=e=>{if(heldCodes.delete(e.code))emit()}
function releaseControls(){
 heldCodes.clear();gp=null;padFingers.clear()
 for(let b of $('pad').children)b.classList.remove('pressed')
 stopStick();emit()
}
window.onblur=releaseControls
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)releaseControls()
 else resume()
})
window.addEventListener('online',resume)
let previousPad=null,selection=null,waitForRelease=false,padPhase,backSince=0
function highlight(el){
 selection?.classList.remove('padFocus')
 selection=el
 if(!el)return
 el.classList.add('padFocus')
 el.scrollIntoView({block:'nearest',inline:'nearest'})
}
function showPad(active){
 $('bottom').classList.toggle('gamepad',active)
 document.body.classList.toggle('usingPad',active)
 if(!active)highlight(null)
}
window.addEventListener('keydown',()=>showPad(false))
window.addEventListener('pointerdown',()=>showPad(false))
function setupPad(dx,dy){
 const groups=['botControls','ballCount','size','obstacles','stunMs','minutes'].map($)
 let index=groups.indexOf(selection)
 if(index<0)index=dy<0?groups.length-1:0
 else index=(index+dy+groups.length)%groups.length
 const group=groups[index]
 highlight(group)
 if(!dx)return
 if(group.id==='botControls')$(dx>0?'plus':'minus').click()
 else{
  const buttons=[...group.children]
  buttons[buttons.indexOf(group.querySelector('.active'))+dx]?.click()
 }
}
function resultsPad(pressed){
 // Use the ceremony's own timing, host and session restrictions.
 if(podium.root.hidden)return
 for(const key of Object.keys(padLayouts.kickringReport)){
  if(pressed(key)&&!$(key).hidden&&!$(key).disabled)return $(key).click()
 }
}
function pollPad(){
 const dialog=document.querySelector('dialog[open]')
 const phase=scene?.end?'kickringReport':
  !scene?.p||scene.paused||dialog?'kickringMenu':
  me<0?'kickringWatch':'kickring'
 if(padPhase!==phase){
  // A held button must not trigger its new action on the next screen.
  waitForRelease=!!previousPad&&Object.values(previousPad).some(Boolean)
  previousPad=null
  padPhase=phase
 }
 let pad=null
 try{pad=readPad(navigator.getGamepads?.()||[],previousPad,padLayouts[phase])}catch{/* Browser blocks gamepad access. */}
 const old=previousPad
 previousPad=pad
 if(!pad?.back||!scene?.paused||dialog)backSince=0
 if(!pad&&!old&&!gp)return
 if(!pad)showPad(false)
 const focused=document.hasFocus()&&!document.hidden&&!parent.document.querySelector('dialog[open]')
 const pressed=key=>!!pad?.[key]&&!old?.[key]
 const active=!!pad&&Object.values(pad).some(Boolean)
 const blocked=!scene||!focused||socket?.readyState!==1||document.activeElement?.matches('input,textarea,select')
 if(!active)waitForRelease=false
 if(blocked||waitForRelease){
  backSince=0
  if(gp){gp=null;emit()}
  waitForRelease=active
  return
 }
 if(active)showPad(true)
 if(dialog){
  if(pressed(dialog.id==='statistics'?'reportBack':'close'))dialog.close()
  return
 }
 const dx=pad&&pad.dx!==old?.dx?pad.dx:0,dy=pad&&pad.dy!==old?.dy?pad.dy:0
 if(scene.end)return resultsPad(pressed)
 if(pressed('ranks'))setRanks($('rankPanel').hidden)
 if(phase==='kickringMenu'){
  if(pressed('help'))return $('help').click()
  if(!host)return
  if(pressed('start'))return $(scene.paused?'resumePlay':'start').click()
  if(scene.paused){
   // Avoid losing a match with one accidental tap in the pause menu.
   if(pressed('back'))backSince=performance.now()
   if(backSince&&!$('back').hidden&&performance.now()-backSince>=900){
    backSince=0
    $('back').click()
   }
  }else if(dx||dy)setupPad(dx,dy)
  return
 }
 if(host&&pressed('pause'))send({type:'pause'})
 if(me<0)return
 gp=pad
 emit(pressed('tackle'))
}
setInterval(pollPad,16)
// Refresh held controls so the server can release them on a Wi-Fi interruption.
setInterval(()=>{if(!document.hidden){prev='';emit()}},350)
for(let key of ['action','shoot']){
 let b=$(key)
 b.onpointerdown=e=>{
  if(b.disabled||padFingers.has(key))return
  e.preventDefault();b.setPointerCapture(e.pointerId);padFingers.set(key,e.pointerId)
  b.classList.add('pressed');emit(key==='action')
 }
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
  if(padFingers.get(key)!==e.pointerId)return
  padFingers.delete(key);b.classList.remove('pressed');emit()
 }
}
function stopStick(){
 stickFinger=null;joy=[0,0];sprinting=false
 stick.classList.remove('running');stick.style.transform='';stick.firstElementChild.style.transform=''
}
let homeX=0,homeY=0,radius=0,moveFrame=0
function steerTouch(e){
 if(e.pointerId!==stickFinger)return
 e.preventDefault()
 let dx=e.clientX-baseX,dy=e.clientY-baseY,d=hypot(dx,dy)
 // Limit thumb travel so changing direction doesn't require returning to the original centre.
 if(d>radius){
  baseX+=dx*(1-radius/d);baseY+=dy*(1-radius/d)
  dx*=radius/d;dy*=radius/d;d=radius
 }
 let strength=clamp((d-4)/(radius*.63-4),0,1),len=d||1
 joy=[dx/len*strength,dy/len*strength]
 sprinting=d>=radius*(sprinting?.76:.91)
 stick.classList.toggle('running',sprinting)
 stick.style.transform='translate('+(baseX-homeX)+'px,'+(baseY-homeY)+'px)'
 stick.firstElementChild.style.transform='translate('+dx+'px,'+dy+'px)'
 if(!moveFrame)moveFrame=requestAnimationFrame(()=>{moveFrame=0;emit()})
}
zone.onpointerdown=e=>{
 if(stickFinger!==null)return
 e.preventDefault();zone.setPointerCapture(e.pointerId);stickFinger=e.pointerId
 let rect=stick.getBoundingClientRect()
 homeX=rect.left+rect.width/2;homeY=rect.top+rect.height/2;radius=rect.width*.31
 let near=hypot(e.clientX-homeX,e.clientY-homeY)<rect.width*.55
 baseX=near?homeX:e.clientX;baseY=near?homeY:e.clientY
 steerTouch(e);emit()
}
zone.onpointermove=steerTouch
zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=e=>{
 if(e.pointerId!==stickFinger)return
 stopStick();emit()
}
$('touch').oncontextmenu=e=>e.preventDefault()
window.addEventListener('orientationchange',releaseControls)
let stopped=false,retry,delay=400
function resume(){
 if(stopped||!party||socket?.readyState<2)return
 clearTimeout(retry)
 socket=party.gameSocket(window)
 const current=socket
 socket.onmessage=e=>{
  if(current!==socket)return
  delay=400
  receive(JSON.parse(e.data))
 }
 socket.onopen=()=>{
  if(current!==socket)return
  prev='';infoKey=''
  send({type:'join'})
 }
 socket.onclose=e=>{
  if(current!==socket)return
  releaseControls()
  stopped=[4001,4002,4003,4004].includes(e.code)
  $('alert').hidden=false
  $('alert').textContent=stopped?
    (e.code===4002?'Kickring läuft in einem anderen Tab.':'Verbindung beendet. Zurück zur Party-Lobby.') :
    'Verbindung unterbrochen. Neuer Versuch …'
  if(!stopped){
   retry=setTimeout(resume,delay)
   delay=Math.min(4000,delay*1.6)
  }
 }
}
resume()
