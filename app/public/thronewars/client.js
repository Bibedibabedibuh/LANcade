import {facilities,branches,researchCosts,researchTime,project,trainingTime,lineLimit,siegeLimit,ramSpeed,life,attack,reloadTime} from './military.js'
import {roles,slots,xpSteps,hire,hall} from './heroes.js'
import {gameReport,statistics} from '../ceremony.js'
import {botControls} from '../bot-controls.js'
const podium=gameReport('Throne Wars','result')
import {houses,colors,troops,marchSpeed,capacity,goods,fields,farms,loads,levels,roman,affordable,production,upgrade} from './world.js'
import {portrait,building,resource,fortress,emblem} from './art.js'
import {MapView} from './view.js'

const $=id=>document.getElementById(id)
for(const key of ['crown','helmet','pin','hourglass'])$(key).append(emblem(key))
const text=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}
const el=(tag,cls,label='')=>{
  const node=document.createElement(tag);node.className=cls;node.textContent=label;return node
}
let room,state,ws,target=-1,noticeTimer,pending=false,audio,sound=false
const counts=troops.map(()=>0),home=troops.map(()=>0)
const send=m=>{if(!room?.watch&&ws?.readyState===1)ws.send(JSON.stringify(m))}
const name=i=>room.seats[i]?.name||houses[i]
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
function notice(msg){
  clearTimeout(noticeTimer);$('notice').hidden=false;text($('notice'),msg)
  noticeTimer=setTimeout(()=>$('notice').hidden=true,2600)
}
function tone(hz,duration=.24){
  if(!audio||!sound)return
  const o=audio.createOscillator(),v=audio.createGain()
  o.type='triangle';o.frequency.value=hz;o.connect(v);v.connect(audio.destination)
  v.gain.value=.1;v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration)
  o.start();o.stop(audio.currentTime+duration)
}
$('audio').onclick=()=>{
  audio??=new AudioContext();audio.resume();sound=!sound;tone(440)
  $('audio').setAttribute('aria-pressed',String(sound));$('audio').title=sound?'Ton ausschalten':'Ton einschalten'
}
function badge(i,label,detail,tag='div'){
  const node=el(tag,tag==='button'?'target':'seat')
  node.style.setProperty('--flag',colors[i])
  node.append(el('i','flag'),el('b','name',label),el('small','',detail))
  return node
}
const tags=[]
let tab='army',selectedPost=0,enemy=-1
const siteName=i=>fields[view.sites[i].k]+(view.sites.length>4?' '+(Math.floor(i/4)+1):'')
function makeTags(){
  tags.length=0
  $('tags').replaceChildren()
  view.points.forEach((point,i)=>{
    const site=view.sites[i-room.seats.length]
    const tag=el('button',site?'tag marker':'tag')
    tag.hidden=point[0]==null
    if(site?.hidden){tags.push(tag);return}
    if(site){
      tag.append(resource(site.k))
      tag.title=siteName(i-room.seats.length)
      tag.setAttribute('aria-label',tag.title)
    }else{
      tag.style.setProperty('--flag',colors[i])
      const bar=el('div','bar');bar.append(el('i',''))
      tag.append(el('span',''),bar)
    }
    tag.onclick=()=>view.aiming?view.onOrder(...point):select(i);$('tags').append(tag);tags.push(tag)
  })
}
for(let n=2;n<=houses.length;n++)$('size').add(new Option(n+' Spieler',n))
$('size').onchange=()=>send({type:'size',count:+$('size').value})
const priceLine=cost=>cost.flatMap((v,i)=>v?[v+' '+goods[i]]:[]).join(' · ')
const stock=goods.map((label,k)=>{
  const div=el('div','')
  div.append(resource(k),el('b',''),el('small','',label))
  $('stocks').append(div)
  return div
})
const buildings=[]
for(const k of [4,0,1,2,3]){
  const btn=el('button','building')
  btn.dataset.kind=k
  btn.append(k===4?fortress(0):resource(k),el('span',''),el('small',''))
  btn.onclick=()=>send({type:'build',k})
  $('buildingList').append(btn);buildings[k]=btn
}
const buildName=k=>facilities[k]?.name??(k===5?'Heldenhalle':k===4?'Schloss':farms[k])
const facilityButtons=[8,9,6,7,10,11].map(k=>{
  const btn=el('button','facility')
  btn.dataset.kind=k
  btn.onclick=()=>send({type:'build',k})
  btn.append(el('b',''),building(0,k),el('span','',facilities[k].info),el('small',''))
  $('facilities').append(btn)
  return [k,btn]
})
const researchButtons=branches.map((label,branch)=>{
  const group=el('div','branch')
  group.append(el('h3','',label))
  $('branches').append(group)
  return researchCosts.map((cost,i)=>{
    const btn=el('button','project')
    btn.append(el('b',''),el('span',''),el('small',''))
    btn.onclick=()=>send({type:'research',branch})
    group.append(btn)
    return btn
  })
})
function development(f){
  for(const [k,btn] of facilityButtons){
    const spec=facilities[k],done=f.facilities[k],locked=spec.level>f.level+1
    const building=f.build?.k===k
    text(btn.firstChild,spec.name+(k===9?' · '+done+'/2':''))
    const status=building?'Im Bau · '+f.build.left+' s':locked?'Ab Schloss '+roman[spec.level-1]:
      !upgrade(f,k)?done?'Gebaut':'Platzlimit erreicht':priceLine(spec.cost)+' · '+spec.time+' s'
    text(btn.lastChild,status)
    btn.disabled=!f.hp||!!f.build||!upgrade(f,k)||!affordable(f.stock,spec.cost)
    btn.classList.toggle('done',!!done)
    btn.classList.toggle('current',building)
  }
  const active=f.research
  text($('study'),active?'Schreibstube · '+project(active.branch,f.tech[active.branch],room.options)[0]+' · '+active.left+' s':
    !f.level?'Schreibstube · Erste Projekte ab Schloss II':'Schreibstube · '+f.tech.reduce((a,b)=>a+b)+' von 12 erforscht')
  text($('science'),active?'Forscht · '+active.left+' s':'Forschung')
  researchButtons.forEach((list,branch)=>list.forEach((btn,i)=>{
    const [label,info]=project(branch,i,room.options)
    const done=f.tech[branch]>i,next=f.tech[branch]===i,current=next&&active?.branch===branch
    const late=branch===1&&i===3&&state.t+researchTime(i)>=room.options.duration*.9
    text(btn.firstChild,(done?'✓ ':roman[i+1]+' · ')+label)
    text(btn.children[1],info)
    const status=done?'':current?'In Arbeit · '+active.left+' s':late?'Zu spät für das Endspiel':
      f.level<=i?'Ab Schloss '+roman[i+1]:!next?'Zuerst '+project(branch,i-1,room.options)[0]:
      priceLine(researchCosts[i])+' · '+researchTime(i)+' s'
    text(btn.lastChild,status)
    btn.disabled=!f.hp||!!active||!next||late||f.level<=i||!affordable(f.stock,researchCosts[i])
    btn.classList.toggle('done',done)
    btn.classList.toggle('current',current)
  }))
}

let batch=1
for(const button of $('batch').children)button.onclick=()=>{batch=+button.textContent;refresh()}
function barracks(f,own){
  text($('barracks'),'Kaserne '+(f.facilities[8]?'II':'I'))
  for(const button of $('batch').children)button.setAttribute('aria-pressed',String(+button.textContent===batch))
  const used=own.length+f.queue.length
  const machines=own.filter(u=>troops[u[2]].siege).length+f.queue.filter(k=>troops[k].siege).length
  text($('population'),used+'/'+capacity(f))
  text($('enlist'),f.queue.length?'Kaserne · '+f.queue.length+' in Ausbildung':'Kaserne')
  const split=f.queue.length-f.second
  const next=f.second&&f.secondReady?f.queue[split]:f.queue[0]
  text($('queue'),f.queue.length?troops[next].short+' · '+Math.ceil(f.left)+' s · '+f.queue.length+' in Ausbildung':
    'Kosten in Gold / Holz / Stein / Nahrung')
  const key=[...f.ready,split,...f.queue].join('-')
  if($('waiting').dataset.key!==key){
    const box=$('waiting')
    box.dataset.key=key
    box.replaceChildren()
    const lines=[f.queue.slice(0,split),f.queue.slice(split)]
    box.hidden=!lines.some(line=>line.length>1)&&!f.second
    lines.forEach((line,lane)=>{
      if(!line.length)return
      const div=el('div','lane')
      div.append(el('b','',roman[lane]+' · '+troops[line[0]].short))
      line.forEach((k,index)=>{
        if(!index)return
        const btn=el('button','',troops[k].short+' ×')
        btn.title='Stornieren · '+priceLine(troops[k].cost)+' zurück bis zum Lagerlimit'
        btn.onclick=()=>send({type:'cancelTrain',lane,index,k,ready:f.ready[lane]})
        div.append(btn)
      })
      box.append(div)
    })
  }
  rows.forEach(({btn,stats},k)=>{
    const spec=troops[k],cost=spec.cost.map(n=>n*batch)
    const reason=f.level+1<spec.level?'Schloss '+roman[spec.level-1]:
      spec.needs&&!f.facilities[spec.needs]?facilities[spec.needs].name:
      spec.siege&&machines+batch>siegeLimit(f)?machines+'/'+siegeLimit(f)+' Geräte':
      used+batch>capacity(f)?'Platz fehlt':f.queue.length+batch>lineLimit*(f.level>=3?2:1)?'Reihe voll':''
    btn.disabled=!f.hp||!!reason||!affordable(f.stock,cost)
    text(btn.lastChild,reason||cost.join('/'))
    const info=k===5&&f.tech[0]>=3?spec.info.replace('75','90'):spec.info
    btn.title=spec.name+' · '+info+'\n'+Math.ceil(life(f,k))+' LP · '+attack(f,k)+' Schaden alle '+Number(reloadTime(f,k).toFixed(2))+' s · Reichweite '+spec.reach+
      '\n'+batch+' × '+Number(trainingTime(f,k).toFixed(1))+' s · '+priceLine(cost)+(spec.siege?'\nNur gegen Burgen · '+machines+'/'+siegeLimit(f)+' Geräte':'')
    if($('manual').open)text(stats,btn.title)
  })
}

function economy(f){
  development(f)
  stock.forEach((div,k)=>{
    text(div.children[1],f.stock[k])
    div.title=goods[k]+' · +'+Number(production(f,k).toFixed(2))+'/min'
    div.classList.toggle('full',f.stock[k]===300)
  })
  text($('construction'),f.build?buildName(f.build.k)+' im Bau · '+f.build.left+' s':'Bautrupp bereit')
  text($('court'),f.build?'Bau · '+f.build.left+' s':'Burghof')
  buildings.forEach((btn,k)=>{
    const job=upgrade(f,k)
    const level=k===4?f.level:f.farms[k]
    const next=levels[level+1]
    const benefit=k===4?(job?' · '+capacity({...f,level:level+1})+' Plätze · '+(next.shot+f.facilities[11]*3)+' Schaden · +'+(next.bonus-levels[level].bonus)+' LP':''):
      ' · '+Number(production(f,k).toFixed(2))+(job?' → '+Number((production(f,k)*(level+3)/(level+2)).toFixed(2)):'')+'/min'
    text(btn.children[1],(k===4?levels[level].name:farms[k])+' '+roman[level]+(job?' → '+(k===4?next.name+' ':'')+roman[level+1]:''))
    text(btn.lastChild,((job?priceLine(job.cost)+' · '+job.time+' s':'Höchste Stufe')+benefit).replace('.',','))
    btn.disabled=!f.hp||!!f.build||!job||!affordable(f.stock,job.cost)
    btn.classList.toggle('buildingNow',f.build?.k===k)
    btn.title=k!==4?'Hofproduktion erhöhen':level===0?'Schwerter, Bögen, Helden und Forschung':level===1?'Stall, Werkstatt und Verteidigung':level===2?'Armbrüste, Katapulte und zweite Ausbildungsreihe':'Schloss ausbauen'
  })
  const owned=state.posts.filter(p=>p.owner===room.side).length
  text($('owned'),owned+' von '+state.posts.length)
  text($('logistics'),owned+' Posten  ·  '+state.carts.filter(c=>c[1]===room.side).length+' Karren unterwegs  ·  '+f.delivered+' geliefert  ·  '+f.loot+' Beute')
  for(const [i,p] of state.posts.entries()){
    const btn=$('posts').children[i]
    if(p.hidden)continue
    const tag=tags[p.id]
    const own=p.owner===room.side,flag=colors[p.owner]||'#fff2cc'
    for(const node of [tag,btn]){
      node.classList.toggle('stale',!!p.fog)
      node.style.setProperty('--flag',flag)
      node.classList.toggle('selected',p.id===target)
      node.classList.toggle('conflict',p.contested)
    }
    text(btn.lastChild,p.fog?(p.last==null?'?':clock(p.last)):p.contested?'Kampf':own?'Du · '+p.guards:p.owner<0?'Frei':name(p.owner))
  }
}

const view=new MapView($('world'),$('mini'),tags,select,cart=>{
  const [,side,k,,,id]=cart
  const p=state.posts[id-state.forts.length]
  if(p?.owner===side)select(id)
  notice(name(side)+' · '+loads[k]+' '+goods[k]+' unterwegs')
})
view.captureError=()=>notice('Mausbindung nicht verfügbar · Bitte im Browser erlauben')
const sightLabels={open:'Offen',known:'Bekannte Karte',explore:'Erkundung'}
const sightHints={
  open:'Alle sehen das Gelände, die Orte und Einheiten. Vorräte und Befehle bleiben privat.',
  known:'Gelände und Orte sind bekannt. Feinde, Wachen und Karren siehst du nur in Reichweite.',
  explore:'Nur dein Umfeld ist bekannt. Erkundetes Land bleibt sichtbar, Feinde verschwinden im Nebel.'
}
const stale=p=>p.last==null?'Außer Sicht':'Zuletzt '+clock(p.last)
const canTarget=b=>b&&!b.hidden&&b.hp!==0
$('duration').onchange=()=>send({type:'duration',value:+$('duration').value})
$('vision').onchange=()=>send({type:'vision',value:$('vision').value})
view.onScout=(x,y)=>send({type:'scout',x,y})
function sightRoom(setup){
  $('duration').value=room.options.duration
  $('duration').disabled=!room.host
  const mode=room.options.vision
  $('vision').disabled=!room.host
  $('vision').value=mode
  text($('visionHint'),sightHints[mode])
  $('unmapped').hidden=!setup||mode!=='explore'
  $('reroll').hidden=mode==='explore'
  $('tools').hidden=setup&&mode==='explore'
  $('sight').hidden=setup||mode==='open'
  $('navHome').hidden=setup
  text($('seed'),room.seed==null?'Kesseltal · Erkundung':'Kesseltal · #'+room.seed)
}

function sightPanel(f){
  const explore=room.options.vision==='explore',alive=f.hp>0
  $('sight').hidden=!!state.order||room.options.vision==='open'
  text($('sight'),explore?state.explored.toLocaleString('de-DE')+' % erkundet':'Bekannte Karte · Nebel')
  const noEnemy=state.forts.every((b,i)=>i===room.side||!canTarget(b))
  $('noTargets').hidden=tab!=='army'||!noEnemy||!explore
  $('noPosts').hidden=selectedPost>=0
  text($('noTargets'),'Noch keine feindliche Burg entdeckt.')
  text($('noPosts'),'Noch keine Quelle entdeckt.')
  $('recon').hidden=!explore||!alive||!!state.order
  const hint=room.options.heroes?
    state.heroes.some(h=>h.side===room.side)?
      'Wähle einen Helden. Rechtsklick oder „Ziel antippen“ schickt ihn in den Nebel.':
      'Baue Schloss II und die Heldenhalle. Erkunde dann per Rechtsklick oder „Ziel antippen“ unbekanntes Land.':
    state.scout?'Späher unterwegs. Am Ziel kehrt er automatisch um.':
    state.frontier?.length?'Tippe auf ein ? am Nebelrand. Ein Späher sieht 18 Felder weit und kehrt am Ziel um.':'Alle erreichbaren Randziele erkundet.'
  text($('recon'),hint)
}

let preview=0,active,portraitSide=-1
const portraits=roles.map((spec,role)=>{
  const button=el('button','')
  button.append(portrait(0,role,true),el('span','',spec.name),el('small',''))
  button.onclick=()=>{
    choose(role)
    if(active&&matchMedia('(pointer:coarse)').matches)setAim(true)
  }
  $('portraits').append(button)
  return button
})
function setAim(on){
  view.aiming=on
  $('field').classList.toggle('aiming',on)
  text($('aim'),on?'Zielwahl abbrechen':'Ziel antippen')
}
function choose(role){
  preview=role;setAim(false)
  if(tab!=='hall')openTab('hall')
  else refresh()
}
view.onHero=h=>choose(h.role)
view.onOrder=(x,y)=>{
  if(!state||!room.options.heroes||state.order)return
  if(!active){notice('Zuerst einen eigenen Helden auswählen');return}
  send({type:'moveHero',id:active.id,x,y})
  setAim(false)
}
$('hallBuild').onclick=()=>send({type:'build',k:5})
$('hire').onclick=()=>send({type:'hire',role:preview})
$('locate').onclick=()=>{if(active)view.center(active.x,active.y)}
$('return').onclick=()=>{
  setAim(false)
  if(active)send({type:'moveHero',id:active.id,home:true})
}
$('aim').onclick=()=>setAim(!view.aiming)
for(const key of ['heroes','magic'])$(key).onclick=()=>send({type:'rules',key,value:!room.options[key]})

function heroRoom(setup){
  view.side=room.side
  const {heroes,magic}=room.options
  for(const key of ['heroes','magic']){
    const on=room.options[key]
    $(key).setAttribute('aria-pressed',String(on))
    text($(key),(key==='heroes'?'Helden':'Magie')+(on?' an':' aus'))
    $(key).disabled=!room.host
  }
  $('magic').hidden=!heroes
  $('hall').hidden=!heroes
  $('tabs').classList.toggle('noHeroes',!heroes)
  if(setup){
    active=null;preview=0;view.selected=null;setAim(false)
    $('escort').replaceChildren();delete $('escort').dataset.key
  }
  portraits.forEach((button,k)=>{
    button.hidden=!!roles[k].magic&&!magic
    if(portraitSide!==room.side)button.firstChild.replaceWith(portrait(room.side,k,true))
  })
  portraitSide=room.side
}

function heroPanel(f){
  const me=room.side
  const own=state.heroes.filter(h=>h.side===me&&h.role<8)
  const max=slots(f.level),used=own.length+Number(!!f.recruit)
  active=own.find(h=>h.role===preview)
  view.selected=active?.id
  if(!active)setAim(false)
  const [x,y]=view.bases[me]
  const escorts=own.filter(h=>!h.goal&&!h.escort&&!h.fighting&&Math.hypot(x-h.x,y-h.y)<=6)
  const list=$('escort'),key=escorts.map(h=>h.id).join('-')
  list.hidden=!escorts.length
  if(list.dataset.key!==key){
    const value=list.value
    list.replaceChildren(new Option('Ohne Heldenbegleitung',''))
    for(const h of escorts)list.add(new Option('Begleitung · '+roles[h.role].name,h.id))
    list.value=escorts.some(h=>String(h.id)===value)?value:''
    list.dataset.key=key
  }
  const building=f.build?.k===5
  text($('slots'),f.level?used+' / '+max+' belegt':'Ab Schloss II')
  $('hallBuild').hidden=f.hall
  $('hallBuild').disabled=!f.hp||!f.level||!!f.build||!affordable(f.stock,hall.cost)
  text($('hallBuild'),building?'Halle im Bau · '+f.build.left+' s':!f.level?'Zuerst im Burghof Schloss II bauen':
    f.build?'Bautrupp belegt · '+f.build.left+' s':'Halle bauen · '+priceLine(hall.cost)+' · '+hall.time+' s')
  text($('hall'),f.recruit?'Ruf · '+f.recruit.left+' s':'Helden')
  for(const [k,btn] of portraits.entries()){
    const h=own.find(v=>v.role===k),locked=roles[k].level>f.level+1
    btn.setAttribute('aria-pressed',String(k===preview))
    btn.classList.toggle('locked',locked||!!f.revive[k])
    btn.classList.toggle('active',!!h)
    text(btn.lastChild,h?'Stufe '+h.level:f.recruit?.role===k?f.recruit.left+' s':f.revive[k]?f.revive[k]+' s':locked?'Burg '+roman[roles[k].level-1]:used>=max?'Belegt':'Bereit')
  }
  const spec=roles[preview],h=active
  text($('heroName'),spec.name+' · '+spec.title)
  text($('ability'),spec.info)
  $('heroOrders').hidden=!h
  $('hire').hidden=!!h||!f.hall
  if(h){
    const status=h.goal?'Unterwegs':h.escort?'Begleitet Heer':h.fighting?'Kämpft':h.role===5&&f.bonusGood>=0?'Fördert '+goods[f.bonusGood]:'Hält Position'
    text($('condition'),h.hp+'/'+h.max+' LP · '+h.xp+(xpSteps[h.level]?'/'+xpSteps[h.level]:'')+' EP · '+status+(h.ready?' · '+h.ready+' s':''))
  }else{
    const locked=spec.level>f.level+1
    text($('condition'),spec.hp+' LP · Schloss '+roman[spec.level-1]+' · '+hire.time+' s Ausbildung')
    $('hire').disabled=!f.hp||locked||!!f.recruit||!!f.revive[preview]||used>=max||!affordable(f.stock,hire.cost)
    text($('hire'),locked?'Schloss '+roman[spec.level-1]+' benötigt':f.revive[preview]?'Erneut in '+f.revive[preview]+' s':
      f.recruit?roles[f.recruit.role].name+' · '+f.recruit.left+' s':used>=max?'Alle Plätze belegt':'Anwerben · '+priceLine(hire.cost))
  }
}

const keys=parent.PARTY?.keys
window.onkeydown=e=>{
  if(e.code==='Escape'){setAim(false);toggleTargets(false)}
  if((e.ctrlKey&&!e.code.startsWith('Control'))||e.altKey||e.metaKey)return
  const key=keys?.action('thronewars',e.code)
  if(!key||!room||e.target.matches('input,textarea,select')||e.target.isContentEditable)return
  if(e.code==='Space'&&document.activeElement?.matches('button:focus-visible'))return
  e.preventDefault()
  if(key==='home')view.focus(room.side)
  else if(key==='fit')view.toggleOverview()
  else if(key==='zoomIn')view.scale(1.3)
  else if(key==='zoomOut')view.scale(1/1.3)
  else view.keys.add(key)
}
window.onkeyup=e=>view.keys.delete(keys?.action('thronewars',e.code))
window.onblur=()=>view.keys.clear()
function keyHints(){
  view.keys.clear()
  for(const [id,action,label] of [['navHome','home','Eigene Burg'],['fit','fit','Kartenübersicht'],['in','zoomIn','Vergrößern'],['out','zoomOut','Verkleinern']]){
    $(id).title=label+' · '+keys.label('thronewars',action)
  }
}
window.addEventListener('lancade-keys',keyHints)
keyHints()
$('in').onclick=()=>view.scale(1.3)
$('out').onclick=()=>view.scale(1/1.3)
$('fit').onclick=()=>view.toggleOverview()
$('navHome').onclick=$('home').onclick=()=>view.focus(room.side)
$('speed').onclick=()=>send({type:'speed',speed:3-room.speed})
$('reroll').onclick=()=>send({type:'map'})
$('start').onclick=()=>send({type:'start'})

$('reset').onclick=()=>{
  if(!$('cancel').hidden){send({type:'reset'});return}
  $('cancel').hidden=false;text($('reset'),'Runde beenden')
}
$('cancel').onclick=()=>{$('cancel').hidden=true;text($('reset'),'Zur Aufstellung')}
function toggleTargets(open){
  $('targets').hidden=!open
  $('chooseTarget').setAttribute('aria-expanded',String(open))
}
$('chooseTarget').onclick=()=>toggleTargets($('targets').hidden)
$('enlist').onclick=()=>openTab('train')
$('toArmy').onclick=()=>openTab('army')
function openTab(next){
  setAim(false)
  toggleTargets(false)
  if(!['train','army'].includes(tab)||!['train','army'].includes(next))counts.fill(0)
  tab=next
  text($('panelTitle'),{army:'Heer',hall:'Helden',supplies:'Quellen',court:'Burghof',science:'Forschung',train:'Kaserne'}[tab])
  $('recruitLink').hidden=tab!=='army'
  $('logistics').hidden=tab!=='supplies'
  $('battle').dataset.page=tab
  $('academy').hidden=tab!=='hall'
  for(const key of ['army','court','supplies','hall','science'])$(key).setAttribute('aria-pressed',String(tab===key||key==='army'&&tab==='train'))
  $('recruit').hidden=tab!=='train'
  $('buildings').hidden=tab!=='court'
  $('research').hidden=tab!=='science'
  $('sources').hidden=tab!=='supplies'
  target=tab==='army'?enemy:tab==='supplies'?room.seats.length+selectedPost:-1
  $('scrollPanel').scrollTop=0
  refresh()
}
for(const key of ['army','court','supplies','hall','science'])$(key).onclick=()=>openTab(key)
function select(i){
  toggleTargets(false)
  if(view.points[i]?.[0]==null)return
  if(!state||i===room.side){view.focus(i);return}
  if(view.overview)view.focus(i)
  if(i>=state.forts.length){
    selectedPost=i-state.forts.length
    if(tab!=='supplies')openTab('supplies')
    target=i
    counts.fill(0)
    if(state.posts[selectedPost].owner!==room.side)preset(.5)
  }else{
    if(!canTarget(state.forts[i])){view.focus(i);return}
    enemy=i
    if(tab!=='army')openTab('army')
    target=i
    if(!counts.some(Boolean))preset(.5)
  }
  refresh()
  const list=$(tab==='supplies'?'posts':'targets'),item=list.querySelector('.selected')
  if(item)list.scrollTop+=item.getBoundingClientRect().top-list.getBoundingClientRect().top-(list.clientHeight-item.offsetHeight)/2
  if(matchMedia('(max-width:760px) and (orientation:portrait)').matches){
    const button=$('plan').hidden?$('recall'):$('march')
    button.scrollIntoView({block:'nearest'})
  }
}
function preset(part){
  let left=tab==='supplies'?(part===1?8:4):Infinity
  home.forEach((v,i)=>{counts[i]=tab==='supplies'&&troops[i].siege?0:Math.min(left,Math.ceil(v*part));left-=counts[i]})
  refresh()
}
$('half').onclick=()=>preset(.5)
$('all').onclick=()=>preset(1)
function dispatch(raid){
  if(pending||$('march').disabled)return
  send({type:'march',to:target,counts,raid,hero:+$('escort').value||undefined})
  pending=true;refresh()
}
$('march').onclick=()=>dispatch(false)
$('raid').onclick=()=>dispatch(true)
$('recall').onclick=()=>send({type:'recall',to:target})

const rows=troops.map((spec,k)=>{
  const btn=el('button','')
  btn.onclick=()=>send({type:'train',k,amount:batch})
  btn.dataset.unit=k
  btn.setAttribute('aria-label',spec.name+' ausbilden')
  $('train').append(btn)
  const row=el('div',''),minus=el('button','','−'),plus=el('button','','+'),qty=el('output','')
  for(const [b,d] of [[minus,-1],[plus,1]]){
    b.setAttribute('aria-label',spec.name+(d>0?' hinzufügen':' abziehen'))
    b.onclick=()=>{counts[k]+=d;refresh()}
  }
  const portraitFrame=el('div','portrait')
  row.append(portraitFrame,el('b','',spec.short),el('small',''),minus,qty,plus)
  $('counts').append(row)
  const stats=el('div','')
  return {btn,minus,plus,qty,stats,portraitFrame}
})

for(const k of [0,3,4,1,2,5,6,7]){
  $('train').append(rows[k].btn)
  $('counts').append(rows[k].qty.parentNode)
  $('unitStats').append(rows[k].stats)
}
function roomView(){
  const setup=room.phase==='setup'
  document.body.classList.toggle('setup',setup)
  const size=room.seats.length
  view.load(room.seed,size,setup,room.round)
  makeTags()
  heroRoom(setup)
  text($('title'),size+' Burgen')
  $('size').hidden=!room.host
  $('size').value=String(size)
  const humans=room.seats.filter(Boolean).length
  for(const opt of $('size').options)opt.disabled=+opt.value<humans
  if(setup)botControls($('botControls'),{host:room.host,count:size-humans,limit:houses.length-humans,min:humans===1?1:0,
    onChange:action=>send({type:'bot',action})})
  $('seats').classList.toggle('many',size>5)
  if(setup){
    batch=1;$('manual').open=false;state=null;view.update(null);target=enemy=-1;selectedPost=0;tab='army';pending=false;counts.fill(0)
    podium.stop();$('notice').hidden=true;$('cancel').click()
    view.fit()
  }
  $('setup').hidden=!setup;$('battle').hidden=setup
  $('admin').hidden=!room.host;$('controls').hidden=setup||!room.host
  sightRoom(setup)
  text($('speed'),'Tempo '+room.speed+'×')
  text($('guide'),room.host?'Bots übernehmen beim Start freie Plätze.':'Warte auf den Host')
  if(setup)text($('timer'),'')
  const me=room.side
  $('seats').replaceChildren();$('targets').replaceChildren();$('posts').replaceChildren()
  tags.slice(0,size).forEach((tag,i)=>{
    const label=name(i)
    tag.dataset.number=i+1
    tag.title=label
    text(tag.firstChild,label+(me===i?' · Du':''))
    tag.lastChild.hidden=setup;tag.classList.remove('selected')
    const seat=badge(i,label,me===i?'Du':room.seats[i]?'Online':'Bot')
    parent.PARTY.portrait(seat.children[1],room.seats[i]?.id)
    $('seats').append(seat)
    if(i===me)return
    const btn=badge(i,label,'','button')
    parent.PARTY.portrait(btn.children[1],room.seats[i]?.id)
    btn.hidden=!view.bases[i].length
    if(size>4)btn.children[1].dataset.number=(i+1)+' · '
    btn.dataset.side=i;btn.onclick=()=>{view.focus(i);select(i)};$('targets').append(btn)
  })
  view.sites.forEach((p,i)=>{
    if(p.hidden){
      const empty=el('span','');empty.hidden=true;$('posts').append(empty);return
    }
    const btn=badge(0,siteName(i),'','button')
    btn.className='target source';btn.firstChild.replaceWith(resource(p.k))
    btn.onclick=()=>{view.focus(i+size);select(i+size)};$('posts').append(btn)
  })
  buildings[4].firstChild.replaceWith(fortress(me))
  for(const [k,btn] of facilityButtons)btn.children[1].replaceWith(building(me,k))
  rows.forEach(({btn,portraitFrame},k)=>{
    btn.replaceChildren(portrait(me,k),el('span','',troops[k].short),el('small','',priceLine(troops[k].cost)))
    portraitFrame.replaceChildren(portrait(me,k))
  })
  $('home').style.setProperty('--flag',colors[me])
  $('home').replaceChildren(el('i','flag'),el('b','name',name(me)),el('b',''))
  if(!setup&&!state)openTab('army')
}
function refresh(){
  if(!room||!state)return
  const me=room.side,f=state.forts[me]
  if(!canTarget(state.forts[enemy]))enemy=state.forts.findIndex((b,i)=>i!==me&&canTarget(b))
  if(!state.posts[selectedPost]||state.posts[selectedPost].hidden)selectedPost=state.posts.findIndex(p=>!p.hidden)
  if(tab==='supplies')target=selectedPost<0?-1:state.forts.length+selectedPost
  sightPanel(f)
  if(tab==='army')target=enemy
  economy(f)
  if(room.options.heroes)heroPanel(f)
  const own=state.units.filter(u=>u[1]===me)
  text($('timer'),clock(Math.ceil(room.options.duration-state.t)))
  text($('rate'),room.speed===1?'':room.speed+'×')
  tags.slice(0,state.forts.length).forEach((tag,i)=>{
    tag.classList.toggle('selected',i===target)
    const b=state.forts[i]
    tag.lastChild.hidden=b.hidden||!!b.fog
    if(!tag.lastChild.hidden)tag.lastChild.firstChild.style.width=b.hp/b.max*100+'%'
    tag.style.opacity=b.hp?'1':'.72'
    tag.title=name(i)+(b.fog?' · '+stale(b):'')
  })
  text($('home').children[1],name(me)+' · '+roman[f.level])
  text($('home').lastChild,(f.alarm?'⚔ ':'')+f.hp+' / '+f.max)
  $('home').classList.toggle('alarm',f.alarm)
  barracks(f,own)
  for(const btn of $('targets').children){
    const i=+btn.dataset.side,b=state.forts[i]
    btn.hidden=!!b.hidden
    if(b.hidden)continue
    btn.disabled=b.hp===0
    btn.classList.toggle('stale',!!b.fog)
    btn.classList.toggle('selected',target===i)
    const inbound=state.inbound[i]
    text(btn.lastChild,b.hp===0?'Gefallen':(inbound?'⚔ '+inbound+' · ':'')+(b.fog?stale(b):b.hp+' LP'))
  }
  const post=tab==='supplies'?state.posts[selectedPost]:null
  const guarded=post?.owner===me
  const onWay=post&&own.some(u=>u[6]===target)
  $('postInfo').hidden=!post
  $('recall').hidden=!guarded
  if(post){
    text($('postInfo'),siteName(selectedPost)+' · '+loads[post.k]+' '+goods[post.k]+' je 20 s · '+
      (post.fog?stale(post):post.contested?'Kampf · Förderung ruht':post.owner<0?'Unbesetzt':post.guards+(post.guards===1?' Wache':' Wachen')+' · Abfahrt in '+post.left+' s'))
    $('recall').disabled=!f.hp||post.contested
  }
  rows.forEach(({minus,plus,qty},k)=>{
    home[k]=own.filter(u=>u[2]===k&&u[6]===-1).length
    counts[k]=Math.min(home[k],Math.max(0,counts[k]))
    text(qty,counts[k])
    text(qty.parentNode.children[2],home[k]+' bereit')
    qty.parentNode.hidden=!home[k]||!!post&&!!troops[k].siege
    if(post&&troops[k].siege)counts[k]=0
    minus.disabled=!counts[k];plus.disabled=counts[k]>=home[k]||(post&&counts.reduce((a,b)=>a+b)>=8)
  })
  const total=counts.reduce((a,b)=>a+b,0),guard=home.reduce((a,b)=>a+b,0)-total
  const speed=Math.min(...troops.map((spec,k)=>counts[k]?(k===5?ramSpeed(f):spec.speed):Infinity))
  const length=room.lengths?.[target]??view.fog?.preview(view.bases[me],view.points[target])?.length
  const eta=total&&length?clock(Math.ceil(length/marchSpeed(speed,!post))):'–'
  text($('eta'),eta)
  $('journey').title='Geschätzte Marschzeit in Spielminuten und Sekunden, ohne Gefechte.'
  $('chooseTarget').hidden=!!post
  text($('destination'),enemy>=0?name(enemy):'Unbekannt')
  text($('guard'),guard?'Wache · '+guard:'Keine Restwache')
  $('guard').classList.toggle('warning',!guard)
  $('reserve').hidden=home.some(Boolean)
  text($('reserve'),'Keine Einheiten im Burghof')
  text($('half'),post?'Bis 4':'Hälfte');text($('all'),post?'Bis 8':'Alle')
  $('march').disabled=pending||!total||!f.hp||target===-1||f.alarm||onWay
  text($('march'),f.alarm?'Tor unter Angriff':onWay?'Expedition unterwegs':post?'Besetzen':'Ausmarsch')
  $('march').title=!total?'Wähle deine Truppen':total+' Einheiten · '+(post?siteName(selectedPost):name(target))
  $('raid').hidden=!post||post.fog||post.owner<0||guarded
  $('raid').disabled=$('march').disabled
  $('raid').title='Die Truppe wartet bis zu 34 s auf dem Lieferweg und bringt die halbe Ladung zurück.'
  $('raidHint').hidden=$('raid').hidden
  if(!$('raid').hidden)text($('raidHint'),room.seed==null?'Hinterhalt auf dem Lieferweg · Nur erkundete Wege sind in der Vorschau sichtbar.':'Hinterhalt auf der türkisen Route · Bis zu 34 s warten, halbe Ladung heimbringen.')
  $('defeat').hidden=!!f.hp
  text($('defeat'),room.options.vision==='open'?'Deine Burg ist gefallen. Du kannst die Schlacht weiter verfolgen.':'Deine Burg ist gefallen. Am Ende wird die ganze Karte aufgedeckt.')
  $('plan').hidden=!f.hp||target===-1||!['army','supplies'].includes(tab)||guarded

  if(state.order){
    const rows=state.order.map((id,n)=>{
      const fort=state.forts[id]
      return {id,partyId:room.seats[id]?.id,name:name(id),rank:state.places[n],own:id===me,
        detail:fort.hp+' LP · '+fort.damage+' Burgschaden',values:[fort.stock[0],fort.damage,fort.hp]}
    })
    podium.present({rows,host:room.host,report:state.report,send,again:room.host&&(()=>send({type:'reset'})),
      stats:box=>box.append(statistics(['Platz','Burg','Gold','Geliefert','Beute','Schaden','Burg-LP'],rows.map(r=>{
        const f=state.forts[r.id]
        return {values:[r.rank,r.name,f.stock[0],f.delivered,f.loot,f.damage,f.hp]}
      }))),
      columns:['Gold','Schaden','Burg-LP'],meta:'Kesseltal · '+clock(Math.floor(state.t)),
      description:'Bei Zeitablauf zählen die verbliebenen Lebenspunkte, dann der Burgschaden. Gefallene Burgen werden nach ihrer Überlebenszeit gewertet.'})
  }
}
function connect(){
  if(!parent.PARTY)return location.replace('/?spiel=thronewars')
  ws=parent.PARTY.gameSocket(window)
  ws.onclose=e=>{
    if(e.code>=4000&&e.code<=4004){notice(e.reason||'Verbindung beendet');return}
    notice('Verbindung wird wiederhergestellt …');setTimeout(connect,1000)
  }
  ws.onmessage=e=>{
    const m=JSON.parse(e.data)
    if(m.type==='error'){pending=false;notice(m.message);refresh()}
    if(m.type==='room'){room=m;pending=false;$('battle').inert=!!room.watch;roomView()}
    if(m.type!=='state'||!room)return
    if(!state)tone(220)
    if(m.forts[room.side].alarm&&!state?.forts[room.side].alarm){tone(190,.5);notice('Feinde am eigenen Tor!')}
    const old=state
    state=m
    if(view.update(m))roomView()
    if(!old&&!m.order&&tab==='army'){
      refresh()
      if(enemy>=0)preset(.5)
    }
    if(!m.order&&m.forts[room.side].hp){
      const enemy=m.inbound.findIndex((count,i)=>count&&!old?.inbound[i])
      if(enemy>=0){tone(190);notice('Angreifer von '+name(enemy)+' gesichtet!')}
      if(old&&m.posts.some((p,i)=>!p.hidden&&old.posts[i]?.hidden))notice('Neue Rohstoffquelle entdeckt')
      if(old&&m.forts.some((b,i)=>!b.hidden&&old.forts[i]?.hidden))notice('Feindliche Burg entdeckt')
    }
    for(const [kind,i,to,n] of m.events){
      if(kind==='march'&&i===room.side){
        counts.fill(0);pending=false;tone(330);notice(n+' Einheiten unterwegs zu '+(to>=room.seats.length?siteName(to-room.seats.length):name(to)))
      }
      else if(kind==='scout')notice('Späher unterwegs')
      else if(kind==='survey')notice('Erkundungsziel erreicht · Rückkehr')
      else if(kind==='hero'&&i===room.side){preview=to;notice(roles[to].name+' ist bereit · Rechtsklick zum Bewegen');tone(554)}
      else if(kind==='move'&&i===room.side)tone(370,.12)
      else if(kind==='lost'&&i===room.side)notice(roles[to].name+' ist gefallen · 60 s Wartezeit')
      else if(kind==='level'&&i===room.side)notice(roles[to].name+' erreicht Stufe '+n)
      else if(kind==='built'&&i===room.side)notice(buildName(to)+' ausgebaut')
      else if(kind==='researched'&&i===room.side){notice(project(to,n,room.options)[0]+' erforscht');tone(625)}
      else if(kind==='flag'&&(i===room.side||n===room.side))notice(siteName(to-room.seats.length)+(i===room.side?' besetzt':' verloren'))
      else if(kind==='blocked'&&i===room.side)notice('Rückruf gescheitert · Wache im Kampf')
      else if(kind==='raid'&&i===room.side)notice(goods[n]+' erbeutet · Rückkehr abwarten')
      else if(kind==='raid'&&to===room.side)notice(name(i)+' hat deinen Karren überfallen!')
      else if((kind==='delivery'||kind==='loot')&&i===room.side)notice((kind==='loot'?'Beute':'Lieferung')+' · +'+n+' '+goods[to])
      else if(kind==='fall'){tone(105,.65);notice(name(i)+' ist gefallen')}
    }
    refresh()
  }
}
function draw(ms){
  const post=state?.posts[target-room.seats.length]
  const to=view.points[target],home=view.bases?.[room?.side]
  const march=state&&post?.owner!==room.side?(room.routes?.[target]??view.fog?.preview(home,to)?.points):null
  const supply=post&&post.owner>=0?(room.roads?.[target-room.seats.length]?.[post.owner]??
    view.fog?.preview(to,view.bases[post.owner])?.points):null
  view.draw(ms,march,target,supply)
  if($('fit').ariaPressed!==String(!!view.overview))$('fit').ariaPressed=String(!!view.overview)
  $('overviewHint').hidden=!state||!view.overview||!!state.order
  requestAnimationFrame(draw)
}
connect();requestAnimationFrame(draw)
