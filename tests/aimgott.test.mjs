import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createGame } from '../app/games/aimgott/index.mjs';
import { ShootingRange } from '../app/games/aimgott/range.mjs';
import { maps } from '../app/public/aimgott/maps.js';
import { weapon, cooldown, DISTANCES, RADIUS, radiusX, radiusY, targetAt } from '../app/public/aimgott/geometry.js';
import { PartySeries } from '../app/series.mjs';

const user = id => ({id, name: id.toUpperCase(), avatar: 3});
const rangeFor = (ids, random = () => 0) =>
  new ShootingRange([...ids].map(id => ({...user(id), online: true})), 0, random);
const shot = (s, at = s.now) => {
  const t = targetAt(s.target, at);
  return {type: 'shoot', roundId: s.roundId, targetId: t?.id ?? null, x: t?.x ?? .5, y: t?.y ?? .5};
};
const legStart = leg => 3000 + (leg - 1) * (180000 + 1500);
const stageStart = stage => legStart(stage * 2 - 1);
const LAST = legStart(7);

test('a late empty rifle shot cannot lock the AWP in the next leg', () => {
  const range = rangeFor('a');
  const s = range.state;
  range.advance(legStart(4));
  const pending = {...shot(s), leg: s.leg};
  assert.equal(pending.targetId, null);
  range.advance(legStart(5));
  assert.equal(s.stage, 3);
  assert.equal(range.shoot('a', pending), undefined);
  assert.equal(s.players[0].shots, 0);
  assert.equal(s.players[0].cooldownUntil, 0);
  assert.equal(range.shoot('a', {...pending, leg: 5}), 'miss');
});

test('moving AWP plate expires at the slot boundary even with frame grace', () => {
  for (const delta of [-1, 0, 1]) {
    const range = rangeFor('a');
    const s = range.state;
    range.advance(legStart(6));
    range.advance(legStart(6) + 650);
    const end = legStart(6) + 9000;
    const packet = {...shot(s, end - 45), leg: 6, aimAt: end - 45};
    range.advance(end + delta);
    const notes = [];
    assert.equal(range.shoot('a', packet, msg => notes.push(msg)), delta < 0 ? 'hit' : undefined);
    assert.equal(s.players[0].score, delta < 0 ? 1 : 0);
    assert.equal(s.players[0].misses, 0);
    assert.deepEqual(notes.map(m => m.winnerId), delta < 0 ? [] : [null]);
  }
});

test('six-second slots, hidden delays, varying angles, three-minute leg limits and no overall cap', () => {
  const range = rangeFor('a', () => .99999);
  const s = range.state, ids = new Set();
  range.advance(2999);
  assert.equal(s.phase, 'countdown');
  assert.equal(s.leg, 1);
  assert.equal(s.startAt, 3000);
  assert.equal(s.endAt, 183000);
  assert.equal(range.shoot('a', shot(s)), undefined);
  let prev;
  for (let i = 0; i < 30; i++) {
    const start = s.startAt + i * 6000;
    range.advance(start + 1649);
    assert.equal(s.phase, 'running');
    assert.equal(s.number, i + 1);
    assert.equal(s.target, null);
    assert.equal('nextAt' in s, false);
    range.advance(start + 1650);
    const target = s.target;
    ids.add(target.id);
    assert.equal(target.depth, 17);
    assert.ok(target.x >= .193 && target.x <= .807 && target.y >= .29 && target.y <= .607);
    if (prev) assert.ok(Math.abs(target.x - prev.x) > .25);
    prev = target;
    assert.equal(target.shownAt, start + 1650);
    range.advance(start + 5999);
    assert.equal(s.target, target);
  }
  assert.equal(ids.size, 30);
  range.advance(s.endAt);
  assert.equal(s.target, null);
  assert.deepEqual(s.winners, [null]);
  range.advance(s.nextStageAt + 1650);
  assert.equal(s.stage, 1);
  assert.equal(s.leg, 2);
  assert.equal(s.number, 31);
  assert.ok(s.target);
  range.advance(LAST);
  assert.equal(s.phase, 'finished');
  assert.deepEqual(s.winners, Array(6).fill(null));
  assert.deepEqual(s.places, [['a']]);
  assert.equal(range.advance(LAST + 1), false);
});

test('rifle and AWP vary angles and distances without repeating depth, including across shuffles', () => {
  assert.deepEqual(DISTANCES, {1: [9,13,17], 2: [23,27,32,38], 3: [46,56,68,82,94]});
  let seed = 12;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const direction = t => {
    const v = [(t.x - .5) * 2, (t.y - .5) * 1.125, 1];
    return v.map(n => n / Math.hypot(...v));
  };
  // Constant sources also exercise the bounded angular fallback at each edge.
  for (const rng of [random, () => 0, () => .999999]) {
    const range = rangeFor('a', rng), s = range.state;
    range.advance(5000);
    let previous = s.target;
    for (const [stage, slot, left, right, top, bottom] of [
      [2, 6000, .21, .79, .30, .54], [3, 9000, .18, .82, .23, .515],
    ]) {
      const distances = new Set(), horizontal = [], vertical = [];
      const start = stageStart(stage);
      for (let at = start; at < start + 180000; at += slot) {
        range.advance(at);
        assert.equal(s.stage, stage);
        assert.equal(s.target, null);
        range.advance(at + 1650);
        const target = s.target;
        const {x, y, depth} = target;
        assert.ok(x >= left && x <= right && y >= top && y <= bottom);
        assert.ok(DISTANCES[stage].includes(depth));
        assert.notEqual(depth, previous.depth);
        assert.equal(distances.has(depth), false);
        distances.add(depth);
        if (distances.size === DISTANCES[stage].length) distances.clear();
        const a = direction(previous), b = direction(target);
        assert.ok(a.reduce((sum, n, i) => sum + n * b[i], 0) <= Math.cos(Math.PI / 15) + 1e-12);
        previous = target;
        horizontal.push(x);
        vertical.push(y);
        range.advance(at + slot - 1);
        assert.equal(s.target, target);
      }
      if (rng === random) {
        assert.ok(Math.max(...horizontal) - Math.min(...horizontal) > .4);
        assert.ok(Math.max(...vertical) - Math.min(...vertical) > .15);
        assert.ok(horizontal.some((x, i) => i && (x < .5) === (horizontal[i - 1] < .5)));
      }
      range.advance(start + 180000);
      assert.equal(s.target, null);
      assert.equal(s.nextStageAt, start + 181500);
    }
    assert.equal(s.number, 30 * 4 + 20);
  }
});

test('moving legs cycle three smooth paths, stay in bounds and share a deterministic frame clock', () => {
  assert.equal(targetAt(null, 5000), null);
  for (const rng of [() => 0, () => .5, () => .999999]) {
    const range = rangeFor('a', rng), s = range.state;
    for (const [leg, slot, left, right, top, bottom] of [
      [2, 6000, .193, .807, .29, .607], [4, 6000, .21, .79, .30, .54], [6, 9000, .18, .82, .23, .515],
    ]) {
      range.advance(legStart(leg - 1) + 1650);
      assert.equal(targetAt(s.target, s.now + 400), s.target);
      const depths = new Set();
      for (let i = 0; i < 6; i++) {
        range.advance(legStart(leg) + 1650 + i * slot);
        const t = s.target, {kind, period} = t.motion;
        const copy = structuredClone(t);
        assert.equal(kind, ['horizontal','arch','vertical'][i % 3]);
        assert.deepEqual(targetAt(t, t.shownAt - 1000), t);
        const extreme = targetAt(t, t.shownAt + period / 4);
        assert.equal(extreme.x === t.x, kind === 'vertical');
        assert.equal(extreme.y === t.y, kind === 'horizontal');
        for (let j = 0; j <= 100; j++) {
          const sample = t.shownAt + j * period / 100;
          const point = targetAt(t, sample);
          assert.ok(point.x >= left - 1e-12 && point.x <= right + 1e-12);
          assert.ok(point.y >= top - 1e-12 && point.y <= bottom + 1e-12);
          const repeated = targetAt(t, sample + period);
          assert.ok(Math.hypot(point.x - repeated.x, point.y - repeated.y) < 1e-12);
        }
        assert.deepEqual(t, copy);
        assert.deepEqual(targetAt(copy, t.shownAt + period / 4), extreme);
        depths.add(t.depth);
      }
      if (s.stage > 1) assert.deepEqual(depths, new Set(DISTANCES[s.stage]));
    }
  }
});

test('a moving shot can use only the last 120 ms of server motion and never client-supplied geometry', () => {
  // At 94 metres the first 120 ms of movement exceed the radius of the plate.
  const reveal = legStart(6) + 1650;
  for (const [delay, aimAt, expected] of [
    [120, reveal, reveal], [80, -1, reveal], [640, -1, reveal + 520],
    [640, reveal + 590, reveal + 590], [640, 1e30, reveal + 640], [640, undefined, reveal + 640],
  ]) {
    const range = rangeFor('ab', () => .999999), s = range.state;
    range.advance(reveal);
    assert.equal(s.target.depth, 94);
    const initial = shot(s);
    range.advance(reveal + delay);
    for (const invalid of [NaN, Infinity, -Infinity, '10', null, [], {}, true]) {
      assert.equal(range.shoot('a', {...initial, aimAt: invalid}), undefined);
    }
    assert.equal(s.players[0].cooldownUntil, 0);
    if (delay === 120) assert.equal(range.shoot('b', initial), 'miss');
    if (delay === 640) {
      assert.equal(range.shoot('b', {...initial, aimAt: reveal, motion: null, depth: 1}), 'miss');
    }
    const aim = shot(s, expected);
    assert.equal(range.shoot('a', {...aim, aimAt}), 'hit');
    assert.equal(s.lastHit.x, aim.x);
    assert.equal(s.lastHit.y, aim.y);
    assert.equal(s.lastHit.at, reveal + delay);
    assert.equal(s.lastHit.ms, delay);
    assert.equal(s.players[0].cooldownUntil, s.now + 1050);
    assert.equal(range.shoot('b', {...aim, aimAt: reveal}), undefined);
    assert.equal(s.players[1].score, 0);
  }
});

test('first valid hit wins, no duplicate, stale score, extra point or wait for the full slot', () => {
  const range = rangeFor('ab'), s = range.state;
  range.advance(3650);
  const expired = shot(s);
  range.advance(9000);
  assert.equal(s.target, null);
  range.advance(9650);
  const current = shot(s);
  assert.notEqual(current.targetId, expired.targetId);
  assert.equal(range.shoot('a', expired), undefined);
  range.advance(9811);
  assert.equal(range.shoot('b', {...current, id: 'a', time: 0, score: 11}), 'hit');
  for (const id of ['a','b']) assert.equal(range.shoot(id, current), undefined);
  assert.equal(s.lastHit.playerId, 'b');
  assert.equal(s.lastHit.ms, 161);
  assert.deepEqual(s.players.map(p => [p.score, p.cooldownUntil]), [[0,0],[1,10031]]);
  range.advance(10460);
  assert.equal(s.target, null);
  range.advance(10461);
  assert.equal(s.number, 3);
  assert.ok(s.target);
  assert.equal(range.shoot('b', current), undefined);
  range.advance(s.endAt);
  assert.deepEqual(s.winners, ['b']);
  range.advance(LAST);
  assert.deepEqual(s.places, [['b'], ['a']]);
});

test('server validates projected circular hit area and rejects altered client geometry at all depths', () => {
  assert.equal(RADIUS, .49);
  for (const stage of [1,2,3]) for (const [i, depth] of DISTANCES[stage].entries()) {
    const range = rangeFor('ab', () => (i + .5) / DISTANCES[stage].length), s = range.state;
    const now = stageStart(stage) + 2000;
    range.advance(now);
    assert.equal(s.target.depth, depth);
    const aim = shot(s);
    for (const bad of [{x: '0.18'}, {x: false}, {x: NaN}, {x: -1}, {y: Infinity},
      {y: 1.1}, {roundId: 'earlier'}, {targetId: undefined}, {targetId: 1}]) {
      assert.equal(range.shoot('b', {...aim, ...bad}), undefined);
    }
    assert.equal(range.shoot('viewer', aim), undefined);
    assert.equal(radiusX(depth), .49 / (2 * depth));
    assert.equal(radiusY(depth), .49 / (1.125 * depth));
    assert.equal(range.shoot('b', {...aim, depth: 1,
      x: aim.x + radiusX(depth) * .8, y: aim.y + radiusY(depth) * .8}), 'miss');
    const until = now + cooldown(stage, 'ct');
    assert.equal(s.players[1].cooldownUntil, until);
    range.advance(until - 1);
    assert.equal(range.shoot('b', aim), undefined);
    range.advance(until);
    assert.equal(range.shoot('b', {...aim, y: aim.y + radiusY(depth) * .99}), 'hit');
  }
});

test('three kills advance each leg, weapons change every second leg and AWP hits lock the weapon', () => {
  const range = rangeFor('ab'), s = range.state;
  assert.deepEqual([weapon(1,'ct'),weapon(2,'ct'),weapon(2,'t'),weapon(3,'t')], ['pistol','m4','ak','awp']);
  assert.deepEqual([cooldown(1,'ct'),cooldown(2,'ct'),cooldown(2,'t'),cooldown(3,'t')], [220,100,115,1050]);
  s.players[1].side = 't';
  let at = s.startAt;
  for (let leg = 1; leg <= 6; leg++) {
    const stage = Math.ceil(leg / 2);
    const i = stage === 2 ? 1 : 0, p = s.players[i];
    range.advance(at);
    assert.equal(s.leg, leg);
    assert.equal(s.stage, stage);
    assert.equal(s.endAt, at + 180000);
    assert.equal(p.kills, 0);
    assert.equal(s.nextStageAt, 0);
    assert.equal(range.shoot(p.id, shot(s)), 'miss');
    assert.equal(p.cooldownUntil, at + cooldown(stage, p.side));
    for (let n = 1; n <= 3; n++) {
      range.advance(at + 650);
      assert.ok(s.target);
      assert.equal(!!s.target.motion, leg % 2 === 0);
      if (stage === 3) assert.equal(range.shoot(p.id, shot(s)), undefined);
      at += 1050;
      range.advance(at);
      assert.equal(range.shoot(p.id, shot(s)), 'hit');
      assert.equal(p.kills, n);
      assert.equal(p.cooldownUntil, at + cooldown(stage, p.side));
    }
    assert.equal(s.winners[leg - 1], p.id);
    assert.equal(s.nextStageAt, at + 1500);
    at = s.nextStageAt;
    range.advance(at - 1);
    assert.equal(s.target, null);
    assert.equal(s.stage, stage);
    assert.equal(range.shoot('b', shot(s)), undefined);
  }
  range.advance(at);
  assert.equal(s.phase, 'finished');
  assert.deepEqual(s.winners, ['a','a','b','b','a','a']);
  assert.deepEqual(s.players.map(p => p.score), [12,6]);
  assert.equal(s.number, 18);
  assert.deepEqual(s.places, [['a'],['b']]);
});

test('equal totals share one rank, timeout ties have no winner, forfeits do not rank', () => {
  const range = rangeFor('abcd'), s = range.state;
  range.advance(3650);
  range.advance(3800);
  range.shoot('a', shot(s));
  range.advance(4450);
  range.advance(4900);
  range.shoot('b', shot(s));
  s.players[3].dnf = true;
  range.advance(5550);
  assert.equal(range.shoot('d', shot(s)), undefined);
  range.advance(LAST);
  assert.deepEqual(s.winners, Array(6).fill(null));
  assert.deepEqual(s.places, [['a','b'],[],['c']]);
});

class Socket extends EventEmitter {
  readyState = 1;
  events = [];
  send(json) {
    const data = JSON.parse(json);
    if (data.type === 'state') this.state = data.state;
    else this.events.push(data);
  }
  close(code) {
    this.readyState = 3;
    this.code = code;
    this.emit('close');
  }
  command(msg) { this.emit('message', Buffer.from(JSON.stringify(msg))); }
}

function open(t, series, random = () => 0) {
  let now = 0;
  const results = [], pauses = [], starts = [];
  const room = createGame({host: user('host'), session: !!series, clock: () => now, random,
    onStart: ids => starts.push(ids),
    onPause: paused => pauses.push([now, paused]),
    onResult: result => {
      results.push(result);
      if (series) assert.equal(series.finish(result), true);
    }});
  t.after(() => room.close());
  function join(id) {
    const ws = new Socket();
    room.connect(ws, user(id));
    const welcome = ws.events.shift();
    assert.equal(welcome.type, 'welcome');
    assert.equal(welcome.id, id);
    return ws;
  }
  function at(ms) {
    now = ms;
    t.mock.timers.tick(20);
  }
  return {room, results, pauses, starts, join, host: join('host'), at};
}

test('1,000 close races give a single private explanation without a second score, miss or lock', () => {
  for (let n = 0; n < 1000; n++) {
    const range = rangeFor('ab'), s = range.state, notices = [];
    range.advance(3650);
    const aim = shot(s), notify = data => notices.push(data);
    const winner = n % 2 ? 'b' : 'a', second = n % 2 ? 'a' : 'b';
    assert.equal(range.shoot(winner, aim), 'hit');
    range.advance(3650 + [0, 40, 100, 500][n % 4]);
    const before = structuredClone(s);
    for (const id of [second, second, winner]) assert.equal(range.shoot(id, aim, notify), undefined);
    assert.deepEqual(notices, [{type:'lateShot', roundId:s.roundId, leg:1, targetId:aim.targetId, winnerId:winner}]);
    assert.deepEqual(s, before);
    assert.equal(s.players.reduce((sum,p) => sum + p.score, 0), 1);
    assert.equal(s.players.find(p => p.id === second).cooldownUntil, 0);
  }
});

test('only eligible shooters hear about expired and round-winning targets, including in the break', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {host, join, at} = open(t);
  const second = join('second'), third = join('third');
  host.command({type:'custom',activate:true,goal:1,enabled:[]});
  host.command({type:'start'});
  const viewer = join('viewer');
  at(3650);
  const expired = shot(host.state);
  at(9040);
  for (const patch of [{roundId:'old'},{targetId:'unknown'},{x:-1},{aimAt:'bad'}]) {
    second.command({...expired,...patch});
  }
  viewer.command(expired);
  second.command(expired);
  second.command(expired);
  assert.deepEqual(second.events, [{type:'lateShot',roundId:expired.roundId,leg:1,targetId:expired.targetId,winnerId:null}]);
  at(9501);
  third.command(expired);
  at(9650);
  const aim = shot(host.state);
  host.command(aim);
  assert.ok(host.state.nextStageAt);
  at(9750);
  second.command(aim);
  viewer.command(aim);
  assert.equal(second.events.length, 2);
  assert.equal(second.events[1].winnerId, 'host');
  assert.equal(second.events[1].targetId, aim.targetId);
  assert.equal(second.state.lateCounts, undefined);
  at(11200);
  third.command(aim);
  at(LAST);
  assert.deepEqual(second.state.lateCounts, {claimed:1,expired:1});
  assert.equal(second.state.players[1].shots, 0);
  assert.equal(second.state.players[1].misses, 0);
  for (const client of [host, third, viewer]) {
    assert.deepEqual(client.events, []);
    assert.equal(client.state.lateCounts, undefined);
  }
  host.command({type:'start'});
  at(LAST + 3700);
  second.command(aim);
  assert.equal(second.events.length, 2);
  assert.equal(second.state.lateCounts, undefined);
});

test('attempt numbers follow private replies only, even when two shooters use the same number', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {host, join, at} = open(t);
  const guest = join('guest');
  host.command({type:'start'});
  at(3650);
  const aim = shot(host.state);
  host.command({...aim,y:0,attempt:7});
  assert.deepEqual(host.events,[{type:'miss',until:3870,attempt:7}]);
  at(3870);
  guest.command({...aim,attempt:7});
  host.command({...aim,attempt:8});
  assert.equal(host.events[1].type,'lateShot');
  assert.equal(host.events[1].attempt,8);
  assert.deepEqual(guest.events,[]);
  assert.equal(JSON.stringify(guest.state).includes('"attempt"'),false);
  at(4520);
  host.command({...shot(host.state),y:0,attempt:{invalid:true}});
  assert.deepEqual(host.events[2],{type:'miss',until:4740});
});

test('extra and main target keep independent outcomes, including delayed expiry ticks', () => {
  const range = new ShootingRange(['a','b','c'].map(id=>({...user(id),online:true})),0,()=>0,'arcade');
  const s = range.state, notices = [], notify = data => notices.push(data);
  range.advance(4200);
  const main = shot(s), extra = shot({...s,target:s.extra});
  assert.equal(range.shoot('a', extra), 'hit');
  assert.equal(range.shoot('b', main), 'hit');
  range.advance(4300);
  for (const aim of [extra,main]) range.shoot('c', aim, notify);
  assert.deepEqual(notices.map(e=>e.winnerId), ['a','b']);
  range.advance(9200);
  const next = shot({...s,target:s.extra}), until = s.extra.until;
  range.advance(until + 100);
  range.shoot('b', next, notify);
  assert.equal(notices[2].winnerId, null);
  range.advance(until + 501);
  range.shoot('a', next, notify);
  assert.equal(notices.length, 3);
  assert.equal(range.endedTargets.size, 0);
});

test('teammates share the goal on standard targets and tied teams share first place', () => {
  const people = ['a','b','c','d'].map((id,i)=>({...user(id),online:true,side:i<2?'ct':'t'}));
  const game = new ShootingRange(people,0,()=>0,'classic',undefined,true);
  const s = game.state;
  let start=s.startAt;
  for(const ids of [['a','b','a'],['c','d','c']]){
    for(const [index,id] of ids.entries()){
      game.advance(start+(index+1)*650);
      assert.equal(game.shoot(id,shot(s)),'hit');
      assert.equal(!!s.nextStageAt,index===2);
    }
    start=s.nextStageAt;
  }
  game.advance(LAST);
  assert.deepEqual(s.winners,['ct','t',null,null,null,null]);
  assert.deepEqual(s.places,[['a','b','c','d'],[]]);
});

test('team mode requires both sides and locks sides during play', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {host, join, at, results} = open(t);
  const a = join('a');
  a.command({type:'teams',teams:true});
  assert.equal(host.state.teams,false);
  host.command({type:'teams',teams:true});
  assert.deepEqual(host.state.players.map(p=>p.side), ['ct','t']);
  a.command({type:'side',side:'ct'});
  host.command({type:'start'});
  assert.equal(host.state.phase,'lobby');
  host.command({type:'bot',level:2});
  assert.deepEqual(host.state.players.map(p=>p.side), ['ct','ct','t']);
  host.command({type:'start'});
  host.command({type:'teams',teams:false});
  a.command({type:'side',side:'t'});
  assert.equal(host.state.teams,true);
  assert.equal(host.state.players[1].side,'ct');
  for(let now=3000;now<65000&&!results.length;now+=100)at(now);
  assert.deepEqual(host.state.winners,Array(6).fill('t'));
  assert.deepEqual(results[0].places,[[],['host','a']]);
  assert.equal(host.state.report.awards.some(award=>award.name==='Rundensieger'),false);
});

test('sights are per seat, bounded, temporary and independent of scoring', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {room, host, join, at} = open(t);
  const guest = join('a');
  room.updateUser({...user('a'), profileColor:'#52DFFF'});
  host.command({type:'bot',level:0});
  host.command({type:'start'});
  const viewer = join('viewer');
  const {roundId} = host.state;
  const aim = {type:'aim', roundId, leg:1, x:.12, y:.33, id:'host'};
  guest.command(aim);
  at(3100);
  assert.equal(host.state.players[1].color, '#52dfff');
  assert.equal(new Set(host.state.players.map(p=>p.color)).size, 3);
  viewer.command(aim);
  for (const bad of [{x:-1}, {y:1.1}, {x:'1'}, {leg:2}, {roundId:'old'}]) guest.command({...aim,...bad});
  at(3300);
  assert.ok(host.state.players.every(p=>!p.aim));
  guest.command(aim);
  guest.command({...aim,x:.9});
  at(3400);
  assert.deepEqual(viewer.state.players[1].aim, {x:.12,y:.33,at:3300});
  assert.equal(host.state.players[0].aim, null);
  at(3650);
  const target = host.state.target;
  guest.command({...aim,x:target.x,y:target.y});
  at(3850);
  assert.equal(host.state.lastHit,null);
  assert.equal(host.state.players[1].cooldownUntil,0);
  assert.ok(host.state.players[2].aim);
  at(4600);
  assert.equal(host.state.players[1].aim,null);
  guest.command(shot(host.state));
  assert.equal(viewer.state.lastHit.playerId,'a');
  assert.equal(viewer.state.players[1].aim.x,target.x);
  guest.close(1006);
  assert.equal(host.state.players[1].aim,null);
});

test('direct rule submission validates before switching modes and preserves the saved selection', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {host,join}=open(t);
  const guest=join('guest');
  const command={type:'custom',activate:true,goal:7,enabled:['smoke','gold']};
  guest.command(command);
  host.command({...command,goal:0});
  assert.equal(host.state.mode,'classic');
  host.command(command);
  assert.equal(guest.state.mode,'custom');
  assert.deepEqual(guest.state.custom.enabled,command.enabled);
  host.command({type:'mode',mode:'arcade'});
  assert.equal(guest.state.mode,'arcade');
  assert.equal(host.state.savedRules.goal,7);
  host.command({type:'start'});
  host.command(command);
  assert.equal(guest.state.mode,'arcade');
});

test('only host can save valid custom rules in setup, and rematches keep the same rules', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {host, join, at} = open(t);
  const guest = join('guest');
  const rates = {buffs:1.5,attacks:.25,specials:2};
  const save = {type:'custom',goal:9,enabled:['wall','flash','gold'],rates};
  host.command(save);
  host.command({type:'mode',mode:'custom'});
  const before = guest.state.custom;
  assert.equal(before.goal,5);
  assert.equal(before.enabled.length,11);
  assert.deepEqual(before.rates,{buffs:1,attacks:1,specials:1});
  guest.command(save);
  for (const goal of [0,-1,'4',1.5,100,null]) host.command({...save,goal});
  for (const enabled of [null,'wall',['__proto__'],['invalid'],['gold','gold'],[['wall']]]) host.command({...save,enabled});
  for (const invalid of [null,1,[1,1,1],{}, {buffs:1}, {...rates,other:1}, {...rates,attacks:0},
    {...rates,buffs:'2'}, {...rates,specials:3}, {...rates,attacks:-1}]) host.command({...save,rates:invalid});
  assert.deepEqual(join('late').state.custom,before);
  host.command(save);
  const expected = {goal:9,enabled:save.enabled,rates};
  assert.deepEqual(guest.state.custom,expected);
  host.command({type:'custom',goal:9,enabled:save.enabled});
  assert.deepEqual(guest.state.custom,expected);
  host.command({type:'start'});
  host.command({type:'custom',goal:1,enabled:[],rates:before.rates});
  at(4200);
  assert.equal(guest.state.goal,9);
  assert.deepEqual(guest.state.custom,expected);
  assert.deepEqual(join('viewer').state.custom,expected);
  at(LAST+5000);
  assert.equal(host.state.phase,'finished');
  host.command({type:'start'});
  assert.deepEqual(host.state.custom,expected);
  assert.equal(host.state.goal,9);
  assert.deepEqual(host.state.specials,[]);
});

test('only the host chooses a lobby mode and only the owner receives the early outline', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {host, join, at} = open(t, null, () => .99);
  const guest = join('guest');
  guest.command({type:'mode',mode:'chaos'});
  for (const mode of [null, 1, 'unknown', 'constructor', '__proto__', ['arcade']]) host.command({type:'mode',mode});
  assert.equal(guest.state.mode,'classic');
  host.command({type:'mode',mode:'arcade'});
  host.command({type:'start'});
  host.command({type:'mode',mode:'classic'});
  at(4200);
  assert.equal(guest.state.mode,'arcade');
  const {extra,roundId} = host.state;
  assert.equal(extra.kind,'wall');
  host.command({type:'shoot',roundId,targetId:extra.id,x:extra.x,y:extra.y});
  at(4300);
  const viewer = join('viewer');
  const {preview} = host.state;
  assert.ok(preview && !preview.id);
  assert.equal(host.state.target,null);
  assert.equal(guest.state.preview,undefined);
  assert.equal(viewer.state.preview,undefined);
  at(4700);
  assert.equal(guest.state.target.x,preview.x);
  assert.equal(guest.state.target.y,preview.y);
  assert.equal(host.state.preview,undefined);
});

test('only the host selects a valid map in the lobby, shared through play and rejoin', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {host, join, at} = open(t);
  const guest = join('guest');
  guest.command({type: 'map', map: 'kasbah'});
  for (const map of [null, 1, 'unknown', 'constructor', '__proto__', ['kasbah']]) host.command({type: 'map', map});
  assert.equal(host.state.map, 'yard');
  for (const map of ['campanile', 'reactor', 'mercato', 'freight', 'atrium', 'kasbah']) {
    host.command({type: 'map', map});
    assert.equal(guest.state.map, map);
  }
  host.command({type: 'start'});
  host.command({type: 'map', map: 'yard'});
  at(3650);
  assert.equal(join('guest').state.map, 'kasbah');
  assert.equal(join('viewer').state.map, 'kasbah');
  at(LAST);
  host.command({type: 'lobby'});
  assert.equal(host.state.map, 'kasbah');
  host.command({type: 'map', map: 'yard'});
  assert.equal(host.state.map, 'yard');
});

test('random draws six distinct synchronized maps and reshuffles on rematch', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  let draw = 0;
  const {host, join, at} = open(t, null, () => draw);
  const guest = join('guest');
  guest.command({type: 'map', map: 'random'});
  assert.equal(host.state.map, 'yard');
  host.command({type: 'map', map: 'random'});
  assert.equal(guest.state.map, 'random');
  host.command({type: 'start'});
  const seen = new Set(), viewer = join('viewer');
  let announced = host.state.map;
  for (let leg = 1; leg <= 6; leg++) {
    at(legStart(leg));
    const {map} = host.state;
    assert.ok(Object.hasOwn(maps, map));
    assert.equal(map, announced);
    assert.equal(guest.state.map, map);
    assert.equal(viewer.state.map, map);
    if (leg === 3) assert.equal(join('late').state.map, map);
    seen.add(map);
    at(legStart(leg) + 180000);
    assert.equal(host.state.map, map);
    announced = host.state.nextMap;
  }
  assert.equal(announced, undefined);
  assert.equal(seen.size, 6);
  at(LAST);
  draw = .9999;
  host.command({type: 'start'});
  assert.notEqual(host.state.map, [...seen][0]);
  at(LAST * 2);
  host.command({type: 'lobby'});
  assert.equal(host.state.map, 'random');
  host.command({type: 'map', map: 'mercato'});
  host.command({type: 'start'});
  at(LAST * 2 + legStart(4));
  assert.equal(host.state.map, 'mercato');
});

test('only the host manages bots in the lobby, humans replace bots before start', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {room, host, join, starts} = open(t);
  const guest = join('guest');
  guest.command({type: 'bot', level: 1});
  for (const level of [-1, 3, 1.5, '1', null]) host.command({type: 'bot', level});
  assert.equal(host.state.players.length, 2);
  for (let i = 0; i < 12; i++) host.command({type: 'bot', level: i % 3});
  assert.equal(room.status().count, 12);
  assert.equal(room.status().replaceable, true);
  const {id} = guest.state.players[2];
  guest.command({type: 'remove', id});
  guest.command({type: 'bot', id, level: 2});
  host.command({type: 'remove', id: 'guest'});
  assert.equal(host.state.players[2].botLevel, 0);
  host.command({type: 'bot', id, level: 2});
  assert.equal(guest.state.players[2].botLevel, 2);
  host.command({type: 'remove', id});
  assert.equal(guest.state.players.length, 11);
  host.command({type: 'bot', level: 1});
  join('late');
  assert.equal(host.state.players.filter(p => p.botLevel != null).length, 9);
  host.command({type: 'start'});
  assert.deepEqual(starts, [['host', 'guest', 'late']]);
  assert.equal(room.status().replaceable, false);
  const current = host.state.players;
  host.command({type: 'remove', id: current[3].id});
  host.command({type: 'bot', id: current[3].id, level: 0});
  assert.equal(join('watch').state.spectators, 1);
  assert.deepEqual(host.state.players, current);
});

test('bot sights arc independently, correct before firing and do not consume shot randomness', () => {
  for (const botLevel of [0,1,2]) {
    let rolls=0;
    const r=new ShootingRange(['a','b'].map(id=>({id,online:true,botLevel})),0,()=>{rolls++;return 0});
    r.advance(3650);
    const {target,players:[a,b]}=r.state;
    const duration=r.botShots[0].at-3650, before=rolls;
    const dx=target.x-.5,dy=target.y-.5;
    r.advance(3650+duration*.45);
    assert.ok(Math.abs((a.aim.x-.5)*dy-(a.aim.y-.5)*dx)>.0001);
    assert.notDeepEqual(a.aim,b.aim);
    const remaining=()=>Math.hypot(target.x-a.aim.x,target.y-a.aim.y);
    r.advance(3650+duration*.8);
    const overshoot=remaining();
    r.advance(3650+duration*.98);
    assert.ok(remaining()<overshoot);
    assert.equal(rolls,before);
    assert.equal(a.cooldownUntil,0);
    r.advance(3650+duration);
    assert.equal(a.score,1);
  }
});

test('all three levels miss real shots even at close range and then recover', () => {
  for(const botLevel of [0,1,2]){
    let roll=0;
    const r=new ShootingRange([{id:'bot',online:true,botLevel}],0,()=>roll);
    const p=r.state.players[0];
    r.advance(3650);
    const target=r.state.target;
    roll=.999;
    r.advance(5200);
    assert.equal(r.state.target,target);
    assert.equal(p.misses,1);
    assert.ok(p.lastMiss&&p.cooldownUntil>5200);
    roll=0;
    r.advance(6700);
    assert.equal(p.lastMiss,undefined);
    assert.equal(p.misses,1);
    assert.equal(p.score,1);
  }
});

test('easy bot takes longer to line up and misses a marginal shot', () => {
  let roll=0;
  const r=new ShootingRange([{id:'bot',online:true,botLevel:0}],0,()=>roll);
  r.advance(3650);
  r.advance(4900);
  assert.equal(r.state.players[0].cooldownUntil,0);
  roll=.56;
  r.advance(5000);
  assert.ok(r.state.players[0].cooldownUntil>5000);
  assert.equal(r.state.players[0].score,0);
});

test('bots wait for reveal, respect AWP cooldown after missing and lose stale attempts', () => {
  let roll = 0;
  const range = new ShootingRange([{id:'bot', online:true, botLevel:2}, {id:'a', online:true}], 0, () => roll);
  const s = range.state, bot = s.players[0];
  range.advance(3650);
  range.advance(3900);
  assert.equal(bot.cooldownUntil, 0);
  assert.equal(range.shoot('a', shot(s)), 'hit');
  range.advance(4600);
  assert.ok(s.target);
  assert.equal(bot.score, 0);
  const reveal = stageStart(3) + 650;
  range.advance(reveal);
  roll = .9999;
  range.advance(reveal + 500);
  assert.ok(s.target);
  assert.equal(bot.cooldownUntil, reveal + 1550);
  assert.equal(bot.misses,1);
  assert.equal(bot.lastMiss.at,reveal+500);
  assert.ok(Math.abs(bot.lastMiss.x-s.target.x)>radiusX(s.target.depth));
  roll = 0;
  range.advance(bot.cooldownUntil - 1);
  assert.equal(bot.score, 0);
  range.advance(bot.cooldownUntil);
  assert.equal(bot.score, 1);
  assert.equal(s.lastHit.ms, 1550);
  assert.equal(bot.lastMiss,undefined);
  assert.equal(bot.misses,1);
});

test('all three levels finish six legs with distinct reaction times and normal party ranks', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const times = [];
  for (const level of [0,1,2]) {
    const series = new PartySeries(['aimgott', 'aimgott'], new Set(['aimgott']), 'host');
    series.choose(user('host'), 0);
    series.start(['host']);
    const {host, at, results, pauses, room} = open(t, series);
    host.command({type:'bot', level});
    const bot = host.state.players[1];
    host.command({type:'start'});
    for (let now = 3000; now <= 65000 && !results.length; now += 100) at(now);
    assert.equal(host.state.phase, 'finished');
    assert.equal(host.state.players[1].score, 18);
    assert.deepEqual(host.state.winners, Array(6).fill(bot.id));
    assert.deepEqual(host.state.places, [[bot.id], ['host']]);
    assert.deepEqual(results, [{participants:['host'], places:[[], ['host']]}]);
    assert.deepEqual(series.history[0].awards.map(a => a.place), [2]);
    assert.equal(pauses.filter(([,paused]) => paused).length, 6);
    times.push(host.state.players[1].bestMs);
    room.close();
  }
  assert.ok(times[0] > times[1] && times[1] > times[2]);
});

test('Dashboard timing pauses between legs after both hits and timeouts', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {host, at, pauses} = open(t);
  host.command({type: 'start'});
  for (const ms of [4100, 5200, 6300]) {
    at(ms);
    host.command(shot(host.state));
  }
  at(7800);
  at(187800);
  at(189300);
  assert.deepEqual(pauses, [[6300, true], [7800, false], [187800, true], [189300, false]]);
});

test('12 seats, queue, spectators, host-only start and synchronized hit on all screens', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {room, host, join, at, results} = open(t);
  const peers = Array.from({length: 12}, (_, i) => join('p' + i));
  assert.equal(room.status().count, 12);
  assert.equal(host.state.spectators, 1);
  peers[0].command({type: 'start'});
  assert.equal(peers[0].events.at(-1).type, 'error');
  assert.equal(host.state.phase, 'lobby');
  room.leave(user('p0'));
  assert.equal(host.state.players.at(-1).id, 'p11');
  assert.equal(host.state.spectators, 0);
  host.command({type: 'start'});
  const watcher = join('late');
  at(3650);
  for (const peer of [...peers.slice(1), watcher]) assert.deepEqual(peer.state.target, host.state.target);
  const aim = shot(host.state);
  watcher.command(aim);
  peers[0].command(aim);
  assert.ok(host.state.target);
  peers[11].command(aim);
  host.command(aim);
  assert.equal(watcher.state.lastHit.playerId, 'p11');
  assert.equal(host.state.players.at(-1).score, 1);
  at(LAST);
  assert.equal(results[0].participants.length, 12);
  assert.deepEqual(results[0].places[0], ['p11']);
  assert.ok(!results[0].participants.includes('late'));
});

test('reconnect preserves score and penalty, replaced tabs, malformed packets and forfeits cannot score', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {room, host, join, at, results} = open(t);
  const first = join('a'), gone = join('b');
  first.command({type: 'side', side: 't'});
  host.command({type: 'start'});
  at(3650);
  const aim = shot(host.state);
  first.emit('message', Buffer.from('{'));
  first.emit('message', Buffer.from(JSON.stringify({...aim, extra: 'x'.repeat(512)})));
  for (const bad of [false, null, [], {}, {...aim, y: null}]) first.command(bad);
  assert.ok(host.state.target);
  first.command(aim);
  at(4300);
  first.command({...shot(host.state), y: .9});
  assert.deepEqual(first.events.at(-1), {type: 'miss', until: 4520});
  first.close(1006);
  assert.equal(host.state.players[1].online, false);
  const back = join('a');
  assert.equal(back.state.players[1].score, 1);
  assert.equal(back.state.players[1].side, 't');
  assert.equal(back.state.players[1].cooldownUntil, 4520);
  back.command(shot(back.state));
  assert.ok(host.state.target);
  const current = join('a');
  assert.equal(back.code, 4002);
  room.updateUser({...user('a'), name: 'Neu', avatar: 8});
  assert.equal(current.state.players[1].name, 'Neu');
  at(4520);
  back.command(shot(host.state));
  assert.ok(host.state.target);
  current.command(shot(host.state));
  assert.equal(host.state.players[1].score, 2);
  gone.close(1006);
  t.mock.timers.tick(15001);
  assert.equal(host.state.players[2].dnf, true);
  current.command({type: 'leave'});
  const spectator = join('a');
  assert.equal(spectator.state.spectators, 1);
  at(5170);
  spectator.command(shot(host.state));
  assert.ok(host.state.target);
  at(LAST);
  assert.deepEqual(results[0].places, [['host']]);
});

test('side choice is validated and locked during play, solo rematch resets scores, host abort stops timers', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const {room, host, at, results} = open(t);
  assert.equal(host.state.leg, 1);
  assert.equal(host.state.players[0].side, 'ct');
  for (const side of ['T', 't ', 1, null, ['t'], {}]) {
    host.command({type: 'side', side});
    assert.equal(host.state.players[0].side, 'ct');
  }
  host.command({type: 'side', side: 't'});
  assert.equal(host.state.players[0].side, 't');
  host.command({type: 'start'});
  host.command({type: 'side', side: 'ct'});
  at(3650);
  assert.equal(host.state.players[0].side, 't');
  const first = shot(host.state);
  host.command(first);
  at(LAST);
  host.command({type: 'side', side: 'ct'});
  assert.equal(host.state.players[0].side, 'ct');
  host.command({type: 'lobby'});
  assert.equal(room.status().phase, 'lobby');
  host.command({type: 'start'});
  at(LAST + 3650);
  assert.notEqual(host.state.roundId, first.roundId);
  assert.equal(host.state.players[0].score, 0);
  host.command({...shot(host.state), roundId: first.roundId});
  assert.ok(host.state.target);
  room.close();
  assert.equal(host.code, 4001);
  at(2 * LAST);
  assert.equal(results.length, 1);
});

test('two consecutive Aim Gott rounds award once each, only the second is a priority', t => {
  t.mock.timers.enable({apis: ['setInterval', 'setTimeout']});
  const series = new PartySeries(['aimgott', 'aimgott'], new Set(['aimgott']), 'host');
  for (const id of ['host', 'a', 'b']) series.choose(user(id), 1);
  for (let i = 0; i < 2; i++) {
    series.start(['host','a','b']);
    const {host, join, room, results, at} = open(t, series);
    const a = join('a');
    join('b');
    host.command({type: 'start'});
    let now = 3000;
    for (let leg = 1; leg <= 6; leg++) {
      for (const shooter of [host, a, host, host]) {
        at(now += 1100);
        assert.equal(shooter.state.leg, leg);
        assert.equal(shooter.state.stage, Math.ceil(leg / 2));
        assert.equal(results.length, 0);
        shooter.command({...shot(shooter.state), aimAt: shooter.state.now});
      }
      at(now += 1500);
    }
    assert.deepEqual(host.state.players.map(p => p.score), [18,6,0]);
    assert.equal(series.phase, 'result');
    host.command({type: 'start'});
    host.command({type: 'lobby'});
    at(2 * LAST);
    assert.equal(room.status().phase, 'finished');
    assert.equal(results.length, 1);
    assert.deepEqual(series.history[i].awards.map(x => x.points), i ? [10,6,2] : [5,3,1]);
    series.settle();
    room.close();
  }
  assert.equal(series.phase, 'done');
  assert.deepEqual(series.snapshot().players.map(p => p.points), [15,9,3]);
});
