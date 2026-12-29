// LANcade entry point. The offline SNES session uses simulation.mjs directly.
import {deluxeItems} from '../../public/kart95/item-catalog.js'
import {desertSuns} from './deluxe-sun.mjs'
import {deluxeStage} from '../../public/kart95/deluxe.js'
import {gridThrottle,knockout,raceEvents,lineup} from './race-extras.mjs'
import {spillCoins,dropCoins,collectLooseCoins} from './loose-coins.mjs'
import {loseItem,updateDrops} from './lightning-drops.mjs'
import {coinLine,collectLine} from './coin-line.mjs'
import {drive} from '../../public/kart95/track.js'
import {createRace,step as simulate} from './simulation.mjs'
import {chooseSky} from '../../public/kart95/weather.js'
import {planBot} from './modern-ai.mjs'
import {advanceItemGuard} from './items.mjs'
import {extraItems} from './extra-items.mjs'
import {deadline,gridOffset,afterFinish} from './lan-rules.mjs'
export * from './simulation.mjs'

const policy=Object.freeze({drive,spillCoins,dropCoins,loseItem,updateDrops,items:extraItems,afterFinish,correctPhoto:true})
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
  if(race.road.dx||settings.enabled===deluxeItems)for(const p of race.players)p.deluxeItems=true
  if(elimination){race.cutAt=1200;race.end=null}
  if(settings.bonusAwards)for(const p of race.players)p.gridS=p.s
  // Only the speed bonus stops at ten coins. Unmodified reference
  // replays (no room preset) retain the cartridge's fixed speed steps.
  if(settings.preset)for(const p of race.players){
    p.coinBoostLimit=10
    if(race.road.arena)p.arenaGlide=true
    // Turning off bonus turbos in a custom room keeps the same controls.
    if(modern(settings)&&settings.driftTurbo===false)p.driftControl=true
  }
  if(settings.preset&&['race','cup','series'].includes(settings.mode))race.looseCoins=[]
  if(settings.coinLine&&modern(settings)&&['race','cup','series'].includes(settings.mode))race.line=coinLine(race)
  if(settings.weather||settings.skies){
    const jungle=race.road.art.music==='dx34'&&settings.weather==='clear'&&!settings.skies?.[settings.track]
    race.settings={...settings,sky:jungle?'progressive':chooseSky(settings,race.road.art)}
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
  const before=race.settings.preset&&race.tick>=-1?race.players.map(p=>[p.coins,p.item,p.reserve&&!p.reserveRoll,p.spark,p.turbo]):null
  if(race.road.updateDeluxe){
    if(race.road.art.dxSun)desertSuns(race)
    race.road.updateDeluxe(race.tick,deluxeStage(race),race.sun)
  }
  simulate(race,inputs)
  // Capture the release before the outer coin line can award its own turbo.
  if(before)for(const [i,p] of race.players.entries()){
    const [,,,spark,turbo]=before[i]
    if(spark&&!p.spark&&p.turboLevel===spark&&p.turbo>0&&p.turbo>=(turbo||0))p.driftBurst=race.tick
  }
  if(race.cutAt&&race.tick>=0)knockout(race)
  if(race.line&&race.tick>=0)collectLine(race)
  if(race.looseCoins?.length)collectLooseCoins(race)
  if(race.tick>=0&&modern(race.settings))raceEvents(race)
  if(before)for(const [i,p] of race.players.entries()){
    // LAN finishers without native zone control coast only on screen.
    // Keep the crossing coordinates, final splits and room deadline intact.
    if(p.finishTick!=null&&p.finish!=null&&!p.dnf&&!race.cutAt&&!race.duel&&!race.road.arena&&
       p.gpAge==null&&p.finishAge==null&&!p.cpuStart&&['race','cup','series'].includes(race.settings.mode)){
      p.rollAge=Math.max(0,race.tick-p.finishTick)
    }
    const [coins,item,reserve]=before[i]
    if(p.coins!==coins){p.coinDelta=p.coins-coins;p.coinChanged=race.tick}
    if(p.item&&(!item||p.promoted===race.tick))p.itemReady=race.tick
    if(p.reserve&&!p.reserveRoll&&!reserve)p.reserveReady=race.tick
  }
  if([34,37,43].includes(race.road.dx)&&race.settings.sky==='progressive'){
    race.skyProgress=Math.min((race.skyProgress||0)+1/150,race.road.dxStage===2?1:0)
  }else if(race.settings.sky==='progressive'&&race.tick>=0){
    const target=race.road.arena?race.tick/5400:Math.max(0,...race.players.filter(p=>!p.dnf).map(p=>
      p.finish!=null?1:Math.min(p.lap+1,Math.max(p.lap,p.s/race.road.length))/race.settings.laps))
    race.skyProgress=Math.min(1,race.skyProgress+1/360,Math.max(race.skyProgress,target))
  }
  if(race.settings.preset)for(const o of race.objects){
    if(o.serial==null)o.serial=race.nextObject=(race.nextObject||0)+1
  }
}
