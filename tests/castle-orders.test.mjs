import {FieldBattle} from './castle-fixture.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults,distance,mana,castRange} from '../app/public/castle/rules.js'
import {healthColor,context} from '../app/public/castle/selection.js'
import {orderRoute} from '../app/public/castle/field.js'
import {AttackWarnings} from '../app/public/castle/combat.js'
import {updateAlerts,dangerEdges} from '../app/public/castle/feedback.js'

function game(k=0){
 const b=new FieldBattle({...defaults,wait:90,mode:2},[k,0,1].map((k,slot)=>({slot,id:'u'+slot,team:slot<2?1:2,k})))
 const t=b.team('u0'),[h,ally]=t.heroes
 Object.assign(h,{x:800,y:800})
 Object.assign(ally,{x:1180,y:800,hold:true})
 function step(n){for(let i=0;i<n;i++)b.step()}
 const mob=(x,extra)=>Object.assign(b.spawn(t,0),{k:0,skin:0,role:'grunt',x,y:800,hp:500,max:500,stun:90,...extra})
 return {b,t,h,ally,step,mob,send:(type,data)=>b.command(h.id,{type,...data})}
}

test('Zielkreise folgen den Zwischenbildern von Gegner und Begleitziel',()=>{
 const h={target:5,orders:[{follow:2},{goal:{x:350,y:400}}]}
 const t={mobs:[{id:5,x:140,y:220}],heroes:[{id:2,x:100,y:180}]}
 const prev=new Map([[5,{x:120,y:180}],[2,{x:140,y:200}]])
 for(const f of [0,.25,.5,.75,1]){
  assert.deepEqual(orderRoute(h,t,prev,f),[
   {x:120+20*f,y:180+40*f,attack:true},
   {x:140-40*f,y:200-20*f},{x:350,y:400,attack:undefined}
  ])
 }
 t.mobs=[]
 assert.equal(orderRoute(h,t,prev,.5).length,2)
})
test('Patrouille kehrt um, kämpft und setzt ihren Weg fort',()=>{
 const {h,t,step,mob,send}=game()
 send('patrol',{x:990,y:800})
 assert.deepEqual(orderRoute(h,t).map(a=>a.x),[990,800])
 const m=mob(834,{hp:10})
 step(5)
 assert.equal(m.hp,0)
 step(14)
 assert.equal(h.goal.x,800)
 step(15)
 assert.equal(h.goal.x,990)
 send('stop')
 assert.equal(h.patrol,null)
 const x=h.x
 step(15)
 assert.equal(h.x,x)
})
test('Angehängte Patrouille nimmt den tatsächlichen Startpunkt und blockiert die Baufolge nicht',()=>{
 const {h,send,step}=game()
 send('move',{x:850,y:800})
 send('patrol',{x:1020,y:800,append:true})
 step(6)
 assert.equal(h.patrol.x,850)
 send('build',{x:740,y:740,i:0,append:true})
 step(100)
 assert.equal(h.patrol,null)
 assert.equal(h.record.built,1)
 assert.equal(h.gold,370)
})
test('Begleitschutz bleibt im Team, kämpft vor Ort und löst sich beim Tod des Ziels',()=>{
 const {h,t,ally,send,step,mob,b}=game()
 assert.equal(context({kind:'heroes',id:ally.id},true,t,b.map),'follow')
 for(const i of [h.id,'u2','unknown'])assert.ok(send('follow',{i}))
 assert.equal(send('follow',{i:ally.id}),undefined)
 step(33)
 assert.ok(distance(h,ally)<=72)
 const m=mob(h.x-34)
 step(5)
 assert.ok(m.hp<500)
 ally.dead=15;ally.hp=0
 step(5)
 assert.equal(h.follow,null)
})
test('Fernzauber läuft in Reichweite, lässt sich vor dem Wirken abbrechen und kostet erst beim Zaubern Mana',()=>{
 const {h,t,send,step}=game(1)
 h.skills[0]=1
 const goal={i:0,x:1410,y:800},mp=h.mp
 send('cast',goal)
 step(4)
 assert.ok(h.x>800)
 assert.equal(h.castOrder,0)
 assert.equal(h.cd[0],0)
 assert.equal(h.mp,mp)
 send('stop')
 step(20)
 assert.equal(h.record.casts,0)
 assert.equal(h.castOrder,null)
 send('cast',goal)
 for(let i=0;i<55&&!h.cd[0];i++)step(1)
 assert.ok(h.cd[0]>0)
 assert.ok(distance(h,goal)<=castRange(h))
 assert.equal(h.mp,mp-mana[0])
 assert.equal(h.record.casts,1)
 assert.equal(t.missiles.length,1)
 assert.equal(h.goal,null)
})
test('Umschalt reiht einen Zielzauber nach dem Laufbefehl ein',()=>{
 const {send,h,step}=game(1)
 h.skills[0]=1
 send('move',{x:990,y:800})
 send('cast',{i:0,x:820,y:800,append:true})
 step(2)
 assert.equal(h.record.casts,0)
 step(20)
 assert.equal(h.x,990)
 assert.equal(h.record.casts,1)
})
test('Wiederbelebung zählt volle zehn Sekunden ab Ankunft und verbraucht erst dann einen Kristall',()=>{
 const {send,ally,h,t,step}=game()
 ally.hp=0;ally.dead=60;t.crystals=1
 send('revive',{i:ally.id})
 step(5)
 assert.equal(h.channel.time,10)
 for(let i=0;i<45&&h.channel?.approach;i++)step(1)
 assert.equal(h.channel.time,9.9)
 assert.ok(distance(h,ally)<=85)
 step(98)
 assert.equal(t.crystals,1)
 step(1)
 assert.equal(t.crystals,0)
 assert.equal(ally.dead,0)
})
test('Luftziel vor Bodenziel, bis zu neuem Einzelbefehl oder Zielverlust',()=>{
 const {send,h,mob,step}=game(4)
 const ground=mob(860),air=mob(970,{k:4,role:'air'})
 step(1)
 assert.equal(h.autoTarget,air.id)
 send('attack',{i:ground.id})
 step(1)
 assert.equal(h.target,ground.id)
})
test('Teamzeichen sind begrenzt, verfallen nach fünf Sekunden und überschreiben keine Aufträge',()=>{
 const {b,t,h,send,step}=game()
 send('patrol',{x:960,y:800})
 send('ping',{x:-5,y:1})
 assert.equal(b.snapshot(t).team.signals.length,0)
 send('ping',{x:230,y:110})
 send('ping',{x:800,y:800})
 assert.equal(b.snapshot(t).team.signals[0].x,230)
 assert.equal(b.snapshot(b.team('u2')).team.signals.length,0)
 step(5)
 send('ping',{x:123,y:456})
 assert.deepEqual(b.snapshot(t).team.signals,[{x:123,y:456,tick:5,slot:0}])
 step(50)
 assert.equal(b.snapshot(t).team.signals.length,0)
 assert.ok(h.patrol)
})
test('Alarm unterscheidet tödliche Treffer, globale Pause und lokale Ruhezeit',()=>{
 const {t,h,b}=game()
 const warnings=new AttackWarnings(),end=b.map.end
 const prev=structuredClone(b.snapshot(t).team)
 h.hp-=10
 assert.equal(warnings.update(prev,t,h,end,1),'hhelp1')
 t.hp-=22
 assert.equal(warnings.update(prev,t,h,end,27),undefined)
 assert.equal(warnings.update(prev,t,h,end,161),'hhelp2')
 h.hp=0
 assert.equal(warnings.update(prev,{...t,hp:prev.hp},h,end,500),undefined)
 const alerts=new Map()
 updateAlerts(alerts,prev,t,5)
 assert.ok(alerts.has(null)&&alerts.has(h.id))
 updateAlerts(alerts,t,t,21)
 assert.deepEqual([...alerts.keys()],[null])
 updateAlerts(alerts,t,t,35)
 assert.equal(alerts.size,0)
 assert.deepEqual([75,74,50,49].map(v=>healthColor(v,100)),['#61c754','#ffcd45','#ffcd45','#ed4b31'])
})

test('Burgalarm pulsiert nur an den zum verdeckten Schloss weisenden Rändern',()=>{
 const view={left:300,top:200,w:800,h:600}
 assert.deepEqual(dangerEdges(view,{x:750,y:490}),[])
 assert.deepEqual(dangerEdges(view,{x:220,y:490}),[])
 assert.deepEqual(dangerEdges(view,{x:0,y:0}),[3,0])
 assert.deepEqual(dangerEdges(view,{x:1500,y:1050}),[1,2])
 assert.deepEqual(dangerEdges(view,{x:800,y:1050}),[2])
})
