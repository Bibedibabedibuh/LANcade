import {standings} from './standings.js'
import {$,node,label,playerName} from './ui.js'

const panel=$('playingRanks'),toggle=$('showRanks'),table=$('scoreRows')
const wide=matchMedia('(min-width: 1150px)')
let expanded=wide.matches,manual=false,previous=''
wide.onchange=()=>{if(!manual)expanded=wide.matches}
toggle.onclick=()=>{manual=true;expanded=!expanded;toggle.blur()}

export function ranking(state,id,watching){
  panel.hidden=watching||!expanded
  toggle.hidden=watching
  if(watching)return
  const team=state.options.goal==='team'
  const sorted=standings(state.players,state.options.goal)
  if(team)sorted.sort((a,b)=>(a.rank||99)-(b.rank||99)||a.key-b.key||b.points-a.points)
  const rank=sorted.find(r=>r.id===id)?.rank
  toggle.setAttribute('aria-expanded',expanded)
  toggle.setAttribute('aria-label',expanded?'Rangliste ausblenden':'Rangliste einblenden')
  toggle.title=expanded?'Rangliste ausblenden':'Rangliste einblenden'
  label(toggle,rank?(team?'Teamrang ':'Platz ')+rank+' ☰':'Rangliste')
  if(!expanded)return
  const key=sorted.map(p=>p.id).join()+team
  if(previous!==key){
    previous=key
    const header=node('div')
    for(const text of ['#','Name','Punkte','R','A'])header.append(node('span',text))
    header.title='R = Reihen · A = erfolgreiche Angriffe'
    table.replaceChildren(header,...sorted.map(()=>{
      const row=node('div')
      row.append(node('b'),node('span'),node('b'),node('span'),node('span'))
      row.children[1].className='player-name'
      return row
    }))
  }
  for(const [i,r] of sorted.entries()){
    const p=state.players.find(v=>v.id===r.id),row=table.children[i+1]
    row.className=(p.out?'out ':'')+(p.id===id?'own':'')
    if(team)row.dataset.team=p.team
    label(row.children[0],r.rank||'–')
    playerName(row.children[1],p)
    label(row.children[2],p.score.toLocaleString('de-DE'))
    label(row.children[3],p.lines)
    label(row.children[4],p.attacks)
  }
}
