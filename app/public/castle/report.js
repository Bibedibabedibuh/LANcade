import {spriteRow} from './motion.js'
import {heroes,heroColor,settings,mapTitle} from './rules.js'
import {standings,titles} from './results.js'
import {ceremony,bonus} from '../ceremony.js'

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
 const row=spriteRow(p,0)
 el.style.backgroundPosition=row%8*100/7+'% '+Math.floor(row/8)*100/3+'%'
 return el
}
const combat=[['level','Stufe'],['kills','Abschüsse'],['towerKills','davon Türme'],['petKills','davon Diener'],['elite','Elite'],['bosses','Bosse'],['damage','Schaden'],['taken','Erlitten'],['deaths','Tode']]
const support=[['healing','Heilung'],['revives','Rettungen'],['casts','Zauber'],['burst','Blutbad'],['built','Gebäude'],['upgrades','Ausbau'],['research','Forschung'],['curses','Flüche'],['counters','Gegenzauber'],['goldEarned','Gold verdient']]

const byTitle=new Map(titles.map(([key,title])=>[title,key]))
function statistics(box,r,rows,paid,done){
 const heading=view.root.querySelector('#statsTitle')
 heading.replaceChildren('Rundenstatistik')
 if(paid)heading.append(node('small','★ Ausgezeichneter Wert'))
 const revealed=new Map(r.awards.slice(0,paid).map(a=>[byTitle.get(a.title),a]))
 const players=rows.flatMap(row=>r.players.filter(p=>p.key===row.key))
 for(const [name,columns] of [['Kampf',combat],['Unterstützung & Aufbau',support]]){
  const table=node('table'),header=table.createTHead().insertRow()
  table.setAttribute('aria-label',name)
  for(const label of ['Held','Burg',...columns.map(c=>c[1])])header.append(node('th',label))
  const body=table.createTBody()
  for(const p of players){
   const line=body.insertRow()
   const title=node('th',p.name)
   title.scope='row'
   title.style.setProperty('--player',heroColor(p))
   parent.PARTY.portrait(title,p.id)
   title.append(node('small',heroes[p.k][0]))
   line.append(title)
   line.insertCell().textContent=p.team
   for(const [key] of columns){
    const cell=line.insertCell(),award=revealed.get(key)
    cell.textContent=num(p[key])
    if(award?.slot===p.slot){
     cell.className='star'
     cell.title=award.title
     cell.setAttribute('aria-label',num(p[key])+' · '+award.title)
     cell.prepend(node('span','★ '))
    }
   }
  }
  const wrap=node('div','','tableWrap')
  wrap.append(table)
  box.append(node('h3',name),wrap)
 }
 const initial=standings(r,0)
 for(const {slot,helper,tick} of r.rescues??[]){
  const name=s=>players.find(p=>p.slot===s).name
  box.append(node('p','✓ Hilferuf erfüllt · '+clock(tick)+' · '+name(helper)+' hat '+name(slot)+' am Rufort wiederbelebt.'))
 }
 const ranking=node('section','','placement')
 ranking.append(node('h3',done?'Plätze vor und nach den Auszeichnungen':'Plätze vor den Auszeichnungen und aktueller Stand'))
 for(const row of rows){
  const before=initial.find(a=>a.key===row.key)
  const change=before.rank-row.rank
  const line=node('div','','placementRow')
  line.append(node('b',row.name),node('span',before.rank+'. → '+row.rank+'.',change>0?'up':change<0?'down':''),
    node('strong',row.bonus?bonus(row.bonus)+' Punkte':'–'))
  ranking.append(line)
 }
 if(r.gate)ranking.append(node('p','Durchbrüche · '+r.breaches.map(([id,n])=>'Burg '+id+' ('+n+')').join(' · ')))
 const scoring=node('section','','scoreRules')
 scoring.append(node('h3','Punktevergabe'))
 const formula=r.endless&&r.mode?'Die am längsten verteidigte Burg gewinnt. Bei gleicher Überlebenszeit entscheiden die Punkte aus Burgleben und Auszeichnungen.':r.mode?'Jeder übrige Burg-LP ergibt einen Basispunkt. Stehende Burgen haben Vorrang. Bei gefallenen Burgen zählt zuerst die Überlebenszeit.':'Jeder Abschuss zählt 40 Punkte, ein Boss bringt 100 zusätzlich. Dazu kommen 1 Punkt je 10 Schaden oder 4 geheilte LP bei Verbündeten, 150 je Rettung und 50 je Forschung.'
 const target=r.players.length===1?'Soloziele · '+titles.filter(([key])=>!['revives','healing','curses','counters'].includes(key)).map(([,name,,n])=>name+' '+num(n)).join(' · '):'Nur eindeutige Bestwerte über null erhalten einen Titel.'
 const rules=r.mode?'Alle Titel teilen sich bis zu '+num(r.pool)+' Punkte (höchstens 20 % des Startlebens). Bossabschüsse, Rettungen, Heilung und Gegenzauber zählen dreifach. Abschüsse, Schaden, Blutbad und Forschung zählen doppelt.':'Ein Titel zählt '+num(r.unit)+' Punkte. Pro Held zählt der erste Titel. Je vollem Titelwert Rückstand auf den Median der Basispunkte zählt ein weiterer, höchstens drei insgesamt.'
 scoring.append(node('p',formula),node('p',target),node('p',rules))
 const details=node('div','','scoreDetails')
 details.append(ranking,scoring)
 box.append(details)
}

const view=ceremony('Castle Carnage','result')
export const stopReport=view.stop
export function report(r,room,slot,send,play,soundtrack){
 const {entries,players,awards,round,mode}=r
 const members=key=>players.filter(p=>p.key===key)
 const name=row=>mode===2?'Burg '+row.team:members(row.key)[0].name
 view.root.querySelector('.lc-kicker').textContent='Castle Carnage · '+mapTitle(r.layout)
 view.update({count:entries.length,timing:r,host:room.host,send,canAdvance:!room.watch,
  awards:awards.map(a=>({...a,id:a.key,name:a.title,result:num(a.value),recipient:players.find(p=>p.slot===a.slot).name})),
  meta:[settings.mode[1][mode],r.lastFlag?'⚑ Letzte Fahne':r.endless?'Endlosrekord':'','Welle '+r.wave,clock(r.tick),r.early?'Vorzeitig beendet':''].filter(Boolean).join(' · '),
  finalUnit:!mode&&players.length>1?'Beste Einzelwertung':'Punkte',
  identity:mode===2?'Burg':'Held',columns:[mode?'Burg-LP':'Basis','Bonus','Punkte'],
  again:room.host&&(()=>send('reset',{round,step:r.step})),againToLobby:true,
  rank:paid=>standings(r,paid).map(row=>{
   const group=members(row.key),p=group[0]
   const detail=mode===2?group.map(p=>p.name).join(' · '):heroes[p.k][0]+' · Stufe '+p.level+' · '+p.kills+' Abschüsse'
   return {...row,id:row.key,partyId:mode===2?null:room.seats.find(s=>s.slot===p.slot)?.id,name:name(row),own:group.some(a=>a.slot===slot),icon:()=>portrait(p),detail,
     hint:row.fall?'Gefallen nach '+clock(row.fall):detail,values:[row.base,bonus(row.bonus),row.points]}
  }),
  summary:([lead])=>r.lastFlag&&!r.early&&lead.alive?{label:'⚑ Letzte Fahne',name:lead.name,info:'Letzte stehende Burg · Welle '+r.wave}:
    r.endless&&!r.early?{label:'Endlosrekord · Welle '+r.wave,name:mode?lead.name:'Gemeinsame Burg',info:'Durchgehalten · '+clock(r.tick)}:
    !lead.alive?{label:'Niederlage',name:mode?'Alle Burgen gefallen':'Die Burg ist gefallen',info:'Beste Wertung · '+lead.name}:
    !mode?{label:'Heldenwertung',name:r.early?'Zwischenstand':players.length===1?'Sieg!':'Gemeinsamer Sieg',info:players.map(p=>p.name).join(' · ')}:null,
  stats:(box,rows,paid,done)=>statistics(box,r,rows,paid,done),
  onCue:({done,award})=>{
   if(!done)return play(award?'scorefillend':'rank')
   const rows=standings(r,awards.length)
   const won=rows.some(row=>row.rank===1&&(row.alive||r.endless&&mode)&&(!mode||members(row.key).some(p=>p.slot===slot)))
   play(won?'hrescue':'orescue')
   soundtrack(won?'won':'lost')
  }
 })
}
