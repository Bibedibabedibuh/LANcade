// Short, original arcade effects synthesized entirely with Web Audio.
// The caller owns the AudioContext and its mute / user-gesture lifecycle.
const noiseBuffers = new WeakMap();
const IDS = new Set([
  "mcgregor",
  "khabib",
  "bear",
  "paddy",
  "bruce",
  "terminator",
  "karate",
  "chuck",
]);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function noiseBuffer(ctx) {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 1.2),
      ctx.sampleRate,
    );
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

/** Play one fighter's special. Returns false for unknown IDs or unavailable audio. */
export function playSpecialSound(audioCtx, id, volume = 0.18, output = audioCtx?.destination) {
  if (!audioCtx || audioCtx.state === "closed" || !IDS.has(id)) return false;
  const loudness = clamp(
    Number.isFinite(Number(volume)) ? Number(volume) : 0.18,
    0,
    1,
  );
  if (!loudness) return false;
  return playCue(audioCtx, id, loudness, output);
}

export function playCue(audioCtx, id, loudness, output, start = audioCtx.currentTime + 0.006) {
  const master = audioCtx.createGain();
  // Leave ample headroom when normal attacks or other players overlap this cue.
  master.gain.value = loudness * 0.58;
  master.connect(output);
  let active = 0;

  function voice(
    source,
    {
      at = 0,
      duration = 0.25,
      peak = 0.35,
      attack = 0.007,
      filter = 1800,
      filterEnd,
      type = "lowpass",
      q = 0.6,
    } = {},
  ) {
    const gain = audioCtx.createGain();
    const eq = audioCtx.createBiquadFilter();
    const t = start + at;
    const end = t + duration;
    eq.type = type;
    eq.Q.value = q;
    eq.frequency.setValueAtTime(clamp(filter, 35, 12000), t);
    if (filterEnd)
      eq.frequency.exponentialRampToValueAtTime(
        clamp(filterEnd, 35, 12000),
        end,
      );
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(
      clamp(peak, 0.001, 0.65),
      t + Math.min(attack, duration * 0.35),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    source.connect(eq);
    eq.connect(gain);
    gain.connect(master);
    active++;
    source.onended = () => {
      source.disconnect();
      eq.disconnect();
      gain.disconnect();
      if (--active === 0) master.disconnect();
    };
    source.start(t);
    source.stop(end + 0.025);
    return { source, t, end };
  }

  function tone(frequency, endFrequency, opts = {}) {
    const oscillator = audioCtx.createOscillator();
    oscillator.type = opts.wave || "sine";
    const t = start + (opts.at || 0);
    oscillator.frequency.setValueAtTime(clamp(frequency, 25, 8000), t);
    if (endFrequency)
      oscillator.frequency.exponentialRampToValueAtTime(
        clamp(endFrequency, 25, 8000),
        t + (opts.duration || 0.25),
      );
    if (opts.detune) oscillator.detune.value = opts.detune;
    return voice(oscillator, opts);
  }

  function noise(opts) {
    const source = audioCtx.createBufferSource();
    source.buffer = noiseBuffer(audioCtx);
    source.loop = true;
    return voice(source, opts);
  }

  switch (id) {
    case "select":
      tone(540, 330, { duration: .09, wave: "triangle" });
      break;
    case "countdown":
      tone(510, 490, { duration: .17, peak: .5, wave: "triangle" });
      tone(1020, 980, { duration: .07, peak: .19 });
      break;
    case "doubleKO":
      // One shared ending, even when several fighters go down together.
      for (const at of [0, .095]) {
        noise({ at, duration: .075, filter: 4200, filterEnd: 480, peak: .48 });
        tone(206, 47, { at, duration: .12, attack: .003, peak: .55, wave: "triangle" });
      }
      playCue(audioCtx, "gong", loudness, output, start + .21);
      break;
    case "gong":
    case "finish":
      // Inharmonic partials and a short striker transient for the ring bell.
      for (const at of id === "finish" ? [0, .23, .46] : [0]) {
        noise({ at, duration: .055, filter: 4300, peak: .28 });
        for (const [hz, peak, duration] of [[733,.38,1.1],[1106,.21,.78],[1750,.18,.52],[3010,.11,.26]])
          tone(hz, hz * .995, { at, peak, duration, attack: .002, filter: 5200 });
      }
      break;
    case "normal":
    case "area":
      noise({ duration: id === "area" ? .36 : .15, attack: .04,
        type: "bandpass", filter: 480, filterEnd: 3600, peak: .48 });
      break;
    case "hit":
    case "ko":
      noise({ duration: .11, attack: .002, filter: 4600, filterEnd: 480, peak: .59 });
      tone(206, 47, { duration: .18, attack: .003, peak: .64, wave: "triangle" });
      if (id === "ko") {
        tone(115, 32, { duration: .62, peak: .62 });
        noise({ at: .13, duration: .48, filter: 1100, filterEnd: 170, peak: .51 });
      }
      break;
    case "block":
      noise({ duration: .14, attack: .002, type: "highpass", filter: 2600, peak: .32 });
      tone(845, 555, { duration: .11, wave: "triangle", peak: .42 });
      tone(1699, 1440, { duration: .08, peak: .19 });
      break;
    case "kick":
      tone(160, 43, { duration: .22, attack: .002, peak: .64 });
      break;
    case "snare":
      noise({ duration: .18, type: "bandpass", filter: 2600, filterEnd: 1350, peak: .48 });
      tone(218, 145, { duration: .115, peak: .24 });
      break;
    case "hat":
      noise({ type: "highpass", filter: 7200, duration: .065, peak: .17, attack: .002 });
      break;
    case "mcgregor":
      // A sharp glove transient, heavy low punch, then a cheeky golden sparkle.
      noise({ duration: 0.11, peak: 0.5, filter: 2200, filterEnd: 360 });
      tone(155, 42, { duration: 0.3, peak: 0.62, filter: 500 });
      tone(1320, 1980, {
        at: 0.075,
        duration: 0.15,
        peak: 0.13,
        wave: "triangle",
        filter: 3500,
      });
      break;
    case "khabib":
      // Low mat impact with three diminishing floor-rumble pulses.
      noise({ duration: 0.55, peak: 0.6, filter: 650, filterEnd: 85 });
      tone(105, 30, { duration: 0.65, peak: 0.6, filter: 280 });
      [0.09, 0.18, 0.3].forEach((at, i) =>
        tone(70 - i * 8, 28, {
          at,
          duration: 0.18,
          peak: 0.22 - i * 0.045,
          filter: 180,
        }),
      );
      break;
    case "bear":
      // Layered rough bass and filtered breath, without a recorded voice.
      tone(92, 48, {
        duration: 0.8,
        attack: 0.055,
        peak: 0.3,
        wave: "sawtooth",
        filter: 470,
        filterEnd: 190,
      });
      tone(97, 52, {
        at: 0.012,
        duration: 0.79,
        attack: 0.06,
        peak: 0.25,
        wave: "sawtooth",
        filter: 380,
        detune: -12,
      });
      tone(47, 31, { duration: 0.82, attack: 0.04, peak: 0.36, filter: 160 });
      noise({
        duration: 0.78,
        attack: 0.075,
        peak: 0.32,
        filter: 920,
        filterEnd: 240,
        type: "bandpass",
        q: 1.1,
      });
      break;
    case "paddy":
      // Bouncy four-note chip fanfare and a soft confetti hiss.
      [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) =>
        tone(hz, hz * 1.006, {
          at: i * 0.085,
          duration: 0.19,
          attack: 0.004,
          peak: 0.22,
          wave: "square",
          filter: 2100,
        }),
      );
      noise({
        at: 0.12,
        duration: 0.3,
        peak: 0.1,
        filter: 3400,
        filterEnd: 1300,
        type: "highpass",
      });
      break;
    case "bruce":
      // Three tightly spaced whip-like passes.
      [0, 0.095, 0.19].forEach((at, i) => {
        noise({
          at,
          duration: 0.14,
          attack: 0.018,
          peak: 0.34 + i * 0.04,
          filter: 1200 + i * 800,
          filterEnd: 300,
          type: "bandpass",
          q: 1.5,
        });
        tone(410 + i * 140, 110, {
          at,
          duration: 0.12,
          peak: 0.1,
          wave: "triangle",
          filter: 1800,
        });
      });
      tone(145, 45, { at: 0.28, duration: 0.18, peak: 0.38, filter: 400 });
      break;
    case "terminator":
      // Target lock bleeps followed by a descending electronic laser.
      [0, 0.065].forEach((at) =>
        tone(1175, 1175, {
          at,
          duration: 0.045,
          peak: 0.11,
          wave: "square",
          filter: 2300,
        }),
      );
      tone(1900, 105, {
        at: 0.1,
        duration: 0.42,
        peak: 0.35,
        wave: "sawtooth",
        filter: 2800,
        filterEnd: 380,
      });
      tone(950, 65, {
        at: 0.105,
        duration: 0.43,
        peak: 0.23,
        wave: "triangle",
        filter: 1800,
      });
      noise({
        at: 0.1,
        duration: 0.15,
        peak: 0.13,
        filter: 2800,
        filterEnd: 650,
      });
      break;
    case "karate":
      // Air rising into a bright, restrained crane-kick chime.
      noise({
        duration: 0.4,
        attack: 0.065,
        peak: 0.28,
        filter: 450,
        filterEnd: 2500,
        type: "bandpass",
        q: 0.8,
      });
      tone(380, 1140, {
        duration: 0.36,
        attack: 0.025,
        peak: 0.16,
        wave: "sine",
        filter: 2400,
      });
      tone(1174.66, 1174.66, {
        at: 0.26,
        duration: 0.45,
        peak: 0.16,
        wave: "sine",
        filter: 3500,
      });
      tone(1760, 1760, {
        at: 0.28,
        duration: 0.32,
        peak: 0.06,
        wave: "sine",
        filter: 4000,
      });
      break;
    case "chuck":
      // A western-style pluck, two rotating swishes and a solid final kick.
      tone(196, 190, {
        duration: 0.23,
        peak: 0.3,
        wave: "triangle",
        filter: 1600,
      });
      tone(392, 380, {
        at: 0.004,
        duration: 0.14,
        peak: 0.11,
        wave: "sawtooth",
        filter: 1200,
      });
      [0.12, 0.28].forEach((at) =>
        noise({
          at,
          duration: 0.25,
          attack: 0.035,
          peak: 0.3,
          filter: 750,
          filterEnd: 2000,
          type: "bandpass",
          q: 1.2,
        }),
      );
      tone(130, 38, { at: 0.43, duration: 0.27, peak: 0.5, filter: 480 });
      noise({
        at: 0.43,
        duration: 0.16,
        peak: 0.25,
        filter: 1200,
        filterEnd: 250,
      });
      break;
  }
  if (!active) master.disconnect();
  return active > 0;
}
