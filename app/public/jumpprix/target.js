import {fps} from './machine.js'
import {allowance,collectionLimit,effective,capturePoints,eventBonus,ticks} from './contest.js'
import {clock,titles} from './territories.js'

const units={coins:'Münzen',dragons:'Drachenmünzen',items:'Items',combo:'Kombo',score:'Punkte',tape:'Bandhöhe'}
const maxValue={dragons:5,tape:50}
const time=n=>(n/fps).toFixed(2).replace('.',',')+' s'
const valueText=(rule,n)=>rule==='tape'?'Bandhöhe '+n:rule==='combo'?'Kombo '+n:n+' '+(n===1?units[rule].slice(0,-1):units[rule])
const amount=(rule,n)=>rule==='score'?n+10:n+1
const margin=n=>Math.abs(n)<6?Math.abs(n)+(Math.abs(n)===1?' Tick':' Ticks'):time(Math.abs(n))
const timing=run=>run.credit?'Lauf '+time(run.time)+' · Abzug −'+run.credit+' s · Gewertet '+time(effective(run)):'Zeit '+time(run.time)
const condition=rule=>rule==='boss'?'Boss besiegen':'Ziel erreichen'
const tasks={combo:'Gegner in Folge treffen',items:'Power-ups sammeln',score:'Punkte sammeln',coins:'Münzen sammeln',dragons:'Drachenmünzen sammeln',tape:'Hoch ins Zielband'}

// The tick of entry counts towards the official time. A tie with the record is a miss.
export function guidance(state,p,id){
  const {match,players,t}=state,{event}=match,site=match.sites[id]
  if(!p||!site)return
  const {rule,best,owner}=site,run=p.run?.id===id?p.run:null
  const credit=run?run.credit:allowance(t,site,p,players.length)
  const elapsed=run?t-run.start:0
  const metric=units[rule],collect=metric&&rule!=='tape'
  const closed=!!collect&&elapsed>collectionLimit
  const target=best?best.time+ticks(credit):0
  const left=target-elapsed-1
  const lead=best&&run?run.value-best.value:0
  const canRaise=metric&&best&&!closed&&best.value<(maxValue[rule]??Infinity)
  const next=canRaise?valueText(rule,amount(rule,best.value)):''
  const ride=rule==='ride',mountedRecord=ride&&best?.value
  const goal=mountedRecord?'Auf Yoshi ins Ziel':condition(rule),details=[]
  let action=goal,short='',duration='',progress=''
  if(!run){
    if(best){
      action=metric?(next?next+' oder ':'')+valueText(rule,best.value)+' unter '+time(target):'Unter '+time(target)
      if(mountedRecord||rule==='boss')details.push(goal)
      if(credit)details.push('Abzug −'+credit+' s'+(metric?' bei gleichem Wert':''))
    }else if(metric)action=tasks[rule]+' und abschließen'
    if(collect)details.push('Wertung bis 180 s')
  }else{
    duration=timing({time:elapsed+1,credit})
    if(rule==='tape'){
      action=best?(left>0?valueText(rule,best.value)+' unter '+time(target):next||'Zeitmarke verpasst'):tasks.tape
      short=action
      if(left>0&&next)details.push('Alternativ '+next)
    }else if(best){
      if(metric&&lead>0){
        short='+'+lead+' · ins Ziel'
        action='Vorsprung +'+lead+' · Ziel erreichen'
      }else if(closed&&lead<0){
        short='Wert zu niedrig'
        action='Es fehlen '+(-lead)+' · Wert gesperrt'
      }else if(metric&&left<=0){
        short=next?'Noch +'+(amount(rule,best.value)-run.value):'Zeit vorbei'
        action=next?'Noch '+(amount(rule,best.value)-run.value)+' für '+next:'Zeitmarke verpasst'
      }else if(metric&&lead<0){
        short='Noch +'+(-lead)
        action='Noch '+(-lead)+' für Gleichstand'
        details.push('Dann unter '+time(target)+(next?' oder '+next:''))
      }else{
        short=left>0?margin(left)+' übrig':left===0?'Zeitgleich':margin(left)+' zurück'
        action=left>0?'Noch '+margin(left)+' · '+goal:short+' · zu spät'
        if(next)details.push('Alternativ '+next)
      }
    }else if(collect&&!closed)action=tasks[rule]+' oder direkt ins Ziel'
    if(mountedRecord&&!p.mounted){
      short='Yoshi fehlt'
      action='Yoshi fehlt am Ziel'
      if(best)details.push(left>0?'Noch '+margin(left):'Zeitmarke verpasst')
    }else if(ride&&best&&!mountedRecord&&(p.mounted||left<=0)){
      short=p.mounted?'Vorsprung mit Yoshi':'Mit Yoshi ins Ziel'
      action='Mit Yoshi ins Ziel für den Rekord'
    }
    if(collect){
      const remaining=Math.min(collectionLimit-elapsed,match.end-t)
      progress='Aktuell '+valueText(rule,run.value)+' · '+(closed?'Sammelstopp nach 180 s':clock(remaining/fps)+' übrig')
    }
  }
  if(ride&&!mountedRecord)details.push(best?'Mit Yoshi schlägst du jede Zeit zu Fuß.':'Auch zu Fuß gültig. Mit Yoshi hast du Vorrang.')
  const own=owner===p.id
  const bonus=own?0:eventBonus(event,id,owner,run?.flawless??true)
  const base=capturePoints(id,owner)
  let reward=(owner?'Übernahme':'Frei')+' +'+(base+bonus)
  if(own)reward=p.improved?.includes(id)?'Eigener Rekord · Bonus erhalten':'+5 einmalig für '+(metric?'mehr Wert oder ':ride&&!mountedRecord?'Yoshi oder ':'')+'mind. 1 s schneller'
  if(bonus)reward+=' · inkl. '+titles[event.kind]+' +'+bonus+(event.kind==='stars'?' ohne Treffer':'')
  else if(!own&&event?.targets.includes(id))reward+=event.kind==='stars'?' · Treffer, kein Bonus':' · Besitzerwechsel, kein Bonus'
  return {action,short,details,progress,duration,reward,credit,closed}
}

export function explainFinish(rule,report){
  const {status,attempt,reference,rival,points,bonus}=report
  const ref=rival||reference
  const gap=ref&&effective(attempt)-effective(ref)
  const delta=ref&&attempt.value-ref.value
  let reason=''
  if(status==='tie')reason='Gleichstand · '+(report.owner?'Besitz bleibt':'weiter frei')
  else if(!ref)reason='Erster Abschluss'
  else if(rule==='ride'&&delta)reason=delta>0?'Mit Yoshi vor dem Lauf zu Fuß':'Rekord mit Yoshi hat Vorrang'
  else if(delta)reason=valueText(rule,attempt.value)+' gegen '+ref.value
  else if(gap)reason=margin(gap)+(gap<0?' schneller':' langsamer')
  else if(rival)reason='Ohne Abzug '+margin(attempt.time-ref.time)+(attempt.time<ref.time?' schneller':' langsamer')
  else reason='Zeitgleich · Rekord bleibt'
  const label=status==='capture'?'Erobert':status==='improved'?'Verbessert':status==='outpaced'?'Duell verloren':status==='tie'?'Patt':'Nicht geschafft'
  const headline=label+(points!=null?' +'+points:'')
  const result=rule==='ride'?(attempt.value?'Mit Yoshi':'Zu Fuß'):units[rule]?valueText(rule,attempt.value):''
  const detail=[result,timing(attempt),ref?'Vergleich '+time(effective(ref)):'',bonus?'inkl. '+bonus+' Bonus':''].filter(Boolean).join(' · ')
  return {headline,reason,detail}
}
