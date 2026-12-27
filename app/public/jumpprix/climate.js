// Lobby choices are shared. The animation clock comes from the existing round.
export const weather={clear:'Sonnig',cloud:'Bewölkt',rain:'Regen',storm:'Gewitter',fog:'Nebel',snow:'Schnee',wind:'Wind',auto:'Wechselhaft'}
export const daylight={cycle:'Tagesverlauf',day:'Mittagssonne',sunset:'Abendrot',night:'Sternennacht'}
const fronts=['clear','wind','cloud','rain','storm','rain','fog','clear','snow','cloud']
const clamp=x=>Math.max(0,Math.min(1,x))
const ramp=x=>clamp(x)**2*(3-2*clamp(x))

// Slow gusts are shared by foliage, precipitation and sea spray.
export function windField(w,t,seq,calm){
  const force=w.kind==='storm'?1.05:w.kind==='wind'?1.55:w.kind==='snow'?.44:.64
  // Integrate the same gusts for the particle offset to prevent jumps.
  const wind=calm?0:force*(1+.49*Math.sin(seq*.031)+.31*Math.sin(seq*.013))
  const drift=force*(seq-15.81*Math.cos(seq*.031)-23.85*Math.cos(seq*.013))
  return {...w,wind,drift:calm?0:drift}
}
export function climate(state,calm=false){
  const {match,t,round}=state
  const p=match.end?clamp(t/match.end):clamp(((match.number||1)-1)/Math.max(1,match.total-1))
  const phase=({day:.35,sunset:.83,night:1})[state.daylight]??p
  const night=phase<.2?.10*(1-ramp(phase/.2)):ramp((phase-.78)/.15)
  const warm=phase<.2?1-ramp(phase/.2):ramp((phase-.55)/.27)*(1-ramp((phase-.82)/.12))
  const changing=state.weather==='auto'
  const duration=Math.min(2700,Math.round((match.end||21600)/6))
  const kind=changing?fronts[(Math.floor(t/duration)+round*3)%fronts.length]:state.weather||'clear'
  const power=changing?ramp(Math.min(t%duration,duration-t%duration)/150):1
  const rain=kind==='rain'||kind==='storm'
  const thunder=t%521
  const flash=!calm&&kind==='storm'?power*(1-ramp(Math.abs(thunder-180)/9)):0
  return {night,warm,kind,power,rain,flash,shade:(kind==='cloud'||rain?.11:0)*power}
}
