// node test-dagebaem/replay.mjs <host.log> [repetitions]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createMatch, tickMatch } from "../app/public/dagebaem/engine.js";
import { fightResult } from "../app/games/dagebaem/index.mjs";
import { scores } from "../app/games/dagebaem/trace.mjs";

export function replay(events) {
  let state, round, seats, eliminated, expected;
  const results = [];
  for (const e of events) {
    if (e.event === "start") {
      assert(!state, "unfinished recording");
      round = e.round;
      // Preserve the simulation's lexical tie-break without retaining player IDs.
      const roster = e.roster.map(p => ({ ...p, id: String(p.order).padStart(2, "0") }));
      state = createMatch(roster, e.settings);
      seats = new Set(roster.filter(p => !p.bot).map(p => p.id));
      eliminated = new Map();
      expected = [];
    } else if (e.event === "strike") {
      expected.push([e.seat, e.tick, e.action, e.hits, e.blocks, e.damage]);
    } else if (e.event === "step") {
      assert.equal(e.round, round);
      assert.equal(e.tick, state.tick + 1);
      const inputs = new Map();
      state.players.forEach((p, i) => {
        if (p.bot) return;
        const row = e.controls[i];
        if (row) inputs.set(p.id, row.input);
        else if (seats.delete(p.id)) {
          p.hp = 0;
          p.action = "ko";
        }
      });
      const strikes = [];
      let n = 0;
      tickMatch(state, inputs, 1 / 30, (id, r) => {
        strikes.push([state.players.findIndex(p => p.id === id), state.tick,
          r.action, r.hits, r.blocks, r.damage]);
      }, () => {
        assert(n < e.draws.length, "missing AI draw");
        return e.draws[n++];
      });
      assert.equal(n, e.draws.length);
      assert.deepEqual(strikes, expected);
      expected = [];
      for (const p of state.players)
        if (p.hp <= 0 && !eliminated.has(p.id)) eliminated.set(p.id, state.tick);
    } else if (e.event === "end") {
      assert.equal(e.round, round);
      assert.equal(e.tick, state.tick);
      assert.equal(state.phase, "finished");
      const ranks = new Map();
      fightResult(state, eliminated, seats, ranks);
      for (const p of state.players) p.rank = ranks.get(state.mode === "teams" ? p.teamId : p.id);
      assert.deepEqual(scores(state), e.scores);
      results.push({ round, tick: state.tick, ranks: state.players.map(p => p.rank) });
      state = null;
    }
  }
  assert(!state && results.length, "no complete recording or missing last tick");
  return results;
}

if (import.meta.main) {
  const events = readFileSync(process.argv[2], "utf8").split(/\r?\n/)
    .filter(line => line.startsWith("DAGEBAEM ")).map(line => JSON.parse(line.slice(9)));
  const count = Number(process.argv[3] || 1);
  assert(Number.isSafeInteger(count) && count > 0);
  const rounds = replay(events);
  for (let i = 1; i < count; i++) assert.deepEqual(replay(events), rounds);
  console.log({ count, rounds });
}
