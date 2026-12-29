import test from 'node:test'
import assert from 'node:assert/strict'
import {bestCards,personalBest,tieReason} from '../app/public/rtminigolf/scorecard.js'
import {standings} from '../app/games/rtminigolf/match.mjs'

const card=(shots,ticks)=>({shots,ticks,holed:shots!==11})
const failed=card(11,9600)
const player=(id,...cards)=>({id,cards})
const holes=[{par:2},{par:4},{par:3}]

test('hole flags use all tied main values, including bots, independently of total rank',()=>{
  const players=[player('a',card(2,502)),{...player('bot',card(2,501)),level:1},
    player('c',card(3,501)),{...player('dnf',card(1,1)),dnf:true},player('miss',failed)]
  assert.deepEqual([...bestCards(players,0,false)],['a','bot'])
  assert.deepEqual([...bestCards(players,0,true)],['bot','c'])
  assert.equal(bestCards([player('missing'),player('miss',failed)],0,true).size,0)
})

test('first hole win, private par or time fallback and no fabricated success',()=>{
  const p=player('a',card(3,450),card(4,520),card(2,600))
  const other=player('b',card(2,449),card(4,520),card(2,600))
  for(const timed of [false,true]){
    const bests=holes.map((_,i)=>bestCards([p,other],i,timed))
    assert.deepEqual(personalBest(p,bests,holes,timed),{index:1,win:true})
    for(const absent of [null,{...p,dnf:true},player('c',failed,failed,failed)])
      assert.equal(personalBest(absent,bests,holes,timed),null)
  }
  const none=holes.map(()=>new Set())
  assert.deepEqual(personalBest(p,none,holes,false),{index:2,win:false})
  assert.deepEqual(personalBest(p,none,holes,true),{index:0,win:false})
  assert.equal(personalBest(player('x',card(2,200),card(3,220)),none,holes,false).index,1)
})

test('intermission explanation follows server tie breakers in both modes',()=>{
  for(const timed of [false,true]){
    const a={id:'a',done:true,total:21,elapsed:1100,holes:3,rest:123}
    for(const [delta,why] of [[{},'shared'],[{holes:2},'holes'],[{rest:124},'rest'],
      timed?[{total:22},'shots']:[{elapsed:1110},'time'],[timed?{elapsed:1300}:{total:28},undefined]]){
      const b={...a,id:'b',...delta}
      const ranks=standings([a,b],timed?'time':'strokes')
      assert.equal(tieReason({...a,rank:ranks[0].rank},{...b,rank:ranks[1].rank},timed),why)
    }
  }
})
