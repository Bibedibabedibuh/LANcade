import {createBotSkills} from '../../bot-skills.mjs'
import {createBotNames} from '../../bot-names.mjs'
import {Presentation,honors} from '../../presentation.mjs'
import { createTrace, localTrace } from "./trace.mjs";
import {
  ARENAS,
  FIGHTERS,
  MAX_PLAYERS,
  createMatch,
  compareScore,
  fightStandings,
  normalizeRoster,
  resolveFighterId,
  tickMatch,
} from "../../public/dagebaem/engine.js";

// Each launcher instance owns one arena. Only the shared party authenticates
// connections, so credentials and private session cookies never enter a frame.
function seat(user) {
  return {
    id: user.id, name: user.name, fighterId: "mcgregor", ws: null,
    input: {}, taps: new Map(), inputAt: 0, timeout: null,
  };
}
function send(ws, data) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(data));
}
const axis = value => Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0;
const step = 1000 / 30;
// Attacks need a fresh held state. A single packet must not survive the
// shortest repeat interval (380 ms) when the client stops sending.
const attackHoldMs = 200;
const impulses = ["normal", "area", "special", "jump"];

// A team occupies one rank, including its bots and knocked-out members.
// The engine's timeout criteria apply to surviving contenders. Teams that
// went out earlier are ranked by the tick of their final knockout.
export function fightResult(state, eliminated, seats, ranks = new Map()) {
  const participants = [], places = [[], [], []];
  for (const { key, rank } of fightStandings(state, eliminated)) ranks.set(key, rank);
  for (const p of state.players) {
    if (p.bot || !seats.has(p.id)) continue;
    participants.push(p.id);
    const rank = ranks.get(state.mode === "teams" ? p.teamId : p.id);
    places[rank - 1]?.push(p.id);
  }
  return { places, participants };
}

export function fightHonors(players) {
  // Decide the title before formatting fractional shares for the screen.
  const metrics = [["kills", "K.o.-König", "Meiste K.o."]];
  const best = Math.max(...players.map(p => p.damage));
  if (players.filter(p => compareScore(p.damage, best) === 0).length === 1)
    metrics.push(["damage", "Schlagkraft", "Höchster Schaden"]);
  return honors(players, metrics);
}

export function createGame({broadcastView,beforeStart,onStart, host, session = false, onResult,
  trace = localTrace(), clock = performance, timers = globalThis }) {
  const log = trace && createTrace(trace);
  const podium=new Presentation(session)
  const players = new Map([[host.id, seat(host)]]);
  const botName = createBotNames(() => players.values())
  const waiting = new Map();
  const eliminated = new Map();
  let round = 0;
  let settings = { size: "medium", mode: "ffa", teamSize: 2, bots: 3 };
  let state = null, closed = false, previous = 0, accumulated = 0;
  const running = () => state && state.phase !== "finished";
  const locked = () => running() || (session && state !== null);
  function status() {
    return {
      phase: running() ? "running" : state ? "finished" : "lobby",
      count: players.size, max: MAX_PLAYERS,
      needsBot: !state && settings.mode === "ffa" && players.size + settings.bots < 2,
      names: Array.from(players.values(), p => p.name),
      playerIds: [...players.keys()],
      spectate: true,
    };
  }
  const skills = createBotSkills()
  const botOrder = Array.from({length: MAX_PLAYERS}, (_, i) => i);
  function roster(s = settings) {
    const humans = Array.from(players.values(), ({ id, name, fighterId }) =>
      ({ id, name, fighterId, bot: false }));
    const bots = Array.from({ length: Math.min(s.bots, MAX_PLAYERS - humans.length) }, (_, slot) => {
      const i = botOrder[slot];
      const fighter = FIGHTERS[(i + 1) % FIGHTERS.length];
      return { id: "bot-" + i, name: botName("bot-" + i), fighterId: fighter.id, bot: true };
    });
    const rows = normalizeRoster([...humans, ...bots], s, botName);
    if (s === settings) {
      skills.sync(rows.filter(p => p.bot).map(p => p.id));
      for (const p of rows) if (p.bot) p.botLevel = skills.get(p.id);
    }
    return rows;
  }
  function broadcast(message, droppable = false) {
    if (log && message.type === "state") message.round = round;
    const data = JSON.stringify(message);
    broadcastView?.(data);
    for (const list of [players, waiting]) {
      for (const { ws } of list.values()) {
        if (ws?.readyState === 1 && (!droppable || ws.bufferedAmount < 128 * 1024)) ws.send(data);
      }
    }
  }
  function announce() {
    const participants = locked() ? state.players : roster();
    broadcast({ type: "room", room: {
      ...settings,
      phase: running() ? "fight" : state ? "finished" : "lobby",
      hostId: host.id,
      players: participants.map(({ id, name, fighterId, bot, botLevel, teamId }) => ({
        id, name, fighterId, bot, botLevel, teamId,
        offline: !bot && !players.get(id)?.ws,
      })),
      seats: [...players.keys()],
      spectators: waiting.size,
    } });
  }

  // Spectators may watch immediately. Never change the roster, assignments or
  // bots of a running fight. Refill seats in order between rounds.
  function admit() {
    if (locked()) return;
    for (const [id, client] of waiting) {
      if (players.size >= MAX_PLAYERS) break;
      if (client.ws?.readyState !== 1) continue;
      const previousTotal = roster().length;
      waiting.delete(id);
      players.set(id, client);
      settings.bots = settings.mode === "teams" ? Math.max(0, previousTotal - players.size)
        : Math.min(settings.bots, MAX_PLAYERS - players.size);
      settings.bots = roster().length - players.size;
    }
  }
  function remove(client) {
    timers.clearTimeout(client.timeout);
    if (waiting.delete(client.id)) return;
    if (!players.has(client.id)) return;
    const previousTotal = roster().length;
    players.delete(client.id);
    if (settings.mode === "teams") settings.bots = previousTotal - players.size;
    if (running()) {
      const fighter = state.players.find(p => p.id === client.id);
      if (fighter) {
        fighter.hp = 0;
        fighter.action = "ko";
        fighter.name += " (offline)";
      }
    }
    admit();
  }
  function disconnect(client, explicit) {
    if (state && players.has(client.id)) log?.disconnect(client, state.tick);
    client.ws = null;
    client.input = {};
    client.taps.clear();
    timers.clearTimeout(client.timeout);
    if (client.id !== host.id) {
      if (explicit || waiting.has(client.id)) remove(client);
      else {
        // A short interruption or phone reload should not forfeit a match.
        client.timeout = timers.setTimeout(() => {
          if (!closed && !client.ws) {
            remove(client);
            announce();
          }
        }, 15000);
        client.timeout.unref();
      }
    }
    announce();
  }
  function leave(user) {
    const client = players.get(user.id) || waiting.get(user.id);
    if (!closed && client) {
      const ws = client.ws;
      disconnect(client, true);
      ws?.close(4004);
    }
  }
  function handle(client, data) {
    podium.handle(data,client.id===host.id,players.has(client.id));
    const error = message => send(client.ws, { type: "error", message });
    if (data.type === "leave") return leave(client);
    if (!players.has(client.id)) return;
    if (log && state && data.type === "frame") return log.frame(client, state.tick, data);
    if (data.type === "input") {
      if (state?.phase !== "fight") return;
      client.input = {
        x: axis(data.x), y: axis(data.y), jump: data.jump === true,
        crouch: data.crouch === true, normal: data.normal === true,
        area: data.area === true, special: data.special === true,
      };
      client.inputAt = clock.now();
      // A release packet may arrive before the first simulation step.
      // Only explicit cancellation (e.g. blur) discards an unconsumed tap.
      if (data.cancel === true) {
        client.input = {};
        client.taps.clear();
      } else {
        for (const action of impulses)
          if (data.taps?.[action] === true) client.taps.set(action, client.inputAt);
      }
      log?.input(client, state.tick, data);
      return;
    }
    if (locked()) return;
    if (data.type === "select" && typeof data.fighterId === "string") {
      client.fighterId = resolveFighterId(data.fighterId);
      return announce();
    }
    if (client.id !== host.id) return error("Nur der Host kann den Kampf einstellen und starten.");
    if (data.type === "botLevel") {
      if (skills.set(data.id, data.level)) announce();
      return;
    }
    if (data.type === "removeBot") {
      const current = roster();
      const step = settings.mode === "teams" ? settings.teamSize : 1;
      if (current.length - step < Math.max(players.size, 2 * step)) return;
      const slot = current.filter(p => p.bot).findIndex(p => p.id === data.id);
      if (slot < 0) return;
      // Preserve whole teams and the remaining fighters' identities.
      botOrder.push(...botOrder.splice(slot, 1));
      settings.bots = current.length - players.size - step;
      return announce();
    }
    if (data.type === "settings") {
      const next = { ...settings };
      if (typeof data.size === "string" && Object.hasOwn(ARENAS, data.size)) next.size = data.size;
      if (["teams", "ffa"].includes(data.mode)) next.mode = data.mode;
      if ([2, 3, 4].includes(data.teamSize)) next.teamSize = data.teamSize;
      if (Number.isInteger(data.bots)) next.bots = Math.min(MAX_PLAYERS - players.size, Math.max(0, data.bots));
      try {
        next.bots = roster(next).length - players.size;
      } catch (cause) {
        return error(cause.message);
      }
      settings = next;
      admit();
      announce();
    } else if (data.type === "start") {
      const next = roster();
      if (next.length < 2) return error("Mindestens zwei Kämpfer nötig. Füge einen Bot hinzu oder lade jemanden ein.");
      podium.stop();
      state = createMatch(next, settings);
      eliminated.clear();
      onStart?.(next.filter(p=>!p.bot).map(p=>p.id),3000);
      round++;
      log?.begin(round, state, settings, players);
      for (const client of players.values()) {
        client.input = {};
        client.taps.clear();
      }
      previous = clock.now();
      accumulated = 0;
      announce();
      broadcast({ type: "state", state });
    } else if (data.type === "lobby") {
      return returnToLobby()
    }
  }
  function watch(ws,user) {
    send(ws,{type:'welcome',id:user.id});
    announce();
    if(state)send(ws,{type:'state',state:{...state,report:podium.snapshot()}});
  }
  function connect(ws, user) {
    if (closed) return ws.close(4001);
    const client = players.get(user.id) || waiting.get(user.id) || seat(user);
    const old = client.ws;
    timers.clearTimeout(client.timeout);
    log?.reset(client);
    client.ws = ws;
    client.name = user.name;
    client.input = {};
    client.taps.clear();
    if (old && old !== ws) old.close(4002);
    let rateAt = clock.now(), messages = 0;
    ws.on("error", () => {});
    ws.on("message", raw => {
      if (closed || client.ws !== ws || raw.length > 2048) return;
      const now = clock.now();
      if (now - rateAt >= 1000) { rateAt = now; messages = 0; }
      if (++messages > 100) return;
      let data;
      try { data = JSON.parse(raw.toString()); } catch { return; }
      if(client.id===host.id&&data?.type==='start'&&beforeStart)return beforeStart(ws,()=>handle(client, data))
      if (data && typeof data === "object") handle(client, data);
    });
    ws.on("close", () => {
      if (!closed && client.ws === ws) disconnect(client, false);
    });
    send(ws, { type: "welcome", id: user.id, trace: log ? true : undefined });
    if (!players.has(user.id)) {
      waiting.set(user.id, client);
      admit();
    }
    announce();
    if (state) send(ws, { type: "state", round: log ? round : undefined, state: {...state,report:podium.snapshot()} });
  }
  function confirmAttack(id, receipt) {
    const client = players.get(id), ws = client?.ws;
    const sent = ws?.readyState === 1 && ws.bufferedAmount < 128 * 1024;
    const seq = log?.strike(client, state.tick, receipt, sent);
    if (sent) send(ws, { type: "strike", round, tick: state.tick, ...receipt, seq });
  }
  const timer = timers.setInterval(() => {
    if (!running()) return;
    const now = clock.now();
    accumulated += Math.min(4 * step, now - previous);
    previous = now;
    if (accumulated < step) return;
    const inputs = new Map();
    while (accumulated >= step && running()) {
      for (const p of players.values()) {
        const age = now - p.inputAt;
        const held = age < attackHoldMs ? p.input : age < 500
          ? { x: p.input.x, y: p.input.y, crouch: p.input.crouch } : {};
        if (!p.taps.size) inputs.set(p.id, held);
        else {
          // Consume even when stunned or on cooldown. Never replay a tap on
          // the next catch-up tick or wait for an attack to become available.
          const input = { ...held };
          for (const [action, at] of p.taps) {
            if (now - at < 100) input[action] = true;
            else log?.expire(p, action);
          }
          p.taps.clear();
          inputs.set(p.id, input);
        }
      }
      tickMatch(state, inputs, 1 / 30, confirmAttack, log?.random);
      log?.step(state, players, inputs);
      for (const p of state.players) {
        if (p.hp <= 0 && !eliminated.has(p.id)) eliminated.set(p.id, state.tick);
      }
      accumulated -= step;
    }
    if (running()) broadcast({ type: "state", state }, true);
    else {
      const ranks=new Map();
      const result=fightResult(state,eliminated,players,ranks);
      for(const p of state.players)p.rank=ranks.get(state.mode==='teams'?p.teamId:p.id);
      log?.end(state);
      const publish=()=>broadcast({type:'state',state:{...state,report:podium.snapshot()}});
      podium.begin(state.players.length, fightHonors(state.players), publish);
      publish();
      admit();
      announce();
      const dnfIds=result.participants.filter(id=>!players.get(id)?.ws);
      if(dnfIds.length)result.dnfIds=dnfIds;
      onResult?.(result);
    }
  }, 1000 / 60);
  timer.unref();
  function close() {
    podium.stop()
    closed = true;
    timers.clearInterval(timer);
    for (const list of [players, waiting]) {
      for (const client of list.values()) {
        timers.clearTimeout(client.timeout);
        client.ws?.close(4001);
      }
      list.clear();
    }
  }
  function updateUser({id,name}){
    const player=players.get(id)||waiting.get(id);
    if(!player)return;
    player.name=name;
    const fighter=state?.players.find(p=>p.id===id);
    if(fighter)fighter.name=name;
    announce();
    if(fighter&&!running())broadcast({type:'state',state:{...state,report:podium.snapshot()}});
  }
  function returnToLobby(){
    podium.stop();
    state = null;
    admit();
    announce();
  }
  return {returnToLobby,
    debugState:()=>state,
    presentationDone:podium.finished, watch, connect, status, leave, close, updateUser };
}
