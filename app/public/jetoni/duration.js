function parseTime(text){
  const s=text.toLowerCase().trim().replace(',','.');
  let m=s.match(/^(\d+)\s*:\s*([0-5]\d)$/),minutes;
  if(m)minutes=60*Number(m[1])+Number(m[2]);
  else if((m=s.match(/^(\d+)\s*(?:m|min\.?|minuten?)?$/)))minutes=Number(m[1]);
  else if((m=s.match(/^(\d+(?:\.\d+)?)\s*(?:h|std\.?|stunden?)$/)))minutes=Number(m[1])*60;
  else if((m=s.match(/^(\d+)\s*(?:h|std\.?|stunden?)\s*(\d{1,2})\s*(?:m|min\.?|minuten?)?$/))&&+m[2]<60)minutes=60*Number(m[1])+Number(m[2]);
  return minutes>=1&&minutes<=1440&&Math.abs(minutes-Math.round(minutes))<1e-8?Math.round(minutes):null
}
function durationLabel(m){
  return [m>=60?Math.floor(m/60)+' h':'',m%60?m%60+' min':''].filter(Boolean).join(' ')
}
function clockText(seconds){
  let pad=n=>String(n).padStart(2,'0');
  return (seconds>=3600?Math.floor(seconds/3600)+':':'')+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60)
}
let lobbyDraft=null;
function roundTerms(){
  return S.startCash+' '+(S.startCash===1?'Jetoni':'Jetonis')+' pro Person · '+durationLabel(S.minutes)+' · Aufholhilfe '+(S.rubberBand?'an':'aus')
}
function setupDuration(){
  const f=$('mins'),hint=$('timeHint'),cash=$('startCash');
  const rubberBand=$('rubberBand')
  if(lobbyDraft){f.value=lobbyDraft.time;cash.value=lobbyDraft.startCash;rubberBand.checked=lobbyDraft.rubberBand}
  function update(){
    lobbyDraft={time:f.value,startCash:cash.value,rubberBand:rubberBand.checked};
    const balance=cash.valueAsNumber;
    $('cashLess').disabled=balance<=1;
    $('cashMore').disabled=balance>=Number(cash.max);
    cash.setAttribute('aria-invalid',String(!cash.validity.valid));
    const m=parseTime(f.value);
    hint.textContent=m?'Spielzeit · '+durationLabel(m):'Gib 1 min bis 24 h ein, z. B. 20min oder 1h.';
    f.setAttribute('aria-invalid',String(!m));
    return m
  }
  const terms=minutes=>({minutes,startCash:cash.valueAsNumber,rubberBand:rubberBand.checked})
  function share(){
    const minutes=update()
    if(host()&&mode==='lobby'&&minutes&&cash.validity.valid)request('configure',terms(minutes))
  }
  f.oninput=cash.oninput=update;
  f.onchange=cash.onchange=rubberBand.onchange=share;
  on('cashLess',()=>{cash.stepDown();share()});
  on('cashMore',()=>{cash.stepUp();share()});
  cash.onfocus=()=>cash.select();
  f.onfocus=()=>f.select();
  for(const button of document.querySelectorAll('[data-time]'))button.onclick=()=>{f.value=button.dataset.time;share()};
  update();
  function submit(cmd){
    const minutes=update();
    if(!minutes){f.focus();return}
    if(!cash.reportValidity())return;
    request(cmd,terms(minutes))
  }
  on('lobby',()=>submit('lobby'));
  on('start',()=>submit('start'))
}
