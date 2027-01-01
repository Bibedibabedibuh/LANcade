'use strict';
const $=id=>document.getElementById(id);
let S,mode='',exited=false,lane=2,board=$('board'),ctx=board.getContext('2d'),shown='',prev='',seen=0,creditSeen=0,noticeSeen='',active=[],discs=[],sceneTime=0,lastSync=0;
let calm=LANcadeMotion.matches,audio,muted=localStorage.mute==='1';
LANcadeMotion.addEventListener('change',()=>{calm=LANcadeMotion.matches})
function tone(freq,d=.09,v=.034,delay=0){
  if(muted||!audio||document.hidden)return;
  const time=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
  osc.type='square';osc.frequency.value=freq;gain.gain.setValueAtTime(v,time);gain.gain.exponentialRampToValueAtTime(.0001,time+d);
  osc.connect(gain);if(globalThis.LANcadeAudio?.effects!==false)gain.connect(audio.destination);osc.start(time);osc.stop(time+d)
}
document.addEventListener('pointerdown',()=>{if(exited)return;try{if(!audio&&!muted)audio=new AudioContext();audio?.resume().catch(()=>{})}catch{}},{passive:true});
function sound(){ $('sound').textContent=muted?'×♫':'♫';$('sound').title=muted?'Ton an':'Ton aus'}
sound();$('sound').onclick=()=>{muted=!muted;localStorage.mute=+muted;sound();tone(782)};
let timer,bTimer,queue=[],announcing=false;
function toast(msg,ms=3000){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=msg;timer=setTimeout(()=>$('toast').hidden=true,ms)}
function announce(msg){
  queue.push(msg);
  if(!announcing)nextNotice()
}
function nextNotice(){
  announcing=!!queue.length;
  if(announcing){toast(queue.shift(),5100);setTimeout(nextNotice,5200)}
}
function banner(msg,ms=1400){
  clearTimeout(bTimer);$('banner').textContent=msg;$('banner').hidden=false;
  bTimer=setTimeout(()=>$('banner').hidden=true,ms)
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pname=i=>S.players[i]?.name||'?',me=()=>S.players[S.me],host=()=>!S?.watch&&S?.admin;
const money=e=>pname(e.b)+' leiht sich '+e.n+' Jetonis von '+pname(e.a)+' zu '+e.k+' % Zins. Rückzahlung '+Math.ceil(e.n*(100+e.k)/100)+' Jetonis.';
function seatColor(id){
  const player=S?.players?.find(p=>p.id===id);
  return parent.PARTY?.playerColor?.(player?.partyId)||colors[id];
}
function pix(c,i){
  c.width=36;c.height=30;let h=c.getContext('2d');
  const pat=['0011111100','0111111110','1111111111','1100110011','1100110011','1111111111','1111111111','1011001101'];
  h.fillStyle=seatColor(i);
  pat.forEach((s,y)=>[...s].forEach((a,x)=>{if(a==='1')h.fillRect(3+x*3,3+y*3,3,3)}))
}
drawTitle($('logo'));
for(let i=1;i<=4;i++)$('legend').insertAdjacentHTML('beforeend','<span title="'+prizes[i]+'"><img alt="" src="'+figure(i).toDataURL()+'">+'+values[i]+'</span>');
let latest=0,jackTimer;
function clearJackpot(){
  clearTimeout(jackTimer);
  $('jackWin').hidden=$('jackNotice').hidden=true
}
function showJackpot(e,won){
  clearJackpot();
  if(document.hidden||mode==='done')return;
  if(won){
    boardEvent(e,true);
    $('jackWin').textContent='Jackpot +'+e.n;
    $('jackWin').hidden=false;
    [392,523,659,784,1046,1318,1567,2093].forEach((f,i)=>tone(f,.2,.04,.085*i))
  }else{
    $('jackName').textContent=pname(e.a);
    $('jackAmount').textContent='· Jackpot '+e.n;
    $('jackNotice').hidden=false
  }
  jackTimer=setTimeout(clearJackpot,won?1800:2400)
}
function fx(e){
  const self=e.a===S.me,incoming=e.b===S.me,n=e.n;
  if(e.type==='jack'){
    return showJackpot(e,self&&!S.watch)
  }
  boardEvent(e,self);
  let line='';
  if((e.type==='pay'||e.type==='lent')&&(self||incoming))delivery(e,self);if(e.type==='drop'){
    if(self){tone(600);tone(950,.06,.02,.07);}
    return
  }
  if(e.type==='win'||e.type==='prize'){
    if(e.type==='win'&&!self)return;
    const name=e.type==='prize'?prizes[e.k]:'Gewinn';
    line=pname(e.a)+' · '+name+' +'+n;
    if(self){
      let song=n>1?[740,932,1110]:[1046,1396];
      song.forEach((f,i)=>tone(f,.2,.04,.085*i));
      if(e.k)banner(line,1500);
      const stamp=performance.now();
      const combo=e.type==='win'&&active.find(a=>a.type==='win'&&stamp-a.t<550);
      if(combo){
        combo.n+=e.n;combo.t=stamp;combo.len=1150;
        tone(824+Math.min(combo.n,14)*45,.13,.024)
      }else active.push({...e,t:stamp,len:950});
      if(!calm&&e.k)board.animate([{transform:'translateY(0)'},{transform:'translateY(-4px)'},{transform:'translateY(2px)'},{transform:'translateY(0)'}],{duration:225})
    }
  }else if(e.type==='refund'&&self){
    line='Aufholhilfe · +1 Jetoni zurück';
    tone(784,.09,.025);tone(1175,.12,.02,.08);
  }else if(e.type==='boss'&&self&&!S.lastPush&&mode!=='done'){
    mafiaJingle('boss');banner('DON JETONI! Ziel wählen',2100);
    line='Der Boss gehört dir. Schick ihn zu einem Gegner!';
  }else if(e.type==='arrival'&&self){
    line='Don Jetoni ist zurück auf deinem Feld.';
  }else if(e.type==='heist'){
    line=pname(e.a)+' erbeutet '+n+' von '+pname(e.b)+' ('+e.k+' %).';
    if(self||incoming){mafiaJingle('loot');if(shown!=='duel')banner(line,2600)}
  }else if(e.type==='shop'&&(self||incoming)){
    const item=shopItems[e.n];
    if(item&&!document.hidden)shopDelivery(item[0],e.a,e.b,!!e.k);
    if(item)line=pname(e.a)+' → '+pname(e.b)+' · '+item[1]+(e.k?' abgewehrt!':'');
  }else if(e.type==='stack'&&self){
    arcadeCue('stack')
  }else if(e.type==='miss'&&self){
    arcadeCue('miss');line='Ins Rot gerutscht · '+n+' verloren';
  }else if(e.type==='broke'&&self){
    arcadeCue('broke');banner('PLEITE!',1400);line='Betteln, leihen oder den Boss schicken.';
  }else if(e.type==='flip'){
    line=pname(e.a)+' flippert zu '+pname(e.b)+'!';
    if(self||incoming){tone(380,.18);tone(840,.18,.03,.1)}
  }else if(e.type==='pay')line=pname(e.a)+' zahlt '+n+' an '+pname(e.b)+' zurück.';
  else if(e.type==='gift'){
    line=pname(e.a)+' schenkt '+pname(e.b)+' '+n+' Jetonis!';
    if(self||incoming)shopDelivery('gift',e.a,e.b,false,n);else toast(line)
  }
  else if(e.type==='no'&&self)toast('Anfrage beendet.');
  else if(e.type==='join')line=pname(e.a)+' ist dabei!';
  if(line){$('feed').textContent=line;latest=Date.now()}
}
function frame(t){
  if(!S?.players||document.hidden)return;
  active=active.filter(e=>t-e.t<e.len);
  let render=[];
  for(let e of active){
    let u=(t-e.t)/e.len;

    render.push((c,X,Y)=>{
      c.save();
      {
        if(!calm)for(let i=0;i<9;i++){
          let x=450+Math.sin(17*i)*u*370,y=736+H-u*(360+(i%7)*86)+u*u*605;
          star(x,y,12,'#fff688',null,0,4,.28)
        }
        const x=e.k?305:active.some(a=>a.k)?595:450;
        const y=735+H-158*u;
        c.globalAlpha=1-u*u;c.font='900 62px Consolas, monospace';c.textAlign='center';c.lineWidth=10;c.strokeStyle='#461337';
        c.strokeText('+'+e.n,x,y);c.fillStyle='#ffef86';c.fillText('+'+e.n,x,y);
        if(e.type==='win'&&e.n>=3){
          c.font='900 30px Consolas, monospace';c.fillStyle='#ffffff';
          c.strokeText('KOMBO!',x,y-58);c.fillText('KOMBO!',x,y-58)
        }
      }
      c.restore()
    })
  }
  const elapsed=t-lastSync;drawFlights(render,sceneTime+elapsed);animateWheel(t);
  const u=Math.min(1,Math.max(0,elapsed/132));
  const coins=discs.map(([x,y,k,id,x0,y0,z,z0])=>
    [x0+(x-x0)*u,y0+(y-y0)*u,k,id,z0+(z-z0)*u]);
  drawBoard(ctx,{color:seatColor(S.me),pot:S.pot,coins,ownDrops,...trayState(sceneTime+elapsed,t),push:.72+.68*Math.cos((sceneTime+elapsed)*pi/1150)},t,lane,render,calm)
  shopFrame(t)
}
// Input always follows the display. Only the cabinet adapts its drawing rate.
let nextDraw=0,lastTick=0,settleUntil=0,slowUntil=0,lateTicks=0,drawRate=0;
function cabinetRate(t){
  const elapsed=t-lastTick;
  lastTick=t;
  if(calm)return 10;
  if(mode!=='demo'&&mode!=='run')return 20;
  // Keep the higher rate through the last push after a coin lands.
  if(S.flights?.length)settleUntil=t+2650;
  if(t>=settleUntil&&t>=previewUntil&&!active.length&&!S.raid)return 20;
  if(t<slowUntil)return 30;
  // A single missed refresh (or returning to the tab) should not throttle play.
  lateTicks=elapsed>23&&elapsed<200?lateTicks+1:Math.max(0,lateTicks-1);
  if(lateTicks>=8){
    lateTicks=0;slowUntil=t+5000;return 30
  }
  return 60
}
function loop(t){
  if(exited)return;
  if(!S?.watch)pollJetoniPad(t);
  const rate=cabinetRate(t);
  if(rate!==drawRate){drawRate=rate;nextDraw=t}
  if(t+1>=nextDraw){
    frame(t);
    // Keep fractional time on fast displays, discard missed work after a pause.
    const interval=1000/rate;
    nextDraw+=interval;
    if(nextDraw<=t)nextDraw=t+interval
  }
  requestAnimationFrame(loop)
}
const ownDrops=new Set()
function rank(){
  const rows=$('rows'),sorted=S.players.slice().sort((a,b)=>b.score-a.score);
  // Keep the meters mounted while scores change, including during a gift click.
  const roster=JSON.stringify([S.me,S.players.map(p=>[p.id,p.name,p.bot,seatColor(p.id)])]);
  if(prev!==roster){
    prev=roster;
    document.documentElement.style.setProperty('--a',seatColor(S.me));
    rows.innerHTML=sorted.map(p=>{
      const mine=p.id===S.me,name=esc(p.name);
      const gift=mine||S.watch?'':' role="button" tabindex="0" data-gift="'+p.id+'" title="Jetonis an '+name+' verschenken"';
      return '<div class="player" id="rankSeat'+p.id+'"'+gift+'><canvas data-p="'+p.id+'"></canvas>'+
        '<div class="rankInfo"><div class="rankName"><span style="color:'+(mine?'var(--a)':'white')+'">'+name+'</span><small></small></div>'+
        '<div class="rankLevel" role="meter" aria-label="Pegel von '+name+'" aria-valuemin="0" aria-valuemax="100"><em></em><i></i></div></div><strong></strong></div>'
    }).join('');
    rows.querySelectorAll('[data-p]').forEach(c=>pix(c,+c.dataset.p))
    for(const p of S.players)party.portrait($('rankSeat'+p.id).querySelector('.rankName span'),p.partyId)
  }
  rows.classList.toggle('still',calm);
  sorted.forEach((p,i)=>{
    const row=$('rankSeat'+p.id),broke=p.broke&&mode!=='done';
    if(row!==rows.children[i])rows.insertBefore(row,rows.children[i]);
    row.classList.toggle('off',!p.online);row.classList.toggle('bankrupt',broke);
    const tag=row.querySelector('small'),label=broke?'PLEITE':p.id===S.me?(S.watch?'LIVE':'DU'):'';
    if(tag.textContent!==label)tag.textContent=label;
    const score=row.querySelector('strong');
    if(score.textContent!==String(p.score))score.textContent=p.score;
    const gauge=row.querySelector('.rankLevel'),value=p.fx?.alcohol??0;
    if(gauge.getAttribute('aria-valuenow')!==String(value)){
      gauge.setAttribute('aria-valuenow',value);
      gauge.firstElementChild.textContent='Pegel '+value;
      gauge.style.setProperty('--level',value+'%');
      gauge.classList.toggle('high',value>=65)
    }
  });
  const profit=me().score-(S.startCash??0)
  $('profit').hidden=!globalThis.lcPersonal?.profit||S.startCash==null
  $('profit').textContent=(document.documentElement.lang==='en'?'Net ':'Bilanz ')+(profit>0?'+':'')+profit
  $('debt').hidden=me().cash===me().score;$('debt').textContent='Mit offenen Krediten · '+me().score+' netto';
}
function syncFinalPush(old,d){
  const settling=!!d.lastPush;
  const closing=d.started&&d.left<=5000&&d.left>0&&['run','demo'].includes(mode);
  const timedEnd=mode==='done'&&d.survivor<0&&!d.bustEnd;
  if((settling||timedEnd)&&old?.round===d.round&&old.left>0)tone(392,.48,.055);
  $('clock').classList.toggle('closing',closing||settling);
  $('mode').textContent=settling?'Auslauf':closing?'Wurfstopp':mode==='done'?'Ende':d.training?'Training':mode==='lobby'?'Lobby':'LAN · '+d.players.length;
  if(settling!==!!old?.lastPush){
    for(const id of ['auto','don','social','pocketShop','lan','help','legend'])$(id).disabled=settling;
    $('bar').inert=settling||!!d.watch;
    $('rows').inert=settling;
    $('drop').classList.toggle('last-push',settling);
    if(settling)closeDialog();
  }
  if(settling){
    const count=d.movingBoards===1?'1 Brett aktiv':d.movingBoards+' Bretter aktiv';
    $('feed').textContent=d.watch?'Letzter Schub · '+count:'Schale bewegen · '+count;
  }else if(closing){
    $('feed').textContent='Gleich Wurfstopp · Der letzte Schub zählt!';
  }
}
function sync(d){
  const old=S;
  if(d.quit||d.mode==='closed')return exitGame();
  S=d;mode=d.mode;
  if(old?.round!==d.round||old?.mode!==mode||!d.players)clearJackpot();
  if(d.error)toast(d.error);
  if(!d.players){
    if(shown!=='join'||old?.mode!==mode||old?.count!==d.count)joinPage();
    return
  }
  if(!old?.players||old.round!==d.round||d.watch&&old.me!==d.me){
    settleUntil=0;
    stopVictory();deliveries=[];queue=[];$('toast').hidden=true;
    seen=old?.players?0:d.events.at(-1)?.seq||0;creditSeen=old?.players?0:d.loans.at(-1)?.seq||0;lane=d.lane;active=[];discs=[];ownDrops.clear();latest=0;
    fixedLane=false;resetBoardFX();resetTray();$('banner').hidden=true;
    closeDialog()
    if(d.watch){
      for(const node of document.querySelectorAll('#lan,#bar,#stage,.controls,#pocketShop,#don,#social'))node.inert=true
    }
  }
  if(d.coins){
    // Each flight keeps its id as it lands on the pusher. Do not mark
    // starting coins or another player's redirected drops.
    const liveIds=new Set(d.coins.map(a=>a[3]))
    for(const f of d.flights||[])if(f.src===d.me){ownDrops.add(f.id);liveIds.add(f.id)}
    for(const id of ownDrops)if(!liveIds.has(id))ownDrops.delete(id)
    const from=new Map(discs.map(a=>[a[3],a]));
    discs=d.coins.map(([x,y,k,id,z])=>{let before=from.get(id);return [x/100,y/100,k,id,before?.[0]??x/100,before?.[1]??y/100,z,before?.[6]??z]});
    lastSync=performance.now();sceneTime=d.clock
  }
  for(const e of d.events)if(e.seq>seen){seen=e.seq;fx(e)}
  for(const e of d.loans)if(e.seq>creditSeen){creditSeen=e.seq;announce(money(e))}
  rank();
  $('restart').hidden=d.lastPush||!host()||!['demo','run'].includes(mode);
  $('cash').textContent=me().cash;$('auto').classList.toggle('on',d.auto);$('auto').textContent=d.auto?'AUTO ✓':'AUTO';
  const bonus=$('catchBonus');
  bonus.hidden=!d.catchEvery||mode!=='run';
  if(!bonus.hidden){
    bonus.textContent=d.catchNext===1?'+1 nächster Wurf':'+1 in '+d.catchNext+' Würfen';
    bonus.title='Aufholhilfe · Jeder '+d.catchEvery+'. Einsatz kommt zurück';
  }
  $('lan').textContent=mode==='lobby'&&host()?'Start':d.training?'LAN':(d.players.length+'/12');
  $('clock').textContent=clockText(Math.ceil(d.left/1000));
  if(Date.now()-latest>4800)$('feed').textContent=mode==='lobby'?'Warten auf den Start …':mode==='done'?'Runde beendet · Ergebnis ansehen':me().broke?'Pleite! Betteln, leihen oder den Boss schicken.':jetoniPadActive?jetoniPadHint:innerWidth>=975?jetoniKeyHint:'Fangschale ziehen · Grün zahlt, Rot schluckt!';
  const inbox=d.notes.filter(n=>n.type==='offer'?n.from===d.me:n.type!=='debt'&&n.to===d.me);
  $('badge').hidden=!inbox.length;$('badge').textContent=inbox.length;
  let stamp=inbox.map(n=>n.type+n.id).join();
  if(stamp&&stamp!==noticeSeen){tone(835);tone(1110,.13,.04,.14);toast('Neue Anfrage unter „Betteln · Leihen“')}
  noticeSeen=stamp;
  if(mode==='run'||mode==='done'||(mode==='demo'&&old?.mode==='lobby'))lobbyDraft=null;
  if(mode==='done')result()
  else if(finalView&&!finalView.root.hidden){finalView.stop();stopVictory();closeDialog()}
  syncFinalPush(old,d);
  if(d.watch){
    if(mode==='lobby'){
      if(shown!=='lobby')showLobby()
      else if($('waiting'))renderWaiting(d.players)
      return
    }
    if(shown==='lobby')closeDialog()
    syncShop(d)
    if(!d.lastPush){
      $('dropText').textContent='Live'
      $('feed').textContent=mode==='lobby'?'Warten auf den Start …':'Live · '+pname(d.me)
    }
    lane=d.lane
    return
  }
  if(mode==='lobby'&&(old?.mode!=='lobby'||!old?.players||old.admin!==d.admin))showLobby();
  if(!old && mode==='demo' && !d.lastPush && !d.watch && host()){
    // Enter the same ready check as every other game. Training is still
    // available explicitly in the room options, including after a reconnect.
    showLobby()
    if(!d.started)$('lobby')?.click()
  }
  if(shown==='lobby'&&mode==='lobby'&&$('waiting')){
    renderWaiting(d.players)
  }
  if(shown==='bank'&&JSON.stringify(old?.notes)!==JSON.stringify(d.notes))bank();
  if(shown==='bank'){
    const locked=me().cash!==0;
    if($('beg').disabled!==locked)bank();
  }else if(shown==='beg'&&me().cash!==0)bank()
  if(['give','ask','beg','rate','bank'].includes(shown)&&d.players.some((p,i)=>{
    const before=old?.players?.[i];
    return p.cash!==before?.cash||p.score!==before?.score;
  })){
    if(shown==='bank')refreshBank();
    else if(shown==='rate')$('percent')?.oninput?.();
    else $('sum')?.oninput?.();
  }
  syncBoss(old,d);syncShop(d)
}
function drop(auto=false){
  if(!S?.players||S.lastPush)return;
  if(mode==='done')return result();if(mode==='lobby')return showLobby();
  if(!auto){
    if(me().cash<=0){if(!shown)bank();return}
    if(!availableCash()||S.fx.block>0||S.rest>0||S.occupied+pendingDrops()>=S.fx.cap)return markDropBlocked()
  }
  request(auto?'auto':'drop',{lane})
}
// Nach der Tastaturwahl verschiebt erst ein bewusster Klick die Bahn wieder.
let fixedLane=false;
function aim(e){
  const r=board.getBoundingClientRect();
  lane=Math.max(0,Math.min(4,Math.round(((e.clientX-r.left)*900/r.width-235)/107.5)));
  if(shown==='pocket'||shown==='purchase')updateShopLane()
}
board.onpointermove=e=>{if(!fixedLane&&e.pointerType==='mouse'&&!S?.auto)aim(e)};
board.onclick=e=>{fixedLane=false;aim(e);if(S?.auto&&S.lane!==lane)request('lane',{lane});drop()};
$('drop').onclick=()=>drop();$('auto').onclick=()=>drop(true);
function selectSlot(n){
  if(S.lastPush)return;
  fixedLane=true;lane=(n+5)%5;
  if(S.auto)request('lane',{lane});
  updateShopLane();
  tone(460+lane*76,.045,.012)
}
let jetoniKeyHint='';
function jetoniKeyLabel(id){return window.parent.PARTY.keys.label('jetoni',id)}
function refreshJetoniKeys(){
  const keys=window.parent.PARTY?.keys;
  if(!keys)return;
  const first=id=>jetoniKeyLabel(id).split(' / ')[0];
  jetoniKeyHint=first('left')+' '+first('right')+' Bahn   ·   '+jetoniKeyLabel('drop')+' Einwurf   ·   '+first('trayLeft')+' '+first('trayRight')+' Schale';
  // ARIA shortcuts use key names (ArrowDown), not the displayed glyph (↓).
  const special={ShiftLeft:'Shift',ShiftRight:'Shift',NumpadAdd:'Plus',NumpadSubtract:'-',
    NumpadMultiply:'*',NumpadDivide:'/',NumpadDecimal:',',NumpadEnter:'Enter'};
  const shortcuts=(...ids)=>[...new Set(ids.flatMap(id=>{
    const labels=jetoniKeyLabel(id).split(' / ');
    return keys.codes('jetoni',id).map((code,i)=>{
      if(special[code])return special[code];
      if(code.startsWith('Numpad'))return code.slice(6);
      if(/^(Arrow|Space|Enter|Home|End|Page|Insert)/.test(code))return code;
      return labels[i]==='+'?'Plus':labels[i]
    })
  }))].join(' ');
  $('tray').setAttribute('aria-keyshortcuts',shortcuts('trayLeft','trayRight'));
  $('tray').setAttribute('aria-label','Fangschale ziehen oder mit '+jetoniKeyLabel('trayLeft')+' und '+jetoniKeyLabel('trayRight')+' bewegen');
  $('drop').setAttribute('aria-keyshortcuts',shortcuts('drop'));
  if(shown==='help')help()
}
window.addEventListener('lancade-keys',refreshJetoniKeys);
refreshJetoniKeys();
document.addEventListener('keydown',e=>{
  if(S?.watch)return;
  if((e.ctrlKey&&!e.code.startsWith('Control'))||e.altKey||e.metaKey||e.isComposing)return;
  const action=window.parent.PARTY?.keys.action('jetoni',e.code);
  if(mustSpin()){
    // The wheel button has focus. Block its native keys after a remap.
    if(action||e.code==='Space'||e.key==='Enter'||e.key==='Escape'){
      e.preventDefault();e.stopPropagation();
      if((action==='spin'||action==='drop')&&!e.repeat&&S.raid.slot<0)$('spin')?.click()
    }
    return
  }
  if(e.key==='Escape'&&shown!=='join'){closeDialog();return}
  if(e.target.isContentEditable||
     /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)||!S?.players||!['run','demo'].includes(mode)||
     (shown&&!['purchase','pocket'].includes(shown)))return;
  if(!action||action==='spin'){
    if(e.target===$('drop')&&e.code==='Space')e.preventDefault();
    return
  }
  // Auch bei Mausfokus auf einem Shop-Knopf darf eine Spieltaste keinen Kauf auslösen.
  e.preventDefault();e.stopPropagation();
  if(action==='trayLeft'||action==='trayRight'){
    const t=performance.now();
    steer(trayState(sceneTime+t-lastSync,t).catchX+(action==='trayLeft'?-1:1)*1.3,!e.repeat);
    return
  }
  if(e.repeat)return;
  if(action==='left'||action==='right'){selectSlot(lane+(action==='left'?-1:1));return}
  if(action.startsWith('slot'))selectSlot(+action.slice(4)-1);
  else if(action==='drop')fixedLane=true;
  else return;
  drop()
},true);
