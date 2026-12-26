import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,spawnTimes} from '../app/games/castle/battle.mjs'
import {hall,project,rollArtifact,titanFor,artifacts,highMagic} from '../app/public/castle/endgame.js'
import {defaults,unlocked,attackRange,healthRegen,manaRegen,recovery,buildingCost,towerDamage,repairAmount} from '../app/public/castle/rules.js'
import {forecast} from '../app/public/castle/forecast.js'
const game=(mode=1,extra={})=>{
 const b=new Battle({...defaults,mode,fog:0,wait:0,...extra},[0,1].map(slot=>({id:'h'+slot,slot,k:1,name:'Held'})))
 const [t,a]=b.teams,h=t.heroes[0]
 b.wave=75;b.waveEnd=500
 const src={id:++t.serial,k:16,owner:h.id,level:1,time:0,mana:300,x:h.x-150,y:h.y}
 t.buildings.push(src)
 return {b,t,h,a,src,cast:i=>b.command(h.id,{type:'great',i,team:a?.id})}
}
const run=(b,n)=>{for(let i=0;i<n;i++)b.step()}

test('Frequenz ab 100, doppelter Strom ab 145, weiterhin 50 Sekunden',()=>{
 for(const [w,n] of [[99,10],[100,11],[104,11],[105,12],[145,20],[800,20]]){
  const times=spawnTimes(39,()=>0,w)
  assert.equal(new Set(times).size,n)
  assert.equal(times.length,w%25===0?1+Math.round((n*4-1)*.85):n*4)
  assert.equal(times[0],0)
  assert.ok(times.at(-1)<500)
  assert.ok(times.every((tick,i)=>!i||tick>=times[i-1]&&tick-times[i-1]<=50))
 }
})

test('Zusätzlicher Titan auf beiden Karten, unabhängig von Bossintervall und Portal',()=>{
 for(const [w,i] of [[25,0],[50,1],[75,2],[100,3],[125,4],[150,5],[175,0]]){
  assert.equal(titanFor(w),i)
  const {b,t,a}=game(1,{boss:w===25?8:5})
  b.wave=w-1;b.waveEnd=1
  assert.match(forecast(b,b.c)[0].tip,/Titan/)
  b.step()
  for(const team of [t,a]){
   const titan=team.mobs.find(m=>m.titan===i)
   assert.ok(titan?.boss)
   assert.equal(team.mobs.filter(m=>m.crown!=null).length,w===25?0:1)
   assert.equal(b.snapshot(team).team.bosses[0].titan,i)
   assert.ok(team.mobs.some(m=>!m.boss))
  }
  assert.equal(t.mobs[0].artifactDrop,a.mobs[0].artifactDrop)
 }
})

test('Todbringer beschwört, brennt und bleibt bei Phasenwechseln derselbe Gegner',()=>{
 const {b,t}=game()
 const m=b.spawn(t,1,null,3)
 m.hp=m.max*.6;b.monster(t,m)
 assert.equal(m.phase,2)
 assert.equal(t.mobs.filter(o=>o.summoned).length,2)
 m.hp=m.max*.2;b.monster(t,m)
 assert.equal(m.phase,3)
 assert.equal(t.fires.length,1)
 const eater=b.spawn(t,1,null,4),max=eater.max
 b.spawn(t,1);eater.pulse=0;b.monster(t,eater)
 assert.ok(eater.max>max)
})

test('Legendärer Platz bei vollem Rucksack, Tausch nur nahe einem aktiven Fund',()=>{
 const {b,t,h}=game()
 assert.equal(rollArtifact(49,true,()=>0),undefined)
 assert.equal(rollArtifact(50,false,()=>0),0)
 assert.equal(rollArtifact(50,true,()=>.99),undefined)
 assert.equal(artifacts.length,10)
 const max=h.max
 h.bag.fill(0)
 const drop={id:88,x:h.x,y:h.y,artifact:0,ready:0,until:20}
 t.drops.push({...drop})
 b.step()
 assert.equal(h.max,Math.round(max*1.3))
 assert.equal(h.artifact,0)
 t.drops.push({...drop,id:90,artifact:6,x:h.x+200})
 const swap=()=>b.command(h.id,{type:'artifact',i:90})
 assert.ok(swap())
 t.drops[0].x=h.x
 assert.equal(swap(),undefined)
 assert.equal(h.artifact,6);assert.equal(h.max,max)
 assert.equal(t.drops[0].artifact,0)
 assert.ok(swap())
 h.guard=0;b.strike(t,{},h,10000)
 assert.equal(h.dead,1)
 run(b,10)
 assert.equal(h.hp,h.max);assert.ok(h.phoenix>170)
 h.guard=0;b.strike(t,{},h,10000)
 assert.ok(h.dead>1)
})

test('Artefakte wirken getrennt auf Reichweite, Regeneration, Abklingzeit und Gold',()=>{
 const {b,t,h}=game()
 const r=attackRange(h,t),hp=healthRegen(h),mp=manaRegen(h,t),cd=recovery(h,0)
 h.artifact=3;assert.equal(attackRange(h,t),Math.round(1.25*r))
 h.artifact=5;assert.equal(healthRegen(h),hp+15);assert.equal(manaRegen(h,t),mp+5)
 h.artifact=7;assert.equal(recovery(h,0),cd*.8)
 h.artifact=8
 const before=h.gold
 for(let j=0;j<4;j++)b.reward(t,{x:h.x,y:h.y,bounty:1})
 assert.equal(h.gold,before+5)
})

test('Halle ab Zitadelle, Forschung erst nach allen neun Entwicklungen, teamweit und wiederholbar',()=>{
 const {b,t,h}=game(0)
 t.castle=3;assert.equal(unlocked(t,hall),false)
 t.castle=4;assert.ok(unlocked(t,hall))
 assert.equal(buildingCost(t,hall),178)
 const lab={id:++t.serial,k:hall,level:1,time:0,owner:'h1',x:h.x,y:h.y}
 t.buildings.push(lab);t.stone=200;h.gold=10000
 const cmd=i=>b.command(h.id,{type:'mastery',b:lab.id,i})
 assert.ok(cmd(0))
 t.tech.fill(true)
 const tower={k:0,level:1,owner:h.id,x:h.x,y:h.y},base=towerDamage(tower,t)
 cmd(0);cmd(0)
 assert.equal(h.gold,9000);assert.equal(t.stone,180);assert.equal(lab.project.time,60)
 b.command('h1',{type:'sell',b:lab.id});assert.ok(t.buildings.includes(lab))
 t.delay=1;b.structure(t,lab);assert.equal(lab.project.time,60)
 t.delay=0;for(let i=0;i<600;i++)b.structure(t,lab)
 assert.equal(t.mastery[0],1)
 assert.ok(Math.abs(towerDamage(tower,t)-1.03*base)<.001)
 assert.deepEqual(project(t,h,lab,0,100),{rank:1,gold:1400,stone:28,total:75,lock:''})
 t.hp-=500
 for(const i of [1,2,3,4,5,0]){
  cmd(i);lab.project.time=.1;b.structure(t,lab)
 }
 assert.deepEqual(t.mastery,[2,1,1,1,1,1])
 assert.equal(t.maxHp,3672);assert.equal(t.hp,3172)
 assert.equal(repairAmount(t,b.c),184)
 assert.equal(b.snapshot(t).scores[0].maxHp,3672)
})

test('Großzauber erst ab 75, auch im Tod, Mana und Schutz für alle Gegner',()=>{
 const {b,t,h,src,a,cast}=game()
 b.wave=74;assert.ok(cast(2));assert.equal(src.mana,300)
 b.wave=75;h.dead=20;h.hp=0
 assert.ok(cast(0))
 a.ward=1;assert.ok(cast(2));a.ward=0
 assert.equal(cast(2),undefined)
 assert.equal(a.mobs.length,6);assert.ok(a.mobs.every(m=>m.elite&&m.summoned))
 assert.equal(src.mana,300-highMagic[2][1])
 assert.equal(a.protection,90);assert.equal(t.highCD,90)
 src.mana=300;t.spellCD=0;h.sabotage=0
 assert.ok(cast(4));t.highCD=0
 assert.ok(b.command(h.id,{type:'curse',i:0,team:a.id}))
 assert.ok(cast(1));assert.equal(src.mana,300)
})

test('Wiedererweckung ist begrenzt, vergisst alte Tote und gibt keinen zweiten Ertrag',()=>{
 const {b,a,cast}=game()
 const fall=()=>{const m=b.spawn(a,1);m.hp=0;b.reward(a,m);a.mobs=[]}
 fall();run(b,120);assert.ok(cast(0))
 for(let i=0;i<9;i++)fall()
 const gold=a.heroes[0].gold
 assert.equal(cast(0),undefined);assert.equal(a.mobs.length,6)
 for(const m of a.mobs)b.reward(a,m)
 assert.equal(a.fallen,0);assert.equal(a.heroes[0].gold,gold)
})

test('Sonnenfinsternis halbiert Sicht, Ablauf stellt beide Nebelmodi wieder her',()=>{
 for(const fog of [0,1]){
  const {b,a,cast}=game(1,{fog})
  assert.equal(cast(1),undefined)
  assert.equal(a.fog.circles[0][2],180)
  if(fog)run(b,300)
  else {
   const hero=a.heroes[0]
   a.buildings.push({k:16,id:999,mana:300,time:0})
   b.command(hero.id,{type:'counter',i:0})
   assert.ok(a.eclipse)
   run(b,300)
  }
  assert.equal(a.eclipse,0)
  assert.equal(a.fog?.circles[0][2],fog?360:undefined)
 }
})

test('Goldrausch, Zeitstillstand und Intervention im Einzelspiel',()=>{
 for(const i of [3,4,5]){
  const {b,t,h,cast}=game(0)
  const mine={id:++t.serial,k:7,time:0,owner:h.id,level:1,x:h.x-100,y:h.y}
  if(i===3){assert.ok(cast(i));t.buildings.push(mine)}
  assert.equal(cast(i),undefined)
  const m=b.spawn(t,1),start=m.y
  if(i===3){const gold=h.gold;run(b,10);assert.equal(h.gold,gold+2)}
  if(i===4){run(b,50);assert.equal(m.y,start);assert.equal(t.freeze,0);run(b,5);assert.notEqual(m.y,start)}
  if(i===5){assert.equal(t.shield,10);run(b,100);assert.equal(t.shield,0)}
 }
})

test('Schnell ab Welle 17, gemeinsamer Vorlauf, kein Tempobonus für den Boss oder neue Normalwellen',()=>{
 const {b,t,a}=game(1,{boss:1})
 b.wave=16;b.waveEnd=1
 const before=b.snapshot(t)
 assert.match(forecast(before,b.c)[0].tip,/150 % Lauftempo/)
 b.step()
 assert.equal(b.wave,17)
 assert.ok(b.nextFast>=25&&b.nextFast<=31)
 assert.equal(b.snapshot(t).nextFast,b.snapshot(a).nextFast)
 assert.equal(b.waveEnd,501)
 for(const team of [t,a]){
  const fast=team.mobs.find(o=>!o.boss)
  assert.ok(fast.fast)
  assert.ok(team.mobs.every(o=>o.boss?!o.fast:o.fast))
  const other=game(1,{boss:1})
  other.b.wave=17
  const normal=other.b.spawn(other.t,1)
  assert.equal(fast.speed,normal.speed*1.5)
  assert.equal(fast.dmg,normal.dmg);assert.equal(fast.hp,normal.hp)
  assert.ok(!b.spawn(team,1,{...fast,portal:true}).fast)
 }
 const old=t.mobs.find(m=>m.fast)
 b.waveEnd=2;b.step()
 assert.equal(b.wave,18)
 assert.ok(old.fast)
 assert.ok(t.mobs.filter(m=>m.arrived===2).every(m=>!m.fast))
 const w=b.nextFast
 b.wave=w-1;b.waveEnd=3
 assert.match(forecast(b.snapshot(a),b.c)[0].tip,/150 %/)
 b.step()
 assert.equal(b.fastWave,w)
 assert.ok(b.nextFast>w)
})
