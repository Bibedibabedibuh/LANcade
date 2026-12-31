import {SIZE,units,buildings} from './rules.js'
import {directions,weaponInfo} from './defense.js'
import {sideOf,pin,guns,spoils,milestones} from './raids.js'

export function raidUI({el,button,tr}){
 const art=(name,alt='')=>{
  const img=el('img')
  img.src=new URL('./ui/'+name+'.png',import.meta.url).href
  img.alt=alt
  return img
 }
 function score(raid,active){
  const {percent,goals}=milestones(raid)
  const box=el('div','','raid-score')
  const row=el('div','','raid-stat')
  row.append(el('b',tr(active?'Zerstörung|Destruction':'Letzter Angriff|Last raid')+' · '+percent+' %'))
  const names=['50 %','Burg|Keep','100 %'].map(tr)
  goals.forEach((earned,i)=>row.append(art(earned?'score-earned':'score-empty',names[i]+(earned?' ✓':' –'))))
  box.title=tr('Sterne für 50 %, Burg und 100 %. Nur eigene Zerstörungen zählen, ohne Mauern und Fallen.|Stars for 50%, keep and 100%. Only your destruction counts, excluding walls and traps.')
  const track=el('div','','raid-track'),fill=el('div')
  fill.style.width=percent+'%';track.append(fill)
  const loot=el('div','','raid-stat')
  loot.append(art('raid-gold'),el('b','+'+raid.gold),el('span',tr('Verluste |Lost ')+raid.lost+' / '+raid.sent))
  box.append(row,track,loot,el('small',tr('Sterne · 50 % / Burg / 100 %|Stars · 50% / Keep / 100%')))
  return box
 }
 function scouting(target,chosen,next,go,inspect){
  const box=el('div','','scout')
  const row=el('div','','raid-stat')
  const count=target.reserve.reduce((n,x)=>n+x,0)
  row.append(art('raid-gold'),el('b',tr('Burgbeute ≈ |Keep loot ≈ ')+spoils(target.gold,0,!!chosen[4])),
   el('span',tr('Wache |Guard ')+count))
  row.title=tr('Aktuelle Beute bei Zerstörung der Burg. Der Vorrat kann sich noch ändern.|Current loot for destroying the keep. Stock can still change.')
  const tools=el('div','','choices')
  const turrets=guns(target)
  const coverage=button(tr('Türme|Towers')+' · '+turrets.length,()=>inspect(turrets))
  coverage.disabled=!turrets.length
  tools.append(coverage)
  if(next)tools.append(button(tr('Nächstes Ziel ›|Next target ›'),()=>go(next.i),'next-target'))
  box.append(row,tools)
  return box
 }
 function inspection(b){
  const stats=weaponInfo(b,tr).map(([label,value])=>label+' '+value)
  return el('div',[tr(buildings[b.k][0])+' '+b.l,b.hp+' HP',...stats].join(' · '),'inspect-gun')
 }
 function deployment(chosen,point,drops,selected,change,place,hero=false){
  const box=el('div','','formation')
  const describe=q=>directions[sideOf(q)]+' '+(q%SIZE+1)
  const kinds=chosen.flatMap((n,k)=>n?[k]:[])
  if(hero)kinds.push(units.length)
  if(kinds.length>1){
   const list=el('div','','split')
   for(const k of [-1,...kinds]){
    const pick=button(k<0?tr('Alle|All'):(k===units.length?tr('★ Held|★ Hero'):tr(units[k][0]))+' '+describe(drops[k]),()=>change(k))
    pick.ariaPressed=String(k===selected)
    list.append(pick)
   }
   box.append(list)
  }
  const pos=selected<0?point:drops[selected]
  const row=el('div','','choices')
  const step=d=>button(d<0?'‹':'›',()=>place(pin(sideOf(pos),(pos%SIZE+d+SIZE)%SIZE)))
  const prev=step(-1),next=step(1)
  prev.ariaLabel=tr('Voriger Einsatzpunkt|Previous deployment point')
  next.ariaLabel=tr('Nächster Einsatzpunkt|Next deployment point')
  row.append(prev,el('b',tr('Einsatzpunkt |Drop ')+describe(pos)+' / '+SIZE),next)
  box.append(row,el('small',tr(kinds.length>1?'Truppentyp wählen und den Rand antippen. „Alle“ setzt den gemeinsamen Startpunkt.|Pick a troop type and tap the rim. “All” sets a shared start.':'Tippe auf den Rand, um den Startpunkt zu setzen.|Tap the rim to set the starting point.')))
  return box
 }
 return {score,scouting,inspection,deployment}
}
