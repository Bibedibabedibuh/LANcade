import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {match,tick,input,view,reset} from '../app/games/triggerfriends/game.mjs'
import {createGame} from '../app/games/triggerfriends/index.mjs'
import {pressure,waveAt,waveSize,horde} from '../app/games/triggerfriends/survival.mjs'
import {survivalRules} from '../app/public/triggerfriends/modes.js'
import {dist,fits,sees,RATE} from '../app/public/triggerfriends/rules.js'

const roster=n=>Array.from({length:n},(_,i)=>({id:'u'+i,name:'Tier '+i,avatar:i,online:true}))
function game(n,settings){
  const s=match(roster(n),30,0,0,settings)
  s.t=0
  return s
}
function place(p,x,y=1.1){Object.assign(p,{x,y,a:0});reset(p)}
function trap(s,owner,p){
  p.hp=20
  s.traps.push({owner,x:p.x,y:p.y,armed:0,end:s.t+100,k:7,id:++s.serial})
}
function run(s,n){for(let i=0;i<n&&s.phase==='play';i++)tick(s)}

test('Deathmatch und Last Tail Standing · Leicht lässt Zeit für Gegenwehr',()=>{
  for(const mode of [0,1]){
    const seats=roster(2)
    seats[1].level=0
    const s=match(seats,42,0,0,{mode}),[human,bot]=s.players
    s.t=0;s.blocks=[];s.map.doors=[]
    place(human,10,10)
    place(bot,15,10)
    bot.a=Math.PI
    bot.bag.push({k:2,ammo:24,stock:48,heat:0,ready:0})
    bot.slotGun=1
    const shots=[]
    for(let i=0;i<100;i++){
      // Keep the strafing bot inside the same firing lane for the entire burst.
      bot.x=15;bot.y=10
      tick(s)
      if(bot.lastShot===s.t)shots.push(s.t)
    }
    assert.equal(shots[0],49)
    assert.equal(shots[2]-shots[1],34)
  }
})

test('Team Deathmatch summiert Abschüsse und vergibt geteilte Plätze',()=>{
  const s=game(4,{teams:1,goal:2}),[a,b,c,d]=s.players
  trap(s,a,b);tick(s)
  assert.equal(s.phase,'play')
  trap(s,c,d);tick(s)
  assert.equal(s.phase,'finished')
  assert.deepEqual(s.places,[[a.id,c.id],[],[b.id,d.id],[]])
  assert.match(view(s,a).verdict,/Team Blau/)
})
test('Verbündete blockieren keine Schüsse und sind vor Fallen, Explosionen und Kreiseln sicher',()=>{
  const s=game(4,{teams:1}),[a,b,c]=s.players
  place(a,4);place(c,5);place(b,7)
  a.bag.push({k:8,ammo:2,stock:2,heat:0,ready:0});a.slotGun=1
  assert(input(s,a,{seq:1,tick:s.t,seed:s.seed,x:0,y:0,a:0,fire:true}))
  tick(s)
  assert.equal(b.hp,45);assert.equal(c.hp,100)
  a.spin={next:new Map(),id:10,end:30}
  s.traps.push({owner:a,x:c.x,y:c.y,armed:0,end:90,k:7,id:8})
  s.shots.push({owner:a,k:4,x:c.x,y:c.y,end:1,id:9})
  tick(s)
  assert.equal(c.hp,100);assert.equal(s.traps.length,1)
  assert(a.hp<100)
})
test('Last Tail Standing zählt Wiedereinstiege und entscheidet nach Ausscheiden',()=>{
  const s=game(3,{mode:1,lives:2,goal:1,duration:30}),[a,b,c]=s.players
  s.t=2000
  trap(s,a,b);trap(s,a,c);tick(s)
  assert.equal(s.phase,'play');assert.equal(b.lives,1)
  run(s,90)
  assert(b.alive&&c.alive)
  run(s,55)
  trap(s,a,b);tick(s)
  assert.equal(b.lives,0)
  assert.equal(view(s,b).watching,a.id)
  run(s,150);assert(!b.alive)
  trap(s,a,c);tick(s)
  assert.deepEqual(s.places,[[a.id],[c.id],[b.id]])
})
test('Nach dem letzten Leben sieht man nur durch die Augen des verbleibenden Teammitglieds',()=>{
  const s=game(4,{mode:1,teams:1,lives:1}),[a,b,c,d]=s.players
  trap(s,b,a);tick(s)
  assert.equal(view(s,a).watching,c.id)
  assert.deepEqual(view(s,a).players.map(v=>v.x),view(s,c).players.map(v=>v.x))
  trap(s,c,b);trap(s,c,d);tick(s)
  assert.deepEqual(s.places,[[a.id,c.id],[],[b.id,d.id],[]])
})
test('Gleichzeitige letzte Leben und Verbindungsabbruch werden korrekt gewertet',()=>{
  const s=game(2,{mode:1,lives:1}),[a,b]=s.players
  trap(s,a,b);trap(s,b,a);tick(s)
  assert.deepEqual(s.places,[[a.id,b.id],[]])
  const t=game(2,{mode:1,lives:10})
  t.players[1].dnf=true;tick(t)
  assert.deepEqual(t.places,[['u0']])
})
test('Automatische Zombie-Werte zählen alle aktiven Plätze. Alle drei Vorgaben sind unabhängig.',()=>{
  for(let n=1;n<=12;n++){
    const [waveSeconds,zombiePower]=n===1?[25,55]:n===2?[20,60]:n<=4?[20,70]:n<=8?[20,85]:[15,85]
    const firstWave=[11,16,18,23,25,27,32,34,27,29,31,33][n-1]
    const auto={waveSeconds,zombiePower,firstWave,growHorde:true}
    assert.deepEqual(survivalRules(n),auto)
    assert.deepEqual(survivalRules(n,{waveDuration:35}),{...auto,waveSeconds:35})
    assert.deepEqual(survivalRules(n,{strength:110}),{...auto,zombiePower:110})
    assert.deepEqual(survivalRules(n,{zombieCount:8}),{...auto,firstWave:8,growHorde:false})
    assert.deepEqual(survivalRules(n,{waveDuration:'10',strength:-1,zombieCount:51}),auto)
  }
})
test('Zombie-Stärke skaliert Gesundheit, Tempo und Biss, aber nicht die Zahl der Gegner',()=>{
  const [easy,normal,hard]=[50,100,150].map(strength=>pressure(0,survivalRules(2,{strength})))
  assert.deepEqual([normal.hp,normal.damage,normal.speed],[40,12,1.9])
  for(const key of ['hp','damage','speed'])assert(easy[key]<normal[key]&&normal[key]<hard[key])
  assert.equal(easy.count,normal.count);assert.equal(normal.count,hard.count)
  const s=game(1,{mode:2,strength:150,waveDuration:10})
  tick(s)
  assert.equal(s.zombies[0].hp,hard.hp)
  const p=s.players[0],z=s.zombies[0]
  place(p,5);Object.assign(z,{x:5.7,y:1.1,next:0})
  s.zombies=[z]
  tick(s)
  assert.equal(p.hp,100-hard.damage)
})
test('Wellenwechsel, Zuschauer und Endstand nutzen die konfigurierte Dauer bis zum letzten Tick',()=>{
  for(const seconds of [10,25,60]){
    const s=game(2,{mode:2,waveDuration:seconds,strength:125})
    const [p,q]=s.players
    assert.equal(waveAt(-180,seconds),1)
    s.t=2*seconds*RATE-1
    assert.equal(view(s,p).wave,2)
    q.dnf=true
    tick(s)
    assert.equal(view(s).wave,3)
    assert.equal(view(s,p).zombiePower,125)
    assert.equal(view(s,p).waveSeconds,seconds)
    p.dnf=true;tick(s)
    assert.match(view(s).verdict,/Welle 3 ·/)
  }
})
test('Nur der Host ändert die Wellen vor der Runde. Revanche und Wiederverbindung behalten sie.',()=>{
  class Socket extends EventEmitter{
    readyState=1
    send(data){const m=JSON.parse(data);if(m.state)this.state=m.state}
    cmd(type,value,more={}){this.emit('message',JSON.stringify({type,value,...more}))}
    close(){this.readyState=3}
  }
  const [a,b]=roster(2),host=new Socket(),guest=new Socket()
  let now=0
  const room=createGame({host:a,clock:()=>now})
  try{
    room.connect(host,a);host.cmd('mode',2)
    assert.equal(host.state.waveSeconds,25)
    room.connect(guest,b)
    assert.equal(host.state.waveSeconds,20)
    assert.equal(guest.state.zombiePower,60)
    assert.equal(guest.state.firstWave,16)
    guest.cmd('zombieCount',50)
    assert.equal(host.state.zombieCount,0)
    guest.cmd('waveDuration',60);guest.cmd('strength',150)
    assert.equal(host.state.waveDuration,0);assert.equal(host.state.strength,0)
    host.cmd('waveDuration',10);host.cmd('strength',135)
    host.cmd('zombieCount',12)
    assert.equal(guest.state.firstWave,12)
    host.cmd('zombieCount',0)
    assert.equal(guest.state.firstWave,16)
    host.cmd('zombieCount',17)
    for(const bad of [false,null,{},'10',-1,8.5,73,170]){
      host.cmd('waveDuration',bad);host.cmd('strength',bad);host.cmd('zombieCount',bad)
    }
    assert.equal(guest.state.zombieCount,17)
    assert.equal(guest.state.waveSeconds,10);assert.equal(guest.state.zombiePower,135)
    host.cmd('strength',0)
    assert.equal(guest.state.zombiePower,60);assert.equal(guest.state.waveSeconds,10)
    host.cmd('strength',150);host.cmd('start')
    host.cmd('waveDuration',60);host.cmd('strength',50);host.cmd('zombieCount',2)
    const replacement=new Socket()
    room.connect(replacement,b)
    assert.equal(replacement.state.waveSize,17)
    assert.equal(replacement.state.waveSeconds,10);assert.equal(replacement.state.zombiePower,150)
    now=63000;host.cmd('input')
    assert.equal(host.state.phase,'finished')
    host.cmd('start',null,{seed:host.state.seed})
    assert.equal(replacement.state.phase,'play')
    assert.equal(replacement.state.waveSize,17)
    assert.equal(replacement.state.growHorde,false)
    assert.equal(replacement.state.waveSeconds,10);assert.equal(replacement.state.zombiePower,150)
  }finally{room.close()}
})
test('Jede vollständige Welle zählt neue Zombies unabhängig von Abschüssen und Überlebenden',()=>{
  for(const count of [1,7,50,0]){
    const s=game(4,{mode:2,zombieCount:count,waveDuration:10})
    let total=0
    for(let wave=1;wave<=4;wave++){
      const target=count||Math.round(23*(1+(wave-1)*.2))
      for(let t=0;t<10*RATE;t++,s.t++){
        horde(s,()=>{})
        // Retain one survivor from the previous wave and remove all others.
        if(s.zombies.length>1)s.zombies.length=1
        assert(s.waveSpawned<=target)
        if(t===0){
          assert.equal(view(s).waveSize,target)
          assert.equal(view(s,s.players[0]).waveSize,target)
        }
      }
      total+=target
      assert.equal(s.spawned,total)
    }
  }
})
test('Blockierte Einstiege werden erneut versucht. Keine Nachlieferung über die Wellengrenze.',()=>{
  const s=game(1,{mode:2,zombieCount:4,waveDuration:10})
  const blocks=s.blocks
  s.blocks=[{l:0,r:s.map.W,t:0,b:s.map.H}]
  for(s.t=0;s.t<200;s.t++)horde(s,()=>{})
  assert.equal(s.spawned,0)
  s.blocks=blocks
  horde(s,()=>{})
  assert.equal(s.spawned,3)
  s.t=10*RATE
  horde(s,()=>{})
  assert.equal(s.waveSpawned,1)
  assert.equal(s.spawned,4)
  assert.equal(waveSize(s,300),4)
  assert.equal(waveSize(survivalRules(12),300),120)
})
test('Wellen erhöhen Anzahl, Gesundheit, Geschwindigkeit und Schaden. Zombies sind keine Spieler.',()=>{
  const options=survivalRules(1)
  const waveTicks=options.waveSeconds*RATE
  const first=pressure(0,options),later=pressure(waveTicks,options)
  for(const key of ['count','hp','speed','damage'])assert(later[key]>first[key])
  const s=game(1,{mode:2,teams:1,lives:9,duration:30,goal:1}),p=s.players[0]
  s.t=waveTicks*2-1;tick(s)
  assert.equal(s.phase,'play');assert.equal(p.lives,1)
  assert.equal(view(s,p).wave,3)
  assert.equal(view(s).players.length,1)
  assert(s.zombies.length&&s.zombies.every(z=>z.avatar===p.avatar&&!sees(s.blocks,p,z)))
  assert.deepEqual(view(s,p).zombies,[])
  const z=s.zombies[0]
  trap(s,p,z);tick(s)
  assert.equal(p.kills,1);assert.equal(s.phase,'play')
  assert(!s.zombies.includes(z))
  run(s,3600)
  assert.equal(s.phase,'finished');assert.deepEqual(s.places,[[p.id]])
})
test('Zombies erreichen alle Kartenvarianten, erscheinen verdeckt und beißen nicht durch Wände',()=>{
  for(let arena=0;arena<5;arena++)for(let layout=0;layout<2;layout++){
    const s=match(roster(1),15,arena,layout,{mode:2})
    s.t=-1;tick(s)
    const p=s.players[0]
    assert(s.zombies.every(z=>dist(z,p)>4.8&&!sees(s.blocks,p,z)))
    run(s,3600)
    assert.equal(s.phase,'finished')
    assert.equal(p.cause.bite,true)
  }
  const s=game(1,{mode:2}),p=s.players[0]
  tick(s)
  const z=s.zombies[0]
  s.zombies=[z]
  place(p,5);Object.assign(z,{x:5.8,y:1.1,next:0})
  s.blocks.push({x:5.4,y:1,l:5.39,r:5.41,t:0,b:3})
  tick(s);assert.equal(p.hp,100)
})
test('Koop mit bis zu zwölf Spielern hat getrennte freie Startpositionen und gemeinsame Wertung',()=>{
  for(const n of [2,6,12])for(let a=0;a<5;a++)for(let l=0;l<2;l++){
    const s=match(roster(n),41,a,l,{mode:2})
    for(const p of s.players){
      assert(fits(s.blocks,p.x,p.y))
      assert(s.players.every(q=>q===p||dist(p,q)>1))
    }
    s.t=-1;run(s,3600)
    assert.equal(s.phase,'finished')
    assert.equal(s.places[0].length,n)
    assert(s.players.every(p=>p.rank===1))
  }
})
test('Die Horde bleibt innerhalb der Frachthalle und bricht Kisten vor einem Versteck auf',()=>{
  const s=match(roster(12).map(p=>({...p,level:1})),15,1,0,{mode:2})
  s.t=-1
  while(s.phase==='play'&&s.t<12000){
    tick(s)
    assert(s.zombies.every(z=>z.x>0&&z.y>0&&z.x<s.map.W&&z.y<s.map.H))
  }
  assert.equal(s.phase,'finished')
  assert(s.broken)
  assert(view(s).wave>1)
})
test('Nur der Host ändert Modus, Leben und Teams. Leere Gegenseite blockiert den Start.',()=>{
  class Socket extends EventEmitter{
    readyState=1
    send(data){const m=JSON.parse(data);if(m.state)this.state=m.state}
    cmd(type,value,id){this.emit('message',JSON.stringify({type,value,id}))}
    close(){this.readyState=3}
  }
  const [a,b]=roster(2),host=new Socket(),guest=new Socket()
  const room=createGame({host:a})
  try{
    room.connect(host,a);room.connect(guest,b)
    guest.cmd('mode',2);host.cmd('mode',5);host.cmd('lives',0)
    assert.equal(host.state.mode,3);assert.equal(host.state.lives,3)
    host.cmd('mode',1);host.cmd('teams',1);host.cmd('lives',7)
    guest.cmd('team',0,b.id)
    assert.equal(host.state.players[1].team,1)
    host.cmd('team',0,b.id);host.cmd('start')
    assert.equal(guest.state.phase,'lobby')
    host.cmd('balance');host.cmd('start');host.cmd('mode',2)
    assert.equal(guest.state.mode,1);assert.equal(guest.state.phase,'play')
    assert.equal(guest.state.players[1].lives,7)
  }finally{room.close()}
})

for(const mode of [0,1,2])test('Friendly Fire · Teamtreffer in Modus '+mode+' zählen nicht als Abschuss',()=>{
  const s=game(4,{mode,teams:1,friendlyFire:1}),[a,b,c]=s.players
  place(a,4);place(c,5);place(b,7)
  c.hp=10
  a.bag.push({k:8,ammo:2,stock:2,heat:0,ready:0});a.slotGun=1
  input(s,a,{seq:1,tick:s.t,seed:s.seed,x:0,y:0,a:0,fire:true})
  tick(s)
  assert.equal(view(s,a).friendlyFire,1)
  assert.equal(c.alive,false);assert.equal(b.hp,100)
  assert.equal(a.kills,0);assert.equal(a.damage,0);assert.equal(a.score,0)
  assert.equal(c.cause.friendly,true)
})

test('Last Tail Standing · zehn Bots finden auch zwei reglose Gegner in äußeren Startbereichen',()=>{
  const players=roster(12).map((p,i)=>({...p,team:i===1?0:i===2?1:i%2,level:i<2?undefined:1}))
  for(let arena=0;arena<10;arena++){
    const s=match(players,100+arena,arena,0,{mode:1,lives:1,teams:1})
    run(s,240*RATE)
    assert.equal(s.phase,'finished',s.map.name)
  }
})
