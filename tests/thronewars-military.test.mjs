import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/thronewars/battle.mjs'
import {troops,capacity,production,maxHealth,levels} from '../app/public/thronewars/world.js'
import {researchCosts,researchTime,project} from '../app/public/thronewars/military.js'

const tick=(b,seconds)=>{for(let i=0;i<Math.round(20*seconds);i++)b.step()}
const order=(b,type,args)=>assert.equal(b.command(0,{type,...args}),undefined)
function field(){
  const b=new Battle(52,2,{duration:1200}),f=b.forts[0]
  b.units=[]
  b.tiles.fill(0)
  function add(side,k,x=24,y=24){
    b.spawn(b.forts[side],k)
    const u=b.units.at(-1)
    Object.assign(u,{x,y,post:{x,y},reload:0,away:true,dest:1-side,group:{}})
    return u
  }
  return {b,f,add}
}

test('Acht Einheiten, Wohnhäuser, paralleler Bau und echte Freischaltungen',()=>{
  const b=new Battle(8,2,{duration:1200}),f=b.forts[0]
  assert.deepEqual(troops.map((_,k)=>b.roster(0).filter(u=>u.k===k).length),[8,0,0,4,0,0,0,0])
  for(const k of [1,2,4,5,6,7])assert.ok(b.command(0,{type:'train',k}))
  assert.ok(b.command(0,{type:'build',k:6}))
  for(let i=0;i<2;i++){
    order(b,'build',{k:9});tick(b,20)
    assert.equal(capacity(f),36+12*i)
  }
  assert.ok(b.command(0,{type:'build',k:9}))
  f.level=4
  assert.equal(capacity(f),144)
  f.level=3
  for(const k of [2,5,7])assert.ok(b.command(0,{type:'train',k}))
  f.stock.fill(300)
  for(const [k,s] of [[6,25],[7,35],[8,35]]){
    order(b,'build',{k});tick(b,s)
    assert.equal(f.facilities[k],1)
    assert.ok(b.command(0,{type:'build',k}))
  }
  for(const k of troops.keys())order(b,'train',{k})
  assert.equal(f.ready,b.t+3.2)
  assert.equal(f.second.length,4)
  tick(b,35)
  assert.equal(b.roster(0).length,20)
  assert.equal(new Set(b.roster(0).map(u=>u.k)).size,8)
})

test('Blöcke reservieren Plätze und Rohstoffe atomar, nur wartende Aufträge lassen sich stornieren',()=>{
  const b=new Battle(23,2),f=b.forts[0]
  order(b,'train',{k:3,amount:10})
  assert.deepEqual(f.stock,[60,65,45,40])
  for(const amount of [5,0,2,-1,1.5,'1',null])assert.ok(b.command(0,{type:'train',k:0,amount}))
  assert.deepEqual(f.stock,[60,65,45,40])
  const m={type:'cancelTrain',index:0,lane:0,k:3,ready:f.ready}
  assert.ok(b.command(0,m))
  m.index=1
  order(b,'cancelTrain',m)
  assert.equal(f.queue.length,9)
  assert.deepEqual(f.stock,[63,66,45,43])
  tick(b,3)
  assert.ok(b.command(0,m))
  f.level=3
  order(b,'train',{k:0,amount:5})
  assert.equal(f.second.length,5)
  order(b,'cancelTrain',{index:4,lane:1,k:0,ready:f.ready2})
  assert.equal(f.second.length,4)
})

test('Gerätelimit zählt beide Reihen und aktive Rammen. Quellen und Späher bleiben Soldaten vorbehalten',()=>{
  const b=new Battle(7,2,{vision:'explore',heroes:false}),f=b.forts[0]
  f.level=3;f.facilities[7]=1;f.stock.fill(300)
  order(b,'train',{k:5,amount:5})
  for(let i=0;i<3;i++)order(b,'train',{k:7})
  tick(b,10)
  assert.match(b.command(0,{type:'train',k:7}),/Belagerungsgeräte/)
  b.units=b.units.filter(u=>u.side||u.k===5)
  const p=b.supply.posts[0]
  assert.match(b.command(0,{type:'march',to:p.id,counts:[0,0,0,0,0,1,0,0]}),/Burgen/)
  const [x,y]=b.vision[0].frontier[0]
  assert.match(b.command(0,{type:'scout',x,y}),/Wache/)
})

test('Pfeile, Bolzen, Typkonter und Forschung werden im Feldkampf verrechnet',()=>{
  for(const [a,v,dmg,tier] of [[0,2,12,0],[2,1,15,0],[2,6,15,0],[1,4,4,0],[1,4,5,1],[6,4,13,3]]){
    const {b,f,add}=field()
    f.tech[1]=tier
    const u=add(0,a),victim=add(1,v,24.8)
    tick(b,.25)
    assert.equal(victim.hp,victim.max-dmg)
    if(a===6)assert.equal(u.reload,.05+2.8*.9)
  }
})

test('Rammen bremsen nur ihren Verband und treffen das Tor. Zugpferde und Verluste ändern das Tempo',()=>{
  const {b,f,add}=field(),other=b.forts[1]
  const ram=add(0,5,other.x-2,other.y),v=add(0,2)
  v.group=ram.group
  b.step()
  assert.equal(other.hp,640-22)
  assert.equal(v.group.speed,1.55*.75)
  f.tech[0]=3;b.step()
  assert.equal(v.group.speed,1.55*.9)
  ram.hp=0;tick(b,.1)
  assert.equal(v.group.speed,troops[2].speed)
})

test('Katapulte beachten die tote Zone, Steine haben Flugzeit und lösen einen Ausfall aus',()=>{
  const {b,add}=field(),other=b.forts[1]
  const cat=add(0,7,other.x-8,other.y),guard=add(1,0,other.x,other.y)
  guard.away=false;guard.dest=1
  b.step()
  assert.ok(guard.x<other.x)
  assert.equal(b.snapshot().shots[0][6],true)
  assert.equal(other.hp,640)
  tick(b,1)
  assert.equal(other.hp,622)
  cat.x=other.x-2;cat.reload=0
  b.step()
  assert.equal(cat.reload,0)
})

test('Ringmauer und Turm verbessern die Verteidigung, Schwerter blocken Turmpfeile',()=>{
  const {b,f,add}=field()
  f.level=2;f.stock.fill(300)
  const hp=f.hp
  for(const k of [10,11]){order(b,'build',{k});tick(b,40)}
  assert.equal(f.hp,hp+30)
  const u=add(1,4,f.x-4,f.y)
  tick(b,.6)
  assert.equal(u.hp,u.max-(levels[2].shot+3-2))
})

test('Alle zwölf Projekte brauchen die vorige Stufe und laufen parallel zu Bau und Ausbildung',()=>{
  const b=new Battle(1,2,{duration:1200}),f=b.forts[0]
  assert.ok(b.command(0,{type:'research',branch:0}))
  for(let i=0;i<4;i++){
    f.level=i+1
    for(const branch of [0,1,2]){
      f.stock.fill(300)
      order(b,'research',{branch})
      assert.deepEqual(f.stock,researchCosts[i].map(n=>300-n))
      assert.ok(b.command(0,{type:'research',branch:(branch+1)%3}))
      if(!i&&!branch){
        order(b,'build',{k:8});order(b,'train',{k:3})
        assert.ok(f.research&&f.build&&f.queue.length)
      }
      tick(b,researchTime(i)-.05)
      assert.equal(f.tech[branch],i)
      b.step()
      assert.equal(f.tech[branch],i+1)
      assert.ok(b.command(0,{type:'research',branch}))
    }
  }
  assert.equal(production(f,0),66)
  assert.equal(b.roster(0)[0].max,36*1.1)
  b.spawn(f,4);assert.equal(b.units.at(-1).hp,52*1.1)
  const h=b.heroes.spawn(f,4)
  b.heroes.earn(h,10)
  assert.equal(h.xp,11)
  assert.equal(b.heroes.magicDelay(h,8),7.2)
  const raw=b.snapshot()
  assert.equal(b.vision[1].project(raw).forts[0].tech,undefined)
  assert.equal(maxHealth(f),Math.round(790*1.15))
  f.hp=100;b.t=1079.95;b.step()
  assert.equal(maxHealth(f),790)
  assert.equal(f.hp,100)
})

test('Fernsicht und Ersatzprojekte ohne Helden und Magie vergrößern die Sicht',()=>{
  const options={heroes:false,magic:false,vision:'known'}
  const b=new Battle(52,2,options),f=b.forts[0],v=b.vision[0]
  assert.equal(project(2,1,options)[0],'Turmwachen')
  assert.equal(project(2,2,options)[0],'Warnlichter')
  for(let i=1;i<=3;i++){
    const x=f.x-15-2*i
    assert.ok(!v.sees(x,f.y))
    f.tech[2]=i;b.step()
    assert.ok(v.sees(x,f.y))
  }
  const p=b.supply.posts[1]
  p.owner=0
  v.update()
  const lit=v.lit.reduce((a,b)=>a+b)
  f.tech[2]=4;v.update()
  assert.ok(v.lit.reduce((a,b)=>a+b)>lit)
})

test('Achsen beschleunigen auch fahrende Karren, Wegebau nur die Heimkehr',()=>{
  const {b,f,add}=field()
  const p=b.supply.posts[0]
  const cart={id:1,side:0,site:p.id,k:p.k,x:p.x,y:p.y,way:-1}
  b.supply.carts.push(cart)
  const u=add(0,0)
  f.tech[0]=4
  b.step()
  assert.equal(cart.speed,1.55*1.2)
  u.x=24;u.y=24
  b.walk(u,{x:26,y:24},[])
  assert.equal(u.x,24+1.55*.05)
  u.dest=0;u.x=24
  b.walk(u,{x:26,y:24},[])
  assert.equal(u.x,24+1.55*.05*4/3)
})

test('Die Feldärztin heilt keine Maschinen und kann keine zerstörten Geräte ersetzen',()=>{
  const {b,f,add}=field()
  const medic=b.heroes.spawn(f,2)
  const ram=add(0,5,medic.x,medic.y)
  ram.hp=20
  b.step()
  assert.equal(ram.hp,20)
  ram.hp=0;b.step()
  assert.equal(b.roster(0).length,0)
  assert.equal(b.heroes.casualties.length,0)
})
