// Repeatable tuning sample. All drivers use the same inputs and collision model
// as real players. Rotate bot skill through every slot to avoid seat bias.
import {race,tick} from '../app/games/jetpackjumble/race.mjs'
import {END,ranked} from '../app/public/jetpackjumble/rules.js'
import assert from 'node:assert/strict'

const mean=values=>values.reduce((sum,n)=>sum+n,0)/values.length
const fixed=n=>Number(n.toFixed(2))
const rows=[],systems=[]
for(const mode of ['classic','party']){
  const groups=[[],[],[]],spreads=[],top=[],idles=[],ceilings=[]
  for(let seed=0;seed<50;seed++){
    const seats=Array.from({length:12},(_,i)=>({id:String(i),bot:(i+seed)%3}))
    const g=race(seats,seed*37,mode)
    for(let i=0;i<END+180;i++)tick(g)
    const list=ranked(g.players)
    for(const p of list){
      groups[p.bot].push(p)
      assert.ok(Number.isFinite(p.x)&&p.x>0&&p.x<g.items.at(-1).x)
    }
    spreads.push(list[0].x-list.at(-1).x)
    top.push(list[0].x-list[1].x)
    const baseline=race([{id:'ground'},{id:'ceiling'}],seed*37,mode)
    baseline.players[1].down=true
    for(let i=0;i<END+180;i++)tick(baseline)
    idles.push(baseline.players[0].x)
    ceilings.push(baseline.players[1].x)
  }
  const scores=groups.map(group=>mean(group.map(p=>p.x)))
  assert.ok(scores[0]<scores[1]&&scores[1]<scores[2])
  assert.ok(scores[0]>mean(idles)&&scores[0]>mean(ceilings))
  for(const [skill,group] of groups.entries()){
    const row={mode,skill}
    for(const key of ['x','hits','coins','drafts','near','passes','maxCombo','used','attacks','escapes'])
      row[key]=fixed(mean(group.map(p=>p[key]??0)))
    rows.push(row)
  }
  systems.push({mode,spread:fixed(mean(spreads)),topGap:fixed(mean(top)),ground:fixed(mean(idles)),ceiling:fixed(mean(ceilings))})
}
console.table(rows)
console.table(systems)
assert.ok(systems[1].spread<systems[0].spread)
