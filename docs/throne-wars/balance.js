// Gemeinsame Regelreferenz für den Offline-Rechner und die Node-Tests.
// Alle Zeiten in Spielsekunden, Kosten in Gold, Holz, Stein und Nahrung.
(function () {
  'use strict';
  const units = {
    militia:  { cost: [3, 1, 0, 3], seconds: 3 },
    swords:   { cost: [5, 1, 1, 4], seconds: 5 },
    spears:   { cost: [4, 2, 0, 4], seconds: 4 },
    archers:  { cost: [5, 3, 0, 3], seconds: 4 },
    crossbow: { cost: [6, 4, 1, 3], seconds: 6 },
    riders:   { cost: [9, 0, 0, 7], seconds: 7 },
    ram:      { cost: [8, 12, 2, 0], seconds: 10, siege: true },
    catapult: { cost: [12, 16, 5, 0], seconds: 14, siege: true }
  };
  const reliefCaps = { off: 0, light: 0.125, normal: 0.25, strong: 0.30 };
  const sum = xs => xs.reduce((a,b) => a+b, 0);
  const clamp = (x, max) => Math.min(max, Math.max(0, x));
  const round = x => Math.round(x * 1e9) / 1e9;

  function capacity(level, houses = 0, limit = 144) {
    return Math.min([0,24,40,64,96,120][level] + 12 * houses, limit);
  }

  // Besatzungen und Entsatz bleiben Teil des Heerwerts. Nicht doppelt zählen.
  function deployment({standing, posts = [], support = 0, marching = 0, queued = 0, cap}) {
    const held = sum(posts);
    const home = standing - held - support - marching;
    const vacant = cap - standing - queued;
    if (![standing, support, marching, queued, cap, ...posts].every(n => Number.isInteger(n) && n >= 0)
        || home < 0 || vacant < 0) throw new RangeError('Ungültige Truppenverteilung');
    return {held, home, vacant, available: standing - held - support};
  }

  function frontage(engaged) {
    const effective = Math.min(engaged, 10) + Math.max(0, engaged - 10) / 2;
    return {effective, factor: engaged ? effective / engaged : 1};
  }

  function armyValue(roster) {
    return sum(Object.entries(roster).map(([type,n]) => n * sum(units[type].cost)));
  }

  // Jede Position steht für einen ursprünglichen Platz. Gefallene zählen als null.
  function party(seats) {
    const result = {};
    for (const key of ['army','income','castle']) {
      result[key] = sum(seats.map(s => s?.[key] ?? 0)) / seats.length;
    }
    return result;
  }

  function median(xs) {
    const sorted = [...xs].sort((a,b) => a-b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
  }

  function relief(own, others, mode = 'normal', now = 120) {
    if (!Object.hasOwn(reliefCaps, mode)) throw new RangeError('Ungültige Landwehrstufe');
    const relative = key => {
      const base = median(others.map(t => t[key]));
      return base > 0 ? own[key] / base : 1;
    };
    const strength = round(0.60 * relative('army') + 0.25 * relative('income') + 0.15 * relative('castle'));
    const severity = clamp((0.9 - strength) / 0.5, 1);
    const discount = now < 120 || !others.length ? 0 : round(severity * reliefCaps[mode]);
    return {strength, discount};
  }

  // Ein Verlust kann genau eine vergünstigte Bestellung desselben Typs decken.
  class Landwehr {
    #claims = [];
    #orders = new Map();
    #uses = [];

    #expire(now) {
      this.#claims = this.#claims.filter(c => c.until > now);
      this.#uses = this.#uses.filter(u => u.time > now - 60);
    }

    casualty(type, now, cause = 'enemy') {
      if (cause === 'enemy' && Object.hasOwn(units,type) && !units[type].siege) {
        this.#expire(now);
        this.#claims.push({type, until:now + 90});
      }
    }

    reserve(id, type, now, cap, discount, speed = 1) {
      if (this.#orders.has(id)) throw new Error('Bestellung bereits reserviert');
      const unit = units[type];
      if (!Object.hasOwn(units, type) || speed <= 0) throw new RangeError('Ungültiger Auftrag');
      this.#expire(now);
      const quota = Math.max(3, Math.ceil(cap / 10));
      const index = this.#claims.findIndex(c => c.type === type);
      const rate = index >= 0 && this.#uses.length < quota ? clamp(discount, 0.30) : 0;
      const claim = rate ? this.#claims.splice(index, 1)[0] : null;
      const use = {time:now};
      if (claim) this.#uses.push(use);
      const cost = unit.cost.map(v => round(v * (1-rate)));
      const seconds = Math.ceil(round(unit.seconds * (1-rate) / speed * 10)) / 10;
      this.#orders.set(id, {claim, use, cost});
      return {rate, cost:[...cost], seconds};
    }

    start(id) {
      if (!this.#orders.delete(id)) throw new Error('Kein offener Auftrag');
    }

    cancel(id, now) {
      const order = this.#orders.get(id);
      if (!order) throw new Error('Kein offener Auftrag');
      this.#orders.delete(id);
      this.#uses = this.#uses.filter(u => u !== order.use);
      if (order.claim && order.claim.until > now) {
        this.#claims.push(order.claim);
        this.#claims.sort((a,b) => a.until - b.until);
      }
      return order.cost;
    }
  }

  function shipment(load, intercepted, raiderReturned) {
    return {delivered:intercepted ? 0 : load, loot:intercepted && raiderReturned ? Math.floor(load/2) : 0};
  }

  const api = {units, capacity, deployment, armyValue, party, frontage, relief, Landwehr, shipment};
  if (typeof module !== 'undefined') module.exports = api;
  else window.ThroneBalance = api;
})();
