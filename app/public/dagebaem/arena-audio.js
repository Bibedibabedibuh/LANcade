import { playCue, playSpecialSound } from "./effects-audio.js";

// Original eight-bar groove. Schedule against the audio clock so rendering and
// network jitter don't change the tempo. Each step is a sixteenth at 132 BPM.
function startMusic(ctx, bus) {
  const step = 60 / 132 / 4;
  const roots = [38, 38, 41, 36, 38, 43, 34, 36];
  const riffs = [
    [0, null, 0, 7, null, 0, null, 12, 0, null, 3, null, 7, null, 0, null],
    [0, null, 12, null, 0, 0, null, 7, null, 3, 0, null, 7, 5, null, 3],
  ];
  let next = ctx.currentTime + .025, index = 0;
  function synth(note, when, length, level, wave) {
    const osc = ctx.createOscillator(), envelope = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(level, when + .009);
    envelope.gain.exponentialRampToValueAtTime(.0001, when + length);
    osc.connect(envelope).connect(bus);
    osc.start(when);
    osc.stop(when + length);
  }
  function schedule() {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (next < now) next = now + .01;
    while (next < now + .12) {
      const bar = Math.floor(index / 16) % 8, i = index % 16;
      const root = roots[bar], note = riffs[bar % 2][i];
      if (i === 0 || i === 6 || i === 8 || i === (bar % 2 ? 15 : 11))
        playCue(ctx, "kick", .46, bus, next);
      if (i === 4 || i === 12 || (bar === 7 && i === 14))
        playCue(ctx, "snare", .39, bus, next);
      if (i % 2 === 0 || bar === 7) playCue(ctx, "hat", i % 4 === 2 ? .5 : .25, bus, next);
      if (note !== null) synth(root + note, next, step * 1.9, .145, "triangle");
      if (bar >= 4 && [2, 7, 10, 14].includes(i)) {
        synth(root + 24 + (i === 7 ? 7 : i === 10 ? 3 : 0), next, step * 2.5, .024, "square");
      }
      next += step;
      index++;
    }
  }
  schedule();
  const timer = setInterval(schedule, 45);
  return () => clearInterval(timer);
}

export function arenaAudio() {
  const key = "lancade.dagebaem.audio";
  let muted = false, effects = 75, music = 40;
  try {
    const saved = JSON.parse(localStorage.getItem(key)) || {};
    muted = typeof saved.muted === "boolean" ? saved.muted : localStorage.getItem("lancade.lobby.muted") === "1";
    if (Number.isFinite(saved.effects)) effects = Math.max(0, Math.min(100, saved.effects));
    if (Number.isFinite(saved.music)) music = Math.max(0, Math.min(100, saved.music));
  } catch {}

  let ctx, fx, track, stopMusic, phase = "", countdown = 0, lastId = 0;
  const lastPlayed = new Map();
  const sound = document.getElementById("soundBtn");
  const toggle = document.getElementById("mixToggle");
  const fxLevel = document.getElementById("fxLevel");
  const musicLevel = document.getElementById("musicLevel");
  fxLevel.value = effects;
  musicLevel.value = music;

  function mix() {
    if (!ctx) return;
    const active = !muted && !document.hidden && ctx.state === "running";
    const playing = active && phase === "fight" && music > 0;
    fx.gain.setTargetAtTime(active ? effects / 100 : 0, ctx.currentTime, .005);
    track.gain.setTargetAtTime(playing ? music / 100 : 0, ctx.currentTime, .015);
    if (playing && !stopMusic) stopMusic = startMusic(ctx, track);
    if (!playing && stopMusic) {
      stopMusic();
      stopMusic = null;
    }
  }
  function unlock() {
    if (muted || document.hidden || ctx?.state === "running") return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        fx = ctx.createGain();
        track = ctx.createGain();
        fx.gain.value = track.gain.value = 0;
        if(globalThis.LANcadeAudio?.effects!==false)fx.connect(ctx.destination);
        if(globalThis.LANcadeAudio?.music!==false)track.connect(ctx.destination);
        ctx.onstatechange = mix;
        mix();
      }
      if (ctx.state !== "running") ctx.resume().catch(() => {});
    } catch { /* Audio may be disabled by the browser. */ }
  }
  function cue(type, fighter) {
    if (muted || !effects || document.hidden || ctx?.state !== "running") return;
    if (type === "special") playSpecialSound(ctx, fighter, .22, fx);
    else playCue(ctx, type, type === "normal" || type === "area" ? .16 : .32, fx);
  }
  function refresh() {
    sound.querySelector("span").hidden = !muted;
    sound.title = muted ? "Sound einschalten" : "Sound ausschalten";
    sound.setAttribute("aria-label", sound.title);
    sound.setAttribute("aria-pressed", String(!muted));
    toggle.textContent = sound.title;
    mix();
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify({ muted, effects, music })); } catch {}
    unlock();
    refresh();
  }
  sound.onclick = toggle.onclick = () => {
    muted = !muted;
    save();
    cue("select");
  };
  fxLevel.oninput = musicLevel.oninput = () => {
    effects = fxLevel.valueAsNumber;
    music = musicLevel.valueAsNumber;
    save();
  };
  fxLevel.onchange = () => cue("hit");
  refresh();
  for (const event of ["pointerdown", "keydown", "touchend"])
    window.addEventListener(event, unlock, { capture: true, passive: true });
  document.addEventListener("visibilitychange", mix);
  window.addEventListener("pagehide", () => {
    reset();
    ctx?.suspend().catch(() => {});
  });
  if (navigator.userActivation?.hasBeenActive) unlock();

  function reset() {
    phase = "";
    countdown = lastId = 0;
    lastPlayed.clear();
    mix();
  }
  function update(state) {
    if (phase !== state.phase) {
      const previous = phase;
      phase = state.phase;
      unlock();
      mix();
      if (phase === "fight" && previous === "countdown") cue("gong");
      if (phase === "finished") {
        document.getElementById("soundPanel").hidePopover?.();
        if (previous === "fight") cue(state.simultaneousKO ? "doubleKO" : "finish");
      }
    }
    if (phase === "countdown" && countdown !== Math.ceil(state.countdown)) {
      countdown = Math.ceil(state.countdown);
      cue("countdown");
    }
    // Effects persist in multiple snapshots. A crowd hit should sound like
    // one impact, and unmuting must never replay events from earlier frames.
    for (const effect of state.effects) {
      if (effect.id <= lastId) continue;
      lastId = effect.id;
      if (effect.age > .2 || effect.type === "text") continue;
      const now = performance.now(), kind = effect.type;
      if (state.simultaneousKO && kind === "ko") continue;
      if (now - (lastPlayed.get(kind) ?? -Infinity) < 55) continue;
      lastPlayed.set(kind, now);
      cue(kind, effect.specialId || effect.fighterId);
    }
  }
  return { cue, reset, update };
}
