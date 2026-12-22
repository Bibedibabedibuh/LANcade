import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,spawnTimes} from '../app/games/castle/battle.mjs'
import {defaults,waveTicks,waveSize,waveFor,shopRadius,upgradeBenefits,attackInterval,defense,manaRegen,recovery} from '../app/public/castle/rules.js'
import {forecast} from '../app/public/castle/weather.js'
import {unitSize} from '../app/public/castle/selection.js'

const start=(config={})=>new Battle({...defaults,wait:5,...config},[{id:'a',slot:0,k:0,team:1}])
test('Alle Portale wechseln ohne Leerpause auf denselben neuen Gegnertyp. Alte Gegner marschieren weiter',()=>{
 const b=start({waves:3,boss:2}),t=b.teams[0],arrivals=[]
 const spawn=b.spawn.bind(b)
 b.spawn=(team,j,source)=>{
  const m=spawn(team,j,source)
  arrivals.push({tick:b.tick,w:b.wave,role:m.role,skin:m.skin,path:m.path,boss:m.boss})
  if(!j&&b.wave===1)m.stun=300
  return m
 }
 for(let i=0;i<50+waveTicks*3;i++){
  b.step()
  if(b.wave)assert.equal(b.pause,0)
  if(b.tick===50+waveTicks){
   assert.equal(b.wave,2)
   assert.ok(t.mobs.some(m=>m.skin===waveFor(1)[3]))
   assert.equal(b.snapshot(t).waveLeft,50)
  }
  // Keep the first scout alive but clear everything else immediately.
  t.mobs=t.mobs.filter(m=>m.stun>0)
 }
 for(let w=1;w<=3;w++){
  const group=arrivals.filter(m=>m.w===w)
  const base=waveSize(w,defaults.difficulty)
  assert.ok(group.length>base&&group.length<=base*1.2)
  for(let i=0;i<10;i++)assert.ok(group.some(m=>m.tick===group[0].tick+i*50))
  assert.equal(group[0].tick,50+(w-1)*waveTicks)
  assert.equal(new Set(group.map(m=>m.path)).size,b.map.paths.length)
  assert.ok(group.every(m=>m.role===waveFor(w)[2]&&m.skin===waveFor(w)[3]))
  assert.equal(group.filter(m=>m.boss).length,w===2?1:0)
 }
 assert.ok(arrivals.slice(1).every((a,i)=>a.tick-arrivals[i].tick<=50))
 assert.equal(b.winners,null)
 t.mobs.length=0
 b.step()
 assert.deepEqual(b.winners,[1])
})
test('Zehn geschlossene Gruppen treffen im Abstand von fünf Sekunden ein',()=>{
 for(let n=15;n<=54;n++)for(const r of [0,.5,.999]){
  const times=spawnTimes(n,()=>r)
  assert.equal(times.length,n+1+Math.floor(r*Math.floor(n*.2)))
  assert.deepEqual([...new Set(times)],Array.from({length:10},(_,i)=>50*i))
  assert.ok(times[0]===0&&times.at(-1)<waveTicks)
 }
})

test('Alle 100 Wellen bleiben innerhalb einer Welle einheitlich und wechseln an jeder Grenze',()=>{
 const b=start({waves:100}),t=b.teams[0]
 for(let w=1;w<=100;w++){
  b.wave=w
  const first=b.spawn(t,0)
  if(w>1)assert.notEqual(first.skin,waveFor(w-1)[3])
  for(let j=1;j<12;j++){
   const m=b.spawn(t,j)
   assert.deepEqual([m.skin,m.k,m.role],[first.skin,first.k,first.role])
  }
  t.mobs=[]
 }
})

test('Nur am fertigen Händler lassen sich Ausrüstung und Verbrauchsgüter kaufen',()=>{
 const b=start(),t=b.teams[0],h=t.heroes[0]
 const shop={k:15,owner:h.id,id:1,x:h.x+shopRadius+1,y:h.y,level:1}
 t.buildings.push(shop)
 const buy=type=>b.command(h.id,{type,b:1,i:0})
 for(const type of ['buy','equip'])assert.match(buy(type),/Händler/)
 assert.equal(h.gold,460)
 shop.x--
 assert.equal(buy('buy'),undefined)
 assert.match(buy('equip'),/Inventar voll/)
 h.level=4
 assert.equal(buy('equip'),undefined)
 assert.equal(h.bag[0],0)
 assert.equal(h.bag[1],9)
})

test('Ausbauvorschau und Heldenwerte rechnen mit Auren, Forschung und Ausrüstung',()=>{
 const b=start(),t=b.teams[0],h=t.heroes[0]
 const benefits=k=>upgradeBenefits({...h,owner:h.id,k,level:1},t,b.c)
 assert.deepEqual(benefits(0),['Schaden 22 → 36','Reichweite 220 → 230'])
 assert.deepEqual(benefits(7),['Gold/s 2 → 3'])
 assert.deepEqual(benefits(8),['Sichtweite 380 → 397'])
 t.tech[3]=t.tech[4]=true
 for(const k of [10,11,12])t.buildings.push({x:h.x,y:h.y,k,level:2})
 assert.deepEqual(benefits(0),['Schaden 36 → 58','Reichweite 264 → 274'])
 assert.equal(defense(h,t),.18)
 assert.equal(manaRegen(h,t),10.5)
 t.night=5
 assert.equal(manaRegen(h,t),0)
 h.beat=5;h.bag[2]=16
 assert.equal(attackInterval(h),.5)
 assert.equal(recovery(h,0),4)
})

test('Wetterwechsel sind für alle Clients gleich. Schnee bleibt auf den Frostpass beschränkt',()=>{
 for(let land=0;land<6;land++){
  for(let w=1;w<=10;w++){
   const f=forecast(land,w)
   assert.deepEqual(f,forecast(land,w))
   assert.notDeepEqual(f,forecast(land,w+1))
   if(f.kind==='snow')assert.equal(land,1)
  }
 }
 assert.deepEqual([unitSize({},0),unitSize({},1),unitSize({boss:true},1)],[25.5,24,51])
})
