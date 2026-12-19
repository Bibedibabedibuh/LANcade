'use strict';

// LANcade supplies the identity, room URL and QR code. No second login and
// no direct connection to a separate network service are needed.
const party=window.parent.PARTY;
let socket, retry, lastPacket=0, serial=0, suspended=false, currentInvite=null;
const pending=new Map();

function updateInvite(force=false){
  if(!force&&currentInvite===party.url)return;
  currentInvite=party.url;
  const qr=party.qr();
  for(const image of [$('miniQR'),$('qr')]){
    if(!image)continue;
    image.hidden=!qr;
    if(qr)image.src=qr;
    else image.removeAttribute('src')
  }
  if($('partyLink'))$('partyLink').textContent=qr?party.url:'Einladung öffnen'
}

function pendingDrops(){
  let count=0;
  for(const task of pending.values())if(task.cmd==='drop'&&task.round===S.round)count++;
  return count
}

function request(cmd='state',data={},after){
  if(exited||suspended||socket?.readyState!==WebSocket.OPEN)return;
  const idRequest=++serial,round=S?.round;
  if(after||cmd==='drop')pending.set(idRequest,{cmd,round,after});
  socket.send(JSON.stringify({cmd,round,...data,idRequest}))
}

function stopSocket(){
  clearTimeout(retry);
  pending.clear();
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
  const ws=socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/socket/jetoni');
  ws.onopen=()=>{if(ws===socket&&document.hidden)request('idle')};
  ws.onmessage=e=>{
    if(socket!==ws)return;
    const d=JSON.parse(e.data);
    lastPacket=Date.now();
    $('connect').hidden=true;
    const task=pending.get(d.ack);
    pending.delete(d.ack);
    sync(d);
    if(!d.error&&task?.after&&d.players&&task.round===d.round&&!exited&&!mustSpin()&&d.mode!=='done')task.after()
  };
  ws.onclose=e=>{
    if(socket!==ws||exited||suspended)return;
    pending.clear();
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
  }else if(S?.players)updateInvite()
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
