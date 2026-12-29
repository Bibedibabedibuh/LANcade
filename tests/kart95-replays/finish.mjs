// Local test data only. Reconstruct the run-up from the input tape and
// retain just the last five seconds of scoring events, never LAN profiles.
import {makeRace,step,botKeys} from '../../app/games/kart95/race.mjs'
import {equip} from '../../app/games/kart95/items.mjs'
import {roomRules} from '../../app/games/kart95/room-rules.mjs'
import {awardRace,raceScores} from '../../app/games/kart95/race-extras.mjs'
import {FIRE,BACK,allItems} from '../../app/public/kart95/track.js'

function setup(seed,mirror){
  const roster=[0,1,2,3].map(id=>({id,driver:id,profile:0,online:true}))
  const r=makeRace(roster,{...roomRules(false).settings,track:0,format:2,mirror,laps:1,
    cc:1,enabled:allItems,coinLine:false,bonusAwards:true,doubleItems:true})
  r.tick=2300
  r.itemRandom.seed=seed
  r.pickups=[] // Only scripted inventory and coins shed during this run.
  for(const [i,p] of r.players.entries()){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const s=r.road.length-275-i*6,a=r.road.at(s)
    Object.assign(p,a,{s,heading:a.dir,v:19+seed/2147483648,side:0,coins:8,gate:4,linePass:0})
  }
  equip(r.players[0],15)
  equip(r.players[1],6)
  return r
}

function counters(p){
  return [p.shots||0,p.directHits||0,p.hits,p.blocks||0,p.collected||0,p.coins,p.rank,p.finish]
}

export function scoreReplay(seed,mirror,tape){
  const r=setup(seed,mirror),events=[],inputs=[],last=r.players.map(counters),initial=last.slice()
  for(let i=0;i<1200;i++){
    const keys=tape?tape[i]:r.players.map(p=>{
      const drive=botKeys({...p,bot:1,item:0},r)&~(FIRE|BACK)
      return drive|(i===150&&p.id<2?FIRE:0)
    })
    if(!keys)throw Error('Missing input at '+r.tick)
    inputs.push(keys)
    step(r,new Map(keys.map((keys,id)=>[id,{keys}])))
    for(const p of r.players){
      const value=counters(p)
      if(value.some((x,j)=>x!==last[p.id][j])){
        events.push([r.tick,p.id,...value])
        last[p.id]=value
      }
    }
    if(r.players.every(p=>p.finish!=null))break
  }
  if(r.players.some(p=>p.finish==null))throw Error('Unfinished race '+seed+'/'+mirror)
  for(const [tick,id,...values] of events)if(tick<=r.tick-300)initial[id]=values
  const awards=awardRace(r.players),teams=raceScores(r.players)
  const scores=r.players.map(({id,team,rank,bonus,points,teamRank})=>({id,team,rank,bonus,points,teamRank}))
  return {seed,mirror,inputs,start:r.tick-299,end:r.tick,
    columns:['tick','id','throws','direct','hits','blocks','collected','coins','rank','finish'],
    initial,events:events.filter(e=>e[0]>r.tick-300),awards,teams,scores}
}
