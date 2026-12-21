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
    '<p>'+(training?'Du kannst das Training zurücksetzen oder die Lobby für deine LAN-Runde öffnen.':'Die Runde endet. Jetonis, Pegel, Kredite, Jackpot und Uhr werden zurückgesetzt.')+
    '</p><div class="card">'+roundTerms()+'</div>'+
    '<button id="restartNow" class="full pink">'+(training?'Training neu starten':'Zurück in die LAN-Lobby')+'</button>'+
    (training?'<button id="regroup" class="full">LAN-Lobby öffnen</button>':'')+
    '<p class="muted">In der Lobby können weitere Spieler beitreten. Wenn alle auf „Bereit“ gedrückt haben, kannst du starten.</p>'+
    '<button id="cancelRestart" class="full">Abbrechen</button>');
  on('restartNow',()=>{lobbyDraft=null;request(training?'restart':'regroup')});
  on('regroup',()=>{lobbyDraft=null;request('regroup')});
  on('cancelRestart',closeDialog)
}
on('restart',restartMenu);

let finalView
const ceremonyReady=import('../ceremony.js').then(({gameReport})=>{
  finalView=gameReport('Jetoni Wars')
})
async function result(){
  await ceremonyReady
  if(!S?.players||mode!=='done'||!S.report)return
  $('overlay').hidden=true
  $('app').inert=true
  shown='result'
  const draw=S.bustEnd&&S.players.every(p=>p.score===0)
  const rows=S.players.map(p=>({...p,own:!S.watch&&p.id===S.me,ready:p.id,
    rank:1+S.players.filter(q=>q.score>p.score).length,detail:S.survivor>=0?'Sofortsieg':'Nach Verrechnung der Kredite',
    values:[p.inserted,p.netGifts,p.score]})).sort((a,b)=>a.rank-b.rank)
  finalView.present({rows,report:S.report,host:host(),session:party.session,canAdvance:!S.watch,
    send:m=>{if(socket?.readyState===1)socket.send(JSON.stringify(m))},
    columns:['Würfe','Geschenke','Jetonis'],meta:S.training?'Training':'Finale',
    summary:()=>draw?{label:'Alle pleite',name:'Unentschieden',info:'Alle Jetonis sind weg.'}:null,
    again:!S.watch&&(()=>!host()?request('ready'):S.training?request('demo'):request('lobby',{minutes:S.minutes,startCash:S.startCash})),
    back:()=>S.watch?party.back():request('quit'),backLabel:'Verlassen',
    note:()=>party.session||S.watch?'':host()?'Neue Runde öffnet die Lobby.':'Melde dich für die nächste Runde bereit.',
    onStep:({done})=>{if(done&&!draw)celebrateVictory();refreshResult()}
  })
  refreshResult()
}
function refreshResult(){
  for(const node of document.querySelectorAll('[data-rematch]')){
    const p=S.players[+node.dataset.rematch]
    node.textContent=p?.left?'Raus':p?.ready?'Bereit ✓':''
  }
  $('again').disabled=me().ready&&!host()
  if($('again').disabled){
    $('again').textContent='Bereit ✓'
    $('reportNote').textContent='Du bist dabei. Warte auf die Lobby des Hosts.'
  }
}
