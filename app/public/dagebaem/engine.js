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

export function normalizeRoster(players, { mode = "ffa", teamSize = 2 } = {}, botName) {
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
      name: botName ? botName(id) : "BOT " + fighter.name,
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
  // Equal angles on the short axis used to put some seats within a free
  // standing punch. Spread the two flanks and widen only crowded small rings.
  const crowded = size === "small" && mode === "ffa" && players.length >= 9;
  const spawnRadius = crowded ? 0.65 + Math.max(0, players.length - 10) * 0.05 : 0.65;
  // With three sides an ellipse makes the top group the nearest opponent
  // of both others. Use a circle in world units for this formation only.
  const sides = mode === "teams" ? players.length / teamSize : players.length;
  const spawnWidth = sides === 3 ? arena.ry : arena.rx;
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
      const baseAngle =
        mode === "teams"
          ? -Math.PI / 2 +
            ((index % teamCount) * Math.PI * 2) / teamCount +
            (Math.floor(index / teamCount) - (teamSize - 1) / 2) * 0.24
          : -Math.PI / 2 + (index * Math.PI * 2) / players.length;
      const angle = crowded ? baseAngle + 0.1 * Math.sin(2 * baseAngle) : baseAngle;
      const maxHp = 180 + fighter.power * 10;
      return {
        id: player.id,
        name: String(player.name || fighter.name).slice(0, 64),
        fighterId: fighter.id,
        bot: !!player.bot,
        botLevel: player.bot ? (player.botLevel ?? 1) : undefined,
        teamId: player.teamId,
        x: Math.cos(angle) * spawnWidth * spawnRadius,
        y: Math.sin(angle) * arena.ry * spawnRadius,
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

// Canonical iteration for equally distant targets, bot RNG and body separation.
// Keep the original roster order for the UI and never use it to settle a hit.
function byId(a, b) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function nearestEnemies(state, player) {
  return state.players.filter(
    (p) =>
      p.id !== player.id &&
      p.hp > 0 &&
      (state.mode !== "teams" || p.teamId !== player.teamId),
  ).sort((a, b) => distance(a, player) - distance(b, player) || byId(a, b));
}

function botControls(state, player, dt, random) {
  player.botThink -= dt;
  player.botAttackWait = Math.max(0, player.botAttackWait - dt);
  if (player.botThink > 0) return player.botInput;
  const easy = player.botLevel === 0, hard = player.botLevel === 2;
  player.botThink = easy ? 0.45 + random() * 0.2 : hard ? 0.12 + random() * 0.08 : 0.2 + random() * 0.18;
  const targets = nearestEnemies(state, player);
  let target = targets[0];
  // Break equidistant bot choices in a consistent direction around the ring.
  // Position noise or roster IDs must not focus both neighbours on one side.
  const threeSides = state.players.length === (state.mode === "teams" ? state.teamSize * 3 : 3);
  if (threeSides && targets.length > 1) {
    const nearest = distance(player, target);
    const turn = p => player.x * p.y - player.y * p.x;
    for (let i = 1; i < targets.length && distance(player, targets[i]) - nearest < 1e-8; i++)
      if (turn(targets[i]) > turn(target)) target = targets[i];
  }
  if (!target) return {};
  if (hard) {
    // Stay in the local fight, but exploit openings and avoid a guarded opponent.
    const cost = p => distance(player, p) + 32 * (p.hp / p.maxHp) +
      (p.action === 'crouch' ? 28 : 0) - (p.stun > 0 ? 24 : 0);
    for (const p of targets) if (cost(p) < cost(target)) target = p;
  }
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
    random() < (easy ? 0.08 : hard ? (target.stun > 0 || target.hp < target.maxHp * 0.4 ? 0.85 : 0.38) : 0.18);
  const wantsArea =
    ready &&
    !wantsSpecial &&
    d < 125 &&
    (!hard || player.cooldowns.area <= 0) &&
    random() < (easy ? 0.12 : near >= 2 ? (hard ? 0.9 : 0.5) : (hard ? 0.04 : 0.14));
  const wantsNormal = ready && !wantsSpecial && !wantsArea && d < 95;
  if (wantsSpecial || wantsArea || wantsNormal)
    player.botAttackWait = easy ? 2.2 + random() * 1.6 : hard ? 1.05 + random() * 0.9 : 1.6 + random() * 1.4;
  const threatened = near >= 2 || target.cooldowns.normal <= 0 || target.action === 'special';
  const guarding = d < 120 && player.botAttackWait > 0.5 &&
    random() < (easy ? 0.04 : hard && threatened ? 0.58 : 0.18);
  const strafe = d < 100 && !ready ? (easy ? 0.12 : hard ? 0.82 : 0.45) : 0;
  player.botInput = {
    x: (d > 70 ? dx : 0) - dy * strafe,
    y: (d > 70 ? dy : 0) + dx * strafe,
    normal: wantsNormal,
    area: wantsArea,
    special: wantsSpecial,
    jump: d < 150 && player.botAttackWait > 0.5 && random() < 0.06,
    crouch: guarding,
  };
  return player.botInput;
}

function specialAttack(state, player, fighter, hits, dashes) {
  const special = SPECIALS[fighter.id];
  const targets = nearestEnemies(state, player);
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
  // A dash sweeps from the common starting position. Its landing must not
  // move the target of an opponent who is striking on this same tick.
  const destination = { ...origin };
  if (special.dash) {
    destination.x += dx * special.dash;
    destination.y += dy * special.dash;
    clampToArena(destination, state.size);
    dashes.push({ player, destination });
  }
  const dashDistance = distance(origin, destination);
  const reach = special.range + dashDistance;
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
    toX: destination.x,
    toY: destination.y,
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
    addHit(hits, target, {
      player, color, damage: special.damage, force: special.knockback,
      dx: d > 0.01 ? tx / d : dx, dy: d > 0.01 ? ty / d : dy,
      stun: special.kind === "beam" ? 0.2 : 0.32,
    });
  }
}

function attack(state, player, type, fighter, hits) {
  const isArea = type === "area";
  player.cooldowns[type] = isArea ? 1.8 : 0.38;
  player.action = type;
  player.actionTime = isArea ? 0.48 : 0.22;
  const reach = isArea ? 135 : 75 + fighter.range * 6;
  const targets = nearestEnemies(state, player);
  // Soft aim makes depth movement playable with a keyboard.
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
    addHit(hits, target, {
      player, blocked, color: fighter.color, damage, force: blocked ? 5 : isArea ? 33 : 14,
      dx: (target.x - player.x) / (d || 1), dy: (target.y - player.y) / (d || 1),
      stun: blocked ? 0 : 0.12,
    });
    player.energy = Math.min(100, player.energy + 7);
    if (!isArea) break;
  }
}

// A target has one LP loss per tick. No attacker can spend those LP twice.
// Cooldowns, energy costs and attack geometry are fixed before resolving hits.
function addHit(hits, target, hit) {
  if (!hits.has(target)) hits.set(target, []);
  hits.get(target).push(hit);
}

function resolveHits(state, hits, receipts) {
  for (const [target, group] of hits) {
    const total = group.reduce((sum, h) => sum + h.damage, 0);
    const loss = Math.min(target.hp, total);
    let x = 0, y = 0, limit = 0, stun = 0;
    let best = null, tied = false;
    for (const hit of group) {
      const credit = loss * hit.damage / total;
      hit.player.damage += credit;
      const receipt = receipts?.get(hit.player);
      if (receipt) {
        if (hit.blocked) receipt.blocks++;
        else receipt.hits++;
        receipt.damage += credit;
      }
      if (!best || hit.damage > best.damage) {
        best = hit;
        tied = false;
      } else if (hit.damage === best.damage) tied = true;
      x += hit.dx * hit.force;
      y += hit.dy * hit.force;
      limit = Math.max(limit, hit.force);
      stun = Math.max(stun, hit.stun);
    }
    const scale = limit / Math.max(limit, Math.hypot(x, y));
    target.x += x * scale;
    target.y += y * scale;
    clampToArena(target, state.size);
    target.hp -= loss;
    target.energy = Math.min(100, target.energy + 5 * group.length);
    target.stun = Math.max(target.stun, stun);
    const ko = target.hp === 0;
    target.action = ko ? "ko" : stun ? "hurt" : "crouch";
    target.actionTime = 0.2;
    effect(state, {
      type: ko ? "ko" : stun ? "hit" : "block",
      x: target.x, y: target.y, z: target.z + 45,
      color: tied ? "#ffcf52" : best.color,
      damage: loss, life: 0.6,
    });
    if (ko) {
      if (!tied) best.player.kills++;
      effect(state, {
        type: "text", text: "K.O.", x: target.x, y: target.y,
        color: "#ffcf52", life: 1.6,
      });
    }
  }
}

// Ignore only floating point noise from summing ratios and fractional credits.
export function compareScore(a, b) {
  return Math.abs(a - b) < 1e-10 ? 0 : b - a;
}

function compareSurvivors(a, b) {
  return compareScore(a.health, b.health) || b.kills - a.kills ||
    compareScore(a.damage, b.damage);
}

// The simulation, ceremony and party results use the same ranking criteria.
// In a team every starting seat counts, even a bot or a knocked-out player.
export function fightStandings(state, eliminated) {
  const groups = new Map();
  for (const p of state.players) {
    const key = state.mode === "teams" ? p.teamId : p.id;
    if (!groups.has(key)) groups.set(key, {
      key, members: [], health: 0, kills: 0, damage: 0, out: 0,
    });
    const group = groups.get(key);
    group.members.push(p);
    group.health += p.hp / p.maxHp;
    group.kills += p.kills;
    group.damage += p.damage;
    group.out = Math.max(group.out, eliminated?.get(p.id) ?? 0);
  }
  const entries = [...groups.values()];
  for (const group of entries) group.health /= group.members.length;
  for (const group of entries) {
    group.rank = 1 + entries.filter(other =>
      !group.health && !other.health ? other.out > group.out :
        compareSurvivors(other, group) < 0
    ).length;
  }
  return entries;
}

function finishMatch(state) {
  state.phase = "finished";
  const leaders = fightStandings(state).filter(g => g.rank === 1 && g.health > 0);
  if (leaders.length !== 1) return;
  const [winner] = leaders;
  if (state.mode === "teams") state.winnerTeamId = winner.key;
  const representatives = winner.members.filter(p => p.hp > 0)
    .map(p => ({ ...p, health: p.hp / p.maxHp }))
    .sort((a, b) => compareSurvivors(a, b) || byId(a, b));
  state.winnerId = representatives[0].id;
}

// Repeated subtraction of 1/30 leaves about 6e-12 s after 150 seconds.
// Snap only the numerical residue so the last legal step still resolves.
function remaining(seconds, dt) {
  const left = seconds - dt;
  return left > 1e-9 ? left : 0;
}

export function tickMatch(state, inputs = {}, dt = 1 / 30, onAttack, random = Math.random) {
  if (!state || state.phase === "finished") return state;
  dt = Math.max(0, Math.min(0.1, Number(dt) || 0));
  state.tick++;
  for (const e of state.effects) e.age += dt;
  state.effects = state.effects.filter((e) => e.age < e.life).slice(-80);
  if (state.phase === "countdown") {
    state.countdown = remaining(state.countdown, dt);
    if (state.countdown <= 0) state.phase = "fight";
    return state;
  }
  state.time = remaining(state.time, dt);
  const players = [...state.players].sort(byId);
  const actions = [];
  for (const player of players) {
    for (const key of Object.keys(player.cooldowns))
      player.cooldowns[key] = remaining(player.cooldowns[key], dt);
    player.energy = Math.min(100, player.energy + dt * 7);
    player.actionTime = remaining(player.actionTime, dt);
    player.stun = remaining(player.stun, dt);
    if (player.z > 0 || player.vz > 0) {
      player.z = Math.max(0, player.z + player.vz * dt);
      player.vz -= 1050 * dt;
      if (player.z === 0) player.vz = 0;
    }
    if (player.hp <= 0) player.action = "ko";
  }

  // All bots see the same positions. Capture decisions before moving anyone.
  const controls = players.map(player => {
    if (player.hp <= 0) return null;
    if (player.bot) return botControls(state, player, dt, random);
    return (inputs instanceof Map ? inputs.get(player.id) : inputs[player.id]) || {};
  });
  for (const [index, player] of players.entries()) {
    const input = controls[index];
    if (!input || player.stun > 0) continue;
    const fighter = FIGHTERS.find(f => f.id === player.fighterId) || FIGHTERS[0];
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
        const { cooldowns } = player;
        if (input.special && cooldowns.special <= 0 && player.energy >= 60) {
          const special = SPECIALS[fighter.id];
          if (special.groundOnly) player.z = player.vz = 0;
          if (special.leap) {
            player.z = Math.max(player.z, special.leap);
            player.vz = Math.max(player.vz, 235);
            cooldowns.jump = Math.max(cooldowns.jump, 1);
          }
          actions.push({ player, fighter, type: "special" });
        } else if (input.area && cooldowns.area <= 0) {
          actions.push({ player, fighter, type: "area" });
        } else if (input.normal && cooldowns.normal <= 0) {
          actions.push({ player, fighter, type: "normal" });
        }
      }
    }
    clampToArena(player, state.size);
  }

  // Positions, guard and jump height now stay fixed until every attack
  // has been tested. Nobody gains energy or loses their turn from a new hit.
  if (actions.length) {
    // Keep individual contributions out of the shared state and spectator feed.
    const receipts = onAttack && new Map();
    const hits = new Map(), dashes = [];
    for (const { player, fighter, type } of actions) {
      if (receipts && !player.bot)
        receipts.set(player, { action: type, hits: 0, blocks: 0, damage: 0 });
      if (type === "special") specialAttack(state, player, fighter, hits, dashes);
      else attack(state, player, type, fighter, hits);
    }
    for (const { player, destination } of dashes) Object.assign(player, destination);
    resolveHits(state, hits, receipts);
    if (receipts) for (const [player, receipt] of receipts) onAttack(player.id, receipt);
  }
  // Gentle body separation keeps players readable without trapping them.
  for (let i = 0; i < players.length; i++)
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i],
        b = players[j];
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
  const alive = players.filter((p) => p.hp > 0);
  const aliveTeams = new Set(alive.map((p) => p.teamId));
  if (
    (state.mode === "teams" ? aliveTeams.size <= 1 : alive.length <= 1) ||
    state.time <= 0
  ) {
    state.simultaneousKO = !alive.length && actions.length >= 2;
    finishMatch(state);
  }
  return state;
}
