// The menu navigator owns dialogs. Require a release on return to the
// battlefield so the same press cannot both buy and place a tower.
function strength(pad,codes){
 let value=0
 for(const code of codes){
  const v=code<32?Number(pad.buttons[code]?.pressed??false):
   (pad.axes[(code-32)>>1]||0)*(code%2?1:-1)
  value=Math.max(value,v)
 }
 return value
}
function stick(x,y){
 const length=Math.hypot(x,y)
 if(length<=.18)return {x:0,y:0}
 const scale=Math.pow((Math.min(length,1)-.18)/.82,1.55)/length
 return {x:x*scale,y:y*scale}
}
const clamp=(v,max)=>Math.min(max-2,Math.max(1,v))
export class BattlePad{
 constructor(keys,node){
  this.keys=keys
  this.node=node
  this.reload()
 }
 reload(){
  this.layout=Object.entries(this.keys?.padLayout?.('castle')??{})
  this.reset()
 }
 get inUse(){return this.active||this.resume}
 center(world){
  const box=world.getBoundingClientRect()
  this.x=box.left+box.width*.56
  this.y=box.top+box.height*.5
 }
 label(id){return this.keys.padLabel('castle',id)?.split(' / ')[0]||'–'}
 help(){
  if(!this.layout.length)return ''
  const rows=[
   ['cursorLeft','Zeiger bewegen', 'panLeft','Kamera verschieben'],
   ['select','Auswählen oder platzieren','order','Laufen, angreifen oder interagieren'],
   ['build','Bauen','hero','Held wählen und zentrieren'],
   ['first','Erste Fähigkeit','second','Zweite Fähigkeit'],
   ['ultimate','Ultimative Fähigkeit','level','Heldenentwicklung'],
   ['zoomOut','Herauszoomen','zoomIn','Hineinzoomen'],
   ['fine','Feinsteuerung halten','queue','Für Auftragsfolge halten'],
   ['cancel','Abbrechen','stop','Held stoppen'],
   ['help','Hilfe','pause','Pause']
  ]
  const key=id=>['cursorLeft','panLeft'].includes(id)?
   ['Left','Right','Up','Down'].map(d=>this.label(id.replace('Left',d))).join(' ').replace(/^(LS|RS) ← \1 → \1 ↑ \1 ↓$/,'$1'):this.label(id)
  return '<section class="padHelp"><strong>Gamepad</strong>'+rows.map(([a,x,b,y])=>
   '<div><b>'+key(a)+'</b> '+x+'</div><div><b>'+key(b)+'</b> '+y+'</div>').join('')+
   '<small>Auch die Minikarte und die Aktionsleiste reagieren auf den Zeiger. In Menüs gilt die Menübelegung.</small></section>'
 }
 reset(){
  this.previous=null
  this.resume=false
  this.active=false
  this.node.hidden=true
  this.highlight(null)
 }
 highlight(button){
  if(this.button===button)return
  this.button?.classList.remove('padTarget')
  this.button=button
  button?.classList.add('padTarget')
 }
 poll(now,world){
  let pad
  if(world&&this.layout.length&&document.hasFocus()&&!document.hidden&&!parent.document.querySelector('dialog[open]')){
   try{pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected!==false&&p?.mapping==='standard')}catch{}
  }
  if(!pad){
   if(this.previous){
    const resume=!world&&this.active
    this.reset()
    this.resume=resume
   }
   return
  }
  const input={}
  for(const [id,codes] of this.layout)input[id]=strength(pad,codes)
  const previous=this.previous
  this.previous=input
  const dt=Math.min(.05,Math.max(0,(now-this.time)/1000))
  this.time=now
  if(!previous){
   if(Object.values(input).some(n=>n>.18))this.previous=null
   return
  }
  const cursor=stick(input.cursorRight-input.cursorLeft,input.cursorDown-input.cursorUp)
  const pan=stick(input.panRight-input.panLeft,input.panDown-input.panUp)
  const zoom=input.zoomIn-input.zoomOut
  const pressed=id=>input[id]>.55&&previous[id]<=.55
  if(!this.active){
   if(!this.resume&&!cursor.x&&!cursor.y&&!pan.x&&!pan.y&&!zoom&&!this.layout.some(([id])=>pressed(id)))return
   if(world!==this.world){
    this.world=world
    this.center(world)
   }
   this.resume=false
   this.node.hidden=false
   this.active=true
  }
  const speed=innerHeight*(input.fine>.5 ? .26 : 1.28)
  this.x=clamp(this.x+cursor.x*speed*dt,innerWidth)
  this.y=clamp(this.y+cursor.y*speed*dt,innerHeight)
  const clientX=Math.round(this.x),clientY=Math.round(this.y)
  this.node.style.transform='translate('+clientX+'px,'+clientY+'px)'
  const target=document.elementFromPoint(clientX,clientY)
  this.highlight(target?.closest('button'))
  const rate=speed*.65
  return {point:{clientX,clientY,shiftKey:input.queue>.5,timeStamp:now},target,pressed,
   zoom:zoom*dt,pan:{x:pan.x*rate,y:pan.y*rate}}
 }
 hint(action,cmd,text){
  const el=this.node
  el.dataset.action=action
  el.classList.toggle('left',this.x>innerWidth-205)
  el.classList.toggle('above',this.y>innerHeight-60)
  const label=this.label(cmd)+' · '+text
  if(el.textContent!==label)el.textContent=label
 }
}
