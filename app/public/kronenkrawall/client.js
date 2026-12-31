import {botSeat,rosterBots} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
import {workshop} from './workshop.js'
import {fieldControls} from './field-controls.js'
import {scene} from './scene.js'
import {gameAudio} from './audio.js'
import {icon,levelArt,ready,siteArt,prepareCouncil} from './art.js'
import * as art from './catalog.js'
import {foundation,plots,firstSquad,established,council,buildCost,buildSeconds,production,baseYield,housing,siegeAttackers,siegeFinale,siegeArmor,garrisonReadyAt,duelPauseLimit,milestones,unlocked,canAdvance,choices} from './rules.js'
import {tips,objectives,entries,newTip} from './coach.js'
import {benefits,mission,occupied,portion,recommend,sum as total,transit} from './expedition.js'
import {opening,discoveries,practicePlan,breachLesson} from './tutorial.js'
import {deployments,pin,sideOf,perimeter,formation,preview as raidPreview,targets,mapChoices,nextTarget,rival,available,guns} from './raids.js'
import {profile as heroProfile} from './champions.js'
import {councilView} from './council.js'
import {viable,spellStats,canEquip} from './magic.js'
import {raidUI} from './raid-ui.js'
import {width,footprint,movable,planMove,refund,wallOffer,at,approach,busySlots,directions,flank,isFortification,placement,reach,weaponInfo,strip,threats,vacant} from './defense.js'
import {heroLevel,MAX,C,SIZE,defaults,side,heroes,ages,buildings,units,modes,tech,spells,sites,orders,events,limits,cost,health,power,towers} from './rules.js'

const party=parent.PARTY
if(!party)location.replace('/')
const $=id=>document.getElementById(id)
const tr=s=>s.split('|')[+(document.documentElement.lang==='en')]??s.split('|')[0]
const el=(tag,val='',cls='')=>{const a=document.createElement(tag);a.textContent=val;a.className=cls;return a}
const button=(text,action,cls='')=>{const b=el('button',text,cls);b.onclick=action;return b}
const raidView=raidUI({el,button,tr})
let takeHero=false,breach=false,pointId=pin(0),overrides=[],selectedKind=-1,filter=0
const entryArt=(kind,k)=>kind==='build'?levelArt(k):({unit:art.units,hero:art.heroes,research:art.research,spell:art.spells})[kind][k]
const clock=t=>Math.floor(Math.ceil(t)/60)+':'+String(Math.ceil(t)%60).padStart(2,'0')
const podium=gameReport('Clan Wars'),view=scene($('realm'),tr)
const audio=gameAudio()
let s,id,watch=false,ws,stopped=false,seq=0,retry,toast,preview,mute=false,music=true
let opt={},page='',picked,spell,chosen=[],edge=0,order=0,delay=0,prevKey='',press,tabButtons=[]
let journalStage=0,fromHome=false,tipTimer
let reinforcing=false,confirmJob
const orderMenu=[4,0,1,2,3]
const reports=new Map()
const learned=new Set()
let practice={},highlight
const me=()=>s?.players.find(p=>p.id===id&&!watch)
const host=()=>!watch&&s?.hostId===id
const send=m=>{if(ws?.readyState===1)ws.send(JSON.stringify({round:s.round,...m}))}
const act=(cmd,args={})=>send({type:'action',cmd,seq:++seq,...args})
function note(v,duration=2600){
 clearTimeout(toast);$('notice').hidden=!v;$('notice').textContent=v
 toast=setTimeout(()=>$('notice').hidden=true,duration)
}
function invalid(message){
 audio.play('invalid')
 note(message)
}
addEventListener('pointerdown',audio.unlock,true)
addEventListener('keydown',audio.unlock,true)
document.addEventListener('visibilitychange',audio.refresh)
addEventListener('click',e=>{
 if(e.target.closest('button:enabled:not(#mute,#audio,#music)'))audio.play('click',{level:.65})
},true)
function audioControls(){
 const enabled=!mute&&(window.LANcadeAudio?.effects!==false||window.LANcadeAudio?.music!==false)
 $('mute').textContent=enabled?'🔊':'🔇'
 $('mute').title=$('mute').ariaLabel=tr('Spielton|Game audio')
 $('audio').ariaPressed=$('mute').ariaPressed=String(enabled)
 $('music').disabled=window.LANcadeAudio?.music===false
 $('music').ariaPressed=String(music&&!$('music').disabled)
 $('music').title=$('music').ariaLabel=tr('Hintergrundmusik|Background music')
}
$('mute').onclick=$('audio').onclick=()=>{
 mute=!mute;audio.mute(mute);audio.unlock();audioControls();audio.play('click')
}
$('music').onclick=()=>{
 music=!music;audio.music(music);audio.unlock();audioControls();audio.play('click')
}
audioControls()
const start=()=>send({type:'start'})
$('start').onclick=start
const bot=(action,id,level)=>send({type:'bot',action,id,level})
for(const action of ['add','fill','clear'])$(action).onclick=()=>bot(action)
for(const field of Object.keys(defaults))$(field).onchange=()=>{
 const a=$(field)
 send({type:'settings',[field]:a.type==='checkbox'?a.checked:field==='mode'?a.value:Number(a.value)})
}
heroes.forEach((v,i)=>$('hero').add(new Option(tr(v),i)))
$('hero').onchange=()=>send({type:'hero',hero:+$('hero').value})
function showcase(){
 if(!preview||s?.phase!=='lobby')return
 const p={i:0,color:'#4ccaff',base:[{k:0,x:C,y:C,hp:health(0,1),l:1}],reserve:[]}
 preview.render({players:[p],sites:[],groups:[],settings:s.settings},{focus:0,dx:0,dy:0,zoom:1.55},0)
}
addEventListener('crownpreview',e=>{preview=scene(e.detail,tr);requestAnimationFrame(showcase)})
addEventListener('lancadepersonalchange',showcase)
ready.then(showcase)
function menu(){
 const boss=host(),all=s.players,r=s.settings
 for(const field of Object.keys(defaults)){
  const a=$(field)
  if(a.type==='checkbox')a.checked=r[field]
  else a.value=r[field]
  a.disabled=!boss||field==='assist'&&['last','horde'].includes(r.mode)
 }
 $('heroRow').hidden=!r.heroes||watch
 $('hero').value=me()?.hero??0
 $('objective').textContent=$('mode').selectedOptions[0]?.dataset.tip||tr(modes[r.mode])
 $('count').textContent=all.length+' / '+MAX
 $('bots').hidden=$('start').hidden=!boss
 rosterBots($('add'),{host:boss,players:all,capacity:MAX,isBot:p=>p.bot!=null,
  remove:id=>bot('remove',id),fill:$('fill'),clearButton:$('clear')})
 const missing=all.filter(p=>p.online).length<2
 $('start').disabled=!boss||missing
 $('waiting').textContent=missing?tr('Lade jemanden ein oder füge einen Bot hinzu.|Invite a player or add a bot.'):''
 $('roster').replaceChildren(...all.map((p,i)=>{
  const prefix=['team','siege'].includes(r.mode)?(side(r.mode,i)?'② ':'① '):''
  const row=el('div','','seat'),name=el('span',prefix+p.name+(p.online?'':' · offline'))
  row.dataset.roomPlayer=p.id;row.append(name)
  party.portrait(name,p.id);party.tintName(name,p.id)
  if(p.bot!=null){
   name.classList.add('room-bot-name')
   botSeat(row,{host:boss,name:p.name,level:p.bot,
    change:value=>bot('level',p.id,value),remove:()=>bot('remove',p.id)})
  }
  return row
 }))
 requestAnimationFrame(showcase)
}
function replay(box){
 const state=s,history=state.history
 if(!history?.length)return
 const holder=el('div','','crown-replay'),map=el('canvas'),stamp=el('b'),slider=el('input')
 const reduced=window.LANcadeMotion?.matches
 const toggle=button(reduced?'▶':'Ⅱ',()=>{playing=!playing;if(index>=history.length-1)index=0;toggle.textContent=playing?'Ⅱ':'▶'})
 let index=reduced?history.length-1:0,playing=!reduced,last=0
 slider.type='range';slider.min=0;slider.max=history.length-1;slider.value=index
 slider.ariaLabel=tr('Zeit im Spiel|Match time')
 slider.oninput=()=>{index=+slider.value;playing=false;toggle.textContent='▶'}
 holder.append(map,toggle,slider,stamp);box.prepend(holder)
 const render=scene(map,tr)
 const dialog=holder.closest('dialog')
 let raf
 const frame=time=>{
  if(!holder.isConnected||!dialog.open)return
  if(playing&&last&&time-last>200){
   index=Math.min(history.length-1,index+1)
   if(index===history.length-1){playing=false;toggle.textContent='▶'}
   last=time
  }
  if(!last)last=time
  const h=history[index]
  slider.value=index
  stamp.textContent=clock(h.t)
  render.render({players:state.players.map((p,j)=>({...p,age:h.ages?.[j]??1,name:p.name+' · '+h.scores[j],out:h.out[j],dnf:false})),
   sites:h.owners.map(owner=>({owner})),groups:[],settings:state.settings},{world:true},time)
  raf=requestAnimationFrame(frame)
 }
 dialog.ontoggle=()=>{cancelAnimationFrame(raf);if(dialog.open)raf=requestAnimationFrame(frame)}
 if(dialog.open)raf=requestAnimationFrame(frame)
}
function report(){
 const lost=s.settings.mode==='horde'&&s.players.every(p=>p.out||p.dnf)
 const rows=s.players.slice().sort((a,b)=>a.rank-b.rank).map(p=>({...p,rank:lost||p.dnf?null:p.rank,own:p.id===id,values:[p.raids,p.kills,p.dnf?'DNF':p.score]}))
 podium.present({host:host(),session:s.session,report:s.report,rows,send,canAdvance:!watch,
  meta:tr(modes[s.settings.mode])+' · '+clock(s.t),columns:[tr('Burgen|Keeps'),tr('Besiegt|Defeated'),tr('Punkte|Points')],
  again:host()&&start,againLabel:tr('Revanche|Rematch'),back:host()?()=>send({type:'lobby'}):()=>party.back(),
  summary:leaders=>({label:lost?tr('Niederlage|Defeat'):tr('Sieg|Victory'),name:lost?tr('Die Horde|The horde'):leaders.map(p=>p.name).join(' & '),info:tr(modes[s.settings.mode])}),
  onCue:()=>audio.play('chime'),
  stats:box=>{replay(box);box.append(statistics(['#',tr('Reich|Realm'),tr('Angriffe|Attacks'),tr('Beute|Loot'),tr('Krone|Crown'),tr('Inseln|Islands'),tr('Verluste|Losses')],
   rows.map(p=>({values:[p.rank,p.name,p.attacks,p.loot,p.crown,p.conquests,p.losses]}))))}})
}
const title=i=>s.players[i]?.name??(i===-1?tr('Horde'):tr(sites[i-s.players.length]))
const ownBase=()=>me()&&me().i===opt.focus&&!opt.world
const hint=val=>el('p',val,'hint')
const cap=()=>limits(me(),s.speed).cap
const used=p=>occupied(s,p)
const count=(v,unit='')=>Math.floor(v)+unit
const perMinute=rate=>'+'+Math.round(rate*60)+'/min'
const buildLabel=(k,level=0)=>costText(cost(k,level))+(k===16&&level?'':' · '+Math.ceil(buildSeconds(s.speed,k,level))+' s')
const costText=a=>a[0]+' '+tr('Gold')+' · '+a[1]+' '+tr('Holz|Wood')
const wait=v=>Math.max(0,Math.ceil(v-s.t))
const has=k=>me().base.some(b=>b.k===k&&power(b))
const canPlay=()=>me()&&!me().out&&!me().dnf
function navigate(next,selector){
 highlight=selector
 confirmJob=undefined
 page=next;picked=spell=undefined;opt.placing=opt.cursor=false;opt.k=undefined;prevKey=''
 opt.length=1;opt.axis=0;opt.move=null;opt.confirm=false
 if(page!=='building')opt.selected=null
 $('panel').scrollTop=0
 const details=$('panel').querySelector('.strategy')
 if(details)details.scrollTop=0
 update()
}
function focus(i,next){
 opt.focus=i;opt.world=false;opt.zoom=1;opt.dx=opt.dy=0;opt.x=opt.y=C;opt.selected=null
 reinforcing=false
 practice={}
 takeHero=false;selectedKind=-1;overrides=[];pointId=pin(edge);opt.inspect=null;breach=false
 chosen=me()?.reserve.slice()||[]
 navigate(next||(ownBase()?'overview':'attack'))
}
function world(){
 filter=0
 const advice=recommend(s,me())
 opt.focus=advice?.to??opt.focus??s.players.length;opt.world=true
 navigate('map')
}
const home=()=>focus(me()?.i??0)
$('home').onclick=home
$('rank').onclick=()=>navigate('rank')
const guard=()=>canPlay()&&established(me())?focus(me().i,'guard'):home()
$('warning').onclick=guard
function optionRow(arr,index,change){
 const row=el('div','','choices')
 arr.forEach((v,i)=>row.append(button(v,()=>{change(i);prevKey='';update()},index===i?'on':'')))
 return row
}
function tile(frame,label,sub,action,locked=false,tip){
 const b=button('',action,'tile'),text=el('span')
 text.append(el('b',label),el('small',sub))
 if(tip)text.append(el('em',tr(tip)))
 b.append(icon(frame))
 b.append(text);b.disabled=locked;return b
}
const info=(a,b)=>{const row=el('div','','pair');row.append(el('span',a),el('b',b));return row}
const councilUI=councilView({el,tr,tile,button,info,hint,act,wait,mode:()=>s.settings.mode})
function guide(p,add){
 const step=p.progress,k=foundation[step],training=k==null
 const path=el('div','','path')
 for(const [j,key] of [...foundation,null].entries()){
  const point=el('span','',j<step?'done':j===step?'next':'')
  point.append(icon(key==null?art.units[0]:levelArt(key)))
  point.title=tr(key==null?units[0][0]:buildings[key][0])
  path.append(point)
 }
 const end=training?p.queue[0]?.end:p.base.find(b=>b.k===k)?.until
 const price=training?[firstSquad*units[0][4],0,firstSquad*units[0][3]]:buildCost(p,k)
 const costLabel=price.map((v,j)=>v&&v+' '+tr(['Gold','Holz|Timber','Brot|Bread'][j])).filter(Boolean).join(' · ')||tr('Kostenlos|Free')
 const name=training?tr('Miliz ausbilden|Train militia')+' ×'+firstSquad:tr(buildings[k][0])
 const blocked=training&&!has(4)
 const placing=picked!=null
 const sub=end?tr('Fertig in |Ready in ')+wait(end)+' s':blocked?tr('Kaserne wird repariert|Repairing barracks'):costLabel
 const action=tile(training?art.units[0]:levelArt(k),name,sub,()=>training?act('train',{k:0,n:firstSquad}):build(k),
  !!end||blocked||placing||price.some((v,j)=>v>[p.gold,p.wood,p.food][j]))
 action.classList.add('lesson')
 if(!action.disabled)action.classList.add('gold')
 const phase=end?2:placing?1:0
 const title=tr(end?(training?'Ausbildung läuft|Training':'Bau läuft|Building'):placing?'Bauplatz wählen|Choose a tile':training?'Erste Truppe|First squad':'Bauplan wählen|Choose a plan')
 add(path,brief(title,opening[step][phase],'mentor'),action)
 if(placing){
  const pos=opt.proposal
  if(pos)add(button(tr('Vorschlag übernehmen|Build here'),()=>{
   Object.assign(opt,pos);choose()
  },'gold proposal'))
  add(button(tr('Abbrechen|Cancel'),home))
 }
 if(!step&&!placing&&!end)add(hint(goal(p,s.settings)))
 if(p.shield>s.t)add(info(tr('Schutz|Shield'),wait(p.shield)+' s'))
}
const goal=(p,r)=>tr(objectives[r.mode!=='siege'?r.mode:!p.i?'defend':siegeAttackers(s)===1?'duel':'siege'])
const openJournal=i=>{journalStage=i;navigate('journal')}
const usable=(p,i)=>entries(i,p,s.settings).filter(e=>e.kind==='unit'?has(units[e.k][1]):e.kind!=='research'||has(12))
function showDiscovery(prev,p){
 const tip=newTip(prev,p,s.settings)
 if(!tip)return
 const header=prev.age<p.age?tr(ages[p.age-1]):tr('Freigeschaltet|Unlocked')
 clearTimeout(tipTimer)
 $('tip').replaceChildren(el('b',header+' · '+tr(tip[0])),el('span',tr(tip[1])))
 $('tip').hidden=false
 tipTimer=setTimeout(()=>$('tip').hidden=true,5200)
}
function introduce(p,add){
 const gear=canEquip(p)&&p.gear<0&&!learned.has('gear')
 const item=gear?{id:'gear',kind:'gear',k:0,name:'Heldenausrüstung|Hero equipment',
  tip:'Wähle im Rat die Wutphiole für einen Durchbruch oder den Folianten gegen Turmfeuer. Aktiviere den Helden erst, wenn deine Truppen am Ziel sind.|Choose the rage vial for a breakthrough or the tome against tower fire. Activate your hero once your troops arrive.'}:discoveries(p,s.settings).find(e=>!learned.has(e.id))
 if(!item)return
 const {kind,k,name,tip}=item
 const box=brief(tr('Ausprobieren · |Try it · ')+tr(name),tip,'mentor discovery')
 const controls=el('div','','choices')
 const done=()=>{learned.add(item.id);prevKey=''}
 const go=button(tr(kind==='unit'?'Zur Armee|Open army':'Zum Rat|Open council'),()=>{
  const selector='[data-'+(kind==='unit'?'kind':kind)+'="'+k+'"]'
  done();navigate(kind==='unit'?'army':'magic',selector)
  $('panel').querySelector(selector)?.scrollIntoView({block:'nearest'})
 })
 const skip=button(tr('Verstanden|Got it'),()=>{done();update()})
 controls.append(go,skip);box.append(controls);add(box)
}
function nextStep(p,add){
 const age=milestones.filter(m=>m.age===p.age),step=age.indexOf(milestones[p.stage])
 const next=milestones[p.stage+1],advance=canAdvance(p)
 const options=choices(p)
 const title=advance?tr('Ausbau bereit|Upgrade ready'):next?tr('Neue Gebäudetypen|New building types'):tr('Imperium erreicht|Empire reached')
 add(info(title,next&&!advance?step+' / '+(age.length-1):'✓'))
 const incoming=s.groups.some(u=>u.to===p.i&&!u.assist&&!u.back)
 if(next&&!advance)add(hint(tr(!p.stage?
  'Ein Wachturm sichert die Burg. Ein Heerlager schafft Platz für mehr Soldaten. Jeder neue Gebäudetyp zählt einmal.|A watchtower guards the keep. A camp adds troop housing. Each new building type counts once.':
  'Wähle einen dieser Baupläne. Jeder Typ zählt einmal.|Choose one of these plans. Each type counts once.')))
 let affordable=false,needGold=false
 for(const k of advance?[0]:options){
  const b=p.base.find(v=>v.k===k),price=cost(k,k?0:p.age)
  const busy=busySlots(p)>=limits(p,s.speed).slots
  const desc=k?tips.build[k]:tr('Nächstes Zeitalter|Next age')+' · '+tr(ages[p.age])
  const missing=[Math.max(0,price[0]-Math.floor(p.gold)),Math.max(0,price[1]-Math.floor(p.wood))]
  const short=missing.some(Boolean)
  if(!short||b?.until)affordable=true
  if(missing[0])needGold=true
  const eta=Math.max(...missing.map((v,j)=>v?Math.ceil(v/production(s,p,j+1)):0))
  const sub=b?.until?tr('Fertig in |Ready in ')+wait(b.until)+' s':busy?tr('Alle Bauplätze belegt|Builders busy'):
   short?tr('Fehlt noch · |Need ')+missing.map((v,j)=>v&&v+' '+tr(j?'Holz|Timber':'Gold')).filter(Boolean).join(' · ')+' · ~'+eta+' s':buildLabel(k,k?0:p.age)
  const choice=tile(levelArt(k,k?1:p.age+1),k?tr(buildings[k][0])+tr(' bauen| · Build'):tr('Burg ausbauen|Upgrade keep'),sub,
   ()=>k?build(k,true):act('up',{x:C,y:C}),!!b?.until||busy||short,desc)
  choice.classList.add('plan')
  add(choice)
 }
 if(!affordable&&(options.length||advance)&&!incoming){
  const j=needGold?1:2
  const source=p.base.find(b=>b.k===j&&power(b)&&b.l<Math.min(p.age,3))
  if(source)add(button(tr(buildings[j][0])+tr(' ausbauen| · Upgrade')+' · '+perMinute(baseYield(s.speed,j,source.l))+' → '+perMinute(baseYield(s.speed,j,source.l+1)),()=>select(source)))
  else if(p.base.filter(b=>b.k===j).length<buildings[j][5])add(hint(tr(needGold?'Eine weitere Goldmine steigert die Produktion.|A second mine increases gold production.':
   'Ein weiteres Sägewerk bringt laufend mehr Holz.|Another sawmill increases timber production.')))
  if(s.settings.mode!=='horde'&&!(s.settings.mode==='siege'&&!p.i)&&s.players[s.sites[j].owner]?.team!==p.team)add(button(tr(sites[j])+tr(' für mehr Ertrag| for more income')+'  ›',()=>focus(s.players.length+j)))
 }
 if(next){
  const names=usable(p,p.stage+1).map(e=>tr(e.name))
  if(milestones[p.stage+2]?.age===p.age+1)names.push(tr('Burg ausbauen|Upgrade keep'))
  add(hint(tr('Danach · |Next · ')+names.join(' · ')))
 }
 const journal=button(tr('Freischaltungen|Unlocks')+' · '+(p.stage+1)+'/'+milestones.length+'  ›',()=>openJournal(p.stage),'journal')
 add(journal)
 const recent=usable(p,p.stage).filter(e=>e.kind!=='build')
 if(recent.length)add(hint(tr('Jetzt verfügbar · |Now available · ')+recent.map(e=>tr(e.name)).join(' · ')))
}
function journal(p,add){
 const i=journalStage,row=milestones[i]
 const nav=el('div','','choices')
 const back=button('‹',()=>openJournal(i-1)),ahead=button('›',()=>openJournal(i+1))
 back.disabled=!i;ahead.disabled=i>=p.stage
 nav.append(back,el('b',tr(ages[row.age])+' · '+(i+1)+'/'+milestones.length),ahead)
 add(nav,button(tr('Zum nächsten Schritt|Back to next step'),home))
 for(const {kind,k,name,tip} of entries(i,p,s.settings)){
  const req=kind==='unit'?units[k][1]:kind==='research'?12:null
  const section=kind==='build'?'Bauen|Build':kind==='unit'?'Armee|Army':'Rat|Council'
  const sub=tr(section)+(req?' · '+tr(buildings[req][0]):'')
  const go=()=>{
   if(kind==='build')return build(k)
   if(req&&!p.base.some(b=>b.k===req))return build(req)
   navigate(kind==='unit'?'army':'magic')
  }
  const full=kind==='build'&&p.base.filter(b=>b.k===k).length>=buildings[k][5]
  add(tile(entryArt(kind,k),tr(name),sub,go,full,tip))
 }
}
const adviceText={
 opening:'Sieh dich um. Bilde daheim zuerst die Miliz aus.|Explore the map. Train militia at home first.',
 island:'Wähle die markierte Insel. Dort ist noch kein Heer unterwegs. Deine Truppen kämpfen nach der Ankunft selbst.|Select the marked island. No army is heading there yet. Troops fight automatically on arrival.',
 contested:'Hier gibt es Nachschub, aber auch Konkurrenz. Prüfe die Verteidigung vor dem Abmarsch.|This island offers supplies but faces competition. Check its defences first.',
 crown:'Erobere die Mitte mit einer großen Truppe. Lass eine Wache dort, um die Krone zu halten.|Take the centre with a large force. Leave a guard there to hold the crown.',
 raid:'Der Schutz dieser Burg ist abgelaufen. Prüfe die Türme und wähle eine schwach verteidigte Seite.|This keep is open to attack. Check its towers and choose a lightly guarded side.',
 loot:'Greife von der Seite der Goldmine an und wähle Plündern, um Gold zu erbeuten.|Approach from the mine and select Raid to steal gold.',
 train:'Bilde Soldaten aus. Eine Reserve schützt die Burg, während dein Heer unterwegs ist.|Train soldiers. A reserve guards the keep while your army is away.',
 prepare:'Bilde weitere Soldaten aus. Plane für den ersten Burgangriff mindestens zehn Truppenplätze ein.|Train more soldiers. Aim for at least ten housing slots for your first keep raid.',
 training:'Deine Rekruten sind bald bereit. Prüfe die Ausbildungszeit oder baue in der Zwischenzeit weiter.|Your recruits will soon be ready. Check training times or keep building while you wait.',
 recall:'Du brauchst Soldaten daheim. Öffne das Ziel und rufe deine Truppen zurück.|You need soldiers at home. Open the destination and recall your troops.',
 defend:'Halte Soldaten daheim. Wachtürme treffen Boden- und Lufttruppen.|Keep troops at home. Watchtowers target ground and air troops.',
 wonder:'Baue deine Burg bis zum Imperium aus. Dann kannst du das Wunder errichten.|Upgrade to Empire so you can build the wonder.',
 grow:'Verstärke deine Wirtschaft und baue die Burg aus, bis ein passendes Ziel frei wird.|Expand production and upgrade the keep while waiting for an opening.',
 marching:'Folge deinem Heer zum Ziel. Nach der Ankunft kämpft es automatisch.|Follow your army to its destination. Combat starts automatically on arrival.',
 waiting:'Dein Heer wartet auf den Abmarsch. Am Ziel kannst du den Auftrag zurückrufen.|Your army is waiting to leave. Open the target to recall it.',
 returning:'Deine Soldaten kehren zurück. Bei der Ankunft verstärken sie die Burg.|Your troops are returning. They will guard the keep on arrival.',
 fighting:'Dein Heer kämpft. Beobachte die Verluste und entscheide über Verstärkung oder Rückzug.|Your army is fighting. Watch its losses and decide whether to reinforce or recall it.',
 reinforce:'Die Krone gehört dir. Entsende eine Wache, um sie gegen den nächsten Angriff zu halten.|You own the crown. Send a guard to hold it against the next assault.',
 holding:'Deine Truppen bewachen das Ziel. Du kannst sie dort lassen oder zurückrufen.|Your troops guard the objective. Leave them there or recall them.'
}
function suggest(p,add){
 const {action,to,reason}=recommend(s,p)
 const map=page==='map',first=page==='overview'&&['island','contested','raid','loot','crown'].includes(reason)
 if(map)opt.suggest=to
 if(page==='overview'&&reason==='defend')return
 if(page==='overview'&&action==='home'){
  if(['train','prepare'].includes(reason)&&!p.base.some(b=>b.k===4))add(button(tr('Kaserne wieder aufbauen|Rebuild barracks'),()=>build(4)))
  else add(hint(tr(adviceText[reason])))
  return
 }
 const label=first?tr('Weltkarte öffnen|Open world map'):action==='army'?tr('Armee ausbilden|Train troops'):
  action==='home'?tr('Zur Heimat|Go home'):title(to)
 const body=first?tr(reason==='raid'||reason==='loot'?
  'Die Schutzzeit ist vorbei. Prüfe an der markierten Burg zuerst die Türme.|Protection has ended. Inspect the towers at the marked keep.':
  reason==='crown'?adviceText.crown:p.conquests?adviceText[reason]:
  'Erste Expedition · Folge dem Stern zu einer Insel. Du kannst sie auch während der Schutzzeit erobern.|First expedition · Follow the star to an island. You can capture it even during the peace period.'):tr(adviceText[reason])
 const go=first?world:action==='army'?()=>navigate('army'):action==='home'?home:()=>focus(to)
 const b=button('',go,'advice')
 b.append(el('b','★ '+label+'  ›'),el('span',body))
 add(b)
}
function brief(heading,body,style=''){
 const box=el('div','','brief '+style)
 box.append(el('b',heading),el('span',tr(body)))
 return box
}
function siegeInfo(p,add){
 if(p.i!==0)return
 const attackers=siegeAttackers(s)
 if(!attackers)return
 const armor=siegeArmor(s)
 const reduction=factor=>(100*(1-1/factor)).toFixed(2).replace('.',tr(',|.'))+' %'
 add(info(tr('Schutz gegen Truppen|Troop resistance'),reduction(armor)))
 add(info(tr('Burgschutz|Keep resistance'),reduction(siegeArmor(s,0))))
 if(attackers===1){
  const keep=p.base[0]
  if(keep.job&&!keep.repair){
   const paused=wait(garrisonReadyAt(s,keep))
   add(info(tr('Garnison|Garrison'),paused?tr('Pause · |Paused · ')+clock(paused):tr('Bereit|Ready')))
  }
 }
 const left=wait(siegeFinale(s))
 add(info(tr('Schlussangriff|Final assault'),left?tr('in |in ')+clock(left):tr('Jetzt|Now')))
 add(hint(tr(me()?.i===0?
  'Im letzten Viertel sinkt dein Gebäudeschutz schneller. Halte Reserven für den Schlussangriff bereit.|Your buildings lose resistance faster in the last quarter. Keep reserves for the final assault.':
  attackers===1?'Im letzten Viertel sinkt der Gebäudeschutz schneller. Schicke deine stärkste Welle mit dem Befehl Sturm zur Burg.|Building resistance drops faster in the last quarter. Send your strongest wave with the Assault order.':
  'Im letzten Viertel sinkt der Gebäudeschutz schneller. Stimmt eure Ankunft aufeinander ab.|Building resistance drops faster in the last quarter. Coordinate your arrivals.')))
}
function guardPanel(p,add){
 siegeInfo(p,add)
 const incoming=threats(s,p),first=incoming[0],lane=flank(p,first),air=first?.k>=9
 const reserve=total(p.reserve)
 add(info(tr('Burgwache|Garrison'),reserve+' ⚔'))
 if(first){
  for(const u of incoming.slice(0,4))add(info(directions[u.edge]+' '+title(u.i)+' · '+u.n+' '+tr(units[u.k][0]),wait(u.eta)?wait(u.eta)+' s':tr('Angriff!|Attack!')))
  add(brief(tr(air?'Luftangriff|Air attack':'Bodenangriff|Ground attack')+' '+directions[first.edge],
   air?'Flieger überqueren Mauern. Wachtürme, Runentürme und Flak treffen sie. Lass Reserven bei der Burg.|Fliers cross walls. Watchtowers, rune towers and flak hit them. Keep reserves at home.':
   'Lass Soldaten in der Burg. Sie feuern automatisch. Verschiebe den Ausbau, denn die Garnison pausiert zu Beginn.|Keep soldiers at home. They fire automatically. Delay upgrades because the garrison pauses when work starts.','danger'))
  const abroad=s.groups.filter(u=>u.i===p.i&&!u.summon&&!u.back)
  for(const to of new Set(abroad.map(u=>u.to))){
   const n=sumGroups(abroad.filter(u=>u.to===to))
   add(button('← '+n+' ⚔ · '+title(to)+tr(' zurückrufen| · Recall')+' · '+s.speed.travel+' s',()=>act('return',{to})))
  }
  if(abroad.length&&first.eta<s.t+s.speed.travel)add(hint(tr('Die Rückkehrer kommen erst nach dem ersten Feind an. Halte die übrigen Wachen daheim.|Recalled troops will arrive after the first enemy. Keep your remaining guards at home.')))
  const returning=s.groups.filter(u=>u.i===p.i&&u.back)
  if(returning.length)add(info(tr('Rückmarsch|Returning')+' · '+sumGroups(returning),wait(Math.max(...returning.map(u=>u.eta)))+' s'))
  if(council(p)&&(s.settings.magic||p.hero>=0)){
   councilUI.heroCard(p,s.t,add,true)
   add(button(tr('Hilfe im Rat|Council support'),()=>navigate('magic')))
   if(s.settings.magic)add(hint(tr('Setze Frost auf die Angreifer oder heile verwundete Wachen im Kampf.|Freeze the attackers or heal wounded guards in combat.')))
  }
 }else{
  add(brief(directions[lane.edge]+' '+tr(lane.guns.length?'Deckung verstärken|Strengthen coverage':'Zugang sichern|Cover this approach'),
   'Die Zahl am Rand zeigt, wie viele Türme den direkten Weg nahe der Burg decken. Gegner können ausweichen.|Edge numbers show how many towers cover the direct route near the keep. Attackers can take detours.'))
 }
 if(reserve<5)add(button(tr('Burgwache ausbilden|Train a garrison'),()=>navigate('army'),'gold'))
 const tower=air&&unlocked(p,'build',21)?21:8
 add(info(tr('Feuerschutz|Cover')+' '+directions[lane.edge],lane.guns.length+' '+tr(lane.guns.length===1?'Turm|Tower':'Türme|Towers')))
 add(hint(tr(lane.guns.length?'Staffle Türme auf beiden Seiten des Zugangs. Überlappende Reichweiten bündeln das Feuer.|Stagger towers on both sides. Overlapping ranges concentrate fire.':
  'Setze einen Turm leicht seitlich zwischen Burg und Mauer. Der helle Kreis sollte den Weg zur Burg abdecken.|Place a tower a little off centre between wall and keep. Cover the approach with its light circle.')))
 const plan=k=>{
  if(!unlocked(p,'build',k)||p.base.filter(b=>b.k===k).length>=buildings[k][5])return
  const late=first&&first.eta-s.t<buildSeconds(s.speed,k)
  add(tile(levelArt(k),tr(buildings[k][0])+tr(' platzieren| · Place'),buildLabel(k),()=>build(k,true),false,
   late?'Erst nach der Ankunft aktiv. Nutze jetzt deine Reserve.|Too late for first contact. Use reserves now.':tips.build[k]))
 }
 plan(tower)
 if(!air){
  add(hint(tr(!unlocked(p,'build',16)?'Baue einen Wachturm oder ein Heerlager, um Mauern freizuschalten.|Build a watchtower or camp to unlock walls.':
   lane.wall?'Verlängere deine Mauer an den Enden. Eine Falle schützt die Lücke, durch die Gegner ausweichen.|Extend the ends of the wall. Place a trap in the gap where enemies detour.':
   'Baue quer zum Anmarsch, etwa drei Felder vor der Burg. Halte die Enden im Feuerbereich deiner Türme.|Build across the approach about three tiles from the keep. Cover the ends with tower fire.')))
  plan(16)
  if(lane.wall)plan(18)
 }
 if(reserve>=5)add(button(tr('Weitere Wachen ausbilden|Train more defenders'),()=>navigate('army')))
 add(button(tr('Zur Heimat|Go home'),home))
}
function trackMissions(old,p){
 const own=g=>g.groups.filter(u=>u.i===p.i)
 const before=own(old),now=own(s)
 for(const to of new Set([...before,...now].map(u=>u.to))){
  const prev=before.filter(u=>u.to===to),next=now.filter(u=>u.to===to)
  let report
  if(next.some(u=>!u.back)&&!prev.some(u=>!u.back))reports.delete(to)
  const sacked=s.news.some(n=>n.t>old.t&&n.type==='sack'&&n.i===p.i&&n.to===to)
  if(sacked)report={title:'Burg geplündert|Keep sacked',body:'Die Überlebenden kehren automatisch zurück. Sichere jetzt deine Heimat.|Survivors return automatically. Secure your own keep now.',style:'safe'}
  else if(!next.length&&prev.length){
   if(prev.some(u=>!u.back))report={title:'Trupp verloren|Squad lost',body:'Dein Heer wurde hier besiegt. Bilde Verstärkung aus oder wähle ein schwächeres Ziel.|Your troops fell here. Train reinforcements or pick a weaker target.',style:'danger'}
   else report={title:'Wieder daheim|Back home',body:'Die Rückkehrer verteidigen deine Burg und sind bereit für neue Befehle.|Your returning troops guard the keep and are ready for new orders.',style:'safe'}
  }
  if(report){
   reports.set(to,{...report,until:s.t+12})
   if(page!=='attack'||opt.focus!==to)note(title(to)+' · '+tr(report.title))
  }
  if(to===opt.focus&&page==='attack'&&next.length!==prev.length)prevKey=''
 }
}
function practiceStep(key){
 practice[key]=true
 prevKey='';update()
}
function rehearsal(p,target,m,add){
 const raid=!!target
 const danger=!!threats(s,p).length
 const plan=practicePlan(p,target,s.settings.mode,m.contested||opt.focus===s.players.length,chosen,danger)
 if(!plan){
  add(brief(tr('Kampftruppen fehlen|Combat troops needed'),'Heiler und Sprenger brauchen Begleitschutz. Bilde zuerst Miliz aus.|Healers and sappers need an escort. Train militia first.','mentor'))
  add(button(tr('Zur Armee|Open army'),()=>navigate('army')))
  return
 }
 const {army,lane,order:command,small}=plan
 const n=total(army),left=total(p.reserve)-n
 const stage=!practice.force||!total(chosen)?1:raid&&!practice.side?2:raid&&!practice.command?3:raid?4:2
 const name=tr(raid?'Burgangriff|Keep raid':'Expedition')+' · '+stage+' / '+(raid?4:2)
 const step=(text,action,run)=>{
  const box=brief(name,text,'mentor drill')
  if(action)box.append(button(action,run,'apply'))
  add(box)
 }
 if(stage===1){
  step(danger?'Deine Burg wird angegriffen. Behalte eine Wache daheim oder kehre über die rote Warnung sofort zurück.|Your keep is under attack. Leave a guard at home or use the red warning to return now.':
   small?'Kleine Trupps sind verwundbar. Du kannst erst Verstärkung ausbilden oder die Auswahl unten ändern.|Small squads are vulnerable. Train reinforcements or adjust the selection below.':
   left?'Ein Teil greift an, der Rest bewacht die Burg. Ändere die Auswahl mit − und + oder übernimm den Vorschlag.|Split the force to guard your keep. Adjust with − and + or use this suggestion.':
   'Alle marschieren mit. Bilde danach eine neue Wache aus. Erst mit Entsenden beginnt der Marsch.|Everyone marches. Train a new garrison afterwards. Only Dispatch starts the march.',
   n+tr(' auswählen · | troops · ')+left+tr(' daheim| home'),()=>{chosen=army;practiceStep('force')})
 }else if(raid&&stage===2){
  opt.suggestEdge=lane.edge
  step(tr('Empfohlener Zugang |Suggested approach ')+directions[lane.edge]+' · '+lane.guns.length+
   tr(lane.guns.length===1?' Turm in Reichweite| tower in range':' Türme in Reichweite| towers in range')+
   tr(lane.wall?' · Mauer im Weg| · Wall ahead':' · Freier Zugang| · Clear approach'),
   directions[lane.edge]+tr(' Seite wählen| Pick side'),()=>approachFrom(lane.edge))
 }else if(raid&&stage===3){
  step(command===1?'Im Goldrausch zählt die Beute. Ziele auf die Rohstoffgebäude.|In Gold rush, loot counts. Target resource buildings.':
   command===2?'Lass deine Truppen zuerst die Geschütze angreifen. Die goldene Linie zeigt das erste Ziel.|Target defences first. The gold line shows the first target.':
   'Auto lässt jede Einheit ihr bevorzugtes Ziel wählen. Prüfe den goldenen Weg.|Auto lets each unit choose its preferred target. Check the gold route.',
   tr(orders[command])+tr(' wählen| · Select'),()=>{order=command;practiceStep('command')})
 }else{
  step(!chosen.some((n,k)=>n&&k!==9&&k!==5)?'Wähle auch Kampftruppen. Heiler und Sprenger reichen allein nicht aus.|Add combat troops. Healers and sappers cannot win alone.':
   danger?'Prüfe die Wache daheim. Nutze bei Bedarf die rote Warnung, um die Burg zu sichern.|Check your home guard. Use the red warning to defend your keep if needed.':
   raid&&housing(chosen)<10?'Die Truppe ist klein. Bilde Verstärkung aus oder prüfe vor dem Entsenden die goldene Route.|This is a small squad. Train reinforcements or check the gold route before dispatching.':
   raid?'Prüfe die goldene Route, dann tippe auf Entsenden. Deine Truppen kämpfen selbstständig.|Check the gold route, then tap Dispatch. Your troops fight automatically.':
   'Tippe auf Entsenden. Bei 0 HP gehört die Insel dir. Du kannst während des Marsches weiterbauen.|Tap Dispatch. Capture the island at 0 HP. Keep building while your troops march.')
 }
}
function targetPanel(p,to,add){
 const target=s.players[to],j=to-s.players.length,site=s.sites[j],owner=s.players[site?.owner]
 const team=target&&target.team===p?.team,blocked=target&&(target.dnf||target.out||team||!available(s,target))
 if(site){
  add(info(owner?.name||tr('Neutral'),Math.ceil(site.hp)+' HP'))
  add(hint(tr(siteBenefit(j))))
 }else add(info(tr(ages[target.age-1]),target.base[0].hp+' HP'))
 if(!canPlay())return
 if(!established(p)){
  add(hint(tr(adviceText.opening)),button(tr('Aufbau fortsetzen|Continue building'),home,'gold'))
  return
 }
 if(target)siegeInfo(target,add)
 const m=mission(s,p,to),reserve=total(p.reserve),deploy=total(chosen)
 const active=sumGroups(m.active),here=sumGroups(m.here),back=sumGroups(m.back)
 const eta=groups=>wait(Math.min(...groups.map(u=>u.eta)))+' s'
 const report=reports.get(to)
 if(target){
  const raid=s.raids?.find(v=>v.i===p.i&&v.to===to)
  if(raid)add(raidView.score(raid,!!active))
  if(!active&&!back&&rival(p,target)){
   add(raidView.scouting(target,chosen,nextTarget(s,p,to),focus,list=>{
    const current=list.findIndex(b=>b.x===opt.inspect?.x&&b.y===opt.inspect?.y)
    opt.inspect=list[current+1]??null
    prevKey='';update()
   }))
  }
  if(opt.inspect)add(raidView.inspection(opt.inspect))
 }
 if(m.state==='waiting'||m.state==='marching'){
  const waiting=m.state==='waiting'
  add(brief(active+' ⚔ · '+(waiting?tr('Start in |Departure in ')+wait(Math.min(...m.moving.map(u=>u.start)))+' s':tr('Unterwegs|Marching')),
   'Nach der Ankunft kämpfen deine Truppen selbst. Du kannst jetzt daheim weiterbauen.|Troops fight automatically on arrival. You can keep building at home.'))
 }else if(m.state==='fighting'){
  add(brief(tr('Im Kampf|In combat')+' · '+here+' ⚔',m.contested?
   'Deine Truppen kämpfen zuerst gegen andere Heere. Schicke Verstärkung oder rufe Überlebende zurück.|Your troops fight rival armies first. Send reinforcements or recall survivors.':site?
   'Bei 0 HP gehört die Insel dir. Beobachte deine Truppenstärke und verstärke den Angriff bei Bedarf.|Capture the island at 0 HP. Watch your numbers and reinforce if needed.':
   'Deine Truppen greifen automatisch an. Rufe sie vor schweren Verlusten zurück oder schicke Verstärkung.|Your troops attack automatically. Recall them before heavy losses or send reinforcements.','danger'))
 }else if(m.state==='holding'){
  add(brief(tr(team?'Burgwache|Castle guard':site.owner===p.i?'Unter deiner Kontrolle|Under your control':'Verbündetes Ziel|Allied objective')+' · '+here+' ⚔',
   team?'Dein Held kämpft an der Seite deiner Verbündeten.|Your hero fights alongside your allies.':'Deine Wache verteidigt das Ziel. Auch ohne Wache bleibt es unter Kontrolle, bis ein Gegner es erobert.|Your guard defends the objective. After recall it stays claimed until a rival captures it.','safe'))
 }else if(report&&report.until>s.t)add(brief(tr(report.title),report.body,report.style))
 else if(back)add(brief(tr('Rückmarsch|Returning'),adviceText.returning))
 if(m.moving.length){
  add(info(tr('Nächste Ankunft|Next arrival'),eta(m.moving)))
  const arrivals=[...new Set(m.moving.map(u=>u.eta))].sort((a,b)=>a-b)
  if(arrivals.length>1||here)for(const at of arrivals){
   const wave=m.moving.filter(u=>u.eta===at)
   add(info(wave.map(u=>directions[u.edge]+' '+(u.hero!=null?'★ '+tr(heroes[u.hero]):u.n+' '+tr(units[u.k][0]))).join(' · '),wait(at)+' s'))
  }
 }
 if(back)add(info('← '+back+' '+tr('zur Heimat|returning home'),eta(m.back)))
 if(active){
  if(reserve&&m.state==='holding'&&!p.attacks&&p.conquests===1)add(button(tr('Nächste Truppe ausbilden|Train the next squad'),()=>navigate('army'),'gold'))
  if(m.state==='marching'||m.state==='waiting')add(button(tr('Daheim weiterbauen|Build at home'),home))
  add(button(tr('Truppen zurückrufen|Recall troops')+' · '+active,()=>act('return',{to})))
  if(m.state!=='holding')add(hint(tr('Rückruf holt alle eigenen Gruppen von hier zurück.|Recall brings all your groups here back home.')))
  if(council(p)&&here)councilUI.heroCard(p,s.t,add,true)
  if(council(p)&&here&&s.settings.magic)add(button(tr('Zauber im Rat wählen|Choose a spell in the council'),()=>navigate('magic')))
 }
 const fighter=p.champion,ready=fighter?.to===p.i&&!p.base[0].repair&&!(fighter.ice>s.t)
 if(!ready)takeHero=false
 if(fighter?.to===to&&to!==p.i&&!fighter.back){
  add(info('★ '+tr(heroes[p.hero]),fighter.hp+' / '+fighter.max+' HP'))
  add(button(tr('Nur Held zurück|Recall hero only'),()=>act('heroReturn',{to})))
 }
 if(blocked){
  if(target.out||target.dnf)add(hint(tr('Ausgeschieden|Eliminated')))
  else if(team){
   if(ready&&to!==p.i){
    add(hint(tr('Dein Held übernimmt dort die Wache. Deine Burg bleibt ohne Held.|Your hero will guard this ally, leaving your own keep without a hero.')))
    add(button(tr('★ Als Wache entsenden|★ Send as guard'),()=>act('march',{to,edge:0,order:0,troops:p.reserve.map(()=>0),heroPoint:pin(0)}),'gold'))
   }else if(!active)add(hint(tr('Verbündete Burg. Ein verfügbarer Held kann hier Wache halten.|Allied keep. An available hero can guard it.')))
  }
  else add(brief(tr('Burg geschützt · |Keep protected · ')+wait(target.shield)+' s',
   'Bis dahin kannst du eine Insel angreifen oder daheim Soldaten ausbilden.|While you wait, attack an island or train soldiers at home.'))
  add(button(tr('Freies Ziel suchen|Find an open target'),world))
  return
 }
 if(!reserve&&!ready){
  if(p.queue.length)add(info(tr('Nächste Rekruten|Next recruits'),wait(Math.min(...p.queue.map(q=>q.end)))+' s'))
  else if(!active&&!back)add(hint(tr('Keine Truppen daheim. Bilde Soldaten aus oder rufe ein Heer von einem anderen Ziel zurück.|No troops at home. Train soldiers or recall an army from another objective.')))
  add(button(tr('Truppen ausbilden|Recruit soldiers'),()=>navigate('army')))
  return
 }
 if((active||back)&&!reinforcing){
  add(button(tr(active?'Verstärkung schicken|Send reinforcements':'Neuen Marsch planen|Plan another march'),()=>{
   reinforcing=true;chosen=p.reserve.slice();prevKey='';update()
  }))
  return
 }
 const guided=!active&&!back&&!m.held&&!(target?p.attacks:p.conquests)
 if(guided&&reserve)rehearsal(p,target,m,add)
 if(!active&&!back){
  if(target){
   if(!guided&&!opt.inspect)add(hint(tr('Tippe auf einen Turm, um seine Reichweite zu sehen.|Tap a tower to see its range.')))

   if(p.shield>s.t)add(hint(tr('Ein Angriff beendet deinen eigenen Schutz.|Attacking ends your own protection.')))
  }else if(m.held)add(hint(tr('Dein Team hält dieses Ziel. Entsende Truppen zur Verteidigung.|Your team holds this objective. Dispatch troops to defend it.')))
  else if(m.contested||owner)add(hint(tr('Umkämpftes Ziel. Prüfe die gegnerische Stärke oder suche eine freie Insel.|Contested objective. Check enemy strength or find a free island.')))
  else if(!guided)add(hint(tr(j?'Wähle die Truppenstärke und dann Entsenden. Deine Soldaten erobern die Insel bei 0 HP.|Choose a force and select Dispatch. Capture the island at 0 HP.':
   'Die Krone ist stark befestigt. Stelle zuerst ein größeres Heer auf.|The crown is heavily fortified. Assemble a larger army first.')))
 }
 add(info(tr('Marsch|March')+' · '+deploy+' ⚔',tr('Daheim|At home')+' · '+(reserve-deploy)+' ⚔'))
 if(ready){
  const pick=button((takeHero?'✓ ':'★ ')+tr(heroes[p.hero])+' · '+fighter.hp+' HP',()=>{
   takeHero=!takeHero;delete overrides[units.length];selectedKind=takeHero&&deploy?units.length:-1;prevKey='';update()
  },takeHero?'on':'')
  pick.dataset.takeHero='';pick.ariaPressed=String(takeHero)
  add(pick,hint(tr(takeHero?'Wähle für ★ einen eigenen Startpunkt am Rand. Die Heimat bleibt ohne Held.|Pick a separate edge position for ★. Home loses its guard.':
   'Antippen, um den Helden mitzuschicken. Sonst bewacht er die Burg.|Tap to deploy your hero. Otherwise your hero guards the keep.')))
 }else if(p.rest>s.t)add(info(tr('Held erholt sich|Hero recovering'),wait(p.rest)+' s'))
 const portions=[0,50,100]
 add(optionRow(portions.map(n=>n+' %'),portions.findIndex(n=>portion(p.reserve,n).every((v,k)=>chosen[k]===v)),j=>{chosen=portion(p.reserve,portions[j]);practice.force=true}))
 add(hint(tr('Ein Tipp aufs Bild wählt alle oder keine. Mit − und + änderst du die Anzahl.|Tap a portrait for all or none. Use − and + to adjust counts.')))
 if(!reserve&&!takeHero)add(hint(tr('Tippe auf ★, um nur den Helden zu entsenden.|Tap ★ to send only your hero.')))
 else if(!deploy&&!takeHero)add(hint(tr('Wähle 50 %, 100 % oder erhöhe die Anzahl mit +.|Choose 50%, 100% or increase the count with +.')))
 else if(s.groups.some(u=>u.to===p.i&&!u.assist&&!u.back)&&reserve-deploy<5)
  add(brief(tr('Heimat in Gefahr|Home under attack'),'Ein Angriff läuft. Verkleinere den Trupp mit − oder kehre zur Verteidigung heim.|An attack is underway. Use − to send fewer troops or return home to defend.','danger'))
 else if(!guided&&target&&housing(chosen)<10&&!p.attacks)add(hint(tr('Kleine Trupps sind gegen Türme gefährdet. Bilde vor dem ersten Angriff mehr Soldaten aus und lass eine Reserve daheim.|Small squads are vulnerable to towers. Train more troops and leave a reserve at home.')))
 else if(!guided&&deploy===reserve)add(hint(tr('Mit − lässt du eine Reserve daheim.|Use − to keep a reserve at home.')))
 else if(!m.held&&housing(chosen)<5&&!p.conquests)add(hint(tr('Ein kleiner Trupp kann schnell fallen. Bilde vor dem Angriff weitere Soldaten aus.|A small squad can fall quickly. Train more troops before attacking.')))
 if(!site){
  add(raidView.deployment(chosen,pointId,opt.drops,selectedKind,k=>{
   selectedKind=k
   if(k<0)overrides=[]
   prevKey='';update()
  },setPoint,takeHero))
  add(optionRow(directions,opt.approach,j=>approachFrom(j)),
   optionRow(orderMenu.map(i=>tr(orders[i])),orderMenu.indexOf(order),j=>{order=orderMenu[j];practice.command=true}))
  add(hint(tr(['Greife die Burg direkt an.|Strike the keep directly.','Greife zuerst die Wirtschaft an und erbeute Gold.|Target production buildings and take gold.','Zerstöre zuerst die Verteidigung.|Target defensive towers first.','Bekämpfe zuerst die Reserve in der Burg.|Engage the keep garrison first.','Das nächste Gebäude ist das Ziel. Wachen suchen Türme, Plünderer suchen Rohstoffe.|Target the nearest building. Guards seek towers, raiders seek resources.'][order])))
  if(chosen[1]&&chosen[5]){
   add(optionRow([tr('Gemeinsam|Together'),tr('Durchbruch|Breach')],+breach,j=>{
    breach=!!j
    if(breach&&delay>5){delay=5;note(tr('Für den Durchbruch startet die erste Gruppe in 5 s.|For Breach, the first wave leaves in 5 s.'))}
   }))
   if(breach){
    const schedule=deployments(chosen,delay,true)
    add(brief(tr('Gestaffelter Angriff|Staggered raid'),
     schedule.map(w=>'+'+(w.delay-delay)+' s · '+w.n+' '+tr(units[w.k][0])).join(' / ')))
   }
  }
  if(opt.route){
   const {k,target,wall}=opt.route
   const drill=breachLesson(chosen,wall)
   if(drill&&!breach)add(brief(tr('Mauerdurchbruch|Breach the wall'),
    'Wähle „Durchbruch“, damit eine Schildwache zuerst das Feuer auf sich zieht und die Sprenger folgen.|Choose Breach to draw fire with one guard before sending in the sappers.','mentor'))
   add(info(tr(opt.route.hero?heroes[p.hero]:units[k][0])+' ›',tr(buildings[target.k][0])))
   add(info(tr('Türme am Weg|Towers along route'),opt.route.exposed.length))
   add(hint(tr(wall?'Der Hammer zeigt den ersten Durchbruch. Sprenger können hier den Weg öffnen.|The hammer marks the first breach. Sappers can open the path here.':
    'Die goldene Linie zeigt den Anmarsch.|The gold line shows the approach route.')))
  }
 }
 if(chosen[9]&&!chosen.slice(0,9).some(Boolean))add(hint(tr('Heiler greifen nicht an. Schicke Bodentruppen mit oder unterstütze ein Heer vor Ort.|Healers cannot attack. Bring ground troops or support troops already there.')))
 add(info(tr('Startverzögerung|Start delay'),tr('Ankunft in |Arrival in ')+(delay+transit(s))+' s'),
  optionRow((breach?[0,5]:[0,5,10,15]).map(n=>'+'+n+' s'),delay/5,j=>delay=j*5))
 const march=button(tr('Entsenden|Dispatch')+' · '+deploy+' ⚔'+(takeHero?' + ★':''),()=>{
  act('march',{to,edge,order,delay,breach,heroPoint:takeHero?opt.heroPoint:undefined,troops:chosen,drops:target?opt.drops.slice(0,units.length):undefined})
  takeHero=false;reinforcing=false;chosen=p.reserve.map(()=>0);prevKey='';$('panel').scrollTop=0;update()
 },'gold')
 march.disabled=!deploy&&!takeHero;march.classList.add('dispatch');add(march)
}
const sumGroups=groups=>total(groups.map(u=>u.n))
const siteBenefit=j=>!j&&!['crown','hill','team'].includes(s.settings.mode)?'Königsfestung im Zentrum|Central crown keep':j===4&&!s.settings.magic?'Magie deaktiviert|Magic disabled':benefits[j]
function showBook(){
 opt.suggestEdge=null
 const p=me(),r=s.settings,i=opt.focus
 const panel=$('panel'),nodes=[],add=(...e)=>nodes.push(...e)
 let label=''
 const pickSpell=k=>{
  spell=k;picked=undefined;opt.placing=opt.cursor=k!=null
  opt.x=opt.y=C;prevKey='';update()
  if(k!=null){$('realm').focus();panel.scrollTop=0}
 }
 if(page==='rank'||page==='map'){
  label=tr(page==='map'?'Weltkarte|World map':'Rangliste|Standings')
  if(page==='map'){
   if(canPlay()){
    const open=targets(s,p)
    add(optionRow([tr('Alle|All'),tr('Offen|Open')+' · '+open.length,tr('Inseln|Islands')],filter,j=>{
     filter=j;opt.focus=j===1?open[0]?.i??p.i:j===2?s.players.length:recommend(s,p)?.to??p.i
    }))
    opt.mapFilter=filter
    opt.suggest=null
    if(!filter)suggest(p,add)
    if(filter===1&&!open.length)add(hint(tr('Keine angreifbare Burg. Prüfe die Inseln oder warte auf das Ende des Schutzes.|No keep is open. Check the islands or wait until protection ends.')))
    if(!filter)add(hint(tr('Außen liegen die Burgen, innen vier Inseln und die Krone. Wähle ein Ziel auf der Karte oder in der Liste.|Keeps surround four islands and the crown. Select a target on the map or in the list.')))
   }
   if(filter!==1)for(const [j,key] of sites.entries()){
    const site=s.sites[j],owner=s.players[site.owner]
    const to=j+s.players.length
    const state=p&&mission(s,p,to)
    const fought=state?.contested||s.groups.some(u=>u.to===to&&!u.back&&u.eta>s.t)
    const sub=(owner?.name||tr('Neutral'))+' · '+Math.ceil(site.hp)+' HP'+(fought?' ⚔':'')
    add(tile(siteArt[j],tr(key),sub,()=>focus(to),false,siteBenefit(j)))
   }
   if(canPlay()&&filter!==1)add(hint(goal(p,r)))
  }
  for(const a of s.players.slice().sort((a,b)=>a.rank-b.rank)){
   if(page==='map'&&(filter===2||filter===1&&(!rival(p,a)||!available(s,a))))continue
   const row=button('',()=>focus(a.i),'leader')
   row.style.borderLeftColor=a.color
   const status=page==='map'&&canPlay()&&!a.dnf&&!a.out?
    a.i===p.i?tr('Heimat|Home'):a.team===p.team?tr('Team'):a.shield>s.t?'⛨ '+wait(a.shield)+' s':tr('Angriff|Attack'):null
   row.append(el('b',a.rank+'.'),el('span',a.name),el('strong',status??(a.dnf?'DNF':a.out?'×':a.score)))
   if(page==='map'&&rival(p,a)){
    row.classList.add('scout-row')
    const line=el('small',tr(ages[a.age-1])+' · '+guns(a).length+tr(' Türme| towers')+' · '+a.base[0].hp+' HP')
    row.append(line)
   }
   add(row)
  }
 }else if(canPlay()&&ownBase()&&!established(p)){
  label=tr('Aufbau|Foundations')+' · '+(p.progress+1)+'/'+opening.length
  if(threats(s,p).length)add(brief(tr('Angriff auf die Burg|Keep under attack'),'Die Burg schießt automatisch. Schließe den Aufbau ab und lass die Miliz zur Verteidigung daheim.|The keep fires automatically. Finish building and leave the militia at home to defend.','danger'))
  guide(p,add)
 }else if(page==='guard'){
  label=tr('Burg verteidigen|Defend the keep')
  guardPanel(p,add)
 }else if(page==='journal'){
  label=tr('Freischaltungen|Unlocks')
  journal(p,add)
 }else if(page==='overview'){
  label=tr(ages[p.age-1])+' · '+p.age+'/5'
  const b=p.base[0]
  if(canPlay()){
   const alert=threats(s,p)[0]
   if(!alert)suggest(p,add)
   if(!alert&&!p.base.some(b=>b.k===8)&&(r.mode==='horde'||r.mode==='siege'&&!p.i))
    add(brief(tr('Erste Verteidigung|First defence'),'Öffne die Verteidigung und setze einen Wachturm an einen offenen Zugang. Deine Miliz bleibt als Wache daheim.|Open defence and place a watchtower near an open approach. Keep militia home on guard.','mentor'))
   add(button((alert?directions[alert.edge]+' ':'')+tr('Burg verteidigen|Defend the keep')+'  ›',guard,alert?'gold':''))
   if(!alert)introduce(p,add)
   nextStep(p,add)
  }
  add(info(tr('Spielziel|Objective'),tr(modes[r.mode])),hint(goal(p,r)))
  add(tile(levelArt(0,b.l),tr('Burg verwalten|Manage keep'),b.until?wait(b.until)+' s':b.hp+' HP',()=>select(b)))
  if(council(p)&&p.hero>=0)add(button(tr(heroes[p.hero])+' · '+tr('Stufe |Level ')+heroLevel(p),()=>navigate('magic')))
  add(info(tr('Heimtruppen|Garrison'),total(p.reserve)),info(tr('Truppenplätze|Troop housing'),used(p)+' / '+cap()))
  add(info(tr('Lager je Rohstoff|Storage per resource'),limits(p,s.speed).store))
  for(const [j,label] of ['Gold','Holz|Timber','Brot|Bread'].entries())add(info(tr(label),perMinute(production(s,p,j+1))))
  if(p.shield>s.t)add(info(tr('Schutz|Shield'),wait(p.shield)+' s'))
  siegeInfo(p,add)
  if(r.mode==='horde')add(info(tr('Welle|Wave'),s.wave+' / 11'))
  for(const j of new Set(s.groups.filter(u=>u.i===p.i&&!u.summon).map(u=>u.to))){
   const troops=s.groups.filter(u=>u.i===p.i&&u.to===j)
   add(button(title(j)+' · '+total(troops.map(u=>u.n))+' ⚔',()=>focus(j)))
  }
 }else if(page==='build'){
  label=tr('Baumeister|Builder')
  if(picked!=null){
   const d=buildings[picked]
   const cancel=()=>navigate(opt.move?(isFortification(picked)?'guard':'overview'):fromHome?'overview':'build')
   const price=buildCost(p,picked).map(v=>v*opt.length)
   const busy=busySlots(p)>=limits(p,s.speed).slots
   add(tile(levelArt(picked,opt.move?.level),tr(d[0])+(opt.length>1?' ×'+opt.length:''),opt.move?tr('Versetzen|Relocate'):costText(price),cancel),hint(tr(tips.build[picked])))
   add(info(tr(opt.length>1?'Pro Segment|Per segment':'Lebenspunkte|Health'),health(picked,opt.move?.level??1)+' HP'))
   if(picked&&reach(picked))for(const row of weaponInfo({k:picked,l:opt.move?.level??1},tr))add(info(...row))
   if(reach(picked))add(hint(tr(picked===23?'Hell zeigt die Reichweite, Rot den toten Winkel. Granaten können bewegliche Ziele verfehlen.|Light shows range, red the blind spot. Shells can miss moving targets.':
    picked===18?'Der Kreis zeigt, wo Bodentruppen die Falle auslösen.|The circle marks where ground troops trigger the trap.':
    'Der Kreis zeigt die Schussweite. Decke die Enden deiner Mauer ab.|The circle shows firing range. Cover the ends of your walls.')))
   if(picked===16){
    if(!opt.move)add(optionRow(['×1','×3','×5'],[1,3,5].indexOf(opt.length),i=>opt.length=[1,3,5][i]))
    if(opt.length>1)add(optionRow(['↖ ↘','↗ ↙'],opt.axis,i=>opt.axis=i))
    add(hint(tr('Wähle die Mitte der Reihe. Stelle Mauern quer zum Anmarsch. Rot bedeutet, dass die Reihe nicht passt.|Choose the middle tile. Build across the approach. Red means the row does not fit.')))
   }else if(width(picked)>1)add(hint(width(picked)+' × '+width(picked)+tr(' Felder. Tippe auf die Mitte. Rot zeigt eine Kollision oder den Rand.| tiles. Tap the centre. Red means a collision or map edge.')))
   else add(hint(tr('Wähle ein freies Feld.|Choose an empty tile.')))
   if(opt.move)add(hint(tr('Setze das Gebäude auf einen freien Platz oder tausche es mit einem gleich großen, intakten Gebäude. Türkis zeigt einen Tausch.|Move to free land or swap with an intact building of the same size. Cyan indicates a swap.')))
   if(!opt.move&&isFortification(picked)){
    const suggested=placement(p,picked,threats(s,p)[0],opt.length)
    if(suggested)add(button(tr('Bauplatz vorschlagen|Suggest position'),()=>{
     Object.assign(opt,suggested);prevKey='';update();$('realm').focus()
    }))
   }
   if(opt.confirm)add(hint(tr("Tippe auf ein Feld, um die Vorschau zu verschieben. Grün bestätigt, Rot bricht ab.|Tap a tile to move the preview. Green confirms, red cancels.")))
   if(opt.confirm||opt.move||isFortification(picked)){
    const overLimit=p.base.filter(b=>b.k===picked).length+opt.length>d[5]
    const locked=opt.move?!!threats(s,p).length:busy||overLimit||p.gold<price[0]||p.wood<price[1]
    const apply=button(tr(opt.move?'Hierhin versetzen|Move here':'Hier bauen|Build here'),choose,'gold')
    opt.locked=locked;apply.disabled=locked;add(apply)
    if(locked)add(hint(tr(opt.move?'Bei einem Angriff ist Versetzen gesperrt.|Cannot move during an attack.':overLimit?'Baulimit erreicht|Build limit reached':busy?'Warte auf einen freien Bauauftrag.|Wait for a free build slot.':'Warte auf weitere Vorräte.|Wait for more supplies.')))
   }
   add(button(tr('Abbrechen|Cancel'),cancel))
  }
 }else if(page==='building'){
  const b=opt.selected
  if(!b)return navigate('overview')
  const d=buildings[b.k],max=health(b.k,b.l)
  label=tr(d[0])+' · '+b.l
  add(tile(levelArt(b.k,b.l),tr(d[6]),b.hp+' / '+max+' HP',()=>navigate('overview')),hint(tr(tips.build[b.k])))
  if(!b.k&&p.i===0&&siegeAttackers(s)===1&&!b.repair&&b.l<5){
   const pause=b.until?wait(garrisonReadyAt(s,b)):Math.min(duelPauseLimit(s.speed,b.l),Math.ceil(buildSeconds(s.speed,0,b.l)))
   add(info(tr('Garnison · Ausbaupause|Garrison · Upgrade pause'),pause?clock(pause):tr('Bereit|Ready')))
  }
  if(!b.k||isFortification(b.k))add(button(tr('Burg verteidigen|Defend the keep'),guard))
  if(b.k>=1&&b.k<=3){
   const rate=l=>perMinute(baseYield(s.speed,b.k,l))
   add(info(tr('Grundertrag|Base production'),rate(b.l)+(b.l<3?' → '+rate(b.l+1):'')))
   if(!b.until&&b.l<3)add(hint(tr(b.l>=p.age?'Für die nächste Stufe brauchst du eine größere Burg.|Upgrade your keep to unlock the next level.':'Während des Ausbaus ruht die Produktion dieses Gebäudes.|This building stops producing while upgrading.')))
  }
  if(b.k&&reach(b.k))for(const row of weaponInfo(b,tr))add(info(...row))
  if(b.until){
   add(hint(tr(b.repair?'Repariert in |Repaired in ':'Fertig in |Ready in ')+wait(b.until)+' s'))
   if(b.job&&b.repair)add(hint(tr('Dein Ausbau bleibt bezahlt und läuft während der Reparatur weiter.|Your paid upgrade continues during repairs.')))
   if(b.job&&!b.repair&&!p.invaded){
    const stop=button(confirmJob===b.job?tr('Ausbau wirklich stoppen?|Confirm cancellation?'):tr('Ausbau stoppen · 50 % zurück|Stop upgrade · 50% refund')+' · '+costText(refund(b)),()=>{
     if(confirmJob!==b.job){confirmJob=b.job;prevKey='';update();return}
     act('cancelUpgrade',{x:b.x,y:b.y,job:b.job});home()
    })
    add(stop)
   }
  }
  else{
   if(!b.k&&p.age<5&&!canAdvance(p))add(button(tr('Neue Gebäudetypen bauen|Build new types')+'  ›',home,'gold'))
   else if(b.l<(b.k?Math.min(3,p.age):5)){
    add(info(tr('Nächste Stufe|Next level'),health(b.k,b.l+1)+' HP'))
    const storage=cost(b.k,b.l).some(n=>n>limits(p,s.speed).store)
    add(tile(levelArt(b.k,b.l+1),tr('Ausbauen|Upgrade'),buildLabel(b.k,b.l),()=>act('up',{x:b.x,y:b.y}),storage||b.k===16&&(!movable(b)||p.invaded)))
    if(storage)add(hint(tr('Baue zuerst ein Lagerhaus oder erhöhe seine Stufe.|Build or upgrade a storehouse first.')))
   }
   if(units.some(u=>u[1]===b.k))add(button(tr('Ausbilden|Recruit'),()=>navigate('army'),'gold'))
   if(b.k===12)add(button(tr('Forschung im Rat|Council research'),()=>navigate('magic'),'gold'))
   if(b.k===14)add(button(tr('100 Holz → 75 Gold|100 wood → 75 gold'),()=>act('trade')))
   if(b.k!==0){
    if(movable(b)&&!threats(s,p).length){
     add(button(tr('Versetzen|Relocate'),()=>relocate(b,1,0)))
     add(hint(tr('Bei normalem Zoom kannst du Gebäude auch ziehen. Gleich große Gebäude tauschen dabei den Platz.|At normal zoom, drag buildings directly. Buildings of equal size can swap places.')))
     if(b.k===16)for(const axis of [0,1]){
      const count=[5,3].find(n=>strip(b.x,b.y,n,axis).every(cell=>{
       const part=at(p.base,cell)
       return part?.k===16&&power(part)&&part.hp===health(16,part.l)
      }))
      if(count){
       const direction=axis?' ↗ ↙':' ↖ ↘'
       add(button(tr('Reihe versetzen|Move row')+' ×'+count+direction,()=>relocate(b,count,axis)))
       const offer=wallOffer(p,b.x,b.y,count,axis)
       if(offer){
        const upgrade=button(tr('Reihe verstärken|Upgrade row')+' ×'+offer.parts.length+direction+' · '+costText(offer.price),
         ()=>act('wallsUp',{x:b.x,y:b.y,count,axis}))
        upgrade.disabled=busySlots(p)>=limits(p,s.speed).slots||p.gold<offer.price[0]||p.wood<offer.price[1]
        add(upgrade)
       }
      }
     }
    }
    const remove=button(tr('Abreißen|Demolish'),()=>{
     if(remove.dataset.confirm){act('sell',{x:b.x,y:b.y});navigate('overview');return}
     remove.dataset.confirm='1';remove.textContent=tr('Wirklich abreißen?|Confirm demolition?')
    })
    remove.disabled=b.hp<max||!!threats(s,p).length;add(remove)
   }
  }
  add(button(tr('Zurück|Back'),home))
 }else if(page==='magic'){
  label=tr('Rat der Krone|Crown council')
  if(spell!=null){
   const radius=spellStats(spell,p.spellLevels[spell]).radius
   add(brief(tr(spells[spell])+' · '+title(i),tr('Feld im Kreis wählen · Radius |Select a tile · Radius ')+radius,'mentor'))
  }
  if(!ownBase()){
   add(button(tr('Zum Kampf zurück|Back to battle'),()=>navigate('attack')))
   councilUI.spellCards(s,p,i,add,spell,pickSpell)
   councilUI.heroCard(p,s.t,add,true)
  }else{
   councilUI.heroCard(p,s.t,add)
   councilUI.spellCards(s,p,i,add,spell,pickSpell)
  }
  if(ownBase()){
  if(!p.base.some(b=>b.k===12))add(button(tr('Für Forschung Schmiede bauen|Build a forge to research'),()=>build(12)))
  else add(hint(tr('Forschung|Research')))
  tech.forEach((v,k)=>{
   if(!unlocked(p,'research',k))return
   const research=tile(art.research[k],tr(v)+' · '+p.tech[k],costText([120+p.tech[k]*80,70]),()=>act('research',{k}),!has(12)||p.tech[k]>=p.age,tips.research[k])
   research.dataset.research=k
   add(research)
  })
  }
 }else if(page==='attack'){
  label=title(i)
  targetPanel(p,i,add)
  const march=nodes.at(-1)?.classList.contains('dispatch')?nodes.pop():null
  add(button(tr('Weltkarte|World map'),world))
  if(march){
   const details=el('div','','strategy')
   details.append(...nodes.splice(0))
   add(details,march)
  }
 }
 $('caption').textContent=label
 if(panel.childElementCount===nodes.length&&nodes.every((n,i)=>panel.children[i].isEqualNode(n))){
  // Identical buttons can keep focus, but commands still need the latest snapshot.
  for(const [j,n] of nodes.entries()){
   const old=panel.children[j]
   if(n.onclick)old.onclick=n.onclick
   const fresh=n.querySelectorAll('button')
   old.querySelectorAll('button').forEach((b,k)=>b.onclick=fresh[k].onclick)
  }
  return
 }
 const active=panel.contains(document.activeElement)?[...panel.querySelectorAll('button')].indexOf(document.activeElement):-1
 const top=(panel.querySelector('.strategy')||panel).scrollTop
 panel.replaceChildren(...nodes)
 const scroll=panel.querySelector('.strategy')||panel
 scroll.scrollTop=top
 if(active>=0)panel.querySelectorAll('button')[active]?.focus({preventScroll:true})
}
function select(b){audio.inspect(b.k);opt.selected=b;navigate('building')}
function relocate(b,count,axis){
 build(b.k)
 opt.move={fromX:b.x,fromY:b.y,fromAxis:axis,level:b.l}
 opt.length=count;opt.axis=axis;opt.x=b.x;opt.y=b.y;prevKey='';update()
}
function build(k,guide=false,confirm=false){
 audio.pick(k)
 fromHome=guide
 if(!ownBase())home()
 if(!established(me())||guide||!vacant(me().base,footprint(k,opt.x,opt.y))){
  const preferred=plots[me().progress]
  const free=[...(preferred?[preferred]:[]),...plots,[9,13],[18,13],[13,18],[13,9],[7,17],[20,11],[20,20],[7,7],[15,22],[5,13],[22,13],...Array.from({length:SIZE*SIZE},(_,i)=>[i%SIZE,Math.floor(i/SIZE)])].find(([x,y])=>vacant(me().base,footprint(k,x,y)))
  if(free)[opt.x,opt.y]=free
  opt.proposal=free?{x:free[0],y:free[1]}:null
 }
 navigate('build');picked=k;opt.k=k;opt.placing=opt.cursor=true;opt.confirm=confirm
 if(isFortification(k)){
  const pos=placement(me(),k,threats(s,me())[0])
  if(pos)Object.assign(opt,pos)
 }
 prevKey='';update()
 $('realm').focus()
}

function dragPlan(k,event){
 build(k,false,true)
 view.render(s,opt,performance.now())
 const move=e=>{
  if(!opt.confirm||e.pointerId!==event.pointerId)return
  const [x,y]=view.pick(...point(e),false,true)
  opt.x=Math.max(0,Math.min(SIZE-1,x));opt.y=Math.max(0,Math.min(SIZE-1,y))
 }
 move(event)
 const end=()=>{
  removeEventListener('pointermove',move);removeEventListener('pointerup',end)
  removeEventListener('pointercancel',end);removeEventListener('blur',end)
 }
 addEventListener('pointermove',move);addEventListener('pointerup',end)
 addEventListener('pointercancel',end);addEventListener('blur',end)
}
const shop=workshop({$,el,button,tr,act,build,home,world,guard,dragPlan})
function setPoint(q){
 if(selectedKind<0){pointId=q;overrides=[];edge=sideOf(q)}
 else overrides[selectedKind]=q
 practiceStep('side')
}
function approachFrom(i){setPoint(pin(i))}
const fieldUI=fieldControls({$,el,button,tr,view,accept:choose,cancel:()=>navigate('build'),approach:approachFrom,
 adjust(k,d){
  const n=me().reserve[k]
  practice.force=true
  chosen[k]=d?Math.max(0,Math.min(n,chosen[k]+d)):chosen[k]?0:n
  prevKey='';update()
 }
})
function setupPlay(){
 const p=me()
 reports.clear();learned.clear();filter=0
 $('tip').hidden=true
 edge=delay=0;order=4
 opt={me:p?.i,zoom:1,dx:0,dy:0,world:false}
 $('stock').replaceChildren(...['Gold','Holz|Timber','Brot|Bread','Mana'].map((v,j)=>{
  const box=el('span'),txt=el('b');box.title=tr(v);box.append(icon(art.stock[j]),txt);if(j<3)box.append(el('em'));return box
 }))
 tabButtons=[
  ['Heimat|Home',home,'overview'],['Bauen|Build',()=>{if(!ownBase())home();navigate('build')},'build'],
  ['Armee|Army',()=>navigate('army'),'army'],['Rat|Council',()=>{if(opt.world)home();navigate('magic')},'magic'],
  ['Weltkarte|World map',world,'map'],['Rangliste|Ranks',()=>navigate('rank'),'rank']
 ].filter((_,j)=>canPlay()||![1,2,3].includes(j)).map(([label,go,key])=>{
  const b=button(tr(label),go)
  b.prepend(icon(art.tabs[key]??(key==='army'?art.units[0]:levelArt(0,p?.age))))
  b.dataset.tab=key
  if(key==='overview'&&p)b.dataset.age=p.age
  return b
 })
 $('tabs').replaceChildren(...tabButtons)
 if(p&&canPlay())home()
 else world()
}
function update(){
 const p=me(),r=s.settings,i=opt.focus
 audio.listen(s,opt)
 const target=s.players[i]
 if(spell!=null&&(!canPlay()||!viable(s,p,spell,i)||p.spell>s.t)){
  spell=undefined;opt.placing=opt.cursor=false;prevKey=''
 }
 opt.cast=spell==null?null:{k:spell,radius:spellStats(spell,p.spellLevels[spell]).radius}
 const planning=page==='attack'&&canPlay()&&established(p)&&(total(p.reserve)||p.champion?.to===p.i)&&
  (!target||target.team!==p.team&&!target.out&&!target.dnf&&available(s,target))&&
  (reinforcing||!s.groups.some(u=>u.i===p.i&&u.to===i))
 opt.practice=canPlay()&&(!established(p)||page==='map'&&!p.attacks)
 opt.inspect=page==='attack'&&target&&opt.inspect?guns(target).find(b=>b.x===opt.inspect.x&&b.y===opt.inspect.y):null
 if(p&&page==='building'&&opt.selected)opt.selected=p.base.find(b=>b.x===opt.selected.x&&b.y===opt.selected.y)
 if(p&&chosen.length)chosen=chosen.map((n,j)=>Math.min(n,p.reserve[j]))
 fieldUI.roster(planning?p.reserve:null,chosen)
 if(!chosen[1]||!chosen[5])breach=false
 const formationRoster=takeHero?[...chosen,1]:chosen
 if(!formationRoster[selectedKind])selectedKind=-1
 const lone=formationRoster.findIndex(Boolean)
 if(lone>=0&&formationRoster.filter(Boolean).length===1){
  selectedKind=-1
  if(overrides[lone]!=null){
   pointId=overrides[lone];edge=sideOf(pointId);delete overrides[lone]
  }
 }
 opt.drops=formation(formationRoster,pointId,overrides)
 opt.heroPoint=takeHero?opt.drops[units.length]??pointId:null
 opt.drop=selectedKind<0?pointId:opt.drops[selectedKind]
 opt.approach=planning&&target?sideOf(opt.drop):null
 opt.markers=new Map()
 if(opt.approach!=null)opt.drops.forEach((q,k)=>{
  if(formationRoster[k])opt.markers.set(q,(opt.markers.get(q)||0)+formationRoster[k])
 })
 opt.route=opt.approach==null?null:raidPreview(target.base,chosen,opt.drops,order,selectedKind,takeHero?heroProfile(p):null)
 $('home').textContent=p?'♜ '+p.name:tr('Zuschauer|Spectator')
 $('home').style.color=p?.color||'white'
 $('stock').hidden=!p
 if(p)[p.gold,p.wood,p.food,p.mana].forEach((v,j)=>{
  const item=$('stock').children[j]
  item.hidden=j===3&&(!r.magic||!council(p))
  item.querySelector('b').textContent=count(v)
  if(j<3){
   const max=limits(p,s.speed).store,rate=perMinute(production(s,p,j+1))
   item.lastChild.textContent=v>=max?tr('Voll|Full'):v?rate:''
   item.title=tr(['Gold','Holz|Timber','Brot|Bread'][j])+' · '+count(v)+' / '+max+' · '+rate
  }
 })
 $('timer').textContent=clock(s.speed.time-s.t)
 $('rank').textContent=p?'♛ '+p.score+'  ·  #'+p.rank:tr('Rang|Rank')
 const assaults=p?threats(s,p):[],incoming=assaults[0]
 opt.guard=ownBase()&&(page==='guard'||!!incoming&&!opt.placing)
 if(opt.guard)opt.lanes=directions.map((_,edge)=>{
  const groups=assaults.filter(u=>u.edge===edge)
  return {...approach(p,edge,groups.some(u=>u.k>=9)),alert:sumGroups(groups)}
 })
 if($('warning').hidden&&incoming)audio.play('warning',{priority:4})
 $('warning').hidden=!incoming
 if(incoming)$('warning').textContent=directions[incoming.edge]+' '+sumGroups(assaults.filter(u=>u.edge===incoming.edge))+' ⚔ · '+(wait(incoming.eta)?wait(incoming.eta)+' s · ':'')+tr('Verteidigen|Defend')
 const time=s.t>=s.speed.time*.75?' · Finale':s.event>=0?' · '+tr(events[s.event]):''
 $('banner').textContent=(opt.world?tr(modes[r.mode]):title(i))+time
 $('countdown').hidden=!s.countdown
 $('countdown').textContent=s.countdown
 const news=s.news.find(n=>s.t-n.t<7)
 $('feed').textContent=news?title(news.i)+tr(news.type==='take'?' erobert | captured ':' plündert | sacked ')+title(news.to):''
 $('zoom').hidden=opt.world
 for(const b of tabButtons){
  const tab=b.dataset.tab
  if(tab==='overview'&&p&&b.dataset.age!==String(p.age)){
   b.dataset.age=p.age;b.firstChild.replaceWith(icon(levelArt(0,p.age)))
  }
  b.hidden=tab==='magic'?!council(p):['build','army'].includes(tab)&&!established(p)
  b.classList.toggle('on',tab===page||tab==='overview'&&canPlay()&&!established(p)&&ownBase()&&page!=='rank')
 }
 let status=''
 if(p){
  const busy=busySlots(p)
  status='⚒ '+busy+'/'+limits(p,s.speed).slots+'     ⚔ '+used(p)+'/'+cap()+'     '+tr('Heim |Home ')+total(p.reserve)
  if(!established(p))status=tr(modes[r.mode])
  if(p.boost>s.t)status='★ '+tr(heroes[p.hero])+' · '+wait(p.boost)+' s'
  if(p.out)status=tr('Ausgeschieden|Eliminated')
 }
 const sheet=canPlay()&&established(p)&&(page==='army'||page==='build'&&picked==null)?page:null
 if(sheet&&!$('field').inert)note('')
 $('field').inert=!!sheet
 $('book').classList.toggle('planning',!!planning)
 if(!sheet)$('quick').textContent=status
 // Preserve pointer capture, scroll and controller focus between snapshots.
 const wall=page==='building'&&opt.selected?.k===16
 const key=[page,opt.approach,p?.rest,p?.champion?.to,p?.champion?.back,p?.champion?.ice,p?.gear,p?.skill,p?.spell,p?.spellLevels.join(),page==='building'&&!opt.selected?.until&&!wall?opt.selected?.hp:Math.floor(s.t),
  incoming?.id,p?.progress,p?.stage,p?.built.length,p?.base.length,p?.queue.length,p?.reserve.join(),
  p?.tech.join(),opt.selected?.until,chosen.join(),wall&&p.base.filter(b=>b.k===16).map(b=>b.l).join('')].join('/')
 if(key!==prevKey){
  prevKey=key;shop.show(sheet,s,p);if(!sheet)showBook()
  if(highlight)$('panel').querySelector(highlight)?.classList.add('spotlight')
 }
}
function receive(a){
 const old=s,changed=a.round!==s?.round||a.phase!==s?.phase
 const prev=me(),out=prev?.out
 s=a
 if(changed){
  if(s.phase!=='running')audio.listen(s,opt)
  $('setup').hidden=s.phase!=='lobby'
  document.querySelector('header').hidden=s.phase!=='lobby'
  $('play').hidden=s.phase!=='running'
  if(s.phase!=='finished')podium.stop()
 }
 if(s.phase==='lobby')return menu()
 if(s.phase==='finished')return report()
 for(const p of s.players)p.base=p.base.map(([k,x,y,l,hp,until,repair,batch,job,ice])=>({k,x,y,l,hp,until,repair,batch,job,ice}))
 const unpack=([id,i,to,k,n,x,y,start,eta,back,ice,edge,pose,gear,hero,hp,max,assist,level,summon])=>({id,i,to,k,n,x,y,start,eta,back,ice,edge,pose,gear,hero,hp,max,assist,level,summon})
 s.groups=s.groups.map(unpack)
 s.guards=(s.guards??[]).map(unpack)
 for(const u of [...s.guards,...s.groups])if(u.hero!=null)s.players[u.i].champion=u
 view.update(s)
 if(changed||!out&&me()?.out){if(changed)seq=old&&old.round!==s.round?0:seq;setupPlay()}
 const player=me()
 if(player&&(changed||prev?.stage!==player.stage)&&(council(player)||canAdvance(player)))prepareCouncil(player,s.settings.magic)
 audio.update(old,s,opt)
 if(!changed&&prev&&me()){
  if(canPlay()&&established(prev))trackMissions(old,me())
  if(me().rest>s.t&&me().rest!==prev.rest)note(tr('Held gefallen · Erholung |Hero down · Recovery ')+wait(me().rest)+' s')
  if(me().journeyXp&&!prev.journeyXp)note(tr('Heldenreise · +60 Erfahrung|Hero journey · +60 experience'))
  if(me().progress>prev.progress){
   if(established(me()))note(tr('Miliz bereit! Bauen und Armee sind jetzt verfügbar.|Militia ready! Build and Army are now available.'))
   if(ownBase()&&page!=='rank')navigate('overview')
  }
  if(canPlay()&&established(prev)&&(me().stage>prev.stage||me().built.length>prev.built.length))showDiscovery(prev,me())
 }
 update()
}
function choose(){
 if(opt.world){
  const valid=mapChoices(s,me(),filter)
  if(valid.length)focus(valid.includes(opt.focus)?opt.focus:valid[0])
  return
 }
 if(!canPlay()||opt.x<0||opt.y<0||opt.x>=SIZE||opt.y>=SIZE)return
 const {x,y}=opt
 if(spell!=null){
  if(!viable(s,me(),spell,opt.focus))return invalid(tr('Hier ist kein gültiges Ziel mehr.|No valid target here anymore.'))
  act('spell',{k:spell,x,y,to:opt.focus})
  return navigate(ownBase()?'magic':'attack')
 }
 if(!ownBase())return
 const b=at(me().base,{x,y})
 if(picked!=null){
  if(!opt.move&&established(me())){
   const [gold,wood]=cost(picked).map(v=>v*opt.length)
   if(me().gold<gold||me().wood<wood)return invalid(tr('Benötigt · |Requires · ')+costText([gold,wood]))
   if(busySlots(me())>=limits(me(),s.speed).slots)return invalid(tr('Warte auf einen freien Bauauftrag.|Wait for a free build slot.'))
   if(me().base.filter(v=>v.k===picked).length+opt.length>buildings[picked][5])return invalid(tr('Baulimit erreicht|Build limit reached'))
  }
  if(opt.move||picked===16){
   const base=me().base,axis=opt.axis,count=opt.length,source=opt.move
   const action={...source,x,y,k:picked,count,axis}
   if(source&&threats(s,me()).length)return invalid(tr('Bei einem Angriff ist Versetzen gesperrt.|Cannot move during an attack.'))
   const move=source&&planMove(base,action)
   if(!(move?move.valid:vacant(base,strip(x,y,count,axis))))return invalid(tr('Wähle freie Felder im Raster.|Choose empty tiles inside the grid.'))
   act(source?'move':'row',{...action,swap:!!move?.swap})
   if(source||fromHome||count>1)navigate(source&&isFortification(picked)?'guard':'overview')
   return
  }
  if(!vacant(me().base,footprint(picked,x,y)))return invalid(tr('Die gesamte Grundfläche muss frei sein.|The whole footprint must be free.'))
  act('build',{k:picked,x,y})
  if(picked!==16||fromHome)navigate(established(me())&&!fromHome?'build':'overview')
 }else if(!established(me())){
  navigate('overview')
 }else if(b)select(b)
 else navigate('build')
}
const canvas=$('realm')
const point=e=>{const box=canvas.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]}
function pan(x,y){
 const z=opt.zoom-1
 opt.dx=Math.max(-canvas.clientWidth*z/2,Math.min(canvas.clientWidth*z/2,x))
 opt.dy=Math.max(-canvas.clientHeight*z/2,Math.min(canvas.clientHeight*z/2,y))
}
function zoom(v){opt.zoom=Math.max(1,Math.min(3.2,opt.zoom+v));pan(opt.dx,opt.dy)}
$('plus').onclick=()=>zoom(.25);$('minus').onclick=()=>zoom(-.25)
canvas.onwheel=e=>{e.preventDefault();zoom(-Math.sign(e.deltaY)*.2)}
canvas.onpointerdown=e=>{
 if(e.button)return
 canvas.setPointerCapture(e.pointerId)
 press={x:e.clientX,y:e.clientY,a:opt.dx,b:opt.dy}
 if(ownBase()&&canPlay()&&established(me())&&!opt.placing&&opt.zoom===1&&!threats(s,me()).length){
  const [x,y]=view.pick(...point(e),false,false),b=at(me().base,{x,y})
  if(movable(b))press.building=b
 }
}
canvas.onpointermove=e=>{
 if(press){
  const dx=e.clientX-press.x,dy=e.clientY-press.y
  if(press.building&&Math.hypot(dx,dy)>10&&!opt.move)relocate(press.building,1,0)
  if(!opt.world&&Math.hypot(dx,dy)>6&&opt.zoom>1){press.drag=true;pan(press.a+dx,press.b+dy)}
 }
 if(!opt.world&&(!opt.confirm||press&&!press.drag)){
  ;[opt.x,opt.y]=view.pick(...point(e),false,true)
  opt.cursor=true
 }
}
canvas.onpointercancel=()=>press=null
canvas.onpointerup=e=>{
 const drag=press?.drag
 if(!press)return
 press=null
 if(drag||s.countdown)return
 const hit=view.pick(...point(e),opt.world,opt.placing||opt.approach!=null)
 if(opt.world){if(hit>=0)focus(hit);return}
 ;[opt.x,opt.y]=hit
 if(opt.confirm){opt.cursor=true;return}
 if(page==='attack'&&canPlay()&&s.players[opt.focus]&&spell==null){
  const base=s.players[opt.focus]
  const [x,y]=view.pick(...point(e),false,false)
  const gun=guns(base).find(b=>b.x===x&&b.y===y)
  const q=perimeter(opt.x,opt.y)
  if(opt.approach!=null&&q!=null&&(!gun||Math.max(Math.abs(opt.x-C),Math.abs(opt.y-C))>C))setPoint(q)
  else if(gun){
   opt.inspect=gun===opt.inspect?null:gun;prevKey='';update()
  }else if(opt.approach!=null)invalid(tr('Einsatz nur am markierten Rand möglich.|Deploy along the marked rim only.'))
  return
 }
 choose()
}
canvas.oncontextmenu=e=>{e.preventDefault();home()}
function command(key){
 if(s.phase==='lobby'){
  if(host()&&key==='start')$('start').click()
  if(host()&&key==='add')$('add').click()
  return
 }
 if(s.phase!=='running')return
 if(key==='map')return world()
 if(key==='home'||key==='back')return home()
 const list=[...document.querySelectorAll('#tabs button,#book button:enabled,#field:not([inert]) button:enabled')].filter(b=>b.getClientRects().length)
 const j=list.indexOf(document.activeElement)
 if(key==='previous'||key==='next'){
  const at=j<0?0:(j+(key==='next'?1:-1)+list.length)%list.length
  return list[at]?.focus()
 }
 if(key==='confirm')return j<0?canvas.parentElement.inert?list[0]?.focus():choose():list[j].click()
 if(canvas.parentElement.inert)return
 if(opt.approach!=null&&['left','right','up','down'].includes(key))return approachFrom(({left:0,up:1,right:2,down:3})[key])
 if(!['left','right','up','down'].includes(key))return
 canvas.focus()
 const v=['left','up'].includes(key)?-1:1
 if(opt.world){
  const ids=mapChoices(s,me(),filter),n=ids.length
  if(n)opt.focus=ids[(ids.indexOf(opt.focus)+v+n)%n]
 }else{
  const k=['left','right'].includes(key)?'x':'y'
  opt[k]=Math.max(0,Math.min(SIZE-1,opt[k]+v));opt.cursor=true
 }
}
const context=()=>s.phase==='lobby'?'kronenkrawallMenu':'kronenkrawall'
const blocked=()=>document.hidden||parent.document.querySelector('dialog[open]')||document.querySelector('dialog[open]')
addEventListener('keydown',e=>{
 if(s?.phase==='running'&&!blocked()&&e.code==='Escape'&&(opt.confirm||$('field').inert)){
  if(e.target.type==='search'&&e.target.value)return
  e.preventDefault();return opt.confirm?navigate('build'):home()
 }
 if(!s||blocked()||e.target.matches('select,input,textarea')||e.ctrlKey||e.altKey||e.metaKey||s.phase==='finished')return
 const k=party.keys.action(context(),e.code)
 if(k){e.preventDefault();if(!e.repeat||['up','down','left','right'].includes(k))command(k)}
})
let held=new Set(),last=0
function draw(now){
 if(stopped)return
 requestAnimationFrame(draw)
 if(!s||s.phase==='finished'||document.hidden)return
 if(now-last<15)return
 last=now
 const pad=Array.from(navigator.getGamepads?.()??[]).find(Boolean)
 if(pad&&!blocked()){
  const down=new Set()
  for(const [k,codes] of Object.entries(party.keys.padLayout(context()))){
   if(codes.some(n=>n<32?pad.buttons[n]?.pressed:(pad.axes[(n-32)>>1]||0)*(n%2?1:-1)>.55))down.add(k)
  }
  for(const k of down)if(!held.has(k)&&(s.phase==='running'||k==='add')){audio.unlock();command(k)}
  held=down
 }
 if(s.phase==='running'){view.render(s,opt,now);fieldUI.position(opt,me()?.base)}
}
function connect(){
 if(stopped||!party)return
 const socket=ws=party.gameSocket(window)
 if(!socket)return
 socket.onmessage=({data})=>{
  if(ws!==socket||stopped)return
  const m=JSON.parse(data)
  if(m.type==='welcome'){id=m.id;watch=!!m.watch;seq=m.seq||0;s=null}
  if(m.type==='state')receive(m.state)
  if(m.type==='denied')invalid(tr('Auftrag nicht möglich. Prüfe Vorräte, Bauplätze und Schutzzeit.|Order unavailable. Check supplies, slots and shields.'))
  if(m.type==='error')note(m.message)
 }
 socket.onclose=({code})=>{
  if(ws===socket&&!stopped)audio.listen({phase:'offline'},opt)
  if(stopped||ws!==socket||code>=4001&&code<=4004)return
  note(tr('Verbindung wird wiederhergestellt …|Reconnecting …'));retry=setTimeout(connect,650)
 }
}
addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close();audio.close();podium.stop()})
requestAnimationFrame(draw)
connect()

parent.PARTY?.tv?.(window,()=>s,(p,cut)=>{if(cut&&p.i!=null)focus(p.i)})
