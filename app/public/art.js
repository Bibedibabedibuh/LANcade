const $=s=>document.querySelector(s)
// Numeric player slots still provide colours for the party brawl.
const swatches=[
 ['#ff5e43','#ab2841'],
 ['#62efff','#188fca'],
 ['#f690cf','#a34495'],
 ['#baa4ff','#764fcb'],
 ['#9d88ef','#6755ab'],
 ['#88f164','#2bb779'],
 ['#ff9e38','#d05328'],
 ['#f4f4ff','#8d99ce'],
 ['#29ecaf','#0993a0'],
 ['#dc9055','#9d4f42'],
 ['#9f8ce6','#49418b'],
 ['#ffe448','#ff8a43']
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
  const fallback=()=>tintPlayer(initialsAvatar(player),player.profileColor)
  if(!player.avatarUrl)return fallback()
  const img=new Image()
  img.alt=''
  img.className='avatar dashboardAvatar'
  img.onerror=()=>img.replaceWith(fallback())
  img.src=player.avatarUrl
  return tintPlayer(img,player.profileColor)
}
function initialsAvatar(player){
  const cv=document.createElement('canvas')
  cv.className='avatar';cv.setAttribute('aria-hidden','true')
  cv.width=cv.height=96
  const c=cv.getContext('2d')
  c.fillStyle='#141e35'
  c.beginPath();c.arc(48,48,47,0,Math.PI*2);c.fill()
  c.fillStyle=playerInk(player.profileColor||swatches[player.avatar]?.[0]||'#89ffee')
  c.font='bold 43px sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.fillText(guestInitials(player.name),48,51,80)
  return cv
}
function guestInitials(name){
  const words=(name||'').trim().split(/[ ._-]+/).filter(Boolean)
  const letters=words.length>1?words.map(w=>[...w][0]):[...words[0]||'']
  return letters.slice(0,2).join('').toUpperCase()||'Aa'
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
  for(const id of ['kickArt','fightArt','jetoniArt','galoppArt','aimgottArt','galaxyArt','panicArt','brickArt','bugbustersArt','castleArt','toyboxtntArt','triggerArt','chaosconquerArt','kronenkrawallArt','vectorfallArt','funtracksArt','motocrossArt','jetpackjumbleArt','pogoArt','cableclashArt','jumpprixArt','tauziehenArt']){
    const node=$('#'+id),image=new Image()
    if(!node)continue
    image.onload=()=>node.getContext('2d').drawImage(image,0,0)
    image.src='/'+id+'.webp'
  }
}
