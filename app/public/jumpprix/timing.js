// Durations in ms. No absolute host timestamps, player IDs or button values.
export function inputTiming(now=()=>performance.now()){
  const pending=new Map(),history=[]
  let enabled=false,edge,missing=0
  function reset(){
    pending.clear();history.length=0;edge=undefined;missing=0
  }
  return {
    get enabled(){return enabled},
    enable(value){reset();enabled=value},
    reset,
    change(){if(enabled)edge??=now()},
    sample(seq){
      if(!enabled)return
      const start=now()
      if(pending.size>=32){pending.delete(pending.keys().next().value);missing++}
      pending.set(seq,{input:edge??start,changed:edge!=null,start})
      edge=undefined
    },
    sent(first,last){
      if(!enabled)return
      const sent=now()
      for(let i=first;i<=last;i++)pending.get(i).sent=sent
    },
    receive(samples,confirmed){
      if(!enabled)return
      const received=now()
      for(const [seq,queue,worker,send] of samples||[]){
        const entry=pending.get(seq)
        if(!entry||seq>confirmed)continue
        const {input,changed,start,sent}=entry
        pending.delete(seq)
        history.push({seq,changed,wait:start-input,local:sent-start,queue,worker,send,
          transport:Math.max(0,received-sent-queue-worker-send),total:received-input})
        if(history.length>256)history.shift()
      }
      for(const seq of pending.keys())if(seq<=confirmed){pending.delete(seq);missing++}
    },
    report(){
      const actions=history.filter(row=>row.changed)
      const rows=actions.length?actions:history
      const percentile=(key,q=.5)=>{
        const list=rows.map(row=>row[key]).sort((a,b)=>a-b)
        return Math.round(list[Math.ceil(q*list.length)-1]||0)
      }
      return {history:history.slice(),missing,actions:actions.length,
        text:!rows.length?'Warte auf Bestätigung …':[
          rows.length+(actions.length?' Eingabewechsel':' Spielschritte')+' · '+missing+' Lücken',
          'Bestätigung '+percentile('total')+' ms · p95 '+percentile('total',.95)+' ms',
          'Eingabewartezeit '+percentile('wait')+' · lokal '+percentile('local')+' ms',
          'Host-Wartezeit '+percentile('queue')+' · Prüfung '+percentile('worker')+' · Versandwartezeit '+percentile('send')+' ms',
          'Übertragung inkl. Browser ca. '+percentile('transport')+' ms'
        ].join('\n')}
    }
  }
}
