import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,standings} from '../app/games/galaxy/engine.mjs'
import {view} from '../app/games/galaxy/index.mjs'
import {surface,groundFire} from '../app/games/galaxy/ground.mjs'
import {mapTop,structures,layout,batteries} from '../app/public/galaxy/sites.js'

function setup(stage,scroll=0){
  const game=createMatch([{id:'a'},{id:'b'}],{stage})
  game.time=1
  for(const p of game.players){
    p.wave=20;p.scroll=scroll
    surface(p)
  }
  return game
}
function run(g,n){for(let i=0;i<n;i++)tick(g)}
for(const [stage,type,scroll] of [[1,'tank',190],[2,'ship',100]]){
  test(type+' patrols, turns toward the player and fires from the active muzzle until destroyed',()=>{
    const [p]=setup(stage,scroll).players
    const a=p.ground.find(e=>e.type===type&&e.visible)
    const start=[a.x,a.y]
    surface(p,1)
    assert.notDeepEqual([a.x,a.y],start)
    p.ground=[a];p.x=380;p.y=276
    const {mounts,length,slew}=batteries[type],fired=[]
    const fire=(_,x,y,angle,speed)=>{
      assert.equal(speed,84)
      assert.ok(Math.abs(Math.atan2(p.x-x,p.y-y)-angle)<.07)
      fired.push([x,y])
    }
    for(let i=0;i<270;i++){
      const before=a.angles[0],n=fired.length
      groundFire(p,1/60,i/60,84,1,fire)
      const turn=a.angles[0]-before
      assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<=slew/60+1e-8)
      if(fired.length>n){
        const [x,y]=fired.at(-1)
        assert.equal(a.firedGun,n%mounts.length)
        assert.ok(Math.abs(Math.hypot(x-a.x-mounts[a.firedGun],y-a.y)-length)<1e-6)
      }
    }
    assert.ok(fired.length>=2)
    a.hp=0;a.cooldown=0
    groundFire(p,1,10,84,1,()=>assert.fail('wreck fired'))
  })
}
for(const [stage,type,x,scroll] of [[1,'bridge',232,0],[1,'hangar',171,190],[1,'tank',128,100],[2,'ship',168,80],[2,'depot',258,80],[0,'relay',222,0],[7,'nest',325,0]]){
  test('primary fire scores once and leaves an anchored '+type+' wreck for the shooter alone',()=>{
    const game=setup(stage,scroll),[p,q]=game.players
    const target=p.ground.filter(a=>a.type===type&&a.x===x&&a.visible).sort((a,b)=>b.y-a.y)[0]
    assert.ok(target?.visible)
    const b=q.sites.find(e=>e.id===target.id)
    p.x=x
    p.keys.fire=true
    for(let i=0;i<120&&target.hp;i++)tick(game)
    assert.equal(target.hp,0)
    assert.equal(p.score,structures[type].points)
    assert.equal(p.groundKills,1)
    assert.ok(p.shotsHit>0&&p.shotsHit<=p.shotsFired)
    assert.equal(q.score,0)
    assert.equal(b.hp,structures[type].hp)
    assert.equal(standings(game)[0].id,p.id)
    assert.equal(p.kills,0)
    const y=target.y+mapTop(stage,p.scroll)
    const at=target.hitAt
    p.keys.fire=false
    run(game,12)
    assert.equal(target.y+mapTop(stage,p.scroll),y)
    assert.equal(target.hitAt,at)
    assert.ok(view(p).ground.some(row=>row[0]===type&&row[3]===0&&row[4]===at))
    assert.equal(p.hp,100)
    assert.equal(p.sites.filter(e=>e.id===target.id).length,1)
  })
}
for(const [stage,type,scroll] of [[1,'tank',190],[2,'ship',100]]){
  test('automatic missiles track a moving '+type+' and score the kill once',()=>{
    const game=setup(stage,scroll),[p,q]=game.players
    const a=p.ground.find(e=>e.type===type&&e.visible)
    p.sites=[a]
    p.x=338;p.up[4]=3
    const start=[a.x,a.y]
    tick(game)
    assert.equal(p.shots.length,3)
    assert.ok(p.shots.every(b=>b.target===a))
    run(game,100)
    assert.notDeepEqual([a.x,a.y],start)
    assert.equal(a.hp,0)
    assert.equal(p.shotsHit,Math.ceil(structures[type].hp/5))
    assert.equal(p.score,structures[type].points)
    assert.equal(p.groundKills,1)
    assert.equal(q.sites.find(e=>e.id===a.id).hp,structures[type].hp)
    assert.equal(q.shotsFired,0)
  })
}
test('Nova hits the visible targets once, wrecks survive respawn and reset next lap',()=>{
  const game=setup(1),[p]=game.players
  const visible=p.ground.filter(a=>a.visible)
  const points=visible.reduce((n,a)=>n+a.points,0)
  p.actions.nova=true
  tick(game)
  assert.equal(p.score,points)
  assert.equal(p.groundKills,visible.length)
  assert.equal(p.novaBest,visible.length)
  assert.equal(p.shotsFired,0)
  assert.equal(p.shotsHit,0)
  assert.ok(visible.every(a=>a.hp===0))
  assert.ok(p.sites.filter(a=>!visible.includes(a)).every(a=>a.hp>0))
  p.dead=.2
  run(game,15)
  p.nova=1;p.actions.nova=true
  tick(game)
  assert.equal(p.score,points)
  assert.equal(p.ground.find(a=>a.type==='bridge').hp,0)
  p.sector+=10;surface(p)
  assert.ok(p.ground.every(a=>a.hp>0))
})
test('laser cannot hit the same span twice, ground targets do not block air fire',()=>{
  const game=setup(1),[p]=game.players
  const bridge=p.ground.find(a=>a.type==='bridge'&&a.x===232)
  p.shots.push({x:232,y:bridge.y+9,vx:0,vy:-180,kind:1,power:1,t:0,id:1})
  run(game,9)
  assert.equal(bridge.hp,structures.bridge.hp-1)
  p.enemies.push({id:2,x:232,y:130,w:10,h:10,type:'dart',hp:6,max:6,vx:0,vy:0,age:0,cd:3})
  p.shots.push({x:232,y:245,vx:0,vy:-328,kind:0,power:1,t:0,id:3})
  run(game,23)
  assert.equal(p.enemies[0].hp,4)
  assert.equal(bridge.hp,structures.bridge.hp-2)
})
test('all ten sectors have ground objectives within playable bounds',()=>{
  for(let stage=0;stage<10;stage++){
    const sites=layout(stage)
    assert.ok(sites.length)
    for(const a of sites){
      assert.ok(a.x>0&&a.x<464)
      assert.ok(a.y>=mapTop(stage,3600)&&a.y<mapTop(stage,0)+360)
    }
  }
})
