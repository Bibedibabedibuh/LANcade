const shopItems=[
  ['beer','Bier','Pegel +25','Erhöht den Pegel um 25. Die Einwürfe werden langsamer und der Platz im Raster knapper.'],
  ['whiskey','Whiskey','Pegel +50','Erhöht den Pegel um 50. Ab 65 Punkten passt nur noch eine Münze ins Raster.'],
  ['lady','Lady','4 s Einwurfstopp','Vier Sekunden lang pausieren Einwurf und Auto. Danach bleiben acht Sekunden Schutz vor Angriffen aus dem Shop.'],
  ['coffee','Kaffee','−35 oder 4. Platz','Senkt den Spielpegel um 35. Wer beim Kauf schon nüchtern ist, bekommt 15 Sekunden lang einen vierten Platz.'],
  ['energy','Energy','−60 oder 4. Platz','Senkt den Spielpegel um 60. Bei Pegel 0 öffnet Energy den vierten Platz für 25 Sekunden.'],
  ['shield','Schutzschild','1 Treffer · 25 s','Wehrt 25 Sekunden lang das nächste Bier, den nächsten Whiskey oder die nächste Lady ab.'],
  ['magnet','Magnet','6 s alles fangen','Sechs Sekunden lang ist die ganze Kante grün. Auch Figuren werden überall aufgefangen.']
];
const seconds=ms=>Math.max(0,Math.ceil(ms/1000));
function artTag(id){return '<canvas aria-hidden="true" class="itemArt" width="96" height="96" data-art="'+id+'"></canvas>'}
function fillShop(root){
  root.innerHTML=shopItems.map(([id,name,sub],i)=>
    (i===0?'<div class="shelfLabel">Für Gegner</div>':i===3?'<div class="shelfLabel benefit">Für dich &amp; Freunde</div>':'')+
    '<button class="goods '+(i>=3?'friendly':'')+'" data-product="'+id+'">'+artTag(id)+'<span><strong>'+name+'</strong><small>'+sub+'</small></span><b><i class="token"></i>'+S.prices[id]+'</b></button>').join('');
  root.querySelectorAll('[data-product]').forEach(b=>b.onclick=()=>shopChoice(b.dataset.product));
  paintItems(performance.now())
}
let shopPainting=-1,shopWidgets=[],lastBarTime=0,sendPending=false;
function paintItems(t){
  shopWidgets=[...document.querySelectorAll('[data-art]')];
  shopPainting=-1;shopFrame(t)
}
function shopFrame(t){
  let n=calm?0:Math.floor(t/215);
  if(n===shopPainting)return;
  shopPainting=n;
  for(let i=0;i<shopWidgets.length;i++){
    let c=shopWidgets[i];
    if(!c.isConnected||!c.offsetWidth)continue;
    let context=c.getContext('2d');context.clearRect(0,0,96,96);
    context.drawImage(shopSprite(c.dataset.art,calm?0:(n+i)%4),0,0)
  }
}
function statusText(f,mini=false){
  const active=[];
  if(f.block)active.push('Pause '+seconds(f.block)+'s');
  if(f.speed)active.push('Boost '+seconds(f.speed)+'s');
  if(f.shield)active.push('Schild '+seconds(f.shield)+'s');
  if(f.magnet)active.push('Magnet '+seconds(f.magnet)+'s');
  const label=f.alcohol>=65?'Betrunken':f.alcohol?'Angetrunken':'Nüchtern';
  return [mini?'Pegel '+f.alcohol:label,f.cap+(f.cap===1?' Platz':' Plätze'),...active].join(' · ')
}
function pocketShop(){
  if(!S?.players)return;
  modal('pocket','Shop','<p id="effects"></p><div class="shelves" id="mobileGoods"></div><button class="full" id="barHelp">Pegel und Shop-Regeln</button>');
  fillShop($('mobileGoods'));on('barHelp',effectsHelp);syncShop(S)
}
function effectsHelp(){
  modal('barHelp','Pegel und Shop-Regeln','<p id="effects"></p><p>Bier und Whiskey erhöhen deinen Spielpegel. Alle 0,9 Sekunden verschwindet ein Punkt. Mit steigendem Pegel dauert jeder Einwurf länger, auch mit Auto.</p><div class="card">0–11 · 3 Plätze<br>12–64 · 2 Plätze<br>65–100 · 1 Platz</div>'+
    '<p><b>2 Buffs · 6 s Pause</b><br>Das gilt pro Empfänger, auch für dich selbst. Aktive Buffs lassen sich nicht verlängern. Bei Pegel 0 schalten Kaffee und Energy den vierten Platz frei. Sonst senken sie den Pegel, auch bei vollen Buff-Plätzen. Alkohol beendet den Boost.</p>'+
    '<p><b>2 Debuffs · 12 s Pause</b><br>Jede Lady und jedes Getränk belegen je einen Platz. Der Pegel der Getränke sinkt nacheinander. Nach jedem Angriff aus dem Shop bist du 12 Sekunden vor allen weiteren geschützt, auch wenn dein Schild den Angriff abwehrt.</p>'+
    '<p>Zwischen deinen Käufen liegen immer mindestens 2 Sekunden.</p><button id="backShop" class="full pink">Zum Shop</button>');
  on('backShop',()=>{if(innerWidth<975)pocketShop();else closeDialog()});syncShop(S)
}
function shopChoice(id){
  if(mode==='done')return result();
  if(mode==='lobby')return toast('Der Shop öffnet mit dem Start.');
  const index=shopItems.findIndex(x=>x[0]===id),item=shopItems[index],price=S.prices[id];
  const options=S.players.filter(p=>index>=3||p.id!==S.me).sort((a,b)=>Number(b.id===S.me)-Number(a.id===S.me));
  sendPending=false;
  modal('purchase',item[1]+' <span class="price"><i class="token"></i>'+price+'</span>',
    '<div class="shopChoice">'+artTag(id)+'<p>'+item[3]+'</p></div><small>Empfänger anklicken zum Kaufen</small><p id="shopHint"></p><div class="recipientList" data-choice="'+id+'">'+
    '<div class="shopLimit">'+(index<3?'2 Debuffs · 12 s Pause':'2 Buffs · 6 s Pause')+' pro Person</div>'+
    options.map(p=>'<button class="shopPerson '+(p.id===S.me?'mine':'')+'" data-send="'+p.id+'"><i style="background:'+seatColor(p.id)+'"></i><span>'+esc(p.id===S.me?'Für mich':p.name)+'<small></small><small class="slotsTaken"></small></span><b></b></button>').join('')+
    '</div><div class="buyControls"><span id="laneKeys"></span> Bahn <b id="selectedSlot">'+(lane+1)+'</b> · <span id="buyDropKey"></span> Einwerfen</div><button id="backToShop" class="full">'+(innerWidth<975?'Zum Shop':'Abbrechen')+'</button>');
  shopKeyHints();
  positionPurchase();
  paintItems(performance.now());
  on('backToShop',()=>{if(innerWidth<975)pocketShop();else closeDialog()});
  document.querySelectorAll('[data-send]').forEach(b=>b.onclick=()=>{
    if(sendPending||b.disabled)return;
    const target=+b.dataset.send;sendPending=true;
    for(const row of document.querySelectorAll('[data-send]'))row.disabled=true;
    request('buy',{item:id,target},()=>{sendPending=false;if(shown==='purchase'&&b.isConnected)closeDialog()});
    setTimeout(()=>{if(b.isConnected&&sendPending){sendPending=false;syncShop(S)}},4500)
  });
  syncShop(S)
}
function shopKeyHints(){
  if($('laneKeys'))$('laneKeys').textContent=jetoniPadActive?padLabel('shopLeft')+' / '+padLabel('shopRight'):jetoniKeyLabel('left')+' '+jetoniKeyLabel('right');
  if($('buyDropKey'))$('buyDropKey').textContent=jetoniPadActive?padLabel('shopDrop'):jetoniKeyLabel('drop');
  if(S?.fx)$('drop').title=jetoniKeyLabel('drop')+' · '+S.occupied+' von '+S.fx.cap+' Plätzen belegt'
}
window.addEventListener('lancade-keys',shopKeyHints);
function recipientLimit(id,f){
  if(id==='beer'||id==='whiskey'||id==='lady'){
    const reason=f.debuffs>=2?'voll':f.debuffWait?'geschützt':f.shield?'Schild aktiv':'';
    return {wait:f.debuffWait,note:f.debuffs+'/2 Debuffs'+(reason?' · '+reason:'')}
  }
  const drink=id==='coffee'||id==='energy',cure=drink&&f.alcohol>0;
  const active=drink?f.speed:f[id];
  const wait=Math.max(active,cure?f.cureWait:f.buffWait);
  const reason=active?'bereits aktiv':!cure&&f.buffs>=2?'voll':wait?'Pause':cure?'Pegel senken':'';
  return {wait,note:f.buffs+'/2 Buffs'+(reason?' · '+reason:'')}
}
function syncShop(d){
  if(!$('goods').children.length)fillShop($('goods'));
  const f=d.fx,cash=me().cash;
  const full=d.occupied>=f.cap,blocked=f.block>0,delay=d.rest>0,empty=cash<=0;
  const playing=mode==='run'||mode==='demo';
  const label=mode==='done'?'Ergebnis':mode==='lobby'?'Lobby':blocked?'Pause '+seconds(f.block)+' s':full?'Raster voll':empty?'Betteln':delay?'Warten …':'Einwerfen';
  $('drop').disabled=playing&&(full||blocked||delay&&!empty);
  $('drop').classList.toggle('locked',$('drop').disabled);$('drop').classList.toggle('boosted',!!f.speed);
  $('drop').classList.toggle('stunned',blocked);$('drop').classList.toggle('bust',empty&&playing);
  if($('dropText').textContent!==label)$('dropText').textContent=label;
  shopKeyHints();
  [...$('slots').children].forEach((light,i)=>{light.hidden=i>=Math.max(d.occupied,f.cap);light.classList.toggle('lit',i<d.occupied)});
  $('tankFill').style.width=f.alcohol+'%';$('level').textContent=f.alcohol+' / 100';
  $('conditions').textContent=statusText(f);$('miniStatus').textContent=statusText(f,true);
  $('tray').setAttribute('aria-valuenow',Math.round((trayState(d.clock,performance.now()).catchX-d.catchWidth/2)*100/(14-d.catchWidth)));
  if($('effects'))$('effects').textContent=statusText(f,true);
  document.querySelectorAll('[data-product]').forEach(b=>b.classList.toggle('costly',cash<d.prices[b.dataset.product]));
  if(shown!=='purchase')return;
  if(d.error)sendPending=false;
  const id=document.querySelector('[data-choice]').dataset.choice,price=d.prices[id];
  const hint=cash<price?'Dir fehlen '+(price-cash)+' Jetonis.':f.cooldown?'Nächster Kauf in '+seconds(f.cooldown)+' s':'Dir bleiben '+(cash-price)+' Jetonis.';
  if($('shopHint').textContent!==hint)$('shopHint').textContent=hint;
  for(let b of document.querySelectorAll('[data-send]')){
    const p=d.players[+b.dataset.send],state=p.fx;
    const limit=recipientLimit(id,state);
    b.disabled=sendPending||f.cooldown>0||cash<price||limit.wait>0;
    b.classList.toggle('waiting',limit.wait>0);
    const action=limit.wait?seconds(limit.wait)+' s':p.id===d.me?'Kaufen ›':'Senden ›';
    if(b.querySelector('b').textContent!==action)b.querySelector('b').textContent=action;
    if(b.querySelector('.slotsTaken').textContent!==limit.note)b.querySelector('.slotsTaken').textContent=limit.note;
    const note=statusText(state,true);
    if(b.querySelector('small').textContent!==note)b.querySelector('small').textContent=note
  }
}
function positionPurchase(){
  if(innerWidth>=975&&shown==='purchase'){
    const edge=Math.round(board.getBoundingClientRect().left)-10;
    $('overlay').style.setProperty('--shop-right',edge+'px')
  }
}
on('meter',effectsHelp);on('pocketShop',pocketShop);
window.addEventListener('resize',()=>{positionPurchase();paintItems(performance.now())});
