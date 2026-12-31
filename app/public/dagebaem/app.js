import {botControls,botSeat} from '../bot-controls.js'
import {gameReport,statistics} from '../ceremony.js'
const podium=gameReport('Dagestan Octagon – Jeder gegen jeden','result')
import { arenaAudio } from "./arena-audio.js";
import { combatActions, currentPad, menuDirection } from "./gamepad.js";
import {
  FIGHTERS,
  MAX_PLAYERS,
  ARENAS,
  TEAMS,
  SPECIALS,
  createMatch,
} from "./engine.js";
import { renderArena, portraitSVG } from "./renderer.js";
const $ = (id) => document.getElementById(id);
const party = window.parent.PARTY;
const audio = arenaAudio();
const english = document.documentElement.lang === "en";
const damageFormat = new Intl.NumberFormat(english ? "en" : "de", {
  maximumFractionDigits: 2,
});
const scoring = english
  ? "Damage counts HP actually lost. Simultaneous hits share it proportionally. Only the single largest contribution earns the KO. Only displayed values are rounded."
  : "Als Schaden zählen verlorene LP. Gleichzeitige Treffer teilen sie anteilig. Den K.o. erhält nur, wer eindeutig am meisten dazu beiträgt. Nur die Anzeige rundet.";
$("hitRules").textContent = english
  ? "Gold arrows mark your health bar. The outline shows your input. The message above your keys shows the result and your share of damage. Crouching reduces punches and sweeps, but specials break through. Release crouch to attack. Attacks in the same step count together. If the last opponents fall together, they share first place."
  : "Goldene Pfeile markieren deinen LP-Balken. Der Rahmen zeigt deinen Tastendruck. Über den Tasten siehst du das Ergebnis und deinen Schadensanteil. Ducken schwächt Schläge und Flächenangriffe ab. Spezialangriffe kommen durch. Zum Angreifen aufstehen. Treffer im selben Spielschritt zählen gleichzeitig. Fallen die letzten Gegner zusammen, teilen sie sich Platz eins.";
if (!party) location.replace("/");
let watching = false;
let selected = "mcgregor",
  mode = "ffa",
  teamSize = 2,
  size = "medium",
  count = 4,
  localId = "local",
  room = null,
  socket = null,
  match = null,
  online = false;
let lastTime = 0,
  lastSend = 0,
  toastTimer,
  lastPhase = "";
const keys = new Map();
const canvas = $("gameCanvas"),
  ctx = canvas.getContext("2d");
const fighterOrder = [
  "mcgregor",
  "khabib",
  "bear",
  "paddy",
  "bruce",
  "terminator",
  "karate",
  "chuck",
];
const fighterRoster = fighterOrder.map((id) =>
  FIGHTERS.find((f) => f.id === id),
);
const fighterLabel = (f) =>
  ({
    mcgregor: "McGREGOR",
    khabib: "KHABIB",
    bear: "DER BÄR",
    paddy: "PADDY",
    bruce: "BRUCE LEE",
    terminator: "TERMINATOR",
    karate: "KARATE KID",
    chuck: "CHUCK NORRIS",
  })[f.id] || f.name;
const mottos = {
  mcgregor: "DIE LINKE HAT KEIN KLEINGELD.",
  khabib: "AB AUF DIE MATTE. DECKE GIBT'S NICHT.",
  bear: "KEIN HONIG? DANN GIBT'S PRANKEN.",
  paddy: "POMMES IM TANK. FAUST IM ANFLUG.",
  bruce: "WATAAA STATT WLAN-AUSFALL.",
  terminator: "ICH KOMME WIEDER. MIT VOLLEM AKKU.",
  karate: "WACHS DRAUF. GEGNER RUNTER.",
  chuck: "ER TRITT NICHT. DIE ERDE WEICHT AUS.",
};
let previewDemoUntil = 0,
  previewDemoDuration = 1,
  demoEffectId = 0;

$("playerName").value = party?.name || "";
function name() {
  return party?.name || "Spieler 1";
}
function toast(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 4200);
}
$("fullscreenBtn").onclick = async () => {
  if (party?.toggleFullscreen) return party.toggleFullscreen();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if ($("stage").requestFullscreen) await $("stage").requestFullscreen();
    else
      toast(
        "Vollbild wird von diesem Browser nicht unterstützt. Nutze das Querformat.",
      );
  } catch {
    toast("Vollbild ist hier nicht verfügbar.");
  }
};
for (const id of ["helpBtn", "controlsHelp"])
  $(id).onclick = () => {
    $("helpDialog").showModal();
    clearInput();
  };
document
  .querySelectorAll("[data-close]")
  .forEach(
    (button) => (button.onclick = () => button.closest("dialog").close()),
  );
document.querySelectorAll("dialog").forEach((dialog) =>
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    }
  }),
);
function selectFighter(id, notify = true) {
  if (match && match.phase !== "finished") return;
  selected = id;
  const fighter = FIGHTERS.find((f) => f.id === id);
  document.querySelectorAll(".fighter-card").forEach((card) => {
    card.classList.toggle("selected", card.dataset.fighter === id);
    card.setAttribute("aria-pressed", card.dataset.fighter === id);
  });
  $("miniPortrait").innerHTML = portraitSVG(id);
  $("miniPortrait").style.background = fighter.color + "32";
  $("selectedName").textContent = fighterLabel(fighter);
  $("selectedTitle").textContent = fighter.title;
  $("fighterMotto").textContent = mottos[fighter.id];
  $("fighterSpecial").textContent = "Spezial: " + fighter.special;
  $("specialDescription").textContent = fighter.specialDescription;
  for (const stat of ["power", "speed", "range"])
    $("stat" + stat[0].toUpperCase() + stat.slice(1)).style.setProperty(
      "--value",
      fighter[stat] * 20 + "%",
    );
  if (room && notify) send({ type: "select", fighterId: id });
  updatePreview();
}
for (const fighter of fighterRoster) {
  const button = document.createElement("button");
  button.className = "fighter-card";
  button.dataset.fighter = fighter.id;
  button.style.setProperty("--fighter-color", fighter.color);
  button.setAttribute(
    "aria-label",
    `${fighter.name} auswählen: ${fighter.title}`,
  );
  button.innerHTML = `<div class="fighter-art">${portraitSVG(fighter.id)}</div><div class="fighter-label"><strong>${fighterLabel(fighter)}</strong><span>${fighter.title}</span></div>`;
  button.onclick = () => {
    selectFighter(fighter.id);
    audio.cue("select");
  };
  $("fighterGrid").append(button);
}
let preview;
function updatePreview() {
  previewDemoUntil = 0;
  $("previewSpecial").disabled = !!match || watching;
  const players =
    room?.players ||
    Array.from({ length: count }, (_, i) => ({
      id: i ? "preview" + i : "local",
      name: i
        ? fighterRoster[
            (fighterRoster.findIndex((f) => f.id === selected) + i) % fighterRoster.length
          ].name
        : name(),
      fighterId: i
        ? fighterRoster[
            (fighterRoster.findIndex((f) => f.id === selected) + i) % fighterRoster.length
          ].id
        : selected,
      bot: i > 0,
    }));
  preview = createMatch(players, { size, mode, teamSize });
  preview.phase = "preview";
  preview.players.forEach((p, i) => {
    p.x =
      Math.cos((i / players.length) * Math.PI * 2 + 0.5) *
      ARENAS[size].rx *
      0.55;
    p.y =
      Math.sin((i / players.length) * Math.PI * 2 + 0.5) *
      ARENAS[size].ry *
      0.55;
    p.facing = p.x > 0 ? -1 : 1;
  });
  $("combatantCount").textContent = players.length + " FIGHTER";
  $("arenaSizeLabel").textContent = {
    small: "KLEINE ARENA",
    medium: "MITTLERE ARENA",
    large: "GROSSE ARENA",
  }[size];
  refreshModeControls();
  if (!match) updateTeamLegend(preview);
}
function allowedCounts(nextMode = mode, nextSize = teamSize) {
  const step = nextMode === "ffa" ? 1 : nextSize;
  return Array.from({ length: MAX_PLAYERS / step - 1 }, (_, i) => (i + 2) * step);
}
function humanCount() {
  return room ? room.players.filter((p) => !p.bot).length : 1;
}
function normalizedCount(value, nextMode = mode, nextSize = teamSize) {
  const valid = allowedCounts(nextMode, nextSize);
  return valid.find((n) => n >= Math.max(value, humanCount())) || valid.at(-1);
}
function sendSettings(changes = {}) {
  const next = { size, mode, teamSize, count, ...changes };
  send({
    type: "settings",
    size: next.size,
    mode: next.mode,
    teamSize: next.teamSize,
    bots: Math.max(0, next.count - humanCount()),
  });
}
function refreshModeControls() {
  const locked =
    (!!match && match.phase !== "finished") ||
    (!!room && room.hostId !== localId);
  document.querySelectorAll("[data-mode]").forEach((button) => {
    const value = button.dataset.mode;
    const current = mode === "ffa" ? "ffa" : String(teamSize);
    button.classList.toggle("selected", value === current);
    button.setAttribute("aria-pressed", value === current);
    button.disabled = locked;
  });
  document.querySelectorAll("[data-count]").forEach((button) => {
    const value = +button.dataset.count;
    button.classList.toggle("selected", value === count);
    button.setAttribute("aria-pressed", value === count);
    button.hidden = !allowedCounts().includes(value) || (mode === "ffa" && value % 2 !== 0);
    button.disabled = locked || button.hidden || value < humanCount();
  });
  document
    .querySelectorAll("[data-size]")
    .forEach((button) => (button.disabled = locked));
  $("modeHelp").textContent =
    mode === "teams"
      ? "Teams werden automatisch verteilt. Freie Plätze füllen Bots. Kein Schaden am eigenen Team."
      : "Alle gegen alle. Nur einer bleibt stehen.";
  $("teamSummary").hidden = mode !== "teams";
  $("teamSummary").textContent =
    `${Math.ceil(count / teamSize)} Teams à ${teamSize}`;
}
function updateTeamLegend(state) {
  const legend = $("teamLegend");
  const hidden = state.mode !== "teams";
  if (legend.hidden !== hidden) legend.hidden = hidden;
  if (legend.hidden) return;
  const activeTeams = TEAMS.filter((team) =>
    state.players.some((p) => p.teamId === team.id),
  );
  const text = activeTeams
    .map(
      (team) =>
        `${team.id}:${state.players.filter((p) => p.teamId === team.id && p.hp > 0).length}`,
    )
    .join("|");
  if (legend.dataset.state === text) return;
  legend.dataset.state = text;
  legend.replaceChildren(
    ...activeTeams.map((team) => {
      const badge = document.createElement("span");
      badge.style.setProperty("--team-color", team.color);
      const dot = document.createElement("i");
      const label = document.createElement("b");
      label.textContent = `${team.name} · ${state.players.filter((p) => p.teamId === team.id && p.hp > 0).length}`;
      badge.append(dot, label);
      return badge;
    }),
  );
}
function setSize(value, notify = true) {
  if (room && notify) {
    sendSettings({ size: value });
    return;
  }
  size = value;
  document.querySelectorAll("[data-size]").forEach((button) => {
    button.classList.toggle("selected", button.dataset.size === size);
    button.setAttribute("aria-pressed", button.dataset.size === size);
  });
  $("sizeHint").textContent = {
    small: "NAHKAMPF",
    medium: "AUSGEWOGEN",
    large: "VIEL FREIRAUM",
  }[size];
  updatePreview();
}
function setCount(value, notify = true) {
  const next = normalizedCount(value);
  if (room && notify) {
    sendSettings({ count: next });
    return;
  }
  count = next;
  updatePreview();
}
function setMode(value, notify = true) {
  const nextMode = value === "ffa" ? "ffa" : "teams",
    nextSize = value === "ffa" ? teamSize : Number(value);
  const nextCount = normalizedCount(count, nextMode, nextSize);
  if (room && notify) {
    sendSettings({ mode: nextMode, teamSize: nextSize, count: nextCount });
    return;
  }
  mode = nextMode;
  teamSize = nextSize;
  count = nextCount;
  updatePreview();
}
document
  .querySelectorAll("[data-size]")
  .forEach((button) => (button.onclick = () => setSize(button.dataset.size)));
document
  .querySelectorAll("[data-count]")
  .forEach(
    (button) => (button.onclick = () => setCount(+button.dataset.count)),
  );
document
  .querySelectorAll("[data-mode]")
  .forEach((button) => (button.onclick = () => setMode(button.dataset.mode)));
let usingPad = false, previousPad = {}, padDirection = "", waitForRelease = false;
let padPhase, padLayouts;
function loadPadLayouts() {
  padLayouts = {
    menu: party.keys.padLayout("dagebaemMenu"),
    fight: party.keys.padLayout("dagebaem"),
    watch: party.keys.padLayout("dagebaemWatch"),
    report: party.keys.padLayout("dagebaemReport"),
  };
}
const taps = new Map();
const tapActions = ["jump", "normal", "area", "special"];
const inputLights = new Map();
function lightOff(action) {
  clearTimeout(inputLights.get(action));
  inputLights.delete(action);
  $(action + "Ready").classList.remove("pressed");
}
function tap(action, pad) {
  if (!tapActions.includes(action) || !online || watching || match?.phase !== "fight" ||
      !match.players.some(p => p.id === localId && p.hp > 0)) return;
  taps.set(action, { at: performance.now(), pad });
  clearTimeout(inputLights.get(action));
  $(action + "Ready").classList.add("pressed");
  inputLights.set(action, setTimeout(() => lightOff(action), 100));
}
function discardPadTaps() {
  for (const [action, press] of taps) if (press.pad) taps.delete(action);
}
let lastRound = 0, lastStrike = -1, strikeTimer;
function hideStrike() {
  clearTimeout(strikeTimer);
  $("strikeResult").hidden = true;
}
function confirmStrike(msg) {
  // One attack per seat per tick, including multi-target attacks.
  if (msg.round < lastRound || (msg.round === lastRound && msg.tick <= lastStrike)) return;
  lastRound = msg.round;
  lastStrike = msg.tick;
  if (match?.phase !== "fight" || watching || document.hidden ||
      document.querySelector("dialog[open]")) return;
  lightOff(msg.action);
  const result = $("strikeResult");
  const parts = [];
  if (msg.hits) parts.push(english ? (msg.hits === 1 ? "Hit" : msg.hits + " hits")
    : (msg.hits === 1 ? "Treffer" : msg.hits + " Treffer"));
  if (msg.blocks) parts.push(msg.blocks === 1 && !msg.hits ?
    (english ? "Blocked" : "Geblockt") : msg.blocks + (msg.blocks === 1 ? " Block" : " Blocks"));
  if (parts.length) parts.push(damageFormat.format(msg.damage) + (english ? " HP" : " LP"));
  result.textContent = parts.join(" · ") || (english ? "Miss" : "Vorbei");
  result.dataset.kind = msg.hits ? "hit" : msg.blocks ? "block" : "miss";
  result.hidden = false;
  if (diagnostic) diagnostic.strike = msg;
  clearTimeout(strikeTimer);
  strikeTimer = setTimeout(hideStrike, 320);
}
function showPadHints(active) {
  if (usingPad === active) return;
  usingPad = active;
  updateKeyHints();
}
function cycleSetting(name, step) {
  const choices = [...document.querySelectorAll(`[data-${name}]:enabled`)];
  const index = choices.findIndex(button => button.classList.contains("selected"));
  if (index >= 0) choices[(index + step + choices.length) % choices.length].click();
}
function setupPad(direction, pressed) {
  if (direction === "left" || direction === "right") {
    const index = fighterOrder.indexOf(selected);
    const step = direction === "left" ? -1 : 1;
    selectFighter(fighterOrder[(index + step + fighterOrder.length) % fighterOrder.length]);
  }
  if (pressed("preview")) $("previewSpecial").click();
  if (pressed("help")) return $("helpBtn").click();
  if (room.hostId !== localId) return;
  if (pressed("prevMode") || pressed("nextMode")) cycleSetting("mode", pressed("prevMode") ? -1 : 1);
  if (pressed("prevSize") || pressed("nextSize")) cycleSetting("size", pressed("prevSize") ? -1 : 1);
  if (direction === "up" || direction === "down") {
    const choices = Array.from(document.querySelectorAll("[data-count]:enabled"), b => +b.dataset.count);
    if (direction === "down") choices.reverse();
    setCount(choices.find(n => direction === "up" ? n > count : n < count) ?? choices[0]);
  }
  if (pressed("start")) $("playBtn").click();
}
function pollPad() {
  const dialog = document.querySelector("dialog[open]");
  const knockedOut = match?.phase === "fight" && match.players.some(p => p.id === localId && p.hp <= 0);
  const phase = match?.phase === "finished" && dialog !== $("helpDialog") ? "report"
    : watching || knockedOut ? "watch" : !match || dialog ? "menu" : "fight";
  if (phase !== padPhase) {
    // The same physical button may mean something else on the next screen.
    if (padPhase) waitForRelease = true;
    padPhase = phase;
    padDirection = "";
    previousPad = {};
    discardPadTaps();
    updateKeyHints();
  }
  const pad = currentPad(padLayouts[phase], previousPad);
  if (!pad || !room || socket?.readyState !== WebSocket.OPEN) {
    showPadHints(false);
    previousPad = {};
    padDirection = "";
    waitForRelease = false;
    discardPadTaps();
    return;
  }
  const last = previousPad;
  previousPad = pad;
  const pressed = key => pad[key] && !last[key];
  const active = Object.values(pad).some(Boolean);
  const focused = !document.hidden && document.hasFocus();
  if (!focused || dialog) {
    if (focused && !waitForRelease && pressed(phase === "report" ? "reportBack" : "close")) dialog.close();
    waitForRelease = active;
    padDirection = "";
    discardPadTaps();
    return;
  }
  if (waitForRelease && active) return;
  waitForRelease = false;
  if (active) showPadHints(true);
  if (phase === "watch") {
    // Only the existing local controls are available to spectators.
    if (pressed("help")) $("helpBtn").click();
    else if (pressed("sound")) $("soundBtn").click();
    else if (pressed("fullscreen")) $("fullscreenBtn").click();
    else if (pressed("leave")) $("leaveRoomBtn").click();
  } else if (!match && room.phase === "lobby") {
    const direction = menuDirection(pad, padDirection);
    setupPad(direction !== padDirection ? direction : "", pressed);
    padDirection = direction;
  } else if (match?.phase === "finished" && !podium.root.hidden) {
    for (const id of Object.keys(padLayouts.report)) {
      if (watching && id !== "details") continue;
      if (pressed(id) && !$(id).hidden && !$(id).disabled) {
        $(id).click();
        break;
      }
    }
  } else if (match?.phase === "fight") {
    // Keep short taps between the display frames and the 30 Hz input packets.
    for (const action of tapActions)
      if (pressed(action) && ![...keys.values()].includes(action)) tap(action, true);
    return pad;
  }
}
function input(pad) {
  if (document.querySelector("dialog[open]")) return { cancel: true };
  // Keep both physical keys until released, even when they share an action.
  const held = new Set(keys.values());
  const impulses = {};
  const now = performance.now();
  for (const [action, press] of taps) if (now - press.at < 100) impulses[action] = true;
  taps.clear();
  if (pad) {
    for (const action of combatActions) if (pad[action]) held.add(action);
  }
  let x = Number(held.has("right")) - Number(held.has("left")),
    y = Number(held.has("down")) - Number(held.has("up"));
  if (pad) {
    x += pad.x;
    y += pad.y;
  }
  return {
    taps: impulses,
    x: Math.max(-1, Math.min(1, x)),
    y: Math.max(-1, Math.min(1, y)),
    normal: held.has("normal"),
    area: held.has("area"),
    special: held.has("special"),
    jump: held.has("jump"),
    crouch: held.has("crouch"),
  };
}
function updateKeyHints() {
  if (!party) return;
  const watch = padPhase === "watch";
  $("padSetup").hidden = !usingPad || watch;
  $("padWatch").hidden = !usingPad || !watch;
  const watchKey = id => party.keys.padLabel("dagebaemWatch", id).split(" / ")[0];
  $("padWatch").textContent = watchKey("help") + " Hilfe · " + watchKey("sound") + " Ton · " +
    watchKey("fullscreen") + " Vollbild · " + watchKey("leave") + " Zur Lobby";
  const menuKey = id => party.keys.padLabel("dagebaemMenu", id).split(" / ")[0];
  const pair = (a, b) => menuKey(a) + " / " + menuKey(b);
  $("padFighter").textContent = pair("left", "right") + " Fighter · " +
    menuKey("preview") + " Vorschau · " + menuKey("help") + " Hilfe";
  $("padHost").textContent = pair("up", "down") + " Anzahl · " + pair("prevMode", "nextMode") +
    " Modus · " + pair("prevSize", "nextSize") + " Arena · " + menuKey("start") + " Starten";
  $("padHelpClose").textContent = party.keys.padLabel(watch ? "dagebaemWatch" : "dagebaemMenu", "close");
  podium.root.classList.toggle("pad-hints", usingPad);
  for (const id of Object.keys(padLayouts.report)) {
    $(id).dataset.pad = party.keys.padLabel("dagebaemReport", id).split(" / ")[0];
  }
  $("statistics").querySelector("button").dataset.pad = $("reportBack").dataset.pad;
  document.querySelectorAll("[data-bind]").forEach((el) => {
    const actions = el.dataset.bind.split(" ");
    const full = actions.map(id => party.keys.label("dagebaem", id)).join(" · ");
    const pad = actions.map(id => party.keys.padLabel("dagebaem", id)).join(" · ");
    el.title = full + " · Gamepad " + pad;
    if (el.closest("#helpDialog")) {
      el.textContent = full;
      el.nextElementSibling.textContent = "Gamepad · " + pad;
    } else {
      const label = usingPad ? pad.replaceAll("Kreuz ", "✚ ") : full;
      el.textContent = label.split(" / ")[0];
    }
  });
}
loadPadLayouts();
updateKeyHints();
window.addEventListener("lancade-keys", () => {
  loadPadLayouts();
  waitForRelease = true;
  clearInput();
  updateKeyHints();
});
window.addEventListener("keydown", (e) => {
  if (
    !match || watching || match.phase === "finished" ||
    (e.ctrlKey&&!e.code.startsWith('Control')) || e.altKey || e.metaKey || e.isComposing ||
    e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
    document.querySelector("dialog[open]")
  )
    return;
  const action = party.keys.action("dagebaem", e.code);
  if (action) {
    e.preventDefault();
    showPadHints(false);
    if (!e.repeat) {
      if (![...keys.values()].includes(action) && !previousPad[action]) tap(action, false);
      keys.set(e.code, action);
    }
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
function clearInput() {
  taps.clear();
  for (const action of inputLights.keys()) lightOff(action);
  hideStrike();
  keys.clear();
  if (online && room && !watching)
    send({
      type: "input",
      cancel: true,
      x: 0,
      y: 0,
      jump: false,
      crouch: false,
      normal: false,
      area: false,
      special: false,
    });
}
window.addEventListener("blur", () => {
  waitForRelease = true;
  clearInput();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearInput();
});
function begin(state) {
  $("previewSpecial").disabled = true;
  match = state;
  online = true;
  lastPhase = "";
  audio.reset();
  clearInput();
  document.body.classList.add("in-match");
  document.body.classList.remove("round-over");
  podium.stop();
  $("matchHud").hidden = false;
  $("playerHud").hidden = watching;
  $("modeTag").textContent =
    state.mode === "teams" ? `${state.teamSize}ER TEAMS` : "ALLE GEGEN ALLE";
  $("playBtn").disabled = true;
  $("playBtn").innerHTML = "KAMPF LÄUFT <span>◉</span>";
  window.focus();
  document
    .querySelectorAll(".fighter-card,[data-size],[data-count],[data-mode]")
    .forEach((b) => (b.disabled = true));
  $("arena").scrollIntoView({
    behavior: globalThis.LANcadeMotion?.matches
      ? "instant"
      : "smooth",
    block: "start",
  });
}
$("playBtn").onclick = () => send({ type: "start" });
function resetView() {
  audio.reset();
  match = null;
  online = false;
  lastPhase = "";
  clearInput();
  document.body.classList.remove("in-match", "round-over");
  $("matchHud").hidden = true;
  $("playerHud").hidden = true;
  $("countdown").hidden = true;
  podium.stop();
  $("modeTag").textContent = watching ? "ZUSCHAUER" : "LAN LOBBY";

  document
    .querySelectorAll(".fighter-card")
    .forEach((b) => (b.disabled = false));
  document
    .querySelectorAll("[data-size],[data-count]")
    .forEach((b) => (b.disabled = !!room && room.hostId !== localId));
  $("playBtn").disabled = room && room.hostId !== localId;
  $("playBtn").textContent =
    room && room.hostId !== localId
      ? "Warte auf den Host"
      : "Runde starten";
  updatePreview();
}
async function exitFullscreen() {
  if (document.fullscreenElement) {
    try { await document.exitFullscreen(); } catch {}
  }
}
$("exitBtn").onclick = $("leaveRoomBtn").onclick = async () => {
  await exitFullscreen();
  party.back();
};
function showResult() {
  if (!match.report) return;
  const host=room?.hostId===localId,team=match.mode==='teams'
  const report = {
    ...match.report,
    awards: match.report.awards.map(a => ({ ...a, result: damageFormat.format(a.result) })),
  };
  const rows=match.players.map(p=>{
    const fighter=FIGHTERS.find(f=>f.id===p.fighterId)?.name
    const group=team?TEAMS.find(t=>t.id===p.teamId)?.name:''
    return {...p,own:p.id===localId,hint:group||fighter,detail:[group,fighter,p.kills+' K.o.'].filter(Boolean).join(' · '),
      values:[p.kills,damageFormat.format(p.damage),Math.round(100*p.hp/p.maxHp)+' %']}
  }).sort((a,b)=>a.rank-b.rank)
  podium.present({rows,report,description:scoring,send,host,session:party.session,canAdvance:!watching,
    columns:['K.o.','Schaden','LP'],again:host&&(()=>send({type:'start'})),back:host&&(()=>send({type:'lobby'})),
    summary: leaders => {
      const simultaneous = match.simultaneousKO && leaders.length > 1;
      if (!team && !simultaneous) return null;
      const names = team ? [...new Set(leaders.map(p => p.hint))] : leaders.map(p => p.name);
      return {
        label: team && names.length === 1 ? "Siegerteam" : "Geteilter Sieg",
        name: names.join(" & "),
        info: simultaneous
          ? (english ? "Simultaneous KO · Shared first place" : "Gleichzeitig K.o. · Geteilter erster Platz")
          : leaders.map(p => p.name).join(" · "),
      };
    },
    stats:box=>box.append(statistics(['Platz','Name',team?'Team':'Figur','K.o.','Schaden','Gesundheit'],
      rows.map(p=>({values:[p.rank,p.name,p.hint,...p.values]}))))
  })
}
// Compare the source label, since language.js can translate the displayed text.
const hudLabels = new WeakMap();
function hudText(el, value) {
  if (hudLabels.get(el) === value) return;
  hudLabels.set(el, value);
  el.textContent = value;
}
function updateHud() {
  if (!match) return;
  updateTeamLegend(match);
  const seconds = Math.ceil(match.time - 1e-9);
  hudText($("timer"), String(Math.floor(seconds / 60)).padStart(2, "0") +
    ":" + String(seconds % 60).padStart(2, "0"));
  const countdown = $("countdown");
  const hideCountdown = match.phase !== "countdown";
  if (countdown.hidden !== hideCountdown) countdown.hidden = hideCountdown;
  if (!hideCountdown) hudText(countdown, Math.max(1, Math.ceil(match.countdown - 1e-9)));
  const me = !watching && match.players.find((p) => p.id === localId);
  let status = "DU SCHAUST ZU";
  if (me && me.hp <= 0 && match.phase === "fight") {
    status = match.mode === "teams" && match.players.some(p => p.teamId === me.teamId && p.hp > 0)
      ? "K.O. · DEIN TEAM KÄMPFT WEITER"
      : "K.O. · DU SCHAUST ZU";
  } else if (!watching) {
    status = match.players.filter((p) => p.hp > 0).length + " IM RING";
  }
  hudText($("aliveLabel"), status);
  $("moveStatus").hidden = !me || me.hp <= 0;
  if (me) {
    hudText($("hudFighter"), fighterLabel(FIGHTERS.find((f) => f.id === me.fighterId)));
    hudText($("hpValue"), Math.round((me.hp / me.maxHp) * 100) + "%");
    $("hpFill").style.width = (me.hp / me.maxHp) * 100 + "%";
    hudText($("energyValue"), Math.floor(me.energy) + " / 100");
    $("energyFill").style.width = me.energy + "%";
    const recovery = ["normal", "area", "special"].includes(me.action) ? me.actionTime : 0;
    for (const [action, label] of [
      ["normal", "HIT"],
      ["area", "AREA"],
      ["special", "SUPER"],
    ]) {
      const remaining = Math.max(me.cooldowns[action], recovery, me.stun);
      const guarding = me.action === "crouch";
      const ready = !guarding && remaining <= 0 && (action !== "special" || me.energy >= 60);
      const el = $(action + "Ready");
      el.classList.toggle("not-ready", !ready);
      const state = remaining > 0
        ? (Math.ceil(remaining * 10 - 1e-9) / 10).toFixed(1) + "s"
        : guarding ? (english ? "GUARD" : "DECKUNG")
        : action === "special" && me.energy < 60
          ? "60 EN"
          : label;
      hudText(el.lastElementChild, state);
    }
  }
  if (match.phase === "finished" && lastPhase !== "finished") {
    document.body.classList.add("round-over");
    document
      .querySelectorAll(".fighter-card")
      .forEach((b) => (b.disabled = watching));
    document
      .querySelectorAll("[data-size],[data-count]")
      .forEach((b) => (b.disabled = !!room && room.hostId !== localId));
    refreshModeControls();
    exitFullscreen();
    $("playerHud").hidden = true;
    clearInput();
  }
  lastPhase = match.phase;
}
let diagnostic = null;
function send(data) {
  if (data.type === "input" && socket?.bufferedAmount > 4096) return;
  if (socket?.readyState !== WebSocket.OPEN) return;
  if (diagnostic && data.type === "input") data.seq = ++diagnostic.seq;
  socket.send(JSON.stringify(data));
}
let retry = 0, retryTimer, stopping = false;
function connect() {
  if (stopping || !party) return;
  clearTimeout(retryTimer);
  const ws = party.gameSocket(window);
  socket = ws;
  const timeout = setTimeout(() => ws.close(), 7500);
  ws.onmessage = ({ data }) => {
    if (socket !== ws) return;
    const msg = JSON.parse(data);
    if (msg.type === "welcome") {
      localId = msg.id;
      diagnostic = msg.trace ? { seq: 0 } : null;
      clearTimeout(timeout);
      if (retry) toast("Wieder verbunden.");
      retry = 0;
    } else if (msg.type === "room") {
      const wasWatching = watching;
      const wasNew = !room;
      room = msg.room;
      watching = !room.seats.includes(localId);
      if (watching && !wasWatching) {
        toast("Du schaust zu. Sobald ein Platz frei ist, kommst du in die nächste Runde.");
      } else if (!watching && wasWatching) {
        toast("Du spielst in der nächsten Runde mit.");
      }
      mode = room.mode;
      teamSize = room.teamSize;
      size = room.size;
      count = room.players.length;
      if ((room.phase === "lobby" || (room.phase === "finished" && match?.phase !== "finished")) && match) resetView();
      const me = room.players.find(p => p.id === localId);
      if (me && (wasNew || me.fighterId !== selected)) selectFighter(me.fighterId, false);
      refreshRoom();
      if (match && wasWatching !== watching) {
        $("playerHud").hidden = watching || match.phase === "finished";
        updateHud();
      }
    } else if (msg.type === "strike") {
      confirmStrike(msg);
    } else if (msg.type === "state") {
      if (diagnostic) diagnostic.round = msg.round;
      if (!match || !online || (match.phase === "finished" && msg.state.phase !== "finished")) begin(msg.state);
      else match = msg.state;
      updateHud();
      audio.update(match);
      if(match.phase==="finished")showResult();
    } else if (msg.type === "error") {
      toast(msg.message);
    }
  };
  ws.onclose = ({ code }) => {
    clearTimeout(timeout);
    if (socket !== ws || stopping) return;
    audio.reset();
    clearInput();
    online = false;
    $("playBtn").disabled = true;
    if (code >= 4001 && code <= 4004) {
      stopping = true;
      $("startNote").textContent = code === 4002 ? "IN EINEM ANDEREN TAB AKTIV" : "ZURÜCK ZUR PARTY-LOBBY";
      toast(code === 4002 ? "Du spielst jetzt in einem anderen Tab." : "Die Verbindung wurde beendet. Zurück zur Party-Lobby.");
      return;
    }
    if (!retry) toast("WLAN unterbrochen. Versuche erneut zu verbinden …");
    $("startNote").textContent = "VERBINDE ERNEUT …";
    retryTimer = setTimeout(connect, Math.min(3500, 350 * 2 ** Math.min(retry++, 4)));
  };
}
window.addEventListener("pagehide", () => {
  stopping = true;
  clearTimeout(retryTimer);
  socket?.close();
});
window.addEventListener("pageshow", ({ persisted }) => {
  if (persisted) { stopping = false; connect(); }
});
function refreshRoom() {
  if (room) {
    $("padHost").hidden = room.hostId !== localId;
    document.body.classList.add("room-mode");
    $("roomInfo").hidden = false;
    const bots = room.players.filter(p => p.bot).length;
    const step = mode === "teams" ? teamSize : 1;
    botControls($("fighterBots"), {
      host: room.hostId === localId, count: bots, limit: MAX_PLAYERS - humanCount(),
      min: normalizedCount(2) - humanCount(),
      onChange: action => setCount(action === "fill" ? MAX_PLAYERS : action === "clear" ? 2 : count + (action === "add" ? step : -step)),
    });
    $("roomStatus").hidden = !room.spectators;
    $("roomStatus").textContent = room.spectators + " schauen zu";
    $("roomPlayers").replaceChildren(
      ...room.players.map((p) => {
        const el = document.createElement("div");
        el.className = "room-player";
        const label = document.createElement("span");
        label.textContent = p.name + (p.id === localId ? " (Du)" : "");
        if (p.bot) {
          label.classList.add('room-bot-name');
        }
        const role = document.createElement("small");
        role.textContent = p.bot
          ? FIGHTERS.find(f=>f.id===p.fighterId)?.name ?? "BOT"
          : p.offline ? "OFFLINE" : p.id === room.hostId
            ? "HOST"
            : "ONLINE";
        party.portrait(label,p.id);
        el.append(label);
        const team = TEAMS.find((t) => t.id === p.teamId);
        if (team) {
          const badge = document.createElement("b");
          badge.className = "team-badge";
          badge.textContent = team.name;
          badge.style.setProperty("--team-color", team.color);
          el.append(badge);
        }
        el.append(role);
        if (p.bot) botSeat(el, {
          host: room.hostId === localId, name:p.name, level:p.botLevel,
          change: level => send({type:"botLevel", id:p.id, level}),
          remove: () => send({type:"removeBot", id:p.id}),
          removeDisabled: room.players.length <= normalizedCount(2),
        });
        return el;
      }),
    );
    $("playBtn").disabled =
      room.hostId !== localId || room.players.length < 2 || (!!match && match.phase !== "finished");
    $("playBtn").textContent =
      room.hostId !== localId
        ? watching ? "ZUSCHAUER" : "Warte auf den Host"
        : match && match.phase !== "finished" ? "KAMPF LÄUFT" : "Runde starten";
    $("startNote").textContent =
      room.hostId === localId
        ? ""
        : watching ? "DU RÜCKST BEIM NÄCHSTEN FREIEN PLATZ NACH" : "DEIN HOST STARTET DEN KAMPF";
    setSize(room.size, false);
    document.querySelectorAll(".fighter-card").forEach(b => b.disabled = watching || (!!match && match.phase !== "finished"));
    $("modeTag").textContent = match
      ? mode === "teams"
        ? `${teamSize}ER TEAMS`
        : "ALLE GEGEN ALLE"
      : watching ? "ZUSCHAUER" : "LAN LOBBY";
  }
}
$("previewSpecial").onclick = () => {
  if (match || watching) return;
  const fighter = preview.players.find((p) => p.id === localId);
  if (!fighter) return;
  const spec = SPECIALS[selected];
  fighter.x = spec.radial ? 0 : -ARENAS[size].rx * 0.36;
  fighter.y = ARENAS[size].ry * 0.12;
  fighter.facing = 1;
  $("stage").scrollIntoView({ behavior: "instant", block: "center" });
  previewDemoDuration = Math.max(1.2, spec.life * 1.6);
  previewDemoUntil = performance.now() / 1000 + previewDemoDuration;
  preview.effects = [
    {
      id: --demoEffectId,
      type: "special",
      fighterId: selected,
      specialId: selected,
      ownerId: localId,
      x: fighter.x,
      y: fighter.y,
      dx: 1,
      dy: 0,
      radius: spec.range,
      color: FIGHTERS.find((f) => f.id === selected).color,
      age: 0,
      life: previewDemoDuration,
    },
  ];
  audio.cue("special", selected);
};
function frame(timestamp) {
  const seconds = timestamp / 1000;
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0.016);
  lastTime = timestamp;
  const pad = pollPad();
  if (online && match?.phase === "fight" && padPhase !== "watch" && !watching && seconds - lastSend > 1 / 30) {
    send({ type: "input", ...input(pad) });
    lastSend = seconds;
  }
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return requestAnimationFrame(frame);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (
    canvas.width !== Math.round(rect.width * dpr) ||
    canvas.height !== Math.round(rect.height * dpr)
  ) {
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (preview) {
    if (!match) {
      preview.effects.forEach((e) => (e.age += dt));
      preview.effects = preview.effects.filter((e) => e.age < e.life);
      preview.players.forEach((p) => {
        const demo = p.id === localId && seconds < previewDemoUntil;
        p.action = demo ? "special" : "idle";
        p.actionTime = demo ? previewDemoUntil - seconds : 0;
        p.z =
          demo && p.fighterId === "karate"
            ? Math.sin((1 - p.actionTime / previewDemoDuration) * Math.PI) * 55
            : 0;
      });
    }
    renderArena(ctx, match || preview, {
      width: rect.width,
      height: rect.height,
      pixelRatio: dpr,
      time: seconds,
      localId,
      preview: !match,
    });
    if (diagnostic && match && !watching && !document.hidden &&
        (diagnostic.drawn !== match.tick || diagnostic.lastRound !== diagnostic.round)) {
      const { round, strike } = diagnostic;
      const visible = strike?.round === round && strike.tick <= match.tick && !$("strikeResult").hidden;
      send({ type: "frame", round, tick: match.tick, strike: visible ? strike.seq : undefined });
      diagnostic.drawn = match.tick;
      diagnostic.lastRound = round;
      if (visible) diagnostic.strike = null;
    }
  }
  requestAnimationFrame(frame);
}
selectFighter("mcgregor");
setSize("medium", false);
setCount(4, false);
requestAnimationFrame(frame);
connect();

parent.PARTY?.tv?.(window,()=>({...match,detail:p=>{
  const canvas=$('gameCanvas'),ratio=canvas.height/canvas.width
  const [rx,ry]=({small:[350,230],medium:[470,300]})[match.size]??[600,380]
  return {canvas,x:.5+p.x/rx*Math.min(.445,ratio*.9),y:.59+p.y/ry*.265,fraction:.48,title:p.name}
}}))
