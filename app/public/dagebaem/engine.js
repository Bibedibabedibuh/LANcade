export const FIGHTERS = [
  {
    id: "mcgregor",
    name: "Conor McGregor",
    title: "THE NOTORIOUS",
    color: "#f35345",
    skin: "#e0ad88",
    hair: "#704629",
    power: 5,
    speed: 4,
    range: 3,
    special: "LINKE MIT ANSAGE",
    specialDescription: "Eine lange Linke. Das Rückflugticket ist inklusive.",
  },
  {
    id: "bruce",
    name: "Bruce Lee",
    title: "KUNG-FU-LEGENDE",
    color: "#f3cc50",
    skin: "#d8a579",
    hair: "#151718",
    power: 3,
    speed: 5,
    range: 3,
    special: "EIN-ZOLL-EXPRESS",
    specialDescription:
      "Blitzschnell geradeaus. Der Gegner darf hinten aussteigen.",
  },
  {
    id: "khabib",
    name: "Khabib",
    title: "THE EAGLE",
    color: "#ef8845",
    skin: "#c9916b",
    hair: "#34251e",
    power: 5,
    speed: 3,
    range: 3,
    special: "BODENPERSONAL",
    specialDescription:
      "Ringsum wackelt der Boden. Wer springt, spart sich die Landung.",
  },
  {
    id: "terminator",
    name: "TERMINATOR",
    title: "ICH KOMME WIEDER",
    color: "#ef635c",
    skin: "#c7aba0",
    hair: "#524641",
    power: 4,
    speed: 2,
    range: 5,
    special: "ROTER FADEN",
    specialDescription:
      "Ein langer, schmaler Laser. Bitte nicht in den roten Punkt schauen.",
  },
  {
    id: "karate",
    name: "Karate Kid",
    title: "DER KRANICH",
    color: "#b3d4cc",
    skin: "#dfb28e",
    hair: "#30231c",
    power: 3,
    speed: 4,
    range: 4,
    special: "KRANICH MIT KRAWALL",
    specialDescription:
      "Hochspringen, Bein ausfahren. Fensterputzen fällt heute aus.",
  },
  {
    id: "paddy",
    name: "Paddy Pimblett",
    title: "THE BADDY",
    color: "#eec753",
    skin: "#edba92",
    hair: "#d4ab58",
    power: 4,
    speed: 4,
    range: 4,
    special: "PARTY CRASHER",
    specialDescription: "Kurzer Anlauf, breiter Treffer. Konfetti aufs Haus.",
  },
  {
    id: "bear",
    name: "THE BEAR",
    title: "DER KÄFIGBÄR",
    color: "#c4a17d",
    skin: "#8d6743",
    hair: "#5b402c",
    power: 5,
    speed: 1,
    range: 5,
    special: "BRÜLLSERVICE",
    specialDescription:
      "Brüllen und Pranken schwingen. Alle Nachbarn müssen Abstand halten.",
  },
  {
    id: "chuck",
    name: "Chuck Norris",
    title: "ROUNDHOUSE-LEGENDE",
    color: "#dd9767",
    skin: "#d7a07a",
    hair: "#aa7043",
    power: 4,
    speed: 3,
    range: 4,
    special: "360 GRAD RESPEKT",
    specialDescription:
      "Der größte Rundumkick. Sogar die Luft macht einen Schritt zurück.",
  },
];

export const SPECIALS = {
  mcgregor: {
    id: "mcgregor",
    label: "LINKE MIT ANSAGE",
    kind: "punch",
    range: 260,
    damage: 58,
    knockback: 95,
    cooldown: 5.3,
    cone: 0.65,
    life: 0.65,
  },
  bruce: {
    id: "bruce",
    label: "EIN-ZOLL-EXPRESS",
    kind: "dash",
    range: 130,
    dash: 150,
    damage: 46,
    knockback: 55,
    cooldown: 4.5,
    cone: 0.88,
    life: 0.52,
  },
  khabib: {
    id: "khabib",
    label: "BODENPERSONAL",
    kind: "slam",
    range: 175,
    radial: true,
    groundOnly: true,
    damage: 44,
    knockback: 48,
    cooldown: 5,
    life: 0.75,
  },
  terminator: {
    id: "terminator",
    label: "ROTER FADEN",
    kind: "beam",
    range: 510,
    beamWidth: 54,
    damage: 42,
    knockback: 25,
    cooldown: 6.5,
    color: "#ff3d38",
    life: 0.55,
  },
  karate: {
    id: "karate",
    label: "KRANICH MIT KRAWALL",
    kind: "crane",
    range: 180,
    leap: 65,
    damage: 52,
    knockback: 70,
    cooldown: 5,
    cone: 0.45,
    life: 0.75,
  },
  paddy: {
    id: "paddy",
    label: "PARTY CRASHER",
    kind: "confetti",
    range: 135,
    dash: 65,
    damage: 42,
    knockback: 58,
    cooldown: 4.6,
    cone: 0.45,
    life: 0.85,
  },
  bear: {
    id: "bear",
    label: "BRÜLLSERVICE",
    kind: "roar",
    range: 220,
    radial: true,
    damage: 40,
    knockback: 100,
    cooldown: 6,
    life: 0.9,
  },
  chuck: {
    id: "chuck",
    label: "360 GRAD RESPEKT",
    kind: "roundhouse",
    range: 270,
    radial: true,
    damage: 38,
    knockback: 62,
    cooldown: 6.2,
    life: 0.8,
  },
};

export const MAX_PLAYERS = 12;
export const TEAMS = [
  { id: "red", name: "Team Rot", color: "#ff6969" },
  { id: "blue", name: "Team Blau", color: "#68baff" },
  { id: "gold", name: "Team Gold", color: "#f2cd55" },
  { id: "violet", name: "Team Violett", color: "#bc8cff" },
  { id: "mint", name: "Team Mint", color: "#4be8b6" },
  { id: "pink", name: "Team Pink", color: "#ff8fcf" },
];

export function resolveFighterId(id) {
  const aliases = {
    rex: "mcgregor",
    atlas: "khabib",
    onyx: "bear",
    blaze: "paddy",
    kira: "bruce",
    nova: "terminator",
    viper: "karate",
    luna: "chuck",
  };
  const canonical = Object.hasOwn(aliases, id) ? aliases[id] : id;
  return FIGHTERS.some((f) => f.id === canonical) ? canonical : "mcgregor";
}

export function normalizeRoster(players, { mode = "ffa", teamSize = 2 } = {}) {
  mode = mode === "teams" ? "teams" : "ffa";
  teamSize = [2, 3, 4].includes(Number(teamSize)) ? Number(teamSize) : 2;
  if (mode === "ffa")
    return players.slice(0, MAX_PLAYERS).map((p) => ({ ...p, teamId: null }));
  const humans = players.filter((p) => !p.bot);
  const availableBots = players.filter((p) => p.bot);
  if (humans.length > MAX_PLAYERS)
    throw new RangeError(`Es dürfen höchstens ${MAX_PLAYERS} Personen mitspielen.`);
  const wantedTotal = Math.max(players.length, teamSize * 2);
  const total = Math.min(
    MAX_PLAYERS,
    Math.ceil(wantedTotal / teamSize) * teamSize,
  );
  const result = [...humans, ...availableBots.slice(0, total - humans.length)];
  const usedIds = new Set(players.map((p) => p.id));
  let botIndex = 0;
  while (result.length < total) {
    let id;
    do {
      id = `team-bot-${botIndex++}`;
    } while (usedIds.has(id));
    usedIds.add(id);
    const fighter = FIGHTERS[result.length % FIGHTERS.length];
    result.push({
      id,
      name: `${fighter.name} · BOT ${result.length - humans.length + 1}`,
      fighterId: fighter.id,
      bot: true,
    });
  }
  const teamCount = total / teamSize;
  return result.map((p, index) => ({
    ...p,
    teamId: TEAMS[index % teamCount].id,
  }));
}

export const ARENAS = {
  small: { rx: 350, ry: 230, label: "Klein" },
  medium: { rx: 470, ry: 300, label: "Mittel" },
  large: { rx: 600, ry: 380, label: "Groß" },
};

export function clampToArena(player, size) {
  const { rx, ry } = ARENAS[size] || ARENAS.medium;
  let u = Math.max(-1, Math.min(1, player.x / (rx - 22)));
  let v = Math.max(-1, Math.min(1, player.y / (ry - 22)));
  const excess = Math.abs(u) + Math.abs(v) - 1.55;
  if (excess > 0) {
    u -= (Math.sign(u) * excess) / 2;
    v -= (Math.sign(v) * excess) / 2;
  }
  player.x = u * (rx - 22);
  player.y = v * (ry - 22);
}

export function createMatch(
  players,
  { size = "medium", mode = "ffa", teamSize = 2 } = {},
) {
  size = Object.hasOwn(ARENAS, size) ? size : "medium";
  mode = mode === "teams" ? "teams" : "ffa";
  teamSize = [2, 3, 4].includes(Number(teamSize)) ? Number(teamSize) : 2;
  players = normalizeRoster(players, { mode, teamSize });
  const arena = ARENAS[size];
  return {
    phase: "countdown",
    time: 150,
    countdown: 3,
    winnerId: null,
    winnerTeamId: null,
    size,
    mode,
    teamSize,
    tick: 0,
    effects: [],
    nextEffect: 1,
    players: players.map((player, index) => {
      const fighter =
        FIGHTERS.find((f) => f.id === resolveFighterId(player.fighterId)) ||
        FIGHTERS[0];
      const teamCount = players.length / teamSize;
      const angle =
        mode === "teams"
          ? -Math.PI / 2 +
            ((index % teamCount) * Math.PI * 2) / teamCount +
            (Math.floor(index / teamCount) - (teamSize - 1) / 2) * 0.24
          : -Math.PI / 2 + (index * Math.PI * 2) / players.length;
      const maxHp = 180 + fighter.power * 10;
      return {
        id: player.id,
        name: String(player.name || fighter.name).slice(0, 64),
        fighterId: fighter.id,
        bot: !!player.bot,
        teamId: player.teamId,
        x: Math.cos(angle) * arena.rx * 0.65,
        y: Math.sin(angle) * arena.ry * 0.65,
        hp: maxHp,
        maxHp,
        energy: 100,
        facing: Math.cos(angle) > 0 ? -1 : 1,
        z: 0,
        vz: 0,
        action: "idle",
        actionTime: 0,
        cooldowns: { normal: 0, area: 0, special: 0, jump: 0 },
        kills: 0,
        damage: 0,
        stun: 0,
        botThink: 0,
        botAttackWait: 0.7 + index * 0.12,
        botInput: {},
        aimX: Math.cos(angle) > 0 ? -1 : 1,
        aimY: 0,
      };
    }),
  };
}

function effect(state, data) {
  state.effects.push({ id: state.nextEffect++, age: 0, life: 0.42, ...data });
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function enemies(state, player) {
  return state.players.filter(
    (p) =>
      p.id !== player.id &&
      p.hp > 0 &&
      (state.mode !== "teams" || p.teamId !== player.teamId),
  );
}

function botControls(state, player, dt) {
  player.botThink -= dt;
  player.botAttackWait = Math.max(0, player.botAttackWait - dt);
  if (player.botThink > 0) return player.botInput;
  player.botThink = 0.2 + Math.random() * 0.18;
  const targets = enemies(state, player);
  targets.sort((a, b) => distance(a, player) - distance(b, player));
  const target = targets[0];
  if (!target) return {};
  const d = distance(player, target);
  const dx = (target.x - player.x) / (d || 1),
    dy = (target.y - player.y) / (d || 1);
  player.aimX = dx;
  player.aimY = dy;
  const near = targets.filter((t) => distance(t, player) < 145).length;
  const ready = player.botAttackWait <= 0;
  const special = SPECIALS[player.fighterId];
  const wantsSpecial =
    ready &&
    d < special.range + (special.dash || 0) &&
    player.energy >= 60 &&
    player.cooldowns.special <= 0 &&
    !(special.groundOnly && target.z > 28) &&
    Math.random() < 0.18;
  const wantsArea =
    ready &&
    !wantsSpecial &&
    d < 125 &&
    (near >= 2 ? Math.random() < 0.5 : Math.random() < 0.14);
  const wantsNormal = ready && !wantsSpecial && !wantsArea && d < 95;
  if (wantsSpecial || wantsArea || wantsNormal)
    player.botAttackWait = 1.6 + Math.random() * 1.4;
  const guarding =
    d < 120 && player.botAttackWait > 0.5 && Math.random() < 0.18;
  const strafe = d < 100 && !ready ? 0.45 : 0;
  player.botInput = {
    x: (d > 70 ? dx : 0) - dy * strafe,
    y: (d > 70 ? dy : 0) + dx * strafe,
    normal: wantsNormal,
    area: wantsArea,
    special: wantsSpecial,
    jump: d < 150 && player.botAttackWait > 0.5 && Math.random() < 0.06,
    crouch: guarding,
  };
  return player.botInput;
}

function specialAttack(state, player, fighter) {
  const special = SPECIALS[fighter.id];
  if (player.cooldowns.special > 0 || player.energy < 60) return false;
  const targets = enemies(state, player).sort(
    (a, b) => distance(a, player) - distance(b, player),
  );
  let aimLength = Math.hypot(player.aimX, player.aimY);
  let dx = aimLength > 0.01 ? player.aimX / aimLength : player.facing;
  let dy = aimLength > 0.01 ? player.aimY / aimLength : 0;
  const maxReach = special.range + (special.dash || 0);
  // Directional specials assist only within the forward arc, never turning
  // a punch or beam backwards toward a closer opponent behind the fighter.
  if (!special.radial) {
    const target = targets.find((p) => {
      const d = distance(p, player);
      return (
        d <= maxReach + 20 &&
        d > 0.01 &&
        ((p.x - player.x) * dx + (p.y - player.y) * dy) / d >= 0.55
      );
    });
    if (target) {
      const d = distance(target, player);
      dx = (target.x - player.x) / d;
      dy = (target.y - player.y) / d;
    }
  }
  player.aimX = dx;
  player.aimY = dy;
  if (Math.abs(dx) > 0.05) player.facing = dx > 0 ? 1 : -1;
  const origin = { x: player.x, y: player.y };
  if (special.dash) {
    player.x += dx * special.dash;
    player.y += dy * special.dash;
    clampToArena(player, state.size);
  }
  const dashDistance = distance(origin, player);
  const reach = special.range + dashDistance;
  if (special.groundOnly) {
    player.z = 0;
    player.vz = 0;
  }
  if (special.leap) {
    player.z = Math.max(player.z, special.leap);
    player.vz = Math.max(player.vz, 235);
    player.cooldowns.jump = Math.max(player.cooldowns.jump, 1);
  }
  player.energy -= 60;
  player.cooldowns.special = special.cooldown;
  player.action = "special";
  player.actionTime = special.kind === "dash" ? 0.4 : 0.6;
  const color = special.color || fighter.color;
  effect(state, {
    type: "special",
    fighterId: fighter.id,
    specialId: special.id,
    kind: special.kind,
    ownerId: player.id,
    x: origin.x,
    y: origin.y,
    z: player.z,
    dx,
    dy,
    toX: player.x,
    toY: player.y,
    dashDistance,
    color,
    radius: reach,
    life: special.life,
    beamWidth: special.beamWidth || 0,
    cone: special.cone ?? null,
    knockback: special.knockback,
  });
  for (const target of targets) {
    const tx = target.x - origin.x,
      ty = target.y - origin.y;
    const d = Math.hypot(tx, ty);
    const along = tx * dx + ty * dy;
    const across = Math.abs(tx * dy - ty * dx);
    if (special.groundOnly && target.z > 28) continue;
    if (special.kind === "beam") {
      if (along < 0 || along > reach || across > special.beamWidth / 2)
        continue;
    } else {
      if (d > reach) continue;
      if (!special.radial && d > 0.01 && along / d < special.cone) continue;
    }
    target.hp = Math.max(0, target.hp - special.damage);
    player.damage += special.damage;
    target.energy = Math.min(100, target.energy + 5);
    target.x += (d > 0.01 ? tx / d : dx) * special.knockback;
    target.y += (d > 0.01 ? ty / d : dy) * special.knockback;
    clampToArena(target, state.size);
    target.stun = special.kind === "beam" ? 0.2 : 0.32;
    target.action = target.hp === 0 ? "ko" : "hurt";
    target.actionTime = 0.2;
    effect(state, {
      type: target.hp === 0 ? "ko" : "hit",
      x: target.x,
      y: target.y,
      z: target.z + 45,
      color,
      damage: special.damage,
      life: 0.6,
    });
    if (target.hp === 0) {
      player.kills++;
      effect(state, {
        type: "text",
        text: "K.O.",
        x: target.x,
        y: target.y,
        color: "#ffcf52",
        life: 1.6,
      });
    }
  }
  return true;
}

function attack(state, player, type, fighter) {
  if (type === "special") return specialAttack(state, player, fighter);
  const isArea = type === "area";
  if (player.cooldowns[type] > 0) return false;
  player.cooldowns[type] = isArea ? 1.8 : 0.38;
  player.action = type;
  player.actionTime = isArea ? 0.48 : 0.22;
  const reach = isArea ? 135 : 75 + fighter.range * 6;
  const targets = enemies(state, player);
  targets.sort((a, b) => distance(a, player) - distance(b, player));
  // Soft aim makes depth movement playable with a keyboard and a touch stick.
  const aimTarget = targets.find(
    (p) =>
      distance(p, player) < reach + 65 &&
      (p.x - player.x) * player.facing >= -25,
  );
  if (aimTarget) {
    const d = distance(player, aimTarget) || 1;
    player.aimX = (aimTarget.x - player.x) / d;
    player.aimY = (aimTarget.y - player.y) / d;
  }
  effect(state, {
    type,
    x: player.x,
    y: player.y,
    z: player.z,
    color: fighter.color,
    dx: player.aimX,
    dy: player.aimY,
    radius: reach,
    life: 0.4,
    ownerId: player.id,
  });
  for (const target of targets) {
    const d = distance(player, target);
    if (d > reach || (target.z > 28 && player.z < 25)) continue;
    if (
      !isArea &&
      d > 30 &&
      ((target.x - player.x) * player.aimX +
        (target.y - player.y) * player.aimY) /
        d <
        0.28
    )
      continue;
    const blocked = target.action === "crouch";
    const raw = isArea ? 14 + fighter.power * 2 : 8 + fighter.power * 2;
    const damage = Math.round(raw * (blocked ? 0.28 : 1));
    target.hp = Math.max(0, target.hp - damage);
    player.damage += damage;
    player.energy = Math.min(100, player.energy + 7);
    target.energy = Math.min(100, target.energy + 5);
    const knockback = blocked ? 5 : isArea ? 33 : 14;
    target.x += ((target.x - player.x) / (d || 1)) * knockback;
    target.y += ((target.y - player.y) / (d || 1)) * knockback;
    clampToArena(target, state.size);
    target.stun = blocked ? 0 : 0.12;
    target.action = target.hp === 0 ? "ko" : blocked ? "crouch" : "hurt";
    target.actionTime = 0.2;
    effect(state, {
      type: target.hp === 0 ? "ko" : blocked ? "block" : "hit",
      x: target.x,
      y: target.y,
      z: target.z + 45,
      color: fighter.color,
      damage,
      life: 0.6,
    });
    if (target.hp === 0) {
      player.kills++;
      effect(state, {
        type: "text",
        text: "K.O.",
        x: target.x,
        y: target.y,
        color: "#ffcf52",
        life: 1.6,
      });
    }
    if (!isArea) break;
  }
  return true;
}

export function tickMatch(state, inputs = {}, dt = 1 / 30) {
  if (!state || state.phase === "finished") return state;
  dt = Math.max(0, Math.min(0.1, Number(dt) || 0));
  state.tick++;
  for (const e of state.effects) e.age += dt;
  state.effects = state.effects.filter((e) => e.age < e.life).slice(-80);
  if (state.phase === "countdown") {
    state.countdown = Math.max(0, state.countdown - dt);
    if (state.countdown <= 0) state.phase = "fight";
    return state;
  }
  state.time = Math.max(0, state.time - dt);
  for (const player of state.players) {
    const fighter =
      FIGHTERS.find((f) => f.id === player.fighterId) || FIGHTERS[0];
    for (const key of Object.keys(player.cooldowns))
      player.cooldowns[key] = Math.max(0, player.cooldowns[key] - dt);
    player.energy = Math.min(100, player.energy + dt * 7);
    player.actionTime = Math.max(0, player.actionTime - dt);
    player.stun = Math.max(0, player.stun - dt);
    if (player.z > 0 || player.vz > 0) {
      player.z = Math.max(0, player.z + player.vz * dt);
      player.vz -= 1050 * dt;
      if (player.z === 0) player.vz = 0;
    }
    if (player.hp <= 0) {
      player.action = "ko";
      continue;
    }
    const input = player.bot
      ? botControls(state, player, dt)
      : (inputs instanceof Map ? inputs.get(player.id) : inputs[player.id]) ||
        {};
    if (player.stun > 0) continue;
    let ix = Math.max(-1, Math.min(1, Number(input.x) || 0));
    let iy = Math.max(-1, Math.min(1, Number(input.y) || 0));
    const magnitude = Math.hypot(ix, iy);
    if (magnitude > 1) {
      ix /= magnitude;
      iy /= magnitude;
    }
    const attacking =
      ["normal", "area", "special"].includes(player.action) &&
      player.actionTime > 0;
    const crouching = !!input.crouch && player.z === 0 && !attacking;
    if (!attacking) {
      const speed = (155 + fighter.speed * 19) * (crouching ? 0.3 : 1);
      player.x += ix * speed * dt;
      player.y += iy * speed * dt;
      if (Math.abs(ix) > 0.05) player.facing = ix > 0 ? 1 : -1;
      if (magnitude > 0.1) {
        player.aimX = ix;
        player.aimY = iy;
      }
      player.action =
        player.z > 0
          ? "jump"
          : crouching
            ? "crouch"
            : magnitude > 0.1
              ? "walk"
              : "idle";
      if (
        input.jump &&
        player.z === 0 &&
        player.cooldowns.jump <= 0 &&
        !crouching
      ) {
        player.vz = 410;
        player.z = 1;
        player.cooldowns.jump = 1;
        player.action = "jump";
      }
      if (!crouching) {
        if (input.special && attack(state, player, "special", fighter)) {
          /* special has priority */
        } else if (input.area && attack(state, player, "area", fighter)) {
          /* area */
        } else if (input.normal) attack(state, player, "normal", fighter);
      }
    }
    clampToArena(player, state.size);
  }
  // Gentle body separation keeps players readable without trapping them.
  for (let i = 0; i < state.players.length; i++)
    for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i],
        b = state.players[j];
      if (a.hp <= 0 || b.hp <= 0 || Math.abs(a.z - b.z) > 25) continue;
      const d = distance(a, b);
      if (d < 35) {
        const ux = d > 0.01 ? (a.x - b.x) / d : 1,
          uy = d > 0.01 ? (a.y - b.y) / d : 0;
        const push = (35 - d) / 2;
        a.x += ux * push;
        a.y += uy * push;
        b.x -= ux * push;
        b.y -= uy * push;
        clampToArena(a, state.size);
        clampToArena(b, state.size);
      }
    }
  const alive = state.players.filter((p) => p.hp > 0);
  const aliveTeams = new Set(alive.map((p) => p.teamId));
  if (
    (state.mode === "teams" ? aliveTeams.size <= 1 : alive.length <= 1) ||
    state.time <= 0
  ) {
    state.phase = "finished";
    let contenders = alive;
    if (state.mode === "teams") {
      const rankedTeams = TEAMS.filter((team) => aliveTeams.has(team.id))
        .map((team) => {
          const members = state.players.filter((p) => p.teamId === team.id);
          return {
            id: team.id,
            health:
              members.reduce((sum, p) => sum + p.hp / p.maxHp, 0) /
              members.length,
            kills: members.reduce((sum, p) => sum + p.kills, 0),
            damage: members.reduce((sum, p) => sum + p.damage, 0),
          };
        })
        .sort(
          (a, b) =>
            b.health - a.health || b.kills - a.kills || b.damage - a.damage,
        );
      state.winnerTeamId = rankedTeams[0]?.id || null;
      contenders = alive.filter((p) => p.teamId === state.winnerTeamId);
    }
    const ranked = [...contenders].sort(
      (a, b) =>
        b.hp / b.maxHp - a.hp / a.maxHp ||
        b.kills - a.kills ||
        b.damage - a.damage,
    );
    state.winnerId = ranked[0]?.id || null;
  }
  return state;
}
