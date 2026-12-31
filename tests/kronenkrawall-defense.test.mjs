import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick} from '../app/games/kronenkrawall/engine.mjs'
import {units,health} from '../app/public/kronenkrawall/rules.js'
import {covers,weaponInfo} from '../app/public/kronenkrawall/defense.js'

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' vs '+expected)
function rangeTest(k,l,minutes=10){
 const g=match([{id:'defender'},{id:'attacker'}],{minutes,events:false,heroes:false})
 const gun={x:4,y:4,k,l,hp:health(k,l)}
 g.players[0].base.push(gun)
 const add=(d,kind=0)=>{
  const u={id:++g.uid,i:1,to:0,k:kind,n:100,hp:100*units[kind][5],x:4+d,y:4,eta:0,ice:60}
  g.groups.push(u)
  return u
 }
 return {g,gun,add,until:t=>{while(g.t<t)tick(g)}}
}

// Independent expectations from the ZIP's normal-mode level rows.
for(const [k,max,interval,hits,air] of [
 [8,10,.5,[5.5,7.5,9.5],false],
 [9,9,.8,[5.6,8,10.4],false],
 [15,11,1.5,[225,262.5,289.5],false],
 [21,10,1,[80,110,140],true],
 [23,11,5,[20,25,30],false]
])for(const l of [1,2,3])test('Defense '+k+' level '+l+' fires at maximum range, with native cadence and damage',()=>{
 const {g,gun,add,until}=rangeTest(k,l,[10,30,60][l-1])
 const u=add(max,air?11:0),hp=u.hp
 assert.ok(covers(gun,u,air))
 assert.equal(covers(gun,u,!air),k===8||k===15)
 u.x+=.001
 assert.ok(!covers(gun,u,air))
 until(1)
 assert.equal(gun.fired,undefined)
 u.x=4+max
 const shots=[]
 while(shots.length<3&&g.t<15){
  tick(g)
  if(gun.fired!=null&&gun.fired!==shots.at(-1))shots.push(gun.fired)
 }
 assert.equal(shots.length,3)
 close(shots[0],1.05+(k===15?.75:k===8?5/24:0))
 close(shots[1]-shots[0],interval)
 close(shots[2]-shots[1],interval)
 if(k===23)until(shots[2]+max/5)
 const bonus=k===15?[.11,.12,.13][l-1]*units[0][5]:0
 close(hp-u.hp,3*(hits[l-1]+bonus))
})

test('Monolith charges anew after a freeze and Rage only boosts the flat hit',()=>{
 const {gun,add,until}=rangeTest(15,1)
 const u=add(5),v=add(5.1)
 u.stats={max:5000};u.n=1;u.hp=3000
 gun.fury=9;gun.rageDamage=.5
 until(.5)
 gun.ice=.9
 until(1.5)
 assert.equal(u.hp,3000)
 until(1.75)
 close(u.hp,3000-225*1.5-550)
 assert.equal(u.ice,60)
 assert.equal(v.hp,4500)
})

test('Empty keeps have no autonomous damage, stationed troops still defend',()=>{
 const {g,gun,add,until}=rangeTest(9,1)
 gun.hp=0
 const u=add(9)
 until(2)
 assert.equal(u.hp,4500)
 g.players[0].reserve[0]=1
 until(3)
 assert.ok(u.hp<4500)
})

test('Mortar has a four-tile blind spot and a 1.5-tile ground blast at the locked location',()=>{
 const {g,gun,add,until}=rangeTest(23,1)
 const u=add(3.999),v=add(5.5),miss=add(5.501),air=add(4,10)
 assert.ok(!covers(gun,u))
 u.x=8
 until(.25)
 close(g.shells[0].end-g.shells[0].start,.8)
 until(1)
 assert.deepEqual([u.hp,v.hp,miss.hp,air.hp],[4480,4480,4500,100*units[10][5]])
 assert.equal(weaponInfo(gun,s=>s.split('|')[0])[0][1],'4–11 Felder')
})

for(const l of [1,2,3])test('Bomb level '+l+' triggers at 1.5 tiles and explodes at the trap after 1.5 seconds',()=>{
 const {gun,add,until}=rangeTest(18,l)
 const runner=add(1.501),edge=add(3),air=add(.5,11)
 until(.25)
 assert.ok(gun.hp)
 runner.x=5.5
 until(.5)
 assert.ok(gun.repair)
 runner.x=7.001
 until(1.75)
 assert.equal(edge.hp,4500)
 until(2)
 assert.equal(edge.hp,4500-[20,24,29][l-1])
 assert.equal(runner.hp,4500)
 assert.equal(air.hp,100*units[11][5])
})
