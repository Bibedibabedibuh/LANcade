import { randomUUID } from 'node:crypto';

// These games always return to setup before they can start another match.
const setupFirst=new Set(['brickstorm','castle','galaxy','jetoni','kart95','motocross','panic','tauziehen','thronewars']);
const setupPhases=new Set(['lobby','waiting','setup']);

export function createReadiness(game,session,clock=()=>performance.now()){
  // Votes belong to a particular game connection. Replacing a tab, leaving
  // a seat or reconnecting must never transfer a vote to the new connection.
  let phase,key,owner,autoAt,expiredKey;
  const seats=new Map(),votes=new Set();
  function reset(){
    phase=key=null;
    owner=autoAt=expiredKey=null;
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
    // The existing server refresh drives the clock. A guest changing seats or
    // voting can't postpone it. Leaving the host seat ends this countdown.
    const host=[...seats.keys()].find(u=>u.host);
    const connection=setupPhases.has(phase)&&host?seats.get(host):null;
    if(owner!==connection){
      owner=connection;
      autoAt=owner?clock()+60000:null;
      expiredKey=null;
    }
    if(autoAt!==null&&!expiredKey&&clock()>=autoAt){
      expiredKey=key;
      for(const player of seats.keys())votes.add(player);
    }
    const players=[...seats.keys()].map(u=>({id:u.id,name:u.name,ready:votes.has(u)}));
    return {key,players,all:!!host&&votes.size===seats.size,
      autoAt:expiredKey&&expiredKey!==key?null:autoAt,autoDue:expiredKey===key};
  }
  function vote(u,tab,msg){
    const ws=seats.get(u);
    if(!ws||ws.protocol!==tab.protocol||msg.key!==key)return false;
    if(msg.type==='readyAll'){
      // One vote per current human seat. No override carries over to another
      // connection, and everyone can still withdraw before the separate start.
      if(!u.host||!tab.protocol||votes.size===seats.size)return false;
      for(const player of seats.keys())votes.add(player);
      return true;
    }
    if(typeof msg.ready!=='boolean'||msg.ready===votes.has(u))return false;
    if(msg.ready)votes.add(u);
    else votes.delete(u);
    return true;
  }
  return {snapshot,vote,reset};
}
