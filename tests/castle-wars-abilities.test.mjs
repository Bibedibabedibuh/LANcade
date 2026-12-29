import {test} from 'node:test'
import assert from 'node:assert/strict'
import {War} from '../app/games/thronewars/war.mjs'
import {support,impact,strike} from '../app/games/thronewars/abilities.mjs'
import {formation,troops,waveTicks,buildTicks,productionTicks} from '../app/public/thronewars/kingdoms.js'

const game=()=>new War(825,formation(4,2,false),{duration:720,grouped:true})
const step=(w,n)=>{for(let i=0;i<n;i++)w.step()}
function spawn(w,id,kind,level=1,slot){
  const p=w.players[id],plot=slot??p.plots.indexOf(null)
  p.plots[plot]={kind,level,ready:w.tick-productionTicks}
  w.produce(p)
  p.plots[plot]=null
  return w.units.at(-1)
}
function place(u,x,y=100){Object.assign(u,{x,y});return u}

test('Schwebende Zahlen zählen geblockten Schaden, Heilung im gleichen Tick und tödliche Treffer exakt',()=>{
  const w=game(),patient=place(spawn(w,0,0),500),healer=place(spawn(w,2,3),540)
  w.cues=[]
  w.hit(patient,11,1,true)
  support(w,healer)
  assert.equal(patient.hp,patient.max)
  w.heal(patient,200)
  w.hit(patient,0,1)
  w.hit(patient,9999,1)
  w.hit(patient,9999,1)
  w.heal(patient,50)
  w.hit(w.byId.get(0),100,1)
  assert.deepEqual(w.cues.filter(([type])=>type==='health'),[-6,6,-patient.max].map(n=>['health',patient.id,500,100,n]))
})

test('Gold nur beim tödlichen Treffer auf Feinde, genau einmal, auch bei Geschossen und Helden',()=>{
  const w=game(),a=spawn(w,0,1),b=spawn(w,1,1),ally=spawn(w,2,1)
  w.cues=[]
  const p=w.players[0]
  w.hit(b,b.max-1,0)
  assert.equal(p.gold,150)
  strike(w,a,b)
  impact(w,w.shots.shift())
  w.hit(b,b.max,0)
  w.hit(ally,ally.max,0)
  assert.deepEqual([p.gold,p.kills,p.bounty],[152,1,2])
  w.players[1].heroUnlocked=true
  assert.equal(w.command(1,{type:'hero',action:'recruit',kind:3}),undefined)
  const hero=w.units.find(u=>u.kind===5)
  w.hit(hero,hero.max*2,0)
  w.hit(w.byId.get(1),10000,0)
  assert.deepEqual([p.gold,p.kills,p.bounty],[157,2,7])
  assert.equal(w.players[2].gold,150)
  assert.deepEqual(w.cues.filter(([type])=>type==='bounty'),[
    ['bounty',0,Math.round(b.x),Math.round(b.y),2],
    ['bounty',0,Math.round(hero.x),Math.round(hero.y),5]
  ])
})

test('Eine Teamburg verteilt ihre Abschussprämie gleichmäßig ohne sie zu vervielfachen',()=>{
  const w=new War(825,formation(6,2,true),{duration:720,grouped:true})
  w.cues=[]
  const f=w.byId.get(0)
  for(let i=0;i<3;i++){
    const target=spawn(w,1,1)
    w.shoot(f,target,1000,null)
    impact(w,w.shots.shift())
    assert.equal(w.players.reduce((sum,p)=>sum+p.bounty,0),2*(i+1))
  }
  assert.deepEqual(w.players.map(p=>p.gold),[152,150,152,150,152,150])
  assert.deepEqual(w.cues.filter(([type])=>type==='bounty').map(c=>[c[1],c[4]]),
    [[0,1],[2,1],[4,1],[0,1],[2,1],[4,1]])
  w.players[1].heroUnlocked=true
  assert.equal(w.command(1,{type:'hero',action:'recruit',kind:3}),undefined)
  w.shoot(f,w.units.find(u=>u.kind===5),1000,null)
  impact(w,w.shots.shift())
  assert.deepEqual(w.cues.filter(([type])=>type==='bounty').slice(-3).map(c=>[c[1],c[4]]),
    [[0,2],[2,2],[4,1]])
})

for(const race of [0,1])for(const [kind,s] of troops.entries()){
  test(s.house[race]+' → '+s.name[race]+' · Stufe II gilt erst für die nächste Produktion',()=>{
    const w=game(),p=w.players[race]
    p.gold=2*s.cost
    assert.equal(w.command(race,{type:'build',kind,plot:2}),undefined)
    assert.ok(w.command(race,{type:'upgrade',plot:2}))
    step(w,buildTicks+productionTicks)
    assert.equal(w.units[0].row,s.row[race])
    assert.equal(w.units[0].max,s.hp)
    assert.equal(w.command(race,{type:'upgrade',plot:2}),undefined)
    assert.ok(w.command(race,{type:'sell',plot:2}))
    assert.equal(p.gold,25)
    step(w,buildTicks+productionTicks)
    const [old,newUnit]=w.units
    assert.equal(old.level,1)
    assert.equal(newUnit.level,2)
    assert.equal(newUnit.max,Math.round(s.hp*1.3))
    assert.equal(newUnit.damage,kind===3?s.damage:Math.round(s.damage*1.3))
    if(kind===3)assert.equal(newUnit.power,race?39:47)
    assert.ok(w.command(race,{type:'upgrade',plot:2}))
    assert.equal(w.command(race,{type:'sell',plot:2}),undefined)
    assert.equal(p.gold,50+s.cost)
    assert.equal(w.units.length,2)
  })
}

test('Schildblock nur beim ersten Geschoss, Erstschlag pro Ziel',()=>{
  const w=game(),a=spawn(w,0,0),b=spawn(w,1,0)
  w.hit(a,12,1,true)
  w.hit(a,12,1,true)
  assert.equal(a.hp,a.max-18)
  strike(w,b,a);strike(w,b,a)
  assert.equal(a.hp,a.max-18-24-16)
  const c=spawn(w,2,0)
  strike(w,b,c)
  assert.equal(c.hp,c.max-24)
})
for(const race of [0,1])test(troops[0].name[race]+' · gemeinsamer Nahkampf nur gegen Ritter und Oger',()=>{
  const w=game(),a=place(spawn(w,race,0),100),heavy=place(spawn(w,1-race,2),130)
  const ally=place(spawn(w,2+race,0),195),extra=place(spawn(w,race,0),155)
  const damage=target=>{
    const hp=target.hp
    strike(w,a,target)
    return hp-target.hp
  }
  assert.equal(damage(heavy),race?38:26) // orc first strike, then one formation bonus
  assert.equal(damage(heavy),26)
  extra.hp=0
  assert.equal(damage(heavy),26)
  ally.x++
  place(spawn(w,1-race,0),145)
  place(spawn(w,race,1),155)
  assert.equal(damage(heavy),16)
  ally.x=135
  assert.equal(damage(place(spawn(w,1-race,1),130)),race?24:16)
  assert.equal(damage(w.byId.get(1-race)),16)
})

test('Bot kontert nur sichtbare schwere Angreifer auf die eigene Burg mit einer zweiten Kaserne',()=>{
  for(const [difficulty,bot,to,kind,want] of [
    [1,true,0,2,0],[2,true,0,2,0],[1,true,2,2,1],[1,true,0,1,1],
    [0,true,0,2,1],[1,false,0,2,1]
  ]){
    const w=game(),p=w.players[0]
    p.plots[0]={kind:0,level:1,ready:0}
    p.gold=100
    spawn(w,1,kind).to=to
    w.bot(p,difficulty,bot)
    assert.equal(p.plots[1].kind,want)
    assert.equal(p.gold,0)
  }
})
test('Weitschuss trifft auf Distanz stärker, Wurfaxt springt einmal und schont Verbündete',()=>{
  const w=game(),a=place(spawn(w,0,1),10),b=place(spawn(w,1,1),210)
  const c=place(spawn(w,2,1),80),d=place(spawn(w,3,1),25)
  assert.ok(a.range>b.range)
  strike(w,a,b)
  assert.equal(w.shots[0].damage,17)
  w.shots=[]
  strike(w,b,a);impact(w,w.shots.shift())
  assert.equal(w.shots[0].target,c)
  impact(w,w.shots.shift())
  assert.equal(c.hp,c.max-4)
  assert.equal(d.hp,d.max)
  assert.equal(w.shots.length,0)
})
test('Ansturm unterbricht einmal, Rundumschlag trifft beim dritten Hieb',()=>{
  const w=game(),a=place(spawn(w,0,2),100),b=place(spawn(w,1,2),120),c=place(spawn(w,2,0),140)
  b.attack=2;b.victim=a
  strike(w,a,b)
  assert.equal(b.attack,0);assert.equal(b.stunned,15)
  w.tick=20;strike(w,a,b)
  assert.equal(b.stunned,15)
  strike(w,b,a);strike(w,b,a)
  assert.equal(c.hp,c.max)
  strike(w,b,a)
  assert.equal(c.hp,c.max-22)
})
test('Heiler priorisiert fehlende LP, Kampfrausch betrifft zwei Verbündete ohne Stapelung',()=>{
  const w=game(),a=spawn(w,0,3),b=spawn(w,1,3)
  const injured=spawn(w,2,0),ally=spawn(w,0,0),team=[spawn(w,3,0),spawn(w,3,1),spawn(w,1,0)]
  w.units.forEach((u,i)=>place(u,100+i*9))
  injured.hp-=50;ally.hp-=12;b.hp=1
  support(w,a);support(w,a)
  assert.equal(injured.hp,injured.max-14)
  assert.equal(ally.hp,ally.max-12);assert.equal(b.hp,1)
  support(w,b)
  assert.equal(team.filter(u=>u.hasteUntil===40).length,2)
  assert.equal(ally.hasteUntil,0)
  const quick=team.find(u=>u.hasteUntil)
  quick.reload=1000
  w.advance(quick)
  assert.equal(quick.reload,870)
  w.tick=60;support(w,a)
  assert.equal(injured.hp,injured.max)
})
test('Belagerung bevorzugt die Burg, Steinschlag trifft nur Gegner im Umkreis',()=>{
  for(const id of [0,1]){
    const w=game(),siege=spawn(w,id,4),f=w.byId.get(siege.to)
    place(siege,f.x+490,f.y)
    const guard=place(spawn(w,1-id,0),f.x+110,f.y)
    const ally=place(spawn(w,id,0),f.x+130,f.y)
    const decoy=place(spawn(w,1-id,0),f.x+450,f.y)
    w.advance(siege)
    assert.equal(siege.victim,f)
    strike(w,siege,f)
    impact(w,w.shots.shift())
    assert.equal(f.hp,f.max-(id?72:90))
    assert.equal(guard.hp,guard.max-(id?6:0))
    assert.equal(decoy.hp,decoy.max)
    assert.equal(ally.hp,ally.max)
  }
})
test('Steinschlag trifft maximal drei zusätzliche Gegner, die nächsten zuerst',()=>{
  const w=game(),f=w.byId.get(0)
  const defenders=[155,121,140,130].map((d,i)=>place(spawn(w,i%2?0:2,0),f.x+d,f.y))
  impact(w,{owner:1,target:f,damage:18,type:'stone'})
  assert.deepEqual(defenders.map(u=>u.max-u.hp),[0,6,6,6])
})
test('Feldbote lenkt nur eigene freie Marschgruppe um, bleibt auf Wegen und ändert keine Flagge',()=>{
  const w=game(),p=w.players[0]
  p.target=1
  const u=spawn(w,0,0),locked=spawn(w,0,1),other=spawn(w,2,1)
  step(w,30)
  locked.attack=1
  const {x,y}=u,cmd={type:'spell',spell:'courier',from:1,to:3}
  assert.ok(w.command(0,{...cmd,from:3}))
  assert.equal(p.cooldowns.courier,0)
  assert.equal(w.command(0,cmd),undefined)
  assert.equal(u.x,x);assert.equal(u.y,y)
  assert.equal(u.to,3);assert.equal(u.route.at(-1),w.byId.get(3).gate)
  assert.ok(u.route.slice(1).every(q=>w.map.roads.flat().includes(q)))
  assert.equal(locked.to,1);assert.equal(other.to,w.players[2].target)
  assert.equal(p.target,1)
  assert.ok(w.command(0,{...cmd,from:3,to:0}))
  assert.equal(p.cooldowns.courier,w.tick+450)
  assert.equal(p.redirected,1)
})
test('Feldbote mit einer Zielburg sammelt alle freien eigenen Marschgruppen ohne die Flagge zu ändern',()=>{
  const w=game(),p=w.players[0]
  p.target=1
  const first=spawn(w,0,0),busy=spawn(w,0,1)
  p.target=2
  const second=spawn(w,0,2)
  p.target=3
  const onCourse=spawn(w,0,1,1,1),route=onCourse.route
  p.target=0
  const guard=spawn(w,0,0,1,1)
  assert.equal(w.units.length,5)
  step(w,12)
  busy.engagedUntil=w.tick+1
  const order={type:'spell',spell:'courier',to:3}
  assert.ok(w.command(0,{...order,to:99}))
  assert.equal(w.command(0,order),undefined)
  assert.deepEqual([first.to,second.to,busy.to,guard.to,p.target],[3,3,1,0,0])
  assert.equal(onCourse.route,route)
  assert.equal(p.redirected,2)
  assert.equal(first.route.at(-1),w.byId.get(3).gate)
  assert.equal(second.route.at(-1),w.byId.get(3).gate)
  p.cooldowns.courier=0
  assert.ok(w.command(0,order))
  assert.equal(p.cooldowns.courier,0)
})
test('Belagerungsschutz halbiert Burgschaden genau zehn Sekunden und sperrt die Burg auch für Partner',()=>{
  const w=game(),home=w.byId.get(0),cmd={type:'spell',spell:'ward',to:0}
  w.cues=[]
  assert.ok(w.command(1,cmd))
  assert.ok(w.command(2,{...cmd,to:99}))
  assert.ok(w.command(2,{...cmd,spell:'constructor'}))
  assert.equal(w.command(2,cmd),undefined)
  assert.ok(w.command(0,cmd))
  assert.equal(w.players[0].cooldowns.ward,0)
  w.hit(home,100,1)
  step(w,99);w.hit(home,100,1)
  step(w,1);w.hit(home,100,1)
  assert.equal(home.hp,home.max-200)
  assert.deepEqual(w.cues.filter(c=>c[0]==='fortDamage'),[50,50,100].map(d=>['fortDamage',0,d]))
  assert.ok(w.command(0,cmd))
  step(w,800)
  assert.equal(w.command(0,cmd),undefined)
})
test('Eine Teamburg meldet den tatsächlichen Schaden einmal, auch beim letzten Treffer',()=>{
  const w=new War(337,formation(6,2,true),{duration:720,grouped:true})
  const fort=w.byId.get(0)
  fort.shop={ready:0}
  w.players[0].plots[0]={kind:0,level:1,ready:0}
  fort.hp=73
  w.cues=[]
  w.hit(fort,0,1)
  impact(w,{type:'bolt',target:fort,damage:12,owner:1})
  w.hit(fort,999,3)
  w.hit(fort,999,5)
  assert.equal(fort.hp,0)
  assert.deepEqual(w.cues.filter(c=>c[0]==='fortDamage'),[['fortDamage',0,60],['fortDamage',0,13]])
  assert.equal(w.players.reduce((sum,p)=>sum+p.damage,0),73)
})
test('Große Teams marschieren auf getrennten Wegen. Der Feldbote erreicht jede Flanke.',()=>{
  for(const n of [6,8,10,12]){
    const w=new War(337,formation(n,2,true),{duration:720,grouped:true})
    const units=w.players.map(p=>spawn(w,p.id,0))
    const fronts=new Set(units.filter(u=>!u.team).map(u=>u.route[1]))
    assert.equal(fronts.size,n===6?1:n===8?2:3)
    step(w,45)
    for(const u of units){
      assert.deepEqual(u.route,[...units[u.owner^1].route].reverse())
    }
    for(const u of units){
      assert.equal(w.command(u.owner,{type:'spell',spell:'courier',from:u.to,to:u.home}),undefined)
      assert.equal(u.route.at(-1),w.byId.get(u.home).gate)
    }
    step(w,80)
    assert.ok(units.every(u=>u.guarding))
  }
})
test('Bots bauen selbständig alle Rollen und bauen auf Stufe II aus',()=>{
  const w=new War(337,formation(12,2,true),{duration:720,grouped:false})
  for(let i=0;i<waveTicks*43&&!w.order;i++)w.step(Array(12).fill(true))
  for(const race of [0,1]){
    const built=w.players.filter(p=>p.race===race).flatMap(p=>p.plots).filter(Boolean)
    assert.equal(new Set(built.map(b=>b.kind)).size,5)
    assert.ok(built.some(b=>b.level===2))
  }
})
