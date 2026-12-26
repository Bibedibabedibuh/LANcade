import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {formation,waveTicks,productionTicks} from '../app/public/thronewars/kingdoms.js'
import {champions,returnTicks} from '../app/public/thronewars/champions.js'
import {points,thresholds,heroStats,upgrades,waveLimit,skillText} from '../app/public/thronewars/hero-levels.js'
import {learn,train} from '../app/games/thronewars/hero-levels.mjs'
import {strike,impact,enchant,strength} from '../app/games/thronewars/abilities.mjs'

const game=()=>new War(401,formation(6,2,true),{land:1,duration:720,grouped:true})
const cmd=(w,id,action,args={})=>w.command(id,{type:'hero',action,...args})
const spend=(w,id,branch)=>cmd(w,id,'specialize',{branch})
function spawn(w,id,kind){
  w.players[id].heroUnlocked=true
  assert.equal(cmd(w,id,'recruit',{kind}),undefined)
  return w.units.at(-1)
}
function put(u,h,x=30){u.x=h.x+x;u.y=h.y;return u}
function soldier(w,id,h){
  const p=w.players[id]
  p.plots[0]={kind:0,level:1,ready:w.tick-productionTicks}
  w.produce(p);p.plots[0]=null
  return put(w.units.at(-1),h)
}
function maxLevel(w,h){
  for(let i=0;i<10;i++){learn(w,h,100);w.tick+=waveTicks}
}
test('Lokale Team-EP für Truppen, Helden und Burgen. Keine EP für entfernte oder tote Helden.',()=>{
  const w=game(),a=spawn(w,0,0),b=spawn(w,2,2),c=spawn(w,4,0)
  const victim=put(spawn(w,1,3),a)
  c.x+=900
  w.hit(victim,999,2)
  w.hit(victim,999,2)
  assert.deepEqual(w.players.filter(p=>p.hero).map(p=>p.hero.xp),[20,0,20,0])
  assert.equal(w.players[0].hero.level,2)
  const enemy=soldier(w,3,a)
  w.hit(enemy,999,4)
  assert.equal(w.players[0].hero.xp,30)
  assert.equal(w.players[4].hero.xp,0)
  w.hit(b,999,1)
  const fort=w.byId.get(1)
  put(a,fort);put(b,fort)
  w.hit(fort,49,0)
  assert.equal(w.players[0].hero.xp,30)
  w.hit(fort,1,0)
  assert.equal(w.players[0].hero.xp,35)
  assert.equal(w.players[2].hero.xp,30)
  assert.equal(w.players[1].hero.xp,0)
})
test('Burgpfeile und abprallende Äxte schreiben die EP dem richtigen Team gut',()=>{
  const w=game(),a=spawn(w,0,0),fort=w.byId.get(0)
  const v=soldier(w,1,a)
  w.shoot(fort,v,999,null)
  impact(w,w.shots.shift())
  assert.equal(w.players[0].hero.xp,10)
  const x=soldier(w,1,a),y=soldier(w,3,a)
  y.hp=1
  impact(w,{type:'axe',target:x,damage:12,owner:2})
  impact(w,w.shots.shift())
  assert.equal(w.players[0].hero.xp,20)
})
test('Unterstützung zählt bei wirksamer Heilung und im Gefecht. Leerlauf gibt keine EP.',()=>{
  const w=game(),h=spawn(w,0,2),a=spawn(w,2,0)
  train(w)
  assert.ok(cmd(w,0,'skill'))
  cmd(w,2,'skill')
  assert.equal(w.players[2].hero.xp,0)
  a.hp-=30
  cmd(w,0,'skill')
  assert.equal(w.players[0].hero.xp,5)
  assert.ok(cmd(w,0,'skill'))
  soldier(w,2,h)
  w.tick=waveTicks-1;w.step()
  assert.equal(w.players[0].hero.xp,10)
  assert.equal(w.players[2].hero.xp,5)
})
test('Wellenlimit, Höchststufe, Wunden und fünf frei verteilbare Punkte',()=>{
  const w=game(),h=spawn(w,0,1),p=w.players[0],s=champions[1]
  assert.ok(spend(w,0,0))
  h.hp-=79
  learn(w,h,100);learn(w,h,100)
  assert.equal(p.hero.xp,waveLimit)
  assert.equal(h.max-h.hp,79)
  maxLevel(w,h)
  assert.equal(p.hero.xp,thresholds.at(-1))
  assert.equal(h.level,6)
  assert.equal(h.max,Math.round(s.max*1.2))
  assert.equal(h.damage,Math.round(s.damage*1.2))
  assert.equal(points(p.hero),5)
  for(const branch of [null,3,1.5,-1,'1','constructor'])assert.ok(spend(w,0,branch))
  for(let i=0;i<3;i++)assert.equal(spend(w,0,0),undefined)
  assert.ok(spend(w,0,0))
  assert.equal(upgrades(p.hero)[0].next,null)
  assert.equal(spend(w,0,1),undefined)
  assert.equal(spend(w,0,2),undefined)
  assert.ok(spend(w,0,2))
  assert.equal(points(p.hero),0)
})
for(const [kind,s] of champions.entries())test(s.name+' · alle Ausbauwege verändern die echte Fähigkeit',()=>{
  const w=game(),id=s.race,h=spawn(w,id,kind),hero=w.players[id].hero
  for(const [i,choice] of upgrades(hero).entries()){
    const ranks=[0,0,0]
    ranks[i]=1
    const upgraded={...hero,ranks}
    assert.notEqual(choice.next,choice.current)
    assert.equal(choice.next,upgrades(upgraded)[i].current)
    assert.doesNotMatch(skillText(upgraded),/NaN|undefined/)
    assert.ok(Object.values(heroStats(upgraded)).every(Number.isFinite))
  }
  maxLevel(w,h)
  for(const i of [0,1,2])assert.equal(spend(w,id,i),undefined)
  const v=put(spawn(w,1-id,3*(1-id)),h,s.effect==='quake'?170:45)
  const group=[h]
  for(let j=0;j<6;j++){
    const ally=soldier(w,id+2*(j%3),h)
    put(ally,h,15+j)
    group.push(ally)
  }
  for(const unit of group)unit.hp-=100
  const hp=v.hp,now=w.tick
  assert.equal(cmd(w,id,'skill'),undefined)
  assert.equal(hero.ready,now+s.cooldown-20)
  assert.equal(spend(w,id,2),undefined)
  assert.equal(hero.ready,now+s.cooldown-20)
  const friend=group[1]
  switch(s.effect){
    case 'guard':
      w.tick+=69
      w.hit(h,100,1);assert.equal(h.hp,h.max-155)
      w.tick++;w.hit(h,100,1);assert.equal(h.hp,h.max-255)
      break
    case 'ice':assert.equal(v.stunned,now+18);assert.equal(v.hp,hp-42);break
    case 'heal':assert.ok(group.every(u=>u.hp===u.max-10));break
    case 'quake':assert.equal(h.skillRadius,180);assert.equal(v.hp,hp-80);break
    case 'curse':
      w.tick+=79;strike(w,v,friend)
      assert.equal(friend.hp,friend.max-100-Math.round(v.damage*.5))
      assert.equal(strength(v,'curse',now+80),0)
      break
    case 'fury':
      assert.ok(group.every(u=>strength(u,'fury',now)===45))
      strike(w,friend,v)
      assert.equal(v.hp,hp-Math.round(friend.damage*1.45*1.5))
      assert.equal(strength(friend,'fury',now+60),0)
      break
  }
})
test('Stärkster Effekt gilt, danach wirkt die Restdauer des schwächeren weiter',()=>{
  const u={}
  enchant(u,'guard',55,40)
  enchant(u,'guard',40,70)
  enchant(u,'guard',40,50)
  assert.equal(strength(u,'guard',10),55)
  assert.equal(strength(u,'guard',41),40)
  assert.equal(strength(u,'guard',70),0)
})
test('Tod, Ausbau während der Wartezeit und Wiederkehr erhalten den Fortschritt',()=>{
  const w=game(),h=spawn(w,1,3),p=w.players[1]
  learn(w,h,10)
  w.hit(h,999,0);w.step()
  assert.equal(spend(w,1,1),undefined)
  for(let i=0;i<returnTicks;i++)w.step()
  const back=w.units.find(u=>u.owner===1)
  assert.equal(back.max,heroStats(p.hero).max)
  assert.equal(back.hp,back.max)
  assert.equal(back.level,2)
  assert.equal(back.skillRadius,180)
  assert.equal(p.hero.xp,10)
  assert.deepEqual(p.hero.ranks,[0,1,0])
  assert.equal(game().players[1].hero,undefined)
})
test('Bots bauen aus, bei Verbindungsverlust bleiben menschliche Punkte frei',()=>{
  const w=game(),a=spawn(w,0,0),b=spawn(w,2,2)
  maxLevel(w,a);maxLevel(w,b)
  w.step([true,false,true],[true,false,false])
  assert.equal(points(w.players[0].hero),0)
  assert.equal(points(w.players[2].hero),5)
})
test('In kurzen Duellen wählen Bots ihre Helden vor dem dritten Bauplatz',()=>{
  const w=new War(337,formation(2,2,true),{land:1,duration:360,grouped:true})
  for(let i=0;i<1200;i++)w.step([true,true])
  assert.ok(w.players.every(p=>p.hero&&p.plots[2]===null))
})
