// Run with optional runtime/LANcade.exe. LONG_TEST=1 exercises 120 taps per seat.
const readyAll = require("../tests/ready-all.cjs");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");
const exe = process.argv[2] && resolve(process.argv[2]);
const tracing = process.env.TRACE_TEST === "1";
const args = exe ? [] : [resolve(__dirname, "../app/server.mjs")];
args.push("--test");
if (tracing) args.push("--dagebaem-trace");
const server = spawn(exe || process.execPath, args, { windowsHide: true });
const events = [];
require("node:readline").createInterface({ input: server.stdout }).on("line", line => {
  if (line.startsWith("DAGEBAEM ")) events.push(JSON.parse(line.slice(9)));
});
const count = process.env.LONG_TEST === "1" ? 120 : 6;
const errors = [];
let browser;
async function run() {
  const url = await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error("Server timeout")), 20000);
    server.on("error", fail);
    server.stderr.on("data", data => errors.push(String(data)));
    server.stdout.on("data", data => {
      const match = String(data).match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (match) { clearTimeout(timer); ok(match[0]); }
    });
  });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const host = await browser.newPage({ viewport: { width: 1200, height: 720 } });
  const guest = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const pages = [host, guest];
  const receipts = [[], []];
  let distance = Infinity;
  for (const [i, page] of pages.entries()) {
    page.on("pageerror", e => errors.push(e.message));
    page.on("websocket", ws => {
      if (!ws.url().endsWith("/socket/dagebaem")) return;
      ws.on("framereceived", ({ payload }) => {
        const msg = JSON.parse(payload);
        if (!i && msg.type === "state") {
          const [a, b] = msg.state.players;
          distance = Math.hypot(a.x - b.x, a.y - b.y);
        }
        if (msg.type === "strike") receipts[i].push(msg);
      });
    });
    await page.addInitScript(low => {
      if (window === top) {
        if (low) localStorage.setItem("lancade.language", "en");
        return;
      }
      const raf = requestAnimationFrame.bind(window);
      let last = -Infinity;
      window.draws = 0;
      window.requestAnimationFrame = fn => fn.name !== "frame" ? raf(fn) : raf(function next(t) {
        if (t - last < (low ? 47 : 14)) return raf(next);
        last = t;
        window.draws++;
        fn(t);
      });
    }, !!i);
    await page.goto(i ? url.replace("127.0.0.1", "localhost") : url);
    if (i) {
      await page.fill("#nick", "Mika");
      await page.click("#saveName");
    }
    await page.click("[data-game=dagebaem] .enter");
  }
  const game = host.frameLocator("iframe");
  await game.locator("#readyCount").filter({hasText: "/ 2"}).waitFor();
  await game.locator('[data-count="2"]').click();
  await readyAll(host, guest);
  await game.locator("#playBtn").click();
  await game.locator("#countdown").waitFor();
  await game.locator("#countdown").waitFor({ state: "hidden" });
  const probes = await Promise.all(pages.map(page =>
    page.frameLocator("iframe").locator("#gameCanvas").evaluate(async (_, count) => {
      const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
      const key = type => dispatchEvent(new KeyboardEvent(type, {code:"KeyJ", cancelable:true}));
      const result = document.getElementById("strikeResult");
      const button = document.getElementById("normalReady");
      const first = window.draws, start = performance.now();
      let lit = 0;
      let falseZero = false;
      const observe = new MutationObserver(() => {
        if (button.textContent.includes("0.0s")) falseZero = true;
      });
      observe.observe(button, { childList:true, subtree:true });
      const outcomes = [];
      for (let j = 0; j < count; j++) {
        await pause([2,10,19,29,39,45][j % 6]);
        key("keydown");
        if (button.classList.contains("pressed")) lit++;
        await pause(16);
        key("keyup");
        await pause(180);
        const box = result.getBoundingClientRect();
        outcomes.push(!result.hidden && box.width && box.left >= 0 && box.right <= innerWidth
          ? result.textContent : "missing");
        await pause(360);
      }
      // A short impulse cancelled before the next packet must never fire.
      key("keydown");
      key("keyup");
      dispatchEvent(new Event("blur"));
      await pause(500);
      observe.disconnect();
      return { lit, outcomes, falseZero, fps: Math.round((window.draws - first) * 1000 / (performance.now() - start)) };
    }, count)));
  for (const [i, {lit, outcomes, fps}] of probes.entries()) {
    assert.equal(lit, count);
    assert(!probes[i].falseZero, "cooldown must never read 0.0s while locked");
    assert.deepEqual(outcomes, Array(count).fill(i ? "Miss" : "Vorbei"));
    assert.equal(receipts[i].length, count);
    assert.equal(new Set(receipts[i].map(m => m.tick)).size, count);
    assert(receipts[i].every(m => m.damage === 0 && !m.hits && !m.blocks));
    console.log("PASS", fps, "fps,", count, "short taps, local indicator, private misses, blur");
  }
  const press = (page, code, type = "keydown") => page.frameLocator("iframe").locator("#gameCanvas")
    .evaluate((_, args) => dispatchEvent(new KeyboardEvent(args.type, {code:args.code})), {type, code});
  await press(guest, "ShiftLeft");
  await press(host, "KeyS");
  const deadline = Date.now() + 4000;
  while (distance > 68 && Date.now() < deadline) await host.waitForTimeout(20);
  await press(host, "KeyS", "keyup");
  assert(distance <= 68);
  for (const label of ["Geblockt · 5 LP", "Treffer · 18 LP"]) {
    await press(host, "KeyJ");
    await press(host, "KeyJ", "keyup");
    await game.locator("#strikeResult").filter({hasText:label}).waitFor({timeout:2000});
    assert(await guest.frameLocator("iframe").locator("#strikeResult").isHidden());
    await press(guest, "ShiftLeft", "keyup");
    await host.waitForTimeout(500);
  }
  assert.equal(receipts[1].length, count);
  assert.equal(receipts[0].length, count + 2);
  for (const [seat, strikes] of receipts.entries()) for (const m of strikes) {
    if (!tracing) {
      assert(!("seq" in m));
      continue;
    }
    const ack = events.find(e => e.event === "strike" && e.seat === seat && e.tick === m.tick);
    assert(ack?.sent && ack.seq === m.seq && Number.isSafeInteger(m.seq));
    assert(events.some(e => e.event === "input" && e.link === ack.link && e.seq === m.seq && e.tick < m.tick));
    assert(events.some(e => e.event === "frame" && e.link === ack.link && e.strike === m.seq && e.drawn >= m.tick));
  }
  if (tracing) console.log("PASS input, receipt and rendered frame for", count * 2 + 2, "attacks");
  else assert.equal(events.length, 0);
  assert.deepEqual(errors, []);
  console.log("PASS private block and direct hit");
}
run().catch(e => { console.error(e); process.exitCode = 1; })
  .finally(async () => { await browser?.close(); server.kill(); });
