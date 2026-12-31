import assert from 'node:assert/strict'
import test from 'node:test'
import {act,match,tick} from '../app/games/kronenkrawall/engine.mjs'
import {buildings,health,units} from '../app/public/kronenkrawall/rules.js'
import {profile} from '../app/public/kronenkrawall/champions.js'

// Independent snapshots of the normal-mode progression and combat tables.
const hp=[
 [400,800,1600,2000,2400],[75,150,300],[75,150,300],[75,150,300],
 [100,200,250],[100,200,250],[100,200,250],[1000,1100,1200],
 [380,420,460],[300,360,420],[500,550,600],[425,470,520],
 [700,800,900],[600,1200,1800],[150,300,450],[4747,5050,5353],
 [100,200,400],[100,200,400],[1,1,1],[100,150,200],
 [150,300,450],[800,850,900],[250,1000,1300],[400,450,500]
]
const troopStats=[
 [45,9],[400,12],[22,8],[270,60],[25,11],[20,10],
 [5500,250],[1700,127],[75,50],[500,36],[58,38],[1900,140]
]
const heroes=[
 [[580,136],[630,150],[699,169],[775,192],[861,217]],
 [[1445,102],[1595,110],[1805,122],[2042,134],[2309,148]],
 [[850,43],[923,49],[1025,61],[1148,77],[1275,94]],
 [[2508,340],[2678,375],[2890,402],[3103,432],[3315,456]],
 [[200,173],[368,191],[578,216],[788,244],[998,277]]
]
const close=(v,n)=>assert.ok(Math.abs(v-n)<1e-7,v+' vs '+n)
const game=(mode='crown')=>match([{id:'a'},{id:'b'}],{mode,minutes:10,protect:0,events:false,heroes:false})
const until=(g,t)=>{while(g.t<t&&!g.done)tick(g)}
test('All building tiers, including the siege keep, retain the archive HP',()=>{
 assert.equal(hp.length,buildings.length)
 for(const [k,row] of hp.entries()){
  assert.equal(buildings[k][4],row[0])
  assert.deepEqual(row.map((_,i)=>health(k,i+1)),row)
 }
 for(const mode of ['crown','siege']){
  const g=game(mode),keep=g.players[0].base[0]
  assert.equal(keep.hp,400)
  for(let l=2;l<=5;l++){
   Object.assign(keep,{up:true,until:g.t+.25})
   tick(g)
   assert.equal(keep.hp,hp[0][l-1])
  }
 }
})

// Pin a durable, unarmed target so the measurement covers exactly one cycle.
function shot(k,stats=null,type=15,count=1){
 const g=game(),[v,p]=g.players
 const target={k:type,l:1,hp:100000,x:6,y:6,hit:999}
 v.base.push(target)
 const u={i:1,id:++g.uid,to:0,k,n:count,hp:stats?.max??count*units[k][5],
  x:6-(type===16?.5:1.5)-.25,y:6,eta:0,order:0,target,stats}
 g.groups.push(u)
 const t=k===7?4.75:stats?.first??units[k][12]
 until(g,t)
 return {g,p,u,target,loss:100000-target.hp}
}
test('All twelve troop profiles retain HP per deployed soldier and unscaled damage or healing',()=>{
 assert.equal(troopStats.length,units.length)
 for(const [k,[max,dps]] of troopStats.entries()){
  const g=game(),p=g.players[1]
  Object.assign(p,{progress:5,age:5,stage:11})
  p.reserve[k]=2
  assert.ok(act(g,p,{cmd:'march',troops:p.reserve.slice(),edge:0,to:0,order:0}))
  assert.equal(g.groups[0].hp,max*2)
  assert.equal(units[k][15].dps,dps)
  close(units[k][6]/units[k][10],dps)
  if(k===9||k===5)continue
  close(shot(k,null,15,2).loss,dps*units[k][10]*2)
 }
})
test('All eight hero roles at five levels inflict the full fractional hit exactly once',()=>{
 for(const [hero,id] of [0,1,2,3,1,3,2,4].entries()){
  for(const [i,[max,dps]] of heroes[id].entries()){
   const stats=profile({hero,kills:i*60,age:2,conquests:0,raids:0})
   assert.deepEqual([stats.max,stats.dps],[max,dps])
   close(shot(stats.k,stats).loss,dps*stats.interval)
  }
 }
})
test('Wall and resource multipliers apply only to eligible targets',()=>{
 close(shot(4,null,1).loss,22)
 close(shot(5).loss,16)
 close(shot(5,null,16).loss,640)
 close(shot(6,null,16).loss,3250)
 close(shot(7,null,16).loss,127*5.312*8)
})
test('A volley has three direct impacts followed by a shared burn budget',()=>{
 const {g,u,target,loss}=shot(7)
 assert.equal(u.hp,1700-4*17)
 close(loss,127*5.312)
 assert.equal(g.fires.length,3)
 until(g,5)
 assert.equal(u.hp,1700-5*17)
 close(100000-target.hp,loss+1+80*.4*.4/5)
 until(g,5.25)
 assert.ok(100000-target.hp>loss+3)
 assert.ok(100000-target.hp<=loss+3+80*.4)
})
test('A horde of siege machines brings one full-strength engine and an escort',()=>{
 const g=game('horde')
 g.wave=5;g.t=300
 tick(g)
 for(const p of g.players){
  const wave=g.groups.filter(u=>u.to===p.i)
  assert.equal(wave.length,2)
  assert.equal(wave[0].k,6)
  assert.equal(wave[0].hp,5500)
  assert.equal(wave[1].k,2)
 }
})
test('Healing delivers 25.2 HP per pulse, reduced on heroes and excluded on siege machines',()=>{
 const g=game()
 for(const k of [0,2,6,7,9]){
  const stats=k===2?profile({hero:0,kills:0,age:2,conquests:0,raids:0}):null
  g.groups.push({id:++g.uid,i:1,to:0,k,stats,n:1,hp:10,x:5,y:5,ice:k===9?0:30,eta:0})
 }
 tick(g)
 const [foot,queen,ram,catapult]=g.groups
 close(foot.hp,35.2)
 close(queen.hp,10+25.2*.55)
 assert.equal(ram.hp,10)
 assert.equal(catapult.hp,10)
})
