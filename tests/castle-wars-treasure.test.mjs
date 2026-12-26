import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,distance,productionTicks,troops} from '../app/public/thronewars/kingdoms.js'
import {potion} from '../app/public/thronewars/gear.js'
import {announceTreasure,collectTreasure} from '../app/games/thronewars/treasure.mjs'
import {advanceHero} from '../app/games/thronewars/champions.mjs'

const game=(n=2,land=0,shared=true)=>new War(825+land,formation(n,2,shared),{duration:720,grouped:true,land})
const step=(w,n)=>{for(let i=0;i<n;i++)w.step()}
const spell=(w,id,spell,to)=>w.command(id,{type:'spell',spell,to})
function hero(w,i=0){
  w.players[i].heroUnlocked=true
  assert.equal(w.command(i,{type:'hero',action:'recruit',kind:3*w.players[i].race}),undefined)
  return w.units.at(-1)
}
function spawn(w,i=0,slot=0){
  const p=w.players[i]
  p.plots[slot]={kind:0,level:1,ready:w.tick-productionTicks}
  w.produce(p)
  p.plots[slot]=null
  return w.units.at(-1)
}

test('Schatzkiste · 10 s Vorschau, 60 s sichtbar, alle 90 s, keine Beute im öffentlichen Zustand',()=>{
  const w=game()
  step(w,1099)
  assert.equal(w.snapshot().chest,null)
  w.step()
  const c=w.snapshot().chest
  assert.equal(c.at,1200)
  assert.equal(c.expires,1800)
  assert.deepEqual(Object.keys(c).sort(),['at','expires','x','y'])
  step(w,699)
  assert.deepEqual(w.snapshot().chest,c)
  w.step()
  assert.equal(w.snapshot().chest,null)
  step(w,200)
  assert.equal(w.snapshot().chest.at,2100)
  assert.ok(distance(c,w.snapshot().chest)>100)
})
test('Schatzkisten liegen auf begehbarem Terrain außerhalb der Burgen und sind von allen Toren erreichbar',()=>{
  for(let land=0;land<6;land++)for(const n of [2,3,6,12]){
    const w=game(n,land,false)
    for(w.tick=1100;w.tick<7200;w.tick+=900){
      announceTreasure(w)
      const point=w.treasure.point
      assert.equal(point.at,w.tick+100)
      assert.ok(w.navigation.open(point))
      assert.ok(w.navigation.clearing(point))
      for(const f of w.forts){
        assert.ok(distance(f,point)>=420)
        assert.ok(distance(w.navigation.path(f.gate,point).at(-1),point)<1)
      }
    }
  }
})
test('Rechtsklick auf das angekündigte Ziel · Held erreicht die Kiste und erhält automatisch die Belohnung',()=>{
  const w=game(),h=hero(w)
  w.tick=1099;w.step()
  const {x,y}=w.snapshot().chest
  assert.equal(w.command(0,{type:'hero',action:'move',x,y}),undefined)
  while(w.tick<1800&&!w.players[0].treasure)w.step()
  assert.ok(w.players[0].treasure?.tick>=1200&&w.tick<1800)
  assert.ok(distance(h,{x,y})<=42)
  assert.equal(w.snapshot().chest,null)
})
test('Helden bleiben an schrägen Geländekanten weder auf dem Hinweg noch auf dem Rückweg hängen',()=>{
  for(const land of [1,2]){
    const w=new War(1279+5*151+land,formation(5,2,false),{duration:1200,grouped:true,land})
    w.tick=1100
    announceTreasure(w)
    const {x,y}=w.treasure.point
    for(const p of w.players){
      const h=hero(w,p.id)
      for(const order of [{action:'move',x,y},{action:'castle',to:p.castle}]){
        assert.equal(w.command(p.id,{type:'hero',...order}),undefined)
        const goal=p.hero.goal
        for(let i=0;i<600&&p.hero.goal;i++)advanceHero(w,h)
        assert.equal(p.hero.goal,null)
        assert.ok(distance(h,goal)<1)
      }
      w.units.length=0
    }
  }
})
test('Nur ein lebender Held gewinnt bei Konkurrenz · Soldaten und Vorschau geben nichts',()=>{
  const w=game(),a=hero(w),b=hero(w,1),u=spawn(w)
  w.tick=1100;announceTreasure(w)
  const {x,y}=w.treasure.point
  Object.assign(u,{x,y})
  Object.assign(a,{x:x+8,y,hp:0})
  Object.assign(b,{x,y:y+30})
  collectTreasure(w)
  assert.ok(w.treasure.point)
  w.tick=1200
  b.y+=50
  collectTreasure(w)
  assert.ok(w.treasure.point)
  b.y=y+30;a.hp=50
  w.treasure.reward=50
  collectTreasure(w);collectTreasure(w)
  assert.equal(w.players[0].gold,200)
  assert.equal(w.players[1].gold,150)
})
test('Schatzverteilung 60/30/10 und Heiltrank ohne Händler · bei vollem Rucksack oder doppeltem Trank 25 Gold',()=>{
  for(const [roll,result,items=[]] of [[0,25],[.59999,25],[.6,'potion'],[.89999,'potion'],[.9,50],[.99,50],[.65,25,[potion]],[.78,25,[1,4,8]]]){
    const w=game(),h=hero(w),p=w.players[0]
    const random=w.treasure.random
    w.treasure.random=()=>{w.treasure.random=random;return roll}
    p.hero.inventory.splice(3,items.length,...items)
    w.tick=1100;announceTreasure(w)
    const {x,y}=w.treasure.point
    Object.assign(h,{x,y})
    w.tick=1200;collectTreasure(w)
    assert.equal(p.treasure.reward,result)
    assert.equal(p.gold,150+(result==='potion'?0:result))
    if(result==='potion')assert.equal(p.hero.inventory[3],potion)
    else assert.deepEqual(p.hero.inventory.slice(3,3+items.length),items)
  }
})
test('Eilmarsch · nur eigene freie Marschtruppen, genau 80 Schritte und kein Angriffstempo',()=>{
  const w=game(4),p=w.players[0]
  assert.ok(spell(w,0,'rush'))
  assert.equal(p.cooldowns.rush,0)
  const u=spawn(w),busy=spawn(w,0,1),ally=spawn(w,2),h=hero(w)
  busy.engagedUntil=10
  p.target=0
  const guard=spawn(w,0,2)
  assert.equal(spell(w,0,'rush'),undefined)
  assert.ok(spell(w,0,'rush'))
  assert.equal(p.cooldowns.rush,450)
  for(const v of [ally,h,guard,busy])assert.equal(v.pace,undefined)
  assert.equal(w.snapshot().units[0][19],'rush')
  for(let i=1;i<=81;i++){
    const old=u.walk
    w.tick=i;w.advance(u)
    assert.ok(Math.abs(u.walk-old-troops[0].speed*(i<=80?1.2:1))<.001)
  }
  assert.equal(w.snapshot().units[0][19],null)
})
test('Erschöpfung · nächste tatsächlich ausrückende Gruppe einer Feindburg, kein Stapeln oder Kettenzaubern',()=>{
  const w=game(4),p=w.players[1],f=w.byId.get(1)
  w.tick=1
  const old=spawn(w,1)
  assert.ok(spell(w,0,'exhaust',0))
  assert.ok(spell(w,0,'exhaust',99))
  assert.equal(w.players[0].cooldowns.exhaust,0)
  assert.equal(spell(w,0,'exhaust',1),undefined)
  assert.ok(spell(w,2,'exhaust',1))
  assert.equal(w.players[2].cooldowns.exhaust,0)
  p.target=1
  const guard=spawn(w,1,1)
  assert.equal(f.exhaustUntil,151)
  assert.equal(guard.pace,undefined)
  p.target=0
  w.tick=151
  const a=spawn(w,1),b=spawn(w,3)
  assert.equal(f.exhaustUntil,0)
  assert.equal(old.pace,undefined)
  assert.equal(a.pace,'exhaust');assert.equal(b.pace,'exhaust')
  assert.ok(spell(w,3,'rush'))
  for(let i=0;i<=60;i++){
    const old=a.walk
    w.tick=151+i;w.advance(a)
    assert.ok(Math.abs(a.walk-old-troops[0].speed*(i<60?.8:1))<.001)
  }
  assert.equal(spawn(w,3,1).pace,undefined)
  assert.ok(spell(w,2,'exhaust',1))
  w.tick=601
  assert.equal(spell(w,2,'exhaust',1),undefined)
  w.tick=752
  assert.equal(spawn(w,3,2).pace,undefined)
})
test('Feindkontakt und Treffer beenden beide Marscheffekte dauerhaft',()=>{
  const w=game(),a=spawn(w)
  spell(w,0,'rush')
  spell(w,0,'exhaust',1)
  const b=spawn(w,1)
  b.x=a.x+20;b.y=a.y
  w.step()
  assert.equal(a.paceUntil,0)
  assert.equal(b.paceUntil,0)
  const c=spawn(w,0,1)
  w.tick=460;spell(w,0,'rush')
  assert.ok(c.paceUntil>w.tick)
  w.hit(c,1,1)
  assert.equal(c.paceUntil,0)
})
