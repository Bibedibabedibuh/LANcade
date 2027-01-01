import {createBotNames} from '../../bot-names.mjs'
import { Presentation } from '../../presentation.mjs';
import { markAwards } from './marks.mjs';
import { maps, mapChoices } from '../../public/aimgott/maps.js';
import { MODES, ITEMS, MAX_GOAL, defaultRules, validRates } from '../../public/aimgott/perks.js';
import { BOT_LEVELS, CAPACITY, makeLobby, ShootingRange } from './range.mjs';

const online = client => client.ws?.readyState === 1;
function shuffleMaps(random) {
  const order = Object.keys(maps);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const seat = ({id, name, avatar, profileColor}) => ({id, name, avatar, profileColor, side: 'ct', ws: null, timeout: null});
const send = (client, data) => {
  if (online(client)) client.ws.send(JSON.stringify(data));
};

export function createGame({broadcastView,host, session = false, onChange, onResult, beforeStart, onStart, onPause,
  clock = () => performance.now(), random = Math.random}) {
  const podium = new Presentation(session);
  const clients = new Map([[host.id, seat(host)]]);
  const botName = createBotNames(() => clients.values(), () => bots)
  const bots = [];
  let selection = 'yard', rotation = null;
  let mode = 'classic', teams = false;
  let custom = defaultRules();
  let round = null, closed = false, lastFrame = 0;
  const running = () => !!round && round.state.phase !== 'finished';
  const player = id => round?.state.players.find(p => p.id === id);
  function smallerSide(roster) {
    return roster.filter(p => p.side === 'ct').length * 2 <= roster.length ? 'ct' : 't';
  }
  function seats(humans = [...clients.values()]) {
    const roster = humans.slice(0, CAPACITY);
    for (const bot of bots) {
      if (roster.length >= CAPACITY) break;
      roster.push(teams ? {...bot, side: smallerSide(roster)} : bot);
    }
    return roster;
  }
  const trimBots = () => bots.splice(Math.max(0, CAPACITY - clients.size));

  function status() {
    const players = round?.state.players ?? seats();
    return {
      phase: running() ? 'running' : round ? 'finished' : 'lobby',
      count: players.length, max: CAPACITY, names: players.map(p => p.name), spectate: true,
      playerIds: players.filter(p => p.botLevel == null).map(p => p.id),
      replaceable: !round && bots.length > 0,
      needsBot: !round && teams && players.length < 2,
    };
  }
  function broadcast() {
    const state = round?.state ?? makeLobby(seats().map(c => ({...c, online: c.botLevel != null || online(c)})), clock());
    lastFrame = state.now;
    const viewers = [...clients.values()].filter(online);
    const spectators = viewers.filter(c => !state.players.some(p => p.id === c.id && !p.dnf)).length;
    const map = rotation ? rotation[state.leg - 1] : selection;
    const nextMap = rotation && state.nextStageAt && state.leg < 6 ? rotation[state.leg] : undefined;
    const snapshot = {...state, mode, teams, map, nextMap, hostId: host.id, session, spectators, report: podium.snapshot()};
    if (mode === 'custom') snapshot.custom = custom;
    else if (!round) snapshot.savedRules = custom;
    const data = JSON.stringify({type: 'state', state: snapshot});
    broadcastView?.(data);
    for (const {ws,id} of viewers) {
      if (ws.bufferedAmount > 65536 && running()) continue;
      const preview = round?.preview(id);
      const lateCounts = state.phase === 'finished' ? round.lateCounts.get(id) : undefined;
      ws.send(preview || lateCounts ? JSON.stringify({type:'state', state:{...snapshot,preview,lateCounts}}) : data);
    }
  }
  function changed() {
    broadcast();
    onChange?.();
  }
  function advance() {
    if (!running()) return;
    const paused = !!round.state.nextStageAt;
    const event = round.advance(clock());
    if (paused !== !!round.state.nextStageAt && running()) onPause?.(!paused);
    const {now, places, players} = round.state;
    if (!running()) {
      podium.begin(players.filter(p => !p.dnf).length, markAwards(round.state), broadcast);
    }
    if (event || now - lastFrame >= 100) broadcast();
    if (!running()) {
      // The room may be closed synchronously by the party after this callback.
      const participants = players.filter(p => p.botLevel == null).map(p => p.id);
      const dnfIds = players.filter(p => p.dnf && p.botLevel == null).map(p => p.id);
      onResult?.({...(dnfIds.length ? {dnfIds} : {}), participants, places: places.map(ids => ids.filter(id => participants.includes(id)))});
      if (!closed) onChange?.();
    }
  }

  function updateUser({id, name, avatar, profileColor}) {
    const client = clients.get(id);
    if (closed || !client) return;
    Object.assign(client, {name, avatar, profileColor});
    if (player(id)) Object.assign(player(id), {name, avatar});
    changed();
  }
  function remove(client) {
    clearTimeout(client.timeout);
    if (closed || client.ws || !clients.delete(client.id)) return;
    const p = player(client.id);
    if (running() && p) p.dnf = true;
    changed();
  }
  function disconnect(client, explicit) {
    client.ws = null;
    const p = player(client.id);
    if (p) {
      p.online = false;
      p.aim = null;
    }
    if (client.id !== host.id) {
      if (explicit || (round ? !p || p.dnf : !seats().includes(client))) return remove(client);
      // A brief phone reconnect preserves the same seat, score and penalty.
      client.timeout = setTimeout(() => remove(client), 15000).unref();
    }
    changed();
  }
  function leave(user) {
    const client = clients.get(user.id);
    if (closed || !client) return;
    const ws = client.ws;
    disconnect(client, true);
    ws?.close(4004);
  }
  function configureBot(msg) {
    const index = bots.findIndex(p => p.id === msg.id);
    if (msg.type === 'clearBots') bots.length = 0;
    else if (msg.type === 'remove') {
      if (index < 0) return;
      bots.splice(index, 1);
    } else {
      if (!Number.isInteger(msg.level) || !BOT_LEVELS[msg.level]) return;
      if (msg.id !== undefined) {
        if (index < 0) return;
        bots[index].botLevel = msg.level;
      } else {
        if (clients.size + bots.length >= CAPACITY) return;
        do {
          let n = 1;
          while (bots.some(p => p.id === 'bot-' + n)) n++;
          bots.push({id: 'bot-' + n, get name(){return botName(this.id)}, botLevel: bots.at(-1)?.botLevel ?? msg.level, side: n % 2 ? 't' : 'ct', online: true});
        } while (msg.fill === true && clients.size + bots.length < CAPACITY);
      }
    }
    changed();
  }
  function handle(client, msg) {
    if (msg.type === 'leave') return leave(client);
    if (msg.type === 'aim') {
      // Only include the latest sample in the next regular state update.
      round?.aim(client.id, msg, clock());
      return;
    }
    if (msg.type === 'map') {
      if (round || client.id !== host.id || typeof msg.map !== 'string' || !Object.hasOwn(mapChoices, msg.map) || selection === msg.map) return;
      selection = msg.map;
      return broadcast();
    }
    if (msg.type === 'teams') {
      if (round || client.id !== host.id || typeof msg.teams !== 'boolean' || teams === msg.teams) return;
      teams = msg.teams;
      const people = [...clients.values()].slice(0, CAPACITY);
      if (teams && people.every(p => p.side === people[0].side)) {
        const opposite = people[0].side === 'ct' ? 't' : 'ct';
        people.forEach((p, i) => { if (i % 2) p.side = opposite; });
      }
      return broadcast();
    }
    if (msg.type === 'mode') {
      if (round || client.id !== host.id || typeof msg.mode !== 'string' || !Object.hasOwn(MODES,msg.mode)) return;
      mode = msg.mode;
      return broadcast();
    }
    if (msg.type === 'custom') {
      if (round || client.id !== host.id || (mode !== 'custom' && msg.activate !== true)) return;
      const {goal, enabled, rates = custom.rates} = msg;
      if (!validRates(rates) || !Number.isInteger(goal) || goal < 1 || goal > MAX_GOAL || !Array.isArray(enabled) ||
          enabled.length > Object.keys(ITEMS).length || new Set(enabled).size !== enabled.length ||
          !enabled.every(k => typeof k === 'string' && Object.hasOwn(ITEMS, k))) return;
      mode = 'custom';
      custom = {goal, enabled, rates};
      return broadcast();
    }
    if (msg.type === 'bot' || msg.type === 'remove' || msg.type === 'clearBots') {
      if (!round && client.id === host.id) configureBot(msg);
      return;
    }
    if (round?.state.phase === 'finished') {
      const p = player(client.id);
      podium.handle(msg, client.id === host.id, !!p && !p.dnf);
    }
    if (msg.type === 'side') {
      if (running() || ((session || teams) && round) || (msg.side !== 'ct' && msg.side !== 't') || client.side === msg.side) return;
      client.side = msg.side;
      if (player(client.id)) player(client.id).side = msg.side;
      return broadcast();
    }
    if (msg.type === 'start' || msg.type === 'lobby') {
      if (client.id !== host.id) return send(client, {type: 'error', message: 'Nur der Host steuert die Runde.'});
      if (running() || (session && round)) return;
      if (msg.type === 'lobby') return returnToLobby();
      const humans = [...clients.values()].filter(online).slice(0, CAPACITY).map(c => ({...c, online: true}));
      const roster = seats(humans);
      if (teams && msg.type === 'start' && new Set(roster.map(p => p.side)).size < 2) {
        return send(client, {type: 'error', message: 'Beide Teams brauchen mindestens einen Spieler oder Bot.'});
      }
      podium.stop();
      round = new ShootingRange(roster, clock(), random, mode, custom, teams);
      // Draw once per match, independent of broadcasts, reconnects and weapon changes.
      rotation = selection === 'random' ? shuffleMaps(random) : null;
      onStart?.(humans.map(p => p.id), round.state.startAt - round.state.now);
      return changed();
    }
    if (msg.type !== 'shoot' || !running()) return;
    advance();
    if (closed || !running()) return;
    // Echo a local sequence only on private replies. It has no role in scoring.
    const attempt = Number.isSafeInteger(msg.attempt) && msg.attempt > 0 ? msg.attempt : undefined;
    const reply = data => send(client, {...data, attempt});
    const verdict = round.shoot(client.id, msg, reply);
    if (verdict === 'hit' && round.state.nextStageAt) onPause?.(true);
    if (verdict === 'hit') broadcast();
    if (verdict === 'miss') reply({type: 'miss', until: player(client.id).cooldownUntil});
  }
  function watch(ws,user) {
    send({ws},{type:'welcome',id:user.id});
    broadcast();
  }
  function connect(ws, user) {
    if (closed) return ws.close(4001);
    const client = clients.get(user.id) ?? seat(user);
    if (teams && !clients.has(user.id)) client.side = smallerSide([...clients.values()]);
    const old = client.ws;
    clearTimeout(client.timeout);
    client.ws = ws;
    clients.set(client.id, client);
    if (!round) trimBots();
    if (old && old !== ws) old.close(4002);
    ws.on('error', () => {});
    ws.on('close', () => {
      if (!closed && client.ws === ws) disconnect(client, false);
    });
    ws.on('message', raw => {
      if (closed || client.ws !== ws || !online(client) || raw.length > 512) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (msg?.type === 'start' && beforeStart && client.id === host.id && !running() && !(session && round)) {
        return beforeStart(ws, () => {
          if (!closed && client.ws === ws && online(client)) handle(client, msg);
        });
      }
      if (msg && typeof msg === 'object' && !Array.isArray(msg)) handle(client, msg);
    });
    send(client, {type: 'welcome', id: client.id, teams: teams || undefined});
    if (player(user.id)) player(user.id).online = true;
    updateUser(user);
  }

  const frames = setInterval(advance, 20).unref();
  function close() {
    closed = true;
    podium.stop();
    clearInterval(frames);
    for (const client of clients.values()) {
      clearTimeout(client.timeout);
      client.ws?.close(4001);
    }
    clients.clear();
  }
  function returnToLobby(){
    podium.stop();
    round = rotation = null;
    trimBots();
    changed();
  }
  return {returnToLobby,
    debugState:()=>round?.state,
    presentationDone: podium.finished, watch, connect, status, leave, updateUser, close};
}
