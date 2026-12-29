import {$,label} from './ui.js'
import {tone} from './music.js'
import {H,RESULT_MS} from './pieces.js'

const badges={warning:'◷',hit:'✹',block:'⬡',counter:'✓',reflect:'↩'}
const replies={block:'Schild · Abgewehrt',reflect:'Bumerang · Zurückgeworfen',counter:'Gekontert'}
const rows=n=>'+'+n+(n===1?' Reihe':' Reihen')

// Derive all views from the same snapshot. A missing warning is never proof of a hit.
export function attackSignals({players,shots,elapsed}){
  for(const p of players){
    const pending=p.warning||p.incoming
    const last=shots.findLast(s=>s.to===p.id&&s.result)
    const recent=last&&last.result!=='cancel'&&elapsed-last.ended<RESULT_MS
    p.signal=p.out?null:pending||(recent?last:null)
    p.badge=p.signal?badges[p.signal.result||'warning']+' ':''
  }
}

function sentResult(shot,shots,players){
  const name=players.find(p=>p.id===shot.to)?.name
  if(shot.item==='Meteoritenschauer'&&!shot.reflected){
    const group=shots.filter(s=>s.at===shot.at&&s.from===shot.from&&s.item===shot.item&&!s.reflected)
    if(group.length>1){
      if(group.some(s=>!s.result))return
      const hits=group.filter(s=>s.result==='hit').length
      const defended=group.filter(s=>s.result&&s.result!=='hit').length
      return 'Meteore · '+hits+' Treffer · '+defended+' abgewehrt'
    }
  }
  switch(shot.result){
    case 'hit':return name+' · '+(shot.rows?rows(shot.rows):shot.item+' trifft')
    case 'block':return name+' blockt!'
    case 'counter':return name+' kontert!'
    case 'reflect':return shot.returnBlocked?'Rückwurf geblockt':name+' wirft zurück!'
    case 'cancel':return 'Tausch abgebrochen'
  }
}

export function clearAttack(){
  for(const id of ['attackEdge','sendEdge']){
    const edge=$(id)
    edge.getAnimations().forEach(a=>a.cancel())
    edge.hidden=true
  }
  $('outcome').hidden=$('counter').hidden=true
}

export function showAttack({shots,players,elapsed},main,prior,local){
  const edge=$('attackEdge'),reply=$('outcome'),shot=main.signal
  const result=shot?.result,kind=result||'warning'
  edge.hidden=!shot
  reply.hidden=!result
  if(shot){
    edge.dataset.kind=kind
    const incomingRows=!result&&shot.rows
    edge.style.height=incomingRows?100*shot.rows/H+'%':'100%'
    edge.style.bottom=incomingRows?100*main.floor/H+'%':'0'
    if(result){
      reply.dataset.kind=result
      const effect=shot.rows?rows(shot.rows):shot.item
      const text=shot.returnBlocked?'Bumerang · Rückwurf geblockt':replies[kind]||'Treffer · '+effect
      label(reply,badges[kind]+' '+text)
    }
    // No repeat on duplicate snapshots, reconnection or spectator focus changes.
    if(local&&(shot.n!==prior.signal?.n||result!==prior.signal?.result)){
      if(!result)tone(67,0,.12,.025,'square')
      else if(result==='hit')tone(41,0,.2,.04,'triangle')
      else tone(82,0,.24,.045,'square')
      if(!globalThis.LANcadeMotion.matches){
        edge.getAnimations().forEach(a=>a.cancel())
        edge.animate([{filter:'brightness(2)'},{filter:'brightness(1)'}],
          {duration:!result?160:result==='hit'?200:320})
      }
    }
  }
  const sent=shots.findLast(s=>s.from===main.id)
  const rail=$('sendEdge')
  rail.hidden=!sent||!!sent.result||!local||globalThis.LANcadeMotion.matches||elapsed-sent.at>=320
  if(!rail.hidden)rail.style.transform='translateX('+400*(elapsed-sent.at)/320+'%)'
  if(sent?.result)return sentResult(sent,shots,players)
}
