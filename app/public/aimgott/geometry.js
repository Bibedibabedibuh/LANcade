// Project a circular target onto the common 16:9 aim plane. Screen size,
// vertical cropping and field of view must never change the hit area.
export const RADIUS = .49;
export const DISTANCES = {1: [9, 13, 17], 2: [23, 27, 32, 38], 3: [46, 56, 68, 82, 94]};
export const radiusX = depth => RADIUS / (2 * depth);
export const radiusY = depth => RADIUS / (1.125 * depth);

// Project from the original server snapshot each frame. The same calculation
// validates a shot, including while the plate is still on its first frame.
export function targetAt(target, now) {
  if (!target?.motion) return target;
  const {kind, period, dx, dy} = target.motion;
  const u = Math.sin(Math.max(0, now - target.shownAt) * 2 * Math.PI / period);
  return {...target, x: target.x + dx * u, y: target.y + dy * (kind === 'arch' ? u * u : u)};
}

export function weapon(stage, side) {
  if (stage === 2) return side === 't' ? 'ak' : 'm4';
  return stage === 3 ? 'awp' : 'pistol';
}

const delays = {pistol: 220, m4: 100, ak: 115, awp: 1050};
export function cooldown(stage, side) {
  return delays[weapon(stage, side)];
}
