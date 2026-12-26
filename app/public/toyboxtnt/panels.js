import {items,vices,vicePoints} from './items.js'
import {icon} from './icons.js'
import {face} from './board.js'

// Keep the full descriptions in the catalogue. These fit alongside the board.
const hints={
  bomb:'+1 Bombe, maximal 3',
  power:'+1 Feld Reichweite, maximal 4',
  speed:'+8 % Tempo, zweimal möglich',
  full:'Sofort 4 Felder Reichweite',
  kick:'Bomben kicken, mit Extra stoppen',
  glove:'Mit Extra Bomben über Kisten boxen',
  remote:'Mit Extra eigene Bomben zünden',
  magnet:'Extras bis 2 Felder anziehen',
  decoy:'Tarnt die nächste Bombe als Extra',
  pierce:'Flammen durchdringen Kisten',
  bombPass:'Durch Bomben laufen statt kicken',
  wallPass:'Durch Kisten laufen',
  suit:'4 Sekunden feuerfest',
  heart:'Schützt vor einem Treffer',
  life:'+1 Wiedereinstieg, maximal 2',
  time:'+5 Sekunden vor dem Finale',
  skull:'6 Sekunden Fluch, ansteckend',
  roll:'Mit Kickschuh einmal bis 4 Felder'
}

function node(tag,text,cls){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(cls)el.className=cls
  return el
}

export function itemGuide(root){
  const rows=new Map()
  for(const [id,[name,desc]] of Object.entries(items)){
    if(vices.includes(id))continue
    const row=node('div',null,'itemRow'),copy=node('div')
    copy.append(node('b',name),node('span',hints[id]??desc))
    row.title=desc
    row.append(icon(id),copy)
    root.append(row)
    rows.set(id,row)
  }
  const bonuses=node('div',null,'vices')
  bonuses.append(node('b','Lasterpunkte'))
  for(const id of vices){
    const tile=node('span')
    tile.append(icon(id),String(vicePoints(id)))
    bonuses.append(tile)
  }
  root.append(bonuses)
  let last
  return (p,gear)=>{
    const held=new Set(gear)
    if(p?.alive){
      if(p.cap>1)held.add('bomb')
      if(p.range>2)held.add('power')
      if(p.range===4)held.add('full')
      if(p.fast)held.add('speed')
    }
    const key=[...held].join('/')
    if(key===last)return
    last=key
    for(const [id,row] of rows)row.classList.toggle('held',held.has(id))
  }
}

// Wins and rank sums are those of completed rounds. Within a shared rank
// show survivors first and then the order of elimination in this round.
export function liveRanks(players){
  const rows=[...players].sort((a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||
    b.wins-a.wins||a.sum-b.sum||Number(b.alive)-Number(a.alive)||
    (a.place??0)-(b.place??0)||a.slot-b.slot)
  let rank
  return rows.map((p,i)=>{
    const prev=rows[i-1]
    if(!prev||prev.wins!==p.wins||prev.sum!==p.sum)rank=i+1
    return {p,rank:p.dnf?'–':rank}
  })
}

export function scoreTable(root){
  let last
  return (s,id)=>{
    const key=JSON.stringify([id,...s.players.map(p=>[p.id,p.name,p.avatar,p.wins,p.sum,p.place,
      p.team,p.dnf,p.online,p.alive,!!p.ghost,p.carrying])])
    if(key===last)return
    last=key
    const rows=liveRanks(s.players).map(({p,rank})=>{
      const row=node('div',null,'scoreRow')
      row.classList.toggle('mine',p.id===id)
      row.classList.toggle('out',!p.alive)
      if(p.team!=null)row.classList.add('team'+p.team)
      const player=node('div',null,'scorePlayer'),copy=node('div'),name=node('b',p.name)
      name.translate=false;name.title=p.name
      const status=p.dnf?'Aufgegeben':!p.online?'Offline':p.ghost?'Geist':
        !p.alive?'Ausgeschieden':p.carrying?'Bombe':'im Spiel'
      copy.append(name,node('small',status))
      player.append(node('strong',rank),face(p.avatar),copy)
      row.append(player,node('b',p.wins),node('b',p.sum))
      return row
    })
    root.replaceChildren(...rows)
  }
}
