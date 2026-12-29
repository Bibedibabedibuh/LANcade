// Local, opt-in JSON lines. Never serialize a user, socket, raw packet or game state.
export function localTrace() {
  if (process.argv.includes("--test") && process.argv.includes("--dagebaem-trace"))
    return event => console.log("DAGEBAEM " + JSON.stringify(event));
}

export function createTrace(write) {
  let round, seats, serial = 0;
  const connections = new WeakMap();
  const draws = [];
  const emit = (event, tick, fields) => write({ event, round, tick, ...fields });
  const position = client => seats.get(client.id);
  function reset(client) {
    connections.set(client, { link: ++serial, seq: 0, taps: new Map() });
  }
  return {
    reset,
    begin(number, state, settings, players) {
      round = number;
      const order = state.players.map(p => p.id).sort();
      seats = new Map(state.players.map((p, i) => [p.id, i]));
      for (const client of players.values()) reset(client);
      emit("start", 0, {
        settings: { ...settings },
        roster: state.players.map(p => ({
          fighterId: p.fighterId, bot: p.bot, order: order.indexOf(p.id),
        })),
      });
    },
    input(client, tick, data) {
      const c = connections.get(client);
      const seq = Number.isSafeInteger(data.seq) && data.seq > c.seq ? data.seq : null;
      if (seq) c.seq = seq;
      c.source = seq;
      if (data.cancel === true) c.taps.clear();
      else for (const key of client.taps.keys()) {
        if (data.taps?.[key] === true) c.taps.set(key, seq);
      }
      emit("input", tick, { seat: position(client), link: c.link, seq, cancel: data.cancel === true });
    },
    expire(client, action) {
      connections.get(client).taps.delete(action);
    },
    disconnect(client, tick) {
      emit("disconnect", tick, { seat: position(client), link: connections.get(client).link });
      reset(client);
    },
    frame(client, tick, data) {
      if (seats.has(client.id) && data.round === round && Number.isInteger(data.tick) && data.tick > 0 && data.tick <= tick)
        emit("frame", tick, {
          seat: position(client), link: connections.get(client).link, drawn: data.tick,
          strike: Number.isSafeInteger(data.strike) && data.strike > 0 ? data.strike : undefined,
        });
    },
    // Preserve the actual AI random stream, including target-dependent branches.
    random() {
      const n = Math.random();
      draws.push(n);
      return n;
    },
    strike(client, tick, receipt, sent) {
      const c = connections.get(client);
      const seq = c.taps.has(receipt.action) ? c.taps.get(receipt.action) : c.source;
      emit("strike", tick, { seat: position(client), link: c.link, seq, sent, ...receipt });
      return seq;
    },
    step(state, players, inputs) {
      const controls = state.players.map(p => {
        if (p.bot) return null;
        const client = players.get(p.id);
        if (!client) return null;
        const c = connections.get(client);
        const row = { link: c.link, seq: c.source, input: inputs.get(p.id) };
        if (c.taps.size) row.taps = Object.fromEntries(c.taps);
        c.taps.clear();
        return row;
      });
      emit("step", state.tick, { controls, draws: draws.splice(0) });
    },
    end(state) {
      emit("end", state.tick, { scores: scores(state) });
    },
  };
}

export function scores(state) {
  return state.players.map(({ rank, hp, damage, kills, x, y }) => ({ rank, hp, damage, kills, x, y }));
}
