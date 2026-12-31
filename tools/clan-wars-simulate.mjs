// End-to-end host simulation for all lobby modes, without profiles or network.
import assert from 'node:assert/strict'
import {match,tick,result} from '../app/games/kronenkrawall/engine.mjs'
import {modes,MAX,heroLevel} from '../app/public/kronenkrawall/rules.js'
import {botLevels} from '../app/public/bot-levels.js'
// Keep the original Crown progression benchmark. Siege always uses lobby levels.
const roster=Array.from({length:MAX},(_,i)=>({id:String(i),bot:i%4,hero:i%8}))
const siegeRoster=(seats=MAX,tier='mixed')=>roster.slice(0,seats).map((p,i)=>({
 ...p,bot:tier==='mixed'?i%botLevels.length:Number(tier)
}))
const finite=values=>assert.ok(values.every(Number.isFinite),'non-finite host state')
const seeds=[7351,912,8031,224]
// node tools/clan-wars-simulate.mjs --siege [seats] [mixed|all|0|1|2] [--extended|--seeds=7351,912] [--minutes=10,30,60]
function compareSiege(){
 const args=process.argv.slice(3)
 const durations=args.find(a=>a.startsWith('--minutes='))
 const custom=args.find(a=>a.startsWith('--seeds='))
 const [size=MAX,level='mixed',...rest]=args.filter(a=>a!=='--extended'&&a!==durations&&a!==custom)
 const seats=Number(size),levels=Object.keys(botLevels)
 let runs=args.includes('--extended')?[...seeds,2333,4950,101,518]:seeds
 if(custom){
  assert.ok(!args.includes('--extended')&&/^--seeds=\d+(,\d+)*$/.test(custom))
  const values=custom.slice(8).split(',').map(Number)
  assert.ok(values.every(n=>n<=0xffffffff)&&new Set(values).size===values.length)
  runs=values
 }
 const times=durations?durations.slice(10).split(',').map(Number):[10,30,60]
 assert.ok(!rest.length&&Number.isInteger(seats)&&seats>=2&&seats<=MAX)
 assert.ok(['mixed','all',...levels].includes(level))
 assert.ok(times.every(m=>Number.isInteger(m)&&m>=10&&m<=60))
 for(const tier of level==='all'?levels:[level]){
  const players=siegeRoster(seats,tier)
  let total=0
  for(const minutes of times){
   const wins=[]
   for(const seed of runs){
    const g=match(players,{mode:'siege',minutes},seed)
    while(!g.done){tick(g);g.fx.length=0}
    const keep=g.players[0]
    assert.equal(!!keep.out,keep.base[0].hp===0)
    assert.ok(g.players.every(p=>p.score===Number(!!p.team===!!keep.out)))
    if(keep.out)wins.push(g.t)
   }
   total+=wins.length
   console.log(seats,'seats',botLevels[tier]??tier,minutes,'minutes, attacker wins',wins.length,'/',runs.length,'fall times (s)',wins)
  }
  console.log(botLevels[tier]??tier,'total attacker wins',total,'/',runs.length*times.length)
 }
}
function compareBalance(){
 for(const minutes of [10,30,60]){
  const ages=[[],[],[],[]]
  let held=0
  for(const seed of seeds)for(const mode of ['crown','siege']){
   const g=match(mode==='siege'?siegeRoster():roster,{mode,minutes},seed)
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
if(process.argv[2]==='--siege')compareSiege()
else if(process.argv.includes('--balance'))compareBalance()
else for(const mode of Object.keys(modes)){
 for(const minutes of [10,30,60]){
  const g=match(mode==='siege'?siegeRoster():roster,{mode,minutes},7351)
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
