import {FieldBattle} from './castle-fixture.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {blocked,defaults,distance,settings,groundBlock,range} from '../app/public/castle/rules.js'
import {terrainFor} from '../app/public/castle/terrain.js'

function setup(n=1,config={}){
 const Match=settings.layout[1].includes(config.layout)?Battle:FieldBattle
 const b=new Match({...defaults,mode:0,wait:90,...config},Array.from({length:n},(_,slot)=>({id:String(slot),slot,k:0,team:1})))
 const t=b.teams[0]
 return {b,t,nav:t.nav,h:t.heroes[0]}
}

test('Felsenpass · nach einer Verfolgung blockiert kein Rückweg die letzte Zusammenführung',()=>{
 const {nav,t,b}=setup(1,{layout:8})
 const line=b.map.paths[0]
 const corner=line.findIndex(p=>p.x===832&&p.y===3264)
 assert.ok(corner>0)
 const leader={id:100,k:0,hp:100,x:824,y:3181,path:0,next:corner}
 const front={...leader,id:101,x:839,y:3201,path:1,next:corner+1}
 t.mobs.push(leader,front)
 assert.ok(nav.clear(leader,line[corner+1]))
 nav.wait.set(leader,39)
 nav.march(leader,line,60)
 assert.equal(leader.next,corner+1)
 nav.march(leader,line,60)
 assert.ok(leader.y<3181)
})

test('Bäume, Fels, Fluss und Burg sperren die tatsächlichen Kacheln in allen sechs Landschaften',()=>{
 const found=new Set()
 for(const layout of settings.layout[1])for(const land of settings.land[1].keys()){
  const {b,nav}=setup(1,{layout,land})
  const {codes,stride}=terrainFor(b.map)
  assert.ok(!nav.free(b.map.end))
  for(let i=0;i<codes.length;i++){
   const code=codes[i]
   if(code>=3&&code<=6)continue
   found.add(code)
   const p={x:i%stride*32,y:Math.floor(i/stride)*32}
   if(b.map.relief&&code<=2&&!b.map.blocked(p.x/16,p.y/16))assert.ok(nav.free(p)) // Brücke
   else assert.ok(!nav.free(p))
  }
  for(const path of b.map.paths)for(let i=1;i<path.length;i++){
   const a=path[i-1],z=path[i]
   for(let j=0;j<=100;j++){
    const p={x:a.x+(z.x-a.x)*j/100,y:a.y+(z.y-a.y)*j/100}
    if(distance(p,b.map.end)>150)assert.ok(nav.free(p))
   }
  }
 }
 assert.deepEqual([...found].sort(),[1,2,7])
})
test('Beide neuen Karten behalten Maße, Wegstrecke und getrennte Teamfelder',()=>{
 const pass=setup(1,{layout:defaults.layout}).b.map
 const length=line=>line.slice(1).reduce((sum,p,i)=>sum+distance(line[i],p),0)
 for(const layout of [9,10]){
  const {b,nav}=setup(2,{layout,mode:1})
  const [a,z]=b.teams,map=a.nav.map
  assert.equal(b.c.layout,layout)
  assert.deepEqual([map.W,map.H],[pass.W,pass.H])
  assert.deepEqual(map.paths,z.nav.map.paths)
  assert.notEqual(map.relief,z.nav.map.relief)
  const [left,right]=map.paths
  assert.equal(length(left),length(right))
  assert.ok(Math.abs(length(pass.paths[0])-length(left))<32)
  const common=length(left.slice(left.findIndex(p=>right.includes(p))))
  assert.ok(layout===9?common===8*32:common>112*32)
  assert.equal(map.bridges.length,layout===9?2:1)
  for(const bridge of map.bridges){
   assert.ok(nav.free(bridge))
   assert.match(groundBlock(map,bridge),/Brücke|Wege/)
   const water={x:bridge.x+(bridge.x>map.W/2?-128:128),y:bridge.y}
   assert.ok(!nav.free(water)&&nav.free(water,true))
  }
  assert.ok(!nav.free(map.shrine))
  b.finish()
  assert.equal(b.report.layout,layout)
 }
})
test('Die Brückenköpfe der Klamm und beide Innenkurven des Hains bieten Turmplätze',()=>{
 const gorge=setup(1,{layout:9}).b.map
 for(const x of [9,43])for(const y of [51,63])assert.ok(!groundBlock(gorge,{x:x*32,y:y*32}))
 const {b,t}=setup(1,{layout:10})
 for(const [x,y] of [[31,51],[21,63]]){
  const tower={x:x*32,y:y*32,k:0,level:1}
  assert.ok(!groundBlock(b.map,tower))
  for(const dy of [-6,6]){
   const p={x:tower.x,y:(y+dy)*32}
   assert.ok(distance(p,tower)<range(tower,t))
   assert.match(groundBlock(b.map,p),/Wege/)
  }
 }
})
test('Helden können den engen Durchgang zwischen zwei Türmen nutzen',()=>{
 const {nav,t,h}=setup()
 t.buildings.push({x:864,y:736,k:0},{x:928,y:736,k:0})
 nav.refresh()
 Object.assign(h,{x:896,y:662})
 const goal={x:896,y:816}
 assert.ok(!nav.clear(h,goal))
 assert.ok(!nav.free(t.buildings[0],false,nav.heroMask))
 for(let i=0;i<30&&h.y<810;i++){
  nav.begin()
  nav.walk(h,goal,150)
  assert.equal(h.x,896)
 }
 assert.ok(h.y>=810)
})
test('Auch Begleiter passieren gemischte Gebäude, die Gegner bleiben draußen',()=>{
 for(const k of [0,5,7]){
  const {nav,t,h}=setup()
  t.buildings.push({x:864,y:736,k:13},{x:928,y:736,k:1})
  Object.assign(h,{x:800,y:800})
  const pet={owner:h.id,k,x:896,y:662,hp:100}
  t.pets.push(pet)
  nav.refresh()
  const goal={x:896,y:816}
  assert.ok(!nav.clear(pet,goal))
  for(let i=0;i<30&&pet.y<810;i++){
   nav.begin()
   nav.walk(pet,goal,150)
   assert.equal(pet.x,896)
  }
  assert.ok(pet.y>=810)
 }
})
test('Eigene Diener geben den Bauplatz frei, fremde blockieren ihn',()=>{
 const {b,t,h,nav}=setup(2)
 const spot={x:864,y:736}
 Object.assign(h,{x:864,y:778,gold:1000})
 const p={owner:'1',id:101,k:5,...spot,hp:90,shot:0}
 t.pets.push(p)
 const cmd={type:'build',i:0,...spot}
 assert.match(b.command(h.id,cmd),/Einheit/)
 p.owner=h.id
 assert.equal(b.command(h.id,cmd),undefined)
 b.step()
 assert.equal(t.buildings.length,1)
 assert.equal(p.hp,90)
 assert.ok(nav.free(p))
 assert.ok(distance(p,spot)>40)
})
test('Die breite Brücke ist begehbar, Wasser daneben nur überfliegbar',()=>{
 for(const land of settings.land[1].keys()){
  const {nav,b}=setup(1,{layout:defaults.layout,land})
  const {x,y}=b.map.bridge
  for(const dx of [-128,-96,-64,0,64,96,128]){
   const p={x:x+dx,y}
   assert.equal(nav.free(p),Math.abs(dx)<80)
   assert.equal(nav.free(p,false,nav.heroMask),Math.abs(dx)<80)
   assert.ok(nav.free(p,true))
  }
 }
})
test('Boden versperrt die direkte Strecke, ein Flugziel bleibt über dem Fluss erreichbar',()=>{
 const {nav,b,t}=setup()
 const a={x:280,y:744},z={x:600,y:744}
 assert.ok(!nav.clear(a,z))
 assert.match(blocked(b.map,t,{x:450,y:730},0),/Wasser/)
 const flying={...a,k:4,skin:4}
 assert.ok(nav.advance(flying,z,400))
 assert.equal(flying.x,z.x)
})
test('Ein Bau blockiert bereits als Gerüst, der Verkauf gibt die Fläche frei',()=>{
 const {b,t,h,nav}=setup()
 const a={x:760,y:736},z={x:940,y:736}
 assert.ok(nav.clear(a,z))
 b.command(h.id,{type:'build',i:0,x:864,y:736})
 for(let i=0;i<10&&!t.buildings.length;i++)b.step()
 const site=t.buildings[0]
 assert.ok(site.time)
 assert.ok(!nav.clear(a,z))
 for(let i=0;i<30;i++)b.step()
 Object.assign(h,a)
 b.command(h.id,{type:'move',...z})
 for(let i=0;i<40&&h.goal;i++){
  const prev={x:h.x,y:h.y}
  b.step()
  assert.ok(nav.clear(prev,h))
  assert.ok(Math.max(Math.abs(h.x-site.x),Math.abs(h.y-site.y))>=40)
 }
 assert.equal(distance(h,z),0)
 b.command(h.id,{type:'sell',b:site.id})
 assert.ok(nav.clear(a,z))
})
test('Nur der Hexenmeister kann seine eigenen Untoten ohne Umweg durchqueren',()=>{
 const {t,h,nav}=setup()
 Object.assign(h,{k:2,x:800,y:736})
 const pet={owner:h.id,id:77,k:7,life:12,x:848,y:736}
 t.pets.push(pet)
 const goal={x:912,y:736}
 assert.equal(nav.occupied(h,goal),false)
 assert.equal(nav.occupied(pet,h),false)
 assert.ok(nav.route(h,goal,true).turns.every(p=>p.y===h.y))
 assert.equal(nav.strikeClear(h,goal),false)
 assert.ok(nav.occupied({...h,id:'ally',x:820},goal))
 pet.k=0
 assert.equal(nav.occupied(h,goal),false)
 h.k=0
 assert.equal(nav.occupied(h,goal),false,'Auch Ritter können ihre Söldner durchqueren')
 assert.equal(nav.occupied(pet,h),false)
 pet.owner='ally'
 assert.ok(nav.occupied(h,goal))
 pet.owner=h.id
 h.k=2
 pet.k=7
 h.k=5
 assert.ok(nav.occupied(h,goal))
 h.k=2
 assert.ok(nav.advance(h,goal,120))
 assert.equal(h.x,goal.x)
})
test('Zwei Helden passieren einander ohne Überschneidung, auch zwischen den Server-Ticks',()=>{
 const {b,t,h}=setup(2),other=t.heroes[1]
 Object.assign(h,{x:850,y:770});Object.assign(other,{x:1150,y:770})
 b.command(h.id,{type:'move',x:1150,y:770})
 b.command(other.id,{type:'move',x:850,y:770})
 for(let i=0;i<55;i++){
  const dx=h.x-other.x,dy=h.y-other.y
  b.step()
  for(let j=0;j<=10;j++){
   const u=j/10
   assert.ok(Math.hypot(dx*(1-u)+(h.x-other.x)*u,dy*(1-u)+(h.y-other.y)*u)>=29.99)
  }
 }
 assert.equal(h.x,1150);assert.equal(other.x,850)
})
test('Einheiten belegen freie Plätze bei Beschwörung, Wiederbelebung und Rückruf',()=>{
 const {b,t,h,nav}=setup(12)
 const ally=t.heroes[1]
 Object.assign(ally,h.home)
 h.dead=.1;h.hp=0
 b.step()
 h.bag[0]=8
 b.command(h.id,{type:'item',i:0})
 h.bag[0]=6
 b.command(h.id,{type:'item',i:0})
 assert.equal(t.pets.length,2)
 const units=t.heroes.concat(t.pets)
 for(const [i,a] of units.entries()){
  assert.ok(nav.free(a))
  for(const other of units.slice(i+1))assert.ok(distance(a,other)>=24)
 }
})
test('Dichter Verkehr löst sich auf allen Karten nach den Brücken und Rampen auf',()=>{
 for(const layout of settings.layout[1]){
  const {b,t,h,nav}=setup(1,{layout,gate:1,base:99999})
  h.dead=9000;b.wave=30
  for(let tick=0;tick<3200;tick++){
   nav.begin()
   if(tick<300&&tick%3===0){
    const m=b.spawn(t,tick/3)
    m.spell=99999
    if(m.k===4){m.k=0;Object.assign(m,nav.place(m,m))}
   }
   for(const m of t.mobs){
    b.monster(t,m)
    assert.ok(nav.free(m))
   }
   t.mobs=t.mobs.filter(m=>m.hp>0)
   if(tick>300&&!t.mobs.length)break
  }
  assert.equal(t.breaches,100)
 }
})
test('Bodengegner, Helden und Begleiter teilen dieselbe Fläche, Flieger eine zweite',()=>{
 const {b,t,h,nav}=setup()
 Object.assign(h,{x:850,y:770})
 const mob=Object.assign(b.spawn(t,0),{x:980,y:770,k:0,skin:0})
 const pet={owner:h.id,id:++t.serial,k:0,x:1100,y:770,life:5}
 t.pets.push(pet)
 assert.ok(!nav.advance(h,{x:1015,y:770},180))
 assert.ok(!nav.advance(mob,{x:800,y:770},190))
 assert.ok(!nav.advance(mob,{x:1150,y:770},190))
 Object.assign(mob,{k:4,skin:4})
 assert.ok(nav.advance(mob,{x:800,y:770},190))
 const flyer=Object.assign(b.spawn(t,1),{x:720,y:770,k:4,skin:4})
 assert.ok(!nav.advance(flyer,{x:940,y:770},220))
 nav.begin()
 flyer.x=900
 assert.ok(!nav.advance(flyer,{x:710,y:770},200))
})
test('Eine neue Baustelle verwirft den Laufweg und geschlossene Ecken lassen keine Diagonale zu',()=>{
 const {b,t,h,nav}=setup()
 const a={x:770,y:736},goal={x:948,y:736}
 Object.assign(h,a)
 b.command(h.id,{type:'move',...goal})
 b.step()
 assert.ok(nav.routes.has(h))
 t.buildings.push({id:++t.serial,k:0,x:864,y:736,owner:h.id,level:1,shot:0})
 for(let i=0;i<50&&h.goal;i++){
  const prev={x:h.x,y:h.y}
  b.step()
  assert.ok(nav.clear(prev,h))
 }
 assert.equal(distance(h,goal),0)
 const p={x:928,y:752},q={x:944,y:768}
 nav.mask[nav.index({x:q.x,y:p.y})]=1
 nav.mask[nav.index({x:p.x,y:q.y})]=1
 assert.ok(nav.free(p)&&nav.free(q))
 assert.ok(!nav.clear(p,q))
})

test('In der engen Schlusskurve kann die Vorderreihe nach einem Stau abbiegen',()=>{
 const {b,t,nav}=setup(1,{layout:8})
 const line=t.nav.map.paths[0],goal=line.at(-3)
 const m=Object.assign(b.spawn(t,0),{next:line.length-3,x:goal.x-32,y:goal.y-30})
 const block=Object.assign(b.spawn(t,0),{x:m.x+18,y:m.y+17})
 const origin=[m.x,m.y]
 assert.equal(nav.clear(m,line.at(-2)),true)
 assert.ok(nav.occupied(m,{x:m.x+4,y:m.y+4}))
 nav.wait.set(m,39)
 nav.march(m,line,57.6)
 assert.equal(m.next,line.length-2)
 assert.deepEqual([m.x,m.y],origin)
 nav.march(m,line,57.6)
 assert.ok(m.y<origin[1]&&distance(m,block)>24)
})
