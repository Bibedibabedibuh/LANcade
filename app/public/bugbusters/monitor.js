import {BUG,COLOR,H,W,delta,hues,remaining,coop,survival,compareRace} from './rules.js'
import {palette} from './art.js'

// Fixed seats make the same opponent easy to follow after a change of rank.
// Miniatures share the authoritative grids but omit costly shadows and hints.
export function monitor(art,actors,t){
 const {g,txt,center,box,line,piece,colors,white,accent,yellow,red}=art
 // One surface per visible opponent, never per snapshot or player history.
 const tiles=[]
 function reset(){tiles.length=0}
 function label(name,x,y,width,size,color){
  let s=name
  g.font='800 '+size+'px Barlow'
  while(s.length&&g.measureText(s+(s===name?'':'…')).width>width)s=s.slice(0,-1)
  txt(s+(s===name?'':'…'),x,y,size,color)
 }
 function settled(surface,grid,x,y,s){
  const {g,line,dot,box}=surface
  const w=W*s,h=H*s
  for(let i=1;i<W;i++)line([x+i*s,y,x+i*s,y+h],'#57bec122',1)
  for(let i=1;i<H;i++)line([x,y+i*s,x+w,y+i*s],'#57bec122',1)
  for(let i=0;i<W*H;i++){
   const c=grid[i]
   if(!c)continue
   const u=x+i%W*s,a=y+(H-1-Math.floor(i/W))*s,k=c&COLOR
   if(!(c&BUG))box(u+.6,a+.6,s-1.2,s-1.2,colors[k],s*.26)
   else if(s<10){
    dot(u+s*.5,a+s*.5,s*.436,colors[k])
    dot(u+s*.5,a+s*.5,s*.165,'#031327')
   }else actors.enemy(u,a,k,s,0,g)
  }
 }
 function cached(slot,grid,x,y,s,tr){
  // Keep the fractional pixel offset inside the buffer. Composite 1:1.
  const z=tr.a,ox=(x*z+tr.e)%1,oy=(y*z+tr.f)%1
  let tile=tiles[slot]
  if(!tile){
   const el=document.createElement('canvas')
   tile=tiles[slot]={el,art:palette(el),grid:new Uint8Array(W*H)}
  }
  const {el,art:layer,grid:old}=tile
  let dirty=tile.z!==z||tile.s!==s||tile.ox!==ox||tile.oy!==oy
  for(let i=0;!dirty&&i<W*H;i++)dirty=old[i]!==grid[i]
  if(dirty){
   const w=Math.ceil(W*s*z+ox),h=Math.ceil(H*s*z+oy)
   if(el.width!==w||el.height!==h){el.width=w;el.height=h}
   else {layer.g.resetTransform();layer.g.clearRect(0,0,w,h)}
   layer.g.setTransform(z,0,0,z,ox,oy)
   layer.g.lineCap='round';layer.g.lineJoin='round'
   settled(layer,grid,0,0,s)
   old.set(grid.subarray(0,W*H))
   Object.assign(tile,{z,s,ox,oy})
  }
  g.drawImage(el,x-ox/z,y-oy/z,el.width/z,el.height/z)
 }
 function mini(q,x,y,s,stroke,ceiling,slot,tr){
  const w=W*s,h=H*s
  box(x-3,y-3,w+6,h+6,'#031327ee',7,stroke,1.5)
  g.save();g.clip()
  if(tr)cached(slot,q.grid,x,y,s,tr)
  else settled(art,q.grid,x,y,s)
  // Hit flashes, active pairs and warnings change independently of the grid.
  for(const i of q.hits)box(x+i%W*s,y+(H-1-Math.floor(i/W))*s,s,s,'#ffffffaa')
  const a=q.active
  if(a){
   const j=a.i+delta(a.d,W)
   for(const i of [a.i,j]){
    box(x+i%W*s+.6,y+(H-1-Math.floor(i/W))*s+.6,s-1.2,s-1.2,colors[i===a.i?a.a:a.b],s*.26,white,1.4)
   }
  }
  for(const chip of q.inbox)box(x+chip.x*s,y,s,4,red)
  if(ceiling)line([x,y+s*ceiling,x+w,y+s*ceiling],red,2)
  const status=q.quit?'DNF':q.outAt!=null?'OUT':q.finish!=null?'✓':q.fuse?'!':''
  if(status){
   box(x,y,w,h,'#030921a3')
   center(status,x+w/2,y+h/2,Math.min(30,w*.31),q.finish!=null?accent:red)
  }
  g.restore()
 }
 function panel(v,clock,reserve){
  const {p,options:o,players,progress}=v,mode=o.mode,team=coop(mode)
  const seats=players.filter(q=>q!==p)
  const rank=q=>'#'+(1+players.filter(other=>compareRace(other,q,mode)<0).length)
  const left=1026,right=1398,mid=(left+right)/2
  box(left-16,16,right-left+32,269,art.grad(0,16,0,285,'#02182fbe','#03153085'),16,'#7ffbff39',1)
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
  line([left,181,right,181],'#a0f4e454',1.5)
  txt(t('NÄCHSTE CHIPS','NEXT CHIPS'),left,206,16,accent)
  p.next.forEach(([a,b],i)=>piece(left+i*96,225,42,a,b,v.prefs.shell))
  const u=left+227
  if(o.hold){
   if(p.best)txt('×'+p.best,left+181,206,17,yellow,'right')
   reserve(v,right-158,193)
  }else{
   txt(t('BESTE KETTE','BEST CHAIN'),u,206,16,accent)
   txt(p.best?'×'+p.best:'–',u,245,27,yellow)
  }
  txt(team?t('TEAM','TEAM'):t('GEGNER','RIVALS'),left,307,18,accent)
  txt(mode==='boss'?t('SCHADEN','DAMAGE'):mode==='rush'||survival(mode)?t('BESEITIGT','CLEARED'):p.targets?t('RESTHERDE','HOTSPOTS LEFT'):t('RESTVIREN','VIRUSES LEFT'),right,307,15,white,'right')
  const n=seats.length,cols=n<3?n:n<=4?2:n<=6?3:4,rows=Math.ceil(n/cols)
  const width=384/cols,height=415/rows,dense=rows===3
  const s=Math.min((width-20)/W,(height-(dense?45:50))/H)
  const tr=s<18?g.getTransform():null
  tiles.length=tr?n:0
  seats.forEach((q,i)=>{
   const row=Math.floor(i/cols),size=Math.min(cols,n-row*cols)
   const cx=mid+(i%cols-(size-1)/2)*width,cy=334+row*height
   const target=q.id===p.target,lead=!team&&rank(q)==='#1'
   const hue=q.tint||(target?red:lead?yellow:team?accent:white)
   const value=mode==='boss'?q.damage:mode==='rush'||survival(mode)?q.kills:remaining(q)
   const length=Math.min(width-13,Math.max(W*s+6,133)),font=dense?14:n>2?16:19
   const text=(team?'':v.series?q.wins+'★ ':rank(q)+'  ')+q.name
   if(dense){
    g.font='800 '+font+'px Barlow'
    const badge=Math.max(22,Math.ceil(g.measureText(String(value)).width)+6)
    const edge=cx+length/2+2
    box(edge-badge,cy-3,badge,19,'#031327',5,hue,1)
    label(text,cx-length/2-2,cy+6,length-badge,font,hue)
    center(value,edge-badge/2,cy+6,font,white)
    if(target)art.poly([cx-6,cy+18,cx+6,cy+18,cx,cy+25],red)
   }else{
    label(text,cx-length/2,cy+6,length-font*1.65,font,hue)
    txt(value,cx+length/2,cy+6,font,hue,'right')
   }
   mini(q,cx-W*s/2,cy+27,s,(q.tint||target||lead)?hue:'#6ce9e47a',progress.ceiling,i,tr)
  })
 }
 return {panel,reset}
}
