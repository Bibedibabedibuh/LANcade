import {gameReport,statistics} from '../ceremony.js'
import {botControls} from '../bot-controls.js'
import {BUG,H,stride,remaining,goal,coop,survival,newModes,closingMs,swapMs} from './rules.js'
import {inputTracker} from './inputs.js'
import {sample,renderer} from './render.js'
import {ordered,counterReason} from './hud.js'
import {contribute,fx,music,toggle,sound,unlock} from './audio.js'
import {ending} from './finale.js'
import {practice} from './practice.js'

const party=parent.PARTY
if(!party)location.replace('/?spiel=bugbusters')
const $=id=>document.getElementById(id)
const node=(tag,cls)=>{const el=document.createElement(tag);el.className=cls;return el}
const text=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}
const t=(de,en)=>document.documentElement.lang==='en'?en:de
const podium=gameReport('Pixel Plague')
const prefs={},held=new Map(),sessionKeys=['mode','bugs','speed','seconds','wins','hold','four','repeat']
let state,ws,you,seq=0,viewId,overview=false,lastEvent=0,focus=null
let closing,reportHost
const inputs=inputTracker(fx,(status,a)=>{
 const turn=a==='cw'||a==='ccw'
 const verb=a==='drop'?t('Ablage','Drop'):turn?t('Drehung','Rotation'):t('Bewegung','Move')
 const label=status==='waiting'?t('Ablage wartet auf die Kette.','Drop waiting for the chain.'):
  status==='busy'?t('Eingabepuffer voll.','Input queue full.'):
  status==='blocked'?verb+t(' blockiert.',' blocked.'):
  status==='applied'?verb+t(' ausgeführt.',' confirmed.'):''
 text($('inputStatus'),label)
})
const screen=renderer($('field'))
const lesson=practice({$,t,keys:party.keys,fx,shell:()=>$('shell').value,resetInput:()=>{release();padBlocked=true}})
const self=()=>state?.players.find(p=>p.id===you)
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))}
const start=()=>{unlock();send({type:'start'})}
const ghostTip=t('Die gestrichelten Felder zeigen mit Farbe und Symbol, wo jede Hälfte landet. Auf einer Stufe trägt ein Ende den ganzen Chip.','The dashed cells use colours and symbols to show where each half will land. On a ledge, one end supports the whole pair.')
$('ghost').dataset.tip=ghostTip
$('ghost').closest('label').dataset.tip=ghostTip
$('ghost').setAttribute('aria-description',ghostTip)
$('start').onclick=start
const botSpeed=$('botSpeed')
function toggleSpeed(){
 if(party.host&&state?.canSpeed)send({type:'speed',round:state.round,speed:state.rate===8?1:8})
}
botSpeed.onclick=toggleSpeed
function showSpeed(){
 const fast=state.rate===8,control=party.host&&!!self()
 botSpeed.hidden=!state.canSpeed||(!control&&!fast)
 if(botSpeed.hidden)return
 botSpeed.disabled=!control
 botSpeed.ariaPressed=String(fast)
 const label=fast?t('Bots 8×  ·  Zurück auf 1×','Bots 8×  ·  Back to 1×'):'▶▶  Bots 8×'
 text(botSpeed,control?label+'  ·  '+party.keys.label('bugbusters','drop'):'▶▶  Bots 8×')
}
$('audio').ariaPressed=String(sound())
$('audio').onclick=()=>{$('audio').ariaPressed=String(toggle());fx('move')}
$('ghost').checked=prefs.ghost=localStorage['bugbusters.ghost']!=='0'
$('ghost').onchange=()=>{
 prefs.ghost=$('ghost').checked
 localStorage['bugbusters.ghost']=Number(prefs.ghost)
}
$('shell').value=localStorage['bugbusters.shell']||'prism'
if(!$('shell').value)$('shell').selectedIndex=0
$('shell').onchange=()=>{
 prefs.shell=$('shell').value
 localStorage['bugbusters.shell']=prefs.shell
 sample($('sample'),prefs.shell,state?.options.four)
}
$('shell').onchange()
window.addEventListener('lancadepersonalchange',()=>$('shell').onchange())
for(const key of sessionKeys)$(key).onchange=()=>{
 const el=$(key),value=el.type==='checkbox'?el.checked:key==='mode'?el.value:Number(el.value)
 send({type:'set',key,value})
}
function name(el,p){
 text(el,p.name);party.portrait(el,p.id);party.tintName(el,p.id)
}
const modeHelp={
 short:[
  'Entferne als Erster alle Viren. In den ersten 10 Sekunden kann niemand Störchips verschicken. Zweierketten erzeugen 2 Störchips, Dreierketten 4 und längere Ketten 6. Löschst du in der ersten Welle mehrere Reihen und im selben Zug mindestens ein Virus, kommt ein Störchip dazu. Das Maximum bleibt 6.\n\nDu wehrst zuerst ankommende Störchips ab. Der Rest geht an den nächsten aktiven Gegner, soweit Platz ist. Beispiel: Deine Dreierkette erzeugt 4, du wehrst 2 ab und sendest 2.\n\nAb der Warnung hast du mindestens 2,5 Sekunden zum Kontern. Während einer Kette startet die Frist erst mit dem nächsten Chip. Störchips fallen frühestens nach einer weiteren Ablage. Mit diesem Zug kannst du sie noch abwehren.',
  'Clear all viruses first. Attacks are disabled for the first 10 seconds. Chains of 2, 3 or 4+ waves generate 2, 4 or 6 chips. Clear multiple lines in the first wave and at least one virus anywhere in that turn for one extra chip. The cap stays at 6.\n\nCancel incoming chips first. The rest go to the next active opponent if there is room. Example: a chain of three generates 4 chips. Block 2 and send 2.\n\nYou have at least 2.5 seconds to counter. During a chain the timer waits for your next pair. Incoming chips only fall after a subsequent placement. You can still block them with that move.'
 ],
 shared:['Spielt gleichzeitig auf einer Platine. Verbindet Farben über die Startbereiche hinweg und entfernt zusammen alle Viren.\n\nDein Namenskürzel trägt deine Profilfarbe. Ein Kreis bedeutet, dass deine Eingabe unterwegs ist. Zwei Punkte zeigen, dass deine Ablage auf eine Kette wartet. Ein Haken bestätigt die Bewegung. Ein roter Strich zeigt, wo der Weg blockiert ist.','Play on one board. Match across starting areas and remove all viruses together.\n\nYour initials use your profile colour. A ring means your input was sent. Two dots mean your drop is waiting for a chain. A check confirms movement. A red bar shows where you are blocked.'],
 swap:['Alle 15 Sekunden übernimmst du das nächste Feld samt aktivem Paar. Bereinigt zusammen alle Felder.','Take over the next board and its falling pair every 15 seconds. Clean every board together.'],
 boss:['Jeder entfernte Virus und jede Kettenstufe schaden dem Boss. Wehrt die Störchips seiner drei Phasen mit Ketten ab.','Damage the boss with cleared viruses and chains. Block incoming chips with chains through three phases.'],
 last:['Überlebe die Störwellen. Die rote Grenze sinkt. Wer sie nach einer Ablage berührt oder überläuft, scheidet aus.','Survive interference waves. Locking a piece in the descending red zone or overflowing knocks you out.'],
 rush:['Entferne vor Ablauf der Zeit die meisten Viren. Alle sieben Sekunden kommen zwei hinzu. Bei Gleichstand gewinnt, wer seltener überläuft.','Clear the most viruses before time runs out. Two more appear every seven seconds. Fewer overloads break ties.'],
 royale:['Überlebe Störwellen und die sinkende rote Grenze. Mit jedem Ausfall steigen Falltempo und Angriffsstärke.','Survive waves and the descending red zone. Each elimination increases speed and attack strength.']
}
const modeTips={
 sprint:['Wer zuerst alle Viren entfernt, gewinnt.','Be the first to clear all viruses.'],
 short:['Räume dein Feld zuerst. Alle spielen ihren Platz bis zum eigenen Abschluss oder Zeitlimit aus. Ketten wehren Störchips ab.','Clear your board first. Everyone plays for their place until they finish or time runs out. Chains block incoming chips.'],
 focus:['Entferne die drei nummerierten Viren. Alle anderen sind optional.','Clear the three numbered viruses. The others are optional.'],
 last:['Überlebe als Letzter die Störwellen und die sinkende rote Grenze.','Be the last survivor as waves hit and the red ceiling drops.'],
 rush:['Entferne die meisten Viren vor Ablauf der Zeit. Alle sieben Sekunden kommen zwei hinzu.','Clear the most viruses before time runs out. Two more arrive every seven seconds.'],
 royale:['Bleib als Letzter im Spiel. Jeder Ausfall erhöht Tempo und Angriffsstärke.','Be the last one standing. Each elimination speeds up play and strengthens attacks.'],
 shared:['Spielt gleichzeitig auf einem gemeinsamen Feld und entfernt alle Viren.','Play on one shared board at the same time and clear every virus.'],
 swap:['Bereinigt alle Felder. Alle 15 Sekunden übernehmt ihr das nächste Feld samt Chip.','Clean every board. Every 15 seconds you inherit the next board and its falling chip.'],
 boss:['Besiegt den Boss in drei Phasen. Viren und Ketten verursachen Schaden.','Defeat the boss across three phases. Clear viruses and build chains to deal damage.']
}
const modeSelect=$('mode'),modeInfo=$('modeInfo')
modeInfo.ariaLabel=t('Spielmodi vergleichen','Compare game modes')
function describeModes(){
 const groups=Array.from(modeSelect.children,group=>{
  const rows=Array.from(group.children,option=>{
   const tip=t(...modeTips[option.value])
   if(option.title!==tip)option.title=tip
   return option.textContent+' – '+tip
  })
  return group.label+'\n'+rows.join('\n')
 })
 modeInfo.dataset.tip=groups.join('\n\n')
 const selected=modeSelect.selectedOptions[0]
 if(!selected)return
 modeSelect.dataset.tip=selected.textContent+'\n'+selected.title
 modeSelect.setAttribute('aria-description',selected.title)
}
modeSelect.addEventListener('input',describeModes)
// The shared tooltip normally opens on hover or keyboard focus. A click
// also gives the comparison button keyboard focus on touch devices.
modeInfo.onclick=()=>{
 modeInfo.blur()
 modeInfo.focus({focusVisible:true,preventScroll:true})
}
function objectives(state){
 const {options:{mode},progress}=state,team=coop(mode),heat=survival(mode)
 const unit=mode==='boss'?t('Schaden','Damage'):t('Beseitigt','Cleared')
 const value=p=>mode==='boss'?p.damage:p.kills
 const seconds=p=>((p.outAt??state.time)/1000).toFixed(2)+' s'
 const failure=t('Zeit abgelaufen','Time up')
 const summary=team?()=>({
  label:progress.won?t('Team-Sieg','Team victory'):failure,
  name:progress.won?t('Gemeinsam geschafft','Mission complete'):t('Ziel verfehlt','Mission failed'),
  info:(progress.total-progress.left)+' / '+progress.total+(mode==='boss'?' HP':t(' Viren',' viruses'))
 }):undefined
 const columns=heat?[t('Überlebt','Survived'),unit,t('Kette','Chain')]:[unit,t('Kette','Chain'),t('Überläufe','Overloads')]
 return {columns,unit,summary,value:p=>team?progress.total-progress.left:value(p),
  description:team?t('Ein gemeinsames Ergebnis. Die Tabelle zeigt eure Beiträge.','One team result. The table shows your contributions.'):heat?t('Überlebenszeit entscheidet, dann beseitigte Viren.','Survival time first, then viruses cleared.'):t(...modeHelp.rush),
  values:p=>heat?[seconds(p),value(p),p.best]:[value(p),p.best,p.faults]}
}
function describeTime(o,n){
 const select=$('seconds'),swap=o.mode==='swap',shared=o.mode==='shared'
 const total=n*o.bugs
 for(const option of select.options){
  const seconds=Number(option.value)
  if(!seconds){text(option,t('Endlos','Endless'));continue}
  const minutes=seconds/60
  const base=minutes===1?t('1 Minute','1 minute'):minutes+t(' Minuten',' minutes')
  const switches=Math.ceil(seconds*1000/swapMs)-1
  const rate=String(Number((total/minutes).toFixed(1))).replace('.',t(',','.'))
  const detail=swap?switches+t(' Wechsel',' swaps'):shared?rate+t(' Viren/min',' viruses/min'):''
  text(option,detail&&n>1?base+' · '+detail:base)
 }
 const summary=n>1&&(shared||swap)?total+t(' Viren im Team. ',' viruses for the team. ')+
  (swap?t('Alle 15 Sekunden wechselt ihr das Feld. Am Zeitlimit gibt es keinen Wechsel mehr.','Swap boards every 15 seconds. There is no swap at the time limit.'):
  t('Die Zahl pro Minute gilt für das ganze Team.','The rate per minute is for the whole team.')):''
 text($('teamLoad'),summary?total+t(' Viren im Team',' team viruses'):'')
 $('teamLoad').hidden=!summary
 if(summary){
  select.dataset.tip=summary
  select.setAttribute('aria-description',summary)
 }else{
  delete select.dataset.tip
  select.removeAttribute('aria-description')
 }
}
function describeRules(o,n){
 text($('winsLabel'),t('Rundensiege zum Gesamtsieg','Round wins to win the match'))
 text($('holdLabel'),t('Chip zurückhalten','Hold a chip'))
 const solo=o.mode==='sprint'&&n===1
 const goal=coop(o.mode)||solo?
  t('Pro Erfolg gewinnt ihr eine Runde, sonst die Infektion. Wer zuerst die gewählte Zahl erreicht, gewinnt die Partie.','Each success wins a round for your side, each failure for the infection. First to the target wins the match.'):
  t('Wer zuerst so viele Runden gewinnt, gewinnt die Partie. Bei geteiltem ersten Platz erhalten alle Ersten einen Rundensieg.','First to this many round wins takes the match. Everyone tied for first earns a round win.')
 const keys=party.keys.label('bugbusters','hold')+' · '+party.keys.padLabel('bugbusters','hold')
 const hold=t('Einmal pro Ablage kannst du den Chip parken oder mit der Reserve tauschen.','Once per placement you can store a chip or swap it with your reserve.')+
  (o.mode==='swap'?t(' Die Reserve wechselt mit dem Feld.',' The reserve moves with the board.'):'')+' '+keys
 for(const [id,tip] of [['wins',goal],['hold',hold]]){
  const el=$(id)
  el.dataset.tip=el.closest('label').dataset.tip=tip
  el.setAttribute('aria-description',tip)
 }
 return [o.mode==='short'?t('Alle spielen bis zum eigenen Abschluss oder Zeitlimit weiter. Bei „Endlos“ werden alle Plätze ohne Zeitgrenze ausgespielt.','Everyone plays until they finish or the timer expires. In Endless, every place is played out.'):null,
  o.wins>1?goal:null,o.hold?hold:null].filter(Boolean).join('\n\n')
}
function lobby(){
 const {players,options:o}=state,host=party.host
 for(const key of sessionKeys){
  $(key).disabled=!host
  if($(key).type==='checkbox')$(key).checked=o[key]
  else $(key).value=o[key]
 }
 describeModes()
 describeTime(o,players.length)
 const details=describeRules(o,players.length)
 const focus=o.mode==='focus',blocked=o.mode!=='sprint'&&players.length<2
 $('seconds').querySelector('[value="0"]').disabled=o.mode==='rush'
 sample($('sample'),prefs.shell,o.four)
 text($('fuseHelp'),survival(o.mode)?t('Das letzte aktive System gewinnt. Bei Zeitablauf zählen Überlebenszeit und dann entfernte Viren.','Last active system wins. At timeout, survival time and then viruses cleared decide.'):newModes[o.mode]?t('Bei Überlauf leert die Sicherung nach drei Sekunden die obersten vier Reihen.','An overload clears the top four rows after three seconds.'):t('Bei Überlauf leert die Sicherung nach drei Sekunden die obersten vier Reihen. Bei Zeitablauf zählen die offenen Ziele, dann die Überläufe.','An overload clears the top four rows after three seconds. At timeout, fewer remaining targets win, then fewer overloads.'))
 $('botSetup').hidden=!host
 $('start').hidden=!host;$('start').disabled=!host||blocked
 text($('waiting'),blocked?t('Füge einen Bot hinzu oder wechsle zu Sprint.','Add a bot or switch to Sprint.'):'')
 text($('playHint'),t('Der Doppelchip bleibt bei der Landung verbunden. Verschwindet eine Hälfte in einer Reihe, kann die andere nachrutschen.','The pair stays connected when it lands. Clearing one half lets the other fall.'))
 text($('modeHint'),modeHelp[o.mode]?t(...modeHelp[o.mode]):focus?t('Entferne die drei nummerierten Viren. Jeder befreit ein Spiel. Die anderen Viren können dir beim Aufbau von Ketten helfen.','Remove the three numbered viruses. Each restores a game. Use the other viruses to build chains.'):t('Alle erhalten dieselbe Platine und Chipfolge. Nach der ersten Reparatur bleiben höchstens zehn Sekunden.','Everyone gets the same board and chips. Up to ten seconds remain after the first repair.'))
 if(details)text($('modeHint'),$('modeHint').textContent+'\n\n'+details)
 const count=players.filter(p=>p.level!=null).length
 botControls($('botControls'),{host,count,limit:12-players.length+count,onChange:action=>send({type:'bot',action,level:+$('botLevel').value})})
 $('roster').replaceChildren(...players.map(p=>{
  const row=node('div','player'),span=node('span','nick')
  row.dataset.roomPlayer=p.id;name(span,p);row.append(span)
  if(p.level!=null){
   const el=$('botLevel').cloneNode(true)
   el.dataset.bot=p.id;el.removeAttribute('id');el.value=p.level;el.disabled=!host
   el.onchange=()=>send({type:'bot',action:'level',id:p.id,level:+el.value})
   row.append(el)
  }
  return row
 }))
}
function seriesResult(){
 const {series,players,progress}=state,team=series.infection!=null
 const wins=t('Rundensiege','Round wins'),unit=t('Siege','Wins'),boss=state.options.mode==='boss'
 const score=players.find(p=>!p.quit)?.wins??0
 const info=score+' : '+series.infection+t(' gegen die Infektion',' vs infection')
 return {columns:[unit,boss?t('Schaden','Damage'):t('Beseitigt','Cleared'),t('Kette','Chain')],unit,
  summary:team?()=>({label:progress.won?t('Gesamtsieg','Match victory'):t('Niederlage','Defeat'),
   name:progress.won?t('Bibliothek gerettet','Library saved'):t('Infektion gewinnt','Infection wins'),info}):undefined,
  description:t('Gesamtwertung nach ','Final standings after ')+series.number+t(' Runden. Bei gleicher Siegzahl wird der Platz geteilt.',' rounds. Equal wins share a place.'),
  value:p=>p.wins,values:p=>[p.wins,boss?p.totals.damage:p.totals.kills,p.totals.best],
  meta:series.target+' '+wins}
}
function result(){
 const focus=state.options.mode==='focus'
 const extra=state.series?seriesResult():newModes[state.options.mode]?objectives(state):null
 const unit=focus?t('Restherde','Hotspots left'):'Restviren'
 const sorted=state.players.slice().sort((a,b)=>(a.rank||99)-(b.rank||99))
 const rows=sorted.map(p=>({id:p.id,name:p.name,rank:p.rank,own:p.id===you,hint:p.quit?'DNF':'',
  amount:extra?extra.value(p):remaining(p),values:extra?extra.values(p):[remaining(p),p.finish==null?'–':(p.finish/1000).toFixed(2)+' s',p.faults]}))
 const host=party.host
 // Mounting the shared ready strip fires partyreadychange synchronously.
 // Record ownership before present so this cannot start a second reveal timer.
 reportHost=host
 podium.present({host,rows,session:state.session,report:state.report,send,canAdvance:!!self()&&!self().quit,
  columns:extra?.columns??[unit,'Zielzeit','Überläufe'],unit:extra?.unit??unit,summary:extra?.summary,meta:extra?.meta||newModes[state.options.mode]||'',
  description:extra?extra.description:focus?t('Es zählen Zielzeit, verbleibende Infektionsherde und danach Überläufe.','Ranked by finish time, remaining hotspots, then overloads.'):'Zuerst zählt die Zielzeit, bei offenen Feldern zählen Restviren und Überläufe.',
  again:host&&start,againLabel:'Revanche',back:host&&(()=>send({type:'lobby'})),backLabel:'Aufstellung',
  stats:box=>{
   box.append(statistics(['Platz','Name',...(extra?.columns??[unit,'Zielzeit','Überläufe']),'Chips',...(extra?[]:['Kette']),'Abwehr',t('Gesendet','Sent')],
    rows.map((r,i)=>{
     const stats=sorted[i].totals||sorted[i]
     return {values:[r.rank||'–',r.name,...r.values,stats.used,...(extra?[]:[stats.best]),stats.blocked,stats.sent]}
    })))
   if(state.options.mode!=='short')return
   const player=self()?.lastBlock?self():sorted.find(q=>q.lastBlock)
   if(!player)return
   const b=player.lastBlock,detail=node('p','counterDetail')
   const target=sorted.find(q=>q.id===b.to)
   const missing=b.total-b.blocked-b.sent
   detail.textContent=t('Letzte Abwehr von ','Last block by ')+player.name+' · '+(b.at/1000).toFixed(1)+' s · '+t('Kette ×','Chain ×')+b.wave+
    ' · '+b.total+t(' erzeugt · ',' generated · ')+b.blocked+t(' abgewehrt · ',' blocked · ')+b.sent+t(' gesendet',' sent')+
    (b.sent&&target?' → '+target.name:'')+(missing?' · '+missing+' × '+counterReason(b.reason,t):'')
   box.append(detail)
  },
  onCue:({cue})=>fx(cue)})
}
function switchView(){
 const mine=self(),spectating=!mine||mine.quit||mine.outAt!=null||mine.finish!=null
 const choices=state.players.filter(p=>spectating||p.id!==you)
 if(!choices.length)return
 const i=choices.findIndex(p=>p.id===viewId)
 const compact=matchMedia('(max-aspect-ratio: 6/5)').matches
 if(!spectating&&(compact||state.options.mode==='shared')){
  overview=!overview;viewId=null
 }else if(overview){
  overview=false;viewId=null
 }else{
  overview=i===choices.length-1
  viewId=choices[i+1]?.id
 }
 render()
}
function react(pose,msg,chain,count,ms){
 text($('feedback'),msg)
 screen.react(pose,msg,chain,count,ms)
}
let warning=0,danger=false,safe=0
function tracks(before,msg){
 const {options,players,progress,time,end}=msg,mode=options.mode
 if(!before||before.round!==msg.round||before.phase!=='running')return
 if(mode==='swap'){
  const secs=Math.ceil((progress.next-time)/1000)
  if(secs>0&&secs<=3&&secs!==warning&&progress.next<end)fx('warn',secs)
  warning=secs
 }
 if(progress.tier>before.progress.tier){
  const cue=mode==='boss'?'mutation':'royale'
  screen.cue(cue,progress.tier);fx(cue,progress.tier)
 }
 if(!coop(mode))return
 for(const q of players){
  const old=before.players.find(o=>o.field===q.field)
  if(!old)continue
  for(const [id,kind,n,data] of q.events){
   if(id<=(old.events.at(-1)?.[0]||0))continue
   if(kind==='clear'){
    contribute(q.id)
    if(data?.team)for(const slot of data.team)contribute(players.find(r=>r.field===slot)?.id)
   }
   if(q.id===focus)continue
   if(mode==='shared'&&['clear','land','drop','reset'].includes(kind)){
    screen.cue(kind,n,data)
    fx(kind,n,{...data,remote:true})
   }else if(mode==='boss'&&kind==='block'&&data?.full){
    fx(kind,n,{...data,remote:true});react('blocked',t('TEAMABWEHR','TEAM BLOCK'))
   }
  }
 }
}
function render(previous){
 const {players,time,end,options,phase}=state,mine=self(),get=id=>players.find(p=>p.id===id)
 if(options.hold)prefs.holdKey=party.keys[prefs.pad?'padLabel':'label']('bugbusters','hold').split(' / ')[0]
 const spectating=!mine||mine.quit||mine.outAt!=null||mine.finish!=null
 const active=players.find(q=>!q.quit&&q.outAt==null&&q.finish==null)
 const follow=mine?.outAt!=null&&time-mine.outAt>=850||mine?.finish!=null&&(options.mode==='swap'||options.mode==='short'&&time-mine.finish>=850)
 const outro=phase==='finished'||!!state.series?.pause
 const p=outro?(mine||players.find(q=>q.rank===1)||players[0]):(spectating&&get(viewId))||(!follow&&mine)||active||players[0]
 if(!p)return
 const rival=!spectating&&get(viewId)
 if(focus!==p.id||previous&&previous.field!==p.field){
  safe=0;danger=false
  screen.reset();focus=p.id;lastEvent=p.events.at(-1)?.[0]||0
  text($('feedback'),'')
 }else if(previous&&!outro){
  if(p.fuse&&previous.fuse&&Math.ceil(previous.fuse/1000)>Math.ceil(p.fuse/1000))fx('tick',Math.ceil(p.fuse/1000))
  if(!newModes[options.mode]){
   for(let i=0;i<3;i++){
    const repaired=q=>q.targets?!(q.grid[q.targets[i]]&BUG):q.left<=(2-i)*goal(options)/3
    if(repaired(p)&&!repaired(previous)){screen.cue('repair',i);fx('repair',i)}
   }
  }
 }
 for(const [id,kind,n,data] of p.events)if(!outro&&id>lastEvent){
  lastEvent=id
  screen.cue(kind,n,data)
  if(kind==='hold'){fx('cw');react('idle',n?t('GETAUSCHT','SWAPPED'):t('GEHALTEN','HELD'))}
  if(kind!=='finish'&&!(kind==='out'&&p.events.some(e=>e[0]===id-1&&e[1]==='fuse')))fx(kind,n,data)
  if(kind==='drop'){
   const high=p.grid.subarray(stride(p.grid)*(H-3)).some(Boolean)
   if(high){danger=true;safe=0}
   else if(++safe>=2)danger=false
  }
  if(kind==='sent')react('rage',t('GESENDET','SENT')+' ×'+n)
  if(kind==='block')react(data?.full?'blocked':'hit',data?.full?t('KONTER','COUNTER')+' ×'+n:t('ABGEWEHRT','BLOCKED')+' ×'+n)
  if(kind==='clear'){
   const chain=n>1
   const msg=chain?n+'× '+t('KETTE','CHAIN'):p.cleared?'−'+p.cleared+' '+(p.cleared===1?'VIRUS':t('VIREN','VIRUSES')):''
   react(chain?'rage':'hit',msg,chain,p.cleared,chain?800:430)
  }
  if(kind==='attack')react('spit',t('IM ANFLUG','INCOMING')+' ×'+n)
  if(kind==='last')react('panic',p.targets?t('LETZTER HERD!','LAST HOTSPOT!'):t('NUR NOCH 1 VIRUS!','LAST VIRUS!'))
  if(kind==='fuse'||kind==='out')react('panic','')
  if(kind==='fuse'&&p.fuse)text($('feedback'),t('Sicherung. Die oberen vier Reihen werden in drei Sekunden geleert.','Fuse tripped. The top four rows will clear in three seconds.'))
  if(kind==='reset')text($('feedback'),t('Sicherung zurückgesetzt.','Fuse reset.'))
 }
 if(!$('table').hidden){
  const order=ordered(players,options.mode)
  if(state.series)order.sort((a,b)=>Number(!!a.quit)-Number(!!b.quit)||b.wins-a.wins)
  $('table').replaceChildren(...order.map(v=>{
   const line=node('div',''),label=node('span','');name(label,v)
   if(state.series)line.append(v.wins+'/'+options.wins)
   line.append(label,v.quit?'DNF':v.outAt!=null?t('Ausgeschieden','Eliminated'):newModes[options.mode]?options.mode==='boss'?v.damage+' HP':v.kills+t(' entfernt',' cleared'):v.finish!=null?(v.finish/1000).toFixed(2)+' s':remaining(v)+' '+(v.targets?t('Herde','targets'):v.left===1?'Virus':t('Viren','viruses')));return line
  }))
 }
 const finale=outro?ending(state,p,!mine,t):null
 if(finale)text($('feedback'),finale.title+' · '+finale.detail)
 screen.update({p,rival,round:state.round,series:state.series,ownWins:mine?.wins,ownField:mine?.field,progress:state.progress,players,time,end,options,overview,prefs,outro,finale,following:follow&&!overview,spectating:spectating&&(!mine||!!viewId||overview||mine.quit)})
 const ratio=state.progress.total?1-state.progress.left/state.progress.total:Math.max(0,1-remaining(p)/goal(options))
 showSpeed()
 music(!outro&&time>=0,{last:end-time<=15000,ratio,danger,boss:options.mode==='boss'?state.progress.tier:0})
 return finale
}
function receive(msg){
 if(msg.you){lesson.close();inputs.reset();you=msg.you;state=null;return}
 const before=state
 const previous=state?.players.find(p=>p.id===focus)
 const swap=msg.options.mode==='swap'&&state?.phase==='running'&&state.round===msg.round&&msg.progress?.turn!==state.progress.turn
 const outro=msg.phase==='finished'&&msg.report.elapsed<0
 const changed=msg.phase!==state?.phase||msg.round!==state?.round
 state=msg
 clearTimeout(closing)
 if(changed){
  lesson.close()
  release();inputs.reset();viewId=null;overview=false
  if(!outro||before?.phase!=='running'){focus=null;screen.reset()}
  warning=0;podium.stop();music(false)
  $('setup').hidden=msg.phase!=='waiting'
  $('play').hidden=msg.phase!=='running'&&!outro
 }
 if(msg.phase==='waiting')return lobby()
 msg.end??=Infinity
 for(const p of msg.players){
  p.grid=p.grid?Uint8Array.from(atob(p.grid),c=>c.charCodeAt(0)):msg.players[0].grid
  p.tint=party.playerColor(p.id)
 }
 if(swap){
  release();inputs.reset();viewId=null;overview=false
 }
 if(msg.series?.pause){
  release();inputs.reset();$('table').hidden=true
  msg.closingStart=performance.now()-(closingMs-msg.series.pause)
  const finale=render(previous)
  if(finale&&!before?.series?.pause)fx(finale.won?'victory':'defeat')
  return
 }
 if(msg.phase==='finished'&&!outro){$('play').hidden=true;return result()}
 if(outro){
  const start=performance.now()
  msg.closingStart=start-(closingMs+msg.report.elapsed)
  $('table').hidden=true
  const finale=render(previous)
  if(finale&&before?.phase==='running'&&msg.report.elapsed<-closingMs+500)fx(finale.won?'victory':'defeat')
  closing=setTimeout(()=>{
   state.report.elapsed=Math.max(0,state.report.elapsed+performance.now()-start)
   $('play').hidden=true;screen.reset();result()
  },-msg.report.elapsed)
  return
 }
 const p=self()
 if(p)seq=Math.max(seq,p.ack)
 inputs.update(p,msg)
 tracks(before,msg)
 render(previous)
 if(p?.finish!=null&&before?.players.find(q=>q.id===you)?.finish==null&&!coop(msg.options.mode))fx('finish')
 if(swap&&p){fx('swap');screen.cue('swap')}
 if(swap&&p)react('idle',t('WECHSEL · FELD ','SWAP · BOARD ')+p.field)
}
function connect(){
 ws=party.gameSocket(window)
 ws.onmessage=e=>{$('error').hidden=true;receive(JSON.parse(e.data))}
 ws.onclose=e=>{
  lesson.close()
  inputs.reset()
  if(self()?.intent){self().intent=null;screen.draw()}
  clearTimeout(closing);release();music(false);podium.stop()
  if([4001,4004].includes(e.code))return
  $('error').hidden=false
  if(e.code!==4002)setTimeout(connect,900)
  else text($('error'),t('Dieses Spiel läuft in einem anderen Tab.','This game is running in another tab.'))
 }
}
function action(a,pad=false,repeat=false){
 if(lesson.open)return lesson.act(a,pad)
 if(state?.phase!=='running'||state.series?.pause)return
 if(a==='watch')return switchView()
 if(a==='ranks'){$('table').hidden=false;render();return}
 if(a==='drop'&&state.canSpeed)return toggleSpeed()
 const p=self()
 if(!p?.active||p.quit||state.time<0||state.time>=state.end||ws?.readyState!==1||p.intent?.status==='landing')return
 if(a==='hold'){
  if(!state.options.hold)return
  if(!p.canHold){react('idle',t('RESERVE GESPERRT','HOLD LOCKED'));return}
 }
 const m={type:'input',seq:++seq,pair:p.pair,round:state.round,action:a}
 send(m)
 if(a!=='hold')inputs.request(p,m,state.options.mode==='shared',repeat)
 screen.draw()
}
function release(code){
 for(const [key,item] of held)if(code==null||key===code){
  clearTimeout(item.timer);held.delete(key)
  if(item.a==='ranks')$('table').hidden=true
 }
}
function press(a,code){
 if(!a||held.has(code)||!lesson.open&&state?.phase!=='running')return
 const pad=code.startsWith('pad')
 prefs.pad=pad
 const item={a};held.set(code,item);action(a,pad)
 if(!['left','right','down'].includes(a))return
 const repeat=()=>{
  if(a==='down'||[...held.values()].filter(v=>v.a==='left'||v.a==='right').at(-1)===item)action(a,pad,true)
  item.timer=setTimeout(repeat,50)
 }
 item.timer=setTimeout(repeat,a==='down'?50:150)
}
window.addEventListener('keydown',e=>{
 unlock()
 if(!lesson.open&&state?.phase!=='running'||e.metaKey||e.altKey||e.ctrlKey)return
 if(lesson.open&&(e.code==='Tab'||e.code==='Escape'||e.target.tagName==='BUTTON'&&['Enter','Space'].includes(e.code)))return
 const a=party.keys.action('bugbusters',e.code)
 if(a){e.preventDefault();if(!e.repeat)press(a,e.code)}
})
window.addEventListener('keyup',e=>release(e.code))
window.addEventListener('blur',()=>release())
window.addEventListener('lancade-keys',()=>{
 release()
 if(lesson.open)lesson.labels()
 if(state?.phase==='waiting')lobby()
 if(state?.phase==='running')render()
})
window.addEventListener('pointerdown',unlock)
window.addEventListener('partyreadychange',()=>{
 if(state?.phase==='waiting')lobby()
 if(state?.phase==='finished'&&!$('results').hidden&&party.host!==reportHost)result()
})
let padHeld=new Set(),padBlocked=true
function poll(now){
 requestAnimationFrame(poll)
 if(!$('play').hidden)screen.tick(now)
 if(!lesson.open&&state?.phase!=='running'||document.hidden||!document.hasFocus()){
  padBlocked=true
  return
 }
 const pad=[...(navigator.getGamepads?.()||[])].find(Boolean),next=new Set()
 if(pad)for(const [a,keys] of Object.entries(party.keys.padLayout('bugbusters'))){
  if(keys.some(k=>k<32?pad.buttons[k]?.pressed:(pad.axes[(k-32)>>1]||0)*(k%2?1:-1)>.55)){
   next.add(a)
   if(!padBlocked&&!padHeld.has(a)){unlock();press(a,'pad'+a)}
  }
 }
 for(const a of padHeld)if(!next.has(a))release('pad'+a)
 padHeld=next;padBlocked=false
}
if(party){connect();poll()}
