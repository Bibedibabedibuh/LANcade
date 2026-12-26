import {cupScreen} from '../../app/public/kart95/cup-results.js'
import {snesSession} from '../../app/games/kart95/snes-core.mjs'
import {raceFrame} from '../../app/games/kart95/frame.mjs'
import {setExpansions,tracks,cups,clockText,LEFT,RIGHT,GAS,BRAKE,DRIFT,FIRE,BACK} from '../../app/public/kart95/track-core.js'
import {originalDrivers as drivers} from '../../app/public/kart95/classic-drivers.js'
import {items} from '../../app/public/kart95/item-catalog.js'
import {view,mapView,artImage} from '../../app/public/kart95/view.js'
import {raceHud,battleHud} from '../../app/public/kart95/hud.js'
import {kartAudio} from '../../app/public/kart95/audio.js'

const $=id=>document.getElementById(id)
const {pack,files}=JSON.parse($('assets').textContent)
$('assets').remove()
const assets=new Map()
for(const [id,[type,b64]] of Object.entries(files)){
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
  assets.set(id,URL.createObjectURL(new Blob([bytes],{type})))
}
setExpansions([JSON.parse(JSON.stringify(pack),(_,value)=>assets.get(value)??value)])
const audio=kartAudio({lobby:false,terrainAssets:assets})
let context,muted=false
function unlock(){
  context??=new AudioContext()
  context.resume()
  audio.unlock(context)
}
$('sound').onclick=()=>{
  unlock()
  muted=!muted
  audio.mute(muted)
  $('sound').textContent=muted?'Ton aus':'Ton an'
}
let seats=[0,1],pick=0
const two=()=>$('human').value==='2'
const turns=artImage(tracks[0].turns)
const poses=Array(8).fill(5),reduced=matchMedia('(prefers-reduced-motion: reduce)')
let spinTimer
function paint(){
  clearTimeout(spinTimer)
  let turning=false
  $('who').textContent=two()?'Fahrer wählen · '+(pick+1)+'P':'Fahrer wählen'
  for(const [id,button] of [...$('drivers').children].entries()){
    const n=seats.slice(0,two()?2:1).indexOf(id)
    if(n>=0)button.dataset.seat=(n+1)+'P'
    else delete button.dataset.seat
    button.setAttribute('aria-pressed',String(n>=0))
    if(!turns.naturalWidth)continue
    const c=button.firstChild.getContext('2d')
    c.clearRect(0,0,64,36)
    const target=n>=0||button.matches(':focus-visible')?10:5
    poses[id]=reduced.matches?target:poses[id]+Math.sign(target-poses[id])
    turning||=poses[id]!==target
    c.drawImage(turns,poses[id]*32,id*32,32,32,16,3,32,32)
  }
  if(turning)spinTimer=setTimeout(paint,48)
  $('preview').textContent=seats.slice(0,two()?2:1).map((id,i)=>(i+1)+'P · '+drivers[id]).join('   /   ')
  $('hint').textContent=two()?'2P · WASD fahren · F springen und driften · G / H Item · Zweite Ansicht im eigenen Fenster':'Esc pausiert das Rennen. Mit Enter bestätigst du nach dem Ziel.'
}
for(let id=0;id<8;id++){
  const b=document.createElement('button'),c=document.createElement('canvas')
  c.width=64;c.height=36;b.append(c,drivers[id])
  b.onfocus=b.onblur=paint
  b.onclick=()=>{
    unlock()
    if(seats[1-pick]===id)seats.reverse()
    else seats[pick]=id
    pick=two()?1-pick:0
    paint()
  }
  $('drivers').append(b)
}
function selectMode(){
  const m=$('mode').value
  $('human').disabled=m!=='cup'
  $('human').value=m==='race'||m==='arena'?'2':'1'
  $('cc').disabled=m==='trial'||m==='arena'
  if($('cc').disabled)$('cc').value='1'
  $('kind').textContent=m==='cup'?'Cup':m==='arena'?'Arena':'Strecke'
  const choices=m==='cup'?cups.filter(c=>!c.arena&&!c.tracks[0].arena).map(c=>[c.name,c.first]):
    tracks.flatMap((t,i)=>Boolean(t.arena)===(m==='arena')?[[t.name,i]]:[])
  $('track').replaceChildren(...choices.map(([name,i])=>new Option(name,String(i))))
  pick=0;paint()
}
$('mode').onchange=selectMode
$('human').onchange=()=>{pick=0;paint()}
selectMode()
turns.decode().then(()=>{paint();$('start').disabled=false})
audio.update({phase:'lobby',settings:{track:0}})

let session,paused=false,previous=0,elapsed=0,second,displays=[]
const held=new Set(),pending=new Set()
const pads=[{ArrowLeft:LEFT,ArrowRight:RIGHT,ArrowUp:GAS,ArrowDown:BRAKE,Space:DRIFT,KeyE:FIRE,KeyQ:BACK},
  {KeyA:LEFT,KeyD:RIGHT,KeyW:GAS,KeyS:BRAKE,KeyF:DRIFT,KeyG:FIRE,KeyH:BACK}]
function controls(map){
  let bits=0
  for(const key of Object.keys(map))if(held.has(key)||pending.has(key))bits|=map[key]
  return bits
}
function pause(){
  if(!session||session.phase!=='running')return
  paused=!paused
  $('pause').textContent=paused?'Weiter':'Pause'
  if(paused)context?.suspend()
  else context?.resume()
  held.clear();pending.clear();previous=performance.now()
}
function bind(w){
  w.addEventListener('keydown',e=>{
    if(!session||session.phase!=='running'||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat)pause();return}
    if(e.code!=='Enter'&&!pads.some(m=>m[e.code]))return
    e.preventDefault()
    if(e.repeat||paused)return
    held.add(e.code);pending.add(e.code)
  })
  w.addEventListener('keyup',e=>held.delete(e.code))
  w.addEventListener('blur',()=>{held.clear();pending.clear()})
}
bind(window)
function closeSecond(){
  if(second&&!second.closed)second.close()
  second=null
}
function openSecond(){
  closeSecond()
  if(!two())return true
  second=window.open('','_blank','popup,width=864,height=460')
  if(!second){
    $('hint').textContent='Für 2P bitte ein zweites Fenster erlauben und Start erneut drücken.'
    return false
  }
  const doc=second.document
  doc.title='Super Kart ’95 · 2P'
  doc.head.append(document.querySelector('style').cloneNode(true))
  doc.body.append($('run').cloneNode(true))
  const status=doc.createElement('p');status.id='status';doc.body.append(status)
  bind(second)
  return true
}
function begin(){
  held.clear();pending.clear();paused=false;elapsed=0
  $('pause').textContent='Pause'
  $('setup').hidden=true;$('game').hidden=false
  const {road,settings}=session.race
  displays=[window,second].filter(Boolean).map(w=>{
    const get=id=>w.document.getElementById(id)
    return {draw:view(get('screen'),road,settings.enabled),hud:get('hud'),rank:get('rank'),status:get('status')}
  })
  previous=performance.now()
  render(previous)
}
$('start').onclick=()=>{
  if(!openSecond())return
  unlock()
  session=snesSession({mode:$('mode').value,cc:+$('cc').value,track:+$('track').value,
    driver:seats[0],second:two()?seats[1]:undefined})
  begin()
}
function menu(){
  $('result').close();closeSecond();session=null;displays=[]
  $('game').hidden=true;$('setup').hidden=false
  context?.resume();audio.update({phase:'lobby',settings:{track:0}})
  $('start').focus()
}
$('pause').onclick=pause
$('exit').onclick=$('menuBack').onclick=menu
window.addEventListener('pagehide',closeSecond)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!two())pause()})
function finish(){
  const more=session.phase==='intermission',r=session.race
  $('title').textContent=session.retry?'Erneut versuchen':more?'Zwischenstand':r.settings.mode==='cup'?'Cup-Ergebnis':'Ergebnis'
  const rows=r.players.slice().sort((a,b)=>a.rank-b.rank)
  if(r.settings.mode==='cup'&&!more&&session.attempts!==0){
    const order=session.attempts==null?session.board.slice().sort((a,b)=>b.points-a.points):session.board
    rows.sort((a,b)=>order.findIndex(c=>c.id===a.id)-order.findIndex(c=>c.id===b.id))
  }
  $('table').textContent=rows.map((p,i)=>(i+1)+'. '+p.name.padEnd(13)+(p.finish==null?'':clockText(p.finish))+
    (p.points==null?'':'   '+p.points+' Pkt.')).join('\n')
  $('title').hidden=!!r.cupBoard
  if(r.cupBoard){
    const canvas=document.createElement('canvas')
    canvas.style.cssText='display:block;width:100%;max-height:68vh;object-fit:contain;image-rendering:pixelated'
    canvas.textContent=$('table').textContent
    $('table').replaceChildren(canvas)
    const s={...r,heat:session.heat,badge:assets.get('cup-icons')}
    const order=session.attempts==null?session.board.slice().sort((a,b)=>b.points-a.points):session.board
    const leaders=order.map(row=>r.players.find(p=>p.id===row.id))
    const draw=cupScreen(canvas,s,leaders,r.players[0].id,more?'Nächstes Rennen':'Cup beendet',matchMedia('(prefers-reduced-motion: reduce)').matches)
    const start=performance.now()
    const paint=now=>{
      if(!canvas.isConnected||!$('result').open)return
      draw(now-start)
      requestAnimationFrame(paint)
    }
    requestAnimationFrame(paint)
  }
  $('continue').textContent=more?(session.retry?'Wiederholen':'Nächstes Rennen'):'Zur Auswahl'
  $('result').showModal();$('continue').focus()
}
$('continue').onclick=()=>{
  $('result').close()
  if(!session.next())return menu()
  begin()
}
$('result').oncancel=e=>{e.preventDefault();menu()}
function render(now){
  const r=session.race
  const s={...raceFrame(r),labels:false,settings:r.settings,signalTick:r.tick,phase:session.phase,round:session.round,
    next:session.phase==='intermission'}
  for(const [i,d] of displays.entries()){
    const p=r.players[i]
    d.draw(s,p,.5,now)
    raceHud(d.hud,r.road,s,p,p.hudItem,false,d.rank)
    if(r.road.arena)battleHud(d.hud,r.road.art,p,i)
    d.status.textContent=p.gpDecision?.ready?'Enter · Ergebnis bestätigen':
      p.name+' · '+r.road.name+' · '+(p.balloons!=null?p.balloons+' Ballons'+(items[p.hudItem||p.item]?' / '+items[p.hudItem||p.item]:''):'Runde '+Math.min(5,p.lap+1)+' / 5')+
      (session.attempts==null?'':' · '+session.attempts+' Versuche')
  }
  const p=r.players[0]
  mapView($('trackMap').getContext('2d'),r.road,r.players,p)
  audio.update(s,{...p})
}
function frame(now){
  requestAnimationFrame(frame)
  if(!session||session.phase!=='running')return
  if(second?.closed)return menu()
  if(paused)return
  elapsed+=Math.max(0,Math.min(250,now-previous))*60
  previous=now
  while(elapsed>=1000&&session.phase==='running'){
    session.advance(controls(pads[0]),controls(pads[1]),pending.has('Enter'))
    pending.clear();elapsed-=1000
  }
  render(now)
  if(session.phase!=='running')finish()
}
requestAnimationFrame(frame)
