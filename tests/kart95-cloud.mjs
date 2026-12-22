// Verify visible OBJ coordinates through the drop, lift and departure.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {LEFT,RIGHT,GAS,driverClass} from '../app/public/kart95/track.js'
import {rescueSprites} from '../app/public/kart95/rescue.js'

installPacks('app/kart95-packs',new Map())
const offsets=process.argv.includes('--offsets')
const prefix=offsets?'out/kart95-snes/release-offsets-':'out/kart95-snes/release-roster-'
const visible=y=>y!=null&&y> -32&&y<112?y:null
function kartTop(frame){
  const tiles=frame[25]
  return tiles.find(a=>a[2]===128)?.[1]??(tiles.find(a=>a[2]===160)?.[1]-16)
}
const rows=[]
for(const [pack,base,crc] of [['classic',0,'0xcd80db86'],['horizons',24,'0x590679e5']]){
  const plans=[2,19].flatMap(index=>Array.from({length:8},(_,driver)=>{
    const wait=offsets?3+2*(driver%4):0
    const steer=offsets&&!(index===2&&pack==='horizons')?12+(driver%4):14
    return {index,driver,name:'fall',keys:Array.from({length:pack==='horizons'&&index===2?760:480},
      (_,t)=>t<wait?'':t<wait+steer||t>=180+wait?'B':'BL')}
  }))
  if(process.argv.includes('--plan')){
    writeFileSync(prefix+'input-'+pack+'.json',JSON.stringify(plans))
    continue
  }
  const data=JSON.parse(readFileSync(prefix+pack+'.json'))
  assert.equal(data.crc,crc)
  assert.equal(data.runs.length,16)
  for(const [i,ref] of data.runs.entries())for(const mirror of [false,true]){
    const {index,driver,name,keys,frames}=ref
    assert.deepEqual({index,driver,name,keys},plans[i])
    assert.equal(frames.length,keys.length)
    const r=makeRace([{id:0,driver,profile:driverClass[driver],online:true}],
      {track:base+index,cc:1,laps:5,mode:'trial',mirror,enabled:0,driftTurbo:false})
    const p=r.players[0],first={}
    while(r.tick< -1)step(r,new Map())
    let down,up,visibleCloud=0,visibleKart=0
    for(const [t,f] of frames.entries()){
      step(r,new Map([[0,{keys:keys[t]?GAS|(keys[t]==='BL'?(mirror?RIGHT:LEFT):0):0}]]))
      assert.equal(f[0],337+t)
      if(f[11]===4)down??=t
      else if(down!=null)up??=t
      if(down==null)continue
      if(t>up+75)break
      const pose=rescueSprites(p)
      // view.js displays the preceding OBJ list, including on the
      // first field when the kart has already regained control.
      if(t>down){
        const shown=rescueSprites(p,1),prev=frames[t-1]
        if(visible(shown.top)!==visible(prev[23]))first.displayCloud??=[t,shown.top,prev[23]]
        if(up==null||t===up){
          const top=kartTop(prev)
          const y=shown.hidden?null:visible(70-(shown.shift??0))
          if(y!==visible(top))first.displayKart??=[t,y,visible(top)]
        }
      }
      if(visible(pose.top)!==visible(f[23]))first.cloud??=[t,pose.top,f[23]]
      if(visible(f[23])!=null)visibleCloud++
      if(up==null){
        const top=kartTop(f)
        const y=pose.hidden?null:visible(70-pose.shift)
        if(visible(top)!=null)visibleKart++
        if(y!==visible(top)){
          const field=t===down?'entry':'kart'
          first[field]??=[t,y,visible(top)]
        }
      }
    }
    assert.ok(up>down&&up+75<frames.length&&visibleCloud>60&&visibleKart>30)
    rows.push({pack,index,driver,mirror,down,up,visibleCloud,visibleKart,first})
  }
}
if(rows.length){
  writeFileSync(prefix+'report.json',JSON.stringify(rows,null,2))
  const failed=rows.filter(v=>Object.keys(v.first).length)
  console.log(rows.length,'runs',failed.length,'differences')
  for(const r of failed.filter(r=>!r.mirror))console.log(r.pack,r.index,r.driver,r.down,r.up,r.first)
  assert.equal(failed.length,0)
}
