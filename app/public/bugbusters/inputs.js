import {move} from './rules.js'

// Keep requests separate from the authoritative board. Only the local player
// gets an intent marker. A sequence acknowledgement alone is not a success.
export function inputTracker(fx,announce){
 let pending=[],signal,lastStep=-Infinity
 function reset(){
  pending=[];signal=null;lastStep=-Infinity
  announce('')
 }
 function sound(action,now,confirmed=false){
  if(action==='down'||action==='drop')return
  if(now-lastStep>95||confirmed&&(action==='cw'||action==='ccw')){
   fx(action);lastStep=now
  }
 }
 function show(p,shared,now){
  const drop=pending.find(m=>m.action==='drop')
  const m=drop||pending.at(-1)
  if(drop&&!shared)p.intent={status:'landing'}
  else if(shared&&m&&(!m.repeat||drop))p.intent={status:m.waiting?'waiting':'sent',action:m.action}
  else p.intent=signal?.until>now?signal:null
  announce(p.intent?.status||'',p.intent?.action)
 }
 function request(p,m,shared,repeat=false,now=performance.now()){
  pending.push({...m,field:p.field,repeat})
  if(!repeat)signal=null
  if(!shared&&m.action!=='drop'){
   const next=move(p.grid,p.active,m.action)
   if(next!==p.active){
    p.active=next
    sound(m.action,now)
   }
  }
  show(p,shared,now)
 }
 function update(p,msg,now=performance.now()){
  if(!p?.active||p.quit||msg.end!=null&&msg.time>=msg.end)return reset()
  const shared=msg.options.mode==='shared'
  const current=m=>m.round===msg.round&&m.field===p.field&&m.pair===p.pair
  if(signal&&!current(signal))signal=null
  pending=pending.filter(current)
  for(const r of msg.replies||[]){
   const i=pending.findIndex(m=>m.seq===r.seq&&m.pair===r.pair&&m.field===r.field)
   if(i<0)continue
   const m=pending[i]
   if(r.status==='waiting'){m.waiting=true;continue}
   pending.splice(i,1)
   if(!shared||r.status==='stale')continue
   if(r.status==='applied'){
    // Confirmed drops have their own board event, including sound.
    if(m.action==='drop')continue
    sound(m.action,now,true)
    signal={...m,status:'applied',until:now+(m.action==='cw'||m.action==='ccw'?100:80)}
   }else if(!m.repeat||signal?.action!==m.action||signal.status==='applied'){
    signal={...m,status:r.status,until:now+220}
   }
  }
  pending=pending.filter(m=>m.seq>p.ack)
  if(!shared)for(const m of pending)if(m.action!=='drop')p.active=move(p.grid,p.active,m.action)
  show(p,shared,now)
 }
 return {request,update,reset}
}
