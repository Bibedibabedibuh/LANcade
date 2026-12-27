import { drawFighter, portraitSVG } from "./sprites.js";
import { drawSpecialEffect } from "./effects.js";
import { FIGHTERS, TEAMS } from "./engine.js";
export { drawFighter, portraitSVG };
const PALETTES = Object.fromEntries(FIGHTERS.map((f) => [f.id, f]));
const TEAM_COLORS = Object.fromEntries(TEAMS.map((t) => [t.id, t.color]));
const TEAM_NAMES = Object.fromEntries(
  TEAMS.map((t) => [t.id, t.name.replace("Team ", "").toUpperCase()]),
);
const ARENA = {
  small: { rx: 350, ry: 230 },
  medium: { rx: 470, ry: 300 },
  large: { rx: 600, ry: 380 },
};
const poly = (ctx, points, fill, stroke, lineWidth = 1) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
};
const rect = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
const line = (ctx, x1, y1, x2, y2, color, width = 1) => {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
};
function octagon(cx, cy, rx, ry) {
  return [
    [cx - rx * 0.59, cy - ry],
    [cx + rx * 0.59, cy - ry],
    [cx + rx, cy - ry * 0.59],
    [cx + rx, cy + ry * 0.59],
    [cx + rx * 0.59, cy + ry],
    [cx - rx * 0.59, cy + ry],
    [cx - rx, cy + ry * 0.59],
    [cx - rx, cy - ry * 0.59],
  ];
}

function fencePanel(ctx, a, b, height, front = false) {
  const points = [a, b, [b[0], b[1] - height], [a[0], a[1] - height]];
  ctx.save();
  poly(ctx, points, null);
  ctx.clip();
  const lo = Math.min(a[0], b[0]) - height,
    hi = Math.max(a[0], b[0]) + height;
  const top = Math.min(a[1], b[1]) - height,
    bot = Math.max(a[1], b[1]);
  ctx.globalAlpha = front ? 0.12 : 0.29;
  for (let x = lo - (bot - top); x < hi + (bot - top); x += 13) {
    line(ctx, x, top, x + (bot - top), bot, "#8e9ba0", 0.7);
    line(ctx, x, top, x - (bot - top), bot, "#8e9ba0", 0.7);
  }
  ctx.restore();
  line(
    ctx,
    a[0],
    a[1] - height,
    b[0],
    b[1] - height,
    front ? "#566069" : "#697275",
    front ? 2 : 3,
  );
  line(ctx, a[0], a[1] - height + 4, b[0], b[1] - height + 4, "#161f25", 2);
  line(ctx, a[0], a[1], b[0], b[1], front ? "#3e474b" : "#53605e", 2);
}

function post(ctx, x, y, h, s = 1, front = false) {
  const p = s * 5;
  rect(ctx, x - p, y - h, p * 2, h, "#171c20");
  rect(ctx, x - p, y - h, p * 0.7, h, "#606362");
  rect(ctx, x - p * 1.6, y - h * 0.82, p * 3.2, h * 0.6, "#a04729");
  rect(ctx, x - p, y - h * 0.82, p * 1.8, h * 0.6, "#e56e37");
  rect(ctx, x - p, y - h * 0.79, p * 1.8, 3 * s, "#ffb85b");
  ctx.save();
  ctx.translate(x + 2 * s, y - h * 0.51);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = "#241e1a";
  ctx.font = `900 ${7 * s}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("OCTAGON", 0, 0);
  ctx.restore();
  rect(ctx, x - p * 1.3, y - h - 2 * s, p * 2.6, 4 * s, "#89908a");
  if (front) {
    rect(ctx, x - p, y - 4 * s, p * 2, 4 * s, "#10171b");
  }
}

function paintBackground(ctx, width, height, size) {
  const s = height / 500,
    cx = width / 2,
    cy = height * 0.59,
    rx = Math.min(width * 0.445, height * 0.9),
    ry = height * 0.265,
    fenceH = height * 0.145;
  const points = octagon(cx, cy, rx, ry);
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#10191d");
  bg.addColorStop(0.52, "#1c2629");
  bg.addColorStop(1, "#101518");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Overhead trusses and the distant audience create the underground venue.
  for (let j = 0; j < 3; j++) {
    const yy = height * (0.18 + j * 0.075);
    line(ctx, 0, yy, width, yy, "#11191e", 6 * s);
    for (let i = 0; i < Math.ceil(width / (19 * s)); i++) {
      const xx = i * 19 * s + (j % 2) * 9 * s,
        k = (i * 17 + j * 11) % 7;
      rect(
        ctx,
        xx,
        yy - (13 + k) * s,
        4 * s,
        5 * s,
        ["#3d3934", "#44443c", "#383d3c", "#4b3b32"][i % 4],
      );
      poly(
        ctx,
        [
          [xx - 3 * s, yy - 2 * s],
          [xx - 2 * s, yy - (9 + k) * s],
          [xx + 6 * s, yy - (9 + k) * s],
          [xx + 9 * s, yy - 2 * s],
        ],
        ["#292b2d", "#252e32", "#36302f"][i % 3],
      );
      if (i % 11 === 0)
        rect(ctx, xx - 3 * s, yy - 22 * s, 2 * s, 10 * s, "#4e4b40");
    }
  }
  const fog = ctx.createLinearGradient(0, 0, 0, height * 0.6);
  fog.addColorStop(0, "#09111500");
  fog.addColorStop(1, "#091115cc");
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, width, height * 0.6);
  const glow = ctx.createRadialGradient(
    cx,
    height * 0.3,
    20,
    cx,
    height * 0.3,
    width * 0.6,
  );
  glow.addColorStop(0, "#d5a35b18");
  glow.addColorStop(1, "#e7be6d00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  for (const x of [width * 0.17, width * 0.83]) {
    const grad = ctx.createLinearGradient(x, 0, x, height * 0.8);
    grad.addColorStop(0, "#e8c48a16");
    grad.addColorStop(1, "#b8c5c000");
    poly(
      ctx,
      [
        [x - 9 * s, 0],
        [x + 9 * s, 0],
        [cx + rx * 0.65, height * 0.8],
        [cx - rx * 0.65, height * 0.8],
      ],
      grad,
    );
  }
  for (const x of [width * 0.14, width * 0.86]) {
    rect(ctx, x - 21 * s, 20 * s, 42 * s, 5 * s, "#e9ca95");
    rect(ctx, x - 24 * s, 17 * s, 48 * s, 3 * s, "#3b4142");
  }
  // Raised octagonal platform, rubber outer rim, and canvas.
  poly(ctx, octagon(cx, cy + 23 * s, rx + 18 * s, ry + 9 * s), "#080e12");
  poly(
    ctx,
    octagon(cx, cy + 16 * s, rx + 13 * s, ry + 5 * s),
    "#232b2e",
    "#0a1116",
    3 * s,
  );
  poly(ctx, octagon(cx, cy + 8 * s, rx + 12 * s, ry + 5 * s), "#575d59");
  poly(
    ctx,
    octagon(cx, cy + 4 * s, rx + 11 * s, ry + 4 * s),
    "#252d30",
    "#888c7a",
    1 * s,
  );
  const mat = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  mat.addColorStop(0, "#9b9b84");
  mat.addColorStop(0.55, "#c7c3a9");
  mat.addColorStop(1, "#acac97");
  poly(ctx, points, mat, "#d9d4b8", 2 * s);
  ctx.save();
  poly(ctx, points, null);
  ctx.clip();
  // Fine canvas grain, rings and a perspective-stretched venue mark.
  ctx.globalAlpha = 0.06;
  for (let yy = cy - ry; yy < cy + ry; yy += 4 * s)
    line(ctx, cx - rx, yy, cx + rx, yy, "#25312f", 0.5);
  for (let i = 0; i < 190; i++) {
    const xx = cx - rx + (((i * 149) % 997) / 997) * rx * 2,
      yy = cy - ry + (((i * 281) % 991) / 991) * ry * 2;
    rect(ctx, xx, yy, 1 * s, 1 * s, "#26322c");
  }
  ctx.globalAlpha = 1;
  poly(ctx, octagon(cx, cy, rx * 0.83, ry * 0.81), null, "#717a6b70", 2 * s);
  ctx.save();
  ctx.translate(cx, cy + 10 * s);
  ctx.scale(1, 0.7);
  ctx.fillStyle = "#5e6b5b69";
  ctx.font = `italic 1000 ${56 * s}px Impact, "Arial Black", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("DAGESTAN OCTAGON", 0, 0, rx * 1.14);
  ctx.font = `700 ${11 * s}px monospace`;
  ctx.letterSpacing = "5px";
  ctx.fillText("JEDER GEGEN JEDEN", 0, 23 * s);
  ctx.letterSpacing = "0px";
  ctx.restore();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + side * rx * 0.73, cy);
    ctx.rotate((side * Math.PI) / 2);
    ctx.scale(1, 0.75);
    ctx.fillStyle = "#6b6b576b";
    ctx.font = `900 ${13 * s}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("OCTAGON", 0, 0);
    ctx.restore();
  }
  ctx.restore();
  for (const i of [6, 7, 0, 1, 2])
    fencePanel(ctx, points[i], points[(i + 1) % 8], fenceH, false);
  for (const i of [7, 0, 1, 2]) post(ctx, ...points[i], fenceH, s);
  // Apron lettering sits outside the playable surface.
  ctx.save();
  ctx.fillStyle = "#9da28d";
  ctx.font = `800 ${7 * s}px monospace`;
  ctx.textAlign = "center";
  ctx.fillText("ACHT ECKEN. EIN KÄFIG. JEDER GEGEN JEDEN.", cx, cy + ry + 20 * s);
  ctx.restore();
  return { cx, cy, rx, ry, fenceH, points, s };
}

let cachedBackground = null,
  cacheKey = "";

export function renderArena(ctx, state = {}, options = {}) {
  const width = options.width || ctx.canvas.width,
    height = options.height || ctx.canvas.height,
    time = options.time || 0;
  const size = ARENA[state.size] || ARENA.large;
  const key = `${Math.round(width)}:${Math.round(height)}:${state.size}`;
  let geometry;
  if (typeof document !== "undefined") {
    if (!cachedBackground || cacheKey !== key) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(width);
      canvas.height = Math.ceil(height);
      geometry = paintBackground(canvas.getContext("2d"), width, height, size);
      cachedBackground = { canvas, geometry };
      cacheKey = key;
    }
    ctx.drawImage(cachedBackground.canvas, 0, 0, width, height);
    geometry = cachedBackground.geometry;
  } else geometry = paintBackground(ctx, width, height, size);
  const { cx, cy, rx, ry, fenceH, points, s } = geometry;
  const toScreen = (x, y) => [cx + (x / size.rx) * rx, cy + (y / size.ry) * ry];
  const players = [...(state.players || [])].sort((a, b) => a.y - b.y);
  const fighterScale = players.length > 8 ? s * Math.sqrt(8 / players.length) : s;
  // Floor effects and player markers are behind the sprites.
  for (const player of players) {
    const [x, y] = toScreen(player.x || 0, player.y || 0);
    ctx.save();
    ctx.fillStyle = "#15231f4d";
    ctx.beginPath();
    ctx.ellipse(
      x,
      y + 2 * s,
      (player.fighterId === "bear" ? 30 : 23) * s,
      7 * s,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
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
      const progress = Math.min(1, age / (e.life || 0.4));
      const effectRadius = (e.radius || 135) * (0.35 + progress * 0.65);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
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
    drawFighter(ctx, player, x, y - z, spriteScale, time);
    if (player.hp <= 0) continue;
    const p = PALETTES[player.fighterId] || PALETTES.mcgregor;
    if (!options.preview) {
      const yy = y - z - (player.fighterId === "bear" ? 153 : 128) * fighterScale;
      const teamColor =
        state.mode === "teams" ? TEAM_COLORS[player.teamId] : null;
      const profileColor = globalThis.parent?.PARTY?.playerColor?.(player.id);
      const name = player.bot ? player.name?.split(" · ").at(-1) : player.name;
      const label =
        (teamColor ? TEAM_NAMES[player.teamId] + " · " : "") +
        (name || p.name).slice(0, 12);
      ctx.save();
      ctx.font = `700 ${9 * s}px "Arial", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#11191c";
      ctx.fillText(label, x, yy - 4 * s);
      ctx.fillStyle =
        teamColor || (profileColor && parent.PARTY.playerInk(profileColor)) || (player.id === options.localId ? "#fff0aa" : "#f2eddb");
      ctx.strokeStyle = "#172023";
      ctx.lineWidth = 2.5 * s;
      ctx.strokeText(label, x, yy - 5 * s);
      ctx.fillText(label, x, yy - 5 * s);
      rect(ctx, x - 22 * s, yy, 44 * s, 5 * s, "#1d2626");
      rect(
        ctx,
        x - 21 * s,
        yy + s,
        42 * s * Math.max(0, player.hp / (player.maxHp || 100)),
        3 * s,
        teamColor || profileColor || (player.id === options.localId ? "#edcc67" : p.color),
      );
      if (player.id === options.localId) {
        poly(
          ctx,
          [
            [x - 3 * s, yy - 18 * s],
            [x + 3 * s, yy - 18 * s],
            [x, yy - 14 * s],
          ],
          "#ffda70",
        );
      }
      ctx.restore();
    }
  }
  // Sparks, angular impact flashes and energy attacks.
  for (const e of state.effects || []) {
    if (e.type === "area" || e.type === "shockwave") continue;
    if (globalThis.LANcadeMotion?.matches && e.type !== "text") continue;
    const [x, y] = toScreen(e.x || 0, e.y || 0),
      age = e.age || 0,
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
        x + (e.dx || 1) * 28 * s,
        y - 35 * s + (e.dy || 0) * 12 * s,
        23 * s,
        12 * s,
        0,
        -0.8,
        1.3,
      );
      ctx.stroke();
      ctx.restore();
      continue;
    }
    ctx.save();
    ctx.translate(x, y - 32 * s);
    ctx.globalAlpha = Math.max(0, 1 - age * 2.3);
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 * s;
    if (e.type === "special") {
      ctx.translate(
        (e.dx || 1) * Math.min(age * 250, 85) * s,
        (e.dy || 0) * Math.min(age * 100, 35) * s,
      );
    }
    const r = (e.type === "special" ? 24 : 15) * s * (1 + age);
    const shape = [];
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        rr = i % 2 ? r * 0.35 : r;
      shape.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    poly(ctx, shape, color);
    poly(
      ctx,
      [
        [-4 * s, -5 * s],
        [5 * s, -4 * s],
        [6 * s, 4 * s],
        [-3 * s, 5 * s],
      ],
      "#fff9d8",
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (e.id || 0) * 0.1,
        rr = (13 + age * 75) * s;
      rect(ctx, Math.cos(a) * rr, Math.sin(a) * rr, 3 * s, 3 * s, color);
    }
    ctx.restore();
    if (e.damage) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / (e.life || 0.6));
      ctx.font = `900 ${13 * s}px monospace`;
      ctx.textAlign = "center";
      ctx.strokeStyle = "#182127";
      ctx.lineWidth = 3 * s;
      ctx.strokeText(
        e.type === "block" ? "BLOCK" : `−${e.damage}`,
        x,
        y - 55 * s - age * 40 * s,
      );
      ctx.fillStyle = e.type === "block" ? "#d7e5df" : "#fff4d8";
      ctx.fillText(
        e.type === "block" ? "BLOCK" : `−${e.damage}`,
        x,
        y - 55 * s - age * 40 * s,
      );
      ctx.restore();
    }
  }
  // Front panels intentionally use a faint mesh for clear game visibility.
  for (const i of [3, 4, 5])
    fencePanel(ctx, points[i], points[(i + 1) % 8], fenceH, true);
  for (const i of [3, 4, 5, 6]) post(ctx, ...points[i], fenceH, s, true);
  // Subtle scanlines unite the procedural art with the arcade interface.
  ctx.save();
  ctx.globalAlpha = 0.035;
  ctx.fillStyle = "#000";
  for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1);
  ctx.restore();
}
