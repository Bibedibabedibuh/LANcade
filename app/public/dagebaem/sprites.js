// Painted sprite atlases: source artwork remains intact. Individual poses are
// clipped and cached in browser canvases, just like ordinary sprite-sheet frames.
const IDS = [
  "mcgregor",
  "khabib",
  "bear",
  "paddy",
  "bruce",
  "terminator",
  "karate",
  "chuck",
];
const LABELS = [
  "McGregor",
  "Khabib",
  "Der Bär",
  "Paddy",
  "Bruce Lee",
  "Terminator",
  "Karate Kid",
  "Chuck Norris",
];
const W = 1774,
  H = 887,
  CW = W / 4,
  CH = H / 2;
const images = {};
const frames = {};
const polygons = [
  [
    [0, 0],
    [480, 0],
    [480, 220],
    [438, 220],
    [438, 444],
    [0, 444],
  ],
  [
    [480, 0],
    [865, 0],
    [865, 444],
    [438, 444],
    [438, 220],
    [480, 220],
  ],
  [
    [865, 0],
    [1380, 0],
    [1380, 245],
    [1300, 245],
    [1300, 444],
    [865, 444],
  ],
  [
    [1380, 0],
    [1774, 0],
    [1774, 444],
    [1300, 444],
    [1300, 245],
    [1380, 245],
  ],
  [
    [0, 444],
    [435, 444],
    [435, 650],
    [360, 650],
    [360, 887],
    [0, 887],
  ],
  [
    [435, 444],
    [860, 444],
    [860, 887],
    [360, 887],
    [360, 650],
    [435, 650],
  ],
  [
    [860, 444],
    [1300, 444],
    [1300, 887],
    [860, 887],
  ],
  [
    [1300, 444],
    [1774, 444],
    [1774, 887],
    [1300, 887],
  ],
];
function prepare(image, type) {
  for (let i = 0; i < IDS.length; i++) {
    const points =
      type === "attack"
        ? polygons[i]
        : [
            [(i % 4) * CW, Math.floor(i / 4) * CH],
            [((i % 4) + 1) * CW, Math.floor(i / 4) * CH],
            [((i % 4) + 1) * CW, (Math.floor(i / 4) + 1) * CH],
            [(i % 4) * CW, (Math.floor(i / 4) + 1) * CH],
          ];
    const x0 = Math.floor(Math.min(...points.map((p) => p[0]))),
      y0 = Math.floor(Math.min(...points.map((p) => p[1])));
    const x1 = Math.ceil(Math.max(...points.map((p) => p[0]))),
      y1 = Math.ceil(Math.max(...points.map((p) => p[1])));
    const clipped = document.createElement("canvas");
    clipped.width = x1 - x0;
    clipped.height = y1 - y0;
    const c = clipped.getContext("2d", { willReadFrequently: true });
    c.beginPath();
    points.forEach(([x, y], j) =>
      j ? c.lineTo(x - x0, y - y0) : c.moveTo(x - x0, y - y0),
    );
    c.closePath();
    c.clip();
    c.drawImage(image, -x0, -y0);
    const pixels = c.getImageData(0, 0, clipped.width, clipped.height).data;
    let left = clipped.width,
      top = clipped.height,
      right = 0,
      bottom = 0;
    for (let y = 0; y < clipped.height; y++)
      for (let x = 0; x < clipped.width; x++)
        if (pixels[(y * clipped.width + x) * 4 + 3] > 100) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
    const crop = document.createElement("canvas");
    crop.width = right - left + 1;
    crop.height = bottom - top + 1;
    crop
      .getContext("2d")
      .drawImage(
        clipped,
        left,
        top,
        crop.width,
        crop.height,
        0,
        0,
        crop.width,
        crop.height,
      );
    frames[IDS[i] + ":" + type] = {
      image: crop,
      width: crop.width,
      height: crop.height,
    };
  }
}
if (typeof Image !== "undefined")
  for (const [type, path] of [
    ["idle", "fighters-atlas.png"],
    ["attack", "fighters-attacks.png"],
  ]) {
    const image = new Image();
    image.onload = () => prepare(image, type);
    image.src = "./assets/" + path;
    images[type] = image;
  }
export function spritesReady() {
  return IDS.every((id) => frames[id + ":idle"] && frames[id + ":attack"]);
}
export function portraitSVG(fighterId = "mcgregor") {
  let i = IDS.indexOf(fighterId);
  if (i < 0) i = 0;
  const x = (i % 4) * CW + 28,
    y = Math.floor(i / 4) * CH;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 388 330" preserveAspectRatio="xMidYMin slice" role="img" aria-label="${LABELS[i]}"><image href="./assets/fighters-atlas.png" x="${-x}" y="${-y}" width="${W}" height="${H}"/></svg>`;
}
export function drawFighter(ctx, player, x, y, scale = 1, time = 0) {
  const id = IDS.includes(player.fighterId) ? player.fighterId : "mcgregor";
  const action = player.action || "idle";
  const attack = ["normal", "area", "special"].includes(action);
  const frame =
    frames[id + ":" + (attack ? "attack" : "idle")] || frames[id + ":idle"];
  if (!frame) return;
  const walking = action === "walk",
    crouch = action === "crouch",
    ko = action === "ko" || player.hp <= 0;
  const actionDuration =
    action === "normal" ? 0.22 : action === "area" ? 0.48 : 0.75;
  const progress = Math.max(
    0,
    Math.min(1, 1 - (player.actionTime || 0) / actionDuration),
  );
  const pulse = attack ? Math.sin(progress * Math.PI) : 0;
  const reduced = globalThis.LANcadeMotion?.matches;
  const breath = reduced ? 0 : Math.sin(time * 3.1 + (player.x || 0) * 0.02);
  const base =
    ((id === "bear" ? 146 : id === "terminator" ? 125 : 120) * scale) / CH;
  const width = frame.width * base,
    height = frame.height * base;
  const direction = player.facing || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  if (ko) {
    ctx.translate(0, -9 * scale);
    ctx.rotate(-1.48);
    ctx.globalAlpha = 0.55;
    ctx.scale(0.93, 0.93);
  } else {
    ctx.translate(
      attack ? pulse * 8 * scale : 0,
      walking && !reduced ? -(Math.sin(time * 12) ** 2) * 2.5 * scale : 0,
    );
    if (walking && !reduced) ctx.rotate(Math.sin(time * 12) * 0.025);
    if (action === "hurt") {
      ctx.rotate(-0.16);
      ctx.translate(-5 * scale, 0);
      ctx.globalAlpha = reduced ? 1 : 1 - .3 * Math.min(1, (player.actionTime || 0) / .16);
    }
    if (crouch) ctx.scale(1.13, 0.66);
    else if (action === "jump") ctx.scale(0.95, 1.04);
    else
      ctx.scale(
        1 + (attack ? pulse * 0.06 : breath * 0.008),
        1 - (attack ? pulse * 0.035 : breath * 0.008),
      );
    if (action === "area") ctx.rotate(Math.sin(progress * Math.PI * 2) * 0.13);
    if (action === "special" && id === "chuck")
      ctx.scale(Math.cos(progress * Math.PI * 2) * 0.25 + 0.75, 1);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (action === "special" && !reduced) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.shadowColor = {
      mcgregor: "#76ef8f",
      khabib: "#eabb58",
      bear: "#ffbf52",
      paddy: "#f35e7b",
      bruce: "#fff25c",
      terminator: "#ff3535",
      karate: "#c5faff",
      chuck: "#ff9853",
    }[id];
    ctx.shadowBlur = 15 * scale;
    for (let i = 3; i > 0; i--)
      ctx.drawImage(
        frame.image,
        -width / 2 - i * 9 * scale,
        -height,
        width,
        height,
      );
    ctx.restore();
  }
  ctx.drawImage(frame.image, -width / 2, -height, width, height);
  ctx.restore();
}
