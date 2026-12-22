// Isolated ROM stripe checks, separate from free driving comparisons.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,advanceLap} from '../app/games/kart95/race.mjs'

installPacks('app/kart95-packs',new Map())
for(const [pack,start,crc] of [['classic',0,'0xcd80db86'],['horizons',24,'0x590679e5']]){
  const data=JSON.parse(readFileSync('out/kart95-snes/stripe-scan-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,crc)
  assert.equal(data.runs.length,20)
  for(const mirror of [false,true]){
    let columns=0,steps=0,edges=0
    for(const [index,run] of data.runs.entries()){
      assert.equal(run.index,index)
      const r=makeRace([{id:0,driver:0,online:true}],{mode:'trial',cc:1,laps:5,track:start+index,mirror})
      const [left,line,width]=r.road.art.finish
      assert.equal(line,run.line)
      const y=v=>(v-512)*.4*(mirror?-1:1)
      const fresh=()=>({...r.players[0],splits:[]})
      const check=(p,prev,x,now,pass,lap,label)=>{
        p.x=(x-512)*.4
        p.y=y(now)
        advanceLap(r,p,y(prev),p.s)
        assert.deepEqual([p.linePass,p.lap,p.splits.length],[pass,Math.max(0,lap),Math.max(0,lap)],
          [pack,index,mirror,label].join(' '))
      }
      const sampled=new Set(run.rows.map(row=>row[0]))
      for(let x=0;x<1024;x+=8)assert.ok(sampled.has(x))
      for(const x of [left-1,left,left+width-1,left+width]){
        if(x>=0&&x<1024&&x!==1023)assert.ok(sampled.has(x))
      }
      r.tick=run.tick
      for(const [column,x,now,pass,lap] of run.rows){
        assert.ok(run.y>=line&&now<line)
        check(fresh(),run.y,x,now,pass,lap,'column '+column)
        columns++
      }
      const p=fresh()
      assert.equal(run.sequence.length,9)
      for(const [i,[col,prev,x,now,pass,lap]] of run.sequence.entries()){
        r.tick=run.tick+i
        assert.equal(now-prev,i%2?1:-1)
        check(p,prev,x,now,pass,lap,'pass '+i+' at '+col)
        steps++
      }
      r.tick=run.tick
      assert.ok(run.edges.length>=8)
      for(const [col,prev,height,x,now,pass,lap] of run.edges){
        assert.equal(Math.abs(Math.floor(x)-col),1)
        assert.equal(Math.abs(now-prev),1)
        const kart=fresh()
        kart.air=height
        check(kart,prev,x,now,pass,lap,'edge '+[col,prev,height,x,now])
        edges++
      }
    }
    console.log({pack,mirror,columns,steps,edges})
  }
}
