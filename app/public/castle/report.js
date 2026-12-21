import {heroes,heroColor,settings} from './rules.js'
import {standings,titles} from './results.js'
import {ceremony,bonus} from '../ceremony.js'

const $=id=>document.getElementById(id)
const num=n=>n.toLocaleString('de-DE')
const clock=t=>Math.floor(t/600)+':'+String(Math.floor(t/10)%60).padStart(2,'0')
function node(tag,text='',cls=''){
 const e=document.createElement(tag)
 e.textContent=text
 if(cls)e.className=cls
 return e
}
function portrait(p){
 const el=node('i','','face')
 if(p.k>=6){
  el.classList.add('legend')
  el.style.backgroundPosition='100% '+(p.k-6)*20+'%'
  return el
 }
 el.style.backgroundPosition=p.k%3*50+'% '+Math.floor(p.k/3)*100+'%'
 return el
}
const combat=[['level','Stufe'],['kills','Abschüsse'],['towerKills','davon Türme'],['petKills','davon Diener'],['elite','Elite'],['bosses','Bosse'],['damage','Schaden'],['taken','Erlitten'],['deaths','Tode']]
const support=[['healing','Heilung'],['revives','Rettungen'],['casts','Zauber'],['burst','Blutbad'],['built','Gebäude'],['upgrades','Ausbau'],['research','Forschung'],['curses','Flüche'],['goldEarned','Gold verdient']]

function statistics(r,rows,done){
 const box=$('statTable')
 box.replaceChildren()
 for(const [name,columns] of [['Kampf',combat],['Unterstützung & Aufbau',[...support,['counters','Gegenzauber']]]]){
  const table=node('table'),header=table.createTHead().insertRow()
  for(const label of ['Held','Burg',...columns.map(c=>c[1])])header.append(node('th',label))
  const body=table.createTBody()
  for(const row of rows)for(const p of r.players.filter(p=>p.key===row.key)){
   const line=body.insertRow()
   const title=line.insertCell()
   title.textContent=p.name+' · '+heroes[p.k][0]
   parent.PARTY.portrait(title,p.id)
   title.style.color=heroColor(p)
   line.insertCell().textContent=p.team
   for(const [key] of columns)line.insertCell().textContent=num(p[key])
  }
  const wrap=node('div','','tableWrap')
  wrap.append(table)
  box.append(node('h3',name),wrap)
 }
 const formula=r.mode?'Jeder übrige Burg-LP ergibt einen Basispunkt. Stehende Burgen haben Vorrang. Bei gefallenen Burgen zählt zuerst die Überlebenszeit.':'Jeder Abschuss zählt 40 Punkte, ein Boss bringt 100 zusätzlich. Dazu kommen 1 Punkt je 10 Schaden oder 4 geheilte LP bei Verbündeten, 150 je Rettung und 50 je Forschung.'
 const target=r.players.length===1?'Soloziele · '+titles.filter(([key])=>!['revives','healing','curses','counters'].includes(key)).map(([,name,,n])=>name+' '+num(n)).join(' · '):'Nur eindeutige Bestwerte über null erhalten einen Titel.'
 const scoring=r.mode?'Alle Titel teilen sich bis zu '+num(r.pool)+' Punkte (höchstens 20 % des Startlebens). Bossabschüsse, Rettungen, Heilung und Gegenzauber zählen dreifach. Abschüsse, Schaden, Blutbad und Forschung zählen doppelt.':'Ein Titel zählt '+num(r.unit)+' Punkte. Pro Held zählt der erste Titel. Je vollem Titelwert Rückstand auf den Median der Basispunkte zählt ein weiterer, höchstens drei insgesamt.'
 const initial=standings(r,0)
 box.append(node('h3',done?'Plätze vor und nach den Auszeichnungen':'Plätze vor den Auszeichnungen und aktueller Stand'))
 for(const row of rows){
  const before=initial.find(a=>a.key===row.key)
  const name=r.mode===2?'Burg '+row.team:r.players.find(p=>p.key===row.key).name
  box.append(node('p',name+' · '+before.rank+' → '+row.rank+' · +'+num(row.bonus)+' Punkte'))
 }
 if(r.gate)box.append(node('p','Durchbrüche · '+r.breaches.map(([id,n])=>'Burg '+id+' ('+n+')').join(' · ')))
 box.append(node('p',formula),node('p',target),node('p',scoring))
}


const view=ceremony('Castle Carnage','result')
export const stopReport=view.stop
export function report(r,room,slot,send,note){
 const {entries,players,awards,round,mode}=r
 const members=key=>players.filter(p=>p.key===key)
 const name=row=>mode===2?'Burg '+row.team:members(row.key)[0].name
 view.update({count:entries.length,timing:r,host:room.host,send,round,
  awards:awards.map(a=>({...a,id:a.key,name:a.title,result:num(a.value),recipient:players.find(p=>p.slot===a.slot).name})),
  meta:[settings.mode[1][mode],'Welle '+r.wave,clock(r.tick),r.early?'Vorzeitig beendet':''].filter(Boolean).join(' · '),
  identity:mode===2?'Burg':'Held',columns:[mode?'Burg-LP':'Basis','Bonus','Punkte'],
  again:room.host&&(()=>send('reset',{round,step:r.step})),
  rank:paid=>standings(r,paid).map(row=>{
   const group=members(row.key),p=group[0]
   const detail=mode===2?group.map(p=>p.name).join(' · '):heroes[p.k][0]+' · Stufe '+p.level+' · '+p.kills+' Abschüsse'
   return {...row,id:row.key,partyId:mode===2?null:room.seats.find(s=>s.slot===p.slot)?.id,name:name(row),own:group.some(a=>a.slot===slot),icon:()=>portrait(p),detail,
     hint:row.fall?'Gefallen nach '+clock(row.fall):detail,values:[row.base,bonus(row.bonus),row.points]}
  }),
  summary:([lead])=>!lead.alive?{label:'Niederlage',name:mode?'Alle Burgen gefallen':'Die Burg ist gefallen',info:'Beste Wertung · '+lead.name}:
    !mode?{label:'Heldenwertung',name:r.early?'Zwischenstand':players.length===1?'Sieg!':'Gemeinsamer Sieg',info:players.map(p=>p.name).join(' · ')}:null,
  stats:(_,rows,paid,done)=>statistics(r,rows,done),
  onStep:({done,award,from})=>{
   note(done?523:award?392:220+30*(entries.length-from),.4,.07)
   if(done){note(659,.7,.045);note(784,1,.04)}
  }
 })
}
