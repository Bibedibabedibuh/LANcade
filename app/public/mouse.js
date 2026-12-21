// Local device settings. Keep the system pointer visible so HUD, tooltips,
// native controls and the game's own pointer lock keep their normal behaviour.
export function setupMouse(current){
 const desktop=!!window.LANcadeWindow
 const open=document.createElement('button')
 open.id='mouseOptions';open.textContent='Maus';open.setAttribute('aria-haspopup','dialog')
 document.querySelector('#keyTitle').after(open)
 const dialog=document.createElement('dialog')
 dialog.id='mouseSettings'
 dialog.setAttribute('aria-labelledby','mouseTitle')
 dialog.innerHTML=`<h2 id="mouseTitle">Maus</h2>
  <label>Maus im Fenster halten<select id="mouseConfine">
   <option value="auto">Automatisch</option><option value="room">Im Spielraum</option><option value="off">Aus</option>
  </select></label>
  <p>${desktop?'Automatisch bindet die Maus nur während einer Partie. „Im Spielraum“ gilt auch vor und nach der Runde. Esc gibt die Maus frei, ein Klick ins Spiel bindet sie wieder.':'Die automatische Mausbindung ist in der LANcade-Windows-App verfügbar. Im Browser kannst du den Zeiger in Throne Wars über das Maussymbol auf die Karte begrenzen.'}</p>
  <label>Randscrollen<select id="mousePan">
   <option value="0">Aus</option><option value="360">Langsam</option><option value="680">Normal</option><option value="1080">Schnell</option>
  </select></label>
  <p>In Castle Carnage und Throne Wars verschiebst du die Kamera am Fensterrand. In einer Ecke scrollst du diagonal. Das Mausrad zoomt.</p>
  <button class="primary">Fertig</button>`
 document.body.append(dialog)
 const confine=dialog.querySelector('#mouseConfine'),pan=dialog.querySelector('#mousePan')
 confine.disabled=!desktop
 let released=false,dx=0,dy=0
 const attached=new WeakSet()
 function clear(){dx=dy=0}
 for(const [el,fallback] of [[confine,'auto'],[pan,'680']]){
  const key='lancade.'+el.id
  try{el.value=localStorage.getItem(key)}catch{}
  if(!el.value)el.value=fallback
  el.onchange=()=>{
   clear();released=false
   try{localStorage.setItem(key,el.value)}catch{}
  }
 }
 open.onclick=()=>{clear();dialog.showModal()}
 dialog.querySelector('button').onclick=()=>dialog.close()
 function allowed(){
  return !released&&!document.hidden&&document.hasFocus()&&!document.querySelector('dialog[open],#chatPanel:focus-within,#chatPanel:hover')
 }
 function listen(win){
  win.addEventListener('keydown',e=>{
   if(e.key==='Escape'){
    clear()
    if(desktop&&confine.value!=='off'&&current().id&&!document.querySelector('dialog[open]'))released=true
   }
  },true)
  win.addEventListener('pointerdown',e=>{
   clear()
   if(win!==window&&e.pointerType==='mouse')released=false
  },true)
  win.addEventListener('pointermove',e=>{
   clear()
   if(e.pointerType!=='mouse'||e.buttons||released||!['castle','thronewars'].includes(current().id))return
   const rect=win.frameElement?.getBoundingClientRect()
   const x=e.clientX+(rect?.left||0),y=e.clientY+(rect?.top||0)
   const right=rect?.right??document.querySelector('#stage').getBoundingClientRect().right
   dx=x<10?-1:x>=right-10&&x<right?1:0
   dy=y<10?-1:y>=innerHeight-10?1:0
  },true)
  win.document.addEventListener('pointerleave',clear)
  win.addEventListener('blur',clear)
  win.addEventListener('resize',clear)
 }
 listen(window)
 return {
  attach(frame){
   if(!frame.contentDocument||attached.has(frame.contentDocument))return
   attached.add(frame.contentDocument)
   clear();released=false;listen(frame.contentWindow)
  },
  get confined(){
   const {id,running}=current(),doc=document.querySelector('#game iframe')?.contentDocument
   return !!(desktop&&id&&doc&&allowed()&&!doc.pointerLockElement&&!doc.querySelector('dialog[open]')&&
    (confine.value==='room'||confine.value==='auto'&&running))
  },
  velocity(localX=0,localY=0,locked=false){
   const x=locked?localX:dx||localX,y=locked?localY:dy||localY
   if(!(x||y)||!allowed())return null
   const speed=Number(pan.value)/Math.max(1,Math.hypot(x,y))
   return speed?{x:x*speed,y:y*speed}:null
  }
 }
}
