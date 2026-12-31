import {buildings,units,buildCost,baseYield,buildSeconds,limits,choices,training,unlocked} from './rules.js'
import {occupied,sum} from './expedition.js'
import {busySlots,width} from './defense.js'
import {tips} from './coach.js'
import {icon,levelArt} from './art.js'
import {stock,units as portraits} from './catalog.js'

const groups=[[1,2,3,20,22,14,12,13],[19,4,5,6,7,10,11],[16,17,8,9,18,15,21,23]]
const image=name=>{
 const img=new Image()
 img.draggable=false;img.alt='';img.src=new URL('ui/'+name+'.png',import.meta.url)
 return img
}
const normalized=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')

// Keep search, scroll and held controls alive across host snapshots.
export function workshop({$,el,button,tr,act,build,home,world,guard,dragPlan}){
 const book=$('book'),panel=$('panel'),caption=$('caption')
 let mode,grid,toolbar,ribbon,search,sort,status,alert,filters,readyButton,armyButton
 let category=0,available=false,quantity=5,inspect,confirm,context
 const cards=new Map(),jobs=new Map()
 function control(label,fn,cls=''){
  const b=button(label,fn,cls)
  b.type='button'
  return b
 }
 function resource(amount,i,low){
  const node=el('span','',low?'lack':'')
  node.title=tr(['Gold','Holz|Timber','Brot|Bread'][i])
  node.append(icon(stock[i]),String(amount))
  return node
 }
 function price(gold,other,p,army){
  const node=el('span','','price')
  node.append(resource(gold,0,gold>p.gold),resource(other,army?2:1,other>(army?p.food:p.wood)))
  return node
 }
 function show(modeName,s,p){
  if(context?.s.round!==s.round){
   category=0;available=false;quantity=5;mode=undefined
  }
  context={s,p}
  if(mode!==modeName){
   mode=modeName;cards.clear();jobs.clear();inspect=confirm=null
   book.dataset.sheet=mode||''
   if(!mode){panel.replaceChildren();return}
   const army=mode==='army'
   const close=control('',home,'dismiss')
   close.ariaLabel=tr('Schließen|Close');close.append(image('close'))
   status=el('span','','capacity')
   alert=control(tr('⚔ Verteidigen|⚔ Defend'),guard,'danger')
   const title=el('strong',tr(army?'Truppen ausbilden|Train troops':'Gebäude|Buildings'))
   caption.replaceChildren(title,status,alert,close)
   toolbar=el('div','','tools')
   ribbon=el('div','','queue')
   grid=el('div','','roster')
   panel.replaceChildren(toolbar,ribbon,grid)
   filters=[]
   if(army){
    toolbar.append(el('b',tr('Pro Auftrag|Batch size')))
    for(const n of [1,3,5,10,null]){
     const b=control(n?'×'+n:tr('Max.|Fill'),()=>{quantity=n;paint()})
     filters.push(b);toolbar.append(b)
    }
    armyButton=control(tr('Weltkarte|World map'),world,'go-map')
    toolbar.append(armyButton)
   }else{
    ribbon.hidden=true
    for(const [i,name] of ['Alle|All','Ertrag|Resources','Heer|Army','Schutz|Defence'].entries()){
     const b=control(tr(name),()=>{category=i;inspect=null;grid.scrollTop=0;paint()})
     b.prepend(image(['all','resources','army','defenses'][i]))
     filters.push(b);toolbar.append(b)
    }
    search=el('input');search.type='search';search.placeholder=tr('Suchen …|Search …')
    search.ariaLabel=tr('Gebäude suchen|Search buildings');search.oninput=()=>{grid.scrollTop=0;paint()}
    sort=el('select');sort.ariaLabel=tr('Sortierung|Sort order')
    for(const n of ['Empfohlen|Suggested','Kosten|Cost','Bauzeit|Build time'])sort.add(new Option(tr(n)))
    sort.onchange=()=>paint()
    readyButton=control(tr('Baubar|Ready'),()=>{available=!available;paint()})
    toolbar.append(search,sort,readyButton)
   }
  }
  if(mode)paint()
 }
 function paint(){
  const {s,p}=context,army=mode==='army'
  const {slots,cap}=limits(p,s.speed),busy=busySlots(p),used=occupied(s,p)
  alert.hidden=!s.groups.some(u=>u.to===p.i&&!u.assist&&!u.back)
  status.replaceChildren(army?icon(portraits[0]):image('menu-builder'),army?used+' / '+cap:busy+' / '+slots)
  status.title=tr(army?'Belegte Truppenplätze|Troop housing used':'Beschäftigte Baumeister|Busy builders')
  const active=army?[1,3,5,10,null].indexOf(quantity):category
  filters.forEach((b,i)=>b.ariaPressed=String(i===active))
  if(army){
   armyButton.disabled=!sum(p.reserve)
   queue(p,s.t)
  }else readyButton.ariaPressed=String(available)
  const list=army?troops(p,s,used):shop(p,s,busy>=slots)
  book.classList.toggle('compact',army&&list.length<=2)
  const keep=new Set(list.map(q=>q.k))
  for(const [k,item] of cards)if(!keep.has(k)){item.node.remove();cards.delete(k)}
  grid.querySelector('.empty')?.remove()
  for(const [i,item] of list.entries()){
   const key=JSON.stringify(item)+[p.gold<item.gold,army?p.food<item.food:p.wood<item.wood].join()
   let old=cards.get(item.k)
   if(old?.key!==key){
    const focus=old?.node.contains(document.activeElement)?document.activeElement.className:null
    const node=army?troopCard(item,p):shopCard(item,p)
    old?.node.replaceWith(node)
    if(focus!=null)Array.from(node.querySelectorAll('button')).find(b=>b.className===focus)?.focus({preventScroll:true})
    old={key,node};cards.set(item.k,old)
   }
   if(grid.children[i]!==old.node)grid.insertBefore(old.node,grid.children[i]??null)
  }
  if(!list.length)grid.append(el('div',tr('Kein passendes Gebäude. Ändere die Filter oder schalte weitere Baupläne frei.|No buildings match. Change filters or unlock more plans.'),'empty'))
  const selected=inspect!=null&&keep.has(inspect)
  $('quick').textContent=army?tr('Daheim |Home ')+sum(p.reserve)+'   ·   '+tr('Ausbildung |Training ')+sum(p.queue.map(q=>q.n))+'   ·   '+tr('Unterwegs |Away ')+sum(s.groups.filter(u=>u.i===p.i).map(u=>u.n)):
   selected?tr(buildings[inspect][0])+'   ·   '+tr(tips.build[inspect]):
   tr('★ Bringt dich weiter. Gebäude antippen oder ins Dorf ziehen und den Bauplatz bestätigen.|★ Advances your village. Tap or drag a building into the village, then confirm its position.')
 }
 function shop(p,s,busy){
  const plans=choices(p),query=normalized(search.value)
  const list=[]
  for(const k of category?groups[category-1]:groups.flat()){
   const d=buildings[k]
   if(!unlocked(p,'build',k)||!normalized(tr(d[0])).includes(query))continue
   const count=p.base.filter(b=>b.k===k).length
   const [gold,wood]=buildCost(p,k)
   const reason=count>=d[5]?'Limit':busy?'Beschäftigt|Busy':p.gold<gold?'Gold fehlt|Need gold':p.wood<wood?'Holz fehlt|Need wood':''
   if(available&&reason)continue
   list.push({k,count,gold,wood,reason,time:Math.ceil(buildSeconds(s.speed,k)),plan:plans.includes(k)&&!count})
  }
  return list.sort((a,b)=>sort.selectedIndex===1?a.gold+a.wood-b.gold-b.wood:sort.selectedIndex===2?a.time-b.time:
   +b.plan-+a.plan||+!!a.reason-+!!b.reason)
 }
 function shopCard({k,count,gold,wood,time,plan,reason},p){
  const card=el('article','','shop-card'),d=buildings[k]
  card.dataset.kind=k
  const select=control('',()=>build(k,false,true),'purchase')
  select.disabled=!!reason
  select.onpointerdown=e=>{
   // Touch keeps native vertical scrolling. Tapping the card always opens
   // the same two-step placement as dragging with a mouse.
   if(e.pointerType==='touch'||e.button||select.disabled)return
   select.setPointerCapture(e.pointerId)
   select.onpointermove=v=>{
    if(!v.buttons||Math.hypot(v.clientX-e.clientX,v.clientY-e.clientY)<9)return
    select.onpointermove=null
    dragPlan(k,v)
   }
   select.onlostpointercapture=()=>select.onpointermove=null
  }
  const size=width(k),name=tr(d[0])
  select.ariaLabel=name+' · '+gold+' Gold · '+wood+tr(' Holz| timber')+' · '+time+' s'
  select.title=size+' × '+size+' · '+tr(tips.build[k])
  const meta=el('span','','meta')
  meta.append(image('clock'),time+' s · '+size+'×'+size,el('b',count+'/'+d[5]))
  const cost=price(gold,wood,p,false)
  if(reason)cost.classList.add('unavailable')
  const body=el('span','','model')
  body.append(icon(levelArt(k)))
  const yieldText=k<=3?' · +'+Math.round(60*baseYield(context.s.speed,k,1))+'/min':''
  const note=el('span',reason?tr(reason):tr(d[6])+yieldText,'purpose')
  if(reason)note.classList.add('reason')
  select.append(el('strong',name),body,note,meta,cost)
  if(plan)body.append(el('b','★','star'))
  const info=control('',()=>{inspect=inspect===k?null:k;paint()},'details')
  info.append(image('info'));info.ariaLabel=tr('Info zu |About ')+name
  info.title=size+' × '+size+' · '+tr(tips.build[k])
  card.append(select,info)
  return card
 }
 function troops(p,s,used){
  const list=[]
  for(const k of units.keys())if(unlocked(p,'unit',k)){
   const q=training(p,s.speed,k,quantity,used)
   const missing=!p.base.some(b=>b.k===q.facility)
   list.push({k,n:q.n,tech:p.tech.slice(0,2),ready:p.reserve[k],duration:q.duration,gold:q.gold,food:q.food,reason:q.reason,missing})
  }
  return list
 }
 function troopCard({k,n,ready,duration,gold,food,reason,missing},p){
  const [name,req,,,,hp,damage,range,speed]=units[k]
  const card=el('article','','recruit')
  card.dataset.kind=k
  const hire=control('',()=>missing?build(req,false,true):act('train',{k,n,fill:quantity==null}),'tile hire')
  hire.disabled=!!reason&&!missing
  const face=el('span','','portrait')
  face.append(icon(portraits[k]),el('b','×'+ready))
  const text=el('span','','troop-copy')
  const slots=units[k][9],interval=units[k][10]
  const amount=Math.round(damage*(k===9?1:1+p.tech[0]*.12)/interval)
  const space=slots+' '+tr(slots===1?'Platz|slot':'Plätze|slots')
  const stats=el('small','♥ '+Math.round(hp*(1+p.tech[1]*.12))+'  '+(k===9?'✚ ':'⚔ ')+amount+'/s  ·  '+space)
  stats.title=tr('Lebenspunkte mit Rüstung, Schaden oder Heilung je Sekunde und Platzbedarf je Einheit|Health with armour, damage or healing per second, and housing per unit')
  const num=v=>String(v).replace('.',tr(',|.'))
  const tempo=num(speed)+tr(' Felder/s · Reichweite | tiles/s · Range ')+num(range)
  const cadence=k===5?num(interval)+tr(' s bis zur Sprengung| s to detonate'):
   (k===9?tr('Heilung alle |Heal every '):k===7?tr('Dreiersalve alle |Volley of 3 every '):tr('Angriff alle |Attack every '))+num(interval)+' s'
  const rates=el('small',tempo+'\n'+cadence,'combat-rates')
  text.append(el('strong',tr(name)),stats,rates,el('em',tr(tips.unit[k])))
  const footer=el('span','','enlist')
  const reasons={facility:'Gebäude in Arbeit|Facility busy',queue:'Warteschlange voll|Queue full',capacity:'Zu wenig Platz|No room',food:'Brot fehlt|Need bread',gold:'Gold fehlt|Need gold'}
  const label=missing?tr(buildings[req][0])+tr(' bauen| · Build'):reason?tr(reasons[reason]):'+'+n
  hire.ariaLabel=tr(name)+' · '+label+' · '+space
  footer.append(el('b',!reason&&slots>1?label+' · '+n*slots+' '+tr('Plätze|slots'):label))
  if(!missing&&n){
   const time=el('span','','duration')
   time.append(image('training-timer'),duration+' s')
   footer.append(time,price(gold,food,p,true))
  }
  hire.append(face,text,footer)
  card.append(hire)
  return card
 }
 function queue(p,t){
  const ids=new Set(p.queue.map(q=>q.job))
  if(!ids.has(confirm))confirm=null
  for(const [job,b] of jobs)if(!ids.has(job)){b.remove();jobs.delete(job)}
  if(!p.queue.length){
   ribbon.textContent=tr('Tippe zum Ausbilden. Schwere Truppen brauchen mehr Plätze. Ein Heerlager schafft Platz.|Tap to train. Heavy troops need more housing. Build a camp for more space.')
   return
  }
  if(!jobs.size)ribbon.replaceChildren()
  for(const q of p.queue){
   const id=q.job
   if(!jobs.has(id)){
    const b=control('',()=>{
     if(confirm===id){act('cancelTraining',{job:id});confirm=null}
     else confirm=id
     paint()
    },'job')
    b.append(icon(portraits[q.k]),el('b',q.n+' '+tr(units[q.k][0])),el('small'),image('army-minus'))
    jobs.set(id,b);ribbon.append(b)
   }
   const b=jobs.get(id),left=Math.ceil(q.end-t)
   b.classList.toggle('confirm',id===confirm)
   b.style.setProperty('--done',Math.max(0,100*(t-q.start)/(q.end-q.start))+'%')
   b.querySelector('small').textContent=id===confirm?tr('Abbrechen? Erstatten|Cancel & refund?'):
    (q.start>t?tr('Wartet · |Waiting · '):tr('Fertig in |Ready in '))+left+' s'
   b.title=tr('Auftrag abbrechen und Kosten bis zum Lagerlimit erstatten|Cancel and refund costs up to the storage limit')
  }
 }
 return {show}
}
