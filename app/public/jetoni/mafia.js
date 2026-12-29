// Don Jetoni is an original 23-pixel character. The same sprite appears on the coin and wheel.
function bossSprite(){
  const ink={
    k:'#0e091d',a:'#37334f',b:'#62567c',c:'#aaa2cb',w:'#fff8eb',r:'#ed184c',d:'#8f133f',
    s:'#f4a668',h:'#ffcb8d',n:'#ad5236',y:'#ffdf4c',o:'#ca7419',z:'#6ae7ff'
  };
  const rows=[
    '      kkkkkkkkkk       ',
    '     kbbbaaaaaaak      ',
    '     kbaaaaaaaaaak     ',
    '     kaaakkkkaaak      ',
    '    kkrrrrrrrrrdkk     ',
    '  kkbbbaaaaaaaaabkkk   ',
    ' kaaaaaaaaaaaaaaaaak   ',
    '  kkkkkkkkkkkkkkkkk    ',
    '    kcsshhhhhhssck     ',
    '   skkzzkkkkkzkkkks    ',
    '   nkkzkkkhnkkkkkns    ',
    '    knkkkshhskkknk     ',
    '    kshhkkkkkkhssk     ',
    '     kskkssnskkoooory  ',
    '    kbaksshsskabk      ',
    '   kabakwrrrwkabak     ',
    '  kaabakwkrkwkarrak    ',
    '  ksskaakwrwkaakssk    ',
    '  knskbakkykkbaksyk    ',
    '   kkkbakko kkakk     ',
    '     kkkkkkkkkkk       ',
    '    kkkkk  kkkkkk      '
  ];
  return sprite(110,120,()=>{
    for(const border of [true,false]){
      rows.forEach((row,j)=>[...row].forEach((ch,i)=>{
        if(!ink[ch])return;
        const r=border?2:0;
        g.fillStyle=border?'#150d22':ink[ch];
        g.fillRect(10+i*4-r,11+j*4-r,4+r*2,4+r*2)
      }))
    }
  })
}
function mustSpin(){return !!(S?.raid&&!S.raid.paidAt&&S.raid.to===S.me)}
const face=bossSprite().toDataURL();
$('bossFace').src=face;
const mafiaRules='Fange Don Jetoni im grünen Bereich und schick ihn zu einem Gegner. Der dreht das Pechrad und zahlt dir <b>5, 10, 20 oder 50 %</b> seines aktuellen Guthabens. Das Rad öffnet sich beim Ziel sofort und bleibt bis zur Abrechnung im Vordergrund. Nach 12 Sekunden dreht es automatisch.';
function chooseTarget(){
  if(!S?.players)return;
  if(S.raid)return showDuel();
  if(!S.bosses||mode==='done'){
    modal('mafiaInfo','Don Jetoni','<div class="don-intro"><img src="'+face+'" alt=""><p>'+mafiaRules+'</p></div><p>Jeder Boss ist einmal einsetzbar. Das Rad hat acht gleich große Felder. Nur eines davon kostet 50 %. Die Beute wird auf ganze Jetonis gerundet, bei vorhandenem Guthaben mindestens einer.</p><button id="gotIt" class="full pink">Alles klar</button>');
    on('gotIt',closeDialog);return
  }
  modal('targets','Boss schicken','<div class="don-intro"><img src="'+face+'" alt=""><p><b>'+S.bosses+' bereit.</b> Klicke ein Ziel an, um den Boss loszuschicken. Die Beute geht an dich.</p></div>'+
    S.players.filter(p=>p.id!==S.me).map(p=>'<button class="boss-target" data-attack="'+p.id+'"><i style="background:'+seatColor(p.id)+'"></i><span>'+esc(p.name)+'</span><b></b></button>').join(''));
  for(const b of document.querySelectorAll('[data-attack]'))b.onclick=()=>{
    b.disabled=true;request('attack',{target:+b.dataset.attack})
  };
  targetValues()
}
function targetValues(){
  for(const b of document.querySelectorAll('[data-attack]')){
    const p=S.players[+b.dataset.attack];if(!p)continue;
    b.disabled=p.busy||p.cash<=0||!S.bosses;
    b.querySelector('b').textContent=p.busy?'Im Duell':p.cash===0?'Pleite':p.cash+' ●  ›'
  }
}
on('don',chooseTarget);

function paintWheel(){
  // Pre-render the moving sectors and stationary pointer/rim once per duel.
  const c=$('disc').getContext('2d'),rim=$('rim').getContext('2d');
  const paint={5:['#2759ae','#3a2a82'],10:['#0dada7','#175276'],20:['#ee2f88','#7b175c'],50:['#ffef64','#ee7b08']};
  c.translate(320,320);rim.translate(320,320);
  const a=2*pi/S.rates.length;
  for(let i=0;i<S.rates.length;i++){
    const v=S.rates[i];
    c.save();c.rotate(i*a);
    const bg=c.createLinearGradient(0,-248,0,-49);
    bg.addColorStop(0,paint[v][0]);bg.addColorStop(.8,paint[v][1]);bg.addColorStop(1,'#241634');
    c.beginPath();c.moveTo(0,0);c.arc(0,0,254,-pi/2-a/2,-pi/2+a/2);c.closePath();
    c.fillStyle=bg;c.fill();c.strokeStyle='#ffe397';c.lineWidth=5;c.stroke();
    c.fillStyle=v===50?'#52122b':'#ffffff';
    c.font='900 57px Consolas, monospace';c.textAlign='center';c.textBaseline='middle';
    c.shadowBlur=3;c.shadowColor=v===50?'#ffe19a':'#280f37';c.shadowOffsetY=4;
    c.fillText(v+'%',0,-190,132);
    c.fillStyle=v===50?'#fffd96':'#ffffff80';
    c.beginPath();c.moveTo(-14,-126);c.lineTo(0,-114);c.lineTo(14,-126);c.lineTo(0,-105);c.fill();
    c.restore()
  }
  function disk(x,y,r,fill,line,width){
    rim.beginPath();rim.arc(x,y,r,0,pi*2);if(fill){rim.fillStyle=fill;rim.fill()}
    if(line){rim.strokeStyle=line;rim.lineWidth=width;rim.stroke()}
  }
  const metal=rim.createLinearGradient(-230,-195,220,218);
  ['#fff8b6','#ffae28','#fffdc3','#f98915','#fff7a4','#bd5014','#ffcb50'].forEach((v,i)=>metal.addColorStop(i/6,v));
  disk(0,0,275,null,'#11091c',68);disk(0,0,275,null,metal,55);disk(0,0,275,null,'#571437',36);
  for(let i=0;i<32;i++){
    let x=275*Math.cos(i*pi/16),y=275*Math.sin(i*pi/16);
    rim.shadowBlur=14;rim.shadowColor=i%2?'#ffbe12':'#ff5387';
    disk(x,y,10,i%2?'#fff39a':'#ff89ad');rim.shadowBlur=0;disk(x-2,y-2,5,'#fff9e0')
  }
  disk(0,0,92,'#22132f','#130824',9);disk(0,0,88,'#591e53',metal,10);
  rim.imageSmoothingEnabled=false;rim.drawImage(bossSprite(),-79,-79,158,173);
  rim.beginPath();rim.moveTo(-30,-311);rim.lineTo(30,-311);rim.lineTo(0,-229);rim.closePath();
  rim.lineJoin='round';rim.lineWidth=13;rim.strokeStyle='#220722';rim.stroke();rim.fillStyle='#fe234c';rim.fill();rim.lineWidth=4;rim.strokeStyle='#fff4bc';rim.stroke();
  disk(0,-292,8,'#fff4ad')
}
let timeReceived=0,lastSector=-1,lastWheelLabel='';
function showDuel(){
  const r=S.raid;if(!r)return;
  const target=r.to===S.me;
  const title=target?'Pechrad':'Don Jetoni';
  const desc=target?'<b>'+esc(pname(r.from))+'</b> schickt dir den Boss! Das Rad entscheidet, wie viel du abgeben musst.':'Dein Boss ist bei <b>'+esc(pname(r.to))+'</b>. Ihr seht denselben Dreh.';
  modal('duel',title,'<p id="wheelDesc">'+desc+'</p><div id="wheelBox"><canvas id="disc" width="640" height="640"></canvas><canvas id="rim" width="640" height="640"></canvas></div><p id="wheelNote" aria-live="polite"></p><button class="full pink" id="spin">Rad drehen</button>');
  paintWheel();lastSector=-1;lastWheelLabel='';
  on('spin',()=>{
    const r=S.raid;
    if(!r||r.paidAt){closeDialog();return}
    if(r.to===S.me&&r.slot<0){$('spin').disabled=true;request('spin',{id:r.id})}
  });
  $('wheelBox').onclick=()=>{if(mustSpin()&&!$('spin').disabled)$('spin').click()};
  updateWheel();animateWheel(performance.now())
}
function updateWheel(){
  const r=S.raid;if(!r||shown!=='duel')return;
  const spin=$('spin'),target=S.me===r.to;
  $('close').hidden=mustSpin();
  $('wheelBox').classList.toggle('clickSpin',target&&r.slot<0);
  spin.hidden=!r.paidAt&&(!target||r.slot>=0);
  spin.disabled=false;spin.textContent=r.paidAt?'Weiter':'Jetzt drehen';
  if(mustSpin()&&r.slot<0)spin.focus({preventScroll:true});
  if(r.paidAt){
    const who=esc(pname(target?r.from:r.to));
    $('wheelDesc').innerHTML=!r.loot?'Leere Taschen! Der Boss geht leer aus.':target?'<b>'+who+'</b> hat zugeschlagen!':'Bei <b>'+who+'</b> abkassiert!';
    if(r.loot&&!calm&&!document.hidden)lootAnimation(target,r.loot)
  }
}
function lootAnimation(target,amount){
  const box=$('wheelBox');
  if(box.dataset.shower||!tex.coins)return;
  box.dataset.shower='on';
  const w=box.clientWidth;
  for(let i=0;i<Math.min(amount,14);i++){
    const coin=new Image(40,38);
    coin.src=tex.coins[i%3].toDataURL();
    coin.style.cssText='position:absolute;left:calc(50% - 20px);top:calc(50% - 19px);pointer-events:none';
    box.append(coin);
    const x=(i%2?1:-1)*w*(.34+.09*(i%3)),y=w*(i%5-2)/6;
    const path=[{transform:'scale(.4)',opacity:0},{transform:'translate('+x*.6+'px,'+(y*.5-48)+'px) rotate(140deg)',opacity:1,offset:.46},{transform:'translate('+x+'px,'+y+'px) rotate(340deg)',opacity:0}];
    coin.animate(path,{duration:800,delay:64*i,direction:target?'normal':'reverse',fill:'both'}).onfinish=()=>coin.remove()
  }
}
function animateWheel(t){
  const r=S.raid;if(shown!=='duel'||!r)return;
  const at=S.clock+Math.max(0,t-timeReceived);
  const target=S.me===r.to;
  const step=360/S.rates.length;
  let degrees=0,label='';
  if(r.slot<0){
    const remaining=Math.max(0,Math.ceil((Math.min(r.deadline,S.clock+S.left)-at)/1000));
    label=(target?'Automatischer Dreh in ':'Warte auf den Dreh · ')+remaining+' s';
  }else{
    const progress=r.paidAt?1:Math.max(0,Math.min(1,(at-r.started)/S.spinMs));
    degrees=calm?(progress===1?-r.slot*step:0):(6*360-r.slot*step)*(1-Math.pow(1-progress,3.8));
    let sector=Math.floor(degrees/step+.5);
    if(!calm&&sector!==lastSector&&progress<1)tone(490+(sector%3)*55,.042,.016);
    lastSector=sector;
    label=r.paidAt?S.rates[r.slot]+' %  ·  '+(target?'−':'+')+r.loot+' '+(r.loot===1?'Jetoni':'Jetonis'):(target?'Wie viel kostet dich das?':'Wie viel holt dein Boss?')
  }
  $('disc').style.transform='rotate('+degrees+'deg)';
  if(label!==lastWheelLabel){lastWheelLabel=label;$('wheelNote').textContent=label}
}
function syncBoss(old,d){
  timeReceived=performance.now();
  const r=d.raid,prevRaid=old?.raid;
  const ready=d.bosses>0&&mode!=='done'&&!d.lastPush;
  $('don').classList.toggle('ready',!!r||ready);
  $('bossTitle').textContent=r?'Pechrad':ready?'Boss schicken ×'+d.bosses:'Don Jetoni';
  $('bossInfo').textContent=r?(r.paidAt?'Beute ansehen':r.slot>=0?'Das Rad dreht sich':r.to===d.me?'Jetzt drehen!':'Duell ansehen'):ready?'Gegner auswählen':'Boss im Grünen fangen';
  if(shown==='targets')targetValues();
  if(!r){if(shown==='duel')closeDialog();return}
  if(r.id!==prevRaid?.id||mustSpin()&&shown!=='duel'){
    if(!r.paidAt)mafiaJingle('boss');
    if(mustSpin()||!shown||shown==='targets'||shown==='mafiaInfo'||shown==='duel')showDuel();
    else toast('Der Boss ist da! Öffne das Pechrad.')
  }
  if(r.slot>=0&&prevRaid?.slot===-1&&!r.paidAt)mafiaJingle('spin');
  if(shown==='duel'&&(r.paidAt!==prevRaid?.paidAt||r.slot!==prevRaid?.slot||d.error))updateWheel()
}
