import {compareRace,newModes,coop,survival,hues,remaining,goal,BUG,COLOR,warningMs,protectionMs} from './rules.js'

export function counterReason(reason,t){
 return ({
  shield:t('Startschutz','Protection'),space:t('Kein Platz','No space'),
  target:t('Kein Ziel','No target'),end:t('Beendet','Finished')
 })[reason]
}

export function counterWindow(p,time,t){
 const queue=p.inbox,first=queue[0]
 if(first){
  const due=queue.filter(q=>q.at===first.at).length
  const amount=due===queue.length?due:due+t(' von ',' of ')+queue.length
  const ms=first.at==null?null:Math.max(0,first.at+warningMs-time)
  const seconds=(Math.ceil(ms/100)/10).toFixed(1).replace('.',t(',','.'))
  const status=ms==null?t('ab nächstem Chip','from next pair'):ms>0?seconds+' s':t('bei Ablage','on placement')
  return {label:amount+t(' im Anflug',' incoming')+'  ·  '+status,fraction:ms==null?1:ms/warningMs}
 }
 if(time<protectionMs)return {label:t('Startschutz','Protection')+'  ·  '+Math.ceil((protectionMs-Math.max(0,time))/1000)+' s',shield:true}
}

export const ordered=(players,mode)=>players.slice().sort((a,b)=>compareRace(a,b,mode))
export const standing=(players,p,mode)=>1+players.filter(q=>compareRace(q,p,mode)<0).length
export function hud(art,cast,t){
 const {g,txt,center,box,line,glow,piece,poly,group,white,accent,yellow,red,blue}=art
 const names=['Brickstorm','Galaxy Brawl','Cable Clash']
 const virusCount=n=>n+' '+(n===1?t('Virus','virus'):t('Viren','viruses'))
 const clock=sec=>Number.isFinite(sec)?Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):'∞'
 function library(v){
  const {p,options,ratio,ms,still,progress}=v
  const mode=options.mode
  if(newModes[mode]){
   const time=v.lastEventPassed?v.seconds:Math.max(0,Math.ceil((progress.next-v.time)/1000))
   const coopGame=coop(mode)
   const heat=survival(mode)
   const title=mode==='boss'?t('BOSS · PHASE ','BOSS · PHASE ')+progress.tier:
    mode==='swap'?t('SPIELFELD ','BOARD ')+p.field:heat?t('IM SPIEL','STILL IN'):t('BESEITIGT','CLEARED')
   const value=mode==='boss'?progress.left+' HP':mode==='swap'?virusCount(progress.left):heat?progress.alive+' / '+v.players.length:p.kills
   const label=v.lastEventPassed?t('Restzeit','Time left'):mode==='swap'?t('Nächster Wechsel','Next swap'):mode==='rush'?t('Neue Viren','Next infection'):t('Nächster Angriff','Next attack')
   box(49,521,412,230,'#031932cb',16,'#73ffe530',1)
   const change=v.cues.some(e=>e.kind==='swap'||mode==='rush'&&e.kind==='clear'&&e.bugs)
   txt(title,72,562,change?25:21,change?yellow:accent)
   txt(value,435,562,31,white,'right')
   if(coopGame){
    box(72,595,363,12,'#18566b',5)
    box(72,595,363*(mode==='boss'?1-ratio:ratio),12,mode==='boss'?red:accent,5)
   }else{
    txt(heat?t('Welle ','Wave ')+progress.wave:t('Überläufe  ','Overloads  ')+p.faults,72,608,22,white)
    if(mode==='royale')txt(t('Stufe ','Tier ')+progress.tier,436,608,22,yellow,'right')
   }
   txt(label,72,660,23,white)
   txt(time+' s',435,660,32,time<=3?red:accent,'right')
   const nextBoard=v.lastEventPassed?t('Letztes Feld','Final board'):t('Als Nächstes Feld ','Next board ')+((v.ownField??p.field)%v.players.length+1)
   const detail=mode==='boss'?t('Dein Schaden  ','Your damage  ')+p.damage:mode==='swap'?nextBoard:heat?t('Viren entfernt  ','Viruses cleared  ')+p.kills:t('Zwei neue Viren pro Welle','Two new viruses per wave')
   txt(detail,72,711,20,accent)
   return
  }
  txt('LANcade',54,538,25,white)
  txt(t('SPIELEBIBLIOTHEK','GAME LIBRARY'),177,540,17,accent)
  txt(Math.round(ratio*100)+' %',451,537,27,accent,'right')
  const count=goal(options),step=399/count
  for(let j=0;j<count;j++)box(55+step*j,563,step-3,5,j<count-remaining(p)?accent:'#18566b',2)
  names.forEach((name,i)=>{
   const y=610+60*i,part=count/3
   const left=p.targets?Number(!!(p.grid[p.targets[i]]&BUG)):Math.min(part,Math.max(0,p.left-(2-i)*part))
   const col=left?left===part?red:yellow:accent
   box(50,y-26,410,52,'#031932cb',9,'#73ffe530',1)
   group(85,y,1,()=>icon(v,i,left))
   txt((p.targets?i+1+'. ':'')+name,120,y,23,white,'left','Barlow',700)
   txt(!left?t('✓  Bereinigt','✓  Clean'):p.targets?t('Befallen','Infected'):virusCount(left),435,y,20,col,'right','Barlow',700)
  })
 }
 function icon(v,i,left){
    const {ms,still}=v
    const f=v.cues.find(e=>e.kind==='repair'&&e.n===i)?.f??1
    if(!left)glow(0,0,29,'#60ffdb68')
    const q=still?1:Math.min(1,f*1.35)
    if(i===0){
     for(const [x,z,c] of [[-1,0,blue],[0,0,blue],[1,0,blue],[1,1,blue],[-1,1,yellow],[0,1,yellow],[-1,-1,red],[0,-1,red],[1,-1,accent]]){
      if(left&&c===accent)continue
      box(x*11-5,z*11-5-(c===accent?14*(1-q):0),10,10,q>.85&&q<1&&z<0?white:c,1)
     }
    }
    if(i===1){
     if(q<1){
      g.translate(0,15*(1-q))
      poly([-5,12,0,27,5,12],yellow)
     }
     poly([0,-19,6,-5,9,3,15,-5,18,14,7,9,0,16,-7,9,-18,14,-15,-5,-9,3],white,blue,2)
    }
    if(i===2){
     line([-14,12,9,12,9,2,-11,2,-11,-11,-11+20*(left?.38:q),-11],left?red:accent,6)
     box(5,-16,11,10,white,2)
    }
    if(left)for(let n=0;n<6;n++)box(-26+n*7+(!still?Math.floor(ms/240+n)%4:0),(n*11)%32-14,6+n*2,2,n%2?red:blue)
 }
 function restored(v,x,y){
  names.forEach((name,i)=>{
   const u=x+(i-1)*206
   group(u,y,1.3,()=>icon(v,i,0))
   center(name,u,y+51,20,accent)
  })
 }
 function reserve(v,x,y){
  const {p,prefs}=v,ready=p.canHold,tint=ready?accent:'#99afc9'
  box(x,y,158,78,'#031932eb',12,ready?'#60ffdb99':'#7798b566',1.5)
  txt(t('RESERVE','HOLD'),x+10,y+16,16,tint)
  const key=v.spectating?'':prefs.holdKey||''
  g.font='800 16px Barlow'
  if(key)txt(key,x+148,y+16,Math.min(16,960/g.measureText(key).width),white,'right')
  if(p.reserve)piece(x+11,y+30,40,...p.reserve,prefs.shell)
  else{
   g.setLineDash([5,4])
   box(x+12,y+32,77,35,null,16,'#70a6be',2)
   g.setLineDash([])
  }
  if(ready)center('⇄',x+124,y+49,30,accent)
  else{
   box(x+113,y+47,22,17,tint,4)
   box(x+117,y+37,14,18,null,7,tint,3)
   art.dot(x+124,y+54,3,art.ink)
  }
 }
 function info(v,x=1050,y=86){
  const {p,options,mode,seconds,prefs,ms,still}=v
  const list=hues(options.four)
  txt(p.name.slice(0,12).toUpperCase()+'    /    '+mode,x,y,mode.length>13?16:19,p.tint||accent)
  txt(clock(seconds),x-10,y+113,seconds>=600&&Number.isFinite(seconds)?110:124,seconds<=10?red:white,'left','Barlow',500)
  txt(p.targets?remaining(p)+t(' Herde',' targets'):virusCount(p.left),x+3,y+205,36,accent,'left','Barlow',600)
  list.forEach((k,i)=>{
   const u=x+i*(options.four?87:105)
   cast.enemy(u,y+248,k,46,still?0:Math.floor((ms+230*i)/510)%2)
   center(p.grid.filter(c=>c&BUG&&(c&COLOR)===k).length,u+62,y+271,26,white)
  })
  line([x-3,y+329,x+314,y+329],'#a0f4e469')
  txt(t('N Ä C H S T E   C H I P S','N E X T   C H I P S'),x,y+384,18,accent)
  p.next.forEach(([a,b],i)=>piece(x+1+i*154,y+421,61,a,b,prefs.shell))
  if(options.hold){
   txt(t('BESTE KETTE','BEST CHAIN'),x,y+527,19,accent)
   txt(p.best?'×'+p.best:'–',x,y+563,28,white)
   reserve(v,x+151,y+503)
  }else txt(t('BESTE KETTE','BEST CHAIN')+(p.best?'   ×'+p.best:'   –'),x,y+551,22,white)
 }
 function attack(v,x,y){
  const {p,time,players}=v
  const name=id=>players.find(q=>q.id===id)?.name.slice(0,11)||'–'
  if(v.options.mode!=='short'){
   if(!p.inbox.length)return
   const first=p.inbox[0],secs=first.at==null?warningMs/1000:Math.max(0,(first.at+warningMs-time)/1000)
   txt((first.from==null?v.options.mode==='boss'?'Boss':t('Welle','Wave'):name(first.from))+'  →  '+p.inbox.length+'   ·   '+(secs?secs.toFixed(1)+' s':t('Nächste Ablage','Next drop')),x,y,20,red)
   return
  }
  const b=p.balance,show=b&&time-b.at<3000,notice=counterWindow(p,time,t)
  const width=v.rival&&!v.compact?330:366
  const reason=show&&counterReason(b.reason,t)
  const status=notice?.label||(p.target?t('Ziel  →  ','Target  →  ')+name(p.target):t('Kein Ziel','No target'))
  // The same space is available beneath the previews, in the duel and in portrait.
  function fit(label,u,v,w,z,color){
   g.font='800 '+z+'px Barlow,sans-serif'
   txt(label,u,v,Math.min(z,z*w/Math.max(1,g.measureText(label).width)),color)
  }
  box(x-8,y-18,width+14,show?65:38,'#041831e8',10)
  const tint=notice?.shield?accent:notice?red:white
  if(notice?.shield){
   poly([x,y-8,x+9,y-11,x+18,y-8,x+16,y+3,x+9,y+10,x+2,y+3],'#60ffdb2b',accent,2)
  }else if(notice){
   box(x,y+14,width,3,'#46283c',1)
   box(x,y+14,width*notice.fraction,3,red,1)
  }
  const note=reason&&!(notice?.shield&&b.reason==='shield')?(b.total-b.blocked-b.sent)+' × '+reason:''
  const inset=notice?.shield?27:0
  fit(status,x+inset,y,width-inset-(note||notice&&p.target?112:0),20,tint)
  if(note)fit(note,x+width-104,y,104,16,yellow)
  else if(notice&&p.target)fit('→ '+name(p.target),x+width-103,y,103,16,accent)
  if(!show)return
  const u=x+width*.29,w=x+width*.705,h=y+32
  fit(b.total+t(' erzeugt',' generated'),x,h,width*.28,17,white)
  const f=v.still?1:Math.min(1,(time-b.at)/440)
  if(b.blocked){
   const d=(1-f)*6
   line([u+1-d,h-5,u+9-d,h+5],accent,3)
   line([u+21+d,h-5,u+13+d,h+5],accent,3)
  }
  fit(b.blocked+t(' abgewehrt',' blocked'),u+26,h,w-u-31,17,b.blocked?accent:white)
  if(b.sent){
   const r=w+14+7*f
   line([w,h,r,h],yellow,3)
   line([r-7,h-6,r,h,r-7,h+6],yellow,3)
  }
  fit(b.sent+t(' gesendet',' sent'),w+26,h,width*.295-26,17,b.sent?yellow:white)
 }
 return {info,library,restored,attack,clock,reserve}
}
