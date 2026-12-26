import {sparks} from './effects.js'
import {monitor} from './monitor.js'
import {palette} from './art.js'
import {cast} from './viruses.js'
import {boards} from './board.js'
import {hud} from './hud.js'
import {hues,goal,remaining,coop,newModes,survival} from './rules.js'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const narrow=matchMedia('(max-aspect-ratio: 6/5)')
const t=(de,en)=>document.documentElement.lang==='en'?en:de
export function sample(el,shell,four){
 const art=palette(el),actors=cast(art),list=hues(four)
 art.box(0,0,300,130,'#031932')
 list.forEach((c,i)=>{
  const x=(i+.5)*300/list.length,z=four?34:43
  actors.enemy(x-27,6,c,54)
  art.piece(x-z,70,z,c,list[(i+1)%list.length],shell)
 })
}

export function renderer(canvas){
 const art=palette(canvas),actors=cast(art),effects=sparks(art),{grid}=boards(art,actors,t,effects)
 const {library,restored,info,attack,clock}=hud(art,actors,t)
 const opponents=monitor(art,actors,t)
 const {g,txt,center,box,group,piece,white,accent,yellow,red}=art
 const ocean=document.getElementById('ocean'),sea=palette(ocean)
 let view,lastDraw=0,reaction,winAt=null
 // Draw the environment independently from the fixed-aspect playfield.
 function backdrop(){
  const ratio=innerWidth/innerHeight,w=Math.max(1440,810*ratio)
  const height=Math.min(1440,Math.round(innerHeight*devicePixelRatio))
  const width=Math.round(height*ratio)
  if(ocean.width!==width||ocean.height!==height){
   ocean.width=width;ocean.height=height
   sea.g.setTransform(height/810,0,0,height/810,(width-w*height/810)/2,0)
   sea.background(w)
  }
  g.clearRect(0,0,1440,1296)
 }
 function mascot(v,x,y,z){
  const sec=v.ms/1000
  const tier=v.options.mode==='boss'?v.progress.tier:1
  const aim=v.p.aim,charging=aim?.length
  const target=charging?aim[Math.min(aim.length-1,Math.floor((1-(v.progress.next-v.time)/1100)*aim.length))]:4
  const pose=reaction?.pose==='blocked'?'blocked':charging?'charge':reaction?.pose||(remaining(v.p)===1?'panic':'idle')
  const recoil=v.cues.find(e=>e.kind==='clear'&&e.n>=4)
  v.origin=[x,y+z*14]
  const laugh=pose==='spit'?1.2:Math.max(0,Math.sin(sec*1.6))
  const phase=v.still?.65:.26*Math.sin(sec*2.7)+laugh*Math.sin(sec*24)*.85
  const flinch=['hit','rage','blocked'].includes(pose)
  const shake=v.still?0:flinch?Math.sin(sec*38)*9:pose==='panic'?Math.sin(sec*25)*5:0
  const retreat=!v.still&&recoil?Math.sin(Math.PI*recoil.f)*.21:0
  if(!v.still&&v.cues.some(e=>e.kind==='mutation'))art.glow(x,y,z*70,'#ff577b89')
  group(x+shake,y+phase*4,z*((flinch?.9:1)-retreat),()=>actors.boss(pose,phase,tier,(target-4)/4),-.085+phase*.035)
 }
 function feedback(v,x,y,s){
  if(!reaction?.msg||v.p.finish!=null)return
  const big=reaction.chain&&!v.p.active
  const cy=big?y+s*3.6:y-27
  box(x+s*4.5-146,cy-(big?32:17),292,big?64:34,'#031932f5',10)
  center(reaction.msg,x+s*4.5,cy,big?42:21,big?yellow:accent)
 }
 function regular(v){
  txt('P I X E L',73,63,29,accent,'left','Georgia',400)
  txt('Plague',67,132,99,white,'left','Georgia',400)
  mascot(v,251,344,3.15)
  library(v)
  grid(v.p,525,55,50,v)
  if(v.players.length>1){
   opponents(v,clock)
   attack(v,1026,751)
  }else{
   info(v)
   attack(v,1052,720)
  }
  feedback(v,525,55,50)
 }
 function duel(v){
  v.origin=[719,210]
  grid(v.p,49,94,47,v,true)
  grid(v.rival,968,94,47,v,true)
  mascot(v,719,178,2.25)
  group(589,257,.8,()=>info(v,0,72))
  attack(v,565,755)
  feedback(v,49,94,47)
 }
 function memory(v){
  const {p,progress,players,compact,overview,options}=v
  if(!compact&&progress.width<=18&&!overview){
   const size=progress.width===12?49:42
   const x=(1440-size*progress.width)/2
   const y=(810-size*14)/2
   const factor=progress.width===12?1:.82
   group(0,0,factor,()=>{
    txt('P I X E L',59,64,28,accent,'left','Georgia',400)
    txt('Plague',54,132,95,white,'left','Georgia',400)
    mascot(v,216,341,3)
    txt(t('TEAMFORTSCHRITT','TEAM PROGRESS'),45,536,20,accent)
    txt(Math.round(v.ratio*100)+' %',359,536,24,white,'right')
    box(45,566,315,9,'#18566b',4)
    box(45,566,315*v.ratio,9,accent,4)
    players.forEach((q,i)=>{
     const row=615+i*43,tint=q.tint||(q===p?accent:white)
     if(v.team?.includes(q.field))box(36,row-19,337,38,'#ffffff28',6,tint,2)
     txt(q.name.slice(0,15),45,row,23,tint)
     txt(q.quit?'–':q.kills,359,row,23,tint,'right')
    })
   })
   v.preview=[1440-302*factor,541*factor]
   grid(p,x,y,size,v)
   group(1440-396*factor,0,factor,()=>info(v,32,90))
   if(reaction?.msg)center(reaction.msg,720,y-34,20,accent)
   return
  }
  const w=compact?720:1440,h=compact?1296:810
  const cols=progress.width,visible=overview?cols:Math.min(cols,compact?12:32)
  const s=Math.min((w-88)/visible,(h-260)/14)
  const anchor=p.active?p.active.i%cols:(p.field-1)*6+2
  const start=Math.max(0,Math.min(cols-visible,anchor-Math.floor(visible/2)))
  const x=(w-visible*s)/2,y=112+(h-260-14*s)/2
  const f=compact?.72:1
  txt('SHARED MEMORY',36,46,32*f,accent)
  center(p.name.slice(0,12),w/2,46,25*f,p.tint||accent)
  txt(clock(v.seconds),w-36,46,44*f,v.seconds<=10?red:white,'right')
  g.save()
  g.beginPath();g.rect(x-18,y-20,visible*s+36,s*14+42);g.clip()
  v.preview=[w/2-60,h-94]
  grid(p,x-start*s,y,s,v)
  g.restore()
  if(cols>visible){
   box(x,y-23,visible*s,5,'#114c64')
   box(x+start/cols*visible*s,y-23,visible/cols*visible*s,5,accent)
  }
  const u=h-94
  txt(progress.left+' / '+progress.total+t(' VIREN',' VIRUSES'),36,u,26*f,accent)
  p.next.forEach(([a,b],i)=>piece(w/2+(i?10:-106),u-22,46,a,b,v.prefs.shell))
  const status=options.split?t('TRENNER ','SPLITTER ')+p.charge+'/4'+(p.reserve?' +1':''):players.length+t(' SPIELER',' PLAYERS')
  txt(status,w-36,u,22*f,white,'right')
  if(v.team)center(v.team.map(i=>players.find(q=>q.field===i)?.name.slice(0,3).toUpperCase()).join(' + '),w/2,u+39,19,yellow)
  else if(reaction?.msg)center(reaction.msg,w/2,u+39,19,accent)
 }
 function mobile(v){
  const {p,options}=v
  txt('Pixel Plague',30,43,35,white,'left','Georgia',700)
  txt(v.mode,32,89,21,accent)
  txt(clock(v.seconds),690,62,70,white,'right')
  mascot(v,355,80,1.35)
  txt(remaining(p)+(p.targets?t(' Herde',' targets'):t(' Viren',' viruses')),32,137,24,white)
  grid(p,72,200,64,v)
  txt(t('DANACH','NEXT'),38,1150,20,accent)
  p.next.forEach(([a,b],i)=>piece(132+i*102,1128,45,a,b,v.prefs.shell))
  if(options.split)txt(t('TRENNER','SPLITTER')+'  '+p.charge+'/4'+(p.reserve?'  +1':''),411,1152,20,accent)
  const evt=v.progress,mode=options.mode
  const status=mode==='boss'?'Boss '+evt.tier+' · '+evt.left+' HP':mode==='swap'?t('Feld ','Board ')+p.field+' · '+evt.left+t(' Viren',' viruses'):mode==='rush'?p.kills+t(' entfernt',' cleared'):survival(mode)?evt.alive+t(' im Spiel',' still in'):t('Bibliothek','Library')+'  '+Math.round(v.ratio*100)+' %'
  txt(status,38,1208,23,accent)
  if(evt.next)txt((mode==='swap'?t('Wechsel','Swap'):t('Welle','Wave'))+' · '+Math.max(0,Math.ceil((evt.next-v.time)/1000))+' s',38,1244,21,yellow)
  attack(v,315,1206)
  feedback(v,72,200,64)
 }
 function finish(v){
  const {p,compact,ratio,options}=v,x=compact?360:720,y=compact?760:495
  const team=coop(options.mode)
  const cleared=team?v.progress.won:newModes[options.mode]?p.rank===1:p.finish!=null
  winAt??=v.now
  const f=v.still?1:Math.min(1,(v.now-winAt)/875)
  if(cleared){
   const cy=y-225
   if(f<.8)group(x,cy,2.9*(1-f*f),()=>actors.boss('finish',0,options.mode==='boss'?v.progress.tier:1))
   if(!v.still)for(let i=0;i<130;i++){
    const r=f*(130+i%29*16),u=x+Math.sin(i*2.4)*r,a=cy+Math.cos(i*2.4)*r
    const c=[accent,white,yellow,red][i%4]
    if(i%5===0)center(i%2,u,a,22,c)
    else box(u,a,4+i%11,4+i%11,c)
   }
  }else mascot(v,x,y-225,2.7)
  if(cleared&&!newModes[options.mode]){
   restored(v,x,y+223)
  }
  group(x,y,compact?.78:1,()=>{
   box(-405,-50,810,220,'#031932ef',26,accent,2)
   center(v.mode,0,-8,24,accent)
   center(team?(cleared?t('GEMEINSAM GESCHAFFT','TEAM VICTORY'):t('ZEIT ABGELAUFEN','TIME UP')):newModes[options.mode]?(cleared?t('SIEG','VICTORY'):t('RUNDE BEENDET','ROUND OVER')):cleared?t('BIBLIOTHEK BEREINIGT','LIBRARY CLEAN'):t('RUNDE BEENDET','ROUND OVER'),0,57,51,white)
   center(newModes[options.mode]?(team?Math.round(v.ratio*100)+' % · '+t('Teamfortschritt','Team progress'):p.kills+t(' Viren beseitigt',' viruses cleared')):p.name.slice(0,18)+'  ·  '+(goal(options)-remaining(p))+' / '+goal(options)+'  ·  '+(cleared?(p.finish/1000).toFixed(2)+' s':Math.round(ratio*100)+' %'),0,126,25,accent)
  })
 }
 function draw(now=performance.now()){
  if(!view||canvas.parentElement.hidden||document.hidden)return
  lastDraw=now
  const v=view
  v.now=now;v.still=reduced.matches;v.ms=v.still?0:now
  v.compact=narrow.matches
  const w=v.compact?720:1536
  if(canvas.width!==w){
   canvas.width=w;canvas.height=v.compact?1296:864
   canvas.parentElement.classList.toggle('compact',v.compact)
  }
  g.setTransform(w/ (v.compact?720:1440),0,0,w/(v.compact?720:1440),0,0)
  g.lineJoin='round';g.lineCap='round'
  if(reaction&&now>reaction.until)reaction=null
  v.cues=effects.live(now)
  v.team=v.cues.findLast(e=>e.team?.length>1)?.team
  const lostNow=v.outro&&v.p.outAt===v.time&&survival(v.options.mode)
  const final=!lostNow&&(v.outro||!coop(v.options.mode)&&v.p.finish!=null&&!v.spectating)
  backdrop()
  if(final)finish(v)
  else if(v.options.mode==='shared')memory(v)
  else if(v.overview){
   const cols=v.compact?Math.min(3,v.players.length):Math.min(4,v.players.length),rows=Math.ceil(v.players.length/cols)
   const z=Math.min((v.compact?720:1440)/(cols*536),((v.compact?1296:810)-46)/(rows*864))
   v.players.forEach((p,i)=>group((v.compact?360:720)+(i%cols-cols/2)*536*z,Math.floor(i/cols)*864*z,z,()=>grid(p,25,80,54,v,true)))
  }else if(v.compact)mobile(v)
  else if(v.rival)duel(v)
  else regular(v)
  if(!final&&!v.overview){
   const swap=v.options.mode==='swap'
   const warn=swap&&v.progress.next-v.time<=3000&&v.progress.next<v.end
   if(warn||v.following){
    const message=warn?t('WECHSEL IN ','SWAP IN ')+Math.ceil((v.progress.next-v.time)/1000):
     swap?t('FELD SAUBER · WARTE AUF WECHSEL','CLEAN · WAIT FOR SWAP'):t('AUSGESCHIEDEN · ZUSCHAUEN','ELIMINATED · WATCHING')
    const x=v.compact?360:720,y=v.compact?166:29
    box(x-207,y-21,414,42,'#031932',9)
    center(message,x,y,21,warn?yellow:accent)
   }
  }
 }
 return {
  update(input){
   const {p,options,end,time}=input
   view={...input,ratio:input.progress.total?1-input.progress.left/input.progress.total:Math.max(0,1-remaining(p)/goal(options)),seconds:Math.max(0,Math.ceil((end-Math.max(0,time))/1000)),
    mode:newModes[options.mode]?.toUpperCase()||(options.mode==='short'?t('KURZSCHLUSS','SHORT CIRCUIT'):options.mode==='focus'?t('INFEKTIONSHERDE','HOTSPOTS'):'SPRINT')}
   draw()
  },
  tick(now){if(view&&now-lastDraw>=32&&!reduced.matches)draw(now)},
  reset(){view=null;reaction=null;effects.reset();winAt=null},
  react(pose,msg,chain,count,ms=780){reaction={pose,msg,chain,until:performance.now()+ms}},
  cue:effects.cue,
  draw
 }
}
