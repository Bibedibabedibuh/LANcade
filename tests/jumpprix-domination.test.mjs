import test from 'node:test'
import assert from 'node:assert/strict'
import {domination,allowance} from '../app/games/jumpprix/domination.mjs'
import {areaFor,points,houses,castles,forts} from '../app/public/jumpprix/territories.js'
import {fps} from '../app/public/jumpprix/machine.js'
import {position,gains} from '../app/games/jumpprix/world.mjs'
import {drawTerritories,eventTask,attackGroups} from '../app/public/jumpprix/flags.js'

test('Attacks count online rivals once per site, with owned sites first',()=>{
  const sites={42:{owner:'s0'},21:{owner:'s1'},39:{}}
  const players=Array.from({length:8},(_,i)=>({id:'s'+i,online:true,run:{id:42}}))
  const read=()=>attackGroups(players,sites,'s0').map(a=>[a.id,a.mine,a.players.length])
  assert.deepEqual(read(),[[42,true,7]])
  players[1].online=false
  players[2].run=null
  players[3].run.id=39
  players[4].run.id=21
  assert.deepEqual(read(),[[42,true,3],[21,false,1]])
  sites[42].owner='s5'
  assert.deepEqual(read(),[[21,false,1],[42,false,3]])
  assert.deepEqual(attackGroups([players[5]],sites,'s5'),[])
})

test('Bots switch branches after a miss even when the first choice was the ordinary exit',()=>{
  for(const [id,secret] of [[10,'key'],[19,'exit']])for(const first of ['regular',secret]){
    let rolls=[]
    const game=domination('all',{minutes:15,events:false,mode:'speed'},()=>rolls.shift()??.52)
    const p={id:'a',online:true,scene:'map',personality:'Entdecker',rank:1,difficulty:1}
    for(const n of game.match.ids)if(n!==id)game.match.sites[n].owner=p.id
    function choose(){
      rolls=[0,...game.match.ids.map(n=>n===id?.99:0),first==='regular'?.1:.9]
      const plan=game.botPlan(p)
      assert.equal(plan.id,id)
      return plan.goal
    }
    assert.equal(choose(),first)
    const b=Buffer.alloc(199)
    b[0]=20;b[3]=id
    Object.assign(p,{scene:'level',level:id})
    game.tick(1,[p],[[p,b,b,{}]])
    p.scene='map'
    game.tick(2,[p],[[p,b,b,{}]])
    assert.equal(choose(),first==='regular'?secret:'regular')
  }
})

test('Explorers earn the cape or mount before following the second leg',()=>{
  for(const [zone,target,prep] of [['donut',9,21],['donut',4,21],['star',89,84],['star',90,84],['all',39,21]]){
    let roll=[]
    const game=domination(zone,{minutes:15,events:false,mode:'speed'},()=>roll.shift()??.52)
    const p={id:'a',online:true,scene:'map',personality:'Entdecker',rank:1,difficulty:2}
    roll=[0,...game.match.ids.map(id=>id===target?.99:0)]
    const plan=game.botPlan(p)
    assert.equal(plan.id,prep)
    assert.ok(game.match.ids.includes(prep))
    const b=Buffer.alloc(199)
    b[0]=20;b[3]=prep
    Object.assign(p,{scene:'level',level:prep,power:prep===21?2:0,mounted:prep===84})
    game.tick(1,[p],[[p,b,b,{}]])
    Object.assign(p,{scene:'map',mounted:false})
    assert.equal(game.botPlan(p).id,target)
  }
})

function round(minutes=15,mode='speed'){
  const game=domination('all',{mode,minutes,events:true},()=>.5)
  const players=['A','B','C'].map(id=>({id,rank:1,online:true,points:0}))
  let n=0
  function move(p,level,offset,patch={}){
    const ram=Buffer.alloc(198)
    ram[0]=level?20:14;ram[3]=level
    Object.assign(ram,patch)
    const prev=p.last||ram
    p.last=ram
    Object.assign(p,position(ram))
    game.tick(n+=offset,players,[[p,prev,ram,gains(prev,ram)]])
  }
  return {game,players,move,wait(steps){for(let i=0;i<steps;i++)game.tick(++n,players,[])}}
}
test('World Domination covers all translevels including external submaps',()=>{
  const area=areaFor('all')
  assert.equal(new Set(area.ids).size,70)
  for(const id of [3,8,20,63,69]){
    assert.ok(!area.ids.includes(id))
    assert.equal(points[id],undefined)
    assert.equal(area.nodes[id],undefined)
  }
  assert.equal(points[47][0],4)
  assert.deepEqual(areaFor('island').ids,[42,39,38,37,41])
  assert.deepEqual(areaFor('special',2).selected,['special','island'])
  assert.ok(areaFor('island',2).ids.includes(47))
})
test('Only captured courses have a player-colored ring around the original marker',()=>{
  const id=42,[map,x,y]=points[id],site={}
  const state={players:[{id:'A',profileColor:'#2468ac'}],match:{ids:[id],sites:{[id]:site}}}
  const pixels=new Map()
  const ctx={save(){},restore(){},scale(){},beginPath(){},rect(){},clip(){},
    fillRect(i,j){pixels.set([i-(x*16+8),j-(y*16+8)].join(),this.fillStyle)}}
  const draw=()=>drawTerritories(ctx,state,{map,cx:0,cy:0,x:0,y:0},[])
  draw()
  assert.equal(pixels.size,0)
  site.owner='A'
  draw()
  assert.equal(pixels.has('0,0'),false)
  assert.equal(pixels.get('-6,0'),'#2468ac')
  assert.equal(pixels.get('0,3'),'#2468ac')
  assert.equal(pixels.get('-8,-1'),'#000')
  assert.equal(pixels.get('-7,-1'),'#f7f7f7')
  assert.equal(pixels.get('0,4'),'#f7f7f7')
  assert.equal(pixels.get('0,5'),'#000')
  for(const [key,color] of pixels){
    const [i,j]=key.split(',').map(Number)
    assert.equal(pixels.get([-1-i,j].join()),color)
    assert.equal(pixels.get([i,-3-j].join()),color)
  }
  pixels.clear()
  drawTerritories(ctx,state,{map,cx:0,cy:0,x:x*16+8,y:y*16+8},[])
  for(const dx of [-9,8])assert.equal(pixels.get([dx,-1].join()),'#2468ac')
})
test('Owner rims follow the native outlines of large dots, houses and castles',()=>{
  const color='#2468ac'
  const large=[46,57,62,66]
  for(const id of [...large,...houses,...castles,...forts,9,29]){
    const [map,x,y]=points[id],cx=x*16+8-120,cy=y*16+8-112
    const site={},state={players:[{id:'A',profileColor:color}],match:{ids:[id],sites:{[id]:site}}}
    const pixels=new Map()
    const ctx={save(){},restore(){},scale(){},beginPath(){},rect(){},clip(){},
      fillRect(i,j){pixels.set([i-120,j-112].join(),this.fillStyle)}}
    const draw=(x=0,y=0)=>drawTerritories(ctx,state,{map,cx,cy,x,y},[])
    const pixel=(i,j)=>pixels.get([i,j].join())
    const clear=(left,right,top,bottom)=>{
      for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++)
        assert.equal(pixel(i,j),undefined,'covered '+id+' at '+i+','+j)
    }
    draw()
    assert.ok(![...pixels.values()].includes(color))
    site.owner='A'
    draw()
    if(large.includes(id)){
      // Preserve every row of the native 12×10 animated dot, including its black outline.
      ;[2,4,5,6,6,6,6,5,4,2].forEach((w,j)=>clear(-w,w-1,j-6,j-6))
      assert.deepEqual([-11,-10,-9,-8,-7].map(i=>pixel(i,-1)),['#000','#f7f7f7',color,color,color])
      assert.equal(pixel(0,6),color)
    }else if(id===49){
      clear(-8,7,-4,6)
      assert.equal(pixel(-11,2),color)
      assert.equal(pixel(10,2),color)
    }else if(id===50){
      clear(-8,7,-10,-5)
      clear(-4,3,-4,-2)
      assert.equal(pixel(0,-1),color)
    }else{
      if(houses.includes(id)){
        clear(-8,7,-9,1)
        clear(-6,5,2,6)
        assert.equal(pixel(-7,3),color)
        assert.equal(pixel(6,3),color)
      }else if(castles.includes(id)){
        clear(-7,6,-15,-1)
        clear(-8,7,0,4)
        clear(-4,3,5,6)
        assert.equal(pixel(-12,1),color)
      }else clear(-8,7,-8,6)
      assert.equal(pixel(-10,3),color)
      assert.equal(pixel(0,7),color)
      assert.equal(pixel(0,9),color)
    }
    pixels.clear()
    draw(x*16+8,y*16+8)
    clear(-6,6,-12,6)
    assert.ok([...pixels.values()].includes(color),'owner still visible at '+id)
  }
})
test('Crown and both badges fit inside the map at the edges',()=>{
  const id=14,[map,x,y]=points[id]
  const state={players:[{id:'A'},{id:'B',online:true,run:{id}}],
    match:{ids:[id],sites:{[id]:{owner:'A'}},event:{targets:[id]}}}
  for(const px of [17,218,238])for(const py of [40,46,205]){
    const placed=[],ctx={save(){},restore(){},scale(){},beginPath(){},rect(){},clip(){},translate(){},fillRect(){}}
    drawTerritories(ctx,state,{map,cx:x*16+8-px,cy:y*16+8-py},placed)
    const [crown,icons]=placed
    assert.equal(crown.left,Math.max(24,Math.min(232,px))*3)
    if(py===205)assert.ok(crown.top+crown.height<(py-17)*3)
    assert.equal(icons.width,24*3)
    assert.equal(icons.height,12*3)
    for(const box of placed){
      assert.ok(box.left-box.width/2>=17*3&&box.left+box.width/2<=239*3)
      assert.ok(box.top>=40*3&&box.top+box.height<=206*3)
    }
  }
})
test('One flag per course, capture once, age and placement discount only on an attack',()=>{
  const {game,players,move,wait}=round()
  const [a,b]=players
  move(a,42,1);move(a,42,300,{32:255})
  assert.equal(a.points,20)
  move(a,42,10,{32:248})
  move(a,0,1)
  wait(3640)
  assert.equal(a.points,30)
  const s=game.match.sites[42]
  assert.equal(allowance(s.since+Math.ceil(fps*300),s,{id:'X',rank:1},3),5)
  assert.equal(allowance(s.since+Math.ceil(fps*300),s,{id:'X',rank:3},3),8)
  assert.equal(allowance(s.since+Math.ceil(fps*300),s,a,3),0)
  move(b,42,1)
  assert.ok(b.ghost)
  move(b,42,340,{35:1})
  assert.equal(s.owner,b.id)
  assert.equal(b.points,35)
  assert.equal(s.best.time,341)
  assert.equal(a.held,0)
})
test('Island 2: a valid finish captures on foot, a mounted finish wins before time',()=>{
  const {game,players:[p,b],move}=round(15,'mixed')
  const site=game.match.sites[42]
  move(p,42,1)
  move(p,42,15,{33:9})
  move(p,0,1)
  move(p,42,1);move(p,42,25,{4:1})
  assert.equal(p.points,0)
  move(p,42,10,{4:1,32:255})
  assert.equal(site.owner,p.id)
  assert.equal(site.best.value,0)
  assert.equal(p.points,20)
  move(p,0,1)
  move(b,42,1);move(b,42,15,{32:255})
  assert.equal(site.owner,b.id)
  move(b,0,1)
  move(p,42,1);move(p,42,100,{23:1,32:255})
  assert.equal(site.owner,p.id)
  assert.equal(site.best.value,1)
  move(b,42,1,{23:1});move(b,42,5,{32:255})
  assert.equal(b.lastFinish.status,'miss')
  assert.equal(site.owner,p.id)
  move(b,0,1)
  move(b,42,1);move(b,42,15,{23:1,32:255})
  assert.equal(site.owner,b.id)
})
test('Every event explains how to earn the bonus before time runs out',()=>{
  for(const kind of ['stars','siege','rush','bounty','haunt','border','final']){
    const text=eventTask({kind,bonus:25},'Mika')
    assert.ok(!text.includes('undefined'))
    assert.match(text,/vor Ablauf.*25 Extrapunkte/)
    if(kind==='bounty')assert.match(text,/Mika/)
    if(kind==='stars')assert.match(text,/ohne Treffer/)
  }
})
test('Event duration, final three, equal income, forecasts and bonuses paid at the deadline',()=>{
  const {game,players,move,wait}=round(6)
  const [p]=players
  move(p,37,1);move(p,37,60,{32:250})
  assert.equal(p.points,50)
  wait(Math.ceil(fps*180))
  assert.ok(game.match.event.targets.length)
  assert.equal(p.income,10)
  assert.equal(p.projected,1)
  wait(Math.ceil(fps*60))
  assert.equal(game.match.event.kind,'final')
  assert.equal(game.match.event.targets.length,3)
  assert.ok(game.match.event.targets.includes(37))
  wait(game.match.end-61-Math.ceil(fps*180)-Math.ceil(fps*60))
  assert.ok(game.match.done)
  assert.equal(p.extra,p.awards.length*5)
  assert.equal(p.points,p.forecast+p.extra)
  assert.ok(p.awards.includes('castle'))
})

test('A bonus capture keeps the same income and self-improvements do not repeat the bonus',()=>{
  const {game,players:[p],move,wait}=round(3)
  wait(Math.ceil(fps*60))
  const id=game.match.event.targets.find(id=>![7,14,26,32,37,49,50,52,64].includes(id))
  move(p,id,1);move(p,id,210,{32:255})
  const site=game.match.sites[id],since=site.since
  assert.equal(p.points,50)
  assert.equal(p.income,10)
  move(p,0,1);move(p,id,1);move(p,id,120,{32:255})
  assert.equal(p.points,55)
  assert.equal(site.since,since)
  move(p,0,1);move(p,id,1);move(p,id,20,{32:255})
  assert.equal(p.points,55)
})

test('A fall reloading the same room keeps only the best coin visit',()=>{
  const {game,players:[p],move}=round(15,'mixed')
  move(p,21,1)
  move(p,21,1,{20:1})
  move(p,21,1,{0:15,20:1})
  move(p,21,63,{20:1})
  move(p,21,1,{20:2})
  assert.equal(p.run.value,1)
  assert.equal(p.run.flawless,false)
  move(p,21,1,{20:3,32:255})
  assert.equal(game.match.sites[21].best.value,2)
})
test('A room reload cannot double the coin score, and the higher score beats a faster exit',()=>{
  const {game,players:[p,q],move}=round(15,'mixed')
  move(p,21,1)
  move(p,21,10,{20:1});move(p,21,10,{20:2})
  move(p,21,10,{4:9,20:2});move(p,21,10,{20:2})
  move(p,21,10,{20:3});move(p,21,60,{20:3,32:255})
  move(q,21,1);move(q,21,3,{20:1});move(q,21,2,{20:1,35:1})
  const site=game.match.sites[21]
  assert.equal(site.best.value,2)
  assert.equal(site.owner,p.id)
})
