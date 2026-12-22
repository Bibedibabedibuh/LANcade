import {Presentation,honors} from '../../presentation.mjs'
import {
  ARENAS,
  FIGHTERS,
  MAX_PLAYERS,
  createMatch,
  normalizeRoster,
  resolveFighterId,
  tickMatch,
} from "../../public/dagebaem/engine.js";

// Each launcher instance owns one arena. Only the shared party authenticates
// connections, so credentials and private session cookies never enter a frame.
function seat(user) {
  return {
    id: user.id, name: user.name, fighterId: "mcgregor", ws: null,
    input: {}, inputAt: 0, timeout: null,
  };
}
function send(ws, data) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(data));
}
const axis = value => Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0;
const step = 1000 / 30;

// A team occupies one rank, including its bots and knocked-out members.
// The engine's timeout criteria apply to surviving contenders. Teams that
// went out earlier are ranked by the tick of their final knockout.
export function fightResult(state, eliminated, seats, ranks = new Map()) {
  const groups = new Map(), participants = [], places = [[], [], []];
  for (const p of state.players) {
    const key = state.mode === "teams" ? p.teamId : p.id;
    if (!groups.has(key)) groups.set(key, { ids: [], size: 0, health: 0, kills: 0, damage: 0, out: 0 });
    const group = groups.get(key);
    group.size++;
    group.health += p.hp / p.maxHp;
    group.kills += p.kills;
    group.damage += p.damage;
    group.out = Math.max(group.out, eliminated.get(p.id) ?? 0);
    if (!p.bot && seats.has(p.id)) {
      group.ids.push(p.id);
      participants.push(p.id);
    }
  }
  const contenders = [...groups.values()];
  const compare = (a, b) => b.health / b.size - a.health / a.size ||
    (a.health ? b.kills - a.kills || b.damage - a.damage : b.out - a.out);
  for (const [key,group] of groups) {
    const rank = contenders.filter(other => compare(other, group) < 0).length;
    ranks.set(key,rank+1);
    places[rank]?.push(...group.ids);
  }
  return { places, participants };
}

export function createGame({broadcastView,beforeStart,onStart, host, session = false, onResult }) {
  const podium=new Presentation(session)
  const players = new Map([[host.id, seat(host)]]);
  const waiting = new Map();
  const eliminated = new Map();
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
  function roster(s = settings) {
    const humans = Array.from(players.values(), ({ id, name, fighterId }) =>
      ({ id, name, fighterId, bot: false }));
    const bots = Array.from({ length: Math.min(s.bots, MAX_PLAYERS - humans.length) }, (_, i) => {
      const fighter = FIGHTERS[(i + 1) % FIGHTERS.length];
      return { id: "bot-" + i, name: `${fighter.name} · BOT ${i + 1}`, fighterId: fighter.id, bot: true };
    });
    return normalizeRoster([...humans, ...bots], s);
  }
  function broadcast(message, droppable = false) {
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
      players: participants.map(({ id, name, fighterId, bot, teamId }) => ({
        id, name, fighterId, bot, teamId,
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
    clearTimeout(client.timeout);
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
    client.ws = null;
    client.input = {};
    clearTimeout(client.timeout);
    if (client.id !== host.id) {
      if (explicit || waiting.has(client.id)) remove(client);
      else {
        // A short interruption or phone reload should not forfeit a match.
        client.timeout = setTimeout(() => {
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
    if (data.type === "input") {
      if (state?.phase !== "fight") return;
      client.input = {
        x: axis(data.x), y: axis(data.y), jump: data.jump === true,
        crouch: data.crouch === true, normal: data.normal === true,
        area: data.area === true, special: data.special === true,
      };
      client.inputAt = performance.now();
      return;
    }
    if (locked()) return;
    if (data.type === "select" && typeof data.fighterId === "string") {
      client.fighterId = resolveFighterId(data.fighterId);
      return announce();
    }
    if (client.id !== host.id) return error("Nur der Host kann den Kampf einstellen und starten.");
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
      for (const client of players.values()) client.input = {};
      previous = performance.now();
      accumulated = 0;
      announce();
      broadcast({ type: "state", state });
    } else if (data.type === "lobby") {
      podium.stop();
      state = null;
      admit();
      announce();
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
    clearTimeout(client.timeout);
    client.ws = ws;
    client.name = user.name;
    client.input = {};
    if (old && old !== ws) old.close(4002);
    let rateAt = performance.now(), messages = 0;
    ws.on("error", () => {});
    ws.on("message", raw => {
      if (closed || client.ws !== ws || raw.length > 2048) return;
      const now = performance.now();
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
    send(ws, { type: "welcome", id: user.id });
    if (!players.has(user.id)) {
      waiting.set(user.id, client);
      admit();
    }
    announce();
    if (state) send(ws, { type: "state", state: {...state,report:podium.snapshot()} });
  }
  const timer = setInterval(() => {
    if (!running()) return;
    const now = performance.now();
    accumulated += Math.min(4 * step, now - previous);
    previous = now;
    if (accumulated < step) return;
    const inputs = new Map();
    for (const p of players.values()) if (now - p.inputAt < 500) inputs.set(p.id, p.input);
    while (accumulated >= step && running()) {
      tickMatch(state, inputs, 1 / 30);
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
      const publish=()=>broadcast({type:'state',state:{...state,report:podium.snapshot()}});
      podium.begin(state.players.length,honors(state.players.map(p=>({...p,damage:Math.round(p.damage)})),[
        ['kills','K.o.-König','Meiste K.o.'],['damage','Schlagkraft','Höchster Schaden']
      ]),publish);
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
    clearInterval(timer);
    for (const list of [players, waiting]) {
      for (const client of list.values()) {
        clearTimeout(client.timeout);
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
  return {presentationDone:podium.finished, watch, connect, status, leave, close, updateUser };
}
