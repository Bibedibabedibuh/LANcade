// Input-only ROM drives. Read the actual music changes at Web Audio's source
// boundary, including the player NOT being followed. No reference updates
// are injected into the live karts.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,classicItems,GAS,BRAKE,FIRE,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {mixer} from './kart95-audio-mixer.mjs'

const dir='out/kart95-snes/',before=process.argv.includes('--before'),results=[]
const read=file=>JSON.parse(readFileSync(dir+file+'.json'))
const input={B:GAS,Y:BRAKE,L:LEFT,R:RIGHT,A:FIRE}
for(const pack of ['classic','horizons']){
  const {pack:world}=parsePack(readFileSync((process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95','utf8'))
  setExpansions([world])
  const data=read('star-audio-'+pack)
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(data.runs.length,6)
  for(const {name,offset,keys,frames,ports} of data.runs){
    const button=offset+300
    const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
      {mode:'arena',track:data.index,cc:1,laps:5,enabled:classicItems,driftTurbo:false})
    r.tick=0
    ;[r.itemRandom.seed,r.panelPhase,r.coinPhase,r.starPhase]=data.initial
    // This trace records one physical SNES sound bus. The two independent
    // network clients are covered separately in kart95-star-contact.
    const listeners=[mixer(world.audio,{lobby:false}),mixer(world.audio,{lobby:false})]
    const sparse=mixer(world.audio,{lobby:false})
    let high=0,sum=0,first=null,wrong=0,padChanges=0
    const expected=[]
    for(const [index,row] of frames.entries()){
      const inputs=keys[index].map((s,id)=>[id,{keys:[...s].reduce((n,k)=>n|input[k],0)}])
      step(r,new Map(inputs))
      for(const [id,p] of r.players.entries()){
        const [x,y]=row[id],error=Math.hypot(x-p.x/.4-512,y-p.y/.4-512)
        high=Math.max(high,error)
        sum+=error
        if(error>1e-8||row[2+id]!== (p.star||0))first??=[index+1-button,id,x,y,p.x/.4+512,p.y/.4+512,row[2+id],p.star]
        const pad=[...keys[index][id]].reduce((n,c)=>n|({B:32768,Y:16384,L:512,R:256,A:128}[c]),0)
        if(pad!==row[7+id])padChanges++
      }
      const s={...r,players:r.players.map(p=>({...p})),round:1,phase:'running'}
      for(const [id,m] of listeners.entries())await m.send(s,s.players[id])
      // Drop intermediate broadcasts for a spectator and switch viewpoints.
      if(index%11===0)await sparse.send(s,s.players[(index/11)&1])
      const key=row[5]===8?'star':'arena'
      assert.ok(row[5]===8||row[5]===4)
      if(!index||row[6]&&!frames[index-1][6])expected.push([r.tick,key])
      if(listeners.some(m=>m.events.findLast(e=>e.key==='star'||e.key==='arena')?.key!==key))wrong++
    }
    const music=listeners.map(m=>m.events.filter(e=>e.key==='star'||e.key==='arena').map(e=>[e.tick,e.key]))
    const throws=listeners.map(m=>m.events.filter(e=>e.key==='throw').length)
    for(const [tick,key] of expected.slice(1)){
      const sample=ports.filter(([age])=>age>=tick-button&&age<=tick-button+10)
      assert.ok(sample.some(([,port])=>port===(key==='star'?8:4)))
      assert.ok(sample.some(([,port,addr])=>addr===(key==='star'?0x10c3:0xd002)))
    }
    const scheduled=listeners.map(m=>m.events.filter(e=>e.key==='star'||e.key==='arena').map(e=>[e.start,e.key]))
    const row={pack,name,frames:frames.length,padChanges,first,high,mean:sum/frames.length/2,expected,music,scheduled,throws,wrong}
    results.push(row)
    console.log(pack,name,frames.length,wrong,first,high,padChanges)
    if(!before){
      assert.equal(first,null)
      assert.equal(wrong,0)
      for(const list of music)assert.deepEqual(list,expected)
      assert.deepEqual(throws,[0,0])
      assert.deepEqual(scheduled[0],scheduled[1])
      const sparseStarts=sparse.events.filter(e=>e.key==='star'||e.key==='arena')
        .map(e=>[e.start-Math.round(e.offset*60),e.key])
      assert.deepEqual(sparseStarts,scheduled[0])
      for(const [i,[start,key]] of scheduled[0].entries()){
        if(!i)continue
        const reset=ports.find(([age,port,addr])=>age>=expected[i][0]-button&&addr===(key==='star'?0x10bf:0xd000))
        assert.ok(reset)
        const ready=ports.find(([age,port,addr])=>age>reset[0]&&addr===(key==='star'?0x10c3:0xd002))
        assert.ok(ready&&Math.abs(start-button-ready[0])<=1)
      }
    }
    sparse.audio.reset()
    for(const m of listeners)m.audio.reset()
  }
}
if(before)assert.ok(results.every(row=>row.wrong>0),'Do not overwrite the baseline after the fix')
writeFileSync(dir+'star-audio-'+(before?'before':'comparison')+'.json',JSON.stringify(results,null,2))
