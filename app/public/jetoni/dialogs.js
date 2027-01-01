function modal(id,title,html){
  if(mustSpin()&&id!=='duel')return;
  $('overlay').classList.toggle('shopSheet',id==='pocket'||id==='purchase');
  $('body').parentElement.setAttribute('aria-modal','true');
  $('app').inert=id!=='purchase';
  $('body').classList.toggle('lc-setup',id==='lobby'||id==='join');
  shown=id;$('body').innerHTML='<h2>'+title+'</h2>'+html;$('overlay').hidden=false;$('close').hidden=id==='join';
  $('body').parentNode.scrollTop=0
}
function closeDialog(){
  if(mustSpin()||exited||(shown==='join'&&!S?.players))return;
  const shop=shown==='purchase'||shown==='pocket';
  const product=shop&&$('body').querySelector('[data-choice]')?.dataset.choice;
  shown='';$('overlay').hidden=true;$('app').inert=false;
  if(shop&&!S?.lastPush&&mode!=='done'){
    const origin=innerWidth<975?$('pocketShop'):document.querySelector('#bar [data-product="'+product+'"]')||$('drop');
    origin.focus({preventScroll:true})
  }
}
$('close').onclick=closeDialog;$('overlay').onclick=e=>{if(e.target===$('overlay')&&shown!=='join')closeDialog()};
function on(id,fn){if($(id))$(id).onclick=fn}
function joinPage(){
  const ready=['demo','lobby'].includes(mode);
  const canJoin=ready&&S.count<12;
  const info=!ready?'In der nächsten Runde kannst du wieder mitspielen.':
    !canJoin?'Alle 12 Plätze sind belegt. Warte auf einen freien Platz.':'Du hast aktuell keinen Platz in dieser Runde.';
  modal('join','<img class="join-logo" src="'+$('logo').toDataURL()+'" alt="Jetoni Wars">',
    '<p>'+info+'</p>'+
    (canJoin?'<button id="enter" class="full pink">Als '+esc(party.name)+' beitreten</button>':'')+
    '<button id="returnParty" class="full">Zur Party-Lobby</button>');
  if(canJoin)party.portrait($('enter'),party.id);
  on('enter',()=>request('join'));
  on('returnParty',()=>party.back())
}
const jetoniBotControls=import('../bot-controls.js')
function renderBots(){
  const container=$('botControls')
  if(!container)return
  const humans=S.players.filter(p=>!p.bot).length
  const count=mode==='lobby'?S.players.length-humans:0
  jetoniBotControls.then(({botControls})=>{
    if(!container.isConnected)return
    botControls(container,{host:host(),count,limit:12-humans,
      onChange:action=>request({add:'addBot',remove:'removeBot',fill:'fillBots',clear:'clearBots'}[action])})
  })
}
function renderWaiting(players){
  if(!host()&&$('mins')){
    $('mins').value=durationLabel(S.minutes)
    $('startCash').value=S.startCash
    $('rubberBand').checked=S.rubberBand
  }
  const el=$('waiting')
  const key=JSON.stringify(players.map(p=>[p.id,p.partyId,p.name,p.online,p.bot,p.botLevel,host()]))
  if(el.dataset.roster===key)return
  el.dataset.roster=key
  renderBots()
  if($('start'))$('start').disabled=players.filter(p=>p.online).length<2
  if($('manage'))$('manage').disabled=!players.some(p=>p.id!==S.me&&!p.bot)
  el.replaceChildren()
  players.forEach(p=>{
    const label=document.createElement('span')
    const name=document.createElement('b')
    name.textContent=p.name+(p.online?'':' (offline)')
    label.append(name)
    if(!p.bot)party.portrait(name,p.partyId)
    else name.className='room-bot-name'
    if(p.bot)jetoniBotControls.then(({botSeat})=>{
      if(label.isConnected)botSeat(label,{host:host(),name:p.name,level:p.botLevel,
        change:level=>request('botLevel',{target:p.id,name:p.name,level}),
        remove:()=>request('removeBot',{target:p.id,name:p.name})})
    })
    el.append(label)
  })
}
function showLobby(){
  if(!S?.players)return;
  const admin=host(),waiting=mode==='lobby',config=admin&&mode!=='run';
  modal('lobby',waiting?'Spieler & Runde':'Runde einrichten',
    (waiting?'<div class="card" id="waiting"></div>':'')+
    (config||waiting?'<div class="settings"><label>Rundendauer<input id="mins" type="text" maxlength="24" autocomplete="off" spellcheck="false" aria-describedby="timeHint" placeholder="20min oder 1h" value="'+durationLabel(S.minutes)+'"></label><div class="time-options"><button data-time="20min">20 min</button><button data-time="1h">1 h</button></div></div><small id="timeHint" aria-live="polite"></small>':'')+
    (admin&&(waiting||mode==='demo'&&!S.started)?'<div id="botControls"></div>':'')+
    (config||waiting?'<div class="cash-setting"><label for="startCash">Start-Jetonis<small>1–50 pro Person</small></label><div><button id="cashLess" aria-label="Ein Jetoni weniger">−</button><input id="startCash" type="number" inputmode="numeric" min="1" max="50" step="1" value="'+S.startCash+'" required><button id="cashMore" aria-label="Ein Jetoni mehr">+</button></div></div>':'<p><b>'+roundTerms()+'</b></p>')+
    (config||waiting?'<label class="catch-setting"><input type="checkbox" id="rubberBand" '+(S.rubberBand?'checked':'')+'><span><b>Aufholhilfe</b><small>Ab 10 Jetonis Rückstand bekommst du jeden dritten Einsatz zurück, ab 20 jeden zweiten.</small></span></label>':'')+
    (config?waiting?'<button class="full pink lc-start" id="start" '+(S.players.length<2?'disabled':'')+'>Runde starten</button><button id="manage" class="full">Plätze verwalten</button>':'<p>Der erste Beitritt beendet das Training und öffnet die Lobby.</p><button class="full pink lc-start" id="lobby">Lobby öffnen</button>':waiting?'<p data-room-notice>Warte auf den Host</p>':mode==='run'?'<p>Neue Spieler können in der nächsten Lobby beitreten.</p>':'')+
    (admin&&waiting&&!party.session?'<button id="practice" class="full">Training mit Bots</button>':waiting&&!admin?'<button id="leave" class="full">Zur Party-Lobby</button>':''));
  if(config||waiting){
    const hint=document.createElement('span');
    hint.id='pushHint';
    hint.textContent='Beim Gong endet der Einwurf. Die Schale bleibt bis zum letzten Schub steuerbar.';
    $('mins').closest('.settings').append(hint);
    $('mins').setAttribute('aria-describedby','timeHint pushHint');
  }
  if(waiting&&!admin){
    for(const el of $('body').querySelectorAll(':is(.settings,.cash-setting,.catch-setting) :is(input,button)'))el.disabled=true
  }
  if(config && mode==='demo'){
    const training=document.createElement('button')
    training.id='training'
    training.className='full'
    training.textContent='Training mit Bots'
    training.onclick=closeDialog
    $('body').append(training)
  }
  on('leave',()=>S.watch?party.back():request('quit'));
  if(waiting)renderWaiting(S.players);
  else renderBots();
  if(config)setupDuration();
  on('practice',()=>{
    if(S.players.every(p=>p.id===S.me||p.bot))return request('demo');
    modal('practice','Training starten?','<p>Die anderen Personen verlassen diese Spielrunde.</p>'+
      '<button class="full" id="back">Abbrechen</button><button class="full pink" id="confirmPractice">Training starten</button>');
    on('back',showLobby);
    on('confirmPractice',()=>request('demo'))
  });
  on('manage',manage)
}
function manage(){
  const seats=S.players.map(p=>p.name);
  modal('manage','Plätze freigeben',S.players.filter(p=>p.id!==S.me&&!p.bot).map(p=>'<button class="full" data-kick="'+p.id+'">'+esc(p.name)+' entfernen</button>').join('')+'<button id="back" class="full">Zurück</button>');
  document.querySelectorAll('[data-kick]').forEach(b=>{
    const target=+b.dataset.kick;
    b.onclick=()=>request('remove',{target,name:seats[target]},showLobby)
  });
  on('back',showLobby)
}
function transferLimit(payer){
  return Math.max(0,Math.min(50,payer.cash-1))
}
function transferPreview(payer,amount,due){
  const limit=transferLimit(payer);
  if(!limit)return 'Keine Zahlung möglich. Der letzte Jetoni bleibt beim Geber.';
  if(!Number.isInteger(amount)||amount<1||amount>limit)return '1 Jetoni bleibt beim Geber. Möglich sind 1 bis '+limit+'.';
  const giving=payer.id===S.me;
  const cash=me().cash+(giving?-amount:amount);
  const net=me().score+(giving?due-amount:amount-due);
  return 'Danach hast du '+cash+' verfügbar · '+net+' netto.';
}
function refreshBank(){
  $('give').disabled=!transferLimit(me());
  for(const node of document.querySelectorAll('[data-transfer]')){
    const n=S.notes.find(a=>a.id===+node.dataset.transfer);
    if(!n)continue;
    const payer=S.players[n.to],limit=transferLimit(payer);
    node.textContent=n.type==='loan'&&n.sum<=limit?'Nach Auszahlung bleiben dir '+(payer.cash-n.sum)+' Jetonis.':transferPreview(payer,n.sum,n.type==='beg'?0:n.due);
    for(const action of node.parentElement.querySelectorAll('button[data-a]:not([data-a="no"])'))action.disabled=n.sum>limit;
  }
}
function bank(){
  const li=S.notes.map(n=>{
    const mine=n.from===S.me,other=esc(pname(mine?n.to:n.from));
    if(n.type==='debt')return '<div class="card">'+(mine?'Du schuldest '+other:other+' schuldet dir')+' <b>'+n.due+'</b></div>';
    let act=n.type==='offer'?mine:!mine;
    let line=n.type==='beg'?'bitte um '+n.sum+' Jetonis':n.type==='loan'?'Kreditanfrage über '+n.sum:(n.type==='offer'?'Angebot':'Gegenangebot')+' · '+n.sum+' Jetonis zu '+n.rate+' % = '+n.due;
    return '<div class="card">'+other+' · '+line+(act?'<p data-transfer="'+n.id+'"></p><div class="actions"><button class="pink" data-a="'+(n.type==='loan'?'rate':'ok')+'" data-id="'+n.id+'">'+(n.type==='loan'?'Zins wählen':n.type==='beg'?'Schenken':'Ja')+'</button><button data-a="no" data-id="'+n.id+'">Nein</button></div>'+(n.type==='offer'?'<button class="full" data-a="rate" data-id="'+n.id+'">Gegenangebot</button>':''):'<p>Warte auf Antwort …</p>')+'</div>'
  }).join('');
  modal('bank','Jetoni-Kasse','<div class="actions"><button class="pink" id="beg" '+(me().cash===0?'':'disabled')+'>Betteln</button><button class="pink" id="loan">Leihen</button></div><button id="give" class="full" '+(me().cash<1?'disabled':'')+'><i class="token" aria-hidden="true"></i> Jetonis schenken</button><p>'+(me().cash===0?'Du hast 0 Jetonis. Du kannst um ein Geschenk bitten.':'Betteln geht nur mit <b>0 Jetonis</b>.')+'</p>'+li+'<p>Pro Person und Runde ist ein Kredit möglich. 20 % deiner Gewinne gehen automatisch zurück.</p>'+
    (S.loans.length?'<h2>Alle Abschlüsse</h2>'+S.loans.slice().reverse().map(e=>'<p>'+esc(money(e))+'</p>').join(''):''));
  $('give').after(Object.assign(document.createElement('small'),{textContent:'Beim Schenken und Verleihen behältst du mindestens einen Jetoni.'}));
  refreshBank();
  on('beg',()=>ask('beg'));on('loan',()=>ask('loan'));on('give',()=>ask('give'));
  document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{
    let n=S.notes.find(a=>a.id===+b.dataset.id);if(!n)return bank();
    if(b.dataset.a==='rate')return rate(n);
    request(b.dataset.a,{id:n.id},bank)
  })
}
function rate(n){
  let counter=n.type==='offer';
  modal('rate',counter?'Dein Gegenangebot':'Dein Angebot','<p>'+esc(pname(counter?n.to:n.from))+' · <b>'+n.sum+' Jetonis</b></p><label>Zins in %</label><input id="percent" type="number" inputmode="numeric" min="0" max="50" value="'+(counter?Math.floor(n.rate/2):10)+'"><p id="total"></p><button class="full pink" id="send">Senden</button><button class="full" id="back">Zurück</button>');
  $('percent').oninput=()=>{
    const payer=S.players[n.to],percent=$('percent');
    const due=n.sum+Math.ceil(n.sum*percent.valueAsNumber/100);
    const valid=percent.value!==''&&percent.validity.valid;
    $('send').disabled=!valid||n.sum>transferLimit(payer);
    $('total').textContent=valid?'Rückzahlung '+due+' Jetonis. '+transferPreview(payer,n.sum,due):'Bitte 0 bis 50 % eingeben.';
  };
  $('percent').oninput();on('back',bank);
  on('send',()=>{if(!$('percent').value||!$('percent').reportValidity())return;request(counter?'counter':'ok',{id:n.id,rate:+$('percent').value},bank)})
}
function giftTo(id){
  if(!S?.players||shown||!Number.isInteger(+id)||+id===S.me||!S.players[+id])return;
  ask('give',+id)
}
function ask(cmd,recipient){
  if(cmd==='give'){
    if(!S.started||!['run','demo'].includes(mode))return toast('Schenken geht während der Runde.');
    if(!transferLimit(me()))return toast('Zum Schenken brauchst du mindestens 2 Jetonis. Einer bleibt bei dir.');
    const direct=recipient!==undefined,round=S.round;
    const choices=S.players.filter(p=>p.id!==S.me).map(p=>'<option value="'+p.id+'" '+(p.id===recipient?'selected':'')+'>'+esc(p.name)+'</option>').join('');
    modal('give','Jetonis schenken','<label for="target">An wen?</label><select required id="target"><option value="" disabled '+(direct?'':'selected')+'>Person auswählen</option>'+choices+'</select>'+
      '<div class="cash-setting"><label for="sum">Anzahl<small id="giftLimit"></small></label><div><button id="giftLess" aria-label="Ein Jetoni weniger">−</button><input id="sum" type="number" inputmode="numeric" min="1" step="1" value="1" required style="width:65px;text-align:center;padding:5px;color:var(--gold)"><button id="giftMore" aria-label="Ein Jetoni mehr">+</button></div></div>'+
      '<p id="giftPreview" aria-live="polite"></p><button id="send" class="pink full" disabled>Jetzt schenken</button><button class="full" id="back">'+(direct?'Abbrechen':'Zurück')+'</button>');
    const target=$('target'),sum=$('sum'),send=$('send');
    let sending=false;
    function update(){
      const max=transferLimit(me()),amount=sum.valueAsNumber,id=+target.value;
      sum.max=max;
      $('giftLimit').textContent=max+' verschenkbar';
      $('giftLess').disabled=amount<=1;
      $('giftMore').disabled=amount>=max;
      const valid=target.value!==''&&id!==S.me&&S.players[id]&&sum.validity.valid;
      send.disabled=sending||!valid;
      $('giftPreview').textContent=(valid?amount+(amount===1?' Jetoni':' Jetonis')+' für '+pname(id)+'. ':'')+transferPreview(me(),amount,0);
      return valid
    }
    target.onchange=sum.oninput=update;
    sum.onfocus=()=>sum.select();
    on('giftLess',()=>{sum.stepDown();update()});
    on('giftMore',()=>{sum.stepUp();update()});
    on('back',direct?closeDialog:bank);
    on('send',()=>{
      if(sending||S.round!==round||!update())return;
      sending=true;send.disabled=true;
      request('give',{target:+target.value,sum:sum.valueAsNumber},()=>{if(shown==='give'&&$('send')===send)closeDialog()});
      setTimeout(()=>{if(shown==='give'&&$('send')===send){sending=false;update()}},4500)
    });
    update();return
  }
  const beg=cmd==='beg';
  if(beg&&me().cash!==0)return bank();
  let opts=S.players.filter(p=>p.id!==S.me).map(p=>'<option value="'+p.id+'" '+(!beg&&S.used.includes(p.id)?'disabled':'')+'>'+esc(p.name)+' · '+p.cash+' Jetonis'+(!beg&&S.used.includes(p.id)?' · genutzt':'')+'</option>').join('');
  modal(beg?'beg':'ask',beg?'Betteln':'Kredit anfragen','<label>Bei wem?</label><select id="target">'+opts+'</select><label>Wie viele Jetonis? (1–50)</label><input id="sum" type="number" min="1" max="50" inputmode="numeric" required value="'+(beg?5:10)+'"><p>'+(beg?'Ein Geschenk ohne Rückzahlung. Sobald du wieder Jetonis hast, verfällt die Anfrage.':'Der Geldgeber bietet einen Zins an. Du kannst einmal kontern.')+'</p><button id="send" class="pink full">Anfragen</button><button class="full" id="back">Zurück</button>');
  const target=$('target'),sum=$('sum'),hint=document.createElement('p');
  sum.after(hint);
  function updateLimit(){
    const payer=S.players[+target.value];
    const max=target.value?transferLimit(payer):0;
    sum.max=max;
    $('send').disabled=!max||!sum.validity.valid;
    hint.textContent=max?'Bis zu '+max+' Jetonis. Einer bleibt beim Geber.':'Keine Zahlung möglich. Der letzte Jetoni bleibt beim Geber.';
  }
  target.onchange=sum.oninput=updateLimit;
  updateLimit();
  if(+sum.max>0&&+sum.value>+sum.max){sum.value=sum.max;updateLimit()}
  on('back',bank);on('send',()=>{
    if(!$('target').value)return toast('Keine Person verfügbar.');
    if(!$('sum').reportValidity())return;
    request(cmd,{target:+$('target').value,sum:+$('sum').value},()=>{if(S.notes.some(n=>n.type==='offer'))bank();else{closeDialog();if(!S.training)toast('Anfrage verschickt!')}})
  })
}
function help(){
  const key=id=>'<b>'+esc(jetoniKeyLabel(id))+'</b>'
  modal('help','So geht’s','<p>Klicke auf eine Bahn, um einen Jetoni zu werfen. Die Lampen zeigen, wie viele Plätze im Fallraster belegt sind. Normal sind es drei. Auto wirft nüchtern alle 1,85 Sekunden, auch im Hintergrund.</p>'+
    '<p><b>Letzter Schub</b> · Beim Gong schließen Shop und Kasse. Laufende Duelle werden abgerechnet. Alle vorher angenommenen Einwürfe zählen noch. Bewege die Schale, bis die Bretter ruhen. Dann entscheidet der Nettostand.</p>'+
    '<p>Bei Geschenken, erfüllten Bitten und Krediten bleibt dem Geber mindestens ein Jetoni. Ein Angebot reserviert kein Guthaben.</p>'+
    jetoniPadGuide()+
    '<div class="card">'+key('left')+' und '+key('right')+' · Bahn wählen<br>'+key('drop')+' · einwerfen<br>'+[1,2,3,4,5].map(i=>key('slot'+i)).join(', ')+' · direkt werfen<br>'+key('trayLeft')+' und '+key('trayRight')+' · Fangschale bewegen<br>'+key('spin')+' oder Einwurftaste · Glücksrad</div>'+
    '<p>Die Tasten funktionieren auch beim Einkaufen. Ein Klick auf die Bahn übernimmt wieder die Maussteuerung.</p><p><b>Grün zahlt, Rot schluckt!</b> Ziehe die Fangschale oder klicke unten auf die Kante. Sie bleibt 2,5 Sekunden dort. Münzen können sich übereinander schieben. Beim ersten Bumper-Treffer fliegt ein Jetoni mit 4 % Wahrscheinlichkeit zur Nachbarseite, wenn dort Platz ist.</p>'+
    '<p><b>Aufholhilfe</b> · Bei 10 Jetonis Rückstand auf die Spitze gibt es jeden dritten Einsatz zurück, ab 20 jeden zweiten. Offene Kredite zählen mit. Geschenke lösen keinen künstlichen Rückstand aus. Der Host kann die Hilfe vor der Runde ausschalten. Im Training bleibt sie aus.</p>'+
    '<p><b>Schutz vor Dauerangriffen</b> · Pro Person wirken höchstens zwei Buffs und zwei Debuffs gleichzeitig. Zwischen zwei Hilfen liegen 6 Sekunden, zwischen zwei Angriffen 12 Sekunden, auch nach einem Schildtreffer. Das gilt für alle Käufer zusammen. Jedes alkoholische Getränk belegt einen Platz. Aktive Buffs lassen sich nicht verlängern. Bei vollem Buff-Limit kannst du mit Kaffee oder Energy noch den Pegel senken.</p>'+
    prizes.map((s,i)=>i?'<div class="row"><img alt="" width="34" src="'+figure(i).toDataURL()+'">'+s+' <b>+'+values[i]+'</b></div>':'').join('')+
    '<p><b>Don Jetoni</b> · '+mafiaRules+'</p><p><b>Gemeinsamer Jackpot</b> · Start bei 20. Jeder zehnte Einwurf erhöht ihn um 1. Wer den geheimen Einwurf zwischen 68 und 165 macht, gewinnt den ganzen Topf.</p><p><b>Shop</b> · Artikel wählen, dann Empfänger anklicken. Bier und Whiskey bremsen und verkleinern das Raster. Der Pegel sinkt alle 0,9 Sekunden um 1. Kaffee und Energy senken ihn oder geben dir bei Pegel 0 einen vierten Platz. Die Lady stoppt Einwürfe für 4 Sekunden. Der Schild wehrt einen Angriff ab, der Magnet macht die ganze Kante grün.</p><p><b>Pleite?</b> Nur bei 0 Jetonis kannst du betteln. Leihen geht jederzeit in der Runde. Klicke in der Rangliste auf jemanden, um Jetonis zu verschenken. Der Pegel unter jedem Namen zeigt dir, wer gerade langsamer wirft.</p><p><b>'+roundTerms()+'</b></p><p><b>Sofortsieg</b> · Wer als Einziger noch Jetonis hat, gewinnt. Der letzte Schub der anderen und laufende Duelle zählen noch. Beim Zeitlimit gewinnt der höchste Stand nach Abrechnung offener Kredite. Bei Gleichstand teilt ihr euch den Sieg.</p>');
}
on('lan',showLobby);on('legend',help);on('help',help);
on('social',()=>{if(!S?.players)return;if(mode==='lobby')return showLobby();if(mode==='done')return result();if(!S.started)return toast('Wirf zuerst eine Münze ein.');bank()});
on('feed',()=>{if(mode==='done')result()});
