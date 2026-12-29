import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createGame } from "../app/games/dagebaem/index.mjs";
import { replay } from "./replay.mjs";

class Socket extends EventEmitter {
  readyState = 1;
  bufferedAmount = 0;
  strikes = [];
  seq = 0;
  send(raw) {
    const m = JSON.parse(raw);
    if (m.type === "state") this.state = m.state;
    if (m.type === "welcome") this.welcome = m;
    if (m.type === "strike") this.strikes.push(m);
  }
  write(data) { this.emit("message", JSON.stringify(data)); }
  input(fields) { this.write({ type: "input", seq: ++this.seq, ...fields }); }
  close() { this.readyState = 3; this.emit("close"); }
}

function arena(enabled = true) {
  let now = 0, advance, start = 0, ticks = 0;
  const log = [], pending = new Set(), results = [];
  const timers = {
    setInterval(fn) { advance = fn; return { unref() {} }; },
    clearInterval() { advance = null; },
    setTimeout(fn, delay) {
      const job = { fn, at: now + delay, unref() {} };
      pending.add(job);
      return job;
    },
    clearTimeout(job) { pending.delete(job); },
  };
  const host = { id: "private-Z", name: "private-host" };
  const guest = { id: "private-A", name: "private-guest" };
  const game = createGame({ host, timers, clock: { now: () => now },
    trace: enabled ? row => log.push(row) : null, onResult: r => results.push(r) });
  const a = new Socket(), b = new Socket();
  game.connect(a, host);
  game.connect(b, guest);
  const step = (count = 1) => {
    while (count--) {
      now = start + (++ticks * 1000 / 30) + .01;
      for (const job of pending) if (now >= job.at) {
        pending.delete(job);
        job.fn();
      }
      advance();
      assert.equal(a.state.tick, ticks);
    }
  };
  const begin = (settings = {}) => {
    start = now;
    ticks = 0;
    a.write({ type: "settings", bots: 0, ...settings });
    a.write({ type: "start" });
    step(90);
    assert.equal(a.state.phase, "fight");
  };
  return { a, b, step, begin, game, guest, log, results };
}

function duel({ a, b, step }, late = false) {
  let first;
  while (a.state.phase === "fight") {
    assert(a.state.tick < 650);
    const [p, q] = a.state.players;
    const edge = Math.min(p.x, q.x) >= 445;
    const hit = edge && Math.abs(p.y - q.y) < 80;
    if (hit) first ??= a.state.tick;
    a.input({ x: edge ? 0 : 1, y: edge && !hit ? 1 : 0, normal: hit });
    b.input({ x: edge ? 0 : 1, y: edge && !hit ? -1 : 0, normal: hit && (!late || first < a.state.tick) });
    step();
  }
  return first;
}

test("100 edge duels distinguish same-tick attacks from one-tick offsets and replay every receipt", () => {
  for (let i = 0; i < 100; i++) {
    const room = arena();
    const { a, b, log, begin, game } = room;
    try {
      begin();
      const late = !!(i % 2);
      const first = duel(room, late);
      assert.equal(a.strikes[0].tick, first + 1);
      assert.equal(b.strikes[0].tick === first + 1, !late);
      assert.equal(!!a.state.simultaneousKO, !late);
      for (const strike of log.filter(r => r.event === "strike")) {
        const input = log.find(r => r.event === "input" && r.link === strike.link && r.seq === strike.seq);
        assert.equal(input.tick + 1, strike.tick);
      }
      assert.deepEqual(replay(log)[0].ranks, a.state.players.map(p => p.rank));
    } finally { game.close(); }
  }
});

test("tap source survives release, cancellation clears it, private trace excludes raw data", () => {
  const { a, b, begin, step, game, log } = arena();
  try {
    begin();
    a.input({ taps: { normal: true }, cookie: "private-cookie", x: "private-axis" });
    a.input({});
    b.input({ taps: { normal: true } });
    b.input({ cancel: true });
    step();
    assert.equal(a.strikes[0].seq, 1);
    assert.equal(b.strikes.length, 0);
    assert.equal(log.at(-1).controls[0].seq, 2);
    assert.equal(log.at(-1).controls[0].taps.normal, 1);
    a.write({ type: "frame", round: 1, tick: 91, strike: 1 });
    assert.equal(log.at(-1).strike, 1);
    a.write({ type: "input", seq: "private-seq" });
    assert.equal(log.at(-1).seq, null);
    assert.doesNotMatch(JSON.stringify(log), /private|cookie|name|playerId/i);
  } finally { game.close(); }
});

test("backpressure, reconnect, rematch with bots and 15 second forfeit replay 100 times", () => {
  const room = arena();
  const { a, b, begin, step, log, game, results, guest } = room;
  try {
    begin();
    b.bufferedAmount = 128 * 1024;
    b.input({ normal: true });
    step();
    assert.equal(b.state.tick, 90);
    assert.equal(log.find(e => e.event === "strike").sent, false);
    b.close();
    step(9);
    const next = new Socket();
    game.connect(next, guest);
    assert.equal(next.state.tick, 100);
    assert.equal(next.strikes.length, 0);
    step(30);
    duel({ a, b: next, step });
    begin({ mode: "teams", teamSize: 2, bots: 2 });
    while (a.state.phase === "fight") step();
    begin({ mode: "ffa" });
    next.close();
    step(449);
    assert.equal(a.state.phase, "fight");
    step();
    if (a.state.phase === "fight") step(); // fractional clock boundary
    assert.equal(results.length, 3);
    assert.deepEqual(results.at(-1).participants, ["private-Z"]);
    const events = JSON.parse(JSON.stringify(log));
    const baseline = replay(events);
    assert.equal(baseline.length, 3);
    for (let i = 1; i < 100; i++) assert.deepEqual(replay(events), baseline);
    assert.throws(() => replay(events.slice(0, -1)));
  } finally { game.close(); }
});

test("normal mode has no trace payload", () => {
  const { a, begin, step, game } = arena(false);
  try {
    begin();
    a.input({ normal: true });
    step();
    assert(!("trace" in a.welcome));
    assert(!("seq" in a.strikes[0]));
  } finally { game.close(); }
});
