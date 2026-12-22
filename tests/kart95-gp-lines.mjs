import {writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace} from '../app/games/kart95/race.mjs'

// A steering guide for the console controller. The server replay uses
// only the observed button sequence and never reads these coordinates.
installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const lines=Array.from({length:5},(_,heat)=>{
  const {road}=makeRace([{id:0,driver:1,profile:1,online:true}],{mode:'trial',track:24+heat,cc:0,laps:5,enabled:0})
  const length=Math.round(road.length/1.6)
  return Array.from({length},(_,i)=>{
    const {x,y}=road.at(i*road.length/length)
    return [x,y].map(a=>Math.round(a/.4+512))
  })
})
writeFileSync('out/kart95-snes/gp-complete-lines.json',JSON.stringify(lines))
