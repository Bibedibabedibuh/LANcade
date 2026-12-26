import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,spawnTimes} from '../app/games/castle/battle.mjs'
import {defaults,mapTitle,settings,waveSize,waveTicks} from '../app/public/castle/rules.js'
import {cellId,cellCenter,inField} from '../app/public/castle/labyrinth.js'

function game(layout=8){
 return new Battle({...defaults,layout,mode:0,gate:1,fog:0,wait:90,base:99999},[{id:'p',k:5,slot:0,team:1}])
}

test('Portal · selbst unter Dauerlast wird jeder Auftrag vor der nächsten Gruppe genau einmal ausgeführt',()=>{
 const b=game(),t=b.teams[0]
 // Dense battlefield throughout, including when a new group arrives.
 t.mobs=Array(260).fill({})
 const received=[]
 b.spawn=(_,j,source,titan,job)=>received.push([job?.wave??b.wave,j])
 // Cover the entire ramp and two complete post-cap Titan cycles, with
 // maximum random batch sizes. The fastest schedule allows 25 ticks per
 // group, i.e. six releases every four ticks even without arrival credit.
 for(const level of [0,1,2])for(let w=1;w<=200;w++){
  b.wave=w
  const times=spawnTimes(waveSize(w,level),()=>.99999,w)
  let i=0
  received.length=0
  for(let tick=0;tick<waveTicks;tick++,b.tick++){
   if(times[i]===tick)assert.equal(t.portalQueue.waiting.length,0)
   while(times[i]===tick)b.arrival(t,i++)
   b.drain(t)
  }
  assert.equal(t.portalQueue.waiting.length,0)
  assert.deepEqual(received,times.map((_,j)=>[w,j]))
 }
})

test('Portal · Schutz des Druiden auf einer Wache läuft aus',()=>{
 for(const legend of [false,true]){
  const b=game(),t=b.teams[0],h=t.heroes[0]
  const p={owner:h.id,id:++t.serial,k:0,hp:40,max:260,x:h.x+40,y:h.y,shot:0,royal:true}
  t.pets.push(p)
  t.fields.push({kind:'tree',owner:h.id,age:1,power:1,x:p.x,y:p.y,r:80,time:1,saved:[],ult:0,legend})
  b.step()
  b.strike(t,{},p,260)
  assert.equal(p.hp,40)
  for(let i=1;i<(legend?40:20);i++)b.step()
  assert.equal(p.guard,0)
  b.strike(t,{},p,260)
  assert.equal(p.hp,0)
 }
})

test('Frostgeflecht · nach der Kreuzung bleibt der Ausgang der eigenen Spur das Ziel',()=>{
 const b=game(12),t=b.teams[0],nav=t.nav
 for(const [path,line] of nav.map.paths.entries()){
  for(const junction of nav.crossings){
   const next=line.indexOf(junction)
   const m=Object.assign(b.spawn(t,1),{path,next,x:junction.x+(path?85:-85),y:junction.y+55})
   nav.begin()
   nav.march(m,line,60)
   assert.equal(m.next,next+1)
   assert.equal(m.path,path)
   t.mobs.length=0
  }
 }
})

const at=(x,y)=>cellCenter(x+26*y)
for(const layout of settings.layout[1])test(mapTitle(layout)+' · beide Portale leeren auch nach 220 eng aufeinanderfolgenden Gegnern',()=>{
 const b=game(layout),t=b.teams[0],nav=t.nav,f=nav.map.field
 t.heroes[0].dead=9000;b.wave=30
 // Force alternate one-plot gaps. Mix bosses and fast followers.
 if(f)for(let j=0;j<(layout===13?3:6);j++){
  const y=f.top+3+j*(layout===13?5:6),gap=f.left+(j*11+42)%(f.right-f.left+1)
  for(let x=f.left;x<=f.right;x++)if(x!==gap)t.buildings.push({k:0,...at(x,y)})
 }
 for(let tick=0;tick<6000;tick++){
  nav.begin()
  if(tick<660&&tick%3===0){
   const m=b.spawn(t,tick/3,null,tick%45===0?0:null)
   m.spell=99999
   if(m.boss)m.speed=38
   else if(tick%2)m.speed*=1.5
  }
  for(const m of t.mobs){
   b.monster(t,m)
   if(inField(f,m))assert.ok(nav.cost[cellId(m)]>0)
  }
  t.mobs=t.mobs.filter(m=>m.hp>0)
  if(tick>=660&&!t.mobs.length)break
 }
 assert.equal(t.breaches,220)
 assert.equal(t.mobs.length,0)
})
