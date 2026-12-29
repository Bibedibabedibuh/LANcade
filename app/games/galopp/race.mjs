// Distances in metres, all times on the server's monotonic clock in ms.
import {getCourse} from '../../public/galopp/courses.js';
import {jump, jumpGrade, clearsJump, jumpEnergy} from '../../public/galopp/jump.js';
import {ruleMs,samePlace} from '../../public/galopp/timing.js';
const BASE=17;
const KICK = 600, RECOIL = 200, STUN = 800, SHIELD = 2000;
const TURBO=4000;
const draft=(race,p)=>{
  const gap=race.players.reduce((d,q)=>q.dnf?d:Math.max(d,q.distance-p.distance),0);
  return (gap>60?35:gap>30?20:gap>10?10:0)*(race.course==='photo'?1.5:1);
};
function charge(p,value,wind){
  p.energy=Math.min(100,Math.round((p.energy+value*(1+wind/100))*100)/100);
}
// A constant music clock, with two silent quarters between the opening runs.
const fenceRuns = [3,3,5,3,3,5,3,3];
const flatRuns = [3,3,5,3,3,3,5,3];
// Diminishing returns keep the last quarter playable even with a long streak.
const cruise = level => BASE + level * .36 / (1 + level * .019);

// Commit whole phrases in advance. Riders reach the same fences at different
// times, but every lightning mark stays on the common quarter-note grid.
function plan(p, elapsed, race) {
  const {interval:BEAT,hurdles,trackLength:TRACK,course}=race;
  const tail=p.beats.at(-1);
  const fence=p.plannedFences;
  const travel=1000*((hurdles[fence]??TRACK)-p.distance)/p.cruise;
  const boost=Math.max(0,p.turboUntil-race.startAt-elapsed);
  const previous=1000*((hurdles[fence-1]??0)-p.distance)/p.cruise;
  const landing=elapsed+previous-.2*Math.min(boost,previous/1.2);
  const first=Math.max(tail+3*BEAT,Math.ceil((landing+60)/BEAT)*BEAT);
  const crossing=elapsed+travel-.2*Math.min(boost,travel/1.2);
  let count, start=first;
  if(fence===0 && crossing-tail>=12*BEAT){
    count=flatRuns[p.flatRun++ % flatRuns.length];
    if(course==='hell')count=[7,2,6,3,4][p.flatRun%5];
    if(crossing-tail<15*BEAT)count=3;
  }else if(fence<hurdles.length){
    count=course==='classic'||course==='party'?fenceRuns[fence]:3;
    // Leave room to switch hands from the last stroke to takeoff.
    const reserve=p.energy>=45&&p.energy<100&&p.hitCount>0?Math.min(650,travel/6):0;
    const last=Math.round((crossing-1100-reserve)/BEAT)*BEAT;
    // A boosted horse may no longer fit the long pattern. Shorten it
    // before publication, preserving a silent takeoff and the same grid.
    const latest=Math.floor((crossing-735-reserve-first)/BEAT)+1;
    count=Math.max(1,Math.min(count,latest));
    start=Math.max(first,last-(count-1)*BEAT);
    p.plannedFences++;
  }else if(crossing-tail>Math.max(20*BEAT+1200,10000)){
    count=3;
    start=tail+5*BEAT;
  }else{
    count=10;
    // Even an accelerating rider must have time to play the tenth stroke.
    const finish=crossing-travel+1000*(TRACK-p.distance)/cruise(p.level+(p.hitCount?7:4))
      -(p.hitCount>0?800:0);
    start=Math.max(first,Math.floor((finish-350)/BEAT)*BEAT-9*BEAT);
  }
  for(let i=0;i<count;i++)p.beats.push(start+i*BEAT);
  p.planAt=count===10 ? null : p.beats.at(-1)-400;
}

export function makeRace(roster, now, start = true, course='classic') {
  const {length:TRACK,interval:BEAT,hurdles}=getCourse(course);
  const DURATION=Math.ceil(TRACK/BASE+20)*1000;
  const slots=course==='hell'?[1,2,3,4,5,6,7,10,11,14,15,16,17]:[1,2,3,4,5,8,9,10,13,14,15,16,17];
  const beats=slots.map(n=>n*BEAT);
  const startAt = start ? now + 3000 : null;
  return {
    phase: start ? 'countdown' : 'lobby', now, startAt, endAt: start ? startAt + DURATION : null,
    course,trackLength: TRACK, beats, interval: BEAT, window: 95, perfect: 40, hurdles, jump,
    divine:15, reach:course==='party'?30:18, warning:700, winners: [], places: [[], [], []],
    players: roster.map(({id, name, avatar, botLevel, online = true,style,persona}, lane) => ({
      id, name, avatar, botLevel, online,style,persona,lane, distance: 0, speed: 0, level: 0, hitCount: 0,
      beats: [...beats], planAt: beats.at(-1)-400, plannedFences: 0, flatRun: 0,
      lastBeat: -1, lastHitAt: null, missAt: null, restMiss: false, kickAt: null, attackAt: null, stunAt: null,
      cruise: BASE, combo: 0, bestCombo: 0, perfects: 0, offset: null, bonusAt: null,
      energy:0,wind:0,turboUntil:0,divines:0,perfectRun:0,perfectJumps:0,jumpGrade:null,riskUntil:0,
      openingAt:null,sprintAt:null,worstPlace:1,history:[],
      strikes:1,incoming:null,parryAt:null,counterAt:null,shieldUntil:0,defended:0,landed:0,received:0,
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
  return p.cruise * (now<p.turboUntil?1.2:1)*(now<p.riskUntil?1.06:1) *
    (now < until(p.kickAt, KICK) || now < until(p.stunAt, STUN) ? 0.5 : 1);
}

function buck(p,now,penalty=true){
  p.combo=0;
  p.perfectRun=0;
  p.kickAt=now;
  p.jumpAt=null;
  if(penalty)p.level=Math.max(0,p.level-1);
  p.cruise=cruise(p.level);
}

// Split integration at the actual recoil/recovery instants. Finish times are
// interpolated within the update so the order never depends on seat or tick.
function move(p,from,to,{trackLength:TRACK,hurdles}) {
  while (active(p) && from < to) {
    const recoil = until(p.kickAt, RECOIL), kick = until(p.kickAt, KICK), stun = until(p.stunAt, STUN);
    const end = Math.min(to, from < recoil ? recoil : from < kick ? kick : Infinity,
      from<p.turboUntil?p.turboUntil:Infinity,from<p.riskUntil?p.riskUntil:Infinity,
      from < stun ? stun : Infinity);
    const speed = pace(p, from);
    const next = p.distance + (end - from) * speed / 1000;
    const fence = hurdles[p.nextHurdle];
    if(speed>0){
      if(p.openingAt==null&&next>=300)p.openingAt=from+(300-p.distance)*1000/speed;
      if(p.sprintAt==null&&next>=TRACK-150)p.sprintAt=from+(TRACK-150-p.distance)*1000/speed;
    }
    if (speed > 0 && next >= fence) {
      // Resolve at the interpolated crossing, not at the next network frame.
      // Consume the fence even on recoil so it cannot strike the same horse twice.
      from += Math.max(0,fence-p.distance) / speed * 1000;
      p.distance = fence;
      p.nextHurdle++;
      const age = p.jumpAt === null ? Infinity : from - p.jumpAt;
      // Repeated fractional movement can shift a boundary by a few nanoseconds.
      if (clearsJump(age)) {
        p.cleared++;
        p.clearAt = from;
        p.jumpGrade=jumpGrade(age);
        if(p.jumpGrade==='risk')p.riskUntil=from+1200;
        if(p.jumpGrade==='perfect')p.perfectJumps++;
        charge(p,jumpEnergy(p.jumpGrade),p.wind);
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
  let from = Math.max(race.now, race.startAt);
  race.now = Math.max(now, race.now);
  if (race.now < race.startAt) return false;
  race.phase = 'race';
  const stop=Math.min(race.now,race.endAt);
  // Sample the field together at fixed times, independent of lane or frame order.
  do {
    const sample=race.startAt+(Math.floor((from-race.startAt)/100+.000001)+1)*100;
    const end=race.players.reduce((cut,p)=>Math.min(cut,p.incoming?.at??Infinity),Math.min(stop,sample));
    for(const p of race.players){
      if(!active(p))continue;
      let cursor=from;
      while(active(p)&&p.planAt!==null&&race.startAt+p.planAt<=end){
        const cut=race.startAt+p.planAt;
        move(p,cursor,cut,race);
        if(active(p))plan(p,p.planAt,race);
        cursor=cut;
      }
      move(p,cursor,end,race);
      if(active(p)&&p.combo&&end-race.startAt>p.beats[p.lastBeat+1]+race.window+80)p.combo=p.perfectRun=0;
      if(active(p)&&end>=race.endAt){p.dnf=true;p.speed=0}
    }
    from=end;
    for(const p of race.players)if(p.incoming?.at<=end){
      const attacker=race.players.find(q=>q.id===p.incoming.id);
      p.incoming=null;
      if(!active(p)||attacker.dnf||p.turboUntil>end||p.shieldUntil>end)continue;
      strike(p,attacker,end);
      attacker.landed++;
    }
    if(end===sample)for(const p of race.players)if(active(p)){
      if(p.distance>=race.trackLength-45){
        p.history.push([end,p.distance]);
        if(p.history.length>16)p.history.shift();
      }
      p.wind=draft(race,p);
      p.worstPlace=Math.max(p.worstPlace,1+race.players.filter(q=>!q.dnf&&q.distance>p.distance+.5).length);
    }
  }while(from<stop);
  if (race.players.some(active)) return false;
  race.phase = 'finished';
  const finishers = race.players.filter(p => !p.dnf && p.finishAt !== null)
    .sort((a, b) => a.finishAt - b.finishAt);
  let rank = 0;
  for (const [i, p] of finishers.entries()) {
    if (!samePlace(p.finishAt,finishers[rank].finishAt)) rank = i;
    p.place = rank + 1;
    race.places[rank]?.push(p.id);
  }
  race.winners = race.places[0];
  if(finishers.length>1&&ruleMs(finishers[1].finishAt-finishers[0].finishAt)<500){
    race.photo=finishers.slice(0,2).map(p=>({id:p.id,points:[...p.history,[p.finishAt,race.trackLength]]}));
  }
  return true;
}

function strike(target,attacker,now){
  target.attackedBy=attacker.id;
  buck(target,now,false);
  target.stunAt=now;
  target.speed=pace(target,now);
  target.shieldUntil=now+SHIELD;
}

// An out-of-range neighbour still blocks their lane.
export function rival(race, p, side) {
  if (!active(p) || !p.online || (side !== 'left' && side !== 'right')) return;
  const delta = side === 'left' ? -1 : 1;
  for (let lane = p.lane + delta; race.players[lane]; lane += delta) {
    const candidate = race.players[lane];
    if (candidate.online && active(candidate)) return Math.abs(candidate.distance-p.distance)<=race.reach?candidate:undefined;
  }
}

export function ride(race, id, action, roundTrip = 0) {
  if (race.phase !== 'race') return;
  const p = race.players.find(player => player.id === id);
  const now = race.now;
  if (!p?.online || !active(p) || now < until(p.kickAt, KICK) || now < until(p.stunAt, STUN)) return;
  const lag = Math.max(0, Math.min(80, roundTrip));
  if(action.type==='turbo'){
    if(p.energy<100||now<p.turboUntil)return;
    p.energy=0;
    p.turboUntil=now+TURBO;
    if(p.incoming){p.incoming=null;p.defended++}
    p.speed=pace(p,now);
  }else if (action.type === 'jump') {
    const launch = Math.max(race.startAt,now-lag);
    if(launch < until(p.jumpAt,jump.cooldown))return;
    p.jumpAt = launch;
  } else if (action.type === 'hit') {
    // A client sees a delayed snapshot and the tap travels back. Trust only
    // measured latency, never a beat number or timestamp provided by a client.
    const at = now - race.startAt - lag;
    const BEAT=race.interval;
    const slot = Math.round(at/BEAT)*BEAT;
    const beat = p.beats.indexOf(slot);
    const offset = ruleMs(at-slot);
    if (beat<0 || Math.abs(offset)>race.window) {
      p.missAt=now;
      p.restMiss=beat<0&&slot>0;
      p.offset=slot===0 ? at-BEAT : offset;
      buck(p,now);
    } else if (beat > p.lastBeat) {
      const previous=p.cruise;
      p.offset=offset;
      const perfect=Math.abs(offset)<=race.perfect,divine=Math.abs(offset)<=race.divine;
      if(perfect)p.perfects++;
      if(divine)p.divines++;
      p.perfectRun=perfect?(beat===p.lastBeat+1?p.perfectRun:0)+1:0;
      p.combo = beat===p.lastBeat+1 ? p.combo+1 : 1;
      p.bestCombo = Math.max(p.bestCombo,p.combo);
      if(p.combo%8===0){p.bonusAt=now;p.level++}
      if(p.combo%(race.course==='party'?8:16)===0)p.strikes=Math.min(2,p.strikes+1);
      charge(p,(divine?7:perfect?5:2)+(p.combo%8===0?10:0)+(beat===0&&perfect?5:0),draft(race,p));
      p.lastBeat = beat;
      p.lastHitAt = now;
      p.level++;
      p.cruise=cruise(p.level);
      p.hitCount++;
      // Never skip the next collision or finish by compensating for latency.
      p.distance=Math.min(race.hurdles[p.nextHurdle]??race.trackLength,p.distance+lag*(p.cruise-previous)/1000);
    }
    p.speed = pace(p, now);
  } else if (action.type === 'attack'||action.type==='parry') {
    // The incoming side becomes a single-use parry. Players without a
    // whip charge can always defend, even if the attacker moves away.
    if(action.type==='parry'){
      const warning=p.incoming;
      if(!warning||warning.at!==action.warning||action.side!==warning.side||warning.tried)return;
      warning.tried=true;
      const remaining=ruleMs(warning.at-now+lag);
      if(remaining>350)return 'Zu früh pariert!';
      p.parryAt=now;
      p.shieldUntil=now+SHIELD;
      p.incoming=null;
      p.defended++;
      const attacker=race.players.find(q=>q.id===warning.id);
      if(remaining<=140&&active(attacker)&&attacker.turboUntil<=now&&attacker.shieldUntil<=now){
        p.counterAt=now;
        p.landed++;
        strike(attacker,p,now);
      }
      return;
    }
    if(p.incoming||!p.strikes||now<until(p.attackAt,900))return;
    const target = rival(race, p, action.side);
    if (!target) return 'Gerade kein passender Gegner. Deine Gerte bleibt bereit.';
    if (target.incoming||now<Math.max(target.shieldUntil,target.turboUntil))return 'Dieser Jockey ist noch kurz geschützt.';
    p.attackAt = now;
    p.attackSide = action.side;
    p.attackUsed = true;
    p.strikes--;
    target.received++;
    target.incoming={id:p.id,at:now+race.warning,side:action.side==='left'?'right':'left'};
  }
}
