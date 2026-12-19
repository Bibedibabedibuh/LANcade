import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { WebSocket, WebSocketServer } from '../app/node_modules/ws/wrapper.mjs';
import { createGame } from '../app/games/galopp/index.mjs';
import { makeRace, advance, ride, rival } from '../app/games/galopp/race.mjs';

const user = id => ({id, name: id.toUpperCase(), avatar: 3});
const raceFor = ids => makeRace(ids.split('').map(user), 103.15);
const hit = {type: 'hit'};
const swipe = side => ({type: 'attack', side});
const at = (race, elapsed) => advance(race, race.startAt + elapsed);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' !== ' + b);

test('boxes, five even start marks, no extra credit for duplicate inputs, a silent miss costs no speed', () => {
  const race = raceFor('ab'), [a, b] = race.players;
  assert.deepEqual(race.beats.slice(0, 5), [900, 1800, 2700, 3600, 4500]);
  assert.deepEqual(race.players.map(p => p.lane), [0, 1]);
  at(race, -10);
  ride(race, a.id, hit);
  assert.equal(a.speed, 0);
  assert.equal(a.kickAt, null);
  for (const [i, beat] of race.beats.slice(0, 5).entries()) {
    at(race, beat);
    ride(race, a.id, hit);
    ride(race, a.id, hit);
    assert.equal(a.lastBeat, i);
    assert.equal(a.level, i + 1);
    assert.equal(a.hitCount, i + 1);
    assert.equal(a.lastHitAt, race.now);
    assert.ok(a.speed > b.speed);
  }
  const last = a.speed;
  at(race, race.beats[5] + 240);
  assert.equal(a.speed, last);
  assert.equal(a.level, 5);
  assert.equal(b.speed, 10);
  assert.ok(a.distance > b.distance);
});

test('only bounded round-trip latency counts, forged beat/time ignored, a wild kick recoils and loses one level', () => {
  const race = raceFor('ab'), [a, b] = race.players;
  at(race, 1100);
  ride(race, a.id, hit, 50);
  assert.equal(a.level, 1);
  at(race, 1200);
  ride(race, b.id, {...hit, beat: 0, timestamp: 900}, 999);
  assert.equal(b.level, 0);
  assert.equal(b.kickAt, race.now);
  at(race, 1800);
  ride(race, a.id, hit);
  assert.equal(a.level, 2);
  at(race, 2200);
  const distance = a.distance;
  ride(race, a.id, hit);
  const kickAt = race.now;
  assert.equal(a.kickAt, kickAt);
  assert.equal(a.level, 1);
  assert.ok(a.speed < 0);
  at(race, 2400);
  assert.ok(a.distance < distance);
  at(race, 2700);
  ride(race, a.id, hit);
  assert.equal(a.kickAt, kickAt);
  assert.equal(a.level, 1);
  at(race, 2801);
  near(a.speed, 10.55);
  ride(race, a.id, hit);
  assert.equal(a.level, 2);
});

test('a left or right swipe hits the adjacent active jockey and only the victim’s horse bucks', () => {
  const race = raceFor('abcd'), [a, b, c, d] = race.players;
  at(race, 500);
  a.distance += 30;
  assert.equal(rival(race, b, 'left'), a);
  assert.equal(rival(race, b, 'right'), c);
  for (const side of ['left', 'LEFT', null, 1, {}, 'none']) {
    ride(race, a.id, {...swipe(side), target: d.id});
    assert.equal(a.attackUsed, false);
  }
  ride(race, b.id, {...swipe('left'), target: d.id});
  assert.equal(a.attackedBy, b.id);
  assert.equal(a.kickAt, race.now);
  assert.ok(a.speed < 0);
  assert.equal(b.kickAt, null);
  assert.equal(b.attackSide, 'left');
  assert.equal(b.attackAt, race.now);
  assert.equal(b.attackUsed, true);
  ride(race, b.id, swipe('right'));
  assert.equal(c.attackedBy, null);
  ride(race, c.id, swipe('right'));
  assert.equal(d.attackedBy, c.id);
  assert.equal(c.attackSide, 'right');
  assert.equal(d.stunAt, race.now);
  assert.equal(d.kickAt, race.now);
  assert.equal(c.kickAt, null);
  const before = d.distance;
  at(race, 700.01);
  assert.ok(d.distance < before);
  assert.equal(d.speed, 5);
  at(race, 900);
  ride(race, a.id, hit);
  ride(race, d.id, swipe('left'));
  assert.equal(a.level, 0);
  assert.equal(d.attackUsed, false);
  at(race, 1800);
  ride(race, a.id, hit);
  assert.equal(a.level, 1);
  assert.equal(a.speed, 10.55);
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
  assert.equal(d.attackedBy, a.id);
  at(race, 1600);
  assert.match(ride(race, e.id, swipe('left')), /geschützt/);
  assert.equal(d.attackedBy, a.id);
  assert.equal(e.attackUsed, false);
  at(race, 2301);
  ride(race, e.id, swipe('left'));
  assert.equal(d.attackedBy, e.id);
  assert.equal(e.attackUsed, true);
});

test('frame-independent motion, true crossing times, shared podium ranks and no DNF points', () => {
  const race = raceFor('abcde');
  at(race, 900);
  ride(race, 'b', hit);
  ride(race, 'd', hit);
  at(race, 1460.123);
  ride(race, 'a', hit);
  race.players[4].dnf = true;
  const manyFrames = structuredClone(race);
  for (let t = 1500; t < 60000; t += 41) at(manyFrames, t);
  assert.equal(at(race, 60000), true);
  assert.equal(at(race, 61000), false);
  assert.deepEqual(race.places, [['b', 'd'], [], ['c']]);
  assert.deepEqual(race.winners, ['b', 'd']);
  assert.deepEqual(race.players.map(p => p.place), [4, 1, 3, 1, null]);
  assert.deepEqual(manyFrames.places, race.places);
  for (const p of race.players.slice(0, 4)) {
    near(p.finishAt, manyFrames.players[p.lane].finishAt);
    assert.equal(p.speed, 0);
    assert.equal(p.distance, race.trackLength);
  }
  near(race.players[2].finishAt, race.startAt + 52000);
});

test('a finished rider cannot hit or attack; repeated off-beat taps cannot stall the round', () => {
  const race = raceFor('ab'), [a, b] = race.players;
  for (let t = 10; t <= 60100; t += 70) {
    at(race, t);
    if (t <= 52000 && race.beats.every(beat => Math.abs(beat - t) > 160)) ride(race, b.id, hit);
    if (t > 52000) {
      ride(race, a.id, hit);
      ride(race, a.id, swipe('right'));
    }
  }
  assert.equal(a.attackUsed, false);
  assert.equal(a.kickAt, null);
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
function room(t, session) {
  const results = [];
  let now = 0;
  const game = createGame({host: user('host'), session, clock: () => now, onResult: r => results.push(r)});
  t.after(() => game.close());
  const join = id => {
    const ws = new Socket();
    game.connect(ws, user(id));
    return ws;
  };
  return {game, results, join, host: join('host'), tick: t => now = 3000 + t};
}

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
  tick(900);
  viewer.command('attack', {side: 'left'});
  second.command('attack', {side: 'right'});
  host.command('hit');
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
  tick(61000);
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
  tick(61000);
  host.command('hit');
  assert.deepEqual(results[0].places, [['host'], [], []]);
  host.command('lobby');
  assert.equal(host.state.phase, 'lobby');
  host.command('start');
  assert.equal(host.state.players.length, 1);
  assert.equal(host.state.players[0].attackUsed, false);
  tick(125000);
  host.command('hit');
  assert.equal(results.length, 2);
  host.command('start');
  assert.equal(host.state.phase, 'countdown');
});

test('loopback WebSocket clients receive welcome, start state, neighbour IDs and a timed race frame', async t => {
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
  now = state.startAt + 900;
  guest.send('{"type":"hit"}');
  const frame = await waitFor('race', s => s.players[1].level > 0);
  assert.equal(frame.players[1].level, 1);
});
