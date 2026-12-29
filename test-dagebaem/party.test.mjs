import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket, WebSocketServer } from "../app/node_modules/ws/wrapper.mjs";
import { createGame } from "../app/games/dagebaem/index.mjs";

async function setup(t) {
  const host = {id: "host", name: "Anne", host: true};
  const game = createGame({host});
  const server = new WebSocketServer({host: "127.0.0.1", port: 0});
  await once(server, "listening");
  const port = server.address().port;
  t.after(() => {
    game.close();
    for (const ws of server.clients) ws.terminate();
    server.close();
  });
  server.on("connection", (ws, req) => {
    const id = req.url.slice(1);
    game.connect(ws, id === "host" ? host : {id, name: "Gast " + id, host: false});
  });
  const join = async (id) => {
    const ws = new WebSocket("ws://127.0.0.1:" + port + "/" + id);
    const queue = [], waiters = [];
    ws.on("message", data => {
      const m = JSON.parse(data);
      const index = waiters.findIndex(w => w.check(m));
      if (index >= 0) {
        const [w] = waiters.splice(index, 1);
        clearTimeout(w.timeout);
        w.resolve(m);
      } else queue.push(m);
    });
    const next = (type, check = () => true) => new Promise((resolve, reject) => {
      const predicate = m => m.type === type && check(m[type] ?? m);
      const index = queue.findIndex(predicate);
      if (index >= 0) resolve(queue.splice(index, 1)[0]);
      else waiters.push({ check: predicate, resolve,
        timeout: setTimeout(() => reject(new Error(id + " timeout for " + type)), 5500) });
    });
    const welcome = await next("welcome");
    assert.equal(welcome.id, id);
    const room = (await next("room")).room;
    return {id, ws, room, next, send: data => ws.send(JSON.stringify(data))};
  };
  return {game, join};
}

test("release cannot erase a tap, cooldown consumes it, and only the sender gets a receipt", async t => {
  const {join} = await setup(t);
  const host = await join("host"), guest = await join("guest");
  host.send({ type: "settings", bots: 0 });
  host.send({ type: "start" });
  await host.next("state", s => s.phase === "fight");
  const viewer = await join("viewer");
  const other = [];
  for (const {ws} of [guest, viewer]) ws.on("message", data => {
    if (JSON.parse(data).type === "strike") other.push(String(data));
  });
  const attack = () => {
    host.send({type:"input", taps:{normal:true}});
    host.send({type:"input"});
  };
  attack();
  const receipt = await host.next("strike");
  assert.deepEqual(receipt, {type:"strike", round:1, tick:receipt.tick,
    action:"normal", hits:0, blocks:0, damage:0});
  attack();
  const later = (await host.next("state", s => s.tick >= receipt.tick + 18)).state;
  assert.equal(later.players[0].cooldowns.normal, 0);
  assert.equal(later.nextEffect, 2);
  assert.deepEqual(other, []);
});

test("one packet without refresh cannot auto-fire a second attack", async t => {
  const {join} = await setup(t);
  const host = await join("host");
  await join("guest");
  host.send({type:"settings", bots:0});
  host.send({type:"start"});
  await host.next("state", s => s.phase === "fight");
  host.send({type:"input", normal:true, taps:{normal:true}});
  const first = await host.next("strike");
  const {state} = await host.next("state", s => s.tick >= first.tick + 18);
  assert.equal(state.nextEffect, 2);
});

test("12 active players, team size changes, host checks, spectators", async t => {
  const {game, join} = await setup(t);
  assert.deepEqual(game.status().names, ["Anne"]);
  const host = await join("host");
  assert.equal(host.room.bots, 3);
  host.send({type:"settings", mode:"teams", teamSize:3, bots:99, size:"small"});
  const lobby = (await host.next("room", r => r.mode === "teams")).room;
  assert.equal(lobby.players.length, 12);
  assert.equal(new Set(lobby.players.map(p => p.name)).size, 12);
  assert.equal(new Set(lobby.players.map(p => p.teamId)).size, 4);
  assert.equal(game.status().max, 12);
  const guests = [];
  for (let i=1;i<=12;i++) guests.push(await join("p"+i));
  assert.equal(game.status().count,12);
  assert.equal(guests.at(-1).room.spectators,1);
  guests[0].send({type:"start"});
  assert.match((await guests[0].next("error")).message, /Host/);
  host.send({type:"settings", mode:"teams", teamSize:4, bots:0, size:"large"});
  const expanded = (await host.next("room", r=>r.teamSize===4)).room;
  assert.equal(expanded.spectators,1);
  assert.equal(expanded.bots,0);
  assert.equal(expanded.seats.length,12);
  host.send({type:"select", fighterId:{toString:"no"}});
  host.send({type:"settings", size:{toString:"no"}, teamSize:{}});
  host.send({type:"select", fighterId:"bear"});
  const latest = (await host.next("room", r => r.players[0].fighterId==="bear")).room;
  assert.equal(latest.teamSize,4);
  assert.equal(latest.size,"large");
  game.leave({id:guests[0].id});
  const promoted = (await guests.at(-1).next("room", r => r.seats.includes("p12"))).room;
  assert.equal(promoted.spectators,0);
  assert.equal(promoted.seats.length,12);
  assert.equal(promoted.players.filter(p=>p.teamId==="red").length,4);
  host.send({type:"start"});
  const first = (await host.next("state")).state;
  assert.equal(first.phase, "countdown");
  assert.equal(first.players.length,12);
  game.leave({id:"host"});
  assert.equal(game.status().count,12);
  const host2 = await join("host");
  assert.equal(host2.room.hostId,"host");
  assert.equal(host2.room.players[0].fighterId,"bear");
  assert.equal((await host2.next("state")).state.players.length,12);
});

test("input, temporary loss, replacement socket, KO, promotion, host reset, rematch", async t => {
  const {game, join} = await setup(t);
  const host = await join("host");
  const guest = await join("p1");
  host.send({type:"settings", mode:"ffa", teamSize:2, bots:0});
  await host.next("room", r => r.bots===0);
  guest.send({type:"select", fighterId:"bruce"});
  await host.next("room", r=>r.players[1].fighterId==="bruce");
  host.send({type:"start"});
  const countdown = (await host.next("state")).state;
  assert.equal(countdown.players.length, 2);
  assert.equal(game.status().phase, "running");
  const left = once(guest.ws,"close");
  guest.ws.close();
  await left;
  await host.next("room", r=>r.players[1].offline);
  const guest2 = await join("p1");
  const old = once(guest2.ws, "close");
  const guest3 = await join("p1");
  assert.equal((await old)[0],4002);
  assert.equal(guest3.room.players[1].fighterId,"bruce");
  const spectator = await join("p2");
  assert.equal(spectator.room.spectators,1);
  const fight = (await spectator.next("state", s=>s.phase==="fight")).state;
  assert.equal(fight.players[1].hp, fight.players[1].maxHp);
  guest3.send({type:"input", x:1, y:0});
  const moved = (await spectator.next("state", s=>s.players[1].x>fight.players[1].x)).state;
  assert.ok(moved.players[1].x > fight.players[1].x);
  game.leave({id:"p1"});
  const result = (await spectator.next("state", s=>s.phase==="finished")).state;
  assert.equal(result.winnerId,"host");
  await spectator.next("room", r=>r.seats.includes("p2"));
  assert.equal(game.status().phase,"finished");
  host.send({type:"lobby"});
  const lobby = (await spectator.next("room", r=>r.phase==="lobby")).room;
  assert.deepEqual(lobby.seats, ["host","p2"]);
  host.send({type:"start"});
  const rematch = (await spectator.next("state", s=>s.players[1].id==="p2")).state;
  assert.equal(rematch.phase,"countdown");
  const closed = once(host.ws,"close");
  game.close();
  assert.equal((await closed)[0], 4001);
});
