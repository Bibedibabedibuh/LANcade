import {inside,distance} from '../../public/castle/rules.js'

// Only retain active calls and the last confirmed rescue per pair.
export class TeamCalls{
 active=new Map()
 last=new Map()
 rescues=new Map()
 sequence=0
 prune(tick){
  for(const [slot,p] of this.active)if(tick>=p.until)this.active.delete(slot)
 }
 command(t,h,m,tick){
  this.prune(tick)
  const {slot}=h
  if(m.type==='call'){
   if(!['hold','help','build'].includes(m.kind)||!inside(m,t.nav.map))return
   if(tick-(this.last.get(slot)??-Infinity)<30)return 'Warte drei Sekunden zwischen Rufen.'
   if(!this.active.has(slot)&&this.active.size>=3)return 'Drei Teamrufe sind bereits aktiv.'
   this.last.set(slot,tick)
   this.active.set(slot,{slot,id:++this.sequence,kind:m.kind,x:m.x,y:m.y,tick,until:tick+120})
   return
  }
  const p=this.active.get(m.slot)
  if(!p||m.id!==p.id)return
  if(m.type==='cancelCall'){
   if(slot===p.slot)this.active.delete(slot)
  }else if(p.slot!==slot&&p.helper==null)p.helper=slot
 }
 snapshot(pings,tick){
  this.prune(tick)
  return [...pings.values()].filter(p=>tick-p.tick<50).concat([...this.active.values()].map(p=>({...p}))).sort((a,b)=>a.tick-b.tick)
 }
 rescued(helper,fallen,tick){
  const p=this.active.get(fallen.slot)
  if(p?.kind!=='help'||p.helper!==helper.slot||tick>=p.until||distance(p,fallen)>160)return
  this.rescues.set(p.slot+'-'+p.helper,{slot:p.slot,helper:p.helper,tick})
  this.active.delete(p.slot)
 }
 forPlayer(slot){
  return [...this.rescues.values()].filter(r=>r.slot===slot||r.helper===slot)
 }
}
