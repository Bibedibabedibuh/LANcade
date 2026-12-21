// Distances in metres, all times on the server's monotonic clock in ms.
const TRACK = 1600, BASE = 17, DURATION = 115000, BEAT = 500;
const KICK = 600, RECOIL = 200, STUN = 800, SHIELD = 2000;
// A constant music clock, with two silent quarters between the opening runs.
const beats = Object.freeze([1,2,3,4,5, 8,9,10, 13,14,15,16,17].map(slot=>slot*BEAT));
const hurdles = Object.freeze([880,950,1045,1115,1185,1280,1350,1420]);
const fenceRuns = [3,3,5,3,3,5,3,3];
const flatRuns = [3,3,5,3,3,3,5,3];
const jump = Object.freeze({duration:760, early:640, late:125, cooldown:1100});
// Diminishing returns keep the last quarter playable even with a long streak.
const cruise = level => BASE + level * .36 / (1 + level * .019);

// Commit whole phrases in advance. Riders reach the same fences at different
// times, but every lightning mark stays on the common quarter-note grid.
function plan(p, elapsed) {
  const tail=p.beats.at(-1), first=tail+3*BEAT;
  const fence=p.plannedFences;
  const crossing=elapsed+1000*((hurdles[fence]??TRACK)-p.distance)/p.cruise;
  let count, start=first;
  if(fence===0 && crossing-tail>=6000){
    count=flatRuns[p.flatRun++ % flatRuns.length];
    if(crossing-tail<7350)count=3;
  }else if(fence<hurdles.length){
    count=fenceRuns[fence];
    // Leave room to switch hands from the last stroke to takeoff.
    const last=Math.round((crossing-1100)/BEAT)*BEAT;
    start=Math.max(first,last-(count-1)*BEAT);
    p.plannedFences++;
  }else if(crossing-tail>10000){
    count=3;
    start=tail+5*BEAT;
  }else{
    count=10;
    // Even an accelerating rider must have time to play the tenth stroke.
    const finish=elapsed+1000*(TRACK-p.distance)/cruise(p.level+7);
    start=Math.max(first,Math.floor((finish-350)/BEAT)*BEAT-9*BEAT);
  }
  for(let i=0;i<count;i++)p.beats.push(start+i*BEAT);
  p.planAt=count===10 ? null : p.beats.at(-1)-400;
}

export function makeRace(roster, now, start = true) {
  const startAt = start ? now + 3000 : null;
  return {
    phase: start ? 'countdown' : 'lobby', now, startAt, endAt: start ? startAt + DURATION : null,
    trackLength: TRACK, beats, interval: BEAT, window: 95, perfect: 40, hurdles, jump,
    winners: [], places: [[], [], []],
    players: roster.map(({id, name, avatar, botLevel, online = true}, lane) => ({
      id, name, avatar, botLevel, online, lane, distance: 0, speed: 0, level: 0, hitCount: 0,
      beats: [...beats], planAt: beats.at(-1)-400, plannedFences: 0, flatRun: 0,
      lastBeat: -1, lastHitAt: null, missAt: null, restMiss: false, kickAt: null, attackAt: null, stunAt: null,
      cruise: BASE, combo: 0, bestCombo: 0, perfects: 0, offset: null, bonusAt: null,
      jumpAt: null, crashAt: null, nextHurdle: 0, cleared: 0, clearAt: null,
      attackUsed: false, attackSide: null, attackedBy: null, finishAt: null, place: null, dnf: false,
    })),
  };
}

const active = p => p.finishAt === null && !p.dnf;
const until = (at, duration) => at === null ? -Infinity : at + duration;
function pace(p, now) {
  if (!active(p)) return 0;
  if (now < until(p.kickAt, RECOIL)) return -8;
  return p.cruise * (now < until(p.kickAt, KICK) || now < until(p.stunAt, STUN) ? 0.5 : 1);
}

function buck(p,now,penalty=true){
  p.combo=0;
  p.kickAt=now;
  p.jumpAt=null;
  if(penalty)p.level=Math.max(0,p.level-1);
  p.cruise=cruise(p.level);
}

// Split integration at the actual recoil/recovery instants. Finish times are
// interpolated within the update so the order never depends on seat or tick.
function move(p, from, to) {
  while (active(p) && from < to) {
    const recoil = until(p.kickAt, RECOIL), kick = until(p.kickAt, KICK), stun = until(p.stunAt, STUN);
    const end = Math.min(to, from < recoil ? recoil : from < kick ? kick : Infinity,
      from < stun ? stun : Infinity);
    const speed = pace(p, from);
    const next = p.distance + (end - from) * speed / 1000;
    const fence = hurdles[p.nextHurdle];
    if (speed > 0 && next >= fence) {
      // Resolve at the interpolated crossing, not at the next network frame.
      // Consume the fence even on recoil so it cannot strike the same horse twice.
      from += Math.max(0,fence-p.distance) / speed * 1000;
      p.distance = fence;
      p.nextHurdle++;
      const age = p.jumpAt === null ? Infinity : from - p.jumpAt;
      // Repeated fractional movement can shift a boundary by a few nanoseconds.
      if (age >= jump.late-1e-6 && age <= jump.early+1e-6) {
        p.cleared++;
        p.clearAt = from;
      } else {
        p.crashAt=from;
        buck(p,from);
      }
      continue;
    } else if (next >= TRACK) {
      p.finishAt = from + (TRACK - p.distance) / speed * 1000;
      p.distance = TRACK;
    } else {
      p.distance = Math.max(0, next);
    }
    from = end;
  }
  p.speed = pace(p, to);
}

// Returns true only for the transition into the finished state.
export function advance(race, now) {
  if (race.phase === 'finished' || race.phase === 'lobby') return false;
  const from = Math.max(race.now, race.startAt);
  race.now = Math.max(now, race.now);
  if (race.now < race.startAt) return false;
  race.phase = 'race';
  for (const p of race.players) {
    const end=Math.min(race.now,race.endAt);
    let cursor=from;
    // Split long frames at the same planning instants as short frames.
    while(active(p)&&p.planAt!==null&&race.startAt+p.planAt<=end){
      const cut=race.startAt+p.planAt;
      move(p,cursor,cut);
      if(active(p))plan(p,p.planAt);
      cursor=cut;
    }
    move(p,cursor,end);
    if(active(p)&&p.combo&&race.now-race.startAt>p.beats[p.lastBeat+1]+race.window+80)p.combo=0;
    if (active(p) && race.now >= race.endAt) {
      p.dnf = true;
      p.speed = 0;
    }
  }
  if (race.players.some(active)) return false;
  race.phase = 'finished';
  const finishers = race.players.filter(p => !p.dnf && p.finishAt !== null)
    .sort((a, b) => a.finishAt - b.finishAt);
  let rank = 0;
  for (const [i, p] of finishers.entries()) {
    if (p.finishAt - finishers[rank].finishAt >= 1) rank = i;
    p.place = rank + 1;
    race.places[rank]?.push(p.id);
  }
  race.winners = race.places[0];
  return true;
}

// Lanes stay in their starting order. A rider can only reach the adjacent
// active lane, even when that opponent is far ahead or has a temporary shield.
export function rival(race, p, side) {
  if (!active(p) || !p.online || (side !== 'left' && side !== 'right')) return;
  const delta = side === 'left' ? -1 : 1;
  for (let lane = p.lane + delta; race.players[lane]; lane += delta) {
    const candidate = race.players[lane];
    if (candidate.online && active(candidate)) return candidate;
  }
}

export function ride(race, id, action, roundTrip = 0) {
  if (race.phase !== 'race') return;
  const p = race.players.find(player => player.id === id);
  const now = race.now;
  if (!p?.online || !active(p) || now < until(p.kickAt, KICK) || now < until(p.stunAt, STUN)) return;
  const lag = Math.max(0, Math.min(80, roundTrip));
  if (action.type === 'jump') {
    const launch = Math.max(race.startAt,now-lag);
    if(launch < until(p.jumpAt,jump.cooldown))return;
    p.jumpAt = launch;
  } else if (action.type === 'hit') {
    // A client sees a delayed snapshot and the tap travels back. Trust only
    // measured latency, never a beat number or timestamp provided by a client.
    const at = now - race.startAt - lag;
    const slot = Math.round(at/BEAT)*BEAT;
    const beat = p.beats.indexOf(slot);
    const offset = at-slot;
    if (beat<0 || Math.abs(offset)>race.window) {
      p.missAt=now;
      p.restMiss=beat<0&&slot>0;
      p.offset=slot===0 ? at-BEAT : offset;
      buck(p,now);
    } else if (beat > p.lastBeat) {
      const previous=p.cruise;
      p.offset=offset;
      if(Math.abs(offset)<=race.perfect)p.perfects++;
      p.combo = beat===p.lastBeat+1 ? p.combo+1 : 1;
      p.bestCombo = Math.max(p.bestCombo,p.combo);
      if(p.combo%8===0){p.bonusAt=now;p.level++}
      p.lastBeat = beat;
      p.lastHitAt = now;
      p.level++;
      p.cruise=cruise(p.level);
      p.hitCount++;
      // Never skip the next collision or finish by compensating for latency.
      p.distance=Math.min(hurdles[p.nextHurdle]??TRACK,p.distance+lag*(p.cruise-previous)/1000);
    }
    p.speed = pace(p, now);
  } else if (action.type === 'attack' && !p.attackUsed) {
    const target = rival(race, p, action.side);
    if (!target) return 'Gerade kein passender Gegner. Deine Gerte bleibt bereit.';
    if (now < until(target.stunAt, SHIELD)) return 'Dieser Jockey ist noch kurz geschützt.';
    p.attackAt = now;
    p.attackSide = action.side;
    p.attackUsed = true;
    target.attackedBy = p.id;
    // The struck jockey's mount bucks. Unlike a mistimed personal tap this
    // interrupts the rhythm temporarily without removing a permanent level.
    buck(target,now,false);
    target.stunAt = now;
    target.speed = pace(target, now);
  }
}
