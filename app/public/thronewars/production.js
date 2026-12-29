import {buildTicks,productionTicks} from './kingdoms.js'

// An upgrade restarts this building's clock. Another plot may now finish first.
export function firstWave(p,tick,end,speed=1){
  if(p.firstTrained!=null)return
  const en=globalThis.document?.documentElement.lang==='en'
  let plot,at=Infinity,build=buildTicks
  for(const [i,b] of p.plots.entries()){
    if(!b)continue
    const next=b.ready+productionTicks*(1+Math.max(0,Math.floor((tick-b.ready)/productionTicks)))
    if(next<at){plot=i;at=next;build=Math.max(0,b.ready-tick)}
  }
  const train=plot==null||build?productionTicks:at-tick
  const stage=p.plots[plot]?.upgrading?(en?'Upgrade':'Ausbau'):(en?'Build':'Bau')
  const duration=t=>Math.ceil(t/10)+' s'
  const timing=(build?stage+' '+duration(build)+' → ':'')+(en?'Train ':'Ausbildung ')+duration(train)
  const status=plot==null?'':at>end?(en?'Round ends first':'Rundenende vor Ausbildung'):
    p.full?.[plot]?(en?'Waiting · 3/3 in field':'Wartet · 3/3 im Feld'):''
  return {plot,status,timing:timing+(speed===2&&plot!=null?' · ≈'+duration((build+train)/2)+' real':'')}
}

export function buildTimer(b,tick,duration=buildTicks){
  if(!b||tick>=b.ready)return null
  const remaining=b.ready-tick
  return {label:b.upgrading?'Ausbau':'Bau',seconds:Math.ceil(remaining/10),
    progress:(duration-remaining)/duration}
}

// The server's completion tick starts the first full production cycle.
export function productionTimers(b,tick,full,end){
  const build=buildTimer(b,tick)
  if(build)return {build,unit:null}
  const elapsed=(tick-b.ready)%productionTicks
  const remaining=productionTicks-elapsed
  const status=tick+remaining>end?'Rundenende':full?'Limit 3/3':''
  return {build:null,unit:{label:'Einheit',status,seconds:Math.ceil(remaining/10),
    progress:status?0:elapsed/productionTicks}}
}

export function paintTimers(c,point,timers){
  const {build,unit}=timers
  const r=Math.max(9,Math.min(14,point.k*13))
  const y=Math.round(point.y+3*point.k)
  c.save()
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='bold '+Math.round(r*.96)+'px Segoe UI, sans-serif'
  function pie(timer,x,color){
    const start=-Math.PI/2
    c.beginPath();c.arc(x,y,r,0,Math.PI*2)
    c.fillStyle='#15110e';c.fill()
    c.strokeStyle='#100c08';c.lineWidth=3;c.stroke()
    c.strokeStyle=timer.status?'#bbab96':color;c.lineWidth=1;c.stroke()
    if(timer.progress){
      c.beginPath();c.moveTo(x,y);c.arc(x,y,r-1,start,start+timer.progress*Math.PI*2)
      c.closePath();c.fillStyle=color;c.fill()
    }
    if(timer.status)c.font='bold '+Math.round(r*.8)+'px Segoe UI, sans-serif'
    const label=timer.status?(timer.status==='Rundenende'?'–':'3/3'):String(timer.seconds)
    c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#100b07';c.strokeText(label,x,y)
    c.fillStyle='#fff9ea';c.fillText(label,x,y)
  }
  pie(build??unit,Math.round(point.x),build?'#ffc454':'#51d4c3')
  c.restore()
}
