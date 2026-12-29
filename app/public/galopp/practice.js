// Samples never leave this client. Only the sequence number is echoed.
export function timingStats(root,en,send){
  const field=id=>root.querySelector('#'+id)
  const offset=field('tapOffset'),ping=field('tapPing'),ack=field('tapAck')
  if(en){
    offset.previousElementSibling.textContent='Beat'
    ack.previousElementSibling.textContent='Reply'
  }
  const samples=new Map()
  let seq=0,timeout
  const ms=value=>value==null?'–':Math.round(value)+' ms'
  function reset(){
    clearTimeout(timeout)
    samples.clear()
    root.hidden=true
  }
  function tap(now,error,rest=false){
    root.hidden=false
    offset.textContent=rest?(en?'Rest':'Pause'):error==null?'–':(Math.round(error)>0?'+':'')+ms(error)
    field('tapHelp').textContent=en?'− early · + late · Reply measures the round trip.':
      '− zu früh · + zu spät · Antwort misst Hin- und Rückweg.'
    ping.textContent='–'
    ack.textContent='…'
    samples.set(++seq,{now})
    if(samples.size>32)samples.delete(samples.keys().next().value)
    clearTimeout(timeout)
    timeout=setTimeout(()=>{ack.textContent='–'},2000)
    send({type:'rehearse',seq})
  }
  function confirm(msg,now){
    const sample=samples.get(msg.seq)
    if(!sample||sample.reply!=null)return
    sample.reply=now-sample.now
    if(msg.seq!==seq)return
    clearTimeout(timeout)
    ping.textContent=ms(msg.ping)
    ack.textContent=ms(sample.reply)
  }
  return {tap,confirm,reset}
}
