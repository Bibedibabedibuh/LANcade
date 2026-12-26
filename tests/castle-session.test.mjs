import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,buildSite,blocked,upgradeLock,researchLock,landingError,range,serviceStatus,wardRadius} from '../app/public/castle/rules.js'
import {HealthNumbers} from '../app/public/castle/health-numbers.js'

function setup(layout=8){
 const b=new Battle({...defaults,layout,mode:1,fog:0,waves:0,gate:0},[{id:'a',slot:0,k:0},{id:'b',slot:1,k:1}])
 b.pause=0;b.wave=10;b.next=9999;b.waveEnd=9999
 const [t,r]=b.teams,h=t.heroes[0],nav=r.nav
 const source={id:99,k:16,x:48,y:48,owner:h.id,time:0,level:1,mana:300}
 t.buildings.push(source)
 const cast=(i,p,slot=1)=>b.command('a',{type:'champion',i,targetSlot:slot,...p})
 const site=nav.map.paths.flat().map(buildSite).find(p=>!landingError(nav.map,r,p)&&nav.free(p))
 const run=n=>{for(let j=0;j<n;j++)b.step()}
 return {b,t,h,r,source,cast,site,run}
}

test('Spellbringer · acht Kacheln, kein Eigenangriff und keine Kosten für ungültige Landungen',()=>{
 for(const layout of [8,9,10,11,12,13,14]){
  const {b,t,r,source,cast,site}=setup(layout)
  assert.ok(site)
  assert.ok(cast(1,r.nav.map.end))
  assert.ok(cast(1,site,0))
  assert.ok(cast(1,site,50))
  assert.equal(wardRadius,512)
  assert.equal(source.mana,300)
  assert.equal(cast(1,site),undefined)
  assert.equal(source.mana,200)
  assert.equal(t.championCD,60)
  assert.equal(b.snapshot(r).team.bosses[0].raid,1)
  assert.equal(cast(0,site),'Beschwörung noch nicht bereit')
 }
})

test('Eisenzorn · zwei Auren erhöhen den Schaden nur einmal und verschwinden mit dem Anführer',()=>{
 const {b,t,r,cast,site,run}=setup()
 assert.equal(cast(0,site),undefined)
 const leader=r.mobs[0],wave=b.spawn(r,1)
 Object.assign(wave,{x:leader.x+70,y:leader.y})
 const other={...leader,id:++r.serial,x:leader.x-75}
 r.mobs.push(other)
 run(1)
 const view=()=>b.snapshot(r).team.mobs.find(a=>a.id===wave.id)
 assert.equal(view().fury,true)
 assert.equal(view().dmg,Math.round(wave.dmg*1.3))
 leader.hp=other.hp=0;run(1)
 assert.ok(!view().fury)
 assert.equal(view().dmg,Math.round(wave.dmg))
 assert.equal(t.mobs.length,0)
})

test('Glutvergelter · Warnung und Komet nach 10 und 25 s, Runenzauber blockiert Einschlag',()=>{
 const {b,r,cast,site,run}=setup()
 assert.equal(cast(1,site),undefined)
 const m=r.mobs[0],hp=r.hp
 m.root=40
 run(70)
 assert.equal(b.snapshot(r).team.bosses[0].call,30)
 run(29);assert.equal(r.hp,hp)
 run(1);assert.ok(r.hp<hp)
 const hurt=r.hp
 run(149);assert.equal(r.hp,hurt)
 r.buildings.push({id:900,k:16,mana:300,x:0,y:0,owner:'b',time:0,level:1})
 assert.equal(b.command('b',{type:'counter',i:1}),undefined)
 run(1);assert.equal(r.hp,hurt)
 run(149);assert.equal(r.shield,0)
 run(1);assert.ok(r.hp<hurt)
})

test('Himmelsrufer · fliegendes Paar folgt der Route, ersetzt nur Verluste',()=>{
 const {r,cast,site,run}=setup()
 assert.equal(cast(2,site),undefined)
 const m=r.mobs[0];m.root=60
 const birds=()=>r.mobs.filter(a=>a.flock===m.id)
 run(99);assert.equal(birds().length,0)
 run(1);assert.equal(birds().length,2)
 const [a,c]=birds()
 assert.ok(birds().every(o=>o.k===4&&o.skin===16&&o.role==='air'&&o.path===m.path))
 const origin=[a.x,a.y]
 run(150);assert.deepEqual(birds(),[a,c])
 assert.notDeepEqual([a.x,a.y],origin)
 a.hp=0;run(149);assert.deepEqual(birds(),[c])
 run(1);assert.equal(birds().length,2)
 assert.equal(r.mobs[0],m)
})

test('Zeitspalte friert genau den vorhandenen Wellenbestand für 150 Schritte ein',()=>{
 const {b,t,run}=setup(),a=b.spawn(t,1),p=[a.x,a.y]
 assert.equal(b.command('a',{type:'counter',i:0}),undefined)
 const next=b.spawn(t,2),start=[next.x,next.y]
 run(150)
 assert.deepEqual([a.x,a.y],p)
 assert.notDeepEqual([next.x,next.y],start)
 run(1);assert.notDeepEqual([a.x,a.y],p)
})

test('Heimkehr markiert Start und Ziel und verbraucht eine Schriftrolle',()=>{
 const {b,t,h}=setup()
 h.bag[0]=6;h.x+=300
 const start=h.x
 b.command(h.id,{type:'item',i:0})
 assert.notEqual(start,h.x)
 assert.deepEqual(t.fx.filter(f=>f.type==='teleport').map(f=>f.x),[start,h.x])
 assert.equal(h.bag[0],null)
})

test('Wiederherstellung · Bauaufträge, Ausbauten und Forschung reservieren eindeutige Radien',()=>{
 const {t,h}=setup()
 t.castle=4;t.tech[0]=true
 const a={k:9,x:100,y:100,level:1},b={k:12,x:555,y:100,level:1}
 t.buildings.push(a,b)
 assert.ok(serviceStatus(t,9));assert.ok(serviceStatus(t,12))
 assert.match(upgradeLock(t,a),/Abstand/)
 assert.match(researchLock(t,h,4,t.buildings[0]),/Abstand/)
 b.x=600
 assert.equal(upgradeLock(t,a),'')
 t.buildings.push({k:13,study:{i:4}})
 assert.match(upgradeLock(t,a),/Abstand/)
 b.x=800;assert.equal(upgradeLock(t,a),'')
 t.buildings.pop();t.buildings.pop()
 h.orders.push({site:b})
 assert.ok(serviceStatus(t,12))
 assert.match(blocked(t.nav.map,t,b,12,h),/vorhanden/)
 b.x=a.x+range(a,t)+range(b,t)
 assert.match(upgradeLock(t,a),/Abstand/)
})

test('Trefferfolge · drei kurze Heldenzeilen, +1 gesammelt, übrige Ziele unverändert',()=>{
 const n=new HealthNumbers(),heroes=[{id:'a'}]
 for(let j=0;j<10;j++)n.update(j*10,[['a',1,0],['a',0,1],[9,0,1]],new Map(),j*100,heroes)
 const hero=n.stacks.get('a')
 assert.deepEqual(hero.lines.map(l=>l.text),['−1','−1','+10'])
 assert.ok(hero.duration<n.stacks.get(9).duration)
 assert.equal(n.stacks.get(9).lines.length,10)
 n.update(101,[['a',0,1]],new Map(),1200,heroes)
 n.update(201,[],new Map(),2200,heroes)
 assert.equal(n.stacks.get('a').lines.at(-1).text,'+1')
})

test('Angreifer beschießen den Verteidiger mit Feuerball und Langbogen, Schaden erst beim Einschlag',()=>{
 for(const [i,projectile,reach] of [[1,'fire',225],[2,'arrow',355]]){
  const {b,r,cast,site,run}=setup()
  assert.equal(cast(i,site),undefined)
  const m=r.mobs[0],h=r.heroes[0]
  Object.assign(h,{x:m.x,y:m.y+reach,guard:0,hold:true,shot:5})
  const hp=h.hp
  run(1)
  assert.equal(r.missiles[0]?.view.projectile,projectile)
  assert.equal(h.hp,hp)
  run(10)
  assert.ok(h.hp<hp)
 }
})

test('Beschworene Gegner greifen die Burg auch im Durchbruchsmodus dauerhaft an',()=>{
 for(const i of [0,1,2]){
  const {b,r,cast,site,run}=setup()
  b.c.gate=1
  assert.equal(cast(i,site),undefined)
  const m=r.mobs[0],end=r.nav.map.end
  const p=r.nav.map.paths[0].at(-2)
  Object.assign(m,{...p,path:0,next:r.nav.map.paths[0].length-1,joining:false})
  Object.assign(r.heroes[0],{hp:0,dead:100})
  const hp=r.hp
  run(150)
  assert.equal(m.escaped,undefined)
  assert.ok(r.mobs.includes(m))
  assert.ok(r.hp<hp,JSON.stringify({i,p,end,x:m.x,y:m.y}))
 }
})
