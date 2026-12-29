// Build a standalone, offline first-click study using the shipped Canvas renderer.
// node tests/bugbusters-orientation.mjs out/Pixel-Plague-Orientierung.html
import {readFileSync,writeFileSync} from 'node:fs'
import {Match} from '../app/games/bugbusters/match.mjs'
import {defaults} from '../app/public/bugbusters/rules.js'

const sources={}
for(const name of ['rules','art','effects','viruses','board','monitor','hud','finale','render']){
 sources[name]=readFileSync(new URL('../app/public/bugbusters/'+name+'.js',import.meta.url),'utf8')
}
const games={}
for(const n of [8,12]){
 const seats=Array.from({length:n},(_,i)=>({id:i+1,name:'WWW'+(i+1)}))
 const m=new Match(seats,{...defaults,mode:'shared',four:true,bugs:15},1,235)
 m.time=0
 games[n]={...m.view(),options:m.opt}
}

async function study(sources,games){
 const urls={}
 for(const [name,src] of Object.entries(sources)){
  const code=src.replace(/from '\.\/(\w+)\.js'/g,(_,key)=>"from '"+urls[key]+"'")
  urls[name]=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 }
 window.LANcadeMotion={matches:false}
 const {renderer}=await import(urls.render)
 const $=id=>document.getElementById(id)
 const canvas=$('field'),r=renderer(canvas)
 const rows=[]
 let task,start,frame,person=1,trial=0
 for(const v of Object.values(games)){
  const grid=Uint8Array.from(atob(v.players[0].grid),c=>c.charCodeAt(0))
  for(const p of v.players){p.grid=grid;p.tint='#60ffdb'}
 }
 function prompt(){
  $('next').hidden=person>10
  $('export').hidden=!rows.length
  $('who').textContent=person>10?'Durchgang beendet':'Person '+person+' von 10 · Aufgabe '+(trial+1)+' von 4'
  $('next').textContent=trial?'Weiter':'Start'
  $('note').textContent=person>10?'Die anonymen Messwerte stehen als CSV bereit.':
   'Klicke so schnell wie möglich auf deinen eigenen Doppelchip. Pro Bild zählt nur der erste Klick. Nach vier Bildern übernimmt die nächste Person.'
  $('intro').hidden=false
  $('next').focus()
 }
 function animate(now){
  r.draw(now)
  frame=requestAnimationFrame(animate)
 }
 $('next').onclick=()=>{
  if(person>10||task)return
  if(innerWidth/innerHeight<=1.2){$('note').textContent='Bitte ins Querformat wechseln.';return}
  // Counterbalance the first condition, room size and side. Each person
  // sees both conditions for each size without repeating a target position.
  const n=((person>>1)+trial)%2?8:12
  const guide=(person+Math.floor(trial/2))%2===1
  const group=games[n]
  const pos=(Math.floor((person-1)/2)+trial)%4
  const p=group.players[[0,1,n-1,n-2][pos]]
  const view={...group,p,prefs:{ghost:true,shell:'prism'}}
  const w=n*6,s=550/14,anchor=p.active.i%w
  const first=Math.max(0,Math.min(w-32,anchor-16))
  const x=(1440-s*32)/2+(anchor-first)*s
  const y=112
  task={person,trial:trial+1,n,guide,seat:p.id,width:innerWidth,height:innerHeight,x,y,s}
  r.reset()
  // Suppress only the initial cue in the control condition. From the
  // first displayed frame onward both renderers use identical motion.
  LANcadeMotion.matches=!guide
  r.update(view)
  LANcadeMotion.matches=false
  start=performance.now()
  animate(start)
  $('intro').hidden=true
 }
 function cancel(){
  if(!task)return
  cancelAnimationFrame(frame);task=null;prompt()
 }
 window.addEventListener('resize',cancel)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
 canvas.addEventListener('pointerdown',e=>{
  if(!task||!e.isPrimary||e.button!==0)return
  const {x,y,s,width,height,...data}=task
  const scale=Math.min(width/1440,height/810)
  const dx=(e.clientX-width/2)/scale+720-x,dy=(e.clientY-height/2)/scale+405-y
  const correct=dx>=0&&dx<2*s&&dy>=-.38*s&&dy<s
  const ms=Math.round(performance.now()-start)
  rows.push({...data,width,height,ms,correct,within2s:correct&&ms<=2000})
  if(++trial===4){trial=0;person++}
  cancel()
 })
 $('export').onclick=()=>{
  const keys=Object.keys(rows[0])
  const csv=[keys.join(';'),...rows.map(row=>keys.map(k=>row[k]).join(';'))].join('\r\n')
  const link=document.createElement('a')
  link.download='Pixel-Plague-Orientierung.csv'
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 prompt()
}
const template=`<!doctype html><html lang="de"><meta charset=utf-8><title>Pixel Plague • Orientierungstest</title>
<style>body{margin:0;color:white;background:#06162a;font:20px/1.5 system-ui}main,canvas{position:fixed;inset:0;width:100%;height:100%}main{display:grid;place-items:center;background:radial-gradient(ellipse at top,#12546a,#031024 80%)}[hidden]{display:none}section{max-width:620px;margin:2em}strong{color:#60ffdb;letter-spacing:3px}h1{font-size:clamp(23px,3vw,40px)}small{display:block;color:#a6c8dc;margin-top:1.5em}button{background:#60ffdb;color:#05182c;border:0;border-radius:8px;padding:12px 26px;font:bold 17px system-ui;cursor:pointer}#export{color:#fff;background:#163653}canvas{touch-action:none}</style>
<canvas id="field"></canvas><main id="intro"><section><strong>PIXEL PLAGUE · SHARED MEMORY</strong><h1 id="who">Orientierungstest</h1><p id="note">Lädt …</p>
<button id="next">Start</button> <button id="export" hidden>CSV speichern</button>
<small>Offline · Keine Namen. Die Messwerte bleiben bis zum Schließen oder Neuladen im Arbeitsspeicher. Vorher als CSV sichern.</small></section></main>
<script type="module">(${study.toString()})(${JSON.stringify(sources).replaceAll('<','\\u003c')},${JSON.stringify(games)})</script></html>`
writeFileSync(process.argv[2]||'out/Pixel-Plague-Orientierung.html',template)
