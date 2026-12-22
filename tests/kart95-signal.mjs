// Test the countdown from its first tick. Neither timing nor object
// coordinates from the ROM trace are passed to the game.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,tracks,driverClass,GAS,classicItems} from '../app/public/kart95/track.js'
import {startSignal} from '../app/public/kart95/guide.js'
import {makeRace,step,cupLineup} from '../app/games/kart95/race.mjs'
import {mixer} from './kart95-audio-mixer.mjs'
const dir='out/kart95-snes/',timing=[]
for(const pack of ['classic','horizons']){
  const data=JSON.parse(readFileSync(dir+'signal-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  const {pack:world}=parsePack(readFileSync((process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95','utf8'))
  setExpansions([world])
  assert.equal(tracks.filter(track=>track.lakitu&&track.lightArt).length,24)
  assert.equal(data.runs.length,12)
  for(const {mode,throttle,frames} of data.runs)for(const mirror of [false,true]){
    const seats=mode==='cup'?[0,1,2,3,4,5,6,7]:mode==='trial'?[0]:[0,4]
    const roster=seats.map((driver,id)=>({id,driver,profile:driverClass[driver],online:true,bot:mode==='cup'&&id?1:null}))
    const r=makeRace(cupLineup(roster,mode),{mode,cc:1,track:mode==='arena'?21:0,mirror,laps:5,enabled:classicItems,driftTurbo:false})
    const p=r.players[0],listener=mixer(world.audio)
    assert.equal(r.tick,-336)
    assert.equal(frames.length,440)
    for(const [t,revs,limiting,over,ready,state,y,obj,,,command] of frames){
      const gas=throttle==='full'||throttle==='lift'&&!(t>=-108&&t< -96)
      step(r,new Map([[0,{keys:t<0&&gas?GAS:0}]]))
      assert.equal(r.tick,t)
      if(t<0){
        assert.deepEqual([p.revs??0,+(!!p.overrev),+(!!p.startReady)],[revs,over,ready],pack+' '+mode+' '+throttle+' '+t)
        if(t< -1)assert.equal(!!p.limiting,!!limiting)
      }
      if(t<=102){
        const {top,stage}=startSignal(t+1)
        assert.equal(top,(y>>8)-32)
        assert.deepEqual(obj,[[63,top+16,stage?254:253,40],[63,top+24,stage>1?254:253,40],
          [63,top+32,stage===3?252:251,40],[36,top,stage===3?74:66,106],[52,top,64,106],
          [36,top+16,stage===3?76:70,106],[52,top+16,68,106]],mode+' '+throttle+' '+t+' '+state)
      }else assert.equal(startSignal(t+1),null)
      assert.equal(command,t>=79?4:mode==='cup'?3:2)
      if(throttle==='idle'&&(!mirror||t%11===0&&t>=-110))await listener.send({...r,round:1,phase:'running'},p)
    }
    if(throttle==='idle'){
      const cues=listener.events.filter(e=>['start','startcup',r.road.art.music].includes(e.key))
      assert.deepEqual(cues.map(e=>e.key),[mode==='cup'?'startcup':'start',r.road.art.music])
      const [start,music]=cues.map(e=>e.start-Math.round(60*e.offset))
      if(!mirror)timing.push({pack,mode,start,music})
      else assert.deepEqual({pack,mode,start,music},timing.at(-1))
      console.log(pack,mode,mirror?'late':'live',start,music)
    }
    listener.audio.reset()
  }
}
writeFileSync(dir+'signal-timing.json',JSON.stringify(timing))
