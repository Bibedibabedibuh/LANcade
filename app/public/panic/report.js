import {shortFinale} from './rivalry.js'
import {ceremony} from '../ceremony.js'
import {achievementPoints} from '../galaxy/results.js'
import {standings,metric,seconds,number,SURVIVAL_BONUS,titles as achievements} from './standings.js'

function node(tag,text,cls){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(cls)el.className=cls
  return el
}
const signed=n=>n?'+'+number(n):'–'
const timeBonus=n=>n?'+'+n/1000+' s':'–'
const survival=p=>p.quit?'–':p.survival==null?'Überlebt':seconds(p.survival)

function statsTable(rows,battle,you,awards){
  const metrics=[
    ['score','Basispunkte'],['bonus','Bonuspunkte'],['total','Gesamtpunkte'],
    ['swaps','Tauschzüge'],['clears','Steine abgeräumt'],['first','Erster Treffer'],
    ['combos','Kombos'],['largest','Größte Kombo'],['chains','Ketten'],['best','Längste Kette'],
    ['stopTime','Stoppzeit gewonnen'],['saves','Rettungen'],['level','Tempostufe']
  ]
  if(rows.length>1)metrics.push(['comeback','Rückstand aufgeholt'],['finishPoints','Punkte in der Schlussphase'],
    ['directHits','Direkte Treffer'],['precision','Trefferquote ab 10 Zügen'])
  if(battle)metrics.push(['knockouts','Gegner ausgeschaltet'],['metalCleared','Metallblöcke aufgelöst'],
    ['shocks','Blitze abgeräumt'],['sent','Störfelder gesendet'],
    ['received','Störfelder erhalten'],['opened','Störfelder befreit'],['extra','Zeitbonus'],['survival','Wertungszeit'])
  const table=node('table')
  const header=table.createTHead().insertRow()
  header.append(node('th','Spieler'))
  for(const p of rows)header.append(node('th',p.name+(p.id===you?' · du':''),p.id===you?'mine':''))
  const body=table.createTBody()
  metrics.unshift(['rank','Platz'],['eliminated','Aus nach'])
  for(const [key,label] of metrics){
    const row=body.insertRow()
    const heading=node('th',label)
    const title=achievements.find(([stat])=>stat===key)
    if(title&&rows.length>1)heading.append(node('small',title[1]))
    row.append(heading)
    for(const p of rows){
      const text=key==='rank'?(p.quit?'Aufgegeben':p.rank+'.'):
        key==='survival'?survival(p):key==='extra'?timeBonus(p.extra):metric(key,p[key])
      const earned=awards.some(a=>a.key===key&&a.id===p.id)
      const cell=node('td',text,p.id===you?'mine':'')
      if(earned)cell.prepend(node('span','★ ','star'))
      row.append(cell)
    }
  }
  return table
}


export function createReport({host,send,icons,titles,note,createScore}){
  const view=ceremony('Panel Panic')
  function update(state,you,received){
    const {players,mode,session,report,elapsed}=state
    const {awards}=report
    const battle=mode==='royale',solo=players.length===1
    const unit=achievementPoints(elapsed/1000)
    const displayed=battle?awards.map(a=>a.points&&players.some(p=>p.id===a.id&&p.eliminated!=null)?
      {...a,displayBonus:timeBonus(SURVIVAL_BONUS)}:a):awards
    view.update({host:host(),session,send,awards:displayed,count:players.length,createScore,
      timing:{...report,elapsed:report.elapsed+performance.now()-received},
      meta:shortFinale(state)||titles[mode]+' · '+Math.floor(Math.max(0,elapsed)/60000)+':'+String(Math.floor(Math.max(0,elapsed)/1000)%60).padStart(2,'0'),
      canAdvance:players.some(p=>p.id===you&&!p.quit),again:host()&&(()=>send('reset')),againToLobby:true,
      columns:battle?['Aus nach','Bonus','Wertung']:['Basis','Bonus','Gesamt'],
      description:solo?'Solo-Runde · Persönliche Statistik':
        'Nur eindeutige Bestwerte zählen. Ein Titel bringt '+number(unit)+' Punkte. Pro vollem Titelwert unter dem Median der Basispunkte zählt ein weiterer Titel, bis zu drei insgesamt.'+
        (battle?' Wer übrig bleibt, gewinnt. Für die weiteren Plätze zählt die Spielzeit bis zum Ausscheiden plus '+SURVIVAL_BONUS/1000+' Sekunden je gewertetem Titel.':''),
      rank:paid=>standings(players,battle,awards,paid).map(p=>({...p,own:p.id===you,hint:p.quit?'Aufgabe':'',
        icon:()=>Object.assign(new Image(),{src:icons[p.avatar%5],alt:''}),
        detail:p.clears+' Steine · '+p.combos+' Kombos · '+p.saves+' Rettungen',
        values:battle?[metric('eliminated',p.eliminated),timeBonus(p.extra),survival(p)]:[p.score,signed(p.bonus),p.total]})),
      summary:()=>solo?{label:'Solo-Runde',name:titles[mode]+' beendet'}:null,
      stats:(box,rows,paid)=>box.append(statsTable(rows,battle,you,awards.slice(0,paid))),
      onCue:({done,award,from})=>{
        if(done&&!solo)[440,554,659,880].forEach((f,i)=>note(f,i*.095,.33))
        else if(award)[659,880,1109].forEach((f,i)=>note(f,i*.075,.21))
        else note(392+32*(players.length-from))
      }
    })
  }
  return {update,stop:view.stop}
}
