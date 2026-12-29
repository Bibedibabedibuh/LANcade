// Headless Chrome, local source or packaged EXE. Inspect PCM inside the game
// frame without recording the system output or touching the system volume.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");
const readyAll = require("../tests/ready-all.cjs");
const exe = process.argv[2] && resolve(process.argv[2]);
const server = spawn(exe || process.execPath, exe ? ["--test"] :
  [resolve(__dirname, "../app/server.mjs"), "--test"], { windowsHide: true });
let browser;
const errors = [];
async function run() {
  const url = await new Promise((ok, fail) => {
    let log = "";
    const timer = setTimeout(() => fail(Error(log || "No server")), 15000);
    server.on("error", fail);
    server.stderr.on("data", data => log += data);
    server.once("exit", () => { clearTimeout(timer); fail(Error(log || "Server stopped")); });
    server.stdout.on("data", data => {
      log += data;
      const url = log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
      if (url) { clearTimeout(timer); ok(url); }
    });
  });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7500);
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => {
    if (window === top) return;
    const connect = AudioNode.prototype.connect;
    // The shared lobby score has its own context. Meter the arena's two buses together.
    const outputs = new Map();
    window.channels = [];
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination && this.context instanceof AudioContext) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 4096;
        connect.call(this, meter);
        if (!outputs.has(this.context)) outputs.set(this.context, []);
        const meters = outputs.get(this.context);
        meters.push(meter);
        if (meters.length === 2) window.channels = meters;
      }
      return connect.call(this, dest, ...args);
    };
  });
  await page.goto(url);
  await page.click("[data-game=dagebaem] .enter");
  const game = page.frameLocator("iframe"), canvas = game.locator("#gameCanvas");
  await game.locator("#playBtn:enabled").waitFor();
  const amplitudes = await canvas.evaluate(async () => {
    const { playCue, playSpecialSound } = await import("./effects-audio.js");
    const peaks = {};
    for (const effect of ["countdown", "gong", "normal", "area", "hit", "block", "ko", "finish", "doubleKO", "bear"]) {
      const context = new OfflineAudioContext(1, 48000, 48000);
      if (effect === "bear") playSpecialSound(context, effect);
      else playCue(context, effect, .32, context.destination);
      const data = (await context.startRendering()).getChannelData(0);
      peaks[effect] = data.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
    }
    return peaks;
  });
  for (const [name, peak] of Object.entries(amplitudes))
    assert(peak > .001 && peak < 1, name + " peak " + peak);
  console.log("PASS audible cues, including block, KO, ring bell and special");
  const level = id => game.locator("#" + id);
  const setLevel = (id, value) => level(id).evaluate((el, value) => {
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  const peak = (frames = 16) => canvas.evaluate(async (_, frames) => {
    const data = new Float32Array(4096);
    const result = channels.map(() => 0);
    for (let i = 0; i < frames; i++) {
      for (const [index, meter] of channels.entries()) {
        meter.getFloatTimeDomainData(data);
        for (const sample of data) result[index] = Math.max(result[index], Math.abs(sample));
      }
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    return result;
  }, frames);
  await game.locator('.room-sound[aria-pressed="true"]').click();
  await game.locator('.room-sound[aria-pressed="false"]').waitFor();
  await readyAll(page);
  await level("playBtn").click();
  await level("countdown").waitFor();
  const count = await peak(52);
  assert(count[0] > .001 && count[1] === 0, "countdown " + count);
  await level("countdown").waitFor({ state: "hidden" });
  await level("fightMix").click();
  await level("fxLevel").waitFor();
  await setLevel("fxLevel", 60);
  await setLevel("musicLevel", 55);
  await game.locator('[popovertargetaction="hide"]').click();
  await level("fightMix").click();
  assert.equal(await level("fxLevel").inputValue(), "60");
  assert.equal(await level("musicLevel").inputValue(), "55");
  await setLevel("fxLevel", 0);
  await page.waitForTimeout(250);
  const fight = await peak();
  assert(fight[0] < .0001 && fight[1] > .001, "music only " + fight);
  await level("mixToggle").click();
  await page.waitForTimeout(340);
  assert((await peak()).every(n => n < .0001), "muted");
  await level("mixToggle").click();
  assert((await peak())[1] > .001, "unmute");
  await setLevel("musicLevel", 0);
  await page.waitForTimeout(340);
  assert((await peak()).every(n => n < .0001), "zero volume");
  await setLevel("fxLevel", 65);
  await level("mixToggle").click();
  await page.reload();
  await level("gameCanvas").waitFor();
  // The canvas exists before the game module restores the audio preferences.
  await game.locator("#soundBtn[aria-pressed]").waitFor({ state: "attached" });
  assert.equal(await level("soundBtn").getAttribute("aria-pressed"), "false");
  assert.equal(await level("fxLevel").inputValue(), "65");
  assert.equal(await level("musicLevel").inputValue(), "0");
  assert.deepEqual(errors, []);
  console.log("PASS live countdown, fight music, mute, separate levels and saved preferences");
}
run().catch(error => {
  console.error(error, errors);
  process.exitCode = 1;
}).finally(async () => {
  await browser?.close();
  server.kill();
});
