import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/thronewars/battle.mjs'
import {cell} from '../app/public/thronewars/world.js'

const game=(vision,heroes=true)=>new Battle(321,4,{vision,heroes})
const state=(b,i=0)=>b.vision[i].project(b.snapshot())
function decode(data){
  const r=Buffer.from(data,'base64'),cells=[]
  for(let i=0;i<r.length;i+=2)for(let j=0;j<r[i];j++)cells.push(r[i+1])
  return cells
}
function run(b,n){for(let i=0;i<n;i++)b.step()}

test('Offen zeigt alle Figuren, aber keine gegnerischen Vorräte, Befehle und Bauaufträge',()=>{
  const b=game('open')
  const h=b.heroes.spawn(b.forts[1],1)
  b.command(1,{type:'moveHero',id:h.id,x:10,y:46})
  b.command(1,{type:'build',k:4})
  b.command(1,{type:'march',to:0,counts:[4,0,0]})
  const raw=b.snapshot(),foreign=b.vision[0].project(raw),own=b.vision[1].project(raw)
  assert.equal(foreign.units.length,48)
  assert.equal(foreign.forts[1].build,undefined)
  assert.equal(foreign.forts[1].stock,undefined)
  assert.equal(foreign.heroes[0].goal,undefined)
  assert.ok(foreign.units.filter(u=>u[1]===1).every(u=>u[6]===null))
  assert.equal(foreign.inbound[1],4)
  assert.deepEqual(foreign.events,[])
  assert.equal(own.forts[1].build.k,4)
  assert.equal(own.heroes[0].goal.x,10)
  assert.equal(own.units.filter(u=>u[6]===0).length,4)
})

test('Bekannte Karte verbirgt Wachen, Angriffe, Karren, Geschosse und Effekte bis zum Sichtkontakt',()=>{
  const b=game('known'),p=b.supply.posts[1]
  p.owner=1;p.guards=3
  b.supply.carts.push({id:9,x:p.x,y:p.y,side:1,site:p.id,k:p.k})
  b.heroes.spawn(b.forts[1],1)
  b.heroes.effects.push({x:p.x,y:p.y,until:5,kind:1})
  b.shoot(b.forts[1],b.roster(1)[0],10)
  assert.equal(b.command(1,{type:'march',to:0,counts:[2,0,0]}),undefined)
  const before=state(b)
  assert.equal(before.posts[1].k,p.k)
  assert.equal(before.posts[1].guards,undefined)
  assert.equal(before.posts[1].owner,undefined)
  assert.equal(before.forts[1].hp,undefined)
  assert.equal(before.inbound[1],0)
  assert.equal(before.units.length,12)
  for(const key of ['events','shots','effects','heroes','carts'])assert.deepEqual(before[key],[])
  assert.match(b.command(0,{type:'march',to:p.id,raid:true,counts:[1,0,0]}),/Sicht/)
  const scout=b.heroes.spawn(b.forts[0],4)
  scout.x=p.x;scout.y=p.y
  b.t=17;b.vision[0].update()
  const during=state(b)
  assert.equal(during.posts[1].guards,3)
  assert.equal(during.carts.length,1)
  assert.equal(during.effects.length,1)
  scout.x=b.forts[0].x;scout.y=b.forts[0].y
  b.t=19;b.vision[0].update()
  const after=state(b)
  assert.equal(after.posts[1].last,17)
  assert.equal(after.posts[1].guards,undefined)
  assert.equal(after.carts.length,0)
  Object.assign(b.roster(1)[0],{x:scout.x-2,y:scout.y-2})
  assert.equal(state(b).inbound[1],1)
})

test('Unbekannte Orte sind weder übertragen noch angreifbar. Entdeckte Orte bleiben nach Abzug erreichbar',()=>{
  const b=game('explore'),v=b.vision[0],p=b.supply.posts[1]
  const before=state(b),grid=decode(before.fog)
  assert.equal(grid.length,b.n*b.n)
  assert.equal(grid[cell(p.x,p.y,b.n)],0)
  assert.deepEqual(before.posts[1],{hidden:true})
  assert.deepEqual(before.forts[1],{hidden:true})
  assert.equal(v.project(b.snapshot(),v.revision).fog,undefined)
  for(const to of [1,p.id])assert.match(b.command(0,{type:'march',to,counts:[1,0,0]}),/entdeckt/)
  const h=b.heroes.spawn(b.forts[0],4)
  h.x=p.x;h.y=p.y;v.update()
  const first=h.xp
  assert.ok(first>0)
  assert.equal(state(b).posts[1].x,p.x)
  assert.equal(state(b,2).posts[1].hidden,true)
  const index=cell(p.x,p.y,b.n)
  assert.equal(decode(state(b).fog)[index],(1+b.tiles[index])|8)
  h.x=b.forts[0].x;h.y=b.forts[0].y;v.update()
  const memory=state(b)
  assert.equal(memory.posts[1].fog,true)
  assert.equal(decode(memory.fog)[index],1+b.tiles[index])
  assert.equal(b.command(0,{type:'march',to:p.id,counts:[1,0,0]}),undefined)
  h.x=p.x;h.y=p.y;v.update()
  assert.equal(h.xp,first)
  assert.equal(decode(state(b).fog)[index],(1+b.tiles[index])|8)
})

test('Blinde Bewegungsbefehle verraten kein Wasser, Helden bleiben auf begehbarem Grund',()=>{
  const b=game('explore'),v=b.vision[0],h=b.heroes.spawn(b.forts[0],0)
  const i=b.tiles.findIndex((t,k)=>t===3&&!v.known[k])
  const x=i%b.n,y=Math.floor(i/b.n)
  assert.equal(b.command(0,{type:'moveHero',id:h.id,x,y}),undefined)
  b.step()
  assert.deepEqual(state(b).heroes[0].goal,{x,y})
  for(let n=0;n<2400&&h.goal;n++){
    b.step()
    assert.ok(b.canStep(h.x,h.y))
  }
  assert.equal(h.goal,null)
  assert.ok(v.knows(x,y))
  assert.ok(b.command(0,{type:'moveHero',id:h.id,x,y}))
})

test('Ohne Helden führen nur markierte Randziele zu einem Marsch mit automatischer Rückkehr',()=>{
  const b=game('explore',false)
  const view=state(b)
  assert.ok(view.frontier.length)
  assert.ok(b.command(0,{type:'scout',x:10,y:12}))
  const [x,y]=view.frontier[0]
  assert.equal(b.command(0,{type:'scout',x,y}),undefined)
  assert.ok(b.command(0,{type:'scout',x,y}))
  run(b,1000)
  assert.ok(b.roster(0).every(u=>!u.away))
  assert.ok(state(b).explored>view.explored)
  assert.ok(game('explore').command(0,{type:'scout',x,y}))
})

test('Eine gefallene Burg erhält keine Live-Aufklärung. Zum Ende wird die Karte aufgedeckt',()=>{
  const b=game('explore')
  b.forts[0].hp=0;b.step()
  assert.equal(b.vision[0].lit.some(Boolean),false)
  assert.ok(state(b).forts[2].hidden)
  b.forts[1].hp=0;b.forts[2].hp=0;b.step()
  const end=state(b)
  assert.ok(end.order)
  assert.equal(end.fog,undefined)
  assert.ok(end.forts.every(f=>!f.hidden&&!f.fog))
  assert.equal(end.units.length,b.units.length)
})

test('Zwölf unterschiedliche Kartenansichten behalten die Sicht des jeweiligen Spielers',()=>{
  const b=new Battle(52,12,{vision:'explore'})
  const raw=b.snapshot()
  for(const [side,v] of b.vision.entries()){
    const s=v.project(raw)
    assert.equal(s.units.length,12)
    assert.ok(s.explored>0&&s.explored<2)
    assert.ok(s.units.every(u=>u[1]===side))
    assert.ok(s.forts.every((f,k)=>k===side?!f.hidden:f.hidden))
    assert.equal(decode(s.fog).length,b.n*b.n)
  }
})

test('Späher finden im großen Kesseltal vor Ablauf der kurzen Runde ein Angriffsziel',()=>{
  const b=new Battle(52,4,{vision:'explore',heroes:false})
  const bots=Array(4).fill(true)
  let attack
  while(!b.order&&b.t<260&&!attack){
    b.step(bots)
    attack=b.events.splice(0).find(([kind,,to])=>kind==='march'&&to<4)
  }
  assert.ok(attack,'Kein erkundetes Angriffsziel nach 260 Sekunden')
  assert.ok(b.vision[attack[1]].target(attack[2]))
})
