// The note controls the soundtrack. The speaker controls game sounds and jingles.
(() => {
  const music=document.createElement('button'),speaker=$('sound');
  music.id='music';music.type='button';speaker.before(music);
  const style=document.createElement('style');
  style.textContent=`
    #music,#sound{display:grid;place-items:center;padding:5px;color:var(--a)}
    #music[aria-pressed=false],#sound[aria-pressed=false]{color:#b6aacd}
    #music svg,#sound svg{pointer-events:none;width:21px;height:21px}
    @media(max-width:370px){
      header{display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:3px}
      header #logo{width:100%;max-width:100%}
      header>div:not(.row){display:flex;align-items:center;justify-content:space-between}
      header #clock{font-size:13px}
      header .row{grid-column:2;grid-row:1/3}
    }`;
  document.head.append(style);
  let enabled=localStorage.jwMusic!=='0',timer,bus,pulse,noise,echo,next=0,step=0;
  const noteIcon='<path d="M8 16V5l12-3v13M8 9l12-3"/><ellipse cx="5" cy="17" rx="3" ry="2.5" fill="currentColor"/><ellipse cx="17" cy="15" rx="3" ry="2.5" fill="currentColor"/>';
  const speakerIcon='<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="M16 8q4 4 0 8M19 5q6 7 0 14"/>';
  function icon(button,art,name,on){
    button.title=name+(on?' ausschalten':' einschalten');
    button.setAttribute('aria-label',name);
    button.setAttribute('aria-pressed',String(on));
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art+
      (on?'':'<path d="M2 2l20 20" stroke="#30244e" stroke-width="5"/><path d="M2 2l20 20"/>')+'</svg>'
  }
  function icons(){icon(music,noteIcon,'Musik',enabled);icon(speaker,speakerIcon,'Spielsounds',!muted)}
  icons();

  // Original shuffle in A minor. Each character spans a sixteenth, "-" ties a note.
  const beat=60/116,unit=beat/4;
  const chords={
    a:[45,60,64,67,69],g:[43,59,62,64,67],f:[41,57,60,64,65],e:[40,56,59,62,64],
    c:[48,60,64,67,71],d:[50,60,62,65,69],b:[47,59,62,64,67]
  };
  const changes='agfeacde'+'agfefgae'+'cbfgcbde'+'agfedeae';
  const pitches={C:60,D:62,E:64,F:65,G:67,X:68,a:69,b:71,c:72,d:74,e:76,f:77,g:79};
  const hook=[
    'E..a-.c--..a.G..','E---..D...G..E..','C..E..a-.c..a...','X--.b...E---....',
    'a..c..e--..c.a..','G---..E..G..b...','a..F..D---..F.a.','b--.X...E--...X.'
  ];
  const melody=[
    ...hook,...hook.slice(0,4),
    'a..c..e..c..a...','b..d..G---..a.b.','c---..a--.......','........E..G..X.',
    'c--.e...G...E...','b---..G...E.....','a..c..F--.E...F.','G---....D..E..G.',
    'e--.c...G--.b.c.','d--.b...G---....','F..a..d..c..a...','b--.X---........',
    ...hook.slice(0,4),
    'F..a..d--..c.a..','X--.b...d..b..X.','a-----..E..G..a.','....b..X..E.....'
  ];
  function init(){
    bus=audio.createGain();bus.gain.value=0;
    const filter=audio.createBiquadFilter();filter.frequency.value=3700;
    if(globalThis.LANcadeAudio?.music!==false)bus.connect(filter).connect(audio.destination);
    echo=audio.createDelay();echo.delayTime.value=unit*3;
    const tap=audio.createGain();tap.gain.value=.18;
    echo.connect(tap).connect(bus);
    pulse=audio.createPeriodicWave(new Float32Array(9),new Float32Array([0,1,.28,.25,0,.13,.06,.08,.03]));
    noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.11),audio.sampleRate);
    const data=noise.getChannelData(0);
    let prev=0;
    for(let i=0;i<data.length;i++){let x=Math.random()-.5;data[i]=x-prev;prev=x}
  }
  function voice(t,kind,midi,level,length){
    const src=kind==='hat'?audio.createBufferSource():audio.createOscillator(),amp=audio.createGain();
    if(kind==='hat')src.buffer=noise;
    else if(kind==='kick'){
      src.frequency.setValueAtTime(148,t);src.frequency.exponentialRampToValueAtTime(51,t+.08)
    }else{
      if(kind==='lead')src.setPeriodicWave(pulse);else src.type='triangle';
      src.frequency.value=440*2**((midi-69)/12)
    }
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(level,t+.006);
    if(kind==='lead'||kind==='bass')amp.gain.linearRampToValueAtTime(level*.65,t+length*.62);
    amp.gain.exponentialRampToValueAtTime(.00001,t+length);
    src.connect(amp);amp.connect(bus);
    if(kind==='lead')amp.connect(echo);
    src.start(t);src.stop(t+length+.002)
  }
  function tick(i,t){
    const bar=i>>4,k=i%16,chord=chords[changes[bar]],line=melody[bar];
    const breakBar=bar===15||bar===23||bar===31,bridge=bar>=16&&bar<20;
    if(pitches[line[k]]){
      let n=1;while(line[k+n]==='-')n++;
      voice(t,'lead',pitches[line[k]],.055,(n+.48)*unit)
    }
    if(breakBar&&k>=8)return;
    if(k===0||k===6||k===8||k===14){
      const interval=k===6?12:k===8?7:k===14&&bar%2?7:0;
      voice(t,'bass',chord[0]+interval,.1,k%8===0?.34:.18)
    }
    if(k===2||k===10||k===13&&!bridge){
      voice(t,'chord',chord[1],.035,.16);
      voice(t,'chord',chord[k===13?4:3],.032,.18)
    }
    if((bar>=8&&bar<16||bar>=24)&&k%4===0)voice(t,'chord',chord[1+(k>>2)]+12,.021,.19);
    if(k===0||k===8||!bridge&&bar%2===1&&k===11)voice(t,'kick',0,.112,.18);
    if(k===4||k===12){voice(t,'hat',0,.084,.105);voice(t,'drum',50,.038,.09)}
    else if(k%4===2||!bridge&&k===15)voice(t,'hat',0,.042,.053)
  }
  // Schedule against the audio clock; neither the game frame rate nor LAN latency sets the tempo.
  function schedule(){
    const now=audio.currentTime;
    if(next<now)next=now+.018;
    while(next<now+.24){
      tick(step,next+(step%2 ? .017 : 0));step=(step+1)%512;next+=unit
    }
  }
  function pause(){
    clearInterval(timer);timer=null;
    if(bus){bus.gain.cancelScheduledValues(audio.currentTime);bus.gain.setTargetAtTime(0,audio.currentTime,.009)}
  }
  function play(){
    if(exited||!(window.lancadeRoomMusic??enabled)||document.hidden||!audio||audio.state!=='running'||timer)return;
    if(!bus)init();
    const now=audio.currentTime;
    bus.gain.cancelScheduledValues(now);bus.gain.setTargetAtTime(.24,now,.14);
    schedule();timer=setInterval(schedule,90)
  }
  function unlock(){
    if(exited||document.hidden||(!(window.lancadeRoomMusic??enabled)&&muted))return;
    try{
      if(!audio)audio=new AudioContext();
      if(audio.state==='running')play();else audio.resume().then(play).catch(()=>{})
    }catch{}
  }
  window.addEventListener('lancaderoommusic',({detail})=>{
    if(detail??enabled)unlock();else pause()
  });
  music.onclick=()=>{enabled=!enabled;localStorage.jwMusic=enabled?'1':'0';icons();if(enabled)unlock();else pause()};
  speaker.onclick=()=>{muted=!muted;localStorage.mute=+muted;icons();unlock();tone(782)};
  for(const button of [music,speaker])button.onkeydown=e=>{if(e.code==='Space')e.stopPropagation()};
  document.addEventListener('pointerup',e=>{if(e.target!==music)unlock()},{passive:true});
  window.addEventListener('keydown',e=>{if(!e.repeat&&e.target!==music)unlock()},true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(audio)unlock()});
  window.addEventListener('pagehide',pause);
  window.addEventListener('leaveArcade',pause);
  window.addEventListener('pageshow',()=>{if(audio)unlock()});
})();

function mafiaJingle(kind){
  if(muted||document.hidden||!audio)return;
  const pattern={
    boss:[220,262,311,294,220,165],
    spin:[880,988,1175,988,880,988,1175,1319],
    loot:[523,659,784,1047,1319,1568]
  }[kind];
  if(pattern)pattern.forEach((f,i)=>tone(f,kind==='spin' ? .07 : .21,.023,i*(kind==='boss' ? .105 : .065)))
}

function arcadeCue(kind){
  if(muted||document.hidden||!audio||audio.state!=='running')return;
  const gap={miss:.18,broke:1.6,stack:.14}[kind],now=audio.currentTime;
  const ready=arcadeCue.ready||(arcadeCue.ready=Object.create(null));
  if(!gap||now<ready[kind])return;
  ready[kind]=now+gap;
  function ping(wave,start,end,delay,length,level){
    const t=now+delay,osc=audio.createOscillator(),amp=audio.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(start,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+length*.8);
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(level,t+.004);
    amp.gain.exponentialRampToValueAtTime(.00001,t+length);
    if(globalThis.LANcadeAudio?.effects!==false)osc.connect(amp).connect(audio.destination);osc.start(t);osc.stop(t+length+.002)
  }
  if(kind==='miss'){
    ping('triangle',532,132,0,.19,.042);
    ping('triangle',190,102,.062,.105,.032)
  }else if(kind==='broke'){
    [392,330,294,220].forEach((hz,i)=>ping('square',hz,i===3 ? 153 : hz,i*.104,i===3 ? .30 : .16,.019))
  }else{
    ping('sine',1175,1175,0,.105,.024);
    ping('sine',2578,2578,0,.052,.009);
    ping('sine',1568,1568,.045,.165,.025)
  }
}
