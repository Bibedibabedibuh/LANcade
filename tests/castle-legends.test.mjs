import test from 'node:test'
import assert from 'node:assert/strict'
import {forecast} from '../app/public/castle/forecast.js'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,heroes,recovery,repairKit} from '../app/public/castle/rules.js'
import {capacity,freeSlot,slotLevels,available,signatures} from '../app/public/castle/advancement.js'

function match(k=1,extra={},n=1){
 const b=new Battle({...defaults,mode:0,wait:0,...extra},Array.from({length:n},(_,i)=>({id:String(i),k,slot:i,name:'Test'})))
 const t=b.teams[0],h=t.heroes[0]
 b.wave=5;b.waveEnd=500
 const cmd=(type,i,x={})=>b.command('0',{type,i,...x})
 return {b,t,h,cmd}
}
test('Seelenrufer teilen sich den Leichnam, kehren einmal zurück und geben keine zweite Belohnung',()=>{
 const {b,t,h}=match(1,{fog:0})
 for(const w of [8,18,28,48])assert.equal(forecast({wave:w-1},b.c)[0].role,'healer')
 for(const w of [38,68,98])assert.equal(forecast({wave:w-1},b.c)[0].role,'raiser')
 b.wave=38
 const victim=b.spawn(t,1),casters=[b.spawn(t,2),b.spawn(t,3)]
 for(const [j,c] of casters.entries())Object.assign(c,{x:victim.x+40+40*j,y:victim.y})
 victim.hp=0
 b.step()
 const active=casters.filter(a=>a.rite)
 assert.equal(active.length,1)
 const [caster]=active
 const view=b.snapshot(t).team.mobs.find(a=>a.id===caster.id)
 assert.equal(view.rite.x,victim.x)
 assert.equal(view.rite.fallen,undefined)
 const rewards=()=>[h.gold,h.xp,t.stoneProgress,t.kills,h.record.kills]
 const before=rewards()
 assert.equal(view.rite.time,2)
 for(let n=0;n<19;n++)b.step()
 assert.ok(!t.mobs.some(m=>m.raised))
 b.step()
 const ally=t.mobs.find(m=>m.raised)
 assert.ok(ally&&ally.id!==victim.id&&ally.skin===victim.skin)
 assert.equal(ally.hp,Math.ceil(victim.max*.35))
 assert.equal(ally.role,'grunt')
 t.zones.push({x:ally.x,y:ally.y,time:.1,r:6,damage:ally.max*20,owner:h.id})
 b.step()
 assert.ok(!t.mobs.includes(ally))
 assert.deepEqual(rewards(),before)
 assert.ok(casters.every(m=>!m.rite))
})

test('Ritual hat 180 Reichweite und lässt sich mit Betäubung, Stille oder Tod stoppen',()=>{
 for(const key of ['stun','silence','kill','distance','boss','hunt','summoned','copy']){
  const {b,t}=match()
  b.wave=38
  const caster=b.spawn(t,1),m=b.spawn(t,2)
  Object.assign(m,{x:caster.x+(key==='distance'?181:180),y:caster.y,hp:0})
  if(['boss','hunt','summoned','copy'].includes(key))m[key]=true
  b.reward(t,m)
  t.mobs=[caster]
  if(['stun','silence','kill'].includes(key)){
   assert.ok(caster.rite)
   if(key==='kill')caster.hp=0
   else caster[key]=.5
  }else assert.ok(!caster.rite)
  for(let n=0;n<24;n++)b.step()
  assert.ok(!t.mobs.some(m=>m.raised))
 }
})

test('Generäle stärken Truppen im Umkreis, nie sich selbst, andere Bosse oder Bonusläufer',()=>{
 for(const [wave,name,crown] of [[25,'Sturmgeneral',4],[30,'Schildgeneral',5]]){
  const {b,t,h}=match(1,{fog:0})
  b.wave=wave
  assert.ok(forecast({wave:wave-1},b.c)[0].tip.includes(name))
  const g=b.spawn(t,0)
  assert.equal(g.crown,crown)
  const soldier=Object.assign(b.spawn(t,1),{x:g.x,y:g.y+80,dmg:100,trait:'',resist:''})
  const bonus=Object.assign(b.spawn(t,2),{x:g.x,y:g.y+120,hunt:'gold'})
  const boss=Object.assign(b.spawn(t,3),{x:g.x,y:g.y+165,boss:true})
  const read=m=>b.snapshot(t).team.mobs.find(a=>a.id===m.id)
  const hp=soldier.hp
  t.zones.push({x:soldier.x,y:soldier.y,time:.1,r:6,damage:1000,owner:h.id})
  b.step()
  assert.equal(read(soldier).order,crown)
  assert.equal(read(soldier).dmg,crown===4?125:100)
  assert.equal(hp-soldier.hp,crown===5?80:100)
  for(const a of [g,bonus,boss])assert.equal(read(a).order,undefined)
  Object.assign(soldier,{x:g.x+220,y:g.y})
  assert.equal(read(soldier).order,crown)
  soldier.x++
  assert.equal(read(soldier).order,undefined)
  soldier.x=g.x+40
  g.silence=1
  assert.equal(read(soldier).order,undefined)
  g.silence=0;g.hp=0
  assert.equal(read(soldier).order,undefined)
  assert.equal(read(soldier).dmg,100)
 }
})

test('Inventar prüft Plätze für Kauf, Verschieben und Aufheben serverseitig',()=>{
 const {h,t,b,cmd}=match()
 t.buildings.push({id:9,k:19,x:h.x,y:h.y,level:1})
 for(const [i,l] of slotLevels.entries()){
  h.level=l
  assert.equal(capacity(h),i+1)
  assert.equal(freeSlot(h),i)
  assert.equal(cmd('buy',0,{b:9}),undefined)
  assert.match(cmd('buy',0,{b:9}),/voll/)
  cmd('swap',0,{to:i+1})
  assert.equal(h.bag[0],0)
  t.drops=[{x:h.x,y:h.y,item:1,ready:0,until:100}]
  b.step()
  assert.equal(t.drops.length,1)
 }
})
test('Persönliche Truhen können nur einmal und auch mit vollem Inventar gewählt werden',()=>{
 const {b,t,h,cmd}=match(0,{},2)
 b.waveLoot=null
 const m=b.spawn(t,0)
 m.hp=0;h.bag.fill(0)
 b.step()
 assert.equal(t.crystals,1)
 assert.equal(t.drops.length,2)
 assert.ok(t.drops.some(d=>d.gold>0))
 assert.ok(t.drops.some(d=>d.item<4))
 assert.ok(t.fx.some(f=>f.type==='nova'))
 assert.ok(t.fx.some(f=>f.type==='blood'&&f.boss))
 assert.deepEqual(t.heroes.map(a=>a.chests),[[m.id],[m.id]])
 const damage=h.damage
 cmd('prize',0,{b:m.id})
 assert.equal(h.damage,damage+20)
 assert.ok(cmd('prize',0,{b:m.id}))
 assert.equal(t.heroes[1].chests.length,1)
 const gold=h.gold
 const drop=t.drops.find(d=>d.gold);h.x=drop.x;h.y=drop.y
 for(let i=0;i<6;i++)b.step()
 assert.ok(h.gold>gold)
})
test('Jeder echte Boss hinterlässt genau einen Trank, auch bei Werkzeug als Zusatzbeute',()=>{
 for(const item of [null,0,1,2,3,4,5,6,7,repairKit]){
  const {b,t}=match()
  b.waveLoot=item
  const m=b.spawn(t,0)
  b.reward(t,m)
  assert.equal(t.drops.filter(d=>Number.isInteger(d.item)&&d.item<4).length,1)
  assert.equal(t.drops.filter(d=>d.gold>0).length,1)
 }
})
test('Alle neun Klassen und alle 36 Paarungen von Q und R sind spielbar',()=>{
 assert.equal(signatures.length,heroes.length)
 for(let k=0;k<heroes.length;k++)for(let i=0;i<2;i++)for(let r=0;r<2;r++){
  const {h,cmd,t,b}=match(k)
  assert.equal(available(h),-1)
  assert.ok(cmd('path',i,{b:0}))
  for(const [j,l] of [4,16].entries()){
   h.level=l
   assert.equal(cmd('path',j?r:i,{b:j}),undefined)
   assert.ok(cmd('path',i,{b:j}))
  }
  assert.deepEqual(h.paths,[i,r])
  h.level=30;h.skills.fill(3);h.mp=200
  assert.ok(recovery(h,2)>30)
  const m=b.spawn(t,1)
  Object.assign(m,{x:h.x+28,y:h.y,hp:5000,max:5000})
  for(const slot of [0,2]){
   assert.equal(cmd('cast',slot,{x:h.x,y:h.y}),undefined)
   if(k===1&&!slot)assert.equal(t.missiles.length,1)
   for(let j=0;j<12;j++)b.step()
   if(k===2&&!slot)assert.equal(t.pets.length,1)
  }
  assert.ok(Number.isFinite(h.hp)&&Number.isFinite(h.mp))
 }
})
test('Knochenkönig belebt gefallene Gegner wieder, Verschlinger wächst und Belagerer feuert aus der Ferne',()=>{
 const {b,t}=match()
 const king=b.spawn(t,0),body=b.spawn(t,2)
 body.hp=0;b.step()
 king.pulse=.1;b.step();assert.ok(king.incantation)
 for(let n=0;n<15;n++)b.step()
 assert.ok(t.mobs.some(m=>m.summoned&&m.skin===1))
 b.wave=10
 const eater=b.spawn(t,0),snack=b.spawn(t,2)
 assert.ok(eater.speed>snack.speed)
 const max=eater.max
 eater.pulse=.1;b.step()
 assert.ok(eater.max>max&&snack.escaped)
 b.wave=15
 const siege=b.spawn(t,0)
 Object.assign(siege,t.nav.map.end);siege.y+=300
 b.step()
 assert.ok(t.missiles.some(m=>m.view.projectile==='shell'))
 const hp=t.hp
 for(let j=0;j<10;j++)b.step()
 assert.ok(t.hp<hp)
})
test('Dunkelheit verbirgt Positionen, zeigt Bosskarte und stellt Sicht nach dem Tod exakt wieder her',()=>{
 for(const fog of [0,1]){
  const {b,t}=match(0,{fog})
  b.wave=20
  const m=b.spawn(t,0)
  const s=b.snapshot(t).team
  assert.ok(s.dark&&s.vision)
  assert.equal(s.bosses.length,1)
  assert.ok(!('x' in s.bosses[0]))
  assert.equal(s.mobs.length,0)
  m.hp=0;b.step()
  assert.equal(b.snapshot(t).team.bosses.length,0)
  assert.equal(!!t.fog,!!fog)
 }
})
test('Vier einmalige Rettungen, auch bei gleichzeitigem Teamklick',()=>{
 for(let i=0;i<4;i++){
  const {b,t,cmd}=match(1,{},2)
  assert.ok(cmd('rescue',i))
  t.hp=defaults.base*.2
  const m=b.spawn(t,1)
  Object.assign(m,t.nav.map.end)
  assert.equal(cmd('rescue',i),undefined)
  assert.ok(b.command('1',{type:'rescue',i}))
  assert.equal([t.pets.length,t.shield,t.warcry,m.hp][i],[4,15,15,0][i])
  b.step()
 }
})
test('Drei Langflüche dauern 30 s und schützen über alle Angreifer hinweg 90 s',()=>{
 for(const [i,key] of [[1,'ban'],[4,'echo'],[5,'delay']]){
  const {b,t,cmd}=match(0,{mode:1},3)
  const target=b.teams[1]
  for(const a of [t,b.teams[2]])a.buildings.push({k:16,id:1,mana:300,...a.nav.map.end})
  assert.equal(cmd('curse',i,{team:2}),undefined)
  assert.ok(b.command('2',{type:'curse',team:2,i:0}))
  assert.equal(target[key],30)
  assert.equal(target.protection,90)
  target.expansion=50
  if(i===4){
   const a=b.spawn(target,1),base=b.spawn(t,1)
   assert.equal(target.mobs.length,2)
   for(const m of target.mobs){
    assert.equal(m.hp,base.hp/2)
    assert.equal(m.dmg,base.dmg/2)
   }
   assert.equal(a.split,true)
  }
  b.step()
  if(i===5)assert.equal(target.expansion,50)
  for(let n=1;n<300;n++)b.step()
  assert.equal(target[key],0)
  assert.equal(target.protection,60)
 }
})
test('Automatische Rückkehr und Seelenstein schützen jeweils drei Sekunden',()=>{
 const {b,t,h,cmd}=match()
 h.hp=0;h.dead=.1;b.step()
 assert.equal(h.guard,3)
 h.hp=0;h.dead=10;h.bag[0]=7
 cmd('item',0)
 assert.equal(h.guard,3)
 b.strike(t,{},h,5000)
 assert.equal(h.hp,h.max)
 for(let n=0;n<30;n++)b.step()
 assert.equal(h.guard,0)
})
