import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,advanceMissiles} from '../app/games/castle/battle.mjs'
import {defaults,unlocked,upgradeBenefits,airWave,raidBoss,waveFor,settings} from '../app/public/castle/rules.js'
import {bosses,broodQueen,ashenLord,stormLord} from '../app/public/castle/advancement.js'
import {forecast} from '../app/public/castle/forecast.js'
import {unitSize} from '../app/public/castle/units.js'

function setup(wave,options={}){
 const b=new Battle({...defaults,wait:0,waves:0,...options},[{id:'h',k:1,slot:0,team:1}])
 b.wave=wave;b.waveEnd=500
 const t=b.teams[0],h=t.heroes[0]
 return {b,t,h}
}

test('Flugabwehr ab Burg. Alle sieben Türme prüfen Ziel und Schaden beim Einschlag',()=>{
 for(const [k,amount] of [11,0,9.5,15.5,8.5,30.5,108].entries()){
  const {b,t,h}=setup(24)
  const m=b.spawn(t,1),tower={x:m.x,y:m.y+75,k,level:1,owner:h.id,shot:0}
  const hp=m.hp=500
  b.structure(t,tower)
  assert.equal(m.hp,hp)
  assert.equal(t.missiles.length,k===1?0:1)
  while(t.missiles.length)advanceMissiles(t)
  assert.equal(hp-m.hp,amount)
  if(k===4){
   assert.equal(m.venom,8.5)
   b.monster(t,m)
   assert.ok(Math.abs(hp-m.hp-9.35)<1e-6)
  }
  if(k===6){
   assert.equal(upgradeBenefits(tower,t,b.c)[0],'Luftschaden 108 → 175')
   t.castle=1;assert.ok(!unlocked(t,6))
   t.castle=2;assert.ok(unlocked(t,6))
   tower.shot=0;m.k=0;m.role='grunt'
   b.structure(t,tower)
   assert.equal(t.missiles.length,0)
  }
 }
})

test('Kettenblitze berücksichtigen die Flughöhe für jedes Ziel einzeln',()=>{
 for(const w of [24,31]){
  const {b,t,h}=setup(w)
  const m=b.spawn(t,1)
  b.wave=55-w
  const other=Object.assign(b.spawn(t,2),{x:m.x,y:m.y+80})
  m.hp=other.hp=1000
  b.structure(t,{x:m.x,y:m.y+12,k:3,level:1,owner:h.id,shot:0})
  while(t.missiles.length)advanceMissiles(t)
  assert.equal(1000-m.hp,w===24?15.5:31)
  assert.ok(Math.abs(1000-other.hp-.72*(w===24?31:15.5))<1e-6)
 }
})

test('Flugwellen und Bonusjagden kollidieren auch im Endlosmodus nicht',()=>{
 const {b,t}=setup(4)
 for(let w=1;w<=250;w++){
  const air=w===4||w>=24&&w%10===4
  assert.equal(airWave(w),air)
  assert.equal(waveFor(w)[2]==='air',air)
  assert.equal(waveFor(w)[4]==='life',w===14||w>=42&&(w-42)%30===0)
  if(!air)continue
  b.wave=w;t.mobs=[]
  const expected=w>=44&&(w-44)%20===0
  assert.equal(raidBoss(w,b.c),expected)
  const leader=b.spawn(t,0)
  assert.equal(leader.k,4)
  assert.equal(leader.boss,expected)
  assert.equal(b.spawn(t,1).boss,false)
  const next=forecast({wave:w-1},b.c)[0]
  assert.equal(next.skin,leader.skin)
  assert.match(next.tip,/Flugabwehr 150 %/)
  if(expected){
   assert.equal(next.special,'Luftboss')
   assert.ok(next.tip.includes(bosses[leader.crown][0]))
  }
 }
 for(const boss of settings.boss[1]){
  const {b,t}=setup(44,{boss})
  for(const w of [4,24,44,45,54,64,84,104]){
   b.wave=w;t.mobs=[]
   const m=b.spawn(t,0)
   if(m.boss)assert.equal(m.crown>=broodQueen,m.k===4)
   assert.ok(!b.spawn(t,1).boss)
  }
 }
})

test('Drachenmutter ruft nach acht Sekunden auch bei Wellenwechsel kleine fliegende Wyvern ohne Beute',()=>{
 const {b,t,h}=setup(44)
 const mother=b.spawn(t,0)
 assert.equal(mother.crown,broodQueen)
 b.wave=45
 for(let j=0;j<79;j++)b.monster(t,mother)
 assert.equal(t.mobs.length,1)
 b.monster(t,mother)
 assert.equal(t.mobs.length,3)
 for(const m of t.mobs.slice(1)){
  assert.ok(m.brood&&m.summoned&&!m.boss&&m.k===4&&m.skin===16)
  assert.ok(unitSize(m,1)<unitSize({k:4},1))
  assert.equal(m.path,mother.path)
  const before=[h.gold,h.xp,t.stoneProgress,t.crystals,t.drops.length]
  b.reward(t,m)
  assert.deepEqual([h.gold,h.xp,t.stoneProgress,t.crystals,t.drops.length],before)
 }
 assert.equal(b.snapshot(t).team.mobs.filter(m=>m.brood).length,2)
})

test('Aschenfürst hinterlässt sichtbares Feuer und die Spur erlischt nach fünf Sekunden',()=>{
 const {b,t}=setup(64)
 const boss=b.spawn(t,0)
 assert.equal(boss.crown,ashenLord)
 b.monster(t,boss)
 const fire=t.fires[0]
 assert.ok(fire.damage>0)
 assert.equal(b.snapshot(t).team.fires[0].time,5)
 t.mobs=[]
 for(let i=0;i<50;i++)b.step()
 assert.equal(t.fires.length,0)
})

test('Sturmfürst beschleunigt nahe Flieger um 30 %, Boden und Anführer bleiben unverändert',()=>{
 const {b,t}=setup(84)
 const king=b.spawn(t,0)
 assert.equal(king.crown,stormLord)
 const ally=Object.assign(b.spawn(t,1),{x:king.x,y:king.y+80})
 b.wave++
 const other=Object.assign(b.spawn(t,2),{x:king.x,y:king.y+140})
 const speeds=new Map()
 t.nav.march=(m,line,speed)=>speeds.set(m,speed)
 b.step()
 assert.equal(speeds.get(ally),ally.speed*1.3)
 assert.equal(speeds.get(king),king.speed)
 assert.equal(speeds.get(other),other.speed)
 assert.equal(b.snapshot(t).team.mobs.find(a=>a.id===ally.id).order,stormLord)
 king.silence=1;b.step()
 assert.equal(speeds.get(ally),ally.speed)
 king.silence=0;king.hp=0;b.step()
 assert.equal(speeds.get(ally),ally.speed)
})
