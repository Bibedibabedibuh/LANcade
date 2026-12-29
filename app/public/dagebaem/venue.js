export const poly = (ctx, points, fill, stroke, lineWidth = 1) => {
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
export const rect = (ctx, x, y, w, h, color) => {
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

// The venue is drawn once per canvas size. Work in a 500-unit elevation
// so the tiers and overhead rig have the same proportions on every screen.
function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function gradient(ctx, top, bottom, ...stops) {
  const fill = ctx.createLinearGradient(0, top, 0, bottom);
  stops.forEach((value, i) => fill.addColorStop(i / (stops.length - 1), value));
  return fill;
}

function glow(ctx, x, y, radius, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, color.slice(0, 7) + "00");
  rect(ctx, x - radius, y - radius, radius * 2, radius * 2, light);
}

function stands(ctx, width, random) {
  for (let tier = 0; tier < 4; tier++) {
    const y = 80 + tier * 40;
    const size = 0.72 + tier * 0.14;
    const rim = tier % 2 ? "#b77753" : "#6b9db6";
    rect(ctx, 0, y - 25, width, 30, gradient(ctx, y - 25, y, "#17233300", "#506072"));
    for (let x = -6; x < width; x += (10 + random() * 6) * size) {
      const head = y - (12 + random() * 10) * size;
      const shade = ["#111822", "#192334", "#202634", "#30242b"][Math.floor(random() * 4)];
      const r = (2.8 + random()) * size;
      if (random() < .24) {
        const side = random() < .5 ? 1 : -1;
        const hand = x + side * (6 + random() * 7);
        line(ctx, x, head + 11, hand, head - 6, shade, 3 * size);
        rect(ctx, hand - 1.8, head - 8, 3.6, 4, shade);
      }
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.ellipse(x, head, r, r * 1.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rim;
      ctx.lineWidth = .65;
      ctx.beginPath();
      ctx.arc(x, head - r * .24, r, 3.4, 5);
      ctx.stroke();
      poly(ctx, [[x - 8 * size, y], [x - 6 * size, head + 6], [x, head + 3],
        [x + 6 * size, head + 6], [x + 8 * size, y]], shade);
      if (random() < .06) {
        glow(ctx, x, head, 9, "#a9dfff99");
        rect(ctx, x, head, 1.7, 1.4, "#e1faff");
      }
    }
    rect(ctx, 0, y, width, 12, "#080f1c");
    rect(ctx, 0, y, width, 1, "#667587");
    for (let x = 0; x < width; x += 94)
      rect(ctx, x, y + 3, 83, 1.5, tier === 1 ? "#be6037" : "#334962");
  }
}

function floodlights(ctx, x, side) {
  ctx.save();
  ctx.translate(x, 24);
  ctx.scale(side, 1);
  // Soft falloff in the haze. Keep the centre clear for the clock and team UI.
  const beam = gradient(ctx, 0, 189, "#ffe8bb47", "#ffcb8620", "#ffdfb000");
  poly(ctx, [[-19, 0], [24, 0], [257, 192], [-57, 192]], beam);
  poly(ctx, [[-10, 0], [4, 0], [122, 190], [28, 190]], beam);
  glow(ctx, 0, 3, 86, "#ffad6666");
  ctx.rotate(.12);
  rect(ctx, -32, -11, 64, 21, "#080d13");
  rect(ctx, -30, -10, 60, 2, "#778292");
  for (let i = -2; i <= 2; i++) {
    const dx = i * 11;
    glow(ctx, dx, 1, 21, "#ffab42a0");
    rect(ctx, dx - 4.5, -5, 9, 12, "#ffac4f");
    rect(ctx, dx - 4, -4, 8, 10, "#fffbe6");
  }
  ctx.restore();
}

function paintHall(ctx, width, s) {
  const w = width / s, random = randomSequence(364);
  ctx.save();
  ctx.scale(s, s);
  rect(ctx, 0, 0, w, 500, gradient(ctx, 0, 420, "#070e19", "#1a2838", "#0b121e"));
  stands(ctx, w, random);
  rect(ctx, 0, 42, w, 253, gradient(ctx, 42, 295, "#03071312", "#08162675", "#070e18"));
  for (const y of [5, 22]) line(ctx, 0, y, w, y, "#273749", 3);
  for (let x = -20; x < w; x += 40) {
    line(ctx, x, 6, x + 20, 21, "#354555", 1.6);
    line(ctx, x + 20, 21, x + 40, 6, "#354555", 1.6);
  }
  for (const side of [-1, 1]) {
    const x = w * (.5 - side * (s < .94 ? .24 : .34));
    glow(ctx, w * (.5 - side * .22), 110, 150, "#51a4f23d");
    floodlights(ctx, x, side);
    for (let k = 0; k < 72; k++) {
      const y = 31 + random() * 130;
      rect(ctx, x + side * (random() * (y + 28) - 25), y, 1, 1, "#ffeec954");
    }
  }
  ctx.restore();
}

function paintMat(ctx, { cx, cy, rx, ry, points, s }) {
  const rim = (pad, drop) => octagon(cx, cy + drop * s, rx + pad * s, ry + pad * .47 * s);
  const edge = cy + ry;
  poly(ctx, rim(19, 24), "#04080e");
  poly(ctx, rim(14, 17), "#334251", "#080b13", 3 * s);
  poly(ctx, rim(14, 15), "#101927", "#647583", s);
  poly(ctx, rim(14, 9), "#172535", "#db662c", 1.5 * s);
  poly(ctx, rim(12, 4), "#252c38", "#808d95", 2 * s);
  for (const side of [-1, 1]) {
    const start = cx + side * rx * .51;
    for (let i = 0; i < 5; i++) {
      const x = start - side * i * 7 * s;
      line(ctx, x, edge + 17 * s, x + 3 * side * s, edge + 22 * s, "#fb8847", 3 * s);
    }
  }

  ctx.save();
  poly(ctx, points, "#bdb6a1");
  ctx.clip();
  // Warm light across the woven canvas, cool reflected light under the rails.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const pool = ctx.createRadialGradient(0, .05, .06, 0, 0, 1.23);
  pool.addColorStop(0, "#eee0bf");
  pool.addColorStop(.63, "#c9bea6");
  pool.addColorStop(.86, "#aca99d");
  pool.addColorStop(1, "#586472");
  rect(ctx, -1, -1, 2, 2, pool);
  ctx.restore();
  const inset = k => octagon(cx, cy, rx * k, ry * k);
  // Narrow contact band under the mesh and a double painted boundary.
  poly(ctx, points, null, "#26334144", 18 * s);
  poly(ctx, points, null, "#252c3b66", 5 * s);
  poly(ctx, inset(.863), null, "#424a51a8", 2 * s);
  poly(ctx, inset(.843), null, "#f9e9c182", s);
  for (const side of [-1, 1]) {
    const x = cx + side * rx * .863;
    line(ctx, x, cy - ry * .31, x, cy + ry * .31, "#a84520", 3 * s);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Fit by choosing a font size, never squeeze the artwork with a canvas transform.
  const title = "DAGESTAN OCTAGON";
  const family = '"Barlow Condensed", Impact, sans-serif';
  ctx.font = "800 40px " + family;
  const em = Math.min(42 * s, rx * 1.09 * 40 / ctx.measureText(title).width);
  ctx.font = "800 " + em + "px " + family;
  ctx.fillStyle = "#29343a3a";
  ctx.fillText(title, cx, cy);
  ctx.fillStyle = "#52352062";
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = cx + side * (rx * .58 + i * em * .19);
      line(ctx, x, cy + em * .24, x + em * .14, cy - em * .27, "#8e412365", em * .09);
    }
  }
  // The wear is seeded once, so it remains stationary through resizes and replays.
  const random = randomSequence(128);
  for (let i = 0; i < 780; i++) {
    const x = cx + (random() * 2 - 1) * rx;
    const y = cy + (random() * 2 - 1) * ry;
    rect(ctx, x, y, (random() * 4 + .4) * s, .65 * s, i % 2 ? "#42352c20" : "#fff7dd38");
    if (i % 16 === 0) {
      ctx.beginPath();
      ctx.ellipse(x, y, 14 * s, 5 * s, random() * .8, .2, 1 + random() * 2);
      ctx.strokeStyle = "#58453216";
      ctx.lineWidth = s * .85;
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.save();
  ctx.font = "800 " + Math.min(8 * s, rx / 24) + "px " + family;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#d1d8da";
  if (s >= 1) ctx.fillText("ACHT ECKEN. EIN KÄFIG.", cx, edge + 19 * s);
  ctx.restore();
}

function fencePanel(ctx, a, b, height, s, front) {
  const top = Math.min(a[1], b[1]) - height;
  const span = Math.max(a[1], b[1]) - top;
  const points = [a, b, [b[0], b[1] - height], [a[0], a[1] - height]];
  ctx.save();
  poly(ctx, points, front ? null : "#07101965");
  ctx.clip();
  // Batch both diagonals in a single stroke, also on the direct handheld path.
  ctx.beginPath();
  const spacing = Math.max(8, 10 * s);
  const end = Math.max(a[0], b[0]) + span;
  for (let x = Math.min(a[0], b[0]) - span; x < end; x += spacing) {
    ctx.moveTo(x, top);
    ctx.lineTo(x + span, top + span);
    ctx.moveTo(x, top);
    ctx.lineTo(x - span, top + span);
  }
  ctx.strokeStyle = front ? "#25334718" : "#b5d2eb42";
  ctx.lineWidth = Math.max(.6, .68 * s);
  ctx.stroke();
  ctx.restore();
  const rail = (offset, color, thickness) =>
    line(ctx, a[0], a[1] - height + offset * s, b[0], b[1] - height + offset * s, color, thickness * s);
  rail(1, front ? "#121e2ad9" : "#091421", front ? 3 : 6);
  rail(0, front ? "#607285" : "#506279", front ? 1 : 3.5);
  rail(-1, "#dce6e99c", .85);
  line(ctx, a[0], a[1], b[0], b[1], front ? "#293749" : "#1c2837", 2 * s);
}

function post(ctx, x, y, h, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const height = h / s;
  rect(ctx, -5, -height, 10, height, "#0b121e");
  rect(ctx, -4, -height, 2, height, "#778292");
  const pad = ctx.createLinearGradient(-9, 0, 9, 0);
  for (const [stop, color] of [[0, "#7b301f"], [.22, "#fc8844"], [.39, "#ffab58"], [.8, "#f36a30"], [1, "#7c2d1f"]])
    pad.addColorStop(stop, color);
  rect(ctx, -9, -height + 7, 18, height - 14, "#151724");
  rect(ctx, -8, -height + 8, 16, height - 16, pad);
  for (const offset of [-height + 11, -12]) rect(ctx, -8, offset, 16, 1, "#59261f99");
  for (const offset of [-height - 2, -4]) {
    rect(ctx, -7, offset, 14, 5, "#273140");
    rect(ctx, -7, offset, 14, 1.3, "#abb8bc");
    rect(ctx, -4, offset + 2, 1.5, 1.5, "#889596");
  }
  ctx.translate(0, -height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = "#2c1a19";
  ctx.font = '800 8px "Barlow Condensed", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("OCTAGON", 0, 0);
  ctx.restore();
}

function fence(ctx, { points, fenceH, s }, front) {
  for (const i of front ? [3, 4, 5] : [6, 7, 0, 1, 2])
    fencePanel(ctx, points[i], points[(i + 1) % 8], fenceH, s, front);
  for (const i of front ? [3, 4, 5, 6] : [7, 0, 1, 2])
    post(ctx, ...points[i], fenceH, s);
}

export function paintBackground(ctx, width, height) {
  const s = height / 500, cx = width / 2, cy = height * .59;
  const rx = Math.min(width * .445, height * .9), ry = height * .265;
  const geometry = { cx, cy, rx, ry, s, fenceH: height * .145, points: octagon(cx, cy, rx, ry) };
  paintHall(ctx, width, s);
  paintMat(ctx, geometry);
  fence(ctx, geometry, false);
  return geometry;
}

export function paintForeground(ctx, width, height, geometry) {
  fence(ctx, geometry, true);
  ctx.save();
  ctx.globalAlpha = .035;
  ctx.fillStyle = "#000";
  for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1);
  ctx.restore();
}
