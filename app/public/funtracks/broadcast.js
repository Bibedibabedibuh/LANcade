import {markerColor} from './minimap.js'
import {tracks} from './tracks.js'

const $=id=>document.getElementById(id)
const t=(de,en)=>document.documentElement.lang==='en'?en:de
const tag=(name,text)=>{
  const el=document.createElement(name)
  el.textContent=text
  el.translate=false
  return el
}
const label=p=>window.lcPersonal?.names===false?'#'+(p.slot+1):p.name
const active=p=>!p.finish&&!p.dnf&&!p.outAt
const order=(a,b)=>Number(!!a.dnf)-Number(!!b.dnf)||Number(!!a.outAt)-Number(!!b.outAt)||
  (a.outAt?b.outAt-a.outAt:(a.rank??99)-(b.rank??99))
const color=markerColor

export function broadcast(state,focus,self,driving){
  const button=$('tvToggle'),tv=$('tv')
  const last=state.raceMode==='last',cup=state.raceMode==='cup'
  const field=state.players.slice().sort(order)
  const runners=field.filter(active)
  const info=$('raceInfo')
  const sprint=state.raceMode==='sprint'
  const lapTime=ms=>ms==null?'–':new Date(Math.max(0,ms)).toISOString().slice(14,23)
  info.hidden=!last&&!cup&&!sprint
  info.classList.remove('danger')
  if(sprint){
    const since=state.elapsed-(focus.splits?.at(-1)??0)
    const justCrossed=focus.lastLap&&since<3500
    const lap=justCrossed?t('Letzte','Last'):t('Runde','Lap')
    info.textContent=justCrossed&&focus.bestNumber===focus.laps?
      t('Neue Bestzeit ','New best ')+lapTime(focus.bestLap):
      lap+' '+lapTime(justCrossed?focus.lastLap:since)+' · '+t('Bestzeit ','Best ')+lapTime(focus.bestLap)
    info.classList.toggle('danger',state.end-state.elapsed<=10000)
  }else if(last){
    const danger=runners.at(-1)
    const seconds=Math.max(0,Math.ceil((state.cut-state.elapsed)/1000))
    info.classList.toggle('danger',!!self&&danger===self)
    info.textContent=(self?.outAt?t('Ausgeschieden','Eliminated')+' · ':'')+
      runners.length+' '+t('im Rennen','left')+' · '+(danger?label(danger)+' · ':'')+t('Aus in ','Out in ')+seconds+' s'
  }else if(cup){
    info.classList.remove('danger')
    const points=focus.team?field.reduce((n,p)=>n+(p.team===focus.team&&!p.withdrawn?p.cupPoints??0:0),0):focus.cupPoints
    info.textContent='CUP  '+(state.stage+1)+'/'+tracks.length+' · '+(focus.team?'Team '+focus.team:tracks[state.track])+' · '+(points??0)+' P'
  }
  button.hidden=driving
  tv.hidden=!driving&&button.ariaPressed!=='true'
  tv.classList.toggle('compact',driving)
  if(tv.hidden)return
  $('broadcast').replaceChildren(tag('b',driving?t('RANG','POS'):'● LIVE'),tag('span',tracks[state.track]))
  const tower=$('tower')
  tower.replaceChildren(...field.map(p=>{
    const row=tag('div','')
    row.style.setProperty('--paint',color(p))
    row.className=p===focus?'focus':p.outAt||p.dnf?'out':''
    const status=p.dnf?'DNF':p.outAt?'OUT':sprint?lapTime(p.bestLap):p.finish?t('Ziel','Finish'):p.rank===1?t('Spitze','Leader'):
      p.gapMs==null?'—':'+'+(p.gapMs/1000).toFixed(2)+' s'
    row.append(tag('b',p.dnf?'–':p.rank??'–'),tag('span',(p.team?'T'+p.team+' · ':'')+label(p)),tag('em',status))
    return row
  }))
  if(driving)return
  const forecast=$('forecast')
  if(sprint){
    forecast.textContent=label(focus)+' · '+t('Bestzeit ','Best ')+lapTime(focus.bestLap)
    return
  }
  const target=runners.find(p=>p.rank===focus.rank-1)
  let caption=target?t('Kampf um P','Battle for P')+target.rank+' · '+label(target)+' / '+label(focus):
    'P'+focus.rank+' · '+label(focus)
  if(state.teamMode==='pairs'&&!last&&!cup){
    const teams=new Map()
    for(const p of field){
      if(p.dnf)continue
      const team=teams.get(p.team)??{id:p.team,n:0,points:0,last:0}
      team.n++
      team.points+=3*(field.length+1-p.rank)
      team.last=Math.max(team.last,p.rank)
      teams.set(p.team,team)
    }
    const best=[...teams.values()].sort((a,b)=>b.n-a.n||b.points-a.points||a.last-b.last)[0]
    if(best)caption+=t(' · Prognose vor Boni · Team ',' · Before bonuses · Team ')+best.id+' · '+best.points+' P'
  }
  forecast.textContent=caption
}

export function intermission(state,id,titles){
  const {players,stage,track,interval}=state
  $('leg').textContent='CUP  '+(stage+1)+' / '+tracks.length+'   ·   '+tracks[track]+'   ·   '+t('Zwischenstand','Standings')
  const photo=$('nextPhoto')
  const src='/funtracks/'+(window.lcPersonal?.graphicsSet===1?'ignition':'retro')+'/'+interval.next
  if(photo.getAttribute('src')!==src)photo.src=src
  photo.style.transform=state.mirror?'scaleX(-1)':''
  $('nextTrack').textContent=t('Weiter auf ','Next up · ')+tracks[interval.next]+'  ·  '+interval.seconds+' s'
  const table=$('cupTable')
  table.replaceChildren(...players.slice().sort((a,b)=>(a.rank??99)-(b.rank??99)).map(p=>{
    const row=tag('div',''),leg=p.history.at(-1)
    row.classList.toggle('own',p.id===id)
    row.style.setProperty('--paint',color(p))
    row.append(tag('b',p.rank??'–'),tag('span',(p.team?'T'+p.team+' · ':'')+label(p)),tag('em',leg.place?'+'+leg.points:'DNF'),tag('strong',(state.boards.at(-1)[p.slot].total??'–')+' P'))
    return row
  }))
  $('legAwards').replaceChildren(...interval.awards.map(a=>tag('span',
    t(a.name,titles[a.key][0])+' · '+label(players.find(p=>p.id===a.id))+' +'+a.points)))
}
