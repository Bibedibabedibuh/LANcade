import {heroColor,heroes,castleStages} from './rules.js'
import {stoneQuota} from './pacing.js'

const openings=[
 'Am Tor mehrere Gegner im Bogen treffen oder vorgehen und zur Ruine zurückweichen.',
 'Am Tor Gruppen sprengen oder aus der Distanz vorstoßen. Rückweg freihalten.',
 'Am Tor mit dem Seelenfaden kämpfen oder früh angreifen und zur Ruine zurückziehen.',
 'Am Tor die Front halten oder die erste Gruppe abfangen und zum Tor zurückweichen.',
 'Am Tor aus der Distanz schießen oder vorgehen und mit Abstand zurückziehen.',
 'Am Tor Blüten setzen oder die Front begleiten. Den Weg zurück zur Ruine freihalten.',
 'Am Tor Blitzsprünge nutzen oder Gruppen früh treffen und zum Tor zurückziehen.',
 'Am Tor mit der Klangscheibe kämpfen oder Verbündete begleiten. Rückweg freihalten.',
 'Am Tor dichte Gruppen beschießen oder früh feuern und zur Ruine zurückziehen.'
]
const labels={hold:'◆ Ich halte',help:'▲ Hilfe',build:'■ Ich baue'}
const $=id=>document.getElementById(id)
const read=key=>{try{return localStorage.getItem('castle.'+key)==='1'}catch{return false}}
const save=(key,v)=>{try{localStorage.setItem('castle.'+key,v?'1':'0')}catch{}}
export function teamControls(send,audio,focus){
 const box=$('outpost'),action=$('outpostFocus'),stones=action.querySelector('.stones')
 const menu=$('callMenu'),layer=$('teamMarkers'),marks=new Map()
 const cost=castleStages[0].cost
 let hidden=read('hideOutpost'),muted=read('muteCalls'),sounded=false,completed=false,hold,point
 for(let i=0;i<cost;i++)stones.append(document.createElement('i'))
 $('hideOutpost').onclick=()=>{hidden=true;save('hideOutpost',true);box.hidden=true}
 action.onclick=focus
 function coach(s,h,watch,busy){
  const t=s.team
  box.hidden=!!(hidden||watch||s.view!=null||s.winners||!t.hp||t.castle||t.expansion||busy||h.dead)
  if(box.hidden)return
  const ready=t.stone>=cost
  if(ready&&!sounded){audio()?.play('peonatak',.25);sounded=true}
  const quota=stoneQuota(t)
  for(const [i,stone] of [...stones.children].entries()){
   const fill=i<t.stone?100:i===t.stone?t.stoneProgress*100/quota:0
   stone.style.setProperty('--fill',fill+'%')
  }
  action.disabled=!ready
  const title='Vorposten · '+(ready?t.stone+' Stein · Ruine auswählen ›':t.stone+'/'+cost+' Stein')
  const text=ready?'Ausbau bestätigen, um die ersten Türme freizuschalten.':
   !t.stone&&!t.stoneProgress?heroes[h.k][0]+' · '+openings[h.k]:
   t.stoneProgress+'/'+quota+' reguläre Abschüsse für den nächsten Stein. Der Vorrat gehört der Burg.'
  const strong=action.querySelector('strong'),small=action.querySelector('small')
  if(strong.textContent!==title)strong.textContent=title
  if(small.textContent!==text)small.textContent=text
 }
 function dismiss(){
  const open=!!hold||!menu.hidden
  clearTimeout(hold);hold=null;menu.hidden=true;point=null
  return open
 }
 for(const [kind,title] of Object.entries(labels)){
  const b=document.createElement('button')
  b.textContent=title;b.dataset.kind=kind
  b.onclick=()=>{if(point)send('call',{...point,kind});dismiss()}
  menu.append(b)
 }
 function press(e,p){
  e.preventDefault()
  dismiss()
  point={x:p.x,y:p.y}
  const {clientX:x,clientY:y}=e
  hold=setTimeout(()=>{
   hold=null
   menu.hidden=false
   menu.style.left=Math.max(4,Math.min(innerWidth-menu.offsetWidth-4,x-menu.offsetWidth/2))+'px'
   menu.style.top=Math.max(4,Math.min(innerHeight-menu.offsetHeight-4,y-menu.offsetHeight-8))+'px'
  },360)
 }
 window.addEventListener('pointerup',e=>{
  if(e.button===0&&hold){send('ping',point);dismiss()}
 })
 window.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))dismiss()},true)
 window.addEventListener('blur',dismiss)
 window.addEventListener('pointercancel',dismiss)
 window.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&dismiss()){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 function reset(newRound=false){
  dismiss();marks.clear();layer.replaceChildren();box.hidden=true
  if(newRound)sounded=completed=false
 }
 function update(s,h,watch){
  const t=s.team
  if(watch||s.view!=null||s.winners||!t.hp){reset();return}
  if(s.pausedBy)dismiss()
  if(!completed&&t.castle){completed=hidden=true;save('hideOutpost',true)}
  // Filter before both the renderer and the sound engine see the snapshot.
  if(muted)t.signals=t.signals.filter(p=>p.slot===h.slot)
  const active=t.signals.filter(p=>p.kind)
  for(const [id,b] of marks)if(!active.some(p=>p.id===id)){b.remove();marks.delete(id)}
  for(const p of active){
   const mine=p.slot===h.slot
   let b=marks.get(p.id)
   if(!b){
    b=document.createElement('button')
    b.onclick=()=>send(mine?'cancelCall':'acceptCall',{slot:p.slot,id:p.id})
    layer.append(b);marks.set(p.id,b)
   }else if(mine&&!muted&&p.helper!=null&&b.point.helper==null){
    audio()?.play('rank',.21,undefined,undefined,0,0)
    audio()?.play('rank',.17,undefined,undefined,.17,0)
   }
   b.point=p
   const player=t.heroes.find(a=>a.slot===(p.helper??p.slot))
   const text=labels[p.kind]+' · '+(p.helper!=null?'✓ ':'')+(player.slot===h.slot?'Du':player.name)
   if(b.textContent!==text)b.textContent=text
   b.style.setProperty('--owner',heroColor(player))
   b.disabled=!mine&&p.helper!=null
   b.title=mine?'Ruf zurücknehmen':b.disabled?'Zusage von '+player.name:'Klicken zum Zusagen'
   b.setAttribute('aria-label',text+' · '+b.title)
  }
 }
 function position(f){
  if(!marks.size)return
  const placed=[]
  const w=f.canvas.clientWidth,h=f.canvas.clientHeight
  for(const b of marks.values()){
   const p=b.point
   const {x,y}=f.depth?f.depth.project(p.x,p.y):{x:(p.x-f.left)*f.scale,y:(p.y-f.top)*f.scale}
   b.hidden=x<0||y<0||x>w||y>h
   if(b.hidden)continue
   const left=Math.max(2,Math.min(w-180,x-90))
   let top=y<50?y+18:y-48
   const step=y<h/2?34:-34
   while(placed.some(q=>Math.abs(q.left-left)<180&&Math.abs(q.top-top)<33))top+=step
   placed.push({left,top})
   b.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px)'
  }
 }
 function hit(p,slot){
  for(const b of marks.values()){
   if(b.disabled||b.hidden||Math.hypot(p.x-b.point.x,p.y-b.point.y)>23)continue
   const own=slot===b.point.slot
   send(own?'cancelCall':'acceptCall',{slot:b.point.slot,id:b.point.id})
   return true
  }
 }
 return {update,position,reset,coach,press,dismiss,hit,choosing:()=>!!point,
  settings:button=>button('toggleCoach','Vorpostenhilfe '+(hidden?'einblenden':'ausblenden'))+
   button('toggleCalls','Teamrufe '+(muted?'einschalten':'stummschalten'),'Blendet fremde Markierungen und ihre Töne auf diesem Gerät aus.'),
  toggle(key){
   if(key==='toggleCoach'){hidden=!hidden;save('hideOutpost',hidden)}
   else{muted=!muted;save('muteCalls',muted)}
  }}
}
