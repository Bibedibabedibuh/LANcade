// Only durations cross the socket. Browser and host clocks need no common origin.
export class InputTimings{
  pending=new Map()
  samples=[]
  blocked=0
  missing=0
  sent(seq,start,at){
    if(this.pending.size>=64){
      this.pending.delete(this.pending.keys().next().value)
      this.missing++
    }
    this.pending.set(seq,{start,sent:at})
  }
  receive(pairs,at){
    for(const [seq,{sent}] of this.pending){
      if(at-sent<5000)break
      this.pending.delete(seq)
      this.missing++
    }
    const batch=[]
    for(let i=0;i<pairs?.length;i+=2){
      const signed=pairs[i],host=pairs[i+1],seq=Math.abs(signed)
      const item=this.pending.get(seq)
      if(!item||!Number.isSafeInteger(host)||host<0)continue
      this.pending.delete(seq)
      if(signed<0){this.blocked++;continue}
      const {start,sent}=item
      batch.push({seq,start,received:at,input:sent-start,network:Math.max(0,at-sent-host),host})
    }
    return batch
  }
  frame(batch,at){
    for(const item of batch){
      this.samples.push({...item,display:at-item.received,total:at-item.start})
      if(this.samples.length>100)this.samples.shift()
    }
  }
  stats(key){
    const values=this.samples.map(row=>row[key])
    const last=values.at(-1)
    values.sort((a,b)=>a-b)
    return [last,values[Math.ceil(values.length/2)-1],values[Math.ceil(values.length*.95)-1]]
  }
}

export function localDiagnostics($){
  const toggle=$('diagnosticsEnabled'),live=$('latency'),panel=$('timingPanel')
  const en=document.documentElement.lang==='en'
  const names=en?['Input','Network ≈','Host','Frame','Total']:['Eingabe','Netz ≈','Host','Bild','Gesamt']
  const fields=['input','network','host','display','total']
  let timings,generation=0
  $('diagnosticsTitle').textContent=en?'Local latency diagnostics':'Lokale Verzögerungsdiagnose'
  $('timingHelp').textContent=en?
    'Total runs from input capture to the next frame after the reply. Network estimates the round trip including queues. Host includes the wait for the next update. Only the last 100 accepted moves in this round are kept locally. Switch off to clear.':
    'Gesamt misst von der erfassten Eingabe bis zum ersten Bildaufbau nach der Antwort. Netz schätzt den Hin- und Rückweg samt Warteschlangen. Host enthält die Wartezeit bis zum nächsten Spielstand. Die letzten 100 angenommenen Züge dieser Runde bleiben lokal. Ausschalten löscht die Messung.'
  const head=$('timingTable').createTHead().insertRow()
  const columns=en?['Last','Median','95th %']:['Zuletzt','Median','95. Perz.']
  for(const name of ['ms',...columns]){
    const cell=document.createElement('th')
    cell.textContent=name
    head.append(cell)
  }
  const body=$('timingTable').createTBody()
  const rows=names.map(name=>{
    const row=body.insertRow()
    row.insertCell().textContent=name
    return columns.map(()=>row.insertCell())
  })
  function details(){
    if(!timings||!$('guide').open)return
    const {samples,blocked,missing}=timings
    $('timingCount').textContent=en?
      samples.length+' moves · '+blocked+' blocked · '+missing+' unconfirmed':
      samples.length+' Züge · '+blocked+' blockiert · '+missing+' unbestätigt'
    fields.forEach((key,i)=>timings.stats(key).forEach((value,j)=>{
      rows[i][j].textContent=value===undefined?'–':value.toFixed(1).replace('.',en?'.':',')
    }))
  }
  function reset(){
    timings=toggle.checked?new InputTimings():null
    live.hidden=true
    live.textContent=$('timingCount').textContent=''
    for(const row of rows)for(const cell of row)cell.textContent=''
    panel.hidden=!timings
    details()
  }
  toggle.onchange=reset
  // Background tabs can suspend animation frames indefinitely.
  document.addEventListener('visibilitychange',()=>{
    generation++
    timings?.pending.clear()
    live.hidden=true
  })
  reset()
  return {
    details,reset,
    get active(){return !!timings&&!document.hidden},
    sent(seq,start){
      const now=performance.now()
      timings.sent(seq,start>0&&start<=now?start:now,now)
    },
    updated(pairs,received,playing){
      if(!playing){generation++;live.hidden=true;return}
      const current=timings,missing=current.missing,epoch=generation
      const batch=current.receive(pairs,received)
      if(pairs||missing!==current.missing)details()
      if(batch.length)requestAnimationFrame(()=>{
        if(current!==timings||epoch!==generation||document.hidden)return
        current.frame(batch,performance.now())
        const {seq,total,network}=current.samples.at(-1)
        live.textContent='#'+seq+' · '+Math.round(total)+' ms · '+names[1]+' '+Math.round(network)+' ms'
        live.hidden=false
        details()
      })
    }
  }
}
