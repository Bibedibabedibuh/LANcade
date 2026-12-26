import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ShootingRange} from '../app/games/aimgott/range.mjs'
import {applyItem,botSpread} from '../app/games/aimgott/extras.mjs'
import {SPECIALS,BUFFS,ATTACKS,FREQUENCIES,NORMAL_RATES,effect} from '../app/public/aimgott/perks.js'
import {radiusX,targetAt} from '../app/public/aimgott/geometry.js'
import {assist} from '../app/public/aimgott/perk-view.js'

const roster=['a','b','c'].map(id=>({id,name:id,online:true}))
const match=(mode='chaos',random=()=>0)=>new ShootingRange(roster,0,random,mode)
const custom=(enabled,goal=5,players=roster)=>new ShootingRange(players,0,()=>0,'custom',{goal,enabled})
function shoot(range,id,t,dx=0){
  const {roundId,now}=range.state
  const {x,y}=targetAt(t,now)
  return range.shoot(id,{roundId,targetId:t.id,x:x+radiusX(t.depth)*dx,y})
}
function pickup(range,kind){
  const s=range.state
  s.extra.kind=kind
  const item=s.extra,plate=s.target
  assert.equal(shoot(range,'a',item),'hit')
  assert.equal(s.extra,null)
  assert.equal(s.target,plate)
  assert.equal(shoot(range,'b',item),undefined)
  assert.equal(s.players[1].cooldownUntil,0)
}

test('custom can play entirely without extras and uses the configured round goal',()=>{
  const r=custom([],1),s=r.state
  for(let leg=1;leg<=6;leg++){
    r.advance((s.nextStageAt||s.startAt)+2000)
    assert.equal(s.leg,leg)
    assert.ok(!s.extra)
    assert.equal(shoot(r,'a',s.target),'hit')
    assert.equal(s.nextStageAt-s.now,1500)
    assert.ok(!s.unlock)
  }
  r.advance(s.nextStageAt)
  assert.equal(s.phase,'finished')
  assert.equal(s.players[0].score,6)
})

test('only selected specials unlock, and specials alone start in round two',()=>{
  const r=custom(['gold','jackpot']),s=r.state
  for(let leg=1;leg<=6;leg++){
    r.advance((s.nextStageAt||s.startAt)+2000)
    if(leg===1)assert.ok(!s.extra)
    else assert.ok(s.specials.includes(s.extra.kind))
    r.advance(s.endAt)
    assert.equal(s.nextStageAt-s.now,leg<=2?4600:1500)
  }
  assert.deepEqual(s.specials,['gold','jackpot'])
})

test('custom draws direct and random effects only from enabled pools',()=>{
  for(const kind of [...BUFFS,...ATTACKS]){
    const r=custom([kind,'bonus','mystery']),s=r.state
    r.advance(4200)
    assert.equal(s.extra.kind,kind)
    const a=s.players[0]
    assert.equal(applyItem(s,a,'mystery',()=>0).kind,kind)
    if(BUFFS.includes(kind))assert.equal(applyItem(s,a,'bonus',()=>.99).kind,kind)
    else assert.equal(a.debuff.kind,kind)
  }
  const s=custom(['bonus','mystery']).state,a=s.players[0]
  assert.equal(applyItem(s,a,'bonus',()=>0).points,1)
  assert.equal(applyItem(s,a,'mystery',()=>.99).points,2)
  assert.equal(a.kills,3)
  assert.ok(!a.buff&&!a.debuff)
  const solo=custom(ATTACKS,5,roster.slice(0,1))
  solo.advance(5000)
  assert.ok(!solo.state.extra)
})

test('each custom rate scales the interval independently with just one group available',()=>{
  for(const [key,kind] of [['buffs','wall'],['attacks','smoke'],['specials','gold']]){
    for(const factor of FREQUENCIES){
      const rates={...NORMAL_RATES,[key]:factor}
      const r=new ShootingRange(roster,0,()=>0,'custom',{goal:5,enabled:[kind],rates})
      const s=r.state
      if(key==='specials'){
        r.advance(s.endAt)
        assert.equal(s.unlock,'gold')
      }
      const first=(s.nextStageAt||s.startAt)+1200
      r.advance(first)
      const interval=5000/factor
      assert.equal(s.extra.kind,kind)
      assert.ok(s.extra.until<first+interval)
      r.advance(Math.ceil(first+interval)-1)
      assert.equal(s.extra,null)
      r.advance(Math.ceil(first+interval))
      assert.equal(s.extra.kind,kind)
    }
  }
})

test('custom rates change the category mix without bypassing the first announced special',()=>{
  function draw(rates){
    const r=new ShootingRange(roster,0,()=>.5,'custom',{goal:5,enabled:['wall','flash','gold'],rates})
    const s=r.state
    r.advance(4200)
    const first=s.extra.kind
    r.advance(s.endAt)
    r.advance(s.nextStageAt+1200)
    assert.equal(s.extra.kind,'gold')
    r.advance(r.extras.next)
    return [first,s.extra.kind]
  }
  assert.deepEqual(draw(NORMAL_RATES),['wall','wall'])
  assert.deepEqual(draw({...NORMAL_RATES,attacks:2}),['flash','flash'])
  assert.deepEqual(draw({...NORMAL_RATES,specials:2}),['wall','gold'])
  assert.deepEqual(draw({...NORMAL_RATES,buffs:2,attacks:2,specials:2}),['wall','wall'])
})

test('classic keeps three hits, extras start with powers only and escalation doubles the frequency',()=>{
  for(const mode of ['classic','arcade','chaos','escalation']){
    const r=match(mode),s=r.state
    r.advance(4200)
    if(mode==='classic'){
      assert.equal(s.goal,3)
      assert.ok(!s.extra)
      continue
    }
    assert.equal(s.goal,5)
    assert.ok((mode==='arcade'?BUFFS:ATTACKS).includes(s.extra.kind))
    const id=s.extra.id
    r.advance(6700)
    assert.equal(id!==s.extra?.id,mode==='escalation')
    r.advance(9200)
    assert.notEqual(s.extra.id,id)
  }
})

test('all special types unlock once in shuffled order, pause blocks shots and effects clear',()=>{
  const orders=[]
  for(const roll of [0,.99]){
    const r=match('chaos',()=>roll),s=r.state
    let start=s.startAt
    for(let leg=1;leg<=6;leg++){
      r.advance(start+1800)
      assert.equal(s.leg,leg)
      if(leg>1)assert.equal(s.extra.kind,s.specials.at(-1))
      const last=s.target
      r.advance(s.endAt)
      assert.equal(s.extra,null)
      assert.equal(s.nextStageAt-s.now,leg===6?1500:4600)
      assert.equal(shoot(r,'a',last),undefined)
      start=s.nextStageAt
    }
    assert.deepEqual(new Set(s.specials),new Set(SPECIALS))
    orders.push(s.specials)
  }
  assert.notDeepEqual(...orders)
})

test('gold, skull and jackpot affect individual and total points, extra can win the round',()=>{
  for(const [kind,points] of [['gold',2],['skull',-1],['jackpot',3]]){
    const r=match(),s=r.state
    r.advance(4200)
    pickup(r,kind)
    assert.equal(s.players[0].kills,points)
    assert.equal(s.players[0].score,points)
    assert.equal(s.lastHit.points,points)
  }
  const r=match(),s=r.state
  r.advance(4200)
  s.players[0].kills=s.players[0].score=4
  s.extra.kind='gold'
  assert.equal(shoot(r,'a',s.extra),'hit')
  assert.ok(s.nextStageAt)
  assert.equal(s.winners[0],'a')
  assert.equal(s.players[0].score,6)
})

test('eagle hit area is personal, wall preview is private and cannot score, magnet only pulls nearby',()=>{
  const r=match(),s=r.state
  r.advance(4200)
  pickup(r,'eagle')
  r.advance(4450)
  assert.equal(shoot(r,'b',s.target,1.2),'miss')
  assert.equal(shoot(r,'a',s.target,1.2),'hit')
  applyItem(s,s.players[0],'wall',()=>0)
  r.advance(4600)
  const ghost=r.preview('a')
  assert.ok(ghost)
  assert.equal(ghost.id,undefined)
  assert.equal(r.preview('b'),undefined)
  assert.equal(s.target,null)
  r.advance(ghost.until)
  assert.equal(s.target.x,ghost.x)
  assert.equal(s.target.depth,ghost.depth)
  assert.equal(r.preview('a'),undefined)
  const view={yaw:0,pitch:0}
  assist(view,{x:.9,y:.4,depth:13},.03)
  assert.deepEqual(view,{yaw:0,pitch:0})
  assist(view,{x:.52,y:.48,depth:13},.03)
  assert.ok(view.yaw>0&&view.yaw<.04&&view.pitch<0&&view.pitch>-.023)
})

test('sabotage excludes shooter, expires, and cannot stack, including against bots',()=>{
  for(const kind of ATTACKS){
    const r=match(),s=r.state
    r.advance(4200)
    pickup(r,kind)
    const [a,b,c]=s.players
    assert.ok(!a.debuff)
    assert.ok(effect(b,kind,s.now)&&effect(c,kind,s.now))
    assert.equal(b.debuff.sourceId,a.id)
    assert.equal(c.debuff.sourceId,a.id)
    assert.ok(botSpread(b,s.now)>1)
    const active=b.debuff
    applyItem(s,a,'sway',()=>0)
    assert.equal(b.debuff,active)
    assert.ok(!effect(b,kind,active.until))
  }
})

test('bonus is positive, mystery can backfire only in sabotage modes, trailing players get the same duration',()=>{
  const s=match().state,[a,b]=s.players
  applyItem(s,a,'mystery',()=>0)
  assert.equal(a.debuff.kind,'smoke')
  assert.equal(a.debuff.sourceId,a.id)
  assert.ok(!b.debuff)
  s.mode='arcade'
  applyItem(s,a,'mystery',()=>0)
  assert.equal(a.buff.kind,'eagle')
  a.score=3
  applyItem(s,b,'bonus',()=>0)
  assert.equal(b.buff.until,a.buff.until)
})

test('all effects expire with the current leg, including moving AWP',()=>{
  for(const mode of ['chaos','custom','escalation'])for(const kind of [...BUFFS,...ATTACKS]){
    const r=match(mode),s=r.state,[a,b]=s.players
    for(let i=1;i<6;i++){
      r.advance(s.endAt)
      r.advance(s.nextStageAt)
    }
    r.advance(s.now+1600)
    assert.equal(s.leg,6)
    assert.equal(s.stage,3)
    assert.ok(s.target.motion)
    b.score=3
    applyItem(s,a,kind,()=>0)
    const recipient=BUFFS.includes(kind)?a:b
    r.advance(s.now+17000)
    assert.ok(effect(recipient,kind,s.now))
    assert.ok(effect(recipient,kind,s.endAt-1))
    assert.ok(!effect(recipient,kind,s.endAt))
    r.advance(s.endAt)
    assert.ok(!recipient.buff&&!recipient.debuff)
  }
})

test('distinct powers last together, duplicate pickups do not stack and early victory clears them',()=>{
  const r=match(),s=r.state,p=s.players[0]
  for(const [i,kind] of ['eagle','wall','magnet','wall'].entries()){
    s.now=i*1500
    applyItem(s,p,kind,()=>0)
  }
  assert.equal(p.otherBuffs.length,2)
  r.advance(21000)
  r.advance(22000)
  for(const kind of BUFFS)assert.ok(effect(p,kind,s.now))
  applyItem(s,p,'smoke',()=>0)
  p.kills=s.goal-1
  assert.equal(shoot(r,p.id,s.target),'hit')
  assert.ok(s.nextStageAt)
  assert.ok(!p.buff&&!p.otherBuffs&&!s.players[1].debuff)
})

test('team contributions combine, friendly sabotage is blocked and Mystery can still backfire',()=>{
  const r=new ShootingRange(roster.map((p,i)=>({...p,side:i===2?'t':'ct'})),0,()=>0,'chaos',undefined,true)
  const s=r.state,[a,b,c]=s.players
  r.advance(4200)
  applyItem(s,a,'smoke',()=>0)
  assert.ok(!a.debuff&&!b.debuff)
  assert.equal(c.debuff.sourceId,a.id)
  applyItem(s,b,'mystery',()=>0)
  assert.equal(b.debuff.sourceId,b.id)
  applyItem(s,b,'gold',()=>0)
  s.extra.kind='jackpot'
  assert.equal(shoot(r,'a',s.extra),'hit')
  assert.deepEqual(s.winners,['ct'])
  assert.deepEqual([a.score,b.score,c.score],[3,2,0])
  r.advance(2000000)
  assert.deepEqual(s.places,[['a','b'],['c']])
})

test('bot picks up a power automatically and can finish a six-leg escalation match',()=>{
  const r=new ShootingRange([roster[0],{...roster[1],botLevel:2}],0,()=>0,'escalation')
  const s=r.state
  let pickupSeen=false
  for(let now=3000;now<160000&&s.phase!=='finished';now+=40){
    r.advance(now)
    if(s.lastHit?.item)pickupSeen=true
  }
  assert.equal(pickupSeen,true)
  assert.equal(s.phase,'finished')
  assert.deepEqual(s.winners,Array(6).fill('b'))
})
