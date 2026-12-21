import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/thronewars/battle.mjs'
import {bases,cell,terrain,DURATION,CAP,FORT,troops} from '../app/public/thronewars/world.js'

test('Seed erzeugt reproduzierbare Karten mit legalen Wegen zwischen allen Burgen',()=>{
  assert.deepEqual(terrain(481),terrain(481))
  assert.notDeepEqual(terrain(481),terrain(482))
  for(let seed=1;seed<=24;seed++){
    const b=new Battle(seed)
    for(const [from,paths] of b.routes.entries())for(const [to,path] of paths.entries()){
      assert.deepEqual(path[0],bases[from])
      assert.deepEqual(path.at(-1),b.destinations[to])
      for(const [i,[x,y]] of path.entries()){
        assert.notEqual(b.tiles[cell(x,y)],3)
        if(!i)continue
        const [px,py]=path[i-1]
        assert.ok(Math.max(Math.abs(x-px),Math.abs(y-py))===1)
        assert.notEqual(b.tiles[cell(x,py)],3)
        assert.notEqual(b.tiles[cell(px,y)],3)
      }
    }
  }
})

test('Unzulässige Ausmärsche sind atomar, Soldaten können nicht umgelenkt werden',()=>{
  const b=new Battle(94)
  for(const counts of [[8,7,0],[-1,0,1],[0.2,0,0],[0,0,0],[],null]){
    assert.ok(b.command(0,{type:'march',to:1,counts}))
  }
  assert.ok(b.roster(0).every(u=>!u.away))
  assert.equal(b.command(0,{type:'march',to:2,counts:[8,0,0,3,0,0,0,0]}),undefined)
  assert.ok(b.command(0,{type:'march',to:3,counts:[1,0,0]}))
  assert.equal(b.roster(0).filter(u=>u.dest===2).length,11)
  assert.equal(b.roster(1).length,12)
  for(let i=0;i<500;i++){
    b.step()
    for(const u of b.units)assert.notEqual(b.tiles[cell(u.x,u.y)],3)
  }
})

test('Ausbildung berechnet Gold, Zeit und reservierte Plätze',()=>{
  const b=new Battle(5),f=b.forts[0]
  assert.ok(b.command(0,{type:'train',k:99}))
  b.command(0,{type:'train',k:0})
  assert.deepEqual(f.stock,[86,73,45,66])
  for(let i=0;i<79;i++)b.step()
  assert.equal(b.roster(0).length,12)
  b.step()
  assert.equal(b.roster(0).length,13)
  f.stock[0]=300
  while(b.roster(0).length<CAP-1)b.spawn(f,2)
  assert.equal(b.command(0,{type:'train',k:0}),undefined)
  assert.match(b.command(0,{type:'train',k:0}),/Bevölkerungsgrenze/)
})

test('Gegenmarsch löst ohne Befehl einen Feldkampf aus, Pfeile haben Flugzeit',()=>{
  const b=new Battle(74)
  for(const side of [0,2])for(const k of [1,1,1,1,1,1,2,2,2,2])b.spawn(b.forts[side],k)
  for(const side of [0,2])b.command(side,{type:'march',to:2-side,counts:[8,6,4]})
  let shot=false,contact=false
  for(let i=0;i<1500;i++){
    b.step()
    if(b.shots.some(s=>s.a.id&&s.age<s.travel))shot=true
    if(b.units.some(u=>u.hp<troops[u.k].hp&&Math.hypot(u.x-(b.n-1)/2,u.y-(b.n-1)/2)<7))contact=true
  }
  assert.ok(shot&&contact)
})

test('Eroberung löst fremde Heere auf, Überlebende kehren zurück',()=>{
  const b=new Battle(9)
  b.units=b.units.filter(u=>u.side!==1)
  b.forts[1].hp=4
  b.command(0,{type:'march',to:1,counts:[8,0,0,4,0,0,0,0]})
  for(let i=0;i<4200;i++)b.step()
  assert.equal(b.forts[1].hp,0)
  assert.equal(b.forts[0].damage,4)
  assert.ok(b.roster(0).length>0&&b.roster(0).every(u=>!u.away))
})

test('Komplette KI-Partie mit Zeitlimit, Ende und stabiler Wertung',()=>{
  const b=new Battle(260)
  while(!b.order&&b.t<DURATION)b.step([true,true,true,true])
  assert.equal(new Set(b.order).size,4)
  assert.ok(b.forts.some(f=>f.hp<FORT))
  const t=b.t
  b.step()
  assert.equal(b.t,t)
  assert.ok(b.command(b.order[0],{type:'train',k:1}))
})

function until(b,check,seconds=60){
  for(let n=0;n<seconds*20&&!check();n++)b.step()
  assert.ok(check(),'Bedingung nach '+b.t+' Sekunden nicht erfüllt')
}

test('Zwei bis zwölf Burgen erreichen alle Ziele und haben Lieferwege für jede Rohstoffart',()=>{
  for(let count=2;count<=12;count++){
    const b=new Battle(52+count,count)
    assert.equal(b.forts.length,count)
    assert.equal(b.units.length,count*12)
    for(const f of b.forts)for(let n=12;n<144;n++)b.spawn(f,0)
    assert.ok(b.units.every(u=>b.canStep(u.x,u.y)))
    assert.equal(new Set(b.supply.posts.map(p=>p.k)).size,4)
    for(const paths of b.routes)for(const [i,path] of paths.entries())assert.deepEqual(path.at(-1),b.destinations[i])
    for(const roads of b.roads)for(const [i,path] of roads.entries()){
      assert.deepEqual(path.at(-1),b.destinations[i])
      for(const [x,y] of path)assert.notEqual(b.tiles[cell(x,y,b.n)],3)
    }
  }
})

test('Hof und Schloss verbrauchen Rohstoffe, halten das Lagerlimit und schalten Truppen frei',()=>{
  const b=new Battle(60,2),f=b.forts[0]
  assert.ok(b.command(0,{type:'train',k:1}))
  f.hp-=17
  assert.equal(b.command(0,{type:'build',k:4}),undefined)
  assert.deepEqual(f.stock,[55,40,25,70])
  assert.ok(b.command(0,{type:'build',k:0}))
  until(b,()=>b.t===29.95)
  assert.equal(f.level,0)
  b.step()
  assert.deepEqual(f.stock,[85,62.5,40,100])
  assert.equal(f.hp,FORT+30-17)
  assert.equal(b.command(0,{type:'train',k:1}),undefined)
  assert.ok(b.command(0,{type:'train',k:2}))
  for(const time of [45,60,75]){
    f.stock.fill(300)
    const t=b.t
    assert.equal(b.command(0,{type:'build',k:4}),undefined)
    until(b,()=>!f.build,time)
    assert.equal(b.t-t,time)
  }
  assert.equal(f.level,4)
  assert.match(b.command(0,{type:'train',k:2}),/Stall/)
  f.facilities[6]=1
  assert.ok(b.command(0,{type:'build',k:4}))
  assert.equal(b.command(0,{type:'train',k:2}),undefined)
  assert.equal(b.command(0,{type:'train',k:2}),undefined)
  assert.equal(f.second.length,1)
  assert.equal(b.command(0,{type:'build',k:0}),undefined)
  until(b,()=>!f.build)
  assert.equal(f.farms[0],1)
  f.stock[0]=0
  until(b,()=>b.t===234)
  assert.deepEqual(f.stock,[6,259.25,249.5,300])
  assert.ok(b.command(0,{type:'build',k:0}))
})

test('Wache bindet Soldaten, Karren bleiben beim Rückruf unterwegs, erst die Ankunft zählt',()=>{
  const b=new Battle(12,2),p=b.supply.posts[0],f=b.forts[0]
  const send=counts=>b.command(0,{type:'march',to:p.id,counts})
  assert.ok(send([8,1,0]))
  assert.equal(send([2,0,0]),undefined)
  assert.ok(send([1,0,0]))
  until(b,()=>p.guards===2)
  assert.ok(send([1,0,0]))
  until(b,()=>p.ticks===399)
  assert.equal(b.supply.carts.length,0)
  b.step()
  assert.equal(b.supply.carts.length,1)
  assert.equal(f.delivered,0)
  assert.ok(b.command(1,{type:'recall',to:p.id}))
  assert.equal(b.command(0,{type:'recall',to:p.id}),undefined)
  b.step()
  assert.equal(p.owner,-1)
  until(b,()=>!b.supply.carts.length)
  assert.equal(f.delivered,10)
  assert.equal(f.stock[0],100+b.t)
  until(b,()=>b.roster(0).every(u=>!u.away))
})

test('Überfall gibt erst bei der Heimkehr einmalig die halbe Ladung',()=>{
  // A flank post keeps the riders' route clear of the defending sentry.
  const b=new Battle(16,2),p=b.supply.posts[2]
  for(let i=0;i<3;i++)b.spawn(b.forts[1],2)
  const raid={type:'march',counts:[0,0,3],to:p.id,raid:true}
  assert.ok(b.command(1,raid))
  assert.equal(b.command(0,{type:'march',counts:[1,0,0],to:p.id}),undefined)
  until(b,()=>p.owner===0,110)
  assert.equal(b.command(1,raid),undefined)
  until(b,()=>b.events.some(e=>e[0]==='raid'))
  assert.equal(b.forts[1].loot,0)
  assert.equal(b.forts[0].delivered,0)
  until(b,()=>b.roster(1).every(u=>!u.away))
  assert.equal(b.forts[1].loot,3)
  assert.equal(b.events.filter(e=>e[0]==='loot').length,1)
})

test('Umkämpfter Posten pausiert bis zur Übernahme, Burgverlust entfernt Wache und Fracht',()=>{
  const b=new Battle(12,3),p=b.supply.posts[0]
  b.command(0,{type:'march',counts:[1,0,0],to:p.id})
  until(b,()=>p.owner===0)
  b.command(1,{type:'march',counts:[4,0,0],to:p.id})
  until(b,()=>p.contested)
  assert.ok(b.command(0,{type:'recall',to:p.id}))
  const ticks=p.ticks
  b.step()
  assert.equal(p.ticks,ticks)
  until(b,()=>p.owner===1)
  assert.equal(p.ticks,1)
  until(b,()=>b.supply.carts.some(c=>c.side===1))
  b.forts[1].hp=0
  b.step()
  assert.equal(p.owner,-1)
  assert.equal(b.supply.carts.length,0)
})
