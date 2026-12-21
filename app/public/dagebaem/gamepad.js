export const combatActions = ["jump", "area", "normal", "special", "crouch"];

// Pad32 through Pad39 address the two halves of each stick axis in keys.js.
export function readPad(pad, layout, previous = {}) {
  const sticks = [];
  for (let i = 0; i < 4; i += 2) {
    const sx = pad.axes[i] || 0, sy = pad.axes[i + 1] || 0;
    const length = Math.hypot(sx, sy);
    const scale = length > 0.2 ? Math.min(1, (length - 0.2) / 0.8) / length : 0;
    sticks.push(-sx * scale, sx * scale, -sy * scale, sy * scale);
  }
  const down = i => i < 32 && pad.buttons[i]?.pressed;
  const digital = id => Number(layout[id].some(down));
  const analog = id => Math.max(0, ...layout[id].map(i => sticks[i - 32] || 0));
  const state = {};
  if (layout.up) {
    state.x = digital("right") - digital("left");
    state.y = digital("down") - digital("up");
    if (!state.x && !state.y) {
      state.x = analog("right") - analog("left");
      state.y = analog("down") - analog("up");
    }
  }
  for (const id of Object.keys(layout)) {
    if (["left", "right", "up", "down"].includes(id)) continue;
    state[id] = layout[id].some(i => down(i) || sticks[i - 32] > (previous[id] ? 0.35 : 0.55));
  }
  return state;
}

// Use a higher threshold to change a setting than to return to neutral.
export function menuDirection({ x, y }, last) {
  if (Math.max(Math.abs(x), Math.abs(y)) < 0.3) return "";
  if (last || Math.max(Math.abs(x), Math.abs(y)) < 0.55) return last;
  return Math.abs(x) >= Math.abs(y)
    ? x < 0 ? "left" : "right"
    : y < 0 ? "up" : "down";
}

export function currentPad(layout, previous) {
  try {
    let idle;
    for (const device of navigator.getGamepads?.() ?? []) {
      if (!device || device.connected === false) continue;
      const pad = readPad(device, layout, previous);
      if (Object.values(pad).some(Boolean)) return pad;
      idle = pad;
    }
    return idle;
  } catch {
    // Some browsers restrict gamepad access inside frames.
  }
}
