import {ceremony,bonus} from '../ceremony.js'
import {standings,metric,titles,photoFinish} from './standings.js'
import {node} from './ui.js'
import {tone,fanfare} from './music.js'

const teams=['Blau','Rot'],view=ceremony('BRICKSTORM')
const audio=node('button','♫ Audio')
audio.className='sound'
view.actions.prepend(audio)
function table(box,players,shown,goal){
  const finish=photoFinish(standings(players,goal),goal)
  const metrics=[['score','Basispunkte'],['pieces','Steine'],['inputs','Eingaben'],['countered','Konterreihen'],...titles]
  const table=node('table')
  const header=table.createTHead().insertRow()
  header.append(node('th','Kategorie'),...players.map(p=>node('th',p.name)))
  const body=table.createTBody()
  for(const [key,title,description] of metrics){
    const row=body.insertRow(),label=node('th',title)
    if(description)label.append(node('small',description))
    row.append(label)
    const winner=shown.find(a=>a.key===key)
    for(const p of players){
      const cell=row.insertCell()
      let value=p[key]
      if(key==='first')value=p.out?p.eliminated:null
      if(key==='margin')value=finish?.id===p.id?finish.gap:null
      if(key==='sent'&&(!p.pieces||!p.inputs))value=null
      cell.textContent=metric(key,value)
      if(winner?.id===p.id){
        cell.classList.add('star')
        cell.prepend('★ ')
      }
    }
  }
  box.append(table)
}

export const stopReport=view.stop
export function report(state,you,host,send){
  const {players,phase,options,session,round,report:timing}=state
  if(!timing)return
  const {awards}=timing
  const team=options.goal==='team',final=phase==='finished'
  const get=id=>players.find(p=>p.id===id)
  const total=final&&round>1
  view.update({count:players.length,host,session,send,canAdvance:!!get(you)&&!get(you).quit,awards,timing,
    again:host&&final&&(()=>send('reset')),againToLobby:true,meta:'Runde '+round,
    note:()=>!final?'Nächste Runde in '+Math.ceil(state.pause/1000)+' s':'',
    finalColumns:total?['Siege','Bonus',team?'Team':'Gesamt']:null,finalUnit:total?'Siege':null,
    description:total?'In einer Partie mit mehreren Runden zählen zuerst die Siege, bei Gleichstand die Gesamtpunkte.':
      options.goal==='score'?'Die Gesamtpunkte entscheiden.':'Überlebende liegen vor ausgeschiedenen Spielern. Bei gleicher Überlebenszeit zählen die Punkte.',
    columns:['Basis','Bonus',team?'Team':'Punkte'],
    rank:(paid,done)=>{
      const overall=total&&done
      return standings(players,options.goal,awards,paid,overall).map(row=>{
        const p=get(row.id)
        const hint=[team?teams[p.team]:'',p.quit?'Aufgabe':!overall&&options.goal!=='score'&&(p.out?'Aus nach '+metric('first',p.eliminated):'Überlebt')||'',
          done&&!p.quit&&options.auto&&p.handicap!==p.nextHandicap?'Handicap '+p.handicap+' → '+p.nextHandicap:''].filter(Boolean).join(' · ')
        return {...row,name:p.name,own:p.id===you,hint,
          detail:p.lines+' Reihen · '+p.attacks+' Angriffe · Combo ×'+p.bestCombo,
          amount:overall?p.wins:undefined,values:[overall?p.wins:p.score,bonus(overall?p.totalBonus:row.bonus),row.value??row.points]}
      })
    },
    summary:leaders=>{
      if(!team||!leaders.length)return
      const names=[...new Set(leaders.map(p=>teams[get(p.id).team]))]
      return {label:names.length>1?'Geteilter Sieg':'Siegerteam',name:'Team '+names.join(' & '),info:leaders.map(p=>p.name).join(' · ')}
    },
    stats:(box,rows,paid)=>table(box,rows.map(r=>get(r.id)),awards.slice(0,paid),options.goal),
    onCue:({done,award,leaders})=>{
      if(done)fanfare(get(you)?leaders.some(p=>p.id===you):true)
      else tone(award?84:72,0,.24)
    }
  })
}
