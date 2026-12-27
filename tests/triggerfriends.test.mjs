import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,input,view,finish,safest,reset} from '../app/games/triggerfriends/game.mjs'
import {createGame} from '../app/games/triggerfriends/index.mjs'
import {weapons,solids,dist,trace,clear,fits,sees,workshop,widthFor,RATE} from '../app/public/triggerfriends/rules.js'
import {follow,aim,defaultTarget,moveTarget,pointerTarget} from '../app/public/triggerfriends/camera.js'
import {navigation} from '../app/games/triggerfriends/bots.mjs'
import {EventEmitter} from 'node:events'
import {PartySeries} from '../app/series.mjs'

const lineup=n=>Array.from({length:n},(_,i)=>({id:'u'+i,name:'Tier '+i,avatar:i,online:true}))
// Small, fixed firing lanes for collision tests, independent of production maps.
function game(n=2,settings){
  const s=match(lineup(n),875,0,0,settings)
  s.t=0
  Object.assign(s.map,{beams:[[15,10.45,.8,3.8]],wallCount:0,posts:[[21.65,12.8,.4]],
    doors:[[18,14.5,3]],crates:[[16,10],[17,10]]})
  s.blocks=solids(s.map);s.boxes=[40,40];s.doors=[0]
  return s
}
function place(p,x,y,a=0){Object.assign(p,{x,y,a});reset(p)}
function command(s,p,data={}){
  return input(s,p,{seed:s.seed,tick:s.t,seq:p.seq+1,x:0,y:0,a:p.a,...data})
}
function run(s,n){for(let i=0;i<n;i++)tick(s)}
function give(p,k,ammo=weapons[k].mag,stock=weapons[k].stock){
  p.bag.push({k,ammo,stock,heat:0,ready:0});p.slotGun=p.bag.length-1
}
test('Alle zehn Karten trennen Starts in Waffenreichweite auch ohne Türen und Kisten',()=>{
  let rays=0
  for(const layout of [0,1])for(let arena=0;arena<10;arena++)for(const w of [56,74,92]){
    const map=workshop(w,arena,layout),fixed=solids(map,-1,-1)
    for(const [x,y] of map.starts){
      assert(fits(solids(map),x,y))
      for(const [u,v] of map.starts){
        if(x===u&&y===v)continue
        const d=Math.hypot(u-x,v-y)
        if(d>12)continue
        for(let i=-50;i<=50;i++){
          const a=Math.atan2(v-y,u-x)+Math.asin(.35/d)*i/50
          assert(trace(fixed,x,y,Math.cos(a),Math.sin(a),d)<d)
          rays++
        }
      }
    }
  }
  assert(rays>1000)
  for(let n=2;n<=12;n++){
    const s=game(n)
    assert.equal(s.map.W,widthFor(n))
    assert.equal(new Set(s.players.map(p=>[p.x,p.y].join())).size,n)
  }
})
test('Die Kamera zentriert die Figur in allen Ecken und zeigt für Zuschauer die ganze Arena',()=>{
  for(const n of [2,6,12]){
    const {map}=game(n)
    assert.deepEqual(follow(map,null),{x:map.W/2-map.H,y:0,w:map.H*2,h:map.H})
    for(const x of [.4,map.W/2,map.W-.4])for(const y of [.4,map.H/2,map.H-.4]){
      const v=follow(map,{x,y})
      assert.equal(v.w,map.view);assert.equal(v.w,2*v.h)
      assert(Math.abs(v.x+v.w/2-x)<1e-10)
      assert(Math.abs(v.y+v.h/2-y)<1e-10)
    }
    for(const a of [-2.3,-1,0,.7,Math.PI/2,3.1])assert(Math.abs(aim(defaultTarget(map,a))-a)<1e-10)
  }
})
test('Freies Fadenkreuz bleibt beim Skalieren präzise, am Rand begrenzt und im Mittelpunkt stabil',()=>{
  const rect={left:35,top:58,width:800,height:400}
  const p=pointerTarget(rect,435,258)
  assert.equal(aim(p,.29),.29)
  assert.equal(aim(pointerTarget(rect,535,358)),Math.PI/4)
  assert.equal(aim(moveTarget(p,rect,0,-12,1)),-Math.PI/2)
  assert.deepEqual(moveTarget(p,rect,100,-50,2),{x:.75,y:.25})
  assert.deepEqual(moveTarget(p,{width:400,height:200},100,-50,1),{x:.75,y:.25})
  assert.deepEqual(moveTarget(p,rect,-900,700,1),{x:0,y:1})
  assert.deepEqual(pointerTarget(rect,900,8),{x:1,y:0})
})
test('Startpunkte, Außenwege und alle Waffenplatten sind miteinander verbunden',()=>{
  for(const layout of [0,1])for(let arena=0;arena<10;arena++)for(const [n,W,H] of [[2,56,38],[5,74,50],[9,92,64]]){
    const s=match(lineup(n),875,arena,layout),nav=navigation(s),cost=nav.route(s.pads[0])
    assert.deepEqual([s.map.W,s.map.H],[W,H])
    assert(s.map.crates.length<=31)
    for(const {x,y} of [...s.pads,...s.map.starts.map(([x,y])=>({x,y})),
      s.map.exit]){
      assert(fits(s.blocks,x,y),[W,x,y].join())
      assert(cost[nav.cell({x,y})]<30000,[W,x,y].join())
    }
  }
})
test('Nahlicht und Kegel enden an Wänden, Ecken, Pfeilern, Kisten und Türen',()=>{
  const s=game(),[a,b]=s.players
  function check(x,y,u,v,expected){
    x+=12;y+=6;u+=12;v+=6
    place(a,x,y,Math.atan2(v-y,u-x));place(b,u,v)
    assert.equal(sees(s.blocks,a,b),expected)
    const row=view(s,a).players[1]
    assert.equal('x' in row,expected)
    assert(!('bag' in row))
    if(!expected)for(const k of ['y','a','hp','k','hit','shot','spin','slide'])assert(!(k in row))
    assert.equal(view(s).players[1].x,u)
  }
  check(2,5,3.8,5,false)
  check(2.5,2.4,4,3.7,false)
  check(4,5.1,4,3.45,false)
  check(8.7,6.8,10.7,6.8,false)
  check(6,7.3,6,9.5,false)
  check(6,5.5,9,5.5,true)
  a.a=Math.PI;assert(!sees(s.blocks,a,b))
  b.x=19.8;assert(sees(s.blocks,a,b))
  place(a,1,1);place(b,13,1);assert(!sees(s.blocks,a,b))
})
test('Gegner hinter Wänden senden weder Waffensignale noch Schusspositionen',()=>{
  const s=game(),[a,b]=s.players
  place(a,14.2,11);place(b,16.4,11,Math.PI)
  command(s,b,{fire:true});tick(s)
  assert(view(s).events.length&&view(s).shots.length)
  assert.deepEqual(view(s,a).events,[])
  assert.deepEqual(view(s,a).shots,[])
  run(s,10);assert.equal(a.hp,100)
})
test('Klapptür stoppt Beschuss, öffnet bei Annäherung und schließt wieder',()=>{
  const s=game(),[a,b]=s.players
  place(a,18,13.2,Math.PI/2);place(b,18,15.7)
  command(s,a,{fire:true});tick(s);command(s,a);run(s,10)
  assert.equal(b.hp,100);assert.equal(s.open,0)
  place(a,18,13.7,Math.PI/2);tick(s)
  assert(s.open&1);assert(clear(s.blocks,a,b))
  command(s,a,{fire:true});tick(s);command(s,a);run(s,10)
  assert.equal(b.hp,86)
  place(a,18,12.75);run(s,37);assert.equal(s.open,0)
})
test('Veraltete, doppelte, ungültige und nach dem Wiedereinstieg verspätete Eingaben',()=>{
  const s=game(),p=s.players[0]
  assert(command(s,p,{x:1,seq:4}));assert(!command(s,p,{seq:4}))
  for(const m of [{x:2},{tick:-31},{tick:5},{seed:0},{a:NaN}])assert(!command(s,p,m))
  run(s,30);assert.equal(p.control.x,0)
  p.born=s.t;assert(!command(s,p,{tick:s.t-1}))
})
test('Rutschen stoppt an Wänden, hat 66 Schritte Erholung und keinen Schutz',()=>{
  const s=game(),[p,b]=s.players
  place(p,13.3,11);place(b,13.3,12,-Math.PI/2)
  command(s,p,{x:1,action:'slide'});tick(s)
  assert.equal(p.recover-p.sliding,66);assert(p.shield<=s.t)
  run(s,14);assert(p.x<14.26);assert(fits(s.blocks,p.x,p.y))
  command(s,p,{x:-1,action:'slide'});tick(s)
  assert.equal(p.slides,1);run(s,64)
  command(s,p,{x:-1,action:'slide'});tick(s);assert.equal(p.slides,2)
})
test('Zeitgleiche Abschüsse bei 19, Gleichstand und Platzlücke',()=>{
  const s=game(3,{goal:20}),[a,b]=s.players
  place(a,5,1.3);place(b,7,1.3,Math.PI)
  for(const p of [a,b]){p.kills=p.score=19;p.hp=14;command(s,p,{fire:true})}
  run(s,10)
  assert.equal(a.kills,20);assert.equal(b.kills,20)
  assert.deepEqual(s.places,[['u0','u1'],[],['u2']]);assert.equal(s.phase,'finished')
  b.deaths++;finish(s);assert.equal(b.rank,2)
})
test('Kapsel, Selbsttreffer, sicherer Spawn, Schutz endet mit erstem Schuss',()=>{
  const s=game(),[a,b]=s.players
  place(a,14.24,11);place(b,30,10.5)
  a.hp=70;give(a,4,1,0);command(s,a,{fire:true});tick(s);command(s,a)
  assert.equal(a.slotGun,0);run(s,53);assert(a.alive)
  tick(s);assert(!a.alive);assert.equal(a.score,-1);assert.equal(a.deaths,1)
  assert(view(s,a).events.some(e=>e[2]==='out'))
  run(s,89);assert(!a.alive)
  const [x,y]=s.map.starts[safest(s)]
  tick(s);assert.deepEqual([a.x,a.y],[x,y]);assert(dist(a,b)>2)
  assert(a.shield>s.t);assert.equal(a.hp,100);assert.equal(a.bag.length,1)
  command(s,a,{fire:true});tick(s);assert.equal(a.shield,0)
})
test('Hitscan trifft im Schusstakt nur das erste Ziel, Erbsen brauchen Flugzeit',()=>{
  for(const k of [0,1,2]){
    const s=game(3),[a,b,c]=s.players
    place(a,6,1);place(b,10,1);place(c,10.8,1)
    if(k)give(a,k)
    command(s,a,{fire:true});tick(s);command(s,a)
    if(k){
      assert(b.hp<100);assert.equal(s.shots.length,0)
      const rays=view(s,a).events.filter(e=>e[2]==='ray')
      assert.equal(rays.length,k===1?7:1)
      assert(rays.some(e=>e[7]<4))
      assert(!view(s,c).events.some(e=>e[2]==='ray'))
    }else{
      assert.equal(b.hp,100);assert.equal(s.shots.length,1)
      run(s,15);assert.equal(b.hp,86)
    }
    assert.equal(c.hp,100)
  }
})
test('Hitscan und Leuchtspur enden an Wänden und geschlossenen Türen',()=>{
  for(const k of [1,2])for(const door of [false,true]){
    const s=game(),[a,b]=s.players
    if(door){place(a,18,13,Math.PI/2);place(b,18,16)}
    else {place(a,13,11);place(b,17,11)}
    give(a,k);command(s,a,{fire:true});tick(s)
    assert.equal(b.hp,100);assert.equal(s.shots.length,0)
    assert.equal(view(s,b).events.filter(e=>e[2]==='ray').length,0)
    assert(view(s,a).events.some(e=>e[2]==='ray'&&e[7]<1.7))
  }
})
test('Geöffnete Tür lässt Hitscan durch, beide tödlichen Treffer zählen im selben Schritt',()=>{
  const s=game(),[a,b]=s.players
  place(a,18,13.7,Math.PI/2);place(b,18,15.4,-Math.PI/2)
  for(const p of [a,b]){
    give(p,2);p.hp=6
    command(s,p,{fire:true})
  }
  tick(s)
  assert(s.open&1)
  assert.equal(s.shots.length,0)
  for(const p of [a,b]){
    assert.equal(p.kills,1);assert.equal(p.deaths,1)
  }
})
test('Hitscan endet auch beim zerbrechenden Hindernis, der nächste Schuss kommt durch',()=>{
  const s=game(),[p,b]=s.players
  place(p,19,10,Math.PI);place(b,32,16)
  give(p,2);s.boxes[1]=9
  command(s,p,{fire:true});tick(s)
  assert(s.broken&2);assert.equal(s.boxes[0],40)
  run(s,4);assert.equal(s.boxes[0],31)
})
test('Die ersten sechs Waffen treffen. Flummi springt nur einmal und kann den Schützen treffen',()=>{
  for(let k=0;k<6;k++){
    const s=game(),[a,b]=s.players
    place(a,5,1.1);place(b,k===4?10:5.86,1.1,Math.PI)
    if(k)give(a,k)
    command(s,a,{fire:true});tick(s);command(s,a);run(s,55)
    assert.equal(b.hp,[86,23,94,74,24,15][k],weapons[k].name)
  }
  const s=game(),a=s.players[0]
  place(a,5,1.1,-Math.PI/2);give(a,3)
  command(s,a,{fire:true});tick(s);command(s,a);run(s,10)
  assert.equal(a.hp,68);assert.equal(s.shots.length,0)
})
test('Kiste zerbricht, Pistole lädt nach, beim Waffenwechsel läuft keine doppelte Ladung',()=>{
  const s=game(),[p,b]=s.players
  place(p,16,12,-Math.PI/2);place(b,32,16)
  command(s,p,{fire:true});run(s,24)
  assert(s.broken&1);assert(fits(s.blocks,16,10))
  command(s,p,{action:'reload'});tick(s);assert(p.loading>s.t)
  give(p,2,1,0);command(s,p,{action:'swap'});tick(s);assert.equal(p.loading,0)
  command(s,p,{action:'reload'});run(s,53);assert.equal(p.bag[0].ammo,10)
})
test('Inventar behält die Pistole, tauscht erst nach 0,35 s und fällt bei leerer Waffe zurück',()=>{
  const s=game(),[p,other]=s.players
  place(other,1,1)
  for(const pad of [s.pads[1],s.pads[2]]){
    pad.k=p.bag.length+1;place(p,pad.x,pad.y);tick(s);assert.equal(p.slotGun,0)
  }
  assert.deepEqual(p.bag.map(g=>g.k),[0,2,3])
  place(p,s.pads[0].x,s.pads[0].y)
  run(s,21);assert.deepEqual(p.bag.map(g=>g.k),[0,2,3])
  tick(s);assert.deepEqual(p.bag.map(g=>g.k),[0,2,4])
  command(s,p,{action:'swap'});tick(s);assert.equal(p.slotGun,2)
  run(s,9)
  const active=p.bag[p.slotGun]
  active.ammo=1;active.stock=0
  command(s,p,{fire:true});tick(s)
  assert.equal(p.slotGun,0);assert.deepEqual(p.bag.map(g=>g.k),[0,2])
})
test('Nahlicht ignoriert die Blickrichtung, aber nie die Wand. Bots halten sich daran.',()=>{
  const s=game(),[p,b]=s.players
  place(p,14.25,11,0);p.level=2
  place(b,15.8,11,Math.PI)
  tick(s);assert.equal(p.brain.target,null)
  place(p,14.25,11,0);place(b,13,11,Math.PI)
  p.brain.next=0;tick(s)
  assert.equal(p.brain.target,b.slot);assert.equal(p.lastShot,-100)
})
test('Vollständige Partien gegen Bots mit realen Eingabegrenzen und Limit',()=>{
  for(const layout of [0,1])for(let arena=0;arena<10;arena++)for(const n of [2,6,12]){
    const roster=lineup(n)
    roster.slice(1).forEach((v,i)=>v.level=i%3)
    const s=match(roster,54,arena,layout)
    let bytes=0,count=0
    while(s.phase==='play'){
      tick(s)
      if(s.t%12===0){
        bytes+=Buffer.byteLength(JSON.stringify(view(s,s.players[0])));count++
        for(const p of s.players)if(p.alive)assert(fits(s.blocks,p.x,p.y))
      }
    }
    assert(s.t<s.seconds*RATE);assert(s.players.some(p=>p.kills>0),[s.map.name,layout,n].join(' '))
    assert.equal(s.places.flat().length,n)
    console.log(n,'Plätze, Sekunden',Math.round(s.t/60),'Ø Spielzustand',Math.round(bytes/count),'Bytes')
  }
})
test('Raumwechsel, Wiederverbindung, expliziter Abbruch, keine doppelten Ergebnisse',()=>{
  let now=0
  class Socket extends EventEmitter{
    readyState=1
    bufferedAmount=0
    send(data){this.last=JSON.parse(data)}
    close(){this.readyState=3;this.emit('close')}
    cmd(msg){this.emit('message',JSON.stringify(msg))}
  }
  const [host,user]=lineup(2),a=new Socket(),b=new Socket(),results=[]
  const room=createGame({host,clock:()=>now,onResult:r=>results.push(r)})
  try{
    room.connect(a,host);room.connect(b,user);a.cmd({type:'mode',value:0})
    b.cmd({type:'arena',arena:2});assert.equal(a.last.state.arena,0)
    a.cmd({type:'arena',arena:1});assert.equal(b.last.state.arena,1)
    for(const arena of [10,-1,'2',1.2]){
      a.cmd({type:'arena',arena});assert.equal(b.last.state.arena,1)
    }
    b.cmd({type:'layout',layout:1});assert.equal(a.last.state.layout,0)
    a.cmd({type:'layout',layout:1});assert.equal(b.last.state.layout,1)
    a.cmd({type:'layout',layout:-1});assert.equal(b.last.state.layout,1)
    b.cmd({type:'start'});assert.equal(room.status().phase,'lobby')
    a.cmd({type:'start'});assert.equal(room.status().phase,'running')
    a.cmd({type:'arena',arena:2})
    b.close();const c=new Socket();room.connect(c,user)
    assert.equal(c.last.state.arena,1);assert.equal(c.last.state.layout,1)
    assert.equal(room.status().count,2);assert(c.last.state.players[1].alive)
    room.leave(user);now=5000;a.cmd({type:'input'});a.cmd({type:'input'})
    assert.equal(results.length,1);assert.deepEqual(results[0].dnfIds,[user.id])
    assert.deepEqual(results[0].places,[[host.id]])
  }finally{room.close()}
})
test('Bot blockiert Platz eins, geteilte Prio, Rundenwechsel',()=>{
  const roster=lineup(2)
  const series=new PartySeries(['triggerfriends','galopp'],new Map([['triggerfriends',1],['galopp',1]]),'u0')
  series.choose(roster[0],0);series.choose(roster[1],1)
  series.start(new Set(['u0','u1']))
  series.finish({participants:['u0','u1'],places:[['htf-bot-1'],['u0','u1'],[]]})
  assert.deepEqual(series.history[0].results.map(p=>p.points),[6,3])
  series.settle()
  assert.equal(series.phase,'break')
})
