// End-to-end host simulation for all lobby modes, without profiles or network.
import assert from 'node:assert/strict'
import {match,tick,result} from '../app/games/kronenkrawall/engine.mjs'
import {modes,MAX,heroLevel} from '../app/public/kronenkrawall/rules.js'
const roster=Array.from({length:MAX},(_,i)=>({id:String(i),bot:i%4,hero:i%8}))
const finite=values=>assert.ok(values.every(Number.isFinite),'non-finite host state')
function compareBalance(){
 const seeds=[7351,912,8031,224]
 for(const minutes of [10,30,60]){
  const ages=[[],[],[],[]]
  let held=0
  for(const seed of seeds)for(const mode of ['crown','siege']){
   const g=match(roster,{mode,minutes},seed)
   const last=g.players.map(p=>p.age)
   while(!g.done){
    tick(g)
    g.fx.length=0
    if(mode==='crown')for(const p of g.players)if(last[p.i]!==p.age){
     ages[p.age-2].push(g.t)
     last[p.i]=p.age
    }
   }
   if(mode==='siege'&&!g.players[0].out)held++
  }
  const median=values=>{
   assert.equal(values.length,seeds.length*MAX)
   values.sort((a,b)=>a-b)
   const i=values.length/2
   return Math.round((values[i-1]+values[i])/2)
  }
  console.log(minutes,'minutes, median seconds',ages.map(median),'siege holds',held,'/',seeds.length)
 }
}
if(process.argv.includes('--balance'))compareBalance()
else for(const mode of Object.keys(modes)){
 for(const minutes of [10,30,60]){
  const g=match(roster,{mode,minutes},7351)
  let casts=0,activations=0,sorties=0
  const last=roster.map(()=>0)
  while(!g.done){
   tick(g)
   sorties+=g.groups.filter(u=>u.stats&&u.start===g.t&&!u.back).length
   casts+=g.fx.filter(f=>f[5]>=10).length
   g.fx.length=0
   if(g.t%5&&!g.done)continue
   for(const u of g.groups)finite([u.x,u.y,u.n,u.hp,u.eta])
   for(const p of g.players){
    const hero=g.champions[p.i],deployed=g.groups.filter(u=>u.stats&&u.i===p.i)
    assert.equal(deployed.length,hero&&hero.to!==p.i?1:0)
    if(hero){
     finite([hero.hp,hero.x,hero.y])
     assert.ok(hero.hp>0&&hero.hp<=hero.stats.max&&hero.n===1)
     assert.ok(!deployed.length||deployed[0]===hero)
    }
    if(last[p.i]!==p.skill){last[p.i]=p.skill;activations++}
    finite([p.score,p.gold,p.wood,p.food,p.mana,p.base[0].hp,p.stage,heroLevel(p)])
    assert.ok(p.mana>=0&&p.mana<=100&&p.spellLevels.every(n=>n>=1&&n<=3))
    assert.ok(p.reserve.every(n=>Number.isInteger(n)&&n>=0))
    assert.ok(p.base.every(b=>Number.isFinite(b.hp)&&b.hp>=0))
   }
   assert.ok(g.t<=g.speed.time)
  }
  assert.equal(result(g).participants.length,0) // Bots never earn personal results.
  assert.ok(g.players.every(p=>p.rank>=1&&p.rank<=MAX))
  assert.ok(g.players.every(p=>p.progress===5||p.out))
  const count=fn=>g.players.filter(fn).length
  console.log(mode,minutes,'end',g.t,'empire',count(p=>p.age===5),'skills',activations,'gear',count(p=>p.gear>=0),
   'sorties',sorties,'journeys',count(p=>p.journeyXp),'casts',casts,'upgrades',count(p=>p.spellLevels.some(n=>n>1)))
 }
}
