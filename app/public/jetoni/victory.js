// Gold arcade cup, kept separate from the effects so it also appears with
// reduced motion and when reopening the standings after a game.
function trophyArt(){
  if(trophyArt.canvas)return trophyArt.canvas;
  const c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=c.height=128;
  g.scale(4,4);
  const black='#180e32',rust='#992c1d',orange='#f37809',gold='#ffbc12',
    sun='#ffed45',pale='#fffab0',white='#ffffff',violet='#6735a4';
  const box=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
  function mirror(x,y,w,h,col){box(x,y,w,h,col);box(32-x-w,y,w,h,col)}
  function gleam(x,y,col){
    box(x-1,y,3,1,col);box(x,y-2,1,5,col);box(x,y,1,1,white)
  }
  // Two loop handles with dark open centres.
  mirror(2,7,8,7,black);mirror(1,8,8,5,black);mirror(4,14,7,2,black);
  mirror(3,8,7,5,gold);mirror(5,13,6,2,orange);mirror(2,9,2,3,orange);
  mirror(4,9,5,3,rust);mirror(5,10,3,2,black);
  g.clearRect(5,10,2,1);g.clearRect(25,10,2,1);
  mirror(3,8,4,1,pale);mirror(3,9,1,2,white);mirror(5,13,3,1,sun);
  // Flared bowl, foot and black lacquer pedestal.
  for(const [i,x] of [6,6,7,7,7,7,7,7,7,8,8,9,10,12,13,13,12,10].entries()){
    const y=i+4,w=32-2*x;
    box(x,y,w,1,black);box(x+1,y,w-2,1,rust);
    box(x+1,y,w-3,1,orange);box(x+2,y,w-5,1,gold);
    if(w>8){box(x+2,y,2,1,sun);box(x+3,y,1,1,pale);box(28-x,y,1,1,sun)}
  }
  box(6,3,20,1,black);box(7,4,18,1,pale);box(7,5,18,1,orange);
  box(8,6,16,1,rust);box(9,4,6,1,white);
  box(10,21,12,2,black);box(11,21,10,1,sun);
  box(8,23,16,6,black);box(7,27,18,3,black);
  box(9,23,14,4,violet);box(10,24,12,3,'#362050');
  box(12,24,8,3,orange);box(12,24,7,2,sun);
  box(9,28,14,1,'#ae86ff');box(10,28,4,1,white);
  // Five-point ruby inlay.
  const star=['    r    ','   rrr   ','   rwr   ','rrrwwwrrr',' rwwwwwr ','  rwwwr  ',' rwrrrwr ',' rr   rr '];
  star.forEach((s,y)=>[...s].forEach((a,x)=>{
    if(a!==' ')box(12+x,y+8,1,1,a==='r'?'#ab263b':y<5?'#ff648f':'#fc1953')
  }));
  box(15,11,2,1,pale);
  gleam(4,3,'#60fff9');gleam(27,18,'#ff62b3');gleam(7,19,'#fff688');
  gleam(23,5,white);
  trophyArt.canvas=c;
  return c
}

let victoryScene=null;
function stopVictory(){
  const v=victoryScene;
  if(!v)return;
  victoryScene=null;
  cancelAnimationFrame(v.raf);
  v.timers.forEach(clearTimeout);
  v.canvas.remove();
  document.removeEventListener('visibilitychange',v.visibility);
  window.removeEventListener('resize',v.resize);
  window.removeEventListener('pagehide',stopVictory)
}

function celebrateVictory(){
  stopVictory();
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
  const v=victoryScene={canvas,raf:0,timers:[],started:false};
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:8';
  let w,h,scale,box;
  v.resize=()=>{
    w=innerWidth;h=innerHeight;
    scale=Math.min(devicePixelRatio||1,2,1600/Math.max(w,h));
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    g.setTransform(scale,0,0,scale,0,0);
    box=document.querySelector('#overlay:not([hidden]) .modal')?.getBoundingClientRect()
  };
  v.visibility=()=>{
    if(document.hidden){if(v.started)stopVictory()}
    else if(!v.started)start()
  };
  document.addEventListener('visibilitychange',v.visibility);
  window.addEventListener('pagehide',stopVictory);
  if(!document.hidden)start();

  function start(){
    v.started=true;
    // Three bouncing arpeggios and a short resolution. Defer the notes so
    // muting, hiding the page or restarting cancels the unsounded phrase.
    if(!muted){
      for(const [tick,hz,bass] of [[0,523,262],[1,659],[2,784],[3,1047,392],
        [5,988],[6,784,330],[7,988],[8,1175],[10,1319,523],[12,1568],[13,1047,262]]){
        v.timers.push(setTimeout(()=>{
          if(victoryScene!==v||document.hidden||muted)return;
          tone(hz,tick===13?.55:.21,.023,0);
          if(bass)tone(bass,tick===13?.55:.28,.016,0)
        },tick*93))
      }
    }
    if(calm||!g){
      v.timers.push(setTimeout(stopVictory,1900));return
    }
    document.body.append(canvas);
    window.addEventListener('resize',v.resize);
    v.raf=requestAnimationFrame(begin)
  }
  function begin(startTime){
    v.resize();
    const palette=['#ffda47','#ff9d24','#fff7ad','#fff',colors[0],colors[1],colors[2],colors[4]];
    const particles=[],count=Math.min(192,Math.max(98,Math.round(w*.15)));
    for(let i=0;i<count;i++){
      const side=i%2?1:-1,rain=i%3===0;
      particles.push({
        rain,side,kind:i%13,phase:Math.random()*6.28,spin:side*(3+Math.random()*7),
        from:rain?Math.random():side>0?-.02:1.02,delay:rain?.28+Math.random()*1.7:Math.random()*.32+(i%4>1?.42:0),
        speed:rain?.05+.1*Math.random():.14+Math.random()*.49,
        lift:.79+Math.random()*.84,size:(w<550?4:5)+Math.random()*5,color:palette[i%palette.length]
      })
    }
    let last=-100;
    function frame(ms){
      const t=(ms-startTime)/1000;
      if(t>=3.9||calm||document.hidden){stopVictory();return}
      v.raf=requestAnimationFrame(frame);
      if(ms-last<31)return;
      last=ms;g.clearRect(0,0,w,h);
      g.save();
      // Leave the text and all buttons clear. The falling paper runs just
      // inside the frame on phones, where the dialog fills most of the view.
      if(box&&box.width>38&&box.height>38){
        g.beginPath();g.rect(0,0,w,h);g.rect(box.left+14,box.top+14,box.width-28,box.height-28);
        g.clip('evenodd')
      }
      g.globalAlpha=Math.min(1,(3.9-t)/.55);
      for(const p of particles){
        const u=t-p.delay;if(u<0)continue;
        const a=p.spin*u+p.phase,r=p.size;
        const y=h*(p.rain?-.04+.29*u+.13*u*u:.77-p.lift*u+.68*u*u);
        if(y<-20||y>h+20)continue;
        const x=w*(p.from+p.side*p.speed*(1-Math.exp(-u*1.7)))+r*2*Math.sin(a*.67);
        g.save();g.translate(x,y);g.rotate(a);g.fillStyle=p.color;
        const flip=.25+.75*Math.abs(Math.cos(a*1.45));
        if(p.kind===0){
          // Spinning Jetonis.
          g.scale(flip,1);g.fillStyle='#ff8513';g.fillRect(-r*.8,-r*.8,r*1.6,r*1.6);
          g.fillStyle='#ffe540';g.fillRect(-r*.9,-r*.52,r*1.8,r);g.fillRect(-r*.52,-r*.9,r,r*1.8);
          g.fillStyle='#fff9b8';g.fillRect(-r*.57,-r*.45,r*.36,r*.76)
        }else if(p.kind<3){
          g.fillRect(-r,-r*.23,2*r,.46*r);g.fillRect(-r*.23,-r,.46*r,2*r);
          g.fillStyle='#fff';g.fillRect(-r*.28,-r*.28,r*.56,r*.56)
        }else{
          g.scale(1,flip);g.fillRect(-r*.34,-r*.83,r*.68,r*1.66)
        }
        g.restore()
      }
      g.restore()
    }
    frame(startTime)
  }
}
