import { randomUUID } from 'node:crypto';

// These games always return to setup before they can start another match.
const setupFirst=new Set(['brickstorm','castle','galaxy','jetoni','kart95','motocross','panic','tauziehen','thronewars']);

export function createReadiness(game,session){
  // Votes belong to a particular game connection. Replacing a tab, leaving
  // a seat or reconnecting must never transfer a vote to the new connection.
  let phase,key;
  const seats=new Map(),votes=new Set();
  function reset(){
    phase=key=null;
    seats.clear();
    votes.clear();
  }
  function snapshot(status,users){
    if(status.phase==='running'||(game==='jetoni'&&status.training)||
      (status.phase==='finished'&&(session||setupFirst.has(game)))){
      reset();
      return null;
    }
    if(phase!==status.phase){
      reset();
      phase=status.phase;
    }
    const live=new Map();
    for(const u of users){
      const ws=u.playing.get(game);
      if(ws?.readyState!==1||u.gameTabs.get(game)?.watch)continue;
      if(status.playerIds?.includes(u.id)||status.portraitKeys?.includes(u.portraitKey))live.set(u,ws);
    }
    for(const [u,ws] of seats)if(live.get(u)!==ws){
      votes.delete(u);
      seats.delete(u);
      key=null;
    }
    for(const [u,ws] of live)if(!seats.has(u)){
      seats.set(u,ws);
      key=null;
    }
    key??=randomUUID();
    const players=[...seats.keys()].map(u=>({id:u.id,name:u.name,ready:votes.has(u)}));
    return {key,players,all:votes.size===seats.size&&[...seats.keys()].some(u=>u.host)};
  }
  function vote(u,tab,msg){
    const ws=seats.get(u);
    if(!ws||ws.protocol!==tab.protocol||msg.key!==key||typeof msg.ready!=='boolean')return false;
    if(msg.ready===votes.has(u))return false;
    if(msg.ready)votes.add(u);
    else votes.delete(u);
    return true;
  }
  return {snapshot,vote,reset};
}
