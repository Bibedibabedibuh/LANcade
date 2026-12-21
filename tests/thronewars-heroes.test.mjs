import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/thronewars/battle.mjs'
import {cell,layout,levels,troops,marchSpeed} from '../app/public/thronewars/world.js'
import {roles,slots} from '../app/public/thronewars/heroes.js'

function tick(b,seconds){
  for(let n=0;n<Math.round(seconds*20);n++)b.step()
}
function arena(role){
  const b=new Battle(52,2),f=b.forts[0]
  b.units=[]
  const h=b.heroes.spawn(f,role)
  h.x=32;h.y=34
  const add=(side,dx,k=0)=>{
    b.spawn(b.forts[side],k)
    const v=b.units.at(-1)
    Object.assign(v,{x:h.x+dx,y:h.y,reload:0,away:true,dest:1-side})
    return v
  }
  return {b,h,f,add}
}

test('Aufstellung hat für jede Spielerzahl freie, getrennte Burgen und Quellen',()=>{
  for(let count=2;count<=12;count++)for(let seed=0;seed<8;seed++){
    const {starts,sites}=layout(seed,count)
    for(const [x,y] of starts){
      assert.ok(Math.min(...starts.filter(([u,v])=>x!==u||y!==v).map(([u,v])=>Math.hypot(u-x,v-y)))>=63)
      assert.ok(Math.min(...sites.map(p=>Math.hypot(p.x-x,p.y-y)))<16)
    }
    assert.equal(new Set(sites.map(p=>p.x+','+p.y)).size,sites.length)
  }
})

test('Halle, Kosten, Ausbildungszeit, Slots, Tod und erneute Anwerbung',()=>{
  const b=new Battle(7,2),f=b.forts[0],job={type:'hire',role:0}
  assert.deepEqual(levels.map((_,i)=>slots(i)),[0,1,1,2,3])
  assert.ok(b.command(0,{type:'build',k:5}))
  b.command(0,{type:'build',k:4})
  tick(b,30)
  assert.ok(b.command(0,job))
  assert.equal(b.command(0,{type:'build',k:5}),undefined)
  tick(b,25)
  assert.equal(f.hall,true)
  const stock=f.stock.slice()
  assert.ok(b.command(0,{type:'hire',role:4}))
  assert.equal(b.command(0,job),undefined)
  assert.equal(f.stock[0],stock[0]-35)
  assert.equal(f.stock[3],stock[3]-20)
  assert.ok(b.command(0,{type:'hire',role:1}))
  tick(b,19.95)
  assert.equal(b.heroes.actors.length,0)
  b.step()
  const h=b.heroes.actors[0]
  assert.equal(b.roster(0).length,12)
  for(let j=0;j<28;j++)b.heroes.earn(h,10)
  assert.equal(h.level,5)
  assert.equal(h.max,Math.round(roles[0].hp*1.4))
  f.level=4
  assert.ok(b.command(0,job))
  h.hp=0;b.step()
  assert.equal(b.heroes.actors.length,0)
  tick(b,59.95)
  assert.ok(b.command(0,job))
  b.step()
  assert.equal(b.command(0,job),undefined)
  tick(b,20)
  assert.equal(b.heroes.actors[0].xp,0)
  assert.equal(b.heroes.actors[0].level,1)
})

test('Rechtsklick löst nur die eigene Begleitung, nutzt Brücken und kann keine Quelle besetzen',()=>{
  const b=new Battle(22,2),h=b.heroes.spawn(b.forts[0],4)
  const p=b.supply.posts[2]
  const move={type:'moveHero',id:h.id,x:p.x,y:p.y}
  assert.ok(b.command(1,move))
  assert.ok(b.command(0,{...move,id:b.roster(0)[0].id}))
  const water=b.tiles.indexOf(3)
  assert.ok(b.command(0,{...move,x:water%b.n,y:Math.floor(water/b.n)}))
  assert.ok(b.command(0,{...move,x:-1}))
  assert.equal(b.command(0,{type:'march',to:1,counts:[2,0,0],hero:h.id}),undefined)
  tick(b,1)
  assert.ok(h.escort)
  assert.equal(b.command(0,move),undefined)
  assert.ok(!h.escort)
  assert.equal(b.roster(0).filter(v=>v.dest===1).length,2)
  for(let j=0;j<1000&&h.goal;j++){
    b.step()
    assert.notEqual(b.tiles[cell(h.x,h.y,b.n)],3)
  }
  assert.equal(h.goal,null)
  assert.ok(Math.hypot(h.x-p.x,h.y-p.y)<.25)
  assert.equal(p.owner,-1)
  assert.ok(h.xp>0)
})

test('Helden und Magie werden vom Host vor dem Spiel festgelegt',()=>{
  for(const options of [{heroes:false},{magic:false}]){
    const b=new Battle(23,2,options),f=b.forts[0]
    f.level=4
    if(options.heroes===false)assert.ok(b.command(0,{type:'build',k:5}))
    f.hall=true
    for(const role of [6,7,-1,2.4,8])assert.ok(b.command(0,{type:'hire',role}))
    if(options.magic===false)assert.equal(b.command(0,{type:'hire',role:4}),undefined)
  }
})

test('Mara verstärkt nur nahe Soldaten, Veit verlangsamt Angriffe und Rurik blockt einmal',()=>{
  const {b,h,add}=arena(0)
  const ally=add(0,1.8),enemy=add(1,2.7),distant=add(0,9)
  const drummer=b.heroes.spawn(b.forts[0],1)
  const protector=b.heroes.spawn(b.forts[0],3)
  for(const a of [drummer,protector]){a.x=h.x+.6;a.y=h.y}
  b.step()
  assert.equal(ally.hp,36)
  assert.equal(enemy.hp,36-6*1.15)
  assert.equal(distant.buff,0)
  assert.equal(enemy.reload,.05+1.8/.8)
  assert.equal(protector.ready,3.05)
  assert.equal(drummer.ready,12.05)
})

test('Jorun heilt und belebt pro Gefecht nur einmal wieder',()=>{
  const {b,add}=arena(2)
  const v=add(0,1)
  v.hp=23;b.step()
  assert.equal(v.hp,31)
  v.hp=0;b.step()
  assert.equal(v.hp,troops[0].hp/2)
  v.hp=0;b.step()
  assert.equal(b.units.length,0)
})

test('Alva fördert den knappsten Vorrat nur im Burghof',()=>{
  const {b,f,h}=arena(5)
  h.x=f.x;h.y=f.y
  tick(b,4)
  assert.equal(f.bonusGood,2)
  assert.equal(f.stock[2],47.3)
  h.x-=9;tick(b,4)
  assert.equal(f.stock[2],49.3)
})

test('Eddas Golem verschwindet mit ihr und Tarek wartet auf eine Gruppe',()=>{
  const {b,add,h}=arena(6)
  const a=add(1,3)
  const mage=b.heroes.spawn(b.forts[0],7)
  mage.x=h.x;mage.y=h.y
  b.step()
  assert.equal(b.heroes.actors.length,3)
  assert.equal(mage.ready,0)
  add(1,4);add(1,5)
  b.step()
  assert.equal(mage.ready,10.1)
  assert.equal(a.hp,21)
  h.hp=0;b.step()
  assert.deepEqual(b.heroes.actors.map(v=>v.role),[7])
})

test('Helden erobern selbst im Nahbereich keine Burg und erscheinen nicht als reguläre Truppen',()=>{
  const {b,h}=arena(3)
  const target=b.forts[1]
  h.x=target.x;h.y=target.y
  tick(b,5)
  assert.equal(b.snapshot().units.length,0)
  assert.equal(target.hp,640)
  assert.ok(h.hp<h.max)
})

test('Späte Rettung innerhalb von fünf Sekunden gibt die verlorene Stellung nicht zurück',()=>{
  const {b,add,h}=arena(2)
  const v=add(0,6)
  v.hp=0;b.step()
  assert.equal(b.units.length,0)
  tick(b,4)
  h.x=v.x;b.step()
  assert.equal(b.units.length,1)
  assert.equal(b.units[0].dest,h.side)
  assert.equal(b.units[0].station,undefined)
})

test('Bei zwölf Burgen hat auch der kürzeste reguläre Marsch Zeit für eine Reaktion',()=>{
  const b=new Battle(52,12)
  for(const [side,lengths] of b.lengths.entries()){
    const nearest=Math.min(...lengths.slice(0,12).filter(n=>n>0))/marchSpeed(troops[0].speed,true)
    assert.ok(nearest>48&&nearest<90)
    assert.ok(lengths[12+side]/troops[0].speed<nearest)
  }
})
