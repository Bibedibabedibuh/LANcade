import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Match} from '../app/games/bugbusters/match.mjs'
import {inputTrace} from '../app/games/bugbusters/input-trace.mjs'
import {defaults} from '../app/public/bugbusters/rules.js'

const game=(mode='swap')=>new Match([1,2].map(id=>({id,name:'Private Name '+id})),{...defaults,mode},1,235)
const move=(seq,action='left',pair=1)=>({seq,round:1,pair,action})

test('Pixel Plague input trace tracks both sides of a swap without altering a single packet',()=>{
 const on=game(),off=game()
 on.trace=inputTrace()
 for(const m of [on,off]){
  const p=m.players[0]
  m.time=14990
  for(const action of [move(1),move(1),move(2),move(1)])m.input(p,action)
  m.step()
  m.input(p,move(3,'drop'))
  m.input(p,move(4,'right',1000001))
  m.step()
 }
 assert.equal(JSON.stringify(on.view()),JSON.stringify(off.view()))
 assert.deepEqual(on.trace.latest().map(e=>[e.tick,e.field,e.seq,e.status]),[
  [1499,1,1,'queued'],[1499,1,1,'duplicate'],[1499,1,2,'queued'],[1499,1,1,'old-seq'],
  [1500,1,1,'applied'],[1500,1,2,'handover'],[1500,2,3,'wrong-pair'],
  [1500,2,4,'queued'],[1501,2,4,'applied']
 ])
 assert.equal(on.trace.latest()[6].currentPair,1000001)
 assert.equal(on.trace.latest()[6].pair,1)
 assert.equal(on.trace.latest()[6].seat,1)
})

test('Pixel Plague trace distinguishes countdown, queue pressure, stale commands and disconnects',()=>{
 const m=game('shared'),[p]=m.players
 m.trace=inputTrace()
 m.input(p,move(1))
 m.time=0
 for(let i=1;i<=13;i++)m.input(p,move(i))
 m.applyInput(p)
 p.board.index++
 m.applyInput(p)
 m.discardInputs(p,'disconnect')
 m.input(p,{...move(20),round:0})
 m.time=m.end
 m.input(p,move(21))
 const log=m.trace.latest().map(e=>e.status)
 assert.deepEqual(log,['countdown',...Array(12).fill('queued'),'busy','applied','stale',...Array(10).fill('disconnect'),'wrong-round','ended'])
 assert.deepEqual(m.takeReplies(p).map(r=>r.status),['busy','applied','stale'])
})

test('Pixel Plague local ring wraps chronologically, excludes names and raw payloads and exports only its bound',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'pixel-trace-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 const file=join(dir,'trace.json')
 const m=game(),[p]=m.players
 m.time=0
 m.trace=inputTrace(file,4)
 for(let i=1;i<=9;i++)m.input(p,{...move(i,'Private Name'),extra:'secret'})
 m.input(p,{...move('secret'),pair:'secret',round:'secret'})
 await m.trace.flush()
 const raw=await readFile(file,'utf8')
 const {events,count}=JSON.parse(raw)
 assert.equal(count,10)
 assert.deepEqual(events.map(e=>e.seq),[7,8,9,null])
 assert.equal(events.at(-1).inputRound,null)
 assert.equal(events.at(-1).pair,null)
 assert.equal(events[0].action,null)
 assert.doesNotMatch(raw,/secret|Private Name/)
 assert.deepEqual(events,m.trace.latest())
})
