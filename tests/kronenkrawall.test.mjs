import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {match,tick,act,result,quit} from '../app/games/kronenkrawall/engine.mjs'
import {createGame} from '../app/games/kronenkrawall/index.mjs'
import {pace,MAX,limits,modes,canAdvance,choices,milestones,unlocked,buildings,units,spells,tech} from '../app/public/kronenkrawall/rules.js'
import {entries,tips} from '../app/public/kronenkrawall/coach.js'
import {mission,recommend,portion,transit} from '../app/public/kronenkrawall/expedition.js'
import {approach,placement,threats,busySlots,covers} from '../app/public/kronenkrawall/defense.js'
const roster=n=>Array.from({length:n},(_,i)=>({id:'player-'+i,name:'Test '+i,online:true}))
const step=(g,dt)=>{const end=g.t+dt;while(!g.done&&g.t<end)tick(g)}
const march=(g,i,to)=>act(g,g.players[i],{cmd:'march',troops:g.players[i].reserve.slice(),to,edge:0,order:0})
function settle(g,players){
 for(const [j,k] of [2,1,3,4,0].entries()){
  for(const p of players){
   assert.equal(p.progress,j)
   const action=k?{cmd:'build',k,x:2+4*j,y:3}:{cmd:'train',k:0,n:5}
   assert.ok(act(g,p,action))
   assert.ok(!act(g,p,{...action,x:j+6}))
   assert.equal(p.progress,j)
  }
  const end=k?players[0].base.at(-1).until:players[0].queue[0].end
  assert.ok(end-g.t<=6)
  step(g,end-g.t)
  for(const p of players)assert.equal(p.progress,j+1)
 }
}
test('Guidance follows first island, delayed departure, battle, capture, recall and a first raid',()=>{
 const g=match(roster(2),{minutes:10,mode:'gold'}),p=g.players[0]
 g.settings=g.r
 assert.equal(recommend(g,null),null)
 assert.equal(recommend(g,p).action,'home')
 settle(g,[p])
 const {to,reason}=recommend(g,p)
 assert.equal(reason,'island')
 assert.equal(to,3)
 assert.ok(act(g,p,{cmd:'march',troops:p.reserve.slice(),order:0,edge:1,delay:5,to}))
 assert.equal(recommend(g,p).reason,'waiting')
 step(g,5)
 assert.equal(mission(g,p,to).state,'marching')
 step(g,transit(g))
 assert.equal(recommend(g,p).reason,'fighting')
 step(g,8)
 assert.equal(mission(g,p,to).state,'holding')
 assert.equal(recommend(g,p).action,'army')
 assert.ok(act(g,p,{cmd:'return',to}))
 assert.equal(recommend(g,p).reason,'returning')
 step(g,7)
 assert.equal(mission(g,p,to).state,'idle')
 assert.equal(g.sites[1].owner,p.i)
 p.reserve[0]=14
 assert.notEqual(recommend(g,p).to,1)
 step(g,10)
 assert.deepEqual(recommend(g,p),{action:'target',reason:'loot',to:1})
 assert.ok(march(g,0,1))
 assert.equal(recommend(g,p).reason,'marching')
 step(g,7)
 assert.equal(recommend(g,p).reason,'fighting')
})
test('Map advice avoids allies, busy islands, inactive players and protected keeps',()=>{
 for(const mode of Object.keys(modes)){
  const g=match(roster(4),{minutes:10,mode}),p=g.players[0]
  g.settings=g.r
  settle(g,[p])
  g.groups.push({to:5,i:2,start:g.t,eta:g.t+4,n:5})
  assert.notEqual(recommend(g,p).to,5)
  g.groups=[]
  p.reserve[0]=15;p.conquests=1
  g.t=60
  g.players[1].dnf=true;g.players[3].shield=90
  const suggestion=recommend(g,p)
  assert.ok(![0,1,3].includes(suggestion.to))
  if(['team','horde'].includes(mode))assert.notEqual(suggestion.to,2)
  if(['horde','siege'].includes(mode))assert.ok(suggestion.to==null||suggestion.to>=4)
  if(mode==='hill')assert.equal(suggestion.to,4)
  p.out=60
  assert.equal(recommend(g,p),null)
 }
})
test('Dispatch percentages leave a true reserve even with mixed single units',()=>{
 assert.deepEqual(portion([1,1,1,1],50),[1,0,1,0])
 assert.deepEqual(portion([5,0,2],50),[3,0,1])
 assert.deepEqual(portion([5,0,2],100),[5,0,2])
 assert.deepEqual(portion([5,0,2],0),[0,0,0])
})
test('A threat at home takes priority over an expedition and a parked guard can be recalled',()=>{
 const g=match(roster(2),{minutes:10,protect:0}),[p,other]=g.players
 g.settings=g.r
 settle(g,g.players)
 assert.ok(march(g,0,3))
 assert.equal(recommend(g,p).reason,'marching')
 assert.ok(march(g,1,0))
 assert.deepEqual(recommend(g,p),{action:'target',reason:'recall',to:3})
 assert.ok(act(g,p,{cmd:'return',to:3}))
 assert.equal(recommend(g,p).reason,'defend')
 assert.ok(act(g,other,{cmd:'return',to:0}))
 step(g,7)
 assert.equal(recommend(g,p).reason,'island')
 p.reserve[0]=18
 assert.ok(march(g,0,3))
 step(g,12)
 assert.equal(mission(g,p,3).state,'holding')
 assert.equal(recommend(g,p).reason,'recall')
})
test('Wall rows cost all segments, use one slot, rotate intact and cannot be moved under attack',()=>{
 const g=match(roster(2),{minutes:10,protect:0}),[p,other]=g.players
 settle(g,g.players)
 const row={cmd:'row',k:16,x:13,y:20,count:3,axis:0}
 assert.ok(!act(g,p,row))
 assert.ok(act(g,p,{cmd:'build',k:8,x:9,y:14}))
 step(g,3)
 const before=[p.gold,p.wood,p.base.length]
 for(const change of [{x:0},{y:13},{count:4},{axis:-1},{x:28},{x:3.5}])assert.ok(!act(g,p,{...row,...change}))
 assert.deepEqual([p.gold,p.wood,p.base.length],before)
 assert.ok(act(g,p,row))
 assert.equal(p.gold,before[0]-12)
 assert.equal(p.wood,before[1]-42)
 assert.equal(busySlots(p),1)
 const move={cmd:'move',k:16,fromX:13,fromY:20,fromAxis:0,x:7,y:13,axis:1,count:3}
 assert.ok(!act(g,p,move))
 step(g,3)
 assert.ok(approach(p,3).wall)
 assert.equal(busySlots(p),0)
 assert.ok(!act(g,p,{...move,x:13}))
 assert.ok(act(g,p,move))
 assert.ok(!approach(p,3).wall&&approach(p,0).wall)
 assert.ok(!act(g,p,move))
 assert.equal(p.stage,2)
 assert.ok(march(g,1,0))
 const [u]=threats(g,p)
 assert.equal(u.edge,0)
 assert.equal(u.i,other.i)
 assert.ok(!act(g,p,{...move,fromX:7,fromY:13,fromAxis:1,x:6}))
 assert.equal(placement(p,16,u,3).axis,1)
 assert.ok(approach(p,0).guns.length)
})
test('Defense ranges match target classes, mortar blind spot, flight, impacts and misses',()=>{
 const mortar={x:4,y:6,k:23,hp:300,l:1}
 assert.ok(!covers(mortar,{x:3,y:6}))
 assert.ok(covers(mortar,{x:0,y:6}))
 assert.ok(!covers(mortar,{x:0,y:6},true))
 assert.ok(covers({...mortar,k:8},{x:0,y:6},true))
 assert.ok(!covers({...mortar,k:21},{x:0,y:6}))
 const g=match(roster(2),{minutes:10,protect:0}),p=g.players[0]
 settle(g,g.players)
 p.base[0].hit=g.t+100
 p.base.push(mortar)
 const group=(id,k)=>({id,i:1,to:0,k,n:5,hp:5*units[k][5],x:0,y:6,eta:0,ice:g.t+30})
 const one=group(1,0),two=group(2,0),air=group(3,10)
 g.groups.push(one,two,air)
 tick(g)
 assert.equal(g.shells.length,1)
 assert.equal(one.hp,225)
 mortar.hp=0
 two.x=3
 step(g,1.25)
 assert.equal(g.shells.length,0)
 assert.equal(one.hp,205)
 assert.equal(two.hp,225)
 assert.equal(air.hp,units[10][5]*5)
})
test('Start at zero, learn each producer and train once before unlocking free play',()=>{
 for(const minutes of [10,60]){
  const g=match(roster(2),{minutes,wealth:.7,speed:.75}),p=g.players[0]
  step(g,5)
  assert.deepEqual([p.gold,p.wood,p.food,p.mana,p.progress],[0,0,0,0,0])
  assert.ok(!p.reserve.some(Boolean))
  const up={cmd:'up',x:13,y:13}
  assert.ok(!act(g,p,up)&&!act(g,p,{cmd:'skill'}))
  for(const k of [1,3,4,5,8,19])assert.ok(!act(g,p,{cmd:'build',k,x:2,y:2}))
  settle(g,[p])
  assert.equal(p.reserve[0],5)
  assert.ok(!act(g,p,{cmd:'skill'}))
  assert.ok(act(g,p,{cmd:'sell',x:2,y:3}))
  assert.equal(p.progress,5)
  step(g,60)
  const wood=p.wood
  assert.ok(act(g,p,{cmd:'build',k:2,x:2,y:3}))
  assert.equal(p.wood,wood-30)
  step(g,200)
  assert.ok(!act(g,p,up))
  assert.ok(act(g,p,{cmd:'build',k:8,x:4,y:8}))
  assert.ok(act(g,p,{cmd:'build',k:19,x:8,y:8}))
  step(g,50)
  assert.ok(act(g,p,up))
  step(g,p.base[0].until-g.t)
  assert.equal(p.age,2)
  assert.ok(act(g,p,{cmd:'skill'}))
 }
})
test('Different routes to the empire, no skips or duplicate credit, explanations in both languages',()=>{
 for(const [kind,defs] of Object.entries({build:buildings,unit:units,spell:spells,research:tech})){
  assert.equal(tips[kind].length,defs.length)
  const all=milestones.flatMap(row=>row[kind]??[]).sort((a,b)=>a-b)
  assert.deepEqual(all,defs.map((_,k)=>k).slice(kind==='build'?5:0))
  if(kind==='build'||kind==='unit')for(const row of milestones){
   for(const k of row[kind]??[])assert.equal(defs[k][kind==='build'?3:2],row.age)
  }
 }
 for(const magic of [true,false]){
  const g=match(roster(2),{minutes:10,magic,heroes:magic}),p=g.players[0]
  settle(g,[p])
  const up={cmd:'up',x:13,y:13},build=(k,slot)=>act(g,p,{cmd:'build',k,x:[2,7,18,22,26][slot%5],y:7+Math.floor(slot/5)*7})
  const cast=k=>act(g,p,{cmd:'spell',k,x:6,y:6,to:0})
  for(let i=0;i<milestones.length;i++){
   assert.equal(p.stage,i)
   assert.equal(p.age,milestones[i].age)
   p.gold=p.wood=1200
   for(const e of entries(i,p,g.r)){
    assert.ok(e.tip.split('|').length===2)
    if(!magic)assert.ok(!['hero','spell'].includes(e.kind))
   }
   if(i===0){
    assert.deepEqual(choices(p),[8,19])
    assert.ok(!build(5,2)&&!build(12,2))
   }
   if(i===1){
    const k=magic?8:19
    assert.ok(build(k,12))
    step(g,3)
    assert.equal(p.stage,i)
    assert.ok(act(g,p,{cmd:'sell',x:2,y:7}))
    assert.ok(unlocked(p,'unit',2))
    assert.ok(!choices(p).includes(k))
   }
   if(i===3){
    p.mana=100
    assert.ok(!cast(0)&&!cast(5))
    assert.equal(cast(1),magic)
    assert.equal(act(g,p,{cmd:'skill'}),magic)
   }
   if(i===4&&magic){
    assert.ok(act(g,p,{cmd:'research',k:0}))
    assert.ok(!act(g,p,{cmd:'research',k:1}))
   }
   if(i===11){
    assert.ok(!canAdvance(p)&&build(13,i))
    assert.ok(unlocked(p,'unit',11))
    step(g,25)
    assert.equal(p.stage,11)
    assert.ok(p.wonder>0)
    break
   }
   if(canAdvance(p)){
    assert.ok(act(g,p,up))
    assert.equal(p.stage,i)
    step(g,p.base[0].until-g.t)
   }else{
    assert.ok(!act(g,p,up))
    const k=choices(p).at(magic?0:-1)
    assert.ok(build(k,i))
    assert.equal(p.stage,i)
    step(g,p.base.at(-1).until-g.t)
   }
  }
 }
})
test('Even with supplies, orders cannot skip the opening or collect first deliveries twice',()=>{
 const g=match(roster(2),{minutes:10}),p=g.players[0]
 assert.ok(act(g,p,{cmd:'build',k:2,x:1,y:1}))
 step(g,3)
 assert.ok(p.wood>=g.speed.stock&&p.gold===0&&p.food===0)
 assert.ok(act(g,p,{cmd:'build',k:1,x:1,y:4}))
 step(g,3)
 assert.ok(p.gold>=g.speed.stock&&p.food===0)
 for(const cmd of [{cmd:'up',x:13,y:13},{cmd:'sell',x:1,y:1},{cmd:'build',k:4,x:2,y:2},{cmd:'build',k:2,x:9,y:2}]){
  assert.ok(!act(g,p,cmd))
 }
 assert.ok(act(g,p,{cmd:'build',k:3,x:5,y:4}))
 step(g,3)
 assert.ok(p.food>=g.speed.bread)
 assert.ok(act(g,p,{cmd:'build',k:4,x:5,y:1}))
 step(g,3)
 assert.ok(!act(g,p,{cmd:'train',k:0,n:1}))
 assert.ok(act(g,p,{cmd:'train',k:0,n:5}))
 step(g,5)
 const before=p.wood
 assert.ok(act(g,p,{cmd:'build',k:2,x:9,y:2}))
 step(g,3)
 assert.ok(p.wood<before+100)
})
test('Every mode starts with a single keep and bots complete the same milestones',()=>{
 for(const mode of Object.keys(modes))for(const minutes of [10,60]){
  const g=match(roster(MAX).map((p,i)=>({...p,bot:i%4})),{mode,minutes,wealth:.7,speed:.75})
  for(const p of g.players){
   assert.equal(p.age,1)
   assert.deepEqual(p.base.map(b=>b.k),[0])
   assert.equal(p.progress,0)
  }
  step(g,40)
  for(const p of g.players){
   assert.equal(p.progress,5)
   assert.deepEqual(p.base.slice(0,5).map(b=>b.k),[0,2,1,3,4])
  }
 }
})

test('Bounded 2–12 seats, scaled progression and exact end at 10, 30 and 60 minutes',()=>{
 assert.throws(()=>match(roster(13)))
 assert.throws(()=>match(roster(1)))
 const short=pace({minutes:10,speed:1,protect:1,wealth:1}),long=pace({minutes:60,speed:1,protect:1,wealth:1})
 for(const k of ['train','travel','time','build','cap','peace'])assert.ok(short[k]<long[k])
 for(const minutes of [10,30,60]){
  const g=match(roster(MAX).map((p,i)=>({...p,bot:i%4})),{minutes})
  step(g,g.speed.time-.25)
  assert.ok(!g.done)
  tick(g)
  assert.ok(g.done)
  assert.equal(g.t,60*minutes)
  assert.deepEqual(g.history[0].ages,Array(MAX).fill(1))
  assert.deepEqual(g.history.at(-1).ages,g.players.map(p=>p.age))
  const mid=g.history[Math.floor(g.history.length/2)]
  assert.ok(mid.ages.every(age=>age>=2&&age<5))
  assert.ok(g.players.filter(p=>p.age===5).length>=9)
  assert.ok(g.players.some(p=>p.kills&&p.conquests&&p.attacks))
  assert.ok(g.players.every(p=>p.rank>=1&&p.rank<=12&&Number.isFinite(p.gold)))
  assert.ok(g.groups.every(u=>Number.isFinite(u.x+u.y)&&u.n>0))
 }
})
test('Concurrent build slots, limits, payment, tech and group training',()=>{
 const g=match(roster(2),{minutes:10}),p=g.players[0]
 const build=(k,x)=>act(g,p,{cmd:'build',k,x,y:8})
 for(const x of [-1,28,null,{},2.1])assert.equal(build(2,x),false)
 settle(g,[p])
 assert.ok(build(8,4))
 step(g,3)
 assert.ok(build(5,8))
 step(g,16)
 assert.ok(act(g,p,{cmd:'up',x:13,y:13}))
 step(g,25)
 assert.ok(build(19,16)&&build(12,21))
 assert.ok(!build(19,16)&&!build(8,3))
 assert.equal(limits(p,g.speed).cap,24)
 step(g,3)
 assert.equal(limits(p,g.speed).cap,31)
 assert.ok(act(g,p,{cmd:'research',k:0}))
 assert.equal(p.tech[0],1)
 assert.ok(!act(g,p,{cmd:'train',k:11,n:1}))
 assert.ok(act(g,p,{cmd:'train',k:0,n:5}))
 step(g,5)
 assert.equal(p.reserve[0],10)
 const cash=p.gold
 assert.ok(!act(g,p,{cmd:'march',troops:p.reserve.map(()=>1),to:1,edge:0,order:0}))
 assert.equal(p.gold,cash)
})
test('Shared site, competing garrisons, protected homes, return march and reconstruction',()=>{
 const g=match(roster(3),{minutes:10}),[a,b,c]=g.players
 settle(g,g.players)
 for(const p of g.players)p.reserve[0]=14
 assert.ok(!march(g,0,1))
 assert.ok(march(g,0,4))
 step(g,14)
 assert.equal(g.sites[1].owner,0)
 assert.ok(act(g,a,{cmd:'return',to:4}))
 step(g,8)
 assert.ok(a.reserve[0]>0)
 assert.ok(march(g,1,3)&&march(g,2,3))
 step(g,30)
 assert.ok(b.kills+c.kills>0)
 a.reserve[11]=40
 assert.ok(march(g,0,1))
 step(g,16)
 assert.ok(b.losses>0)
 assert.ok(b.shield>g.t)
 step(g,10)
 assert.ok(b.base[0].hp>0&&!b.out)
 assert.ok(!march(g,2,1))
})
test('DNF without podium, team ties, bot gaps and defeat in co-op',()=>{
 const g=match(roster(4),{mode:'team'})
 g.players[2].glory=50
 step(g,1)
 assert.deepEqual(result(g).places,[['player-0','player-2'],[],['player-1','player-3']])
 const h=match(roster(3))
 h.players[1].bot=0;h.players[1].glory=4;quit(h,h.players[2]);step(h,1)
 assert.deepEqual(result(h),{participants:['player-0','player-2'],places:[[],['player-0']],dnfIds:['player-2']})
 const coop=match(roster(2),{mode:'horde'})
 coop.players.forEach(p=>p.out=1);tick(coop)
 assert.deepEqual(result(coop).places,[])
})
class Socket extends EventEmitter{
 readyState=1
 send(data){const m=JSON.parse(data);this[m.type]=m.state??m}
 post(m){this.emit('message',JSON.stringify({round:this.state?.round??0,...m}))}
 close(code){this.code=code;this.readyState=3;this.emit('close')}
}
test('Real room lifecycle with bots, host change, spectator, reconnect, duplicate inputs, ceremony and rematch',async t=>{
 let time=0,results=[],starts=0,approve
 const users=roster(13),host={...users[0]},view=new Socket()
 const room=createGame({host,clock:()=>time,broadcastView:data=>view.send(data),beforeStart:(ws,start)=>approve=start,
  onStart:()=>starts++,onResult:r=>results.push(r)})
 t.after(()=>room.close())
 const enter=i=>{const ws=new Socket();room.connect(ws,users[i]);return ws}
 const a=enter(0),b=enter(1)
 b.post({type:'settings',minutes:10});assert.equal(a.state.settings.minutes,30)
 a.post({type:'settings',minutes:10});a.post({type:'settings',minutes:9})
 assert.equal(a.state.settings.minutes,10)
 a.post({type:'bot',action:'add'})
 a.post({type:'bot',action:'level',id:a.state.players.at(-1).id,level:2})
 a.post({type:'bot',action:'level',id:a.state.players.at(-1).id,level:3})
 a.post({type:'bot',action:'fill'});a.post({type:'bot',action:'add'})
 assert.equal(a.state.players.length,MAX);assert.equal(a.state.players.at(-1).bot,2)
 const c=enter(2)
 assert.equal(a.state.players.length,MAX)
 room.watch(view,users[12]);view.post({type:'start'})
 assert.equal(starts,0)
 a.post({type:'start'});a.post({type:'settings',theme:2});approve()
 assert.equal(starts,0)
 Object.assign(host,users[1]);room.updateUser(host)
 b.post({type:'start'});approve()
 assert.equal(starts,1)
 assert.equal(view.state.phase,'running')
 assert.equal(enter(12).code,4004)
 time=3001
 for(const x of [1,2])a.post({type:'action',cmd:'build',k:2,x,y:1,seq:1})
 a.close()
 const back=enter(0)
 assert.equal(back.welcome.seq,1)
 assert.equal(back.state.players[0].base.filter(v=>v[2]===1).length,1)
 c.post({type:'action',cmd:'train',n:1,k:0,round:0,seq:1})
 room.leave(users[2])
 time=603001
 await new Promise(resolve=>setTimeout(resolve,350))
 assert.equal(results.length,1);assert.deepEqual(results[0].dnfIds,[users[2].id])
 assert.equal(view.state.phase,'finished')
 assert.equal(b.state.report.round,1)
 b.post({type:'skipReport'});b.post({type:'finishReport',step:0})
 b.post({type:'start'});approve()
 assert.equal(starts,2)
 assert.equal(back.state.round,2)
 assert.equal(back.state.players[0].progress,0)
 assert.equal(results.length,1)
})
test('Human capacity stays at 12 including the host',t=>{
 const users=roster(13),room=createGame({host:users[0]})
 t.after(()=>room.close())
 for(const [i,user] of users.entries()){
  const ws=new Socket()
  room.connect(ws,user)
  assert.equal(ws.code,i===12?4004:undefined)
 }
 assert.equal(room.status().playerIds.length,12)
})
