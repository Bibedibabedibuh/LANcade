import {cm,hallTicks,HZ,rides,tips,shotPhase,stageOf,rocketReportTicks} from './rules.js'

const outcomes={
  hit:['Treffer','Hit'],dodged:['Ausgewichen','Dodged'],shield:['Schild','Shield'],
  vehicle:['Fahrzeug','Vehicle'],blocked:['Abgewehrt','Blocked']
}

// A newer report supersedes the last one, even when a warning suppresses it.
// The reliable socket delivers events in order. Never restart a hidden badge.
export class RocketFeedback{
  last=-1
  receive(state,me,event){
    if(event&&me&&event.round===state.round&&event.source===me.slot&&event.target!==me.slot&&
       state.players[event.target]?.slot===event.target&&
       event.at<=state.tick&&event.at>this.last&&Object.hasOwn(outcomes,event.outcome)){
      this.last=event.at
      this.current=event
    }
    const r=this.current
    if(!r)return
    const target=state.players[r.target]
    if(!me||me.dnf||me.online===false||me.shot||state.tick-me.hit<54||state.tick-me.boom<42||
       !target||target.dnf||target===me||r.round!==state.round||state.tick-r.at>=rocketReportTicks)
      this.current=null
  }
  badge(t,en=false){
    const r=this.current
    if(!r||t<r.at||t>=r.at+rocketReportTicks)return
    return {text:outcomes[r.outcome][+en],alpha:Math.min(1,(r.at+rocketReportTicks-t)/6)}
  }
}

export function distance(delta,en){
  if(delta<10)return delta+' cm'
  const value=(delta/100).toFixed(1)
  return (en?value:value.replace('.',','))+' m'
}

// Only use authoritative, ranked snapshots. The local six-tick flight
// prediction can put two neighbours in a different order for a frame.
export class RaceGap{
  update(list,focus,t,nearby=true,en=false){
    const me=list.find(p=>p.id===focus)
    const active=list.filter(p=>!p.dnf&&p.online!==false)
    const reset=this.focus!==focus||this.tick>t||this.nearby!==nearby
    this.focus=focus
    this.tick=t
    this.nearby=nearby
    if(reset||t<hallTicks||!nearby)this.pending=this.stable=null
    if(list.length===1)return 'SOLO'
    if(!me||me.dnf||me.online===false)return '–'
    const first=en?'LEAD':'SPITZE'
    const tied=en?'TIED':'GLEICHAUF'
    const diff=p=>distance(Math.abs(cm(p)-cm(me)),en)
    if(!nearby||t<hallTicks){
      if(me.rank===1)return first
      return '−'+diff(list[0])
    }
    const ahead=active.findLast(p=>cm(p)>cm(me))
    const shared=active.some(p=>p.id!==focus&&cm(p)===cm(me))
    const behind=active.find(p=>cm(p)<cm(me))
    const target=ahead??(!shared&&behind)
    const key=ahead?'ahead'+ahead.rank:shared?'tie':behind?'chase'+behind.rank:'alone'
    const label=ahead?'P'+ahead.rank+' · −'+diff(ahead):shared?tied:
      behind?'P'+behind.rank+' · +'+diff(behind):me.rank===1?first:'–'
    if(this.stable==null)this.stable=key
    if(key===this.stable)this.pending=null
    else{
      if(this.pending!==key){this.pending=key;this.since=t}
      if(t-this.since<.6*HZ)return this.lastTarget&&active.some(p=>p.id===this.lastTarget)?this.label:'–'
      this.stable=key
      this.pending=null
    }
    this.lastTarget=target?.id
    this.label=label
    return label
  }
}

export function mainDuel(p,players){
  let best=null
  for(const other of players){
    if(other.slot===p.slot||other.dnf)continue
    const won=p.duels?.[other.slot]??0,lost=other.duels?.[p.slot]??0
    const total=won+lost
    if(total&&(!best||total>best.total||total===best.total&&other.slot<best.slot)){
      best={slot:other.slot,name:other.name,won,lost,total}
    }
  }
  return best
}

export function lessonText(lesson,en=false){
  if(!lesson)return ''
  const {kind,at}=lesson
  const lines={
    wake:['Kurze Spur · 0,3 s bis zur ersten Schubstufe','Short trail · stay for 0.3 s to charge'],
    combo:['Serie beendet · innerhalb von drei Münzpositionen wieder sammeln','Combo ended · collect within three coin columns'],
    rocket:['Rakete · nach dem Fixieren die Höhe wechseln','Rocket · change altitude after lock-on']
  }
  return Math.floor(at/HZ)+' s · '+lines[kind][+en]
}

const commands=['Hold to rise','Tap to jump · hold for height','Hold to charge · release to jump','Tap for lift · hold to glide','Tap to flip','Tap to jump to target','Hold to dive · release to surface','Hold to dive · release to rise']
export function guidance(p,t,en=false){
  const alarm=shotPhase(p,t)
  if(alarm)return {alarm,banner:alarm==='target'?(en?'TRACKING':'ZIEL ERFASST'):(en?'CHANGE HEIGHT!':'HÖHE WECHSELN!')}
  const vehicle=p.ride&&p.until>t&&p.rideHelpUntil>t
  if(vehicle)return {vehicle:true,info:rides[p.ride]+' · '+(en?commands[p.ride]:tips[p.ride])}
  if(p.chain){
    const stage=stageOf(p.chain)
    return {info:stage?(en?'Leave trail for boost · Level ':'Spur verlassen für Schub · Stufe ')+stage:
      (en?'Slipstream · stay in the trail':'Windschatten · In der Spur bleiben')}
  }
  return {}
}

export function passSource(p,players,t){
  const pass=p.lastPass
  if(!pass||t<pass.at||t-pass.at>=1.2*HZ)return
  return players.find(q=>q.slot===pass.slot&&!q.dnf)
}
