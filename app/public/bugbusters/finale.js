import {coop,remaining,goal,survival,hues,closingMs} from './rules.js'

// Keep the local outcome separate from whichever board the camera followed.
export function ending(state,p,watching,t){
 const {options,players,progress}=state,mode=options.mode,team=coop(mode)
 if(state.series){
  const {number,target,infection,pause}=state.series
  const won=infection!=null?(pause&&!team?p.finish!=null:!!progress.won):p.rank===1
  const title=watching&&infection==null?(pause?t('RUNDENENDE','ROUND OVER'):t('ENDSTAND','FINAL SCORE')):
   pause?(won?t('RUNDENSIEG','ROUND WIN'):t('RUNDE VERLOREN','ROUND LOST')):
   won?t('GESAMTSIEG','MATCH WON'):t('NIEDERLAGE','DEFEAT')
  const leaders=players.filter(q=>q.rank===1)
  const winner=leaders.length===1?leaders[0].name.slice(0,14):t('Gleichstand','Tie')
  const score=infection!=null?p.wins+' : '+infection+t(' gegen die Infektion',' vs infection'):
   winner+'  ·  '+(leaders[0]?.wins??0)+'/'+target+t(' Siege',' wins')+
    (!watching&&!won?t('  ·  Du ','  ·  You ')+p.wins+'/'+target:'')
  return {won,title,detail:score,start:state.closingStart,
   caption:t('RUNDE ','ROUND ')+number+(pause?t('  ·  WEITER MIT RUNDE ','  ·  NEXT ROUND ')+(number+1):'  ·  '+t('ENDSTAND','FINAL SCORE'))}
 }
 const won=team?!!progress.won:players.length===1?p.finish!=null:p.rank===1
 const title=team?(won?t('TEAM-SIEG','TEAM VICTORY'):t('TEAM-NIEDERLAGE','TEAM DEFEAT')):
  watching?t('RUNDENENDE','ROUND OVER'):won?t('SIEG','VICTORY'):t('NIEDERLAGE','DEFEAT')
 const rank=p.rank?t('Platz ','Place ')+p.rank+' / '+players.length:'DNF'
 const subject=team?(won?t('Bibliothek gerettet','Library saved'):t('Zeit abgelaufen','Time up')):
  watching?p.name.slice(0,18):players.length===1?(won?t('Bereinigt','Clean'):t('Zeit abgelaufen','Time up')):rank
 let detail
 if(mode==='boss')detail=progress.left+' / '+progress.total+' '+t('Boss-HP übrig','boss HP left')
 else if(team)detail=(progress.total-progress.left)+' / '+progress.total+t(' Viren entfernt',' viruses cleared')
 else if(survival(mode))detail=((p.outAt??state.time)/1000).toFixed(1)+t(' s überlebt',' s survived')
 else if(mode==='rush')detail=p.kills+t(' entfernt',' cleared')
 else if(p.finish!=null)detail=(p.finish/1000).toFixed(2)+' s'
 else detail=(goal(options)-remaining(p))+' / '+goal(options)+(p.targets?t(' Herde',' hotspots'):t(' Viren',' viruses'))
 return {won,title,detail:subject+'   ·   '+detail,start:state.closingStart}
}

const clamp=n=>Math.min(1,Math.max(0,n))
const ease=n=>1-(1-clamp(n))**3

export function finale(art,actors,restored){
 const {g,group,glow,white,accent,yellow,red,box,line,poly,center,grad,dot,tau}=art
 function seal(f){
  const shield=[0,-131,108,-94,99,15,78,67,0,124,-78,67,-99,15,-108,-94]
  group(0,0,.65+.35*f,()=>{
   glow(0,0,200,'#54ffcea8')
   poly(shield,grad(0,-130,0,124,'#034e64','#071937','#106174'),accent,6)
   group(0,0,.87,()=>poly(shield,null,'#b5fff987',2))
   line([-52,-3,-14,36,55,-42],accent,21)
   line([-52,-3,-14,36,55,-42],white,9)
   for(const side of [-1,1])for(let n=0;n<3;n++){
    const x=side*(113+n*15),y=26+n*24
    line([x-side*15,y+23,x,y+11,x+side*7,y-14],yellow,5)
   }
  })
 }
 return v=>{
  const {won,title,detail,start}=v.finale
  const ms=v.still?2300:Math.min(closingMs,Math.max(0,v.now-start))
  const color=won?accent:red,phase=v.options.mode==='boss'?v.progress.tier:1
  const x=v.compact?360:720,y=v.compact?504:272
  const reveal=ease((ms-850)/420),arrive=ease(ms/520)
  g.save()
  g.resetTransform()
  box(0,0,g.canvas.width,g.canvas.height,won?'#01172e99':'#190922cb')
  g.restore()
  group(x,y,v.compact?.83:1,()=>{
   const drift=v.still?0:ms*.00028
   glow(0,0,470,color+'55')
   // The broken circuit closes on victory and short-circuits on defeat.
   for(const sign of [-1,1])group(0,0,1,()=>{
    g.scale(sign,1)
    for(let i=0;i<8;i++){
     const a=i*44-145,u=195+Math.abs(i-4)*9,z=65+i*27
     line([u,a,u+z,a,u+z+41,a-41,960,a-41],color+'55',2)
     dot(u,a,4,color)
     const q=v.still?.42:((ms/1350+i*.37)%1)
     const k=won?q:1-q
     box(u+k*z,a-3,11,6,i%2?white:color,2)
    }
   })
   group(0,0,1,()=>{
    for(let i=0;i<72;i++){
     const angle=i*tau/72
     const r=189+(!won&&i%3===0?10:0)
     const a=Math.cos(angle),b=Math.sin(angle)
     const d=i%6?6:15
     line([a*r,b*r,a*(r+d),b*(r+d)],i%6?color+'99':white,i%6?2:4)
    }
   },drift)
   if(won){
    const burst=clamp((ms-610)/720)
    if(burst<1){
     group(0,0,(1.8+arrive*1.35)*(1-burst),()=>actors.boss('finish',0,phase),burst*1.2)
     const beam=-162+324*clamp(ms/720)
     line([-183,beam,183,beam],white,4)
    }
    if(!v.still&&burst>0){
     g.save()
     g.globalAlpha=1-clamp((ms-1350)/1800)
     for(let i=0;i<144;i++){
      const a=i*2.4,r=ease(burst)*(175+i%32*15)
      const u=Math.cos(a)*r,b=Math.sin(a)*r+Math.max(0,ms-1300)**2*.000045
      const c=[white,yellow,accent,'#44bcff'][i%4]
      if(i%7===0)center(i%2,u,b,21,c)
      else box(u,b,3+i%7,4+i%12,c,1)
     }
     g.restore()
    }
    if(reveal)seal(reveal)
   }else{
    if(!v.still)for(let i=0;i<42;i++){
     const u=(i%2?-1:1)*(206+i*37%510)
     const a=((ms*(.12+i%4*.04)+i*31)%905)-310
     center(i%2,u,a,19,red+'98')
     line([u,a-18,u,a-48],red+'44',2)
    }
    const laugh=v.still?.92:Math.sin(ms*.022)
    group(0,0,1.3+1.86*arrive+laugh*.065,()=>actors.boss('spit',laugh,phase),-.08+laugh*.035)
    for(const side of [-1,1])for(let i=0;i<3;i++){
     const u=side*(147+i*29),a=-85+28*i
     line([u,a,u+side*32,a-24,u+side*22,a-30,u+side*82,a-61],red,3)
    }
   }
   if(reveal>0){
    g.save()
    g.globalAlpha=reveal
    g.translate(0,25*(1-reveal))
    const panel=[-383,234,383,234,416,267,416,384,383,417,-383,417,-416,384,-416,267]
    poly(panel,grad(0,234,0,417,won?'#064055':'#551839','#04132f'),color,2)
    for(const side of [-1,1])line([side*245,234,side*383,234,side*416,267],color,6)
    center(v.finale.caption||v.mode,0,266,22,color)
    center(title,0,323,title.length>13?50:64,white)
    center(detail,0,387,25,color)
    g.restore()
   }
   if(won&&reveal)restored(v,0,465)
   if(!won&&reveal){
    const list=hues(v.options.four)
    list.forEach((c,i)=>{
     const bob=v.still?0:Math.sin(i*2+ms*.009)*7
     actors.enemy((i-(list.length-1)/2)*84-29,441+bob,c,58,v.still?1:Number(bob>0))
    })
   }
  })
 }
}
