import {BUG,COLOR,H,W,delta,hues,remaining,coop,survival,compareRace} from './rules.js'

// Fixed seats make the same opponent easy to follow after a change of rank.
// Miniatures share the authoritative grids but omit costly shadows and hints.
export function monitor(art,actors,t){
 const {g,txt,center,box,line,dot,piece,colors,white,accent,yellow,red,ink}=art
 function label(name,x,y,width,size,color){
  let s=name
  g.font='800 '+size+'px Barlow'
  while(s.length&&g.measureText(s+(s===name?'':'…')).width>width)s=s.slice(0,-1)
  txt(s+(s===name?'':'…'),x,y,size,color)
 }
 function mini(q,x,y,s,stroke,ceiling){
  const w=W*s,h=H*s
  box(x-3,y-3,w+6,h+6,'#031327ee',7,stroke,1.5)
  g.save();g.clip()
  for(let i=1;i<W;i++)line([x+i*s,y,x+i*s,y+h],'#57bec122',1)
  for(let i=1;i<H;i++)line([x,y+i*s,x+w,y+i*s],'#57bec122',1)
  function cell(i,c,active=false){
   const u=x+i%W*s,a=y+(H-1-Math.floor(i/W))*s,k=c&COLOR
   if(c&BUG)actors.enemy(u,a,k,s)
   else box(u+.6,a+.6,s-1.2,s-1.2,colors[k],s*.26,active?white:null,1.4)
   if(q.hits.includes(i))box(u,a,s,s,'#ffffffaa')
  }
  for(let i=0;i<W*H;i++)if(q.grid[i])cell(i,q.grid[i])
  const a=q.active
  if(a){cell(a.i,a.a,true);cell(a.i+delta(a.d,W),a.b,true)}
  for(const chip of q.inbox)box(x+chip.x*s,y,s,4,red)
  if(ceiling)line([x,y+s*ceiling,x+w,y+s*ceiling],red,2)
  const status=q.quit?'DNF':q.outAt!=null?'OUT':q.finish!=null?'✓':q.fuse?'!':''
  if(status){
   box(x,y,w,h,'#030921a3')
   center(status,x+w/2,y+h/2,Math.min(30,w*.31),q.finish!=null?accent:red)
  }
  g.restore()
 }
 return function panel(v,clock){
  const {p,options:o,players,progress}=v,mode=o.mode,team=coop(mode)
  const seats=players.filter(q=>q!==p)
  const rank=q=>'#'+(1+players.filter(other=>compareRace(other,q,mode)<0).length)
  const left=1026,right=1398,mid=(left+right)/2
  txt(v.mode,right-(team?0:54),40,16,accent,'right')
  label(p.name.toUpperCase(),left,40,right-left-(team?0:54)-g.measureText(v.mode).width-12,17,p.tint||white)
  if(!team)txt(rank(p),right,40,23,yellow,'right')
  txt(clock(v.seconds),left-3,93,59,v.seconds<=10?red:white)
  const count=remaining(p)
  txt(count+(p.targets?t(' Herde',' targets'):count===1?' Virus':t(' Viren',' viruses')),right,94,29,accent,'right')
  hues(o.four).forEach((k,i)=>{
   const u=left+i*(o.four?96:125)
   actors.enemy(u,131,k,35,v.still?0:Number((v.ms+i*400)%3000<400))
   txt(p.grid.reduce((n,c)=>n+Number((c&BUG)&&(c&COLOR)===k),0),u+42,149,22,white)
  })
  line([left,181,right,181],'#a0f4e469')
  txt(t('NÄCHSTE CHIPS','NEXT CHIPS'),left,206,16,accent)
  p.next.forEach(([a,b],i)=>piece(left+i*96,225,42,a,b,v.prefs.shell))
  const u=left+227
  txt(o.split?t('TRENNER','SPLITTER')+(p.reserve?' +1':''):t('BESTE KETTE','BEST CHAIN'),u,206,16,accent)
  if(o.split)for(let i=0;i<4;i++)dot(u+11+i*36,245,10,i<p.charge?accent:ink,'#ccfffd',1.6)
  else txt('×'+p.best,u,245,27,yellow)
  line([left,282,right,282],'#a0f4e469')
  txt(team?t('TEAM','TEAM'):t('GEGNER','RIVALS'),left,307,18,accent)
  txt(mode==='boss'?t('SCHADEN','DAMAGE'):mode==='rush'||survival(mode)?t('BESEITIGT','CLEARED'):p.targets?t('RESTHERDE','HOTSPOTS LEFT'):t('RESTVIREN','VIRUSES LEFT'),right,307,15,white,'right')
  const n=seats.length,cols=n<3?n:n<=4?2:n<=6?3:4,rows=Math.ceil(n/cols)
  const width=384/cols,height=415/rows,dense=rows===3
  const s=Math.min((width-20)/W,(height-(dense?45:50))/H)
  seats.forEach((q,i)=>{
   const row=Math.floor(i/cols),size=Math.min(cols,n-row*cols)
   const cx=mid+(i%cols-(size-1)/2)*width,cy=334+row*height
   const target=q.id===p.target,lead=!team&&rank(q)==='#1'
   const hue=q.tint||(target?red:lead?yellow:team?accent:white)
   const value=mode==='boss'?q.damage:mode==='rush'||survival(mode)?q.kills:remaining(q)
   const length=Math.min(width-13,Math.max(W*s+6,133)),font=dense?14:n>2?16:19
   const text=(team?'':rank(q)+'  ')+q.name
   label(text,cx-length/2,cy+6,length-font*1.65,font,hue)
   txt(value,cx+length/2,cy+6,font,hue,'right')
   mini(q,cx-W*s/2,cy+27,s,(q.tint||target||lead)?hue:'#6ce9e47a',progress.ceiling)
  })
 }
}
