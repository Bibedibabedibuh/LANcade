import {breakdown,placement,trialRates,timeRate,heightRate,goal,HZ} from './rules.js'
import {registerRoomSettings} from '../room-settings.js'

const en=document.documentElement.lang==='en'
const t=(de,english)=>en?english:de
const format=new Intl.NumberFormat(en?'en-US':'de-DE')
const number=n=>format.format(n)
const signed=n=>n>0?'+'+number(n):number(n)
const height=p=>(p.best/100).toFixed(2).replace('.',en?'.':',')+' m'
const rateText=rate=>rate+t(' Pkt./s',' pts/s')
const $=id=>document.getElementById(id)
function node(tag,cls,content){
  const el=document.createElement(tag)
  el.className=cls
  if(content!=null)el.textContent=content
  return el
}

export function scoreMenu(settings,host){
  const active=settings.seconds>=120
  const rate=timeRate(settings),metres=active?goal(settings):100,perMetre=heightRate(settings)
  $('bonusGuide').textContent=(rate?t(
    'Beim Andocken erhältst du '+rate+' Punkte pro Restsekunde. Sekundenbruchteile zählen mit. Der Traktorstrahl gibt keinen Zeitbonus. ',
    'Dock to earn '+rate+' points per second left, including fractions of a second. The tractor beam gives no time bonus. '):'')+
    t('Ist die Spitze außer Sicht, zeigt die kleine Krone deinen Punkterückstand.',
      'When the leader is off screen, the small crown shows your points deficit.')
  $('timeTrial').hidden=settings.timeRate==null
  if(settings.timeRate!=null){
    const select=$('timeRate')
    if(!select.options.length){
      $('rateLabel').textContent=t('Zeit im Tank','Time in the tank')
      for(const rate of trialRates)select.add(new Option(rateText(rate),rate))
      // Reset the experiment with the room. Never save a trial rate as a regular preset.
      registerRoomSettings('hoehenrausch',{
        defaults:()=>({timeRate:0}),read:()=>({}),
        apply:values=>{
          if(values.timeRate===0&&select.value!=='0'){
            select.value='0'
            select.dispatchEvent(new Event('change',{bubbles:true}))
          }
        }
      })
    }
    select.value=settings.timeRate
    select.disabled=!host||!active
    $('trialInfo').textContent=t('Lokaler Versuch ohne Cup. ','Local trial, no Cup. ')+
      (active?t('Nur wer selbst andockt, erhält den Zeitbonus.','Dock yourself to earn points for the time left.'):
        t('Zeitbonus ab 120 Sekunden.','Time bonus from 120 seconds.'))
  }
  const extra=rate?' + 4 s × '+rate:''
  $('scoreExample').textContent=metres+' m × '+perMetre+' + 4 '+t('Uran','uranium')+' × 25'+extra+' = '+
    number(metres*perMetre+100+4*rate)+' '+t('Punkte','points')
}

export function scoreRule(settings){
  const base=heightRate(settings)+t(' Punkte pro Meter Besthöhe und 25 pro Uran.',' points per metre of best height and 25 per uranium.')
  return timeRate(settings)?base+' '+t('Andocken · ','Docking · ')+rateText(timeRate(settings))+
    t(' Restzeit, auf ganze Punkte gerundet.',' left, rounded to whole points.'):base
}

function verdict({me,rival,diff,reason,shared}){
  if(reason==='dnf')return t('Aufgegeben · ohne Platzierung','Withdrew · unranked')
  if(reason==='solo')return t('Einzige gewertete Person','Only ranked player')
  const rank=shared?t('Geteilter Platz ','Shared rank ')+me.rank:t('Platz ','Rank ')+me.rank
  if(reason==='tie')return rank+t(' · Gleichstand',' · tie')
  const win=me.rank===1
  const position=(win?t('vor ','ahead of '):t('hinter ','behind '))+rival.name
  if(reason==='height')return rank+' · '+position+t(' · Punktgleich, Besthöhe entscheidet',' · Equal points, height wins')
  if(reason==='finish')return rank+' · '+position+t(' · Punkte und Höhe gleich, Andockzeit entscheidet',' · Equal points and height, docking time wins')
  const gap=number(Math.abs(diff))+' '+(Math.abs(diff)===1?t('Punkt','point'):t('Punkte','points'))
  return rank+' · '+gap+' '+position
}

function equation(p,active){
  const v=breakdown(p)
  return [v.height,v.cargo,...(active?[v.time]:[])].map(number).join(' + ')+' = '+number(v.total)
}

// Keep the personal comparison out of the public leaderboard. Use the same
// dialog as the other statistics so the award sequence needs no extra step.
export function resultExplanation(rows,id,settings){
  const place=placement(rows,id)
  if(!place)return null
  const {me,rival,reason}=place,active=timeRate(settings)>0
  const label=verdict(place)
  const button=node('button','pogo-verdict')
  button.type='button'
  button.translate=false
  button.setAttribute('aria-haspopup','dialog')
  button.append(node('b','',label))
  if(me.rank)button.append(node('span','pogo-sum',equation(me,active)))
  button.append(node('span','pogo-open',me.rank?t('Zur Rechnung ›','Score details ›'):t('Statistik ›','Statistics ›')))
  const report=node('section','pogo-report')
  report.translate=false
  report.append(node('strong','',t('Warum dieser Platz?','Why this rank?')),node('div','pogo-reason',label))
  if(!me.rank)return {button,report}
  const grid=node('div','pogo-grid')
  const a=breakdown(me),b=rival&&breakdown(rival)
  grid.classList.toggle('alone',!rival)
  grid.append(node('span','',t('Punkte','Points')),node('b','',t('Du','You')))
  if(rival)grid.append(node('b','',rival.name),node('span','',t('Differenz','Difference')))
  function row(key,title,detail){
    const name=node('span','pogo-'+key,title)
    if(key==='cargo')name.prepend(Object.assign(document.createElement('img'),{src:'art/gem.webp',alt:''}))
    grid.append(name)
    for(const [p,points] of [[me,a],[rival,b]]){
      if(!p)continue
      const cell=node('b','pogo-'+key,number(points[key]))
      if(detail)cell.append(node('small','',detail(p)))
      grid.append(cell)
    }
    if(rival)grid.append(node('b','pogo-'+key,signed(a[key]-b[key])))
  }
  row('height',t('↑ Höhe','↑ Height'),height)
  row('cargo',t('Uran','Uranium'),p=>p.uranium+' × 25')
  if(active)row('time',t('◷ Restzeit','◷ Time left'),p=>p.finish==null?'–':((settings.seconds*HZ-p.finish)/HZ).toFixed(3).replace('.',en?'.':',')+' s')
  row('total',t('Gesamt','Total'))
  report.append(grid)
  if(reason==='finish'){
    const time=p=>p.finish==null?t('nicht angedockt','not docked'):(p.finish/HZ).toFixed(3).replace('.',en?'.':',')+' s'
    report.append(node('div','pogo-rule',t('Andocken · Du ','Docking · You ')+time(me)+' · '+rival.name+' '+time(rival)))
  }
  return {button,report}
}
