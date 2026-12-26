import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,advanceSwings} from '../app/games/castle/battle.mjs'
import {defaults,settings,mapFor,attackRange,castRange,serviceStatus,blocked,inCourtyard,CELL,distance} from '../app/public/castle/rules.js'
import {groundHeight,buildRestriction} from '../app/public/castle/enfos.js'
import {enemyRange,unitSize} from '../app/public/castle/units.js'
import {heroName} from '../app/public/castle/field.js'
import {arrival,emerging,mistDuration} from '../app/public/castle/spawn.js'

function game(mode=0,layout=defaults.layout,k=0){
 const seats=['a','b'].map((id,slot)=>({id,slot,k,team:slot+1}))
 return new Battle({...defaults,mode,layout,wait:90},seats)
}
test('Nebel nur beim sichtbaren Portalaustritt, keine Wiederholung nach Sichtwechsel oder Beschwörung',()=>{
 const b=game(1),t=b.teams[0],map=t.nav.map
 const m=b.spawn(t,0)
 const one=b.snapshot(t).team
 assert.equal(one.mobs[0].arrival,'gate')
 const entry=arrival(map,one,one.mobs[0],10)
 assert.equal(entry.start,10)
 assert.equal(emerging(0),0)
 assert.equal(emerging(260),.5)
 assert.equal(emerging(mistDuration),1)
 one.vision={circles:[[map.end.x,map.end.y,350]]}
 assert.equal(arrival(map,one,one.mobs[0],10),undefined)
 b.tick++
 b.spawn(t,1,m)
 b.spawn(t,2,{...m,portal:true})
 assert.deepEqual(b.snapshot(t).team.mobs.map(o=>o.arrival),[undefined,undefined,'rift'])
})

for(const hero of [false,true])test('Felsenpass · Nachrücker umgehen die Front und umzingeln '+(hero?'den Helden':'die Burg'),()=>{
 const b=game(1),t=b.teams[0],nav=t.nav,h=t.heroes[0],end=nav.map.end
 t.hp=1000000
 if(hero)Object.assign(h,{x:end.x,y:end.y+290,hp:1000000,guard:0})
 else h.dead=1000
 const target=hero?h:end
 for(let i=0;i<(hero?10:29);i++){
  const m=b.spawn(t,i)
  Object.assign(m,{x:target.x,y:target.y+(hero?43:125)+i*28,next:nav.map.paths[m.path].length-1})
  Object.assign(m,nav.place(m,m))
 }
 const attackers=new Set(),sides=new Set()
 let rear=false
 for(let j=0;j<320;j++){
  nav.begin();advanceSwings(t)
  for(const a of t.mobs){
   const before={x:a.x,y:a.y}
   b.monster(t,a)
   assert.ok(nav.clear(before,a)&&distance(before,a)<=a.speed*.1+.001)
   for(const other of t.mobs)if(other!==a)assert.ok(distance(a,other)>=23.999)
   const s=t.swings.get(a)
   if(hero?s?.target!==h:!s?.wall)continue
   assert.ok(nav.strikeClear(a,s.target))
   attackers.add(a.id)
   const x=a.x-target.x,y=a.y-target.y
   if(hero?y<-20:a.y<nav.wall.top&&Math.abs(x)<60)rear=true
   sides.add(Math.abs(x)>Math.abs(y)?Math.sign(x)*2:Math.sign(y))
  }
 }
 assert.equal(sides.size,4)
 assert.ok(rear,'Die von Süden anrückende Gruppe erreicht auch die Rückseite')
 assert.ok(attackers.size>=(hero?6:15),String(attackers.size))
})

test('Frühere Kartenkennungen führen für beide Teams zum Felsenpass',()=>{
 const b=game(2,7)
 assert.equal(b.c.layout,defaults.layout)
 for(const t of b.teams){
  const map=t.nav.map
  assert.deepEqual(map.end,{x:832,y:2688})
  assert.deepEqual(map.paths.map(p=>p[0]),[{x:320,y:160},{x:1344,y:160}])
  assert.equal(groundHeight(map,map.end),3)
  const ford={x:832,y:1760}
  assert.ok(t.nav.free(ford))
  assert.match(buildRestriction(map,ford),/Brücke/)
  t.heroes[0].dead=1000
  for(const i of [0,1]){
   const m=b.spawn(t,i),hp=t.hp
   let south=false
   for(let j=0;j<1750&&t.hp===hp;j++){
    t.nav.begin();advanceSwings(t);b.monster(t,m)
    if(m.y>3200)south=true
   }
   assert.ok(south&&t.hp<hp)
   t.mobs=[]
  }
 }
})

test('Beide Portale erreichen in der Belagerung das richtige Burgtor',()=>{
 for(const layout of [9,10]){
  const b=game(0,layout),t=b.teams[0]
  for(const hero of t.heroes)hero.dead=1000
  for(const i of [0,1]){
   const m=b.spawn(t,i),hp=t.hp
   for(let j=0;j<1750&&t.hp===hp;j++){
    t.nav.begin();advanceSwings(t);b.monster(t,m)
   }
   assert.ok(t.hp<hp)
   assert.equal(m.y>b.map.end.y,layout===9)
   t.mobs=[]
  }
 }
})

test('Schlossausbau aus der Ferne läuft auch nach dem Tod weiter',()=>{
 const b=game(),t=b.teams[0],[h,ally]=t.heroes,end=b.map.end
 b.wave=7
 for(const a of [h,ally])Object.assign(a,{x:end.x+350,y:end.y,hold:true})
 const start=()=>b.command('a',{type:'expand',i:2})
 t.castle=1;t.stone=71
 h.dead=2
 assert.match(start(),/gefallen/)
 h.dead=0
 assert.equal(start(),undefined)
 assert.equal(h.hold,true)
 b.step()
 assert.equal(t.expansion,149.9)
 for(const a of [h,ally])Object.assign(a,{hp:0,dead:10})
 b.step()
 assert.equal(t.expansion,149.8)
})

test('Burghof bietet auf jeder Karte Platz für alle fünf Gemeinschaftsgebäude und lässt außerhalb nur Türme zu',()=>{
 const t={heroes:[],buildings:[]}
 for(const layout of settings.layout[1])for(const land of settings.land[1].keys()){
  const map=mapFor(layout,land)
  assert.ok(inCourtyard(map,{x:map.end.x+5*CELL,y:map.end.y}))
  let free=0
  for(let y=CELL/2;y<map.H;y+=CELL)for(let x=CELL/2;x<map.W;x+=CELL){
   if(inCourtyard(map,{x,y})&&!blocked(map,t,{x,y},13))free++
  }
  assert.ok(free>=8,JSON.stringify({layout,land,free}))
 }
 for(const i of [13,14,15,16,17,18,19,20]){
  const b=game(),team=b.teams[0],h=team.heroes[0]
  team.castle=4;team.stone=300;team.competitive=true
  const build=(id,x)=>b.command(id,{type:'build',i,x,y:2784})
  const gold=h.gold
  assert.match(build('a',416),/Burghof/)
  assert.equal(h.gold,gold)
  assert.equal(blocked(b.map,team,{x:416,y:2784},0),undefined)
  assert.equal(build('a',672),undefined)
  assert.equal(serviceStatus(team,i),'Geplant')
  assert.match(build('b',992),/bereits/)
  for(let j=0;j<10;j++)b.step()
  assert.equal(serviceStatus(team,i),'Im Bau')
  assert.match(build('b',992),/bereits/)
  for(let j=0;j<55;j++)b.step()
  assert.equal(serviceStatus(team,i),'Vorhanden')
  assert.match(build('b',992),/bereits/)
  b.command('a',{type:'sell',b:team.buildings[0].id})
  assert.equal(build('b',992),undefined)
 }
})

test('Die Namensanzeige verwendet das eigene Profil und erhält fremde Nicknames',()=>{
 const me={id:'a',name:'Host',host:true}
 assert.equal(heroName(me,me),'Du')
 assert.equal(heroName(me,{...me,name:'Nebelritter'}),'Nebelritter')
 assert.equal(heroName({id:'b',name:'Freya'},me),'Freya')
 assert.equal(heroName(me,{...me,linked:true}),'Host')
})

test('Einheitengrößen, Nahkampfkontakt und Schussdistanzen passen zusammen',()=>{
 assert.deepEqual([unitSize({},0),unitSize({},1),unitSize({elite:true},1),unitSize({boss:true},1)],[25.5,24,30,51])
 for(const [k,r] of [[0,38],[3,36]]){
  const b=game(1,2,k),t=b.teams[0],h=t.heroes[0]
  Object.assign(h,{x:800,y:2900,hold:true,guard:0})
  const m=Object.assign(b.spawn(t,0),{x:801+r,y:2900,hp:500,role:'grunt',k:0,skin:0})
  assert.equal(attackRange(h,t,m),r)
  assert.equal(enemyRange(m),36)
  b.hero(t,h);assert.equal(h.shots,0)
  m.x--;b.hero(t,h);assert.equal(h.shots,1)
  m.x++
  for(let i=0;i<4;i++)advanceSwings(t)
  assert.equal(m.hp,500)
  t.night=5
  assert.ok(attackRange(h,t,{boss:true})>34)
 }
 const t=game(1,2,4).teams[0],h=t.heroes[0]
 assert.equal(attackRange(h,t),170)
 assert.equal(enemyRange({role:'archer'}),123)
 assert.equal(castRange(h),219)
})
