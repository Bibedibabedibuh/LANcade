import {closestDuel,standings} from './standings.js'
import {draw} from './render.js'
import {node,playerName,label,$} from './ui.js'

let orderKey,duelIds=[],nextDuel=0
export function resetWatch(){
  orderKey=null;duelIds=[];nextDuel=0
}
export function watch(state,focus){
  const {players,options,elapsed}=state
  const get=id=>players.find(p=>p.id===id)
  const ranked=standings(players,options.goal)
  const order=ranked.map(p=>p.id).join()
  if(order!==orderKey){
    orderKey=order
    const headings=node('div')
    headings.append(...['#','Spieler','Punkte','Reihen','Angriffe'].map(t=>node('span',t)))
    $('liveRows').replaceChildren(headings,...ranked.map(r=>{
      const b=node('button')
      b.append(node('b'),node('span'),node('span'),node('span'),node('span'))
      b.children[1].className='player-name'
      b.onclick=()=>focus(r.id)
      return b
    }))
  }
  ranked.forEach((r,i)=>{
    const p=get(r.id),b=$('liveRows').children[i+1]
    b.classList.toggle('out',!!p.out)
    if(options.goal==='team')b.dataset.team=p.team
    label(b.children[0],r.rank||'–')
    playerName(b.children[1],p)
    label(b.children[2],p.score.toLocaleString('de-DE'))
    label(b.children[3],p.lines)
    label(b.children[4],p.attacks)
  })
  if(elapsed>=nextDuel||duelIds.some(id=>get(id).out)||!duelIds.length||state.finalists){
    const live=players.filter(p=>!p.out)
    const pair=live.length>1?closestDuel(players,options.goal==='team'):live
    const ids=pair.map(p=>p.id)
    nextDuel=elapsed+3000
    if(ids.join()!==duelIds.join()){
      duelIds=ids
      $('pair').replaceChildren(...pair.map(p=>{
        const b=node('button'),c=node('canvas'),name=node('span')
        name.className='player-name'
        c.dataset.id=p.id
        c.width=240;c.height=480
        b.onclick=()=>focus(p.id)
        b.append(name,c,node('b'))
        if(options.goal==='team')b.dataset.team=p.team
        return b
      }))
    }
  }
  label($('duel').querySelector('h2'),duelIds.length<2?'Letztes Feld':state.finalists?'Finale':'Spannendstes Duell')
  duelIds.forEach((id,i)=>{
    const b=$('pair').children[i],p=get(id)
    playerName(b.firstChild,p)
    draw(b.children[1],p)
    label(b.lastChild,p.score.toLocaleString('de-DE')+' P.')
  })
  return id=>$('pair').children[duelIds.indexOf(id)]?.children[1]
}
