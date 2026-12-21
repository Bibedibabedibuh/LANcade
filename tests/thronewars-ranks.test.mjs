import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/thronewars/battle.mjs'
import {Ranks} from '../app/public/thronewars/ranks.js'

const project=(x,y)=>[(x-y)*8,(x+y)*4]
const visible=()=>true
const at=(ranks,ms,fraction=1)=>ranks.frame(ms,fraction,visible)
function separate(list,ranks){
  for(let i=0;i<list.length;i++){
    const a=list[i]
    assert.ok(Number.isFinite(a.x+a.y))
    assert.ok(!ranks.water(a.x,a.y))
    for(let j=0;j<i;j++){
      const b=list[j]
      if(Math.abs(a.x-b.x)<(a.w+b.w)/2-.001&&a.y>b.y-b.h+.001&&b.y>a.y-a.h+.001)
        assert.fail('Überlagerung von '+a.id+' und '+b.id)
    }
  }
}

test('144 gemischte Wachen, Held und Karren erhalten getrennte Plätze',()=>{
  const game=new Battle(74)
  for(let i=12;i<144;i++)game.spawn(game.forts[0],i%8)
  const ranks=new Ranks(project)
  game.heroes.spawn(game.forts[0],0)
  const state=game.vision[0].project(game.snapshot())
  const {x,y}=state.heroes[0]
  state.carts.push([3,0,1,x,y])
  ranks.update(state,{ground:game.tiles,crossings:[]})
  for(let frame=0;frame<6;frame++){
    const list=at(ranks,frame*16)
    assert.equal(list.length,144+36+2)
    separate(list,ranks)
  }
})

test('Zwei getrennte Kolonnen, Speere vorne und Fernkampf hinter den Reitern',()=>{
  const game=new Battle(74)
  for(const k of [1,1,1,1,2,2,2,2,5,7])game.spawn(game.forts[0],k)
  game.command(0,{type:'march',to:2,counts:[4,4,4,0,0,1,0,1]})
  game.command(0,{type:'march',to:2,counts:[4,0,0]})
  const ranks=new Ranks(project)
  const state=game.vision[1].project(game.snapshot())
  const army=state.units.filter(u=>u[1]===0&&u[11])
  assert.ok(army.every(u=>u[6]===null))
  assert.equal(new Set(army.map(u=>u[11])).size,2)
  // Place both columns in open space, moving to the right.
  for(const u of army){u[3]=90;u[4]=50}
  const land={ground:new Uint8Array(game.tiles.length),crossings:[]}
  ranks.update(state,land)
  for(const u of army)u[3]+=2
  ranks.update(state,land)
  const g=ranks.groups.get(army[0][11])
  assert.equal(g.members.length,14)
  const line=k=>g.members.filter(p=>p.k===k).map(p=>p.tx)
  assert.ok(Math.min(...line(0))>Math.max(...line(1)))
  assert.ok(Math.min(...line(2))>=Math.max(...line(1)))
  assert.ok(line(7)[0]<line(0)[0])
  separate(at(ranks,0),ranks)
})

test('Gegenmarsch über die Brücke, Treffer und lückenloser Abstand zwischen den Bildern',()=>{
  const game=new Battle(74),ranks=new Ranks(project)
  const land={ground:game.tiles,crossings:[[0,448,false,3]]}
  for(const side of [0,2]){
    for(const k of [1,1,1,1,1,1,2,2,2,2])game.spawn(game.forts[side],k)
    game.command(side,{type:'march',to:2-side,counts:[8,6,4]})
  }
  let melee=0,arrows=0,losses=0,bridge=0
  for(let i=0;i<700;i++){
    game.step();game.step()
    const state=game.vision[0].project(game.snapshot())
    ranks.update(state,land)
    for(const [a,b,kind,fallen] of state.impacts){
      assert.ok(a&&b&&a!==b)
      if(kind===1)arrows++
      if(!kind)melee++
      if(fallen)losses++
    }
    for(let j=0;j<4;j++){
      const list=at(ranks,100*i+25*j,j/4)
      separate(list,ranks)
      if(list.some(p=>Math.abs(p.x)<20&&Math.abs(p.y-448)<15))bridge++
    }
  }
  assert.ok(melee&&arrows&&losses&&bridge)
})

test('Nebel entfernt Angriffsziele und Trefferdaten außerhalb der Sicht',()=>{
  const game=new Battle(74,4,{vision:'known'})
  const a=game.roster(0)[0],b=game.roster(2)[0]
  a.opponent=b.id
  game.impacts.push([a.id,b.id,0,false,a.x,a.y,b.x,b.y])
  const raw=game.snapshot()
  const s=game.vision[0].project(raw)
  assert.deepEqual(s.impacts,[])
  assert.equal(s.units.find(u=>u[0]===a.id)[12],0)
  assert.equal(raw.units[0][12],b.id)
})
