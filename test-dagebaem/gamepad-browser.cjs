// Playwright and local Chrome. Optionally pass runtime/LANcade.exe.
const readyAll = require("../tests/ready-all.cjs");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { resolve } = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");
const assert = require("node:assert/strict");
const exe = process.argv[2] && resolve(process.argv[2]);
const server = spawn(exe || process.execPath, exe ? ["--test"] :
  [resolve(__dirname, "../app/server.mjs"), "--test"], { windowsHide: true });
const messages = [], errors = [];
let browser, log = "";
server.stdout.on("data", data => log += data);
server.stderr.on("data", data => errors.push(String(data)));
async function until(check, label) {
  for (let i = 0; i < 160; i++) {
    if (errors.length) throw Error(errors.join("\n"));
    const result = check();
    if (result) return result;
    await sleep(50);
  }
  throw Error("Timeout " + label + " " + JSON.stringify(messages.slice(-2)));
}
async function checkSpectator(url) {
  const viewer = await browser.newPage();
  viewer.setDefaultTimeout(7500);
  const sent = [];
  viewer.on("pageerror", e => errors.push(e.message));
  viewer.on("websocket", ws => {
    if (ws.url().endsWith("/socket/dagebaem"))
      ws.on("framesent", frame => sent.push(JSON.parse(frame.payload).type));
  });
  await viewer.goto(url.replace("127.0.0.1", "localhost"));
  await viewer.fill("#nick", "Tribüne");
  await viewer.click("#saveName");
  await viewer.click("[data-game=dagebaem] .enter");
  const game = viewer.frameLocator("iframe");
  await game.locator("#aliveLabel").filter({ hasText: "DU SCHAUST ZU" }).waitFor();
  await viewer.click("#gameKeys");
  await viewer.click("#keyGamepad");
  await viewer.click('[data-layout="dagebaemWatch"]');
  for (const [action, code] of [["help", 5], ["close", 10], ["sound", 9], ["fullscreen", 4], ["leave", 11]]) {
    await viewer.click(`#keyRows [data-action="${action}"] [data-slot="0"]`);
    await viewer.selectOption("#keyNote select", "Pad" + code);
  }
  await viewer.click("#keyDone");
  const canvas = game.locator("#gameCanvas");
  await canvas.evaluate(() => {
    // Test dispatch independently of browser fullscreen activation policies.
    parent.PARTY.toggleFullscreen = async () => {
      document.getElementById("stage").dataset.fullscreenRequested = "yes";
    };
    Object.defineProperty(navigator, "getGamepads", { value: () => [window.pad] });
  });
  async function press(i) {
    await canvas.evaluate(async (_, i) => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      window.pad = { connected: true, axes: [0, 0],
        buttons: Array.from({ length: 17 }, (_, n) => ({ pressed: n === i })) };
      await frame();
      await frame();
      window.pad.buttons[i].pressed = false;
      await frame();
      await frame();
    }, i);
  }
  await press(2);
  assert(!await game.locator("#helpDialog").isVisible());
  await press(5);
  await game.locator("#helpDialog[open]").waitFor();
  assert.equal(await game.locator("#padHelpClose").textContent(), "L3");
  await press(10);
  await game.locator("#helpDialog").waitFor({ state: "hidden" });
  await press(9);
  await game.locator('#soundBtn[aria-label="Sound einschalten"]').waitFor();
  await press(9);
  await game.locator('#soundBtn[aria-label="Sound ausschalten"]').waitFor();
  await press(4);
  await game.locator('[data-fullscreen-requested="yes"]').waitFor();
  assert.match(await game.locator("#padWatch").textContent(), /RB Hilfe/);
  await press(11);
  await viewer.locator("#confirm[open]").waitFor();
  assert.deepEqual(sent, [], "spectators must not send game commands");
  await viewer.click("#accept");
  await viewer.locator("#home:visible").waitFor();
  await viewer.close();
}
async function run() {
  const url = await until(() => log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0], "server");
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7500);
  page.on("pageerror", e => errors.push(e.message));
  page.on("websocket", ws => {
    if (ws.url().endsWith("/socket/dagebaem"))
      ws.on("framesent", frame => messages.push(JSON.parse(frame.payload)));
  });
  await page.goto(url);
  await page.click("#profile");
  await page.fill("#nick", "Pad");
  await page.click("#saveName");
  const slot = (action, i = 0) => page.locator(`#keyRows [data-action="${action}"] [data-slot="${i}"]`);
  const choose = async (action, i, code) => {
    await slot(action, i).click();
    await page.selectOption("#keyNote select", code);
  };
  await page.click("#lobbyKeys");
  await page.click('#keyGames [data-bind="dagebaem"]');
  await page.click("#keyGamepad");
  assert.equal(await page.locator("#keyRows [data-action]").count(), 9);
  await choose("special", 1, "Pad38");
  const phase = name => page.click(`#keyPadPhase [data-layout="dagebaem${name}"]`);
  await phase("Menu");
  assert.equal(await page.locator("#keyRows [data-action]").count(), 12);
  await choose("right", 1, "Pad37");
  await choose("help", 0, "Pad3");
  assert.equal(await slot("preview").textContent(), "X");
  await choose("close", 0, "Pad10");
  await choose("start", 0, "Pad0");
  await phase("Report");
  assert.equal(await page.locator("#keyRows [data-action]").count(), 6);
  await choose("details", 0, "Pad0");
  assert.equal(await slot("nextAward").textContent(), "X");
  await choose("reportBack", 0, "Pad10");
  await choose("skipReport", 0, "Pad3");
  await choose("again", 1, "Pad38");
  for (const [width, height] of [[320, 600], [844, 390], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    assert(await page.evaluate(() => {
      const box = document.getElementById("keySettings");
      const phases = document.getElementById("keyPadPhase");
      const rows = document.getElementById("keyRows");
      return box.scrollWidth <= box.clientWidth + 1 && phases.scrollWidth <= phases.clientWidth + 1 &&
        rows.clientHeight >= 80 && rows.scrollWidth <= rows.clientWidth + 1;
    }), "gamepad settings layout " + width);
  }
  await phase("");
  assert.equal(await slot("special", 1).textContent(), "RS ↑");
  assert.equal(await slot("jump").textContent(), "A");
  await page.click("#keyDone");
  await page.reload();
  await page.waitForFunction(() => PARTY.keys.padLabel("dagebaem", "special") === "Y / RS ↑");
  await page.click("[data-game=dagebaem] .enter");
  const game = page.frameLocator("iframe");
  await game.locator("#playBtn:enabled").waitFor();
  const canvas = game.locator("#gameCanvas");
  await canvas.evaluate(() => {
    Object.defineProperty(parent.navigator, "getGamepads", { value: () => [window.pad] });
    Object.defineProperty(navigator, "getGamepads", { value: () => {
      if (window.blockPad) throw new DOMException("blocked", "SecurityError");
      return [null, { connected: true, axes: [0, 0], buttons: [] }, window.pad];
    } });
  });
  async function pad(buttons = [], axes = [0, 0]) {
    await canvas.evaluate((_, [buttons, axes]) => {
      window.pad = buttons && { connected: true, axes,
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i) })) };
    }, [buttons, axes]);
  }
  await pad([], [0, 0, 0.9, 0]);
  await until(() => messages.some(m => m.type === "select" && m.fighterId === "khabib"), "fighter");
  await game.locator('[aria-controls="room-page-help"]').click();
  await game.locator('details[data-topic="play"] > summary').click();
  await game.locator("#padSetup").waitFor();
  async function press(button, target) {
    await pad([button]);
    await game.locator(target).waitFor({ state: "attached" });
    await pad();
    await canvas.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
  assert.match(await game.locator("#padFighter").textContent(), /Y Hilfe/);
  await press(3, "#helpDialog[open]");
  assert.equal(await game.locator("#padHelpClose").textContent(), "L3");
  assert.equal(await game.locator('#helpDialog [data-bind="special"] + small').textContent(), "Gamepad · Y / RS ↑");
  await press(10, "#helpDialog:not([open])");
  await game.locator('[aria-controls="room-page-0"]').click();
  await press(5, '[data-mode="2"].selected');
  await press(7, '[data-size="large"].selected');
  await press(12, '[data-count="6"].selected');
  await press(13, '[data-count="4"].selected');
  await press(4, '[data-mode="ffa"].selected');
  const guest = await browser.newPage();
  guest.setDefaultTimeout(7500);
  await guest.goto(url.replace("127.0.0.1", "localhost"));
  await guest.fill("#nick", "Gast");
  await guest.click("#saveName");
  await guest.click("[data-game=dagebaem] .enter");
  // The participant list can be in an inactive room tab.
  await game.locator(".room-player").filter({ hasText: "Gast" }).waitFor({ state: "attached" });
  await page.bringToFront();
  await press(13, '[data-count="4"].selected');
  await press(13, '[data-count="2"].selected');
  await readyAll(page, guest);
  await press(0, "#matchHud:not([hidden])");
  assert.equal(messages.filter(m => m.type === "select").length, 1);
  assert.equal(await game.locator("#normalReady [data-bind]").textContent(), "X");
  await pad([2], [0.6, 0]);
  const input = (test, label) => until(() => {
    const m = messages.at(-1);
    return m?.type === "input" && test(m);
  }, label);
  await input(m => m.normal && Math.abs(m.x - 0.5) < 0.001, "analog");
  await pad([12, 14, 1], [1, 0]);
  await input(m => m.area && m.x === -1 && m.y === -1, "d-pad");
  for (const [i, action] of [[0, "jump"], [3, "special"], [4, "crouch"], [6, "crouch"]]) {
    await pad([i], [0.1, -0.1]);
    await input(m => m[action] && !m.x && !m.y, action);
    await pad();
    await input(m => !m[action], "release");
  }
  await pad([2]);
  await input(m => m.normal, "attack");
  await page.click("#gameKeys");
  await input(m => !m.normal, "blur");
  await page.click("#keyDone");
  await page.waitForTimeout(200);
  assert(!messages.at(-1).normal);
  await pad();
  await page.waitForTimeout(100);
  await pad([2]);
  await input(m => m.normal, "resume");
  await pad([], [0, 0, 0, -0.9]);
  await input(m => m.special && !m.normal && !m.y, "second binding");
  await pad();
  await input(m => !m.special, "release stick");
  await page.click("#gameKeys");
  await page.click("#keyGamepad");
  await slot("normal").click();
  await pad([0]);
  await page.locator("#keyNote select").waitFor({ state: "detached" });
  assert.equal(await slot("normal").textContent(), "A");
  assert.equal(await slot("jump").textContent(), "X");
  await pad();
  await choose("special", 1, "remove");
  await slot("right", 1).click();
  await pad([], [0, 0, 0.95, 0]);
  await page.locator("#keyNote select").waitFor({ state: "detached" });
  assert.equal(await slot("right", 1).textContent(), "RS →");
  await page.click("#keyDone");
  await page.waitForTimeout(150);
  assert(!messages.at(-1).x, "captured stick must stay neutral until released");
  await pad();
  await page.waitForTimeout(100);
  await pad([0], [0, 0, 0.6, 0]);
  await input(m => m.normal && !m.jump && Math.abs(m.x - 0.5) < 0.001, "live layout");
  assert.equal(await game.locator("#normalReady [data-bind]").textContent(), "A");
  await pad([2], [1, 0, 0, -1]);
  await input(m => !m.normal && m.jump && !m.x && !m.special, "swapped and removed bindings");
  await pad();
  await page.click("#gameKeys");
  await page.click("#keyGamepad");
  await page.click("#keyReset");
  assert.equal(await slot("normal").textContent(), "X");
  assert.equal(await slot("right", 1).textContent(), "LS →");
  await phase("Menu");
  assert.equal(await slot("start").textContent(), "A");
  await phase("Report");
  assert.equal(await slot("again", 1).textContent(), "RS ↑");
  await page.click("#keyDone");
  await page.waitForTimeout(100);
  await pad([2]);
  await input(m => m.normal && !m.jump, "default layout restored");
  await pad(null);
  await input(m => !m.normal, "disconnect");
  await canvas.evaluate(() => window.blockPad = true);
  await page.keyboard.down("j");
  await input(m => m.normal, "keyboard fallback");
  assert.equal(await game.locator("#normalReady [data-bind]").textContent(), "J");
  await page.keyboard.up("j");
  await canvas.evaluate(() => window.blockPad = false);
  await checkSpectator(url);
  await guest.click("#back");
  await guest.click("#accept");
  await page.bringToFront();
  await game.locator("#skipReport").waitFor();
  await press(3, "#skipReport[hidden]");
  await until(() => messages.some(m => m.type === "skipReport"), "skip places");
  await game.locator("#again").waitFor();
  assert.equal(await game.locator("#details").getAttribute("data-pad"), "A");
  await press(0, "#statistics[open]");
  await press(10, "#statistics:not([open])");
  await press(10, "#result[hidden]");
  assert(messages.some(m => m.type === "lobby"));
  await game.locator("#playBtn").waitFor();
  await game.locator(".room-player-keys").click();
  await page.click("#keyGamepad");
  await phase("Menu");
  await page.click("#keyReset");
  assert.equal(await slot("start").textContent(), "Start");
  await phase("Report");
  assert.equal(await slot("details").textContent(), "A");
  await page.click("#keyReset");
  assert.equal(await slot("details").textContent(), "X");
  await page.click("#keyDone");
  await page.waitForTimeout(100);
  await press(2, "#helpDialog[open]");
  await press(1, "#helpDialog:not([open])");
  assert.deepEqual(errors, []);
  console.log("PASS Dagestan Octagon gamepad profile, capture, swap, sticks, reset, fight, focus, spectator and results");
}
run().catch(e => { console.error(e); process.exitCode = 1; })
  .finally(async () => { await browser?.close(); server.kill(); });
