import test from 'node:test'
import assert from 'node:assert/strict'
import {tacticalMatch as match,tacticalTick as tick,tacticalView as view,tacticalInput as input} from '../app/games/triggerfriends/tactics.mjs'
import {starterOffers,repeatOrder} from '../app/public/triggerfriends/first-order.js'
import {catalogue,equipment,shotPattern,settleTicks,rangeMultiplier} from '../app/public/triggerfriends/operations.js'
import {throwTarget,clear,fits} from '../app/public/triggerfriends/rules.js'

const seats=Array.from({length:12},(_,i)=>({id:'s'+i,team:i%2,avatar:i,name:'Test'+i,online:true}))
const game=mode=>match(seats,91,mode===4?1:0,{mode})
function send(s,p,action,data={}){
  input(s,p,{seed:s.seed,tick:s.t,seq:p.seq+1,x:0,y:0,a:p.a,action,...data})
}
function advance(s,n){for(let i=0;i<n;i++)tick(s)}
function live(s){
  Object.assign(s,{stage:'live',until:9000,liveAt:0,blocks:[],carrier:null})
  s.map.doors=[]
  Object.assign(s.players[0],{x:10,y:15,a:0})
  Object.assign(s.players[1],{x:14,y:15,a:Math.PI})
}
for(const mode of [3,4]){
  test('12 seats · ten seconds of home-zone shopping, including side switch · '+mode,()=>{
    for(let arena=0;arena<5;arena++){
      const s=match(seats,91,arena,{mode,switchAt:1,buyTime:5})
      for(let round=1;round<=2;round++){
        advance(s,300)
        assert.equal(s.stage,'live')
        for(const [i,p] of s.players.entries()){
          const self=view(s,p).players[i]
          assert.equal(self.buyUntil,s.t+600)
          assert(starterOffers(view(s,p),self).length)
          const home=p.x
          p.x=s.map.W-home
          send(s,p,'buy9')
          assert.equal(p.cash,800)
          assert.equal(view(s,p).players[i].buyUntil,undefined)
          p.x=home
        }
        s.t+=599
        for(const p of s.players){send(s,p,'buy9');assert.deepEqual(p.utility,[9])}
        tick(s)
        for(const p of s.players){
          for(const order of ['buy6','quick','replace:'+round+':9:10','rebuy'])send(s,p,order)
          assert.equal(p.cash,600)
          assert.deepEqual(p.utility,[9])
        }
        s.until=s.t+1;advance(s,181)
      }
    }
  })
  test('Smoke volume survives a blocked centre, fire remains occluded · '+mode,()=>{
    const s=game(mode),[p]=s.players
    live(s)
    s.blocks=[{l:10.7,r:11.2,t:14,b:16}]
    s.zones=[9,21].map(k=>({x:12,y:15,k,radius:2.55,until:480}))
    const state=view(s,p)
    assert.deepEqual(state.zones.map(z=>z.k),[9])
    assert.equal(state.players[1].x,undefined)
  })
  test('12 seats · catalogue enforced for each side, mode '+mode,()=>{
    for(const role of [0,1]){
      const legal=[2,3,role?14:4,5,19,6,...(mode===3&&!role?[7]:[]),9,10,21]
      assert.deepEqual(catalogue(mode,role),legal)
      for(const {id,price} of equipment){
        const s=game(mode),p=s.players[role]
        p.cash=16000
        send(s,p,'buy'+id)
        assert.deepEqual(p.order,legal.includes(id)?[id]:[])
        assert.equal(p.cash,legal.includes(id)?16000-price:16000)
      }
    }
  })
  test('Quick buy, completed package, inventory, opt-in replacement · '+mode,()=>{
    for(const [cash,expected,rest] of [[800,[6,9],0],[1400,[2,10],0],[3250,[4,6,9],250]]){
      const s=game(mode),p=s.players[0]
      p.cash=cash
      const offers=starterOffers(s,p)
      assert.equal(offers.length,3)
      assert.deepEqual(offers[0].items,expected)
      send(s,p,'quick');send(s,p,'quick')
      assert.equal(p.cash,rest);assert.deepEqual(p.order,expected)
      if(expected.includes(6)){assert(p.helmet);assert.equal(p.armor,100)}
    }
    const s=game(mode),p=s.players[0]
    p.cash=5300
    send(s,p,'buy3');send(s,p,'buy9')
    send(s,p,'buy10');send(s,p,'replace:0:9:10');send(s,p,'replace:1:10:21')
    assert.deepEqual(p.utility,[9])
    const price=p.cash
    send(s,p,'replace:1:9:10');send(s,p,'replace:1:9:10')
    assert.deepEqual(p.utility,[10]);assert.equal(p.cash,price-200)
    assert.deepEqual(p.order,[3,10])
    p.rebuy=[4,6,21]
    assert.deepEqual(repeatOrder(s,p),{items:[6],price:600})
    send(s,p,'rebuy')
    assert.equal(p.guns[1].k,3);assert.deepEqual(p.utility,[10])
  })
  test('No one-shot against a fresh opponent, including a full pellet fan · '+mode,()=>{
    for(const k of [0,2,3,4,5,19,20]){
      const s=game(mode),[p,q]=s.players
      p.cash=5000
      send(s,p,'buy'+k)
      live(s)
      q.x=10.95
      if(k===20)p.slot=2
      send(s,p,'',{fire:true})
      tick(s)
      assert(q.hp>0&&q.hp<100,equipment[k].name)
    }
  })
  test('Throw preview, closed door and finite range, 12 seats · '+mode,()=>{
    for(const distance of [2.4,0,-80,1e9,NaN,Infinity,undefined]){
      const s=game(mode),p=s.players[0]
      send(s,p,'buy9');live(s)
      s.blocks=[{l:15,r:15.22,t:12,b:18,door:0}]
      const target=throwTarget(s.blocks,p,0,distance)
      send(s,p,'throw',{throwRange:distance})
      advance(s,47)
      const zone=s.zones[0]
      assert(zone.x<15&&zone.x>=10.49)
      assert(Math.abs(target.x-zone.x)<1e-6)
      assert.equal(zone.until-s.t,480)
      assert.deepEqual(p.utility,[])
      assert.equal(view(s,p).players[1].x,undefined)
      assert.equal(view(s,s.players[1]).players[0].x,undefined)
    }
    assert.equal(throwTarget([],{x:0,y:0},0,900).d,9)
  })
}
test('Only CT see a team kit count, no ally loadout',()=>{
  const s=game(3),[p,q,r]=s.players
  send(s,p,'buy7')
  assert.equal(view(s,r).players[2].teamKits,1)
  assert.equal(view(s,r).players[0].kit,undefined)
  assert(!view(s,q).players.some(p=>p.teamKits!=null))
  assert(!view(s,null).players.some(p=>p.teamKits!=null))
})
test('Grenades · fire lasts three seconds, walls protect, flash leaves inputs active',()=>{
  const s=game(3),[p,q]=s.players
  live(s)
  s.blocks=[{l:13,r:13.12,t:12,b:18}]
  s.grenades.push({owner:p,k:21,x:12.9,y:15,until:1})
  advance(s,180)
  assert.equal(s.zones.length,1);assert.equal(q.hp,100)
  tick(s);assert.equal(s.zones.length,0)
  s.grenades.push({owner:p,k:10,x:13.5,y:15,until:s.t+1})
  tick(s)
  assert(q.flash>s.t&&q.flash<=s.t+80);assert.equal(p.flash,0)
  send(s,q,'',{fire:true,y:1});tick(s)
  assert(q.y>15);assert.equal(q.fired,s.t)
})
test('Profiles, team parity, settling and control over long bursts',()=>{
  for(const [a,b] of [[4,14],[0,11]]){
    for(const key of ['damage','spread','gap','mag','price','reload'])assert.equal(equipment[a][key],equipment[b][key])
    for(const heat of [0,3,8])assert.deepEqual(shotPattern({heat,a:0},equipment[a]),shotPattern({heat,a:0},equipment[b]))
  }
  const spread=(k,heat,moving=false,still=settleTicks)=>shotPattern({a:0,heat,moving,still},equipment[k]).spread
  assert(spread(19,8)<spread(19,1)&&spread(19,8,true)>spread(19,1))
  assert(spread(5,0,false,0)>spread(5,0))
  assert(spread(2,0,true)<spread(4,0,true))
  assert(spread(4,7)>spread(4,2))
  assert(rangeMultiplier(2,8)<rangeMultiplier(2,6))
})
test('Headquarters door and Sandstorm approach use real collision geometry',()=>{
  for(const mode of [3,4]){
    const s=game(mode),[p,q]=s.players
    assert.equal(s.map.name,mode===3?'Sandstorm':'Headquarters')
    p.cash=4000
    send(s,p,mode===3?'buy4':'buy3')
    s.stage='live';s.until=9999;s.liveAt=0
    if(mode===4){
      const [x,y]=s.map.doors.find(([x,y])=>fits(s.blocks,x,y-1)&&fits(s.blocks,x,y+2))
      Object.assign(p,{x,y:y-1,a:Math.PI/2});Object.assign(q,{x,y:y+2})
      assert(!clear(s.blocks,p,q))
    }else{
      Object.assign(p,{x:7,y:11,a:Math.PI/2});Object.assign(q,{x:7,y:19})
      assert(fits(s.blocks,p.x,p.y)&&fits(s.blocks,q.x,q.y)&&clear(s.blocks,p,q))
    }
    send(s,p,'',{fire:true});tick(s)
    assert(q.hp<100&&q.alive)
    if(mode===4){advance(s,16);send(s,p,'',{fire:true});advance(s,16);assert(!q.alive)}
  }
})

test('CS · smoke lets an escort cross an open lane without revealing a player or their hostage',()=>{
  for(const smoke of [false,true]){
    const s=game(4),[ct,t]=s.players
    live(s)
    Object.assign(ct,{x:10,y:15,a:0})
    Object.assign(t,{x:15,y:15,a:Math.PI})
    Object.assign(s.civilians[0],{x:10,y:15,leader:ct.id})
    if(smoke)s.grenades.push({owner:ct,k:9,x:12.5,y:15,until:1})
    tick(s)
    const enemies=view(s,t)
    assert.equal(enemies.players[0].x==null,smoke)
    assert.equal(!enemies.civilians.some(c=>c.leader===ct.id),smoke)
    assert(view(s,ct).civilians.some(c=>c.leader===ct.id))
    send(s,t,'',{fire:true})
    tick(s)
    assert(ct.hp<100,'Smoke only limits sight')
  }
})
test('Grenade impact · a door closing in flight stops the grenade on the near side',()=>{
  const s=game(3),p=s.players[0]
  send(s,p,'buy21');live(s)
  send(s,p,'throw',{throwRange:8})
  advance(s,8)
  s.blocks.push({l:13,r:13.22,t:12,b:18,door:0})
  advance(s,39)
  assert(s.zones[0].x<13&&s.zones[0].x>12.85)
})
test('Shop · surviving with gear and saving money never causes a purchase on timeout',()=>{
  const s=game(3),p=s.players[0]
  p.cash=3250
  send(s,p,'quick')
  const saved=p.cash
  s.t=s.until-1;tick(s)
  assert.equal(p.cash,saved)
  for(const player of s.players)if(player.role)player.alive=false
  tick(s);advance(s,180)
  assert.equal(p.guns[1].k,4)
  assert.deepEqual(p.utility,[9])
  assert.equal(p.armor,100)
  assert.equal(repeatOrder(s,p),null)
  const cash=p.cash
  s.t=s.until-1;tick(s)
  assert.equal(p.cash,cash)
})

test('A mixed CT squad can still buy a kit when the human occupies the first seat',()=>{
  const roster=seats.map((p,i)=>i?{...p,level:1}:p)
  const s=match(roster,100,0,{mode:3})
  const [human,,bot]=s.players
  assert.equal(view(s,human).players[0].teamKits,1)
  assert(bot.kit)
  assert.deepEqual(bot.utility,[9])
  assert.equal(bot.cash,200)
  s.t=s.until-1;tick(s)
  s.planted={x:bot.x-2,y:bot.y}
  s.carrier=null;bot.next=0
  tick(s)
  assert(s.grenades.some(g=>g.k===9&&g.owner===bot))
  assert.equal(bot.fired,-100)
})
