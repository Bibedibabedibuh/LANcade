// End-to-end test of the offline session against locally recorded US fields.
// Only inputs and the initial hardware random word per grid are supplied.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {snesSession} from '../app/games/kart95/snes-core.mjs'
import {setExpansions,GAS,LEFT,RIGHT} from '../app/public/kart95/track-core.js'

setExpansions([parsePack(readFileSync('app/kart95-packs/classic.kart95','utf8')).pack])
const rom=[0,3,2,5,1,7,4,6],signed=v=>v>=0x800000?v-0x1000000:v
let fields=0,runs=0
const complete=JSON.parse(readFileSync('out/kart95-snes/gp-complete-classic.json')).runs
for(const cup of [0,1,2,3]){
  let session
  for(let n=0;n<10;n++){
    const name='gp-road-cup'+cup+'-classic-'+n
    const ref=cup===0?complete[n]:JSON.parse(readFileSync('out/kart95-snes/'+name+'.json'))
    if(!session)session=snesSession({mode:'cup',track:5*cup,driver:rom.indexOf(ref.drivers[0]),cc:cup===3?1:0,seed:ref.seed})
    else assert.ok(session.next())
    const r=session.race
    if(!r.moles?.shared&&!r.fish?.shared)r.itemRandom.seed=ref.seed
    assert.equal(r.itemRandom.seed,ref.seed)
    assert.equal(session.attempts,ref.start)
    assert.equal(session.heat,ref.heat)
    assert.deepEqual(r.players.map(p=>rom[p.driver]),ref.drivers)
    assert.deepEqual(r.players.map(p=>p.gridRank),ref.grid)
    const order=()=>session.board.map(row=>r.players.findIndex(p=>p.id===row.id))
    assert.deepEqual(order(),ref.board)
    let k=0,expected
    for(let t=r.tick+1;t<ref.frames.length;t++){
      const pad=t<0?ref.countdown[121+t]??'':ref.pads[t]
      session.advance((pad.includes('B')?GAS:0)|(pad.includes('L')?LEFT:0)|(pad.includes('R')?RIGHT:0))
      if(t<0)continue
      if(ref.crossings?.[k]?.[0]===t)expected=ref.crossings[k++][1]
      const f=ref.frames[t]
      for(const [i,p] of r.players.entries()){
        const [x,y]=i?f[22][i-1]:[f[17]*256,f[18]*256]
        if(Math.round((p.x/.4+512)*256)!==signed(x)||Math.round((p.y/.4+512)*256)!==signed(y)||
          p.rank!==f[25][i][6]||expected&&(p.linePass!==expected[i][0]||(p.gate?p.lap:-1)!==expected[i][1])||
          i&&(p.cpuStyle!==f[25][i][0]||(p.force??0)!==f[25][i][1]||p.cpuTarget!==f[25][i][2]))
          assert.fail(name+' field '+t+' kart '+i)
      }
      fields++
    }
    assert.equal(r.players[0].finish,ref.times?ref.times[4]/10:(ref.finish-337)*166/10)
    for(let age=0;!r.done&&age<6000;age++)session.advance(0,0,age>940&&age%80===0)
    assert.ok(r.done)
    assert.deepEqual(r.players.map(p=>p.rank),ref.result)
    assert.deepEqual(r.players.map(p=>p.points),ref.points)
    assert.deepEqual(order(),ref.standing)
    assert.equal(session.attempts,ref.after??ref.minimum)
    console.log(name,session.phase,session.attempts)
    runs++
    if(session.phase==='finished')break
  }
  assert.equal(session.phase,'finished')
  if(cup===0){
    assert.equal(session.heat,4)
    assert.equal(session.board[1].id,session.race.players[0].id)
    assert.equal(session.board[1].points,25)
  }
  assert.equal(session.next(),false)
}
console.log('PASS',runs,'starts',fields,'race fields')
