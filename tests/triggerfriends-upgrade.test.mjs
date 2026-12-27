import {test} from 'node:test'
import assert from 'node:assert/strict'
import {match,view,tick,input,finish,reset} from '../app/games/triggerfriends/game.mjs'
import {series} from '../app/games/triggerfriends/rounds.mjs'
import {arenas,layouts,weapons,compare,workshop,spread} from '../app/public/triggerfriends/rules.js'

function setup(k=0,settings){
  const s=match([{id:'a',name:'Fips'},{id:'b',name:'Piks'}],60,0,0,settings),[a,b]=s.players
  s.t=0
  s.blocks.push({l:14.6,r:15.4,t:9,b:12,x:15,y:10.5})
  for(const [i,p] of s.players.entries()){
    Object.assign(p,{x:5+i*2,y:1.1,a:i*Math.PI})
    reset(p)
  }
  if(k){
    a.bag.push({k,ammo:weapons[k].mag,stock:weapons[k].stock,heat:0,ready:0})
    a.slotGun=1
  }
  return {s,a,b}
}
function act(s,p,options={}){
  assert(input(s,p,{seed:s.seed,tick:s.t,seq:p.seq+1,x:0,y:0,a:p.a,...options}))
  tick(s)
}
function run(s,n){while(n--)tick(s)}
test('Treffer bestätigt nur der Schütze bei sichtbarem Schaden',()=>{
  const {s,a,b}=setup(8)
  act(s,a,{fire:true})
  assert(b.hp<100)
  assert.equal(view(s,a).players[0].confirmed,s.t)
  assert.equal(view(s,b).players[0].confirmed,undefined)
  const shield=setup(8)
  shield.b.shield=50
  act(shield.s,shield.a,{fire:true})
  assert(shield.a.confirmed<0)
  const hidden=setup(7)
  Object.assign(hidden.a,{x:14.25,y:11})
  Object.assign(hidden.b,{x:15.8,y:11})
  hidden.s.traps.push({owner:hidden.a,x:15.8,y:11,armed:0,end:200,k:7,id:45})
  tick(hidden.s)
  assert(hidden.b.hp<100)
  assert(hidden.a.confirmed<0)
})
test('Streuung der Waffe und des Fadenkreuzes verwenden dieselbe Schussfolge',()=>{
  const {s,a,b}=setup(2)
  assert.deepEqual(weapons.map((_,k)=>spread(k)),[0,16,2,0,0,0,8.5,0,0,22])
  act(s,a,{fire:true})
  assert.equal(spread(2,view(s,a).players[0].heat),3)
  assert.equal(view(s,b).players[0].heat,undefined)
  act(s,a)
  run(s,60)
  assert.equal(spread(2,view(s,a).players[0].heat),2)
})
test('Neue Arenen und Varianten haben faire Plattenpaare und reproduzierbare Deckung',()=>{
  assert.equal(arenas.length,10);assert.equal(layouts.length,2)
  for(const a of arenas.keys())for(const w of [56,74,92]){
    const standard=workshop(w,a),alt=workshop(w,a,1)
    assert.deepEqual(alt.crates,standard.crates)
    assert.notDeepEqual(alt.plates,standard.plates)
    assert.deepEqual(alt,workshop(w,a,1))
    for(const m of [standard,alt]){
      for(const [x,y,k] of m.plates){
        assert(weapons[k])
        assert(m.plates[0][2]===k||m.plates.filter(q=>q[2]===k).length===2)
      }
    }
  }
})
test('Verdeckter Schuss liefert ausschließlich einen gedämpften Richtungsreiz',()=>{
  const {s,a,b}=setup()
  Object.assign(a,{x:14.25,y:11,a:0})
  Object.assign(b,{x:15.8,y:11,a:0})
  act(s,b,{fire:true})
  const v=view(s,a),cue=v.cues.find(c=>c[2]==='shot')
  assert.deepEqual(cue.slice(2),['shot',1,1,1])
  assert.equal(v.players[1].x,undefined)
  assert.deepEqual(v.events,[]);assert.deepEqual(v.shots,[])
  run(s,10);assert(!view(s,a).cues.some(c=>c[0]===cue[0]))
})
test('Schleichen bleibt leise und langsamer, hörbare Schritte haben Richtung',()=>{
  const {s,a,b}=setup()
  act(s,a,{x:1,quiet:true})
  const slow=a.x-5
  assert(!view(s,b).cues.some(c=>c[2]==='step'))
  act(s,a,{x:1})
  assert(a.x-5>slow*3)
  assert(view(s,b).cues.some(c=>c[2]==='step'&&c[3]===-1))
})
test('Knallbonbon-Schnellwurf erhält die gewählte Pistole und verbraucht Munition',()=>{
  const {s,a}=setup(4)
  a.slotGun=0
  act(s,a,{action:'bomb'})
  assert.equal(a.slotGun,0);assert.equal(a.bag[1].ammo,1)
  assert.equal(s.shots[0].k,4)
  run(s,10);act(s,a,{action:'bomb'});assert.equal(a.bag[1].ammo,1)
  run(s,55);act(s,a,{action:'slot1'});assert.equal(a.slotGun,1)
})
test('Scout trifft sofort, Streichholz und Murmeln haben Flugzeit',()=>{
  for(const [k,hp] of [[6,94],[8,45],[9,90]]){
    const {s,a,b}=setup(k)
    act(s,a,{fire:true})
    if(k!==8)assert.equal(b.hp,100)
    if(k===9)assert.equal(s.shots.length,5)
    act(s,a);run(s,12)
    assert.equal(b.hp,hp,weapons[k].name)
  }
})
test('Murmeln prallen höchstens zweimal ab und bleiben zeitlich begrenzt',()=>{
  const {s,a}=setup(9)
  a.a=-Math.PI/2
  act(s,a,{fire:true});act(s,a)
  let count=0
  for(let i=0;i<55;i++){
    for(const q of s.shots)count=Math.max(count,q.bounces||0)
    tick(s)
  }
  assert(count>0&&count<=2);assert.equal(s.shots.length,0)
})
test('Mausefalle wartet 42 Schritte, löst einmal aus und trifft den Besitzer nicht',()=>{
  const {s,a,b}=setup(7)
  act(s,a,{fire:true});act(s,a);run(s,40)
  assert.equal(view(s,b).traps.length,1)
  assert.equal(view(s,a).traps[0][3],true)
  tick(s);assert.equal(a.hp,100)
  b.x=a.x+.4;tick(s);run(s,3)
  assert.equal(b.hp,53);assert.equal(s.traps.length,0)
})
test('Fallen bleiben hinter Deckung unsichtbar und lassen sich abschießen',()=>{
  const {s,a,b}=setup(7)
  act(s,a,{fire:true});act(s,a);a.y=3
  Object.assign(b,{x:24,y:12})
  assert.deepEqual(view(s,b).traps,[])
  Object.assign(b,{x:7,y:1.1})
  act(s,b,{fire:true});act(s,b);run(s,9)
  assert.equal(s.traps.length,0);assert.equal(a.hp,100)
})
test('Todesursache bleibt privat und verschwindet nach der Wiederkehr',()=>{
  const {s,a,b}=setup(8)
  b.hp=55;act(s,a,{fire:true});act(s,a)
  assert.equal(view(s,b).players[1].cause.k,8)
  assert.equal(view(s,a).players[1].cause,undefined)
  assert.equal(view(s).players[1].cause,undefined)
  run(s,90);assert.equal(view(s,b).players[1].cause,null)
})
test('Zeitentscheidung hebt den Schuss zur endgültigen Führung hervor',()=>{
  const {s,a,b}=setup(8)
  b.hp=15;act(s,a,{fire:true});finish(s)
  assert.match(view(s,a).verdict,/Führung.*Scout/)
})
test('20. Abschuss und Punktsieg werden getrennt ausgewiesen',()=>{
  const {s,a,b}=setup(8,{goal:20})
  a.kills=19;a.score=17;b.score=19;b.hp=1
  act(s,a,{fire:true})
  assert.equal(s.phase,'finished');assert.equal(b.rank,1)
  assert.equal([...s.players].sort(compare)[0],b)
  assert.match(view(s,a).verdict,/20.*Fips.*Scout/)
})
test('Revanche behält Serienstand, persönliche Bilanz bleibt privat und wechselt mit der Besetzung',()=>{
  const record=series()
  for(let i=1;i<=3;i++){
    const {s,a,b}=setup(8)
    if(i===3)b.id='c'
    b.hp=1;act(s,a,{fire:true});finish(s);record(s)
    const v=view(s,a)
    assert.equal(v.wins[0],i===2?2:1)
    assert.match(v.recap[0],/Piks.*1 zu 0/)
    assert.equal(v.recap.join().includes('vorher'),i===2)
    assert.equal(view(s).recap,undefined)
    assert.match(view(s,b).recap[0],/Fips.*0 zu 1/)
  }
})
