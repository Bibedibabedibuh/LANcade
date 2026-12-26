import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,distance} from '../app/public/thronewars/kingdoms.js'
import {champions,returnTicks} from '../app/public/thronewars/champions.js'
import {strike,strength} from '../app/games/thronewars/abilities.mjs'

const game=(land=1)=>new War(827,formation(4,2,true),{land,duration:720,grouped:true})
const step=(w,n)=>{for(let i=0;i<n;i++)w.step()}
const cmd=(w,id,action,args={})=>w.command(id,{type:'hero',action,...args})
function recruit(w,id,kind){
  w.players[id].heroUnlocked=true
  assert.equal(cmd(w,id,'recruit',{kind}),undefined)
  return w.units.at(-1)
}
test('Freigabe ist persönlich, dauerhaft und auf einen Helden des eigenen Volks begrenzt',()=>{
  const w=game(),p=w.players[0]
  assert.ok(cmd(w,0,'recruit',{kind:0}))
  p.gold=200
  w.command(0,{type:'build',kind:0,plot:2})
  step(w,50)
  w.command(0,{type:'upgrade',plot:2})
  step(w,49)
  assert.ok(cmd(w,0,'recruit',{kind:0}))
  step(w,1)
  assert.equal(p.heroUnlocked,true)
  w.command(0,{type:'sell',plot:2})
  for(const kind of [-1,3,6,'0',null])assert.ok(cmd(w,0,'recruit',{kind}))
  assert.ok(cmd(w,2,'recruit',{kind:0}))
  assert.equal(cmd(w,0,'recruit',{kind:0}),undefined)
  assert.ok(cmd(w,0,'recruit',{kind:1}))
  assert.equal(w.units.length,1)
  assert.equal(p.gold,100)
})
for(const [kind,s] of champions.entries())test(s.name+' · '+s.skill+' · Zielwahl, Wirkung und Abklingzeit',()=>{
  const w=game(),side=s.race
  const h=recruit(w,side,kind),ally=recruit(w,side+2,side*3)
  const foe=recruit(w,1-side,3*(1-side)),other=recruit(w,3-side,3*(1-side))
  Object.assign(foe,{x:h.x+50,y:h.y,attack:2})
  ally.hp-=100
  w.cues=[]
  assert.equal(cmd(w,side,'skill'),undefined)
  assert.ok(cmd(w,side,'skill'))
  assert.equal(w.players[side].hero.ready,s.cooldown)
  assert.equal(other.hp,other.max)
  const hp=ally.hp,enemyHp=foe.hp
  switch(s.effect){
    case 'guard':w.hit(ally,100,foe.owner);assert.equal(ally.hp,hp-60);break
    case 'ice':assert.equal(foe.stunned,15);assert.equal(enemyHp,foe.max-32);break
    case 'heal':
      assert.equal(hp,ally.max-25)
      assert.deepEqual(w.cues.filter(c=>c[0]==='health').map(c=>[c[1],c[4]]),[[ally.id,75]])
      break
    case 'quake':assert.equal(foe.attack,0);assert.equal(enemyHp,foe.max-65);break
    case 'curse':strike(w,foe,ally);assert.equal(ally.hp,hp-Math.round(foe.damage*.55));break
    case 'fury':strike(w,ally,foe);assert.equal(foe.hp,enemyHp-Math.round(ally.damage*1.4));break
  }
  for(const key of ['guard','curse','fury'])assert.equal(strength(other,key,w.tick),0)
})
test('Feldbote und Flagge ändern keinen Heldenauftrag. Kein Fernsteuern fremder Helden.',()=>{
  const w=game(),h=recruit(w,0,1),friend=recruit(w,2,2)
  assert.ok(cmd(w,0,'skill'))
  assert.equal(w.players[0].hero.ready,0)
  assert.ok(cmd(w,0,'attack',{unit:friend.id}))
  for(const x of [NaN,Infinity,-10,w.map.W+1,'8'])assert.ok(cmd(w,0,'move',{x,y:200}))
  assert.equal(cmd(w,0,'castle',{to:1}),undefined)
  assert.ok(w.command(0,{type:'spell',spell:'courier',from:1,to:0}))
  w.command(0,{type:'target',to:0})
  assert.equal(w.players[0].hero.fort,1)
  assert.equal(w.players[2].hero.goal,null)
  assert.equal(w.snapshot().units[0][13],false)
  const pos={x:h.x,y:h.y}
  step(w,10)
  assert.ok(distance(h,pos)>50)
  cmd(w,0,'stop')
  const hold={x:h.x,y:h.y}
  step(w,15)
  assert.equal(distance(h,hold),0)
})
test('Wege über Brücken und um Hindernisse funktionieren in allen sechs Grafiksets',()=>{
  for(let land=0;land<6;land++){
    const w=game(land),h=recruit(w,0,0),goal=w.byId.get(1).gate
    assert.equal(cmd(w,0,'move',goal),undefined)
    for(let i=0;i<500&&w.players[0].hero.goal;i++){
      w.step()
      assert.ok(w.navigation.open(h),'Land '+land+' bei '+h.x+','+h.y)
    }
    assert.ok(distance(h,goal)<32)
    assert.equal(cmd(w,0,'move',{x:0,y:0}),undefined)
    assert.ok(w.navigation.open(w.players[0].hero.goal))
  }
})
test('Gegner verfolgen, angreifen, nach 30 Sekunden wiederkehren und bei Burgverlust ausscheiden',()=>{
  const w=game(),h=recruit(w,0,0),v=recruit(w,1,3)
  assert.equal(cmd(w,0,'attack',{unit:v.id}),undefined)
  for(let i=0;i<500&&v.hp===v.max;i++)w.step()
  assert.ok(v.hp<v.max)
  w.hit(h,5000,1)
  w.step()
  assert.ok(!w.players[0].hero.id)
  assert.ok(cmd(w,0,'skill'))
  step(w,returnTicks-1)
  assert.ok(!w.players[0].hero.id)
  w.step()
  const back=w.units.find(u=>u.owner===0)
  assert.notEqual(back.id,h.id)
  assert.equal(back.hp,h.max)
  w.byId.get(0).hp=0
  w.step()
  assert.ok(w.units.every(u=>u.owner!==0))
})
