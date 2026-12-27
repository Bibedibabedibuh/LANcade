import {roundRules,compare} from './rules.js'

export const modes=['Deathmatch','Last Tail Standing','Zombie Survival','DE · Bomb Defusal','CS · Hostage Rescue']
export const teams=['Blau','Orange']
export const colors=['#73d6ff','#ffab61']
export const livesOptions=Array.from({length:10},(_,i)=>i+1)
export const waveDurations=[10,15,20,25,30,35,40,45,50,55,60]
export const zombieStrengths=Array.from({length:21},(_,i)=>50+5*i)
export const zombieCounts=Array.from({length:50},(_,i)=>i+1)
// Tested against all ten layouts. From seat nine the default waves last
// 15 instead of 20 seconds, so fewer arrivals still mean a faster pace.
const firstWaves=[11,16,18,23,25,27,32,34,27,29,31,33]
export function survivalRules(n,{waveDuration=0,strength=0,zombieCount=0}={}){
  // Median round near one minute across the ten layouts with mid-level bots.
  // Count occupied seats at launch, never the number of survivors mid-wave.
  const seconds=n<=1?25:n<=8?20:15
  const power=n<=1?55:n===2?60:n<=4?70:85
  const fixed=zombieCounts.includes(zombieCount)
  const base=firstWaves[Math.min(12,Math.max(1,n))-1]
  return {
    firstWave:fixed?zombieCount:base,
    growHorde:!fixed,
    waveSeconds:waveDurations.includes(waveDuration)?waveDuration:seconds,
    zombiePower:zombieStrengths.includes(strength)?strength:power
  }
}
export function modeRules(n,settings={}){
  const mode=modes[settings.mode]?settings.mode:0
  const teamPlay=mode>=3||mode!==2&&settings.teams===1
  const lives=mode>=2?1:mode===1&&livesOptions.includes(settings.lives)?settings.lives:mode===1?3:0
  const {seconds,target}=mode?{seconds:0,target:0}:roundRules(n,settings)
  const auto=teamPlay&&!settings.goal?Math.min(50,Math.round(target*Math.max(1,n/4))):target
  return {mode,teamPlay,friendlyFire:(teamPlay||mode===2)&&settings.friendlyFire===1?1:0,lives,seconds,target:auto,...(mode===2?survivalRules(n,settings):{})}
}
export const allied=(a,b)=>a!==b&&a.team!=null&&a.team===b.team

// Lives belong to each player. Pending respawns still keep a side in play.
export function standings(s){
  const sides=new Map()
  for(const p of s.players){
    if(p.dnf)continue
    const key=p.team??p.id
    if(!sides.has(key))sides.set(key,{team:p.team,members:[],score:0,kills:0,deaths:0,lives:0,outAt:-1})
    const side=sides.get(key)
    side.members.push(p)
    side.score+=p.score;side.kills+=p.kills;side.deaths+=p.deaths
    side.lives+=p.lives||0
    side.outAt=Math.max(side.outAt,p.outAt??-1)
  }
  return [...sides.values()].sort((a,b)=>sideOrder(s,a,b))
}
export function sideOrder(s,a,b){
  if(!s.mode)return compare(a,b)
  return b.lives-a.lives||b.outAt-a.outAt
}
export function startProblem(s){
  if(s.mode===2)return ''
  const active=s.players.filter(p=>p.online)
  if(active.length<2)return 'Lade jemanden ein oder füge einen Bot hinzu.'
  if(s.teamPlay&&new Set(active.map(p=>p.team)).size<2)return 'Besetze beide Teams im Spieler-Tab.'
  return ''
}
export function elapsed(t){
  const seconds=Math.floor(Math.max(0,t)/60)
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
