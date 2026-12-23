// The race host chooses conditions once per heat. Spectators share
// both the selected sky and the leader's progress through the course.
export const weatherNames={inherit:'Wie Standard',clear:'Klar',rain:'Regen',snow:'Schnee',sand:'Sandsturm',night:'Nacht',random:'Zufällig',progressive:'Verlauf'}
export function climates(name){
  name=name.replace(/^SNES /,'')
  const list=['clear']
  if(/^(Peach Circuit|Luigi Circuit|Shy Guy Beach|Riverside Park|Cheep-Cheep Island|Lakeside Park|Mario Circuit|Donut Plains|Choco Island|Koopa Beach|Alpine Pass|Rice Terrace)\b/.test(name))list.push('rain')
  if(/^(Snow Land|Vanilla Lake)\b/.test(name))list.push('snow')
  if(/^(Yoshi Desert|Sunset Wilds|Sparkle Oasis)\b/.test(name))list.push('sand')
  if(!/^(Boo Lake|Broken Pier|Ghost Valley|Bowser Castle|Rainbow Road)\b/.test(name))list.push('night')
  return list
}
export function chooseSky(settings,name,random=Math.random){
  const mode=settings.skies?.[settings.track]??settings.weather??'clear'
  const allowed=climates(name)
  if(mode==='random')return allowed[Math.floor(random()*allowed.length)]
  if(mode==='progressive'&&allowed.length>1)return 'progressive'
  return allowed.includes(mode)?mode:'clear'
}
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function atmosphere(sky,name,progress){
  if(sky!=='progressive')return {night:+(sky==='night'),dusk:0,kind:sky,intensity:1}
  const allowed=climates(name)
  const kind=allowed.find(k=>!['clear','night'].includes(k))
  const middle=smooth((progress-.26)/.14)*(1-smooth((progress-.59)/.14))
  return {night:allowed.includes('night')?smooth((progress-.48)/.25):0,dusk:middle,kind,intensity:middle}
}

// Integrate distance between render samples. Multiplying the entire
// race clock by the current speed would teleport every flake on braking.
const travel=new WeakMap()
function particleTravel(layer,state,tick,focus){
  const prev=travel.get(layer)
  const speed=Math.min(1.7,Math.max(0,focus?.v||0)/30)*(focus?.reverseSpeed?-1:1)
  let distance=0
  if(prev&&prev.round===state.round&&tick>=prev.tick){
    distance=prev.distance+Math.min(6,tick-prev.tick)*(prev.speed+speed)/2
  }
  travel.set(layer,{tick,distance,speed,round:state.round})
  return {distance,speed}
}

export function paintWeather(screen,layer,state,tick,road,focus){
  const sky=state.settings.sky||'clear'
  if(sky==='clear'){
    if(!layer.hidden){layer.hidden=true;screen.style.filter=''}
    return
  }
  layer.hidden=false
  const w=Math.round(270*screen.width/screen.height),h=270
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
  const c=layer.getContext('2d')
  c.clearRect(0,0,w,h)
  const {kind,night,dusk,intensity}=atmosphere(sky,road.name,state.skyProgress||0)
  const rain=kind==='rain'?intensity:0
  const css='saturate('+(1-.46*rain-.4*night).toFixed(2)+') brightness('+(1-.18*rain-.20*night-.09*dusk).toFixed(2)+')'
  if(screen.style.filter!==css)screen.style.filter=css
  function tint(color,strength){
    if(strength<=0)return
    c.fillStyle=color;c.globalAlpha=strength;c.fillRect(0,0,w,h)
  }
  tint('#ff813b',dusk*.19)
  tint('#102876',night*.21)
  tint('#5778ad',rain*.12)
  if(kind==='sand')tint('#df9b41',intensity*(.28+.055*Math.sin(tick*.04)))
  if(kind==='snow')tint('#d8efff',intensity*.09)
  if(intensity&&['rain','snow','sand'].includes(kind)){
    const mod=(a,b)=>a-b*Math.floor(a/b)
    const sand=kind==='sand',snow=kind==='snow'
    const motion=particleTravel(layer,state,tick,focus)
    const count=Math.ceil(w*(sand?1.06:snow?.35:.49))
    for(let i=0;i<count;i++){
      const speed=.45+(i*79%113)/112
      // A particle travels out from the vanishing point. Near streaks
      // grow and fan out faster. Reverse gear reverses only this flow.
      const depth=sand?0:mod(i*.618+motion.distance*.018*speed,1)
      const spread=1+depth*depth*1.6
      const x=w/2+spread*(mod(i*179.53-tick*speed*(sand?5:snow?.27:1.55)+(snow?Math.sin(i+tick*.04)*6:0),w+12)-6-w/2)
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
        const dx=-.38+(x-w/2)*flow*.009,dy=1+(y-65)*flow*.009
        const steps=2+n+Math.floor(Math.abs(flow)*3)
        for(let j=0;j<steps;j++)c.fillRect(Math.round(x+j*dx),Math.round(y+j*dy),1,2)
      }
    }
  }
  c.globalAlpha=1
}
