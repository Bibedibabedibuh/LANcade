// Dagestan Octagon — procedural comic effects. Character artwork is rendered separately.
const NAMES = {
  mcgregor: "LINKS!",
  khabib: "AB AUF DIE MATTE!",
  bear: "BRÜÜÜLL!",
  paddy: "POMMES-POWER!",
  bruce: "WATAAA!",
  terminator: "ZIEL ERFASST",
  karate: "WACHS DRAUF!",
  chuck: "DIE ERDE DREHT SICH!",
};
const COLORS = {
  mcgregor: "#ffd46b",
  khabib: "#e9cd8b",
  bear: "#ffcf73",
  paddy: "#ffcf65",
  bruce: "#ffdc4f",
  terminator: "#ff514d",
  karate: "#a3f5ff",
  chuck: "#ffa54e",
};
const TAU = Math.PI * 2;
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const ease = (t) => 1 - (1 - t) ** 3;
const rnd = (seed, index) => {
  const n = Math.sin(seed * 17.113 + index * 127.17) * 43758.5453;
  return n - Math.floor(n);
};
function path(ctx, d, fill, stroke, width = 1) {
  const p = new Path2D(d);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(p);
  }
}
function stroke(ctx, points, color, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function ellipse(ctx, x, y, rx, ry, color, width = 2, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
function star(ctx, x, y, r, color, rotation = 0, points = 4) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points + rotation,
      rr = i % 2 ? r * 0.35 : r;
    const xx = x + Math.cos(a) * rr,
      yy = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(xx, yy);
    else ctx.moveTo(xx, yy);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
function halo(ctx, x, y, r, color) {
  ctx.save();
  ctx.globalAlpha *= 0.2;
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  g.addColorStop(0, color);
  g.addColorStop(1, color + "00");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function tag(ctx, text, x, y, s, p, color, angle = 0) {
  const start = clamp(p / 0.12),
    end = clamp((1 - p) / 0.3);
  if (start * end <= 0) return;
  ctx.save();
  ctx.translate(x, y - Math.min(1, p * 2) * 8 * s);
  ctx.rotate(angle);
  ctx.scale((0.85 + 0.15 * ease(start)) * s, (0.85 + 0.15 * ease(start)) * s);
  ctx.globalAlpha *= end;
  ctx.font = 'italic 1000 21px Impact, "Arial Black", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const w = Math.min(270, ctx.measureText(text).width + 14);
  path(
    ctx,
    `M${-w / 2 - 5} 5 L${w / 2 + 7} 0 L${w / 2 - 1} 14 L${-w / 2 - 12} 17Z`,
    color,
    null,
  );
  ctx.strokeStyle = "#151a1d";
  ctx.lineWidth = 7;
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = "#fffbdf";
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
function sparks(
  ctx,
  seed,
  p,
  s,
  color,
  origin = { x: 0, y: -42 },
  count = 16,
  spread = 80,
) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const angle = rnd(seed, i) * TAU,
      travel = (15 + rnd(seed, i + 30) * spread) * ease(p),
      x = origin.x * s + Math.cos(angle) * travel * s,
      y = origin.y * s + Math.sin(angle) * travel * s * 0.65;
    ctx.globalAlpha = clamp(1 - p) * (0.45 + rnd(seed, i + 65) * 0.55);
    if (i % 3 === 0)
      star(ctx, x, y, (2 + rnd(seed, i + 12) * 4) * s, color, p * 2 + i, 4);
    else
      stroke(
        ctx,
        [
          [x, y],
          [
            x - Math.cos(angle) * (6 + rnd(seed, i + 2) * 10) * s,
            y - Math.sin(angle) * 5 * s,
          ],
        ],
        color,
        (1 + rnd(seed, i + 48)) * s,
      );
  }
  ctx.restore();
}
function impactRays(ctx, seed, p, s, r, color) {
  ctx.save();
  ctx.globalAlpha *= 1 - p;
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + rnd(seed, i) * 0.2,
      d = r * (0.45 + p * 0.55);
    stroke(
      ctx,
      [
        [Math.cos(a) * d * 0.55, Math.sin(a) * d * 0.23],
        [Math.cos(a) * d, Math.sin(a) * d * 0.42],
      ],
      color,
      (1.2 + rnd(seed, i + 5) * 2) * s,
    );
  }
  ctx.restore();
}
function goldenGlove(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  const g = ctx.createLinearGradient(-24, -14, 25, 15);
  g.addColorStop(0, "#ffec9b");
  g.addColorStop(0.55, "#ddb43a");
  g.addColorStop(1, "#789147");
  path(
    ctx,
    "M-23 10 L-22-9 Q-21-19-12-19 L11-18 Q24-18 25-8 L24 8 Q21 19 9 20 L-11 20 L-17 13 Q-27 17-28 7 Q-29 1-23-1Z",
    g,
    "#223527",
    2.4,
  );
  path(ctx, "M-19-8 Q0-14 20-8 L20 4 Q3 9-17 5Z", "#3c9964", "#254532", 1.2);
  path(ctx, "M-10-15 L-10-9 M0-15 L0-9 M10-14 L10-9", null, "#9b791e", 1.7);
  path(ctx, "M-14 18 L14 18 L13 29 L-15 29Z", "#d4e6b5", "#283c2b", 1.4);
  path(ctx, "M-12 23 L11 23", null, "#70a56d", 2);
  star(ctx, 5, -2, 7, "#ffeaa0", 0.1, 5);
  ctx.restore();
}

/**
 * Draw a recognized special in projected arena coordinates; returns false for unknown IDs.
 * x/y = projected fighter feet. rx/ry = screen arena radii; worldRx/worldRy = world radii.
 * e supplies fighterId/specialId, age/life, dx/dy, radius. ctx state is always restored.
 */
export function drawSpecialEffect(
  ctx,
  e,
  {
    x = 0,
    y = 0,
    s = 1,
    rx = 450,
    ry = 135,
    worldRx = 600,
    worldRy = 380,
    time = 0,
  } = {},
) {
  const id = e.specialId || e.fighterId;
  if (!Object.hasOwn(NAMES, id)) return false;
  const age = Math.max(0, Number(e.age) || 0),
    life = Math.max(0.15, Number(e.life) || 0.9),
    p = clamp(age / life);
  if (p >= 1) return true;
  const seed =
    typeof e.id === "number"
      ? e.id
      : [...String(e.id || id)].reduce((a, c) => a + c.charCodeAt(0), 0);
  const rawDx = Number(e.dx) || 0,
    rawDy = Number(e.dy) || 0,
    directionLength = Math.hypot(rawDx, rawDy);
  const dx = directionLength ? rawDx / directionLength : 1,
    dy = directionLength ? rawDy / directionLength : 0;
  const radius = Math.max(40, Number(e.radius) || 220),
    vx = (dx * radius * rx) / worldRx,
    vy = (dy * radius * ry) / worldRy;
  const length = Math.hypot(vx, vy),
    angle = Math.atan2(vy, vx),
    color = COLORS[id],
    sx = (radius * rx) / worldRx,
    sy = (radius * ry) / worldRy;
  const fade = clamp(p / 0.045) * clamp((1 - p) / 0.22);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= fade;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (id === "mcgregor") {
    ctx.save();
    ctx.translate(0, -46 * s);
    ctx.rotate(angle);
    const travel = length * (0.2 + 0.65 * ease(Math.min(1, p * 2.7)));
    halo(ctx, travel, 0, 65 * s, "#f3d366");
    const trail = ctx.createLinearGradient(0, 0, travel, 0);
    trail.addColorStop(0, "#3b976700");
    trail.addColorStop(0.5, "#39bb7288");
    trail.addColorStop(1, "#ffdf78dd");
    path(
      ctx,
      `M0 ${-8 * s} Q${travel * 0.55} ${-53 * s} ${travel + 14 * s} ${-13 * s} Q${travel * 0.55} ${-19 * s} 0 ${8 * s}Z`,
      trail,
      null,
    );
    path(
      ctx,
      `M${travel * 0.12} ${24 * s} Q${travel * 0.5} ${-8 * s} ${travel + 12 * s} ${4 * s}`,
      null,
      "#fff2b0",
      3.3 * s,
    );
    for (let i = 0; i < 3; i++)
      stroke(
        ctx,
        [
          [travel * 0.15 - i * 7 * s, (-20 + i * 15) * s],
          [travel * 0.65 - i * 5 * s, (-13 + i * 8) * s],
        ],
        i === 1 ? "#8fdf89" : "#f2ce5a",
        (2 - i * 0.35) * s,
      );
    ctx.save();
    ctx.translate(travel, 0);
    ctx.rotate(Math.PI / 2 + 0.1);
    goldenGlove(ctx, 1.02 * s);
    ctx.restore();
    sparks(ctx, seed, p, s, "#ffe68f", { x: travel / s, y: 0 }, 15, 48);
    ctx.restore();
    tag(ctx, NAMES[id], vx * 0.45, -106 * s, s, p, color, -0.08);
  } else if (id === "khabib") {
    // Cracks grow across the mat, then the dust dissipates upward.
    const r = ease(clamp(p * 3));
    ellipse(ctx, 0, 0, sx * r, sy * r, "#f7dda4", 4 * s);
    ellipse(ctx, 0, 0, sx * r * 0.72, sy * r * 0.72, "#b8995b", 2 * s);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + 0.15,
        rr = 0.55 + rnd(seed, i) * 0.45,
        end = [Math.cos(a) * sx * r * rr, Math.sin(a) * sy * r * rr];
      const points = [
        [0, 0],
        [end[0] * 0.27 + Math.sin(a) * 9 * s, end[1] * 0.27],
        [end[0] * 0.52 - Math.sin(a) * 7 * s, end[1] * 0.56],
        [end[0] * 0.73 + Math.sin(a) * 8 * s, end[1] * 0.72],
        end,
      ];
      stroke(ctx, points, "#443d2b", 3 * s);
      stroke(ctx, points, "#ddc38e", 0.7 * s);
      stroke(
        ctx,
        [
          points[2],
          [
            points[2][0] + Math.sin(a) * 14 * s,
            points[2][1] - Math.cos(a) * 7 * s,
          ],
        ],
        "#51432d",
        1.5 * s,
      );
    }
    ctx.save();
    ctx.globalAlpha *= 0.38 * (1 - p);
    for (let i = 0; i < 13; i++) {
      const a = rnd(seed, i) * TAU,
        dist = 0.35 + rnd(seed, i + 20) * 0.65;
      ellipse(
        ctx,
        Math.cos(a) * sx * r * dist,
        Math.sin(a) * sy * r * dist - p * 22 * s,
        (11 + p * 15) * s,
        (6 + p * 8) * s,
        null,
        0,
        "#d7c8a6",
      );
    }
    ctx.restore();
    impactRays(ctx, seed, p, s, sx, "#f9df9e");
    tag(ctx, NAMES[id], 0, -107 * s, s, p, color, 0.04);
  } else if (id === "bear") {
    // Three jagged claw strokes and expanding compressed roar rings.
    for (let i = 0; i < 3; i++) {
      const q = clamp((p - i * 0.07) * 1.8);
      if (q <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= 1 - q * 0.7;
      ellipse(
        ctx,
        0,
        -42 * s,
        sx * q,
        Math.max(15 * s, sy * q),
        "#ffd77c",
        (5 - i) * s,
      );
      ctx.restore();
    }
    ctx.save();
    ctx.translate(vx * 0.26, -48 * s + vy * 0.26);
    ctx.rotate(angle + 0.22);
    const claw = 55 * s * ease(clamp(p * 4));
    for (let i = 0; i < 3; i++) {
      const yy = (i - 1) * 21 * s;
      path(
        ctx,
        `M${-38 * s} ${yy - claw * 0.43} Q${-9 * s} ${yy - claw * 0.1} ${45 * s} ${yy + claw * 0.56} L${15 * s} ${yy + claw * 0.48} Q${-22 * s} ${yy + claw * 0.06} ${-38 * s} ${yy - claw * 0.43}Z`,
        "#ffb747",
        "#553b22",
        1.2 * s,
      );
      path(
        ctx,
        `M${-34 * s} ${yy - claw * 0.39} Q0 ${yy} ${40 * s} ${yy + claw * 0.52}`,
        null,
        "#fff3b5",
        3 * s,
      );
    }
    ctx.restore();
    sparks(
      ctx,
      seed,
      p,
      s,
      color,
      { x: (vx * 0.3) / s, y: -40 + (vy * 0.3) / s },
      18,
      80,
    );
    tag(ctx, NAMES[id], vx * 0.12, -111 * s, s, p, color, -0.05);
  } else if (id === "paddy") {
    // A red chip carton launches real, tumbling golden fries and candy confetti.
    const travel = length * 0.45 * ease(clamp(p * 2.5));
    ctx.save();
    ctx.translate(Math.cos(angle) * travel, -48 * s + Math.sin(angle) * travel);
    ctx.rotate(-0.16 + Math.sin(p * 8) * 0.1);
    ctx.scale(s, s);
    path(ctx, "M-16-9 L17-9 L13 22 Q0 28-12 22Z", "#e6503e", "#642d29", 2);
    path(ctx, "M-15-9 Q0 1 17-9 L15 1 Q0 9-14 1Z", "#ff8a57", null);
    star(ctx, 0, 13, 7, "#ffe4a0", -0.2, 5);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(-11 + i * 5, -8);
      ctx.rotate((i - 2) * 0.08);
      path(ctx, "M-2 0 L-2-26 L3-26 L3 0Z", "#f4bd45", "#ad792b", 0.65);
      stroke(
        ctx,
        [
          [-0.3, -24],
          [-0.3, -3],
        ],
        "#ffe48c",
        1,
      );
      ctx.restore();
    }
    ctx.restore();
    for (let i = 0; i < 22; i++) {
      const a = angle + (rnd(seed, i) - 0.5) * 2.1,
        travel = (30 + rnd(seed, i + 22) * length * 0.92) * ease(p),
        fall = p * p * 78 * s;
      const xx = Math.cos(a) * travel,
        yy =
          -62 * s +
          Math.sin(a) * travel * 0.65 -
          55 * s * Math.sin(Math.PI * p) +
          fall;
      ctx.save();
      ctx.translate(xx, yy);
      ctx.rotate(rnd(seed, i + 65) * TAU + p * (rnd(seed, i + 2) - 0.5) * 12);
      if (i % 3) {
        ctx.fillStyle = "#e49b31";
        ctx.fillRect(-2.6 * s, -12 * s, 5.2 * s, 24 * s);
        ctx.fillStyle = "#ffdc6b";
        ctx.fillRect(-1.7 * s, -11 * s, 2.1 * s, 21 * s);
      } else {
        ctx.fillStyle = ["#ee6257", "#78d3c4", "#c59bff", "#ffdb62"][i % 4];
        ctx.fillRect(-3 * s, -4 * s, 6 * s, 8 * s);
      }
      ctx.restore();
    }
    tag(ctx, NAMES[id], vx * 0.2, -121 * s, s, p, color, 0.04);
  } else if (id === "bruce") {
    // Three flash steps, zigzag lightning and a serpentine dragon-shaped ribbon.
    ctx.save();
    ctx.translate(0, -42 * s);
    ctx.rotate(angle);
    const tip = length * ease(clamp(p * 2));
    for (let j = 0; j < 3; j++) {
      const xx = tip - (j + 1) * 28 * s;
      ctx.save();
      ctx.globalAlpha *= 0.65 - j * 0.14;
      path(
        ctx,
        `M${xx - 23 * s} ${-31 * s} Q${xx + 8 * s} ${-17 * s} ${xx + 18 * s} 0 Q${xx + 8 * s} ${18 * s} ${xx - 21 * s} ${29 * s}`,
        null,
        "#ffde4f",
        (6 - j) * s,
      );
      ctx.restore();
    }
    const dragon = [];
    for (let i = 0; i <= 16; i++) {
      const xx = (tip * i) / 16,
        yy = Math.sin(i * 0.65 + p * 9) * 13 * s * (i / 16);
      dragon.push([xx, yy]);
    }
    stroke(ctx, dragon, "#ae6324", 9 * s);
    stroke(ctx, dragon, "#ffcf40", 6 * s);
    stroke(ctx, dragon, "#fff2aa", 1.8 * s);
    const tipY = dragon.at(-1)[1];
    path(
      ctx,
      `M${tip - 17 * s} ${tipY - 8 * s} L${tip + 2 * s} ${tipY - 14 * s} L${tip - 2 * s} ${tipY - 6 * s} L${tip + 17 * s} ${tipY - 2 * s} L${tip + 4 * s} ${tipY + 7 * s} L${tip - 9 * s} ${tipY + 6 * s}Z`,
      "#ffdf5e",
      "#b17c25",
      1.4 * s,
    );
    ellipse(
      ctx,
      tip + 2 * s,
      tipY - 3 * s,
      1.5 * s,
      1.5 * s,
      null,
      0,
      "#51311d",
    );
    for (let j = 0; j < 3; j++) {
      const xx = tip * (0.3 + j * 0.24);
      stroke(
        ctx,
        [
          [xx, -15 * s],
          [xx + 12 * s, -29 * s],
          [xx + 8 * s, -15 * s],
          [xx + 21 * s, -22 * s],
        ],
        "#fff8b6",
        1.6 * s,
      );
    }
    ctx.restore();
    sparks(
      ctx,
      seed,
      p,
      s,
      "#fff1a0",
      { x: (vx * 0.5) / s, y: -45 + (vy * 0.5) / s },
      14,
      50,
    );
    tag(ctx, NAMES[id], vx * 0.4, -112 * s, s, p, color, -0.08);
  } else if (id === "terminator") {
    const beamProgress = clamp(p * 5),
      ex = vx * beamProgress,
      ey = vy * beamProgress;
    ctx.save();
    ctx.translate(0, -100 * s);
    ctx.globalCompositeOperation = "screen";
    stroke(
      ctx,
      [
        [0, 0],
        [ex, ey],
      ],
      "#ff3c3b35",
      22 * s,
    );
    stroke(
      ctx,
      [
        [0, 0],
        [ex, ey],
      ],
      "#ff4d4d85",
      9 * s,
    );
    stroke(
      ctx,
      [
        [0, 0],
        [ex, ey],
      ],
      "#ff8d8a",
      3.4 * s,
    );
    stroke(
      ctx,
      [
        [0, 0],
        [ex, ey],
      ],
      "#fff1d2",
      1.2 * s,
    );
    halo(ctx, 0, 0, 28 * s, "#ff4838");
    halo(ctx, ex, ey, 35 * s, "#ff493b");
    ctx.restore();
    ctx.save();
    ctx.translate(vx, vy - 100 * s);
    ctx.rotate(time * 0.6 + p);
    const r = (22 + Math.sin(p * 12) * 2) * s;
    ellipse(ctx, 0, 0, r, r, "#ff6e62", 1.3 * s);
    ellipse(ctx, 0, 0, r * 0.3, r * 0.3, "#ffb4a1", 0.8 * s);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      stroke(
        ctx,
        [
          [Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76],
          [Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35],
        ],
        "#ff786b",
        2 * s,
      );
    }
    ctx.restore();
    ctx.save();
    ctx.font = `700 ${8 * s}px monospace`;
    ctx.fillStyle = "#ff9f91";
    ctx.textAlign = "center";
    ctx.fillText("SCAN  ▰▰▰▰  LOCK", vx, vy - 135 * s);
    ctx.restore();
    sparks(ctx, seed, p, s, "#ffc3a0", { x: vx / s, y: vy / s - 100 }, 12, 38);
    tag(ctx, NAMES[id], vx * 0.44, -151 * s + vy * 0.3, s, p, color, 0.01);
  } else if (id === "karate") {
    // An airy crane wing and upward kick spiral, never a second character sprite.
    const rise = 70 * s * ease(p),
      advance = 0.36 * ease(clamp(p * 2));
    ctx.save();
    ctx.translate(vx * advance, vy * advance - 34 * s - rise * 0.45);
    for (let j = 0; j < 3; j++) {
      ctx.save();
      ctx.globalAlpha *= 0.8 - j * 0.17;
      const r = (26 + j * 11) * s;
      ctx.beginPath();
      ctx.ellipse(
        0,
        -rise * 0.25,
        r,
        r * 0.44,
        p * TAU + j * 0.9,
        -0.6,
        Math.PI * 1.3,
      );
      ctx.strokeStyle = j ? "#baf4e8" : "#f6fff4";
      ctx.lineWidth = (3.5 - j * 0.7) * s;
      ctx.stroke();
      ctx.restore();
    }
    const flap = Math.sin(p * Math.PI) * 12;
    path(
      ctx,
      `M0 ${-22 * s} Q${-17 * s} ${(-40 - flap) * s} ${-52 * s} ${(-28 - flap) * s} L${-34 * s} ${-19 * s} L${-48 * s} ${-14 * s} L${-24 * s} ${-8 * s} L${-35 * s} ${-3 * s} Q${-14 * s} ${4 * s} 0 ${-12 * s} Q${18 * s} ${(-36 - flap) * s} ${45 * s} ${(-43 - flap) * s} L${34 * s} ${-24 * s} L${42 * s} ${-23 * s} L${25 * s} ${-12 * s} L${30 * s} ${-10 * s} Q${15 * s} ${1 * s} 0 ${-12 * s}Z`,
      "#f1fff0dd",
      "#83cfc6",
      1.2 * s,
    );
    path(
      ctx,
      `M0 ${-12 * s} Q${-9 * s} ${-30 * s} ${2 * s} ${-38 * s} L${11 * s} ${-35 * s} L${3 * s} ${-32 * s} Q${-1 * s} ${-26 * s} ${6 * s} ${-18 * s}`,
      null,
      "#eafff2",
      3.5 * s,
    );
    ctx.restore();
    for (let i = 0; i < 13; i++) {
      const a = rnd(seed, i) * TAU,
        rr = (20 + p * 65) * s,
        xx = vx * 0.3 + Math.cos(a) * rr,
        yy = vy * 0.3 - 40 * s - rise * 0.5 + Math.sin(a) * rr * 0.5;
      ctx.save();
      ctx.translate(xx, yy);
      ctx.rotate(a + p * 3);
      path(
        ctx,
        `M0 ${-8 * s} Q${7 * s} 0 0 ${8 * s} Q${-3 * s} 0 0 ${-8 * s}Z`,
        "#ddfff1cc",
        null,
      );
      stroke(
        ctx,
        [
          [0, -5 * s],
          [0, 6 * s],
        ],
        "#8acfc4",
        0.6 * s,
      );
      ctx.restore();
    }
    tag(ctx, NAMES[id], vx * 0.18, -143 * s, s, p, color, -0.045);
  } else if (id === "chuck") {
    // Full-circle roundhouse: the horizon itself spins around a western star.
    const r = ease(clamp(p * 2.5));
    for (let j = 0; j < 3; j++) {
      ctx.save();
      ctx.globalAlpha *= 1 - j * 0.25;
      ctx.beginPath();
      ctx.ellipse(
        0,
        -13 * s,
        sx * r * (1 - j * 0.1),
        sy * r * (1 - j * 0.08),
        0,
        p * TAU + j * 2,
        p * TAU + j * 2 + Math.PI * 1.55,
      );
      ctx.strokeStyle = j === 0 ? "#ffad52" : j === 1 ? "#ffe5a0" : "#d56d32";
      ctx.lineWidth = (7 - j * 2) * s;
      ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7 + p * TAU * 0.6,
        xx = Math.cos(a) * sx * r,
        yy = -13 * s + Math.sin(a) * sy * r;
      ctx.save();
      ctx.translate(xx, yy);
      ctx.rotate(a);
      star(ctx, 0, 0, (10 + (i % 2) * 4) * s, "#f9cf76", -0.3, 5);
      ellipse(ctx, 0, 0, 3.8 * s, 3.8 * s, "#a36b2b", 1 * s, null);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(
      Math.cos(p * TAU) * sx * 0.7,
      Math.sin(p * TAU) * sy * 0.7 - 25 * s,
    );
    ctx.rotate(p * TAU - 0.4);
    ctx.scale(s, s);
    path(
      ctx,
      "M-11-18 L2-18 L4-3 L17 2 Q24 4 22 9 L-9 10 L-14 5Z",
      "#9a562e",
      "#3d2c20",
      1.6,
    );
    path(ctx, "M-9-16 L0-16 L1-6 L-9-6Z", "#d89649", null);
    stroke(
      ctx,
      [
        [-11, 8],
        [21, 8],
      ],
      "#f0c076",
      2,
    );
    star(ctx, -7, 0, 4, "#e6b961", 0, 5);
    ctx.restore();
    impactRays(ctx, seed, p, s, sx, "#ffd895");
    tag(ctx, NAMES[id], 0, -121 * s, s, p, color, 0.045);
  }
  ctx.restore();
  return true;
}
