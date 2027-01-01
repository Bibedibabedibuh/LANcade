import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { WebSocket, WebSocketServer } from '../app/node_modules/ws/wrapper.mjs';
import { createGame } from '../app/games/galopp/index.mjs';
import { makeRace, advance, ride, rival } from '../app/games/galopp/race.mjs';
import { raceClock } from '../app/games/galopp/bots.mjs';
import { PartySeries } from '../app/series.mjs';
import { raceCommentary } from '../app/public/galopp/commentary.js';
import { courses, getCourse, restoredCourse } from '../app/public/galopp/courses.js';
import { jump as windowMs, jumpGrade, jumpPosition, jumpStops } from '../app/public/galopp/jump.js';
import { raceAwards } from '../app/games/galopp/awards.mjs';
import { timingStats } from '../app/public/galopp/practice.js';
import { samplePad } from '../app/public/galopp/pad.js';
import { arcadeKit, historicalNames, racePortraits } from '../app/public/galopp/portraits.js';

const user = id => ({id, name: id.toUpperCase(), avatar: 3});
const raceFor = ids => makeRace(ids.split('').map(user), 103.15);
const hit = {type: 'hit'};
const jump = {type: 'jump'};
const swipe = side => ({type: 'attack', side});
const at = (race, elapsed) => advance(race, race.startAt + elapsed);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' !== ' + b);
const BASE = 17, LIMIT = 115000;
const cruise = level => BASE + level * .36 / (1 + level * .019);
const arrival = metres => metres * 1000 / BASE;

test('three grades charge the gauge, draft helps only on hits, turbo lasts four seconds',()=>{
  const race=raceFor('abc'),[a,b,c]=race.players
  at(race,500)
  ride(race,a.id,hit)
  at(race,540)
  ride(race,b.id,hit)
  at(race,560)
  ride(race,c.id,hit)
  assert.deepEqual(race.players.map(p=>p.energy),[12,10,2])
  assert.deepEqual(race.players.map(p=>p.divines),[1,0,0])
  a.distance+=70
  at(race,1000)
  assert.equal(c.wind,35)
  assert.equal(c.energy,2)
  ride(race,c.id,hit)
  near(c.energy,11.45)
  ride(race,c.id,{type:'turbo'})
  assert.equal(c.turboUntil,0)
  for(let i=2;i<16;i++){
    at(race,c.beats[i])
    ride(race,c.id,hit)
  }
  assert.equal(c.strikes,2)
  assert.equal(c.energy,100)
  const x=c.distance
  ride(race,c.id,{type:'turbo'})
  assert.equal(c.energy,0)
  near(c.speed,c.cruise*1.2)
  advance(race,race.now+4500)
  near(c.distance,x+c.cruise*5.3)
  near(c.speed,c.cruise)
})

test('one chance to parry on the indicated side, reflect or absorb with turbo',()=>{
  for(const [delay,result] of [[120,'early'],[420,'block'],[610,'counter'],[0,'turbo']]){
    const race=raceFor('ab'),[a,b]=race.players
    at(race,500)
    ride(race,a.id,swipe('right'))
    assert.equal(b.incoming.side,'left')
    const defend={type:'parry',side:'left',warning:b.incoming.at}
    b.strikes=0
    at(race,500+delay)
    if(result==='turbo'){b.energy=100;ride(race,b.id,{type:'turbo'})}
    else ride(race,b.id,defend)
    at(race,1150)
    ride(race,b.id,defend)
    at(race,1350)
    assert.equal(b.incoming,null)
    assert.equal(b.defended,result==='early'?0:1)
    assert.equal(a.attackedBy,result==='counter'?'b':null)
    assert.equal(b.attackedBy,result==='early'?'a':null)
  }
})

test('four distinct courses combine sprint, jumping, endurance duels and the standard derby',()=>{
  assert.deepEqual(courses.map(c=>[c.id,c.length,60000/c.interval,c.hurdles.length]),[
    ['classic',1600,120,8],['quick',600,150,2],['rails',1600,125,14],['long',2400,100,9]
  ])
  for(const [old,id] of Object.entries({hell:'quick',photo:'quick',night:'rails',party:'long'})){
    assert.equal(getCourse(old),undefined)
    assert.equal(restoredCourse(old),id)
  }
  for(const {id,interval} of courses){
    const race=makeRace([user('a'),user('b')],0,true,id),[a,b]=race.players
    assert.equal(race.reach,id==='long'?30:18)
    if(id==='quick')assert.deepEqual(a.beats.map(t=>t/interval),[1,2,3,4,5,6,7,10,11,14,15,16,17])
    if(id==='rails')assert.ok(race.hurdles.every((m,i)=>m===470+i*70))
    for(const beat of a.beats.slice(0,8)){
      at(race,beat)
      ride(race,a.id,hit)
    }
    assert.equal(a.strikes,id==='long'?2:1)
    a.distance=b.distance+70
    at(race,a.beats[8])
    assert.equal(b.wind,id==='quick'?52.5:35)
  }
})

test('all four courses leave time for takeoff and a playable ten-hit finale',()=>{
  for(const course of courses)for(const mode of ['idle','hits','boost','late']){
    const race=makeRace([user('a')],0,true,course.id),p=race.players[0]
    for(let t=0;t<=race.endAt;t+=20){
      if(at(race,t))break
      if(mode!=='idle'&&p.beats.includes(t))ride(race,p.id,hit)
      if(mode==='boost'||mode==='late'&&p.distance>=race.trackLength-150)ride(race,p.id,{type:'turbo'})
      if((race.hurdles[p.nextHurdle]-p.distance)*1000/p.speed<390)ride(race,p.id,jump)
      if(p.clearAt!=null&&race.now-p.clearAt<20){
        const crossing=p.clearAt-race.startAt
        assert.ok(crossing-p.beats.findLast(b=>b<crossing)>race.jump.early,course.id+mode)
      }
    }
    assert.equal(p.cleared,course.hurdles.length)
    assert.equal(p.beats.at(-1)-p.beats.at(-10),course.interval*9)
    assert.ok(p.finishAt-race.startAt>p.beats.at(-1))
    if(mode!=='idle')assert.equal(p.hitCount,p.beats.length)
  }
})

test('near finish records the leading pair and cosmetic honors leave the podium unchanged',()=>{
  const race=raceFor('ab')
  at(race,0)
  race.players[0].distance=2
  at(race,LIMIT)
  assert.deepEqual(race.photo.map(p=>p.id),['a','b'])
  assert.equal(race.photo[0].points.at(-1)[0],race.players[0].finishAt)
  const awards=raceAwards(race)
  assert.ok(awards.some(a=>a.name==='Fotomodell'))
  assert.ok(awards.every(a=>a.honor&&a.points===0))
  assert.deepEqual(race.places,[['a'],['b'],[]])
})

test('arcade portraits keep their wire indices and local film commentary', () => {
  const race = raceFor('a'), [p] = race.players;
  const comment = raceCommentary();
  assert.equal(comment(race), '');
  for(let portrait=0;portrait<=historicalNames.length;portrait++){
    p.portrait=portrait;
    assert.equal(comment(race,p),'');
  }
  for(const [index,name] of racePortraits.entries()){
    if(index>=historicalNames.length)assert.equal(arcadeKit(index+1).name,name);
  }
  p.portrait=10;
  const intro=comment(race,p);
  assert.ok(intro);
  at(race,-20);
  assert.equal(comment(race,p),intro);
  at(race,0);
  assert.equal(comment(race,p),'');
  for(const beat of race.beats.slice(0,8)){
    at(race,beat);
    ride(race,p.id,hit);
  }
  assert.match(comment(race,p),/Achtmal/);
  at(race,8500);
  assert.equal(comment(race,p),'');
  at(race,12000);
  p.bonusAt=race.now;
  assert.equal(comment(race,p),'','no repeat for the same event type');
  p.clearAt=race.now;
  assert.match(comment(race,p),/Latte/);
  p.finishAt=race.now;
  assert.equal(comment(race,p),'');
  assert.match(comment({...race,startAt:race.now+3000},{...p,finishAt:null},true),/another round/i);
});

test('faster start and 5, rest, 3, rest, 5 at 120 BPM with no double credit or passive penalty', () => {
  const race = raceFor('ab'), [a, b] = race.players;
  assert.equal(race.trackLength, 1600);
  assert.equal(race.endAt - race.startAt, LIMIT);
  assert.equal(race.window, 95);
  assert.deepEqual(race.beats.slice(0, 5), [500, 1000, 1500, 2000, 2500]);
  assert.deepEqual(race.beats.slice(5), [4000,4500,5000,6500,7000,7500,8000,8500]);
  assert.deepEqual(race.players.map(p => p.lane), [0, 1]);
  at(race, -10);
  ride(race, a.id, hit);
  ride(race, a.id, jump);
  assert.equal(a.speed, 0);
  assert.equal(a.kickAt, null);
  assert.equal(a.jumpAt, null);
  at(race, 0);
  assert.equal(a.speed, BASE);
  for (const [i, beat] of race.beats.slice(0, 5).entries()) {
    at(race, beat);
    ride(race, a.id, hit);
    ride(race, a.id, hit);
    assert.equal(a.lastBeat, i);
    assert.equal(a.level, i + 1);
    assert.equal(a.hitCount, i + 1);
    assert.equal(a.lastHitAt, race.now);
    assert.ok(a.speed > b.speed);
    near(a.speed, cruise(i + 1));
  }
  const last = a.speed;
  at(race, 3750);
  assert.equal(a.combo, 5);
  at(race, race.beats[5] + 240);
  assert.equal(a.speed, last);
  assert.equal(a.level, 5);
  assert.equal(a.combo, 0);
  assert.equal(a.bestCombo, 5);
  assert.equal(b.speed, BASE);
  assert.ok(a.distance > b.distance);
});

test('signed rhythm error distinguishes perfect, on beat and mistimed hits on both sides', () => {
  for (const offset of [-96, -95, -41, -40, 0, 40, 41, 95, 96]) {
    const race = raceFor('a'), [p] = race.players;
    at(race, 500 + offset);
    ride(race, p.id, hit);
    const valid = Math.abs(offset) <= 95;
    assert.equal(p.hitCount, Number(valid), 'offset ' + offset);
    assert.equal(p.perfects, Number(Math.abs(offset) <= 40), 'offset ' + offset);
    assert.equal(p.kickAt !== null, !valid);
    if (valid) near(p.offset, offset);
  }
});

test('each eight-hit streak carries across rests and breaks on skipped marks and penalties', () => {
  const race = raceFor('a'), [p] = race.players;
  for (let i = 1; i <= 16; i++) {
    at(race, p.beats[i-1]);
    ride(race, p.id, hit);
    ride(race, p.id, hit);
    assert.equal(p.combo, i);
    assert.equal(p.perfects, i);
    assert.equal(p.level, i + Math.floor(i / 8));
    if (i % 8 === 0) assert.equal(p.bonusAt, race.now);
  }
  const top = p.speed;
  at(race, p.beats[16]+250);
  assert.equal(p.combo, 0);
  assert.equal(p.bestCombo, 16);
  near(p.speed, top);
  at(race, p.beats[17]);
  ride(race, p.id, hit);
  assert.equal(p.combo, 1);
  at(race, p.beats[17]+250);
  ride(race, p.id, hit);
  assert.equal(p.combo, 0);
  assert.equal(p.level, 18);
  assert.equal(p.bestCombo, 16);
});

test('pressing on the pulse in a rest is a miss with recoil, but latency-corrected hits stay valid',()=>{
  const race=raceFor('a'), [p]=race.players;
  at(race, 2570);
  ride(race,p.id,hit,70);
  assert.equal(p.hitCount,1);
  at(race,3000);
  ride(race,p.id,hit);
  assert.equal(p.missAt,race.now);
  assert.equal(p.kickAt,p.missAt);
  assert.equal(p.restMiss,true);
  assert.equal(p.combo,0);
  assert.equal(p.level,0);
  at(race,4050);
  ride(race,p.id,hit,50);
  assert.equal(p.hitCount,2);
  assert.equal(p.combo,1);
  assert.equal(p.perfects,2);
});

test('fast and slow riders get full phrases before takeoff and ten final strokes before the line',()=>{
  const race=raceFor('ab');
  for(let t=0;t<LIMIT;t+=20){
    if(at(race,t))break;
    for(const p of race.players){
      if(p.finishAt!==null)continue;
      if(p.id==='a'&&p.beats.includes(t))ride(race,p.id,hit);
      if((race.hurdles[p.nextHurdle]-p.distance)*1000/p.speed<390)ride(race,p.id,jump);
      if(p.clearAt!=null&&race.now-p.clearAt<20){
        const crossing=p.clearAt-race.startAt;
        const last=p.beats.findLastIndex(time=>time<crossing);
        const n=[3,3,5,3,3,5,3,3][p.cleared-1];
        assert.ok(crossing-p.beats[last]>race.jump.early);
        assert.equal(p.beats[last]-p.beats[last-n+1],(n-1)*500);
        assert.ok(p.beats[last-n+1]-p.beats[last-n]>=1500);
      }
    }
  }
  for(const p of race.players){
    assert.ok(p.beats.every((t,i)=>t%500===0&&(!i||t-p.beats[i-1]>=500)));
    assert.equal(p.cleared,8);
    assert.equal(p.beats.at(-1)-p.beats.at(-10),4500);
    assert.ok(p.beats.at(-10)-p.beats.at(-11)>=1500);
    assert.ok(p.beats.at(-1)<p.finishAt-race.startAt);
    assert.ok(p.beats.at(-1)>p.finishAt-race.startAt-2000);
  }
  assert.equal(race.players[0].combo,race.players[0].beats.length);
  assert.equal(race.players[1].hitCount,0);
});

test('only bounded round-trip latency counts, forged beat/time ignored, a wild kick recoils and loses one level', () => {
  const race = raceFor('ab'), [a, b] = race.players;
  at(race, 635);
  ride(race, a.id, hit, 50);
  assert.equal(a.level, 1);
  near(a.offset, 85);
  at(race, 740);
  ride(race, b.id, {...hit, beat: 0, timestamp: 500}, 999);
  assert.equal(b.level, 0);
  assert.equal(b.kickAt, race.now);
  at(race, 1000);
  ride(race, a.id, hit);
  assert.equal(a.level, 2);
  at(race, 1250);
  const distance = a.distance;
  ride(race, a.id, hit);
  const kickAt = race.now;
  assert.equal(a.kickAt, kickAt);
  assert.equal(a.level, 1);
  assert.ok(a.speed < 0);
  at(race, 1450);
  assert.ok(a.distance < distance);
  at(race, 1500);
  ride(race, a.id, hit);
  assert.equal(a.kickAt, kickAt);
  assert.equal(a.level, 1);
  at(race, 2000);
  near(a.speed, cruise(1));
  ride(race, a.id, hit);
  assert.equal(a.level, 2);
});

test('all eight fences are in the second half and a clean run keeps its exact unimpeded finish time', () => {
  const race = raceFor('a'), [p] = race.players;
  assert.deepEqual(race.hurdles, [880,950,1045,1115,1185,1280,1350,1420]);
  assert.ok(race.hurdles.every(m => m > race.trackLength / 2 && m < race.trackLength));
  assert.equal(race.jump.duration, 760);
  assert.equal(race.jump.early, 640);
  assert.equal(race.jump.late, 125);
  at(race, arrival(race.trackLength / 2));
  assert.equal(p.nextHurdle, 0);
  assert.equal(p.crashAt, null);
  for (const [i, metres] of race.hurdles.entries()) {
    const crossing = arrival(metres);
    at(race, crossing - 380);
    ride(race, p.id, jump);
    assert.equal(p.jumpAt, race.now);
    at(race, crossing + 1);
    assert.equal(p.nextHurdle, i + 1);
    assert.equal(p.cleared, i + 1);
    assert.equal(p.crashAt, null);
    assert.equal(p.speed, BASE);
  }
  assert.ok(at(race, LIMIT));
  near(p.finishAt, race.startAt + arrival(race.trackLength));
});

test('jump timing uses the exact crossing, including both endpoints after many frames', () => {
  for (const age of [124, 125, 126, 639, 640, 641]) {
    const race = raceFor('a'), [p] = race.players;
    const crossing = arrival(race.hurdles[0]);
    // At 50 and 25 Hz, sub-microsecond position rounding drifts in opposite
    // directions. Neither should matter for a jump exactly on a boundary.
    for (let t = 0; t < crossing - age; t += age < 300 ? 20 : 40) at(race,t);
    at(race, crossing - age);
    ride(race, p.id, {...jump, jumpAt: race.startAt + crossing - 380});
    at(race, crossing + 100);
    const cleared = age >= race.jump.late && age <= race.jump.early;
    assert.equal(p.cleared, Number(cleared), 'jump age ' + age);
    assert.equal(p.nextHurdle, 1);
    assert.equal(p.crashAt === null, cleared);
  }
});

test('latency compensation cannot shorten the jump cooldown', () => {
  const race = raceFor('a'), [p] = race.players;
  assert.equal(race.jump.cooldown, 1100);
  at(race, 1000);
  ride(race, p.id, jump, 80);
  const first = p.jumpAt;
  near(first, race.startAt + 920);
  at(race, 2050);
  ride(race, p.id, jump, 80);
  assert.equal(p.jumpAt, first);
  at(race, 2101);
  ride(race, p.id, jump, 80);
  near(p.jumpAt, first + 1101);
});

test('a jump cannot be refreshed by button spam and still allows an on-beat stroke in midair', () => {
  const race = raceFor('a'), [p] = race.players;
  at(race, 3620);
  ride(race, p.id, jump);
  const first = p.jumpAt;
  at(race, 4000);
  ride(race, p.id, jump);
  assert.equal(p.jumpAt, first);
  ride(race, p.id, hit);
  assert.equal(p.hitCount, 1);
  assert.equal(p.kickAt, null);
  at(race, 4500);
  ride(race, p.id, jump);
  assert.equal(p.jumpAt, first);
  at(race, 4730);
  ride(race, p.id, jump);
  assert.equal(p.jumpAt, race.now);
});

test('a hurdle collision removes one level, recoils, blocks inputs and never charges twice', () => {
  const race = raceFor('a'), [p] = race.players;
  for (const t of [500, 1000]) {
    at(race, t);
    ride(race, p.id, hit);
  }
  at(race, 40000);
  const crossing = 40000 + (race.hurdles[0] - p.distance) / p.speed * 1000;
  at(race, crossing + 10);
  near(p.crashAt, race.startAt + crossing);
  near(p.kickAt, p.crashAt);
  assert.equal(p.level, 1);
  assert.ok(p.speed < 0);
  assert.equal(p.cleared, 0);
  assert.equal(p.nextHurdle, 1);
  const original = p.crashAt;
  ride(race, p.id, jump);
  assert.equal(p.jumpAt, null);
  at(race, crossing + 400);
  assert.ok(p.speed < cruise(1));
  at(race, crossing + 900);
  assert.ok(p.distance > race.hurdles[0]);
  near(p.speed, cruise(1));
  assert.equal(p.nextHurdle, 1);
  assert.equal(p.level, 1);
  assert.equal(p.crashAt, original);
});

test('a left or right swipe hits the adjacent active jockey and only the victim’s horse bucks', () => {
  const race = raceFor('abcd'), [a, b, c, d] = race.players;
  at(race, 500);
  a.distance += 30;
  assert.equal(rival(race,b,'left'),undefined);
  assert.match(ride(race,b.id,swipe('left')),/Gerte/);
  assert.equal(b.strikes,1);
  a.distance-=30;
  assert.equal(rival(race, b, 'left'), a);
  assert.equal(rival(race, b, 'right'), c);
  for (const side of ['left', 'LEFT', null, 1, {}, 'none']) {
    ride(race, a.id, {...swipe(side), target: d.id});
    assert.equal(a.attackUsed, false);
  }
  ride(race, b.id, {...swipe('left'), target: d.id});
  assert.equal(a.incoming.id,b.id);
  assert.equal(a.kickAt,null);
  ride(race, c.id, swipe('right'));
  at(race,1200);
  assert.equal(a.attackedBy, b.id);
  assert.equal(a.kickAt, race.now);
  assert.ok(a.speed < 0);
  assert.equal(b.kickAt, null);
  assert.equal(b.attackSide, 'left');
  near(b.attackAt, race.now-race.warning);
  assert.equal(b.attackUsed, true);
  ride(race, b.id, swipe('right'));
  assert.equal(c.attackedBy, null);
  assert.equal(d.attackedBy, c.id);
  assert.equal(c.attackSide, 'right');
  assert.equal(d.stunAt, race.now);
  assert.equal(d.kickAt, race.now);
  assert.equal(c.kickAt, null);
  const before = d.distance;
  at(race, 1400.01);
  assert.ok(d.distance < before);
  assert.equal(d.speed, BASE / 2);
  at(race, 1500);
  ride(race, a.id, hit);
  ride(race, d.id, swipe('left'));
  assert.equal(a.level, 0);
  assert.equal(d.attackUsed, false);
  at(race, 2500);
  ride(race, a.id, hit);
  assert.equal(a.level, 1);
  near(a.speed, cruise(1));
});

test('offline riders, retirements and finishers are skipped, shielded targets retain their lane', () => {
  const race = raceFor('abcde'), [a, b, c, d, e] = race.players;
  at(race, 300);
  b.online = false;
  assert.equal(rival(race, a, 'right'), c);
  b.online = true;
  b.finishAt = race.now;
  c.dnf = true;
  assert.equal(rival(race, a, 'right'), d);
  ride(race, a.id, swipe('right'));
  at(race,1000);
  assert.equal(d.attackedBy, a.id);
  at(race, 1600);
  assert.match(ride(race, e.id, swipe('left')), /geschützt/);
  assert.equal(d.attackedBy, a.id);
  assert.equal(e.attackUsed, false);
  at(race, 3001);
  ride(race, e.id, swipe('left'));
  at(race,3702);
  assert.equal(d.attackedBy, e.id);
  assert.equal(e.attackUsed, true);
});

test('frame-independent motion, true crossing times, shared podium ranks and no DNF points', () => {
  const race = raceFor('abcde');
  at(race, 500);
  ride(race, 'b', hit);
  ride(race, 'd', hit);
  at(race, 1250.123);
  ride(race, 'a', hit);
  race.players[4].dnf = true;
  const manyFrames = structuredClone(race);
  for (let t = 1500; t < LIMIT; t += 41) at(manyFrames, t);
  assert.equal(at(race, LIMIT), true);
  assert.equal(at(race, LIMIT + 1000), false);
  assert.deepEqual(race.places, [['b', 'd'], [], ['c']]);
  assert.deepEqual(race.winners, ['b', 'd']);
  assert.deepEqual(race.players.map(p => p.place), [4, 1, 3, 1, null]);
  assert.deepEqual(manyFrames.places, race.places);
  for (const p of race.players.slice(0, 4)) {
    near(p.finishAt, manyFrames.players[p.lane].finishAt);
    assert.equal(p.nextHurdle, race.hurdles.length);
    assert.equal(p.cleared, 0);
    assert.equal(p.speed, 0);
    assert.equal(p.distance, race.trackLength);
  }
  assert.ok(race.players[2].finishAt > race.startAt + arrival(race.trackLength));
});

test('a finished rider cannot hit or attack; repeated off-beat taps cannot stall the round', () => {
  const race = raceFor('ab'), [a, b] = race.players;
  let finalKick;
  for (let t = 10; t <= LIMIT + 100; t += 70) {
    at(race, t);
    if (b.beats.every(beat => Math.abs(beat - t) > race.window)) ride(race, b.id, hit);
    if (a.finishAt !== null) {
      if (finalKick === undefined) finalKick = a.kickAt;
      ride(race, a.id, hit);
      ride(race, a.id, jump);
      ride(race, a.id, swipe('right'));
    }
  }
  assert.equal(a.attackUsed, false);
  assert.equal(a.jumpAt, null);
  assert.equal(a.hitCount, 0);
  assert.equal(a.kickAt, finalKick);
  assert.equal(b.dnf, true);
  assert.deepEqual(race.places, [['a'], [], []]);
});

// A virtual clock lets the real room settle a whole race in a few frames.
class Socket extends EventEmitter {
  readyState = 1;
  bufferedAmount = 0;
  send(raw) {
    const msg = JSON.parse(raw);
    if (msg.type === 'state') this.state = msg.state;
    if (msg.type === 'error') this.error = msg.message;
  }
  close(code) {
    this.readyState = 3;
    this.code = code;
    this.emit('close');
  }
  command(type, extra = {}) { this.emit('message', JSON.stringify({type, ...extra})); }
}
function room(t, session, onStart) {
  const results = [];
  let now = 0;
  const leader = user('host');
  const game = createGame({host: leader, session, onStart, clock: () => now, onResult: r => results.push(r)});
  t.after(() => game.close());
  const join = id => {
    const ws = new Socket();
    game.connect(ws, user(id));
    return ws;
  };
  return {game, results, join, leader, host: join('host'), tick: t => now = 3000 + t};
}

test('Galopp: leader transfer never extends the 15 s reconnect window or grants offline priority points', t => {
  const {game, host, leader, join, tick, results} = room(t, true);
  const next = join('a'), guest = join('b');
  host.command('start');
  tick(0);
  host.close(1006);
  guest.close(1006);
  tick(5000);
  Object.assign(leader, user('a'));
  tick(15000);
  const late = join('b');
  assert.equal(late.state.players[2].dnf, true);
  assert.equal(late.state.players[0].dnf, true);
  assert.deepEqual(game.status().playerIds, ['a']);
  tick(LIMIT);
  next.command('hit');
  assert.equal(results.length, 1);
  assert.deepEqual(results[0].dnfIds, ['host','b']);
  const series = new PartySeries(['galopp','galopp'], new Set(['galopp']), 'host');
  for (const id of ['host','a','b']) series.choose(user(id), id === 'host' ? 0 : 1);
  series.start();
  series.finish(results[0], results[0].participants, new Set(), new Set(['host']));
  assert.deepEqual(series.history[0].awards, [{id:'a', place:1, points:5, bonus:false}]);
});

test('Galopp: returning before expiry keeps the seat even after handover and a slow frame', t => {
  const {host, leader, join, tick, results} = room(t, true);
  const next = join('a');
  host.command('start');
  tick(0);
  host.close(1006);
  Object.assign(leader, user('a'));
  tick(14999);
  const back = join('host');
  assert.equal(back.state.players[0].dnf, false);
  next.close(1006);
  tick(LIMIT);
  back.command('hit');
  assert.deepEqual(results[0].places, [['host'],[],[]]);
  assert.deepEqual(results[0].dnfIds, ['a']);
});

test('Galopp: crossing just before the reconnect deadline counts even on a late frame', t => {
  const ref = raceFor('a');
  at(ref, LIMIT);
  const finish = ref.players[0].finishAt - ref.startAt;
  for (const margin of [-10, 10]) {
    const {host, join, tick, results} = room(t, true);
    const other = join('a');
    host.command('start');
    tick(finish - 15000 + margin);
    host.close(1006);
    tick(finish + 20);
    other.command('hit');
    assert.deepEqual(results[0].places[0], margin > 0 ? ['host','a'] : ['a']);
  }
});

test('Galopp: last rider leaving with spectators ends the race even during countdown', t => {
  for (const started of [false, true]) {
    const {host, game, results, tick} = room(t, false);
    if (started) host.command('bot', {action:'add',level:1});
    host.command('start');
    const spectator = new Socket();
    game.watch(spectator, user('viewer'));
    if (started) { tick(500); host.command('hit'); }
    game.leave(user('host'));
    game.leave(user('host'));
    assert.equal(game.status().phase, 'finished');
    assert.deepEqual(results, [{participants:['host'], places:[[],[],[]], dnfIds:['host']}]);
  }
});

test('one press across alternate buttons, release hysteresis and short taps',()=>{
  const layout=[['crop',[0,33]]],pad={buttons:[{pressed:false}],axes:[0]}
  let prev=new Set()
  function sample(button,axis){
    pad.buttons[0].pressed=button
    pad.axes[0]=axis
    const now=samplePad(pad,layout,prev)
    const fired=now.has('crop')&&!prev.has('crop')
    prev=now
    return fired
  }
  assert.equal(sample(true,0),true)
  assert.equal(sample(true,.8),false)
  assert.equal(sample(false,.4),false)
  assert.equal(sample(false,.51),false)
  assert.equal(sample(false,.34),false)
  assert.equal(sample(false,.56),true)
  sample(false,0)
  for(const ms of [35,70,120]){
    let fired=0
    for(let t=0;t<100*(ms+55);t+=12)fired+=Number(sample(t%(ms+55)<ms,0))
    assert.equal(fired,100)
  }
})

test('a late reply cannot replace the last rehearsal reading, even after reset',()=>{
  const fields={},sent=[]
  const root={querySelector:id=>fields[id]??={}}
  const stats=timingStats(root,false,m=>sent.push(m))
  stats.tap(300,-22)
  stats.tap(450,17)
  assert.equal(fields['#tapOffset'].textContent,'+17 ms')
  stats.confirm({seq:1,ping:111},465)
  assert.equal(fields['#tapAck'].textContent,'…')
  stats.confirm({seq:2,ping:25},481)
  assert.equal(fields['#tapAck'].textContent,'31 ms')
  assert.equal(fields['#tapPing'].textContent,'25 ms')
  stats.reset()
  stats.tap(600,2,true)
  stats.confirm({seq:2,ping:200},700)
  assert.equal(fields['#tapOffset'].textContent,'Pause')
  assert.equal(fields['#tapAck'].textContent,'…')
  assert.deepEqual(sent,[1,2,3].map(seq=>({type:'rehearse',seq})))
  stats.reset()
})

test('rehearsal echoes only sequence and measured ping to the lobby sender',t=>{
  const {host,tick,game}=room(t,false)
  const ws=new Socket(),messages=[]
  ws.ping=data=>ws.token=data
  ws.send=data=>messages.push(JSON.parse(data))
  game.connect(ws,user('probe'))
  const before=host.state
  messages.length=0
  tick(-2976)
  ws.emit('pong',ws.token)
  for(const seq of [undefined,0,-1,'1',2.4,1])ws.command('rehearse',{seq,ping:999})
  assert.deepEqual(messages,[{type:'rehearsed',seq:1,ping:24}])
  assert.equal(host.state,before)
  host.command('start')
  messages.length=0
  ws.command('rehearse',{seq:2})
  assert.deepEqual(messages,[])
})

test('fractional clocks and measured RTT preserve inclusive beat windows',()=>{
  for(const ms of [15,40,95])for(const side of [-1,1])for(const delta of [-.001,0,.001]){
    const r=makeRace([user('a')],.15),p=r.players[0]
    const lag=20.13,offset=side*(ms+delta)
    at(r,r.interval+lag+offset)
    ride(r,'a',hit,lag)
    assert.deepEqual([p.divines,p.perfects,p.hitCount],[15,40,95].map(n=>Number(Math.abs(offset)<=n)),String(offset))
  }
})

test('parry and counter include their last allowed millisecond with fractional RTT',()=>{
  for(const left of [350.001,350,349.999,140.001,140,139.999]){
    const r=raceFor('ab'),[a,b]=r.players,lag=20.13
    at(r,500)
    ride(r,a.id,swipe('right'))
    at(r,1200-left+lag)
    ride(r,b.id,{type:'parry',side:'left',warning:b.incoming.at},lag)
    assert.equal(b.defended,Number(left<=350))
    assert.equal(a.attackedBy,left<=140?'b':null)
  }
})

test('interpolated jumps keep their grade and reward at every boundary',()=>{
  for(const c of courses)for(const step of [17,40,100]){
    for(const edge of [125,195,320,440,640])for(const delta of [-.001,0,.001]){
      const r=makeRace([user('a')],0,true,c.id),p=r.players[0]
      const t=arrival(c.hurdles[0]),ms=edge+delta
      for(let elapsed=0;elapsed<t-ms;elapsed+=step)at(r,elapsed)
      at(r,t-ms)
      ride(r,'a',jump)
      at(r,t+1)
      const grade=ms<125||ms>640?null:ms<=195?'risk':ms>=320&&ms<=440?'perfect':'safe'
      assert.deepEqual([p.jumpGrade,p.energy,p.riskUntil>0],[grade,grade==='perfect'?15:grade?8:0,grade==='risk'],
        [c.id,step,ms].join(' '))
    }
  }
})

for(const threshold of [1,500])test('strict finish boundary at '+threshold+' ms on every course',()=>{
  for(const c of courses)for(const delta of [-.001,0,.001])for(const ids of ['ab','ba']){
    const r=makeRace(ids.split('').map(user),0,true,c.id)
    const gap=threshold+delta
    for(const p of r.players){
      p.distance=c.length-BASE*(1+(p.id==='b'?gap/1000:0))
      p.nextHurdle=c.hurdles.length
    }
    at(r,2000)
    assert.deepEqual(r.winners,gap<1?['a','b']:['a'],c.id+' '+gap)
    assert.equal(!!r.photo,gap<500,c.id+' '+gap)
    assert.equal(raceAwards(r).some(a=>a.name==='Fotomodell'),gap>=1)
  }
})

test('a late command from the previous race cannot score in a rematch',t=>{
  const {host,join,tick,results}=room(t,false)
  const guest=join('guest')
  host.command('start')
  const previous=host.state.startAt
  tick(LIMIT+1000)
  host.command('hit')
  assert.equal(results.length,1)
  host.command('start')
  const {startAt}=host.state
  tick(startAt-3000+500)
  for(const type of ['jump','attack','hit'])guest.command(type,{startAt:previous,side:'left'})
  host.command('hit',{startAt})
  const p=host.state.players[1]
  assert.deepEqual([p.hitCount,p.jumpAt,p.attackUsed],[0,null,false])
  assert.equal(host.state.players[0].hitCount,1)
  guest.command('hit') // previous clients do not include a race identifier
  assert.equal(guest.state.players[1].hitCount,1)
})

test('only the host sets the track and riding styles, while fans can only react',t=>{
  const {game,host,join,tick}=room(t,false)
  const guest=join('guest'),viewer=new Socket()
  game.watch(viewer,user('viewer'))
  host.command('course',{id:'quick'})
  guest.command('course',{id:'long'})
  host.command('course',{id:'unknown'})
  viewer.command('start')
  assert.equal(guest.state.course,'quick')
  host.command('bot',{action:'add',level:2})
  const id=host.state.players[2].id
  host.command('bot',{action:'style',id,style:'jumper'})
  guest.command('bot',{action:'style',id,style:'fighter'})
  host.command('bot',{action:'style',id,style:'invalid'})
  host.command('bot',{action:'add',level:0})
  assert.ok(guest.state.players.slice(2).every(p=>p.persona==='jumper'&&p.botLevel===2))
  host.command('start')
  host.command('course',{id:'long'})
  viewer.command('attack',{side:'right'})
  tick(400)
  guest.command('react',{kind:'boo',id:'host'})
  viewer.command('react',{kind:'html',id:'host'})
  host.command('hit')
  assert.equal(host.state.reaction,undefined)
  assert.equal(host.state.players[0].hitCount,1)
  viewer.command('react',{kind:'cheer',id:'host'})
  viewer.command('react',{kind:'boo',id:'host'})
  game.updateUser(user('guest'))
  assert.equal(host.state.reaction.kind,'cheer')
  assert.equal(host.state.course,'quick')
  assert.equal(host.state.players.length,4)
  assert.equal(host.state.players[0].energy,12)
})

test('jump scale runs from early to late and matches the scoring boundaries',()=>{
  assert.equal(jumpPosition(windowMs.early),'0%')
  assert.equal(jumpPosition(windowMs.late),'100%')
  assert.deepEqual(jumpStops,[440,320,195].map(jumpPosition))
  for(const [ms,grade] of [[640,'safe'],[441,'safe'],[440,'perfect'],[320,'perfect'],
    [319,'safe'],[196,'safe'],[195,'risk'],[125,'risk']]){
    assert.equal(jumpGrade(ms),grade)
  }
})

test('clean, perfect and last-moment takeoff give distinct rewards',()=>{
  for(const [age,grade,energy] of [[560,'safe',8],[380,'perfect',15],[160,'risk',8]]){
    const race=raceFor('a'),p=race.players[0],crossing=arrival(race.hurdles[0])
    at(race,crossing-age)
    ride(race,p.id,jump)
    at(race,crossing+1)
    assert.equal(p.jumpGrade,grade)
    assert.equal(p.energy,energy)
    near(p.speed,grade==='risk'?BASE*1.06:BASE)
    at(race,crossing+1250)
    near(p.speed,BASE)
  }
})

test('portraits are cosmetic, bounded and only editable for your own seat before the start',t=>{
  const {host,join}=room(t,false)
  const guest=join('guest')
  const [a,b]=host.state.players
  host.command('portrait',{index:1})
  guest.command('portrait',{index:21,id:a.id})
  for(const index of [22,-1,1.5,null,'3',false])guest.command('portrait',{index})
  assert.deepEqual(host.state.players.map(p=>[p.name,p.portrait]),[[a.name,1],[b.name,21]])
  host.command('portrait',{index:0})
  assert.equal(guest.state.players[0].portrait,undefined)
  host.command('start')
  guest.command('portrait',{index:10})
  assert.equal(host.state.players[1].portrait,21)
})

test('only the host can configure bots between races and human players have priority', t => {
  const {game, join, host, tick} = room(t, false);
  const add = level => host.command('bot', {action:'add', level});
  for (const invalid of [-1, 3, 0.1, '1', null, false]) add(invalid);
  assert.equal(game.status().count, 1);
  for (let i=0; i<12; i++) add(i%3);
  assert.equal(game.status().count, 12);
  assert.equal(game.status().replaceable, true);
  assert.equal(new Set(host.state.players.map(p=>p.avatar)).size, 12);
  const guest = join('guest');
  assert.equal(guest.state.spectators, 0);
  assert.equal(guest.state.players.filter(p=>p.botLevel!=null).length, 10);
  const id = guest.state.players[2].id;
  guest.command('bot', {action:'remove', id});
  assert.match(guest.error, /Host/);
  host.command('bot', {action:'level', id, level:2});
  assert.equal(guest.state.players[2].botLevel, 2);
  host.command('bot', {action:'remove', id: 'guest'});
  host.command('bot', {action:'remove', id:guest.state.players.at(-1).id});
  assert.equal(host.state.players.length, 11);
  host.command('start');
  assert.equal(game.status().replaceable, false);
  host.command('bot', {action:'remove', id});
  const late = join('late');
  assert.equal(late.state.spectators, 1);
  tick(500);
  guest.command('attack', {side:'right'});
  tick(1201);
  guest.command('jump');
  game.updateUser(user('guest'));
  assert.equal(host.state.players[2].received,1);
  tick(LIMIT);
  host.command('hit');
  assert.equal(host.state.players[2].id, id);
  host.command('start');
  assert.equal(host.state.players[2].id, 'late');
  assert.equal(host.state.players[3].botLevel, 2);
  assert.equal(host.state.players[3].hitCount, 0);
  assert.equal(host.state.players[3].attackedBy, null);
});

test('AI uses the normal race clock and three distinct timing and jumping profiles', () => {
  function run(seed, interval) {
    const random = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const race = makeRace([0,1,2].map(botLevel=>({...user('bot'+botLevel),botLevel})), 121.25);
    const step = raceClock(race, random);
    step(race.startAt-1);
    assert.ok(race.players.every(p=>!p.hitCount && !p.distance));
    for(let t=0;t<LIMIT;t+=interval) step(race.startAt+t);
    step(race.endAt);
    assert.equal(race.phase, 'finished');
    return race.players;
  }
  const coarse=run(77,LIMIT), fine=run(77,37);
  coarse.forEach((p,i)=>{
    near(p.finishAt,fine[i].finishAt);
    for(const key of ['hitCount','perfects','cleared','attackUsed','place'])assert.equal(p[key],fine[i][key]);
  });
  const races=Array.from({length:24},(_,i)=>run(1000+i,LIMIT));
  for(const key of ['hitCount','perfects','cleared','bestCombo','attackUsed','finishAt']){
    const totals=[0,1,2].map(i=>races.reduce((sum,r)=>sum+r[i][key],0));
    if(key==='finishAt')totals.reverse();
    assert.ok(totals[0]<totals[1] && totals[1]<totals[2], key+' '+totals);
  }
});

test('AI rounds early and late taps symmetrically on the 20 ms clock', () => {
  for (const sign of [0, 1]) {
    const race = makeRace([{...user('bot'),botLevel:0}], 0);
    // Attack plan, then a takeoff and its timing for every hurdle.
    const choices = [...Array(2 + 2 * race.hurdles.length).fill(.25), .9, .99, sign];
    raceClock(race, () => choices.shift() ?? .5)(race.startAt + race.interval + 100);
    const [p] = race.players;
    assert.equal(p.hitCount, 1);
    assert.equal(p.offset, sign ? 80 : -80);
  }
});

test('AI still spends full gauges early on the long course and saves one for defence', () => {
  for (const persona of ['tactics','late']) {
    const race = makeRace([{...user('bot'),botLevel:1,persona}, user('human')], 0, true, 'long');
    const [p] = race.players;
    const step = raceClock(race, () => .5);
    p.energy = 100;
    step(race.startAt + 900);
    assert.ok(p.turboUntil > race.now);
    step(p.turboUntil);
    p.energy = 100;
    race.players[1].distance = p.distance;
    ride(race, 'human', swipe('left'));
    assert.ok(p.incoming);
    step(race.now + 20);
    assert.equal(p.incoming, null);
    assert.equal(p.defended, 1);
    assert.equal(p.energy, 0);
  }
});

test('bots take podium places but only humans enter session scoring and dashboard reports', t => {
  const starts=[];
  const {host, tick, results}=room(t, true, ids=>starts.push(ids));
  host.command('bot',{action:'add',level:2});
  host.command('start');
  assert.deepEqual(starts,[['host']]);
  const bot=host.state.players[1].id;
  tick(LIMIT);
  host.command('hit');
  assert.deepEqual(results,[{participants:['host'],places:[[bot],['host'],[]]}]);
  const series=new PartySeries(['galopp','galopp'],new Set(['galopp']),'host');
  series.choose(user('host'),0);
  series.start(['host']);
  series.finish(results[0]);
  assert.deepEqual(series.history[0].awards,[{id:'host',place:2,points:6,bonus:true}]);
});

test('room locks a session finish, replaces stale sockets, accepts reconnect, rejects spectators and reports once', t => {
  const {game, results, join, host, tick} = room(t, true);
  const second = join('a'), third = join('b');
  third.command('start');
  assert.match(third.error, /Host/);
  host.command('start');
  assert.equal(host.state.phase, 'countdown');
  assert.equal(game.status().phase, 'running');
  const viewer = join('viewer');
  assert.equal(viewer.state.spectators, 1);
  tick(500);
  viewer.command('attack', {side: 'left'});
  second.command('attack', {side: 'right'});
  host.command('hit');
  tick(1201);
  host.command('jump');
  second.close(1006);
  assert.equal(host.state.players[1].online, false);
  const back = join('a');
  assert.equal(back.state.players[1].attackUsed, true);
  assert.equal(back.state.players[2].attackedBy, 'a');
  assert.equal(back.state.players[2].kickAt, back.state.players[2].stunAt);
  assert.equal(back.state.players[1].kickAt, null);
  const next = join('a');
  assert.equal(back.code, 4002);
  back.command('hit');
  assert.equal(next.state.players[1].hitCount, 0);
  game.updateUser({id: 'a', name: 'Neu', avatar: 1});
  assert.equal(host.state.players[1].name, 'Neu');
  assert.equal(host.state.players[1].leftId, 'host');
  assert.equal(host.state.players[1].rightId, 'b');
  assert.equal(host.state.players[0].leftId, null);
  tick(LIMIT + 1000);
  host.command('hit');
  assert.equal(host.state.phase, 'finished');
  assert.deepEqual(results, [{participants: ['host', 'a', 'b'], places: [['host'], ['a'], ['b']]}]);
  for (const type of ['lobby', 'start', 'hit']) host.command(type);
  assert.equal(game.status().phase, 'finished');
  assert.equal(results.length, 1);
  game.close();
  assert.equal(host.code, 4001);
});

test('12 seats, lobby queue, voluntary forfeit, solo play, host rematch and a fresh attack', t => {
  const {game, results, join, host, tick} = room(t, false);
  for (let i = 1; i <= 12; i++) join('p' + i);
  assert.equal(game.status().count, 12);
  assert.equal(host.state.spectators, 1);
  game.leave({id: 'p1'});
  assert.equal(host.state.spectators, 0);
  assert.equal(host.state.players.at(-1).id, 'p12');
  host.command('start');
  tick(1200);
  host.command('attack', {side: 'right'});
  for (let i = 2; i <= 12; i++) game.leave({id: 'p' + i});
  assert.equal(host.state.players[0].attackUsed, true);
  tick(LIMIT + 1000);
  host.command('hit');
  assert.deepEqual(results[0].places, [['host'], [], []]);
  host.command('lobby');
  assert.equal(host.state.phase, 'lobby');
  host.command('start');
  assert.equal(host.state.players.length, 1);
  assert.equal(host.state.players[0].attackUsed, false);
  tick(2 * LIMIT + 5000);
  host.command('hit');
  assert.equal(results.length, 2);
  host.command('start');
  assert.equal(host.state.phase, 'countdown');
});

test('loopback clients see the same start, timed hit, other rider’s jump and their own collision', async t => {
  const server = new WebSocketServer({host: '127.0.0.1', port: 0});
  await once(server, 'listening');
  let now = 0;
  const game = createGame({host: user('host'), clock: () => now});
  t.after(() => {
    game.close();
    for (const ws of server.clients) ws.terminate();
    server.close();
  });
  server.on('connection', (ws, req) => game.connect(ws, user(req.url.slice(1))));
  async function connect(id) {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/' + id);
    const [welcome] = await once(ws, 'message', {signal: AbortSignal.timeout(3000)});
    assert.deepEqual(JSON.parse(welcome), {type: 'welcome', id});
    return ws;
  }
  const host = await connect('host');
  const guest = await connect('guest');
  async function waitFor(phase, check = () => true) {
    const signal = AbortSignal.timeout(3000);
    while (true) {
      const {state} = JSON.parse((await once(guest, 'message', {signal}))[0]);
      if (state?.phase === phase && check(state)) return state;
    }
  }
  host.send('{"type":"start"}');
  const state = await waitFor('countdown');
  assert.equal(state.players[0].rightId, 'guest');
  assert.equal(state.players[1].leftId, 'host');
  now = state.startAt + state.beats[0];
  guest.send('{"type":"hit"}');
  const frame = await waitFor('race', s => s.players[1].level > 0);
  assert.equal(frame.players[1].level, 1);
  const first = state.startAt + arrival(state.hurdles[0]);
  now = first - 380;
  host.send('{"type":"jump"}');
  const jumping = await waitFor('race', s => s.players[0].jumpAt !== null);
  assert.equal(jumping.players[0].nextHurdle, 0);
  now = first + 12;
  const landed = await waitFor('race', s => s.players[0].cleared === 1);
  near(landed.players[0].clearAt, first);
  assert.equal(landed.players[0].crashAt, null);
  assert.ok(landed.players[1].crashAt > state.startAt);
  assert.equal(landed.players[1].cleared, 0);
});
