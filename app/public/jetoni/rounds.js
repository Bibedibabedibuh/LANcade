function exitGame(){
  if(exited)return;
  exited=true;
  stopSocket();
  stopVictory();deliveries=[];
  S=null;mode='closed';$('app').hidden=true;$('toast').hidden=true;
  window.dispatchEvent(new Event('leaveArcade'));audio?.close().catch(()=>{});
  party.back()
}
function restartMenu(){
  if(!host()||mustSpin())return;
  const training=S.training;
  modal('restart','Neu starten?',
    '<p>'+(training?'Du kannst das Training zurücksetzen oder die Lobby für deine LAN-Runde öffnen.':'Alle '+S.players.length+' Teilnehmer bleiben dabei. Jetonis, Pegel, Kredite, Jackpot und Uhr werden zurückgesetzt.')+
    '</p><div class="card">'+roundTerms()+'</div>'+
    '<button id="restartNow" class="full pink">'+(training?'Training neu starten':'Jetzt neu starten')+'</button>'+
    '<button id="regroup" class="full">LAN-Lobby öffnen</button>'+
    '<p class="muted">In der Lobby können weitere Spieler beitreten. Du startest, sobald alle da sind.</p>'+
    '<button id="cancelRestart" class="full">Abbrechen</button>');
  on('restartNow',()=>request('restart'));
  on('regroup',()=>{lobbyDraft=null;request('regroup')});
  on('cancelRestart',closeDialog)
}
on('restart',restartMenu);
function result(){
  if(!S?.players||mode!=='done')return;
  const list=S.players.slice().sort((a,b)=>b.score-a.score);
  const win=S.survivor>=0?[S.players[S.survivor]]:list.filter(p=>p.score===list[0].score);
  const draw=S.bustEnd&&list[0].score===0;
  const reason=draw?'Alle pleite':S.survivor>=0?'Sofortsieg':win.length>1?'Geteilter Sieg':'Rundensieg';
  const names=draw?'Unentschieden':win.map(p=>esc(p.name)).join(' &amp; ');
  const headline=draw?'Alle Jetonis sind weg.':S.survivor>=0?'Alle anderen sind pleite.':'Endstand nach Verrechnung der Kredite.';
  const choice=host()?(S.training?'Neue Runde startet ein frisches Training.':'Neue Runde öffnet die Lobby. Quit beendet die Partie für alle.'):'Neue Runde meldet dich beim Host bereit.';
  modal('result','<span class="winHeading">★ '+reason+' ★</span>',
    '<div class="podium"><img alt="" src="'+trophyArt().toDataURL()+'"><div class="champ">'+names+'</div>'+
    (draw?'':'<div class="winnings"><i class="token"></i> '+win[0].score+(win[0].score===1?' Jetoni':' Jetonis')+'</div>')+
    '<p>'+headline+'</p></div><div class="finalScores">'+list.map((p,i)=>
      '<div class="finalPlayer"><small>'+(list.findIndex(x=>x.score===p.score)+1)+'.</small><span style="color:'+colors[p.id]+'">'+esc(p.name)+(p.id===S.me?' · DU':'')+'</span><small data-rematch="'+p.id+'"></small><b>'+p.score+'</b></div>').join('')+
    '</div><div class="actions replay"><button id="again" class="pink">Neue Runde</button><button id="quit">Quit</button></div><small id="rematchInfo">'+choice+'</small>');
  on('again',()=>{
    if(!host())return request('ready');
    if(S.training)return request('demo');
    request('lobby',{minutes:S.minutes,startCash:S.startCash})
  });
  on('quit',()=>request('quit'));
  refreshResult()
}
function refreshResult(){
  if(shown!=='result'||mode!=='done')return;
  for(const node of document.querySelectorAll('[data-rematch]')){
    const p=S.players[+node.dataset.rematch];
    const label=p?.left?'Raus':p?.ready?'Bereit ✓':'';
    if(node.textContent!==label)node.textContent=label
  }
  if(me().ready&&!host()){
    $('again').disabled=true;$('again').textContent='Bereit ✓';
    $('rematchInfo').textContent='Du bist dabei. Warte auf die Lobby des Hosts.'
  }
}
