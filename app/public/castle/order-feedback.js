// Receipts belong to one connection. An older response can close its own
// queued spell, but must never replace a more recent click on the field.
export class Orders{
 seq=0
 pending=new Map()
 begin(type,data){
  if(!['move','attack','patrol','follow','cast','revive','stop','build'].includes(type))return
  const seq=++this.seq
  this.pending.set(seq,{type,data})
  return seq
 }
 receive({seq,status,message,position}){
  const entry=this.pending.get(seq)
  if(!entry)return
  const {type,data}=entry
  const waiting=type==='cast'&&(status==='approach'||status==='queued')||
   type==='build'&&(status==='accepted'||status==='queued')
  if(waiting){
   if(entry.waiting)return
   entry.waiting=true
  }else this.pending.delete(seq)
  if(status==='cancelled'||status==='building')return
  const current=seq===this.seq
  if(!current&&type!=='cast'&&type!=='build')return
  const failed=status==='failed'||status==='refunded'
  if(failed&&type==='cast'){
   if(message==='Sichtbares Ziel wählen')message='Ziel weg'
   message+=' · kein Mana verbraucht'
  }
  return {seq,status,message,position,type,data,current,failed,
   voice:current&&!failed&&['attack','move','follow','patrol'].includes(type)
    ?type==='attack'||data.attack?'attack':'move':null}
 }
 reset(){this.pending.clear()}
}

// The fallen player's clock always follows the helper closest to completion.
// Reading the shared timer also handles pause, fast-forward and reconnect.
export function rescueProgress(team,hero){
 if(!team.hp)return
 let helper=hero
 if(hero.dead){
  helper=null
  for(const a of team.heroes){
   const ch=a.channel
   if(ch?.id!==hero.id||ch.deaths!==hero.deaths||a.dead)continue
   if(!helper||(!ch.approach&&helper.channel.approach)||ch.time<helper.channel.time)helper=a
  }
 }
 if(!helper?.channel)return
 const {time,approach,id,deaths}=helper.channel
 const target=team.heroes.find(a=>a.id===id)
 if(!target?.dead||target.deaths!==deaths)return
 return {id,helper:helper.slot,time,approach,receiving:hero.dead>0}
}

export function rescueOutcome(before,team,hero){
 if(!before||!team.hp)return
 const old=before.heroes.find(a=>a.id===hero.id)
 if(!old)return
 const prior=rescueProgress(before,old)
 const saved=team.heroes.find(a=>!a.dead&&a.savedBy!=null&&(a.id===hero.id||a.savedBy===hero.slot)&&
  before.heroes.some(b=>b.id===a.id&&b.dead&&b.deaths===a.deaths))
 if(saved)return {success:true,text:saved.id===hero.id?'Wiederbelebt':'Verbündeten wiederbelebt'}
 if(!prior||rescueProgress(team,hero))return
 const target=team.heroes.find(a=>a.id===prior.id)
 if(target&&!target.dead)return {success:false,text:target.savedBy!=null?'Bereits gerettet':'Bereits zurückgekehrt'}
 return {success:false,text:'Rettung unterbrochen'}
}

// Local diagnostics, one clock domain. No timestamps, names or targets go on
// the wire. A receipt is not a displayed frame. Only count a marker that was
// actually drawn, then wait for the following visible rendering opportunity.
export class OrderTiming{
 enabled=false
 samples=[]
 reset(){
  this.active=null
  this.samples.length=0
 }
 toggle(){
  this.reset()
  this.enabled=!this.enabled
 }
 begin(seq,type,input,sent){
  this.active=null
  if(!this.enabled||type==='stop'||!Number.isFinite(input)||input<0||input>sent)return false
  const row={seq,type,input,send:sent-input}
  if(this.samples.length===100)this.samples.shift()
  this.samples.push(row)
  this.active=row
  return true
 }
 receive({seq,tick,status},now){
  const row=this.active
  if(!row||row.seq!==seq||row.ack!=null)return
  row.ack=now-row.input
  row.tick=tick
  row.status=status
 }
 drawn(seq,now,nextFrame){
  const row=this.active
  if(!row||row.seq!==seq||row.ack==null)return
  this.active=null
  row.draw=now-row.input
  nextFrame(time=>{row.frame=time-row.input})
 }
 summary(){
  const rows=this.samples.filter(r=>r.frame!=null)
  const count=rows.length+' von '+this.samples.length
  if(!rows.length)return '<p>'+count+' sichtbar · Ziel auf der Karte wählen</p>'
  const times=(key,label)=>{
   const a=rows.map(r=>r[key]).sort((a,b)=>a-b)
   const pct=p=>Math.round(a[Math.ceil(p*a.length)-1])
   return '<tr><th scope="row">'+label+'</th><td>'+pct(.5)+' ms</td><td>'+pct(.95)+' ms</td></tr>'
  }
  return '<table><caption>'+count+' Zielbefehlen sichtbar</caption>'+
   '<thead><tr><th>Ab Eingabe</th><th>Median</th><th title="95 Prozent der Messwerte liegen bei oder unter diesem Wert">P95</th></tr></thead><tbody>'+
   times('ack','Serverantwort')+times('draw','Markierung gezeichnet')+times('frame','Nächster Bildtakt')+'</tbody></table>'
 }
}
