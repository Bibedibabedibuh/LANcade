import { playSpecialSound } from "./effects-audio.js";
import {
  FIGHTERS,
  ARENAS,
  TEAMS,
  SPECIALS,
  createMatch,
} from "./engine.js";
import { renderArena, portraitSVG } from "./renderer.js";
const $ = (id) => document.getElementById(id);
const party = window.parent.PARTY;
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
  audioCtx,
  sound = false,
  toastTimer,
  lastPhase = "",
  seenEffects = new Set();
const keys = new Map(),
  touchActions = new Set(),
  directions = new Map();
const canvas = $("gameCanvas"),
  ctx = canvas.getContext("2d");
const coarse =
  matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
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
function specialSound(id) {
  if (!sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    audioCtx.resume();
    playSpecialSound(audioCtx, id, 0.16);
  } catch {}
}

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
function tone(freq = 180, duration = 0.08, type = "square", volume = 0.035) {
  if (!sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    audioCtx.resume();
    const osc = audioCtx.createOscillator(),
      gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(35, freq * 0.35),
      audioCtx.currentTime + duration,
    );
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioCtx.currentTime + duration,
    );
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {}
}
$("soundBtn").onclick = () => {
  sound = !sound;
  $("soundBtn").querySelector("span").hidden = sound;
  $("soundBtn").title = sound ? "Sound ausschalten" : "Sound einschalten";
  $("soundBtn").setAttribute("aria-label", $("soundBtn").title);
  tone(440, 0.15, "triangle");
};
$("fullscreenBtn").onclick = async () => {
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
    tone(300, 0.06, "triangle");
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
            (fighterRoster.findIndex((f) => f.id === selected) + i) % 8
          ].name
        : name(),
      fighterId: i
        ? fighterRoster[
            (fighterRoster.findIndex((f) => f.id === selected) + i) % 8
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
  updateTeamLegend(preview);
}
function allowedCounts(nextMode = mode, nextSize = teamSize) {
  return nextMode === "ffa"
    ? [2, 3, 4, 5, 6, 7, 8]
    : nextSize === 2
      ? [4, 6, 8]
      : nextSize === 3
        ? [6]
        : [8];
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
    button.disabled = locked || (value === "3" && humanCount() > 6);
    button.title =
      value === "3" && humanCount() > 6
        ? "Dreierteams sind auf sechs Spieler begrenzt."
        : "";
  });
  document.querySelectorAll("[data-count]").forEach((button) => {
    const value = +button.dataset.count;
    button.classList.toggle("selected", value === count);
    button.setAttribute("aria-pressed", value === count);
    button.disabled =
      locked || !allowedCounts().includes(value) || value < humanCount();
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
  legend.hidden = state.mode !== "teams";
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
  if (nextMode === "teams" && nextSize === 3 && humanCount() > 6) {
    toast("Für Dreierteams sind maximal sechs Spieler möglich.");
    return;
  }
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
function input() {
  if (document.querySelector("dialog[open]")) return {};
  // Keep both physical keys until released, even when they share an action.
  const held = new Set(keys.values());
  for (const action of touchActions) held.add(action);
  let x = Number(held.has("right")) - Number(held.has("left")),
    y = Number(held.has("down")) - Number(held.has("up"));
  for (const d of directions.values()) {
    x += d[0];
    y += d[1];
  }
  return {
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
  document.querySelectorAll("[data-bind]").forEach((el) => {
    const labels = el.dataset.bind.split(" ").map((action) =>
      party.keys.label("dagebaem", action),
    );
    const full = labels.join(" · ");
    el.textContent = el.closest("#helpDialog") ? full : full.split(" / ")[0];
    el.title = full;
  });
}
updateKeyHints();
window.addEventListener("lancade-keys", () => {
  clearInput();
  updateKeyHints();
});
window.addEventListener("keydown", (e) => {
  if (
    !match || watching || match.phase === "finished" ||
    e.ctrlKey || e.altKey || e.metaKey || e.isComposing ||
    e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
    document.querySelector("dialog[open]")
  )
    return;
  const action = party.keys.action("dagebaem", e.code);
  if (action) {
    e.preventDefault();
    if (!e.repeat) keys.set(e.code, action);
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
function clearInput() {
  keys.clear();
  touchActions.clear();
  directions.clear();
  document
    .querySelectorAll(".pressed")
    .forEach((b) => b.classList.remove("pressed"));
  if (online && room && !watching)
    send({
      type: "input",
      x: 0,
      y: 0,
      jump: false,
      crouch: false,
      normal: false,
      area: false,
      special: false,
    });
}
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearInput();
});
document.querySelectorAll("[data-action],[data-dir]").forEach((button) => {
  button.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    button.classList.add("pressed");
    if (button.dataset.action) touchActions.add(button.dataset.action);
    else directions.set(e.pointerId, button.dataset.dir.split(",").map(Number));
  });
  const up = (e) => {
    button.classList.remove("pressed");
    if (button.dataset.action) touchActions.delete(button.dataset.action);
    directions.delete(e.pointerId);
  };
  button.addEventListener("pointerup", up);
  button.addEventListener("pointercancel", up);
  button.addEventListener("lostpointercapture", up);
  button.addEventListener("contextmenu", (e) => e.preventDefault());
});
function begin(state) {
  $("previewSpecial").disabled = true;
  match = state;
  online = true;
  lastPhase = "";
  seenEffects.clear();
  clearInput();
  document.body.classList.add("in-match");
  document.body.classList.remove("round-over");
  $("backBtn").textContent = "Zurück zur Auswahl";
  $("result").hidden = true;
  $("matchHud").hidden = false;
  $("playerHud").hidden = watching;
  $("touchControls").hidden = !coarse || watching;
  $("modeTag").textContent =
    state.mode === "teams" ? `${state.teamSize}ER TEAMS` : "ALLE GEGEN ALLE";
  updateTeamLegend(state);
  $("playBtn").disabled = true;
  $("playBtn").innerHTML = "KAMPF LÄUFT <span>◉</span>";
  window.focus();
  document
    .querySelectorAll(".fighter-card,[data-size],[data-count],[data-mode]")
    .forEach((b) => (b.disabled = true));
  $("arena").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
  tone(340, 0.2, "sawtooth");
}
$("playBtn").onclick = $("rematchBtn").onclick = () => send({ type: "start" });
function resetView() {
  match = null;
  online = false;
  lastPhase = "";
  clearInput();
  document.body.classList.remove("in-match", "round-over");
  $("matchHud").hidden = true;
  $("playerHud").hidden = true;
  $("countdown").hidden = true;
  $("result").hidden = true;
  $("touchControls").hidden = true;
  $("modeTag").textContent = watching ? "ZUSCHAUER" : "LAN LOBBY";

  document
    .querySelectorAll(".fighter-card")
    .forEach((b) => (b.disabled = false));
  document
    .querySelectorAll("[data-size],[data-count]")
    .forEach((b) => (b.disabled = !!room && room.hostId !== localId));
  $("playBtn").disabled = room && room.hostId !== localId;
  $("playBtn").innerHTML =
    room && room.hostId !== localId
      ? "WARTE AUF HOST"
      : "KAMPF STARTEN <span>↗</span>";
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
$("inviteBtn").onclick = () => party.invite();
$("backBtn").onclick = async () => {
  await exitFullscreen();
  if (room?.hostId === localId) send({ type: "lobby" });
  resetView();
  refreshRoom();
};
function updateHud() {
  if (!match) return;
  updateTeamLegend(match);
  $("timer").textContent =
    Math.floor(Math.ceil(match.time) / 60)
      .toString()
      .padStart(2, "0") +
    ":" +
    (Math.ceil(match.time) % 60).toString().padStart(2, "0");
  $("aliveLabel").textContent =
    watching ? "DU SCHAUST ZU" : match.players.filter((p) => p.hp > 0).length + " IM RING";
  $("countdown").hidden = match.phase !== "countdown";
  if (match.phase === "countdown")
    $("countdown").textContent = Math.max(1, Math.ceil(match.countdown));
  const me = match.players.find((p) => p.id === localId);
  if (me) {
    $("hudFighter").textContent = fighterLabel(
      FIGHTERS.find((f) => f.id === me.fighterId),
    );
    $("hpValue").textContent = Math.round((me.hp / me.maxHp) * 100) + "%";
    $("hpFill").style.width = (me.hp / me.maxHp) * 100 + "%";
    $("energyValue").textContent = Math.floor(me.energy) + " / 100";
    $("energyFill").style.width = me.energy + "%";
    for (const [action, label] of [
      ["normal", "HIT"],
      ["area", "AREA"],
      ["special", "SUPER"],
    ]) {
      const remaining = me.cooldowns[action];
      const ready = remaining <= 0 && (action !== "special" || me.energy >= 60);
      const el = $(action + "Ready");
      el.classList.toggle("not-ready", !ready);
      const state = remaining > 0
        ? remaining.toFixed(1) + "s"
        : action === "special" && me.energy < 60
          ? "60 EN"
          : label;
      if (el.lastElementChild.textContent !== state)
        el.lastElementChild.textContent = state;
    }
  }
  if (me?.hp <= 0 && match.phase === "fight")
    $("aliveLabel").textContent =
      match.mode === "teams"
        ? "K.O. · DEIN TEAM KÄMPFT WEITER"
        : "K.O. · DU SCHAUST ZU";
  if (match.phase === "finished" && lastPhase !== "finished") {
    document.body.classList.add("round-over");
    document
      .querySelectorAll(".fighter-card")
      .forEach((b) => (b.disabled = watching));
    document
      .querySelectorAll("[data-size],[data-count]")
      .forEach((b) => (b.disabled = !!room && room.hostId !== localId));
    const winner = match.players.find((p) => p.id === match.winnerId);
    $("winnerLabel").textContent = winner
      ? winner.id === localId
        ? "DEIN SIEG!"
        : winner.name + " GEWINNT!"
      : "UNENTSCHIEDEN";
    $("resultText").textContent = winner
      ? `${FIGHTERS.find((f) => f.id === winner.fighterId).name} · ${winner.kills} K.O. · ${Math.round((winner.hp / winner.maxHp) * 100)}% Gesundheit`
      : "Alle Fighter sind K.O.";
    if (match.mode === "teams") {
      const winningTeam = TEAMS.find((t) => t.id === match.winnerTeamId);
      const members = match.players.filter(
        (p) => p.teamId === match.winnerTeamId,
      );
      $("winnerLabel").textContent = winningTeam
        ? me?.teamId === winningTeam.id
          ? "DEIN TEAM GEWINNT!"
          : `${winningTeam.name.toUpperCase()} GEWINNT!`
        : "UNENTSCHIEDEN";
      $("resultText").textContent = winningTeam
        ? `${winningTeam.name} · ${members.filter((p) => p.hp > 0).length} stehen noch · ${members.reduce((sum, p) => sum + p.kills, 0)} K.O.`
        : "Kein Team steht mehr.";
    }
    refreshModeControls();
    $("result").hidden = false;
    $("touchControls").hidden = true;
    $("playerHud").hidden = true;
    $("rematchBtn").disabled = !!room && room.hostId !== localId;
    $("rematchBtn").innerHTML =
      room && room.hostId !== localId
        ? "WARTE AUF HOST"
        : "NOCH EINE RUNDE <span>↗</span>";
    tone(600, 0.5, "triangle");
    clearInput();
  }
  lastPhase = match.phase;
  for (const effect of match.effects) {
    if (!seenEffects.has(effect.id)) {
      seenEffects.add(effect.id);
      if (effect.type === "special")
        specialSound(effect.specialId || effect.fighterId);
      if (["hit", "ko"].includes(effect.type))
        tone(
          effect.type === "special" ? 110 : effect.type === "ko" ? 60 : 200,
          effect.type === "ko" ? 0.2 : 0.07,
          "sawtooth",
          0.025,
        );
    }
  }
}
function send(data) {
  if (data.type === "input" && socket?.bufferedAmount > 4096) return;
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
}
let retry = 0, retryTimer, stopping = false;
function connect() {
  if (stopping || !party) return;
  clearTimeout(retryTimer);
  const ws = new WebSocket("ws://" + location.host + "/socket/dagebaem");
  socket = ws;
  const timeout = setTimeout(() => ws.close(), 7500);
  ws.onmessage = ({ data }) => {
    if (socket !== ws) return;
    const msg = JSON.parse(data);
    if (msg.type === "welcome") {
      localId = msg.id;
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
    } else if (msg.type === "state") {
      if (!match || !online || (match.phase === "finished" && msg.state.phase !== "finished")) begin(msg.state);
      else match = msg.state;
    } else if (msg.type === "error") {
      toast(msg.message);
    }
  };
  ws.onclose = ({ code }) => {
    clearTimeout(timeout);
    if (socket !== ws || stopping) return;
    clearInput();
    online = false;
    $("playBtn").disabled = $("rematchBtn").disabled = true;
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
    document.body.classList.add("room-mode");
    $("roomInfo").hidden = false;
    const max = room.mode === "teams" && room.teamSize === 3 ? 6 : 8;
    const bots = room.players.filter(p => p.bot).length;
    $("roomStatus").textContent = room.seats.length + " / " + max + " Plätze · " + bots +
      " Bots" + (room.spectators ? " · " + room.spectators + " schauen zu" : "");
    $("roomPlayers").replaceChildren(
      ...room.players.map((p) => {
        const el = document.createElement("div");
        el.className = "room-player";
        const label = document.createElement("span");
        label.textContent = p.name + (p.id === localId ? " (Du)" : "");
        const role = document.createElement("small");
        role.textContent = p.bot
          ? "BOT"
          : p.offline ? "OFFLINE" : p.id === room.hostId
            ? "HOST"
            : "BEREIT";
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
        return el;
      }),
    );
    $("playBtn").disabled =
      room.hostId !== localId || (!!match && match.phase !== "finished");
    $("playBtn").innerHTML =
      room.hostId !== localId
        ? watching ? "ZUSCHAUER" : "WARTE AUF HOST"
        : match && match.phase !== "finished" ? "KAMPF LÄUFT" : "KAMPF STARTEN <span>↗</span>";
    $("startNote").textContent =
      room.hostId === localId
        ? "DU STARTEST DEN KAMPF FÜR ALLE"
        : watching ? "DU RÜCKST BEIM NÄCHSTEN FREIEN PLATZ NACH" : "DEIN HOST STARTET DEN KAMPF";
    setSize(room.size, false);
    document.querySelectorAll(".fighter-card").forEach(b => b.disabled = watching || (!!match && match.phase !== "finished"));
    document
      .querySelectorAll("[data-size],[data-count]")
      .forEach(
        (b) =>
          (b.disabled =
            room.hostId !== localId || (!!match && match.phase !== "finished")),
      );
    $("rematchBtn").disabled = room.hostId !== localId;
    $("rematchBtn").innerHTML =
      room.hostId !== localId
        ? "WARTE AUF HOST"
        : "NOCH EINE RUNDE <span>↗</span>";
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
  $("arena").scrollIntoView({ behavior: "instant", block: "start" });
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
  specialSound(selected);
};
function frame(timestamp) {
  const seconds = timestamp / 1000;
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0.016);
  lastTime = timestamp;
  if (online && match?.phase === "fight" && !watching && seconds - lastSend > 1 / 30) {
    send({ type: "input", ...input() });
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
      time: seconds,
      localId,
      preview: !match,
    });
  }
  updateHud();
  requestAnimationFrame(frame);
}
selectFighter("mcgregor");
setSize("medium", false);
setCount(4, false);
requestAnimationFrame(frame);
connect();
