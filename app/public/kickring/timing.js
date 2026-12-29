// Enabled only by the isolated test server. Browser and server clocks have
// different origins, so only subtract timestamps from the same clock.
export function createTiming(){
 const rows=[],pending=new Map()
 let painting=null
 const panel=document.createElement('output')
 panel.style.cssText='position:fixed;bottom:2px;left:2px;z-index:10;pointer-events:none;background:#07132def;color:#fff;padding:3px 6px;font:11px monospace'
 panel.textContent='Kickring · ms'
 document.body.append(panel)
 function reset(){
  pending.clear()
  painting=null
 }
 return {
  snapshot:()=>rows.map(row=>({...row})),
  reset,
  start(msg,action,device,at){
   const row={seq:msg.seq,press:msg.press,round:msg.round,action,device,at,sent:performance.now()}
   rows.push(row)
   if(rows.length>512)pending.delete(rows.shift().seq)
   pending.set(msg.seq,row)
   msg.probe=true
  },
  receive(frame){
   if(frame.paused||frame.end||!frame.p||frame.delay>0)return reset()
   const p=frame.probe,row=p&&pending.get(p.seq)
   if(!row||row.round!==frame.round)return
   pending.delete(p.seq)
   row.step=p.step
   row.wait=p.applied-p.received
   row.publish=p.sent-p.applied
   row.received=performance.now()
   row.roundTrip=row.received-row.sent
   painting=row
  },
  draw(frame){
   if(!painting)return
   const row=painting
   painting=null
   row.drawn=performance.now()
   row.exact=frame.probe?.seq===row.seq
   row.render=row.drawn-row.received
   row.total=row.drawn-row.at
   panel.textContent='#'+row.seq+' · t'+row.step+' · WS '+row.roundTrip.toFixed(1)+' · draw '+row.render.toFixed(1)+' · Σ '+row.total.toFixed(1)+' ms'
  }
 }
}
