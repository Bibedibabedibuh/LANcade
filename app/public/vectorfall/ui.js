import {powerOrder,hasAbilities} from './abilities.js'
import {abilityName,powerReadout} from './power-ui.js'
import {condition,weatherNames} from './conditions.js'
import {driving,untilGate,FORK_LOCK,courseTime,routeSide,fallProgress,indicatedSpeed,sideGate,sectors,action,BLOCK,costs,flight,fall,impactLoad,padPhase,lanes} from './rules.js'
import {views} from './direction.js'
import {duelHud,feedback,tip} from './broadcast.js'
import {number,liveries} from './art.js'
export const $=id=>document.getElementById(id)
export const tr=(de,en)=>document.documentElement.lang==='en'?en:de
export function text(id,value){if($(id).textContent!==value)$(id).textContent=value}
const labels=[
  'Betonblock|Concrete block','Doppelblock|Double block','Gesperrte Spur|Closed lane','Container|Container',
  'Wartungsdrohne|Service drone','Quertransport|Cross traffic','Bodenbarriere|Barrier','Lücke|Gap',
  'Bodenlaser|Floor laser','Brücke|Bridge','Querträger|Beam','Rohrleitung|Pipe','Schranke|Boom gate',
  'Presse|Press','Drehbalken|Rotor','Wechselgatter|Switch gate','Plattenbruch|Collapse','Iris|Iris'
]
const dangers={
  traffic:'Gegenverkehr|Oncoming traffic',convoy:'Transportkonvoi|Freight convoy',
  collapse:'Fahrbahneinsturz|Deck collapse',rotor:'Drehbalken|Rotating beam',
  drone:'Wartungsdrohne|Service drone',cargo:'Schwebecontainer|Hover cargo',
  wave:'Reaktordruckwelle|Reactor wave',girder:'Stahlträger|Falling beam'
}
const events=['Spureneinbruch|Lane collapse','Schleusenfolge|Airlocks','Güterzug|Freight train','Energiezone|Power zone','Tiefflug|Low flight','Überlastung|Overload']
export const readout=powerReadout()
export const cause=p=>p.exit==null?'—':p.reason==='drone'?tr('Angriffsdrohne','Attack drone'):tr(...(dangers[p.hazard]??labels[p.cause]).split('|'))
export const duration=t=>Math.floor(t/3600)+':'+(t/60%60).toFixed(2).padStart(5,'0')
// Display lead only. Measure to the first input, allowing half a second
// for preparation or a full lane traverse on wider sections. Keep the
// existing longer preview for combinations and the original NOW threshold.
const passage=g=>[-1,0,1].map(x=>g.closed.includes(x)?'×':'□').join('')
// Only pilots actually approaching this fork (or already committed to it).
// The followed pilot uses the immediately predicted input, others use snapshots.
function routePack(s,p,t,b){
  for(const side of [-1,1]){
    const pack=$(side<0?'packA':'packB')
    const pilots=s.players.length<2?[]:s.players.filter(q=>{
      if(q.exit!=null)return false
      if(q.id===p.id)return routeSide(p)===side
      const local=courseTime(q,s.tick??t)-b.base
      return local>=0&&local<BLOCK&&(q.branch||q.choice)===side
    })
    const key=s.players.length<2?'solo':pilots.map(q=>q.slot+(q.id===p.id?'*':'')).join(',')
    if(pack.dataset.pilots===key)continue
    pack.dataset.pilots=key
    pack.replaceChildren()
    if(s.players.length<2)continue
    for(const q of pilots){
      const dot=document.createElement('i')
      dot.style.backgroundColor=q.profileColor||liveries[q.slot%12]
      if(q.id===p.id)dot.className='own'
      dot.title=q.name
      pack.appendChild(dot)
    }
    const count=document.createElement('strong')
    count.textContent=pilots.length
    pack.appendChild(count)
    pack.setAttribute('aria-label',pilots.map(q=>q.name).join(', ')||tr('Keine Piloten','No pilots'))
  }
}
function leadTicks(g){
  const sec=g.tick/60
  const warning=sec<15?150:sec<45?126:sec<90?108:sec<150?90:sec<210?75:sec<270?63:sec<330?57:51
  return warning+Math.max(30,(g.n-1)*11+2)
}
// Keep row nodes stable as distances change. Eliminated pilots retain
// their server rank and exact final distance, even during spectator cuts.
function standings(s,t,active){
  const panel=$('standings')
  panel.hidden=s.players.length<2
  if(panel.hidden)return
  const rows=s.players.map(p=>({p,d:p.metres??flight(p,Math.max(0,t),s.settings).d}))
  rows.sort((a,b)=>(a.p.rank||0)-(b.p.rank||0)||b.d-a.d||a.p.slot-b.p.slot)
  if(rows.length!==panel.childElementCount){
    panel.replaceChildren(...rows.map(()=>{
      const row=document.createElement('div')
      row.append(document.createElement('b'),document.createElement('span'),document.createElement('em'))
      return row
    }))
  }
  let rank=1
  for(const [i,{p,d}] of rows.entries()){
    if(i&&d!==rows[i-1].d)rank=i+1
    const row=panel.children[i],cls=(p.id===active?'focus ':'')+(p.exit!=null?'out':'')
    const cells=[String(p.rank||rank),p.name,Math.floor(d)+' m']
    if(row.className!==cls)row.className=cls
    if(row.dataset.id!==p.id){
      row.dataset.id=p.id;row.style.setProperty('--pilot',p.profileColor||liveries[p.slot])
    }
    cells.forEach((value,k)=>{if(row.children[k].textContent!==value)row.children[k].textContent=value})
  }
}
export function hud(s,t,p,track,watch,key,manual,self,shot,loss){
  const {time,v,d}=flight(p,Math.max(0,p.exit??t),s.settings)
  const index=Math.floor(time/BLOCK),b=track(index)
  const live=s.players.filter(q=>q.exit==null)
  standings(s,t,p.id)
  const pad=p.exit==null&&padPhase(p,t)<1?p.pad:0
  const crash=p.exit==null&&impactLoad(p,t)>.025
  const over=driving(p,t)&&p.exit==null,warp=p.warp&&p.exit==null&&t>=p.warp.at&&t-p.warp.at<39
  text('drive',crash?tr('▼ AUFPRALL','▼ IMPACT'):warp?'WARP +'+Math.round(p.warp.distance)+' m':over&&pad>=0?'OVERDRIVE':pad>0?'▲ BOOST':pad<0?tr('▼ BREMSE','▼ BRAKE'):p.low&&p.exit==null?tr('▼ TIEFFLUG','▼ LOW'):'')
  $('drive').className=crash?'brake':warp||over&&pad>=0||pad>0?'boost':pad<0?'brake':''
  const branch=routeSide(p)
  const next=sideGate(b.gates.find(g=>g.tick>time)??track(index+1).gates[0],branch)
  const dt=untilGate(p,t,next.tick),mode=s.settings.mode
  const power=hasAbilities(mode,s.sudden)
  const duel=!!s.duel&&live.length===2
  duelHud($('live'),$('pilots'),live,p.id,duel,tr)
  if(duel)text('duelTitle',s.sudden?'Sudden Death':tr('Finalduell','Final duel'))
  $('duelTitle').hidden=!duel
  text('callsign','#'+number(p.slot)+'  '+p.name)
  const climate=condition(b,time,s.settings.events)
  text('district',sectors[b.sector]+' / '+String(index+1).padStart(2,'0')+
    (p.branch?(p.branch<0?' · A':' · B'):'')+(climate?' · '+tr(...weatherNames[climate.kind].split('|')):''))
  if(!duel)text('live',mode==='solo'?'ENDLESS SOLO':live.length+' / '+s.players.length+tr('  AKTIV','  ACTIVE'))
  if($('pilots').dataset.key!==s.players.map(q=>q.exit).join(',')){
    $('pilots').dataset.key=s.players.map(q=>q.exit).join(',')
    $('pilots').replaceChildren(...s.players.map(q=>{
      const el=document.createElement('i');el.title=q.name
      el.style.background=q.exit==null?q.profileColor||liveries[q.slot]:'#404854';return el
    }))
  }
  text('speed',String(Math.round(loss?loss.speed:indicatedSpeed(p,t,v))))
  text('clock',duration(p.exit??Math.max(0,s.closing!=null?s.tick:t)))
  text('distance',Math.floor(p.metres??d)+' m')
  text('shield',p.shield?'◆ '+tr('SCHILD AKTIV','SHIELD ON'):'◇ '+tr('KEIN SCHILD','NO SHIELD'))
  if($('energyTrack').hidden===power)$('energyTrack').hidden=$('power').hidden=!power
  if($('power').value!==p.energy)$('power').value=p.energy
  text('charge',power?tr('Energie ','Energy ')+p.energy+' / 100':tr('Serie ','Streak ')+p.streak)
  const out=watch&&self?.exit!=null
  const show=power&&!watch&&p.exit==null&&s.closing==null
  readout.draw(s,t,p,track,key,tr,text,$,show)
  if(!show)text('ability',watch?(out?tr('Platz ','Place ')+self.rank+' · '+cause(self):tr('Zuschauer','Spectator')):power?'':mode==='pure'?'PURE SKILL':s.sudden?'SUDDEN DEATH':'HARDCORE')
  const local=time-b.base,coming=track(index+1)
  const choosing=b.fork&&local<FORK_LOCK&&p.exit==null&&s.closing==null
  text('controls',choosing&&!watch?key('left')+' / '+key('right')+tr(' · Route wählen',' · Choose route'):watch?(out?tip(self,tr):key('left')+' / '+key('right')+tr(' · Kamera',' · Camera')):show?key('cycle')+(p.ability===0&&p.shield?' → Scanner  ·  ':tr(' Wechseln  ·  ',' Select  ·  '))+key('use')+tr(' Einsetzen',' Use'):p.exit!=null?'':key('jump')+' ↑  '+key('down')+' ↓')
  const victory=shot?.kind==='hero'
  $('camera').hidden=!watch||s.closing!=null
  $('instruments').classList.toggle('onAir',!!shot)
  $('broadcast').hidden=!shot||victory
  $('champion').hidden=!victory
  $('interval').hidden=!watch||!duel
  if(victory)text('champion',tr('SIEG  /  ','WINNER  /  ')+p.name)
  if(watch&&duel){
    const meters=Math.abs(flight(live[0],t,s.settings).d-flight(live[1],t,s.settings).d)
    text('interval',tr('ABSTAND  ','GAP  ')+meters.toFixed(1)+' m')
  }
  if(shot){
    const index=shot.active??shot.mode
    text('lens','CAM '+String(index+1).padStart(2,'0')+' / '+views[index]+(manual?'':' · AUTO'))
  }
  const skip=!watch&&p.exit!=null&&live.length>1&&s.closing==null
  $('followNow').hidden=!skip
  if(skip)text('followNow',tr('Finale verfolgen','Watch finale')+'  ·  '+key('jump'))
  if(watch){
    text('auto',(manual?tr('Fixiert','Locked'):tr('Automatik','Auto'))+' · '+key('cycle'))
    $('auto').ariaPressed=String(manual)
    $('auto').ariaLabel=manual?tr('Automatik einschalten','Enable auto camera'):tr('Kamera fixieren','Lock camera')
    $('prev').ariaLabel=tr('Vorheriger Pilot','Previous pilot')
    $('next').ariaLabel=tr('Nächster Pilot','Next pilot')
    $('anglePrev').ariaLabel=tr('Vorherige Ansicht','Previous view')
    $('angleNext').ariaLabel=tr('Nächste Ansicht','Next view')
    $('highlight').ariaLabel=tr('Zum Highlight','Go to highlight')
    for(const k of ['prev','next','auto','anglePrev','angleNext','highlight']){
      $(k).disabled=live.length<2||s.closing!=null
      const label=$(k).ariaLabel
      if($(k).title!==label)$(k).title=label
    }
  }
  const result=p.forkResult
  const places=result&&t>=result.at&&t-result.at<85&&p.exit==null
  text('feedback',places?tr('Platz ','Place ')+result.place+'  ·  '+(result.change>0?'▲ +'+result.change:result.change<0?'▼ '+result.change:'±0'):feedback(p,t,tr))
  let alert=''
  if(local<120&&b.event>=0)alert=tr(...events[b.event].split('|'))
  if(local>599){
    if(coming.n!==b.n)alert=coming.n+tr(' Spuren',' lanes')
    if(coming.event>=0)alert+='  '+tr(...events[coming.event].split('|'))
  }
  const routes=$('routes')
  const departing=b.fork&&local>=FORK_LOCK&&local<FORK_LOCK+9&&p.exit==null&&!routes.hidden&&!$('instruments').classList.contains('still')
  if(routes.hidden===(choosing||departing))routes.hidden=!(choosing||departing)
  routes.classList.toggle('depart',departing)
  if(choosing||departing){
    routes.classList.toggle('urgent',local>=FORK_LOCK-30)
    const left=branch<0
    for(const id of ['gallery','outer']){
      const button=$(id),active=(id==='gallery')===left
      if(button.ariaPressed!==String(active))button.setAttribute('aria-pressed',String(active))
      if(button.disabled!==(watch||departing))button.disabled=watch||departing
    }
    text('routeA',(left?'✓ ':'')+'← A · '+tr('Galerie','Gallery'))
    text('routeB',(!left?'✓ ':'')+'B · '+tr('Außenring','Outer ring')+' →')
    // Show both first gates during selection, before lane controls return.
    const first=b.gates[0]
    text('levelA','◆◇◇  '+tr('Niedrig','Low risk'))
    text('levelB','◆◆◆  '+tr('Hoch','High risk'))
    text('riskA',passage(first)+(power?'   ⚡ +2–5':'   '+tr('Breit','Wide')))
    const charge=passage(first.right)+(power?'   ⚡ +5–10':'')
    const reward=$('riskB')
    if(reward.dataset.charge!==charge){
      reward.dataset.charge=charge
      const boost=document.createElement('em')
      boost.textContent='  » ×2'
      boost.setAttribute('aria-label',tr('Zwei Boostfelder','Two boost pads'))
      reward.replaceChildren(charge,boost)
    }
    routePack(s,p,t,b)
    text('routeTime',departing?'✓':(Math.ceil((FORK_LOCK-local)/6)/10).toFixed(1)+' s')
  }else if(b.fork&&local<FORK_LOCK+32&&p.branch)alert=branch<0?tr('✓ A · Galerie','✓ A · Gallery'):tr('✓ B · Außenring','✓ B · Outer ring')
  else if(coming.fork&&local>=BLOCK+FORK_LOCK-180&&time>b.gates.at(-1).tick)alert=tr('Gabelung voraus  ·  A / B','Fork ahead  ·  A / B')
  if(t<s.settings.protect*60)alert=tr('Startschutz  ','Protected  ')+Math.ceil(s.settings.protect-t/60)+' s'
  if(mode!=='solo'&&t>=21000&&t<21600)alert='SUDDEN DEATH   '+Math.ceil(360-t/60)
  if(p.threat){
    const canBlock=show&&p.energy>=costs[2]
    const order=powerOrder(mode),taps=(order.indexOf(2)-order.indexOf(p.ability)+order.length)%order.length
    const counter=canBlock?(taps?key('cycle')+(taps>1?' ×'+taps:'')+' → ':'')+key('use')+tr(' Abwehr',' Block'):
      p.threat.a===4?tr('Spur wechseln','Change lane'):tr('Energieverlust','Energy drain')
    alert=abilityName(p.threat.a,tr)+'  ⚠  '+Math.max(0,(p.threat.at-t)/60).toFixed(1)+' s'+(watch?'':' · '+counter)
  }
  if(p.flash>t)alert=tr('Kontakt','Contact')+'  ×'
  if(p.exit!=null)alert=(loss?loss.age<0:fall(p.cause)&&fallProgress(p,t)<1)?tr('Absturz','Falling'):tr('Platz ','Place ')+(p.rank||live.length+1)+'  /  '+duration(p.exit)
  let cue='',tint='#fff'
  if(t<0)cue=String(Math.ceil(-t/60))
  else if(p.exit!=null)cue=cause(p)
  else if(p.threat?.a===4&&p.threat.at-t<48)cue=Math.abs(p.x-p.threat.x)>.68?'✓':p.x>0?'◀':'▶'
  else if(dt<Math.max(92,184-v*.14,leadTicks(next)+2)){
    const a=action(next.k)
    if(fall(next.k)&&!p.threat&&!(p.flash>t))alert=tr('SCHLUCHT','CHASM')+'   '+(next.end-next.start)+' m'
    if(next.hazard&&!p.threat&&!(p.flash>t)&&(!b.fork||local>=FORK_LOCK))
      alert=tr(...dangers[next.hazard].split('|'))
    if(!alert&&next.k>=13)alert=tr(...labels[next.k].split('|'))
    if(a==='J'||a==='C'){
      const jump=a==='J'
      tint=jump?'#ffda27':'#45eeff'
      cue=(jump?'▲ ':'▼ ')+(watch?(jump?tr('Sprung','Lift'):tr('Absenken','Compress')):jump?key('jump'):key('down'))+'   '+(dt>(fall(next.k)?36:29)?(dt/60).toFixed(1):tr('JETZT','NOW'))
    }else{
      cue=lanes(next.n).map(x=>next.closed.includes(x)?'×':Math.abs(x-p.x)<.45?'◆':'□').join('  ')
      tint='#ffae4d'
      if(!alert&&next.highCell&&power&&dt<=45&&dt>8&&!watch)
        alert=tr('Optional · Sprung +','Optional · Jump +')+next.cell+(dt>29?' · '+((dt-29)/60).toFixed(1)+' s':'')
    }
  }
  if(choosing||departing||shot){alert='';cue=''}
  text('warning',t>0?alert:'')
  // At speed the following gate can already demand preparation while the
  // current one is still visible. Preview it separately from the active cue.
  const after=sideGate(next.i===b.i?(b.gates[next.j+1]??coming.gates[0]):coming.gates[1],branch)
  let preview=''
  if(cue&&t>=0&&p.exit==null&&!p.threat&&untilGate(p,t,after.tick)<Math.max(112,201-v*.12,leadTicks(after)+2)){
    const a=action(after.k)
    preview=tr('Danach ','Next ')+(a==='J'?'▲':a==='C'?'▼':
      lanes(after.n).map(x=>after.closed.includes(x)?'×':'□').join(' '))
  }
  text('following',preview)
  text('prompt',cue)
  $('prompt').style.color=tint
}

