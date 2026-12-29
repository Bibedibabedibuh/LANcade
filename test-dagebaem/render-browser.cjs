// Run with local Chrome and Playwright, optionally passing runtime/LANcade.exe.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");
const readyAll = require("../tests/ready-all.cjs");

const exe = process.argv[2] && resolve(process.argv[2]);
const server = spawn(exe || process.execPath, exe ? ["--test"] :
  [resolve(__dirname, "../app/server.mjs"), "--test"], { windowsHide: true });
const errors = [];
let browser;
async function run() {
  const url = await new Promise((ok, fail) => {
    let log = "";
    const timer = setTimeout(() => fail(Error(log || "No server")), 20000);
    server.on("error", fail);
    server.stderr.on("data", data => errors.push(String(data)));
    server.stdout.on("data", data => {
      log += data;
      const url = log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
      if (url) { clearTimeout(timer); ok(url); }
    });
  });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  for (const android of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      ...(android && { userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130 Safari/537.36",
        deviceScaleFactor: 2, isMobile: true, hasTouch: true }),
    });
    page.setDefaultTimeout(10000);
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    if (android) await page.addInitScript(() => localStorage.setItem("lancade.language", "en"));
    await page.goto(url);
    await page.click("[data-game=dagebaem] .enter");
    const game = page.frameLocator("#game iframe");
    const canvas = game.locator("#gameCanvas");
    await game.locator("#playBtn:enabled").waitFor();
    await canvas.evaluate(async () => {
      const { spritesReady } = await import("./sprites.js");
      const deadline = performance.now() + 10000;
      while (!spritesReady()) {
        if (performance.now() > deadline) throw Error("Fighter atlases did not load");
        await new Promise(requestAnimationFrame);
      }
      await document.fonts.ready;
    });
    const clippedCards = await game.locator(".fighter-card").evaluateAll(cards =>
      cards.filter(card => card.querySelector(".fighter-label span").getBoundingClientRect().bottom >
        card.getBoundingClientRect().bottom + 1).map(card => card.textContent));
    assert.deepEqual(clippedCards, []);
    const venue = await canvas.evaluate(async () => {
      const { paintBackground } = await import("./venue.js");
      const target = document.createElement("canvas");
      target.width = 842;
      target.height = 352;
      const ctx = target.getContext("2d", { willReadFrequently: true });
      const fillText = ctx.fillText.bind(ctx);
      let proportional = false;
      ctx.fillText = (text, x, y, ...rest) => {
        if (text === "DAGESTAN OCTAGON") {
          const { a, b, c, d } = ctx.getTransform();
          proportional = !rest.length && Math.hypot(a, b) === Math.hypot(c, d)
            && ctx.measureText(text).width < target.width;
        }
        fillText(text, x, y, ...rest);
      };
      const paint = () => {
        ctx.save();
        paintBackground(ctx, target.width, target.height);
        ctx.restore();
        return ctx.getImageData(0, 0, target.width, target.height).data;
      };
      const first = paint();
      ctx.clearRect(0, 0, target.width, target.height);
      const stable = paint().every((value, i) => value === first[i]);
      return { stable, proportional };
    });
    assert.deepEqual(venue, { stable: true, proportional: true });
    const edge = await canvas.evaluate(async () => {
      const { createMatch, tickMatch } = await import("./engine.js");
      const { renderArena } = await import("./renderer.js?probe");
      const c = document.createElement("canvas");
      c.width = 844;
      c.height = 390;
      const ctx = c.getContext("2d"), names = [];
      const s = createMatch([0,1].map(i =>
        ({ id:String(i), name:"KaukasusClub-0" + i, fighterId:"mcgregor" })));
      s.phase = "fight";
      s.players.forEach((p,i) => Object.assign(p, { x:i ? 448 : 378, y:0, hp:3, facing:i ? -1 : 1 }));
      ctx.fillText = text => names.push(text);
      renderArena(ctx, s, { localId:"0" });
      tickMatch(s, {0:{normal:true}, 1:{normal:true}});
      const before = JSON.stringify(s);
      const extents = [];
      const draw = ctx.drawImage.bind(ctx);
      ctx.drawImage = (image, ...args) => {
        if (args.length === 4 && args[1] < 0 && args[0] < 0) {
          const [x,y,w,h] = args;
          for (const dx of [x,x+w]) for (const dy of [y,y+h])
            extents.push(ctx.getTransform().transformPoint({x:dx,y:dy}).x);
        }
        draw(image, ...args);
      };
      renderArena(ctx, s, { localId:"0" });
      return { names:names.slice(0,2), extents, unchanged:before === JSON.stringify(s) };
    });
    assert.equal(new Set(edge.names).size, 2, "same fighter and identical name prefix");
    assert(edge.unchanged && edge.extents.length === 8);
    assert(Math.max(...edge.extents) <= 422 + 351, "fallen sprite crosses the right cage wall");
    const feedback = await canvas.evaluate(async () => {
      const { createMatch, tickMatch, FIGHTERS } = await import("./engine.js");
      const { renderArena } = await import("./renderer.js?probe");
      const output = document.createElement("canvas");
      output.width = 844;
      output.height = 320;
      const ctx = output.getContext("2d");
      const labels = [], rings = [];
      const fillText = ctx.fillText.bind(ctx), ellipse = ctx.ellipse.bind(ctx);
      ctx.fillText = (text, x, y, ...rest) => {
        if (String(text).includes("−")) labels.push([text, x, y, ctx.globalAlpha]);
        fillText(text, x, y, ...rest);
      };
      ctx.ellipse = (...args) => {
        if (args[2] > 45 && args[3] > 15) rings.push(args.slice(0, 4));
        ellipse(...args);
      };
      const results = [];
      for (const n of [2, 8]) {
        const state = createMatch(FIGHTERS.slice(0, n).map((f, i) =>
          ({ id: String(i), fighterId: f.id })));
        state.phase = "fight";
        state.players.forEach((p, i) => {
          p.facing = p.aimX = i ? -1 : 1;
          p.x = n === 2 ? i * 70 : Math.cos(i * Math.PI / 4) * 57;
          p.y = n === 2 ? 0 : Math.sin(i * Math.PI / 4) * 57;
        });
        tickMatch(state, n === 2 ? {0:{normal:true}, 1:{crouch:true}} :
          Object.fromEntries(state.players.map(p => [p.id, {area:true}])));
        function paint(age, reduced) {
          labels.length = rings.length = 0;
          for (const e of state.effects) e.age = age;
          LANcadeMotion.use(reduced);
          renderArena(ctx, state, { localId:"0" });
          return {labels: [...labels], rings: [...rings]};
        }
        results.push([paint(0, false), paint(0, true), paint(.22, true)]);
      }
      LANcadeMotion.use(parent.LANcadeMotion.matches);
      return results;
    });
    for (const [normal, first, later] of feedback) {
      assert.deepEqual(first, later, "static labels and rings with reduced motion");
      assert.deepEqual(first.labels, normal.labels);
    }
    assert.equal(feedback[0][1].labels[0][0], "BLOCK −5");
    assert.equal(feedback[1][1].labels.length, 8);
    assert.equal(feedback[1][1].rings.length, 8);
    const crowd = await canvas.evaluate(async () => {
      const { createMatch } = await import("./engine.js");
      const { renderArena } = await import("./renderer.js?probe");
      const output = document.createElement("canvas"), ctx = output.getContext("2d");
      const names = [], tags = [];
      const fill = ctx.fillText.bind(ctx), rect = ctx.fillRect.bind(ctx);
      ctx.fillText = (text, x, y) => {
        const half = ctx.measureText(text).width / 2;
        names.push({ text, x, y, half });
        fill(text, x, y);
      };
      ctx.fillRect = (x, y, w, h) => {
        if (ctx.fillStyle === "#141b2a") tags.push({ x, y, w, h });
        rect(x, y, w, h);
      };
      const rows = [];
      for (const [width, height] of [[390,440], [844,390], [1280,720], [1920,1080]]) {
        output.width = width;
        output.height = height;
        const state = createMatch(Array.from({ length: 12 }, (_, i) =>
          ({ id: "p" + i, fighterId: "mcgregor", name: "KaukasusClub-" + i })), { size: "small" });
        state.phase = "fight";
        const draw = localId => {
          tags.length = names.length = 0;
          renderArena(ctx, state, { width, height, localId, time: 2 });
          return tags.length;
        };
        state.players.forEach((p, i) => Object.assign(p, {
          x: Math.cos(i * Math.PI / 6) * 34, y: Math.sin(i * Math.PI / 6) * 38,
        }));
        state.effects = [{ type: "block", damage: 5, x: 45, y: 0, age: 0, life: .6 }];
        const spectator = draw(null), count = draw("p0");
        const own = names.find(l => l.text === "Kaukasus #1"), tag = tags[0];
        const clear = tag && own.x > tag.x && own.x < tag.x + tag.w &&
          tag.x >= 0 && tag.x + tag.w <= width && names.some(l => l.text === "BLOCK −5") &&
          names.every(l => l === own || l.x + l.half <= tag.x || l.x - l.half >= tag.x + tag.w ||
            l.y < tag.y || l.y - 10 > tag.y + tag.h);
        const stable = JSON.stringify(tags);
        draw("p0");
        const repeated = stable === JSON.stringify(tags);
        state.players.slice(1).forEach(p => p.hp = 0);
        state.effects = [];
        rows.push({ width, spectator, count, clear, repeated, isolated: draw("p0") });
      }
      return rows;
    });
    for (const sample of crowd)
      assert(sample.count === 1 && sample.clear && sample.repeated && !sample.spectator && !sample.isolated,
        JSON.stringify(sample));
    const samples = await canvas.evaluate(async () => {
      const { createMatch, FIGHTERS, ARENAS } = await import("./engine.js");
      const { renderArena } = await import("./renderer.js?probe");
      const output = document.createElement("canvas");
      const ctx = output.getContext("2d");
      const images = [], labels = [];
      const draw = ctx.drawImage.bind(ctx), stroke = ctx.strokeText.bind(ctx);
      ctx.drawImage = (image, ...args) => {
        if (image.width === output.width && image.height === output.height) images.push(image);
        draw(image, ...args);
      };
      ctx.strokeText = (text, x, y) => {
        const half = ctx.measureText(text).width / 2 + ctx.lineWidth / 2;
        labels.push({ text, x, y, half, font: ctx.font, stroke: ctx.lineWidth });
        stroke(text, x, y);
      };
      const roster = Array.from({ length: 12 }, (_, i) =>
        ({ id: "p" + i, fighterId: FIGHTERS[i % FIGHTERS.length].id, name: "WWWWWWWWWW" + String(i).padStart(2, "0") }));
      const results = [];
      let previous;
      for (const [width, height, pixelRatio] of [[842,352,1],[842,352,2],[390,440,2],[1280,720,1],[1440,900,2]]) {
        output.width = width * pixelRatio;
        output.height = height * pixelRatio;
        ctx.scale(pixelRatio, pixelRatio);
        for (const teamSize of [0,2,3,4]) {
          const state = createMatch(roster, teamSize ? { mode: "teams", teamSize } : {});
          for (const [i, side] of [[0, -1], [1, 1]]) {
            state.players[i].x = side * ARENAS[state.size].rx * .9;
            state.players[i].y = 0;
          }
          // Project two equally tall fighters onto the same row at the left edge.
          const local = state.players.find(p => p.id === "p0");
          const rival = state.players.find(p => p.id === "p2");
          rival.x = local.x;
          rival.y = local.y;
          rival.fighterId = local.fighterId;
          const before = JSON.stringify(state);
          const paint = () => {
            images.length = labels.length = 0;
            renderArena(ctx, state, { width, height, pixelRatio, localId: "p0" });
            return images.length - (pixelRatio === 1 ? 1 : 0);
          };
          const layers = paint(), front = layers && images.at(-1);
          paint();
          const marker = p => labels.find(l => l.text.endsWith(p.name));
          results.push({ width, height, pixelRatio, teamSize, layers,
            separated: marker(local).y - marker(rival).y >= 10,
            reused: !front || images.at(-1) === front,
            released: !previous || previous === front || previous.width === 0,
            unchanged: before === JSON.stringify(state), count: labels.length,
            small: labels.filter(l => parseFloat(l.font.split(" ")[1]) < 10 || l.stroke < 2.5).length,
            clipped: labels.filter(l => l.x < l.half || l.x + l.half > width).length });
          previous = front;
        }
      }
      return results;
    });
    const lowMemory = await page.evaluate(() => navigator.deviceMemory <= 2);
    for (const sample of samples) {
      const { width, height, pixelRatio } = sample;
      const expected = android || lowMemory || width * height * pixelRatio ** 2 > 4 * 1024 * 1024 ? 0 : 1;
      assert.equal(sample.layers, expected, JSON.stringify(sample));
      assert(sample.reused && sample.released && sample.unchanged, JSON.stringify(sample));
      assert.equal(sample.count, 12);
      assert(sample.separated, JSON.stringify(sample));
      assert.equal(sample.small, 0);
      assert.equal(sample.clipped, 0, JSON.stringify(sample));
    }
    await game.locator('[data-mode="2"]').click();
    await game.locator('[data-mode="2"].selected').waitFor();
    await game.locator('[data-count="12"]').click();
    await game.locator('[data-count="12"].selected').waitFor();
    await readyAll(page);
    await game.locator("#playBtn").click();
    await game.locator("#countdown").waitFor();
    await game.locator("#countdown").waitFor({ state: "hidden" });
    await game.locator("#teamLegend > span").nth(5).waitFor();
    await game.locator("#fullscreenBtn").click();
    await page.waitForFunction(() => !!document.fullscreenElement);
    await game.locator("#fullscreenBtn").click();
    await page.waitForFunction(() => !document.fullscreenElement);
    const timerWrites = await game.locator("#timer").evaluate(async el => {
      let writes = 0;
      const observer = new MutationObserver(records => writes += records.length);
      observer.observe(el, { childList: true });
      await new Promise(resolve => setTimeout(resolve, 1250));
      observer.disconnect();
      return writes;
    });
    assert(timerWrites > 0 && timerWrites <= 3, "unexpected clock updates " + timerWrites);
    for (const [width, height] of [[1440,900],[1366,768],[844,390],[390,844],[1440,900]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(200);
      const info = await canvas.evaluate(el => {
        const box = id => document.getElementById(id).getBoundingClientRect();
        const b = el.getBoundingClientRect(), timer = box("timer");
        return { width: innerWidth, height: innerHeight, top:b.top, bottom:b.bottom,
          right:b.right, hpBottom:box("playerHud").bottom, legend:box("teamLegend").top,
          timer:timer.bottom, language:document.documentElement.lang };
      });
      if (process.env.OCTAGON_SHOTS) await page.screenshot({path:resolve(process.env.OCTAGON_SHOTS,
        (android ? "mobile" : "desktop") + "-" + width + ".png")});
      assert.equal(info.language, android ? "en" : "de");
      assert(info.right <= info.width + 1 && info.hpBottom <= info.bottom + 1, JSON.stringify(info));
      if (width >= 801) assert(info.top >= -1 && info.bottom <= info.height + 1, JSON.stringify(info));
      assert(info.legend >= info.timer - 1, JSON.stringify(info));
    }
    await page.reload();
    await game.locator("#playerHud").waitFor();
    await game.locator("#teamLegend > span").nth(5).waitFor();
    await game.locator("#fightMix").click();
    await game.locator("#musicLevel").waitFor();
    await page.keyboard.press("Escape");
    await page.click("#back");
    await page.click("#accept");
    await page.locator("#home:visible").waitFor();
    const end = page.locator("[data-game=dagebaem] .end");
    if (await end.isVisible()) { await end.click(); await page.click("#accept"); }
    await page.close();
    console.log("PASS", android ? "Android emulation" : "desktop", "cache, labels, 12 fighters, teams, layout and reconnect");
  }
  assert.deepEqual(errors, []);
}
run().catch(e => { console.error(e, errors); process.exitCode = 1; })
  .finally(async () => { await browser?.close(); server.kill(); });
