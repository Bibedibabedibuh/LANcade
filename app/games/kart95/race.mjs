// LANcade entry point. The offline SNES session uses simulation.mjs directly.
import {gridThrottle,knockout,raceEvents,lineup} from './race-extras.mjs'
import {spillCoins,collectLooseCoins} from './loose-coins.mjs'
import {coinLine,collectLine} from './coin-line.mjs'
import {drive} from '../../public/kart95/track.js'
import {createRace,step as simulate} from './simulation.mjs'
import {chooseSky} from '../../public/kart95/weather.js'
import {planBot} from './modern-ai.mjs'
import {advanceItemGuard} from './items.mjs'
import {extraItems} from './extra-items.mjs'
import {deadline,gridOffset,afterFinish} from './lan-rules.mjs'
export * from './simulation.mjs'

const policy=Object.freeze({drive,spillCoins,items:extraItems,afterFinish,correctPhoto:true})
const modernPolicy=Object.freeze({...policy,planBot})
const modern=s=>!!s.preset&&s.preset!=='snes'
function attach(race){
  // Replay checkpoints keep the data only. Reattach the same LAN rules on
  // resume, independently of the course geometry or the receiving client.
  Object.defineProperty(race,'policy',{value:modern(race.settings)||race.players.some(p=>p.padBot)?modernPolicy:policy})
  return race
}
export function makeRace(roster,settings,transitionSeed,retry=false){
  const elimination=settings.mode==='race'&&settings.format===1
  const race=createRace(lineup(roster,settings),settings,transitionSeed,retry,{deadline,gridOffset,modern:!!settings.preset})
  if(elimination){race.cutAt=1200;race.end=null}
  if(settings.bonusAwards)for(const p of race.players)p.gridS=p.s
  // Live rooms opt into the ten-coin economy. Unmodified reference
  // replays (no room preset) retain the cartridge's fixed speed steps.
  if(settings.preset)for(const p of race.players)p.coinLimit=10
  if(settings.preset&&['race','cup'].includes(settings.mode))race.looseCoins=[]
  if(settings.coinLine&&modern(settings)&&['race','cup'].includes(settings.mode))race.line=coinLine(race)
  if(settings.weather||settings.skies){
    race.settings={...settings,sky:chooseSky(settings,race.road.name)}
    race.skyProgress=0
  }
  return attach(race)
}
export function step(race,inputs){
  if(race.done)return
  if(!race.policy)attach(race)
  if(race.tick<0)gridThrottle(race,inputs)
  for(const p of race.players)if(p.itemGuard)advanceItemGuard(p)
  // Stamp transitions once, even when several simulation ticks share a packet.
  const before=race.settings.preset&&race.tick>=-1?race.players.map(p=>[p.coins,p.item,p.reserve&&!p.reserveRoll]):null
  simulate(race,inputs)
  if(race.cutAt&&race.tick>=0)knockout(race)
  if(race.line&&race.tick>=0)collectLine(race)
  if(race.looseCoins?.length)collectLooseCoins(race)
  if(race.tick>=0&&modern(race.settings))raceEvents(race)
  if(before)for(const [i,p] of race.players.entries()){
    const [coins,item,reserve]=before[i]
    if(p.coins!==coins){p.coinDelta=p.coins-coins;p.coinChanged=race.tick}
    if(p.item&&(!item||p.promoted===race.tick))p.itemReady=race.tick
    if(p.reserve&&!p.reserveRoll&&!reserve)p.reserveReady=race.tick
  }
  if(race.settings.sky==='progressive'&&race.tick>=0){
    const target=race.road.arena?race.tick/5400:Math.max(0,...race.players.filter(p=>!p.dnf).map(p=>
      p.finish!=null?1:Math.min(p.lap+1,Math.max(p.lap,p.s/race.road.length))/race.settings.laps))
    race.skyProgress=Math.min(1,race.skyProgress+1/360,Math.max(race.skyProgress,target))
  }
  if(race.settings.preset)for(const o of race.objects){
    if(o.serial==null)o.serial=race.nextObject=(race.nextObject||0)+1
  }
}
