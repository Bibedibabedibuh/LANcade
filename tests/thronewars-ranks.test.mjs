import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/thronewars/battle.mjs'
import {aim,animate,difference,facingIndex,falling,fallTimes} from '../app/public/thronewars/pose.js'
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

test('Acht Blickrichtungen, kurzer Drehweg am Winkelübergang und Stillstand',()=>{
  const p={k:0,angle:Math.PI*2-.08,x:0,y:0}
  let ms=0
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    for(let j=0;j<90;j++){
      const before=p.angle
      animate(p,ms+=16,16,Math.cos(a),Math.sin(a)/2)
      assert.ok(Math.abs(difference(before,p.angle))<=.16001)
      if(!i&&j<3)assert.ok(difference(before,p.angle)>=0)
    }
    assert.ok(Math.abs(difference(a,p.angle))<.001)
    assert.equal(p.facingIndex,i)
    assert.equal(p.mode,'walk')
    const before=p.angle
    animate(p,ms+=100,100,0,0)
    assert.equal(p.mode,'idle')
    assert.ok(Math.abs(before-p.angle)<.0001)
  }
})

test('Blickwechsel bleiben an Sektorgrenzen stabil, auch zwischen Nordost und Ost',()=>{
  const step=Math.PI/4
  for(let i=0;i<8;i++){
    const boundary=(i+.5)*step,next=(i+1)%8
    assert.equal(facingIndex(boundary+.04,i),i)
    assert.equal(facingIndex(boundary+.1,i),next)
    assert.equal(facingIndex(boundary-.04,next),next)
    assert.equal(facingIndex(boundary-.1,next),i)
  }
  const p={k:0,angle:0,x:0,y:0}
  aim(p,-1,0,0)
  for(let i=1;i<=4;i++){
    animate(p,i*80,80,0,0)
    assert.equal(p.facingIndex,i)
  }
})

test('Angriff und Sturz aller Truppen und Helden enden mit ihrer jeweiligen Animation',()=>{
  for(const [k,duration] of fallTimes.entries()){
    const p={k,x:8,y:4,fell:1400,hero:k>=8?{role:k-8}:null}
    aim(p,8,12,100)
    animate(p,200,16,0,0)
    assert.equal(p.mode,'attack')
    assert.ok(p.phase>0&&p.phase<1)
    assert.ok(Math.abs(p.angle-Math.PI/2)<.0001)
    animate(p,1200,16,0,0)
    assert.equal(p.mode,'idle')
    assert.equal(falling(p,p.fell+duration/2).phase,.5)
    assert.equal(falling(p,p.fell+duration).phase,1)
  }
})

test('Minenwache neben dem Eingang und freie Fahrt des Karrens am Turm vorbei',()=>{
  const game=new Battle(74),ranks=new Ranks(project)
  game.command(0,{type:'march',to:4,counts:[4,0,0]})
  for(let i=0;i<950&&!game.supply.carts.length;i++)game.step()
  let previous
  for(let i=0;i<180;i+=2){
    const state=game.vision[0].project(game.snapshot())
    ranks.update(state,{ground:game.tiles,crossings:[]})
    const site=ranks.posts[0],gate=ranks.centres.get(-1)
    for(let j=1;j<=4;j++){
      const list=at(ranks,i*50+j*25,j/4)
      const guards=list.filter(p=>p.side===0&&p.unit[11])
      assert.equal(guards.length,4)
      assert.ok(guards.every(p=>p.x>site.x+30))
      const cart=list.find(p=>p.cart)
      assert.ok(cart&&cart.y>site.y)
      if(cart.y>gate.y-45)assert.ok(cart.x>gate.x+27)
      if(previous)assert.ok(Math.hypot(previous.x-cart.x,previous.y-cart.y)<2)
      previous={x:cart.x,y:cart.y}
    }
    game.step();game.step()
  }
  assert.ok(previous.y>ranks.centres.get(-1).y-4)
})
