import test from "node:test";
import assert from "node:assert/strict";
import { createMatch, tickMatch, FIGHTERS, ARENAS } from "../app/public/dagebaem/engine.js";
import { fightResult, fightHonors } from "../app/games/dagebaem/index.mjs";
import { PartySeries } from "../app/series.mjs";

function fight(count = 2, options = {}) {
  const state = createMatch(Array.from({ length: count }, (_, i) =>
    ({ id: "p" + i, fighterId: "mcgregor" })), options);
  state.phase = "fight";
  state.players.forEach((p, i) => Object.assign(p, {
    x: i * 70, y: 0, facing: i ? -1 : 1, aimX: i ? -1 : 1, aimY: 0,
  }));
  return state;
}
const punch = { normal: true };
const clash = { p0: punch, p1: punch };
test("the bell rings after exactly 90 countdown steps", () => {
  const s = fight();
  s.phase = "countdown";
  for (let i = 0; i < 89; i++) tickMatch(s);
  assert.equal(s.phase, "countdown");
  tickMatch(s, clash);
  assert.equal(s.phase, "fight");
  assert.equal(s.time, 150);
});

test("a late edge punch cannot overturn the 150 second verdict", () => {
  const s = fight();
  Object.assign(s.players[0], { x: 378, hp: 3 });
  Object.assign(s.players[1], { x: 448, hp: 4 });
  for (let i = 0; i < 4499; i++) tickMatch(s);
  assert.equal(s.phase, "fight");
  tickMatch(s);
  tickMatch(s, { p0: punch });
  assert.equal(s.winnerId, "p1");
  assert.equal(s.tick, 4500);
  assert.equal(s.time, 0);
});

test("last legal edge clash counts on either side in every arena", () => {
  for (const [size, arena] of Object.entries(ARENAS)) for (const side of [-1, 1]) {
    const s = fight(2, { size });
    s.time = 1 / 30;
    for (const [i, p] of s.players.entries()) {
      p.hp = 3;
      p.x = side * (arena.rx - 22 - (i ? 0 : 70));
      p.aimX = p.facing = i ? -side : side;
    }
    tickMatch(s, clash);
    assert.equal(s.simultaneousKO, true);
    assert.deepEqual(places(s)[0], ["p0","p1"]);
  }
});

test("a 5.3 second special can fire on step 159, not one tick later", () => {
  const s = fight();
  const input = {p0:{special:true}};
  tickMatch(s, input);
  for (let i = 1; i < 159; i++) tickMatch(s);
  assert(s.players[0].cooldowns.special > 0);
  tickMatch(s, input);
  assert.equal(s.players[0].cooldowns.special, 5.3);
});
test("private attack results distinguish mixed blocks, clipped damage, misses and rejected actions", () => {
  const state = fight(3);
  const receipts = [];
  const step = inputs => tickMatch(state, inputs, 1 / 30, (id, result) => receipts.push([id, result]));
  Object.assign(state.players[2], { x: -65, hp: 8 });
  step({ p0: { area: true }, p1: { crouch: true } });
  assert.deepEqual(receipts, [["p0", { action: "area", hits: 1, blocks: 1, damage: 15 }]]);
  step({ p0: punch });
  assert.equal(receipts.length, 1);
  state.players[1].x = 250;
  step({ p1: punch });
  assert.deepEqual(receipts[1], ["p1", { action: "normal", hits: 0, blocks: 0, damage: 0 }]);
  assert(!JSON.stringify(state).includes('"blocks"'));
});

test("one receipt per attacker for eight simultaneous area hits, with proportional last LP", () => {
  const state = fight(8);
  const input = {}, results = new Map();
  for (const [i, p] of state.players.entries()) {
    p.x = Math.cos(i * Math.PI / 4) * 57;
    p.y = Math.sin(i * Math.PI / 4) * 57;
    p.hp = i + 1;
    input[p.id] = { area: true };
  }
  tickMatch(state, input, 1 / 30, (id, result) => {
    assert(!results.has(id));
    results.set(id, result);
  });
  assert.equal(results.size, 8);
  for (const [i, p] of state.players.entries()) {
    const r = results.get(p.id);
    assert.equal(r.hits, 7);
    assert.equal(r.blocks, 0);
    assert.equal(r.damage, p.damage);
    assert(Math.abs(r.damage - (36 - i - 1) / 7) < 1e-10);
  }
});

test("special attacks through guard count as actual hits", () => {
  const state = fight();
  const results = [];
  tickMatch(state, {p0:{special:true}, p1:{crouch:true}}, 1 / 30, (_, r) => results.push(r));
  assert.deepEqual(results, [{ action: "special", hits: 1, blocks: 0, damage: 58 }]);
});
function places(state, out = new Map()) {
  return fightResult(state, out, new Set(state.players.map(p => p.id))).places;
}

test("single, blocked, area and special damage credit only lost HP, including the effect", () => {
  for (const type of ["normal", "area", "special"]) {
    const state = fight(type === "area" ? 3 : 2);
    if (type === "area") Object.assign(state.players[2], { x: -65, hp: 8 });
    state.players[1].hp = 1;
    tickMatch(state, { p0: { [type]: true }, p1: { crouch: true } });
    const losses = type === "area" ? [1, 8] : [1];
    assert.deepEqual(state.effects.filter(e => e.type === "ko").map(e => e.damage).sort((a,b) => a-b), losses);
    assert.equal(state.players[0].damage, losses.reduce((a,b) => a+b));
    assert.equal(state.players[0].kills, losses.length);
    assert.equal(fightHonors(state.players).find(a => a.name === "Schlagkraft").result,
      String(state.players[0].damage));
  }
});

test("defense, takeoff, stun and movement are resolved before hit checks", () => {
  const state = fight();
  tickMatch(state, { p0: punch, p1: { crouch: true } });
  assert.equal(state.players[0].damage, 5);
  assert.equal(state.players[1].stun, 0);
  const jump = fight();
  jump.players[1].fighterId = "karate";
  tickMatch(jump, { p0: punch, p1: { special: true } });
  assert.equal(jump.players[0].damage, 0);
  assert.equal(jump.players[1].damage, 52);
  const stun = fight();
  stun.players[1].stun = .2;
  tickMatch(stun, clash);
  assert.equal(stun.players[1].damage, 0);
  assert.ok(stun.players[1].stun > .15);
  const moving = fight();
  moving.players[1].x = 90;
  tickMatch(moving, { p0: punch, p1: { x: 1 } });
  assert.equal(moving.players[0].damage, 0);
});

test("two lethal punches share first place, two KO credits and no unique award", () => {
  const state = fight();
  for (const p of state.players) p.hp = 3;
  tickMatch(state, clash);
  assert.equal(state.phase, "finished");
  assert.equal(state.winnerId, null);
  assert.equal(state.simultaneousKO, true);
  assert.deepEqual(state.players.map(p => [p.hp, p.damage, p.kills]), [[0,3,1],[0,3,1]]);
  assert.deepEqual(places(state), [["p0","p1"],[],[]]);
  assert.deepEqual(fightHonors(state.players), []);
});

test("3v3 final KOs tie both whole teams, including their earlier casualties", () => {
  const state = fight(6, { mode: "teams", teamSize: 3 });
  const out = new Map();
  state.tick = 20;
  for (const [i,p] of state.players.entries()) {
    p.hp = i < 2 ? 1 : 0;
    out.set(p.id, i < 2 ? 21 : i);
  }
  tickMatch(state, clash);
  assert.equal(state.winnerTeamId, null);
  assert.equal(state.simultaneousKO, true);
  assert.deepEqual(places(state, out), [state.players.map(p => p.id),[],[]]);
  const series = new PartySeries(["dagebaem","dagebaem"], new Set(["dagebaem"]), "p0");
  state.players.forEach((p,i) => series.choose(p,i % 2));
  const seats = new Set(state.players.map(p => p.id));
  series.start([...seats]);
  const result = fightResult(state, out, seats);
  assert.equal(series.finish(result), true);
  assert.equal(series.finish(result), false);
  assert.deepEqual([...seats].map(id => series.players.get(id).points), [10,5,10,5,10,5]);
});

test("same-step losses do not promote earlier casualties or steal a survivor's win", () => {
  const state = fight(4);
  state.players[0].hp = state.players[1].hp = 1;
  state.players[3].hp = 0;
  tickMatch(state, clash);
  assert.equal(state.winnerId, "p2");
  assert.equal(state.simultaneousKO, false);
  assert.deepEqual(places(state, new Map([["p0",1],["p1",1],["p3",0]])),
    [["p2"],["p0","p1"],[]]);
});

test("several attacks split actual damage after defense and award only a unique largest contribution", () => {
  for (const equal of [true,false]) {
    const state = fight(3);
    const [a,t,b] = state.players;
    t.hp = 1;
    tickMatch(state, { p0: punch, p1: { crouch: true }, p2: equal ? punch : { area: true } });
    assert.equal(a.damage, equal ? .5 : 5/12);
    assert.equal(b.damage, equal ? .5 : 7/12);
    assert.equal(a.damage + b.damage, 1);
    assert.deepEqual([a.kills,b.kills], [0,equal ? 0 : 1]);
    assert.equal(state.effects.filter(e => e.type === "ko").length, 1);
    assert.equal(state.effects.find(e => e.type === "ko").damage, 1);
    assert.equal(t.x, 70);
  }
});

test("same-direction knockback is capped, opposite impulses cancel, dash remains hittable", () => {
  const state = fight(3);
  Object.assign(state.players[2], { x: -20, facing: 1, aimX: 1 });
  tickMatch(state, { p0: { area: true }, p2: { area: true } });
  assert.equal(state.players[1].maxHp - state.players[1].hp, 48);
  assert.equal(state.players[1].x, 70 + 33);
  const dash = fight();
  dash.players[1].fighterId = "bruce";
  dash.players[1].x = 40; // Keep landing positions outside body separation.
  tickMatch(dash, { p0: punch, p1: { special: true } });
  assert.deepEqual(dash.players.map(p => p.damage), [18,46]);
  assert.equal(dash.players[1].x, 40 - 150 + 14);
});

test("timeout and honors use fractional credits before display rounding", () => {
  const state = fight();
  state.time = .01;
  state.players[0].damage = 14.1;
  state.players[1].damage = 14.2;
  tickMatch(state);
  assert.equal(state.winnerId, "p1");
  assert.deepEqual(places(state), [["p1"],["p0"],[]]);
  assert.equal(fightHonors(state.players)[0].result, "14.2");
  const tied = fight();
  tied.time = .01;
  tied.players[0].damage = .1 + .2;
  tied.players[1].damage = .3;
  tickMatch(tied);
  assert.equal(tied.winnerId, null);
  assert.equal(tied.simultaneousKO, false);
  assert.deepEqual(places(tied), [["p0","p1"],[],[]]);
  assert.deepEqual(fightHonors(tied.players), []);
});

test("damage taken this tick cannot power a simultaneous special", () => {
  const state = fight();
  state.players[1].energy = 57;
  tickMatch(state, { p0: punch, p1: { special: true } });
  assert.ok(state.players[1].energy > 60);
  assert.equal(state.players[1].damage, 0);
  assert.equal(state.players[1].cooldowns.special, 0);
});

test("three simultaneous attackers share the last LP, with no KO for a tied high contribution", () => {
  const state = fight(4);
  const [a,t,b,c] = state.players;
  Object.assign(t, { hp: 1 });
  Object.assign(c, { x: 70, y: 80, aimX: 0, aimY: -1 });
  tickMatch(state, { p0: punch, p2: punch, p3: punch });
  for (const p of [a,b,c]) {
    assert.equal(p.damage, 1/3);
    assert.equal(p.kills, 0);
  }
  assert.deepEqual(fightHonors(state.players), []);
});

test("576 mirrored fights preserve positions, damage, ranks and winners with reversed processing order", () => {
  function run(a, b, size, mode, reverse) {
    const s = createMatch([a,b].map((fighter,i) => ({ id:"p"+i, fighterId:fighter.id })), {size});
    if (reverse) s.players.reverse();
    const [left,right] = reverse ? [...s.players].reverse() : s.players;
    s.phase = "fight";
    for (let i=0; i<4502 && s.phase === "fight"; i++) {
      const d = Math.hypot(left.x-right.x, left.y-right.y) || 1;
      const controls = (p, q, hold) => ({
        x:(q.x-p.x)/d, y:(q.y-p.y)/d, normal:hold || d<93,
        area:hold || d<133, special:hold || d<125,
      });
      tickMatch(s, { p0: controls(left,right,mode === 1), p1: controls(right,left,mode === 2) });
    }
    assert.equal(s.phase, "finished");
    if (reverse) s.players.reverse();
    return [s.players, s.winnerId, places(s), s.tick];
  }
  for (const size of Object.keys(ARENAS))
    for (const a of FIGHTERS) for (const b of FIGHTERS) for (const mode of [0,1,2])
      assert.deepEqual(run(a,b,size,mode,true), run(a,b,size,mode,false));
});
