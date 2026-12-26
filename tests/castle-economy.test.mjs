import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,buildings,quarry,upgrade,upgradeBenefits,quarrySeconds} from '../app/public/castle/rules.js'
import {forecast} from '../app/public/castle/forecast.js'

const run=(b,n)=>{for(let i=0;i<n;i++)b.step()}
function game(){
 const b=new Battle({...defaults,mode:2,wait:0},['a','b','c'].map((id,slot)=>({id,k:0,team:slot<2?1:2,slot})))
 b.wave=3;b.waveEnd=500
 const [t,r]=b.teams
 for(const a of b.teams){
  a.castle=3
  a.buildings.push({id:900,k:16,level:1,owner:a.heroes[0].id,x:608,y:2592,mana:300,time:0})
 }
 return {b,t,r,curse:i=>b.command('c',{type:'curse',team:1,i})}
}
test('Stein bleibt pro Burg gleich, auch bei Bonusjagden, Toten, Kopien und Beschwörungen',()=>{
 const {b,t,r}=game()
 t.heroes[0].dead=10
 for(const team of [r,t]){
  for(const enemy of [{},{},{copy:true},{summoned:true},{hunt:'gold'},{boss:true}])b.reward(team,enemy)
  assert.equal(team.stone,10)
  assert.equal(team.stoneProgress,2)
  b.reward(team,{elite:true})
  assert.equal(b.snapshot(team).team.stone,11)
 }
 assert.equal(t.heroes[0].gold,460)
 assert.equal(t.heroes[1].gold,r.heroes[0].gold)
})
test('Steinbruch ist einmalig, gemeinsam ausbaubar und erstattet ausschließlich an die Burg',()=>{
 const {b,t,r}=game()
 b.waveEnd=5000
 t.stone=43
 const plan={type:'build',i:quarry,x:672,y:2784}
 assert.equal(b.command('a',plan),undefined)
 assert.equal(t.stone,0)
 assert.match(b.command('b',plan),/vorhanden/)
 run(b,70)
 const pit=t.buildings.find(o=>o.k===quarry)
 assert.equal(pit.time,0)
 pit.work=0
 const up=()=>b.command('b',{type:'upgrade',b:pit.id})
 for(let level=1;level<=3;level++){
  const start=t.stone
  run(b,10*quarrySeconds(level)-1)
  assert.equal(t.stone,start)
  b.step()
  assert.equal(t.stone,start+1)
  if(level===3)break
  if(level===2){assert.match(up(),/Schloss 4/);t.castle++}
  assert.match(up(),/Stein/)
  t.stone=upgrade(pit)
  assert.match(upgradeBenefits(pit,t,b.c)[0],/pro Stein/)
  assert.equal(up(),undefined)
  run(b,level===1?400:600)
  assert.equal(t.stone,0)
  assert.equal(pit.level,level+1)
 }
 assert.match(up(),/Voll/)
 assert.equal(t.heroes[1].record.upgrades,2)
 b.command('a',{type:'sell',b:pit.id})
 assert.equal(t.stone,61) // ein geförderter Stein und abgerundete 50 % von 121 Stein
 assert.equal(r.stone,0)
 assert.equal(t.heroes[0].gold,460)
})
test('Gemeinsame Baukosten und Reparaturen können nicht doppelt ausgegeben werden',()=>{
 const {b,t}=game()
 t.stone=18
 assert.equal(b.command('a',{type:'build',i:15,x:672,y:2784}),undefined)
 assert.equal(t.stone,0)
 assert.match(b.command('b',{type:'build',i:13,x:992,y:2784}),/Stein/)
 b.command('a',{type:'stop'})
 assert.equal(t.stone,18)
 t.stone=40;t.hp=b.c.base-75
 assert.equal(b.command('a',{type:'repair'}),undefined)
 assert.equal(t.hp,b.c.base)
 t.hp-=500
 assert.ok(b.command('b',{type:'repair'}))
 assert.equal(t.stone,20)
})
test('Goldfluch blockiert 30 s jede Goldmine, keine Beute und keinen Stein',()=>{
 const {b,t,r,curse}=game()
 t.buildings.push(...t.heroes.map((h,i)=>({x:672+320*i,y:2784,k:7,id:80+i,owner:h.id,level:1,time:0})))
 assert.equal(curse(6),undefined)
 assert.equal(b.snapshot(r).scores[0].goldCurse,30)
 assert.equal(t.protection,90)
 for(let i=0;i<3;i++)b.reward(t,{bounty:10})
 run(b,300)
 assert.equal(t.goldCurse,0)
 assert.equal(t.stone,1)
 assert.deepEqual(t.heroes.map(h=>h.gold),[475,475])
 run(b,10)
 assert.deepEqual(t.heroes.map(h=>h.gold),[476,476])
 assert.match(curse(7),/geschützt/)
})
test('Knochenregen bringt sechs Paare ohne Beute, Zeitspalte betrifft keine Beschwörungen',()=>{
 for(const counter of [false,true]){
  const {b,t,r,curse}=game()
  assert.equal(curse(7),undefined)
  assert.equal(b.snapshot(r).scores[0].boneRain,30)
  run(b,49)
  assert.equal(t.mobs.length,0)
  for(let i=0;i<6;i++){
   b.step()
   assert.equal(t.mobs.length,2)
   for(const m of t.mobs)assert.ok(m.summoned&&m.skin===1)
   if(counter&&!i){
    assert.equal(b.command('a',{type:'counter',i:0}),'Keine beweglichen Welleneinheiten')
    assert.equal(t.mobs.length,2)
   }
   for(const m of t.mobs)b.reward(t,m)
   t.mobs=[]
   run(b,49)
  }
  assert.equal(t.boneRain,0)
  assert.equal(t.stone,0)
  assert.equal(t.heroes[0].gold,460)
 }
})
test('Vorschau berücksichtigt Vorbereitung, Flug, Bonusjagd, Boss, Finale und Endlos',()=>{
 const view=(wave,opts={})=>forecast({wave},{...defaults,waves:30,...opts})
 assert.deepEqual(view(0).map(a=>a.w),[1,2,3])
 assert.match(view(3)[0].tip,/Flugabwehr/)
 assert.match(view(3)[1].tip,/Knochenkönig/)
 assert.match(view(6)[2].tip,/Bonusjagd/)
 assert.equal(view(29).length,1)
 assert.equal(view(30).length,0)
 assert.equal(view(30,{finale:1})[0].special,'Endgegner')
 assert.equal(forecast({wave:30,finalBoss:true},defaults).length,0)
 assert.deepEqual(view(30,{waves:0}).map(a=>a.w),[31,32,33])
 assert.equal(view(30,{finale:2}).length,3)
})
