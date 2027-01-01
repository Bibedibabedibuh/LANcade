import {windAt} from './materials.js'
import {climateFlags} from './climate-table.js'

// Keep the existing lobby and LAN keys for plain weather and plain lighting.
// A combination is a single shared value, e.g. rain-night.
const effects={clear:'Klar',rain:'Regen',snow:'Schnee',sand:'Sandsturm'}
const lighting={original:'Standard',dusk:'Dämmerung',night:'Nacht'}
const choices=new Map()
export const weatherNames={inherit:'Wie Standard',...effects}
for(const [kind,weather] of Object.entries(effects)){
  for(const [light,label] of Object.entries(lighting)){
    const key=light==='original'?kind:kind==='clear'?light:kind+'-'+light
    choices.set(key,{kind,light})
    weatherNames[key]=light==='original'?weather:kind==='clear'?label:weather+' · '+label
  }
}
Object.assign(weatherNames,{random:'Zufällig',progressive:'Verlauf'})

export function climates(track){
  const flags=climateFlags(track)
  const list=[]
  for(const [key,{kind,light}] of choices){
    if(flags.has(kind)&&flags.has(light))list.push(key)
  }
  for(const mode of ['random','progressive'])if(flags.has(mode))list.push(mode)
  return list
}

// Global preferences apply independently. A timed or random mode is only
// entered on courses explicitly enabled in the checklist.
export function chooseSky(settings,track,random=Math.random){
  const mode=settings.skies?.[settings.track]??settings.weather??'clear'
  const flags=climateFlags(track)
  if(mode==='random'&&flags.has(mode)){
    const possible=climates(track).filter(key=>choices.has(key))
    return possible[Math.floor(random()*possible.length)]??'clear'
  }
  if(mode==='progressive'&&flags.has(mode))return mode
  const option=choices.get(mode)
  if(!option)return 'clear'
  const kind=flags.has(option.kind)?option.kind:'clear'
  const light=flags.has(option.light)?option.light:'original'
  return light==='original'?kind:kind==='clear'?light:kind+'-'+light
}
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function atmosphere(sky,track,progress){
  const flags=climateFlags(track)
  if(sky==='progressive'&&track.music==='dx34')return {night:0,dusk:0,kind:'rain',intensity:1-smooth(progress)}
  if(sky!=='progressive'||!flags.has('progressive')){
    const option=choices.get(sky)
    const light=option?.light
    return {night:+(light==='night'&&flags.has(light)),dusk:+(light==='dusk'&&flags.has(light)),
      kind:flags.has(option?.kind)?option.kind:'clear',intensity:1}
  }
  const kind=['rain','snow','sand'].find(k=>flags.has(k))??'clear'
  const middle=smooth((progress-.26)/.14)*(1-smooth((progress-.59)/.14))
  return {night:flags.has('night')?smooth((progress-.48)/.25):0,dusk:flags.has('dusk')?middle:0,kind,intensity:middle}
}

// Grade ambient surfaces before adding light, never the completed frame.
// The same coefficients feed the GPU, the software road and the sky.
export function ambientLight({kind,intensity,night,dusk},tick){
  const rain=kind==='rain'?intensity:0
  const storm=kind==='clear'?0:intensity
  const saturation=1-.46*rain-.4*night
  const brightness=1-.18*rain-.2*night-.09*dusk
  let r=0,g=0,b=0,alpha=0
  function tint(red,green,blue,a){
    r=r*(1-a)+red*a;g=g*(1-a)+green*a;b=b*(1-a)+blue*a
    alpha=alpha*(1-a)+a
  }
  tint(255,129,59,dusk*.19)
  tint(16,40,118,night*.21)
  tint(87,120,173,rain*.12)
  if(kind==='sand')tint(223,155,65,intensity*(.28+.055*Math.sin(tick*.04)))
  if(kind==='snow')tint(216,239,255,intensity*.09)
  // Keep the warm grade across the whole road. During a progressive race
  // the lamps fade in as night replaces dusk, even in bad weather.
  const beams=dusk>0?night*(1-dusk):Math.max(night,storm)
  return {saturation,brightness,gain:brightness*(1-alpha),r,g,b,beams,graded:!!(dusk||night||storm),
    skyTint:alpha?'rgba('+[r/alpha,g/alpha,b/alpha,alpha].join(',')+')':null}
}

// Integrate distance between render samples. Multiplying the entire
// race clock by the current speed would teleport every flake on braking.
const travel=new WeakMap()
function particleTravel(layer,state,tick,focus,crosswind){
  const prev=travel.get(layer)
  const speed=Math.min(1.7,Math.max(0,focus?.v||0)/30)*(focus?.reverseSpeed?-1:1)
  let distance=0
  if(prev&&prev.round===state.round&&tick>=prev.tick){
    distance=prev.distance+Math.min(6,tick-prev.tick)*(prev.speed+speed)/2
  }
  const delta=prev&&prev.round===state.round?Math.max(0,Math.min(6,tick-prev.tick)):0
  const drift=crosswind==null?tick:(prev?.drift??tick)+delta*crosswind
  travel.set(layer,{tick,distance,speed,round:state.round,drift})
  return {distance,speed,drift}
}

export function paintWeather(screen,layer,state,tick,road,focus,yaw){
  const sky=state.settings.sky||'clear'
  if(sky==='clear'){
    layer.hidden=true
    return
  }
  layer.hidden=false
  const w=Math.round(270*screen.width/screen.height),h=270
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
  const c=layer.getContext('2d')
  c.clearRect(0,0,w,h)
  const {kind,intensity}=atmosphere(sky,road.art,state.skyProgress||0)
  if(intensity&&['rain','snow','sand'].includes(kind)){
    const mod=(a,b)=>a-b*Math.floor(a/b)
    const sand=kind==='sand',snow=kind==='snow'
    const wind=windAt(tick/60)
    const crosswind=yaw==null?undefined:wind.x*Math.sin(yaw)-wind.y*Math.cos(yaw)
    const motion=particleTravel(layer,state,tick,focus,crosswind)
    const count=Math.ceil(w*(sand?1.06:snow?.35:.49))
    for(let i=0;i<count;i++){
      const speed=.45+(i*79%113)/112
      // A particle travels out from the vanishing point. Near streaks
      // grow and fan out faster. Reverse gear reverses only this flow.
      const depth=sand?0:mod(i*.618+motion.distance*.018*speed,1)
      const spread=1+depth*depth*1.6
      const x=w/2+spread*(mod(i*179.53-motion.drift*speed*(sand?5:snow?.27:1.55)+(snow?Math.sin(i+tick*.04)*6:0),w+12)-6-w/2)
      const y=65+spread*(mod(i*i*27.13+tick*speed*(sand?.35:snow?.83:5.7),h+10)-70)
      if(x< -8||y< -8||x>w+8||y>h+8)continue
      c.fillStyle=sand?(i%2?'#ffde8a':'#a9672e'):snow?'#fff':'#cfeaff'
      c.globalAlpha=intensity*(snow?.84:sand?.53:.43)*Math.min(1,speed)
      const n=sand?(speed>1?2:1):1+Math.floor(depth*1.65)
      if(!sand)c.globalAlpha*=Math.min(1,depth*8,(1-depth)*8)
      if(snow)c.fillRect(x|0,y|0,n,n)
      else if(sand)c.fillRect(x|0,y|0,3*n,1)
      else{
        const flow=depth*motion.speed
        const dx=-.38*(crosswind??1)+(x-w/2)*flow*.009,dy=1+(y-65)*flow*.009
        const steps=2+n+Math.floor(Math.abs(flow)*3)
        for(let j=0;j<steps;j++)c.fillRect(Math.round(x+j*dx),Math.round(y+j*dy),1,2)
      }
    }
  }
  c.globalAlpha=1
}
