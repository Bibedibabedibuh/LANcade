import test from "node:test";
import assert from "node:assert/strict";
import {
  createMatch,
  tickMatch,
  FIGHTERS,
  ARENAS,
  TEAMS,
  resolveFighterId,
  SPECIALS,
} from "../app/public/dagebaem/engine.js";

const players = (count = 2) =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    fighterId: FIGHTERS[i % 8].id,
  }));
function closeMatch(count = 2) {
  const state = createMatch(players(count), { size: "medium" });
  state.phase = "fight";
  state.players.forEach((p, i) => {
    p.x = i * 55;
    p.y = 0;
    p.facing = 1;
    p.aimX = 1;
    p.aimY = 0;
  });
  return state;
}

test("twelve players using eight fighters spawn in all three octagonal arenas", () => {
  for (const [size, arena] of Object.entries(ARENAS)) {
    const state = createMatch(players(12), { size });
    assert.equal(state.players.length, 12);
    assert.equal(new Set(state.players.map((p) => `${p.x},${p.y}`)).size, 12);
    for (const p of state.players) {
      assert.ok(Math.abs(p.x) < arena.rx && Math.abs(p.y) < arena.ry);
      assert.equal(p.hp, p.maxHp);
    }
  }
});

test("all free-for-all seats start outside even the longest ordinary reach", () => {
  const reach = 75 + Math.max(...FIGHTERS.map(f => f.range)) * 6;
  for (const size of Object.keys(ARENAS)) for (let n = 2; n <= 12; n++) {
    const s = createMatch(players(n), {size});
    for (const p of s.players) for (const q of s.players) {
      if (p !== q) assert(Math.hypot(p.x-q.x, p.y-q.y) > reach, size + " / " + n);
    }
    const positions = s.players.map(p => [p.x,p.y]);
    s.phase = "fight";
    tickMatch(s);
    s.players.forEach((p,i) => assert(Math.hypot(p.x-positions[i][0],p.y-positions[i][1]) < 1e-8));
  }
});

test("three opposing sides have rotationally equal opening distances", () => {
  for (const size of Object.keys(ARENAS)) for (const teamSize of [1,2,3,4]) {
    const s = createMatch(players(3 * teamSize), {
      size, mode:teamSize === 1 ? "ffa" : "teams", teamSize,
    });
    const closest = [0,1,2].map(i => {
      const distances = [];
      for (let j=i; j<s.players.length; j+=3) for (let k=(i+1)%3; k<s.players.length; k+=3) {
        const a=s.players[j], b=s.players[k];
        distances.push(Math.hypot(a.x-b.x, a.y-b.y));
      }
      return Math.min(...distances);
    });
    assert(Math.max(...closest)-Math.min(...closest) < 1e-8, size + " / " + teamSize);
    assert(Math.min(...closest) > 135);
  }
});

test("three equidistant bots each face a different opponent on their first decision", () => {
  for (const size of Object.keys(ARENAS)) {
    const s = createMatch(players(3).map(p => ({...p, bot:true})), {size});
    s.phase = "fight";
    tickMatch(s, {}, 0);
    const turns = s.players.map(p => Math.sign(p.x*p.aimY - p.y*p.aimX));
    assert.equal(new Set(turns).size, 1);
    assert.notEqual(turns[0], 0);
  }
});

test("countdown prevents damage and movement before fight starts", () => {
  const state = createMatch(players());
  const x = state.players[0].x;
  tickMatch(state, { p0: { x: 1, normal: true } }, 0.1);
  assert.equal(state.players[0].x, x);
  assert.equal(state.players[1].hp, state.players[1].maxHp);
  for (let i = 0; i < 31; i++) tickMatch(state, {}, 0.1);
  assert.equal(state.phase, "fight");
});

test("movement is normalized and constrained by every octagon edge", () => {
  for (const size of Object.keys(ARENAS)) {
    const state = createMatch(players(), { size });
    state.phase = "fight";
    for (let i = 0; i < 300; i++) tickMatch(state, { p0: { x: 100, y: 100 } });
    const p = state.players[0],
      a = ARENAS[size];
    assert.ok(Math.abs(p.x) <= a.rx - 22 + 0.001);
    assert.ok(Math.abs(p.y) <= a.ry - 22 + 0.001);
    assert.ok(
      Math.abs(p.x / (a.rx - 22)) + Math.abs(p.y / (a.ry - 22)) <= 1.551,
    );
  }
});

test("normal attack deals damage once and respects cooldown", () => {
  const state = closeMatch();
  tickMatch(state, { p0: { normal: true } });
  const hp = state.players[1].hp;
  assert.ok(hp < state.players[1].maxHp);
  tickMatch(state, { p0: { normal: true } });
  assert.equal(state.players[1].hp, hp);
});

test("area attack hits multiple opponents on both sides", () => {
  const state = closeMatch(3);
  state.players[2].x = -60;
  tickMatch(state, { p0: { area: true } });
  assert.ok(state.players[1].hp < state.players[1].maxHp);
  assert.ok(state.players[2].hp < state.players[2].maxHp);
});

test("jump evades low attacks and crouch reduces ordinary damage", () => {
  const jumping = closeMatch();
  jumping.players[1].z = 60;
  tickMatch(jumping, { p0: { normal: true } });
  assert.equal(jumping.players[1].hp, jumping.players[1].maxHp);
  const standing = closeMatch();
  tickMatch(standing, { p0: { normal: true } });
  const guarding = closeMatch();
  guarding.players[1].action = "crouch";
  tickMatch(guarding, { p0: { normal: true }, p1: { crouch: true } });
  assert.ok(guarding.players[1].hp > standing.players[1].hp);
  const jump = closeMatch();
  tickMatch(jump, { p0: { jump: true } });
  assert.ok(jump.players[0].z > 0);
  for (let i = 0; i < 40; i++) tickMatch(jump, {});
  assert.equal(jump.players[0].z, 0);
});

test("special consumes energy and cannot fire without enough energy", () => {
  const state = closeMatch();
  tickMatch(state, { p0: { special: true } });
  assert.ok(state.players[0].energy < 60);
  assert.ok(state.players[1].hp < state.players[1].maxHp - 25);
  const empty = closeMatch();
  empty.players[0].energy = 0;
  tickMatch(empty, { p0: { special: true } });
  assert.equal(empty.players[1].hp, empty.players[1].maxHp);
});

test("last survivor wins and match is immutable after finish", () => {
  const state = closeMatch();
  state.players[1].hp = 1;
  tickMatch(state, { p0: { normal: true } });
  assert.equal(state.phase, "finished");
  assert.equal(state.winnerId, "p0");
  assert.equal(state.players[0].kills, 1);
  const frozen = JSON.stringify(state);
  tickMatch(state, { p0: { x: 1 } });
  assert.equal(JSON.stringify(state), frozen);
});

test("twelve bots complete a match with valid health and arena bounds", () => {
  const state = createMatch(
    players(12).map((p) => ({ ...p, bot: true })),
    { size: "large" },
  );
  for (let i = 0; i < 4700 && state.phase !== "finished"; i++)
    tickMatch(state, {});
  assert.equal(state.phase, "finished");
  if (state.simultaneousKO) {
    assert.equal(state.winnerId, null);
    assert.ok(state.players.every(p => p.hp === 0));
  } else {
    assert.ok(state.players.some(p => p.id === state.winnerId && p.hp > 0));
  }
  assert.ok(
    state.players.every(
      (p) =>
        p.hp >= 0 &&
        p.hp <= p.maxHp &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y),
    ),
  );
});

test("new fighter roster replaces old IDs while accepting old saved selections", () => {
  assert.equal(FIGHTERS.length, 8);
  for (const [oldId, id] of Object.entries({
    rex: "mcgregor",
    atlas: "khabib",
    onyx: "bear",
    blaze: "paddy",
    kira: "bruce",
    nova: "terminator",
    viper: "karate",
    luna: "chuck",
  })) {
    assert.ok(FIGHTERS.some((f) => f.id === id));
    assert.ok(!FIGHTERS.some((f) => f.id === oldId));
    assert.equal(resolveFighterId(oldId), id);
    assert.equal(
      createMatch([
        { id: "old", fighterId: oldId },
        { id: "new", fighterId: "kira" },
      ]).players[0].fighterId,
      id,
    );
  }
});

test("team rosters fill complete balanced teams and retain every human", () => {
  for (const teamSize of [2, 3, 4]) {
    for (let humans = 1; humans <= 12; humans++) {
      const state = createMatch(players(humans), { mode: "teams", teamSize });
      assert.equal(state.mode, "teams");
      assert.equal(state.teamSize, teamSize);
      assert.ok(
        state.players.length <= 12 && state.players.length >= teamSize * 2,
      );
      assert.equal(state.players.length % teamSize, 0);
      assert.equal(state.players.filter((p) => !p.bot).length, humans);
      for (const teamId of new Set(state.players.map((p) => p.teamId)))
        assert.equal(
          state.players.filter((p) => p.teamId === teamId).length,
          teamSize,
        );
      const count = state.players.length / teamSize;
      state.players.forEach((p, index) =>
        assert.equal(p.teamId, TEAMS[index % count].id),
      );
      assert.equal(
        new Set(state.players.map((p) => p.id)).size,
        state.players.length,
      );
    }
  }
  assert.throws(
    () => createMatch(players(13), { mode: "teams", teamSize: 3 }),
    /höchstens 12/,
  );
  const reduced = createMatch(
    players(14).map((p, i) => ({ ...p, bot: i > 1 })),
    { mode: "teams", teamSize: 3 },
  );
  assert.equal(reduced.players.length, 12);
  assert.equal(reduced.players.filter((p) => !p.bot).length, 2);
  assert.ok(createMatch(players(5)).players.every((p) => p.teamId === null));
});

function closeTeamMatch() {
  const state = createMatch(players(4), { mode: "teams", teamSize: 2 });
  state.phase = "fight";
  const positions = [
    [0, 0],
    [65, 0],
    [35, 0],
    [90, 0],
  ];
  state.players.forEach((p, i) => {
    [p.x, p.y] = positions[i];
    p.facing = 1;
    p.aimX = 1;
    p.aimY = 0;
  });
  return state;
}

test("normal, area and special attacks never damage an ally or aim at one", () => {
  for (const action of ["normal", "area", "special"]) {
    const state = closeTeamMatch();
    tickMatch(state, { p0: { [action]: true } });
    assert.equal(
      state.players[2].hp,
      state.players[2].maxHp,
      `${action} hit an ally`,
    );
    assert.equal(state.players[2].stun, 0);
    assert.ok(
      state.players[1].hp < state.players[1].maxHp,
      `${action} failed to hit an enemy behind the ally`,
    );
  }
});

test("bots chase enemies even when a teammate is closer in the opposite direction", () => {
  const state = createMatch(
    players(4).map((p, i) => ({ ...p, bot: i === 0 })),
    { mode: "teams", teamSize: 2 },
  );
  state.phase = "fight";
  const bot = state.players.find((p) => p.bot);
  bot.x = 0;
  bot.y = 0;
  bot.botAttackWait = 10;
  const ally = state.players.find((p) => !p.bot && p.teamId === bot.teamId);
  ally.x = -45;
  ally.y = 0;
  state.players
    .filter((p) => p.teamId !== bot.teamId)
    .forEach((p, i) => {
      p.x = 250 + i * 70;
      p.y = 0;
    });
  tickMatch(state);
  assert.ok(bot.x > 0);
  assert.ok(bot.aimX > 0);
  assert.equal(ally.hp, ally.maxHp);
});

test("a team wins with multiple allies alive once every opponent is knocked out", () => {
  const state = closeTeamMatch();
  state.players[1].hp = 1;
  state.players[3].hp = 1;
  tickMatch(state, { p0: { special: true } });
  assert.equal(state.phase, "finished");
  assert.equal(state.winnerTeamId, "red");
  assert.ok(state.players.filter((p) => p.hp > 0).length === 2);
  assert.equal(
    state.players.find((p) => p.id === state.winnerId).teamId,
    "red",
  );
});

test("team timeout uses normalized health over all starting members including KOs", () => {
  const state = closeTeamMatch();
  state.time = 0.01;
  state.players[2].hp = 0;
  state.players[0].kills = 99;
  state.players
    .filter((p) => p.teamId === "blue")
    .forEach((p) => {
      p.hp = p.maxHp * 0.6;
    });
  tickMatch(state);
  assert.equal(state.phase, "finished");
  assert.equal(state.winnerTeamId, "blue");
  const tied = closeTeamMatch();
  tied.time = 0.01;
  tied.players[1].kills = 1;
  tickMatch(tied);
  assert.equal(tied.winnerTeamId, "blue");
});

test("full bot team rounds report a surviving team or a simultaneous KO", () => {
  for (const teamSize of [2, 3, 4]) {
    const state = createMatch(
      players(12).map((p) => ({ ...p, bot: true })),
      { mode: "teams", teamSize, size: "large" },
    );
    for (let i = 0; i < 4700 && state.phase !== "finished"; i++)
      tickMatch(state);
    assert.equal(state.phase, "finished");
    if (state.simultaneousKO) {
      assert.equal(state.winnerTeamId, null);
      assert.equal(state.winnerId, null);
      assert.ok(state.players.every(p => p.hp === 0));
      continue;
    }
    assert.ok(TEAMS.some((team) => team.id === state.winnerTeamId));
    assert.equal(
      state.players.find((p) => p.id === state.winnerId).teamId,
      state.winnerTeamId,
    );
  }
});

function specialLayout(fighterId, positions = [[80, 0]], options = {}) {
  const state = createMatch(
    players(positions.length + 1).map((p, index) => ({
      ...p,
      fighterId: index ? "mcgregor" : fighterId,
    })),
    { size: "large", ...options },
  );
  state.phase = "fight";
  state.players.forEach((p, index) => {
    const [x, y, z = 0] = index ? positions[index - 1] || [450, 200] : [0, 0];
    p.x = x;
    p.y = y;
    p.z = z;
    p.facing = 1;
    p.aimX = 1;
    p.aimY = 0;
  });
  return state;
}

test("each of eight specials identifies its fighter, costs 60 energy, and respects cooldown", () => {
  assert.equal(
    new Set(Object.values(SPECIALS).map((special) => special.kind)).size,
    8,
  );
  for (const fighter of FIGHTERS) {
    const state = specialLayout(fighter.id);
    tickMatch(state, { p0: { special: true } }, 0);
    const event = state.effects.find((effect) => effect.type === "special");
    assert.ok(event, `missing special effect for ${fighter.id}`);
    assert.equal(event.fighterId, fighter.id);
    assert.equal(event.specialId, fighter.id);
    assert.equal(event.ownerId, "p0");
    assert.equal(event.kind, SPECIALS[fighter.id].kind);
    assert.ok(event.radius > 0 && event.life > 0 && event.color);
    assert.ok(Math.abs(Math.hypot(event.dx, event.dy) - 1) < 0.001);
    assert.equal(state.players[0].energy, 40);
    assert.equal(
      state.players[0].cooldowns.special,
      SPECIALS[fighter.id].cooldown,
    );
    assert.ok(state.players[1].hp < state.players[1].maxHp);
    const effectsCreated = state.nextEffect;
    for (let i = 0; i < 10; i++)
      tickMatch(state, { p0: { special: true } }, 0.1);
    assert.equal(
      state.nextEffect,
      effectsCreated,
      `${fighter.id} ignored its cooldown`,
    );
    const empty = specialLayout(fighter.id);
    empty.players[0].energy = 0;
    tickMatch(empty, { p0: { special: true } }, 0);
    assert.equal(empty.effects.length, 0);
    assert.equal(empty.players[1].hp, empty.players[1].maxHp);
  }
});

test("Terminator's long narrow beam hits in line but misses flanks and enemies behind", () => {
  const state = specialLayout("terminator", [
    [80, 0],
    [130, 100],
    [-100, 0],
    [400, 0],
  ]);
  tickMatch(state, { p0: { special: true } }, 0);
  for (const index of [1, 4])
    assert.ok(state.players[index].hp < state.players[index].maxHp);
  for (const index of [2, 3])
    assert.equal(state.players[index].hp, state.players[index].maxHp);
  assert.equal(
    state.effects.find((effect) => effect.type === "special").color,
    "#ff3d38",
  );
});

test("radial specials hit behind and have distinct ranges; Khabib's ground slam is jumpable", () => {
  for (const id of ["khabib", "bear", "chuck"]) {
    const state = specialLayout(id, [
      [80, 0],
      [-100, 0],
      [0, 200],
      [0, 250],
    ]);
    tickMatch(state, { p0: { special: true } }, 0);
    assert.ok(
      state.players[2].hp < state.players[2].maxHp,
      `${id} must hit behind`,
    );
    assert.equal(state.players[3].hp < state.players[3].maxHp, id !== "khabib");
    assert.equal(state.players[4].hp < state.players[4].maxHp, id === "chuck");
  }
  const ground = specialLayout("khabib", [
    [100, 0, 65],
    [-100, 0],
  ]);
  tickMatch(ground, { p0: { special: true } }, 0);
  assert.equal(ground.players[1].hp, ground.players[1].maxHp);
  assert.ok(ground.players[2].hp < ground.players[2].maxHp);
});

test("McGregor punches forward with strong knockback without turning toward enemies behind", () => {
  const state = specialLayout("mcgregor", [
    [120, 0],
    [-40, 0],
    [0, 100],
  ]);
  tickMatch(state, { p0: { special: true } }, 0);
  assert.ok(state.players[1].hp < state.players[1].maxHp);
  assert.ok(state.players[1].x >= 210);
  assert.equal(state.players[2].hp, state.players[2].maxHp);
  assert.equal(state.players[3].hp, state.players[3].maxHp);
});

test("Bruce dashes farther than Paddy, swept hits survive overshoot, and Karate Kid leaps", () => {
  const bruce = specialLayout("bruce", [[250, 0]]);
  const paddy = specialLayout("paddy", [[250, 0]]);
  tickMatch(bruce, { p0: { special: true } }, 0);
  tickMatch(paddy, { p0: { special: true } }, 0);
  assert.equal(bruce.players[0].x, 150);
  assert.equal(paddy.players[0].x, 65);
  assert.ok(bruce.players[1].hp < bruce.players[1].maxHp);
  assert.equal(paddy.players[1].hp, paddy.players[1].maxHp);
  const swept = specialLayout("paddy", [[40, 0]]);
  tickMatch(swept, { p0: { special: true } }, 0);
  assert.ok(
    swept.players[1].hp < swept.players[1].maxHp,
    "short dash must hit enemies passed along the path",
  );
  const karate = specialLayout("karate", [[100, 0]]);
  tickMatch(karate, { p0: { special: true } }, 0);
  assert.ok(karate.players[0].z >= 65 && karate.players[0].vz > 0);
  assert.ok(karate.players[1].hp < karate.players[1].maxHp);
});

test("all eight special geometries leave teammates unharmed", () => {
  for (const fighter of FIGHTERS) {
    const state = specialLayout(
      fighter.id,
      [
        [80, 0],
        [100, 10],
        [120, 0],
      ],
      { mode: "teams", teamSize: 2 },
    );
    assert.equal(state.players[0].teamId, state.players[2].teamId);
    tickMatch(state, { p0: { special: true } }, 0);
    assert.equal(
      state.players[2].hp,
      state.players[2].maxHp,
      `${fighter.id} hit its ally`,
    );
    assert.equal(state.players[2].stun, 0);
    assert.ok(state.players[1].hp < state.players[1].maxHp);
  }
});

test("bots consider their own special range, so only the beam fires at a distant enemy", (t) => {
  t.mock.method(Math, "random", () => 0);
  for (const id of ["terminator", "khabib"]) {
    const state = specialLayout(id, [[400, 0]]);
    const bot = state.players[0];
    bot.bot = true;
    bot.botAttackWait = 0;
    tickMatch(state, {}, 0);
    assert.equal(!!bot.botInput.special, id === "terminator");
    assert.equal(
      state.effects.some((effect) => effect.type === "special"),
      id === "terminator",
    );
  }
});

