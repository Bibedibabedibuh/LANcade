'use strict';

// Jetoni uses the existing LANcade party session.
const party=window.parent.PARTY;
let socket, retry, lastPacket=0, serial=0, suspended=false;
const pending=new Map();

function pendingDrops(){
  let count=0;
  for(const task of pending.values())if(task.cmd==='drop'&&task.round===S.round)count++;
  return count
}
// Keep the wallet authoritative. Only the controls subtract unresolved orders.
function availableCash(){
  let cash=me().cash;
  for(const task of pending.values())if(task.round===S.round)cash-=task.cost;
  return Math.max(0,cash)
}

function request(cmd='state',data={},after){
  if(party.watching)return;
  if(exited||suspended||socket?.readyState!==WebSocket.OPEN)return;
  const idRequest=++serial,round=S?.round;
  const cost=cmd==='drop'?1:cmd==='buy'?S.prices[data.item]:0;
  if(after||cost)pending.set(idRequest,{cmd,round,after,cost});
  socket.send(JSON.stringify({cmd,round,...data,idRequest}));
  if(cost)syncShop(S)
}

function clearRequests(){
  const refresh=S?.players&&pending.size;
  pending.clear();
  if(refresh)syncShop(S)
}
function stopSocket(){
  clearTimeout(retry);
  clearRequests();
  const ws=socket;
  socket=null;
  ws?.close()
}

function openSocket(){
  if(exited||suspended)return;
  // Recover server state after reconnect without replaying purchases,
  // gifts, loans, attacks or other commands from the previous connection.
  stopSocket();
  lastPacket=Date.now();
  const ws=socket=party.gameSocket(window);
  ws.onopen=()=>{if(ws===socket&&document.hidden)request('idle')};
  ws.onmessage=e=>{
    if(socket!==ws)return;
    const d=JSON.parse(e.data);
    lastPacket=Date.now();
    $('connect').hidden=true;
    if(d.trayAck){
      // The board clock and coin interpolation belong to the last full frame.
      if(S?.players&&S.round===d.round&&d.clock>=S.clock){
        S.trayAnchor=d.trayAnchor;
        S.holdUntil=d.holdUntil
      }
      return
    }
    const task=pending.get(d.ack);
    pending.delete(d.ack);
    if(S?.round!==d.round)pending.clear();
    sync(d);
    if(d.error&&task?.cmd==='drop'&&task.round===d.round)markDropBlocked();
    if(!d.error&&task?.after&&d.players&&task.round===d.round&&!exited&&!mustSpin()&&!d.lastPush&&d.mode!=='done')task.after()
  };
  ws.onclose=e=>{
    if(socket!==ws||exited||suspended)return;
    clearRequests();
    $('connect').hidden=false;
    if(e.code>=4001&&e.code<=4004){
      suspended=true;
      $('app').inert=true;
      $('connect').textContent=e.code===4002?'Dieses Spiel ist in einem anderen Tab geöffnet.':e.code===4003?'Deine Sitzung ist abgelaufen. Öffne die Party erneut.':'Spiel geschlossen. Zurück zur Party-Lobby.';
      return
    }
    retry=setTimeout(openSocket,1100)
  }
}

function checkConnection(){
  if(exited||suspended||document.hidden)return;
  if(Date.now()-lastPacket>10000){
    $('connect').hidden=false;
    openSocket()
  }
}
if(party){
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)return request('idle');
    checkConnection();
    request('state')
  });
  window.addEventListener('pagehide',()=>{suspended=true;stopSocket()});
  window.addEventListener('pageshow',e=>{if(e.persisted){suspended=false;openSocket()}});
  window.addEventListener('online',checkConnection);
  setInterval(checkConnection,1500);
  requestAnimationFrame(loop);
  openSocket()
}else location.replace('/?spiel=jetoni');

parent.PARTY?.tv?.(window,()=>({...S,subject:S?.players?.[S.me]}))
