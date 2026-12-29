// The host broadcasts the last processed input on each kart. A later
// sequence can acknowledge several sends at once, not necessarily a loss.
// Only record our own continuous stream of successfully submitted inputs.
const capacity=64
const windowSize=60
const lateMs=100,staleMs=150
export function networkMeter(){
  const sentAt=new Float64Array(capacity)
  const recent=new Float64Array(windowSize)
  let count,p95
  let first,last,ackAt,delay,frameAt,skipped,mode
  function reset(){
    first=last=ackAt=delay=frameAt=mode=null
    skipped=count=0
    p95=null
  }
  reset()
  function frame(seq,now,role){
    // The countdown handles engine revs but doesn't advance the input
    // sequence. Spectators likewise have no input to acknowledge.
    if(role!==mode)reset()
    mode=role
    frameAt=now
    if(first==null||!Number.isSafeInteger(seq)||seq<first||seq>last)return
    skipped+=seq-first
    ackAt=now
    // Don't substitute an unrelated time if the ring wrapped in a stall.
    delay=last-seq<capacity?Math.max(0,now-sentAt[seq%capacity]):null
    // A snapshot can confirm multiple inputs at once. Use each retained
    // send time once and ignore overwritten slots after a long stall.
    const start=Math.max(first,last-capacity+1)
    for(let i=start;i<=seq;i++)recent[count++%windowSize]=Math.max(0,now-sentAt[i%capacity])
    if(count>=windowSize&&start<=seq)p95=recent.slice().sort()[Math.ceil(.95*windowSize)-1]
    first=seq===last?null:seq+1
  }
  function sent(seq,now){
    if(mode!=='driver')return
    first??=seq
    last=seq
    sentAt[seq%capacity]=now
  }
  function sample(now,queue=0){
    if(frameAt==null)return {status:'Getrennt'}
    const age=Math.max(0,now-frameAt)
    const open=first==null?0:last-first+1
    const waiting=open>capacity||open>0&&now-sentAt[first%capacity]>=lateMs
    const status=queue>=65536?'Sendestau':age>=staleMs?'Keine Daten':
      waiting||delay>=lateMs?'Verzögert':mode==='start'?'Start':mode==='watch'?'Zuschauend':
      ackAt==null?'Warte …':'Stabil'
    return {status,mode,age,queue,open,skipped,delay,ackAge:ackAt==null?null:Math.max(0,now-ackAt),
      ...(p95!=null?{p95}:{})}
  }
  return {reset,sent,frame,sample}
}

const ms=t=>t==null?'–':Math.round(t)+' ms'
const statuses={Getrennt:'Disconnected',Sendestau:'Send backlog','Keine Daten':'No data',
  'Verzögert':'Delayed',Zuschauend:'Watching','Warte …':'Waiting …',Stabil:'Stable'}
export function networkLines(m,host,en=false){
  const status=en?statuses[m.status]??m.status:m.status
  if(m.mode==null)return status
  const lines=[status]
  if(m.mode==='driver'){
    const tail=m.p95==null?'':' · P95 '+ms(m.p95)
    if(en)lines.push('Response '+ms(m.delay)+tail,'Ack age '+ms(m.ackAge),'Pending '+m.open+' · Superseded '+m.skipped)
    else lines.push('Antwort '+ms(m.delay)+tail,'Bestätigt vor '+ms(m.ackAge),'Offen '+m.open+' · Überholt '+m.skipped)
  }else lines.push((en?'State age ':'Stand vor ')+ms(m.age))
  if(host||m.queue>=65536)lines.push((en?'Send queue ':'Sendepuffer ')+(m.queue<1024?m.queue+' B':Math.ceil(m.queue/1024)+' KiB'))
  return lines.join('\n')
}
