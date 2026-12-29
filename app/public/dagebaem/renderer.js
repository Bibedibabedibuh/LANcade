import { paintBackground, paintForeground, poly, rect } from "./venue.js";
import { drawFighter, portraitSVG } from "./sprites.js";
import { drawSpecialEffect } from "./effects.js";
import { FIGHTERS, TEAMS } from "./engine.js";
export { drawFighter, portraitSVG };
const PALETTES = Object.fromEntries(FIGHTERS.map((f) => [f.id, f]));
const TEAM_COLORS = Object.fromEntries(TEAMS.map((t) => [t.id, t.color]));
const TEAM_NAMES = Object.fromEntries(TEAMS.map(t => [t.id,
  globalThis.document?.documentElement?.lang === "en" ? t.id.toUpperCase()
    : t.name.replace("Team ", "").toUpperCase()]));
const ARENA = {
  small: { rx: 350, ry: 230 },
  medium: { rx: 470, ry: 300 },
  large: { rx: 600, ry: 380 },
};

// Keep the direct path on handhelds and bound the extra RGBA surface to 16 MiB.
const cacheFront = !/Android|iPhone|iPad/i.test(globalThis.navigator?.userAgent) &&
  !(globalThis.navigator?.deviceMemory <= 2);
function createForeground(width, height, geometry, ratio) {
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  if (!cacheFront || !w || !h || w * h > 4 * 1024 * 1024) return null;
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  const context = layer.getContext("2d");
  if (!context || context.isContextLost?.()) return null;
  context.scale(ratio, ratio);
  paintForeground(context, width, height, geometry);
  return layer;
}

let cachedBackground = null,
  cacheKey = "";
// A fast lobby preview can be painted before the local typeface is ready.
if (typeof document !== "undefined" && document.fonts) {
  document.fonts.load('800 32px "Barlow Condensed"').then(() => { cacheKey = ""; })
    .catch(() => { /* Keep the measured fallback face. */ });
}

// One small alpha mask for the whole roster. The feet stay anchored while
// the sprite jumps, and the contact darkens again on landing.
let footprint;
function groundShadow(ctx, player, x, y, scale) {
  const lift = Math.min(1, (player.z || 0) / 78);
  const reach = (player.fighterId === "bear" ? 65 : 52) * scale;
  if (typeof document === "undefined") {
    ctx.fillStyle = "#1a1e2844";
    ctx.beginPath();
    ctx.ellipse(x, y, reach * .75, scale * 6, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (!footprint) {
    footprint = document.createElement("canvas");
    footprint.width = 224;
    footprint.height = 48;
    const brush = footprint.getContext("2d");
    brush.scale(112, 24);
    const mask = brush.createRadialGradient(1, 1, 0, 1, 1, 1);
    mask.addColorStop(0, "#18132193");
    mask.addColorStop(.51, "#21192a68");
    mask.addColorStop(.8, "#251d2c32");
    mask.addColorStop(1, "#251d2c00");
    brush.fillStyle = mask;
    brush.fillRect(0, 0, 2, 2);
  }
  const half = reach * (1 - lift * .24);
  ctx.globalAlpha = (player.hp > 0 ? 1 : .45) * (1 - lift * .65);
  ctx.drawImage(footprint, x - half, y - 14 * scale, half * 2, 22 * scale);
  ctx.globalAlpha = 1;
}

// Draw the burst from the confirmed hit. Reuse its contours across frames.
let burst, shards, guard;
function impact(ctx, e, x, y, scale, color, reduced) {
  const blocked = e.type === "block";
  if (reduced && !blocked) return;
  if (!burst) {
    burst = new Path2D("M-22 -8L-5 -6L-7 -16L1 -7L15 -19L8 -4L24 -3L8 3L13 14L2 7L-10 19L-6 6L-20 8L-10 0Z");
    guard = new Path2D("M0 -17L15 -11L13 4Q11 12 0 18Q-11 12 -13 4L-15 -11Z");
    shards = new Path2D();
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI * 2 / 7;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const length = i % 2 ? 31 : 25;
      shards.moveTo(dx * length, dy * length);
      shards.lineTo(dx * 14 + dy * 2, dy * 14 - dx * 2);
      shards.lineTo(dx * 16 - dy, dy * 16 + dx);
      shards.closePath();
    }
  }
  const p = reduced ? 0 : Math.min(1, (e.age || 0) / .32);
  if (p >= 1) return;
  const size = scale * (blocked ? .93 : e.type === "ko" ? 1.36 : .82 + Math.min(.25, e.damage / 160 || 0));
  ctx.save();
  ctx.translate(x, y - (e.z ?? 45) * .65 * scale);
  ctx.scale(size, size);
  ctx.globalAlpha = 1 - p * p;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  if (blocked) {
    ctx.fillStyle = "#183854cc";
    ctx.strokeStyle = "#a9f3ff";
    ctx.fill(guard);
    ctx.stroke(guard);
  } else {
    ctx.rotate((e.id || 0) * 1.31);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#4d231eae";
    ctx.save();
    const core = 1 - p * .75;
    ctx.scale(core, core);
    ctx.stroke(burst);
    ctx.fill(burst);
    ctx.scale(.56, .56);
    ctx.fillStyle = "#fffbe1";
    ctx.fill(burst);
    ctx.restore();
  }
  if (!reduced) {
    ctx.fillStyle = blocked ? "#a9f3ff" : "#ffda81";
    const spread = .66 + (2 - p) * p * .97;
    ctx.scale(spread, spread);
    ctx.fill(shards);
  }
  ctx.restore();
}

// A new snapshot replaces player objects every tick. Cache by visible text,
// bounded across rematches and cleared when the display scale changes.
const labelWidths = new Map();
function shortName(player) {
  const name = player.bot ? player.name?.split(" · ").at(-1) : player.name;
  return Array.from(name || PALETTES[player.fighterId]?.name || "Fighter").slice(0, 12).join("");
}
// Leave the health bar on the fighter. Only the local name can move sideways.
function callout(ctx, x, y, half, row, width, s, occupied, cues) {
  const [self, ...others] = occupied;
  const overlaps = (a, b, box) => Math.abs(a - box.x) < half + box.half && Math.abs(b - box.y) < row;
  const covered = others.some(box => overlaps(self.x, y, box)) || cues.some(box => overlaps(self.x, y, box));
  if (!covered && !others.some(box => Math.abs(x - box.anchor) < 52 * s && Math.abs(y - box.base) < row)) return;
  const outward = x < width / 2 ? -1 : 1;
  const blocks = [...cues, ...others];
  for (let rise = 0; rise <= (covered ? 2 : 0); rise++) {
    const top = y - rise * row;
    if (top < row + 2) break;
    for (const side of [outward, -outward]) {
      for (const gap of [26, 42, 58]) {
        const edge = x + side * gap * s, center = edge + side * half;
        if (center < half || center + half > width || blocks.some(b => overlaps(center, top, b))) continue;
        const mid = top - row * .54;
        if (cues.some(b => b.x + b.half >= Math.min(x, edge) && b.x - b.half <= Math.max(x, edge) &&
          b.y >= mid - 3 * s && b.y - row <= y)) continue;
        // The small dark keyline keeps the pointer visible over the cage mesh.
        ctx.save();
        poly(ctx, [[edge, mid - 3 * s], [x, y - 2 * s], [edge, mid + 3 * s]],
          "#ffda70", "#161c29", Math.max(1, s));
        rect(ctx, center - half, top - row, half * 2, row, "#141b2a");
        rect(ctx, center - half, top - 2 * s, half * 2, 2 * s, "#ffda70");
        ctx.restore();
        return { x: center, y: top };
      }
    }
  }
}
function paintLabel(ctx, player, x, y, mode, width, s, fighterScale, own, occupied, name, reserve, cues) {
  const p = PALETTES[player.fighterId] || PALETTES.mcgregor;
  let yy = Math.max(19 * s, 17, y - (player.fighterId === "bear" ? 153 : 128) * fighterScale);
  const teamColor =
    mode === "teams" ? TEAM_COLORS[player.teamId] : null;
  const profileColor = globalThis.parent?.PARTY?.playerColor?.(player.id);
  const label = (teamColor ? TEAM_NAMES[player.teamId] + " · " : "") + name;
  ctx.save();
  const fontSize = Math.max(10, 9 * s);
  ctx.font = `700 ${fontSize}px "Arial", sans-serif`;
  ctx.textAlign = "center";
  ctx.lineWidth = Math.max(2.5, 2.5 * s);
  let textWidth = labelWidths.get(label);
  if (textWidth === undefined) {
    if (labelWidths.size >= 48) labelWidths.clear();
    textWidth = ctx.measureText(label).width;
    labelWidths.set(label, textWidth);
  }
  const margin = Math.min(width / 2, textWidth / 2 + ctx.lineWidth);
  const labelX = Math.max(margin, Math.min(x, width - margin));
  // Reserve the player's marker first. Paint it last so it cannot be buried.
  const half = Math.max(22 * s, margin);
  const row = fontSize + 7 * s;
  const base = yy;
  if (!own) {
    const target = yy;
    for (let lane = 0; lane < 2; lane++) {
      let top = yy;
      for (const other of occupied) {
        if (Math.abs(labelX - other.x) < half + other.half && Math.abs(yy - other.y) < row)
          top = Math.min(top, other.y - row);
      }
      if (top === yy || top < row || target - top > 2 * row) break;
      yy = top;
    }
  }
  if (!own || reserve) occupied.push({ x: labelX, y: yy, half, anchor: x, base });
  if (reserve) {
    ctx.restore();
    return;
  }
  const tag = own && callout(ctx, x, yy, margin + 2 * s, row, width, s, occupied, cues);
  ctx.fillStyle =
    teamColor || (profileColor && parent.PARTY.playerInk(profileColor)) || (own ? "#fff0aa" : "#f2eddb");
  ctx.strokeStyle = "#172023";
  ctx.strokeText(label, tag ? tag.x : labelX, (tag ? tag.y : yy) - 5 * s);
  ctx.fillText(label, tag ? tag.x : labelX, (tag ? tag.y : yy) - 5 * s);
  rect(ctx, x - 22 * s, yy, 44 * s, 5 * s, "#1d2626");
  rect(
    ctx,
    x - 21 * s,
    yy + s,
    42 * s * Math.max(0, player.hp / (player.maxHp || 100)),
    3 * s,
    teamColor || profileColor || (own ? "#edcc67" : p.color),
  );
  if (own) {
    // Keep the marker in the health-bar row, clear of the next name above.
    const marker = Math.max(4, 3 * s);
    for (const side of [-1, 1]) {
      const tip = x + side * (22 * s + 1), mid = yy + 2.5 * s;
      const back = tip + side * marker * 1.4;
      poly(ctx, [[back, mid - marker], [tip, mid], [back, mid + marker]],
        "#ffda70", "#172023", Math.max(1, s));
    }
  }
  ctx.restore();
}

export function renderArena(ctx, state = {}, options = {}) {
  const width = options.width || ctx.canvas.width,
    height = options.height || ctx.canvas.height,
    time = options.time || 0;
  const size = ARENA[state.size] || ARENA.large;
  const ratio = options.pixelRatio || 1;
  const reduced = globalThis.LANcadeMotion?.matches;
  const key = `${width}:${height}:${state.size}:${ratio}`;
  let geometry, foreground;
  if (typeof document !== "undefined") {
    if (!cachedBackground || cacheKey !== key) {
      labelWidths.clear();
      if (cachedBackground?.foreground) cachedBackground.foreground.width = 0;
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(width);
      canvas.height = Math.ceil(height);
      geometry = paintBackground(canvas.getContext("2d"), width, height);
      cachedBackground = { canvas, geometry, foreground: createForeground(width, height, geometry, ratio) };
      cacheKey = key;
    }
    ctx.drawImage(cachedBackground.canvas, 0, 0, width, height);
    geometry = cachedBackground.geometry;
    foreground = cachedBackground.foreground;
  } else geometry = paintBackground(ctx, width, height);
  const { cx, cy, rx, ry, s } = geometry;
  const toScreen = (x, y) => [cx + (x / size.rx) * rx, cy + (y / size.ry) * ry];
  const players = [...(state.players || [])].sort((a, b) => a.y - b.y);
  const fighterScale = players.length > 8 ? s * Math.sqrt(8 / players.length) : s;
  // Floor effects and player markers are behind the sprites.
  for (const player of players) {
    const [x, y] = toScreen(player.x || 0, player.y || 0);
    ctx.save();
    groundShadow(ctx, player, x, y, fighterScale);
    if (
      (player.id === options.localId || state.mode === "teams") &&
      player.hp > 0
    ) {
      ctx.strokeStyle =
        state.mode === "teams"
          ? TEAM_COLORS[player.teamId] || "#f9d65e"
          : "#f9d65e";
      ctx.lineWidth = (player.id === options.localId ? 2.7 : 1.5) * s;
      ctx.beginPath();
      ctx.ellipse(x, y + 1 * s, 25 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const e of state.effects || []) {
    const [x, y] = toScreen(e.x || 0, e.y || 0),
      age = e.age || 0,
      color = e.color || "#ffcb66";
    if (e.type === "area" || e.type === "shockwave") {
      const progress = reduced ? 1 : Math.min(1, age / (e.life || 0.4));
      const effectRadius = (e.radius || 135) * (0.35 + progress * 0.65);
      ctx.save();
      ctx.globalAlpha = reduced ? .55 : Math.max(0, 1 - progress);
      ctx.strokeStyle = color;
      ctx.lineWidth = (5 - progress * 3) * s;
      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        (effectRadius / size.rx) * rx,
        (effectRadius / size.ry) * ry,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const player of players) {
    const [x, y] = toScreen(player.x || 0, player.y || 0),
      z = (player.z || 0) * 0.65 * s;
    const spriteScale = fighterScale * (options.preview ? 1.05 : 0.94);
    // At the cage edge a fallen sprite extends almost its full height in
    // screen X. Keep the pose on the mat without moving the simulation.
    let poseX = x;
    if (player.hp <= 0) {
      const rim = rx * Math.min(1, 1.59 - Math.abs(y - cy) / ry);
      const length = (player.fighterId === "bear" ? 146 : 125) * spriteScale;
      poseX = player.facing < 0 ? Math.min(x, cx + rim - length)
        : Math.max(x, cx - rim + length);
    }
    drawFighter(ctx, player, poseX, y - z, spriteScale, time);
  }
  // Sparks, angular impact flashes and energy attacks.
  const cues = [];
  for (const e of state.effects || []) {
    if (e.type === "area" || e.type === "shockwave") continue;
    if (reduced && e.type !== "text" && !e.damage) continue;
    const [x, y] = toScreen(e.x || 0, e.y || 0),
      age = reduced ? 0 : e.age || 0,
      color = e.color || "#ffe4a0";
    if (
      e.type === "special" &&
      drawSpecialEffect(ctx, e, {
        x,
        y,
        s,
        rx,
        ry,
        worldRx: size.rx,
        worldRy: size.ry,
        time,
      })
    )
      continue;
    if (e.type === "text") {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / (e.life || 1.6));
      ctx.font = `italic 900 ${25 * s}px Impact, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4 * s;
      ctx.strokeStyle = "#202123";
      ctx.strokeText(e.text || "K.O.", x, y - 50 * s - age * 25 * s);
      ctx.fillStyle = color;
      ctx.fillText(e.text || "K.O.", x, y - 50 * s - age * 25 * s);
      ctx.restore();
      continue;
    }
    if (e.type === "normal") {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.65 - age * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.ellipse(
        x + (e.dx ?? 1) * 28 * s,
        y - 35 * s + (e.dy || 0) * 12 * s,
        23 * s,
        12 * s,
        0,
        e.dx < 0 ? Math.PI - 1.3 : -0.8,
        e.dx < 0 ? Math.PI + .8 : 1.3,
      );
      ctx.stroke();
      ctx.restore();
      continue;
    }
    impact(ctx, e, x, y, fighterScale, color, reduced);
    if (e.damage) {
      const label = (e.type === "block" ? "BLOCK " : "") + "−" + e.damage;
      const baseline = y - (e.type === "ko" ? 81 : 55) * s - age * 40 * s;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / (e.life || 0.6));
      ctx.font = `900 ${Math.max(10, 13 * s)}px monospace`;
      if (options.localId) cues.push({ x, y: baseline + 4 * s, half: ctx.measureText(label).width / 2 + 2 * s });
      ctx.textAlign = "center";
      ctx.strokeStyle = "#182127";
      ctx.lineWidth = 3 * s;
      ctx.strokeText(label, x, baseline);
      ctx.fillStyle = e.type === "block" ? "#d7e5df" : "#fff4d8";
      ctx.fillText(label, x, baseline);
      ctx.restore();
    }
  }
  if (!options.preview) {
    const occupied = [];
    // Use roster order, never depth order, for stable duplicate suffixes.
    const names = (state.players || []).map(shortName);
    const label = (player, reserve = false) => {
      const [x, y] = toScreen(player.x, player.y);
      const seat = state.players.indexOf(player);
      let name = names[seat];
      if (names.indexOf(name) !== names.lastIndexOf(name))
        name = Array.from(name).slice(0, 8).join("") + " #" + (seat + 1);
      paintLabel(ctx, player, x, y - (player.z || 0) * .65 * s, state.mode,
        width, s, fighterScale, player.id === options.localId, occupied, name, reserve, cues);
    };
    const local = players.find(p => p.id === options.localId && p.hp > 0);
    if (local) label(local, true);
    for (let i = players.length - 1; i >= 0; i--) {
      const player = players[i];
      if (player !== local && player.hp > 0) label(player);
    }
    if (local) label(local);
  }
  if (foreground)
    ctx.drawImage(foreground, 0, 0, foreground.width / ratio, foreground.height / ratio);
  else paintForeground(ctx, width, height, geometry);
}
