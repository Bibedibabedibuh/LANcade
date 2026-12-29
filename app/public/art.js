// Lobby illustrations. All drawing is local, including avatars and the arcade skyline.
const $=s=>document.querySelector(s)
const swatches=[
 ['Löwe','#ff5e43','#ab2841','#ffbc39','#fff1ac'],
 ['Byte','#62efff','#188fca','#c4faff','#fff'],
 ['Mika','#f690cf','#a34495','#ffd3e9','#fff'],
 ['Geist','#baa4ff','#764fcb','#7858d2','#fff'],
 ['Ninja','#9d88ef','#6755ab','#ff435f','#ffec7f'],
 ['Frosch','#88f164','#2bb779','#f7fc94','#fff'],
 ['Fuchs','#ff9e38','#d05328','#fff7bf','#fff'],
 ['Kosmo','#f4f4ff','#8d99ce','#6adaff','#fff'],
 ['Rex','#29ecaf','#0993a0','#fff495','#fff'],
 ['Keks','#dc9055','#9d4f42','#ffe3ad','#fff'],
 ['Vampir','#9f8ce6','#49418b','#f34385','#fafaff'],
 ['Pixel','#ffe448','#ff8a43','#f7546d','#fff']
]
// Keep the chosen colour on the portrait. Lift only the text on dark panels.
function playerInk(color){
  const rgb=color.slice(1).match(/../g).map(pair=>parseInt(pair,16))
  const linear=n=>n<=10?n/3294.6:((n/255+.055)/1.055)**2.4
  for(let step=0;step<=10;step++){
    const [r,g,b]=rgb.map(n=>Math.round(n+(255-n)*step/10))
    if(.2126*linear(r)+.7152*linear(g)+.0722*linear(b)>=.4)return `rgb(${r},${g},${b})`
  }
}
function tintPlayer(el,color){
  if(color&&/^#[a-f0-9]{6}$/i.test(color)){
    el.classList.add('lc-tint')
    el.style.setProperty('--lc-player-color',color)
    el.style.setProperty('--lc-player-ink',playerInk(color))
    // Use a contrasting backing on dark names instead of changing their hue.
    const [r,g,b]=color.slice(1).match(/../g).map(pair=>parseInt(pair,16))
    el.classList.toggle('lc-dark-color',.2126*r+.7152*g+.0722*b<126)
  }else if(el.classList.contains('lc-tint')){
    el.classList.remove('lc-tint','lc-dark-color')
    el.style.removeProperty('--lc-player-color')
    el.style.removeProperty('--lc-player-ink')
  }
  return el
}
function avatarFor(player){
  const fallback=()=>tintPlayer(avatarSprite(player.avatar),player.profileColor)
  if(!player.avatarUrl)return fallback()
  const img=new Image()
  img.alt=''
  img.className='avatar dashboardAvatar'
  img.onerror=()=>img.replaceWith(fallback())
  img.src=player.avatarUrl
  return tintPlayer(img,player.profileColor)
}
function avatarSprite(index=0){
  const n=index%swatches.length
  const cv=document.createElement('canvas');cv.width=22;cv.height=22
  const c=cv.getContext('2d'),[,a,b,d,f]=swatches[n],bg='#090d21',face='#112039'
  const r=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)}
  const m=(x,y,w,h,t)=>{r(x,y,w,h,t);r(22-x-w,y,w,h,t)}
  const body=(t,l)=>{
    m(5,18,5,4,bg);m(6,19,3,2,l);r(5,13,12,7,bg);r(6,14,10,5,l);r(6,14,10,3,t)
    m(2,14,4,5,bg);m(3,14,2,4,l);m(3,14,2,2,t);r(9,15,4,3,d);r(10,15,2,1,f)
  }
  const head=(t,l)=>{
    r(5,3,12,13,bg);r(3,5,16,9,bg);r(4,4,14,11,bg)
    r(5,5,12,9,l);r(4,6,14,7,l);r(6,4,10,7,t);r(4,6,14,5,t);r(5,5,12,7,t)
  }
  const eyes=(t=bg,y=8)=>{m(7,y,2,3,t);m(7,y,1,1,f)}
  const ears=(t,inside)=>{m(3,1,3,7,bg);m(6,2,1,5,bg);m(7,3,1,3,bg);m(4,2,1,4,t);m(5,3,1,3,t);m(6,4,1,2,t);m(4,4,1,2,inside)}
  const visor=()=>{r(5,7,12,5,face);r(6,6,10,7,face);m(7,8,2,3,d);m(7,8,1,1,f)}
  body(a,b);head(a,b)
  switch(n){
    case 0:
      m(3,2,5,5,bg);m(4,3,3,3,d);m(5,4,2,2,b)
      m(2,7,3,6,a);m(2,12,3,2,b);m(4,14,3,2,b);r(6,6,10,7,d);r(5,7,12,5,d)
      r(7,5,8,2,d);r(9,5,2,2,a);r(8,10,6,4,f);eyes();r(10,10,2,2,bg);r(9,13,4,1,b);break
    case 1:
      r(10,0,2,4,b);r(9,0,4,2,d);m(1,7,3,6,bg);m(2,8,2,4,d);visor();r(10,11,2,1,a);break
    case 2: case 6:
      ears(a,b);r(6,11,10,3,d);r(8,10,6,2,d);eyes();r(10,10,2,1,bg);m(5,11,2,1,n===2?'#ff4876':d);break
    case 3:
      r(4,11,14,10,bg);r(5,11,12,9,a);r(4,12,14,5,a);m(2,11,3,3,f);m(6,19,2,2,b);r(10,18,2,3,b)
      r(9,13,4,2,b);r(7,4,6,1,f);eyes();break
    case 4:
      r(2,5,18,3,d);r(1,3,3,2,d);r(0,8,3,2,d);r(5,8,12,4,face);m(7,9,2,2,f);r(8,14,7,2,d);break
    case 5:
      m(4,1,5,6,bg);m(5,2,3,6,a);m(6,3,2,3,bg);m(6,3,1,1,f);r(6,10,10,4,d);r(8,9,6,2,bg);m(5,9,2,1,'#ff8480');break
    case 7:
      m(2,7,2,5,b);r(6,6,10,7,'#224574');r(5,7,12,5,'#224574');r(7,7,3,2,d);r(6,9,2,1,d);r(13,11,2,1,b);r(9,15,4,2,face);break
    case 8:
      r(7,1,3,3,d);r(12,1,3,3,d);m(2,6,2,3,d);eyes();r(6,11,10,3,face);m(7,11,2,2,f);r(10,12,2,1,'#ed5f6b');break
    case 9:
      m(3,1,5,5,bg);m(4,2,3,4,a);m(5,3,2,2,b);r(7,10,8,4,d);eyes();r(10,10,2,2,bg);break
    case 10:
      ears(b,d);m(0,5,4,2,b);m(1,7,3,2,b);eyes(d);r(7,11,8,2,face);m(8,11,1,2,f);m(5,14,3,4,d);break
    case 11:
      r(3,7,16,2,bg);m(5,8,5,3,face);m(6,8,2,1,f);r(9,12,4,1,bg);m(2,7,2,6,d);r(5,3,12,1,d);break
  }
  cv.className='avatar';cv.setAttribute('aria-hidden','true');return cv
}
function skyline(canvas){
  const c=canvas.getContext('2d'),w=560,h=94;canvas.width=w;canvas.height=h
  let seed=1984;const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  const r=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),Math.floor(w),Math.floor(h))}
  const sky=c.createLinearGradient(0,0,0,71)
  ;['#161739','#3a2b67','#895698','#ea8678'].forEach((col,i)=>sky.addColorStop(i/3,col))
  r(0,0,w,h,sky)
  for(let i=0;i<200;i++){
    let x=rnd()*w,y=rnd()*42
    r(x,y,1,1,'#f5e1ffa6')
    if(i%27===0){r(x-1,y,3,1,'#fff2ca');r(x,y-1,1,3,'#fff2ca')}
  }
  for(let dy=-16;dy<17;dy++){
    let rad=Math.round(Math.sqrt(16*16-dy*dy))
    if(dy>3 && dy%3===0)continue
    r(445-rad,30+dy,rad*2+1,1,dy<-6?'#ffe9a1':dy<4?'#ffba80':'#f98b85')
  }
  for(let i=0;i<25;i++){
    let x=rnd()*w,y=14+rnd()*27
    r(x,y,20+rnd()*34,1,'#ffa5a341');r(x+8,y-1,12+rnd()*11,1,'#ffa5a341')
  }
  // Layered city lights behind the arcade platform.
  for(let layer=0;layer<3;layer++){
    const ink=['#553972','#302657','#161833'][layer]
    for(let x=-3;x<w;){
      const size=5+Math.floor(rnd()*(8+3*layer))
      const outside=Math.abs(x-w/2)/(w/2)
      const height=Math.round(9+(1-layer/3)*17+rnd()*(8+outside*20))
      const y=75-height
      const light=['#87e2ff','#ff9fc4','#ffd184','#ab91ff'][Math.floor(rnd()*4)]
      r(x,y,size,height,ink)
      if(rnd()<.48)r(x+2,y-2,size-4,2,ink)
      if(size>10&&rnd()<.3){
        r(x+4,y-8,1,8,ink);r(x+4,y-9,1,1,'#ff7385')
      }
      if(layer>0&&size>9&&rnd()<.5)r(x+1,y+1,size-2,1,light+'bb')
      for(let j=y+4;j<74;j+=4)for(let k=x+2;k<x+size-2;k+=4)
        if(rnd()<.46)r(k,j,2,1,light+(layer===2?'ba':'66'))
      x+=size+Math.floor(rnd()*3)
    }
  }
  r(0,72,w,22,'#171934')
  r(0,72,w,1,'#907ad1')
  for(const y of [74,78,84,93])r(0,y,w,1,'#3b356b')
  for(let i=-16;i<=16;i++)for(let y=0;y<21;y++)
    r(w/2+i*(18+y*1.1),73+y,Math.max(1,Math.abs(i)*1.1),1,'#393665')
  r(0,81,w,2,'#0e1028');r(0,82,w,1,'#584c8a')
  for(let x=0;x<w;x+=48)r(x+6,82,18,1,'#8dafff')
}
function covers(){
  const kart=new Image()
  kart.onload=()=>$('#kart95Art').getContext('2d').drawImage(kart,0,0)
  kart.src='/kart95Art.webp'
  const rohr=new Image()
  rohr.onload=()=>$('#rohrArt').getContext('2d').drawImage(rohr,0,0)
  rohr.src='/rohrArt.webp'
  const golf=new Image()
  golf.onload=()=>$('#golfArt').getContext('2d').drawImage(golf,0,0)
  golf.src='/golfArt.webp'
  const duel=new Image()
  duel.onload=()=>$('#throneArt').getContext('2d').drawImage(duel,0,0,960,494)
  duel.src='/thronewars/duel.png'
  for(const id of ['kickArt','fightArt','jetoniArt','galoppArt','aimgottArt','galaxyArt','panicArt','brickArt','bugbustersArt','castleArt','toyboxtntArt','triggerArt','funtracksArt','motocrossArt','jetpackjumbleArt','pogoArt','cableclashArt','jumpprixArt','tauziehenArt']){
    const node=$('#'+id),image=new Image()
    if(!node)continue
    image.onload=()=>node.getContext('2d').drawImage(image,0,0)
    image.src='/'+id+'.webp'
  }
}
