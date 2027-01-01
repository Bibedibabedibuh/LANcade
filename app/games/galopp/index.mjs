import {createBotNames} from '../../bot-names.mjs'
import { racePortraits } from '../../public/galopp/portraits.js';
import {personas} from '../../public/galopp/personas.js'
import {getCourse} from '../../public/galopp/courses.js'
import {Presentation} from '../../presentation.mjs'
import {raceAwards} from './awards.mjs'
import { makeRace, ride, rival } from './race.mjs';
import { raceClock, validLevel } from './bots.mjs';

const CAPACITY = 12;
const REJOIN_MS = 15000;
const online = client => client.ws?.readyState === 1;
const seat = ({id, name, avatar}) => ({id, name, avatar, ws: null, expiresAt: Infinity, rtt: 0});
const send = (client, message) => {
  if (online(client)) client.ws.send(JSON.stringify(message));
};

// The party server owns identity and access. Only admit new riders between
// races, otherwise new connections are spectators until the next start.
export function createGame({broadcastView,beforeStart,onStart,host, session = false, onChange, onResult, clock = () => performance.now()}) {
  const podium=new Presentation(session)
  const clients = new Map([[host.id, seat(host)]]);
  const botName = createBotNames(() => clients.values(), () => bots)
  const bots = [];
  let course='classic';
  let race = null, advanceTo, closed = false;
  const running = () => race && race.phase !== 'finished';
  const rider = id => race?.players.find(p => p.id === id);
  const seats = () => [...clients.values()].slice(0, CAPACITY);
  function trimBots() {
    bots.splice(Math.max(0, CAPACITY - clients.size));
  }
  function configureBot({action, level, id,style}) {
    const index = bots.findIndex(b => b.id === id);
    if (action === 'clear') bots.length = 0;
    else if (action === 'remove' && index >= 0) bots.splice(index, 1);
    else if (action === 'level' && index >= 0 && validLevel(level)) bots[index].botLevel = level;
    else if(action==='style'&&index>=0&&personas.some(([key])=>key===style))bots[index].style=style;
    else if (['add','fill'].includes(action) && validLevel(level) && clients.size + bots.length < CAPACITY) {
      do {
        let n = 1;
        while (bots.some(b => b.id === 'galopp-ki-' + n)) n++;
        bots.push({id: 'galopp-ki-' + n, get name(){return botName(this.id)}, botLevel: bots.at(-1)?.botLevel ?? level,style:bots.at(-1)?.style??'mix'});
      } while (action === 'fill' && clients.size + bots.length < CAPACITY);
    } else return;
    changed();
  }
  function lineup(humans) {
    const colors = Array.from({length: CAPACITY}, (_, i) => i).filter(i => !humans.some(p => p.avatar === i));
    return humans.map(c => ({id:c.id, name:c.name, avatar:c.avatar, online:online(c)}))
      .concat(bots.map((bot, i) => ({...bot, online:true, avatar:colors[i],
        persona:bot.style==='mix'?personas[1+i%(personas.length-1)][0]:bot.style})));
  }
  function status() {
    const players = race?.players ?? seats().concat(bots);
    return {
      phase: running() ? 'running' : race ? 'finished' : 'lobby',
      count: players.length, max: CAPACITY, names: players.map(p => p.name), spectate: true,
      playerIds: players.filter(p => p.botLevel == null && !p.dnf).map(p => p.id),
      replaceable: !race && bots.length > 0,
    };
  }
  function broadcast(frame = false, recipient = null) {
    const state = race ?? makeRace(lineup(seats()), clock(), false,course);
    let spectators = 0;
    for (const c of clients.values()) {
      if (online(c) && !state.players.some(p => p.id === c.id && !p.dnf)) spectators++;
    }
    const players = state.players.map(rider => {
      // Share the score as runs, not a second copy of every 500 ms timestamp
      // for all twelve lanes. A reconnect always gets the complete score.
      const {beats,planAt,plannedFences,flatRun,history,...p}=rider;
      const portrait=clients.get(p.id)?.portrait
      if(portrait)p.portrait=portrait
      const groups=[];
      for(const at of beats){
        const tail=groups.at(-1);
        if(tail&&at===tail[0]+tail[1]*state.interval)tail[1]++;
        else groups.push([at,1]);
      }
      return {...p, groups, leftId: rival(state, p, 'left')?.id ?? null, rightId: rival(state, p, 'right')?.id ?? null};
    });
    const data = JSON.stringify({type: 'state', state: {...state, report:podium.snapshot(),players, hostId: host.id, session: !!session, spectators}});
    if(!recipient)broadcastView?.(data);
    for (const c of clients.values()) {
      if ((!recipient || c===recipient) && online(c) && (!frame || c.ws.bufferedAmount < 65536)) c.ws.send(data);
    }
  }
  function changed() {
    if (closed) return;
    broadcast();
    onChange?.();
  }
  function step(now) {
    // Check before scoring, including a delayed frame or a reconnect between frames.
    // Leadership can change while a rider is offline. The deadline must not.
    let finished = false, expired;
    for (const c of clients.values()) {
      if (c.expiresAt <= now) (expired ??= []).push(c);
    }
    if (expired) {
      // Resolve crossings up to each deadline in order, even after a slow frame.
      for (const c of expired.sort((a,b) => a.expiresAt - b.expiresAt)) {
        if (running() && advanceTo(c.expiresAt)) finished = true;
        remove(c);
      }
      if (!finished && !running()) changed();
    }
    if (!finished && (!running() || !advanceTo(now))) return;
    podium.begin(race.players.length,raceAwards(race),()=>broadcast(),race.photo?3800:0)
    // Send the photo finish before the party changes rooms. A race cannot
    // transition to finished a second time on another input, tick or close.
    broadcast();
    const dnfIds = race.players.filter(p => p.dnf && p.botLevel == null).map(p => p.id);
    onResult?.({...(dnfIds.length ? {dnfIds} : {}), places: race.places.map(place => [...place]),
      participants: race.players.filter(p => p.botLevel == null).map(p => p.id)});
    if (!closed) onChange?.();
    return true;
  }
  function updateUser({id, name, avatar}) {
    const client = clients.get(id);
    if (closed || !client) return;
    Object.assign(client, {name, avatar});
    if (rider(id)) Object.assign(rider(id), {name, avatar});
    changed();
  }
  function remove(client) {
    clients.delete(client.id);
    const p = rider(client.id);
    if (running() && p && p.finishAt === null) {
      p.dnf = true;
      p.speed = 0;
      // An audience alone must not keep an abandoned bot race running.
      if (!race.players.some(q => q.botLevel == null && !q.dnf)) {
        for (const q of race.players) if (q.finishAt === null) {
          q.dnf = true;
          q.speed = 0;
        }
      }
    }
  }
  function disconnect(client, explicit) {
    const p = rider(client.id);
    client.ws = null;
    if (p) p.online = false;
    if (explicit || (race && !p) || (!race && !seats().includes(client))) {
      remove(client);
      if (step(clock())) return;
    } else {
      client.expiresAt = clock() + REJOIN_MS;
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
  // Audience sockets get no access to the rider/host command dispatcher.
  function react(client,msg){
    if(!running()||msg?.type!=='react'||!['cheer','boo','laugh'].includes(msg.kind))return;
    const own=rider(client.id),target=rider(msg.id),now=clock();
    if(own&&!own.dnf&&own.finishAt==null||!target||target.dnf||target.finishAt!=null)return;
    if(now<(client.reactAfter??0)||now<(race.reaction?.at??-Infinity)+500)return;
    client.reactAfter=now+1800;
    race.reaction={id:target.id,kind:msg.kind,at:now};
  }
  function handle(client, msg) {
    const error = message => send(client, {type: 'error', message});
    // Private lobby echo. Never feed rehearsal timings back into race RTT.
    if(msg.type==='rehearse'){
      if(!race && Number.isSafeInteger(msg.seq) && msg.seq>0)
        send(client,{type:'rehearsed',seq:msg.seq,ping:client.lastPing})
      return
    }
    podium.handle(msg,client.id===host.id,rider(client.id)?.dnf === false)
    if (msg.type === 'leave') return leave(client);
    if(msg.type==='react')return react(client,msg);
    if(msg.type==='course'){
      if(client.id!==host.id)return error('Nur der Host darf die Strecke wählen.');
      if(!race&&getCourse(msg.id)&&course!==msg.id){course=msg.id;changed()}
      return;
    }
    if(msg.type==='portrait'){
      if(!race&&seats().includes(client)&&Number.isInteger(msg.index)&&msg.index>=0&&msg.index<=racePortraits.length&&msg.index!==(client.portrait||0)){
        client.portrait=msg.index
        broadcast()
      }
      return
    }
    if (msg.type === 'bot') {
      if (client.id !== host.id) return error('Nur der Host darf die Bots einstellen.');
      if (!race) configureBot(msg);
      return;
    }
    if (msg.type === 'start' || msg.type === 'lobby') {
      if (client.id !== host.id) return error('Nur der Host darf das Rennen starten.');
      if (running() || (session && race)) return;
      if (msg.type === 'lobby') return returnToLobby();
      const roster = [...clients.values()].filter(online).slice(0, CAPACITY);
      podium.stop()
      trimBots();
      race = makeRace(lineup(roster), clock(),true,course);
      advanceTo = raceClock(race);
      onStart?.(roster.map(p=>p.id),3000);
      return changed();
    }
    if (!running() || !['hit','attack','parry','jump','turbo'].includes(msg.type) || !rider(client.id)) return;
    // Echoed round identity only. Legacy clients omit it, and only the
    // server clock and measured RTT may determine the time of an action.
    if (msg.startAt !== undefined && msg.startAt !== race.startAt) return;
    if (step(clock())) return;
    const reason = ride(race, client.id, msg, client.rtt);
    if (reason) error(reason);
    // Let the player hear the server verdict without waiting up to 40 ms
    // for the next spectator frame. Duplicate inputs never replay the sound.
    if(msg.type==='hit'){
      const p=rider(client.id);
      if(p.lastHitAt===race.now||p.missAt===race.now)broadcast(true,client);
    }
  }

  function probe(client) {
    if (!online(client) || !client.ws.ping || client.ws.bufferedAmount > 8192) return;
    client.sent = clock();
    client.ws.ping('galopp/' + client.sent);
  }
  function watch(ws,user) {
    send({ws},{type:'welcome',id:user.id});
    const viewer={id:user.id}
    ws.on('message',raw=>{
      if(closed||ws.readyState!==1||raw.length>256)return
      let msg
      try{msg=JSON.parse(raw)}catch{return}
      react(viewer,msg)
    })
    broadcast();
  }
  function connect(ws, user) {
    if (closed) return ws.close(4001);
    const now = clock();
    if (clients.get(user.id)?.expiresAt <= now) step(now);
    const client = clients.get(user.id) ?? seat(user);
    const old = client.ws;
    client.expiresAt = Infinity;
    client.ws = ws;
    client.rtt = 0;
    client.lastPing = null;
    client.sent = null;
    clients.set(client.id, client);
    if (!race) trimBots();
    if (old && old !== ws) old.close(4002);
    const samples = [];
    ws.on('pong', raw => {
      if (closed || client.ws !== ws || raw.toString() !== 'galopp/' + client.sent) return;
      const delay = clock() - client.sent;
      client.sent = null;
      if (delay < 0 || delay > 500) return;
      client.lastPing = delay;
      samples.push(delay);
      if (samples.length > 5) samples.shift();
      client.rtt = Math.min(...samples);
    });
    ws.on('error', () => {});
    ws.on('close', () => {
      if (!closed && client.ws === ws) disconnect(client, false);
    });
    ws.on('message', raw => {
      if (closed || client.ws !== ws || raw.length > 512) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if(client.id===host.id&&msg?.type==='start'&&beforeStart)return beforeStart(ws,()=>handle(client, msg))
      if (msg && typeof msg === 'object') handle(client, msg);
    });
    send(client, {type: 'welcome', id: client.id});
    probe(client);
    if (rider(user.id)) rider(user.id).online = true;
    updateUser(user);
  }
  const frames = setInterval(() => {
    if (!step(clock()) && running()) broadcast(true);
  }, 40).unref();
  const probes = setInterval(() => {
    for (const c of clients.values()) probe(c);
  }, 2500).unref();
  function close() {
    podium.stop()
    closed = true;
    clearInterval(frames);
    clearInterval(probes);
    for (const c of clients.values()) {
      c.ws?.close(4001);
    }
    clients.clear();
  }
  function returnToLobby(){
    podium.stop();
    race = advanceTo = null;
    trimBots();
    changed();
  }
  return {returnToLobby,
    debugState:()=>race,
    presentationDone:podium.finished,watch, connect, status, leave, updateUser, close};
}
