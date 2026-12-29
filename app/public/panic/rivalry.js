// The final pair can start and finish between two network updates.
export function shortFinale({duelAt,duelIds,elapsed,players}){
  if(duelAt==null||duelIds?.length!==2||elapsed-duelAt>=5000)return ''
  const names=duelIds.map(id=>players.find(p=>p.id===id)?.name)
  if(!names.every(Boolean))return ''
  const duration=((elapsed-duelAt)/1000).toLocaleString('de-DE',{maximumFractionDigits:2})
  return 'Finale · '+names.join(' gegen ')+' · '+duration+' s'
}

// Compare authoritative snapshots. Joining, reconnecting and report updates
// should never replay a knockout or announce the initial assignment.
export function rivalryNews(before,after,you){
  if(after.mode!=='royale'||before?.phase!=='running'||before.round!==after.round||
     !['running','finished'].includes(after.phase))return []
  const prior=before.players.find(p=>p.id===you)
  if(!prior)return []
  const messages=[]
  for(const p of after.players){
    if(p.out&&!p.quit&&p.knockedOutBy===you&&before.players.some(old=>old.id===p.id&&!old.out))
      messages.push('Du hast '+p.name+' ausgeschaltet!')
  }
  const current=after.players.find(p=>p.id===you)
  const target=after.players.find(p=>p.id===current?.target)
  if(target&&prior.target&&prior.target!==target.id)messages.push('Neues Ziel · '+target.name)
  return messages
}

// Reuse a small pool of projectiles. Progress follows simulation time so
// pausing, a resize and a connection delay cannot move the actual impact.
export function drawFlights(layer,players,boards,focus,age,reduced){
  let count=0
  for(const target of players){
    if(reduced||!target.flights)continue
    for(const a of target.flights){
      if(a.from!==focus&&target.id!==focus)continue
      const t=1-(a.delay-age)/a.flight
      if(t<0||t>=1)continue
      const start=boards.get(a.from)?.getBoundingClientRect()
      const end=boards.get(target.id)?.getBoundingClientRect()
      if(!start?.width||!end?.width)continue
      const dir=start.left<end.left?1:-1
      const x0=dir>0?start.right-28:start.left+28
      const x1=dir>0?end.left+24:end.right-24
      const y0=start.top+start.height*.36,y1=end.top+end.height*.05
      const x=x0+(x1-x0)*t,y=y0+(y1-y0)*t-60*t*(1-t)
      let bar=layer.children[count++]
      if(!bar){
        bar=document.createElement('span')
        layer.append(bar)
      }
      const kind=a.type===8?'metal':a.from===focus?'outgoing':'incoming'
      if(bar.className!==kind)bar.className=kind
      bar.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) scaleX('+dir+')'
      bar.style.width=(10+4*a.w)+'px'
      bar.style.height=(9+3*Math.min(4,a.h-1))+'px'
    }
  }
  while(layer.childElementCount>count)layer.lastElementChild.remove()
}
