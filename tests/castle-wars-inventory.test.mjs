import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,distance,buildTicks} from '../app/public/thronewars/kingdoms.js'
import {wares,shopRadius,potionTicks,shopCost} from '../app/public/thronewars/gear.js'
import {champions,returnTicks} from '../app/public/thronewars/champions.js'
import {learn} from '../app/games/thronewars/hero-levels.mjs'
import {heroStats} from '../app/public/thronewars/hero-levels.js'
import {shopAt} from '../app/games/thronewars/merchant.mjs'
const cmd=(w,action,item,side=0)=>w.command(side,{type:'hero',action,item})
function game(kind=0){
  const w=new War(337,formation(4,2,false),{land:1,duration:720,grouped:true})
  for(const f of w.forts)f.shop={builder:f.owners[0],ready:0}
  const p=w.players[0]
  p.heroUnlocked=true;p.gold=1000
  assert.equal(w.command(0,{type:'hero',action:'recruit',kind}),undefined)
  return [w,p,w.units[0]]
}
function buy(w,...ids){for(const id of ids)assert.equal(cmd(w,'buy',id),undefined)}
test('Händler entsteht nur durch Bau, kostet einmal Gold und gehört der gemeinsamen Burg',()=>{
  const w=new War(337,formation(4,2,true),{land:1,duration:720,grouped:true})
  const [a,,b]=w.players,home=w.byId.get(0)
  for(const p of [a,b]){
    p.heroUnlocked=true
    assert.equal(w.command(p.id,{type:'hero',action:'recruit',kind:0}),undefined)
    assert.equal(p.hero.shop,null)
    assert.ok(cmd(w,'buy',0,p.id))
  }
  assert.equal(home.shop,undefined)
  a.gold=shopCost-1
  assert.ok(w.command(0,{type:'shop'}))
  assert.equal(home.shop,undefined)
  a.gold=200
  assert.equal(w.command(0,{type:'shop'}),undefined)
  assert.equal(a.gold,200-shopCost)
  assert.ok(w.command(2,{type:'shop'}))
  assert.equal(b.gold,150)
  assert.equal(w.command(2,{type:'build',kind:0,plot:0}),undefined)
  assert.ok(w.command(0,{type:'build',kind:0,plot:0}))
  assert.ok(a.plots.every(x=>x===null))
  while(w.tick<buildTicks-1)w.step()
  assert.equal(w.snapshot().forts[0].shop.ready,buildTicks)
  assert.ok(cmd(w,'buy',0))
  assert.equal(a.hero.shop,null)
  w.step()
  assert.equal(a.hero.shop,0)
  assert.equal(b.hero.shop,0)
  assert.ok(w.command(2,{type:'shop'}))
  assert.equal(cmd(w,'buy',0,2),undefined)
  assert.equal(b.gold,0)
  assert.equal(w.command(0,{type:'build',kind:0,plot:0}),undefined)
  assert.equal(w.units.length,2)
})
test('Truppenbau belegt den Baumeister. Ein Bot errichtet seinen Händler auch mit vier vollen Plätzen.',()=>{
  const w=new War(67,formation(2,2,true),{duration:720,grouped:true})
  const p=w.players[0]
  assert.equal(w.command(0,{type:'build',kind:0,plot:0}),undefined)
  assert.ok(w.command(0,{type:'shop'}))
  assert.equal(p.gold,50)
  p.gold=1200
  for(let i=0;i<500&&!w.byId.get(0).shop;i++)w.step([true,false])
  assert.ok(p.hero&&p.plots.every(Boolean))
  assert.equal(w.byId.get(0).shop.builder,0)
  assert.equal(w.byId.get(0).shop.ready,w.tick+buildTicks)
})
test('Handel am eigenen und verbündeten Tor, keine Fernkäufe und keine fremden Konten',()=>{
  const [w,p,h]=game(),gold=p.gold
  assert.equal(shopAt(w,h),0)
  for(const id of [-1,1.5,null,10,'0','constructor'])assert.ok(cmd(w,'buy',id))
  assert.ok(cmd(w,'buy',0,2))
  assert.ok(cmd(w,'sell',1))
  assert.equal(p.gold,gold)
  const target=w.byId.get(1)
  Object.assign(h,target.gate)
  assert.ok(cmd(w,'buy',1))
  Object.assign(h,w.byId.get(2).gate)
  assert.equal(shopAt(w,h),2)
  buy(w,0)
  assert.ok(cmd(w,'buy',0))
  assert.equal(p.gold,gold-50)
  assert.equal(w.players[2].gold,150)
  w.byId.get(2).hp=0
  for(const action of ['buy','sell','remove','equip'])assert.ok(cmd(w,action,action==='buy'?1:0))
  assert.equal(p.gold,gold-50)
  Object.assign(h,w.byId.get(0).gate)
  p.gold=49
  assert.ok(cmd(w,'buy',4))
  assert.equal(p.gold,49)
  assert.ok(distance(h,w.byId.get(0))<shopRadius)
})
test('Drei Ausrüstungsplätze, drei Reserveplätze, Tausch bei vollem Rucksack und Verkauf',()=>{
  const [w,p,h]=game(),damage=h.damage
  buy(w,0,1,2,9)
  assert.deepEqual(p.hero.inventory,[0,null,null,1,2,9])
  assert.equal(h.damage,damage+4)
  assert.equal(h.skillRadius,champions[0].radius)
  assert.ok(cmd(w,'remove',0))
  assert.ok(cmd(w,'equip',9))
  buy(w,4,8)
  const gold=p.gold
  assert.ok(cmd(w,'buy',3))
  assert.equal(p.gold,gold)
  assert.equal(cmd(w,'equip',1),undefined)
  assert.deepEqual(p.hero.inventory,[1,4,8,0,2,9])
  assert.equal(h.damage,damage)
  assert.equal(h.skillRadius,champions[0].radius+35)
  assert.equal(cmd(w,'sell',1),undefined)
  assert.equal(h.skillRadius,champions[0].radius)
  assert.equal(p.gold,gold+37)
  assert.ok(cmd(w,'sell',1))
  assert.equal(cmd(w,'equip',0),undefined)
  assert.equal(cmd(w,'remove',0),undefined)
  assert.equal(h.damage,damage)
})
test('Rüstungswechsel erhält Wunden und scheitert atomar bei zu wenig LP',()=>{
  const [w,p,h]=game()
  h.hp-=130
  buy(w,3,6,5)
  assert.equal(h.max,champions[0].max+80+35)
  assert.equal(h.damage,champions[0].damage+2)
  assert.equal(h.max-h.hp,130)
  h.hp=80
  const before=JSON.stringify(p)
  assert.ok(cmd(w,'sell',3))
  assert.ok(cmd(w,'equip',5))
  assert.ok(cmd(w,'remove',3))
  assert.equal(JSON.stringify(p),before)
  h.hp=200
  assert.equal(cmd(w,'equip',5),undefined)
  assert.equal(h.hp,120)
  w.hit(h,100,1)
  assert.equal(h.hp,32)
  assert.equal(cmd(w,'equip',3),undefined)
  assert.equal(h.hp,112)
})
test('Tempo, Regeneration, Angriffstakt und Abklingzeit werden im Kampf angewendet',()=>{
  const [w,p,h]=game()
  buy(w,2,4,8,7)
  w.cues=[]
  const pos={x:h.x,y:h.y}
  w.command(0,{type:'hero',action:'move',x:w.map.end.x,y:w.map.end.y})
  h.hp-=8;h.reload=1000;w.tick=9;w.step()
  assert.ok(Math.abs(distance(pos,h)-12)<.001)
  assert.equal(h.hp,h.max-5)
  assert.deepEqual(w.cues.filter(c=>c[0]==='health').map(c=>c[4]),[3])
  assert.equal(h.reload,875)
  cmd(w,'skill')
  assert.equal(p.hero.ready,w.tick+champions[0].cooldown)
  assert.equal(cmd(w,'equip',7),undefined)
  assert.equal(p.hero.ready,w.tick+champions[0].cooldown)
  w.tick=p.hero.ready
  cmd(w,'skill')
  assert.equal(p.hero.ready,w.tick+champions[0].cooldown-20)
})
test('Trank im Feld heilt nur Wunden und die Sperre gilt über den nächsten Kauf hinaus',()=>{
  const [w,p,h]=game()
  w.cues=[]
  buy(w,9)
  assert.ok(cmd(w,'drink',9))
  Object.assign(h,w.map.end)
  h.hp-=120
  h.stunned=5
  assert.ok(cmd(w,'drink',9))
  w.tick=5
  assert.equal(cmd(w,'drink',9),undefined)
  assert.equal(h.hp,h.max-20)
  assert.ok(!p.hero.inventory.includes(9))
  assert.ok(cmd(w,'drink',9))
  Object.assign(h,w.byId.get(0).gate)
  buy(w,9)
  assert.ok(cmd(w,'drink',9))
  w.tick+=potionTicks
  assert.equal(cmd(w,'drink',9),undefined)
  assert.equal(h.hp,h.max)
  assert.deepEqual(w.cues.filter(c=>c[0]==='health').map(c=>c[4]),[100,20])
})
test('Ausrüstung bleibt bei Stufenaufstieg und Wiederkehr erhalten, eine neue Partie startet leer',()=>{
  const [w,p,h]=game()
  buy(w,0,3,6,1)
  learn(w,h,10)
  assert.equal(h.max,Math.round(champions[0].max*1.04)+115)
  assert.equal(h.damage,Math.round(champions[0].damage*1.04)+6)
  w.hit(h,999,1)
  w.step()
  assert.ok(cmd(w,'sell',0))
  for(let i=0;i<returnTicks;i++)w.step()
  const back=w.units[0],stats=heroStats(p.hero)
  assert.equal(back.hp,stats.max)
  assert.equal(back.damage,stats.damage)
  assert.deepEqual(p.hero.inventory,[0,3,6,1,null,null])
  assert.ok(game()[1].hero.inventory.every(i=>i===null))
})
test('Bots kaufen für ihre Rolle, ein Ersatzbot lässt das Inventar unangetastet',()=>{
  const [w,p]=game()
  w.step()
  w.tick=10
  w.step([true],[false])
  assert.ok(!p.hero.inventory.some(i=>i!==null))
  w.tick=20
  w.step([true],[true])
  assert.equal(p.hero.inventory[1],3)
  assert.equal(wares.length,10)
})
