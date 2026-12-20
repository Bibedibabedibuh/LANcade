import { CAPACITY, makeLobby, ShootingRange } from './range.mjs';

const online = client => client.ws?.readyState === 1;
const seat = ({id, name, avatar}) => ({id, name, avatar, side: 'ct', ws: null, timeout: null});
const send = (client, data) => {
  if (online(client)) client.ws.send(JSON.stringify(data));
};

export function createGame({beforeStart, onStart, onPause, host, session = false, onChange, onResult,
  clock = () => performance.now(), random = Math.random}) {
  const clients = new Map([[host.id, seat(host)]]);
  let round = null, closed = false, lastFrame = 0;
  const running = () => !!round && round.state.phase !== 'finished';
  const player = id => round?.state.players.find(p => p.id === id);
  const seats = () => [...clients.values()].slice(0, CAPACITY);

  function status() {
    const players = round?.state.players ?? seats();
    return {
      phase: running() ? 'running' : round ? 'finished' : 'lobby',
      count: players.length, max: CAPACITY, names: players.map(p => p.name), spectate: true,
    };
  }
  function broadcast() {
    const state = round?.state ?? makeLobby(seats().map(c => ({...c, online: online(c)})), clock());
    lastFrame = state.now;
    const viewers = [...clients.values()].filter(online);
    const spectators = viewers.filter(c => !state.players.some(p => p.id === c.id && !p.dnf)).length;
    const data = JSON.stringify({type: 'state', state: {...state, hostId: host.id, session, spectators}});
    for (const {ws} of viewers) {
      if (ws.bufferedAmount > 65536 && running()) continue;
      ws.send(data);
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
    if (event || now - lastFrame >= 100) broadcast();
    if (!running()) {
      // The room may be closed synchronously by the party after this callback.
      const dnfIds = players.filter(p => p.dnf && p.botLevel == null).map(p => p.id);
      onResult?.({...(dnfIds.length ? {dnfIds} : {}), participants: players.map(p => p.id), places: places.map(ids => [...ids])});
      if (!closed) onChange?.();
    }
  }

  function updateUser({id, name, avatar}) {
    const client = clients.get(id);
    if (closed || !client) return;
    Object.assign(client, {name, avatar});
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
    if (p) p.online = false;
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
  function handle(client, msg) {
    if (msg.type === 'leave') return leave(client);
    if (msg.type === 'side') {
      if (running() || (session && round) || (msg.side !== 'ct' && msg.side !== 't') || client.side === msg.side) return;
      client.side = msg.side;
      if (player(client.id)) player(client.id).side = msg.side;
      return broadcast();
    }
    if (msg.type === 'start' || msg.type === 'lobby') {
      if (client.id !== host.id) return send(client, {type: 'error', message: 'Nur der Host steuert die Runde.'});
      if (running() || (session && round)) return;
      const roster = [...clients.values()].filter(online).slice(0, CAPACITY).map(c => ({...c, online: true}));
      round = msg.type === 'start' ? new ShootingRange(roster, clock(), random) : null;
      if (round) onStart?.(roster.map(p => p.id), round.state.startAt - round.state.now);
      return changed();
    }
    if (msg.type !== 'shoot' || !running()) return;
    advance();
    if (closed || !running()) return;
    const verdict = round.shoot(client.id, msg);
    if (verdict === 'hit' && round.state.nextStageAt) onPause?.(true);
    if (verdict === 'hit') broadcast();
    if (verdict === 'miss') send(client, {type: 'miss', until: player(client.id).cooldownUntil});
  }
  function connect(ws, user) {
    if (closed) return ws.close(4001);
    const client = clients.get(user.id) ?? seat(user);
    const old = client.ws;
    clearTimeout(client.timeout);
    client.ws = ws;
    clients.set(client.id, client);
    if (old && old !== ws) old.close(4002);
    ws.on('error', () => {});
    ws.on('close', () => {
      if (!closed && client.ws === ws) disconnect(client, false);
    });
    ws.on('message', raw => {
      if (closed || client.ws !== ws || !online(client) || raw.length > 512) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (client.id === host.id && msg?.type === 'start' && beforeStart) return beforeStart(ws, () => handle(client, msg));
      if (msg && typeof msg === 'object' && !Array.isArray(msg)) handle(client, msg);
    });
    send(client, {type: 'welcome', id: client.id});
    if (player(user.id)) player(user.id).online = true;
    updateUser(user);
  }

  const frames = setInterval(advance, 20).unref();
  function close() {
    closed = true;
    clearInterval(frames);
    for (const client of clients.values()) {
      clearTimeout(client.timeout);
      client.ws?.close(4001);
    }
    clients.clear();
  }
  return {connect, status, leave, updateUser, close};
}
