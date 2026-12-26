// Offline / replay entry point. One advance is exactly one emulated field.
// No wall clock, networking, lobby, DOM, persistence or LAN scoring here.
import {classic} from '../../public/kart95/rules.js'
import {classicItems,cups,cupFor,tracks} from '../../public/kart95/track-core.js'
import {originalDrivers as drivers,originalProfiles as driverClass} from '../../public/kart95/classic-drivers.js'
import {createRace,cupLineup,step} from './simulation.mjs'
import {standings,nextGrid,scoreRace,transitionSeed} from './championship.mjs'

export function snesSession({mode='cup',track=0,cc=1,driver=0,second,seed}={}){
  const pair=mode==='race'||mode==='arena'
  if(!['cup','race','trial','arena'].includes(mode))throw new RangeError('Spielmodus')
  if(!Number.isInteger(track)||!tracks[track]||cupFor(track).pack!=='classic'||
      Boolean(tracks[track].arena)!==(mode==='arena'))throw new RangeError('Classic-Strecke')
  if(![0,1,2].includes(cc))throw new RangeError('Motorenklasse')
  const ids=[driver]
  if(pair||mode==='cup'&&second!=null)ids.push(second)
  if(ids.some(id=>!Number.isInteger(id)||id<0||id>=8)||new Set(ids).size!==ids.length)
    throw new RangeError('Fahrer')
  if(seed!=null&&(!Number.isInteger(seed)||seed<0||seed>65535))throw new RangeError('Startwert')
  const cup=mode==='cup'?cups[tracks[track].cup]:null
  const humanCount=ids.length
  if(cup)for(let i=0;i<8;i++)if(!ids.includes(i))ids.push(i)
  let grid=cupLineup(ids.map((id,i)=>({
    id,driver:id,name:drivers[id],profile:driverClass[id],online:true,bot:i<humanCount?null:1
  })),mode)
  let attempts=cup&&humanCount===1?classic.gpAttempts:null
  const board=cup?standings(grid,attempts!=null):[]
  const pads=new Map(grid.slice(0,humanCount).map(p=>[p.id,{keys:0,tap:0}]))
  let heat=0,race,round=0,retry=false,phase
  function launch(previous){
    const settings=Object.freeze({track:cup?cup.first+heat:track,mode,cc:mode==='trial'?1:cc,
      laps:5,balloons:mode==='arena',enabled:classicItems,driftTurbo:false,mirror:false})
    race=createRace(grid,settings,previous,retry,{seed})
    race.gpAttempts=attempts
    phase='running';round++;retry=false
  }
  launch()
  function advance(one=0,two=0,confirm=false){
    if(phase!=='running')return
    const a=pads.get(driver)
    a.keys=one&127
    if(humanCount===2)pads.get(second).keys=two&127
    if(confirm&&race.players[0].gpDecision?.ready)race.confirmRankOut=true
    step(race,pads)
    if(!race.done)return
    phase='finished'
    if(!cup)return
    const previous=board.map(({id,points})=>({id,points,place:race.players.find(p=>p.id===id).rank}))
    const result=scoreRace(race.players,board,attempts,classic)
    if(!result.failed)race.cupBoard=previous
    attempts=result.attempts
    retry=result.failed&&attempts>0
    if(retry||!result.failed&&heat+1<cup.tracks.length)phase='intermission'
  }
  function next(){
    if(phase!=='intermission')return false
    const solo=attempts!=null
    grid=nextGrid(race.players,solo?board:null)
    const previous=solo?transitionSeed(race,retry):undefined
    if(!retry)heat++
    launch(previous)
    return true
  }
  return {advance,next,board,get race(){return race},get heat(){return heat},get round(){return round},
    get attempts(){return attempts},get retry(){return retry},get phase(){return phase}}
}
